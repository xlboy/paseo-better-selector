import type { Piece } from "./format";

export interface Palette {
  background: string;
  foreground: string;
  code: string;
  border: string;
  accent: string;
}

interface Brush {
  font: string;
  fillStyle: unknown;
  strokeStyle: unknown;
  measureText(value: string): { width: number };
  fillText(value: string, x: number, y: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  scale(x: number, y: number): void;
  beginPath(): void;
  roundRect(x: number, y: number, w: number, h: number, radius: number): void;
  fill(): void;
}

export interface CardCanvas<B> {
  width: number;
  height: number;
  getContext(kind: "2d"): Brush | null;
  toBlob(callback: (blob: B | null) => void, mime: string): void;
}

type Style = { font: string; color: string; size: number; link: boolean };
type Run = { text: string; style: Style; width: number };
type Draw = (brush: Brush) => void;
const tooLarge = () => new Error("图片过大，请缩小选区");

export function pixelScale(width: number, height: number) {
  for (const scale of [2, 1]) {
    if (
      Math.max(width, height) * scale <= 8192 &&
      width * height * scale ** 2 <= 16_000_000
    )
      return scale;
  }
  throw tooLarge();
}

function styleOf(node: Piece, parent: Style, palette: Palette): Style {
  let font = parent.font;
  let size = parent.size;
  const heading = /^h([1-6])$/.exec(node.tag);
  if (heading) {
    size = [30, 26, 23, 20, 18, 16][Number(heading[1]) - 1]!;
    font = "bold " + size + "px sans-serif";
  } else if (["pre", "code"].includes(node.tag)) font = size + "px monospace";
  else if (["strong", "b", "th"].includes(node.tag) && !font.includes("bold"))
    font = "bold " + font;
  else if (["em", "i"].includes(node.tag) && !font.includes("italic"))
    font = "italic " + font;
  if (node.font) {
    font = node.font;
    const pixels = /([\d.]+)px/.exec(font);
    if (pixels) size = Number(pixels[1]);
  }
  return {
    font,
    size,
    link: parent.link || node.tag === "a",
    color: node.color || (node.tag === "a" ? palette.accent : parent.color),
  };
}

export async function renderCard<B>(
  piece: Piece,
  requestedWidth: number,
  palette: Palette,
  makeCanvas: () => CardCanvas<B>,
): Promise<B> {
  const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const canvas = makeCanvas();
  try {
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("无法创建绘图画布");
    const width = Math.ceil(
      Math.max(320, Math.min(960, requestedWidth || 640)),
    );
    const draws: Draw[] = [];
    const blockTags =
      /^(div|section|article|p|h[1-6]|pre|ol|ul|li|blockquote|table)$/;
    const base = {
      font: "16px sans-serif",
      size: 16,
      color: palette.foreground,
      link: false,
    };
    const rectangle =
      (x: number, y: number, w: number, h: number, color: string): Draw =>
      (b) => {
        b.fillStyle = color;
        b.fillRect(x, y, w, h);
      };

    function inline(
      nodes: Piece[],
      x: number,
      top: number,
      room: number,
      style: Style,
      pre: boolean,
    ) {
      let y = top,
        used = 0,
        pendingSpace = false;
      let line: Run[] = [];
      function flush() {
        const size = line.reduce(
          (max, run) => Math.max(max, run.style.size),
          style.size,
        );
        const baseline = y + size * 1.1;
        const runs = line;
        draws.push((b) => {
          let left = x;
          for (const run of runs) {
            b.font = run.style.font;
            b.fillStyle = run.style.color;
            b.fillText(run.text, left, baseline);
            if (run.style.link) b.fillRect(left, baseline + 2, run.width, 1);
            left += run.width;
          }
        });
        y += Math.ceil(size * 1.45);
        if (y > 8192) throw tooLarge();
        line = [];
        used = 0;
      }
      function place(text: string, width: number, st: Style) {
        if (width > room) throw tooLarge();
        if (used && used + width > room) flush();
        line.push({ text, width, style: st });
        used += width;
      }
      function visit(node: Piece, parent: Style) {
        const st = styleOf(node, parent, palette);
        if (node.tag === "br") {
          flush();
          pendingSpace = false;
          return;
        }
        if (node.text !== undefined) {
          ctx!.font = st.font;
          const source = node.text.replace(/\r\n?/g, "\n");
          for (const match of source.matchAll(
            /\n|[^\S\n]+|[\p{Script=Latin}\p{N}_’'-]+|[^\s\p{Script=Latin}\p{N}_’'-]+/gu,
          )) {
            let token = match[0];
            if (pre && token === "\n") {
              flush();
              continue;
            }
            if (!pre && /^\s+$/.test(token)) {
              pendingSpace = true;
              continue;
            }
            token = token.replace(/\t/g, "    ");
            const tokenWidth = ctx!.measureText(token).width;
            const space =
              pendingSpace && used ? ctx!.measureText(" ").width : 0;
            pendingSpace = false;
            const word = /^[\p{Script=Latin}\p{N}_’'-]+$/u.test(token);
            if (word && used && used + space + tokenWidth > room) flush();
            if (space && used && used + space <= room) place(" ", space, st);
            if (tokenWidth <= room && (word || tokenWidth <= room - used))
              place(token, tokenWidth, st);
            else
              for (const { segment } of graphemes.segment(token))
                place(segment, ctx!.measureText(segment).width, st);
          }
        }
        for (const child of node.children || []) visit(child, st);
      }
      for (const node of nodes) visit(node, style);
      if (line.length || pre || y === top) flush();
      return y;
    }

    function block(
      node: Piece,
      x: number,
      y: number,
      room: number,
      parent: Style,
    ): number {
      const st = styleOf(node, parent, palette);
      const children = node.children || [];
      if (room < 16 || y > 8192) throw tooLarge();
      if (node.tag === "blockquote" || node.tag === "pre") {
        const code = node.tag === "pre";
        const start = y;
        const index = draws.length;
        const end = code
          ? inline(children, x + 10, y + 8, room - 20, st, true) + 8
          : flow(children, x + 14, y, room - 14, st);
        draws.splice(
          index,
          0,
          rectangle(
            x,
            start,
            code ? room : 3,
            end - start,
            code ? node.background || palette.code : palette.accent,
          ),
        );
        return end;
      }
      if (node.tag === "li") {
        const label =
          node.number === undefined ? "•" : String(node.number) + ".";
        ctx!.font = st.font;
        const gutter = ctx!.measureText(label).width + 8;
        draws.push((b) => {
          b.fillStyle = st.color;
          b.font = st.font;
          b.fillText(label, x, y + st.size * 1.1);
        });
        return flow(children, x + gutter, y, room - gutter, st);
      }
      if (node.tag === "table") {
        const rows = children.flatMap((child) =>
          child.tag === "tr"
            ? [child]
            : (child.children || []).filter((row) => row.tag === "tr"),
        );
        const columns = rows.reduce(
          (max, row) => Math.max(max, row.children?.length || 0),
          1,
        );
        const cellWidth = room / columns;
        if (cellWidth < 28) throw tooLarge();
        for (const row of rows) {
          const start = y;
          let end = start + 24;
          for (const [col, cell] of (row.children || []).entries()) {
            const left = x + cellWidth * col;
            end = Math.max(
              end,
              flow(
                cell.children || [],
                left + 6,
                start + 5,
                cellWidth - 12,
                styleOf(cell, st, palette),
              ) + 5,
            );
          }
          const height = end - start;
          draws.push((b) => {
            b.strokeStyle = palette.border;
            for (let col = 0; col < columns; col++)
              b.strokeRect(x + cellWidth * col, start, cellWidth, height);
          });
          y = end;
        }
        return y;
      }
      return flow(
        children.length ? children : [{ tag: "#text", text: node.text || "" }],
        x,
        y,
        room,
        st,
      );
    }
    function flow(
      children: Piece[],
      x: number,
      y: number,
      room: number,
      style: Style,
    ): number {
      let group: Piece[] = [],
        gap = 0;
      function flushGroup() {
        if (!group.length) return;
        if (group.some((n) => n.tag !== "#text" || n.text?.trim())) {
          y = inline(group, x, y + gap, room, style, false);
          gap = 6;
        }
        group = [];
      }
      for (const child of children) {
        if (!blockTags.test(child.tag)) {
          group.push(child);
          continue;
        }
        flushGroup();
        y = block(child, x, y + gap, room, style);
        gap = child.tag === "li" ? 3 : 8;
      }
      flushGroup();
      return y;
    }

    const height = Math.max(
      60,
      Math.ceil(block(piece, 20, 20, width - 40, base) + 20),
    );
    const scale = pixelScale(width, height);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height, 12);
    ctx.fillStyle = palette.background;
    ctx.fill();
    for (const draw of draws) draw(ctx);
    return await new Promise<B>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("生成 PNG 失败"))),
        "image/png",
      );
    });
  } finally {
    canvas.width = canvas.height = 0;
  }
}
