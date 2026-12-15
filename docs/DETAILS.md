# CallPilot: full details

The long-form reference: setup, billing, data model, telephony and MCP. The short version is [`../README.md`](../README.md).


A web app that makes phone calls to businesses on your behalf using an AI voice agent — for everyone who'd rather not pick up the phone.

**How it works (3 steps):**

1. **Describe the task** — an interactive, chat-style intake where Claude asks clarifying follow-ups (with clickable options) until it has the goal, the questions, and the businesses + numbers to call.
2. **The AI makes the calls** — one outbound call per business via ElevenLabs Conversational AI. Creating the task plans *and* launches the calls; there is no separate "start" step. The agent gathers prices, availability, and can politely haggle.
3. **You get a report** — Claude reads the transcripts and writes a comparison report with a recommendation, so you just decide.

Calls can also be **scheduled** (one-off or recurring cron), and the whole thing is exposed as a **remote MCP server** so Claude (or any MCP client) can place and follow calls for you.

No download — it's a web app. Accounts via **Cognito**, subscriptions via **Stripe** (call *minutes* per month, plus Enterprise-by-quote), plus promo codes that grant trial minutes or comp an account outright.

## Architecture

```
React SPA (S3 + CloudFront)  ──auth──►  Cognito User Pool
        │
        ▼
API Gateway (HTTP API)  ──[JWT authorizer on all /me, /tasks, /schedules, /billing routes]
        │
        ├── POST /intake ─────────────────► intake ── Claude (clarifying Q&A → finalized task)
        │        (public + throttled — anonymous visitors can draft a call)
        ├── GET  /me ─────────────────────► getMe (account + minute balance)
        ├── PUT  /me/profile ─────────────► updateProfile (name / callback number / knowledge)
        ├── POST /tasks ──────────────────► createTask ──async──► planTask ── Claude (plan)
        │        (checks the minute balance)                          │
        ├── GET  /tasks ──────────────────► listTasks (scoped to the user)   └──► ElevenLabs Agents
        ├── GET  /tasks/{taskId} ─────────► getTask (also reconciles in-flight calls)   │
        ├── GET  /tasks/{taskId}/calls/{callId}/audio ──► getCallAudio (mp3 link)      ▼
        ├── POST /tasks/{taskId}/calls/{callId}/cancel ─► cancelCall (hang up)
        │                                                        Twilio │ SIP trunk ──► 📞
        ├── POST /schedules ──────────────► createSchedule (one-off or cron; Pro+)
        ├── GET  /schedules ──────────────► listSchedules
        ├── DELETE /schedules/{scheduleId} ► deleteSchedule
        ├── POST /billing/checkout ───────► Stripe Checkout       DynamoDB (single table)
        ├── POST /billing/portal ─────────► Stripe Customer Portal
        ├── POST /billing/promo ──────────► redeemPromo (admin comp code or a trial code)
        ├── GET  /.well-known/oauth-protected-resource[/{proxy+}] ─┐
        ├── GET  /.well-known/oauth-authorization-server[/{proxy+}]├► mcpAuth (OAuth discovery)
        ├── GET  /.well-known/openid-configuration ────────────────┤
        ├── POST /oauth/register ─────────────────────────────────┘ (RFC 7591 DCR, throttled)
        ├── POST|GET|DELETE /mcp ─────────► mcp (MCP server; verifies tokens in-Lambda)
        ├── POST /webhooks/stripe ────────► stripeWebhook (sync subscription + reset the balance)
        └── POST /webhooks/elevenlabs ────► elevenLabsWebhook ◄── ElevenLabs post-call transcript
                                              │ (charges the call, then: all calls done?)
                                              └──async──► generateReport ── Claude (report)

EventBridge (every minute) ──► sweepCalls   (ends over-budget calls, reconciles active tasks, dials queued calls)
EventBridge (every minute) ──► runSchedules (fires due schedules ──► planTask)
```

