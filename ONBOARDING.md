# App Director onboarding (for the AI assistant)

Follow these steps to install App Director into an app project, or upgrade it. Work from a session opened in the app's root folder. You need bash; on Windows, Git Bash.

The human makes every design and ownership decision; you gather, propose and write. Ask choices as multiple-choice questions when your tool supports them.

`$ADIR` below is the App Director folder (the folder this file is in, usually `App-Director/` next to your app).

## 1. Preconditions and mode

1. **Git.** The project must be a git repository. If it isn't, ask to run `git init`.
2. **App Director folder exclusion.** If `$ADIR` is inside the project, add its relative path to the file `git rev-parse --git-path info/exclude` names. Do it now, before any commit.
3. **Clean tree.** A new repository with files in it: commit them as they are first, so the install is one reviewable diff. Otherwise there must be no uncommitted changes (apart from the App Director folder itself); ask the human to commit or stash them first.
4. **Mode.** Tell the human which mode you detected, and let them confirm:
   - **upgrade:** `.app-director/manifest` exists.
   - **existing app:** source code and config files exist, without App Director.
   - **fresh start:** an empty folder, or a folder with only an init commit.
5. **Assistant adapters.** Run `bash "$ADIR/install.sh" --detect .`, which says for Claude Code and OpenClaw whether it finds each on this machine and why; you count too, as the assistant you are. OpenClaw may run as another user of the machine, where the script can't see it. Tell the human what was found and let them confirm which assistants will work on the app: `claude`, `openclaw`, both, or `none` for only other assistants, which work through `AGENTS.md`. An upgrade keeps the earlier choice; offer an assistant it finds that isn't in it.
6. **Upgrade mode:** tell the human the version being upgraded from and to, then summarise in one sentence each what the relevant changelog entries change. Then ask:

   > **Fast or full upgrade?**
   > - **Fast** (default for routine upgrades): applies the changelog steps, which cover both framework files and any app-owned file updates. Takes a few minutes.
   > - **Full**: does everything fast does, then re-checks all project files against the current standards (same thoroughness as a fresh install). Choose this after many versions have accumulated, for a new machine or contributor, or when you want a complete review.

   Then:
   1. Read the entries in `$ADIR/CHANGELOG.md` newer than the old version. Carry out each **Upgrade steps** section in order. A change to the brief, the decisions, the items or the `[records]` and `[approval]` settings made during an upgrade is a record change like any other: it goes through an approved summary (`.app-director/procedures/design.md` › Summary and approval). In Claude Code the hook wiring is read when a session starts, so the approval hook works from the next session after the upgrade; until then the human approves with `bash tools/records.sh approve <id>` in their own terminal.
   2. If full, carry out steps 3-8 below.
   3. Run step 2 only if `bash tools/check.sh` exits 3 (a fast upgrade) or run it again now (a full upgrade).
   4. **Screens.** If the app has a web UI, ask for the address of its dev server on this machine and write it to `tools/ui_capture.cfg` › `[web] base_url` (and `start_command`, if capture should start it). With Node available, run `bash tools/ui_capture.sh --missing` (the Screens checks of `.app-director/procedures/align.md`) and tell the human which screens the catalog doesn't cover yet. It lists them; it never fails the upgrade. Offer to add the entries now or leave them for the next item that touches a screen. An upgrade keeps the app's own `AGENTS.md` and `tools/check.cfg`; the layout lint never runs in the check.
   5. With `openclaw` among the assistants, do step 11 after the commit: an upgrade changes the plugin too.
   6. Summarise what changed. Go to step 9.

   Fresh installs (fresh start, existing app) always run all steps.

## 2. Install the files

Run `bash "$ADIR/install.sh" --tools <claude|openclaw|claude,openclaw|none> .` for a first install. For an upgrade, run `bash "$ADIR/install.sh" .` without `--tools`, or with it when the human adds an assistant. Then read its report.

- **`CONFLICTS`** (`<file>.adir-new`) mean the project already had its own version of a framework file. Show the human the difference and ask which to keep, or help them merge. Delete each `.adir-new` file once it's resolved.
- **"project files kept"** means the project already had that file. In that case, bring each one into the shape of `$ADIR/project/<same file>`:
  - `CLAUDE.md` must contain the line `@AGENTS.md`, at the top.
  - `AGENTS.md` keeps its content, gains the missing sections, and gets the line pointing to `.app-director/rules.md`.
  - `TASKS.md` converts to the seed format, keeping content.
  - `product/user-stories.md` keeps its stories and gains what the seed has and it lacks: the Next ID and Last validated line, the value and Roles sections, and a Confirmed column (`unconfirmed` until the human confirms each story). Columns of its own stay. Its IDs are renumbered to `US-<n>` only if the human agrees.

