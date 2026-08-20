// Shared entry guard for the scripts that place REAL outbound calls.
//
// One copy of the usage text and the E.164 regex, so they can't drift apart, and
// one place that decides whether this invocation is deliberate enough to dial a
// human. The rules:
//
//   - the number comes from argv, or from TEST_CALL_TO with an explicit --yes;
//   - a non-interactive shell (no TTY) must pass --yes;
//   - CI refuses outright — these scripts must never run in automation.
//
// TEST_CALL_TO is ambient: it can be exported by a shell profile or a job config
// and then every one of these scripts would dial silently. Requiring --yes on that
// path means the intent to call always appears on the command line.

const E164 = /^\+[1-9]\d{6,14}$/;

function fail(scriptName, message) {
  console.error(
    `${message}\n\n` +
    `usage: node scripts/${scriptName} <+E164> [--yes]\n` +
    `   or: TEST_CALL_TO=<+E164> node scripts/${scriptName} --yes\n\n` +
    "Places a REAL outbound phone call to whoever answers that number.\n" +
    "Never run this in automation. See scripts/README.md.",
  );
  process.exit(1);
}

/**
 * Resolve and validate the number to dial, or exit(1) with usage text.
 * @param {string} scriptName basename of the calling script, for the usage text
 * @returns {string} a validated E.164 number
 */
export function requireDestination(scriptName) {
  const argv = process.argv.slice(2);
  const yes = argv.includes("--yes");
  const fromArgv = argv.find((a) => a !== "--yes");
  const to = fromArgv || process.env.TEST_CALL_TO || "";

  if (!to) fail(scriptName, "No destination given.");
  if (!E164.test(to)) fail(scriptName, `Not an E.164 number: ${to}`);

  if (process.env.CI) {
    fail(scriptName, "Refusing to dial: CI is set. These scripts never run in automation.");
  }
  if (!fromArgv && !yes) {
    fail(scriptName, "Refusing to dial a number that came from the ambient TEST_CALL_TO env var. Pass it on the command line, or add --yes.");
  }
  if (!process.stdin.isTTY && !yes) {
    fail(scriptName, "Refusing to dial from a non-interactive shell without --yes.");
  }

  return to;
}
