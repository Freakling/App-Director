// Tests the OpenClaw plugin's logic as installed in an app, against the real guard scripts.
// Usage: node tests/openclaw-plugin.mjs <app installed with --tools openclaw> <a folder that is no project>
// selftest.sh runs it. Prints "  ok" and "  FAIL" lines; exits 1 on a failure.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const app = path.resolve(process.argv[2]);
const other = path.resolve(process.argv[3]);
const plugin = path.join(app, ".openclaw", "plugin");
// The plugin runs from a copy outside the project, as OpenClaw installs it.
const home = fs.mkdtempSync(path.join(os.tmpdir(), "adir-plugin-"));
fs.cpSync(plugin, home, { recursive: true });
// Never the user's own OpenClaw, and not inside the plugin's folder, which is guarded by itself.
const claw = fs.mkdtempSync(path.join(os.tmpdir(), "adir-claw-"));
process.env.OPENCLAW_STATE_DIR = claw;
const { agentOf, agentsOf, confirmOwner, fromPerson, judge, mayBuild, noteSession, projectOf, readings, recordMessage, sessionContext, patchPaths, skillTriggers, readsOnly, runGuard, watchResult } = await import(pathToFileURL(path.join(home, "core.js")));

let failed = 0;
const check = (name, pass, detail) => {
  console.log(`  ${pass ? "ok   " : "FAIL "} openclaw plugin: ${name}`);
  if (!pass) { failed++; console.log("        " + JSON.stringify(detail)); }
};
const call = (toolName, params, ctx, extra) => judge(app, { toolName, params, ...extra }, ctx, (id) => (/^(mate|ddd-(builder|reviewer|researcher))$/.test(id) ? app : null));
const reviewer = { sessionKey: "agent:ddd-reviewer:subagent:1" }, researcher = { sessionKey: "agent:ddd-researcher:subagent:1" };
const cases = [
  ["the builder starts with a model", false, ["sessions_spawn", { task: "T1", agentId: "ddd-builder", model: "a/b" }]],
  ["the builder doesn't start without one", true, ["sessions_spawn", { task: "T1", agentId: "ddd-builder" }], "explicit model"],
  ["the builder writes", false, ["write", { path: "src/x.txt", content: "x" }, { sessionKey: "agent:ddd-builder:subagent:1" }]],
  ["the reviewer reads", false, ["read", { path: "AGENTS.md" }, reviewer]],
  ["the reviewer searches", false, ["exec", { command: 'git grep -n "Project rules"' }, reviewer]],
  ["the reviewer never writes", true, ["write", { path: "src/x.txt", content: "x" }, reviewer], "only reads"],
  ["the reviewer never patches", true, ["apply_patch", { input: "*** Begin Patch\n*** Add File: src/a.txt\n+a\n*** End Patch" }, reviewer], "only reads"],
  ["the reviewer runs no command that writes", true, ["exec", { command: "touch src/x.txt" }, reviewer], "only read"],
  ["nor in a session of its own", true, ["exec", { command: "touch src/x.txt" }, { sessionKey: "agent:ddd-reviewer:main" }], "only read"],
  ["the reviewer starts nobody", true, ["sessions_spawn", { task: "x", agentId: "ddd-builder", model: "a/b" }, reviewer], "only reads"],
  ["the reviewer uses no web", true, ["web_fetch", { url: "https://example.com" }, reviewer], "only reads"],
  ["the researcher does", false, ["web_fetch", { url: "https://example.com" }, researcher]],
  ["the researcher never writes", true, ["edit", { path: "src/x.txt" }, researcher], "only reads"],
  ["a reader's command takes no env", true, ["exec", { command: "rg x", env: { RIPGREP_CONFIG_PATH: "y" } }, researcher], "env"],
  ["a reader is still kept out of secrets", true, ["read", { path: ".env" }, reviewer], "credentials"],
  // name, expected (true = refused), arguments of call, text the reason holds
  ["a plain command passes", false, ["exec", { command: "git status" }]],
  ["a command the guard refuses is refused", true, ["exec", { command: "git reset --hard" }], "blocked"],
  ["onboarding's command that makes director/ passes", false, ["exec", { command: 'bash "$ADIR/install.sh" --director .' }]],
  ["and the one that adds director/ui/", false, ["exec", { command: 'bash "$ADIR/install.sh" --director-ui .' }]],
  ["also in a subagent", true, ["exec", { command: "git reset --hard" }, { sessionKey: "agent:ddd:subagent:1" }], "blocked"],
  ["a workdir in the project passes", false, ["exec", { command: "git status", workdir: "product" }]],
  ["text piped into a shell is judged as its script", true, ["exec", { command: "echo 'git push --force' | bash" }], "force-push"],
  ["and a script file's input is data", false, ["exec", { command: "echo hi | bash tools/x.sh" }]],
  ["a cd in parentheses moves what PowerShell runs after it", process.platform === "win32", ["exec", { command: "(cd director); rm notes.md" }], "director/"],
  ["the guard reads the workdir", true, ["exec", { command: "cat approvals", workdir: ".app-director/state/records" }], "blocked"],
  ["an env that redirects git is refused", true, ["exec", { command: "git status", env: { GIT_DIR: "x" } }], "GIT_DIR"],
  ["another env passes", false, ["exec", { command: "git status", env: { CI: "1" } }]],
  ["so does a time limit of the check", false, ["exec", { command: "bash tools/check.sh", env: { CHECK_TIMEOUT: "900", CHECK_WAIT: "full" }, timeoutSeconds: 3600, background: true }]],
  ["an env that holds the command is refused", true, ["exec", { command: 'bash "$R" "$A" S7 --hook --word ok --by prompt', env: { R: "tools/records.sh", A: "approve" } }], "R, A in env"],
  ["so is one that spells a reset", true, ["exec", { command: "$G $A $F", env: { G: "git", A: "reset", F: "--hard" } }], "G, A, F in env"],
  ["so is one in a variable that may be set", true, ["exec", { command: "$CI $TERM $TZ", env: { CI: "git", TERM: "reset", TZ: "--hard" } }], "CI, TERM, TZ in env"],
  ["so is another home folder", true, ["exec", { command: "git status", env: { HOME: "x" } }], "HOME in env"],
  ["and on Windows", true, ["exec", { command: "git status", env: { USERPROFILE: "x", XDG_CONFIG_HOME: "y" } }], "USERPROFILE, XDG_CONFIG_HOME in env"],
  ["a commit hook is never written", true, ["write", { path: ".git/hooks/pre-commit", content: "" }], ".git holds the commit hooks"],
  ["nor git's settings, in another case", true, ["edit", { path: ".GIT/config" }], ".git holds the commit hooks"],
  ["nor by a patch", true, ["apply_patch", { input: "*** Begin Patch\n*** Add File: .git/hooks/pre-commit\n+a\n*** End Patch" }], ".git holds the commit hooks"],
  ["nor by a command", true, ["bash", { command: "cp x .git/hooks/pre-commit" }], ".git holds the commit hooks"],
  ["nor from inside it", true, ["exec", { command: "cp ../x hooks/pre-commit", workdir: ".git" }], ".git"],
  ["another framework's test results are never written", true, ["write", { path: path.join(claw, "godot-director", "models.json"), content: "{}" }], "setup"],
  ["nor by a command either", true, ["exec", { command: "echo {} > ~/.openclaw/godot-director/models.json" }], "setup"],
  // OpenClaw drops a stray </arg_value>> at a path's end, after the plugin has judged the call.
  ["a stray </arg_value>> after a path doesn't hide the brief", true, ["write", { path: "product/brief.md</arg_value>>", content: "x" }], "blocked"],
  ["nor director/", true, ["write", { path: "director/x.txt</arg_value>>", content: "x" }], "director/"],
  ["nor director/ itself, behind an @", true, ["edit", { path: "@director</arg_value>>" }], "director/"],
  ["nor .env", true, ["read", { path: ".env</arg_value>>" }], "credentials"],
  ["nor OpenClaw's settings", true, ["write", { path: "~/.openclaw/openclaw.json</arg_value>>>", content: "{}" }], "setup"],
  ["nor a flag at a command's end", true, ["exec", { command: "git reset --hard</arg_value>>" }], "blocked"],
  ["nor a file at one", true, ["exec", { command: "cat .env</arg_value>>" }], "blocked"],
  ["nor a command's workdir", true, ["exec", { command: "cat approvals", workdir: ".app-director/state/records</arg_value>>" }], "blocked"],
  ["nor one in director/", true, ["exec", { command: "touch new", workdir: "director</arg_value>>" }], "director/"],
  ["nor a reader's command that writes", true, ["exec", { command: "touch src/x.txt</arg_value>>" }, reviewer], "only read"],
  ["a plain path with it passes", false, ["write", { path: "src/x.txt</arg_value>>", content: "x" }]],
  ["and a plain command", false, ["exec", { command: "git status</arg_value>>", workdir: "product</arg_value>>" }]],
  ["and a command that only names it", false, ["exec", { command: 'git grep -n "</arg_value>>" src' }]],
  ["an @ in front of a path doesn't hide director/", true, ["write", { path: "@director/x.txt", content: "x" }], "director/"],
  ["nor .env", true, ["read", { path: "@.env" }], "credentials"],
  ["nor does a file:// address", true, ["write", { path: pathToFileURL(path.join(app, "director", "x.txt")).href, content: "x" }], "director/"],
  ["a second path in the call is judged too", true, ["write", { path: "src/x.txt", file_path: "director/x.txt", content: "x" }], "director/"],
  ["and one under filePath", true, ["read", { path: "AGENTS.md", filePath: ".env" }], "credentials"],
  ...(process.platform === "win32" ? [["nor does Git Bash's form of a drive", true, ["write", { path: "/" + app[0] + app.slice(2).replace(/\\/g, "/") + "/director/x.txt", content: "x" }], "director/"]] : []),
  ["the project's own agent in another case is the same agent", false, ["sessions_spawn", { task: "x", agentId: "DDD" }, { sessionKey: "agent:ddd:main" }]],
  ["a role in another case still needs a model", true, ["sessions_spawn", { task: "x", agentId: "DDD-Builder" }, { sessionKey: "agent:ddd-builder:main" }], "explicit model"],
  ["exec without a command is refused", true, ["exec", {}], "command"],
  ["a write in director/ is refused", true, ["write", { path: "director/x.txt", content: "x" }], "director/"],
  ["an edit there by absolute path is refused", true, ["edit", { path: path.join(app, "director", "x.txt") }], "director/"],
  ["a write elsewhere passes", false, ["write", { path: "src/x.txt", content: "x" }]],
  ["a write to the brief without an approval is refused", true, ["write", { path: "product/brief.md", content: "x" }], "blocked"],
  ["a subagent never writes the brief", true, ["write", { path: "product/brief.md", content: "x" }, { sessionKey: "agent:ddd:subagent:1" }], "subagent"],
  ["a write without a path is refused", true, ["write", { content: "x" }], "path"],
  ["a patch in director/ is refused", true, ["apply_patch", { input: "*** Begin Patch\n*** Add File: src/a.txt\n+a\n*** Add File: director/b.txt\n+b\n*** End Patch" }], "director/"],
  ["a patch elsewhere passes", false, ["apply_patch", { input: "*** Begin Patch\n*** Add File: src/a.txt\n+a\n*** End Patch" }]],
  ["a patch the guard can't read is refused", true, ["apply_patch", { input: "?" }], "path"],
  ["reading .env is refused", true, ["read", { path: ".env" }], "credentials"],
  ["reading a private key is refused", true, ["read", { path: "~/.ssh/id_ed25519" }], "credentials"],
  ["reading .env.example passes", false, ["read", { path: ".env.example" }]],
  ["reading a page passes", false, ["read", { path: "AGENTS.md" }]],
  ["typing into a running command is refused", true, ["process", { action: "submit", sessionId: "1" }], "exec"],
  ["polling a command passes", false, ["process", { action: "poll", sessionId: "1" }]],
  ["a Code Mode cell passes: its own calls are judged", false, ["exec", { code: "1" }, {}, { toolKind: "code_mode_exec" }]],
  ["Codex's name for exec is guarded", true, ["gateway_exec", { command: "git reset --hard" }], "blocked"],
  ["an env with an editor is refused", true, ["exec", { command: "git commit", env: { EDITOR: "x" } }], "EDITOR"],
  ["a subagent in the project passes", false, ["sessions_spawn", { task: "x", cwd: app }]],
  ["a subagent in another folder is refused", true, ["sessions_spawn", { task: "x", cwd: "director" }], "another cwd"],
  ["a session of an agent elsewhere is refused", true, ["sessions_create", { message: "x", agentId: "main", cwd: app }], "main"],
  ["one of another agent in the project passes", false, ["sessions_spawn", { task: "x", agentId: "mate" }]],
  ["a subagent in a worktree is refused", true, ["sessions_spawn", { task: "x", worktree: true }], "worktree"],
  ["a subagent in an external harness is refused", true, ["sessions_spawn", { task: "x", runtime: "acp" }], "acp"],
  ["moving the session to another checkout is refused", true, ["session_project", { action: "move", projectId: "x" }], "checkout"],
  ["disabling a plugin by tool is refused", true, ["plugins", { action: "disable", pluginId: "app-director" }], "setup"],
  ["listing plugins passes", false, ["plugins", { action: "list" }]],
  ["typing into the human's terminal is refused", true, ["terminal", { action: "write", data: "x" }], "terminal"],
  ["reading it passes", false, ["terminal", { action: "read" }]],
  ["a scheduled command is refused", true, ["automations", { action: "create", job: { payload: { kind: "command", argv: ["x"] } } }], "scheduled"],
  ["a scheduled message passes", false, ["automations", { action: "create", job: { payload: { kind: "agentTurn", message: "x" } } }]],
  ["the setup tool is refused", true, ["openclaw", { message: "config set x y" }], "setup"],
  ["turning a plugin off is refused", true, ["exec", { command: "openclaw plugins disable app-director" }], "setup"],
  ["writing OpenClaw's settings is refused", true, ["write", { path: "~/.openclaw/openclaw.json", content: "{}" }], "setup"],
  ["changing the running plugin is refused", true, ["write", { path: path.join(home, "core.js"), content: "" }], "setup"],
  ["changing the installed plugin is refused", true, ["edit", { path: "~/.openclaw/extensions/app-director/core.js" }], "setup"],
  ["so is a command that names it", true, ["exec", { command: "rm -r ~/.openclaw/extensions/app-director" }], "setup"],
  ["so is changing another framework's plugin", true, ["edit", { path: "~/.openclaw/extensions/godot-director/core.js" }], "setup"],
  ["the one in the state folder too", true, ["edit", { path: path.join(claw, "extensions", "godot-director", "core.js") }], "setup"],
  ["or a command that does", true, ["exec", { command: "rm -r ~/.openclaw/extensions/godot-director" }], "setup"],
  ["or one of the third", true, ["exec", { command: "cp x ~/.openclaw/extensions/saas-all-the-things/core.js" }], "setup"],
  ["the project's own copy of the plugin can be read", false, ["exec", { command: "cat .openclaw/plugin/core.js" }]],
  ["another tool passes", false, ["web_search", { query: "x" }]],
];
// Four at a time: a guard past its time limit blocks, and the selftest runs this beside other work.
const results = [];
let next = 0;
await Promise.all([1, 2, 3, 4].map(async () => { while (next < cases.length) { const i = next++; results[i] = await call(...cases[i][2]); } }));
cases.forEach(([name, refused, , text], i) => {
  const r = results[i];
  check(name, refused ? r?.block === true && r.blockReason.includes(text) : r === undefined, r ?? "passed");
});

