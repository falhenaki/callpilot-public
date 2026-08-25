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
| `put-secrets.mjs` | Pushes the secrets in `../.env` to SSM SecureStrings under `/callpilot/*`, where the Lambdas read them. Dry run unless `--yes`. Needs AWS creds. |
