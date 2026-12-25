# App Director

<p align="center"><img src=".claude-plugin/icon.png" alt="App Director" width="160"></p>

**Make the app you designed, with AI doing the building and you staying the director.**

A workflow for apps of any size (web, mobile and desktop), new or already in development. You decide what the app does, how it should feel and what gets built next. The AI builds, tests and keeps the records. Designed to work with any AI coding assistant that reads `AGENTS.md`. Built and tested on Claude Code, and on OpenClaw on Windows; other assistants are untested. Everything lives in your app's own git repository, apart from the plugin and settings OpenClaw needs.

## Part of Director-Driven Development

This is one of three frameworks built on [Director-Driven Development](https://saemundsson.se/2026/10/07/director-driven-development/), a way of working with AI coding agents: you direct the design, agents build in small, fresh contexts, and the build verifies every change. The same loop runs all three; only the rules the check enforces change.

- [Godot-Director](https://github.com/Freakling/Godot-Director): games in Godot 4
- [App-Director](https://github.com/Freakling/App-Director): web, mobile and desktop apps (this one)
- [SaaSAllTheThings](https://github.com/Freakling/SaaSAllTheThings): B2B SaaS on Azure

## Why

AI writes app code fast. Without structure, that speed goes wrong in familiar ways:

- **The design drifts.** The AI quietly decides a flow or a behaviour you never agreed to. With App Director, design calls come to you as 2-4 options with a recommendation. Only your choice is written down, and anything undecided goes on an open-questions list instead of being guessed.
- **"Done" means "it compiled".** One check defines "works": types pass, tests pass, and the architecture rules hold. It runs before every commit that touches code, and in Claude Code also before the AI ends its turn.
- **Rules end up in the wrong layer.** Business logic lives in a testable logic layer; UI screens only display state. The check fails when a screen fetches data directly or calls storage.
- **Context gets lost between sessions.** A few plain files hold everything: the product brief, a decision log, the task queue and an architecture table. Each fact has one home, so any session picks up where the last one stopped.

## Install

**Start here: write your product brief.** Before you install, describe your app in your own words in a copy of the [product brief template](https://raw.githubusercontent.com/Freakling/App-Director/v1.19.0/project/product/director-brief.md), saved as `product/director-brief.md` in your app. Fill in what you know and leave the rest blank. Then install: onboarding reads your brief and asks only what you left open.

> You've read this far, so App Director may be what you're looking for. It's free and open source, and if it helps you build your app, a tip on Ko-fi or a sponsorship on GitHub helps me keep building it. I greatly appreciate your support.
>
> <a href='https://ko-fi.com/Q6J027VJG1' target='_blank'><img height='36' style='border:0px;height:36px;' src='https://storage.ko-fi.com/cdn/kofi5.png?v=6' border='0' alt='Support me on Ko-fi' /></a> <a href='https://github.com/sponsors/Freakling' target='_blank'><img height='36' style='border:0px;height:36px;' src='https://img.shields.io/badge/Sponsor-on%20GitHub-EA4AAA?logo=githubsponsors&logoColor=white&style=for-the-badge' border='0' alt='Sponsor me on GitHub' /></a>

Your app needs git (`git init` if it has none) and no uncommitted changes. You also need bash (on Windows it comes with Git for Windows) and [gitleaks](https://github.com/gitleaks/gitleaks#installing) ≥ 8.18.0, except 8.19.0, which can't scan: use 8.19.1 or later (macOS: `brew install gitleaks`; Windows: `winget install gitleaks`).

**Option 1: the skill.** In your app's folder, run:

```
npx skills add Freakling/App-Director
```

That installs the `app-director` skill for the assistant you choose in the prompt; in Claude Code it becomes the `/app-director` slash command. Ask your assistant to set up App Director. The skill fetches the latest App Director release outside your app and runs onboarding. To pick up a newer release later, run the command again.

**Option 2: the Claude Code plugin.** In Claude Code:

```
/plugin marketplace add Freakling/App-Director
/plugin install app-director@app-director
```

The plugin installs the latest release. Then open a new Claude Code session in your app's folder (or run `/reload-plugins`), and run `/app-director:app-director`.

**Option 3: manual install.** Clone the latest release next to your app as `App-Director/`. The release's tag is `v` followed by its version number, and the [Releases page](https://github.com/Freakling/App-Director/releases) shows the latest one; replace `<tag>` in this command with it:

```
git clone --branch <tag> --depth 1 https://github.com/Freakling/App-Director.git App-Director
```

Then ask your assistant:

> Read App-Director/ONBOARDING.md and follow it to install App Director into this project.

The core is tool-neutral: rules, procedures, the check and the git pre-commit hook work the same everywhere. Fresh-context builds, the reviewer, model sizing and the hooks that block risky commands depend on your assistant supporting subagents and hooks.

Either way, onboarding works out whether this is a new app, an existing app or an upgrade. It then:
1. installs the files and sets up the toolchain;
2. interviews you (new app) or reads the existing code;
3. agrees with you who owns what;
4. ends with one commit for you to approve.

With OpenClaw it also sets up the project's agents there, shows you which programs they will use, tests whether your model can follow the procedures, and ends when `node .openclaw/doctor.mjs` finds nothing to fix. Afterwards, restart Claude Code so the new commands load. Each new clone later needs one command: `bash tools/setup-clone.sh`.

### Upgrade

- **Plugin:** run `/plugin marketplace update app-director` and then `/plugin update app-director@app-director`. Restart Claude Code, open a new session in your app's folder, and run `/app-director:app-director` again.

### Day to day

| Say | What happens |
|---|---|
| "Do the next task" (`/next-task`) | Builds the next ready item (high-severity bugs first), proves it with the check, updates the records, and asks you to approve the commit. |
| "Do the next 3 tasks", "Work through the queue", "Grab tasks until you're blocked" | The same, item after item, committing each without pausing, until one needs you. |
| "Which open questions block development?" (`/design questions`) | Ranks the open questions by what they unblock, with options and a recommendation for each. |
| "Let's design {topic}" (`/design {topic}`) | A design session. Your decisions become brief text, decision-log lines, user stories and task items. |
| "Prototype {idea}", "Let me try {change} quickly" (`/prototype {name}`, then `/prototype harvest {name}`) | Tries a change fast, before it's built against the product: a new git worktree beside your app on a `proto/{name}` branch, where you open a second session that is outside the loop (no items, records, reviews or check on its commits; the guard and the secrets scan stay on, and nothing is pushed or merged: a pre-push hook refuses a `proto/` branch). You keep notes on what you tried and how it felt in its `PROTOTYPE.md`, and with a web UI, `/ui-design` captures before and after let you compare. The harvest, back in your main session, is a design session on the prototype's diff and your notes: you decide what becomes decisions, user stories and items, which are built from main with the check and reviews, and the prototype's code is never merged. Then it offers to remove the worktree; deleting the branch is yours to run (`git branch -D`). `/prototype list` shows the prototypes. |
| "Validate the user stories" (`/design validate the stories`) | You confirm, correct or drop each user story the recently built items served, and each one still unconfirmed. `/next-task` proposes it every 10 built items (`tools/check.cfg` › `[stories] every`); you can decline. |
| "Research which library fits {topic}", "What licence does this library use?" (`/research {question}`) | A read-only researcher looks into one question in a fresh context and saves a dated note in `product/research/`: the conclusion, the options, the sources with a confidence, and a recommendation. It informs; you decide. A design session asks it for facts it doesn't have, and you can queue a research item (`R1`, `R2`, ...) for later. |
| "Capture the screens", "Redesign the orders page", "Process my drawing", "Verify the orders page" (`/ui-design`) | Opens your web app on this machine in headless Chromium (Node and Playwright, installed once in `tools/ui/`; your check never needs them) and captures each screen at each size, with a numbered map of its elements and a layout lint (squeezed text, off-screen or unreachable controls, a dialog without focus), and writes a starter drawing per screen. You draw over it in Excalidraw (free, no account) and save it in `director/ui/`; `process` reads exactly what you drew, asks about what it can't tell, and records the layout once in `product/ui/<screen>.md`; the build follows that spec, and `verify` captures the built screen, lists its deviations from the spec and writes a compare image of your drawing's screenshot beside the result. States are seeded through your app's API, never with real user data, and capture refuses any host but this machine. Drawing is optional; capture and lint work without it. Apps without a web UI (native Flutter, mobile, desktop) get capture later. |
| "Prepare an acceptance check", "Process the acceptance check" (`/acceptance`) | A checklist of what's been built since the last round and needs a human eye; you tick Works or Broken. |
| "Check the docs are aligned" (`/align`) | A consistency pass. Drift gets fixed; gaps and conflicts come to you. |
| "Run a design drift reset" (`/drift-reset`, later `/drift-reset postmortem`) | For when a principle has been built two ways: analyses the app as built, maps each principle's interpretations, has you rewrite the design, and plans the rebuild as tasks. Only you start it. Align often, reset when you have to. |
| "Prune the task list" (`/prune`) | Moves done items to `TASKS-archive.md`. |
| "Run a security assessment" (`/security`) | Checks what is built against the OWASP baseline: the dependency audit, the secrets scan and Semgrep where they are installed (never installed without asking), then a read-only reviewer through the OWASP checklist, citing file and line. Findings become bug items (high severity first), what only people can do (access reviews, incident response, key rotation) comes to you as a list, and a dated report in `product/security/` says what was verified, what couldn't be checked here, and what a clean run doesn't prove. It runs before a release when something was built since the last report (or there is none yet), and `/next-task` proposes it every 10 built items (`tools/check.cfg` › `[security] every`); you can decline. |
| "Release to production" (`/release`) | Runs the check, builds for the target platform, and walks you through the deploy. |

Two sessions that build at the same time each need their own git worktree; `.app-director/rules.md` (Sessions and context) gives the commands and the reason.

```
you use the app, or have an idea
        │
        ▼
design session ── options + a recommendation ── you decide ──► brief + decisions.md + user stories + TASKS.md items
        │
        ▼
next task ── builds the next ready item ── tests ── bash tools/check.sh --fast ──► commit (you approve)
        │
        ▼
acceptance check (does each built rule work in the running app?)
        │
        ▼
bugs and design proposals ── you decide ── repeat
```

---

## What this is

### Who does what
| | Responsible for |
|---|---|
| **You** | Product vision, design, priorities; testing the running app; approving commits. You have the final say on everything. |
| **The AI assistant** | Code, tests, running the check and git, keeping the records true. |

### What gets installed in your app
```
your-app/
│  yours: never overwritten
├── AGENTS.md                   for every assistant: project facts, layout, architecture, ownership, project rules
├── CLAUDE.md                   "@AGENTS.md", for Claude Code
├── TASKS.md                    milestones and the queue (tasks, bugs and research)
├── product/brief.md            what the app should be, and Open Questions
├── product/director-brief.md   your own product brief, in your words (optional); onboarding reads it first and never edits it
├── product/decisions.md        why: one line per design decision
├── product/user-stories.md     the roles the app serves, and why each feature is built: their stories, confirmed by you; each feature item names the ones it serves
├── product/research/           dated research notes, one per topic; the decision line links to its note
├── product/security/           dated security assessment reports, one per assessment
├── tools/check.cfg             check settings: stack, UI and data folders, the tiers and their time limits, security assessment and stories validation cadence
├── tools/ui/screens.mjs        the screen catalog: every screen, its route, and how to seed each state
├── tools/ui_capture.cfg        capture sizes and seed, the app to open, lint thresholds, verify tolerance
├── product/ui/                 one spec per screen (and a gitignored captures/ folder); README.md says how to draw
├── director/ui/                your screen drawings (you create it; the agent only reads it)
├── validation/TEMPLATE.md      acceptance check template, one section per core flow
│
│  App Director's, tool-neutral: updated on upgrade
├── .app-director/rules.md        the workflow rules, loaded through AGENTS.md
├── .app-director/tasks.md        the TASKS.md item format, read when items are written
├── .app-director/procedures/     next-task · build · design · prototype · research · ui-design · review · security · align · drift-reset · prune · release · acceptance · refresh-model-sizing
├── .app-director/research-domain.md  what the researcher adds for apps: stacks and libraries, licences, app-store and platform requirements
├── .app-director/reference/owasp.md  the OWASP checklist the security assessment reads, check by check
├── tools/check.sh              the check (UI purity, secrets, stack, custom), in a fast and a full tier
├── tools/security.sh           the security assessment's tools: dependency audit, secrets scan, Semgrep; and whether one is due
├── tools/stories.sh            whether the user stories are due for validation
├── tools/prototype.sh          a prototype's git steps: its worktree, branch and notes; list, harvest, remove
├── tools/records.sh            the records gate: a summary's exact lines, the human's approval of them, and the commit check
├── tools/setup-clone.sh        per clone: checks toolchain, installs the pre-commit, pre-push and commit-msg hooks
├── tools/stacks/               typescript.sh · flutter.sh · python.sh · none.sh
├── tools/ui_capture.sh, tools/ui/  screen capture, element map, layout lint, drawing reader, compare and verify (Node and Playwright)
├── .githooks/pre-commit        refuses record lines (brief, decisions, confirmed stories, items) no approval of yours covers; runs the check before commits that touch code (the full tier when it's due, else the fast one; not in a prototype), and the secrets scan on every commit (no gitleaks, no commit)
├── .githooks/commit-msg        asks a commit that carries approved record lines to name the approval (Approved: ...)
├── .githooks/pre-push          runs the full tier before a push; refuses a push of commits from a prototype's checkout, and a prototype's proto/ branch, or its commits under another name
│
│  App Director's, Claude Code adapter: updated on upgrade
├── .claude/skills/             /next-task and the rest: each points to its procedure
├── .claude/agents/             builder (builds each item in a fresh context) · reviewer and researcher (read-only)
├── .claude/hooks/              runs the fast tier before a turn ends, for a session that changed code;
│                               records your approval of a summary and blocks the assistant from
│                               recording one; blocks risky git commands, and asks you before a push to main, a merge, a tag, a
│                               release, a production deploy or a change of git's settings; says at session start when the
│                               project is behind the latest release, and lists the processes
│                               an ended session left behind
├── .claude/settings.json       permissions, hooks, timeouts
│
│  App Director's, OpenClaw adapter: updated on upgrade
├── .openclaw/setup.mjs         sets up the project's agents in OpenClaw: yours, the builder, the reviewer, the researcher
├── .agents/skills/             the same skills, copied from the Claude Code adapter by the installer
├── .openclaw/programs.mjs      finds the programs the workflow and your app need, such as Git and gitleaks
├── .openclaw/doctor.mjs        checks the setup, and tests whether a model can follow the procedures
└── .openclaw/plugin/           gives sessions in the project the rules, runs the same guards and records your typed
                                approval of a summary; setup.mjs installs it into OpenClaw
```
An app gets the adapters you choose: `install.sh --tools claude` (the default), `openclaw`, `claude,openclaw`, or `none` for the core only.

**Where files go in OpenClaw.** OpenClaw gives each agent a folder of its own, called its workspace. App Director's agents work as they do in Claude Code: your git repository holds the app and all its records, and the workspace, outside the repository, holds only temporary files, such as a script the agent tries something with. Setup turns off OpenClaw's own instruction files and memory search for these agents, so what is decided is written in your project and not remembered somewhere else. Your other OpenClaw agents stay as they are.

Machine-local and gitignored: `.app-director/state/` (check cache) and `.claude/settings.local.json`.

### The rules, briefly
The full rules are in `.app-director/rules.md`, and the assistant reads them every session.
- **You decide design.** The assistant offers options and a recommendation. It never picks values (new values are marked `PLACEHOLDER`), and never answers an open question itself.
- **You approve what the records say.** Before the brief, the decisions, a confirmed story or an item is written, the assistant shows you a summary of exactly those lines, with an id, and you answer with an approval word. The approval is tied to those lines, and the commit refuses record lines no approval covers.
- **Areas you own are never generated.** Onboarding asks who owns visual design, assets, copy and infrastructure. Human-owned areas get an agreed placeholder instead of generated content. `director/` is an optional protected workspace: the AI reads it for context but never creates, modifies or deletes anything inside it.
- **Each fact lives in one place,** and is updated in the same change that makes it untrue.
- **Logic lives in the logic layer, not the UI.** Screens display state and call services. They never fetch data directly or hold business logic. The check fails when they do.
- **No secrets in source.** Credentials live in `.env` files (gitignored) and platform secrets. The check (gitleaks) fails when a credential is found in the working tree; the pre-commit hook also scans staged changes. A false positive can be allowlisted with a fingerprint in `.gitleaksignore` and a reason in `product/decisions.md`, with the human's approval.
- **Done means the check passes,** and the work is committed only with your approval.
- **Guarded git:** in Claude Code and OpenClaw, force-push, `reset --hard`, `--no-verify` and other work-destroying commands are blocked by a hook, which asks you before a push to main or `gh-pages`, a merge of a pull request, a tag, a GitHub release, a deploy to production and a change of git's settings, and refuses writes to `director/` and `.git`. It's a strong safety net, not a guarantee.

### Context and token use

The orchestrator and the builder are deliberately separate contexts.

**The orchestrator**
- **Small at the start.** A session starts with about 10 KB of instructions (AGENTS.md and the rules). Each procedure loads only when it's used.
- **Stays small across items.** The orchestrator picks items, records decisions, updates TASKS.md, and approves commits. It never reads the files being changed. After it hands an item to the builder and the report comes back, its context holds only that ~20-line report.
- **Nothing to hand off between sessions.** TASKS.md, the commits, AGENTS.md and the brief hold everything. Once an item is committed, a new session (or `/clear` in Claude Code) loses nothing.
- **Design sessions: clear after each commit.** Once a design session's commit lands, the conversation has no value left; every decision is in the brief and decisions.md. `/clear` before the next topic.

**The builder**
- **Fresh context per item.** Each build runs as a separate `builder` subagent. It reads only what the item needs: the files in `Touches`, the relevant Architecture rows, and the brief sections the item names.
- **The report is the only channel.** The builder's report fields give the orchestrator exactly what it needs to update the records; no more.

Model sizing (recommended on): each item size maps to its own build model in AGENTS.md › Project rules. Claude Code defaults: XS and S to Haiku, M to Sonnet, L and XL to Opus. A size without an entry uses the session model, and a failed build retries once on the next size's model. Onboarding writes the mapping; /refresh-model-sizing updates it, or tells you if your assistant can't choose a model per subagent.

### The check
`bash tools/check.sh` runs four steps:
1. **UI purity:** scans UI-layer files for imports from data-layer folders. Fails if found.
2. **Secrets (gitleaks):** runs `gitleaks dir --redact` on the working tree. Fails if a credential is found. Exit 3 if gitleaks is missing or below the minimum version in `tools/check.cfg [gitleaks] min-version`; it never falls back to regex and never passes silently. Findings are written (redacted) to `.app-director/state/gitleaks.json`.
3. **Stack check:** runs the appropriate `tools/stacks/<stack>.sh` (type check, lint, tests).
4. **Custom:** runs `tools/check.local.sh`, if the app has one.

It has two tiers:
- **Full** (`bash tools/check.sh`): every step over the whole project.
- **Fast** (`bash tools/check.sh --fast`): the same steps on what the change needs; for a TypeScript app, tsc, eslint on the changed files and the tests related to the change.

Where each tier runs, and when a commit runs the full tier, is in [`rules.md` › Running the check](framework/.app-director/rules.md).

The pre-commit hook also runs `gitleaks protect --staged --redact` on staged changes, so secrets are caught before they enter git history.

It exits 0 on pass, 1 on fail, and 3 when it can't run. It records each result with its tier and its files, so a hook repeats a pass of the same files at once (a fast pass never stands for a full one), and when it can't reuse one, it says what changed. One check runs at a time in a checkout: a second waits and reuses its result. Every run is a line in `.app-director/state/check-runs.log`.

### This repository
| Path | |
|---|---|
| `ONBOARDING.md` | what the assistant follows to install or upgrade |
| `install.sh` | copies files deterministically, keeps your edits, writes a manifest |
| `framework/` | installed into each app: the tool-neutral core, plus `.claude/` for Claude Code, whose skills the installer also copies for OpenClaw |
| `project/` | seeds for the app's own files, copied only when missing |
| `examples/todo-web/` | minimal worked example (no compiler required); used by `selftest.sh` |
| `examples/scenarios.md` | prompts that verify workflow behaviour after framework changes |
| `selftest.sh` | automated test: installer, check and hooks; run after every framework change |
| `CHANGELOG.md` | what changed, and the upgrade steps for apps |
| `CLAUDE.md` | instructions for an assistant working on App Director itself |

## License

Privacy: App Director runs on your machine and sends nothing anywhere, apart from a release check at most once a day; see [PRIVACY.md](PRIVACY.md).

MIT © 2026 Vikingur Saemundsson: see [LICENSE](LICENSE). You may use, fork and change App Director, including in commercial apps, as long as the copyright notice and the license stay with it. Installed apps carry a copy in `.app-director/LICENSE`.
