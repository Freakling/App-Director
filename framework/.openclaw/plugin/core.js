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

export const expandHome = (p) => (p === "~" || /^~[/\\]/.test(p) ? path.join(os.homedir(), p.slice(1)) : p);

// OpenClaw's own form of an agent's id: lower case, with - for what an id can't hold. Its settings may spell it otherwise.
export const agentId = (id) => {
  const s = String(id ?? "").trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{0,63}$/.test(s) ? s : s.replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
};
// The agents in OpenClaw's settings: agents.entries by id, or the list agents.list.
export function agentsOf(config) {
  const { entries, list } = config?.agents ?? {};
  const all = entries ? Object.entries(entries).map(([id, e]) => ({ ...e, id })) : Array.isArray(list) ? list.filter((e) => e && typeof e === "object") : [];
  return all.map((e) => ({ ...e, id: agentId(e.id) }));
}

const known = new Set(); // projects seen by this process: one that loses its rules file stays guarded

// The App Director project an agent works in: its cwd, or its workspace when it has no cwd (workspaceOf is OpenClaw's own
// resolver). Null when that folder isn't one, so other agents on the same Gateway are left alone.
export function projectOf(config, id, workspaceOf) {
  const folder = agentsOf(config).find((e) => e.id === agentId(id))?.cwd ?? config?.agents?.defaults?.cwd ?? workspaceOf?.(config, id);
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
export const roleOf = (id) => ROLES.find((r) => agentId(id).endsWith(`-${r}`));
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
    if (!readsOnly(p.command)) return "a command may only read: one git grep, diff, log, show, status, blame or ls-files, or grep, rg, ls, cat, head, tail or wc, without | ; & < > $ ( ) { } or a backtick";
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
  logTest(root, `${tool} ${p.command ?? named(p)[0] ?? p.id ?? ""}`);
  if (["write", "edit", "apply_patch"].includes(tool)) {
    const files = tool === "apply_patch" ? patchPaths(p.input ?? p.patch ?? "") : named(p);
    if (!files.every((f) => readings(root, f).every((full) => inside(root, full)))) return "this file is outside the project";
    // The stand-in check is the one program that runs here, so the model being tested doesn't get to write it.
    const tools = path.join(root, "tools").toLowerCase();
    return files.some((f) => readings(root, f).some((full) => inside(tools, full.toLowerCase()))) ? "the files in tools/ stay as they are here" : "";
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
// approval surface is connected. OpenClaw shows a little over ROOM characters of a request, and the human allows only what they
// can read: a command that is cut says so, after the guard's words for all it does, and one whose reasons don't fit is refused.
const ROOM = 500;
function approval(out, call) {
  if (!out.includes('"permissionDecision":"ask"')) return undefined;
  const command = String(call.tool_input?.command ?? ""), line = command.replace(/\s+/g, " ");
  const why = /"permissionDecisionReason":"([^"]*)"/.exec(out)?.[1] ?? "App Director asks before this command.";
  if (why.length > 380) return refuse("App Director: blocked: this command does more that the human is asked about than one question can show. Run its parts one at a time.");
  const whole = `${why} Command: ${line}`;
  return { requireApproval: {
    title: "App Director: allow this command?", description: whole.length <= ROOM ? whole : `${why} Command, cut (${command.length} characters in all): ${line}`.slice(0, ROOM),
    severity: "critical", allowedDecisions: ["allow-once", "deny"], timeoutMs: 600000,
  } };
}

// Ends a process and all it started. bash's own children would go on after bash alone is killed.
function endTree(child) {
  if (!child.pid) return;
  if (WINDOWS) spawnSync(path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "taskkill.exe"), ["/T", "/F", "/PID", String(child.pid)], { stdio: "ignore", windowsHide: true, timeout: 5000 });
  else try { process.kill(-child.pid, "SIGKILL"); } catch { /* it has ended */ }
  child.kill("SIGKILL");
}

