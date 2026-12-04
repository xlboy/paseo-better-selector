import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

const enabled = z.boolean().default(true);
const buttons = z
  .object({
    text: enabled,
    markdown: enabled,
    code: enabled,
    quote: enabled,
    screenshot: enabled,
  });

export const selectorSettings = defineSettings({
  id: "preferences",
  scope: "host",
  version: 1,
  schema: z.object({
    language: z.enum(["auto", "zh-CN", "en"]).default("auto"),
    screenshotScrollMode: z.enum(["expand", "viewport"]).default("expand"),
    hover: enabled,
    selection: enabled,
    hoverButtons: buttons.prefault({}),
    selectionButtons: buttons.omit({ code: true }).prefault({}),
  }),
});

export type Settings = z.output<typeof selectorSettings.schema>;
export const defaults = selectorSettings.schema.parse({});
