# CallPilot MCP server — requirements

Let CallPilot users connect AI clients (claude.ai, Claude Desktop, Claude Code,
ChatGPT) to CallPilot over the Model Context Protocol: create phone-call tasks,
follow their progress, read reports — with the same auth, billing, and
compliance guarantees as the web app.

Status legend: each requirement is marked confirmed ✅ / pending ⏳ as it is
verified against the deployed system. Findings that contradict this spec get
folded back in, not worked around.

## Architecture

```
MCP client ──POST /mcp──▶ existing HTTP API ──▶ McpFn (no gateway authorizer)
                                                ├─ aws-jwt-verify (Cognito access token)
                                                └─ @modelcontextprotocol/sdk, stateless
                                                   Streamable HTTP → shared backend lib

OAuth discovery/registration ──▶ McpAuthFn:
  GET  /.well-known/oauth-protected-resource[/{proxy+}]    RFC 9728
  GET  /.well-known/oauth-authorization-server[/{proxy+}]  RFC 8414 → Cognito hosted domain
  GET  /.well-known/openid-configuration                   same document
  POST /oauth/register                                     RFC 7591 → CreateUserPoolClient
```

Cognito remains the authorization server (hosted domain `callpilot-login`,
authorization-code + PKCE, public clients). The API serves its own AS metadata
because Cognito's pool metadata lacks `registration_endpoint` and
`code_challenge_methods_supported`, both required by MCP clients. DCR mints
real Cognito app clients because Claude Code and ChatGPT connectors require
RFC 7591 registration and ignore pre-configured client ids.

## Functional requirements

### OAuth / discovery (PR 1)
- **FR1** ⏳ `POST/GET/DELETE /mcp` on the **existing** HTTP API serves MCP over
  Streamable HTTP, stateless (no session ids; GET/DELETE answer 405).
- **FR2** ⏳ Auth is OAuth 2.1 authorization-code + PKCE (S256) against the
  Cognito hosted domain; public clients only (`token_endpoint_auth_method:
  none`); scopes `openid email profile`; refresh tokens supported.
- **FR3** ⏳ `GET /.well-known/oauth-protected-resource` (and `/mcp` suffix
  variant) returns RFC 9728 metadata naming the API origin as authorization
  server. Unauthenticated `/mcp` requests get **401** with
  `WWW-Authenticate: Bearer …resource_metadata="…"`.
- **FR4** ⏳ `GET /.well-known/oauth-authorization-server` (+ proxy variant) and
  `GET /.well-known/openid-configuration` return RFC 8414 metadata with
  `issuer` = API origin, Cognito hosted-domain endpoints, pool `jwks_uri`,
  `registration_endpoint`, `code_challenge_methods_supported: ["S256"]`.
- **FR5** ⏳ `POST /oauth/register` implements RFC 7591: mints a Cognito public
  PKCE app client. Guardrails: redirect URIs must be https on an allowlisted
  host (`MCP_REDIRECT_HOSTS`, default claude.ai/claude.com/chatgpt.com/
  chat.openai.com/cursor.com/vscode.dev/windsurf.com + subdomains) or
  localhost http; identical registrations are deduped by fingerprint (DDB
  `DCR#<sha256>`); lifetime cap 500 clients (DDB counter) → 429; per-route
  throttle 1 rps / burst 5.

### Tools (PR 2)
All tools operate as the authenticated user and reuse the shared backend lib —
`createAndPlanTask`, `canSchedule`, ddb accessors — never parallel logic.
- **FR6** ⏳ `create_call_task` — description + businesses (1–10) + optional
  language/voice/context/budget/style; returns task id + polling guidance;
  quota/tier failures return the backend's own message plus an upgrade link.
- **FR7** ⏳ `get_task` — status, per-call summaries, report, web deep link;
  transcripts only on `include_transcripts: true`, trimmed (~40 turns /
  4000 chars per call). Description instructs ≥60 s between checks.
- **FR8** ⏳ `list_tasks` — trimmed rows, default limit 20.
- **FR9** ⏳ `cancel_call` — hang up an in-flight call.
- **FR10** ⏳ `get_account` — tier, minutes remaining, period end.
- **FR11** ⏳ `update_profile` — name/callback/knowledge; merges with current
  values (the lib overwrite semantics must not null unset fields).
- **FR12** ⏳ `create_schedule` / **FR13** ⏳ `list_schedules` / **FR14** ⏳
  `delete_schedule` — mirror the HTTP handlers including the Pro gate.
- **FR16** ✅ `get_call_recording` — a 15-minute presigned S3 link to one
  finished call's mp3. The mp3 is copied from ElevenLabs into a private
  `RecordingsBucket` on first request (objects expire after 30 days) because
  MCP access tokens can't use the web audio route. Added 2026-09 (v1 shipped
  without audio).

### Frontend (PR 3)
- **FR15** ⏳ A signed-in "Connect AI" page shows the MCP URL and per-client
  setup steps (claude.ai connector, Claude Desktop, Claude Code, ChatGPT).

## Non-functional requirements
- **NFR1** ⏳ The existing HTTP API is never replaced — its URL is pinned by the
  Stripe and ElevenLabs webhook dashboards. Routes are only added.
- **NFR2** ⏳ Billing, quota, tier limits, and EU disclose compliance are
  enforced solely by the shared lib code paths every tool calls.
- **NFR3** ⏳ Token separation: `/mcp` accepts only Cognito **access** tokens
  (web ID tokens rejected); web routes keep the existing JWT authorizer, which
  rejects MCP access tokens. `aws-jwt-verify` with `tokenUse: "access"`,
  `clientId: null` (DCR-minted ids are unbounded; pool membership is the trust
  boundary).
- **NFR4** ⏳ `POST /oauth/register` throttled to 1 rps / burst 5.
- **NFR5** ⏳ CI gates stay green: `npm run typecheck`, `npm test`,
  `npm run build`, `npm run synth`.
- **NFR6** ⏳ New Lambdas are registered in OpsMonitoring (`logErrorPattern:
  false` until their log groups exist, then enabled).
- **NFR7** — Accepted residual risks, documented not fixed in v1:
  - Cognito ignores RFC 8707 `resource` indicators; audience confusion is
    contained to CallPilot-owned clients (see NFR3).
  - The classic hosted UI has no consent screen; mitigated by the redirect-host
    allowlist (a token can only be delivered to an allowlisted app).
  - DCR clients are never garbage-collected (no last-used signal from Cognito);
    dedupe + the 500 cap bound growth.

## Verification
- PR 1: ✅ curl the three well-known docs (2026-08-05: all 200; issuer +
  `registration_endpoint` + PKCE S256 correct); ✅ register → client id,
  re-register → same id (dedupe), bad redirect → 400. ⏳ manual hosted-UI PKCE
  round-trip with a tier-`none` test account; decoded token has
  `token_use: "access"`.
- PR 2: ✅ bare `/mcp` POST → 401 + `WWW-Authenticate` with
  `resource_metadata` (2026-08-05). ⏳ MCP Inspector full OAuth dance
  (tools/list, get_account, create_call_task → actionable 402); Claude Code
  `claude mcp add --transport http`; claude.ai custom connector; web-app
  regression smoke (task detail, cancel).
- Final: ⏳ one real 1-number task on a comped account — create, cancel
  mid-call, poll to completion.

Deploy history note: v1 landed as #19 (OAuth) + #22 (server+tools, replaces
auto-closed #20) + #21 (Connect page), plus deploy fixes #24/#25 — per-route
`RouteSettings` needs PascalCase keys AND an explicit Stage→Route CFN
dependency (see `internal notes`).
