Corrected by 2026-12-25-plan-monitor

# Owed documents — gap categories, review rounds and accepted gaps

This list is for the last of the four plans, the monitor plan, which corrects the documents
of all four (D28). Nothing here is applied yet. Release nothing before it is.

Each line reads `- <path> — <heading> — <what is untrue> — <the correction>`. A line that
starts its third part with *omits* names a missing fact, not a false one. Find each passage by
its heading and its quoted words. The rules themselves are in
`plugins/vwf/assets/gap-severity.md`, named *the asset* below. A *blocking* gap is an open gap
that is critical, high or medium.

## Owed release levels

This plan records `NONE` for each project (D29). The last plan records these levels for all
four plans, or a higher one:

- `vwf` — MINOR: the gap categories, the loop with no round cap, the `accept` verb and the accepted record are new behaviour.
- `stackgen` — PATCH: one sentence of `plugins/stackgen/skills/stackgen-stack-template/references/generator.md` changed, no behaviour.
- `site` — PATCH: the manual changes when this list is applied.
- `installer` — none: no file of it changed.

## CLAUDE.md

- `CLAUDE.md` — Where the detail lives — "leaving it live when one is, archived once you ask": the archive no longer moves a folder with an open gap — archived once you ask and each open gap has a decision: accepted, or fixed in a new plan, which keeps the folder live until that plan takes the gaps.
- `CLAUDE.md` — Where the detail lives — "at run time asks you only what the plan missed" — the run also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it.

## readme.md

- `readme.md` — The workflow — "asking you, at run time, only what the plan missed" — it also asks about each gap that still blocks after three fresh attempts of its review loop, fix or accept.
- `readme.md` — the text above the first `##` heading, in step 4 "Execute" ("asking you only what the plan missed") and in the paragraph "You drive it with slash commands" ("while executing only what the plan missed") — it also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it.

## .claude/docs/

No passage is untrue. The files name no gap category, round cap, closing pass or accepted gap.

## .claude/skills/vwf-plugin/

- `.claude/skills/vwf-plugin/SKILL.md` — Foundations & ordering — omits `accept` from the list of the `plan-management` verbs ("`status`, `complete`, `archive`, `next`") — add `accept <folder> <gap id>… [reason]`, a request of the user that a session runs, not a call of a planner or the executor.
- `.claude/skills/vwf-plugin/SKILL.md` — Foundations & ordering — "leaving it live when one is, for the `archive` verb once the user asks in prose" — the archive then asks about each open gap, and moves the folder only when none is open.
- `.claude/skills/vwf-plugin/SKILL.md` — Foundations & ordering — "at run time it asks the user only what the plan missed" — it also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it.
- `.claude/skills/vwf-plugin/SKILL.md` — Invocation policy — a session calls `plan-management` "when the user asks in prose to archive a folder or list the queue", and the skill writes only "the plan index or a folder's `status` or `run`" — a session also calls it to accept a gap of a landed plan; that verb writes the gap's `state` and `text`, the accepted record and a held implementation stamp.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute` row — the wave review is "capped at two rounds under the convergence guard", then "one closing pass" — it repeats until only small gaps or none are left, with no cap and no closing pass; after a stalled round a fresh agent makes the next fix, and after three such attempts the user is asked.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute` row — "at run time it asks the user only what the plan missed" — it also asks about each gap that still blocks after three fresh attempts.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute` row — omits what "no blocking gap" means at the landing — an open critical or high gap, or an open entry that starts with `QUESTION` or `STOPPED`, stops it; the entry of an update conflict does not; other medium and small gaps land and keep the folder live.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `verify` row — omits accepted gaps — a criterion or a missing harness with an accepted record counts as passed and does not hold the release.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `plan-management` row — "Ten verbs", and it writes only rows, `status`, `run` and the move — eleven verbs with `accept`; it also writes the decision on an open gap outside a run, the accepted record, and the implementation stamp that only an accepted gap held back.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `plan-management` row — for `archive`, "every warning asks" and "the one refusal is a backlog list that contradicts itself" — the archive first needs a decision on each open gap; it also refuses a folder that did not land while a worktree of its run exists, and a landed folder with an open `[security]` or `[breaking-api]` entry; `--force` skips none of this.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `plan-management` row — omits the counts that `complete` writes — it writes `open` and one count for each category, and leaves a row with a `moved_to` as it is.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the paragraph on the stage pipeline — "the convergence guard and the closing pass" — the closing pass is gone, and the guard is only the test for a stalled round; the loop is in `assets/gap-severity.md`.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `plan-rulings-reviewer` row — the planner asks the user each gap, "looped to `NO GAPS`, four rounds at most" — each gap has a category; the planner asks only critical, high and medium ones and settles small ones itself; there is no cap, and after three rounds in a row with no reduction it asks once, continue or accept.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute-code-reviewer`, `execute-security-reviewer` and `execute-ux-reviewer` rows — omit the new contract — each finding has one of the four categories; a later round answers `RESOLVED` or `OPEN` for each open finding first; an accepted gap is not reported again.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute-acceptance-verifier` row — omits accepted gaps — it gets no accepted record and returns the real result; the orchestrator and `/vwf:verify` read an accepted criterion as passed.
- `.claude/skills/vwf-plugin/references/assets.md` — vwf's assets, hooks and vendored code, the `execute-stages.md` row — it holds "the **closing pass**" and the convergence guard as a stop of the loop — remove the closing pass; the guard is the test for a stalled round, and the loop rules are in `gap-severity.md`.
- `.claude/skills/vwf-plugin/references/assets.md` — vwf's assets, hooks and vendored code, the asset table — omits `gap-severity.md` — add a row: the one text for the four categories, the end of a review loop, the stalled loop, and how a gap is accepted.
- `.claude/skills/vwf-plugin/references/assets.md` — vwf's assets, hooks and vendored code, the `memory.md` row — only "a `/vwf:execute` run's decision records" leave the main checkout, and "a run's gaps go to the plan folder's `index.json` alone" — a gap that the user accepts also gets a record `docs/memory/gaps/<date>-<slug>-accepted.md`, written by a run in its worktree, by a planner in the worktree of the approval commit, or by `accept` in the worktree of its core-branch write.
- `.claude/skills/vwf-plugin/references/docs-tree.md` — The docs vwf maintains, OKF, and format versioning — a row's `gaps` is "`{open, moved_to}`" after landing — it is `{open, critical, high, medium, small, moved_to}`, with `open` the sum of the four counts.

