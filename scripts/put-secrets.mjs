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
const opt = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : fallback;
};

const write = flag("yes");
const envPath = opt("env", new URL("../.env", import.meta.url));
const region = opt("region", "us-east-1");
const only = opt("only")?.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);

function loadEnv(path) {
  const out = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}

const env = loadEnv(envPath);
const names = only ?? Object.keys(PARAMS);
const unknown = names.filter((n) => !PARAMS[n]);
if (unknown.length) {
  console.error(`Not a CallPilot secret: ${unknown.join(", ")}`);
  console.error(`Known: ${Object.keys(PARAMS).join(", ")}`);
  process.exit(1);
}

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
let skipped = 0;
for (const varName of names) {
  const parameter = PARAMS[varName];
  const value = env[varName];
  if (!value) {
    console.log(`skip   ${varName} → ${parameter} (not set in ${String(envPath)})`);
    skipped++;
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
  console.log(`\n${changed} written, ${skipped} skipped.`);
}
console.log(
  "\nOnce every secret is in SSM, delete those lines from the CALLPILOT_DOTENV GitHub secret —\n" +
    "the deploy no longer reads them.",
);
