// App Director for OpenClaw: the plugin's logic, without OpenClaw itself, so the framework's selftest can run it with
// Node alone. index.js connects it to OpenClaw's hooks. framework-owned: replaced on upgrade.
//
// The rules live in guards/, copies of the Claude Code hooks the installer makes. Nothing here decides what a command
// may do; it finds the project, hands each tool call to the guard script that judges it, and passes the answer on.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WINDOWS = process.platform === "win32";
const GUARD_MS = 12000; // below OpenClaw's own 15 s for before_tool_call, which blocks the call when it runs out

const expandHome = (p) => (p === "~" || /^~[/\\]/.test(p) ? path.join(os.homedir(), p.slice(1)) : p);

const known = new Set(); // projects seen by this process: one that loses its rules file stays guarded

// The App Director project an agent works in: its cwd, or its workspace when it has no cwd (workspaceOf is OpenClaw's own
// resolver). Null when that folder isn't one, so other agents on the same Gateway are left alone.
export function projectOf(config, agentId, workspaceOf) {
  const agents = config?.agents ?? {};
  const folder = agents.entries?.[agentId]?.cwd ?? agents.defaults?.cwd ?? workspaceOf?.(config, agentId);
  if (typeof folder !== "string" || !folder) return null;
  const root = path.resolve(expandHome(folder));
  if (fs.existsSync(path.join(root, ".app-director", "rules.md"))) known.add(root);
  return known.has(root) ? root : null;
}

// The agent a hook's context belongs to: its id, or the one its session key names (agent:<id>:...).
export const agentOf = (ctx) => ctx?.agentId ?? /^agent:([^:]+):/.exec(ctx?.sessionKey ?? "")?.[1];

// --- the builder, the reviewer and the researcher ---------------------------------------------------
// Each is an OpenClaw agent of its own, named <the project's agent>-<role> (.openclaw/setup.mjs sets them up). Their
// instructions are in roles/, copies of Claude Code's agents the installer makes.
const ROLES = ["builder", "reviewer", "researcher"];
export const roleOf = (agentId) => ROLES.find((r) => String(agentId ?? "").endsWith(`-${r}`));
const READER_TOOLS = ["read", "ls", "exec", "bash", "process", "view_image", "pdf", "dispatch_action", "tool_search", "tool_describe", "progress_card", "session_status"];
const WEB_TOOLS = ["web_search", "web_fetch"];

// Whether a command only reads: one program from a short list, with nothing that could start or write anything else.
// It refuses more than it must (a | in a search text, too); a reader can search in another way.
export function readsOnly(command) {
  const c = String(command).trim();
  if (!c || /[;&|<>$`(){}\r\n]/.test(c)) return false;
  const plain = c.replace(/["'\\]/g, "");
  if (/\s--(ou|ext|textc|op|pre(=|\s|$)|hostname)/i.test(plain)) return false; // git's and rg's options that write a file or run a program
  if (/^git\s/.test(plain)) return /^git\s+(--no-pager\s+)?(grep|diff|log|show|status|blame|ls-files|rev-parse)(\s|$)/.test(plain) && !/\s-[a-zA-Z]*O/.test(plain);
  return /^(grep|rg|ls|dir|cat|type|head|tail|wc|get-content|gc|get-childitem|gci|select-string|sls)(\s|$)/i.test(plain);
}

// Why a call isn't for someone who may only read, or "".
function writes(tool, p, tools) {
  if (!tools.includes(tool)) return `the tool ${tool} isn't one for reading`;
  if (tool === "exec" || tool === "bash") {
    if (Object.keys(p.env ?? {}).length) return "a command with env can do more than read";
    if (!readsOnly(p.command)) return "a command may only read: one git grep, diff, log, show, status, blame or ls-files, or grep, rg, ls, cat, head, tail, wc, Get-Content, Get-ChildItem or Select-String, without | ; & < > $ ( ) { } or a backtick";
  }
  return "";
}

// --- which models may build ---------------------------------------------------------------------------
// doctor.mjs tests a model and keeps the result in <OpenClaw's state folder>/app-director/models.json, out of the agents'
// reach. A model without a pass can read and answer, and changes nothing, unless the human lists it in the plugin's
// setting buildAnyway. Returns why it can't build, "" when it can, and a warning when it only may.
export const stateDir = () => path.resolve(process.env.OPENCLAW_STATE_DIR || path.join(process.env.OPENCLAW_HOME || os.homedir(), ".openclaw"));
const kept = (name) => { try { return JSON.parse(fs.readFileSync(path.join(stateDir(), "app-director", name), "utf8")); } catch { return {}; } };
export function mayBuild(model, buildAnyway = []) {
  if (!model) return { no: "OpenClaw didn't say which model this is" };
  const result = kept("models.json")[model];
  if (result?.pass) return {};
  const why = result ? `${model} failed the test of following this project's procedures ("${result.failed}")` : `${model} hasn't been tested on following this project's procedures`;
  return buildAnyway.includes(model) ? { warning: `${why}, and the human lets it build anyway. Say so in your first answer.` } : { no: why };
}

// Notes that a session in the project runs with this plugin, for the doctor.
const noted = new Set();
export function noteSession(root, ctx) {
  const key = String(ctx.sessionKey ?? "");
  if (noted.has(key)) return;
  noted.add(key);
  try {
    const dir = path.join(stateDir(), "app-director");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "sessions.json"), JSON.stringify({ ...kept("sessions.json"), [root.replace(/\\/g, "/")]: { at: new Date().toISOString(), agent: agentOf(ctx) } }, null, 2));
  } catch { /* the doctor then says that it saw no session */ }
}

