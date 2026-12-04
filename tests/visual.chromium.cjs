// Run with playwright-core on NODE_PATH and its matching Chromium installed.
const { chromium } = require("playwright-core");
const { readFileSync } = require("node:fs");
const ts = require("typescript");
const assert = require("node:assert/strict");
const path = require("node:path");

async function run() {
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage({deviceScaleFactor:2});
    const rows = Array.from({length:20},(_,i) => `<div class="line"><span>${i+1}</span><code>const value = ${i};</code></div>`).join("");
    await page.setContent(`<style>*{box-sizing:border-box}body{margin:0;background:white}article{width:320px;border:2px solid #657;border-radius:10px;padding:8px;font:14px Arial}.tabs,.line{display:flex;gap:12px}.note{background:#beb;color:green}.item{border:1px solid silver;border-radius:4px;display:flex;align-items:center}header{background:#acf}.scroll{height:60px;overflow:auto}.line{width:500px;height:20px}.line span{background:#eee;width:32px}</style><article><div class="tabs"><b>Preview</b><span>Source</span></div><div class="note">Healthy</div>${["red","orange","green"].map(c => `<div class="item"><svg width="14" height="14"><circle cx="7" cy="7" r="5" fill="${c}"/></svg>Finding</div>`).join("")}<header>src/app.ts</header><div class="scroll">${rows}</div></article>`);
    for (const [file,name] of [["client/layout.ts","pixelScale"],["client/screenshot/web.ts","visualPng"]]) {
      const source = readFileSync(path.resolve(__dirname,"..",file),"utf8");
      const js = ts.transpile(source,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS});
      await page.addScriptTag({content:`{ const exports = {}; ${js}; globalThis.${name}=exports.${name}; }`});
    }
    await page.locator(".scroll").evaluate(el => {el.scrollTop=100;el.scrollLeft=15});
    for (const mode of ["viewport","expand"]) {
      const result = await page.evaluate(async mode => {
        const b = await visualPng([document.querySelector("article")],undefined,mode,"white","black",pixelScale,"Content truncated to fit");
        const reader = new FileReader();
        const url = await new Promise(resolve => {reader.onload=()=>resolve(reader.result); reader.readAsDataURL(b)});
        return {url,bytes:b.size};
      },mode);
      if(mode==="expand") await page.locator(".scroll").evaluate(el=>{el.style.height="400px";el.scrollTop=0});
      const ref = await page.locator("article").screenshot();
      const stats = await page.evaluate(async ([actual,reference]) => {
        async function pixels(src,pad) {
          const img=new Image(); img.src=src; await img.decode();
          const canvas=document.createElement("canvas");
          canvas.width=img.width-2*pad; canvas.height=img.height-2*pad;
          const ctx=canvas.getContext("2d");ctx.drawImage(img,-pad,-pad);
          return ctx.getImageData(0,0,canvas.width,canvas.height);
        }
        const a=await pixels(actual,24), b=await pixels(reference,0);
        let different=0;
        for(let i=0;i<a.data.length;i+=4) if([0,1,2].some(k=>Math.abs(a.data[i+k]-b.data[i+k])>10))different++;
        return {width:a.width,height:a.height,referenceHeight:b.height,different:different/(a.width*a.height)};
      },[result.url,"data:image/png;base64,"+ref.toString("base64")]);
      console.log(mode,stats,result.bytes);
      assert.ok(result.bytes>1000);
      assert.equal(stats.width,640);
      assert.equal(stats.height,stats.referenceHeight);
      assert.ok(stats.different<0.01);
    }
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1});
