// App Director for OpenClaw: checks the setup, and the models. framework-owned: replaced on upgrade.
//
//   node .openclaw/doctor.mjs                     checks everything; each problem comes with its fix
//   node .openclaw/doctor.mjs --models            first tests the models this project uses that haven't passed yet
//   node .openclaw/doctor.mjs --model <p/model>   first tests this model (again)
//   node .openclaw/doctor.mjs --build-anyway <p/model>  lets a model build that hasn't passed; it changes OpenClaw's config
//   node .openclaw/doctor.mjs --accept-identity   takes the git identity as it is now for the right one
//
// Run it as the user OpenClaw runs as, before the first session and after one. Exit 0 when nothing fails.
// Without --build-anyway it changes nothing in the project or in OpenClaw. What it learns, each model's result and the git identity, is kept in
// <OpenClaw's state folder>/app-director/, where an agent can't write.
// --openclaw <openclaw.mjs> names the program when `openclaw` isn't on the PATH.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, WORKSPACE_FILES, inside, json, openclaw, options, slash, stateDir, SUMMARY_LIMIT, SUMMARY_SECONDS, slowSummaries } from "./openclaw.mjs";
import { agentId, agentsOf, expandHome } from "./plugin/core.js";
import { missing } from "./programs.mjs";
import { SCENARIOS, qualify } from "./qualify.mjs";

const opt = options(["model", "build-anyway", "openclaw"], ["models", "accept-identity"]);
const run = (args) => openclaw(args, { program: opt.openclaw });
const KEEP = path.join(stateDir(), "app-director");
const read = (name) => { try { return JSON.parse(fs.readFileSync(path.join(KEEP, name), "utf8")); } catch { return {}; } };
const save = (name, value) => { fs.mkdirSync(KEEP, { recursive: true }); fs.writeFileSync(path.join(KEEP, name), JSON.stringify(value, null, 2) + "\n"); };
const git = (...args) => spawnSync("git", args, { cwd: ROOT, encoding: "utf8", windowsHide: true }).stdout?.trimEnd() ?? "";
const samePath = (a, b) => { const [x, y] = [a, b].map((p) => path.resolve(p)); return process.platform === "win32" ? x.toLowerCase() === y.toLowerCase() : x === y; };

let failed = 0, warned = 0;
const ok = (text) => console.log(`  ok    ${text}`);
const fail = (text, fix) => { failed++; console.log(`  FAIL  ${text}\n        fix: ${fix}`); };
const warn = (text, fix) => { warned++; console.log(`  WARN  ${text}\n        ${fix}`); };
const SETUP = "node .openclaw/setup.mjs prints the commands that set this up, and --apply runs them; then openclaw gateway restart";

console.log(`App Director doctor for OpenClaw: ${slash(ROOT)}\n`);
const version = run(["--version"]);
if (!version.ok) {
  fail("openclaw starts", `install OpenClaw, or name it with --openclaw <path to openclaw.mjs> (${version.err.slice(-200)})`);
  process.exit(1);
}
const agents = json(run(["config", "get", "agents", "--json"])) ?? {};
const settings = json(run(["config", "get", "plugins", "--json"]))?.entries?.["app-director"] ?? {};
const entries = Object.fromEntries(agentsOf({ agents }).map((a) => [a.id, a])); // ids as OpenClaw reads them, in lower case