## 3. Toolchain check

Run `bash tools/setup-clone.sh`. It checks that the configured stack tool is available (node, flutter, python), verifies gitleaks is installed at the minimum version, and installs the pre-commit, pre-push and commit-msg hooks. Report what it printed. If gitleaks is missing, stop and tell the human which install command to use for their OS (macOS: `brew install gitleaks`; Linux: download binary from the releases page; Windows: `winget install gitleaks`).

**For existing apps only (git history scan):** run a one-time full scan of the commit history:
```
gitleaks git --redact .
```
Report every finding to the human. For each finding, state:
- Which rule matched, in which file, and at which commit.
- That any committed secret is compromised and must be rotated, even if the commit was later removed from the branch, the data may have been cloned, cached, or mirrored.
- That you will not rewrite history and will not rotate the credential. Both are the human's actions, outside this workflow.

Do not open TASKS.md items for credential rotation.

Then run `bash tools/check.sh` once and keep the result. An existing app often fails at first; that's information, not a blocker. The pre-commit hook is installed at the end (step 9), so the install commit isn't blocked.

## 4. Scan the project (existing app only)

- **Layout:** what folders hold UI, logic, data, tests. Count files per folder.
- **Entry points:** the main file, router, or manifest.
- **Existing tests:** which framework, where the files live.
- **Existing docs:** README, any design documents, TODO lists.
- **`TODO`, `FIXME`, `HACK` comments**, with file and line.
- **UI files with data-layer imports:** any screen or page that directly imports from storage or API code.

## 5. Product interview (fresh) or fill brief from existing code

The answers stay in the conversation, and the records below are drafts, until the human approves the summary at the end of this section (Summary and approval).

### Your own product brief (fresh start and existing app; before the interview or the brief)
Every project has `product/director-brief.md`: the human's own product brief template, in their own words. It is the human's file: you read it and never edit it. `product/brief.md` stays the design record you maintain, so each fact lives in one place; the human's brief is input that stays as they wrote it.
1. **Is it filled?** It is still the template while its title reads `# Product Brief: [App Name]` and its sections hold only the prompts. If the human points to another document (notes, a spec, or a file in `director/`), read that instead.
2. **If it is blank, offer it** before the interview, as an alternative to the chat interview or an addition to it:
   - what it is: the template for describing the app, what it should be, who it's for and what it must do, in their own words;
   - where it is: `product/director-brief.md`;
   - why it helps: a written brief gives you their intent and the context behind it, adds value that a chat interview alone doesn't, and sets the stage for later development, since every design session and build starts from it;
   - when: it can be filled before onboarding, now (you wait), or later, for a new app or one already underway; and the interview works without it.

   Ask which they prefer: fill it now, interview only, or both (interview first, brief later). Never fill it in for them. If they fill it later, the next session reads it as below.
3. **If it is filled, read it first.**
   - Fresh start: take the interview's answers from it (step 1 of Fresh start below). Show each answer taken, marked `(from your brief)`, and ask only what it leaves open. An answer you worked out from the brief without it saying so is `(inferred, please confirm)`.
   - Existing app: read it with the existing documents and the code, and use it to build the initial assessment: Architecture rows, `product/brief.md` sections and the first TASKS.md items. Mark each statement it supplied `(from your brief)` and each you inferred `(inferred, please confirm)`.
   - Both: where the brief and the code or the earlier docs disagree, say so and let the human decide.
4. **Draft the records.** Draft the `product/brief.md` sections from it, and a `product/decisions.md` line for each decision (`why: from your brief` when that is the reason). Anything the brief leaves undecided becomes an Open Question (`Q<n>`). Don't copy the brief wholesale into `product/brief.md`; write the current design in the brief's own sections. They are written after the summary below is approved.
5. **Upgrade.** On an upgrade the installer adds `product/director-brief.md` when it is missing; offer it as above. Later, when the human says the brief changed, read it again and bring `product/brief.md` in line, marking what you inferred; show the changes as a summary and write them after the human approves it.

