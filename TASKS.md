# Tasks

This is App Director's own work queue, for developing the framework itself. It is fed by [Director-Driven Development](https://github.com/Freakling/Director-Driven-Development)'s orchestrator through pull requests. `project/TASKS.md` is a different file: the template shipped to adopters, which never receives these items.

Item format: `framework/.app-director/tasks.md`. Queue order is priority; reorder by moving items.

**Next IDs:** T72 · B51 · R1

## Queue

### B50 · Twelve checks of the self-test never run · done · XS · agent · med
- Touches: selftest.sh, TASKS.md
- Repro: run `bash selftest.sh` and read its output → expected: every check runs and is counted / actual: twelve checks of the approvals print "expect_line: command not found" or the same for expect_no_line, and aren't counted, and the run still ends with 0 failed
- Brief: (none)
- Source: Director-Driven-Development B127

### T71 · The setup check warns when a slow local model has too little time to summarise a long conversation · done · S · agent
- Depends on: -
- Touches: framework/.openclaw/openclaw.mjs, framework/.openclaw/doctor.mjs, framework/.openclaw/setup.mjs, tests/openclaw-scripts.mjs, ONBOARDING.md, CHANGELOG.md, TASKS.md
- Done when: when a model the project's agents use is served on the user's own computer or network and OpenClaw's time limit for summarising is at its default or lower, the doctor warns that a long conversation can stop without a message, and names the setting and a higher value (test) · onboarding offers to raise it, shows the change first and makes it only on the user's yes (test) · a model in the cloud, or a limit already raised, gives no warning (test) · the selftest passes (check)
- Brief: (none)
- Source: Director-Driven-Development T417

### B49 · An approval typed in OpenClaw's own chat page is never recorded · done · S · agent · high
- Touches: framework/.openclaw/plugin/core.js, tests/openclaw-plugin.mjs, CHANGELOG.md, TASKS.md
- Repro: in OpenClaw's own chat page, have the project's agent register a record summary and type `ok S<n>` → expected: the approval is recorded, as `design.md` says / actual: the summary stays registered and nobody is told why, because the plugin asks for a sender and OpenClaw names none for its own chat page, only the device it has checked
- Brief: (none)
- Source: Director-Driven-Development B126

### B48 · A builder in OpenClaw can be cut off by a time limit · done · XS · agent · med
- Touches: framework/.app-director/procedures/next-task.md, framework/.openclaw/plugin/core.js, tests/openclaw-plugin.mjs, CHANGELOG.md, TASKS.md
- Repro: in OpenClaw, let the project's agent start a builder for an item whose commands wait for the human's answer → expected: the builder works until it reports / actual: neither the procedure nor the plugin names a time limit, so the agent picks one, the waiting counts, and the builder is stopped with half-written files and no report
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B125

### B47 · In OpenClaw on Windows, the agents are taught commands that OpenClaw refuses · done · S · agent · high
- Touches: framework/.openclaw/plugin/core.js, framework/.claude/hooks/guard-commands.sh, tests/openclaw-plugin.mjs, CHANGELOG.md, TASKS.md
- Repro: on Windows, let the project's agent in OpenClaw commit with `git commit -m 'fix: the change (T5)'`, or run `cd <the project>; ls tests; ls tools` → expected: the agent is told forms that OpenClaw accepts, and a refusal names a command that works / actual: the plugin teaches single quotes, which OpenClaw refuses around round brackets, its hint names both commands joined with `;`, and the guard suggests a heredoc. OpenClaw refuses all three, and the agent tries one form after another until its context is full
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B124

### B46 · The project's skills aren't in the menu OpenClaw opens at `/` · done · S · agent · med
- Touches: framework/.openclaw/setup.mjs, framework/.openclaw/doctor.mjs, tests/openclaw-scripts.mjs, CHANGELOG.md, TASKS.md
- Repro: after onboarding, open a chat with the project's agent in OpenClaw and type `/des` → expected: `/design` and the project's other skills are offered, for this agent only / actual: only OpenClaw's own are, because the menu lists the skills of the agent's workspace, and the project's are in `.agents/skills`
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B123

### B45 · The model test always fails when an OpenClaw agent starts it · done · S · agent · high
- Touches: framework/.openclaw/qualify.mjs, framework/.openclaw/doctor.mjs, ONBOARDING.md, tests/openclaw-scripts.mjs, CHANGELOG.md, TASKS.md
- Repro: on Windows, let an OpenClaw agent run `node .openclaw/doctor.mjs --models` → expected: each session that answered is judged, also when OpenClaw can't clean up after it, and when none can be judged the doctor says to run the test in a terminal / actual: "the test couldn't run: Agent exec cleanup failed: Agent runtime cleanup did not settle", though the model had answered
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B122

### B44 · Onboarding doesn't check git's name and email before the first commit · done · XS · agent · low
- Touches: ONBOARDING.md, CHANGELOG.md, TASKS.md
- Repro: run onboarding as a user without a git name and email, such as OpenClaw's own Windows account → expected: onboarding asks for them before it proposes the install commit / actual: the approved commit fails with "Author identity unknown", and the human is asked after they said yes
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B121

### B43 · The OpenClaw setup doesn't give the four agents the model the human chose · done · S · agent · med
- Touches: framework/.openclaw/setup.mjs, ONBOARDING.md, tests/openclaw-scripts.mjs, CHANGELOG.md, TASKS.md
- Repro: follow onboarding's OpenClaw section and choose a model that isn't OpenClaw's default → expected: setup sets it on the four agents / actual: only the Model sizing block in AGENTS.md is written, and the agents keep OpenClaw's default model
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B120

### B42 · Onboarding turns the human's general OpenClaw agent into the project's agent · done · XS · agent · med
- Touches: framework/.openclaw/setup.mjs, ONBOARDING.md, tests/openclaw-scripts.mjs, CHANGELOG.md, TASKS.md
- Repro: run onboarding from OpenClaw's `main` agent, which the human also uses for other things → expected: it proposes a new id, such as the project's name, and no other agent changes / actual: it proposes `main`, and setup would tie that agent to the project's folder and turn off its memory search
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B119

### B41 · The four OpenClaw agents have no display name, so OpenClaw shows them all as "Assistant" · done · S · agent · med
- Touches: framework/.openclaw/setup.mjs, framework/.openclaw/doctor.mjs, tests/openclaw-scripts.mjs, CHANGELOG.md, TASKS.md
- Repro: run `node .openclaw/setup.mjs --agent shop --apply` and open OpenClaw's agent menu → expected: the first has the project's name and the other three also their role, such as "Shop Builder", and a name the human gave stays / actual: four agents called "Assistant", because setup sets no `identity.name`
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B118

### B40 · The OpenClaw doctor doesn't see a `contextTokens` limit below the model's context window · done · S · agent · med
- Touches: framework/.openclaw/doctor.mjs, ONBOARDING.md, tests/openclaw-scripts.mjs, CHANGELOG.md, TASKS.md
- Repro: in OpenClaw, give a model `contextWindow` 102400 and `contextTokens` 49152, and run the doctor → expected: it says that OpenClaw stops at the lower number / actual: it compares only `contextWindow`, and the conversation is summarised far too early
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B117

### B39 · A few rare commands still get past the command guard · done · S · agent · low
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md, TASKS.md
- Repro: give the guard `cd nowhere; rm -rf .` in the project's folder, `f() (rm notes.md); cd director; f`, or a force push as the text of an alias or piped into `xargs -0 bash -c` or `coproc bash` → expected: refused / actual: they pass; `gh api repos/a/b/merges` with a base and a head, and the GraphQL `mergeBranch` → expected: asked / actual: they pass
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B113

### B38 · The command guard refuses a plain push in a repository with many branches · done · S · agent · med
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md, TASKS.md
- Repro: in a repository with 2000 branches, give the guard `git push origin topic a b c d` → expected: it passes, in well under a second / actual: after 6 to 8 seconds it's refused as too long to read in time
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B116

### B37 · Onboarding tells an OpenClaw agent to run a setup command its own guard refuses · done · XS · agent · low
- Touches: ONBOARDING.md, CHANGELOG.md, TASKS.md
- Repro: in a project whose OpenClaw plugin is installed, upgrade from an OpenClaw agent and follow ONBOARDING.md to the Apply step → expected: the agent asks the human to run `node .openclaw/setup.mjs --agent <id> --apply` / actual: the step told the agent to run it, and the plugin refuses it
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B114

### B36 · The doctor's model test crashes when Windows still holds its temporary folder · done · S · agent · med
- Touches: framework/.openclaw/openclaw.mjs, framework/.openclaw/qualify.mjs, tests/openclaw-scripts.mjs, CHANGELOG.md, TASKS.md
- Repro: on Windows, run `node .openclaw/doctor.mjs --model <model>` and let a session hang until the time limit → expected: it counts as a missed try and the test goes on / actual: the test stopped with `EPERM, Permission denied` and gave no result
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B115

### B35 · The prototype procedure doesn't say how to open a prototype's session in OpenClaw · done · S · agent · low
- Touches: framework/.app-director/procedures/prototype.md, selftest.sh, CHANGELOG.md, TASKS.md
- Repro: in OpenClaw, ask for `/prototype quick-add` and follow Start, step 4 → expected: the steps to talk to an agent in the new folder / actual: it named Claude Code only, and the plugin refuses a session started in another folder
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B95

### B34 · The doctor's model test runs without the programs setup saved · done · XS · agent · low
- Touches: framework/.openclaw/doctor.mjs, framework/.openclaw/qualify.mjs, tests/openclaw-scripts.mjs, CHANGELOG.md, TASKS.md
- Repro: in a terminal without Git's bash on its PATH, run `node .openclaw/doctor.mjs --models` → expected: the test agents find the programs setup saved for the project's agents / actual: they had only the terminal's PATH, so a model could fail for want of bash
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B106

### B33 · After an approval, the notice says no approval covers lines while they are being written · done · S · agent · low
- Touches: framework/.claude/hooks/record-watch.sh, framework/tools/records.sh, selftest.sh, CHANGELOG.md, TASKS.md
- Repro: approve a summary, then write only some of its lines → expected: the notice says the approval is in place and which approved lines are still missing / actual: it said that no approval of the human's covers them
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B109

### T70 · Merging a pull request asks first · done · S · agent
- Touches: framework/.claude/hooks/guard-commands.sh, framework/.app-director/rules.md, README.md, selftest.sh, CHANGELOG.md, TASKS.md
- Done when: `gh pr merge`, and the same through `gh api`, ask the human first, as a push to main does (test) · reading a pull request doesn't ask (test) · the selftest passes (check)
- Brief: Scope › Planned framework changes
- Stories: none
- Source: Director-Driven-Development T382

### B32 · A push that names many branches can be refused as too long on a busy machine · done · S · agent · low
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md, TASKS.md
- Repro: with the machine busy, give the guard a `git push` with nine words → expected: judged as quickly as a push with two / actual: it started git twice per word in each of three readings, which can pass the guard's 6 seconds
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B102

