import assert from "node:assert/strict";
import { test } from "node:test";
import { visibleWidth } from "@earendil-works/pi-tui";
import { LABELS, createPicker } from "../extensions/picker.ts";

const theme = { fg: (_color, text) => text };
const keybindings = { matches: (data, id) => id === "tui.select.cancel" && data === "\x1b" };
const blocks = [
  { lang: "bash", code: "npm install jsonwebtoken" },
  { lang: "ts", code: "\n\texport function verify(token: string) {\n  return token;\n}" },
  { lang: "", code: "plain" },
];

function open(list = blocks) {
  const picked = [];
  const picker = createPicker(list, theme, keybindings, (block) => picked.push(block));
  return { picker, picked };
}

test("lists each block with its letter, language, first line, and size", () => {
  const lines = open().picker.render(70);
  assert.match(lines[2], /│ a {2}bash {2}npm install jsonwebtoken +1 line │/);
  assert.match(lines[3], /│ s {2}ts {4}export function verify\(token: string\) \{ +4 lines │/);
  assert.match(lines[4], /│ d {8}plain +1 line │/);
});

test("every row fits the width, even when narrow", () => {
  for (const width of [12, 30, 60]) {
    for (const line of open().picker.render(width)) assert.equal(visibleWidth(line), width);
  }
});

test("a letter copies its block; upper case works too", () => {
  const { picker, picked } = open();
  picker.handleInput("s");
  picker.handleInput("D");
  assert.deepEqual(picked, [blocks[1], blocks[2]]);
});

test("letters without a block and other keys are ignored", () => {
  const { picker, picked } = open();
  for (const key of ["f", "1", "\r", "\x1b[A"]) picker.handleInput(key);
  assert.deepEqual(picked, []);
});

test("cancel closes without a block", () => {
  const { picker, picked } = open();
  picker.handleInput("\x1b");
  assert.deepEqual(picked, [undefined]);
});

test("accepts letters sent with the kitty keyboard protocol", () => {
  const { picker, picked } = open();
  picker.handleInput("\x1b[97u");
  assert.deepEqual(picked, [blocks[0]]);
});

test("offers one block per letter and reports the rest", () => {
  const many = Array.from({ length: LABELS.length + 2 }, (_, i) => ({ lang: "", code: `b${i}` }));
  const { picker, picked } = open(many);
  assert.ok(picker.render(40).some((line) => line.includes("+2 more not shown")));
  picker.handleInput("m");
  assert.deepEqual(picked, [many[LABELS.length - 1]]);
});