- **Claude** drives the conversational intake (`claude-haiku-4-5`), plans each task and writes the report (`claude-opus-4-8`, structured output via `messages.parse` + zod).
- **Cognito** handles sign-up/sign-in (email + password, email-verified). API Gateway's JWT authorizer validates the token before any authed Lambda runs; data is scoped to the user's `sub`. A hosted domain (`callpilot-login`) serves `/oauth2/*` for MCP connectors only — the web app uses its own login UI.
- **Stripe** handles subscriptions (Checkout + Customer Portal); the webhook keeps the local `tier`/`secondsQuota` in sync and resets `secondsUsed` on each new billing period.
- **ElevenLabs Agents Platform** handles the realtime voice loop (STT → LLM → TTS) over one of two telephony paths — its native **Twilio** integration, or a **SIP trunk** for calls that must navigate a phone menu (see [Telephony](#telephony-twilio-vs-sip-trunk)). No long-lived websocket compute, so everything stays serverless.
- **MCP**: the same backend is exposed as a remote Model Context Protocol server at `POST /mcp` (stateless Streamable HTTP), with OAuth discovery + dynamic client registration so any MCP client can connect. See [`docs/mcp/REQUIREMENTS.md`](mcp/REQUIREMENTS.md).
- **AWS**: Lambda (Node 20, arm64), DynamoDB (single table + 4 GSIs), API Gateway HTTP API, Cognito, EventBridge, SQS (DLQs for the scheduled Lambdas), S3 + CloudFront, CloudWatch alarms — all in CDK (TypeScript).

## Prerequisites

- Node.js 20+, an AWS account with CDK bootstrapped (`npx cdk bootstrap`)
- An **Anthropic API key**
- An **ElevenLabs** account with Conversational AI (Agents), and a **Twilio** phone number
- Optional: a **SIP trunk** number imported into ElevenLabs — required only if you want the agent to key its way through phone menus (DTMF does not work over Twilio Native)
- A **Stripe** account (test mode is fine) with three recurring monthly **Prices** — one each for the Starter / Pro / Scale plans

### Stripe setup

1. In **Stripe → Product catalog**, create three products, each with a recurring **monthly** price. Copy the **Price IDs** (`price_…`) into `.env` (`STRIPE_PRICE_STARTER/PRO/SCALE`) — these are not secrets and are deployed as Lambda env vars.
2. Put your **secret key** (`sk_test_…`) into `STRIPE_SECRET_KEY` in `.env`, then push it to SSM (see [Secrets](#secrets)).
3. After the first deploy, add a webhook endpoint in **Stripe → Developers → Webhooks** pointing at the `StripeWebhookUrl` output, subscribed to `checkout.session.completed`, `invoice.paid`, `customer.subscription.updated`, and `customer.subscription.deleted`. Push its **signing secret** (`whsec_…`) to `/callpilot/stripe-webhook-secret`. No redeploy needed — the webhook Lambda re-reads it within minutes.

Starter checkout starts a **7-day free trial** (the card is collected but not charged). While trialing, the account gets a reduced balance (`STARTER_TRIAL_SECONDS = 600`, i.e. 10 minutes); the full Starter bundle is granted when the first payment lands.

### Promo codes

Two kinds, both redeemed at **Billing → "Have a code?"** (`POST /billing/promo`):

- **Admin comp code** — lives in SSM at `/callpilot/admin-promo-code` (see [Secrets](#secrets)). Comps an account outright (unlimited minutes, bypasses Stripe). A strong default is in `.env.example` — **change it to your own**. It's compared with a constant-time check and never returned to the client.
- **Trial codes** — DynamoDB items minted out of band by an operator script (not included), each granting a fixed bundle of minutes with a redemption cap and expiry. Redemption is transactional (one marker per redeemer), so a code can't be double-spent or over-redeemed. They only apply to accounts without an active plan.

## Setup

### 1. ElevenLabs agent

1. Create an agent in **ElevenLabs → Agents**. Voice/LLM defaults are fine — CallPilot overrides the prompt per call.
2. In the agent's **Security** settings, enable overrides for **System prompt** and **First message** (required — calls are rejected otherwise).
3. Import your Twilio number under **Agents → Phone numbers** (ElevenLabs walks you through the Twilio SID/token). Note the **phone number ID** → `ELEVENLABS_PHONE_NUMBER_ID`.
4. Optional: import a **SIP trunk** number the same way and put its id in `ELEVENLABS_SIP_PHONE_NUMBER_ID`. Leave it unset and every call goes over Twilio — menu-guarded numbers stay unreachable.
5. In **Settings → Webhooks**, create a **post-call webhook** (you'll fill in the URL after the first deploy) and note the **HMAC secret**.

### 2. Configure

```sh
cp .env.example .env   # then fill in all values
```

`.env` carries two kinds of value, and they take different paths to production:

- **Non-secret config** — price ids, agent / phone-number ids, `TWILIO_ACCOUNT_SID` — is read by CDK at synth time and deployed as plain Lambda environment variables.
- **Secrets** — every API key, webhook signing secret and the admin comp code — is **not** deployed. See below.

#### Secrets

Credentials live in SSM SecureStrings under `/callpilot/*`, set out of band. Only the parameter *name* is rendered into the CloudFormation template; each Lambda is granted `ssm:GetParameter` on exactly the parameters it needs and fetches the value at runtime (`backend/src/lib/secrets.ts`, cached per warm container).

Push the secrets from `.env` into SSM once, with AWS creds for the CallPilot account:

```sh
AWS_PROFILE=callpilot node scripts/put-secrets.mjs         # dry run — prints what would change
AWS_PROFILE=callpilot node scripts/put-secrets.mjs --yes   # write
```

| Parameter | From `.env` |
| --- | --- |
| `/callpilot/anthropic-api-key` | `ANTHROPIC_API_KEY` |
| `/callpilot/elevenlabs-api-key` | `ELEVENLABS_API_KEY` |
| `/callpilot/elevenlabs-webhook-secret` | `ELEVENLABS_WEBHOOK_SECRET` |
| `/callpilot/stripe-secret-key` | `STRIPE_SECRET_KEY` |
| `/callpilot/stripe-webhook-secret` | `STRIPE_WEBHOOK_SECRET` |
| `/callpilot/twilio-auth-token` | `TWILIO_AUTH_TOKEN` |
| `/callpilot/admin-promo-code` | `ADMIN_PROMO_CODE` |
| `/callpilot/resend-api-key` | `RESEND_API_KEY` (verification emails) |

**Rotating a key needs no redeploy** — put the new value (`scripts/put-secrets.mjs --yes --only STRIPE_SECRET_KEY`, or `aws ssm put-parameter --overwrite`) and running Lambdas pick it up within a few minutes.

A missing value is only a warning during a local `npm run synth`/`npm run deploy`, so you can synth without a populated `.env`. The deploy workflow sets `STRICT_ENV=1`, which turns it into a synth error listing every missing var — an empty secret baked into the Lambdas would otherwise deploy green and only show up as broken billing/calls on live traffic. Set `STRICT_ENV=1` locally too when you want the same check.

### 3. Install & deploy

```sh
npm install

# Push the secrets to SSM (once; see "Secrets" above)
AWS_PROFILE=callpilot node scripts/put-secrets.mjs --yes

# First deploy (backend + Cognito + empty site bucket)
npm run deploy

# Wire up webhooks using the stack outputs:
#  - ElevenLabs post-call webhook → `ElevenLabsWebhookUrl`
#  - Stripe webhook → `StripeWebhookUrl` (put its whsec_… in .env, then
#    `node scripts/put-secrets.mjs --yes --only STRIPE_WEBHOOK_SECRET` — no redeploy)

# Build the frontend against the deployed API + Cognito, then redeploy to publish it
cat > frontend/.env.local <<EOF
VITE_API_URL=<ApiUrl output>
VITE_USER_POOL_ID=<UserPoolId output>
VITE_USER_POOL_CLIENT_ID=<UserPoolClientId output>
VITE_ENTERPRISE_EMAIL=you@yourdomain.com
EOF
npm run build
npm run deploy
```

Open the `WebUrl` output — that's your app. Sign up, redeem the admin promo code on the Billing page (or subscribe via Stripe test card `4242 4242 4242 4242`), then create a task. The `McpUrl` output is the MCP endpoint to hand to an MCP client.

### Local frontend dev

```sh
# same VITE_ vars as above in frontend/.env.local
npm run dev
```

## Tests

```sh
npm run typecheck   # all three workspaces
npm test            # vitest, from the repo root
```

Both are CI gates: the deploy workflow runs `npm run typecheck` and then `npm test`, and a failure in either stops the deploy before any AWS credentials are assumed.

`npm test` is a **unit** suite (vitest, `backend/src/**/*.test.ts`) over the pure helpers where a mistake costs money or dials the wrong number — phone normalization and task validation, billable seconds and quota maths, plan gating, the ElevenLabs webhook signature check, voice/language resolution, telephony-provider routing, EU AI-Act disclosure detection, and cron parsing. Nothing in it touches AWS, Stripe or ElevenLabs, so it needs no credentials and no network; keep it that way. Placing a real call is still a manual step (`scripts/*.mjs`).

## Data model (DynamoDB single table)

| Entity | PK | SK | Indexes |
|---|---|---|---|
| Account | `USER#<sub>` | `ACCOUNT` | `GSI2` (`STRIPE#<customerId>`) — Stripe webhook lookup |
| Task | `TASK#<taskId>` | `META` | `GSI1` (`USER#<sub>`, `createdAt`) — list a user's tasks |
| Call | `TASK#<taskId>` | `CALL#<callId>` | `GSI2` (`CONV#<conversationId>`) — ElevenLabs webhook lookup; `GSI4` — sparse: `CALL_ACTIVE` (by `startedAt`) while in flight, for the budget sweep; `CALL_QUEUED` (by `queueKey`) while waiting for a line |
| Report | `TASK#<taskId>` | `REPORT` | — |
| Schedule | `USER#<sub>` | `SCHED#<scheduleId>` | `GSI3` (`SCHED_DUE`, `nextRunAt`) — due schedules for the tick |
| Promo code | `PROMO#<CODE>` | `META` | — |
| Promo redemption | `PROMO#<CODE>` | `USER#<sub>` | — |

Four GSIs: **GSI1** lists a user's tasks by recency, **GSI2** does both webhook lookups (Stripe customer → account, ElevenLabs conversation → call), **GSI3** finds active schedules whose next run is due, and **GSI4** is sparse — a call is written into it only while it is queued or in flight and removed the moment it ends, so the every-minute sweep and the dial queue query a handful of rows instead of scanning the table.

Task lifecycle: `planning → calling → generating_report → completed` (or `failed`). Call lifecycle: `pending → queued → calling → completed | failed` (`queued` = waiting for one of the `CALL_CONCURRENCY_CAP` lines; a task stays `calling` while any of its calls is queued) — there is no separate `canceled` status, so a call you hang up via `cancelCall` (or one the sweeper kills for exceeding its budget) ends as `failed`, or as `completed` if reconciliation finds it had already produced a conversation.

## Plans & billing (call minutes)

Billing is **per second of call time**, not per call. Constants live in `backend/src/lib/accounts.ts`:

| Tier | Minutes / period | Numbers per task | Scheduling |
|---|---|---|---|
| `none` (new account) | 0 — no calls until a plan or promo code | — | — |
| `trial` (promo code) | whatever the code granted | 1 | no |
| Starter, trialing | 10 (`STARTER_TRIAL_SECONDS = 600`s) | 1 | no |
| Starter | 60 | 1 | no |
| Pro | 180 | 5 | yes |
| Scale | 800 | 10 | yes |
| Comped (admin code) | unlimited | 10 | yes |

- A **token** is 5 minutes (`TOKEN_SECONDS = 300`) — plans grant whole tokens.
- Each call is charged `max(MIN_BILLABLE_SECONDS, actual seconds)` — a 2-minute minimum, so a 40-second call still counts as 2 minutes.
- The balance is charged **when a call completes** (from the post-call webhook, or from reconciliation if the webhook never arrives) — never up front. `createTask` only checks that a balance exists; each call is budgeted when it is actually dialled: the balance left at that moment, split across the task's calls that have yet to finish.
- Redeeming a trial code puts the account on tier `trial` with the bundle the code was minted with; a second code stacks on top of any unused trial minutes rather than resetting usage.

## Telephony: Twilio vs SIP trunk

> **Update (PR #81):** every call now goes over the SIP trunk. `chooseProvider()` falls back to Twilio only when `ELEVENLABS_SIP_PHONE_NUMBER_ID` is unset. The rest of this section describes the older per-task choice.

Two outbound paths, chosen per task in `backend/src/lib/calls.ts`:

- **`twilio`** — ElevenLabs' native Twilio integration. The default, and the number people see on caller ID. Calls can be hung up mid-flight (Twilio REST), so per-call time budgets are enforceable.
- **`sip_trunk`** — used only when the planner sets `expectsPhoneMenu` on the plan, because **DTMF only works here**. On Twilio Native, keypad presses never reach the far end: `play_keypad_touch_tone` reports success while the IVR sits unresponsive, and ElevenLabs' own docs say out-of-band DTMF is ignored for Twilio Native calls. A phone menu is unnavigable on Twilio at any setting.

The trade-off: a SIP-trunk call **cannot be ended early** (no provider hangup API), so it runs to the agent's own 600-second cap. CallPilot therefore only takes the trunk when a full-length call is already affordable (comped, or a per-call budget ≥ the cap) — otherwise it stays on Twilio and accepts that the menu will defeat the agent, because overspending someone's balance is the worse failure. With `ELEVENLABS_SIP_PHONE_NUMBER_ID` unset, everything goes over Twilio.

## Schedules

Pro-and-above accounts can schedule calls (`canSchedule`), one-off (`runAt`) or recurring (`cron` + IANA timezone). A `runSchedules` Lambda ticks every minute off EventBridge, queries GSI3 for due schedules, spawns a task through the normal create → plan → call path, then advances the schedule to its next occurrence (or deactivates a one-off). With `rememberPrevious`, the previous run's call summaries are fed to the planner as context, so a recurring check-in call picks up where the last one left off. Schedules for accounts that have dropped below Pro are skipped and advanced rather than fired.

## MCP server

`POST /mcp` is a stateless Streamable HTTP MCP server exposing the same capabilities as the web app: `create_call_task`, `get_task`, `list_tasks`, `cancel_call`, `get_account`, `update_profile`, `create_schedule`, `list_schedules`, `delete_schedule`.

Auth is standard MCP OAuth: an unauthenticated request gets a `401` whose `WWW-Authenticate` header points at `/.well-known/oauth-protected-resource`, the client discovers the authorization server via `/.well-known/oauth-authorization-server`, registers itself through `POST /oauth/register` (RFC 7591 dynamic client registration, which mints a real Cognito app client), and signs the user in through the Cognito hosted domain. The `/mcp` route deliberately has **no** gateway authorizer — tokens are verified in-Lambda (`backend/src/lib/mcpAuth.ts`) so the 401-with-metadata handshake works and DCR-minted clients pass. `/oauth/register` is throttled to 1 rps. The in-app **Connect AI** page shows the URL to paste into a client. Full spec: [`docs/mcp/REQUIREMENTS.md`](mcp/REQUIREMENTS.md).

## Notes & known limitations (MVP)

- **Stuck calls**: covered by the every-minute `sweepCalls` Lambda, which reconciles active tasks against the ElevenLabs conversation API — so a missing post-call webhook no longer strands a task in `calling`.
- **SIP-trunk budgets aren't enforceable**: there is no hangup API for a trunk call, so a call on that path runs to the agent's 600s cap. `chooseProvider` only takes the trunk when that's affordable, and the sweeper logs loudly if it ever ends up unable to enforce a budget.
- **Concurrency**: at most `CALL_CONCURRENCY_CAP` calls (default 10) are in flight at once across *all* tasks and users. `launchTaskCalls` queues every call; `dispatchQueuedCalls` dials them as slots free up — on launch, when a call ends (post-call webhook) and every minute (`sweepCalls`). The queue is ordered so one large task cannot starve another user's call. A call the provider still refuses for capacity is re-queued (up to 8 attempts) rather than failed.
- The voice agent is instructed to identify itself as an AI when asked and never to commit to purchases/bookings unless the task explicitly authorizes it. Disclosure is forced automatically for destinations in the EU/EEA (`backend/src/lib/compliance.ts`) and cannot be stripped by a client. Check local regulations on automated/recorded calls for your region before real-world use.
- Outbound-calling scripts in `scripts/` place **real calls** and refuse to run in CI or non-interactively without `--yes`.
