# Plan — The monitor shows the backlog (2026-12-26)

## Goal

Each session shows in the row above the prompt how many backlog items wait for a plan,
for each priority. The pane of `/vwf-monitor` shows the same summary, and a button there
opens the detailed backlog.

It reverses one standing rule: in `2026-12-25-plan-monitor.md`, D2, a session with no
plan shows only its project and its worktree. It now also shows the counts and the
Monitor button. It also adds a source to D9 of that record: the pane reads GitHub, and it
keeps a copy in the store of the plugin.

## Facts the survey established

- The survey read the branch `all-2026-12-25-1944` of `2026-12-25-plan-monitor`, at `611704a4`. That plan lands before this one starts. Find each passage by its name, not by its line.
- The row is drawn by `drawChip` in `view.tsx`, from the `AbovePrompt` hook in `register.tsx`. The pane has four views in its render hook: the message, the graph (`drawGraph`), one line (`drawLine`) and the details (`drawTimeline`, or the tree for the terminal).
- `refreshLive` runs each 5 seconds. `refresh` runs each 3 seconds while the pane needs it, and builds the `Run` again. `finish` shows a message and closes the pane after 10 seconds.
- The module has no `gh` call, no network call and no write today. `readAgents` is the pattern for a program that is not always on the path: it tries several paths, has a timeout and is never awaited by a view.
- `$.store` is a JSON store of the plugin that all sessions of the user share, 4 MiB in all. `set` with `ifVersion` writes only while the key stands at that version. The module does not use it yet. The types of the engine are in the `plugin-authoring` skill of Claude Code.
- `$.process.run` rejects when a program cannot start or times out, and gives the first 4 MiB of the output.
- Measured on 2026-12-26: `gh project list` takes 1.8 s and `gh project item-list` 2.0 s. The project of this repo has 62 items, about 65 KB of JSON; the longest text has 8024 characters. The JSON has `items` and `totalCount`.
- Tested on 2026-12-26 with gh 2.108.0: with no login it exits with 4 and prints `gh auth login` on stderr; with a bad token `gh repo view` exits with 1 and prints `HTTP 401: Bad credentials`; an unknown repo or project exits with 1. The texts `missing required scopes` and `rate limit exceeded` are in the program, but were not produced in a test.
- `plugins/vwf/skills/backlog/references/github.md` owns how the project is found and what an unplanned item is.
- `claude plugin test plugins/vwf` runs the tests of the module, only on this Mac. The world object of `graph.test.tsx` is the best base for a new test.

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

- A change of the backlog from the monitor: `/vwf:backlog` does this.
- A backlog on GitLab or on another host than github.com: backlog item B147.
- The backlog of the member repos: the backlog belongs to the product, and is in the base repo.
- A release: ask the user.

## Parked

none

## Launch

This folder is already committed and pushed on the branch it was planned on, so
the run's worktree — cut from the integration branch — can see it.

It runs only after `docs/plans/2026-12-25-plan-monitor` is complete.

Run in a fresh context:

/vwf:execute docs/plans/2026-12-26-monitor-backlog