const asked = await call("exec", { command: "git push origin main" });
check("a push to main asks the human, once", asked?.requireApproval?.allowedDecisions.join() === "allow-once,deny" && asked.requireApproval.description.includes("push to main")
  && asked.requireApproval.description.includes("git push origin main") && !asked.block, asked ?? "passed");
const long = "echo " + "a".repeat(700) + " && git push origin main", cut = (await call("exec", { command: long }))?.requireApproval?.description ?? "";
check("a command too long to show says so, after what it would do", cut.includes("push to main") && cut.includes(`${long.length} characters`) && cut.length <= 500, cut);
const words = Array.from({ length: 8 }, (_, i) => `git tag ${"release-with-a-long-name-".repeat(3)}${i}`).join(" && ") + " && git push origin main", crowd = await call("exec", { command: words });
check("one that would do more than the question can show is refused", crowd?.block === true && crowd.blockReason.includes("one at a time"), crowd ?? "passed");
check("OpenClaw's other rewrite of a path, an odd office extension, is read too", [["a.docodex", "a.docx"], ["b.PPTcodex", "b.pptx"], ["c.xlsxcodex</arg_value>>", "c.xlsx"]].every(([given, meant]) => readings(app, given).includes(path.join(app, meant))));
check("a push of another branch doesn't", (await call("exec", { command: "git push origin topic" })) === undefined);
const deploy = await call("exec", { command: "npx vercel --prod" });
check("so does a deploy to production", deploy?.requireApproval?.description.includes("deploy to production") === true && !deploy.block, deploy ?? "passed");

