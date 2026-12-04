import type { messages } from "./i18n";
type Strings = typeof messages.en;
import { visualPng } from "./screenshot/web";
import type { QuoteTarget } from "./composer";
import { Platform } from "react-native";
import type { Settings } from "../shared/settings";
import { plain, markdown, quote, type Piece } from "./format";
import { pixelScale, renderCard, type CardCanvas } from "./layout";

type Box = {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
};
type NodeRef = {
  nodeType: number;
  parentElement: ElementRef | null;
  textContent: string | null;
};
type ElementRef = NodeRef & {
  tagName: string;
  childNodes: ArrayLike<NodeRef>;
  children: ArrayLike<ElementRef>;
  isConnected: boolean;
  style: {
    cssText: string;
    display: string;
    left: string;
    top: string;
    width: string;
    height: string;
    opacity: string;
  };
  getAttribute(k: string): string | null;
  setAttribute(k: string, v: string): void;
  matches(s: string): boolean;
  closest(s: string): ElementRef | null;
  querySelector(s: string): ElementRef | null;
  querySelectorAll(s: string): ArrayLike<ElementRef>;
  appendChild(el: ElementRef): void;
  remove(): void;
  replaceChildren(): void;
  click(): void;
  getClientRects(): ArrayLike<Box>;
  getBoundingClientRect(): Box;
  addEventListener(type: string, fn: (e: Evt) => void): void;
};
type RangeRef = {
  startContainer: NodeRef;
  endContainer: NodeRef;
  startOffset: number;
  endOffset: number;
  intersectsNode(n: NodeRef): boolean;
  getClientRects(): ArrayLike<Box>;
  selectNodeContents(n: NodeRef): void;
};
type Evt = {
  target: ElementRef;
  relatedTarget: ElementRef | null;
  key?: string;
  button: number;
  pointerType: string;
  clientX: number;
  clientY: number;
  preventDefault(): void;
  stopImmediatePropagation(): void;
  clipboardData?: { setData(k: string, v: string): void };
};
type Events = {
  addEventListener(type: string, fn: (e: Evt) => void, capture: boolean): void;
  removeEventListener(
    type: string,
    fn: (e: Evt) => void,
    capture: boolean,
  ): void;
};
declare const document: Events & {
  body: ElementRef;
  documentElement: ElementRef;
  activeElement: ElementRef | null;
  createRange(): RangeRef;
  elementFromPoint(x: number, y: number): ElementRef | null;
  createElement(tag: string): ElementRef;
  createElementNS(namespace: string, tag: string): ElementRef;
  getSelection(): {
    isCollapsed: boolean;
    rangeCount: number;
    getRangeAt(i: number): RangeRef;
    toString(): string;
  } | null;
  execCommand(s: string): boolean;
};
declare const window: Events & {
  location: { pathname: string; hash: string };
  innerWidth: number;
  innerHeight: number;
  requestAnimationFrame(fn: () => void): number;
  cancelAnimationFrame(id: number): void;
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(id: number): void;
};
declare function getComputedStyle(el: ElementRef): {
  display: string;
  visibility: string;
  color: string;
  backgroundColor: string;
  font: string;
  overflowX: string;
  overflowY: string;
  getPropertyValue(k: string): string;
};
declare class MutationObserver {
  constructor(fn: (entries: { target: NodeRef }[]) => void);
  observe(el: ElementRef, opts: object): void;
  disconnect(): void;
}
declare class ResizeObserver {
  constructor(fn: () => void);
  observe(el: ElementRef): void;
  disconnect(): void;
}
type Png = { type: string };
declare const navigator: {
  clipboard?: {
    writeText(t: string): Promise<void>;
    write?(items: unknown[]): Promise<void>;
  };
};
declare const ClipboardItem: new (item: {
  "image/png": Promise<Png>;
}) => unknown;

const native = '[data-testid="assistant-message"]',
  row = "[data-bctlkind]",
  group = "[data-bcblock]",
  code = "[data-bccode]";
const marker = "data-paseo-markdown-tag";
const marked = (tag: string) => `[${marker}="${tag}"]`;
const blocks = "p h1 h2 h3 h4 h5 h6 ul ol pre table blockquote"
  .split(" ")
  .flatMap((t) => [t, marked(t)])
  .join(",");
const tableFrame = '[data-testid="markdown-table-frame"]',
  tableCell = "[data-table-cell-column][data-table-cell-row]";
const own = "[data-better-selector]",
  foreign =
    '[data-bcselectionbar],[data-copy-selection],[data-testid="table-selection-menu-row"],[data-testid="markdown-block-menu-slot"],[data-testid="reply-block-menu"]';
const skip = [
  own,
  foreign,
  'button,input,textarea,select,iframe,svg,script,style,[hidden],[aria-hidden="true"],[contenteditable]:not([contenteditable="false"]),[role="button"],[role="toolbar"],[role="slider"],[role="menu"],[role="textbox"],[role="checkbox"],[role="switch"],[role="combobox"],[data-bctaskcard],[data-bclinkcard],[data-bcworkdetails],[data-paseo-markdown-ignore],[data-testid="markdown-table-resize"],[data-testid="reply-prose-action-anchor"],[data-testid="preview-line-numbers"],[data-testid="markdown-code-toolbar"],[data-testid="table-sticky-corner"],[data-testid^="codex-"]',
].join(",");
const el = (n: NodeRef) =>
  n.nodeType === 1 ? (n as ElementRef) : n.parentElement;
const historyRow = "[data-history-row-id][data-message-id]";
const chatScroll = '[data-testid="agent-chat-scroll"]';
const cardControl =
  'a[href],[role="link"],[role="tab"],[role="tablist"],[role="radio"],[role="spinbutton"],[role="menuitem"],[role="listbox"],[role="option"],[tabindex="0"]:not([data-testid="agent-chat-scroll"])';

