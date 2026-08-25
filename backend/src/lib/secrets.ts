import { GetParameterCommand, SSMClient } from "@aws-sdk/client-ssm";

/**
 * Runtime secret access.
 *
 * Vendor credentials are NOT passed to Lambdas as environment variables — that
 * bakes their plaintext into the CloudFormation template, the CDK assets
 * bucket, `cdk.out/`, the deploy log and the Lambda console, where anyone with
 * console/CFN read access can read them and stack history keeps them forever.
 *
 * Instead each value lives in an SSM SecureString under `/callpilot/*`, set out
 * of band, and only the parameter NAME is baked into the template. The name
 * arrives in the environment as `<VAR>_PARAM` (e.g. `STRIPE_SECRET_KEY_PARAM`);
 * the value is fetched on first use and reused for the life of the container.
 */

const ssm = new SSMClient({});

/**
 * How long a fetched value is reused before the next read re-checks SSM.
 * Rotating a key is therefore a parameter update plus at most this long — no
 * redeploy, and no waiting for warm containers to cycle out. Even a Lambda
 * invoked continuously adds ~12 GetParameter calls an hour, which is nothing
 * against SSM's throughput.
 */
const TTL_MS = 5 * 60 * 1000;

interface CacheEntry {
  value: string;
  fetchedAt: number;
}

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<string>>();

async function fetchParameter(name: string): Promise<string> {
  const result = await ssm.send(
    new GetParameterCommand({ Name: name, WithDecryption: true }),
  );
  const value = result.Parameter?.Value;
  if (!value) throw new Error(`SSM parameter ${name} is missing or empty`);
  return value;
}

/**
 * Read an SSM SecureString, memoised per warm container (see TTL_MS).
 * Concurrent reads of the same parameter share one request.
 */
export async function getParameter(name: string): Promise<string> {
  const cached = cache.get(name);
  if (cached && Date.now() - cached.fetchedAt < TTL_MS) return cached.value;

  const pending = inFlight.get(name);
  if (pending) return pending;

  const request = fetchParameter(name)
    .then((value) => {
      cache.set(name, { value, fetchedAt: Date.now() });
      return value;
    })
    .catch((err: unknown) => {
      // A refresh that fails while we still hold a value keeps serving the old
      // one: an SSM blip shouldn't take down calls or billing. A first read
      // has nothing to fall back on, so it surfaces the error.
      if (!cached) throw err;
      console.warn(`SSM refresh for ${name} failed; using cached value`, err);
      return cached.value;
    })
    .finally(() => {
      inFlight.delete(name);
    });

  inFlight.set(name, request);
  return request;
}

/** Resolve the secret whose SSM parameter name is in `envVar`. */
async function fromEnv(envVar: string): Promise<string> {
  const name = process.env[envVar];
  if (!name) {
    throw new Error(
      `Missing ${envVar} — the Lambda needs the SSM parameter name in its environment (see infra/lib/callpilot-stack.ts).`,
    );
  }
  return getParameter(name);
}

export const getAnthropicApiKey = () => fromEnv("ANTHROPIC_API_KEY_PARAM");
export const getElevenLabsApiKey = () => fromEnv("ELEVENLABS_API_KEY_PARAM");
export const getElevenLabsWebhookSecret = () => fromEnv("ELEVENLABS_WEBHOOK_SECRET_PARAM");
export const getStripeSecretKey = () => fromEnv("STRIPE_SECRET_KEY_PARAM");
export const getStripeWebhookSecret = () => fromEnv("STRIPE_WEBHOOK_SECRET_PARAM");
export const getTwilioAuthToken = () => fromEnv("TWILIO_AUTH_TOKEN_PARAM");
export const getAdminPromoCode = () => fromEnv("ADMIN_PROMO_CODE_PARAM");
export const getResendApiKey = () => fromEnv("RESEND_API_KEY_PARAM");
