// App Director for OpenClaw: sets up OpenClaw for this project. framework-owned: replaced on upgrade.
//
//   node .openclaw/setup.mjs [--agent <id>]           prints what it would change and the commands, and changes nothing
//   node .openclaw/setup.mjs [--agent <id>] --apply   runs those commands
//   node .openclaw/setup.mjs [--agent <id>] --workspaces   only makes the agents' workspaces, the first of those commands
//
// Run it as the user OpenClaw runs as. The OpenClaw config belongs to that user: ask them which of the two they want.
// It installs the App Director plugin and gives the project four agents: <id>, which you talk to, and <id>-builder,
// <id>-reviewer and <id>-researcher, which it starts. Each has the project as its cwd and a workspace outside it, a
// folder for its temporary files only. OpenClaw's own instruction files and memory search are off for these four, and they
// get the folders of the programs the workflow and the app's stack need. Agents and settings it doesn't name stay as they are.
// --also <name,name> looks for more programs the app uses.
// --model <provider/model> gives the four agents this model; without it each keeps the one it has, or OpenClaw's default.
// --summary-seconds <n> also raises the time OpenClaw waits for a model that is summarising a long conversation. OpenClaw has
// one such setting for all agents, so it changes only when you ask for it here.
// --openclaw <openclaw.mjs> names the program when `openclaw` isn't on the PATH.
import fs from "node:fs";
import path from "node:path";
import { ROOT, WORKSPACE_FILES, commandLine, inside, json, openclaw, options, slash, stateDir, SUMMARY_LIMIT, SUMMARY_SECONDS, slowSummaries } from "./openclaw.mjs";
import { agentId, expandHome } from "./plugin/core.js";
import { findPrograms } from "./programs.mjs";

const opt = options(["agent", "openclaw", "also", "model", "summary-seconds"], ["apply", "workspaces"]);
const run = (args, timeout) => openclaw(args, { program: opt.openclaw, timeout });
const stop = (text) => { console.error(`setup: ${text}`); process.exit(1); };

if (opt.model && !/^[^\s/]+\/\S+$/.test(opt.model)) stop(`"${opt.model}" isn't a model's name: write <provider>/<model>, as openclaw models list prints it.`);
if (opt["summary-seconds"] && !/^[1-9]\d{1,4}$/.test(opt["summary-seconds"])) stop(`--summary-seconds takes a number of seconds, such as ${SUMMARY_SECONDS}.`);
if (!run(["--version"]).ok) stop("openclaw didn't start. Install it, or name it with --openclaw <path to openclaw.mjs>.");
const got = run(["config", "get", "agents", "--json"]);
// A config OpenClaw can't read says nothing about the agents there are, so nothing is planned from it.
const unset = /is valid but unset/.test(got.out + got.err);
if (!unset && json(got) === null) stop(`OpenClaw can't read its config. openclaw doctor says why, and --fix repairs it:\n${(got.out + got.err).trim().slice(-800)}`);
const agents = json(got) ?? {};
const entries = agents.entries ?? {};
const same = (a, b) => (process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b);
const isRole = (id) => /-(builder|reviewer|researcher)$/.test(agentId(id));
// The key an agent has in the config, which may spell its id in another case.
const keyOf = (id) => Object.keys(entries).find((k) => agentId(k) === id) ?? id;
const entryOf = (id) => entries[keyOf(id)];

const mine = Object.keys(entries).filter((k) => !isRole(k) && entries[k]?.cwd && same(path.resolve(entries[k].cwd), ROOT)).map(agentId);
if (!opt.agent && mine.length > 1) stop(`several agents work in this project (${mine.join(", ")}): choose one with --agent <id>.`);
const id = opt.agent ?? mine[0] ?? path.basename(ROOT).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
if (!/^[a-z0-9][a-z0-9_-]{0,40}$/.test(id) || isRole(id)) stop(`"${id}" can't be the agent's id: use a short name of a-z, 0-9 and -, not ending in a role. Name one with --agent <id>.`);
const roles = ["builder", "reviewer", "researcher"].map((r) => `${id}-${r}`);
for (const name of [id, ...roles]) {
  const cwd = entryOf(name)?.cwd;
  if (cwd && !same(path.resolve(cwd), ROOT)) stop(`the agent "${name}" works in ${cwd}. Choose another id with --agent <id>.`);
  // An agent without a project may be one the human uses for other things, as OpenClaw's own "main" is.
  const shared = agents.defaults?.cwd && same(path.resolve(agents.defaults.cwd), ROOT);
  if (!cwd && !shared && (name === "main" || entries[keyOf(name)])) stop(`the agent "${name}" isn't this project's, and may be used for other things. Choose a new id with --agent <id>. To use it here all the same, first set its cwd in OpenClaw to ${slash(ROOT)}.`);
}

