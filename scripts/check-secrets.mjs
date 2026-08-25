#!/usr/bin/env node
// Deploy preflight: refuse to ship while any /callpilot/* SSM secret the
// Lambdas read is missing.
//
// CDK renders only the parameter NAMES into the template (the list is
// infra/lib/secret-params.json), so `cdk deploy` cannot tell whether the
// values exist. On 2026-08-25 a deploy went green with 1 of 8 present and every
// secret-using route 500'd in production. deploy.yml runs this before
// `cdk deploy`; it can also be run by hand:
//
//   AWS_PROFILE=callpilot node scripts/check-secrets.mjs
//   node scripts/check-secrets.mjs --list        # print the expected names, no AWS call
//   node scripts/check-secrets.mjs --region us-east-1
//
// Prints names only, never values. It never asks SSM to decrypt anything — a
// SecureString cannot be written empty, so "exists" is the whole check — which
// is why it works under the CDK bootstrap *lookup* role, whose policy denies
// kms:Decrypt: the preflight physically cannot read a secret.
//
// Exit codes: 0 all present · 1 some missing (names listed) · 2 could not check.
import { GetParametersCommand, SSMClient } from "@aws-sdk/client-ssm";
import SECRET_PARAMS from "../infra/lib/secret-params.json" with { type: "json" };

const FIX =
  "Seed them from a populated .env with `AWS_PROFILE=callpilot node scripts/put-secrets.mjs --yes` " +
  "(scripts/README.md → put-secrets), then re-run the deploy.";

const argv = process.argv.slice(2);
const names = [...new Set(Object.values(SECRET_PARAMS))].sort();

if (argv.includes("--list")) {
  for (const name of names) console.log(name);
  process.exit(0);
}

const regionIdx = argv.indexOf("--region");
const region =
  regionIdx >= 0 ? argv[regionIdx + 1] : process.env.AWS_REGION ?? process.env.AWS_DEFAULT_REGION ?? "us-east-1";
if (!region || region.startsWith("--")) {
  console.error("--region needs a value.");
  process.exit(2);
}

const ssm = new SSMClient({ region });
const missing = [];

// GetParameters accepts at most 10 names per call.
for (let i = 0; i < names.length; i += 10) {
  const batch = names.slice(i, i + 10);
  let res;
  try {
    res = await ssm.send(new GetParametersCommand({ Names: batch }));
  } catch (err) {
    // Error messages carry identities and parameter names, never values.
    console.error(`::error::Could not check SSM secrets (${err?.name ?? "error"}): ${err?.message ?? err}`);
    if (err?.name === "AccessDeniedException") {
      console.error(
        "The identity running this step needs ssm:GetParameters on arn:aws:ssm:*:*:parameter/callpilot/*. " +
          "In deploy.yml the step assumes the CDK bootstrap lookup role (ReadOnlyAccess) for exactly this.",
      );
    }
    process.exit(2);
  }
  missing.push(...(res.InvalidParameters ?? []));
  // SSM rejects empty values on write, so this is belt and braces — but an
  // empty value would break the Lambdas exactly like a missing one.
  for (const p of res.Parameters ?? []) {
    if (!p.Value) missing.push(p.Name);
  }
}

missing.sort();
if (missing.length === 0) {
  console.log(`All ${names.length} /callpilot/* secrets present in SSM (${region}):`);
  for (const name of names) console.log(`  ok  ${name}`);
  process.exit(0);
}

console.error(
  `::error::Refusing to deploy — ${missing.length} of ${names.length} /callpilot/* SSM secrets missing: ` +
    `${missing.join(", ")}. ${FIX}`,
);
console.error("");
for (const name of names) console.error(`  ${missing.includes(name) ? "MISSING" : "ok     "} ${name}`);
console.error(`\n${FIX}`);
process.exit(1);
