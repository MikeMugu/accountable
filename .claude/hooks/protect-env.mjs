// PreToolUse hook: refuses any change to .env files, which hold real local secrets.
// Covers the file tools and shell commands that would write, move or delete a .env file.
// .env.example is allowed: it is committed and holds no secrets.
import { readFileSync } from "node:fs";

const ENV_FILE = /^\.env(\.[\w.-]+)?$/;
const ENV_IN_COMMAND = /(^|[\s'"=/\\])\.env(\.[\w.-]+)?(?=$|[\s'";|&)<>])/g;
const WRITES =
  /(>|\btee\b|\bsed\s+-i|\bperl\s+-p?i|\b(cp|mv|rm|del|touch|truncate|dd|install|ln)\b|Set-Content|Add-Content|Out-File|Clear-Content|Remove-Item|Move-Item|Copy-Item|New-Item|Rename-Item|WriteAll)/i;

function isEnvFile(path) {
  const name = String(path).split(/[\\/]/).pop();
  return ENV_FILE.test(name) && name !== ".env.example";
}

function commandTouchesEnv(command) {
  const mentions = [...command.matchAll(ENV_IN_COMMAND)].filter((m) => m[0].trim() !== "");
  const envFiles = mentions.map((m) => `.env${m[2] ?? ""}`).filter(isEnvFile);
  return envFiles.length > 0 && WRITES.test(command);
}

function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: reason,
      },
    }),
  );
}

const { tool_name: tool, tool_input: input = {} } = JSON.parse(readFileSync(0, "utf8"));
const path = input.file_path ?? input.notebook_path;

if (path && isEnvFile(path)) {
  deny(`${tool} on ${path} is blocked: .env files hold local secrets and must be edited by a person.`);
} else if (typeof input.command === "string" && commandTouchesEnv(input.command)) {
  deny("This command would change a .env file, which holds local secrets. A person must edit it.");
}
