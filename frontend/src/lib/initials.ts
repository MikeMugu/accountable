/**
 * A person's initials (R-USER-2): the first letter of the first and last words, in capitals.
 * An email is split on `.`, `_` and `-` before the `@` first.
 */
export function initials(nameOrEmail: string | null | undefined): string {
  let text = (nameOrEmail ?? "").trim();
  if (text.includes("@")) text = text.slice(0, text.indexOf("@")).replace(/[._-]+/g, " ");
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const first = Array.from(words[0]!)[0]!;
  const last = words.length > 1 ? Array.from(words[words.length - 1]!)[0]! : "";
  return (first + last).toUpperCase();
}
