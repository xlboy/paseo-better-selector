import type { PluginServerContext } from "@getpaseo/plugin/server";
import { selectorSettings } from "./shared/settings";

export default function contribute(server: PluginServerContext) {
  server.registerSettings(selectorSettings);
  return () => {};
}
