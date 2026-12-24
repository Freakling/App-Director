// Tests .openclaw/setup.mjs as installed in an app, with a stand-in for the openclaw program.
// Usage: node tests/openclaw-scripts.mjs <app installed with --tools openclaw>
// selftest.sh runs it. Prints "  ok" and "  FAIL" lines; exits 1 on a failure.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const app = path.resolve(process.argv[2]);
const home = fs.mkdtempSync(path.join(os.tmpdir(), "adir-openclaw-"));
const slash = (p) => p.replace(/\\/g, "/");

let failed = 0;
const check = (name, pass, detail) => {
  console.log(`  ${pass ? "ok   " : "FAIL "} openclaw scripts: ${name}`);
  if (!pass) { failed++; console.log("        " + JSON.stringify(detail)); }
};

// The stand-in: a config file, a log of its calls, and merges like OpenClaw's config patch.
const program = path.join(home, "openclaw.mjs"), config = path.join(home, "config.json"), calls = path.join(home, "calls.txt");
fs.writeFileSync(program, `import fs from "node:fs"; import path from "node:path";
const a = process.argv.slice(2), H = ${JSON.stringify(slash(home))}, C = H + "/config.json";
fs.appendFileSync(H + "/calls.txt", a.join(" ") + "\\n");
const c = JSON.parse(fs.readFileSync(C, "utf8"));
const merge = (x, y) => { for (const k in y) x[k] = y[k] && typeof y[k] === "object" && !Array.isArray(y[k]) ? merge(x[k] ?? {}, y[k]) : y[k]; return x; };
if (a[0] === "--version") console.log("OpenClaw 1");
else if (a[0] === "config" && a[1] === "get") { console.log("a warning line"); console.log(JSON.stringify(c[a[2]] ?? {}, null, 1)); }
else if (a[0] === "config" && a[1] === "patch") { if (c.broken) { console.error("invalid config"); process.exit(1); } if (!a.includes("--dry-run")) fs.writeFileSync(C, JSON.stringify(merge(c, JSON.parse(fs.readFileSync(a[3], "utf8"))))); }
else if (a[0] === "plugins" && a[1] === "install") { fs.cpSync(a[2], H + "/extensions/app-director", { recursive: true }); }
`);
const start = (c) => { fs.writeFileSync(config, JSON.stringify(c)); fs.rmSync(calls, { force: true }); };
const script = (name, ...args) => {
  const r = spawnSync(process.execPath, [path.join(app, ".openclaw", name), "--openclaw", program, ...args], { cwd: home, encoding: "utf8", env: { ...process.env, OPENCLAW_STATE_DIR: home } });
  return { code: r.status, out: r.stdout + r.stderr };
};
const now = () => JSON.parse(fs.readFileSync(config, "utf8"));

// setup.mjs
start({ agents: { entries: { main: { workspace: "/elsewhere" } } } });
let r = script("setup.mjs", "--agent", "shop");
check("setup prints the commands and changes nothing", r.code === 0 && r.out.includes("openclaw config patch --file") && r.out.includes("openclaw plugins install") && !now().agents.entries.shop, r);
r = script("setup.mjs", "--agent", "shop", "--apply");
let e = now().agents.entries;
check("setup --apply makes the four agents", r.code === 0 && ["shop", "shop-builder", "shop-reviewer", "shop-researcher"].every((id) => e[id]?.cwd === slash(app)), { r, e });
check("each workspace is outside the project", Object.entries(e).filter(([id]) => id.startsWith("shop")).every(([, a]) => a.workspace && !a.workspace.startsWith(slash(app))), e);
check("the agent may start its three roles", ["builder", "reviewer", "researcher"].every((x) => e.shop?.subagents?.allowAgents.includes(`shop-${x}`)), e.shop);
check("the readers get no tool that writes", ["shop-reviewer", "shop-researcher"].every((id) => e[id]?.tools?.allow?.length && !e[id].tools.allow.some((t) => /write|edit|patch|group:/.test(t))), e);
check("another agent stays as it was", JSON.stringify(e.main) === '{"workspace":"/elsewhere"}', e.main);
check("the gateway's restart is left to the human", !fs.readFileSync(calls, "utf8").includes("restart") && r.out.includes("openclaw gateway restart"), r);
r = script("setup.mjs");
check("setup finds the project's agent by its cwd", r.code === 0 && r.out.includes("in OpenClaw: shop,"), r);
start({ agents: { entries: { shop: { cwd: app, workspace: path.join(app, "ws"), subagents: { allowAgents: ["friend"] } } } } });
r = script("setup.mjs", "--apply"); e = now().agents.entries;
check("a workspace inside the project moves out, and other allowed agents stay", !e.shop.workspace.startsWith(slash(app)) && e.shop.subagents.allowAgents[0] === "friend", e.shop);
start({ agents: { entries: { shop: { cwd: "/another/project" } } } });
r = script("setup.mjs", "--agent", "shop", "--apply");
check("an agent of another project is refused", r.code === 1 && r.out.includes("/another/project") && now().agents.entries.shop.cwd === "/another/project", r);
start({ broken: true });
r = script("setup.mjs", "--agent", "shop", "--apply");
check("a config OpenClaw refuses stops the setup", r.code === 1 && r.out.includes("invalid config"), r);
r = script("setup.mjs", "--agent", "shop-builder");
check("a role's name isn't taken for the agent's", r.code === 1, r);

fs.rmSync(home, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
