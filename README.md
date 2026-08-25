# CallPilot ☎️

A web app that makes phone calls to businesses on your behalf using an AI voice agent — for everyone who'd rather not pick up the phone.

**How it works (3 steps):**

1. **Describe the task** — an interactive, chat-style intake where Claude asks clarifying follow-ups (with clickable options) until it has the goal, the questions, and the businesses + numbers to call.
2. **The AI makes the calls** — one outbound call per business via ElevenLabs Conversational AI + Twilio. The agent gathers prices, availability, and can politely haggle.
3. **You get a report** — Claude reads the transcripts and writes a comparison report with a recommendation, so you just decide.

No download — it's a web app. Accounts via **Cognito**, subscriptions via **Stripe** (10 / 100 / 1,000 calls a month, plus Enterprise-by-quote), and an admin promo code that comps an account.

## Architecture

```
React SPA (S3 + CloudFront)  ──auth──►  Cognito User Pool
        │
        ▼
API Gateway (HTTP API)  ──[JWT authorizer on all /me, /tasks, /intake, /billing routes]
        │
        ├── POST /intake ─────────────► intake ── Claude (clarifying Q&A → finalized task)
        ├── GET  /me ─────────────────► getMe  (account + call quota)
        ├── POST /tasks ──────────────► createTask ──async──► planTask ── Claude (plan)
        ├── GET  /tasks ──────────────► listTasks (scoped to the user)
        ├── GET  /tasks/{id} ─────────► getTask                 │
        ├── POST /tasks/{id}/start ───► startTask ──► ElevenLabs Agents ──► Twilio ──► 📞
        │        (checks quota, charges 1 per business called)  │
        ├── POST /billing/checkout ───► Stripe Checkout    DynamoDB (single table)
        ├── POST /billing/portal ─────► Stripe Customer Portal
        ├── POST /billing/promo ──────► redeem admin comp code
        ├── POST /webhooks/stripe ────► stripeWebhook (sync subscription + reset monthly quota)
        └── POST /webhooks/elevenlabs ► webhook ◄── ElevenLabs post-call transcript
                                          │ (all calls done)
                                          └──async──► generateReport ── Claude (report)
```

- **Claude (`claude-opus-4-8`)** drives the conversational intake, plans each task, and writes the report (structured output via `messages.parse` + zod).
- **Cognito** handles sign-up/sign-in (email + password, email-verified). API Gateway's JWT authorizer validates the token before any authed Lambda runs; data is scoped to the user's `sub`.
- **Stripe** handles subscriptions (Checkout + Customer Portal); the webhook keeps the local `tier`/`callQuota` in sync and resets `callsUsed` on each new billing period.
- **ElevenLabs Agents Platform** handles the realtime voice loop (STT → LLM → TTS) via its **native Twilio integration** — no long-lived websocket compute, so everything stays serverless.
- **AWS**: Lambda (Node 20), DynamoDB (single table + 2 GSIs), API Gateway HTTP API, Cognito, S3 + CloudFront, all in CDK (TypeScript).

## Prerequisites

- Node.js 20+, an AWS account with CDK bootstrapped (`npx cdk bootstrap`)
- An **Anthropic API key**
- An **ElevenLabs** account with Conversational AI (Agents), and a **Twilio** phone number
- A **Stripe** account (test mode is fine) with three recurring monthly **Prices** — one each for the 10 / 100 / 1,000-call plans

### Stripe setup

1. In **Stripe → Product catalog**, create three products, each with a recurring **monthly** price. Copy the **Price IDs** (`price_…`) into `.env` (`STRIPE_PRICE_STARTER/PRO/SCALE`).
2. Copy your **secret key** (`sk_test_…`) into `STRIPE_SECRET_KEY`.
3. After the first deploy, add a webhook endpoint in **Stripe → Developers → Webhooks** pointing at the `StripeWebhookUrl` output, subscribed to `checkout.session.completed`, `invoice.paid`, `customer.subscription.updated`, and `customer.subscription.deleted`. Copy its **signing secret** (`whsec_…`) into `STRIPE_WEBHOOK_SECRET` and redeploy.