## plugins/vwf/.claude-plugin/

- `plugins/vwf/.claude-plugin/plugin.json` — the `description` key — "an execute that asks only when the plan is silent" — it also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it. Correct the manifest, then run `mise run p:plugins:marketplace`, which regenerates `.claude-plugin/marketplace.json` with the same text; never edit that file by hand.

## site/src/content/docs/plugins/vwf.md

### Before the command sections

- `site/src/content/docs/plugins/vwf.md` — Caveats, "Released APIs are frozen" — "the only way out is a conscious major-version bump" — the user can also accept the break, but only as the answer when the review loop has stalled after three fresh attempts.
- `site/src/content/docs/plugins/vwf.md` — Caveats, "High-touch where it matters" — `/vwf:execute` "asks you only what the plan missed" — it also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it.
- `site/src/content/docs/plugins/vwf.md` — Caveats, "High-touch where it matters" — it "stops for you only when a gate is red, a question goes unanswered, or consent said no" — an open critical or high gap stops the landing too.
- `site/src/content/docs/plugins/vwf.md` — The mental model, "Verify & feedback" — omits accepted gaps from "a clean production run" — a criterion with an accepted gap counts as passed.
- `site/src/content/docs/plugins/vwf.md` — The mental model, "Verify & feedback" — breaking a released API is blocked "unless you consciously cut a new major version" — the user can also accept the break, but only as the answer when the review loop has stalled after three fresh attempts.
- `site/src/content/docs/plugins/vwf.md` — The mental model, the paragraph on the plan folder — "one left live is archived when you ask" — it is archived when you ask and each open gap has a decision.
- `site/src/content/docs/plugins/vwf.md` — The mental model, the same paragraph — "asking you only what the plan missed" — it also asks about each gap that still blocks after three fresh attempts.
- `site/src/content/docs/plugins/vwf.md` — The mental model, the flowchart, the `/vwf:execute` node — "asks only what the plan missed" — it also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it.
- `site/src/content/docs/plugins/vwf.md` — Commands, the `/vwf:plan-management` row — a session calls it only "when you ask to archive or list" — also when you ask to accept a gap of a landed plan; it also writes the decision on a gap, the accepted record and a held stamp.
- `site/src/content/docs/plugins/vwf.md` — Commands, the `/vwf:execute <folder>` row — "asking only what the plan missed" — it also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it.
- `site/src/content/docs/plugins/vwf.md` — Commands, "Two skills go in the other direction" — a session reaches `plan-management` only "to archive a folder or see the queue" — also to accept a gap.

