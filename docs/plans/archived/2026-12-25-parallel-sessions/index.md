# Plan — Execute all runs one Claude session for each plan (2026-12-25)

## Goal

`/vwf:execute all` starts one Claude session for each plan that can start, and they
run in parallel. The session where the user typed it is the parent: it asks the
questions, passes messages and starts the next plans. Each plan lands by itself, one
at a time.

This is plan 3 of 4. The last one is the monitor, which also corrects the documents of
all four and has the real test of this plan.

It reverses these standing rules:

- `2026-10-07-execute-all.md`: one plan at a time, in runner subagents, and the run
  ends at the first stop.
- `2026-10-07-execute-all-overrides.md`: one shared worktree. The landings held to the end are a
  later rule, in `workflows/all.md` only.
- Every conflict on the plan index is a lost claim.

## Facts the survey established

- Tested on 2026-12-25 with Claude Code 2.1.353, on this repo. `claude --bg` takes a slash
  command as its prompt and runs the skill. It prints `backgrounded · <id> · <name>`, and
  that id is the start of the session id. It ignores `--session-id`.
- The setting `worktree.bgIsolation` with the value `none` lets a background session write
  in `.worktrees/` with no worktree of its own.
- `claude --bg` refuses a folder whose trust prompt nobody accepted.
- `claude agents --json --all` lists the desktop sessions and the background sessions, with
  `sessionId`, `name`, `pid` and `status`; a background one also has `state` and
  `waitingFor`. A session at a permission prompt reads `state` `blocked`.
- In a Bash call, `$PPID` is the claude process of the session, and
  `$CLAUDE_CODE_SESSION_ID` is its session id, on both hosts.
- `ListAgents` shows a session its own name and the names of the others, on both hosts.
  `SendMessage` takes that name. Its contract says that a session in another permission
  mode holds the message for the approval of its user, that a message wakes an idle
  session, and that `notify_when_idle` gives one notice at the end of a turn or at exit.
- The desktop tool `start_session` wants `prompt` and, for `fresh`, a `background` of 80
  characters or more. It takes `permission_mode` up to the mode of the caller. Its schema has
  `title`, `context`, `use_worktree` and `wake_when_done`, and it returns a `local_` id,
  which is not the `sessionId` of `claude agents`. It refuses `user_asked` on a turn that
  an event started, except a turn after all linked sessions ended theirs.
- The contract of `get_session` with `self` says that it returns `permissionMode`.
- `claude agents --json --all` also lists background sessions that ended. Such a row has no
  `pid`. A session that finished its turn but still lives has one.
- Tested too: a message from a desktop session wakes a background session that ended its
  turn. It arrives with `from-session`, `from-name` and `from-mode`. A desktop session that
  is idle for days keeps its `pid`. A row at a prompt has `waitingFor` on both hosts.
  The sender had the mode `prompting` and the receiver `auto`, and nothing held the message.
  `from-session` was the `local_` id of the desktop sender.
  The other direction is not tested.
- Tested: `claude agents --json --all` lists a `claude -p` session, with its `pid`. One
  session id can have two rows, one that ended and one that lives.
- Not tested: `AskUserQuestion` in a `claude --bg` session with nobody attached. The real
  test covers it (D18).
- Not tested: a desktop session that starts vwf, and how long an idle background session
  keeps its process. The real test in the last plan covers these (D18).
- The survey read `develop` at `81543da4`, and the files of
  `2026-12-24-git-workflow-to-bootstrap` in its worktree. Three plans change many of
  these files before this one runs, so find each passage by its heading.
- The monitor names `vwf:execute-runner` in `plan.ts`. That line does no harm with no such
  agent, and the last plan removes it.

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

- The monitor, and the correction of the documents: the last plan. Release nothing before
  it lands.
- Parallel units in one plan: nothing changes there.
- Sessions in the cloud or on another computer.

## Parked

none

## Launch

This folder is already committed and pushed on the branch it was planned on, so
the run's worktree — cut from the integration branch — can see it.

It runs only after `2026-12-25-plan-graph` is complete.

Run in a fresh context:

/vwf:execute docs/plans/2026-12-25-parallel-sessions
