import assert from "node:assert/strict";
import { test } from "node:test";
import extension, { copyCodeBlock } from "../extensions/index.ts";

const reply = (text) => ({ type: "message", message: { role: "assistant", content: [{ type: "text", text }] } });

function run(entries, { mode = "tui", pick, copyError } = {}) {
  const copied = [];
  const notes = [];
  const pickers = [];
  const ctx = {
    mode,
    sessionManager: { getBranch: () => entries },
    ui: {
      notify: (message, level) => notes.push([level, message]),
      custom: async (factory, options) => {
        const theme = { fg: (_c, s) => s };
        const keybindings = { matches: () => false };
        let result;
        const picker = factory({}, theme, keybindings, (value) => { result = value; });
        pickers.push({ lines: picker.render(60), options });
        if (pick) picker.handleInput(pick);
        return result;
      },
    },
  };
  const copy = async (text) => {
    if (copyError) throw new Error(copyError);
    copied.push(text);
  };
  return copyCodeBlock(copy)(ctx).then(() => ({ copied, notes, pickers }));
}

test("registers ctrl+y", () => {
  const shortcuts = {};
  extension({ registerShortcut: (key, options) => { shortcuts[key] = options; } });
  assert.equal(typeof shortcuts["ctrl+y"]?.handler, "function");
});

test("a single block copies without opening the picker", async () => {
  const { copied, notes, pickers } = await run([reply("```sh\nls -la\n```")]);
  assert.deepEqual(copied, ["ls -la"]);
  assert.deepEqual(pickers, []);
  assert.deepEqual(notes, [["info", "Copied sh block (1 line)"]]);
});

test("several blocks open an overlay and copy the picked one", async () => {
  const { copied, notes, pickers } = await run([reply("```\na\n```\n```py\nb\nc\n```")], { pick: "s" });
  assert.equal(pickers.length, 1);
  assert.equal(pickers[0].options.overlay, true);
  assert.deepEqual(copied, ["b\nc"]);
  assert.deepEqual(notes, [["info", "Copied py block (2 lines)"]]);
});

test("cancelling the picker copies nothing", async () => {
  const { copied, notes } = await run([reply("```\na\n```\n```\nb\n```")]);
  assert.deepEqual(copied, []);
  assert.deepEqual(notes, []);
});

test("says so when there is nothing to copy", async () => {
  const { copied, notes } = await run([reply("no code")]);
  assert.deepEqual(copied, []);
  assert.deepEqual(notes, [["info", "No code blocks in the last response"]]);
});

test("reports a clipboard failure", async () => {
  const { notes } = await run([reply("```\nx\n```")], { copyError: "no clipboard tool" });
  assert.deepEqual(notes, [["error", "Copy failed: no clipboard tool"]]);
});

test("does nothing outside the interactive TUI", async () => {
  const { copied, notes } = await run([reply("```\nx\n```")], { mode: "rpc" });
  assert.deepEqual([copied, notes], [[], []]);
});
