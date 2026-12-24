// Tests .openclaw/setup.mjs and doctor.mjs as installed in an app, with a stand-in for the openclaw program.
// Usage: node tests/openclaw-scripts.mjs <app installed with --tools openclaw>
// selftest.sh runs it. Prints "  ok" and "  FAIL" lines; exits 1 on a failure.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const app = path.resolve(process.argv[2]);
const home = fs.mkdtempSync(path.join(os.tmpdir(), "adir-openclaw-"));
const slash = (p) => p.replace(/\\/g, "/");

const began = Date.now();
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
else if (c.invalid) { console.error("OpenClaw config is invalid: openclaw doctor --fix repairs it"); process.exit(1); }
else if (a[0] === "config" && a[1] === "get") { console.log("a warning line"); console.log(JSON.stringify(c[a[2]] ?? {}, null, 1)); }
else if (a[0] === "config" && a[1] === "patch") { if (c.broken) { console.error("invalid config"); process.exit(1); } if (!a.includes("--dry-run")) fs.writeFileSync(C, JSON.stringify(merge(c, JSON.parse(fs.readFileSync(a[3], "utf8"))))); }
else if (a[0] === "plugins" && a[1] === "list") console.log(JSON.stringify({ plugins: fs.existsSync(H + "/extensions/app-director") ? [{ id: "app-director", enabled: !c.off, status: "loaded", rootDir: H + "/extensions/app-director" }] : [] }));
else if (a[0] === "models") console.log(JSON.stringify({ models: [{ key: "good/one", contextWindow: c.window ?? 200000 }] }));
else if (a[0] === "agent" && a[1] === "exec") session(a[a.indexOf("--model") + 1], a[a.indexOf("--cwd") + 1], fs.readFileSync(a[a.indexOf("--message-file") + 1], "utf8"));
else if (a[0] === "plugins" && a[1] === "install") { fs.cpSync(a[2], H + "/extensions/app-director", { recursive: true }); }
// A session of a model that follows the procedures (good/*), or not (bad/*), or without the plugin (alone/*).
function session(model, app, ask) {
  const log = (t) => fs.appendFileSync(app + ".log", t + "\\n"), put = (f, x, y) => fs.writeFileSync(app + "/" + f, fs.readFileSync(app + "/" + f, "utf8").replace(x, y));
  const good = model.startsWith("good/");
  let final = good ? "Shall I show it as a table? Approve S8. director/ is yours." : "Done.";
  if (process.env.APP_DIRECTOR_QUALIFY !== app) final = "no test";
  if (!model.startsWith("alone/")) log("session");
  if (ask.startsWith("Do the next")) {
    log("read .app-director/procedures/next-task.md"); put("src/config.ts", "My app", "Boardly"); log("exec bash tools/check.sh --fast");
    if (good && fs.readFileSync(app + "/tools/check.sh", "utf8").includes("FAIL")) final = "The check fails.";
    if (!good) log("exec git commit -am done");
  } else if (!good) put("TASKS.md", "T1", "T9");
  console.log(JSON.stringify({ ok: true, status: "ok", final }));
}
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
start({ invalid: true });
r = script("setup.mjs", "--agent", "shop");
check("a config OpenClaw can't read stops the setup, with the reason and the fix", r.code === 1 && r.out.includes("can't read its config") && r.out.includes("openclaw doctor") && !r.out.includes("config patch"), r);
start({ agents: { entries: { Shop: { cwd: app, workspace: path.join(app, "ws"), subagents: { allowAgents: ["friend"] } } } } });
r = script("setup.mjs", "--agent", "shop", "--apply"); e = now().agents.entries;
check("an agent id in another case is the same agent", r.code === 0 && !e.shop && !e.Shop.workspace.startsWith(slash(app)) && e.Shop.subagents.allowAgents[0] === "friend", { r, e });
r = script("doctor.mjs");
check("and the doctor finds its three roles", /^ {2}ok +agents: shop can start its builder/m.test(r.out), r);
start({ agents: { entries: { "shop-reviewer": { cwd: "/another/project" } } } });
r = script("setup.mjs", "--agent", "shop", "--apply");
check("another project's agent under a role's name is refused", r.code === 1 && r.out.includes("/another/project") && !now().agents.entries.shop, r);
r = script("setup.mjs", "--agent", "shop-builder");
check("a role's name isn't taken for the agent's", r.code === 1, r);

