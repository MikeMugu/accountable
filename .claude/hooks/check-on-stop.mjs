// Stop hook: runs `npm run check:quick` when the agent finishes a turn, and sends any failure
// back to it to fix. It blocks only once: when the agent is already continuing because of this
// hook (stop_hook_active), it lets it stop, so it can never loop.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const MAX_LINES = 120;

const event = JSON.parse(readFileSync(0, "utf8") || "{}");
if (event.stop_hook_active) process.exit(0);

const run = spawnSync("npm run check:quick", {
  cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd(),
  shell: true,
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
  env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
});
if (run.status === 0) process.exit(0);

const COLOUR_CODES = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");
const output = `${run.stdout ?? ""}${run.stderr ?? ""}`.replace(COLOUR_CODES, "");
const tail = output.trimEnd().split("\n").slice(-MAX_LINES).join("\n");

process.stdout.write(
  JSON.stringify({
    decision: "block",
    reason: `npm run check:quick failed. Fix the cause without weakening any rule, then finish. The last ${MAX_LINES} lines of its output:\n\n${tail}`,
  }),
);
