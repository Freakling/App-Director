// App Director for OpenClaw: connects core.js to OpenClaw's hooks. framework-owned: replaced on upgrade.
import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { agentOf, judge, projectOf, sessionContext } from "./core.js";

export default definePluginEntry({
  id: "app-director",
  name: "App Director",
  description: "Gives an agent that works in an App Director project the project's rules, and runs the project's guards on its tool calls.",
  register(api) {
    const ofAgent = (id) => projectOf(api.runtime.config.current(), id, api.runtime.agent.resolveAgentWorkspaceDir);
    const project = (ctx) => (agentOf(ctx) ? ofAgent(agentOf(ctx)) : null);
    // An error thrown here, or a wait past OpenClaw's time limit, blocks the call.
    api.on("before_tool_call", async (event, ctx) => {
      if (!agentOf(ctx) && Object.keys(api.runtime.config.current()?.agents?.entries ?? {}).some(ofAgent)) {
        return { block: true, blockReason: "App Director: blocked: OpenClaw didn't say which agent makes this call, so the guards can't tell whether it works in the project." };
      }
      const root = project(ctx);
      return root ? judge(root, event, ctx, ofAgent) : undefined;
    }, { priority: 100 });
    api.on("before_prompt_build", (_event, ctx) => {
      const root = project(ctx);
      return root ? { appendSystemContext: sessionContext(root) } : undefined;
    });
  },
});
