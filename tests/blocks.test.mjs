import assert from "node:assert/strict";
import { test } from "node:test";
import { latestCodeBlocks, parseCodeBlocks } from "../extensions/blocks.ts";

const user = (text) => ({ type: "message", message: { role: "user", content: text } });
const assistant = (...parts) => ({
  type: "message",
  message: { role: "assistant", content: parts.map((text) => ({ type: "text", text })) },
});

test("parses backtick and tilde fences with their language", () => {
  const md = "intro\n```ts\nconst a = 1;\n\nconst b = 2;\n```\ntext\n~~~\nplain\n~~~\n";
  assert.deepEqual(parseCodeBlocks(md), [
    { lang: "ts", code: "const a = 1;\n\nconst b = 2;" },
    { lang: "", code: "plain" },
  ]);
});

test("keeps shorter or different fences inside a block", () => {
  const md = "````md\n```js\nx\n```\n~~~\n````";
  assert.deepEqual(parseCodeBlocks(md), [{ lang: "md", code: "```js\nx\n```\n~~~" }]);
});

test("removes the fence indent of blocks inside list items", () => {
  const md = "1. Run:\n   ```bash\n   npm test\n     --watch\n   ```";
  assert.deepEqual(parseCodeBlocks(md), [{ lang: "bash", code: "npm test\n  --watch" }]);
});

test("an unclosed fence runs to the end", () => {
  assert.deepEqual(parseCodeBlocks("```py\nprint(1)"), [{ lang: "py", code: "print(1)" }]);
});

test("ignores inline triple backticks and text without fences", () => {
  assert.deepEqual(parseCodeBlocks("use ```x``` inline\nno code"), []);
});

test("collects every assistant message of the latest turn in order", () => {
  const entries = [
    user("old"),
    assistant("```a\nold\n```"),
    user("new"),
    assistant("```b\none\n```"),
    { type: "message", message: { role: "toolResult", content: [{ type: "text", text: "```x\nno\n```" }] } },
    assistant("```c\ntwo\n```", "```d\nthree\n```"),
  ];
  assert.deepEqual(latestCodeBlocks(entries).map((b) => b.lang), ["b", "c", "d"]);
});

test("a last response without code blocks gives none, even if an older one had some", () => {
  const entries = [assistant("```a\nx\n```"), user("thanks"), assistant("no code here"), { type: "label" }];
  assert.deepEqual(latestCodeBlocks(entries), []);
});

test("a prompt that has no reply yet leaves the previous response in place", () => {
  const entries = [user("one"), assistant("```a\nx\n```"), user("two"), user("steer")];
  assert.deepEqual(latestCodeBlocks(entries), [{ lang: "a", code: "x" }]);
});

test("skips thinking and tool calls, and returns nothing for an empty session", () => {
  const entries = [{
    type: "message",
    message: { role: "assistant", content: [{ type: "thinking", thinking: "```a\nx\n```" }, { type: "toolCall" }] },
  }];
  assert.deepEqual(latestCodeBlocks(entries), []);
  assert.deepEqual(latestCodeBlocks([]), []);
});
