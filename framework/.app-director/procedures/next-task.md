<!-- App Director · framework-owned: replaced on upgrade. -->
# Next task

Pick the next ready item in `TASKS.md` (or the one the human named), have it built, prove it with the check, update the records, and commit it with the human's approval.

The build runs in a fresh context wherever the tool allows it; in Claude Code that's the `builder` subagent. This session keeps only the item, the builder's short report and the bookkeeping, so its context stays small however many items it gets through.

A research item (`R<n>`) isn't built. It goes to the `researcher` instead, and what gets committed is its note: see Research items.

The request can be:
- empty: the next ready item;
- an item ID (T12, B3, R2): that item;
- "the next N tasks", "work through the queue" or "grab tasks until you're blocked": see Several items.

## 1. Pick
1. **Find items without reading the whole file.** `grep -n '^### ' TASKS.md` lists every heading; then read only the candidates.
2. **Is the tree clean?** If uncommitted changes from another item are in the working tree, don't start a new one. Ask the human whether to finish that item, commit it, or set it aside with `git stash push -- <paths>`.
3. **Does the check pass now?** Run `bash tools/check.sh --fast --if-changed`; it's instant after a passing commit. If it fails, say so, and offer the items that would fix it. Build others only if the human says to, telling the builder the failure was there before. A research item changes no code, so skip this for one.
4. **Is a security assessment or a stories validation due?** Run `bash tools/security.sh --due` and `bash tools/stories.sh --due`. Each prints a line that counts built items against its setting in `tools/check.cfg`:
   - `security: due` (no report in `product/security/` yet, or enough items built since the newest one, by `[security] every`): propose an assessment (`security.md`) with that line.
   - `stories: due` (the stories in `product/user-stories.md` never validated, or enough items built since their Last validated commit, by `[stories] every`): propose validating them (`design.md` › Validate the stories) with that line.

   Run what the human agrees to before the next item; the human can decline either. In a run of several items, don't stop or ask: carry on picking items, and only name what's due in the final report.
5. **Items already `in-progress`:**
   - **Claimed today:** another session may be working on it right now, so ask before touching it.
   - **Older:** a session probably ended mid-task. Read its `Note:`, look at `git status` and `git diff`, then resume it or set it back to `todo`, and say which.
6. **Candidates** are `agent` items with status `todo` whose `Depends on` items are all `done`, research items included. A `proposed` item is never a candidate, and an item that depends on one waits. If the human names a `proposed` item, say it is proposed, show it in full and ask for the approval that makes it `todo` (`design.md` › Summary and approval); don't build it on the name alone. IDs missing from TASKS.md are in `TASKS-archive.md`.
7. **Order:** `high` bugs first, then everything else in file order. File order is the human's priority, so don't reorder.
8. **Nothing ready?** Report what's blocked and on what (dependencies, `human` items, open questions), and stop.

## 2. Claim
Set the item to `in-progress YYYY-MM-DD` (today). A feature item (not a research item) with no story gets one before it is built: draft it and set the item's `Stories:` as `design.md` › User stories says, and name the drafted story in your report. A run of several items doesn't stop for it.

## 3. Build
A research item goes to Research items instead, and skips steps 4 and 6.

Every subagent launch sets its model explicitly, from the sizing table (the Model sizing block in AGENTS.md › Project rules) for the item's size: the builder, the reviewer (step 6), the researcher (Research items) and an escalated retry. A launch never lets a subagent inherit the session's model. Where the table has no entry for the size, or model sizing is off, the launch passes the session model explicitly.

Every subagent's report is followed by a cleanup before anything else: find the commands the subagent left running in the background (the harness's task list, or the results in its transcript that say a command was moved to the background) and stop each one. A finished subagent with a live background command still counts as running, for hours if nothing stops it.

- **In Claude Code,** give the `builder` subagent the item's ID and full text. Run it in the foreground (`run_in_background: false`), and never run two builders at once: they would edit, and check, each other's files.
  1. Before starting it, create the file `.app-director/state/building`. When the report arrives, stop each background task the builder left with TaskStop, by the ID that its "moved to the background" result or the task list gives, then delete the file. While it exists, the Stop hook leaves the half-built files alone.
  2. Pass that model as `model:`.
- **In OpenClaw,** start the project's builder with `sessions_spawn`: its `agentId` (your instructions name it), the item's ID and full text as `task`, and as `model` the entry for the item's size in AGENTS.md › Project rules › Model sizing for OpenClaw. Pass `runTimeoutSeconds: 0`, which means no time limit: the time a builder waits for the human to allow a command counts too, and one that is cut off leaves half-written files and no report. Then call `sessions_yield` and wait for its report. A result that warns about the model means OpenClaw didn't know it and used another: tell the human. Never run two builders at once. The reviewer and the researcher start the same way.
- **Other tools:** follow `build.md` yourself, or in a subagent if your tool has them, with its model set as section 3 says.
- **A rebuild** (after a failure, a blocked report or review findings) gets the previous report, anything the human said about the item, and word that the earlier attempt's edits are still in the tree to continue from.
- **Report `blocked`:** the report brings the question with options and a recommendation. Put it to the human.
  - If the answer is a design decision, the summary lists its records, as `design.md` lists them. Write nothing until the human approves a summary of all of it (`design.md` › Summary and approval); a chat message or an "Other" answer before then re-opens the options.
  - Once it is approved, record it following `design.md` › Record each decision and commit its records at once, as their own commit, before the rebuild: an approval is used by its commit, and a later message from the human withdraws one that isn't committed.
  - Then rebuild, including the answer.