### Fresh start
1. **A short product interview**, in short rounds, after reading the human's brief if they filled one (above): ask only what it leaves open, and confirm what you took from it. For each question, give options with a recommendation and let the human pick, and hold the answers in the conversation:
   1. Pitch: what the app does, who it's for, and the feeling it should give.
   2. Core flows: the 3-5 things a user actually does (not screens, but actions with an outcome).
   3. Platforms and constraints: web, mobile, desktop, or a mix; offline support; auth required.
2. **Draft the records.** Draft the answers as `product/brief.md` text, the current design. Anything undecided becomes an Open Question.
3. **Draft the first user stories** for `product/user-stories.md`, which replace its worked example and its `{{APP_NAME}}`: a role for each kind of user the pitch names, the value for each role in one paragraph, and a story for each thing they do in the core flows, in the form `.app-director/procedures/design.md` › User stories gives. Put them to the human with the brief, as drafts for them to confirm, correct or drop. Each one they confirm gets today's date; the rest stay `unconfirmed`. When they've gone through them, set Last validated to today and `git rev-parse --short HEAD` (the date alone while the repository has no commit yet); if they'd rather do it later, leave it `never`, and `/next-task` proposes it.
4. **Draft the TASKS.md seed:** folder layout, first passing check, first working screen for the primary flow. Each item with Size, `Touches`, tagged `Done when`, `Brief:` and `Stories:` (the first screen serves a story; the layout and the check are `-`).

### Existing app
Draft each of these in the conversation; what they produce joins the summary below.
1. **AGENTS.md › Architecture:** one row per significant system. Take "Owns" from public exports and module boundaries, not from guesses.
2. **product/brief.md:** fill each section from the existing code, any docs, and the human's own brief if they filled one (above). Mark anything inferred `(inferred, please confirm)` and anything the brief supplied `(from your brief)`, and turn anything unknown into an Open Question.
3. **product/user-stories.md:** write the stories from the code, as the brief is filled, replacing the worked example and its `{{APP_NAME}}`: the roles the app serves, the value for each role in one paragraph, and a story for each thing a role can do today, one table per area, in the form `.app-director/procedures/design.md` › User stories gives. A story describes what works now, not a plan. Every story is `unconfirmed` and Last validated stays `never`. Under the first paragraph, add `US-1 to US-<n> were written from the code on <date>, before the app kept user stories.`, so align leaves that range out of the stories no item serves. Offer to go through them with the human now (`design.md` › Validate the stories); otherwise `/next-task` proposes it.
4. **TASKS.md:** turn TODOs, known bugs and the human's priorities into items, each with its `Stories:`. A feature item whose story isn't in the file gets one drafted, `unconfirmed` (`design.md` › User stories), with an ID after the range written from the code; `-` is only for foundation, tooling and infrastructure.
5. **UI files that break the layer rule.** Set `tools/check.cfg` › `[ui] dirs` to the UI folders. Each file that imports from data-layer folders directly gets its own `M` item "Decouple: <file>".
6. **Check failures** from the toolchain check (section 3) become the first items. Crashes or data-loss bugs are `high`.

### Summary and approval
At the end of the interview (fresh start), or when the records are drafted from the code and the human's documents (existing app), show one summary of everything this section will write, and wait. Nothing is written before the human approves it.
1. **List it.** For each file, what it gets, as it will read: the `product/brief.md` text; each line for `product/decisions.md`, word for word; the Open Questions; the user stories with their IDs and their Confirmed dates, or `unconfirmed`, and the Last validated line; the TASKS.md items in full; and for an existing app the AGENTS.md › Architecture rows. Mark what came from the human's brief `(from your brief)` and what you inferred `(inferred, please confirm)`.
2. **Ask:** "Approve this summary, or tell me what to change?"
3. Write nothing until the human approves a summary of all of it (`design.md` › Summary and approval); a chat message or an "Other" answer before then re-opens the options. Then write all of it; it goes into the install commit (section 10). The records gate doesn't judge the record files in the commit that installs it, so onboarding itself needs no registered summary; a record file added in a later commit is judged.

Tell the human once how approving works: they are shown the lines of a summary with an id, and they answer with an approval word (`approve`, `yes`, `ok` and the others in `tools/check.cfg` › `[approval] words`; the seed lists them). Ask whether they want other words as well, in their own language say, and write the answer to `[approval] words`; settings in the install commit aren't judged either.