### The planners

- `site/src/content/docs/plugins/vwf.md` — /vwf:plan, "A landed plan's gaps close first" — any `gaps.open` above `0` stops the planner — only an open critical, high or medium gap does; a row with only small gaps gives one line, and planning continues; a row with an `open` count and no categories reads as medium gaps.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan, the same passage — the hand-off sets `gaps.open` to `0` — it sets `open` and the four category counts to `0`; a plan that takes the gaps of a folder takes every open one, small included.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan, the rulings review — `plan` "asks you each one", until `NO GAPS`, "four rounds at most", and "a gap left after round four is ruled on or accepted" — it asks each critical, high and medium gap one at a time, settles each small gap itself in `decisions` and lists it at the hand-off; rounds continue with no cap until only small gaps or none are left; after three rounds in a row with no reduction it asks once, continue or accept; an accepted gap also gets a record in `docs/memory/gaps/` at the hand-off.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan, "Four guardrails keep a plan from building on a gap" ("keeps `execute`'s run-time questions to what the plan missed") and the end of the rulings review ("`execute` asks only what the plan missed") — it also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it.
- `site/src/content/docs/plugins/vwf.md` — /vwf:change-plan, "A landed plan's gaps close first" — any `gaps.open` above `0` stops the planner before the interview — only an open critical, high or medium gap does; only small gaps give one line and the planner continues; a request that takes the gaps takes every open one.
- `site/src/content/docs/plugins/vwf.md` — /vwf:change-plan, the rulings review — `change-plan` "asks you each one" and "loops until `NO GAPS`, four rounds at most" — it asks only critical, high and medium gaps, settles small ones itself and lists them at the hand-off, and has no cap; after three rounds in a row with no reduction it asks once, continue or accept.

### /vwf:execute

- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the opening paragraph — it "asks you only what the plan missed, stops only at a few defined pause points" — it also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the keys of an index row — `gaps` is "`{open, moved_to}`", and a later plan sets `open` to `0` — it is `{open, critical, high, medium, small, moved_to}`, `open` the sum of the four; a `closed` or an `accepted` entry is not counted; the later plan sets all five to `0`.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, `execution: teams` — "each relay one of the wave review's two rounds" — each relay is a round, with no limit; a fresh attempt, and the fix after your answer, is a new agent and never a relay.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the wave review — findings loop "for at most two rounds under the convergence guard" — rounds continue until only small gaps or none are left; the exception for a docs finding in a file no unit owns stays.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the wave review — omits its check of accepted records — it also gets each `-accepted.md` record that the run branch made, changed or deleted, marked as passed, failed or repaired; one that no answer of yours supports is a high finding (see *The new sections*).
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the rounds of a `review` row — omits what a later round gets — beside the fix commits, each reviewer gets the open findings of the round before and answers `RESOLVED` or `OPEN` for each; a fix that changed no file starts no engine and no reviewer, and the round is stalled.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, a finding on a file whose unit the row does not cover — omits a finding that maps to no unit — when it blocks, or is security or breaking-API, you are asked at once; a small one becomes an open gap.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "Security findings are always fixed" — a breaking-API finding is "cap-exempt, never downgraded to a gap", and other findings "loop up to 4 rounds" — there is no cap for any finding; security and breaking-API findings are fixed at every category, a small one too, and only you can accept one, as the answer after three fresh attempts.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the same bullet — a loop that stops runs a closing pass, what stays open is `contested`, and a row is green after a clean round or a closing pass — there is no closing pass and no `contested` state; the row is green when only small gaps are left and each question has its answer; each small gap that is left becomes an open entry of `gaps`.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the acceptance and UX pass — it runs "with the same 4-round cap" — each of the two stages has its own loop with no cap; a FAIL is high, a NOT-COVERED is medium, a UX finding that breaks WCAG A is at least high, and an accepted criterion counts as passed.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "Loops stop when they stop converging" — the whole bullet: the round cap, the guard that ends the loop, the closing pass, the oscillation, "no gap stays open" after an accept — replace it with the loop and the stalled loop of *The new sections*; a stalled round no longer ends a loop.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "It asks what the plan missed" — a recorded fact of the run is only "an `open` gap" — it is an open medium gap; it does not stop the landing, and it holds back the stamp of a `covers` doc that it names.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "The blueprint learns what's built" — the reconcile is "the single sanctioned blueprint edit", and nothing says when a gap holds a stamp back — an open critical, high or medium gap that names the doc holds it back, a small or an accepted one does not; `plan-management` also sets a held stamp when you accept the gap after the landing.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "It asks you only what the plan missed" — "a run question exists only for a hole the plan left" — a gap that still blocks after three fresh attempts is a question too.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the paragraph on a run with no one to answer — omits the category — the open entry is at least medium, and at least high for a security or breaking-API gap, whose text holds the mark `[security]` or `[breaking-api]`.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "Three former stops are now questions" — only a security or breaking-API finding that does not converge is asked, and the answer "authorises that one action" — each blocking gap of any loop is asked after three fresh attempts, and the answer is a fix in a direction, after which the rounds continue, or an accept.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the flowchart — "wave review — contract only, two rounds" — "wave review — contract only, until only small gaps are left".
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "The final report presents everything" — "the review findings that survived the cap" and "the consolidated gap list marked by cap or guard" — the open gaps by category, the highest first, with the count of each; the accepted gaps with their reason and record, and each criterion that passed because it was accepted; each loop that stalled, with its fresh attempts and your answers.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "Then it lands per the recorded consent" — omits what "no gap blocks" means — at the landing, an open critical or high gap blocks, and an open entry that starts with `QUESTION` or `STOPPED`; the entry of an update conflict does not; any other open medium or small gap lands, and the folder stays live.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "Where the folder ends up depends on the gap list" — an entry's `state` is "`open` or `closed`", and "the closing pass resolved" a finding — the state is `open`, `closed` or `accepted`, each entry has a `severity`, a small gap that a loop leaves is `open` too, and there is no closing pass.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the same passage — "When you rule on an entry, set its `state` to `closed`", then ask for the archive "after reconciliation" — you can also accept an entry, by request or at the archive, and the archive asks about each entry that is still open.
- `site/src/content/docs/plugins/vwf.md` — The action log — "each review round with its range and finding counts", "each gap with its source": omits the categories — a round also logs its open findings for each category and the number of a fresh attempt; a gap logs its `severity`, and its state can be `accepted`; the summary shows the category of each gap.

