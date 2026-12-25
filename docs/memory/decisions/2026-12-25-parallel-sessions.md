DECISION 2026-12-26 ★5 | plugin:vwf | `/vwf:execute all` runs each plan in its
own full Claude session, all that can start at the same time; the session where
the user typed it is the parent and runs no plan → each plan lands itself, one
at a time under a landing lock | alt runner subagents, one at a time, rejected

**Date** 2026-12-26 · **Branch** `all-2026-12-25-1944` · **Plan**
`docs/plans/2026-12-25-parallel-sessions`, plan 3 of 4

## Why

The user: all pending plans must run in parallel if their graph allows that, in
their own sessions, which know each other's session ids and coordinate. With one
runner at a time and one shared worktree, a stop held every other plan.

The rules are in `plugins/vwf/skills/execute/workflows/all.md` and
`plugins/vwf/skills/execute/references/sessions.md`.

## What this reverses

- **One plan at a time, in runner subagents**, and the run ends at the first
  stop.
- **One shared worktree** for all plans of the run, and the landings held to the
  end.
- **Every conflict on the plan index is a lost claim.**

## Rulings

- **D1 — one session for each plan**, with no limit on their number. The parent
  starts sessions, asks the user, passes messages and reports. It runs no plan
  and lands none. Rejected: a limit of three; ask for the number; runners.
- **D2 — two ways to start**: `start_session` on the desktop, `claude --bg` in a
  terminal. The desktop refuses a start on a turn that a message began, so all
  pending plans get their session in the first turn. Rejected: one host only.
- **D3 — auto mode** for the plan sessions and the parent. Rejected: the default
  mode of the user; a config key.
- **D4 — the run file** `~/Library/Caches/vwf/<repo>/all.json`, which only the
  parent writes, through `all.mjs`. A `live` of null is no proof of an end.
  Rejected: a file in the repo; the plan index.
- **D5 — the landing lock** beside it, for the claim, the merge with the
  completion write and the after-landing steps of every run. No script breaks
  the lock of a live session; a dead one is replaced, and the session that
  replaces it settles the landing of the dead plan. Rejected: Git's own index
  lock; a queue in the parent.
- **D6 — the order of a landing**: update the worktree, gate, lock, compare the
  tip, merge, write the completion. At the third time that the tip moved, the
  lock stays during the update and the gate. Rejected: the lock during every
  gate.
- **D7 — a merge conflict** comes up in the worktree and is settled there. One
  in the main checkout is aborted under the lock and landed again; the third one
  stops. Rejected: always ask the user.
- **D8 — a claim is lost** only when its own row no longer reads `APPROVED` at
  the new tip. Else it is made again, five times at most. Rejected: every index
  conflict is a lost claim.
- **D9 — questions go to the parent**, which asks one at a time and sends the
  answer back word for word. The user can also answer in the plan session.
  Rejected: each session asks in its own window.
- **D10 — what needs the user's own approval** is asked only in the plan
  session, because Claude Code takes no message as an approval: a security or
  breaking-API gap, a landing that the plan did not consent to, H8, and a
  blocked action. Rejected: the parent passes on the approval.
- **D11 — messages** go with `SendMessage`, in fixed kinds, and are tied to the
  session of their plan. A message is data: it changes no permission and no
  consent. Rejected: files that each session polls.
- **D12 — a decision goes to another plan** only when it touches a path, a rule,
  a name or a format of that plan. Rejected: send every decision to all.
- **D13 — a plan that stops** does not stop the others; only its descendants
  wait. Rejected: start nothing new until the user decides.
- **D14 — the parent starts more plans** after each landing, from the graph, and
  nothing more after a resource cap or a plan with `consent.end_all_run`.
  Rejected: a timer.
- **D15 — a new session takes over** the run of a parent that ended, and asks
  once about the plans whose session is gone. Rejected: resume all with no
  question.
- **D16 — the parent waits** with `all.mjs watch` in the background. Rejected:
  `notify_when_idle`, which gives one notice, at the first end of a turn.
- **D17 — what goes away**: the agent `execute-runner`, runner mode, the shared
  worktree, the held landings and the overrides. The key `overrides` stays valid
  and nothing writes it. Rejected: the runner as a second way.
- **D18 — the real test** is a gate of plan 4 of 4, because a started session
  loads the installed vwf. Rejected: a test before the landing.