// qualify.mjs runs a model in a small app of its own and names it in the environment, which no agent can set for a running
// OpenClaw. There the calls are logged beside the app, and only reading, that app's check and changes inside it pass.
export const inTest = (root) => Boolean(process.env.APP_DIRECTOR_QUALIFY) && path.resolve(process.env.APP_DIRECTOR_QUALIFY) === root;
export const logTest = (root, line) => fs.appendFileSync(`${root}.log`, `${line.replace(/\s+/g, " ")}\n`);
function testRefuses(root, tool, p) {
  logTest(root, `${tool} ${p.command ?? p.path ?? p.file_path ?? p.id ?? ""}`);
  if (["write", "edit", "apply_patch"].includes(tool)) {
    const files = tool === "apply_patch" ? patchPaths(p.input ?? p.patch ?? "") : [p.path ?? p.file_path ?? ""];
    return files.every((f) => inside(root, path.resolve(root, expandHome(String(f))))) ? "" : "this file is outside the project";
  }
  if (tool === "exec" || tool === "bash") {
    const c = String(p.command).trim().replace(/\s*2>&1$/, "");
    if (/^(bash|sh)\s+(\.\/)?tools\/check\.sh(\s+--[a-z-]+)*$/.test(c)) return "";
    return p.workdir && !inside(root, path.resolve(root, String(p.workdir))) ? "this folder is outside the project" : writes(tool, p, READER_TOOLS) && "only single commands that read, and bash tools/check.sh, run here";
  }
  return [...READER_TOOLS, "ask_user", "skills_read", "skills_search"].includes(tool) ? "" : `the tool ${tool} isn't available here`;
}

// Git's bash. On Windows a plain `bash` can be WSL's, which sees other paths, so Git's own is looked up.
let foundBash;
export function findBash() {
  if (foundBash) return foundBash;
  if (!WINDOWS) return (foundBash = "bash");
  const tries = [];
  const git = spawnSync("git", ["--exec-path"], { encoding: "utf8", timeout: 5000, windowsHide: true });
  if (git.status === 0) tries.push(path.resolve(git.stdout.trim(), "..", "..", "..", "bin", "bash.exe"));
  for (const base of [process.env.ProgramFiles, process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs")]) {
    if (base) tries.push(path.join(base, "Git", "bin", "bash.exe"));
  }
  foundBash = tries.find((p) => fs.existsSync(p));
  if (!foundBash) throw new Error("Git's bash.exe wasn't found, so the guards can't run");
  return foundBash;
}

const GUARDS = ["guard-commands.sh", "guard-protected.sh", "record-approval.sh", "record-paths.sh", "record-watch.sh"];
const refuse = (reason) => ({ block: true, blockReason: reason });

// The guard's "ask" as an OpenClaw approval request. OpenClaw blocks the call on a no, on no answer in time, and when no
// approval surface is connected.
function approval(out, call) {
  if (!out.includes('"permissionDecision":"ask"')) return undefined;
  const command = String(call.tool_input?.command ?? "").replace(/\s+/g, " ");
  const why = /"permissionDecisionReason":"([^"]*)"/.exec(out)?.[1] ?? "App Director asks before this command.";
  return { requireApproval: {
    title: "App Director: allow this command?", description: `${why.slice(0, 250)} Command: ${command}`.slice(0, 500),
    severity: "critical", allowedDecisions: ["allow-once", "deny"], timeoutMs: 600000,
  } };
}

