// PreToolUse hook for the reviewer subagent: lets through only shell commands that read.
// Each part of a command (split on |, &&, || and ;) must start with an allowed program, and git
// must use a subcommand that only reads. Writes, command substitution and redirects into files
// are refused, with a reason the agent can act on.
import { readFileSync } from "node:fs";

const READERS = new Set([
  "cat",
  "head",
  "tail",
  "wc",
  "grep",
  "rg",
  "ls",
  "find",
  "sort",
  "uniq",
  "cut",
  "tr",
  "echo",
  "pwd",
  "cd",
  "diff",
  "stat",
  "file",
  "basename",
  "dirname",
  "true",
]);
const FIND_WRITES = /^-(exec|execdir|ok|okdir|delete|fprint|fprint0|fprintf|fls)$/;

const GIT_READERS = new Set([
  "diff",
  "log",
  "show",
  "status",
  "rev-parse",
  "merge-base",
  "ls-files",
  "ls-tree",
  "blame",
  "grep",
  "cat-file",
  "shortlog",
  "describe",
  "name-rev",
  "for-each-ref",
  "show-ref",
  "rev-list",
  "branch",
  "tag",
  "stash",
  "reflog",
  "remote",
]);
// Options that write a file, run a program or start a pager on some git subcommands.
const GIT_WRITES = /^(--output(=.*)?|--ext-diff|-O.*|--open-files-in-pager(=.*)?)$/;
const BRANCH_CHANGES =
  /^(-[dDmMcCfu]|--(delete|move|copy|force|set-upstream-to.*|unset-upstream|edit-description|track.*))$/;
const BRANCH_LISTS =
  /^(-[lavr]+|--(list|all|remotes|verbose|contains|no-contains|merged|no-merged|points-at|show-current|format.*|sort.*))$/;

/** Splits a command into parts and words, honouring quotes. Returns null if it can't be read safely. */
function parse(command) {
  if (/`|\$\(|<\(|>\(/.test(command)) return { error: "command substitution is not allowed" };
  const safeRedirects = /\s*(2>&1|>&2|1>&2|2>\s*\/dev\/null|>\s*\/dev\/null)/g;
  const parts = [[]];
  let word = null;
  let quote = null;
  const text = command.replace(safeRedirects, " ");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = null;
      else word += c;
    } else if (c === "'" || c === '"') {
      quote = c;
      word ??= "";
    } else if (/\s/.test(c) && c !== "\n") {
      if (word !== null) parts.at(-1).push(word);
      word = null;
    } else if ("|&;\n".includes(c)) {
      if (word !== null) parts.at(-1).push(word);
      word = null;
      if (c === "&" && text[i + 1] !== "&") return { error: "running in the background is not allowed" };
      if (text[i + 1] === c) i++;
      parts.push([]);
    } else if (c === ">") {
      return { error: "redirecting output into a file is not allowed" };
    } else {
      word = (word ?? "") + c;
    }
  }
  if (quote) return { error: "unbalanced quotes" };
  if (word !== null) parts.at(-1).push(word);
  return { parts: parts.filter((p) => p.length > 0) };
}

function checkGit(args) {
  let i = 0;
  while (args[i] === "--no-pager" || args[i] === "-C") i += args[i] === "-C" ? 2 : 1;
  const [sub, ...rest] = args.slice(i);
  if (!GIT_READERS.has(sub)) return `git ${sub ?? ""} is not a read-only git command here`;
  const bad = rest.find((a) => GIT_WRITES.test(a));
  if (bad) return `git ${sub} ${bad} can write a file or run a program`;
  const positional = rest.filter((a) => !a.startsWith("-"));
  if (sub === "branch") {
    if (rest.some((a) => BRANCH_CHANGES.test(a))) return "git branch may only list branches";
    if (positional.length > 0 && !rest.some((a) => BRANCH_LISTS.test(a))) {
      return "git branch with a name creates a branch; use --list, --contains or --show-current";
    }
  }
  if (sub === "tag" && positional.length > 0 && !rest.some((a) => /^(-l|--list|--contains|--points-at)$/.test(a))) {
    return "git tag with a name creates a tag; use git tag --list";
  }
  if (sub === "stash" && !["list", "show"].includes(rest[0]))
    return "only git stash list and git stash show are allowed";
  if (sub === "reflog" && rest[0] && !rest[0].startsWith("-") && rest[0] !== "show")
    return "only git reflog show is allowed";
  if (sub === "remote" && positional.length > 0 && rest[0] !== "get-url")
    return "only git remote, git remote -v and git remote get-url are allowed";
  return null;
}

function checkPart(words) {
  const [program, ...args] = words;
  if (/^\w+=/.test(program)) return "setting environment variables is not allowed";
  if (program === "git") return checkGit(args);
  if (!READERS.has(program)) return `${program} is not on the read-only list`;
  if (program === "find" && args.some((a) => FIND_WRITES.test(a))) return "find may only list files";
  if (program === "sort" && args.some((a) => /^(-o|--output.*)$/.test(a))) return "sort may not write a file";
  if (program === "rg" && args.some((a) => /^--pre/.test(a))) return "rg --pre runs a program";
  return null;
}

function problem(command) {
  const { parts, error } = parse(command);
  if (error) return error;
  for (const words of parts) {
    const reason = checkPart(words);
    if (reason) return reason;
  }
  return null;
}

const { tool_input: input = {} } = JSON.parse(readFileSync(0, "utf8"));
const reason = typeof input.command === "string" ? problem(input.command) : null;
if (reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `The reviewer is read-only: ${reason}. Use git diff, log, show, status, grep, ls, cat, head or tail, or the Read and Grep tools.`,
      },
    }),
  );
}