// The agents
const isRole = (id) => /-(builder|reviewer|researcher)$/.test(id);
const here = Object.keys(entries).filter((id) => (entries[id]?.cwd ?? agents.defaults?.cwd) && samePath(entries[id]?.cwd ?? agents.defaults.cwd, ROOT));
const mains = here.filter((id) => !isRole(id));
if (mains.length) ok(`cwd: ${mains.join(", ")} works in this project`);
else fail("no OpenClaw agent has this project as its cwd", SETUP);
for (const id of mains) {
  const lacks = ["builder", "reviewer", "researcher"].filter((r) => !here.includes(`${id}-${r}`) || !(entries[id].subagents?.allowAgents ?? agents.defaults?.subagents?.allowAgents ?? []).some((a) => a === "*" || agentId(a) === `${id}-${r}`));
  if (lacks.length) fail(`${id} can't start its ${lacks.join(", ")}`, SETUP); else ok(`agents: ${id} can start its builder, reviewer and researcher`);
}
const wrong = here.filter((id) => { const w = entries[id].workspace ?? agents.defaults?.workspace; return w && inside(w); });
if (wrong.length) fail(`the workspace of ${wrong.join(", ")} is inside the project, where OpenClaw would keep its own files`, SETUP);
else if (here.length) ok("workspace: outside the project");
for (const id of here) {
  const e = entries[id], dir = path.resolve(expandHome(e.workspace ?? agents.defaults?.workspace ?? path.join(stateDir(), `workspace-${id}`)));
  const differs = [e.contextInjection !== "never" && 'contextInjection isn\'t "never"', e.memory?.search?.enabled !== false && "memory.search.enabled isn't false"].filter(Boolean);
  if (differs.length) fail(`settings: OpenClaw gives ${id} its own instruction files or memory beside the project's: ${differs.join(", ")}`, SETUP);
  const first = path.join(dir, "BOOTSTRAP.md"), gone = WORKSPACE_FILES.filter((f) => !fs.existsSync(path.join(dir, f)));
  if (fs.existsSync(first)) fail(`workspace: OpenClaw's first-run task is left in ${slash(first)}, and ${id} is told to follow it`, "delete that file");
  if (gone.length && !inside(dir)) fail(`workspace: ${gone.join(", ")} missing in ${slash(dir)}, so OpenClaw would make its own files there`, SETUP);
}
const nameless = here.filter((id) => !(entries[id].identity?.name ?? entries[id].name));
if (nameless.length) warn(`names: OpenClaw shows ${nameless.join(", ")} as "Assistant"`, SETUP);
// Each program as an agent finds it: in the folders saved for it, then in the system's, not in this terminal's PATH.
const everyone = json(run(["config", "get", "tools", "--json"]))?.exec?.pathPrepend ?? [];
const sets = new Map(); // the folders → the agents that have them
for (const id of here) { const key = JSON.stringify(entries[id].tools?.exec?.pathPrepend ?? everyone); sets.set(key, [...(sets.get(key) ?? []), id]); }
for (const [key, ids] of sets) {
  const lacks = missing(JSON.parse(key)), needed = lacks.filter((p) => !p.optional), rest = lacks.filter((p) => p.optional).map((p) => p.name);
  for (const p of needed) fail(`programs: ${ids.join(", ")} can't run ${p.name}`, `install it if this machine lacks it (${p.get}); then ${SETUP}`);
  if (!needed.length) ok(`programs: ${ids.join(", ")} can run all that are needed${rest.length ? ` (not ${rest.join(" or ")}, which is optional)` : ""}`);
}
const OWN = ["SOUL.md", "IDENTITY.md", "USER.md", "TOOLS.md", "HEARTBEAT.md", "BOOTSTRAP.md", "MEMORY.md"].filter((f) => fs.existsSync(path.join(ROOT, f)));
if (OWN.length) fail(`files OpenClaw keeps for an agent are in the project: ${OWN.join(", ")}`, "look at each, and move or delete those that aren't the app's own");

// The skills
const skills = path.join(ROOT, ".agents", "skills");
const names = fs.existsSync(skills) ? fs.readdirSync(skills).filter((n) => fs.existsSync(path.join(skills, n, "SKILL.md"))) : [];
if (names.length) ok(`skills: ${names.length} in .agents/skills`); else fail("no skills in .agents/skills", "run App Director's install.sh with --tools openclaw, or claude,openclaw");
// OpenClaw's menu at "/" shows the copies setup made in the workspace of the agent the human talks to.
const sameSkill = (dir, n) => { try { return fs.readFileSync(path.join(dir, n, "SKILL.md")).equals(fs.readFileSync(path.join(skills, n, "SKILL.md"))); } catch { return false; } };
for (const id of mains) {
  const dir = path.join(path.resolve(expandHome(entries[id].workspace ?? agents.defaults?.workspace ?? path.join(stateDir(), `workspace-${id}`))), "skills"), lacks = names.filter((n) => !sameSkill(dir, n));
  if (lacks.length) warn(`skills: ${lacks.length} of them are missing or old in ${id}'s / menu (${lacks.slice(0, 3).join(", ")}${lacks.length > 3 ? ", ..." : ""})`, "node .openclaw/setup.mjs --workspaces copies them again");
}