### /vwf:plan-management

- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the first paragraph — a session calls it "to unclaim a stale plan, archive a plan folder or to see the queue" — also to accept a gap of a landed plan.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the first paragraph — "It owns four things and nothing else" — it owns six: also the decision on an open gap outside a run, with its accepted record, and the implementation stamp that only an accepted gap held back.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the first paragraph — the `gaps` list "stay `execute`'s" — except the `state` and the end of the `text` of an entry, which `accept` and `archive` write.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, "One script reads and writes both files" — omits two checks of `plan.mjs` — `append` refuses a new entry of `gaps` with no `severity`, and `validate` refuses a row with one to three of the four counts, or a sum that is not `open`.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the verb table — omits `accept <folder> <gap id>… [reason]` — add the row: only on your word; accepts open gaps of a landed plan, writes the record, the counts and a held stamp; refuses a folder that did not land, an archived folder, a folder whose gaps a later plan took, and an entry marked `[security]` or `[breaking-api]`, and names what to do instead.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the `add` row — each `gaps_of` row gets "`open` `0`" — it gets `0` for `open` and the four category counts.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the `complete` row — it writes "its `gaps` count" — it writes `open` and one count for each category, and leaves a row with a `moved_to` as it is.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the `archive` row — "every warning asks" and "the one refusal is a backlog list that contradicts itself" — the archive first needs a decision on each open gap, and has two more refusals: a folder that did not land while a worktree of its run exists, and a landed folder with an open entry marked `[security]` or `[breaking-api]`; `--force` overrides only the backlog refusal.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the `list` row — omits the gaps of a row that waits for its archive — the row shows its open gaps for each category, or the plans that took them.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, "Archiving is asked for, not typed" — a folder with a gap still open is retired by asking — the archive shows the count for each category and asks about each open gap, the highest first: accept it, or fix it in a new plan; one answer can accept all small gaps; a gap to fix keeps the folder live, and the report prints the planner command that takes it.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the same passage — "a `RUNNING` row shown as in flight and left out" and "gives its row the same `COMPLETE`-and-sweep edit" — still true for the list; but when you name a folder whose branch a person merged by hand, the archive first sets its row `COMPLETE` with the counts, also when gaps keep the folder live, so that a later plan can take them.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the same passage — "an unrun plan is a warning you answer, not a refusal. The one refusal is" the backlog one — for a folder that did not land, the archive refuses while a worktree of its run exists; with none, it asks one question, close all open gaps because the plan did not land, or stop.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, "It never commits" — the only commit of a session is "for a standalone archive" — also for `accept`; the message is `docs: accept gaps — <folder>` when gaps were accepted and the folder did not move, and `docs: plan gaps — <folder>` when only the counts of the row were written.

