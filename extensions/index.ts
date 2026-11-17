import { copyToClipboard, type ExtensionAPI, type ExtensionContext } from "@earendil-works/pi-coding-agent";
import { type CodeBlock, latestCodeBlocks } from "./blocks.ts";
import { createPicker } from "./picker.ts";

export default function (pi: ExtensionAPI) {
  pi.registerShortcut("ctrl+y", {
    description: "Copy a code block from the last response",
    handler: copyCodeBlock(copyToClipboard),
  });
}

/** Shortcut handler: one block copies at once, several open the letter picker. */
export function copyCodeBlock(copy: (text: string) => Promise<void>) {
  return async (ctx: ExtensionContext): Promise<void> => {
    if (ctx.mode !== "tui") return;
    const blocks = latestCodeBlocks(ctx.sessionManager.getBranch());
    if (blocks.length === 0) {
      ctx.ui.notify("No code blocks in the last response", "info");
      return;
    }

    const block =
      blocks.length === 1
        ? blocks[0]
        : await ctx.ui.custom<CodeBlock | undefined>(
            (_tui, theme, keybindings, done) => createPicker(blocks, theme, keybindings, done),
            { overlay: true, overlayOptions: { width: "80%", minWidth: 40 } },
          );
    if (!block) return;

    try {
      await copy(block.code);
    } catch (error) {
      ctx.ui.notify(`Copy failed: ${error instanceof Error ? error.message : String(error)}`, "error");
      return;
    }
    const count = block.code.split("\n").length;
    ctx.ui.notify(`Copied ${block.lang || "code"} block (${count} ${count === 1 ? "line" : "lines"})`, "info");
  };
}
