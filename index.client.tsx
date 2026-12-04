import { settingsRpc } from "@getpaseo/plugin";
import type { PluginClientContext } from "@getpaseo/plugin/client";
import { Platform } from "react-native";
import { appendQuote } from "./client/format";
import { settingsScreen } from "./client/settings";
import { installWeb } from "./client/web";
import { defaults, selectorSettings, type Settings } from "./shared/settings";

import { resolveComposer } from "./client/composer";

export default function contribute(client: PluginClientContext) {
  let values = defaults;
  let revision = 0;
  let disposed = false;
  let pending = false;
  let web: ReturnType<typeof installWeb> | undefined;
  const apply = (next: Settings) => {
    if (disposed) return;
    revision++;
    if (JSON.stringify(values) === JSON.stringify(next)) return;
    values = next;
    web?.update();
  };
  const read = settingsRpc(selectorSettings.id).read;
  const refresh = () => {
    if (pending || disposed) return;
    pending = true;
    const started = revision;
    void client
      .rpc(read, {})
      .then((state) => {
        if (state.status !== "ready" || started !== revision) return;
        const result = selectorSettings.schema.safeParse(state.values);
        if (result.success) apply(result.data);
      })
      .catch(() => {})
      .finally(() => {
        pending = false;
      });
  };
  const removeScreen = client.addSettingsScreen({
    id: "preferences",
    title: "Better Selector",
    icon: "SlidersHorizontal",
    Component: settingsScreen(apply),
  });
  if (Platform.OS === "web") {
    web = installWeb({
      settings: () => values,
      refresh,
      append: async (target, quoted) => {
        const composer = resolveComposer(client, target);
        if (!composer) throw Error();
        const prompt = appendQuote(composer.prompt, quoted);
        composer.setPrompt(prompt);
        try {
          await composer.focus({ selection: { start: prompt.length, end: prompt.length } });
          return true;
        } catch {
          return false;
        }
      },
    });
    refresh();
  }
  return () => {
    disposed = true;
    web?.dispose();
    removeScreen();
  };
}
