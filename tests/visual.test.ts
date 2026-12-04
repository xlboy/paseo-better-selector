import assert from "node:assert/strict";
import test from "node:test";
import { scrollPlan } from "../client/screenshot/web.ts";
import { selectorSettings } from "../shared/settings.ts";

test("old settings expand and viewport persists", () => {
  assert.equal(selectorSettings.schema.parse({hover:false}).screenshotScrollMode,"expand");
  assert.equal(selectorSettings.schema.parse({screenshotScrollMode:"viewport"}).screenshotScrollMode,"viewport");
});
test("expand restores first row and retains horizontal scroll", () => {
  assert.deepEqual(scrollPlan("expand","auto",60,300,23,80),{expand:true,x:-23,y:0});
  assert.equal(scrollPlan("expand","auto",300,300,0,0).expand,false);
});
test("viewport retains both offsets", () => {
  assert.deepEqual(scrollPlan("viewport","scroll",60,300,23,80),{expand:false,x:-23,y:-80});
});
