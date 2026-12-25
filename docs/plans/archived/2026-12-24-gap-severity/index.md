# Plan — Gap categories, review rounds and accepted gaps (2026-12-24)

## Goal

Each gap that a review of a plan finds has a category: critical, high, medium or
small. The rounds of a review continue until only small gaps or none are left. The
user can accept a gap, and the acceptance is stored as memory. No plan is archived
with a gap that the user did not decide on.

This is plan 1 of 4. The next plans are the plan graph, the parallel sessions of
`/vwf:execute all`, and the monitor. They are not written yet.

It reverses four standing rules:

- The round caps: two for the wave review, four for the other reviews, and the
  closing pass after them.
- Any open gap of a landed plan stops the next plan (interview item 2b). Now only a
  critical, high or medium gap does.
- A run writes no record in `docs/memory/gaps/`. Now it writes one for an accepted
  gap.
- An accepted finding leaves only a `decisions` entry
  (`2026-11-08-execute-asks-the-user.md`). Now it is also a gap with the state
  `accepted`.

## Facts the survey established

- The survey read `develop` at `061d8958`. The plan
  `2026-12-24-git-workflow-to-bootstrap` changes many of the same files before this
  one runs, so find each passage by its heading.
- Today only the security reviewer names its categories, with `low` as the last. The
  code and UX reviewers print `[severity]` with no list. The wave review, the
  rulings review and the acceptance verifier have none.
- A finding is wrong code, a gap is a hole in the plan. Findings do not enter the
  `gaps` list today, except when a rule records one. This plan adds each finding that
  stays small, or is accepted.
- `docs/memory/problems/2026-11-06-review-loop-never-settles-on-a-local-server.md`
  records a loop that found new problems in each round. D3 bounds that case.
- The schema is closed: an unknown key is an error, and `plan.mjs` validates the whole
  file before each write. So a new key is optional, or older files break.
- The monitor reads `state` as text and ignores an unknown key of a gap. It counts only
  `open` entries. It needs no change here; the fourth plan shows the counts.
- The commit hook `plugins-check` refuses a `${CLAUDE_PLUGIN_ROOT}` path that does not
  exist. U1 makes `gap-severity.md`, and U2 to U4 cite it, so U1 is committed first.
  The commits of a wave go in the order of the unit ids. U1 writes that file first.
- In wave 1, a check can be red because of the files of another unit. A unit corrects
  only what its own files cause, and names the rest in its return block. The wave gate
  decides after all units returned.
- `mise run test` runs no test here. The tests run with `mise x -- pnpm vitest run`.
  The tests of the monitor run with `claude plugin test plugins/vwf`.
- `code:precommit` without `--all` examines only uncommitted files.
- `.config/vwf.yaml` lists `p:plugins:local` under `after_landing`, so each landing runs
  it. Only a restarted session uses the new version.

## Unit contract

Every unit prompt carries, in order: its ruling quoted from this plan, its
owned paths plus "touch nothing outside this list", the facts section, the
plan's shared files, and the return block below. A unit never bumps a version,
never runs a generator, never edits a doc, never adds a dependency the plan
does not list, never commits. A unit deletes with plain `rm`, never `git rm` —
it stages nothing. A unit never writes a lock file by hand.

A unit returns exactly this block and nothing else — no file contents, no diff:

    CHANGED: <path> — <one line>            (one per file)
    DECIDED: <what> — <why>                 (choices made inside scope, or none)
    DOCS FALSIFIED: <path> — <passage>      (reported, never edited; or none)
    QUESTION Q<n>: <the question, readable alone>
    OPTIONS Q<n>: <option 1, the recommendation> — <consequence> | <option 2> — <consequence> [| <option 3> | <option 4>]
    WHY Q<n>: <path:line or plan section> — <why the plan does not decide it>

The three QUESTION lines repeat per question, `n` counting from 1 in the block,
with two to four options; a block with no question carries the one line
`QUESTION: none`. A question is a point the plan does not decide and the unit
cannot settle inside its scope; the unit never proceeds on an assumption.

A unit completes every edit that does not depend on an answer, never builds on a
part an answer can change, then returns all its open questions in one block. Its
edits stay uncommitted in the worktree. The orchestrator asks the user, records
each answer in `decisions`, and resumes the unit with the question ids and
answers; the resumed unit applies them and returns the whole block again.

## Out of scope

- The plan graph, the end of `priority`, parallel sessions and the monitor: the next
  three plans.
- The reviews of the blueprint, the product, the design system and stackgen (D16).
- The correction of the documents: the monitor plan does it for all four plans, from
  `docs-owed.md` (D28), here or under `docs/plans/archived/` when this folder is archived. Release
  nothing before it lands.
- The files `results.md` and `evals.md` of the backlog items B113 and B114.

## Parked

none

## Launch

This folder is already committed and pushed on the branch it was planned on, so
the run's worktree — cut from the integration branch — can see it.

It runs only after `2026-12-24-git-workflow-to-bootstrap` is complete.

Run in a fresh context — a fresh session, or a runner that `all` dispatches —
whichever kind the plan is:

/vwf:execute docs/plans/2026-12-24-gap-severity

or let the queue pick it, by priority:

/vwf:execute next

or run every runnable plan, highest priority first:

/vwf:execute all