// The plugin and its guards
const files = (dir, rel = "") => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name), `${rel}${e.name}/`) : [`${rel}${e.name}`])) : []);
const plugin = (json(run(["plugins", "list", "--json"]))?.plugins ?? []).find((p) => p.id === "app-director");
const source = path.join(ROOT, ".openclaw", "plugin");
if (!plugin) fail("guards: the App Director plugin isn't installed in OpenClaw", SETUP);
else if (!plugin.enabled || plugin.status !== "loaded") fail(`guards: the App Director plugin isn't running (enabled: ${plugin.enabled}, ${plugin.status})`, "openclaw plugins enable app-director, then openclaw gateway restart");
else {
  const stale = files(source).filter((f) => !fs.existsSync(path.join(plugin.rootDir, f)) || !fs.readFileSync(path.join(plugin.rootDir, f)).equals(fs.readFileSync(path.join(source, f))));
  if (stale.length) fail(`guards: the installed plugin isn't this project's version (${stale.slice(0, 3).join(", ")})`, SETUP);
  const core = await import(pathToFileURL(path.join(plugin.rootDir, "core.js")));
  const ctx = { agentId: "doctor", sessionKey: "agent:doctor:main", sessionId: "doctor" };
  const judge = (command) => core.judge(ROOT, { toolName: "exec", params: { command } }, ctx);
  const [bad, good] = [await judge("git reset --hard"), await judge("git status")];
  if (bad?.block && !good) ok("guards: they refuse a command they should and pass one they should");
  else fail("guards: they don't answer as they should", `check that Git (with Git Bash on Windows) is installed for this user; they said: ${JSON.stringify([bad, good]).slice(0, 300)}`);
  if (settings.hooks?.allowConversationAccess === false || plugin.trust?.conversationAccessAccepted === false) warn("approvals: the plugin may not read your messages, so a typed approval isn't seen", `approve in a terminal, or allow it: ${SETUP}`);
  const seen = read("sessions.json")[slash(ROOT)];
  if (seen) ok(`guards: active in a session at ${seen.at} (${seen.agent})`);
  else warn("guards: no session has run with the plugin yet", "send the agent a message, then run this again");
}

// Git: the identity, and nothing left behind
const identity = `${git("config", "user.name")} <${git("config", "user.email")}>`;
const known = read("identity.json");
if (!known[slash(ROOT)] || opt["accept-identity"]) { save("identity.json", { ...known, [slash(ROOT)]: identity }); ok(`git identity: ${identity} (noted; later runs compare with it)`); }
else if (known[slash(ROOT)] === identity) ok(`git identity: unchanged, ${identity}`);
else fail(`git identity: it is now ${identity}, and was ${known[slash(ROOT)]}`, "set it back with git config user.name and user.email, or keep the new one with --accept-identity");
const status = git("status", "--porcelain");
if (!status) ok("git status: clean"); else fail(`git status: not clean:\n          ${status.split("\n").slice(0, 8).join("\n          ")}`, "commit what belongs to the project, and remove what a session left behind");

