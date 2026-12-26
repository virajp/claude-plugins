Corrected by 2026-12-25-plan-monitor

# Owed documents — one Claude session for each plan of `/vwf:execute all`

This list is for the last of the four plans, the monitor plan, which corrects the documents
of all four (D19). Nothing here is applied yet. Release nothing before it is. It does not
repeat what the `docs-owed.md` of `2026-12-24-gap-severity` and of `2026-12-25-plan-graph`
owe; those lists also touch some of these passages, so apply all three.

Each line reads `- <path> — <heading> — <what is untrue> — <the correction>`. A line that
starts its third part with *omits* names a missing fact, not a false one. Find each passage by
its heading and its quoted words. The rules themselves are in
`plugins/vwf/skills/execute/workflows/all.md`, named *the workflow* below, and in
`plugins/vwf/skills/execute/references/sessions.md`, named *the contract* below.

*The parallel run*, in a correction below, stands for this: `all` starts one full Claude
session for each plan that can start, all at the same time, with no limit on their number. The
session where the user typed it is the parent: it starts sessions, asks, passes messages and
reports, and it runs no plan and lands none. Each plan session has its own worktree and lands
its own plan, one landing at a time. When a plan stops, the others continue, and only the
plans that have it as an ancestor wait.

Where the list of `2026-12-25-plan-graph` corrects how `all` picks or prints a plan ("oldest
first" in `readme.md`, "the folder and its `kind`" in the manual), this list replaces that
correction: `all` takes no pick and prints no pick line.

## Owed release levels

- owed level: vwf MINOR — a new way to run all plans; the last plan of the four records it
- owed level: site PATCH — the manual changes in the last plan of the four

## CLAUDE.md

- `CLAUDE.md` — Where the detail lives — `/vwf:execute all` "runs every runnable plan in turn, each in its own `execute-runner` subagent, until one stops" — the parallel run.
- `CLAUDE.md` — Where the detail lives — "beside the one landing question `/vwf:execute all` asks when a held plan was recorded not to merge" — no plan is held; a plan session of `all` whose `consent.merge` is `false` asks in its own session whether to land now, and a run with no parent asks nothing.
- `CLAUDE.md` — Where the detail lives — "every stop is a report with its resume command" — save one: when the push of the completion write was refused, the report gives the push command and the after-landing steps to run by hand, and no resume command.
- `CLAUDE.md` — Where the detail lives — "a plan gate once at the end" — it runs again at the landing when the update there moved something or a merge was made by hand.
- `CLAUDE.md` — Where the detail lives — "it runs the step on a green landing without a prompt" — under `all` the parent runs each distinct step once, when each session of the run is `landed`, `failed` or `stopped`.

## readme.md

- `readme.md` — The workflow (below The plugins), the paragraph on the two planners — `/vwf:execute all` "runs every runnable plan in turn, highest priority first, each in its own `execute-runner` subagent, and stops at the first plan that stops" — the parallel run.
- `readme.md` — The workflow (below The plugins), the same paragraph — "running every plan in one shared worktree and landing them together at the end, each after-landing step once" — each plan has its own worktree and its own landing; the parent runs each after-landing step once, at the end of the run.
- `readme.md` — The workflow (below The plugins), the same paragraph — "asking one question only when a plan recorded not to merge; a question a runner meets is relayed to you and its answer sent back" — a plan recorded not to merge asks in its own session; each other question goes to the parent, which asks you and sends the answer back.

## .claude/docs/

- `.claude/docs/plugins.md` — the plugin table, the `vwf` row — `all` "runs every runnable plan in turn, each in its own `execute-runner` subagent" — the parallel run.
- `.claude/docs/ci-and-releases.md` — The branch model, and the three tag families — "under `all` each distinct step runs once, from the main checkout, after the landing phase's last landing" — there is no landing phase; the parent runs each distinct step once from the main checkout, when each session of the run is `landed`, `failed` or `stopped`.
- `.claude/docs/repo-shape.md` — Tasks — the checker "refuses any `mcp__` server prefix in vwf prose but `mcp__claude-artifacts__`" — three prefixes are exempt: also `mcp__ccd_session__` and `mcp__ccd_session_mgmt__` of the desktop app, through which `/vwf:execute all` starts its sessions (D24).

## .claude/skills/

- `.claude/skills/vwf-plugin/SKILL.md` — Git work — omits the update at the landing and the landing lock from what a run does — both are there now: the lock is *The landing lock* of the contract, through `execute/scripts/all.mjs`.
- `.claude/skills/vwf-plugin/SKILL.md` — Foundations & ordering — `execute all` "repeats `next` and hands each pick to an `execute-runner` subagent, one at a time, until one stops" — the parallel run; the parent finds the plans with `plan.mjs graph`.
- `.claude/skills/vwf-plugin/SKILL.md` — Foundations & ordering — "its plan gate once at the end, merges the core branch into its worktree between waves" — it merges it at the landing too, and runs the plan gate again when something moved.
- `.claude/skills/vwf-plugin/SKILL.md` — Foundations & ordering — "under `all` the runner returns `OUTCOME: QUESTION` with the question lines and the loop asks and resumes it" — the plan session sends a `QUESTION` message; the parent asks and sends `ANSWER` or `NO-ANSWER`.
- `.claude/skills/vwf-plugin/SKILL.md` — Foundations & ordering — "the run-level rules of `execute all`": one shared worktree, held plans, a landing phase, "each an override for that run only" — all of them are gone; each plan lands itself, and nothing writes `overrides`.
- `.claude/skills/vwf-plugin/SKILL.md` — Foundations & ordering — "A stop lands nothing by itself and prints the recommended next steps" — a stop leaves the other sessions running, and the parent prints the resume command of that plan at once.
- `.claude/skills/vwf-plugin/SKILL.md` — Foundations & ordering — "runs each after-landing step without a prompt on a green landing" — with a live parent the plan session runs none, and the parent runs them at the end.
- `.claude/skills/vwf-plugin/SKILL.md` — Invocation policy — a fresh context is "a fresh session, or a runner that `all` dispatches", and "when the model invokes it rather than the person typing it, its first step asks one question" — a fresh session, or a session that `all` starts; a call with `--parent` is not asked, because that answers it with *continue here*.
- `.claude/skills/vwf-plugin/SKILL.md` — Invocation policy — "`all`'s `execute-runner` reads the skill file it is handed rather than invoking the skill, so a runner never meets the question" — the started session invokes the skill, with `--parent`.
- `.claude/skills/vwf-plugin/SKILL.md` — Hooks, the paragraph on the action-log hooks — omits the two other files below `~/Library/Caches/vwf/<repo>/` — `all.json`, the run file of `all`, and `landing.lock`, the landing lock of each run; `all.mjs` writes both, `start.mjs` takes and releases the lock around the claim, and `$VWF_LOG_ROOT` moves them too.
- `.claude/skills/vwf-plugin/SKILL.md` — Hooks, the paragraph on the progress pane — "`/vwf:execute next` or `all` shows the plan list until" the claim, and "an `all` run moves on at the next claim" — the parent of `all` claims no plan, and its plans run at the same time, each in its own session; the last plan writes the new text with its own D1 to D4.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the first list — `execute` "asks new session or this one when the model starts it" — not on a call with `--parent`.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute` row — `all` "loops `next`, dispatching each pick to an `execute-runner` one at a time until one stops", in "a fresh session, or a runner `all` dispatches" — the parallel run; the fresh context is a session that `all` starts.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute` row — "beside them stay the run-level rules of `all`", from "one shared worktree" to "appended as one entry of the folder's `overrides` list" — remove it; the key `overrides` stays valid and nothing writes it.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute` row — "a runner reads the file and never asks the session question" — the session that `all` starts invokes the skill with `--parent`, which answers the question.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute` row, its halts — "on a merge conflict, save one of an update between waves" — save also one of the claim on the plan index, which is made again, and one of a landing in the main checkout, which is aborted there and landed again, and stops the run at the third time.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute` row — omits the new steps of the landing — the update and the plan gate, the landing lock, the merge, the completion write, then the removal of the worktree and the after-landing steps; a `RUNNING` row with a finished folder is a resume that does only the rest of the landing.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute` row — "runs each after-landing step", "without a prompt on a green landing, and none on a branch that did not merge" — with a live parent the session runs none, and the parent runs them at the end of the run; none runs either when the completion write was not pushed.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute` row — "on `no` the folder stays" `RUNNING`, ready to land by hand — a session of `all` whose `consent.merge` is `false` first asks you whether to land now; only a no or no answer leaves it so.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute-runner` row — the agent does not exist — remove the row.
- `.claude/skills/vwf-plugin/references/assets.md` — vwf's assets, hooks and vendored code, the `execute-stages.md` row — "the `gaps`, `stages` and `overrides` lists" are the record that a run writes — nothing writes `overrides`; the key stays valid for an old folder.
- `.claude/skills/vwf-plugin/references/assets.md` — vwf's assets, hooks and vendored code, the `git-rules.md` row — omits the update at the landing and the landing exception — `/vwf:execute` alone may run `git merge --abort` in the main checkout, for a merge that it began or that a dead run left, under its landing lock.
- `.claude/skills/vwf-plugin/references/dependencies.md` — the paragraph "Two consequences worth knowing" — "save the one named exemption, `mcp__claude-artifacts__`" — three named exemptions: also `mcp__ccd_session__` and `mcp__ccd_session_mgmt__` of the desktop app.

## site/src/content/docs/plugins/vwf.md

### Before the command sections

- `site/src/content/docs/plugins/vwf.md` — Caveats, "Model and effort are tiered per surface" — `execute` has an "`execute-runner` (one per plan under `/vwf:execute all`)" — no such agent; under `all` each plan runs in its own full session.
- `site/src/content/docs/plugins/vwf.md` — Caveats, "High token cost" — omits the cost of `all` — it runs every plan that can start at the same time, with no limit on their number, and the resource caps are of the account.
- `site/src/content/docs/plugins/vwf.md` — Caveats, Fit, "High-touch where it matters" — the run "stops for you only when a gate is red, a question goes unanswered, or consent said no" — a session of `all` asks you there whether to land now when consent said no, and stops only on a no or no answer; a landing can also stop on its update, on a third conflict in the main checkout or on a refused push.
- `site/src/content/docs/plugins/vwf.md` — The mental model — "`execute all` runs the whole queue, one runner per plan" — one session for each plan, in parallel where the parents of the plans allow it.
- `site/src/content/docs/plugins/vwf.md` — Commands, the `/vwf:execute <folder>` row — "`all` runs every runnable plan, each in its own runner, until one stops" — every plan that can start, each in its own session, at the same time; a stop does not end the others.
- `site/src/content/docs/plugins/vwf.md` — Commands, the paragraph on `execute` — "when the model starts it, its first step asks you" — not on a call with `--parent`, which a session of `all` gets.
- `site/src/content/docs/plugins/vwf.md` — Commands, "Model and reasoning effort are tiered per surface" — `execute-runner` is in the list of `opus` agents — remove it.

### The planners

- `site/src/content/docs/plugins/vwf.md` — /vwf:plan, "Then it stops" — the fresh context is "a fresh session, or a runner that `all` dispatches" — a fresh session, or a session that `all` starts.
- `site/src/content/docs/plugins/vwf.md` — /vwf:change-plan, the three forms of the launch line — `all` "runs every runnable plan in turn, each in its own runner" — every plan that can start, each in its own session.
- `site/src/content/docs/plugins/vwf.md` — /vwf:change-plan, "Then it stops" — "a fresh session or a runner that `all` dispatches" — a fresh session, or a session that `all` starts.

### /vwf:execute

- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the opening paragraph — the fresh context is "a fresh session that has done nothing else, or a runner that `all` dispatches" — or a session that `all` starts.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the opening paragraph — "when the model starts the skill itself rather than you typing it, its first step asks" — not on a call with `--parent`.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the usage block — omits `/vwf:execute <folder> --parent <session id>` — `all` gives it to each session that it starts, and the resume command of such a plan has it while the parent lives.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the paragraph on `next` — "A `RUNNING` row is never taken, however stale" — `next` never takes one; `all` that takes over its own earlier run asks once whether to resume the plans of that run whose session is gone.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the block on `all` — it "runs the whole queue, one plan at a time", the session is "the loop", and four "run-level rules" cover the run — replace the whole block, to the sentence on the nesting limit, with the parallel run and links to *The new sections*; it asks before the first start only about an earlier run.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "One shared worktree" — every plan runs on the branch `all-<date>-<HHMM>` — each plan has its own worktree and branch.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "Land at the end" — a runner holds its plan, and a landing phase lands all held plans — each plan session lands its own plan, one landing at a time under the landing lock.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "After-landing steps after the landing" — the landing phase runs each distinct step once — the parent does, under the landing lock, when each session of the run is `landed`, `failed` or `stopped`.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "One question, at the landing phase" — one question for all held plans, and "a no lands none of them" — each plan whose `consent.merge` is `false` asks in its own session; a no leaves only that plan, ready to land by hand.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "Each rule is an override" — overrides, the pick with `next`, the `execute-runner` and its five lines — none of these exists; the parent finds the plans with `plan.mjs graph`, starts sessions and gets messages.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "On `OUTCOME: QUESTION`" — the loop resumes the runner with an `Answers:` block, and with no one to answer the runner returns `STOPPED` — the session sends its question and waits; the parent asks you one question at a time and sends the answer back word for word; you can also answer in the plan session.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "Runners never run in parallel" — the loop ends at the first `STOPPED`, after a plan with `consent.end_all_run` `true`, or at a resource cap — the sessions run in parallel and a stop ends none of the others; after such a plan or a cap, the parent starts nothing more and waits for the sessions that run.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the end of an `all` run — "At every exit, also after a stop or a no, it runs the cleanup", and held plans stay on the shared branch — the parent runs no cleanup; it runs the after-landing steps and prints one table, a row for each session, with the command that continues each plan that did not land.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "Under `all` the subagents sit one layer deeper" — they do not — a plan session is a top session, so its layers are those of a named run.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "The start is one script call" — omits the landing lock around the claim, on every run — it waits up to 30 minutes in one call; under the lock it pulls an integration branch that is behind its remote, and makes no claim when it is ahead or diverged.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "That landed row is what makes a second session safe" — "a conflict on the row means the plan was claimed first" — only when the row no longer reads `APPROVED` at the new tip; else the claim is made again, five times at most, and is then refused with the kind `busy`, the row still `APPROVED`.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the refusals — "a `COMPLETE` one" is refused — not when its row still reads `RUNNING` and the finished folder is in a commit: that is a resume which does only the rest of the landing.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "`BLOCKED` or `RUNNING` is a resume" — omits the resume of a landing — with the finished folder in a commit it runs no Setup, no unit and no review; it merges when the merge is missing, writes the completion and runs the after-landing steps (D29).
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, `execution: teams` — a plan runs `solo` "always under an `all` runner" — remove it; a session of `all` can use teams.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "One plan, one worktree" — "the lock stays until the landing is green" — until the completion write landed.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "One plan, one worktree" — "Under `/vwf:execute all` the plans share one instead, and land together at the end" — remove it; the rule holds under `all` too.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "Chain order enforced" — "or a runner that `all` dispatches", and "the loop's next pick finds it on its own" — a session that `all` starts; after each landing the parent reads the graph again and starts what is ready. On the desktop a plan with no session is only named.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "It asks you only what the plan missed" — "the one landing question of `/vwf:execute all` stays as it is" — it is a question of the plan session, only under a parent and only when `consent.merge` is `false`; with a live parent, the parent asks you the other questions.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "It asks you only what the plan missed", "question of an update conflict between waves is the exception: the run aborts that merge, records the gap and skips no unit" — omits the landing — there the same conflict with no answer also aborts the merge and records the gap, but it stops the landing, the row still `RUNNING`.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, what stops a run — "No answer widens the plan's recorded merge consent" — one does: under a parent, a yes in the plan session to the landing question lands a plan whose `consent.merge` is `false`. The yes is a `decisions` entry, and `consent` itself is never edited.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, what stops a run — "an unresolvable git conflict, save one of an update between waves" — save also one of the claim, which is made again, and one of a landing in the main checkout, which is aborted and landed again, and stops at the third time.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the resource cap — "`/vwf:recall next` surfaces it" and "you re-run `/vwf:execute <folder>`" — not for a session with `--parent`: its handoff has the name of the plan folder, so it is `/vwf:recall <plan folder>`, and the resume command has `--parent` while the parent lives.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "The final report presents everything" — "the updates between waves that moved or failed" — also those at the landing; it omits the after-landing steps left to the parent, the work done for a dead run, and the decisions passed between plans.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "Then it lands per the recorded consent" — omits the update and the lock before the merge — the run updates its worktree, runs the plan gate again when something moved, takes the landing lock and compares the tip; when the tip moved it starts again, and at the third time it keeps the lock during the update and the gate.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "Then it lands per the recorded consent" — "the run's worktree is unlocked and removed" and then "one more integration-branch commit" sets the row — the other order: the completion write first, then the worktree is unlocked and removed (D30).
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the release levels — "a write that fails after the merge stops with the exact `bootstrap config set` lines to run by hand" — the report names these lines as not written and gives the resume command, which makes the whole write again; nobody runs them by hand.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "When any condition fails, or consent said `no`, it stops at the report" — omits a stop of the landing itself — before the merge landed, the status commit is reverted, the row stays `RUNNING`, and the report names each backlog item that is already closed.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the after-landing steps — "on a green landing each runs in list order with no prompt" — green now needs the completion write landed and pushed too, and a session with a live parent runs none: the parent runs them.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the after-landing steps — "When the branch did not merge, no step runs; the report lists each with its command, to run after the hand merge" — also when the completion write was not pushed; the list then says: by hand after the push when that push was refused (D31), else left to the resume.

### The action log and the progress pane

- `site/src/content/docs/plugins/vwf.md` — The action log — "each update between waves" is logged — also each update at the landing, and `run.start` names the parent of a session that `all` started.
- `site/src/content/docs/plugins/vwf.md` — The progress pane, "Which plan it shows" — "`/vwf:execute next` and `/vwf:execute all` show the plan list until the claim, then the claimed plan" — the parent of `all` claims no plan; the last plan writes the new text with its own D1 to D4.
- `site/src/content/docs/plugins/vwf.md` — The progress pane, "Which plan it shows" — "An `all` run changes to its next plan when that plan reads `RUNNING`" — the plans of `all` run at the same time, each in its own session; the last plan writes the new text with its own D1 to D4.

### /vwf:plan-management

- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the first paragraph — the `overrides` list is one of the run fields that "stay `execute`'s" — nothing writes it; the key stays valid for a folder that an earlier release filled.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the `claim` row — omits what a conflict does — the claim is lost only when the row no longer reads `APPROVED` at the new tip; else it is made again, five times at most, then refused with the kind `busy`. `execute` holds the landing lock around it.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the `complete` row — omits its limit — a conflict makes the same write again, and the third one stops it: the row then still reads `RUNNING`, and the resume command finishes it.

### After the command sections

- `site/src/content/docs/plugins/vwf.md` — /vwf:handoff and /vwf:recall, the context-caps hook — a run at a budget writes the reserved `next` and you resume with `/vwf:recall next` — a session with `--parent` writes the handoff `<plan folder>` and never `next`, because two sessions would overwrite it (D21).
- `site/src/content/docs/plugins/vwf.md` — Git work, "The landing" — "A conflict leaves the main checkout mid-merge for you to resolve and commit, or abort" — not for `/vwf:execute`: it aborts its own merge under the landing lock, updates its worktree and lands again, and stops at the third conflict.
- `site/src/content/docs/plugins/vwf.md` — Git work, "A write to a core branch" — another session that changed "the same `docs/plans/index.json` row" gives a `conflict`, "the only result vwf tries again" — a change of any row can give it; a claim is made again only while its own row reads `APPROVED`, five times at most, and a completion stops at the third conflict.
- `site/src/content/docs/plugins/vwf.md` — Git work, "The lock" — the lock of the worktree "is lifted only after a green landing" — only after the completion write landed; the session that writes the completion of a dead plan also unlocks and removes the worktree of that plan (D32).
- `site/src/content/docs/plugins/vwf.md` — Git work, "The update between waves" — it runs "After each wave but the last, and before the first wave of a resume" — also at the landing, with the plan gate in place of the wave gate; there, a failed or skipped update and a conflict with no answer stop the landing, the row still `RUNNING`.
- `site/src/content/docs/plugins/vwf.md` — Git work, "Each file that conflicted is reviewed" — omits the landing — a file that no `review` row covers gets one wave review before the plan gate and the merge (D27).
- `site/src/content/docs/plugins/vwf.md` — Git work, the bullet "A plan that reuses the shared worktree of `/vwf:execute all`" — there is no shared worktree — remove the bullet.
- `site/src/content/docs/plugins/vwf.md` — Git work, "The cleanup" — it runs "at every exit of `/vwf:execute all`" — only after a green landing and in `/vwf:handoff`.
- `site/src/content/docs/plugins/vwf.md` — A worked walkthrough — "`/vwf:execute all` runs the whole chain, one runner per plan" — one session for each plan, which starts when its parents are complete.

## site/src/content/docs/how-to/

- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — the text above the first `##` heading — "`all` to run every runnable plan in turn" — every plan that can start, each in its own session, at the same time.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — "`all` takes `next`'s pick, hands it to an `execute-runner` subagent", "one plan at a time, until nothing is runnable or a plan stops" — the parallel run; it ends with one table, a row for each session.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — "Every plan runs in one shared worktree", each plan is held, all land together, and each after-landing step runs once after the last landing — each plan has its own worktree and lands by itself; the parent runs each step once at the end.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — "The one question comes at that landing", the answers are overrides, and a runner's question is relayed — a plan recorded not to merge asks in its own session; the parent asks each other question and sends the answer back; there are no overrides.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — "If a plan stops, nothing lands by itself" — the other plans continue and land; only the plans that need the stopped one wait.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — "Under `all`, each runner is that fresh context" — each session that `all` starts is.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — "when the model starts the skill itself", it "first asks whether to start a new session or continue" — not in a session that `all` started.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — another `next` or `all` "sees the row taken and picks something else", and the session that lands second "re-reads the queue and re-picks" — `all` takes no pick, and a second parent is refused while the first one lives; a claim is lost only when its own row no longer reads `APPROVED`, else it is made again.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — "A `RUNNING` row is never taken over, however long it has sat there" — save by `all` that takes over its own earlier run: it asks once whether to resume the plans whose session is gone.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — "(or, under `all`, reuses the one worktree that every plan of the run shares)" — remove it.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — "The plan gate runs once, at the end" — again at the landing, when the update there moved something.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 5. Read the report — "Then it runs the after-landing steps" — not in a session that `all` started: the parent runs them once at the end.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 5. Read the report — "If the branch did not merge, no step runs; the report lists each with its command, for after your hand merge" — also when the completion write was not pushed: by hand after the push when that push was refused, else left to the resume.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — When it stops early — "A merge conflict at the landing is the one hard halt", with the status `BLOCKED` and the main checkout "left in the middle of that merge" — the conflict comes up in the worktree of the run, where an agent resolves it or you are asked; with no answer the landing stops, the row still `RUNNING`. One in the main checkout is aborted and landed again, and stops at the third time.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — When it stops early — omits a landing that stopped half-way — the same command does only the rest of it; after a refused push of the completion write you run the push and the after-landing steps by hand, and there is nothing to resume.
- `site/src/content/docs/how-to/operate/sessions-and-handoff.md` — When to hand off — "the same `/vwf:recall` surfaces the `/vwf:execute <folder>` launch line" — a session that `all` started writes the handoff `<plan folder>`, so it is `/vwf:recall <plan folder>`.
- `site/src/content/docs/how-to/operate/sessions-and-handoff.md` — When to hand off — "Under `/vwf:execute all` the same pause ends the loop" — the parent starts nothing more, and the sessions that run go on; each paused plan has its own resume command.
- `site/src/content/docs/how-to/greenfield/single-repo.md` — /vwf:execute — `/vwf:execute all` runs "every runnable plan in turn, each in its own runner subagent, until one stops" — the parallel run.
- `site/src/content/docs/how-to/greenfield/single-repo.md` — /vwf:execute — "under `all`, every plan of the run shares one worktree, without a question" — remove it; each plan has its own worktree.
- `site/src/content/docs/how-to/greenfield/single-repo.md` — /vwf:execute, "Both folders recorded consent to merge on green" — "the finished worktree removed, the index row set `COMPLETE`" — the other order: the row first, then the worktree is removed.
- `site/src/content/docs/how-to/greenfield/single-repo.md` — The execute merge gate — "the run lands itself on green and asks nothing at the landing", and "a consent block that said no" stops it at the report — a session that `all` started asks you there whether to land now, when its consent said no.

## Examined, and still true

This plan corrected the passage on the exempt MCP servers in
`.claude/skills/plugin-authoring/references/checks.md` (D24). These have no untrue passage on how
`all` runs, on the claim or on the landing: `installer/CLAUDE.md`, `site/CLAUDE.md`,
`site/src/pages/`, `docs/plans/migrate.md`, `.claude/skills/release/SKILL.md`,
`.claude/skills/stackgen-plugin/SKILL.md` and the `description` of
`plugins/vwf/.claude-plugin/plugin.json`. The key `consent.end_all_run` is still always `false` and
never asked, as the manual, the how-to and `ci-and-releases.md` say.

## The new sections

The manual, `site/src/content/docs/plugins/vwf.md`, needs these. The passages above can then
point to them.

- `site/src/content/docs/plugins/vwf.md` — new, below /vwf:execute: Run all plans in parallel — nothing explains it — the parent and the plan sessions, the desktop and the terminal, which plans get a session and when a waiting one starts, that each session of the run must be in auto mode, how to open a session, and the one table at the end, all from *The start*, *Starting the sessions* and *The end* of the workflow.
- `site/src/content/docs/plugins/vwf.md` — new, in Run all plans in parallel: Where a question comes — nothing explains it — the parent asks, one question at a time, and you can also answer in the plan session; four things are asked only in the plan session, because Claude Code takes no message of another session as an approval: to accept a security or breaking-API gap, to land a plan whose consent said no, an irreversible or outward-facing decision, and an action that a permission check blocked, all from *A question* of the workflow.
- `site/src/content/docs/plugins/vwf.md` — new, in Run all plans in parallel: A decision that another plan needs — nothing explains it — when a decision is relevant to another plan, that it is recorded there with its source, and that you are asked when it contradicts a ruling, all from *Passing a decision* of the contract.
- `site/src/content/docs/plugins/vwf.md` — new, in Run all plans in parallel: When a plan or the parent stops — nothing explains it — the states `failed` and `stopped`, the resume command with `--parent`, which makes the plan a part of the run again (D26), and that `/vwf:execute all` in a new session takes over a run whose parent ended, and asks once about the plans whose session is gone, all from *A stop* and *A parent that ended* of the workflow.
- `site/src/content/docs/plugins/vwf.md` — new, in When a plan or the parent stops: A plan session cannot become the parent — nothing explains it — `all.mjs open` refuses a session that has an entry in the open run, so type `/vwf:execute all` in a new session; it also refuses while another parent lives, and names it, and while a plan session lives of an open run whose base repo is another checkout with the same directory name, because the two share one run file.
- `site/src/content/docs/plugins/vwf.md` — new, in Run all plans in parallel: The after-landing steps of a run — nothing explains it — the parent keeps the steps of each landed plan with the verb `after` (D23), reads them from the plan folder and never from a message, and runs each once when each session is `landed`, `failed` or `stopped` (D25); a session that lands with no live parent, while another session of the run lives, runs none and reports them (D28); a step of a plan whose session ended in the landing is named as *not proved*.
- `site/src/content/docs/plugins/vwf.md` — new, below Git work: The landing lock — nothing explains it — each run of `/vwf:execute` takes it for the claim, for the merge with the completion write, and for the after-landing steps, and releases it before each question; the planners do not use it; a caller waits while the holder lives, and only you run `unlock <plan> --force`; a dead lock is replaced, and the session that replaces it aborts the open merge of the dead plan, or writes its completion and removes its worktree, all from *The landing lock* of the contract.
- `site/src/content/docs/plugins/vwf.md` — new, below Git work: A landing that is not complete — nothing explains it — the resume that does only the rest of a landing, the push that was refused and who runs the steps then, and the worktree that is gone, all from *A landing that is not complete* and *The completion write* of `plugins/vwf/skills/execute/references/land.md`.
- `site/src/content/docs/plugins/vwf.md` — new, in Caveats: Finish each run before this upgrade — nothing says it — a session that loaded an older vwf takes no landing lock, so it can land at the same time as a new one; restart each open session after the upgrade.

## The real test

This section is for the gates unit of the last plan (its D15), and no document correction. A
started session loads the installed vwf, so this plan tested only its scripts (D18). The real
test uses small plans in a scratch repo and must show these points, which nothing tested yet:

1. `AskUserQuestion` in a `claude --bg` session with nobody attached.
2. How long an idle background session keeps its process, and that a message still wakes it.
3. A message from a background session to a desktop session.
4. A desktop session that starts vwf by `start_session`; this part needs the user.
5. The run itself: two sessions at the same time, a third that waits for both, a question that
   goes to the parent and an answer that comes back, a decision that reaches another plan, two
   landings that do not overlap, and no lock and no worktree that stays.
