import type { KeybindingsManager, Theme } from "@earendil-works/pi-coding-agent";
import { type Component, decodeKittyPrintable, truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";
import type { CodeBlock } from "./blocks.ts";

/** Hint letters, home row first. A block past the last letter is not offered. */
export const LABELS = "asdfghjklqwertyuiopzxcvbnm";

const MAX_LANG = 10;

/** Overlay listing blocks as `letter  lang  first line  N lines`; a letter copies, cancel closes. */
export function createPicker(
  blocks: readonly CodeBlock[],
  theme: Theme,
  keybindings: KeybindingsManager,
  done: (block: CodeBlock | undefined) => void,
): Component {
  const shown = blocks.slice(0, LABELS.length);
  let cache: { width: number; lines: string[] } | undefined;

  return {
    render(width) {
      if (cache?.width === width) return cache.lines;
      const inner = Math.max(width - 2, 1);
      const border = (s: string) => theme.fg("border", s);
      const row = (content: string) => {
        const fitted = truncateToWidth(content, inner);
        return border("│") + fitted + " ".repeat(Math.max(inner - visibleWidth(fitted), 0)) + border("│");
      };
      const langWidth = Math.min(Math.max(0, ...shown.map((b) => b.lang.length)), MAX_LANG);
      const hidden = blocks.length - shown.length;
      const lines = [
        border(`╭${"─".repeat(inner)}╮`),
        row(` ${theme.fg("accent", "Copy code block")}`),
        ...shown.map((block, i) => {
          const count = block.code.split("\n").length;
          const size = theme.fg("dim", `${count} ${count === 1 ? "line" : "lines"}`);
          const lang = theme.fg("muted", block.lang.slice(0, MAX_LANG).padEnd(langWidth));
          // Truncate the preview so the line count stays visible.
          const prefix = ` ${theme.fg("accent", LABELS[i])}  ${lang}  `;
          const room = inner - visibleWidth(prefix) - visibleWidth(size) - 3;
          const preview = truncateToWidth(firstLine(block.code), Math.max(room, 0));
          const gap = " ".repeat(Math.max(room - visibleWidth(preview), 0) + 2);
          return row(`${prefix}${preview}${gap}${size}`);
        }),
        ...(hidden > 0 ? [row(theme.fg("dim", ` +${hidden} more not shown`))] : []),
        row(theme.fg("dim", " press a letter to copy · esc cancels")),
        border(`╰${"─".repeat(inner)}╯`),
      ];
      cache = { width, lines };
      return lines;
    },
    handleInput(data) {
      if (keybindings.matches(data, "tui.select.cancel")) return done(undefined);
      const key = (data.length === 1 ? data : decodeKittyPrintable(data))?.toLowerCase();
      const index = key ? LABELS.indexOf(key) : -1;
      if (index >= 0 && index < shown.length) done(shown[index]);
    },
    invalidate() {
      cache = undefined;
    },
  };
}

/** First non-blank line, with tabs and control characters made safe for one terminal row. */
function firstLine(code: string): string {
  const line = code.split("\n").find((l) => l.trim()) ?? "";
  return line.trim().replace(/\t/g, "  ").replace(/[\x00-\x1f\x7f]/g, "");
}