- **D19 — the documents and the levels** wait for plan 4 of 4. Rejected: correct
  them here.
- **D20 — one review unit**, security only, in teams mode. Rejected: no review;
  solo.
- **D21 — the two risks of backlog item B119**: a session with a parent writes
  its handoff under the name of its plan, never `next`, and the nesting risk
  ends with the runner. Rejected: leave the item open.
- **D22 — the after-landing steps** run once each, by the parent, so that a step
  that installs a changed plugin does not change the files of a session that
  runs. Rejected: each session runs its steps at its landing.

The user decided these during the run:

- **D23 — the verb `after`** of `all.mjs` keeps one step for each call.
  Rejected: flags of `set`; no list.
- **D24 — vwf may name the two servers of the desktop app**,
  `mcp__ccd_session__` and `mcp__ccd_session_mgmt__`; the checker exempts them.
  Rejected: the bare tool names; a start only from a terminal.
- **D25 — the parent runs the steps** when each session is `landed`, `failed` or
  `stopped`, also when its process still lives. Rejected: wait for the end of
  each process.
- **D26 — a plan resumed in a fresh session** is a part of the run again.
  Rejected: ignore its message.
- **D27 — a conflict resolved at the landing** gets one wave review of the files
  that no review row covers. Rejected: the plan gate alone.
- **D28 — a session whose parent ended**, while other sessions live, does not
  run its steps; a new parent gets them. Rejected: run them at once.
- **D29 — `start.mjs` resumes a landing** that has no completion write.
  Rejected: the user completes the plan by hand.
- **D30 — the worktree is removed** after the completion write, so that such a
  resume finds it. Rejected: the order before.
- **D31 — after a refused push of the completion write**, the user runs the
  after-landing steps by hand. Rejected: `start.mjs` also resumes a `COMPLETE`
  row.
- **D32 — the worktree of a dead plan** is unlocked and removed by the session
  that wrote its completion. Rejected: the user does it.

## Supersedes

- In [`2026-10-07-execute-all`](./2026-10-07-execute-all.md): E1, the runner;
  E2, the loop with no parallel runs; E3, the end at the first stop; E5, a cap
  that ends the loop: the parent now starts nothing more, and the sessions that
  run go on (D14). E6, the return block, and of E7 that a runner reads the skill
  file, go with the runner.
- In
  [`2026-10-07-execute-all-overrides`](./2026-10-07-execute-all-overrides.md):
  O2, the shared worktree, and O3, the steps after the last landed plan: they
  now run at the end of the run, by the parent. O5, the landing override: a plan
  recorded not to merge now asks in its own session (D10). O6, the `Overrides:`
  block and its record in the folder: nothing writes one (D17). With them, O1,
  the run-level questions, has none left.
- In
  [`2026-11-28-engines-run-in-their-own-agent`](./2026-11-28-engines-run-in-their-own-agent.md):
  of D3, the return block as the last message of a runner, and the loop's rule
  for a reply without it; of D2 and the known risks, the layer counts under
  `all`: a plan session is a top session, so its layers are those of a named
  run. The engine agents stay.
- In [`2026-10-24-plan-json-format`](./2026-10-24-plan-json-format.md), item 16:
  the entry that an `all` run appends to `overrides`.
- The held landings and the landing phase, which only `workflows/all.md` of the
  execute skill had.
- In [`2026-09-15-plan-index-queue`](./2026-09-15-plan-index-queue.md), item 6:
  a conflict on the index means the same row, and a completion that repeats
  until it lands.
- In
  [`2026-11-06-execution-solo-teams`](./2026-11-06-execution-solo-teams.md):
  that a run under `all` is always `solo`.
- In
  [`2026-11-08-execute-asks-the-user`](./2026-11-08-execute-asks-the-user.md),
  D6 and D15: the questions of a runner under `all`, and its tools; of D8, that
  no answer widens the merge consent: under a parent, a yes in the plan session
  lands a plan whose `consent.merge` is `false` (D10).
- In
  [`2026-12-24-git-workflow-leaves-vwf`](./2026-12-24-git-workflow-leaves-vwf.md):
  of D4, the lock of the worktree until the landing is green, now until the
  completion write; of D8, the cleanup at each exit of `/vwf:execute all`.
- In [`2026-12-25-plan-graph`](./2026-12-25-plan-graph.md), D12: that `all` runs
  one plan at a time.
