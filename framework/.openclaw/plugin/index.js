// App Director for OpenClaw: connects core.js to OpenClaw's hooks. framework-owned: replaced on upgrade.
import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { agentOf, agentsOf, confirmOwner, inTest, judge, logTest, mayBuild, noteSession, projectOf, recordMessage, sessionContext, watchResult } from "./core.js";

export default definePluginEntry({
  id: "app-director",
  name: "App Director",
  description: "Gives an agent that works in an App Director project the project's rules, and runs the project's guards on its tool calls.",
  register(api) {
    const ofAgent = (id) => projectOf(api.runtime.config.current(), id, api.runtime.agent.resolveAgentWorkspaceDir);
    const models = new Map(); // session → its model, which only the prompt hooks are told
    const session = (ctx) => ctx.sessionKey ?? ctx.sessionId ?? "";
    const may = (root, ctx) => (inTest(root) ? {} : mayBuild(models.get(session(ctx)), api.runtime.config.current()?.plugins?.entries?.["app-director"]?.config?.buildAnyway));
    const ids = () => agentsOf(api.runtime.config.current()).map((a) => a.id);
    const team = (root) => ids().filter((id) => ofAgent(id) === root);
    const project = (ctx) => (agentOf(ctx) ? ofAgent(agentOf(ctx)) : null);
    // An error thrown here, or a wait past OpenClaw's time limit, blocks the call.
    api.on("before_tool_call", async (event, ctx) => {
      if (!agentOf(ctx) && ids().some((id) => ofAgent(id))) {
        return { block: true, blockReason: "App Director: blocked: OpenClaw didn't say which agent makes this call, so the guards can't tell whether it works in the project." };
      }
      const root = project(ctx);
      return root ? judge(root, event, ctx, ofAgent, may(root, ctx).no) : undefined;
    }, { priority: 100 });
    api.on("after_tool_call", async (event, ctx) => {
      const root = project(ctx);
      if (root) await watchResult(root, event, ctx);
    });
    api.on("before_prompt_build", async (event, ctx) => {
      const root = project(ctx);
      if (!root) return undefined;
      if (ctx.modelProviderId && ctx.modelId) models.set(session(ctx), `${ctx.modelProviderId}/${ctx.modelId}`);
      if (inTest(root)) logTest(root, "session"); else noteSession(root, ctx);
      const told = await recordMessage(root, event, ctx);
      return { appendSystemContext: sessionContext(root, agentOf(ctx), team(root), may(root, ctx), ctx.workspaceDir), ...(told ? { appendContext: told } : {}) };
    });
    api.on("before_agent_run", async (event, ctx) => {
      const root = project(ctx);
      return root ? confirmOwner(root, event, ctx) : undefined;
    });
  },
});