## 6. Choose stack

Ask the human which stack the project uses (or will use):
- **TypeScript** (React, React Native, Node): the check runs `tsc`, `eslint` and `vitest`/`jest`.
- **Flutter**: the check runs `flutter analyze` and `flutter test`.
- **Python**: the check runs `pyright`/`mypy` and `pytest`.
- **None / other**: only the UI purity and secrets checks run; write `tools/check.local.sh` for anything custom.

Record the answer in `tools/check.cfg` › `[project] stack`. Also set `[ui] dirs` and `[data] dirs` (see step 7).

## 7. Project facts

Fill in `AGENTS.md`:
- **Name and pitch:** one sentence.
- **Project facts:** stack, platforms, storage, API.
- **Layout table:** the real folders. UI layer (screens, pages, components), Logic layer (services, hooks, stores), Data layer (api, repositories, storage). Delete rows that don't apply.
- **Architecture table:** one row per significant system (from step 5).

Fill in `tools/check.cfg`:
- `[ui] dirs`: space-separated list of UI-layer folders (e.g. `src/screens src/pages src/components`).
- `[data] dirs`: space-separated list of data-layer folders (e.g. `src/api src/repositories src/storage`).
- `[scan] skip`: third-party folders, generated code (e.g. `node_modules dist build .dart_tool`).
- `[security] every`: how many built items after the last security assessment `/next-task` proposes the next one (`.app-director/procedures/security.md`); the seed says 10. The human can decline a proposal. Leave it unless the human wants assessments proposed more or less often. An assessment also runs before a release when something was built since the last report, or when there is none yet.
- `[records] bugs`: ask once which bugs you may file as `todo` without the human's approval (`.app-director/rules.md` › Doing the work, the bugs rule). `cited` (recommended): a bug that names the brief heading or the confirmed story whose behaviour it restores; any other bug is `proposed`. `all`: every bug you file. `none`: no bug, so every one is `proposed`. Write the answer to `[records] bugs`; changing it later needs the human's approval.
- `[stories] every`: how many built items after the last validation of the user stories `/next-task` proposes the next one (`.app-director/procedures/design.md` › Validate the stories); the seed says 10. The human can decline a proposal. Leave it unless the human wants the stories validated more or less often.

Fill in `tools/ui_capture.cfg` › `[web]` when the app has a web UI (Flutter web included): `base_url`, the address of its dev or test server on this machine (such as `http://localhost:5173`), and `start_command` if capture should start it. Leave `base_url` empty for a native Flutter, mobile or desktop app: capture isn't available for those yet. The catalog (`tools/ui/screens.mjs`) starts with the root route; capture needs Node 20 or newer and, once per clone, `cd tools/ui && npm install && npx playwright install chromium`. Offer that install; it is never needed for the check.

## 8. Ownership and project rules

Tell the human that the framework's rules include an OWASP baseline (the OWASP Top 10 (2025), and the API Security Top 10 (2023) for an API) that every app meets and no project setting turns off; only an accepted line in `product/decisions.md` naming the OWASP item and why can deviate from it. A security assessment (`/security`) checks what is built against it: `/next-task` proposes one every `[security] every` built items (the human can decline), and it runs before a release when something was built since the last report or none exists yet. Don't offer it as a choice.

### Work-area ownership interview
For each area below, state the default and ask the human whether they want to own it. Record the result in AGENTS.md › Ownership (create that section now with a table). A human-owned area means the agent uses placeholders when it needs something from there; it never makes the real thing.

| Area | Default | Agent placeholder when human owns it |
|---|---|---|
| **Frontend / UI code** | agent | minimal functional component, commented for redesign |
| **UI / screen layout** | agent, or `director designs (director/ui/), agent builds` | minimal functional component, commented for redesign |
| **Business logic / services** | agent | stub service returning hard-coded data with `// PLACEHOLDER` comment |
| **Backend / API** | agent | stub endpoint returning mock data, documented |
| **Database schema / migrations** | agent | schema with `// PLACEHOLDER` on new fields; migration stub |
| **Visual design / assets** | human | `<img src="placeholder.svg" alt="[PLACEHOLDER: describe asset]" />` or equivalent |
| **Copy / user-facing text** | agent | `"[PLACEHOLDER: describe the text]"` string constant |
| **Testing** | agent | tests written for every `(test)` outcome |
| **Infrastructure / deployment** | human | config stub with `# PLACEHOLDER` on values the human must set |