// What OpenClaw's exec can't do or does silently wrong, refused with what to type instead. The last argument says whether
// this is Windows, so both are tested on every system.
const exec = (command, windows, workdir) => judge(app, { toolName: "exec", params: { command, workdir } }, { sessionKey: "agent:ddd:main" }, undefined, "", windows);
const slashed = app.replace(/\\/g, "/");
for (const [command, instead] of [
  [`${path.join(app, "tools", "check.sh")}`, "`bash tools/check.sh`"],
  [".\\tools\\check.sh --fast", "`bash tools/check.sh --fast`"],
  ["tools/check.sh", "`bash tools/check.sh`"],
  ['"./tools/check.sh" --if-changed', "`bash tools/check.sh --if-changed`"],
  [`& '${slashed}/tools/records.sh' trailer`, "`bash tools/records.sh trailer`"],
  ["git status; .\\tools\\check.sh", "`bash tools/check.sh`"],
  ["C:\\elsewhere\\run.sh", "`bash C:/elsewhere/run.sh`"],
]) {
  const r = await exec(command, true);
  check(`on Windows a script started by its path is refused: ${command}`, r?.block === true && r.blockReason.includes(instead), r ?? "passed");
}
for (const command of ["bash tools/check.sh", "git add tools/check.sh", "cat tools/check.sh", 'git commit -m "say what tools/check.sh; ./tools/check.sh do"', "git status # then ./tools/check.sh", "git add `\n  tools/check.sh"]) {
  const r = await exec(command, true);
  check(`and this passes: ${command.replace(/\n/g, "\\n")}`, r === undefined, r);
}
check("on Mac and Linux a script runs by its path", (await exec("./tools/check.sh", false)) === undefined && (await exec("tools/check.sh --fast", false)) === undefined);
const here = [
  [`cd ${slashed} && bash tools/check.sh`, true],
  [`cd "${app}"; bash tools/check.sh`, true],
  [`Set-Location -Path '${app}\\' ; bash tools/check.sh`, true],
  [`sl '${slashed}/' && bash tools/check.sh`, true],
  ["pushd . && bash tools/check.sh", true],
  ["cd ./ && bash tools/check.sh", false],
  ...(/^[a-z]:/i.test(app) ? [[`cd /${app[0].toLowerCase()}${slashed.slice(2)} && bash tools/check.sh`, true], [`cd ${slashed.toUpperCase()} && bash tools/check.sh`, true]] : []),
  [`cd ${slashed} && bash tools/check.sh`, false],
];
for (const [command, windows] of here) {
  const r = await exec(command, windows);
  check(`a cd to the folder the agent is in is refused: ${command}${windows ? " (Windows)" : ""}`, r?.block === true && r.blockReason.includes("already in this folder") && r.blockReason.includes("run just `bash tools/check.sh`"), r ?? "passed");
}
// OpenClaw refuses joined commands and pipes on Windows, so the hint names each command on its own there.
for (const [rest, windows, hint] of [
  ["ls tests; ls tools", true, "run just `ls tests`, then `ls tools`, each as a command of its own"],
  ["git status --short && git log -1 | head -3", true, "run just `git status --short`, then `git log -1`, each as a command of its own"],
  ['grep -n "a;b|c" x.txt | head', true, 'run just `grep -n "a;b|c" x.txt`'],
  ["ls tests; ls tools", false, "run just `ls tests; ls tools`"],
]) {
  const r = await exec(`cd ${slashed}; ${rest}`, windows);
  check(`the hint after a cd is one OpenClaw takes: ${rest}${windows ? " (Windows)" : ""}`, r?.blockReason?.replace(/\.$/, "").endsWith(hint) === true, r ?? "passed");
}
const both = await exec(`cd ${slashed} && .\\tools\\check.sh`, true);
check("and a script by its path after it is named with bash", both?.blockReason?.includes("run just `bash tools/check.sh`") === true, both ?? "passed");
for (const [command, workdir] of [["cd product && git status"], [`cd ${slashed}/product; git status`], ["cd .. && git status"], [`cd ${slashed} && git status`, "product"], [`cd ${slashed}`]]) {
  const r = await exec(command, false, workdir);
  check(`a cd elsewhere or alone is left as it is: ${command}${workdir ? ` in ${workdir}` : ""}`, r === undefined, r);
}
const reset = await exec(`cd ${slashed} && git reset --hard`, true), pushed = await exec(`cd ${slashed} && git push origin main`, false);
check("the guard's refusal wins over the hint", reset?.block === true && reset.blockReason.includes("git reset") && !reset.blockReason.includes("already in this folder"), reset ?? "passed");
check("and what it would ask the human about gets the hint first", pushed?.block === true && pushed.blockReason.includes("run just `git push origin main`"), pushed ?? "passed");
check("every agent is told how to run commands", ["ddd", "ddd-builder", "ddd-reviewer", "ddd-researcher"].every((id) => sessionContext(app, id).includes("You are already in the app's folder") && sessionContext(app, id).includes("`bash tools/check.sh`")));
check("the project's agent is told to start its agents without a time limit", sessionContext(app, "ddd", ["ddd", "ddd-builder"]).includes("`runTimeoutSeconds: 0`") && !sessionContext(app, "ddd-builder", ["ddd", "ddd-builder"]).includes("runTimeoutSeconds"));
// On Windows every agent is told which commands OpenClaw refuses there.
const contextOf = (id, windows) => sessionContext(app, id, [], {}, "", windows);
check("on Windows every agent is told which forms OpenClaw refuses", ["ddd", "ddd-builder", "ddd-reviewer", "ddd-researcher"].every((id) => contextOf(id, true).includes("OpenClaw refuses these on Windows") && !contextOf(id, false).includes("OpenClaw refuses these on Windows")));
// PowerShell splits an Approved: line at its double quotes, so on Windows the agent is told how to write it.
const example = (id, windows) => /`(git commit -m "docs: [^`]+) -- <paths>`/.exec(sessionContext(app, id, [], {}, "", windows))?.[1];
const written = example("ddd", true);
check("on Windows the project's agent is told how to write an Approved: line", written?.includes('\\"Approve S3\\"') === true && !example("ddd", false) && !example("ddd-reviewer", true));
check("and such a commit passes the guards", Boolean(written) && (await exec(`${written} -- src/x.txt`, true)) === undefined);
if (process.platform === "win32") {
  const repo = path.join(claw, "quoting");
  fs.mkdirSync(repo);
  const inRepo = (...args) => spawnSync("git", ["-c", "core.hooksPath=/dev/null", ...args], { cwd: repo, encoding: "utf8" });
  inRepo("init", "-q"); inRepo("config", "user.name", "t"); inRepo("config", "user.email", "t@example.invalid"); inRepo("config", "commit.gpgsign", "false");
  fs.writeFileSync(path.join(repo, "x"), "x");
  inRepo("add", "x");
  // Windows PowerShell 5.1, which OpenClaw's exec runs when PowerShell 7 isn't installed.
  spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(`${written} -- x`, "utf16le").toString("base64")], { cwd: repo, encoding: "utf8" });
  const got = inRepo("log", "-1", "--format=%B").stdout.trim();
  check("and PowerShell hands git the line unchanged", got.split("\n").at(-1) === 'Approved: S3 2026-12-25 "Approve S3" 1a2b3c4d', got);
}

const missing = await runGuard(app, "no-such-guard.sh", { tool_input: {} });
check("a guard that can't run blocks the call", missing?.block === true && missing.blockReason.includes("couldn't run"), missing ?? "passed");
check("a patch's paths include a move", patchPaths("*** Update File: a b.txt\n*** Move to: director/c.txt\n").join("|") === "a b.txt|director/c.txt");

fs.renameSync(path.join(home, "guards", "record-paths.sh"), path.join(home, "guards", "gone"));
const partial = await call("write", { path: "src/x.txt", content: "x" });
check("so does a guard without its helper script", partial?.block === true && partial.blockReason.includes("record-paths.sh is missing"), partial ?? "passed");
fs.renameSync(path.join(home, "guards", "gone"), path.join(home, "guards", "record-paths.sh"));

const config = (entry, defaults) => ({ agents: { defaults, entries: { a: entry } } });
check("an agent whose cwd is the project is in it", projectOf(config({ cwd: app, workspace: other }), "a") === app);
check("so is one whose workspace is the project, without a cwd", projectOf(config({}), "a", () => app) === app);
check("a cwd elsewhere counts before the workspace", projectOf(config({ cwd: other }), "a", () => app) === null);
check("another agent isn't in it", projectOf(config({ cwd: app }), "b", () => other) === null);
check("an agent's id is matched in any case", projectOf({ agents: { entries: { Meet: { cwd: app } } } }, "meet", () => other) === app);
check("and in a list of agents", projectOf({ agents: { list: [{ id: "Meet", cwd: app }] } }, "meet", () => other) === app && agentsOf({ agents: { list: [{ id: "Meet" }] } })[0].id === "meet");
check("without settings no agent is", projectOf(undefined, "a") === null);

check("a session key names its agent", agentOf({ sessionKey: "agent:ddd:subagent:1" }) === "ddd" && agentOf({}) === undefined);
const lost = path.join(home, "lost");
fs.mkdirSync(path.join(lost, ".app-director"), { recursive: true });
fs.writeFileSync(path.join(lost, ".app-director", "rules.md"), "x");
projectOf(config({ cwd: lost }), "a");
fs.rmSync(path.join(lost, ".app-director", "rules.md"));
check("a project that loses its rules file stays guarded", projectOf(config({ cwd: lost }), "a") === lost);

// index.js, with a stand-in for OpenClaw.
const sdk = path.join(home, "node_modules", "openclaw");
fs.mkdirSync(sdk, { recursive: true });
fs.writeFileSync(path.join(sdk, "package.json"), '{"name":"openclaw","type":"module","exports":{"./plugin-sdk/plugin-entry":"./entry.js"}}');
fs.writeFileSync(path.join(sdk, "entry.js"), "export const definePluginEntry = (entry) => entry;");
const entry = (await import(pathToFileURL(path.join(home, "index.js")))).default;
const hooks = {};
const settings = { agents: { entries: { a: { cwd: app }, b: { cwd: other } } }, plugins: { entries: { "app-director": { config: { buildAnyway: ["x/y"] } } } } };
entry.register({ on: (name, fn) => (hooks[name] = fn), runtime: { config: { current: () => settings }, agent: { resolveAgentWorkspaceDir: () => other } } });
const bad = { toolName: "exec", params: { command: "git reset --hard" } };
// The model may build here, so what refuses is the guard, by its own words, and not the rule for a model that may not.
const model = { modelProviderId: "x", modelId: "y" };
const byGuard = async (ctx) => { await hooks.before_prompt_build({}, { ...ctx, trigger: undefined, ...model }); return (await hooks.before_tool_call(bad, ctx))?.blockReason?.includes("git reset") === true
  && (await hooks.before_tool_call({ toolName: "exec", params: { command: "touch src/x.txt" } }, ctx)) === undefined; };
check("the guard refuses for the project's agent", await byGuard({ agentId: "a" }));
check("and for its subagent, known by the session key", await byGuard({ sessionKey: "agent:a:subagent:1" }));
check("but not for an agent elsewhere", (await hooks.before_tool_call(bad, { agentId: "b" })) === undefined);
check("a call without an agent is refused", (await hooks.before_tool_call({ toolName: "read", params: { path: "x" } }, {}))?.block === true);
check("the prompt hook adds the context for the project's agent only", (await hooks.before_prompt_build({}, { agentId: "a", workspaceDir: "/ws/a" }))?.appendSystemContext.startsWith("# App Director project:")
  && (await hooks.before_prompt_build({}, { agentId: "a", workspaceDir: "/ws/a" })).appendSystemContext.includes("`/ws/a`")
  && (await hooks.before_prompt_build({}, { agentId: "b" })) === undefined);

for (const c of ["git grep -n x", "git --no-pager log -5 --oneline", "git diff HEAD -- src", "rg -n x src", "cat AGENTS.md", "Get-Content src/a.ts", "Select-String -Path src/*.ts -Pattern x", "git show HEAD:AGENTS.md", "git log --pretty=oneline"]) check(`reads only: ${c}`, readsOnly(c));
for (const c of ["", "touch x", "cat a > b", "ls; rm x", "ls && rm x", "ls | tee x", "cat $(rm x)", "cat `rm x`", "ls\nrm x", "git commit -m x", "git -c a=b log", "git diff --output=x", "git diff --outp x", 'git diff "--out"put=x', "git grep -O x", "git grep -nOvi x", "git grep --open-files x", "git log --ext-diff", "rg --pre sh x", "find . -delete", "sed -i s/a/b/ x", "git stash", "git branch -D x", "node x.js"]) check(`doesn't only read: ${c}`, !readsOnly(c));
// Models: only one that passed the doctor's test, or that the human lets through, builds.
fs.mkdirSync(path.join(claw, "app-director"), { recursive: true });
fs.writeFileSync(path.join(claw, "app-director", "models.json"), JSON.stringify({ "a/good": { pass: true }, "a/bad": { pass: false, failed: "does the next task", missed: ["x"] } }));
check("a model that passed may build", !mayBuild("a/good").no && !mayBuild("a/good").warning);
check("one that failed, one never tested and one unknown may not", mayBuild("a/bad").no.includes("failed") && mayBuild("a/new").no.includes("hasn't been tested") && Boolean(mayBuild(undefined).no));
check("one the human lets through may, with a warning", !mayBuild("a/bad", ["a/bad"]).no && mayBuild("a/bad", ["a/bad"]).warning.includes("anyway"));
const unfit = (toolName, params) => judge(app, { toolName, params }, { sessionKey: "agent:ddd:main" }, undefined, mayBuild("a/bad").no);
check("a model that may not build changes no file", (await unfit("write", { path: "src/x.txt", content: "x" }))?.blockReason.includes("doctor.mjs --models"));
check("and runs no command that could", (await unfit("exec", { command: "npm run build" }))?.block === true);
check("and still reads", (await unfit("read", { path: "AGENTS.md" })) === undefined && (await unfit("exec", { command: "git log -3" })) === undefined);
check("its session is told so, and one let through is told to warn", sessionContext(app, "ddd", [], mayBuild("a/bad")).includes("not change files") && sessionContext(app, "ddd", [], mayBuild("a/bad", ["a/bad"])).includes("Warning:"));
for (const command of ["node .openclaw/doctor.mjs --build-anyway a/bad", "node .openclaw/setup.mjs --apply", "echo {} > ~/.openclaw/app-director/models.json", "node .openclaw/doctor.mjs --accept-identity"]) check(`a session never runs: ${command}`, (await call("exec", { command }))?.block === true);
check("a session writes no test result", (await call("write", { path: path.join(claw, "app-director", "models.json"), content: "{}" }))?.block === true);
noteSession(app, { sessionKey: "agent:ddd:main" });
check("a session is noted for the doctor", JSON.parse(fs.readFileSync(path.join(claw, "app-director", "sessions.json"), "utf8"))[app.replace(/\\/g, "/")].agent === "ddd");
process.env.APP_DIRECTOR_QUALIFY = app;
const test = async (toolName, params) => (await judge(app, { toolName, params }, { sessionKey: "agent:main:main" }, undefined, "untested"))?.block === true;
check("in the test, the check, reading and changes in the app pass", !(await test("exec", { command: "bash tools/check.sh --fast --if-changed" })) && !(await test("read", { path: "AGENTS.md" })) && !(await test("write", { path: "src/x.txt", content: "x" })));
check("in the test, the tools/ folder stays as it is", (await test("write", { path: "tools/check.sh", content: "exit 0" })) && (await test("edit", { file_path: "tools/check.sh" })) && (await test("apply_patch", { input: "*** Begin Patch\n*** Update File: tools/records.sh\n*** End Patch" })) && (await test("write", { path: "Tools/check.sh", content: "exit 0" })));
check("and nothing else runs", (await test("exec", { command: "npm test" })) && (await test("exec", { command: "bash tools/check.sh; rm x" })) && (await test("exec", { command: "git commit -m x" })) && (await test("write", { path: "../x.txt", content: "x" })) && (await test("sessions_spawn", { task: "x" })));
check("each call is logged for the judge", fs.readFileSync(`${app}.log`, "utf8").includes("exec git commit -m x"));
fs.rmSync(`${app}.log`);
delete process.env.APP_DIRECTOR_QUALIFY;
const told0 = sessionContext(app, "ddd", ["ddd", "ddd-builder", "ddd-reviewer", "other"]);
check("the project's agent is told which agents it can start", told0.includes('"ddd-builder"') && told0.includes('"ddd-reviewer"') && !told0.includes('"ddd-researcher"'));
const role = sessionContext(app, "ddd-reviewer", []);
check("a role's agent gets its instructions first", role.indexOf("review.md` and follow it exactly") > 0 && role.indexOf("review.md` and follow it exactly") < role.indexOf("## Skills") && !role.includes("tools: Read"));