// The web timeline encodes transformed row ids as [pluginId, sourceId, itemId].
// GenUI's transformer consumes assistant messages only. Its cards have no
// dedicated DOM attribute, so check the host identity instead of their content.
function genuiRow(node: ElementRef | null) {
  const wrapper = node?.closest(historyRow);
  if (wrapper?.getAttribute("data-plugin-row") !== "true") return null;
  try {
    const id: unknown = JSON.parse(
      wrapper.getAttribute("data-history-row-id") ?? "",
    );
    return Array.isArray(id) &&
      id[0] === "genui" &&
      id[1] === wrapper.getAttribute("data-message-id")
      ? wrapper
      : null;
  } catch {
    return null;
  }
}

function reply(e: ElementRef | null) {
  if (!e || e.closest(skip)) return null;
  const g = genuiRow(e);
  if (g) return e.closest(cardControl)?.closest(historyRow) === g ? null : g;
  const r = e.closest(row),
    n = e.closest(native);
  if (r && r.getAttribute("data-bctlkind") !== "assistant_message") return null;
  if (n && (!r || n.closest(row) === r)) return n;
  return e.closest("[data-bcselection]," + group) ? r : null;
}

// Known row types only: neither endpoints nor intervening timeline rows may
// belong to a user, tool, unrelated plugin, or a different chat viewport.
function rangeHosts(range: RangeRef) {
  const start = reply(el(range.startContainer)),
    end = reply(el(range.endContainer));
  if (!start || !end) return null;
  if (start === end) {
    const nested = start.querySelectorAll(
      genuiRow(start)
        ? historyRow
        : historyRow +
            ', [data-bctlkind]:not([data-bctlkind="assistant_message"])',
    );
    if (Array.from(nested).some((node) => range.intersectsNode(node)))
      return null;
    return { host: start, source: start, parts: [start] };
  }
  const scope = start.closest(chatScroll);
  if (!scope || end.closest(chatScroll) !== scope) return null;
  const startRow = start.closest(historyRow),
    endRow = end.closest(historyRow);
  if (!startRow || !endRow) return null;
  const parts: ElementRef[] = [];
  for (const wrapper of Array.from(scope.querySelectorAll(historyRow))) {
    if (!range.intersectsNode(wrapper)) continue;
    if (genuiRow(wrapper)) {
      parts.push(wrapper);
      continue;
    }
    const body =
      wrapper.querySelector(native) ??
      wrapper.querySelector('[data-bctlkind="assistant_message"]');
    if (
      !body ||
      (body.closest(row) &&
        body.closest(row)?.getAttribute("data-bctlkind") !==
          "assistant_message")
    )
      return null;
    parts.push(body);
  }
  return parts.length ? { host: start, source: scope, parts } : null;
}

function cardTableRows(node: ElementRef): ElementRef[] | null {
  // GenUI Table's header and body cells share 110px minimum widths. Each
  // subsequent row wraps a cells row and optional comment controls.
  const [head, ...wrappers] = Array.from(node.children);
  if (
    !head ||
    !head.children.length ||
    getComputedStyle(node).getPropertyValue("min-width") !== "100%"
  )
    return null;
  const rows = [head, ...wrappers.map((wrapper) => wrapper.children[0])];
  if (
    rows.some(
      (line) =>
        !line ||
        getComputedStyle(line).getPropertyValue("flex-direction") !== "row" ||
        line.children.length !== head.children.length ||
        Array.from(line.children).some(
          (cell) =>
            getComputedStyle(cell).getPropertyValue("min-width") !== "110px",
        ),
    )
  )
    return null;
  return rows;
}