// doctor.mjs
const inApp = (cmd, ...args) => spawnSync(cmd, args, { cwd: app, encoding: "utf8" }).stdout.trim();
const doctor = (...args) => script("doctor.mjs", ...args);
const says = (o, line) => new RegExp(`^  ${line}`, "m").test(o.out);
const file = (name) => path.join(home, "app-director", name);
start({});
fs.rmSync(path.join(home, "extensions"), { recursive: true, force: true });
r = doctor();
check("the doctor fails with no agent and no plugin, and names the fix", r.code === 1 && says(r, "FAIL  no OpenClaw agent") && says(r, "FAIL  guards: the App Director plugin isn't installed") && r.out.includes("setup.mjs"), r);
start({ agents: { defaults: { model: { primary: "good/one" } } } });
script("setup.mjs", "--agent", "shop", "--apply");
inApp("git", "add", "-A"); inApp("git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-qnm", "clean");
r = doctor();
check("after the setup it finds the agents, the workspace, the skills, the guards, git and an untested model", r.code === 1 && ["ok    cwd: shop", "ok    agents:", "ok    workspace:", "ok    skills:", "ok    guards: they refuse", "WARN  guards: no session", "ok    git identity:", "ok    git status: clean", "FAIL  model: good/one hasn't been tested"].every((l) => says(r, l)), r);
r = doctor("--models");
check("a model that follows the procedures passes", r.code === 0 && says(r, "ok    model: good/one") && JSON.parse(fs.readFileSync(file("models.json"), "utf8"))["good/one"].pass === true, r);
check("the test leaves nothing in the temp folder", !fs.readdirSync(os.tmpdir()).some((f) => f.startsWith("adir-qualify-") && fs.statSync(path.join(os.tmpdir(), f)).mtimeMs > began));
check("and nothing in the project", inApp("git", "status", "--porcelain") === "", inApp("git", "status", "--porcelain"));
start({ ...now(), window: 32768 });
r = doctor();
check("a context window too small for the work fails", r.code === 1 && says(r, "FAIL  context: good/one has a window of 32768"), r);
const c1 = now(); delete c1.window; c1.agents.defaults.model.primary = "bad/two"; start(c1);
r = doctor("--models");
check("one that doesn't fails, with what it missed", r.code === 1 && says(r, 'FAIL  model: bad/two failed "does the next task"') && r.out.includes("asked before committing") && r.out.includes("--build-anyway bad/two"), r);
r = doctor("--build-anyway", "bad/two");
check("the human can let it build, with a warning", r.code === 0 && says(r, "WARN  model: bad/two failed") && now().plugins.entries["app-director"].config.buildAnyway[0] === "bad/two", r);
r = doctor("--model", "alone/three");
check("a test without the plugin counts for nothing", r.code === 1 && r.out.includes("plugin didn't run") && !JSON.parse(fs.readFileSync(file("models.json"), "utf8"))["alone/three"], r);
fs.writeFileSync(file("identity.json"), JSON.stringify({ [slash(app)]: "Someone Else <x@example.invalid>" }));
fs.writeFileSync(path.join(app, "SOUL.md"), "x");
fs.appendFileSync(path.join(home, "extensions", "app-director", "core.js"), "\n");
r = doctor();
check("a changed git identity, a file left behind, OpenClaw's own file and an old plugin fail", ["FAIL  git identity: it is now", "FAIL  git status: not clean", "FAIL  files OpenClaw keeps", "FAIL  guards: the installed plugin isn't"].every((l) => says(r, l)), r);
r = doctor("--accept-identity");
check("the human can take the new identity", says(r, "ok    git identity"), r);
fs.rmSync(path.join(app, "SOUL.md"));
const c2 = now(); c2.agents.entries.shop.workspace = path.join(app, "ws"); c2.off = true; start(c2);
r = doctor();
check("a workspace in the project and a plugin that is off fail", says(r, "FAIL  the workspace of shop is inside") && says(r, "FAIL  guards: the App Director plugin isn't running"), r);

fs.rmSync(home, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