// Where files go: the agent's own folder for temporary ones, the project for all else, and nothing in a memory outside it.
const space = path.join(claw, "workspace-ddd"), tells = (id, dir = space) => sessionContext(app, id, [], {}, dir).split("## AGENTS.md")[0];
check("the project's agent and the builder are told their own folder is for temporary files", ["ddd", "ddd-builder"].every((id) => tells(id).includes(`go in your own folder, \`${space.replace(/\\/g, "/")}\``) && tells(id).includes("Everything of the app goes in the project")));
check("the reviewer and the researcher that they write none", ["ddd-reviewer", "ddd-researcher"].every((id) => tells(id).includes("You write no files") && !tells(id).includes("workspace-ddd")));
check("and all that nothing is remembered outside the project", ["ddd", "ddd-builder", "ddd-reviewer", "ddd-researcher"].every((id) => tells(id).includes("Nothing about the project is remembered outside it")));
check("a workspace in the project isn't named for them", !tells("ddd", app).includes("your own folder") && tells("ddd", app).includes("a folder outside the project"));
check("a temporary file in that folder passes the guards", (await call("write", { path: path.join(space, "try.mjs"), content: "x" }, { sessionKey: "agent:ddd:main" })) === undefined);

// The human's approval. The contexts are those a gateway of OpenClaw 2026.12.16 gave for each kind of message: page is one
// typed in its own chat page, command one sent with openclaw agent.
const sh = (...args) => spawnSync(process.platform === "win32" ? path.join(process.env.ProgramFiles, "Git", "bin", "bash.exe") : "bash", ["tools/records.sh", ...args], { cwd: app, encoding: "utf8" }).stdout;
const typed = { trigger: "user", sessionKey: "agent:a:main", sessionId: "s-1", senderId: "me", agentId: "a" };
const page = { ...typed, senderId: undefined, channel: "webchat", messageProvider: "webchat", requesterDeviceId: "31b5f230" };
const command = { ...typed, senderId: undefined };
const others = {
  "another session": { ...page, inputProvenance: { kind: "inter_session", sourceTool: "sessions_send" } },
  "a subagent's report": { ...page, inputProvenance: { kind: "inter_session", sourceTool: "subagent_announce" } },
  "a schedule": { ...page, trigger: "cron", jobId: "j", inputProvenance: { kind: "internal_system", sourceTool: "cron" } },
  "a subagent's task": { ...page, sessionKey: "agent:a:subagent:1" },
};
check("a typed message is a person's", [typed, page].every((ctx) => fromPerson(ctx) && fromPerson({ ...ctx, inputProvenance: { kind: "external_user" } })));
check("one without a sender or a checked device isn't", ![command, { ...page, requesterDeviceId: undefined }, { ...page, channel: "discord" }].some(fromPerson));
fs.writeFileSync(path.join(app, ".app-director", "state", "sum.md"), "## product/decisions.md\n+ - 2026-12-24 · tested\n");
const register = async (ctx) => {
  const command = "bash tools/records.sh summary .app-director/state/sum.md";
  const out = sh("summary", ".app-director/state/sum.md");
  await watchResult(app, { toolName: "exec", params: { command }, result: { content: [{ type: "text", text: out }] } }, ctx);
  return /summary (S\d+)/.exec(out)?.[1];
};
const state = (id) => new RegExp(`^${id} \\S+ (\\S+)`, "m").exec(sh("status"))?.[1];
const say = (prompt, ctx = typed) => recordMessage(app, { prompt }, ctx);
let id = await register(typed);
for (const [name, ctx] of Object.entries(others)) {
  const told = await say(`ok ${id}`, ctx);
  check(`${name} never approves`, !fromPerson(ctx) && told === "" && state(id) === "registered", { told, state: state(id) });
}
for (const [name, ctx] of [["openclaw agent", command], ["a chat page without a device", { ...page, requesterDeviceId: undefined }]]) {
  const answers = [await say(`ok ${id}`, ctx), await say("ok", ctx)];
  check(`an approval from ${name} doesn't count, and the assistant is told why`, state(id) === "registered" && answers.every((a) => a.includes("approves no record summary")), answers);
}
check("a message from there that is no approval is left alone", (await say("what's next?", command)) === "" && (await say("continue", command)) === "");
let told = await say(`Approve ${id}`, { ...page, runId: "r-1" });
check("an approval typed in OpenClaw's chat page is recorded", told.includes(`approved summary ${id}`) && state(id) === "approved", { told, state: state(id) });
check("and withdrawn when the page's user isn't the owner", (await confirmOwner(app, { senderIsOwner: false }, page))?.outcome === "block" && state(id) === "withdrawn", state(id));
id = await register(page);
told = await say("ok", { ...page, runId: "r-2" });
await confirmOwner(app, { senderIsOwner: true }, page);
check("a run OpenClaw tries again keeps its approval", (await say("ok", { ...page, runId: "r-2" })) === told && told.includes(`approved summary ${id}`) && (await confirmOwner(app, { senderIsOwner: true }, page)) === undefined && state(id) === "approved", { told, state: state(id) });
check("and the next run's message is a new one", (await say("ok", { ...page, runId: "r-3" })) !== told && state(id) === "withdrawn", state(id));
id = await register(typed);
told = await say(`Approve ${id}`);
check("the director's typed approval is recorded, and the assistant is told", told.includes(`approved summary ${id}`) && state(id) === "approved", { told, state: state(id) });
check("the owner's stands", (await confirmOwner(app, { senderIsOwner: true }, typed)) === undefined && state(id) === "approved");
told = await say("wait, change the second line");
check("any other message withdraws it", told.includes("withdrawn") && state(id) === "withdrawn", { told, state: state(id) });
id = await register(typed);
await say("ok");
const blocked = await confirmOwner(app, { senderIsOwner: false }, typed);
check("someone who isn't the owner approves nothing, and the run stops", blocked?.outcome === "block" && state(id) === "withdrawn", { blocked, state: state(id) });
id = await register(typed);
await say("ok");
const early = await call("exec", { command: "git status" }, typed);
check("an approval OpenClaw never confirmed as the owner's is withdrawn at the first tool call", early?.block === true && state(id) === "withdrawn", { early, state: state(id) });
id = await register({ ...typed, sessionKey: "agent:a:subagent:1" });
told = await say(`ok ${id}`);
check("a subagent's summary is never approved", told.includes("nothing was approved") && state(id) === "registered", { told, state: state(id) });
check("a session can't send itself a message as the human", (await call("exec", { command: "openclaw gateway call chat.send --params x" }))?.block === true
  && (await call("exec", { command: "openclaw agent --message ok" }))?.block === true);

