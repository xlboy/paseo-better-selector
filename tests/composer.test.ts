import assert from "node:assert/strict";
import test from "node:test";
import { resolveComposer } from "../client/composer.ts";

test("a pane's active agent takes precedence over keyboard focus", () => {
  const client = {
    workspaceLayout: () => ({ get: () => ({
      panes: [{ id: "right", activeTabId: "t2" }],
      tabs: [{ id: "t2", panelId: "paseo/agent", params: { agentId: "right-agent" } }],
    }) }),
    composers: ({ agentId }) => [{ prompt: agentId ?? "left-agent" }],
  };
  assert.equal(resolveComposer(client, { workspaceId: "w", paneId: "right" }).prompt, "right-agent");
  assert.equal(resolveComposer(client, { agentId: "explicit", paneId: "right", workspaceId: "w" }).prompt, "explicit");
});

test("focused lookup accepts fresh wrappers and skips draft composers", () => {
  let prompt = "first";
  const client = { composers: () => [{ context: "draft" }, { context: "agent", prompt }] };
  const first = resolveComposer(client, {});
  prompt = "latest";
  assert.notEqual(first, resolveComposer(client, {}));
  assert.equal(resolveComposer(client, {}).prompt, "latest");
});

test("an unmounted explicit target cannot redirect a quote to another agent", () => {
  const client = { composers: ({ focused }) => focused ? [{ context: "agent" }] : [] };
  assert.equal(resolveComposer(client, { agentId: "gone" }), undefined);
});
