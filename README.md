# CallPilot

An AI that phones businesses for you.

1. **Describe the job.** Claude asks a few questions until it knows who to call and what to ask.
2. **The AI makes the calls.** A voice agent calls each business, asks for prices or availability, and can negotiate.
3. **Get a report.** Claude reads the transcripts and recommends the best option.

Calls can also be scheduled, and everything works from Claude (or any AI assistant) through an MCP server.

## Architecture

![CallPilot architecture](docs/architecture.png)

- **AWS (one CDK stack):** a React site on S3 + CloudFront, Cognito logins, API Gateway, about 24 Lambda functions, and one DynamoDB table.
- **Anthropic Claude** runs the intake chat, plans the calls and writes the report.
- **ElevenLabs** is the voice on the call. **Telnyx** carries every call to the phone network. **Twilio** is a fallback.
- **Stripe** handles subscriptions. Users pay for call minutes.
- **MCP:** `/mcp` is one more route on the same API, so AI assistants can create and follow calls.

## Develop

```sh
npm ci              # once, from the repo root (npm workspaces)
npm run dev         # frontend locally
npm run typecheck   # all workspaces
npm test            # unit tests
```

Deploy to your own AWS account with `npm run deploy` after setup: see [`docs/DETAILS.md`](docs/DETAILS.md).

## More

- Setup, billing, data model, telephony and MCP details: [`docs/DETAILS.md`](docs/DETAILS.md)
- MCP spec: [`docs/mcp/REQUIREMENTS.md`](docs/mcp/REQUIREMENTS.md)
