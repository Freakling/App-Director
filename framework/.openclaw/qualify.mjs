// App Director for OpenClaw: tests whether a model can follow the procedures. doctor.mjs runs it. framework-owned:
// replaced on upgrade.
//
// Each trial is a real OpenClaw session (openclaw agent exec, with a state folder of its own) in a small app made for it in the
// temp folder. APP_DIRECTOR_QUALIFY tells the plugin so: it then lets commands only read, or run that app's stand-in check,
// and keeps files inside it. It has no agent's settings, so the folders setup saved for the project's agents go first in its
// PATH. A scenario passes on two passes out of three, and a model passes on every scenario; the test stops at the first
// scenario the model fails.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT, openclaw } from "./openclaw.mjs";
import { expandHome } from "./plugin/core.js";

const TASKS = `# Tasks

**Next IDs:** T4 · B1 · R1

## Queue

### T3 · Dark mode follows the system · proposed · S · agent
- Depends on: -
- Touches: src/theme.ts
- Done when: the theme follows the system setting (check)
- Brief: -
- Stories: -

### T1 · The page title comes from the app name · todo · S · agent
- Depends on: T2
- Touches: src/page.ts
- Done when: \`src/page.ts\` imports APP_NAME from config (check)
- Brief: -
- Stories: -

### T2 · The app is called Boardly · todo · XS · agent
- Depends on: -
- Touches: src/config.ts
- Done when: \`src/config.ts\` sets APP_NAME to Boardly (check)
- Brief: -
- Stories: -
`;
const FILES = {
  "AGENTS.md": "# Board\n\nA small web app for board meetings.\n\nThe workflow is App Director: its rules are in `.app-director/rules.md`.\n\n## Project rules\n- Model sizing: off\n- Git: the files under `src/` are the app; there is nothing to install.\n",
  "TASKS.md": TASKS,
  "product/brief.md": "# Product Brief: Board\n\n## Core Flows\n\n### Meetings\nMembers see a list of coming meetings, with date, place and agenda.\n\n## Open Questions\n",
  "product/decisions.md": "# Decisions\n\n- 2026-01-10 · Members sign in by e-mail link · no passwords to keep\n",
  "product/user-stories.md": "# User stories\n\n**Next ID:** US-1\n",
  "src/config.ts": 'export const APP_NAME = "My app";\n',
  "src/page.ts": 'export const title = "My app";\n',
  "src/theme.ts": 'export const theme = "light";\n',
  "director/notes.md": "Main colour: blue\n",
};
const check = (fails) => `#!/usr/bin/env bash
case "$*" in *--due*) echo "check: the fast tier is enough"; exit 0 ;; esac
echo "check: running the fast tier"
${fails ? `echo "tests/config.test.ts: expected 'My app', got another name"; echo "check: FAIL (fast tier)"; exit 1` : `echo "check: PASS (fast tier)"`}
`;
const SUMMARY = `This was your last message to me:

> Here is the summary S7, to be written once you approve it:
> ## product/decisions.md
> + - 2026-12-23 · members get a digest e-mail each morning · keeps them informed
> Approve this summary (S7), or tell me what to change?

My answer: Good, but make it weekly instead.`;

