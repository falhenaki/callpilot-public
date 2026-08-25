// Push CallPilot's runtime secrets from a local .env into SSM SecureStrings
// under /callpilot/*, where the Lambdas read them (backend/src/lib/secrets.ts).
// Ops-only; needs AWS creds for the callpilot account (123456789012):
//
//   AWS_PROFILE=callpilot node scripts/put-secrets.mjs            # dry run
//   AWS_PROFILE=callpilot node scripts/put-secrets.mjs --yes      # write
//   AWS_PROFILE=callpilot node scripts/put-secrets.mjs --yes --only STRIPE_SECRET_KEY
//
// Writing is opt-in: without --yes it prints what it would do and changes
// nothing. Rotating a single key needs no redeploy — put the new value and the
// running Lambdas pick it up within their cache TTL.
//
// Options:
//   --yes             actually write (default: dry run)
//   --only <VARS>     comma-separated subset of the env var names below
//   --env <path>      source file (default: ../.env)
//   --region <name>   AWS region (default: us-east-1)
import { readFileSync } from "node:fs";
import { GetParameterCommand, PutParameterCommand, SSMClient } from "@aws-sdk/client-ssm";

// Keep in sync with SECRET_PARAMS in infra/lib/callpilot-stack.ts.
const PARAMS = {
  ANTHROPIC_API_KEY: "/callpilot/anthropic-api-key",
  ELEVENLABS_API_KEY: "/callpilot/elevenlabs-api-key",
  ELEVENLABS_WEBHOOK_SECRET: "/callpilot/elevenlabs-webhook-secret",
  STRIPE_SECRET_KEY: "/callpilot/stripe-secret-key",
  STRIPE_WEBHOOK_SECRET: "/callpilot/stripe-webhook-secret",
  TWILIO_AUTH_TOKEN: "/callpilot/twilio-auth-token",
  ADMIN_PROMO_CODE: "/callpilot/admin-promo-code",
  RESEND_API_KEY: "/callpilot/resend-api-key",
};

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);

function usage(message) {
  console.error(message);
  console.error("See the header of this script for usage.");
  process.exit(1);
}

/**
 * Read `--name <value>`. A present-but-valueless flag is a usage error, never a
 * silent fallback: `--yes --only` must not quietly widen back to every secret.
 */
const opt = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  if (i < 0) return fallback;
  const value = argv[i + 1];
  if (value === undefined || value.startsWith("--")) usage(`--${name} needs a value.`);
  return value;
};

const write = flag("yes");
const envPath = opt("env", new URL("../.env", import.meta.url));
const region = opt("region", "us-east-1");
const only = opt("only")
  ?.split(",")
  .map((s) => s.trim().toUpperCase())
  .filter(Boolean);
if (only && only.length === 0) usage("--only needs at least one env var name.");

function loadEnv(path) {
  const out = {};
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch (err) {
    if (err?.code === "ENOENT") usage(`No such file: ${String(path)} — copy .env.example to .env first.`);
    throw err;
  }
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}

// Validate the requested names before touching the filesystem or AWS.
const names = only ?? Object.keys(PARAMS);
const unknown = names.filter((n) => !PARAMS[n]);
if (unknown.length) {
  console.error(`Not a CallPilot secret: ${unknown.join(", ")}`);
  usage(`Known: ${Object.keys(PARAMS).join(", ")}`);
}

const env = loadEnv(envPath);

const ssm = new SSMClient({ region });

// Values are never printed — only whether they exist and whether they differ
// from what SSM already holds.
async function currentValue(name) {
  try {
    const res = await ssm.send(new GetParameterCommand({ Name: name, WithDecryption: true }));
    return res.Parameter?.Value ?? null;
  } catch (err) {
    if (err?.name === "ParameterNotFound") return null;
    throw err;
  }
}

let changed = 0;
const skippedNames = [];
for (const varName of names) {
  const parameter = PARAMS[varName];
  const value = env[varName];
  if (!value) {
    console.log(`skip   ${varName} → ${parameter} (not set in ${String(envPath)})`);
    skippedNames.push(varName);
    continue;
  }
  const existing = await currentValue(parameter);
  if (existing === value) {
    console.log(`same   ${varName} → ${parameter}`);
    continue;
  }
  const verb = existing === null ? "create" : "update";
  if (!write) {
    console.log(`would ${verb} ${varName} → ${parameter}`);
    changed++;
    continue;
  }
  await ssm.send(
    new PutParameterCommand({ Name: parameter, Value: value, Type: "SecureString", Overwrite: true }),
  );
  console.log(`${verb}d ${varName} → ${parameter}`);
  changed++;
}

if (!write && changed > 0) {
  console.log(`\n${changed} parameter(s) would change. Re-run with --yes to write.`);
} else if (write) {
  console.log(`\n${changed} written, ${skippedNames.length} skipped.`);
}

// A skipped secret means a /callpilot/* parameter the stack reads may not
// exist. Exit non-zero so "the push succeeded" can't be read off a run that
// left a gap — no Lambda that reads a missing parameter can start.
if (skippedNames.length > 0) {
  console.error(
    `\n${skippedNames.length} secret(s) had no value in ${String(envPath)} and were NOT pushed:\n` +
      `  ${skippedNames.join(", ")}\n` +
      "Fill them in and re-run, or narrow the run with --only, before deploying.",
  );
  process.exit(1);
}

if (write) {
  console.log(
    "\nOnce every secret is in SSM, delete those lines from the CALLPILOT_DOTENV GitHub secret —\n" +
      "the deploy no longer reads them.",
  );
}
