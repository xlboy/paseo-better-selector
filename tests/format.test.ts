import { strict as assert } from "node:assert";
import { test } from "node:test";
import type { Piece } from "../client/format";
// Node's TypeScript loader resolves source extensions at runtime.
const modulePath = "../client/format.ts";
const {
  plain,
  markdown,
  quote,
  appendQuote,
  inlineCode,
}: typeof import("../client/format") = await import(modulePath);
const t = (text: string): Piece => ({ tag: "#text", text });
const n = (tag: string, ...children: Piece[]): Piece => ({ tag, children });

test("mixed blocks retain heading, quote, emphasis and links", () => {
  const link = { ...n("a", t("here")), href: "https://example.org/#page" };
  const tree = n(
    "div",
    n("h2", t("Title")),
    n(
      "blockquote",
      n(
        "p",
        n("strong", t("Bold")),
        t(" "),
        n("em", t("italic")),
        t(" "),
        link,
      ),
    ),
  );
  assert.equal(
    markdown(tree),
    "## Title\n\n> **Bold** *italic* [here](https://example.org/#page)",
  );
  assert.equal(plain(tree), "Title\nBold italic here");
});
test("Markdown escapes punctuation in literal text but leaves punctuation inside code alone", () => {
  assert.equal(markdown(n("p", t("*literal* [ok]"))), "\\*literal\\* \\[ok\\]");
  assert.equal(inlineCode("a``b\r\nc"), "```a``b c```");
  assert.equal(inlineCode("`x"), "`` `x ``");
  assert.equal(inlineCode(" padded "), "`  padded  `");
});
test("partial lists retain ordinal and nested item indentation", () => {
  const item = {
    ...n("li", n("p", t("first")), n("ul", n("li", t("nested")))),
    number: 42,
  };
  assert.equal(markdown(n("ol", item)), "42. first\n    - nested");
});
test("partial table does not borrow header text", () => {
  const table = n(
    "table",
    n("tbody", n("tr", n("td", t("a|b")), n("td", t("c")))),
  );
  assert.equal(markdown(table), "|  |  |\n| --- | --- |\n| a\\|b | c |");
  assert.equal(plain(table), "a|b\tc");
});
test("syntax-highlighted code preserves source and uses safe outer fence", () => {
  const code = {
    ...n("pre", n("code", n("span", t("  f()")), t("\n```\n"))),
    lang: "ts",
  };
  assert.equal(plain(code), "  f()\n```\n");
  assert.equal(markdown(code), "````ts\n  f()\n```\n````");
});
test("quote keeps blank lines, code indentation and existing draft suffix", () => {
  const value = quote("甲\r\n\r\n  乙");
  assert.equal(value, "> 甲\n>\n>   乙");
  for (const draft of ["问题", "问题\n", "问题\n\n"])
    assert.equal(appendQuote(draft, value), "问题\n\n" + value + "\n\n");
  assert.equal(appendQuote("", value), value + "\n\n");
  assert.equal(appendQuote("🌸\n\n\n", value), "🌸\n\n\n" + value + "\n\n");
});
