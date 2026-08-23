// Fails if the two copies of the transcript display helpers have drifted.
//
// backend/src/lib/transcriptDisplay.ts and frontend/src/transcript.ts must be
// byte-identical: the workspaces share no package (same as types.ts), and the
// report and the UI must never disagree about what an action says. Run by
// `npm run typecheck`, so CI catches a one-sided edit.
import { readFileSync } from "node:fs";

const A = "backend/src/lib/transcriptDisplay.ts";
const B = "frontend/src/transcript.ts";
const a = readFileSync(new URL(`../${A}`, import.meta.url), "utf8").split("\n");
const b = readFileSync(new URL(`../${B}`, import.meta.url), "utf8").split("\n");

const at = a.findIndex((line, i) => line !== b[i]);
if (at >= 0 || a.length !== b.length) {
  const line = at >= 0 ? at : Math.min(a.length, b.length);
  console.error(`${A} and ${B} have drifted, first at line ${line + 1}:`);
  console.error(`  ${A}: ${a[line] ?? "(end of file)"}`);
  console.error(`  ${B}: ${b[line] ?? "(end of file)"}`);
  console.error(`\nEdit one and copy it across whole:  cp ${A} ${B}`);
  process.exit(1);
}
console.log(`transcript display helpers in sync (${a.length} lines)`);