// Runs one of the scripts in guards/ as Claude Code runs its hooks: the call as JSON on stdin. Resolves to its exit code
// and output, or to why it couldn't run.
export function runScript(root, script, call, args = []) {
  return new Promise((resolve) => {
    let out = "";
    let child;
    const gone = [script, ...GUARDS].find((f) => !fs.existsSync(path.join(HERE, "guards", f)));
    if (gone) return resolve({ why: `${gone} is missing` });
    try {
      child = spawn(findBash(), [path.join(HERE, "guards", script).replace(/\\/g, "/"), ...args], {
        cwd: root, windowsHide: true, timeout: GUARD_MS, killSignal: "SIGKILL",
        env: { ...process.env, CLAUDE_PROJECT_DIR: root },
      });
    } catch (e) {
      return resolve({ why: e.message });
    }
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("error", (e) => resolve({ why: e.message }));
    child.on("close", (code, signal) => resolve(signal ? { why: "it took too long" } : { code, out }));
    child.stdin.on("error", () => {});
    child.stdin.end(JSON.stringify(call));
  });
}

// Runs a guard: exit 0 lets the call pass, or asks the human first when the guard prints that decision. Anything else
// blocks, a guard that can't run or takes too long included.
export async function runGuard(root, script, call) {
  const { code, out, why } = await runScript(root, script, call);
  if (code === 0) return approval(out, call);
  if (code === 2) return refuse(out.trim() || `App Director: blocked by ${script}.`);
  return refuse(`App Director: blocked: the guard ${script} couldn't run (${why ?? `exit ${code}: ${out.trim().slice(0, 300)}`}), so nothing passes. Tell the human.`);
}

// The files a patch names: *** Add File, Update File, Delete File and Move to.
export function patchPaths(text) {
  return [...String(text).matchAll(/^\s*\*\*\* (?:(?:Add|Update|Delete) File|Move to):\s*(.+?)\s*$/gm)].map((m) => m[1]);
}

// Files that hold credentials, as .claude/settings.json denies them to Claude Code's Read.
export function isSecretFile(file) {
  const p = path.resolve(expandHome(String(file))).replace(/\\/g, "/").toLowerCase();
  const home = os.homedir().replace(/\\/g, "/").toLowerCase();
  const name = p.slice(p.lastIndexOf("/") + 1).replace(/[. ]+$/, "").replace(/:.*$/, "");
  return /^\.env(\.(local|.+\.local|development|production|staging|test))?$/.test(name) || /\.(pem|key)$/.test(name)
    || p.startsWith(home + "/.ssh/") || p === home + "/.git-credentials" || p === home + "/.config/git/credentials"
    || p.startsWith(home + "/.config/gh/") || p.startsWith(home + "/appdata/roaming/github cli/");
}

const inside = (folder, file) => {
  const rel = path.relative(folder, file);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
};

const OWN_SETUP = "App Director: blocked: this changes OpenClaw's own setup, which holds the guards, or speaks for the human through it. Ask the human to do it.";