### After the command sections

- `site/src/content/docs/plugins/vwf.md` — /vwf:verify — each failure "becomes a gap" or is operational — a FAIL, a NOT-COVERED or a missing harness with an accepted record counts as passed, writes no new record, and is named in the report.
- `site/src/content/docs/plugins/vwf.md` — /vwf:verify, the release — "a clean run" offers the release — a run is also clean when its only failures are accepted ones; an acceptance that you revoked does not count.
- `site/src/content/docs/plugins/vwf.md` — Memory, the folder table — `gaps` holds only "holes found outside a run, and points parked during Q&A" — it also holds each gap of a plan that you accepted.
- `site/src/content/docs/plugins/vwf.md` — Memory, the names of a record — a record is `<date>-<slug>.md`, and a taken name gets the suffix `-2` — an accepted gap is `<date>-<slug>-accepted.md`, and its number goes before the suffix, `<date>-<slug>-2-accepted.md`.
- `site/src/content/docs/plugins/vwf.md` — Memory, "A recall lists, then matches" — omits accepted records — a recall for open work skips a record whose name ends in `-accepted`, because it is a settled decision, unless you revoked it.
- `site/src/content/docs/plugins/vwf.md` — Memory, "Nothing else lives there" — a gap that a run finds goes into the `gaps` list "only" — an accepted one also gets its record.
- `site/src/content/docs/plugins/vwf.md` — Memory, where the tree is — records are "always in the main checkout, except a `/vwf:execute` run, which writes its decision records" — a run also writes the record of each gap you accept; and there are two more exceptions, `accept` or `archive` in the worktree of its core-branch write, and a planner's hand-off in the worktree of the approval commit.

## site/src/content/docs/how-to/

- `site/src/content/docs/how-to/index.md` — Running a live product, "Change something the blueprint does not describe" — "asking you only what the plan missed" — it also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it.
- `site/src/content/docs/how-to/operate/sessions-and-handoff.md` — When to hand off — a `/vwf:execute` run "asks you only what the plan missed" — it also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — the text above the first `##` heading — `/vwf:execute` runs the folder "asking you only what the plan missed" — it also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 1. Ask for the plan, not the change — any `gaps.open` above `0` stops the planner, and the hand-off sets `gaps.open` to `0` — only an open critical, high or medium gap stops it, and only small gaps give one line; the hand-off sets `open` and the four category counts to `0`.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 3. Approve the shape — `change-plan` asks each case "until the reviewer finds nothing, four rounds at most" — it asks only critical, high and medium gaps, settles small ones itself and lists them at the hand-off, and has no cap; after three rounds in a row with no reduction it asks once, continue or accept.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — "it needs you only for what the plan missed" — also for a gap that still blocks after three fresh attempts.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — a reviewer checks the wave "with at most two rounds of findings", and "The two-round loop has one exception" — the rounds continue until only small gaps or none are left; the exception for a docs finding stays, without the words "two-round".
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — "When the two rounds end with findings still open, one closing pass fixes exactly those findings" — there is no closing pass; after a stalled round a fresh agent makes the next fix, and after three such attempts you are asked, fix in a direction or accept.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 5. Read the report — "the review findings that survived the cap" — the open gaps by category, small ones included, the accepted gaps with their records, and the loops that stalled.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 5. Read the report — "a landing with a gap still open leaves the folder live instead, to be archived when you ask" — it is archived when you ask and each open gap has a decision.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — When it stops early, the plan you decide not to run — it "is retired the same way a completed one is", and only the backlog lists can refuse — the archive refuses while a worktree of its run exists; with none and with open gaps, it asks one question, close them all because the plan did not land, or stop; a landed folder needs a decision on each open gap.
- `site/src/content/docs/how-to/greenfield/api-only-service.md` — 9. /vwf:verify, and the release freeze — a change that is not additive is blocked "unless you consciously cut a new major version" — the user can also accept the break, but only as the answer when the review loop has stalled after three fresh attempts.
- `site/src/content/docs/how-to/greenfield/single-repo.md` — /vwf:execute ("It asks you only what the plan missed") and Plan approval ("The run asks you only what the plan missed") — it also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it.
- `site/src/content/docs/how-to/greenfield/single-repo.md` — /vwf:execute, the end of the walkthrough — only "A red gate, a question no one answered or an answer that said stop, or a `no` in the consent block" stops the run at the report — an open critical or high gap stops the landing too.
- `site/src/content/docs/how-to/greenfield/single-repo.md` — /vwf:verify — "A behaviour failure becomes a gap" — not when its criterion has an accepted gap: it then counts as passed and is named in the report.
- `site/src/content/docs/how-to/greenfield/single-repo.md` — The execute merge gate — the list of what stops the run at its report has no gap in it — an open critical or high gap stops the landing too.
- `site/src/content/docs/how-to/greenfield/single-repo.md` — The execute merge gate, "Non-blocking gaps do not stop the landing" — "close each one at its source" is the only way — a medium or small gap lands and keeps the folder live; you fix it in a new plan or accept it, and the archive asks about each one that is still open.