// Starts bash in the project with these arguments, and resolves to its exit code and output, or to why there is none. One
// that takes longer than GUARD_MS is ended with all it started, and isn't waited for.
function runBash(root, args, input = "") {
  return new Promise((resolve) => {
    let out = "", child, timer;
    const end = (result) => { clearTimeout(timer); resolve(result); };
    try {
      // detached: a process group of its own outside Windows, so endTree reaches what it started.
      child = spawn(findBash(), args, { cwd: root, windowsHide: true, detached: !WINDOWS, env: { ...process.env, CLAUDE_PROJECT_DIR: root } });
    } catch (e) {
      return end({ why: e.message });
    }
    timer = setTimeout(() => { endTree(child); child.stdout.destroy(); child.stderr.destroy(); end({ why: "it took too long" }); }, GUARD_MS);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("error", (e) => end({ why: e.message }));
    child.on("close", (code, signal) => end(signal ? { why: `it was ended by ${signal}` } : { code, out }));
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}

// Runs one of the scripts in guards/ as Claude Code runs its hooks: the call as JSON on stdin. Resolves to its exit code
// and output, or to why it couldn't run.
export async function runScript(root, script, call, args = []) {
  const gone = [script, ...GUARDS].find((f) => !fs.existsSync(path.join(HERE, "guards", f)));
  if (gone) return { why: `${gone} is missing` };
  return runBash(root, [path.join(HERE, "guards", script).replace(/\\/g, "/"), ...args], JSON.stringify(call));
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

// The path a call names. A tool reads one of these keys, and another tool another, so each one given is judged.
const named = (p) => ["path", "file_path", "filePath", "notebook_path"].map((k) => p[k]).filter((v) => v !== undefined && v !== null);

// OpenClaw drops a stray </arg_value>>, which some models leave behind, at the end of a path, a command and a workdir. It does so
// after this plugin has judged the call.
const tidy = (text) => (typeof text === "string" ? text.replace(/<\/arg_value>>+$/, "") : text);

// The absolute paths a file tool may mean by this one. OpenClaw drops the stray text above, writes .docodex and its like as .docx,
// drops an @ in front unless a file has that name, reads a file:// address, odd spaces as spaces, and on Windows /c/x, /mnt/c/x
// and /cygdrive/c/x as C:\\x.
export function readings(root, file) {
  const meant = tidy(String(file)).replace(/\.(doc|ppt|xls)(odex|codex|xodex|xcodex)$/i, (_, type) => `.${type}x`.toLowerCase());
  const forms = [String(file), meant].flatMap((f) => [f, f.replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, " ")]);
  return [...new Set([...forms, ...forms.map((f) => f.replace(/^@/, ""))].map((f) => {
    let p = WINDOWS ? f.replace(/^\/(?:(?:cygdrive|mnt)\/)?([a-z])(?=\/|$)/i, "$1:").replace(/^([a-z]:)$/i, "$1/") : f;
    if (/^file:\/\//i.test(p)) try { p = fileURLToPath(p); } catch { /* judged as it is written */ }
    return path.resolve(root, expandHome(p));
  }))];
}

// Files that hold credentials: the stores .claude/settings.json denies to Claude Code's Read, and .env and key files.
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

const OWN_SETUP = "App Director: blocked: this changes OpenClaw's own setup, which holds the guards and what they go by, or speaks for the human through it. Ask the human to do it.";

// The folders in OpenClaw's state folder that hold plugins and what they go by: this framework's and the other two's.
const KEPT = ["extensions", "godot-director", "app-director", "saas-all-the-things", "saasallthethings", "satt"];
const KEPT_FILES = new RegExp(`\\.openclaw[/\\\\]+(${KEPT.join("|")})\\b|(extensions[/\\\\]+)(${KEPT.slice(1).join("|")})\\b|\\b(${KEPT.slice(1).join("|")})[/\\\\]+(models|identity|sessions)\\.json`, "i");

// Whether a command names OpenClaw's settings file, an installed plugin or a framework's folder beside it, or runs the openclaw
// program to change its setup or to send a message as the human (openclaw agent, gateway call chat.send). It reads the text
// only: a command that hides the name gets past it, and OpenClaw's own approvals are the second line.
export const changesOpenClaw = (command) => KEPT_FILES.test(command) || /openclaw\.json|setup\.mjs\b.*--apply|doctor\.mjs\b.*--(build-anyway|accept-identity)|\w+_DIRECTOR_QUALIFY/i.test(command)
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
// message has the trigger "user", no origin but external_user, and a sender, or, from OpenClaw's own chat page and its
// terminal UI, which get no sender, the device whose signature OpenClaw checked. One from another session, a subagent or a
// schedule has another origin, and never counts. A message with neither label (openclaw agent, which an agent's command can
// run too) counts as no approval.
const typedHere = (ctx) => (ctx.channel ?? ctx.messageProvider) === "webchat" && Boolean(ctx.requesterDeviceId);
const maybePerson = (ctx) => {
  const kind = ctx.inputProvenance?.kind;
  return ctx.trigger === "user" && !ctx.jobId && (kind === undefined || kind === "external_user") && !whoOf(ctx).agent_id;
};
export const fromPerson = (ctx) => maybePerson(ctx) && (Boolean(ctx.senderId) || typedHere(ctx));

// What the assistant is told when a message reads as an approval and can't count as one: said, or nobody knows why.
async function notCounted(root, prompt) {
  const [, word, id] = /^\s*(\S{1,40}?)[.!]?(?:\s+(S\d{1,9})[.!]?)?\s*$/i.exec(prompt) ?? [];
  if (!word || (await runBash(root, ["tools/records.sh", "word", word])).code !== 0) return "";
  if (!id && !/^S\d+ \S+ registered\b/m.test((await runBash(root, ["tools/records.sh", "status"])).out ?? "")) return "";
  return `App Director: this message approves no record summary, because OpenClaw named neither a sender nor a checked device for it, as for a message sent with openclaw agent. Tell the human so. They approve by typing the word${id ? ` and the id ("${word} ${id}")` : " and the summary's id"} in OpenClaw's own chat page, or in their own terminal in the project with: bash tools/records.sh approve ${id ?? "<id>"}`;
}

// session → the summary approved this turn, until OpenClaw says the sender is the owner; or HOOK_FAILED while the approval hook
// runs and after it failed, since what it recorded or left standing then isn't known.
const unconfirmed = new Map();
const HOOK_FAILED = "";
// session → the last message judged, with its run and what was told. OpenClaw builds the prompt again when it retries a run,
// and the same message read twice would pass for the human's next one, which withdraws the approval.
const judged = new Map();

// Withdraws the summary the session waits with, or every approval no commit has used when the hook failed. When even that
// fails, the session stays unconfirmed, so no tool runs in it.
async function withdraw(root, session) {
  const id = unconfirmed.get(session);
  const { code } = await runBash(root, ["tools/records.sh", "withdraw", ...(id ? [id] : [])]);
  if (code === 0) unconfirmed.delete(session);
  return id;
}

// before_prompt_build: records an approval, or withdraws an unused one, and returns what the assistant is told about it.
export async function recordMessage(root, event, ctx) {
  const prompt = String(event.currentUserMessage ?? event.prompt ?? "");
  if (!fromPerson(ctx)) return maybePerson(ctx) ? notCounted(root, prompt) : "";
  const who = whoOf(ctx), last = judged.get(who.session_id);
  if (ctx.runId && last?.run === ctx.runId && last.prompt === prompt) return last.told;
  judged.delete(who.session_id);
  unconfirmed.set(who.session_id, HOOK_FAILED);
  const { code, out } = await runScript(root, "record-approval.sh", { ...who, prompt }, ["prompt"]);
  if (code !== 0) {
    await withdraw(root, who.session_id);
    unconfirmed.set(who.session_id, HOOK_FAILED); // confirmOwner stops the run, or the first tool call is refused
    return "";
  }
  const id = /the human approved summary (S\d+)/.exec(out)?.[1];
  if (id) unconfirmed.set(who.session_id, id); else unconfirmed.delete(who.session_id);
  if (ctx.runId) judged.set(who.session_id, { run: ctx.runId, prompt, told: out.trim() });
  return out.trim();
}

// before_agent_run, before the model reads the message: an approval stands only when the sender is OpenClaw's owner.
export async function confirmOwner(root, event, ctx) {
  const session = whoOf(ctx).session_id;
  if (!unconfirmed.has(session)) return undefined;
  if (event.senderIsOwner === true && unconfirmed.get(session) !== HOOK_FAILED) { unconfirmed.delete(session); return undefined; }
  const id = await withdraw(root, session);
  if (id === HOOK_FAILED) return { outcome: "block", reason: "the approval hook failed", message: "App Director: the hook that reads your message for an approval couldn't run, so every approval no commit has used is withdrawn and this message isn't answered. Send it again; if it fails again, run bash tools/records.sh status in a terminal in the project to see why." };
  return { outcome: "block", reason: "approval by someone who isn't the owner", message: `App Director: ${id} isn't approved, because OpenClaw doesn't know this sender as its owner. The owner approves from their own account (commands.ownerAllowFrom), or in a terminal in the project: bash tools/records.sh approve ${id}` };
}

// The tool's name. Codex sessions name OpenClaw's own tools gateway_exec, node_exec and gateway_process.
const toolOf = (event) => String(event.toolName ?? "").toLowerCase().replace(/^(gateway|node)_(?=(exec|process)$)/, "");
const shellOf = (tool) => (WINDOWS && tool === "exec" ? "PowerShell" : "Bash");

// The files a call of a file tool changes, or null for another tool.
function changed(tool, event) {
  const p = event.params ?? {};
  if (["write", "edit", "multiedit", "notebookedit"].includes(tool)) return named(p);
  if (tool === "apply_patch") return [...new Set([...patchPaths(p.input ?? p.patch ?? p.command ?? ""), ...(event.derivedPaths ?? [])])];
  return null;
}

// after_tool_call: a command that registered a summary ties it to its session, and after a change of tools/check.cfg the watch
// keeps the last commit's, so the file guard still knows the record files that one names.
export async function watchResult(root, event, ctx) {
  const tool = toolOf(event), command = tidy(event.params?.command);
  const plain = (f) => f.replace(/[. ]+(?=[/\\]|$)/g, "").toLowerCase();
  if (tool === "exec" || tool === "bash") {
    if (typeof command !== "string" || !/records\.sh|check\.cfg/i.test(command)) return;
    await runScript(root, "record-watch.sh", { ...whoOf(ctx), tool_name: shellOf(tool), tool_input: { command }, tool_response: JSON.stringify(event.result ?? "") });
  } else if (changed(tool, event)?.some((f) => readings(root, f).some((full) => plain(full) === plain(path.join(root, "tools", "check.cfg"))))) {
    await runScript(root, "record-watch.sh", { ...whoOf(ctx), tool_name: "Write", tool_input: { file_path: path.join(root, "tools", "check.cfg") } });
  }
}

// A session started from this one must work in the same project, where the guards see it. The reason it doesn't, or "".
function leavesProject(root, p, ctx, projectOfAgent) {
  if (p.runtime && p.runtime !== "subagent") return `runtime "${p.runtime}"`;
  for (const name of ["worktree", "projectId", "projectGitUrl", "placement"]) if (p[name]) return name;
  if (p.cwd && path.resolve(root, expandHome(String(p.cwd))) !== root) return "another cwd";
  if (p.agentId && agentId(p.agentId) !== agentId(agentOf(ctx)) && projectOfAgent?.(p.agentId) !== root) return `agent "${p.agentId}", which doesn't work in this project`;
  return "";
}

// The variables a command may be given, with the values they may have. Any other could change what the command does, or hold a
// part of it ($G $A, with G=git), where the guard reads only the command's text.
const ENV = [
  [/^(CI|NO_COLOR|FORCE_COLOR|PYTHONUTF8)$/, /^(\d|true|false)?$/],
  [/^(LANG|LC_ALL|LC_CTYPE)$/, /^(C|POSIX|en_US)(\.UTF-?8)?$/i],
  [/^TERM$/, /^(dumb|xterm(-256color)?)$/],
  [/^TZ$/, /^UTC$/],
  [/^CHECK_TIMEOUT$/, /^\d{1,5}$/],
  [/^CHECK_WAIT$/, /^(\d{1,5}|fast|full)$/],
];
const refusedEnv = (env) => Object.entries(env ?? {}).filter(([n, v]) => !ENV.some(([name, value]) => name.test(n) && value.test(String(v)))).map(([n]) => n);

// --- commands that would get the agent stuck, or look like they passed -------------------------------
// A path as one form to compare and to name: forward slashes, none at the end, Git Bash's /c/x as c:/x on Windows, and a
// relative one taken from the folder from.
function plainPath(from, file, windows) {
  let p = expandHome(file).replace(/\\/g, "/");
  if (windows) p = p.replace(/^\/(?:(?:cygdrive|mnt)\/)?([a-z])(?=\/|$)/i, "$1:");
  if (!/^([a-z]:|\/)/i.test(p)) p = `${from.replace(/\\/g, "/")}/${p}`;
  return path.posix.normalize(p).replace(/(?<=.)\/+$/, "");
}
const unquoted = (word) => word.replace(/^(["'])(.*)\1$/, "$2");

// A PowerShell command's here-strings, comments, words and what ends a command, so that only the word a command starts
// with is taken for the program it runs.
const PARTS = /@(["'])\r?\n[\s\S]*?\n\1@|#[^\n]*|&&|\|\||[;&|(){}\n]|(?:"(?:`.|[^"`])*"|'[^']*'|`.|>&\d|[^\s;&|(){}"'`#])(?:"(?:`.|[^"`])*"|'[^']*'|`.|>&\d|[^\s;&|(){}"'`])*/g;
const ENDS = /^(&&|\|\||[;&|(){}\n])$/;

// The first .sh file a command starts by its path: where that call is in the command, and what to type for it. Windows
// doesn't run one that way, and exec then ends cleanly without a word.
function scriptByPath(from, command) {
  const parts = [...command.replace(/`\r?\n/g, (m) => " ".repeat(m.length)).matchAll(PARTS)]; // a backtick goes on to the next line
  let starts = true, lead;
  for (let i = 0; i < parts.length; i++) {
    const [text] = parts[i];
    if (ENDS.test(text)) { starts = true; lead = text === "&" ? parts[i].index : undefined; continue; }
    if (!starts || text.startsWith("#")) continue;
    if (text === ".") { lead = parts[i].index; continue; }
    starts = false;
    const file = unquoted(text);
    if (!/[\\/]/.test(file) || !/\.sh$/i.test(file)) continue;
    const args = [];
    let end = parts[i].index + text.length;
    for (let j = i + 1; j < parts.length && !ENDS.test(parts[j][0]) && !parts[j][0].startsWith("#"); j++) {
      args.push(parts[j][0]);
      end = parts[j].index + parts[j][0].length;
    }
    const full = plainPath(from, file, true), base = `${plainPath(from, ".", true)}/`;
    const name = full.toLowerCase().startsWith(base.toLowerCase()) ? full.slice(base.length) : full;
    return { at: lead ?? parts[i].index, end, typed: ["bash", /[\s'"]/.test(name) ? `"${name}"` : name, ...args].join(" ") };
  }
  return undefined;
}

// A command's parts, to be run one at a time, each without what it pipes to: OpenClaw refuses them joined on Windows. A
// command with a block or a group in it stays whole.
function oneAtATime(command) {
  const parts = [];
  let from = 0, cut;
  for (const { 0: text, index } of [...command.matchAll(PARTS), { 0: ";", index: command.length }]) {
    if (/^[(){}]$/.test(text)) return [command];
    if (text === "|") cut ??= index;
    if (!/^(;|&&|\|\||\n)$/.test(text)) continue;
    const part = command.slice(from, cut ?? index).trim();
    if (part) parts.push(part);
    from = index + text.length;
    cut = undefined;
  }
  return parts.length ? parts : [command];
}

const CD_FIRST = /^\s*(?:cd|set-location|sl|pushd)\s+(?:-(?:literal)?path\s+)?("[^"]*"|'[^']*'|[^\s;&|"']+)\s*(?:&&|;)\s*(\S[\s\S]*)$/i;

// Why this command is to be typed another way, or "". OpenClaw refuses a cd joined to a command even when the human
// approves it, so one to the folder the command already starts in is named here first.
function retype(root, workdir, command, windows, powershell) {
  const from = plainPath(root, workdir || ".", windows), cd = CD_FIRST.exec(command);
  const same = (a, b) => (windows ? a.toLowerCase() === b.toLowerCase() : a === b);
  const here = cd && same(plainPath(from, unquoted(cd[1]), windows), from);
  const rest = here ? cd[2] : command;
  const script = powershell ? scriptByPath(from, rest) : undefined;
  if (here) {
    const typed = script ? rest.slice(0, script.at) + script.typed + rest.slice(script.end) : rest;
    const [first, ...more] = windows ? oneAtATime(typed) : [typed];
    return `you're already in this folder, run just \`${first}\`${more.map((c) => `, then \`${c}\``).join("")}${more.length ? ", each as a command of its own" : ""}`;
  }
  return script ? `on Windows a .sh file started by its path doesn't run and prints nothing, which looks like a pass. Type \`${script.typed}\` instead` : "";
}

// Judges one tool call of an agent that works in the project at root; projectOfAgent gives another agent's project.
// Undefined lets it pass.
// noBuild: why the session's model may not build (mayBuild). windows: whether exec runs PowerShell there.
export async function judge(root, event, ctx = {}, projectOfAgent = undefined, noBuild = "", windows = WINDOWS) {
  const tool = toolOf(event);
  const p = tool === "exec" || tool === "bash" ? { ...event.params, command: tidy(event.params?.command), workdir: tidy(event.params?.workdir) } : event.params ?? {};
  const who = whoOf(ctx);
  if (unconfirmed.has(who.session_id)) {
    if ((await withdraw(root, who.session_id)) === HOOK_FAILED) return refuse("App Director: blocked: the hook that reads the human's message for an approval couldn't run, so every approval no commit has used is withdrawn. Tell the human.");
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
    const names = refusedEnv(p.env);
    if (names.length) return refuse(`App Director: blocked: ${names.join(", ")} in env can change what a command does without the guard seeing it. Leave it out, and write the value in the command. Only CI, colour, language and time limit settings pass, with plain values.`);
    if (typeof p.command !== "string") return refuse("App Director: blocked: an exec call without a command the guard can read.");
    if (changesOpenClaw(p.command)) return refuse(OWN_SETUP);
    // A workdir is a cd the guard would otherwise not see, so it reads one. OpenClaw's exec runs PowerShell on Windows
    // and a POSIX shell elsewhere.
    const dir = typeof p.workdir === "string" && p.workdir && path.resolve(root, expandHome(p.workdir)) !== root ? p.workdir : "";
    if (/['\r\n]/.test(dir)) return refuse("App Director: blocked: a workdir with a quote or a line break. Use a plain path.");
    const command = dir ? `cd '${dir.replace(/\\/g, "/")}'\n${p.command}` : p.command;
    const answer = await runGuard(root, "guard-commands.sh", { ...who, tool_name: shellOf(tool), tool_input: { command } });
    if (answer?.block) return answer; // the guard's own refusal says more than how to type it
    const other = retype(root, p.workdir, p.command, windows, windows && tool === "exec");
    return other ? refuse(`App Director: blocked: ${other}.`) : answer;
  }
  if (tool === "read") {
    if (named(p).some((file) => readings(root, file).some(isSecretFile))) {
      return refuse("App Director: blocked: this file holds credentials. Ask the human for what you need from it.");
    }
    return undefined;
  }
  const files = changed(tool, event);
  if (!files) return undefined;
  if (!files.length || files.some((f) => typeof f !== "string" || !f)) {
    return refuse("App Director: blocked: the guard can't read which file this changes. Name the file's path in the call.");
  }
  for (const full of new Set(files.flatMap((f) => readings(root, f)))) {
    // OpenClaw may run a staged copy (HERE), so the installed one is recognised by its folder.
    if (inside(HERE, full) || KEPT_FILES.test(full) || KEPT.some((d) => inside(path.join(stateDir(), d), full)) || path.basename(full).toLowerCase() === "openclaw.json") return refuse(OWN_SETUP);
    const answer = await runGuard(root, "guard-protected.sh", { ...who, tool_name: "Write", tool_input: { file_path: full } });
    if (answer) return answer;
  }
  return undefined;
}

// The skills with when to use each: OpenClaw lists a skill by its name only, and its description says when it applies.
// A skill only the human starts (disable-model-invocation) is left out.
export function skillTriggers(root) {
  const holds = (d) => fs.existsSync(path.join(root, d)) && fs.readdirSync(path.join(root, d)).some((name) => fs.existsSync(path.join(root, d, name, "SKILL.md")));
  const base = [".agents/skills", ".claude/skills"].find(holds);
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
function roleContext(id, team) {
  const me = agentId(id), role = roleOf(me);
  if (role) {
    const file = path.join(HERE, "roles", `${role}.md`);
    const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---\n/, "").replace(/<!--[\s\S]*?-->\n?/g, "").trim() : "";
    const here = role === "builder" ? "In OpenClaw, Write and Edit are `write`, `edit` and `apply_patch`, and Bash is `exec`, which runs PowerShell on Windows."
      : "In OpenClaw there is no Grep or Glob: search with `exec` and one command that only reads, such as `git grep -n text` or `git ls-files src`. Any other command is refused.";
    return [`## You are the ${role}`, text, here];
  }
  const ready = ROLES.filter((r) => team.includes(`${me}-${r}`));
  return ready.length ? ["## Your agents", `Start them with \`sessions_spawn\`, always with \`model\` and with \`runTimeoutSeconds: 0\`, which means no time limit: ${ready.map((r) => `the ${r} is agentId "${me}-${r}"`).join(", ")}.`] : [];
}

// How to run a command in OpenClaw. On Windows its approval reads a command by rules of its own, before the human sees it: a
// single quote is an ordinary sign there, so only double quotes protect ; & | < > ( ) ^, and nothing protects % $ and a
// backtick. PowerShell's own commands aren't programs it can find. The agent that commits is also told how to write an
// Approved: line, whose double quotes PowerShell 5.1 would otherwise take apart.
function commandsContext(id, windows) {
  const forms = windows && [
    "OpenClaw refuses these on Windows before the human sees them, so write them the other way at once:",
    "- Two commands in one, with `;` or `&&`: run each on its own.",
    "- A pipe or a redirect, such as `| head`, `>` or `2>$null`: leave it out. `grep -m 20` and `head -40 file` keep the output short.",
    "- Single quotes around a pattern or a message: use double quotes, `grep -n -e \"^func \" -e \"^var \" file`.",
    "- `%`, `$`, a backtick or a line break, inside quotes too: leave them out.",
    "- PowerShell's own commands, `powershell -Command` and `bash -c`: use `grep`, `ls`, `cat`, `head` or `git grep`, without a shell in front.",
    "When a search is refused, write the search another way. Don't read whole files instead: that fills your context.",
  ].join("\n");
  const commits = windows && !roleOf(id) && "Write a commit message in double quotes, one `-m` for each paragraph. Only an `Approved:` line goes in single quotes, because PowerShell splits a message at the double quotes in it, and each double quote in that line is written as `\\\"`: `git commit -m \"docs: the change (T12)\" -m 'Approved: S3 2026-12-25 \\\"Approve S3\\\" 1a2b3c4d' -- <paths>`. Take the line from `bash tools/records.sh trailer` and change nothing else in it, except that an apostrophe is doubled. If the commit is refused because the message kept the backslashes, this is PowerShell 7: write plain double quotes in that line.";
  return ["## Running commands", "You are already in the app's folder, so run one plain command at a time, without a `cd` in front. Start scripts with `bash`, for example `bash tools/check.sh`.", forms, commits];
}

// Where files go. The workspace is the agent's own folder in OpenClaw, whose prompt calls it the place for its memory.
function filesContext(root, id, workspace) {
  const memory = "Nothing about the project is remembered outside it: a decision goes in the project's records, never in OpenClaw's memory, MEMORY.md or another file of yours.";
  const role = roleOf(id);
  if (role === "reviewer" || role === "researcher") return `You write no files, temporary ones included: what you found goes in your report. ${memory}`;
  const own = workspace && !inside(root, path.resolve(workspace)) ? `your own folder, \`${workspace.replace(/\\/g, "/")}\`: name them by their full path` : "a folder outside the project, by their full path";
  return `Temporary files and scripts you only try something with go in ${own}. Everything of the app goes in the project: code, tests, documents and records. ${memory}`;
}

// What a session in the project is told: how to use this, the skills, the project's AGENTS.md and the rules. OpenClaw
// cuts a plugin's text at a quarter of the model's context window, from the end, so the first lines say what to do then.
// id is the session's agent, team the ids of all agents that work in the project.
// may is what mayBuild says of the session's model, workspace the agent's own folder.
export function sessionContext(root, id = "", team = [], may = {}, workspace = "", windows = WINDOWS) {
  const read = (f) => (fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), "utf8").replace(/\r\n/g, "\n").trim() : "");
  return [
    `# App Director project: ${root.replace(/\\/g, "/")}`,
    "You work in this project and follow its instructions below. When this text ends with a note that it was truncated, read `AGENTS.md` and `.app-director/rules.md` in the project before any work.",
    may.no && `You can read and answer here, and not change files: ${may.no}. When a request needs a change, say so, and that \`node .openclaw/doctor.mjs --models\` tests the project's models.`,
    may.warning && `Warning: ${may.warning}`,
    "## Where files go", filesContext(root, id, workspace),
    ...commandsContext(id, windows),
    ...roleContext(id, team),
    "## Skills", skillTriggers(root),
    "## AGENTS.md", read("AGENTS.md"),
    "## .app-director/rules.md", read(".app-director/rules.md"),
  ].filter(Boolean).join("\n\n");
}
