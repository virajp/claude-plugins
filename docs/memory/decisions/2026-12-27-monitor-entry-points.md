DECISION 2026-12-27 ★4 | plugin:vwf | the Monitor button is in the row of every
session, and it opens Home, the plans with the backlog below them, when no plan
runs in that session → the plan graph is not only for the parent of `all` | alt
the button and the graph only where the role gives them, rejected

**Date** 2026-12-27 · **Branch** `develop`

## Why

The user: the monitor "has removed some important entry points". The button must
be in all sessions. With no plan running in the session it must show the list of
plans and the backlog, and with one the details of that plan.

## Rulings

- **The button** shows always, also with no backlog, with no plan, and outside a
  git repository, where the row has nothing else. A question still takes the
  band.
- **The default screen is Home**, first named Plans: a bit of everything, to
  keep the monitor simple, easy and relevant. The graph has each plan that is
  not archived, also the complete ones. The Backlog screen comes only on demand.
- **The gaps**: the box of a plan counts its open gaps by category, in words,
  and its summary gives their texts. Rejected: the texts always on Home; the
  closed gaps in the counts.
- **The backlog on Home**: only the items that wait for a plan, P0 and P1 in
  full and the others as one line.
- **A complete plan** of the session no longer holds the button: it opens Home.
- **A Home button** is on each other view, also with no graph before.
- **Another live parent of `all`** no longer hides the graph. Only a typed
  `/vwf:execute all` that it refuses names that session. The details of a plan
  that runs elsewhere still give one line.
- **What runs, on Home**: several plans run at the same time, so the top of Home
  has a block for each one: its units, what runs now with its agent, the last
  tool call, the questions and the session. The ones that wait for the user come
  first. It shows in each session, also when it is not the parent.
- **`[-]` and `[+]`** collapse and expand such a block, and the plans under one
  in the list. The boxes with lines have none.
- **No `docs/plans/index.json`** no longer closes the pane for Monitor or a bare
  `/vwf-monitor`: the backlog still shows.

## Supersedes

- In [`2026-12-25-plan-monitor`](./2026-12-25-plan-monitor.md): D1 and D4, for
  the graph in a session that is not the parent; D2, the row with no button; D6,
  the complete plans as one line; and D7, the summary with no gap text and, for
  a plan that runs elsewhere, one line only.
- In [`2026-12-26-monitor-backlog`](./2026-12-26-monitor-backlog.md): D2, the
  button only with counts, and D3, for Home.