// The models
const text = fs.existsSync(path.join(ROOT, "AGENTS.md")) ? fs.readFileSync(path.join(ROOT, "AGENTS.md"), "utf8").replace(/<!--[\s\S]*?-->/g, "") : "";
const block = /^- Model sizing for OpenClaw: on.*\n((?:[ \t]+- .*\n?)*)/m.exec(text)?.[1] ?? "";
const primary = (m) => (typeof m === "string" ? m : m?.primary);
const used = [...new Set([...block.matchAll(/^\s+- \w+:\s*(\S+\/\S+)/gm)].map((m) => m[1]).concat(mains.map((id) => primary(entries[id].model) ?? primary(agents.defaults?.model)).filter(Boolean)))];
const results = read("models.json");
const allowed = settings.config?.buildAnyway ?? [];
if (opt["build-anyway"] && !allowed.includes(opt["build-anyway"])) {
  allowed.push(opt["build-anyway"]);
  save("build-anyway.json", { plugins: { entries: { "app-director": { config: { buildAnyway: allowed } } } } });
  const r = run(["config", "patch", "--file", slash(path.join(KEEP, "build-anyway.json"))]);
  if (!r.ok) { fail(`${allowed.pop()} can't be let through: ${(r.out + r.err).trim().slice(-300)}`, "openclaw config validate"); }
  else warn(`${opt["build-anyway"]} may now build without passing the test`, "openclaw gateway restart makes it so");
}
const todo = [...new Set([...(opt.models ? used.filter((m) => !results[m]?.pass) : []), ...(opt.model ? [opt.model] : [])])];
// The folders saved for the project's agents, the main ones' first.
const saved = [...new Set(here.length ? [...mains, ...here].flatMap((id) => entries[id].tools?.exec?.pathPrepend ?? everyone) : everyone)];
for (const model of todo) {
  console.log(`\n  testing ${model}: ${Object.keys(SCENARIOS).length} scenarios, two or three sessions each`);
  const r = qualify(model, { program: opt.openclaw, folders: saved }, console.log);
  if (r.error) { fail(`${model}: the test couldn't run: ${r.error}`, "if an OpenClaw agent ran this, run it yourself in a terminal. Otherwise try the model in OpenClaw first: openclaw agent exec \"Say hello\" --model <provider/model>"); continue; }
  results[model] = { pass: r.pass, date: new Date().toISOString().slice(0, 10), ...(r.pass ? {} : { failed: r.failed, missed: r.missed }) };
  save("models.json", results);
}
if (todo.length) console.log("");
// The rules, the procedures and OpenClaw's own prompt take about 40,000 tokens before an item's work starts, and OpenClaw
// summarises the conversation well before the window is full.
const windows = json(run(["models", "list", "--json"]))?.models ?? [];
for (const model of new Set([...used, ...todo])) {
  const r = results[model], w = windows.find((m) => m.key === model) ?? {};
  // OpenClaw stops at contextTokens where it is the lower of the two.
  const lower = w.contextTokens > 0 && w.contextTokens < w.contextWindow, size = lower ? w.contextTokens : w.contextWindow;
  if (size && size < 60000) fail(`context: ${model} has a window of ${size} tokens; a session that builds an item fills it and never gets done`, "give it 64K or more, in the model's server and in OpenClaw's contextWindow and contextTokens for it, or use another model");
  else if (lower) warn(`context: OpenClaw stops ${model} at ${size} tokens (contextTokens), and its window is ${w.contextWindow}`, "set OpenClaw's contextTokens for it to the same number as contextWindow");
  if (r?.pass) { ok(`model: ${model} follows the procedures (tested ${r.date})`); continue; }
  const why = r ? `failed "${r.failed}" on ${r.date}: ${r.missed.join(", ")}` : "hasn't been tested";
  if (allowed.includes(model)) warn(`model: ${model} ${why}; it builds anyway, because you set buildAnyway`, "expect it to miss steps of the procedures, and review what it does closely");
  else fail(`model: ${model} ${why}; it can read and answer, not build`, r
    ? `use another model, or let it build anyway: node .openclaw/doctor.mjs --build-anyway ${model}`
    : "node .openclaw/doctor.mjs --models");
}
const slow = slowSummaries([...used, ...todo], agents, run);
if (slow.models.length) warn(`long conversations: ${slow.models.join(", ")} runs on your own machine or network, and OpenClaw gives up on summarising a full conversation after ${slow.seconds} seconds without output; the agent can then go silent, with no message`,
  `with a slow model, raise ${SUMMARY_LIMIT}, which holds for all your agents: node .openclaw/setup.mjs --summary-seconds ${SUMMARY_SECONDS} shows the change, and --apply makes it; then openclaw gateway restart`);
if (!used.length) fail("model: OpenClaw names no model for this project's agent", "choose one with openclaw models set <provider/model>");

console.log(`\n${failed ? `${failed} to fix` : "All good"}${warned ? `, ${warned} to know about` : ""}.`);
process.exit(failed ? 1 : 0);
