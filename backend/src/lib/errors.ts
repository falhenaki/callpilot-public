/**
 * An error whose message was written for the person using the app — quota and
 * billing limits, input validation, ownership checks, cancellations — and is
 * therefore safe to hand back in an API response or store on a task/call.
 *
 * Everything else (vendor payloads, missing-env-var messages, stack traces) is
 * internal: it belongs in CloudWatch, not in a response body. Handlers and
 * background workers use `userMessage` to make that split rather than reaching
 * for `err.message` directly.
 */
export class UserFacingError extends Error {}

/**
 * The copy to show a user for a failure: the error's own message when it was
 * written for them, otherwise `fallback`. The raw error is expected to have
 * been logged by the caller.
 */
export function userMessage(err: unknown, fallback: string): string {
  return err instanceof UserFacingError ? err.message : fallback;
}