function cardCodeBody(node: ElementRef) {
  // Code renders a language header with a Copy Pressable followed by a
  // selectable monospace body. The scroll wrapper is optional.
  const [head, body] = Array.from(node.children);
  if (
    !head ||
    !body ||
    node.children.length !== 2 ||
    !head.querySelector('button,[role="button"],[tabindex="0"]')
  )
    return null;
  const label = head.children[0]?.textContent?.trim();
  if (
    !label ||
    !/^[\w+#.-]+$/.test(label) ||
    !/mono/i.test(
      getComputedStyle(head.children[0]).getPropertyValue("font-family"),
    )
  )
    return null;
  const text = Array.from(body.querySelectorAll('[dir="auto"]')).find((e) =>
    /mono/i.test(getComputedStyle(e).getPropertyValue("font-family")),
  );
  return text ||
    /mono/i.test(getComputedStyle(body).getPropertyValue("font-family"))
    ? { body, lang: label === "code" ? undefined : label }
    : null;
}
function block(e: ElementRef | null, root: ElementRef) {
  if (!e || e.closest('a,[role="link"],[data-bclink],' + marked("a")))
    return null;
  if (
    e.closest(tableFrame)?.querySelector('[data-image-omit-background="true"]')
  )
    return null;
  let target: ElementRef | null = null;
  for (let p: ElementRef | null = e; p && p !== root; p = p.parentElement) {
    if (
      p.matches(
        blocks + "," + tableFrame + ", [data-paseo-markdown-fence-source]",
      ) ||
      (p.matches(code) && !target)
    )
      target = p;
    if (p.matches(group) && !target) target = p;
  }
  if (genuiRow(root)) {
    if (e.closest(cardControl)?.closest(historyRow) === root) return null;
    let paragraph: ElementRef | null = null;
    for (let p: ElementRef | null = e; p && p !== root; p = p.parentElement) {
      if (cardTableRows(p) || cardCodeBody(p)) return p;
      if (!paragraph && p.matches('[dir="auto"]')) paragraph = p;
    }
    return target ?? paragraph ?? root;
  }
  return target;
}
function semanticTag(e: ElementRef) {
  return e.getAttribute(marker) || e.tagName.toLowerCase();
}
function read(n: NodeRef, r: RangeRef | undefined, imageLabel: string): Piece | null {
  if (r && !r.intersectsNode(n)) return null;
  const e = el(n);
  if (!e) return null;
  if (n.nodeType === 3) {
    const value = (n.textContent ?? "").slice(
      r?.startContainer === n ? r.startOffset : 0,
      r?.endContainer === n ? r.endOffset : undefined,
    );
    if (!value) return null;
    const s = getComputedStyle(e);
    return { tag: "#text", text: value, color: s.color, font: s.font };
  }
  if (
    n.nodeType !== 1 ||
    e.matches(skip + ", [data-paseo-markdown-list-marker]")
  )
    return null;
  const css = getComputedStyle(e);
  if (css.display === "none" || css.visibility === "hidden") return null;
  if (genuiRow(e)) {
    if (e.matches(cardControl)) return null;
    const lines = cardTableRows(e);
    if (lines) {
      const rows = lines.flatMap((line, index) => {
        if (r && !r.intersectsNode(line)) return [];
        const cells = Array.from(line.children).map((cell) => ({
          tag: index ? "td" : "th",
          children: [read(cell, r, imageLabel)].filter((v): v is Piece => !!v),
        }));
        return [{ tag: "tr", children: cells }];
      });
      return { tag: "table", children: rows };
    }
    const sample = cardCodeBody(e);
    if (sample) {
      const content = read(sample.body, r, imageLabel);
      return content && { tag: "pre", lang: sample.lang, children: [content] };
    }
  }
  if (!e.matches(blocks) && e.matches(group + "," + code)) {
    const converted = betterPiece(e, r, (node, range) => read(node, range, imageLabel));
    if (converted) return converted;
  }
  if (e.matches(tableFrame)) return betterPiece(e, r, (node, range) => read(node, range, imageLabel)) ?? null;
  let tag = semanticTag(e);
  const fence = e.getAttribute("data-paseo-markdown-fence-source");
  if (!r && fence !== null)
    return {
      tag: "pre",
      lang: e.getAttribute("data-paseo-markdown-language") ?? undefined,
      children: [{ tag: "#text", text: fence }],
    };
  if (tag === "img")
    return {
      tag: "#text",
      text:
        "[" + imageLabel + " " +
        (e.getAttribute("alt") ||
          e.getAttribute("data-paseo-markdown-alt") ||
          "") +
        "]",
    };
  const children = Array.from(e.childNodes).flatMap((c) => {
    const item = read(c, r, imageLabel);
    return item ? [item] : [];
  });
  if (!children.length && tag !== "br") return null;
  if (
    e.matches(code) &&
    tag !== "code" &&
    !e.querySelector("pre") &&
    !e.parentElement?.closest(code)
  )
    tag = "pre";
  const p: Piece = {
    tag,
    children,
    color: css.color,
    font: css.font,
    background: css.backgroundColor,
  };
  if (tag === "a") p.href = e.getAttribute("href") || undefined;
  if (tag === "pre") {
    const language = e.querySelector("code") ?? e;
    p.lang =
      e.getAttribute("data-paseo-markdown-language") ??
      language.getAttribute("data-language") ??
      e.getAttribute("data-language") ??
      language
        .getAttribute("class")
        ?.match(/(?:language|lang)-([\w+#.-]+)/)?.[1];
  }
  const list =
    tag === "li"
      ? e.parentElement?.closest("ol,ul," + marked("ol") + "," + marked("ul"))
      : null;
  if (list && semanticTag(list) === "ol") {
    const items = Array.from(
      list.querySelectorAll("li," + marked("li")),
    ).filter(
      (c) =>
        c.parentElement?.closest(
          "ol,ul," + marked("ol") + "," + marked("ul"),
        ) === list,
    );
    const step = list.getAttribute("reversed") === null ? 1 : -1;
    let ordinal = Number(
      list.getAttribute("data-paseo-markdown-list-start") ??
        list.getAttribute("start") ??
        (step === 1 ? 1 : items.length),
    );
    for (const item of items) {
      ordinal = Number(item.getAttribute("value") ?? ordinal);
      if (item === e) break;
      ordinal += step;
    }
    p.number = ordinal;
  }
  return p;
}
function bounds(target: ElementRef, r?: RangeRef) {
  const rects: Box[] = [];
  function collect(n: NodeRef) {
    if (n.nodeType === 3) {
      const span = document.createRange();
      span.selectNodeContents(n);
      rects.push(...Array.from(span.getClientRects()));
      return;
    }
    if (n.nodeType !== 1) return;
    const e = n as ElementRef;
    if (e.matches(skip)) return;
    const boxes = Array.from(e.getClientRects()).filter(
      (b) => b.width && b.height,
    );
    if (boxes.length) rects.push(...boxes);
    else Array.from(e.childNodes).forEach(collect);
  }
  if (r) rects.push(...Array.from(r.getClientRects()));
  else collect(target);
  let left = 0,
    top = 0,
    right = window.innerWidth,
    bottom = window.innerHeight;
  for (let p = target.parentElement; p; p = p.parentElement) {
    const css = getComputedStyle(p),
      b = p.getBoundingClientRect();
    if (/auto|scroll|hidden|clip/.test(css.overflowX)) {
      left = Math.max(left, b.left);
      right = Math.min(right, b.right);
    }
    if (/auto|scroll|hidden|clip/.test(css.overflowY)) {
      top = Math.max(top, b.top);
      bottom = Math.min(bottom, b.bottom);
    }
  }
  const visible = rects
    .map((b) => ({
      left: Math.max(left, b.left),
      right: Math.min(right, b.right),
      top: Math.max(top, b.top),
      bottom: Math.min(bottom, b.bottom),
    }))
    .filter((b) => b.right > b.left && b.bottom > b.top);
  if (!visible.length) return null;
  return visible.reduce((a, b) => ({
    left: Math.min(a.left, b.left),
    top: Math.min(a.top, b.top),
    right: Math.max(a.right, b.right),
    bottom: Math.max(a.bottom, b.bottom),
  }));
}
async function copyText(value: string) {
  if (navigator.clipboard?.writeText)
    return navigator.clipboard.writeText(value);
  let written = false;
  const onCopy = (e: Evt) => {
    if (e.clipboardData) {
      e.clipboardData.setData("text/plain", value);
      e.preventDefault();
      e.stopImmediatePropagation();
      written = true;
    }
  };
  document.addEventListener("copy", onCopy, true);
  try {
    if (!document.execCommand("copy") || !written)
      throw Error("copyFailedRetry");
  } finally {
    document.removeEventListener("copy", onCopy, true);
  }
}
type Options = {
  strings: () => Strings;
  settings: () => Settings;
  append: (target: QuoteTarget, quoted: string) => Promise<boolean>;
  refresh: () => void;
};
const toolbarStyles = `
[data-better-selector] [role="toolbar"] {
  position:fixed;pointer-events:auto;align-items:center;flex-wrap:wrap;max-width:calc(100vw - 16px);
  padding:4px;gap:2px;border-radius:18px;background:var(--colors-surface2, rgba(34,37,46,.93));
  background:color-mix(in srgb, var(--colors-surface2, #22252e) 92%, transparent);
  color:var(--colors-foreground, #f7f8fc);border:1px solid var(--colors-border, #ffffff26);
  border-color:color-mix(in srgb, var(--colors-border, #ffffff26) 75%, transparent);
  backdrop-filter:blur(12px);box-shadow:0 4px 18px #0003,0 1px 4px #0002;font:500 12px/1.3 system-ui;
  animation:better-selector-enter 110ms ease-out;transition:opacity 120ms
}
[data-better-selector] button {
  display:inline-flex;align-items:center;gap:5px;padding:6px 8px;border:0;border-radius:14px;
  color:inherit;background:transparent;font:inherit;cursor:pointer;transition:background 100ms,transform 100ms
}
[data-better-selector] button:hover,[data-better-selector] button:focus-visible {background:color-mix(in srgb, var(--colors-foreground, #fff) 10%, transparent)}
[data-better-selector] button:active {transform:scale(.96)}
[data-better-selector] button[data-action="screenshot"] {color:var(--colors-accent, #38bdf8);background:color-mix(in srgb, var(--colors-accent, #38bdf8) 14%, transparent)}
[data-better-selector] button[data-action="screenshot"]:hover {background:color-mix(in srgb, var(--colors-accent, #38bdf8) 24%, transparent)}
[data-better-selector] [role="separator"] {align-self:center;height:16px;width:1px;margin:0 3px;background:var(--colors-border, rgba(128,128,128,.35))}
[data-better-selector] [data-block-fill] {
  position:fixed;pointer-events:none;border:none;outline:none;border-radius:8px;
  background:color-mix(in srgb, var(--colors-accent, #7da0d2) 8%, transparent);opacity:0;transition:opacity 150ms ease
}
[data-better-selector] [role="status"] {
  position:fixed;pointer-events:none;box-sizing:border-box;max-width:calc(100vw - 16px);
  padding:5px 10px;border-radius:16px;--tone:var(--colors-status-success, #4caf82);
  background:var(--colors-surface2, #22252e);
  background:color-mix(in srgb, var(--colors-surface2, #22252e) 85%, var(--tone));
  color:var(--colors-foreground, #f7f8fc);
  backdrop-filter:blur(12px);font:500 12px/1.4 system-ui;opacity:0;transition:opacity 150ms ease
}
[data-better-selector] [role="status"][data-tone="warn"] {--tone:var(--colors-status-warning, #dca546)}
[data-better-selector] [role="status"][data-tone="error"] {--tone:var(--colors-status-danger, #ef6767)}
[data-better-selector] [role="status"]:empty {padding:0}
@keyframes better-selector-enter {from{opacity:0;transform:translateY(2px)}to{opacity:1;transform:translateY(0)}}
@media(prefers-reduced-motion:reduce){[data-better-selector] *{animation:none!important;transition:none!important}}
`;
const icons: Record<string, string> = {
  text: "M8 8h12v13H8z M5 16H3V3h12v2",
  markdown: "M2 17V7l4 5 4-5v10 M17 7v10m-4-4 4 4 4-4",
  code: "m8 6-6 6 6 6m8-12 6 6-6 6",
  quote: "M4 7h6v7l-4 4m8-11h6v7l-4 4",
  screenshot: "M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
};
function buttonIcon(key: string) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg"),
    path = document.createElementNS(ns, "path");
  for (const [k, v] of Object.entries({
    viewBox: "0 0 24 24",
    width: "14",
    height: "14",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.8",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  }))
    svg.setAttribute(k, v);
  path.setAttribute("d", icons[key]);
  svg.appendChild(path);
  return svg;
}
export function installWeb(opts: Options) {
  if (Platform.OS !== "web" || typeof document === "undefined")
    return { update: () => {}, dispose: () => {} };
  for (const overlay of Array.from(document.body.querySelectorAll("[data-best-selector]"))) {
    overlay.remove();
  }
  const root = document.createElement("div"),
    style = document.createElement("style"),
    fill = document.createElement("div"),
    bar = document.createElement("div"),
    status = document.createElement("span");
  root.setAttribute("data-better-selector", "");
  root.style.cssText =
    "position:fixed;inset:0;z-index:10002;pointer-events:none";
  style.textContent = toolbarStyles;
  bar.style.display = "none";
  status.setAttribute("role", "status");
  bar.setAttribute("role", "toolbar");
  root.appendChild(style);
  fill.setAttribute("data-block-fill", "");
  fill.setAttribute("aria-hidden", "true");
  root.appendChild(fill);
  root.appendChild(bar);
  root.appendChild(status);
  document.body.appendChild(root);
  let point: { x: number; y: number } | undefined,
    drag = false,
    frameId = 0,
    leave = 0,
    disposed = false,
    locked = false,
    epoch = 0;
  let active: ElementRef | null = null,
    selectionKey = "",
    snapshot: RangeRef | undefined,
    signature = "",
    owner: ElementRef | null = null;
  let dismissed: ElementRef | null = null,
    held = false;
  let candidate: ElementRef | null = null;
  let hoverTimer = 0;
  let toastTimer = 0;
  type Tone = "success" | "warn" | "error";
  let lastStrings: Strings | undefined;
  let toastKey: keyof Strings | undefined;
  function showToast(message: keyof Strings, tone: Tone) {
    window.clearTimeout(toastTimer);
    status.setAttribute("data-tone", tone);
    toastKey = message;
    status.textContent = opts.strings()[message];
    const anchor = bar.getBoundingClientRect();
    status.style.left = "8px";
    const badge = status.getBoundingClientRect();
    status.style.left = Math.max(8, Math.min(anchor.left, window.innerWidth - badge.width - 8)) + "px";
    status.style.top = (anchor.top >= badge.height + 16
      ? anchor.top - badge.height - 8
      : Math.min(window.innerHeight - badge.height - 8, anchor.bottom + 8)) + "px";
    status.style.opacity = "1";
    toastTimer = window.setTimeout(() => {
      status.style.opacity = "0";
      toastTimer = window.setTimeout(() => { toastKey = undefined; status.textContent = ""; }, 150);
    }, 1600);
  }
  function resetHover() {
    window.clearTimeout(hoverTimer);
    hoverTimer = 0;
    candidate = null;
  }
  function readyForHover(source: ElementRef) {
    if (candidate !== source) {
      resetHover();
      candidate = source;
      hoverTimer = window.setTimeout(() => {
        hoverTimer = 0;
        schedule();
      }, 500);
    }
    return hoverTimer === 0;
  }
  const resize = new ResizeObserver(() => schedule());
  function hide() {
    resize.disconnect();
    active = null;
    signature = "";
    snapshot = undefined;
    fill.style.opacity = "0";
    bar.style.display = "none";
    epoch++;
    locked = false;
  }
  function bindOwner(host: ElementRef) {
    if (owner === host) return;
    owner = host;
    opts.refresh();
  }
  function quoteTarget(source: ElementRef): QuoteTarget {
    const agentOf = (node: ElementRef) => {
      const marked = node.closest("[data-bctlagent],[data-bcagent]");
      return marked?.getAttribute("data-bctlagent") || marked?.getAttribute("data-bcagent") || undefined;
    };
    const agentId = agentOf(source);
    if (agentId) return { agentId };
    const scroll = source.closest('[data-testid="agent-chat-scroll"]');
    for (const input of Array.from(scroll?.querySelectorAll("[data-composer-input]") ?? [])) {
      if (input.getClientRects().length && getComputedStyle(input).visibility !== "hidden") {
        const id = agentOf(input);
        if (id) return { agentId: id };
      }
    }
    const paneId = source.closest('[data-testid^="workspace-pane-"]')
      ?.getAttribute("data-testid")?.slice("workspace-pane-".length);
    const path = window.location.hash + "/" + window.location.pathname;
    const workspace = path.match(/\/workspaces?\/([^/?#]+)/)?.[1];
    return { paneId, workspaceId: workspace && decodeURIComponent(workspace) };
  }
  async function action(key: string) {
    const source = active,
      generation = epoch;
    if (!source?.isConnected || locked) return;
    const scope = snapshot ? rangeHosts(snapshot) : null;
    if (snapshot && scope?.source !== source) return;
    const piece =
      scope && scope.parts.length > 1
        ? {
            tag: "div",
            children: scope.parts.flatMap((part) => read(part, snapshot, opts.strings().imagePlaceholder) ?? []),
          }
        : read(scope?.parts[0] ?? source, snapshot, opts.strings().imagePlaceholder);
    if (!piece) return;
    const value = plain(piece);
    locked = true;
    let feedback: keyof Strings = "actionFailedRetry";
    let tone: Tone = "success";
    try {
      if (key === "screenshot") {
        const st = getComputedStyle(source);
        let bg = "white";
        for (let e: ElementRef | null = source; e; e = e.parentElement) {
          const c = getComputedStyle(e).backgroundColor;
          if (c !== "transparent" && c !== "rgba(0, 0, 0, 0)") {
            bg = c;
            break;
          }
        }
        const rootStyle = getComputedStyle(document.documentElement);
        const token = (name: string, fallback: string) =>
          rootStyle.getPropertyValue("--colors-" + name).trim() || fallback;
        if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined")
          throw Error("clipboardUnsupported");
        const png = visualPng(
          (scope?.parts ?? [source]) as unknown as HTMLElement[],
          snapshot as unknown as Range | undefined,
          opts.settings().screenshotScrollMode, bg, st.color, pixelScale, opts.strings().clippedNotice,
        ).catch(() => renderCard<Png>(
          piece,
          Math.max(
            320,
            Math.min(960, source.getBoundingClientRect().width || 640),
          ),
          {
            background: token("surface1", bg),
            foreground: token("foreground", st.color),
            accent: token("accent", st.color),
            border: token("border", "#888"),
            code: token(
              "surface2",
              st.color === "rgb(255, 255, 255)" ? "#282930" : "#85859522",
            ),
          },
          () => document.createElement("canvas") as unknown as CardCanvas<Png>,
        ));
        await navigator.clipboard!.write!([
          new ClipboardItem({ "image/png": png }),
        ]);
        feedback = "copiedImage";
      } else if (key === "quote") {
        const quoted = quote(value);
        try {
          const focused = await opts.append(quoteTarget(source), quoted);
          feedback = focused ? "quoteAdded" : "quoteAddedClick";
          if (!focused) tone = "warn";
        } catch {
          tone = "warn";
          await copyText(quoted);
          feedback = "quoteCopiedFallback";
        }
      } else {
        await copyText(key === "markdown" ? markdown(piece) : value);
        feedback = "copied";
      }
    } catch (err) {
      tone = "error";
      feedback = err instanceof Error && err.message === "clipboardUnsupported"
        ? "clipboardUnsupported" : key === "screenshot" ? "actionFailedRetry" : "copyFailedRetry";
    } finally {
      if (epoch === generation) {
        locked = false;
        showToast(feedback, tone);
        schedule();
      }
    }
  }
  function update() {
    if (disposed) return;
    const strings = opts.strings();
    if (toastKey && status.textContent !== strings[toastKey]) status.textContent = strings[toastKey];
    const sel = document.getSelection(),
      selected = !!sel && !sel.isCollapsed;
    if (selected) resetHover();
    if (
      drag ||
      Array.from(document.body.querySelectorAll(foreign)).some(
        (e) =>
          e.getClientRects().length &&
          getComputedStyle(e).visibility !== "hidden",
      )
    ) {
      resetHover();
      return hide();
    }
    let source: ElementRef | null = null,
      host: ElementRef | null = null,
      r: RangeRef | undefined;
    const settings = opts.settings();
    if (selected) {
      if (!settings.selection || sel.rangeCount !== 1 || !sel.toString().trim())
        return hide();
      r = sel.getRangeAt(0);
      const scope = rangeHosts(r);
      if (!scope) return hide();
      // Controls inside the selection are omitted by read(). Respect active table gestures.
      const excluded =
        '[data-table-cell-column][data-image-omit-background="true"]';
      if (
        scope.parts.some((part) =>
          Array.from(part.querySelectorAll(excluded)).some((e) =>
            r!.intersectsNode(e),
          ),
        )
      )
        return hide();
      host = scope.host;
      source = scope.source;
    } else if (settings.hover && point) {
      const hit = document.elementFromPoint(point.x, point.y);
      if ((held || hit?.closest(own) || leave) && active && !snapshot) {
        source = active;
        host = reply(source);
      } else {
        host = reply(hit);
        source = host ? block(hit, host) : null;
      }
    }
    if (!source || !host || !source.isConnected || dismissed === source) {
      resetHover();
      return hide();
    }
    if (!selected && !readyForHover(source)) return hide();
    const box = bounds(source, r);
    if (!box) return hide();
    const flags = selected ? settings.selectionButtons : settings.hoverButtons;
    const buttons: Array<[string, string]> = [];
    if (flags.text) buttons.push(["text", strings.text]);
    if (flags.markdown) buttons.push(["markdown", strings.markdown]);
    if (
      !selected && settings.hoverButtons.code &&
      (
        source.matches(
          "pre," +
            marked("pre") +
            "," +
            code +
            ", [data-paseo-markdown-fence-source]",
        ) ||
        (source.matches(group) && source.querySelector(code)))
    )
      buttons.push(["code", strings.code]);
    if (flags.quote) buttons.push(["quote", strings.quote]);
    if (flags.screenshot) buttons.push(["screenshot", strings.screenshot]);
    if (!buttons.length) return hide();
    fill.style.opacity = selected ? "0" : "1";
    if (!selected) {
      fill.style.left = box.left - 4 + "px";
      fill.style.top = box.top - 4 + "px";
      fill.style.width = box.right - box.left + 8 + "px";
      fill.style.height = box.bottom - box.top + 8 + "px";
    }
    bindOwner(host);
    const sig = buttons.map(([id]) => id).join("|"),
      key = selected ? sel!.toString() : "";
    const selectionChanged = source !== active || key !== selectionKey || !!snapshot !== selected;
    if (
      selectionChanged ||
      sig !== signature ||
      strings !== lastStrings
    ) {
      if (selectionChanged || sig !== signature) {
        epoch++;
        locked = false;
      }
      lastStrings = strings;
      resize.disconnect();
      resize.observe(source);
      bar.replaceChildren();
      for (const [id, label] of buttons) {
        const btn = document.createElement("button");
        btn.setAttribute("type", "button");
        if (id === "screenshot" && buttons.length > 1) {
          const divider = document.createElement("span");
          divider.setAttribute("role", "separator");
          bar.appendChild(divider);
        }
        btn.setAttribute("data-action", id);
        btn.setAttribute("aria-label", label);
        btn.appendChild(buttonIcon(id));
        const caption = document.createElement("span");
        caption.textContent = label;
        btn.appendChild(caption);
        btn.addEventListener("click", () => void action(id));
        bar.appendChild(btn);
      }

    }
    active = source;
    snapshot = r;
    signature = sig;
    selectionKey = key;
    bar.style.display = "flex";
    const size = bar.getBoundingClientRect();
    let left = selected
      ? (box.left + box.right - size.width) / 2
      : box.right - size.width;
    let hoverTop = box.top - size.height >= 8 ? box.top - size.height : box.top;
    if (!selected) {
      const controls = Array.from(
        (source.closest(group) ?? source).querySelectorAll(
          'button,input,textarea,select,[role="button"],[role="slider"],[role="tab"],[data-testid="reply-prose-action-anchor"]',
        ),
      );
      for (const control of controls) {
        const b = control.getBoundingClientRect();
        if (
          b.width &&
          b.left < left + size.width &&
          b.right > left &&
          b.top < hoverTop + size.height &&
          b.bottom > hoverTop
        ) {
          if (b.left - size.width - 4 >= 8) left = b.left - size.width - 4;
          else hoverTop = b.bottom + 4;
        }
      }
    }
    const above = box.top - size.height - 4;
    bar.style.left =
      Math.max(8, Math.min(window.innerWidth - size.width - 8, left)) + "px";
    bar.style.top =
      Math.max(
        8,
        Math.min(
          window.innerHeight - size.height - 8,
          selected ? (above >= 8 ? above : box.bottom + 4) : hoverTop,
        ),
      ) + "px";
  }
  function schedule() {
    if (!frameId && !disposed)
      frameId = window.requestAnimationFrame(() => {
        frameId = 0;
        update();
      });
  }
  function cancelLeave() {
    window.clearTimeout(leave);
    leave = 0;
    bar.style.opacity = "1";
  }
  function move(e: Evt) {
    if (e.pointerType === "touch") return;
    point = { x: e.clientX, y: e.clientY };
    const host = reply(e.target),
      b = host ? block(e.target, host) : null;
    if (
      !e.target.closest(own) &&
      b !== dismissed &&
      document.getSelection()?.isCollapsed !== false
    )
      dismissed = null;
    if (b || e.target.closest(own)) cancelLeave();
    else if (active && !snapshot && !leave) {
      bar.style.opacity = "0.75";
      leave = window.setTimeout(() => {
        leave = 0;
        schedule();
      }, 120);
    }
    schedule();
  }
  const down = (e: Evt) => {
    if (e.target.closest(own)) return;
    if (e.button !== 0) return;
    cancelLeave();
    resetHover();
    dismissed = null;
    owner = null;
    const host = reply(e.target);
    if (host) bindOwner(host);
    drag = true;
    hide();
  };
  const up = () => {
    drag = false;
    schedule();
  };
  const key = (e: Evt) => {
    if (e.key === "Escape") {
      dismissed = active;
      hide();
    } else if (e.key?.startsWith("Arrow")) {
      dismissed = null;
      schedule();
    }
  };
  bar.addEventListener("mousedown", (e) => e.preventDefault());
  bar.addEventListener("focusin", () => {
    held = true;
  });
  bar.addEventListener("focusout", () => {
    held = false;
    schedule();
  });
  const listeners: Array<[Events, string, (e: Evt) => void]> = [
    [document, "pointermove", move],
    [
      document,
      "pointerout",
      (e) => {
        if (!e.relatedTarget) {
          cancelLeave();
          resetHover();
          point = undefined;
          leave = window.setTimeout(() => {
            leave = 0;
            schedule();
          }, 120);
        }
      },
    ],
    [document, "pointerdown", down],
    [window, "pointerup", up],
    [window, "pointercancel", up],
    [document, "selectionchange", schedule],
    [document, "keydown", key],
    [document, "scroll", schedule],
    [window, "resize", schedule],
    [
      window,
      "blur",
      () => {
        point = undefined;
        resetHover();
        drag = false;
        dismissed = active;
        hide();
      },
    ],
  ];
  for (const [bus, name, fn] of listeners) bus.addEventListener(name, fn, true);
  const observer = new MutationObserver((entries) => {
    if (entries.some((m) => !el(m.target)?.closest(own))) {
      if (active || point || document.getSelection()?.isCollapsed === false)
        schedule();
    }
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["style", "class", "hidden"],
  });
  return {
    update: schedule,
    dispose() {
      disposed = true;
      hide();
      observer.disconnect();
      cancelLeave();
      window.cancelAnimationFrame(frameId);
      for (const [bus, name, fn] of listeners)
        bus.removeEventListener(name, fn, true);
      resetHover();
      window.clearTimeout(toastTimer);
      root.remove();
    },
  };
}

// Better Paseo renders React Native Views for Markdown. These shapes come from its
// markdown-table-frame, list rows, quote action and codeArea renderers.
function betterPiece(
  e: ElementRef,
  r: RangeRef | undefined,
  walk: (node: NodeRef, range?: RangeRef) => Piece | null,
): Piece | undefined {
  if (!e.matches(group + "," + code + "," + tableFrame)) return undefined;
  const selected = (node: NodeRef) => !r || r.intersectsNode(node);
  const style = (node: ElementRef, key: string) =>
    getComputedStyle(node).getPropertyValue(key);
  const supported = (node: ElementRef) =>
    selected(node) &&
    !node.matches(skip) &&
    !node.matches(
      '[data-testid="reply-prose-action-anchor"],[data-testid="preview-line-numbers"]',
    ) &&
    style(node, "display") !== "none" &&
    style(node, "visibility") !== "hidden";

  function tablePiece(frame: ElementRef): Piece {
    const rows = new Map<number, Piece[]>();
    for (const cell of Array.from(
      frame.querySelectorAll("[data-table-cell-row][data-table-cell-column]"),
    )) {
      if (!selected(cell)) continue;
      const index = Number(cell.getAttribute("data-table-cell-row"));
      const column = Number(cell.getAttribute("data-table-cell-column"));
      const body = contents(cell);
      if (!body.length && r) continue;
      const cells = rows.get(index) ?? [];
      cells[column] = { tag: index ? "td" : "th", children: body };
      rows.set(index, cells);
    }
    return {
      tag: "table",
      children: Array.from(rows.values(), (cells) => ({
        tag: "tr",
        children: Array.from(
          cells,
          (cell) => cell ?? { tag: "td", children: [] },
        ),
      })),
    };
  }

  function codePiece(area: ElementRef): Piece {
    const lines: Piece[] = [];
    for (const row of Array.from(area.querySelectorAll("div"))) {
      if (!selected(row) || style(row, "flex-direction") !== "row") continue;
      const fields = Array.from(row.children);
      const last = fields[fields.length - 1];
      if (
        !last ||
        fields.length > 2 ||
        last.querySelector("div") ||
        !selected(last)
      )
        continue;
      if (fields.length === 2 && !/^\d*$/.test(fields[0].textContent ?? ""))
        continue;
      const body = walk(last, r);
      if (lines.length) lines.push({ tag: "#text", text: "\n" });
      if (body) lines.push(body);
    }
    const header = area.parentElement?.children[0];
    const lang =
      header && header !== area && header.children.length >= 3
        ? header.children[0]?.textContent?.trim()
        : undefined;
    const fallback = () =>
      Array.from(area.childNodes).flatMap((node) => walk(node, r) ?? []);
    return {
      tag: "pre",
      lang: lang && /^[\w.+#-]+$/.test(lang) ? lang.toLowerCase() : undefined,
      children: lines.length ? lines : fallback(),
    };
  }

  function rowInfo(node: ElementRef) {
    const [marker, body] = Array.from(node.children);
    if (
      !marker ||
      !body ||
      node.children.length !== 2 ||
      style(node, "flex-direction") !== "row"
    )
      return null;
    const label = marker.textContent?.trim() ?? "";
    if (!/^(?:[•◦‣]|\d+\.)$/.test(label)) return null;
    return {
      body,
      tag: label.endsWith(".") ? "ol" : "ul",
      number: parseInt(label, 10),
      inset: parseFloat(style(node, "margin-left")) || 0,
    };
  }

  function listPiece(node: ElementRef): Piece | null {
    if (!node.children.length) return null;
    const rows = Array.from(node.children, rowInfo);
    if (rows.some((row) => !row)) return null;
    const root: Piece = { tag: "div", children: [] };
    const stack: { inset: number; list: Piece; last: Piece }[] = [];
    for (const info of rows) {
      if (!info) continue;
      while (stack.length && stack[stack.length - 1].inset > info.inset)
        stack.pop();
      let level = stack[stack.length - 1];
      if (level?.inset === info.inset && level.list.tag !== info.tag) {
        stack.pop();
        level = stack[stack.length - 1];
      }
      const item: Piece = { tag: "li", children: [] };
      if (info.tag === "ol") item.number = info.number;
      if (level?.inset !== info.inset) {
        const list: Piece = { tag: info.tag, children: [] };
        (level?.last ?? root).children!.push(list);
        level = { inset: info.inset, list, last: item };
        stack.push(level);
      }
      level.last = item;
      level.list.children!.push(item);
      const body = visit(info.body);
      if (body) item.children!.push(body);
    }
    function prune(piece: Piece): boolean {
      if (!piece.children || !["div", "ul", "ol", "li"].includes(piece.tag))
        return true;
      piece.children = piece.children.filter(prune);
      return piece.children.length > 0;
    }
    prune(root);
    return root.children!.length === 1 ? root.children![0] : root;
  }

  function contents(node: ElementRef): Piece[] {
    return Array.from(node.childNodes).flatMap(
      (child) =>
        (child.nodeType === 1 ? visit(child as ElementRef) : walk(child, r)) ??
        [],
    );
  }
  function visit(node: ElementRef): Piece | null {
    if (!supported(node)) return null;
    if (
      !node.matches(group + "," + code) &&
      node.matches(blocks + ",strong,em,i,b,a,br,img,code")
    )
      return walk(node, r);
    if (node.matches('[data-testid="markdown-table-frame"]'))
      return tablePiece(node);
    if (node.matches(code)) return codePiece(node);
    const directCode = Array.from(node.children).find((child) =>
      child.matches(code),
    );
    if (directCode && node.matches("[data-bcselection]"))
      return selected(directCode) ? codePiece(directCode) : null;
    const list = listPiece(node);
    if (list) return list;
    const [first, actions] = Array.from(node.children);
    if (
      first &&
      actions &&
      style(node, "border-left-width") === "2px" &&
      style(node, "flex-direction") === "row"
    ) {
      const body = visit(first);
      return body && { tag: "blockquote", children: [body] };
    }
    const prefix = first?.textContent ?? "";
    if (
      first &&
      /^#{1,4} $/.test(prefix) &&
      first !== node.children[node.children.length - 1]
    ) {
      const body = Array.from(node.childNodes)
        .filter((child) => child !== first)
        .flatMap(
          (child) =>
            (child.nodeType === 1
              ? visit(child as ElementRef)
              : walk(child, r)) ?? [],
        );
      return body.length
        ? { tag: "h" + (prefix.length - 1), children: body }
        : null;
    }
    const parts = contents(node);
    if (!parts.length) return node.tagName === "BR" ? { tag: "br" } : null;
    const href =
      node.getAttribute("data-bclinkhref") ?? node.getAttribute("href");
    if (href) return { tag: "a", href, children: parts };
    const parent = node.parentElement;
    const display = style(node, "display");
    let result: Piece = {
      tag: display.startsWith("inline") ? "span" : "div",
      children: parts,
    };
    if (parent && (display.startsWith("inline") || node.tagName === "SPAN")) {
      if (
        style(node, "font-style") === "italic" &&
        style(parent, "font-style") !== "italic"
      )
        result = { tag: "em", children: [result] };
      if (
        +style(node, "font-weight") >= 600 &&
        +style(parent, "font-weight") < 600
      )
        result = { tag: "strong", children: [result] };
      const mono = /mono|menlo|consolas|courier/i;
      if (
        mono.test(style(node, "font-family")) &&
        !mono.test(style(parent, "font-family"))
      )
        result = { tag: "code", children: [result] };
    }
    return result;
  }
  return visit(e) ?? { tag: "div", children: [] };
}
