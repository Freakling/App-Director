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

const GUARDS = ["guard-commands.sh", "guard-protected.sh", "record-paths.sh"];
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

// Runs one guard script as Claude Code does: the call as JSON on stdin, exit 0 to let it pass, or to ask the human first
// when it prints that decision. Anything else blocks, a guard that can't run or takes too long included.
export function runGuard(root, script, call) {
  return new Promise((resolve) => {
    let out = "";
    let child;
    const cannot = (why) => resolve(refuse(`App Director: blocked: the guard ${script} couldn't run (${why}), so nothing passes. Tell the human.`));
    const gone = [script, ...GUARDS].find((f) => !fs.existsSync(path.join(HERE, "guards", f)));
    if (gone) return cannot(`${gone} is missing`);
    try {
      child = spawn(findBash(), [path.join(HERE, "guards", script).replace(/\\/g, "/")], {
        cwd: root, windowsHide: true, timeout: GUARD_MS, killSignal: "SIGKILL",
        env: { ...process.env, CLAUDE_PROJECT_DIR: root },
      });
    } catch (e) {
      return cannot(e.message);
    }
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("error", (e) => cannot(e.message));
    child.on("close", (code, signal) => {
      if (code === 0) resolve(approval(out, call));
      else if (code === 2) resolve(refuse(out.trim() || `App Director: blocked by ${script}.`));
      else cannot(signal ? "it took too long" : `exit ${code}: ${out.trim().slice(0, 300)}`);
    });
    child.stdin.on("error", () => {});
    child.stdin.end(JSON.stringify(call));
  });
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

const OWN_SETUP = "App Director: blocked: this changes OpenClaw's own setup, which holds the guards. Ask the human to do it.";

// Whether a command names OpenClaw's settings file or the installed plugin, or runs the openclaw program to change its setup. It reads the text
// only: a command that hides the name gets past it, and OpenClaw's own approvals are the second line.
export const changesOpenClaw = (command) => /openclaw\.json|extensions[/\\]+app-director/i.test(command)
  || /\bopenclaw(\.\w+)?["']?\s+(-\S+\s+)*["']?(config|configure|plugins?|hooks|onboard|setup|reset|uninstall|update|doctor|agents|approvals|exec-policy|gateway)\b/i.test(command);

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
export async function judge(root, event, ctx = {}, projectOfAgent = undefined) {
  const p = event.params ?? {};
  // Codex sessions name OpenClaw's own tools gateway_exec, node_exec and gateway_process.
  const tool = String(event.toolName ?? "").toLowerCase().replace(/^(gateway|node)_(?=(exec|process)$)/, "");
  const session = String(ctx.sessionKey ?? "");
  const who = { session_id: String(ctx.sessionId ?? session), ...(/:subagent:/.test(session) ? { agent_id: session } : {}) };

  // A Code Mode cell is a program that calls tools, and each of those calls comes here on its own.
  if (event.toolKind === "code_mode_exec") return undefined;
  if (tool === "openclaw" || tool === "gateway" || (tool === "plugins" && !["list", "inspect", "search"].includes(p.action))) {
    return refuse(OWN_SETUP);
  }
  if (tool === "sessions_spawn" || tool === "sessions_create") {
    const why = leavesProject(root, p, ctx, projectOfAgent);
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
    if (inside(HERE, full) || /[/\\]extensions[/\\]app-director([/\\]|$)/i.test(full) || path.basename(full).toLowerCase() === "openclaw.json") return refuse(OWN_SETUP);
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

// What a session in the project is told: how to use this, the skills, the project's AGENTS.md and the rules. OpenClaw
// cuts a plugin's text at a quarter of the model's context window, from the end, so the first lines say what to do then.
export function sessionContext(root) {
  const read = (f) => (fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), "utf8").replace(/\r\n/g, "\n").trim() : "");
  return [
    `# App Director project: ${root.replace(/\\/g, "/")}`,
    "You work in this project, and its instructions below come before your workspace's. When this text ends with a note that it was truncated, read `AGENTS.md` and `.app-director/rules.md` in the project before any work.",
    "## Skills", skillTriggers(root),
    "## AGENTS.md", read("AGENTS.md"),
    "## .app-director/rules.md", read(".app-director/rules.md"),
  ].filter(Boolean).join("\n\n");
}