### B31 · A commit message that puts a reader's name before a secret file's is refused · done · S · agent · low
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md, TASKS.md
- Repro: give the guard `git commit -m` with a message that says "more" and then names an env file → expected: it passes, since a message reads nothing / actual: refused as a read
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B105

### B30 · Rarer ways to run printed text or a moved folder get past the command guard · done · S · agent · low
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md, TASKS.md
- Repro: give the guard `bash <(echo '...')`, `echo '...' > >(bash)`, `echo '...' | bash -c 'bash'` or `f() { echo '...'; }; f | bash` with a force push as the text, or `f() { rm notes.md; }; cd director; f` → expected: refused / actual: they passed
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B107

### B29 · After a cd to a folder that doesn't exist, the command guard loses track of the folder · done · S · agent · low
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md, TASKS.md
- Repro: with no `director/art`, give the guard `cd director; cd art; rm a.md` → expected: refused, since the shell is still in `director/` / actual: it passed
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B110

### B28 · In OpenClaw on Windows, nothing tells the agent how to write the Approved line in PowerShell · done · S · agent · med
- Touches: framework/.openclaw/plugin/core.js, tests/openclaw-plugin.mjs, CHANGELOG.md, TASKS.md
- Repro: in OpenClaw on Windows, commit approved lines with the `Approved:` line quoted as in Bash → expected: the commit goes through / actual: PowerShell split the line at its inner quotes and git failed with a pathspec error
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B108

### B27 · In OpenClaw, agents get stuck on `cd <folder> && bash tools/check.sh` · done · S · agent · med
- Touches: framework/.openclaw/plugin/core.js, tests/openclaw-plugin.mjs, CHANGELOG.md, TASKS.md
- Repro: an OpenClaw agent in its project's folder runs `cd <that folder> && bash tools/check.sh` → expected: it is told that it is already in the folder and to run `bash tools/check.sh` alone / actual: OpenClaw answered "approval cannot safely bind this command", also when the human would have said yes
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B111

### B26 · In OpenClaw on Windows, running a script by its path looks like a pass · done · S · agent · med
- Touches: framework/.openclaw/plugin/core.js, tests/openclaw-plugin.mjs, CHANGELOG.md, TASKS.md
- Repro: on Windows, an OpenClaw agent runs `tools\check.sh` by its path, with no `bash` in front → expected: the call is refused, with `bash tools/check.sh` as the command to use / actual: it printed nothing and ended cleanly, which the model reported as a pass
- Brief: Scope › Planned framework changes
- Source: Director-Driven-Development B112

### B25 · A command piped into a shell, and a cd in a function or a case, get past the command guard · done · M · agent · med
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, tests/openclaw-plugin.mjs, CHANGELOG.md
- Repro: give the command guard `echo 'git push --force' | bash`, `f() { cd director; rm notes.md; }; f`, `case x in x) cd director; rm notes.md;; esac`, `sudo -u x git rebase main`, or the PowerShell command `(cd director); Remove-Item notes.md` → expected: refused / actual: they passed
- Source: Director-Driven-Development B101
- Brief: Scope › Planned framework changes

### T69 · In OpenClaw: a workspace for temporary files, no memory, and programs the agents can find · done · L · agent · high
- Touches: framework/.openclaw/setup.mjs, doctor.mjs, openclaw.mjs, programs.mjs, plugin/core.js and plugin/index.js, ONBOARDING.md, README.md, PRIVACY.md, tests/openclaw-plugin.mjs, tests/openclaw-scripts.mjs, CHANGELOG.md
- Done when: setup fills each project agent's workspace with short files of ours, keeps a file that is already there, and turns off OpenClaw's instruction files and memory search for these agents only (test) · the agents are told that temporary files go in their workspace and everything of the app in the project (test) · setup finds the programs the workflow and the app's stack need, lists them with their folders, and saves the folders for these agents, keeping any already set (test) · the doctor names a program an agent can't run, a leftover first-run file and a setting that differs, each with its fix (test) · onboarding shows the user the programs and has them confirm (check) · in a real OpenClaw with default settings and only Windows' own PATH, an agent runs `bash tools/records.sh`, puts a temporary script in its workspace and leaves git status clean (check) · the selftest passes (check)
- Source: Director-Driven-Development T385
- Brief: Scope › Planned framework changes
- Stories: none

### B24 · A long script outlasts the command guard and runs unjudged · done · M · agent · high
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Repro: give the command guard a 17 KB `bash <<'E'` body with many `$(...)` that ends in `git push --force` → expected: refused within the hook's 10 seconds / actual: no answer after 25 s, and a hook that times out blocks nothing
- Source: Director-Driven-Development B100
- Brief: Scope › Planned framework changes

### B23 · A `<<E` in a commit message hides the commands after it from the command guard · done · S · agent · high
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Repro: give the command guard `git commit -m 'see <<E'`, then the line `git push --force`, then the line `E` → expected: refused / actual: it passed as a heredoc's text
- Source: Director-Driven-Development B99
- Brief: Scope › Planned framework changes

### T68 · The README says App Director is for apps of any size · done · XS · agent
- Touches: README.md, CLAUDE.md, CHANGELOG.md
- Done when: neither calls it a workflow for small apps (check) · the selftest passes (check)
- Source: the director, in Director-Driven-Development
- Brief: none
- Stories: none

### B22 · A cd inside parentheses moves the commands after them in the command guard · done · S · agent · med
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Repro: give the command guard `(cd src && ls); rm director/notes.md` → expected: refused / actual: it passed; and `(cd director && ls); rm src/a` → expected: passes / actual: refused
- Source: Director-Driven-Development B98
- Brief: Scope › Planned framework changes

### B21 · In OpenClaw, a path that ends in `</arg_value>>` passes the file guards · done · S · agent · high
- Touches: framework/.openclaw/plugin/core.js, tests/openclaw-plugin.mjs, CHANGELOG.md
- Repro: in OpenClaw, have a session write `product/brief.md</arg_value>>` or read `.env</arg_value>>` → expected: refused, as without the ending / actual: OpenClaw strips the ending after the plugin has judged the path, so the brief was changed and the credentials were shown (run in OpenClaw 2026.12.16)
- Source: Director-Driven-Development B94
- Brief: Scope › Planned framework changes

### B20 · The command guard misses a wrapper inside a heredoc a shell runs · done · M · agent · high
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Repro: give the command guard `bash <<'E'` with `bash -c 'git push --force'` as its body, `bash <<< 'git push --force'`, `(cd src && ls); bash -c 'rm director/notes.md'` or `cd -- director && rm notes.md` → expected: refused / actual: they passed; and `rm build/*/*/*` → expected: passes / actual: refused as the approvals' folder
- Source: Director-Driven-Development B96
- Brief: Scope › Planned framework changes

### B19 · The guard of director/ and .git misses a shell's heredoc, and a cd before bash -c · done · S · agent · low
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Repro: give the command guard `bash <<'EOF'` with `rm director/notes.md` as its body, or `cd director && bash -c 'rm notes.md'` → expected: refused / actual: both passed; for `.git` only the second one did
- Source: Director-Driven-Development B91
- Brief: Scope › Planned framework changes

### B18 · Ways past the approval gate that the review of SaaSAllTheThings' copy found · done · M · agent · med
- Touches: framework/tools/records.sh, framework/.githooks/commit-msg, framework/.claude/hooks/guard-protected.sh, framework/.claude/hooks/guard-commands.sh, framework/.claude/hooks/record-watch.sh, ONBOARDING.md, selftest.sh, CHANGELOG.md
- Repro: (1) remove TASKS.md once its items are done or proposed, commit, and add it back with new `todo` items; (2) change a `proposed` item's outcome on a branch while main makes it `todo`, and merge without a conflict; (3) write `.app-director/state/records/S1.approval` in another worktree with the file tool; (4) `cd .app-director/state && cp x records/S1.approval`; (5) `if git fetch; then git cherry-pick abc123; fi`; (6) `bash <<'E'` with `bash tools/rec*.sh approve S1` as its body; (7) remove record-paths.sh and edit the decisions; (8) on Windows, change the line endings of the decisions to CRLF beside another record file → expected: 1 to 7 refused, 8 free / actual: 1 to 7 passed, and 8 was refused for lines that hadn't changed
- Source: Director-Driven-Development B92
- Brief: Scope › Planned framework changes

### B17 · A model can rewrite the check it is tested with, and setup reads a broken OpenClaw config as empty · done · S · agent · med
- Touches: framework/.openclaw/plugin/core.js, framework/.openclaw/setup.mjs, tests/openclaw-plugin.mjs, tests/openclaw-scripts.mjs, CHANGELOG.md, TASKS.md
- Repro: in the doctor's model test, have the model write `tools/check.sh` and run it; or run `setup.mjs --apply` with a config OpenClaw can't read → expected: the write is refused, and setup stops and says why / actual: both went through (reproduced with tests/openclaw-plugin.mjs and tests/openclaw-scripts.mjs; the new cases failed before the fix)
- Source: Director-Driven-Development B90
- Brief: Scope › Planned framework changes

### B16 · Onboarding makes director/ in a way the guards refuse once they are loaded · done · S · agent · low
- Touches: install.sh, ONBOARDING.md, selftest.sh, tests/openclaw-plugin.mjs, CHANGELOG.md
- Repro: run onboarding in a project whose hooks are already loaded and that has no `director/` → expected: the folder and its README are made / actual: the command guard and the file guard refuse both
- Source: Director-Driven-Development B85
- Brief: Scope › Framework features

### B15 · A write inside a substitution gets past the guards of director/ and .git · done · M · agent · med
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Repro: give the command guard `echo $(rm director/notes.md)` or `echo $(cp x .git/config)` → expected: refused, as without the substitution / actual: it passed
- Source: Director-Driven-Development B89
- Brief: Scope › Planned framework changes

### B14 · A session in OpenClaw can change another framework's plugin · done · S · agent · med
- Touches: framework/.openclaw/plugin/core.js, tests/openclaw-plugin.mjs, CHANGELOG.md
- Repro: with the App Director and Godot Director plugins in one gateway, have a session in an App Director project edit a file in OpenClaw's `extensions/godot-director` → expected: refused, as for `extensions/app-director` / actual: it passed
- Source: Director-Driven-Development B86
- Brief: Scope › Planned framework changes

### B13 · Ways past the guards and the approval in OpenClaw, and writes into .git in both assistants · done · M · agent · high
- Touches: framework/.openclaw/plugin/core.js, framework/.openclaw/plugin/index.js, framework/.claude/hooks/guard-commands.sh, framework/.claude/hooks/guard-protected.sh, tests/openclaw-plugin.mjs, selftest.sh, README.md, framework/.app-director/rules.md, CHANGELOG.md
- Repro: in OpenClaw, run `bash "$R" "$A" S7 --hook --word ok --by prompt` with `R=tools/records.sh` and `A=approve` in the exec call's `env`; or write `.git/hooks/pre-commit` with a file tool or `cp`, in Claude Code too → expected: refused / actual: it ran, so an approval was forged or the commit gate was gone
- Source: Director-Driven-Development B88
- Brief: Scope › Planned framework changes

