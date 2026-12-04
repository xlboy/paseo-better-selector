import { messages, resolveLocale } from "./client/i18n";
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
  let stopLocaleWatch: (() => void) | undefined;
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
      strings: () => messages[resolveLocale(values.language, client.i18n.locale)],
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
    // Outside React the public SDK exposes the current locale as a getter.
    let locale = client.i18n.locale;
    const timer = setInterval(() => {
      const next = client.i18n.locale;
      if (locale === next) return;
      locale = next;
      if (values.language === "auto") web?.update();
    }, 150);
    stopLocaleWatch = () => clearInterval(timer);
    refresh();
  }
  return () => {
    disposed = true;
    stopLocaleWatch?.();
    web?.dispose();
    removeScreen();
  };
}