- **Report `failed`:**
  - If the item is not `XL` and has not already been escalated, retry once with its model set to the next size's entry (XS→S, S→M, M→L, L→XL), or the session model where that size has no entry, as section 3 says. Update the item label to `<next-size> (escalated from <original-size>)`, e.g. `M (escalated from S)`.
  - If the item is `XL`, or the retry also fails, add a `Note:` to the item and bring the check output to the human.
- **Report `failed: pre-existing`:** the failure was there before the build. Tell the human.

## 4. Verify
Run `bash tools/check.sh --fast --if-changed`. It passes at once if the files are as the builder left them.

## 5. Update the records
From the report. The status changes, the `Note:` lines, `Next IDs`, `Found:` items filed `proposed` (or a `todo` bug that cites, under the bugs rule) and a drafted `unconfirmed` story are free for the records gate. Anything protected goes through `design.md` › Summary and approval.
- Set the item to `done`, and delete its `Note:` if it has one.
- `Systems:` → AGENTS.md › Architecture.
- A milestone finished or changed → its row in TASKS.md › Milestones.
- `Found:` → new items, in the format in `.app-director/tasks.md` (IDs from `Next IDs`, then bump it), filed `proposed`, or `todo` for a bug where `rules.md` › Doing the work (the bugs rule) allows it.
- Name any difference from `Touches` in your report to the human.

## 6. Review
Only when `rules.md` › Reviews and model size calls for one, judged from the item's size and the report's `API/saves:` line.
1. Make new files show up in the diff with `git add -N <new files>`, then write it: `git diff HEAD > .app-director/state/review.diff`.
2. Ask for a review following `review.md`; in Claude Code, that's the `reviewer` subagent, with its model set as section 3 says for the item's size. Give it the item ID, the builder's report and the check result. When it reports, stop anything it left in the background, as section 3 says.
3. Code findings that are in scope: rebuild with the findings. Record findings: fix them yourself. Everything else becomes new items, filed as step 5 files a `Found:` line.
4. Review again only if the fixes were substantial.

## 7. Commit and report
- **Commit** as `rules.md` › Git describes: one commit for the item's paths, including its records (with `product/user-stories.md` when the claim drafted a story). A research item's paths are its note and TASKS.md, and its message is `docs: <summary> (R3)`. Before the commit, ask `bash tools/check.sh --due` and, when the full tier is due, run it in the background first (`rules.md` › Running the check, Before a commit). The pre-commit hook then reuses a pass of the same files: the builder's, or that full run's. Pause for approval unless the human has said to work autonomously ("do the next N tasks", "work through the queue", "grab tasks until you're blocked"), in which case commit without pausing and include all commits in the final report.
- **Report** in a few lines: what changed, the check result, placeholders added, the `proposed` items filed (from `bash tools/records.sh report`, as the final report below), and anything waiting on the human. Mention that `(demo)` outcomes, or a bug fix without a regression test, will be in the next acceptance check.
- **After the commit,** the records hold everything about the item. A new item can start in a fresh session, or after `/clear` in Claude Code, without losing anything.

## Research items
A research item (format in `.app-director/tasks.md`) is a candidate like any other, in file order. It changes no code, so there's no check to run (Pick step 3, Verify), no review, and no `building` marker: the researcher writes nothing.
1. **Claim** it as in step 2.
2. **Run it** in a fresh context.
   - In Claude Code, give the `researcher` subagent the item's ID and full text, in the foreground (`run_in_background: false`), with its model set as section 3 says for the item's size.
   - Other tools: follow `research.md` in a fresh context, or a subagent if your tool has them, with its model set as section 3 says.
   - When the report arrives, stop anything the researcher left in the background, as section 3 says.
   - The researcher never asks the human. It states assumptions in the note and carries on.
3. **Write the note.** The report is the note. Write it to `product/research/YYYY-MM-DD-<slug>.md`, with today's date and a short kebab-case slug of the topic, creating the folder if needed. The researcher never writes the file.
4. **Update the records.** Set the item to `done` and delete its `Note:`. Follow-ups the note names become new items (IDs from `Next IDs`, then bump it), filed `proposed`. The note doesn't change the brief, `product/decisions.md` or Open Questions.
5. **Informs.** When the item has `Informs: Q<n>`, say that Q<n> is ready for a design call, and offer a design session with the note as input. The question stays in Open Questions until the human decides, and tasks that need the decision stay gated by it.
6. **Escalate** a note that says the question needs more than its size allows: rerun it once on the next size's model and label the item `M (escalated from S)`. An `XL` note that says so comes to the human.
7. **Commit** the note and the records as step 7 describes.

## Several items
Repeat steps 1-7 for each item, skipping `human` items as step 1 does. Report one line per finished item, and don't re-read files you've already seen. Stop early when:
- an item is blocked on something only the human can answer;
- a build fails;
- the human declines a commit.

A finished research item doesn't stop the run: it goes on with the next candidate.

A run of many small items commits each one on the fast tier, and between them the full tier runs whenever it's due, started in the background before that commit (`rules.md` › Running the check). The run ends with one full run: after the last commit, start `bash tools/check.sh --if-changed` in the background (it reuses a full pass of the same files) and wait for its completion notice. A failure there goes into the final report with its failing lines, and becomes a bug item, filed as step 5 files a `Found:` line (so `proposed` unless the bugs rule allows `todo`) and committed on its own as `docs: file the failing full run as a bug item`.

Note the commit the run starts from (`git rev-parse --short HEAD`) when it starts. End with the list of items done, the full run's result, a security assessment or a stories validation if Pick step 4 found one due, the stories drafted for items that had none (for the human to confirm), each record written with its approval and every `proposed` item the run filed (for the human to approve or drop), both from `bash tools/records.sh report <the commit the run started from>`, the questions that research has made ready for a design call, and what's next.

## Stopping partway through
If you must stop before the item is done, add `- Note: <where it stands, what's next>` to the item.
