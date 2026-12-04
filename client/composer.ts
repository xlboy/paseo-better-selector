import type { PluginClientContext } from "@getpaseo/plugin/client";

export type QuoteTarget = { agentId?: string; paneId?: string; workspaceId?: string };

export function resolveComposer(
  client: Pick<PluginClientContext, "workspaceLayout" | "composers">,
  { agentId, paneId, workspaceId }: QuoteTarget,
) {
  if (!agentId && paneId && workspaceId) {
    const layout = client.workspaceLayout(workspaceId).get();
    const active = layout.panes.find(pane => pane.id === paneId)?.activeTabId;
    const tab = layout.tabs.find(tab => tab.id === active && tab.panelId === "paseo/agent");
    if (typeof tab?.params.agentId === "string") agentId = tab.params.agentId;
  }
  return agentId
    ? client.composers({ agentId })[0]
    : client.composers({ focused: true }).find(item => item.context === "agent");
}
