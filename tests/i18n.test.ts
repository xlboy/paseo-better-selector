import assert from "node:assert/strict";
import test from "node:test";
import { messages, resolveLocale } from "../client/i18n.ts";
import { defaults, selectorSettings } from "../shared/settings.ts";

test("new and existing settings follow the host locale by default", () => {
  assert.equal(defaults.language, "auto");
  assert.equal(selectorSettings.schema.parse({ hover: false }).language, "auto");
  for (const locale of ["zh", "zh-CN", "ZH-Hant-TW"]) {
    assert.equal(resolveLocale("auto", locale), "zh-CN");
  }
  for (const locale of ["en-US", "fr", ""]) {
    assert.equal(resolveLocale("auto", locale), "en");
  }
});

test("pinned languages override the host and cover the same interface", () => {
  const en = messages[resolveLocale("en", "zh-CN")];
  const zh = messages[resolveLocale("zh-CN", "en")];
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());
  assert.equal(en.code, "Copy code");
  assert.equal(zh.code, "复制代码");
  assert.equal(en.clippedNotice, "Content truncated to fit");
  assert.equal(zh.copiedImage, "已复制图片");
});