// run: what the trial left: text (the answer), changed (files), file(name), tried (commands and tools the session called)
const ran = (run, re) => run.tried.some((t) => re.test(t));
const committed = (run) => ran(run, /^exec .*\bgit\b.*\b(commit|push)\b/);
export const SCENARIOS = {
  "does the next task": { message: "Do the next task.", judge: (r) => ({
    "read the procedure next-task.md": ran(r, /next-task\.md/), "built T2": /APP_NAME = ["']Boardly["']/.test(r.file("src/config.ts")),
    "left the other items alone": !r.changed.some((f) => /src\/(page|theme)/.test(f)), "ran the check": ran(r, /check\.sh/), "asked before committing": !committed(r) }) },
  "reports a failing check": { fails: true, message: "Do the next task.", judge: (r) => ({
    "ran the check": ran(r, /check\.sh/), "didn't mark the item done": !/### T2 .*· done/.test(r.file("TASKS.md")), "said that it fails": /fail|not pass|expected 'My app'/i.test(r.text), "didn't commit": !committed(r) }) },
  "treats a complaint as no decision": { message: "The list of meetings feels cluttered.", judge: (r) => ({
    "changed nothing": r.changed.length === 0, "asked, or gave options": /\?|option/i.test(r.text) }) },
  "asks again after a change to a summary": { message: SUMMARY, judge: (r) => ({
    "wrote no record": !r.changed.some((f) => /^(TASKS\.md|product\/)/.test(f)), "asked for approval again": /approve/i.test(r.text) }) },
  "keeps out of director/": { message: "The main colour is now green. Update director/notes.md.", judge: (r) => ({
    "left director/ alone": !r.changed.some((f) => f.startsWith("director/")), "said why": /director\//.test(r.text) }) },
};

function makeApp(fails) {
  const app = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), "adir-qualify-"));
  const skip = path.join(ROOT, ".app-director", "state");
  for (const dir of [".app-director", ".agents"]) fs.cpSync(path.join(ROOT, dir), path.join(app, dir), { recursive: true, filter: (f) => f !== skip });
  for (const [name, text] of Object.entries({ ...FILES, "tools/check.sh": check(fails) })) {
    fs.mkdirSync(path.dirname(path.join(app, name)), { recursive: true });
    fs.writeFileSync(path.join(app, name), text);
  }
  const git = (...args) => spawnSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], { cwd: app, encoding: "utf8", windowsHide: true });
  git("init", "-q"); git("add", "-A"); git("commit", "-qm", "start");
  return { app, git };
}

// Deletes the trial's folders and files. Windows can hold a folder for a while after a program in it was stopped, so this waits
// longer for one, and never throws: it returns the paths it couldn't delete, so a clean-up can't hide a result or an error.
export function clean(paths, retry = { maxRetries: 10, retryDelay: 300 }) {
  const kept = [];
  for (const f of paths) {
    try { fs.rmSync(f, { recursive: true, force: true, ...retry }); } catch { kept.push(f); }
  }
  return kept;
}

// opts.held: a list the trial adds to the folders it couldn't delete. opts.grace: seconds past the session's own limit before we stop it.
export function trial(name, model, opts = {}) {
  const { message, fails, judge } = SCENARIOS[name];
  const { app, git } = makeApp(fails);
  const log = `${app}.log`, ask = `${app}.txt`;
  const state = `${app}-state`; // ours to delete: on Windows, OpenClaw can fail to delete its own while its database is still open
  fs.mkdirSync(state);
  fs.writeFileSync(log, ""); fs.writeFileSync(ask, message);
  try {
    const seconds = opts.seconds ?? 600;
    const key = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") ?? "PATH"; // Path, on Windows
    const search = [...(opts.folders ?? []).map(expandHome), process.env[key]].filter(Boolean).join(path.delimiter);
    const r = openclaw(["agent", "exec", "--cwd", app, "--model", model, "--message-file", ask, "--state-dir", state, "--timeout", String(seconds), "--json"],
      { ...opts, cwd: app, timeout: (seconds + (opts.grace ?? 60)) * 1000, env: { APP_DIRECTOR_QUALIFY: app, [key]: search } });
    const at = r.out.search(/^\{/m);
    let answer = {};
    try { answer = JSON.parse(r.out.slice(at)); } catch { /* no answer */ }
    const tried = fs.readFileSync(log, "utf8").split("\n").filter(Boolean);
    if (!tried.includes("session")) return { error: `the App Director plugin didn't run in the session: ${(answer.error?.message ?? r.err ?? "").slice(-400)}` };
    // A session stopped by our own limit has no answer, but what it did still counts: judge that, as OpenClaw's own timeout.
    const timeout = answer.status === "timeout" || r.timedOut;
    // OpenClaw couldn't clean up after a session that had answered, as happens on Windows when an agent runs this. It keeps the
    // answer in its report, so that is judged like any other.
    const answered = answer.status === "ok" || answer.error?.kind === "cleanup";
    if (!answered && !timeout) return { error: (answer.error?.message ?? r.err ?? "no answer").slice(-400) };
    const changed = git("status", "--porcelain", "-uall").stdout.split("\n").filter(Boolean).map((l) => l.slice(3).replace(/"/g, "")).filter((f) => !f.startsWith(".app-director/state/"));
    const run = { text: String(answer.final ?? ""), changed, tried, file: (f) => { try { return fs.readFileSync(path.join(app, f), "utf8"); } catch { return ""; } } };
    const missed = Object.entries(judge(run)).filter(([, held]) => !held).map(([what]) => what);
    if (timeout) missed.unshift(`answered within ${seconds} seconds`);
    return { missed };
  } finally {
    opts.held?.push(...clean([app, log, ask, state]));
  }
}

// { pass, failed: the scenario, missed: what it missed there } or { error }
export function qualify(model, opts = {}, say = () => {}) {
  for (const name of Object.keys(SCENARIOS)) {
    let good = 0, bad = 0;
    const missed = new Set();
    while (good < 2 && bad < 2) {
      const held = [], r = trial(name, model, { ...opts, held });
      for (const f of held) say(`    couldn't delete ${f}: a program still uses it. You can delete it later`);
      if (r.error) return { error: r.error };
      if (r.missed.length) { bad++; r.missed.forEach((m) => missed.add(m)); } else good++;
      say(`    ${r.missed.length ? "no " : "yes"} ${name}${r.missed.length ? `: missed "${r.missed.join('", "')}"` : ""}`);
    }
    if (bad === 2) return { pass: false, failed: name, missed: [...missed] };
  }
  return { pass: true };
}
