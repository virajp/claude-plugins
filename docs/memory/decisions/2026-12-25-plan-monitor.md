DECISION 2026-12-26 ★4 | plugin:vwf | the `/vwf:execute` monitor shows by the
role of the session: the parent of `all` gets the graph of all plans, a plan
session the details of its plan, each other session only the project and the
worktree → no list of plans, and gaps count for each category | alt the running
plan in every session, as before, rejected

**Date** 2026-12-26 · **Branch** `all-2026-12-25-1944` · **Plan**
`docs/plans/2026-12-25-plan-monitor`, plan 4 of 4

## Why

The user: the details of a plan are visible only in the session where the plan
runs, and only the parent session gets the view with all plans. Before, each
session of the repo took any row that read `RUNNING`, so one plan showed
everywhere, and with parallel sessions no one place showed them all.

The code is `plugins/vwf/hooks/monitor/`: `plan.ts` for the roles, the states
and the layout, `view.tsx` for the drawing, `register.tsx` for the rest.

The real test of 2026-12-26 failed: a message from a terminal session has no
`from-session`. The sender is now found by its process id (`all.mjs sender`).
The correction is not proved with real sessions yet.

## What this reverses

- **The flat list of plans, its order, and any plan in any session.**
- **The plan and the Monitor button in the row above the prompt of each
  session** of the repo.
- **The three sources of the pane**: the run file `all.json` is the fourth.

## Rulings

- **D1 — which session sees what.** Three roles by `$.session.id()`: the parent
  in `all.json` of a run that has not ended; a plan, when the last `run.start`
  of its log names this session; none. A session that is both is the parent
  until that run ends. The role is read again at each refresh, so a new parent
  gets the graph and the old one loses it. Rejected: the running plan in every
  session.
- **D2 — the row above the prompt.** Role none: the project and the worktree
  alone. A plan session: its plan, the counts of D5 and the Monitor button. The
  parent: the counts of the plans of its run, and the button. Rejected: hide the
  whole row; leave the button.
- **D3 — what opens by itself.** A named plan opens its details; `next` one line
  and then the details of the plan it claimed, the one whose last `run.start`
  names this session; `all` the graph. Rejected: the list beside the graph.
- **D4 — `/vwf-monitor` by hand.** A plan that runs in another live session
  gives one line that names the session, and no details; so does the graph while
  a parent lives. Live is tested once for each command, with
  `claude agents --json --all` and `ps`; a failed test counts as live, and the
  line says so. Rejected: any plan in any session.
- **D5 — gap counts.** The user: the number of gaps for each category. Four
  counts, `C 0 · H 1 · M 0 · S 2`, the same in each view; the row above the
  prompt leaves out the zeros. Accepted gaps are apart. Rejected: one total.
- **D6 — the graph.** Columns with lines: a plan is in the column after the last
  of its parents. It holds each plan that is not complete, each plan of the run
  and each complete direct parent of those; the other complete plans are one
  line. A loop or an unknown parent goes to the last column, in red. Rejected:
  an indented tree; a graph library.
- **D7 — the summary** of a plan opens under the graph, with the session of the
  plan and a button that copies what opens it, and with no unit, agent or gap
  text. Rejected: the full details from the graph.
- **D8 — how it is drawn.** Boxes in columns with an `Svg` strip between them on
  the desktop surfaces, and box-drawing characters in the terminal; an indented
  list when a column gets less than 22 characters, or on the desktop with more
  than six columns. Rejected: one `Svg` for everything; a horizontal scroll.
- **D9 — what the module reads.** The plan index, the folders, the logs, the
  names of the archived plans and `all.json`. It writes none of them, and
  `VWF_LOG_ROOT` is not used. Rejected: call `all.mjs` at each refresh.
- **D10 — the timer** reads each 5 seconds for the row, a file only when its
  size or time changed, and the log of a `COMPLETE` row once in a session.
  Rejected: a file watcher.
- **D11 — the end of a run.** The graph of the parent stays with its last state
  and reads nothing more, until the user closes it or a `/clear`. Its counts go
  from the row. A plan session keeps its last status until its folder is
  archived or a `/clear`. Rejected: close the pane.
- **D12 — the parked points of backlog item B121.** The graph shows the earlier
  plans that were missing in `all` mode. `p:plugins:check` does not run the
  tests of the module, because CI has no `claude`: they stay a gate line in each
  plan that changes the module. Rejected: run them in the checker when `claude`
  is on the path.
- **D13 — the documents of the four plans** are corrected here, from the three
  `docs-owed.md`, each then marked `Corrected by 2026-12-25-plan-monitor`.
  Rejected: correct them in each plan.

The user decided this during the run:

- **D17 — a parent and a child that are both in the last column**, because of a
  loop or an unknown parent, get no line. A line from an earlier column stays
  unless drawn lines already cover it, so no plan loses its visible link, but
  one line can be more than the rule asks for. Rejected: also no line to a
  parent that is an ancestor through a plan of the last column.

## Supersedes

- In
  [`2026-11-04-monitor-shows-any-plan`](./2026-11-04-monitor-shows-any-plan.md):
  decisions 1 to 4 — the list before the claim, the claim by the baseline of the
  opening, the order of the list, and what a bare `/vwf-monitor` shows. Any plan
  in any status still opens by its name, save one that runs in another live
  session. That a landed plan stays on screen holds.
- In
  [`2026-11-15-monitor-row-names-the-project`](./2026-11-15-monitor-row-names-the-project.md):
  the plan and the Monitor button in the row of each session, and decision 8,
  one number for the open gaps. The project and the worktree blocks stay in each
  session, and so does decision 7, the end of the plan in the row.
- In [`2026-10-25-pane-replays-the-log`](./2026-10-25-pane-replays-the-log.md):
  D1, the three sources, and what was left of D7 and D32, that the pane follows
  a row because it reads `RUNNING`. Its times, its replay and its agent rules
  stay.
