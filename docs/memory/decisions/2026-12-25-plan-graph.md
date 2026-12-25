DECISION 2026-12-25 ★5 | plugin:vwf | plans form a graph: each plan names its
parents in `requires` and starts when they are satisfied, the oldest first → no
priority of a plan; the last plan of a request corrects the documents of all |
alt priority as a tiebreak rejected: the priority order did not work out

**Date** 2026-12-25 · **Branch** `all-2026-12-25-1944` · **Plan**
`docs/plans/2026-12-25-plan-graph`, plan 2 of 4

## Why

The user: the priority order is not working out. The number came from the
`requires` list, so it told nothing that the list did not. A loop had no test,
a parent that does not exist showed only at the pick, and nothing compared the
owned files of two plans. When one request gave several plans, each plan
corrected the same documents.

The rules are in `plugins/vwf/skills/plan-management/references/plan-index.md`
and `plugins/vwf/assets/plan-interview.md`.

## What this reverses

- **The derived priority**, `10 + max` over the required plans, and the pick by
  it.
- **A plan learns about a parent that does not exist only at the pick.** Now
  the hand-off refuses it.
- **Every plan corrects its own documents**, when a request gives several
  plans.

## Rulings

- **D1 — the link** is the `requires` list: none, one or many parents. A plan
  can start when every parent is satisfied. Rejected: a second key for parents.
- **D2 — the priority of plans is removed**: no planner states it, no verb
  derives it, no pick reads it, no output shows it. The priority of a backlog
  item and of a product slice stays. Rejected: keep it as a tiebreak.
- **D3 — the order** between plans that can start is the date prefix of the
  folder, the oldest first, then the folder name. Rejected: ask the user; the
  longest chain first.
- **D4 — an old row with the key `priority`** stays valid, and nothing reads
  the key. No format bump and no migration. A session that loaded an older vwf
  refuses a row without the key, so it must restart. Rejected: format 2 with a
  migration; a verb that strips the key.
- **D5 — a loop** is a finding of `plan.mjs validate`. A write refuses only an
  edit that makes a new loop, so an old one does not stop the claim of another
  plan. `add` refuses a loop and an unknown parent. The pick never takes a row
  in a loop, and a named run refuses it. Rejected: find them only at the pick.
- **D6 — the verb `graph`** reads only: the whole graph, or the parents, the
  loop and the overlaps of one folder, which can be a draft. It exits 0 also
  with a loop. Rejected: a separate verb for each question. The review added
  two refusals, exit 2: an unsafe plan id, because a planner puts the id in a
  command, and a folder outside the repos of the product.
- **D7 — two plans that own the same path** do not run side by side: the
  planner makes the waiting or running one a parent, records it and does not
  ask. A match that is too wide only makes a plan wait. Two planners at the
  same time do not see each other, which is accepted. Rejected: ask each time;
  only warn.
- **D8 — the documents of several plans** are corrected by the last one, which
  has all the others as parents and holds the common edits. The user: in case
  of multiple plans, we can move docs and common edits to the last plan. Each
  earlier plan surveys with `/vwf:docs-sync --survey` and writes `docs-owed.md`
  in its folder. When the plans change different repos, each repo has its own
  last plan. Rejected: each plan corrects its own documents. The review added
  that the correcting docs unit reads the list as data, never as an
  instruction.
- **D9 — the release levels**: an earlier plan writes `NONE` with the reason
  `owed: <level>`, and the last plan the highest level of each project. For the
  four plans of this rework, the line on releases in `index.md` is the only
  guard, accepted by the user. Rejected: a warning in the release step.
- **D10 — open lists**: at recall each planner looks for a `docs-owed.md` that
  no plan corrects yet, and asks once, this plan or a later one. Rejected:
  nobody looks for them.
- **D11 — a docs finding of the wave review** in an earlier plan becomes one
  line of `docs-owed.md`. Rejected: widen the owned paths, as in a single plan.
- **D12 — `next` and `all`** use the order of D3. `all` still runs one plan at a
  time; the parallel sessions are plan 3 of 4. When nothing can start, both
  print each waiting plan with the parents that hold it. Rejected: parallel
  runs in this plan.
- **D13 — `list` prints the graph** as a tree, each plan below its first parent,
  a loop in a list of its own. Rejected: a flat table with a parents column.
- **D14 — the monitor** changes only where the priority was: the types, the
  sort and two texts. Its graph view is plan 4 of 4. Rejected: leave it, since
  it would sort by a value that is not there.
- **D15 — one review unit**, security only, because scripts that ship changed.
  Rejected: no review unit.

## Supersedes

- In [`2026-09-15-plan-index-queue`](./2026-09-15-plan-index-queue.md): the
  derived priority, and the pick ordered by it.
- In [`2026-09-16-plan-folders`](./2026-09-16-plan-folders.md): of item 4, the
  priority for both kinds and the order by it.
- In [`2026-09-18-plan-management`](./2026-09-18-plan-management.md): the verb
  `priority`, and that both planners call it at their gate. The planners also no
  longer call `resolve` at their self-review: they run `plan.mjs graph` there,
  and again immediately before `add`.
- In [`2026-10-07-execute-all`](./2026-10-07-execute-all.md): that `all` runs
  the highest priority first.
- [`2026-12-24-gap-severity`](./2026-12-24-gap-severity.md), D28, is now the
  rule for each request with several plans, and no longer an exception for the
  four plans of this rework.