### Admin promo code

`ADMIN_PROMO_CODE` in `.env` is the code that comps an account (unlimited calls, bypasses Stripe). A strong default is in `.env.example` — **change it to your own**. Redeem it in-app under **Billing → "Have a code?"**. It's compared with a constant-time check and never returned to the client.

## Setup

### 1. ElevenLabs agent

1. Create an agent in **ElevenLabs → Agents**. Voice/LLM defaults are fine — CallPilot overrides the prompt per call.
2. In the agent's **Security** settings, enable overrides for **System prompt** and **First message** (required — calls are rejected otherwise).
3. Import your Twilio number under **Agents → Phone numbers** (ElevenLabs walks you through the Twilio SID/token). Note the **phone number ID**.
4. In **Settings → Webhooks**, create a **post-call webhook** (you'll fill in the URL after the first deploy) and note the **HMAC secret**.

### 2. Configure secrets

```sh
cp .env.example .env   # then fill in all values
```

> For production, move these into AWS Secrets Manager; `.env` → Lambda env vars keeps the MVP simple.

A missing value is only a warning during a local `npm run synth`/`npm run deploy`, so you can synth without a populated `.env`. The deploy workflow sets `STRICT_ENV=1`, which turns it into a synth error listing every missing var — an empty secret baked into the Lambdas would otherwise deploy green and only show up as broken billing/calls on live traffic. Set `STRICT_ENV=1` locally too when you want the same check.

### 3. Install & deploy

```sh
npm install

# First deploy (backend + Cognito + empty site bucket)
npm run deploy

# Wire up webhooks using the stack outputs:
#  - ElevenLabs post-call webhook → `ElevenLabsWebhookUrl`
#  - Stripe webhook → `StripeWebhookUrl` (then put its whsec_… in .env and redeploy)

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

Open the `WebUrl` output — that's your app. Sign up, redeem the admin promo code on the Billing page (or subscribe via Stripe test card `4242 4242 4242 4242`), then create a task.

### Local frontend dev

```sh
# same three VITE_ vars as above in frontend/.env.local
npm run dev
```

## Data model (DynamoDB single table)

| Entity | PK | SK | Indexes |
|---|---|---|---|
| Account | `USER#<sub>` | `ACCOUNT` | `GSI2` (`STRIPE#<customerId>`) — Stripe webhook lookup |
| Task | `TASK#<taskId>` | `META` | `GSI1` (`USER#<sub>`, `createdAt`) — list a user's tasks |
| Call | `TASK#<taskId>` | `CALL#<callId>` | `GSI2` (`CONV#<conversationId>`) — ElevenLabs webhook lookup |
| Report | `TASK#<taskId>` | `REPORT` | — |

Plans → quota: Starter 10, Pro 100, Scale 1,000 calls/month; comped = unlimited. One call = one business dialed; quota is charged in `startTask` only for calls that actually launch.

Task lifecycle: `planning → ready → calling → generating_report → completed` (or `failed`).

## Notes & known limitations (MVP)

- **Secrets in env vars**: keys are passed to Lambdas as plaintext env vars from `.env`. For production move them to Secrets Manager / SSM and grant read access instead.
- **Stuck calls**: if ElevenLabs never delivers a post-call webhook (rare), a task can stay in `calling`. A scheduled sweeper Lambda that polls the ElevenLabs conversation API would fix this.
- **Concurrency**: `startTask` dials all businesses back-to-back; ElevenLabs/Twilio handle the parallel calls.
- The voice agent is instructed to identify itself as an AI when asked and never to commit to purchases/bookings unless the task explicitly authorizes it. Check local regulations on automated/recorded calls for your region before real-world use.
