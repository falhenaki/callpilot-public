# scripts/

One-off operator scripts. They read `../.env` directly and are meant to be run by
hand, from a developer machine, with a human watching.

> **The call scripts place REAL outbound phone calls to real people. Never run them
> in automation** — not in CI, not from an agent loop, not on a schedule. A stray
> `node` invocation here is an unsolicited call to whoever is on the other end.

## Calling scripts

No destination is hard-coded. Every calling script resolves the number to dial
through `lib/require-destination.mjs`, which exits `1` with usage text unless the
invocation is deliberate:

```sh
node scripts/call-voice-test.mjs +15550000000
```

- the number is taken from the first argument, or from `TEST_CALL_TO`;
- `TEST_CALL_TO` is ambient — a shell profile or a job config can export it — so
  that path additionally requires `--yes`, which puts the intent to call on the
  command line where it is visible;
- a non-interactive shell (no TTY on stdin) also requires `--yes`;
- if `CI` is set the script refuses outright, with no override.

| Script | What it does |
| --- | --- |
| `call-voice-test.mjs` | Voice/latency test call — dial your own number. |

Each carries a scripted persona in its `prompt` template, and those personas still
address the recipient by name. Edit the prompt as well as passing a number before
you dial someone new.

**Caller ID:** `call-voice-test.mjs` and `call-friendly-nudge-ar.mjs` prefer
`ELEVENLABS_PHONE_NUMBER_ID_IE1` — a number imported on the ElevenLabs ie1 / Dublin
routing edge, which gives a shorter media path to KSA. It is optional; unset, they
fall back to `ELEVENLABS_PHONE_NUMBER_ID` like the others. Both keys are documented
in `.env.example`.

## Non-calling scripts

These do not phone anyone.

| Script | What it does |
| --- | --- |
| `check-call.mjs` | Read-only: fetch a conversation's status + transcript. Takes a conversation id. |
| `create-promo.mjs` | Mints a trial promo code in DynamoDB. Needs AWS creds. |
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