// The name OpenClaw shows for an agent, "Assistant" without one: the project's title in AGENTS.md, with a role after it. A
// name that is there stays, and a title another agent has already, as in a prototype's checkout, gives way to the id.
const words = (s) => s.split(/[-_]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const nameOf = (key) => entries[key]?.identity?.name ?? entries[key]?.name;
const title = (() => { try { return /^# +(.+?)\s*$/m.exec(fs.readFileSync(path.join(ROOT, "AGENTS.md"), "utf8"))?.[1] ?? ""; } catch { return ""; } })();
const taken = Object.keys(entries).filter((k) => ![id, ...roles].includes(agentId(k))).map(nameOf);
const shown = nameOf(keyOf(id)) ?? (title && title.length <= 40 && !/[{}<>]/.test(title) && !taken.includes(title) ? title : words(id));
const named = (name) => (nameOf(keyOf(name)) ? {} : { identity: { name: name === id ? shown : `${shown} ${words(name.slice(id.length + 1))}` } });

const workspace = (name) => {
  const now = entryOf(name)?.workspace;
  return now && !inside(now) ? slash(now) : slash(path.join(stateDir(), `workspace-${name}`));
};
// Our own short files, so that OpenClaw makes none. A file that is there stays as it is.
function makeWorkspace(name) {
  const dir = path.resolve(expandHome(workspace(name))), kept = [];
  const about = `# Temporary files of ${name}

This folder is for temporary files only. The project is in ${slash(ROOT)}, with its instructions (AGENTS.md) and all its records. Nothing about the project is kept here.

App Director made this file. Keep it: OpenClaw makes files of its own when it is gone.
`;
  fs.mkdirSync(dir, { recursive: true });
  for (const f of WORKSPACE_FILES) {
    const text = f === "AGENTS.md" ? about : `# ${f.slice(0, -3)}\n\nSee AGENTS.md in this folder. App Director made this file, so that OpenClaw makes none of its own.\n`;
    try { fs.writeFileSync(path.join(dir, f), text, { flag: "wx" }); } catch (e) { if (e.code !== "EEXIST") throw e; kept.push(f); }
  }
  console.log(`  ${slash(dir)}${kept.length ? ` (already there, and kept: ${kept.join(", ")})` : ""}`);
}
// The menu OpenClaw opens at "/" lists the skills in an agent's workspace, so the agent the human talks to gets copies of the project's.
function copySkills() {
  const from = path.join(ROOT, ".agents", "skills"), to = path.join(path.resolve(expandHome(workspace(id))), "skills");
  const names = fs.existsSync(from) ? fs.readdirSync(from).filter((n) => fs.existsSync(path.join(from, n, "SKILL.md"))) : [];
  for (const n of names) fs.cpSync(path.join(from, n), path.join(to, n), { recursive: true });
  if (names.length) console.log(`  ${slash(to)}: copies of the project's ${names.length} skills, for the / menu`);
}
const makeWorkspaces = () => { console.log("The agents' workspaces, for their temporary files:"); [id, ...roles].forEach(makeWorkspace); copySkills(); };
if (opt.workspaces) { makeWorkspaces(); process.exit(0); }

// The folders an agent has already stay, and so do those of all agents when it has none of its own.
const everyone = json(run(["config", "get", "tools", "--json"]))?.exec?.pathPrepend ?? [];
const setFor = (name) => entryOf(name)?.tools?.exec?.pathPrepend ?? everyone;
const { found, folders } = findPrograms([...new Set([id, ...roles].flatMap(setFor))], opt.also?.split(",").filter(Boolean));
// A model with fallbacks keeps them.
const modelOf = (name) => (!opt.model ? {} : { model: entries[keyOf(name)]?.model && typeof entries[keyOf(name)].model === "object" ? { primary: opt.model } : opt.model });
const base = (name) => ({ ...named(name), ...modelOf(name), workspace: workspace(name), cwd: slash(ROOT), sandbox: { mode: "off" }, contextInjection: "never", memory: { search: { enabled: false } } });
// OpenClaw asks about a command that isn't on its allowlist, and looks for programs in these folders first.
const asks = { exec: { mode: "ask", ...(folders.length ? { pathPrepend: folders } : {}) } };
const reads = ["read", "ls", "exec", "process", "view_image", "pdf"];
const patch = {
  agents: {
    ...(agents.ownership ? {} : { ownership: "explicit" }),
    ...(opt["summary-seconds"] ? { defaults: { compaction: { timeoutSeconds: Number(opt["summary-seconds"]) } } } : {}),
    entries: {
      [keyOf(id)]: { ...base(id), tools: asks, subagents: { allowAgents: [...new Set([...(entryOf(id)?.subagents?.allowAgents ?? []), ...roles])] } },
      [keyOf(roles[0])]: { ...base(roles[0]), tools: asks },
      [keyOf(roles[1])]: { ...base(roles[1]), tools: { ...asks, allow: reads } },
      [keyOf(roles[2])]: { ...base(roles[2]), tools: { ...asks, allow: [...reads, "web_search", "web_fetch"] } },
    },
  },
};
const file = path.join(ROOT, ".app-director", "state", "openclaw-config.json");
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(patch, null, 2) + "\n");

const own = ["--agent", id, "--workspaces", ...(opt.openclaw ? ["--openclaw", slash(opt.openclaw)] : [])];
const steps = [
  ["plugins", "install", slash(path.join(ROOT, ".openclaw", "plugin")), "--force", "--accept-capabilities"],
  ["config", "patch", "--file", slash(file), "--dry-run"],
  ["config", "patch", "--file", slash(file)],
];
console.log(`The project's agent in OpenClaw: ${id}${entryOf(id) ? "" : " (new)"}, with ${roles.join(", ")}.`);
console.log("--accept-capabilities lets the plugin read your messages to these agents, which is how it sees you type an approval.\n");
console.log("The programs these agents use, and where they are on this machine:\n");
for (const p of found) console.log(`  ${p.name}: ${p.file ? slash(p.file) : `${p.optional ? "not found, and optional" : "NOT FOUND, and needed: install it, then run this again"} (${p.get})`}`);
console.log("\nOpenClaw may not know all these folders, so the config change names them for these agents (pathPrepend).\n");
console.log(`The config change, in ${slash(path.relative(ROOT, file))}:\n${JSON.stringify(patch, null, 2)}\n`);
const primary = (m) => (typeof m === "string" ? m : m?.primary);
const slow = slowSummaries([id, ...roles].map((n) => opt.model ?? primary(entryOf(n)?.model) ?? primary(agents.defaults?.model)), agents, run);
if (opt["summary-seconds"]) console.log(`${SUMMARY_LIMIT} becomes ${opt["summary-seconds"]} (it is ${slow.seconds}): the seconds OpenClaw waits for output while a model summarises a long conversation. It holds for all your agents, not only these four.\n`);
else if (slow.models.length) console.log(`${slow.models.join(", ")} runs on your own machine or network. OpenClaw gives up on summarising a full conversation after ${slow.seconds} seconds without output, and the agent can then go silent, with no message. To give a slow model more time, add --summary-seconds ${SUMMARY_SECONDS}: it raises ${SUMMARY_LIMIT} for all your agents, and nothing changes without it.\n`);
if (!opt.apply) {
  console.log("Nothing is changed yet. Run these as the user OpenClaw runs as:\n");
  console.log(`  ${commandLine([".openclaw/setup.mjs", ...own], "node")}`);
  for (const s of steps) console.log(`  ${commandLine(s)}`);
} else {
  makeWorkspaces();
  for (const s of steps) {
    console.log(`> ${commandLine(s)}`);
    const r = run(s, 300000); // a plugin install that is cut off leaves a lock, which holds up the next one for minutes
    if (!r.ok) stop(`this failed, and the steps after it didn't run:\n${(r.out + r.err).trim().slice(-1500)}`);
  }
  console.log("\nDone. One step is left to you, since it stops what other agents are doing:\n");
}
console.log("  openclaw gateway restart\n\nThen check it all: node .openclaw/doctor.mjs");
