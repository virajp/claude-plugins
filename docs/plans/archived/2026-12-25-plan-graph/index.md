# Plan — Plans form a graph, without a priority (2026-12-25)

## Goal

Plans form a graph. Each plan names its parents, and starts when they are complete.
The priority of plans is gone. When one request gives several plans, the last one
corrects the documents and holds the common edits.

This is plan 2 of 4. The next plans are the parallel sessions of `/vwf:execute all`
and the monitor. The monitor plan corrects the documents of all four.

It reverses three standing rules:

- The derived priority, `10 + max` over the required plans, and the pick by it.
- A plan learns about a parent that does not exist only at the pick.
- Every plan corrects its own documents, when a request gives several plans.

## Facts the survey established

- The survey read `develop` at `df6cad04`, and the files of `2026-12-24-git-workflow-to-bootstrap` in its
  worktree. Two plans change many of these files before this one runs, so find each
  passage by its heading.
- `requires` already takes any number of entries: a path in the folder, a basename in the
  row. `resolveEntry` in `queue.mjs` says whether one is satisfied.
- No script finds a loop today. An unknown parent shows only at `pick` or `resolve`.
- Nothing compares the owned files of two plans today.
- The row keeps `priority` as a required key today, and the schema refuses an unknown key.
  `plan.mjs remove` cannot remove a key of a row. D4 follows from that.
- The monitor sorts by `priority` in `plan.ts` and shows it in two texts of `view.tsx`.
- The rows of the four plans have a `priority`, because the vwf of today writes it. They
  stay valid.
- The release tasks read the levels of `.config/bootstrap/releases.toml`. A landing writes
  there only a level that is not `NONE`, so D9 needs no change in the landing.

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

- Parallel sessions and the graph view of the monitor: the next two plans.
- The correction of the documents: the monitor plan does it. Release nothing between the
  landing of `2026-12-24-gap-severity` and the landing of that plan.
- The priority of backlog items and of product slices.

## Parked

none

## Launch

This folder is already committed and pushed on the branch it was planned on, so
the run's worktree — cut from the integration branch — can see it.

It runs only after `2026-12-24-gap-severity` is complete.

Run in a fresh context:

/vwf:execute docs/plans/2026-12-25-plan-graph
