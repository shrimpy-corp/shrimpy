import { nameKey } from "../gateway/index.ts";

/** What `@all` stands for. */
const EVERYONE = "all";

// A name is made of letters, digits and these; a dot is part of one only when another of them follows.
const BEFORE_A_MENTION = /[\p{L}\p{N}_]/u;
const INSIDE_A_NAME = /[\p{L}\p{N}_-]/u;

// A fenced block, which can sit in a quote or a list item, up to its closing fence or the end of the text.
const FENCED = /^(?:[ \t>]|(?:[*+-]|\d+[.)])[ \t])*(?<fence>`{3,}|~{3,})[^`\n]*$(?:[\s\S]*?^[ \t>]*\k<fence>[`~]*[ \t]*$|[\s\S]*)/;
// A code span ends at as many backticks as it starts with. It can't contain a blank line, so a stray backtick doesn't pair with one in a later paragraph.
const CODE_SPAN = /(?<![\\`])(?<ticks>`+)(?!`)(?:(?!\n[ \t]*\n)[\s\S])*?(?<!`)\k<ticks>(?!`)/;
const CODE = new RegExp(`${FENCED.source}|${CODE_SPAN.source}`, "gm");

/**
 * Where `text` says `@name`, whatever the case, as where each starts and ends:
 * on its own, not inside code, an address like `maya@host` or a longer name
 * like `@mayamaya`. A full stop after it is the end of a sentence, not the
 * start of another name.
 */
export function mentionsOf(text: string, name: string): { start: number; end: number }[] {
  const key = nameKey(name);
  // Spaces of the same length replace code, so that positions stay those of `text`.
  const prose = text.replace(CODE, (code) => " ".repeat(code.length));
  const found: { start: number; end: number }[] = [];
  for (let start = prose.indexOf("@"); start !== -1; start = prose.indexOf("@", start + 1)) {
    const end = start + 1 + name.length;
    if (nameKey(prose.slice(start + 1, end)) !== key) continue;
    if (start > 0 && BEFORE_A_MENTION.test(prose.charAt(start - 1))) continue;
    const next = prose.charAt(end);
    if (INSIDE_A_NAME.test(next) || (next === "." && INSIDE_A_NAME.test(prose.charAt(end + 1)))) continue;
    found.push({ start, end });
  }
  return found;
}

const MENTION_BEFORE = new RegExp(`(?<!${BEFORE_A_MENTION.source})@[^\\s@]*$`, "u");
const NAME_AFTER = new RegExp(`^${INSIDE_A_NAME.source}*`, "u");

/** An in-progress `@` mention at the cursor: `@` index, typed prefix before cursor, and replacement end index. */
export interface MentionTyped {
  start: number;
  typed: string;
  end: number;
}

/**
 * Find the `@` mention surrounding `cursor` in `text`, from its `@` (matching
 * `mentionsOf` boundary rules) to the end of the identifier at the cursor.
 */
export function mentionAround(text: string, cursor: number): MentionTyped | undefined {
  const typed = MENTION_BEFORE.exec(text.slice(0, cursor))?.[0];
  if (typed === undefined) return undefined;
  const rest = NAME_AFTER.exec(text.slice(cursor))?.[0] ?? "";
  return { start: cursor - typed.length, typed, end: cursor + rest.length };
}

/** Whether `text` mentions the member called `name`: it says `@name`, whatever the case, or `@all`, which mentions every member. */
export const mentions = (text: string, name: string): boolean => mentionsOf(text, EVERYONE).length > 0 || mentionsOf(text, name).length > 0;