### B12 · A push to main, a tag or a release combined with some commands doesn't ask · done · S · agent · med
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Repro: give the command guard `git push origin main; bash -c "echo hi"`, `git tag v2 && echo $(date)` or `gh release create v2 --notes "$(cat n.md)"` → expected: it asks, as for `git push origin main` alone / actual: it passed, since each reading of the command cleared the ask an earlier reading had added
- Source: Director-Driven-Development B84
- Brief: Scope › Planned framework changes

### B11 · A shell command can change director/ when the project is in Windows' temp folder · done · S · agent · low
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Repro: in a project under Windows' temp folder, with CLAUDE_PROJECT_DIR set to its C:/ path, give the command guard `rm director/notes.md` → expected: refused / actual: it passed, since Git Bash calls that folder /tmp and the two paths didn't match
- Source: Director-Driven-Development B82
- Brief: -

### B10 · Five ways past the approval gate for records, or a false block by it · done · M · agent · med
- Touches: framework/tools/records.sh, framework/.claude/hooks/record-paths.sh, framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Repro: delete `tools/check.cfg` in a commit and add it back with `bugs = all`; put a form feed before `[records]`; run `timeout 60 bash tools/rec*.sh approve S1`; set the brief's path to `product/./brief.md`; run `bash -n tools/*.sh` → expected: the first four refused or judged, the last passes / actual: the first four switched the gate off or forged an approval, and the last was blocked
- Source: Director-Driven-Development B83
- Brief: -

### T67 · The doctor names a context window too small to build in · done · S · agent
- Depends on: T66
- Touches: framework/.openclaw/doctor.mjs, tests/openclaw-scripts.mjs
- Done when: a model whose window is under 60,000 tokens fails the doctor, with the fix (test)
- Source: Director-Driven-Development T362, found in the trial: with 32K, a session filled its window with the rules and the procedures and built nothing
- Brief: -

### T66 · One onboarding for Claude Code and OpenClaw · done · M · agent
- Depends on: T65
- Touches: ONBOARDING.md, README.md, SKILL.md, skills/app-director/SKILL.md, install.sh, selftest.sh, CHANGELOG.md
- Done when: onboarding detects the assistants, confirms them, and for OpenClaw asks whether to print the config commands or apply them (check) · it ends with the doctor script passing (check)
- Source: Director-Driven-Development T361
- Brief: -

### T65 · A doctor script verifies the OpenClaw setup and the model · done · M · agent
- Depends on: T62, T63, T64
- Touches: framework/.openclaw/doctor.mjs (new), framework/.openclaw/qualify.mjs (new), framework/.openclaw/plugin/core.js, framework/.openclaw/plugin/index.js, framework/.openclaw/plugin/openclaw.plugin.json, tests/openclaw-plugin.mjs, tests/openclaw-scripts.mjs, README.md, CHANGELOG.md
- Done when: it reports the workspace outside the repo, `cwd`, skills found, guards active, git identity unchanged and a clean git status after a session, each with its fix (test) · it runs the qualification test, and a model that fails can't build unless the user has set the override, which warns (test)
- Source: Director-Driven-Development T360
- Brief: -

### T64 · Builder, reviewer and researcher as OpenClaw agents · done · M · agent
- Depends on: T61
- Touches: framework/.openclaw/setup.mjs (new), framework/.openclaw/openclaw.mjs (new), framework/.openclaw/plugin/core.js, framework/.openclaw/plugin/index.js, framework/.app-director/procedures/next-task.md, framework/.app-director/procedures/refresh-model-sizing.md, project/AGENTS.md, install.sh, tests/openclaw-plugin.mjs, tests/openclaw-scripts.mjs (new), selftest.sh, README.md, CHANGELOG.md
- Done when: each role starts through `sessions_spawn` in the repo with the model for the item's size (test) · the reviewer and the researcher can't write files or run commands that do (test)
- Source: Director-Driven-Development T359
- Brief: -

### T63 · Typing the approval word approves a records summary in OpenClaw · done · M · agent
- Depends on: T61
- Touches: framework/.openclaw/plugin/core.js, framework/.openclaw/plugin/index.js, framework/.app-director/procedures/design.md, install.sh, tests/openclaw-plugin.mjs, selftest.sh, README.md, CHANGELOG.md
- Done when: the director's own typed approval is recorded, and a message from a subagent, a schedule or another session never is (test) · any other message withdraws an unused approval, as in Claude Code (test)
- Source: Director-Driven-Development T358
- Brief: -

### B9 · A shell command can change files in director/ · done · S · agent · med
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Repro: in an app, give the command guard `rm -rf director/x` → expected: refused, as a write there with the file tools is / actual: it passes, in Claude Code and in OpenClaw
- Source: Director-Driven-Development B80
- Brief: -

### T62 · Pushes to main, tags, releases and git config ask the human first · done · M · agent
- Depends on: T61
- Touches: framework/.claude/hooks/guard-commands.sh, framework/.openclaw/plugin/core.js, framework/.app-director/rules.md, framework/.app-director/procedures/release.md, tests/openclaw-plugin.mjs, selftest.sh, README.md, CHANGELOG.md
- Done when: the guard asks before each of the four, which Claude Code shows as a permission prompt and OpenClaw as an approval request that runs the command only on a yes (test) · reading git's settings and pushing another branch don't ask because of this rule (test)
- Source: Director-Driven-Development T357
- Brief: -

### T61 · The OpenClaw plugin loads the rules and runs the guards · done · L · agent
- Depends on: T60
- Touches: framework/.openclaw/plugin/, install.sh, tests/openclaw-plugin.mjs, selftest.sh, README.md, CLAUDE.md, CHANGELOG.md
- Done when: a session gets the app's `AGENTS.md`, the rules and the skill triggers (test) · a call the guard scripts refuse is refused in OpenClaw, also inside a subagent, and a guard that can't run blocks the call (test) · the plugin acts only for agents whose `cwd`, or workspace without one, is an App Director project (test)
- Source: Director-Driven-Development T356
- Brief: -

### T60 · The installer takes the assistants to install for, OpenClaw among them · done · M · agent
- Touches: install.sh, selftest.sh, ONBOARDING.md, README.md, CLAUDE.md, CHANGELOG.md
- Done when: `install.sh --tools` takes `claude`, `openclaw`, both or `none`, installs only the chosen adapters, and an upgrade keeps the choice (test) · the selftest fails when a skill under `.agents/skills` differs from its Claude source, or the framework holds a second copy (test)
- Source: Director-Driven-Development T355
- Brief: -

### B8 · A push of main from a prototype worktree runs no check · done · S · agent · low
- Touches: framework/.githooks/pre-push, framework/tools/prototype.sh, framework/.app-director/procedures/prototype.md, README.md, selftest.sh, CHANGELOG.md, TASKS.md
- Repro: in an app with a failing check committed on `main`, `bash tools/prototype.sh start try`, then `git push origin main` in the prototype's worktree → expected: the push is checked like one from the main checkout, or refused there / actual: `main` holds no prototype commits, so the refusal doesn't apply, and the hook skips the check because the checkout is a prototype, so `main` is pushed unchecked
- Source: Director-Driven-Development B76
- Brief: -

### T59 · The procedures write records through the approved summary · done · M · agent
- Touches: framework/.app-director/rules.md, framework/.app-director/procedures/design.md, next-task.md, build.md, acceptance.md, align.md, research.md, ui-design.md, drift-reset.md, security.md, prune.md, prototype.md, framework/.claude/agents/builder.md, reviewer.md, researcher.md, README.md, ONBOARDING.md, selftest.sh, CHANGELOG.md, TASKS.md
- Done when: `design.md` › Summary and approval registers the summary, shows its lines word for word with its id, and writes and commits only after the approval, and every procedure that writes from a conversation points there (check) · `next-task.md` commits a decision's records at once, before the rebuild, and a run's final report lists each record written with its approval and every `proposed` item filed, from `bash tools/records.sh report` (check) · `build.md` and the three agents say that a builder, reviewer or researcher reports record text and never writes it (check) · the CHANGELOG has Upgrade steps: the hook wiring in `.claude/settings.json`, `bash tools/setup-clone.sh` for the new git hook, the settings in `tools/check.cfg`, and that lines already committed aren't judged (check) · the selftest passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T335

### T58 · Claude Code records the human's approval and guards the records · done · L · agent
- Touches: framework/.claude/hooks/record-approval.sh (new), framework/.claude/hooks/record-watch.sh (new), framework/.claude/hooks/record-paths.sh (new), framework/.claude/hooks/guard-protected.sh, framework/.claude/hooks/guard-commands.sh, framework/.claude/settings.json, framework/tools/records.sh, selftest.sh, CHANGELOG.md, TASKS.md
- Done when: the hook's header and the CHANGELOG say what a probe showed the hooks receive for a typed message, a dialog answer, a message typed while a dialog is open, a background subagent's report, another session's message and a scheduled prompt (check) · a prompt hook records an approval when the human's message is nothing but a word from `[approval] words`, alone for a summary registered since the previous message or followed by the summary's id, and the Approve option of a question dialog that names the summary counts too (test) · any other message withdraws an approval that isn't committed yet and tells the assistant that nothing may be written; with no summary waiting the hook prints nothing; only the approval is stored, never a message's text (test) · the file tools can't change `product/brief.md` or `product/decisions.md` without an open approval, never from a subagent, and never the approval state; the command guard refuses `records.sh approve` and a prompt the assistant schedules or sends that is only an approval word (test) · an approval counts only in the session that registered its summary, and a prompt that equals one the session has scheduled is never an approval (test) · the command guard refuses `git cherry-pick`, `git revert`, `git rebase` and `git am` (test) · after a file tool or a shell command changes a protected file, a hook tells the assistant at once which lines no approval covers, whatever wrote them (test) · the 2026-11-11 sequence, replayed against a fake repository, ends with no approval and a refused commit (test) · the guard's existing cases still pass, and the new hooks run on Git Bash and bash 3.2 (check) · the selftest passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T334

