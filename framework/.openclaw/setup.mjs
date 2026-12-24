// App Director for OpenClaw: sets up OpenClaw for this project. framework-owned: replaced on upgrade.
//
//   node .openclaw/setup.mjs [--agent <id>]           prints what it would change and the commands, and changes nothing
//   node .openclaw/setup.mjs [--agent <id>] --apply   runs those commands
//
// Run it as the user OpenClaw runs as. The OpenClaw config belongs to that user: ask them which of the two they want.
// It installs the App Director plugin and gives the project four agents: <id>, which you talk to, and <id>-builder,
// <id>-reviewer and <id>-researcher, which it starts. Each has the project as its cwd and a workspace outside it, where
// OpenClaw keeps its own files. Agents and settings it doesn't name stay as they are.
// --openclaw <openclaw.mjs> names the program when `openclaw` isn't on the PATH.
import fs from "node:fs";
import path from "node:path";
import { ROOT, commandLine, json, openclaw, options, slash, stateDir } from "./openclaw.mjs";
import { agentId } from "./plugin/core.js";

const opt = options(["agent", "openclaw"], ["apply"]);
const run = (args) => openclaw(args, { program: opt.openclaw });
const stop = (text) => { console.error(`setup: ${text}`); process.exit(1); };

if (!run(["--version"]).ok) stop("openclaw didn't start. Install it, or name it with --openclaw <path to openclaw.mjs>.");
const got = run(["config", "get", "agents", "--json"]);
// A config OpenClaw can't read says nothing about the agents there are, so nothing is planned from it.
const unset = /is valid but unset/.test(got.out + got.err);
if (!unset && json(got) === null) stop(`OpenClaw can't read its config. openclaw doctor says why, and --fix repairs it:\n${(got.out + got.err).trim().slice(-800)}`);
const agents = json(got) ?? {};
const entries = agents.entries ?? {};
const same = (a, b) => (process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b);
const inside = (file) => { const rel = path.relative(ROOT, path.resolve(file)); return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel)); };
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
}

const workspace = (name) => {
  const now = entryOf(name)?.workspace;
  return now && !inside(now) ? slash(now) : slash(path.join(stateDir(), `workspace-${name}`));
};
const base = (name) => ({ workspace: workspace(name), cwd: slash(ROOT), sandbox: { mode: "off" } });
const asks = { exec: { mode: "ask" } };   // OpenClaw asks about a command that isn't on its allowlist
const reads = ["read", "ls", "exec", "process", "view_image", "pdf"];
const patch = {
  agents: {
    ...(agents.ownership ? {} : { ownership: "explicit" }),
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

const steps = [
  ["plugins", "install", slash(path.join(ROOT, ".openclaw", "plugin")), "--force", "--accept-capabilities"],
  ["config", "patch", "--file", slash(file), "--dry-run"],
  ["config", "patch", "--file", slash(file)],
];
console.log(`The project's agent in OpenClaw: ${id}${entryOf(id) ? "" : " (new)"}, with ${roles.join(", ")}.`);
console.log("--accept-capabilities lets the plugin read your messages to these agents, which is how it sees you type an approval.\n");
console.log(`The config change, in ${slash(path.relative(ROOT, file))}:\n${JSON.stringify(patch, null, 2)}\n`);
if (!opt.apply) {
  console.log("Nothing is changed yet. Run these as the user OpenClaw runs as:\n");
  for (const s of steps) console.log(`  ${commandLine(s)}`);
} else {
  for (const s of steps) {
    console.log(`> ${commandLine(s)}`);
    const r = run(s);
    if (!r.ok) stop(`this failed, and the steps after it didn't run:\n${(r.out + r.err).trim().slice(-1500)}`);
  }
  console.log("\nDone. One step is left to you, since it stops what other agents are doing:\n");
}
console.log("  openclaw gateway restart\n\nThen check it all: node .openclaw/doctor.mjs");
