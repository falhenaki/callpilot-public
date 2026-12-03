# scripts/

One-off operator scripts. They read `../.env` directly and are meant to be run by
hand, from a developer machine, with a human watching.

## Scripts

| Script | What it does |
| --- | --- |
| `put-secrets.mjs` | Pushes the secrets in `../.env` to SSM SecureStrings under `/callpilot/*`, where the Lambdas read them. Dry run unless `--yes`. Idempotent (skips values SSM already holds). Needs AWS creds. |
| `check-secrets.mjs` | Read-only: verifies every name in `infra/lib/secret-params.json` exists in SSM and lists the missing ones — names only, never values. The deploy workflow runs it before `cdk deploy` and refuses to ship on a miss. `--list` prints the expected names without calling AWS. |

## Secrets: the list, and the order of operations

`infra/lib/secret-params.json` is the one list of runtime secrets (`.env` variable →
SSM parameter name). The CDK stack, `put-secrets.mjs` and `check-secrets.mjs` all
import it, so they cannot drift.

**Whenever that list gains a key, run `put-secrets.mjs --yes` against prod BEFORE the
PR merges.** Merge = deploy, and the deploy preflight refuses to run while any name is
missing from SSM — which is the point: on 2026-08-25 a merge that added eight names
with one seeded deployed green and every secret-using route 500'd in production.

```sh
# 1. add the key to infra/lib/secret-params.json and to .env / .env.example
# 2. seed prod (dry run first; prints names, never values)
AWS_PROFILE=callpilot node scripts/put-secrets.mjs --only NEW_KEY
AWS_PROFILE=callpilot node scripts/put-secrets.mjs --only NEW_KEY --yes
# 3. confirm what the deploy will see, then merge
AWS_PROFILE=callpilot node scripts/check-secrets.mjs
```

Rotating an existing key is the same `put-secrets.mjs --yes --only KEY` and needs no
deploy — running Lambdas pick the new value up within their cache TTL.