### T57 · `tools/records.sh` and a commit gate for records · done · L · agent
- Touches: framework/tools/records.sh (new), framework/.githooks/pre-commit, framework/.githooks/commit-msg (new), framework/tools/setup-clone.sh, project/tools/check.cfg, README.md, ONBOARDING.md, selftest.sh, CHANGELOG.md, TASKS.md
- Done when: `bash tools/records.sh summary <file>` registers the exact lines a summary adds and removes, per file, and prints its id, its hash and the lines (test) · `bash tools/records.sh approve <id>`, and `approve --staged` for the human's own edits, record an approval from the human's own terminal, and `approve <id> --hook` is the path for an assistant adapter's hook (test) · the pre-commit hook refuses a commit that adds or removes a line of `product/brief.md` or `product/decisions.md`, sets, changes or removes a confirmed story or the Last validated line, adds an item that isn't `proposed` (except a bug the bugs setting frees), moves a `proposed` item on, changes an item's `Done when`, `Repro` or `Question`, removes an item that isn't `done`, or changes a `[records]` or `[approval]` setting, unless an approval covers exactly those lines; it names the lines and what to do (test) · status changes, the escalation label, `Note:` lines, `Next IDs`, pruned `done` items, `unconfirmed` stories and `proposed` items pass, and so do lines a merge brings from a commit, and a prototype checkout (test) · an approval covers only the text registered: a changed summary, an approval older than its summary and an approval whose lines are already committed are refused (test) · the commit-msg hook refuses a commit that carries approved record lines and doesn't name the approval, with the line to add (test) · `bash tools/records.sh report` lists the approvals used since a commit and the `proposed` items (test) · the record paths come from `[records]` in `tools/check.cfg`, with the defaults when it has none, on Git Bash, bash 3.2 and BSD tools (test) · the selftest passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T333

### T56 · A `proposed` item status, the bugs rule, and what a message means · done · M · agent
- Touches: framework/.app-director/tasks.md, framework/.app-director/rules.md, framework/.app-director/procedures/next-task.md, framework/.app-director/procedures/design.md, framework/.app-director/procedures/review.md, framework/.app-director/procedures/research.md, framework/.app-director/procedures/security.md, framework/.app-director/procedures/align.md, project/tools/check.cfg, ONBOARDING.md, selftest.sh, CHANGELOG.md, TASKS.md
- Done when: `tasks.md` has the status `proposed`, an item the assistant filed by itself that no procedure picks or builds until an approved summary makes it `todo` (check) · `next-task.md` files a builder's `Found:` lines, review leftovers, research follow-ups and a failing full run as `proposed`, or as a `todo` bug where the bugs rule allows it, and never picks a `proposed` item (check) · the bugs rule is in `rules.md`, and `[records] bugs` in `tools/check.cfg` (`cited` by default, `all` or `none`) is asked at onboarding (check) · `rules.md` and `design.md` say that a complaint, an observation, a screenshot or a bug report means diagnose, propose and ask, that an unanswered question dialog is no answer, and that a run mode or a commit rule never authorises a record (check) · the selftest passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T332