### Designing screens by drawing
Ask once, in the UI / screen layout row of the table above: do they want to design screens by drawing over screenshots of the running app (`/ui-design`; free Excalidraw, no account)?
- **Yes:** the row becomes `director designs (director/ui/), agent builds`, with the same placeholder. Offer `director/` (below) with `director/ui/` (the `--director-ui` command there), and tell them the loop: `/ui-design capture` writes a starter drawing per screen, they draw and save it as `director/ui/<screen>.excalidraw`, and `/ui-design process <screen>` turns it into the screen's spec.
- **No:** the row stays `agent` and nothing else changes. Capture, the layout lint and the catalog still work. No open question and no item is added: drawing is optional, never a prerequisite.

### Protected workspace
If the human owns any area, or wants a space the agent will never touch: offer to create `director/`. The agent reads files there for context (mockups, brand assets, reference images, notes, third-party API specs) but never creates, modifies or deletes anything inside it.

If they want it:
1. Run `bash "$ADIR/install.sh" --director .`. It makes `director/` and a `director/README.md` that says what the folder is and that the agent won't touch it, only where they're missing. Don't make them with your own tools: the guards refuse an assistant's writes in `director/`.
2. Ask whether to gitignore it (for large binary assets) or commit it (for design docs and notes). Update `.gitignore` accordingly.
3. Add a row to AGENTS.md › Ownership: `director/ (human's workspace, read-only for the agent)`.
4. If they want to design screens by drawing over screenshots (`/ui-design`), also run `bash "$ADIR/install.sh" --director-ui .`, which adds `director/ui/`.

### Workflow defaults
- Commits: the agent proposes and the human approves.
- Model sizing: **recommend on.** Follow `refresh-model-sizing.md`: it checks whether the assistant supports per-subagent model selection, presents the defaults, asks the director to confirm or adjust, and writes the five-entry block. If the assistant can't select models per subagent, it says so and skips the block. The director can run `/refresh-model-sizing` at any time to update the entries.
- Reviews: by default after `L` and `XL` items, and after `M` items that change stored data schemas or public API contracts.

## 9. Validation template

Fill `validation/TEMPLATE.md`: replace each `{{FLOW_N}}` with one section per core flow from the brief (usually 3-5 flows). Each section gets a fixed description, a Works/Broken checkbox pair, and a notes line. Keep the wording stable: changing it makes earlier results incomparable.

If the flows aren't decided yet, leave the placeholders and add an agent item "Fill the validation template's flow sections" that depends on the core-flow question.

## 10. Verify and commit

1. Run `bash tools/check.sh` and report the result.
2. Search for `{{` with `git grep -n "{{" -- '*.md'`. Only postponed template flows may remain, and only if an item exists for them. `git ls-files -o -i --exclude-standard -- '*.adir-new' | grep '\.adir-new$'` must print nothing (the grep drops nested clones, which `ls-files` lists as directories).
3. Walk through the checks in `.app-director/procedures/align.md`. List the mechanical fixes it finds, and write them after the human approves them; they go into the install commit.
4. List every file created, changed or deleted (`git status`). Then run `git config user.name` and `git config user.email`. If one prints nothing, ask the human which to use, say that both are saved in every commit, and set them for this project only once they answer (`git config user.name "<name>"`, without `--global`). Don't guess them.
5. **Commit it all in one commit, after the human approves.**
   - Stage the files: `git add` only the files created or changed.
   - Mark scripts executable: `git add --chmod=+x -- tools/*.sh .githooks/pre-commit .githooks/pre-push .githooks/commit-msg`, plus `.claude/hooks/*.sh` (there with the Claude Code adapter only).
   - Use the message `chore: install App Director <version>` (or `upgrade to`).
6. **The pre-commit hook.**
   - If the check passes, run `bash tools/setup-clone.sh`, which installs it, the pre-push hook and the commit-msg hook.
   - If the check fails, leave the hook off and add an item: "Install the pre-commit hook once the check passes (`bash tools/setup-clone.sh`)".