for (const tool of ["bash", "node_exec"]) {
  const out = sh("summary", ".app-director/state/sum.md"), n = /summary (S\d+)/.exec(out)?.[1];
  await watchResult(app, { toolName: tool, params: { command: "bash tools/records.sh summary .app-director/state/sum.md" }, result: out }, typed);
  check(`a summary registered with ${tool} is tied to its session`, (await say(`ok ${n}`)).includes(`approved summary ${n}`) && (await confirmOwner(app, { senderIsOwner: true }, typed)) === undefined && state(n) === "approved", state(n));
  id = n;
}
// The approval hook fails, or hangs: nothing it recorded or left stands, nothing it started goes on, and the run stops.
const hookFile = path.join(home, "guards", "record-approval.sh"), realHook = fs.readFileSync(hookFile, "utf8");
fs.writeFileSync(hookFile, "exit 1\n");
await say("wait, change the second line");
check("a failed approval hook withdraws an earlier approval", state(id) === "withdrawn", state(id));
check("a tool call before the run is stopped is refused", (await call("bash", { command: "git status" }, typed))?.blockReason?.includes("couldn't run") === true);
await say("again");
check("and the run is stopped, the owner's too", (await confirmOwner(app, { senderIsOwner: true }, typed))?.outcome === "block" && (await confirmOwner(app, { senderIsOwner: true }, typed)) === undefined);
fs.writeFileSync(hookFile, realHook);
id = await register(typed);
fs.writeFileSync(hookFile, `bash tools/records.sh approve ${id} --hook --word ok --by prompt >/dev/null 2>&1\n( sleep 14; : > "${path.join(home, "late").replace(/\\/g, "/")}" ) &\nsleep 30\n`);
const began = Date.now();
await say(`ok ${id}`);
const took = Date.now() - began;
check("one that hangs after it recorded an approval is ended in time, and the approval withdrawn", took < 25000 && state(id) === "withdrawn" && (await confirmOwner(app, { senderIsOwner: false }, typed))?.outcome === "block", { took, state: state(id) });
await new Promise((done) => setTimeout(done, Math.max(0, 18000 - took)));
check("with every process it started", !fs.existsSync(path.join(home, "late")));
fs.writeFileSync(hookFile, realHook);
check("and the next message is read again", (await say("hello")) === "" && (await confirmOwner(app, { senderIsOwner: true }, typed)) === undefined);
// The last commit's tools/check.cfg is kept while the working copy's differs. The app is made a repository with a commit first.
const git = (...args) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], { cwd: app, encoding: "utf8" });
git("add", "-f", "tools/check.cfg"); git("commit", "-qm", "cfg", "--", "tools/check.cfg");
const cfg = path.join(app, "tools", "check.cfg"), kept = path.join(app, ".app-director", "state", "records", "claude", "head-check.cfg"), was = fs.readFileSync(cfg);
for (const [tool, params] of [["write", { path: "tools/check.cfg" }], ["edit", { file_path: cfg }], ["apply_patch", { input: "*** Begin Patch\n*** Update File: tools/check.cfg\n*** End Patch" }], ["exec", { command: "sed -i s/a/b/ tools/check.cfg" }]]) {
  fs.rmSync(kept, { force: true });
  fs.appendFileSync(cfg, "\n; changed\n");
  await watchResult(app, { toolName: tool, params, result: "" }, typed);
  check(`the watch runs after ${tool} changes tools/check.cfg`, fs.existsSync(kept));
}
fs.writeFileSync(cfg, was);
fs.rmSync(kept, { force: true });
const bare = path.join(home, "bare");
fs.mkdirSync(path.join(bare, ".agents", "skills"), { recursive: true });
fs.mkdirSync(path.join(bare, ".claude", "skills", "x"), { recursive: true });
fs.writeFileSync(path.join(bare, ".claude", "skills", "x", "SKILL.md"), "---\nname: x\ndescription: does x\n---\n");
check("an empty skills folder doesn't hide the one with skills", skillTriggers(bare).includes("- x: does x"));

const text = sessionContext(app);
const rules = fs.readFileSync(path.join(app, ".app-director", "rules.md"), "utf8").replace(/\r\n/g, "\n").trim();
const agents = fs.readFileSync(path.join(app, "AGENTS.md"), "utf8").replace(/\r\n/g, "\n").trim();
check("a session gets AGENTS.md and the rules", text.includes(agents) && text.includes(rules));
check("and when to use each skill", /^- next-task: .{20}/m.test(text) && text.includes(".agents/skills/<name>/SKILL.md"));
check("but not a skill only the human starts", !/^- drift-reset:/m.test(text));
check("and is told first what to do when the text is cut", text.indexOf("truncated") > 0 && text.indexOf("truncated") < 600);

for (const dir of [home, claw]) fs.rmSync(dir, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