### T55 · The check has a fast tier for every commit, a cache that says why it missed, and one check at a time · done · XL · agent
- Touches: framework/tools/check.sh, framework/tools/stacks/typescript.sh, framework/.githooks/pre-commit, framework/.githooks/pre-push, framework/.claude/hooks/stop-check.sh, framework/.app-director/rules.md, framework/.app-director/procedures/build.md, framework/.app-director/procedures/next-task.md, framework/.app-director/procedures/release.md, project/tools/check.cfg, README.md, ONBOARDING.md, framework/tools/prototype.sh, selftest.sh, CHANGELOG.md, TASKS.md
- Done when: `bash tools/check.sh --fast` runs UI purity, the secrets scan, tsc (incremental), eslint on the changed files and the tests related to the change (`vitest related`, `jest --findRelatedTests`, `[tests] fast-map`), and `bash tools/check.sh` is still the full tier (test) · `--due` says the full tier is due with no full pass, after `[tests] full-every` commits, or when a framework or `[tests] full-when` path changed (test) · a recorded result carries its tier and a list of its files, a fast pass never stands for a full one, and every miss and reuse names the result it compared with (test) · each tier has its own time limit (`timeout-fast` 300, `timeout-full` 3600, the old `timeout` as the full tier's), and a run past it exits 3 and says how to go on (test) · one check at a time per checkout: a second waits and reuses a matching result, a stale lock is removed and `CHECK_WAIT` caps the wait (test) · the pre-commit hook runs the tier `--due` names and reuses a builder's pass, the pre-push hook runs the full tier, and the Stop hook runs only the fast tier and ends the turn quietly while another check runs (test) · every run is a line in `check-runs.log` and ends with a summary (test) · `build.md`, `next-task.md`, `release.md` and `rules.md` name the tier each step runs, the full-every rule lives only in `rules.md`, and the `check.cfg` seed has the new `[tests]` keys with comments (check) · the entry sits under Unreleased, with upgrade steps, and `bash selftest.sh` passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T325

### T54 · The guard reads a quoted or backslash path to git or a shell as it reads the bare name · done · M · agent
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md, TASKS.md
- Done when: `"C:\Program Files\Git\bin\git.exe" -c core.pager=calc log` and `--upload-pack` with a quoted git path, and `"C:\Program Files\Git\bin\bash.exe" -c "git push --force"` and `C:\Git\bin\bash.exe -c ...`, are blocked as the bare names are, with their cases (test) · the selftest passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T294

### T53 · The selftest runs in far less time · done · L · agent
- Touches: selftest.sh, framework/tools/check.sh, CHANGELOG.md, TASKS.md
- Done when: `bash selftest.sh` finishes in under five minutes on this machine, with the same checks and output, measured before and after per section (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T283
- Note: met with the machine quiet: 283 s on the final files, with no other project running. With other projects holding the cores it isn't: 491 s in a run that had them for part of its length. Only Git Bash on Windows ran it; macOS and Linux weren't run.

### T52 · A heredoc's delimiter isn't read as a Python with nothing to run · done · S · agent
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md, TASKS.md
- Done when: a heredoc that ends in a line named `PY` or `python` passes, whether a script or another interpreter reads it, and a bare `python3` after a heredoc with another delimiter is still blocked (test) · the selftest passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development B66

### T51 · The guard blocks a Python with nothing to run · done · M · agent
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md, TASKS.md
- Done when: the guard blocks `python3 -`, `python`, `py -3` and the like with no script, no `-c`, no `-m` and nothing fed to it, bare, behind a path, a quote or a wrapper, in a chain, with a time limit or a redirect (test) · `python3 - < x.py`, a pipe into it, a script file, `--version` and `command -v python3` pass (test)
- Brief: -
- Stories: -
- Source: Director-Driven-Development B66

### T50 · A session reports processes that outlived the shell that started them · done · M · agent
- Touches: framework/.claude/hooks/orphan-report.sh (new), framework/.claude/settings.json, PRIVACY.md, README.md, selftest.sh, CHANGELOG.md, TASKS.md
- Done when: a new SessionStart hook, `orphan-report.sh`, added to the `startup|resume` entry in `settings.json` next to the release check with a timeout of 10, reads the process list (on Windows, where `uname -s` is `MINGW*`, `MSYS*` or `CYGWIN*`, from `powershell.exe -NoProfile -NonInteractive -Command` with `Get-CimInstance Win32_Process`, the age computed from `CreationDate` and a process with none skipped, under `timeout 8` when `timeout` exists; elsewhere from `ps -A -o pid=,ppid=,etime=,comm=`, with `etime`'s `[[dd-]hh:]mm:ss` read into seconds and `comm` reduced to its base name) and lists the processes named python, python3, python3.<n>, pythonw, py, node, bash, sh, godot* or chrome-headless-shell (any case, `.exe` dropped; `chrome-headless`, the name Linux cuts it to, too) that are an hour old or more and whose parent is gone (a ppid of 0 or 1, no row with that pid, or a parent row younger than the process): the oldest ten and how many more, as one line of JSON with `systemMessage` and `additionalContext` ("Tell the human this once, in your first reply, and don't stop them unless the human asks."), ages as `<n> h` up to 48 hours and then `<n> d`, names reduced to `[A-Za-z0-9._-]`, and nothing otherwise; every path ends in exit 0, `APP_DIRECTOR_ORPHAN_REPORT=0` exits at once, a missing or failing process tool prints nothing, it stops, signals and writes nothing, and it uses bash 3.2 and BSD tools (check) · `selftest.sh` runs a section against stand-in `uname`, `powershell.exe` and `ps`, with stand-in `kill`, `taskkill`, `pkill` and `killall` that no case calls: for the Windows and the `ps` shape an hour-old `python3.13` with a dead parent is listed, one with a live parent or 59 minutes old is not, one whose parent row is younger is, unlisted names (`notepad`, `sshd`) are not, eleven orphans print ten and `and 1 more` oldest first, a name with odd characters can't break the JSON, `[[dd-]hh:]mm:ss` reads right in all three shapes, and the off switch and a failed or missing process tool are silent with exit 0; `tools/check.sh` never runs it (check) · the installer installs the hook (check) · `PRIVACY.md` says the hook reads the names, ids and ages of the processes and names `APP_DIRECTOR_ORPHAN_REPORT=0`, and the README names the hook (check) · the entry sits under 1.14.0, with upgrade steps, and `selftest.sh` passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T310

### T49 · A session says when the project is behind the latest release · done · M · agent
- Touches: framework/.claude/hooks/release-check.sh (new), framework/.claude/settings.json, PRIVACY.md, README.md, selftest.sh, CHANGELOG.md, TASKS.md
- Done when: a new SessionStart hook, `release-check.sh`, wired in `settings.json` with matcher `startup|resume` and a timeout of 10, reads the installed version from the first line of `.app-director/manifest` (without any ` + unreleased ...` tail) and the latest from `.app-director/state/latest-release`, refreshed at most once a day (missing or a day old) with `git ls-remote --tags --refs` for `refs/tags/v*` under `timeout 5` when `timeout` exists, keeping the highest `v<major>.<minor>.<patch>` by numeric fields and ignoring other tags; a failed lookup keeps the old value and touches the file, so an offline machine pays for one try a day; when the latest is above the installed version it prints one line of JSON with `systemMessage` and `additionalContext` (the text, and "Tell the human this once, in your first reply."), otherwise nothing; every path ends in exit 0, `APP_DIRECTOR_RELEASE_CHECK=0`, a missing manifest or no version line exits at once, and the hook uses bash 3.2 and BSD tools (check) · `selftest.sh` runs a section against a stand-in git that records its calls: behind warns with the JSON, 1.9.0 against 1.14.0 warns and the reverse doesn't, equal and newer are silent, ` + unreleased (abc)` and a CRLF manifest read as their version, a fresh cache doesn't call git, a day-old cache calls it once, a failed git prints nothing and isn't asked again that day, other tags are ignored, the off switch and a missing manifest are silent, and `tools/check.sh` never runs it; the installer installs the hook and git ignores its cache (check) · `PRIVACY.md` says it sends nothing apart from the release check and has a Release check paragraph naming `APP_DIRECTOR_RELEASE_CHECK=0`, and the README names the hook and its privacy line (check) · the entry sits under 1.14.0, with upgrade steps, and `selftest.sh` passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T308

### T48 · The guard blocks any Python that reads its script from a heredoc · done · M · agent
- Touches: framework/.claude/hooks/guard-commands.sh, framework/.app-director/rules.md, selftest.sh, CHANGELOG.md, TASKS.md
- Done when: the guard blocks `python`, `python3` and `py`, path-qualified too, reading its script from a heredoc or a here-string, whatever the body, in place of the empty-body check, so the form with a quoted multi-line string before the delimiter is blocked, with a case for each form (test) · a script file fed data from a heredoc, `python -c`, `python -m` and a message that names the form still pass (test) · a bounded form (`timeout 60 python - <<E`) is blocked too (test) · `rules.md` › Commands that may run long says to put the script in a file and probe with `python3 --version` (check) · the entry sits under the 1.14.0 heading, with upgrade steps: none, and `bash selftest.sh` passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T309

### T47 · Subagents write no shell heredocs, and the background commands they leave are stopped · done · M · agent
- Touches: framework/.app-director/rules.md, framework/.app-director/procedures/build.md, research.md, review.md and next-task.md, framework/.claude/agents/builder.md, researcher.md and reviewer.md, CHANGELOG.md, TASKS.md
- Done when: `rules.md` › Doing the work has a Shell commands bullet: files are written with the file tools, never with a shell heredoc or an `echo` or `printf` redirect of multi-line content; a multi-line script goes in a file first; every shell call is one short command, and the only long runs are the check, a build and a host start, each with an explicit long timeout or in the background; a command moved to the background is stopped before a report or the end of a turn (check) · `build.md` says it before step 1, has a step before Report that stops a command moved to the background and never reports while one is alive, and a `Background:` line in the report (check) · `research.md` › Core procedure and `review.md` say it in one sentence each (check) · `next-task.md` › 3. Build stops what a subagent left in the background before it deletes `.app-director/state/building` and moves on, tool-neutral, with its In Claude Code bullet naming TaskStop; Review (step 6) and Research items point to it (check) · `builder.md`, `researcher.md` and `reviewer.md` each carry one line with the rule, their tools lists unchanged, and in `reviewer.md` the line goes after the drift-reset and security paragraph (check) · the entry sits under the 1.14.0 heading, with upgrade steps: none, and `bash selftest.sh` passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T307

### T46 · The selftest's UI capture section passes on every run, and a capture it kills leaves no browser behind · done · M · agent
- Touches: selftest.sh, CHANGELOG.md
- Done when: `bash selftest.sh` in App-Director passes five runs in a row on this machine, with the same checks and output (check) · the capture of the fixture web app gives the states that finish the shipped 60-second `setup_timeout`, and only the run of the state that never finishes uses 3 seconds, together with the screen after it, so it still fails at once and the run still goes on (check) · the check that kills a capture mid-run kills it once it is at work in the browser and stops the browser processes a kill leaves running on Windows, and the run's cleanup stops the app and the browser of a capture that never stopped them (check) · `framework/tools/ui` is unchanged · the entry sits under the 1.14.0 heading, with upgrade steps: none
- Brief: -
- Stories: -
- Source: Director-Driven-Development T304

### T45 · The hook timeouts are in seconds, as Claude Code reads them · done · XS · agent
- Touches: framework/.claude/settings.json, selftest.sh, CHANGELOG.md
- Done when: the guard's hook (guard-commands.sh) has a timeout of 10, each guard-protected.sh entry (Edit and Write) 5, and the Stop hook (stop-check.sh) 3600, all in seconds; the session-touched.sh entries are unchanged; the top-level `bash` block is gone, and the JSON is valid (check) · `selftest.sh` checks that every hook timeout in settings.json is at most 3600, the guard's at most 10, and that the file has no bash key (check) · the entry sits under the Unreleased heading, with upgrade steps
- Brief: -
- Stories: -
- Source: Director-Driven-Development T299

### T44 · The Stop hook runs the check only for the session that changed the code · done · M · agent
- Touches: framework/.claude/hooks/stop-check.sh, framework/.claude/hooks/session-touched.sh (new), framework/.claude/settings.json, framework/.app-director/rules.md, README.md, selftest.sh, CHANGELOG.md
- Done when: the Stop hook runs the project check only when this session itself wrote or edited a source file (any file but `*.md` and `.app-director/state/`, the hook's present rule) since its last passing check: a new PostToolUse hook, `session-touched.sh`, on Edit, Write, MultiEdit and NotebookEdit records the paths the tool touched in `.app-director/state/sessions/<session_id>.touched` (the hook input's `session_id`), and for Bash and PowerShell a PreToolUse snapshot of `git status --porcelain --untracked-files=all` and the same hook after the command record the source files that are new in the list or modified since (one `find -newer` for all of them); a session that touched only docs (`*.md`, product/, TASKS.md) never triggers the check; the builder marker, the fingerprint (the same failure isn't reported twice), `APP_DIRECTOR_STOP_CHECK=0`, the prototype exit and the exit 0 when tools/check.sh is missing keep working; no or a malformed `session_id` behaves as before; the session's record is removed when the check passes, and records older than a day are ignored and deleted (check) · in a design session that edits only Markdown while another session has uncommitted a source file in the same folder, the Stop hook exits at once without running the check, tested with scripted hook input; a session that edits a source file still gets the check and is blocked once on failure; a Bash command that creates a source file is recorded; a passing check removes the record; a record older than a day is ignored; no session_id behaves as before; settings.json wires the hook; both hooks use no bash 4 form or GNU-only flag; the installer installs the hook and git ignores the records; `selftest.sh` passes (check) · the entry sits under the Unreleased heading, with upgrade steps
- Brief: -
- Stories: -
- Source: Director-Driven-Development T296

### T43 · A quoted path with a space, or a backslash path, can't hide git from the guard · done · S · agent
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Done when: the guard blocks `"C:\Program Files\Git\bin\git.exe" push --force`, `& 'C:\Program Files\Git\bin\git.exe' push --force` and `C:\Git\bin\git.exe push --force` in the Bash and PowerShell tools, as it blocks the bare name; a command name quoted with a space or a path, or an unquoted backslash path that starts with a drive, `.`, `..`, `~` or two backslashes, is read as its last part without `.exe`, `.cmd` or `.bat`; `& 'C:\Program Files\Git\bin\git.exe' status`, `"C:\Program Files\Git\bin\git.exe" log -1`, a commit message naming the path, `echo "C:\Program Files\Git"` and `c\at README.md` still pass; `selftest.sh` passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T292

### T42 · The selftest's independent parts run side by side, and the guard cases run in lanes · done · S · agent
- Touches: selftest.sh, CHANGELOG.md
- Done when: `bash selftest.sh` in App-Director finishes in under five minutes on this machine, with the same checks and output, measured before and after per section (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T283

### T41 · The guard takes the fixes its ports found: a path-qualified git, a nested wait loop, a pause with a fraction, no flag from the environment and a long file body in time · done · M · agent
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Done when: the guard reads a path-qualified or `.exe` git (`/usr/bin/git push --force`, `git.exe push --force`, `GIT.EXE`) as git in every rule; the empty-heredoc probe reads its body line by line, so a heredoc of blank lines isn't empty, and `/usr/bin/python3` counts as `python3`; in the PowerShell tool a backslash at a line's end is a path separator, not a continuation, so `# c\` followed by `gh auth token` is blocked; the wait-loop reader ends a loop at the `done` that closes it, counting the `do` and `done` of nested loops, so `until [ -f done ]; do sleep 5; done` and `while true; do for f in a b; do :; done; sleep 5; done` are wait loops; a pause with a fraction (`sleep 600.5`, `Start-Sleep 280.5`) is a pause; the view flags (`vdep`, `vcov`, `vpx`, `vhang`) and the other state the hook reads before it sets it start empty, so `vhang=1` in the environment doesn't let `git push --force origin main` pass; the walks that read a command a character at a time skip the bodies nothing runs, PowerShell here-strings included, so a 29 KB heredoc and the same body in a here-string (900 lines of `$AnimationPlayer.play("walk_1")`) are judged well within the hook's 10 s limit, with a timed case for each shell failing above 5 s; the credential-print rules read the command without its messages, so a commit or `gh` message may name `gh auth token`; `selftest.sh` feeds the hook each case and passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T285

### T40 · Nothing is written until the director approves a summary of it · done · M · agent
- Touches: framework/.app-director/rules.md, framework/.app-director/procedures/design.md, framework/.app-director/procedures/research.md, framework/.app-director/procedures/next-task.md, framework/.app-director/procedures/drift-reset.md, framework/.app-director/procedures/ui-design.md, framework/.app-director/procedures/acceptance.md, framework/.app-director/procedures/align.md, framework/.claude/skills/design/SKILL.md, ONBOARDING.md, selftest.sh, CHANGELOG.md
- Done when: `rules.md` › The human decides has the bullet that nothing is written without the human's explicit approval, right after the design-call bullet; `design.md` holds an answer in the conversation instead of recording a part, has a Summary and approval section between For each question and Record each decision in one change, and its Finish writes and commits what the approved summary lists; the stories validation and the prototype harvest summarise before they write; `research.md` holds the note and its `R<n>` item until the summary is approved, in a design session and in a standalone `/research`; `next-task.md` › Report `blocked` records the design decision only after the summary is approved; `drift-reset.md` shows one summary with the decisions, the design diff and the rebuild plan (TASKS.md items included) before it writes, and a postmortem's chosen checks and items likewise; `ui-design.md` process step 5 records once the human approves a summary of the spec, the decision lines, the open questions and the item; `acceptance.md` summarises the `B` items, the story rewrites and ticks, the design findings and the Processed line before writing; `align.md` lists its mechanical fixes in the summary and writes one only after the approval; `ONBOARDING.md` writes the interview's records after the summary is approved; the design skill's description mentions the approval; `selftest.sh` checks the bullet, the section and each pointer, and the selftest passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T280

### T39 · The guard and the deny rules reach the PowerShell tool, and a continuation, a tab or a PowerShell read can't hide from it · done · M · agent
- Touches: framework/.claude/settings.json, framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Done when: the guard hook's matcher names `Bash|Monitor|PowerShell` and every Bash deny rule in `framework/.claude/settings.json` has a `PowerShell(...)` twin, with no PowerShell allow rule; the guard closes the gaps Director-Driven-Development closed in its B25, B27 to B40, B42 to B52, B55 and B60 (a line continuation, a tab, PowerShell's readers and backtick, comments, command substitutions, variables, shell wrappers, wait loops, heredoc bodies, git configuration and program flags, a quoted or capitalised name, Invoke-Expression), including the readings of a continued command (as written, as joined, and joined from each line after a comment), with every case in the selftest, run in parallel batches; the hook uses no bash 4 form (case conversion, a negative substring offset, a quoted replacement string); the selftest passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T276

### T38 · A quoted no-verify, an inline allow and a gate edit can't get a commit past the hooks · done · S · agent
- Touches: framework/.claude/hooks/guard-commands.sh, framework/.claude/hooks/guard-protected.sh, framework/.githooks/pre-commit, framework/tools/prototype.sh, selftest.sh, CHANGELOG.md
- Done when: the guard blocks `git commit` with `-n` or `--no-verify` quoted or split (`'-n'`, `"-n"`, `-""n`, `--no-ve''rify`), and a `--` that follows a word an option takes as its value doesn't end the flags (`git commit -m -- -n`); in a prototype the pre-commit hook blocks a staged line with `gitleaks:allow`, Edit and Write are refused on the hooks, the guard, `tools/prototype.sh`, `tools/setup-clone.sh` and the gitleaks allowlist files, and `prototype.sh harvest` and `list` name any of those that differ from main's; the selftest covers each; the entry sits under the 1.13.0 heading (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T271

### T37 · The guard reads a git command on any line · done · S · agent
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Done when: a git command that starts on a later line of a multi-line command, after a newline or a tab, reaches every git rule (`cd x` newline `git branch -D y`, and `cd x` newline, tab, `git log --output=/tmp/x`, are blocked); the selftest covers both and the plain multi-line forms that must still pass (`git status` newline `git log --oneline -3`, a heredoc commit whose body names the flags), and passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T268

### T36 · align reports bugs with no story · done · XS · agent
- Touches: framework/.app-director/procedures/align.md, selftest.sh, CHANGELOG.md
- Done when: align reports each `B` item that isn't done and has no `Stories:` line, security bugs included, recommending the story whose behaviour it restores, or `-`, and fills `Stories: -` only into `T` items; `selftest.sh` checks the new bullet and passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T267

### T35 · A prototype routine, apart from real building · done · L · agent
- Touches: framework/.app-director/procedures/prototype.md (new), framework/.claude/skills/prototype/SKILL.md (new), framework/tools/prototype.sh (new), framework/.githooks/pre-push (new), framework/.app-director/rules.md, framework/.app-director/tasks.md, framework/.app-director/procedures/design.md, framework/.app-director/procedures/build.md, framework/.githooks/pre-commit, framework/tools/setup-clone.sh, framework/.claude/hooks/stop-check.sh, framework/.claude/hooks/guard-commands.sh, framework/.claude/settings.json, README.md, ONBOARDING.md, selftest.sh, CHANGELOG.md
- Done when: a tool-neutral `prototype.md` procedure and a `/prototype` skill: `/prototype <name>` creates a git worktree beside the project on a new `proto/<name>` branch from the local `main` (no upstream; when `origin/main`, as last fetched, is ahead, it creates nothing and offers `git pull --ff-only`, which the director approves, or starting from main as it is), runs `bash tools/setup-clone.sh` there, writes and commits its `PROTOTYPE.md` (what we're trying, how it felt, what to keep), and starts or tells the director how to open a session in that folder; it refuses an invalid name and one whose branch or folder exists (check) · a prototype is a linked worktree on a `proto/` branch with `PROTOTYPE.md` at its root (`bash tools/prototype.sh here`); its session reads In a prototype session first, the loop in `rules.md` is off there (no items, records, builder or reviews), commits need no approval, the pre-commit hook skips the project check but keeps the staged secrets scan and blocks a commit while `.gitleaksignore` or `.gitleaks.toml` differs from main's, the Stop hook skips the check, the guard stays on, a pre-push hook refuses a `proto/` branch or any commit only a `proto/` branch has, and nothing is merged; `start` refuses unless main has the hooks committed and this clone has App Director's hooks and gitleaks, setup-clone installs the hooks even when a tool is missing, and every commit without gitleaks is blocked; where the app has a web UI, `/ui-design` captures before and after are offered (check) · `/prototype harvest <name>` in the main session reads the prototype's diff against main and its notes and runs the design procedure on them, proposing decisions, user stories and items that each name the prototype (`Prototype: proto/<name>`), built from main like any item with the builder reading the prototype's diff as a reference, and files nothing without the director; it then offers to remove the worktree, never forced (the guard blocks `git worktree remove --force` in any form, brace expansion and `$IFS` included), and, since the guard keeps branch deletion and overwrites with the director (`-D`, `-d` with force, `-M`, `-C`, `worktree add -B`), the director runs `git branch -D` themselves rather than the agent on their yes; `/prototype list` shows the prototypes; `rules.md`, the item format, the README and ONBOARDING describe it; `selftest.sh` checks the procedure, the skill, the hooks (a staged secret and a missing gitleaks are still blocked in a prototype, and every near miss runs the check), the guard and the script on throwaway repositories, one in a folder with a space, and passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T264

### T34 · User stories anchor every item · done · L · agent
- Touches: project/product/user-stories.md (new), framework/tools/stories.sh (new), framework/.app-director/tasks.md, framework/.app-director/rules.md, framework/.app-director/procedures/design.md, framework/.app-director/procedures/next-task.md, framework/.app-director/procedures/acceptance.md, framework/.app-director/procedures/align.md, framework/.app-director/procedures/build.md, framework/.app-director/procedures/ui-design.md, framework/.app-director/procedures/drift-reset.md, framework/.claude/skills/design/SKILL.md, framework/.claude/skills/align/SKILL.md, framework/.claude/settings.json, project/TASKS.md, project/tools/check.cfg, ONBOARDING.md, README.md, selftest.sh, CHANGELOG.md
- Done when: `project/product/user-stories.md` is a seed with a worked example: a header with the next story ID (`US-<n>`) and the date and commit the stories were last validated, the value in one paragraph per role, the roles, and a table per area with the ID, the story ("As a <role> I <do something>, so <why>") and the date the director confirmed it, or `unconfirmed` (check) · the item format gains `Stories:` (the IDs an item serves, or `-` for foundation, tooling and infrastructure), the TASKS.md seed shows it, `rules.md` names the file in "Each fact lives in one place", the design procedure drafts the stories a design needs and puts them to the director, and a feature item with no story gets one drafted before it is built (check) · the director validates on a cadence: `bash tools/stories.sh --due` counts built items since the Last validated commit against `[stories] every` (10 by default) as `tools/security.sh --due` does, next-task proposes the validation and names it in a run's final report, each acceptance check asks "still right?" of the stories behind its items, and align lists stories no item serves, feature items with no story and stories unconfirmed past the cadence; onboarding drafts a fresh app's stories from the interview and writes an existing app's from the code, unconfirmed; `selftest.sh` checks the seed, the field, the setting and the due count, and passes (check)
- Brief: -
- Stories: -
- Source: Director-Driven-Development T261

### T33 · The guard checks every file a read names for env, pem and key files · done · S · agent
- Touches: framework/.claude/hooks/guard-commands.sh, selftest.sh, CHANGELOG.md
- Done when: the guard hook blocks a shell read (`cat`, `head`, `tail`, `less`, `more`, `strings`) of a `.env` or `.env.<suffix>` file (not the committed templates), or of a `.pem` or `.key` file, when that file is any argument after the command, so a second file or an option before the path no longer lets it through (check) · `selftest.sh` feeds the hook those cases, both the blocked reads and the passed ones, and passes (check)
- Brief: -
- Source: Director-Driven-Development T257

### T32 · The .env rules cover .env.local and the other .env.* files · done · S · agent
- Touches: framework/.claude/hooks/guard-commands.sh, framework/.claude/settings.json, selftest.sh, CHANGELOG.md
- Done when: the guard hook blocks a shell read (`cat`, `head`, `tail`, `less`, `more`, `strings`) of `.env.local`, `.env.production` and the other `.env.<suffix>` files, and passes `.env.example`, `.env.sample`, `.env.template` and `.env.dist` (check) · the settings template denies the Read tool `.env.local`, `.env.development`, `.env.production`, `.env.staging`, `.env.test` and `.env.*.local`, each in its plain and `**/` form, which leaves the committed templates readable (check) · `selftest.sh` feeds the hook each case, fails when the template lacks one of the twelve Read rules, and passes (check)
- Brief: -
- Source: Director-Driven-Development T252

### T31 · The guard closes the git grep pager, the credential stores and the unscanned commits · done · M · agent
- Touches: framework/.claude/hooks/guard-commands.sh, framework/.claude/settings.json, framework/.githooks/pre-commit, selftest.sh, CHANGELOG.md
- Done when: the guard hook blocks `git grep -O` and `--open-files-in-pager` in every spelling, a tag message read from a file (`git tag -F` and `--file`) and a `bash` or `sh` script path under `tools/` that leaves it with `..`, and passes the plain forms the procedures use (`git grep -n`, `git tag -a v1 -m ...`, `git tag -F -`, `bash tools/check.sh`) (check) · the settings template denies `Read` of `~/.ssh`, git's credential files and the gh CLI's token store, and the hook blocks shell reads of them and `gh auth token`, `gh auth status -t` and `git credential fill` or `get` (check) · the pre-commit hook scans the staged changes for secrets on every commit, a staged Markdown file holding a token included (check) · `selftest.sh` feeds the hook each case, fails when the template allows a wildcard `git grep *`, `git tag *` or `bash tools/` rule without its deny rules or lacks the five `Read` rules, and passes (check)
- Brief: -
- Source: Director-Driven-Development T240

### T30 · The guard blocks the git flags that write or read any file · done · M · agent
- Touches: framework/.claude/hooks/guard-commands.sh, framework/.claude/settings.json, selftest.sh, CHANGELOG.md
- Done when: the guard hook blocks the git flags that write a file (`--output`), read a file outside the repository (`--no-index`, `commit -F` and `--file`, a `git diff` of a path outside it) or run a configured command (`--ext-diff`), and passes the plain forms the procedures use (`git commit -F -`, `git commit -m "..."`) (check) · the settings template denies `Bash(git *--output*)`, `Bash(git *--no-index*)`, `Bash(git *--ext-diff*)` and `Bash(git commit *--file*)` (check) · `selftest.sh` feeds the hook each case, and fails when the template allows a wildcard git rule (`git diff *`, `git log *`, `git show *`, `git stash *`, `git commit *`) without all four deny rules (check)
- Brief: -
- Source: Director-Driven-Development T233

### T29 · The screen-capture tooling asks for Node 20, as Playwright does · done · XS · agent
- Touches: framework/tools/ui/package.json, framework/tools/ui/capture.mjs, framework/tools/ui_capture.sh, framework/.app-director/procedures/ui-design.md, project/product/ui/README.md, ONBOARDING.md, selftest.sh, CHANGELOG.md
- Done when: `engines.node` in `framework/tools/ui/package.json`, the Node check in `framework/tools/ui_capture.sh` and the message in `framework/tools/ui/capture.mjs` say Node 20 or newer, the lowest Node that `playwright` 1.64.1 declares (`npm view playwright@1.64.1 engines`) (check) · the docs, onboarding and selftest say Node 20 everywhere they named the old floor, and the selftest refuses a Node 19 with that wording (check)
- Brief: -
- Source: Director-Driven-Development T220

### T28 · The screen-capture tooling pins Playwright to one exact version · done · XS · agent
- Touches: framework/tools/ui/package.json, framework/tools/ui/.npmrc, tests/ui-web/package.json, selftest.sh, CHANGELOG.md
- Done when: `framework/tools/ui/package.json` and `tests/ui-web/package.json` pin `playwright` to one exact version with no `^` or `~`, and the tree it installs is exact, so `framework/tools/ui/.npmrc` keeps `package-lock=false` and says why (check) · the selftest fails when either pin is a range (check)
- Brief: -
- Source: Director-Driven-Development B13

### T27 · An upgrade adds a missing `.gitignore` line under the existing heading · done · XS · agent
- Touches: install.sh, selftest.sh, CHANGELOG.md
- Done when: an upgrade that adds a missing `.gitignore` line puts it under the app's existing `# App Director` heading instead of writing a second heading at the end, and the selftest's upgrade fixture finds one heading (check)
- Brief: -
- Source: Director-Driven-Development T217

### T26 · The installer ignores `.claude/settings.local.json`, as the README says · done · S · agent
- Touches: install.sh, selftest.sh, CHANGELOG.md
- Done when: an install and an upgrade of an app whose `.gitignore` lacked the line both leave `.claude/settings.local.json` ignored by git, checked with `git check-ignore` in the selftest's install fixture (check) · the README's sentence that the file is gitignored stays true (check)
- Brief: -
- Source: Director-Driven-Development T215

### T25 · The settings template allows no generic code runner · done · S · agent
- Touches: framework/.claude/settings.json, selftest.sh, CHANGELOG.md
- Done when: the allow list drops `npm`, `npx`, `pnpm`, `yarn`, `flutter`, `python` and `pip` with any arguments, keeping the `bash tools/...` and `node tools/ui/...` commands, and `selftest.sh` fails when the template allows a generic runner or every command with a wildcard (check) · the CHANGELOG says apps get the narrower list on upgrade and that a stack command not named there now asks first (check)
- Brief: -
- Source: Director-Driven-Development T213

### T24 · The OWASP baseline moves to the Top 10:2025 · done · M · agent
- Touches: framework/.app-director/rules.md, framework/.app-director/reference/owasp.md, framework/.app-director/procedures/security.md, framework/.app-director/procedures/review.md, framework/tools/check.sh, framework/tools/security.sh, tests/security/README.md, ONBOARDING.md, selftest.sh, CHANGELOG.md
- Done when: the baseline, the checklist and the messages of `check.sh` and `security.sh` use the OWASP Top 10:2025 categories and names, with request forgery under Broken Access Control, the outdated-components checks under Software Supply Chain Failures and a new Mishandling of Exceptional Conditions section (check) · the CHANGELOG maps each 2021 category to its 2025 one (check)
- Brief: -
- Source: Director-Driven-Development T203

### T23 · The security assessment never quotes a secret, and names its OWASP editions · done · S · agent
- Touches: framework/.app-director/procedures/security.md, framework/.app-director/reference/owasp.md, framework/.app-director/rules.md, framework/.app-director/procedures/release.md, framework/.app-director/procedures/review.md, framework/tools/security.sh, ONBOARDING.md, selftest.sh, CHANGELOG.md
- Done when: evidence, the report and bug items name a secret by `file:line` and its kind only (check) · a tool counts as clean only when it exits 0 with its nothing-found output; a timeout, a network or restore error or a failed scan is couldn't run, with its reason (test) · `owasp.md` and `rules.md` name the OWASP Top 10 (2021) and the API Security Top 10 (2023), and `release.md` runs the assessment on `main` at the release commit (check)
- Brief: -
- Source: Director-Driven-Development T205

### T22 · A recurring security assessment validates what is built against the OWASP baseline · done · L · agent
- Touches: framework/.app-director/procedures/security.md (new), framework/.app-director/reference/owasp.md (new), framework/.claude/skills/security/SKILL.md (new), framework/tools/security.sh (new), framework/.app-director/procedures/release.md, framework/.app-director/procedures/next-task.md, framework/.app-director/rules.md, framework/.claude/agents/reviewer.md, framework/.claude/settings.json, project/tools/check.cfg, ONBOARDING.md, README.md, tests/security/ (new), selftest.sh, CHANGELOG.md
- Done when: `/security` runs the tools (dependency audit, secrets scan, Semgrep when installed; each skipped with a note when missing, never installed without asking), then a reviewer pass through the OWASP checklist citing file and line; findings become bug items with OWASP item, severity, evidence and fix (high first); people and process items go to the director; the report in `product/security/YYYY-MM-DD.md` has the commit, what ran and was skipped, and a line per category, never marking one verified from a tool alone (check) · it runs on request, before a release is proposed, and when `/next-task` finds `[security] every` built items since the last report (check) · the selftest reports the seeded fixture's credential and vulnerable dependency with their OWASP items where the tools are available, and not the clean twin's; the reviewer's findings are a manual check in `tests/security/README.md` (check)
- Brief: -
- Source: Director-Driven-Development T202

### T21 · OWASP is a non-negotiable baseline · done · M · agent
- Touches: framework/.app-director/rules.md, framework/.app-director/procedures/design.md, framework/.app-director/procedures/review.md, framework/tools/check.sh, ONBOARDING.md, selftest.sh, CHANGELOG.md
- Done when: `rules.md` states the OWASP Top 10 (and the API Security Top 10 for an API) as a framework-owned baseline that no project setting turns off, with deviations only as accepted `product/decisions.md` lines naming the item and why; `design.md` and `review.md` name it; the check's secrets and UI purity messages name the category they serve (check)
- Brief: -
- Source: Director-Driven-Development T199

### T20 · The secrets scan doesn't flag drawings · done · S · agent
- Touches: project/.gitleaks.toml, selftest.sh, CHANGELOG.md
- Done when: a drawing in `director/ui/*.excalidraw` whose embedded base64 matches a key rule passes the secrets check, while the same string in another file still fails it (check)
- Brief: -
- Source: Director-Driven-Development T102

### T19 · A screen is re-arranged by dragging its grey boxes · done · M · agent
- Touches: framework/tools/ui/drawing.mjs, framework/.app-director/procedures/ui-design.md, project/product/ui/README.md, selftest.sh, tests/ui-drawing/*
- Done when: the starter's grey boxes are unlocked and carry the rectangle they were drawn at; one dragged or resized is read as a blue keep box for that element; untouched, hidden, deleted, locked and older-starter boxes are ignored; notes for a missing map, a missing element and an element claimed twice; the shared fixtures match Godot Director 4.3.0's reader byte for byte (check)
- Brief: -
- Source: Director-Driven-Development T183, merged as #30 without this record

### T18 · The Bash guard blocks hangs, and the check limits its test runs · done · M · agent
- Touches: framework/.claude/hooks/guard-commands.sh, framework/.claude/settings.json, framework/.app-director/rules.md, framework/tools/check.sh, project/tools/check.cfg, selftest.sh, CHANGELOG.md
- Done when: the guard blocks an empty Python heredoc, an unbounded sleep loop, a loop reading a task's output without its exit line, and a sleep over 280 seconds, and passes the forms that work (check) · rules.md gives the time-limit, background and empty-heredoc rules (check) · `tools/check.sh` limits each test run with `[tests] timeout` and exits 3 on a timeout (check)
- Brief: -
- Source: Director-Driven-Development T164

### T17 · The screen-design README is organised by feature · done · S · agent
- Touches: project/product/ui/README.md, CHANGELOG.md
- Done when: the README follows the section order and wording of Godot Director's design/ui README (workflow, what a capture gives you, boxes, colours, containment, patch or replace, re-arranging, states and sizes, processing, Excalidraw, files), with this framework's paths and setup, and says the grey boxes are locked and re-arranging is a blue box (check)
- Brief: -
- Source: Director-Driven-Development T181

### T16 · Every subagent launch passes its model explicitly · done · S · agent
- Touches: framework/.app-director/procedures/next-task.md, framework/.app-director/rules.md, selftest.sh, CHANGELOG.md
- Done when: next-task.md says the orchestrator passes the builder's, reviewer's and researcher's model explicitly from the sizing table on every launch and never lets a subagent inherit the session's model, with the session model only when the table has no entry for the size (check) · the selftest checks that wording (check)
- Brief: -
- Source: Director-Driven-Development T149

### T13 · The README starts with writing your own product brief · done · S · agent
- Touches: README.md, project/product/director-brief.md, selftest.sh, CHANGELOG.md
- Done when: the README's Install section opens with a "Start here" step: write your product brief first, with a link to the template at the latest release tag, then install, and onboarding reads it and asks only what you left open (check) · the template's header carries the same link, at v<VERSION>, and the selftest checks both (check) · `bash selftest.sh` passes (check)
- Brief: -
- Source: Director-Driven-Development T155

### T14 · One git worktree per parallel building session · done · XS · agent
- Touches: framework/.app-director/rules.md, README.md, selftest.sh, CHANGELOG.md
- Done when: rules.md says that any two sessions building at once each use their own git worktree, since a shared checkout lets one session's half-written files fail the other's check and Stop hook, with the commands to make one and run tools/setup-clone.sh in it (check) · the README's day-to-day section points to that rule (check) · the selftest checks the rule exists with its reason (check)
- Brief: -
- Source: Director-Driven-Development T160

### T12 · An install from a development snapshot says so · done · S · agent
- Touches: install.sh, selftest.sh, CHANGELOG.md
- Done when: the manifest records the source commit, and an install from a source whose CHANGELOG.md has entries under Unreleased records `<version> + unreleased (<commit>)` and says so in its closing lines (test) · an install from a release records the plain version (test) · `bash selftest.sh` passes (check)
- Brief: -
- Source: Director-Driven-Development T134

### T7 · align checks the brief against reality · done · S · agent
- Touches: framework/.app-director/procedures/align.md, CHANGELOG.md
- Done when: align's item 6 is "Brief against reality", in place of the Decisions spot-check: it reads the whole brief, checks every statement of state against the built app, the done items and the latest releases, and checks every decision line since the last `docs: align` commit one by one (check)
- Brief: -
- Source: Director-Driven-Development T93

### T8 · The README says how to update the plugin · done · XS · agent
- Touches: README.md, CHANGELOG.md
- Done when: the README's Install section has an upgrade part that gives `/plugin marketplace update app-director` and `/plugin update app-director@app-director` and the restart, as Godot-Director's and SaaSAllTheThings' READMEs do (check)
- Brief: -
- Source: Director-Driven-Development T118

### T9 · The repository's own queue has a research counter · done · XS · agent
- Touches: TASKS.md
- Done when: `Next IDs` carries the `R` counter that `align.md` asks for, `· R1` (check)
- Brief: -
- Source: Director-Driven-Development T119

### T10 · Your own product brief, a template the human writes · done · S · agent
- Touches: project/product/director-brief.md (new), examples/todo-web/product/director-brief.md (new), ONBOARDING.md, README.md, selftest.sh, CHANGELOG.md
- Done when: every app has the director's product brief template as a seed (`product/director-brief.md`) for the human to fill in, and the example carries it too (check) · onboarding offers it before the interview, as an alternative or an addition to the chat interview, with a word on why it helps, and reads a filled one first for a new or an existing app to build the initial assessment and the design records, marking what it took `(from your brief)` and what it inferred `(inferred, please confirm)` (check) · the README mentions it (check) · the selftest fails when the seed, the example copy, onboarding's wiring or the README is missing, and checks that a new app and an upgraded app receive the seed (check)
- Brief: -
- Source: Director-Driven-Development T87

### T11 · The README says "an agreed placeholder" · done · XS · agent
- Touches: README.md, CHANGELOG.md
- Done when: the README's ownership line says human-owned areas get an agreed placeholder instead of generated content, in place of "a documented placeholder policy" (check)
- Brief: -
- Source: Director-Driven-Development T121

### T6 · The repository ignores OS metadata files · done · XS · agent
- Touches: .gitignore, CHANGELOG.md
- Done when: `.gitignore` lists `.DS_Store`, `Thumbs.db`, `desktop.ini` and `__MACOSX/` (check)
- Brief: -
- Source: Director-Driven-Development T100

### B7 · The protected-space guard blocks absolute paths · done · S · agent · high
- Touches: framework/.claude/hooks/guard-protected.sh, selftest.sh
- Repro: with the project at `<root>`, Claude Code writes to `<root>/director/x` (absolute), or `C:\...\director\x` on Windows → expected: the hook blocks it / actual: the hook allows it, because it matched `director/*` only against the path as written
- Found in: Director-Driven-Development T85
- Brief: -

## Queue

### T15 · /ui-design with Playwright capture · done · L · agent
- Touches: framework/.app-director/procedures/ui-design.md (new), framework/.claude/skills/ui-design/SKILL.md (new), framework/tools/ui_capture.sh (new), framework/tools/ui/capture.mjs (new), framework/tools/ui/lint.mjs (new), framework/tools/ui/drawing.mjs (new), framework/tools/ui/overlay.mjs (new), framework/tools/ui/verify.mjs (new), framework/tools/ui/common.mjs (new), framework/tools/ui/package.json (new), framework/tools/ui/.npmrc (new), project/tools/ui/screens.mjs (new), project/tools/ui_capture.cfg (new), project/product/ui/README.md (new), project/AGENTS.md, framework/.app-director/rules.md, framework/.app-director/tasks.md, framework/.app-director/procedures/build.md, framework/.app-director/procedures/review.md, framework/.app-director/procedures/acceptance.md, framework/.app-director/procedures/align.md, framework/.app-director/procedures/design.md, framework/.claude/settings.json, install.sh, ONBOARDING.md, README.md, tests/ui-drawing/ (new), tests/ui-web/ (new), selftest.sh, CHANGELOG.md
- Done when: `/ui-design list` prints the catalog and `capture` writes a PNG, element map, map image and lint file per catalog screen, state and size of a web app on this machine, the same twice, and refuses a host that isn't local (test) · the lint catches each of its seven rules on a fixture page built to break it and reports nothing on a clean one, and a page with a known Tab order and one trap gives that order and exactly one unreachable element (test) · the reader gives the same `drawing.json` as Godot Director's for the shared fixtures, the same percentages with the image moved and scaled, and a starter that reads back empty (test) · `verify` reports no deviation on a page built as its spec says and exactly the element moved 10% (test) · without Node, Playwright or a web app, capture exits 3 with the reason and writes nothing, and the check doesn't need them (test)
- Brief: -
- Source: Director-Driven-Development T84

### T5 · The research assistant · done · M · agent
- Touches: framework/.app-director/procedures/research.md (new), framework/.app-director/research-domain.md (new), framework/.claude/agents/researcher.md (new), framework/.claude/skills/research/SKILL.md (new), framework/.claude/settings.json, framework/.app-director/tasks.md, framework/.app-director/rules.md, framework/.app-director/procedures/next-task.md, framework/.app-director/procedures/design.md, framework/.app-director/procedures/align.md, project/TASKS.md (+R counter), project/product/research/README.md (new), examples/todo-web/TASKS.md, examples/todo-web/product/research/README.md (new), examples/scenarios.md, README.md, ONBOARDING.md, selftest.sh, CHANGELOG.md
- Done when: `research.md`, `research-domain.md`, the `researcher` subagent and the `/research` skill exist, and `rules.md`, `next-task.md`, `design.md`, `tasks.md`, the README and ONBOARDING.md name or use them (check) · the `researcher` has `Read, Grep, Glob, WebSearch, WebFetch` and no edit, write or shell tool, and `settings.json` allows web search and fetch (check) · `project/TASKS.md` carries an `R` counter on its `Next IDs` line, and the installer ships the procedure, the domain file, the note folder and the Claude adapter files (check) · a commit with only a research note doesn't run the project check (check)
- Brief: -
- Source: Director-Driven-Development T33 (product/anchors/research.md)

### T4 · The manual install clones the latest release · done · XS · agent
- Touches: README.md, CHANGELOG.md
- Done when: the manual install option in README.md clones the release tag `v<version>` instead of `main`, with the tag left as a placeholder found on the Releases page (check) · the manual upgrade wording still holds (check)
- Brief: -
- Source: Director-Driven-Development T65

### T3 · The install paths get the latest release · done · M · agent
- Touches: SKILL.md, skills/app-director/SKILL.md, package.json, scripts/fetch-app-director.sh, .claude-plugin/marketplace.json, CLAUDE.md, README.md, selftest.sh, CHANGELOG.md
- Done when: both `SKILL.md` files, the fetch script and the marketplace's plugin entry name the release tag `v<version>`, and the version in `SKILL.md`, `skills/app-director/SKILL.md`, `package.json` and the marketplace agrees with `VERSION` (check) · a folder left by an earlier fetch moves to the script's release tag (test) · `CLAUDE.md` › For a release lists every file that carries the version and says each release is tagged `v<version>` (check)
- Brief: -
- Source: Director-Driven-Development T39

### B3 · The secrets check reports a scan that can't run as credentials found · done · S · agent · med
- Touches: framework/tools/check.sh, selftest.sh
- Repro: install gitleaks 8.19.0, then run `bash tools/check.sh` on a clean tree → expected: the check says gitleaks couldn't scan (exit 3) and hints at an upgrade / actual: "gitleaks found credentials in the working tree", because every scan command fails with "flag accessed but not defined: source" and the check reads that failure as a finding; its comment wrongly says 8.19.0 scans with `detect`, and the selftest's real-gitleaks checks run on 8.19.0 and fail
- Found in: Director-Driven-Development T50

### B4 · The setup and the README accept gitleaks 8.19.0, which can't scan · done · XS · agent · low
- Touches: framework/tools/setup-clone.sh, README.md
- Repro: install gitleaks 8.19.0, then run `bash tools/setup-clone.sh` → expected: the setup says 8.19.0 can't scan, asks for 8.19.1 or later and exits 3 / actual: "found gitleaks 8.19.0 (>= 8.18.0)" and the pre-commit hook is installed; the README's requirement, ≥ 8.18.0 with no exception, doesn't warn about 8.19.0 either
- Found in: Director-Driven-Development T52
- Brief: -

### B5 · The fast check doesn't notice a removed or changed gitleaks · done · S · agent · low
- Touches: framework/tools/check.sh, selftest.sh
- Repro: pass `bash tools/check.sh`, then remove gitleaks (or downgrade it to 8.19.0) and run `bash tools/check.sh --if-changed` without changing a file → expected: the secrets step runs again, and the check exits 3 (gitleaks not found, or can't scan on 8.19.0) / actual: "check: PASS (nothing changed since the last passing run)" with exit 0, because the cached pass ignores gitleaks until a file changes
- Found in: Director-Driven-Development T53
- Brief: -

### B6 · The selftest's pre-commit check doesn't expect setup-clone's 8.19.0 refusal · done · XS · agent · low
- Touches: selftest.sh
- Repro: put gitleaks 8.19.0 first on PATH, then run `bash selftest.sh` → expected: the "setup-clone installs the pre-commit hook" check expects setup-clone to refuse 8.19.0 (exit 3, no hook installed), and a stand-in 8.19.0 proves the refusal / actual: the check passes only because the selftest's 8.18.0 passthrough stand-in hides the 8.19.0, so setup-clone never sees it and no test runs its refusal
- Found in: Director-Driven-Development T57
- Brief: -

### T2 · The pre-commit hook names the file with a secret · done · S · agent
- Touches: framework/.githooks/pre-commit, selftest.sh
- Done when: a staged secret blocks the commit, the hook names the file and doesn't print the secret (test) · a scan that gitleaks can't run (8.19.0) is reported as that, not as a finding (test) · `bash selftest.sh` passes (check)
- Brief: -
- Source: Director-Driven-Development T49

### B2 · The secrets check names the file and works with gitleaks 8.18 and 8.30 · done · S · agent · med
- Touches: framework/tools/check.sh, selftest.sh
- Repro: plant a credential in a project file, then run `bash tools/check.sh` with gitleaks 8.30.1 → expected: the output names the file, and an allowlisted fingerprint passes / actual: the output names no file, and the selftest's "names the file with the secret" and "allowlisted fingerprint passes" checks fail (the fingerprint pattern expects `"Fingerprint":"` with no space, which gitleaks doesn't write); with gitleaks 8.18 every scan fails, because `gitleaks dir` doesn't exist there
- Found in: Director-Driven-Development T47
- Brief: -

### B1 · The upgrade-file check ignores nested clones · done · S · agent · med
- Touches: framework/.githooks/pre-commit, framework/.app-director/procedures/align.md, ONBOARDING.md, selftest.sh
- Repro: clone a repository into an ignored folder (such as `work/`), with no upgrade file present, then commit → expected: the commit goes ahead / actual: "unmerged App Director upgrade files (*.adir-new) exist", listing the clone's folder, because `git ls-files` lists a nested repository in an ignored folder as a directory
- Found in: Director-Driven-Development B2
- Brief: -

### T1 · "Grab tasks until you're blocked" starts a run · done · S · agent
- Touches: framework/.app-director/procedures/next-task.md, framework/.claude/skills/next-task/SKILL.md, README.md, examples/scenarios.md, CHANGELOG.md
- Done when: `next-task.md` names "grab tasks until you're blocked" next to "the next N tasks" and "work through the queue", in the request list and in step 7 (check) · the skill description, the README's day-to-day table and the behaviour scenarios name it too (check)
- Brief: -
- Source: Director-Driven-Development T35 (the shared commit model)

## Notes
