DECISION 2026-12-27 ★4 | plugin:vwf | the Monitor button is in the row of every
session, and it opens the plans with the backlog below them when no plan runs in
that session → the plan graph is not only for the parent of `all` | alt the
button and the graph only where the role gives them, rejected

**Date** 2026-12-27 · **Branch** `develop`

## Why

The user: the monitor "has removed some important entry points". The button must
be in all sessions. With no plan running in the session it must show the list of
plans and the backlog, and with one the details of that plan.

## Rulings

- **The button** shows always, also with no backlog, with no plan, and outside a
  git repository, where the row has nothing else. A question still takes the
  band.
- **The default screen**, Plans, is the graph with the backlog items below it.
  An item opens in its place. The Backlog button still opens the list alone.
- **Another live parent of `all`** no longer hides the graph. Only a typed
  `/vwf:execute all` that it refuses names that session. The summary of a plan
  that runs elsewhere still gives one line, and so do its details.
- **No `docs/plans/index.json`** no longer closes the pane for Monitor or a bare
  `/vwf-monitor`: the backlog still shows.

## Supersedes

- In [`2026-12-25-plan-monitor`](./2026-12-25-plan-monitor.md): D1 and D4, for
  the graph in a session that is not the parent, and D2, the row with no button.
- In [`2026-12-26-monitor-backlog`](./2026-12-26-monitor-backlog.md): D2, the
  button only with counts, and D3, for the Plans screen.
