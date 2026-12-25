# Plan — The monitor shows the plan graph, and the documents of the plan system (2026-12-25)

## Goal

The monitor shows the graph of all plans in the parent session of
`/vwf:execute all`, with the gap counts of each plan for each category. The details of
a plan show only in the session that runs it. Each other session shows only its project
and its worktree.

This is plan 4 of 4. It also corrects the documents for all four, and does the real
test of the parallel sessions.

It reverses these standing rules:

- `2026-11-04-monitor-shows-any-plan.md`: the flat list, its order, and any plan in any
  session (decisions 1 to 4).
- `2026-11-15-monitor-row-names-the-project.md`: the plan and the Monitor button in the
  row of each session of the repo.
- `2026-10-25-pane-replays-the-log.md`: the three sources of the pane; the run file is
  the fourth.

## Facts the survey established

- The survey read `develop` at `81543da4`. The three plans before this one change some of
  these files, so find each passage by its heading.
- `refreshLive` in `register.tsx` runs each 5 seconds in every session and takes any
  `RUNNING` row. This is why the plan shows everywhere today.
- `$.session.id()` gives the session id, and the module already compares it with the
  session of the last `run.start`. `$.process.run` starts a program; the module uses it
  for `git` and `tail`.
- `Svg` is there on the graphical surfaces only, and takes no press. `Button`, `Box` and
  `Text` are there on each surface.
- Tested on 2026-12-25: the module also loads in a session that `claude --bg` started.
- The app gives a session the link `claude://claude.ai/epitaxy/<local id>`.
- `all.json` has the format of D4 in `2026-12-25-parallel-sessions`. At this survey the
  file does not exist: read the landed `all.mjs` first.
- `p:site:check` is the gate of the website. It does not run in pre-commit.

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

- A change of the plan format, of `all.json` or of the messages.
- A view of plans of other repos.
- A release: ask the user.

## Parked

none

## Launch

This folder is already committed and pushed on the branch it was planned on, so
the run's worktree — cut from the integration branch — can see it.

It runs only after the three other plans are complete.

Run in a fresh context:

/vwf:execute docs/plans/2026-12-25-plan-monitor