## site/src/pages/

- `site/src/pages/index.astro` — the `description` of the page, the `description` of its `jsonLd`, the hero paragraph, and the section "Four phases, one slash command each." — "asking only what the plan missed" and "it asks only what the plan missed" — it also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it.
- `site/src/pages/llms.txt.ts` — the `DESCRIPTION` constant — "asking only what the plan missed" — it also asks about each gap that still blocks after three fresh attempts of its review loop: fix it in a direction, or accept it.

## Examined, and still true

- `site/src/content/docs/plugins/stackgen.md` — the convergence guard of four rounds is the generator's own rule, which this plan does not change (D16). The same holds for `.claude/skills/stackgen-plugin/SKILL.md`.
- `pipeline.review_round_cap` is retired (D13), and no document of the lists above names it.

## The new sections

The manual, `site/src/content/docs/plugins/vwf.md`, needs these. The passages above can then
point to them.

- `site/src/content/docs/plugins/vwf.md` — new, below /vwf:execute: The categories of a gap — nothing explains them — the four categories with their meanings, the higher one when two fit, medium for an entry with no category, what *blocking* means in a loop, at a new plan and at the landing, and the floors for entries that are not findings, all from *The categories* of the asset.
- `site/src/content/docs/plugins/vwf.md` — new, below /vwf:execute: The review loop — nothing explains it — one loop for the wave review, the `review` row, acceptance and UX, with no cap; it ends when only small gaps or none are left; small gaps are fixed only beside a blocking one; security and breaking-API gaps are always fixed; the rulings review differs, all from *The review loop* of the asset.
- `site/src/content/docs/plugins/vwf.md` — new, below /vwf:execute: The stalled loop — nothing explains it — when a round is stalled, the fresh agent with no text of an earlier attempt, the question after three fresh attempts, the two answers and what each does, and the count of zero after a fix answer and after a resume, all from *A stalled loop* of the asset.
- `site/src/content/docs/plugins/vwf.md` — new, below /vwf:plan-management: How to accept a gap — nothing explains it — the four times you can accept one: in the rulings review, during a run, at an archive, and later by asking a session to accept the gap ids of a landed folder with a reason; the record and its lines; what an accepted gap changes for a criterion, a stamp and `/vwf:verify`; and that a security or breaking-API gap is accepted only as the answer in a run, all from *Accepting a gap* of the asset.
- `site/src/content/docs/plugins/vwf.md` — new, in How to accept a gap: How to revoke an acceptance — nothing explains it — delete the record, or write your contrary decision in it; a revoked record that you did not accept again counts for no reader, though its name still ends in `-accepted`: recall, the planners, the reviewers and `/vwf:verify` all read the gap as open, per *Gaps — blueprint and plan holes* of `plugins/vwf/assets/memory.md`.
- `site/src/content/docs/plugins/vwf.md` — new, in How to accept a gap: Only you accept a gap — nothing says that a run tests this — each `-accepted.md` record that the run branch made, changed or deleted counts only when the `index.json` of its source plan holds your acceptance or your revocation of it, and it says no more than that entry; one that fails is a high finding of the wave review, is not committed as an accepted record and is removed or restored; in the base checkout of a `sibling` member it is only named in the final report, all from *A record of the run branch* of `plugins/vwf/skills/execute/references/waves.md`.
