// PreToolUse hook for the ui-check subagent, which looks at the app but must not change it.
// - Only pages on this machine can be opened.
// - Screenshots must be named .playwright-mcp/<name>.png. The server saves a bare name in the folder
//   it runs from (the repo root), so the git-ignored folder has to be part of the name.
// - Clicks, keys and scripts that would save, delete or send data are refused. The click check
//   goes by the agent's description of the element, so it is a safety net, not a guarantee.
import { readFileSync } from "node:fs";

const LOCAL_URL = /^(about:blank$|https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$))/i;
const SCREENSHOT_NAME = /^\.playwright-mcp[\\/]\w[\w.-]*\.(png|jpe?g)$/i;
// Buttons that save or delete: form submits, the confirm button in a delete dialog, Mark done
// and the follow-up checkboxes. Row buttons such as "Delete Acme Corp" only open a dialog.
const COMMITS = /\b(save|submit|confirm|log activity|mark (not )?done|checkbox)\b|^\s*delete(\s+button)?\s*$/i;
// Enter submits a form; Space picks up and drops a pipeline card.
const COMMIT_KEYS = new Set(["Enter", " ", "Space", "Spacebar"]);
const SENDS_OR_WIPES =
  /\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource)\b|import\s*\(|\.submit\s*\(|localStorage\.(clear|removeItem)|indexedDB|document\.cookie\s*=/;

function reason(tool, input) {
  switch (tool.replace(/^mcp__playwright__/, "")) {
    case "browser_navigate":
      return LOCAL_URL.test(input.url ?? "") ? null : `only the local app can be opened, not ${input.url}`;
    case "browser_take_screenshot":
      return SCREENSHOT_NAME.test(input.filename ?? "")
        ? null
        : `name the screenshot .playwright-mcp/<name>.png, such as .playwright-mcp/dashboard-dark.png, so git ignores it (got ${input.filename ?? "no filename"})`;
    case "browser_click":
      return COMMITS.test(input.element ?? "")
        ? `clicking "${input.element}" would save or delete data; cancel or press Escape instead`
        : null;
    case "browser_press_key":
      return COMMIT_KEYS.has(input.key) ? `the ${input.key} key can submit a form or move a pipeline card` : null;
    case "browser_type":
      return input.submit ? "typing with submit would submit a form; type without submit" : null;
    case "browser_evaluate":
      return SENDS_OR_WIPES.test(input.function ?? "")
        ? "page scripts may read the page but not send requests or clear storage"
        : null;
    default:
      return null;
  }
}

const { tool_name: tool = "", tool_input: input = {} } = JSON.parse(readFileSync(0, "utf8"));
const why = reason(tool, input);
if (why) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `ui-check doesn't change anything: ${why}.`,
      },
    }),
  );
}