7. **Tell the human:**
   - what needs their confirmation (inferred decisions, open questions);
   - how to use it: "do the next task", "let's design…", "validate the user stories", "let me try … in a prototype", "prepare an acceptance check", "check the docs are aligned", "research which library fits…", "capture the screens", "run a security assessment" (in Claude Code also `/next-task`, `/design`, `/prototype`, `/research`, `/ui-design`, `/acceptance`, `/align`, `/security`, `/drift-reset`, `/prune`, `/release`);
   - align often, and reset when you have to: a drift reset ("run a design drift reset") is for when the same conflict keeps coming back, and only they start one;
   - with the Claude adapter: to restart Claude Code, because skills, hooks and permissions load at session start;
   - that every new clone needs `bash tools/setup-clone.sh`.
8. With `openclaw` among the assistants, go on to step 11. Onboarding isn't done before the doctor passes.

## 11. OpenClaw (only when it is one of the assistants)

OpenClaw needs a plugin and four agents in its own config, outside the project: the agent the human talks to and the builder, reviewer and researcher it starts. That config belongs to the human. Everything here runs as the user OpenClaw runs as; when that is another user than yours, the human runs the commands there and tells you what they printed.

1. **Name the agent and choose its model.** Propose a short id, such as the app's name, and let the human choose. Never propose yourself or another agent the human has for other things, such as OpenClaw's `main`: the setup ties the agent to this project and turns off its memory search. An agent whose `cwd` is already this project keeps its id. Ask also which model these agents use: `openclaw models list` names those OpenClaw has. When it isn't OpenClaw's default, add `--model <provider/model>` to the commands in the next two steps, and it is set for all four.
2. **Programs.** Run `node .openclaw/setup.mjs --agent <id>`. It changes nothing in OpenClaw. It lists the programs the workflow and the app's stack need, such as Git, bash and gitleaks, each with the folder it is in on this machine. OpenClaw often runs with a shorter list of program folders than a terminal has, so these folders are saved for these agents. Show the human the list and have them confirm it:
   - **Is each the right one,** where a machine has several? To use another, they put its folder first in the agent's `tools.exec.pathPrepend` in OpenClaw; setup keeps what is there.
   - **Is one missing?** They install it, and you run the command again. One marked optional can be left out.
   - **Does the app use another program?** Add `--also <name,name>` to this command and to the one in step 3.
3. **Print or apply.** The same command printed the config change and the commands. Show both, say what they do, and ask the human which they want. They install the App Director plugin, let it read the messages to these agents so that it sees a typed approval, and add or update these four agents only. Each agent gets a workspace, which is a folder outside the project for its temporary files. OpenClaw's own instruction files and memory search are turned off for these four, since the project holds the instructions and the records.
   - **Print:** they run the commands themselves.
   - **Apply:** you run `node .openclaw/setup.mjs --agent <id> --apply`. Only after their answer. If you are an OpenClaw agent and the plugin is already installed, it refuses that command, since these are the human's settings: give them the command to run in their terminal, and wait for what it printed.
   - **A model on their own machine or network?** The command then says that OpenClaw may give up on summarising a long conversation, which leaves the agent silent. Offer to raise that time limit: with `--summary-seconds 900` added, the command shows the change. Say that the setting holds for all their agents, not only these four, and add the option to the applied command only on their yes.
4. **Restart.** The human runs `openclaw gateway restart`: it stops what their other agents are doing, so never run it for them.
5. **Models.** Ask which OpenClaw models build here. Each needs a context window of 64K tokens or more, set in the model's server and in OpenClaw's `contextWindow` and `contextTokens` for it, the same number in both, since OpenClaw stops at the lower one: with 32K, the rules and the procedures alone fill it. Then write the Model sizing for OpenClaw block (`.app-director/procedures/refresh-model-sizing.md`). Commit it with the human's approval.
6. **Test the models and the setup.** Run `node .openclaw/doctor.mjs --models`. It runs each model through five short scenarios, which takes a while with a local model and costs tokens with a paid one: say so first. If you are an OpenClaw agent and it says that the test couldn't run, ask the human to run the same command in a terminal, in the project's folder and as the user OpenClaw runs as. A model that doesn't pass can read and answer, not build. The human can choose another, or let it build anyway with `node .openclaw/doctor.mjs --build-anyway <model>`, which they run themselves; say what the test found it misses.
7. **First session.** Ask the human to send the agent a message, such as "What's next?", and run `node .openclaw/doctor.mjs` again. It now also sees that the guards were active in that session, that the git identity is unchanged and that the session left nothing behind.
8. **Done** when the doctor ends with "All good". Fix what it names until it does, and tell the human about each `WARN`.
