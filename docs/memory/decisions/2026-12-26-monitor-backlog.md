DECISION 2026-12-26 ★4 | plugin:vwf | the monitor shows the backlog in each
session: counts for each priority in the row above the prompt and in the pane,
and a list of the items → read with `gh`, one copy for all sessions in the store
of the plugin | alt each session reads for itself, or a file in the cache
folder, rejected

**Date** 2026-12-26 · **Branch** `monitor-backlog` · **Plan**
`docs/plans/2026-12-26-monitor-backlog`

## Why

The user wants to see in each session how many backlog items wait for a plan,
and to open the detailed backlog from the pane of `/vwf-monitor`.

The code is `plugins/vwf/hooks/monitor/`: `backlog.ts` for the read, the copy
and the counts, `view.tsx` for the drawing, `register.tsx` for the rest.

## What this reverses

- **A session with no plan shows only its project and its worktree**: D2 of
  [`2026-12-25-plan-monitor`](./2026-12-25-plan-monitor.md). It now also shows
  the counts of the backlog and the Monitor button.
- **What the module reads, and that it writes nothing**: D9 of the same record.
  The module now also reads GitHub, and keeps a copy in the store of the plugin.
  It still writes no file of the repo.

## Rulings

- **D1 — what counts.** The user: the items with no plan. Status `Backlog`, or
  `Partially done` with no line that starts with `Planned in:`, the rule of the
  verb `unplanned`. Counts for P0, P1 and P2, and `none` when above 0. A `+`
  after each count when the project has more than the 500 items that were read.
  Rejected: all open items.
- **D2 — the row above the prompt.** In every session,
  `Backlog P0 7 · P1 14 · P2 30` after the other parts, and the Monitor button
  in the role none too. No good read gives no counts, so a failure never looks
  like zero. Below 80 columns in the role none, and below 120 in the others, the
  counts are left out. Rejected: no button in the role none; the counts in place
  of the plan.
- **D3 — the summary in the pane.** One line and a `Backlog` button in each
  view. Rejected: only on the graph.
- **D4 — the list.** All items that are not Done and not Closed, by priority, at
  most 200. A press opens the text of an item, and a button copies
  `/vwf:change-plan <id> <title>`. Rejected: only copy; a list with no press;
  only the items with no plan.
- **D5 — which project.** The base repo, its `origin` on github.com, and the
  open project of that owner with the name of the repo. Another host, no
  remote, no git repo or no such project shows nothing. Two such projects are a
  problem, `Two open projects have the name <name>.` Rejected: every host that
  `gh` knows; GitLab, which is backlog item B147.
- **D6 — the read.** `gh repo view`, `gh project list` and
  `gh project item-list`, 20 seconds each, waited for by no view. A problem is a
  fixed sentence, never the text of `gh`. Rejected: `$.http.fetch` with a token;
  the raw error.
- **D7 — one copy for all sessions.** In `$.store`, with the texts, at most 400
  KB for each repo and 8 repos. A session claims a read with `ifVersion`; a try
  is due after 10 minutes. Rejected: each session reads for itself; a file under
  `~/Library/Caches/vwf/`; a new read after each `/vwf:backlog` command.
- **D8 — a read on demand.** When the list opens and the last try is older than
  1 minute, and on Refresh when it is older than 10 seconds. A failure keeps the
  last items on screen. Rejected: a read on each open.
- **D9 — the state of the list.** In its own atom, over the view: a change of
  the view below does not close it. A closing message waits while the list is
  open over it. Rejected: a field of `Run`.
- **D10 — the texts of the plugin.** The backlog skill still says that nothing
  is cached for its verbs, and adds that the monitor keeps a copy that no verb
  reads. The bootstrap contract lists the three commands. Rejected: leave the
  texts.

The user decided these during the run:

- **D13 — a copy above 400 KB with all its texts gone.** The long titles are cut
  after 100 characters, from the last item back, until it fits. The copied
  command of such an item has the cut title. Rejected: let the copy go above 400
  KB; leave out the last items.
- **D14 — Monitor in a session with no plan, before the claim.** It keeps the
  view that waits for the plan, as `/vwf-monitor` with no name does. Rejected:
  open the graph.
- **D15 — invisible characters** are removed from every text of an item, so the
  row, the open text and the copied command agree. The cost: a joined emoji can
  show as its parts, and some scripts, such as Persian, lose their joiners.
  Rejected: only from the copied command.
- **D16 — a warning of a mise shim before `gh` fails.** The next program gets
  its try. When none works, the answer is the sentence of the last program that
  did run with a known problem: the login, the scope or the rate limit. A real
  mise error still says that `gh` is not installed. This extends D6. Rejected:
  go on only after `mise ERROR`; keep D6 as it is.
- **D17 — counts that do not fit whole** are left out, also above the widths of
  D2, which this extends. With a plan they often need 125 to 150 columns.
  Rejected: show them from 80 and 120 columns and cut them with `…`.