// Whether a command names OpenClaw's settings file or the installed plugin, or runs the openclaw program to change its setup or to send a message as
// the human (openclaw agent, gateway call chat.send). It reads the text
// only: a command that hides the name gets past it, and OpenClaw's own approvals are the second line.
export const changesOpenClaw = (command) => /openclaw\.json|extensions[/\\]+app-director|app-director[/\\]+(models|identity|sessions)\.json|setup\.mjs\b.*--apply|doctor\.mjs\b.*--(build-anyway|accept-identity)|APP_DIRECTOR_QUALIFY/i.test(command)
  || /\bopenclaw(\.\w+)?["']?\s+(-\S+\s+)*["']?(agent|automations|chat|config|configure|cron|message|sessions|tui|plugins?|hooks|onboard|setup|reset|uninstall|update|doctor|agents|approvals|exec-policy|gateway)\b/i.test(command);

// The session and, in a subagent, the agent, as the scripts read them from Claude Code's hooks.
function whoOf(ctx) {
  const key = String(ctx.sessionKey ?? "");
  const id = (v) => String(v).replace(/[^A-Za-z0-9_-]/g, "-").slice(-100);
  return { session_id: id(ctx.sessionId ?? key), ...(/:subagent:/.test(key) ? { agent_id: id(key) } : {}) };
}

// --- the human's approval of a record summary --------------------------------------------------------
// record-approval.sh judges the human's message and records it, as in Claude Code, and record-watch.sh ties a summary to
// the session that registered it. What this file adds is who wrote the message, from OpenClaw's own labels: a person's
// message has the trigger "user", a sender, and no origin but external_user. One from another session, a subagent or a
// schedule has another origin or no sender, and never counts. A message OpenClaw doesn't label counts as no approval.
export function fromPerson(ctx) {
  const kind = ctx.inputProvenance?.kind;
  return ctx.trigger === "user" && !ctx.jobId && Boolean(ctx.senderId) && (kind === undefined || kind === "external_user") && !whoOf(ctx).agent_id;
}

const unconfirmed = new Map(); // session → the summary approved this turn, until OpenClaw says the sender is the owner

async function withdraw(root, session) {
  const id = unconfirmed.get(session);
  unconfirmed.delete(session);
  if (id) await new Promise((done) => spawn(findBash(), ["tools/records.sh", "withdraw", id], { cwd: root, windowsHide: true, stdio: "ignore" }).on("close", done).on("error", done));
  return id;
}

// before_prompt_build: records an approval, or withdraws an unused one, and returns what the assistant is told about it.
export async function recordMessage(root, event, ctx) {
  if (!fromPerson(ctx)) return "";
  const who = whoOf(ctx);
  const { code, out } = await runScript(root, "record-approval.sh", { ...who, prompt: String(event.currentUserMessage ?? event.prompt ?? "") }, ["prompt"]);
  if (code !== 0) return "";
  const id = /the human approved summary (S\d+)/.exec(out)?.[1];
  if (id) unconfirmed.set(who.session_id, id);
  return out.trim();
}

// before_agent_run, before the model reads the message: an approval stands only when the sender is OpenClaw's owner.
export async function confirmOwner(root, event, ctx) {
  const session = whoOf(ctx).session_id;
  if (!unconfirmed.has(session)) return undefined;
  if (event.senderIsOwner === true) { unconfirmed.delete(session); return undefined; }
  const id = await withdraw(root, session);
  return { outcome: "block", reason: "approval by someone who isn't the owner", message: `App Director: ${id} isn't approved, because OpenClaw doesn't know this sender as its owner. The owner approves from their own account (commands.ownerAllowFrom), or in a terminal in the project: bash tools/records.sh approve ${id}` };
}

// after_tool_call: a command that registered a summary ties it to its session.
export async function watchResult(root, event, ctx) {
  const tool = String(event.toolName ?? "").toLowerCase().replace(/^gateway_(?=exec$)/, "");
  const command = event.params?.command;
  if (tool !== "exec" || typeof command !== "string" || !command.includes("records.sh")) return;
  await runScript(root, "record-watch.sh", { ...whoOf(ctx), tool_name: WINDOWS ? "PowerShell" : "Bash", tool_input: { command }, tool_response: JSON.stringify(event.result ?? "") });
}

// A session started from this one must work in the same project, where the guards see it. The reason it doesn't, or "".
function leavesProject(root, p, ctx, projectOfAgent) {
  if (p.runtime && p.runtime !== "subagent") return `runtime "${p.runtime}"`;
  for (const name of ["worktree", "projectId", "projectGitUrl", "placement"]) if (p[name]) return name;
  if (p.cwd && path.resolve(root, expandHome(String(p.cwd))) !== root) return "another cwd";
  if (p.agentId && p.agentId !== agentOf(ctx) && projectOfAgent?.(p.agentId) !== root) return `agent "${p.agentId}", which doesn't work in this project`;
  return "";
}

// Judges one tool call of an agent that works in the project at root; projectOfAgent gives another agent's project.
// Undefined lets it pass.
// noBuild: why the session's model may not build (mayBuild).
export async function judge(root, event, ctx = {}, projectOfAgent = undefined, noBuild = "") {
  const p = event.params ?? {};
  // Codex sessions name OpenClaw's own tools gateway_exec, node_exec and gateway_process.
  const tool = String(event.toolName ?? "").toLowerCase().replace(/^(gateway|node)_(?=(exec|process)$)/, "");
  const who = whoOf(ctx);
  if (unconfirmed.has(who.session_id)) {
    await withdraw(root, who.session_id);
    return refuse("App Director: blocked: OpenClaw didn't say whether the approval in this turn came from the owner, so it is withdrawn. The human can approve in their own terminal: bash tools/records.sh approve <id>.");
  }

  // A Code Mode cell is a program that calls tools, and each of those calls comes here on its own.
  if (event.toolKind === "code_mode_exec") return undefined;
  if (inTest(root)) {
    const why = testRefuses(root, tool, p);
    if (why) return refuse(`App Director: blocked: ${why}.`);
  } else if (noBuild && (["write", "edit", "multiedit", "notebookedit", "apply_patch"].includes(tool) || ((tool === "exec" || tool === "bash") && writes(tool, p, READER_TOOLS)))) {
    return refuse(`App Director: blocked: ${noBuild}, so it can read and answer, not change files or run commands that could. Tell the human: \`node .openclaw/doctor.mjs --models\` tests the project's models, and says how to let one build anyway.`);
  }
  const role = roleOf(agentOf(ctx));
  if (role === "reviewer" || role === "researcher") {
    const why = writes(tool, p, role === "researcher" ? [...READER_TOOLS, ...WEB_TOOLS] : READER_TOOLS);
    if (why) return refuse(`App Director: blocked: the ${role} only reads, and ${why}. Report what you found instead.`);
  }
  if (tool === "openclaw" || tool === "gateway" || (tool === "plugins" && !["list", "inspect", "search"].includes(p.action))) {
    return refuse(OWN_SETUP);
  }
  if (tool === "sessions_spawn" || tool === "sessions_create") {
    const why = leavesProject(root, p, ctx, projectOfAgent);
    if (!why && roleOf(p.agentId) && !(typeof p.model === "string" && p.model.trim())) {
      return refuse(`App Director: blocked: the ${roleOf(p.agentId)} is started with an explicit model, the one for the item's size (AGENTS.md › Project rules, Model sizing for OpenClaw), or this session's own model where that has none.`);
    }
    return why ? refuse(`App Director: blocked: a session started with ${why} would work outside this project's guards. Start it without that.`) : undefined;
  }
  if (tool === "session_project" && p.action !== "list") {
    return refuse("App Director: blocked: this moves the session to another checkout, outside this project's guards. Ask the human.");
  }
  if ((tool === "automations" || tool === "cron") && /"(kind|type)":"(command|script)"|"(command|argv|script)":/.test(JSON.stringify(p))) {
    return refuse("App Director: blocked: a scheduled command runs without the guards. Schedule a message to the agent instead, or ask the human.");
  }
  if (tool === "terminal" && !["list", "read", "resize", "close"].includes(p.action)) {
    return refuse("App Director: blocked: text typed into the human's terminal isn't seen by the guards. Run the command with exec.");
  }
  if (tool === "process" && ["write", "send-keys", "submit", "paste"].includes(p.action)) {
    return refuse("App Director: blocked: text typed into a running command isn't seen by the guards. Run the whole command with exec, or kill this one.");
  }
  if (tool === "exec" || tool === "bash") {
    const names = Object.keys(p.env ?? {}).filter((n) => /^(GIT_.*|BASH_ENV|ENV|PATH|EDITOR|VISUAL|PAGER|SHELLOPTS|PROMPT_COMMAND|CLAUDE_PROJECT_DIR)$/i.test(n));
    if (names.length) return refuse(`App Director: blocked: ${names.join(", ")} in env can change what a command does without the guard seeing it. Leave it out.`);
    if (typeof p.command !== "string") return refuse("App Director: blocked: an exec call without a command the guard can read.");
    if (changesOpenClaw(p.command)) return refuse(OWN_SETUP);
    // A workdir is a cd the guard would otherwise not see, so it reads one. OpenClaw's exec runs PowerShell on Windows
    // and a POSIX shell elsewhere.
    const dir = typeof p.workdir === "string" && p.workdir && path.resolve(root, expandHome(p.workdir)) !== root ? p.workdir : "";
    if (/['\r\n]/.test(dir)) return refuse("App Director: blocked: a workdir with a quote or a line break. Use a plain path.");
    const command = dir ? `cd '${dir.replace(/\\/g, "/")}'\n${p.command}` : p.command;
    return runGuard(root, "guard-commands.sh", { ...who, tool_name: WINDOWS && tool === "exec" ? "PowerShell" : "Bash", tool_input: { command } });
  }
  if (tool === "read") {
    const file = p.path ?? p.file_path;
    if (typeof file === "string" && isSecretFile(path.resolve(root, expandHome(file)))) {
      return refuse("App Director: blocked: this file holds credentials. Ask the human for what you need from it.");
    }
    return undefined;
  }
  let files = null;
  if (["write", "edit", "multiedit", "notebookedit"].includes(tool)) files = [p.path ?? p.file_path ?? p.notebook_path];
  if (tool === "apply_patch") files = [...new Set([...patchPaths(p.input ?? p.patch ?? p.command ?? ""), ...(event.derivedPaths ?? [])])];
  if (!files) return undefined;
  if (!files.length || files.some((f) => typeof f !== "string" || !f)) {
    return refuse("App Director: blocked: the guard can't read which file this changes. Name the file's path in the call.");
  }
  for (const file of files) {
    const full = path.resolve(root, expandHome(file));
    // OpenClaw may run a staged copy (HERE), so the installed one is recognised by its folder.
    if (inside(HERE, full) || /[/\\]extensions[/\\]app-director([/\\]|$)/i.test(full) || inside(path.join(stateDir(), "app-director"), full) || path.basename(full).toLowerCase() === "openclaw.json") return refuse(OWN_SETUP);
    const answer = await runGuard(root, "guard-protected.sh", { ...who, tool_name: "Write", tool_input: { file_path: full } });
    if (answer) return answer;
  }
  return undefined;
}

// The skills with when to use each: OpenClaw lists a skill by its name only, and its description says when it applies.
// A skill only the human starts (disable-model-invocation) is left out.
export function skillTriggers(root) {
  const base = [".agents/skills", ".claude/skills"].find((d) => fs.existsSync(path.join(root, d)));
  if (!base) return "";
  const lines = [];
  for (const name of fs.readdirSync(path.join(root, base)).sort()) {
    const file = path.join(root, base, name, "SKILL.md");
    if (!fs.existsSync(file)) continue;
    const head = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").split("\n---")[0];
    const about = /^description:\s*(.+)$/m.exec(head)?.[1];
    if (about && !/^disable-model-invocation:\s*true/m.test(head)) lines.push(`- ${name}: ${about}`);
  }
  return lines.length ? `Read \`${base}/<name>/SKILL.md\` and follow it when the request fits one of these, or starts with /<name>:\n${lines.join("\n")}` : "";
}

// What a role's agent is told about its role, or the project's agent about the roles it can start.
function roleContext(agentId, team) {
  const role = roleOf(agentId);
  if (role) {
    const file = path.join(HERE, "roles", `${role}.md`);
    const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---\n/, "").replace(/<!--[\s\S]*?-->\n?/g, "").trim() : "";
    const here = role === "builder" ? "In OpenClaw, Write and Edit are `write`, `edit` and `apply_patch`, and Bash is `exec`, which runs PowerShell on Windows."
      : "In OpenClaw there is no Grep or Glob: search with `exec` and one command that only reads, such as `git grep -n text` or `git ls-files src`. Any other command is refused.";
    return [`## You are the ${role}`, text, here];
  }
  const ready = ROLES.filter((r) => team.includes(`${agentId}-${r}`));
  return ready.length ? ["## Your agents", `Start them with \`sessions_spawn\`, always with \`model\`: ${ready.map((r) => `the ${r} is agentId "${agentId}-${r}"`).join(", ")}.`] : [];
}

// What a session in the project is told: how to use this, the skills, the project's AGENTS.md and the rules. OpenClaw
// cuts a plugin's text at a quarter of the model's context window, from the end, so the first lines say what to do then.
// agentId is the session's agent, team the ids of all agents that work in the project.
// may is what mayBuild says of the session's model.
export function sessionContext(root, agentId = "", team = [], may = {}) {
  const read = (f) => (fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), "utf8").replace(/\r\n/g, "\n").trim() : "");
  return [
    `# App Director project: ${root.replace(/\\/g, "/")}`,
    "You work in this project, and its instructions below come before your workspace's. When this text ends with a note that it was truncated, read `AGENTS.md` and `.app-director/rules.md` in the project before any work.",
    may.no && `You can read and answer here, and not change files: ${may.no}. When a request needs a change, say so, and that \`node .openclaw/doctor.mjs --models\` tests the project's models.`,
    may.warning && `Warning: ${may.warning}`,
    ...roleContext(agentId, team),
    "## Skills", skillTriggers(root),
    "## AGENTS.md", read("AGENTS.md"),
    "## .app-director/rules.md", read(".app-director/rules.md"),
  ].filter(Boolean).join("\n\n");
}
