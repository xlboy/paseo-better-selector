export type Piece = {
  tag: string;
  text?: string;
  children?: Piece[];
  href?: string;
  number?: number;
  lang?: string;
  color?: string;
  font?: string;
  background?: string;
};

const children = (piece: Piece) => piece.children ?? [];
const block = /^(?:div|p|h[1-6]|pre|blockquote|[uo]l|table|section|article)$/;

function raw(piece: Piece): string {
  return piece.tag === "br"
    ? "\n"
    : (piece.text ?? children(piece).map(raw).join(""));
}

function ticks(text: string, minimum: number): string {
  let length = minimum;
  for (const match of text.matchAll(/`+/g))
    length = Math.max(length, match[0].length + 1);
  return "`".repeat(length);
}

export function inlineCode(text: string): string {
  const content = text.replace(/\r\n?|\n/g, " ");
  const delimiter = ticks(content, 1);
  const pad =
    /^`|`$/.test(content) || (/^ .* $/.test(content) && /\S/.test(content))
      ? " "
      : "";
  return delimiter + pad + content + pad + delimiter;
}

export function quote(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => (line ? "> " + line : ">"))
    .join("\n");
}

export function appendQuote(draft: string, alreadyQuoted: string): string {
  const gap =
    !draft || /\r?\n\r?\n$/.test(draft)
      ? ""
      : draft.endsWith("\n")
        ? "\n"
        : "\n\n";
  return draft + gap + alreadyQuoted + "\n\n";
}

function escapeText(text: string): string {
  return text
    .replace(/[\\*`_[\]~<>]/g, "\\$&")
    .replace(/^( {0,3})(#{1,6}|[-+=])(?=\s|$)/gm, "$1\\$2")
    .replace(/^( {0,3}\d{1,9})([.)])(?=\s)/gm, "$1\\$2")
    .replace(/^( {0,3})(-{3,}|={3,})(?=\s*$)/gm, "$1\\$2");
}

function flow(nodes: Piece[], md: boolean): string {
  const paragraphs: string[] = [];
  let inline = "";
  function flush() {
    if (inline.trim()) paragraphs.push(inline);
    inline = "";
  }
  for (const node of nodes) {
    const value = render(node, md);
    if (block.test(node.tag)) {
      flush();
      if (value) paragraphs.push(value);
    } else inline += value;
  }
  if (!paragraphs.length) return inline;
  flush();
  return paragraphs.join(md ? "\n\n" : "\n");
}

function list(piece: Piece, md: boolean): string {
  return children(piece)
    .filter((item) => item.tag === "li")
    .map((item, index) => {
      const marker =
        piece.tag === "ol"
          ? (item.number ?? (piece.number ?? 1) + index) + ". "
          : "- ";
      const parts: string[] = [];
      let pending: Piece[] = [];
      function flush() {
        const content = flow(pending, md);
        if (content.trim()) parts.push(content);
        pending = [];
      }
      for (const child of children(item)) {
        if (child.tag === "ol" || child.tag === "ul") {
          flush();
          parts.push(list(child, md));
        } else pending.push(child);
      }
      flush();
      return (
        marker +
        parts.join("\n").replace(/\n/g, "\n" + " ".repeat(marker.length))
      );
    })
    .join("\n");
}

function table(piece: Piece, md: boolean): string {
  const rows: Piece[][] = [];
  function collect(node: Piece) {
    if (node.tag === "tr")
      rows.push(children(node).filter((cell) => /^(th|td)$/.test(cell.tag)));
    else children(node).forEach(collect);
  }
  collect(piece);
  if (!md)
    return rows
      .map((row) => row.map((cell) => render(cell, false)).join("\t"))
      .join("\n");
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  if (!width) return "";
  const lines = rows.map((row) =>
    Array.from({ length: width }, (_, i) =>
      row[i]
        ? render(row[i], true).replace(/\|/g, "\\|").replace(/\n+/g, "<br/>")
        : "",
    ),
  );
  if (!rows[0].some((cell) => cell.tag === "th"))
    lines.unshift(Array(width).fill(""));
  lines.splice(1, 0, Array(width).fill("---"));
  return lines.map((cells) => "| " + cells.join(" | ") + " |").join("\n");
}

function render(piece: Piece, md: boolean): string {
  if (piece.tag === "#text")
    return md ? escapeText(piece.text ?? "") : (piece.text ?? "");
  if (piece.tag === "br") return md ? "  \n" : "\n";
  if (piece.tag === "pre") {
    const code = raw(piece);
    if (!md) return code;
    const fence = ticks(code, 3);
    const lang =
      piece.lang ??
      children(piece).find((child) => child.tag === "code")?.lang ??
      "";
    return (
      fence +
      (/^[\w.+#-]+$/.test(lang) ? lang : "") +
      "\n" +
      code +
      (code.endsWith("\n") ? "" : "\n") +
      fence
    );
  }
  if (piece.tag === "table") return table(piece, md);
  if (piece.tag === "ol" || piece.tag === "ul") return list(piece, md);
  if (piece.tag === "code") return md ? inlineCode(raw(piece)) : raw(piece);
  const value = piece.text ?? flow(children(piece), md);
  if (!md || !value) return value;
  if (/^h[1-6]$/.test(piece.tag))
    return "#".repeat(Number(piece.tag[1])) + " " + value;
  if (piece.tag === "blockquote") return quote(value);
  if (piece.tag === "a" && piece.href) {
    const url = piece.href
      .replace(/[\s<>]/g, encodeURIComponent)
      .replace(/[\\()]/g, "\\$&");
    return "[" + value + "](" + url + ")";
  }
  const emphasis = /^(b|strong)$/.test(piece.tag)
    ? "**"
    : /^(i|em)$/.test(piece.tag)
      ? "*"
      : "";
  return emphasis
    ? value.replace(
        /^(\s*)(\S[\s\S]*?)(\s*)$/,
        (_, a, body, b) => a + emphasis + body + emphasis + b,
      )
    : value;
}

export const plain = (piece: Piece) => render(piece, false);
export const markdown = (piece: Piece) => render(piece, true);
