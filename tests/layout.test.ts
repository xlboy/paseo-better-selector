import assert from "node:assert/strict";
import test from "node:test";
import { pixelScale, renderCard } from "../client/layout.ts";
import type { Piece } from "../client/format.ts";

const palette = {
  foreground: "#eee",
  background: "#222",
  border: "#888",
  accent: "#acf",
  code: "#333",
};
function fixture(result: string | null = "png") {
  const words: { text: string; x: number; y: number; color: unknown }[] = [];
  const cells: number[][] = [],
    fills: number[][] = [],
    scales: number[] = [];
  const brush = {
    font: "",
    fillStyle: "" as unknown,
    strokeStyle: "" as unknown,
    measureText(s: string) {
      return { width: [...s].length * 10 };
    },
    fillText(text: string, x: number, y: number) {
      words.push({ text, x, y, color: this.fillStyle });
    },
    fillRect(...args: number[]) {
      fills.push(args);
    },
    strokeRect(...args: number[]) {
      cells.push(args);
    },
    scale(s: number) {
      scales.push(s);
    },
    beginPath() {},
    roundRect() {},
    fill() {},
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => brush,
    toBlob(callback: (blob: string | null) => void, mime: string) {
      assert.equal(mime, "image/png");
      callback(result);
    },
  };
  return {
    words,
    cells,
    fills,
    scales,
    canvas,
    draw: (node: Piece) => renderCard(node, 320, palette, () => canvas),
  };
}
const leaf = (text: string): Piece => ({ tag: "#text", text });
const element = (tag: string, ...children: Piece[]): Piece => ({
  tag,
  children,
});

test("Wrap whole words, then CJK graphemes inside the available width", async () => {
  const f = fixture();
  await f.draw(element("p", leaf("alpha ".repeat(5) + "文".repeat(50) + "👩‍👩‍👧‍👦")));
  assert.ok(f.words.every((run) => run.x + [...run.text].length * 10 <= 300));
  assert.equal(f.words.filter((w) => w.text === "alpha").length, 5);
  assert.ok(f.words.some((w) => w.text.includes("👩‍👩‍👧‍👦")));
  assert.deepEqual(f.scales, [2]);
});

test("Pre retains blank lines, indentation, and token color", async () => {
  const f = fixture();
  await f.draw(
    element("pre", leaf("  foo\n\n"), { ...leaf("bar"), color: "red" }),
  );
  assert.equal(f.words.map((w) => w.text).join(""), "  foobar");
  assert.equal(f.words.at(-1)?.color, "red");
  assert.equal(Math.round(f.words.at(-1)!.y - f.words[0]!.y), 48);
  assert.equal(f.fills.length, 1);
});

test("Quote gutter, list ordinal and row height survive table layout", async () => {
  const f = fixture();
  await f.draw(
    element(
      "blockquote",
      element("ol", { ...element("li", leaf("item")), number: 19 }),
      element(
        "table",
        element(
          "tr",
          element("th", leaf("head")),
          element("th", leaf("label")),
        ),
        element(
          "tr",
          element("td", leaf("long ".repeat(16))),
          element("td", leaf("a")),
        ),
      ),
    ),
  );
  assert.equal(f.words[0]!.text, "19.");
  assert.equal(f.cells.length, 4);
  assert.equal(f.cells[2]![3], f.cells[3]![3]);
  assert.ok(f.cells[2]![3]! > f.cells[0]![3]!);
  assert.ok(f.fills.some((r) => r[2] === 3));
});

test("Pixel budget steps down, rejects overflow, and encoding failure releases canvas", async () => {
  assert.equal(pixelScale(960, 6000), 1);
  assert.throws(() => pixelScale(320, 8193), /缩小/);
  const f = fixture(null);
  await assert.rejects(f.draw(element("p", leaf("test"))), /PNG/);
  assert.deepEqual([f.canvas.width, f.canvas.height], [0, 0]);
});
