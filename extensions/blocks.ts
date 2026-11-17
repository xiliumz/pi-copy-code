import type { SessionEntry } from "@earendil-works/pi-coding-agent";

export interface CodeBlock {
  /** First word of the fence info string, or "" when the fence has none. */
  lang: string;
  code: string;
}

const OPEN = /^(\s*)(`{3,}|~{3,})(.*)$/;

/**
 * Fenced code blocks in Markdown order. Fences may be indented (e.g. inside list items);
 * that indent is removed from the block's lines. An unclosed fence runs to the end.
 */
export function parseCodeBlocks(markdown: string): CodeBlock[] {
  const blocks: CodeBlock[] = [];
  const lines = markdown.split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    const open = OPEN.exec(lines[i++]);
    if (!open) continue;
    const [, indent, fence, info] = open;
    if (fence[0] === "`" && info.includes("`")) continue; // inline code, not a fence

    const body: string[] = [];
    for (; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      if (trimmed.length >= fence.length && trimmed === fence[0].repeat(trimmed.length)) {
        i++;
        break;
      }
      body.push(line.startsWith(indent) ? line.slice(indent.length) : line.trimStart());
    }
    blocks.push({ lang: info.trim().split(/\s+/)[0] ?? "", code: body.join("\n") });
  }
  return blocks;
}

/**
 * Code blocks from the latest assistant turn (all assistant messages after the last
 * user message). Turns without code blocks are skipped, so an older turn is used instead.
 */
export function latestCodeBlocks(entries: readonly SessionEntry[]): CodeBlock[] {
  let turn: CodeBlock[][] = [];
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i];
    if (entry.type !== "message") continue;
    const { message } = entry;
    if (message.role === "user") {
      if (turn.some((blocks) => blocks.length > 0)) break;
      turn = [];
    } else if (message.role === "assistant") {
      const text = message.content.flatMap((part) => (part.type === "text" ? [part.text] : []));
      turn.unshift(text.flatMap(parseCodeBlocks));
    }
  }
  return turn.flat();
}
