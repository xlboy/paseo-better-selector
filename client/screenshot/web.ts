/// <reference lib="dom" />
import type { Settings } from "../../shared/settings";

type Mode = Settings["screenshotScrollMode"];
const omitted = '[data-better-selector],[data-bcselectionbar],[data-copy-selection],[data-testid="reply-prose-action-anchor"],[data-testid="markdown-block-menu-slot"],[data-testid="table-selection-menu-row"],[data-testid="reply-block-menu"],script,style,link,iframe';

export function scrollPlan(mode: Mode, overflow: string, height: number, content: number, x: number, y: number) {
  const expand = mode === "expand" && /^(auto|scroll|overlay)$/.test(overflow) && content > height;
  return { expand, x: -x, y: expand ? 0 : -y };
}

export async function visualPng(parts: HTMLElement[], range: Range | undefined, mode: Mode,
  background: string, foreground: string, scaleFor: (width: number, height: number) => number, clippedNotice: string) {
  const doc = parts[0].ownerDocument;
  const view = doc.defaultView!;
  const host = doc.createElement("div");
  host.style.cssText = "position:fixed;left:-100000px;top:0;pointer-events:none";
  host.setAttribute("data-better-selector", "");
  const frame = doc.createElement("div");
  host.attachShadow({ mode: "closed" }).append(frame);
  const relax = new Set<Element>();
  function copy(node: Node): Node | null {
    if (range && !range.intersectsNode(node)) return null;
    if (node.nodeType === 3) {
      const value = node.nodeValue ?? "";
      return doc.createTextNode(value.slice(range?.startContainer === node ? range.startOffset : 0,
        range?.endContainer === node ? range.endOffset : undefined));
    }
    if (!(node instanceof view.Element) || node.matches(omitted)) return null;
    const css = view.getComputedStyle(node);
    if (css.display === "none") return null;
    const clone = node.cloneNode(false) as HTMLElement | SVGElement;
    for (const attr of clone.getAttributeNames()) {
      if (/^on/i.test(attr) || attr === "autofocus") clone.removeAttribute(attr);
    }
    clone.removeAttribute("style");
    for (const prop of Array.from(css)) clone.style.setProperty(prop, css.getPropertyValue(prop));
    clone.style.setProperty("animation", "none");
    clone.style.setProperty("transition", "none");
    let inner: Element = clone;
    const plan = scrollPlan(mode, css.overflowY, node.clientHeight, node.scrollHeight, node.scrollLeft, node.scrollTop);
    if (plan.x || plan.y) {
      const wrap = doc.createElement("div");
      wrap.style.cssText = "box-sizing:content-box;flex:none;margin:0;padding:0;border:0";
      for (const prop of ["display","flex-direction","flex-wrap","align-items","align-content","justify-content","grid-template-columns","grid-template-rows","gap"])
        wrap.style.setProperty(prop, css.getPropertyValue(prop));
      wrap.style.width = Math.max(0,node.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)) + "px";
      if (!plan.expand) wrap.style.height = Math.max(0,node.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom)) + "px";
      wrap.style.transform = `translate(${plan.x}px,${plan.y}px)`;
      clone.style.display = "block";
      clone.style.overflow = "hidden";
      clone.append(wrap);
      inner = wrap;
    }
    for (const child of Array.from(node.childNodes)) {
      const next = copy(child);
      if (next) inner.append(next);
      if (relax.delete(child as Element)) relax.add(node);
    }
    if (plan.expand) relax.add(node);
    if (relax.has(node) || (range && node instanceof view.HTMLElement && (node.contains(range.startContainer) || node.contains(range.endContainer)))) {
      clone.style.height = "auto";
      clone.style.maxHeight = "none";
      clone.style.minHeight = "0";
      clone.style.flexBasis = "auto";
      clone.style.overflowY = plan.x ? "hidden" : "visible";
    }
    return clone;
  }
  const roots = parts.map(part => {
    const ancestor = range?.commonAncestorContainer;
    const element = ancestor?.nodeType === 1 ? ancestor as HTMLElement : ancestor?.parentElement;
    return element && part.contains(element) ? element : part;
  });
  function bounds(element: HTMLElement) {
    const box = element.getBoundingClientRect();
    if (box.width) return box;
    const all = doc.createRange();
    all.selectNodeContents(element);
    return all.getBoundingClientRect();
  }
  const boxes = roots.map(bounds);
  const width = Math.ceil(Math.max(...boxes.map(b => b.width)));
  if (!width) throw Error("截图区域不可见");
  frame.style.cssText = `width:${width}px;display:flow-root;overflow:hidden;background:${background}`;
  for (const root of roots) {
    const cloned = copy(root) as HTMLElement | null;
    if (!cloned) continue;
    cloned.style.margin = "0";
    cloned.style.position = "static";
    cloned.style.transform = "none";
    frame.append(cloned);
  }
  doc.body.append(host);
  let height: number, clipped: boolean, markup: string;
  try {
    const full = Math.ceil(frame.getBoundingClientRect().height);
    const limit = Math.ceil(boxes.reduce((n,b) => n + b.height,0)) + 2400;
    clipped = mode === "expand" && full > limit;
    height = clipped ? limit : full;
    if (!height) throw Error("截图区域为空");
    frame.style.height = height + "px";
    markup = new XMLSerializer().serializeToString(frame);
  } finally { host.remove(); }
  const pad = 12, w = width + 2 * pad, h = height + 2 * pad;
  const scale = scaleFor(w,h);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width*scale}" height="${height*scale}" viewBox="0 0 ${width} ${height}"><foreignObject width="100%" height="100%">${markup}</foreignObject></svg>`;
  const img = new view.Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await img.decode();
  const canvas = doc.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale,scale);
  ctx.fillStyle = background;
  ctx.beginPath();
  ctx.roundRect(0,0,w,h,12);
  ctx.fill();
  ctx.drawImage(img,pad,pad,width,height);
  if (clipped) {
    const fade = ctx.createLinearGradient(0,h-72,0,h-24);
    fade.addColorStop(0,"transparent");
    fade.addColorStop(1,background);
    ctx.fillStyle = fade;
    ctx.fillRect(pad,h-72,width,60);
    ctx.fillStyle = foreground;
    ctx.font = "14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(clippedNotice,w/2,h-19);
  }
  return new Promise<Blob>((resolve,reject) => canvas.toBlob(b => b ? resolve(b) : reject(Error("PNG 编码失败")), "image/png"));
}
