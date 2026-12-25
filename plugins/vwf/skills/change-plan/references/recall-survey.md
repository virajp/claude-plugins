# §1 — Recall, then survey

## Recall first

Before asking anything, read what is already decided:

- `docs/memory/decisions/` — any doc touching the trees the request names.
- The last plan in `docs/plans/archived/` that touched the same tree. It is a
  folder or, before 2026-09-16, a single `.md` file, the shape cycle plans had
  until then. Read its *Out of scope* and *Parked* from `index.md`, and its
  `gaps` list from `index.json`. An old-format folder, with an `index.md` and no
  `index.json`, carries all three in its `index.md`, the gaps in its *Run log*
  and its gaps section. The request is often one of those items coming due, and
  a gap the last run surfaced is a fact. An entry whose `state` is `closed` or
  `accepted` is settled, not open work.
- The backlog, through `/vwf:backlog list` — the prioritised list of work that
  cannot be picked up now, a project on the base repo's forge.
  - It is product-level: a session in a member repo reads the base's project,
    resolved from the base's remote, never one of its own.
  - When the verb reports it unreadable — `gh` absent, unauthenticated or
    without the `project` scope, or no project yet — record that with its reason
    in the facts, and continue with nothing.
  - The request is often one of its items. Note every id it covers, and for each
    whether this plan finishes the item or lands one piece of it. Interview item
    2a settles that, so `index.json` can carry the id on the right list.
  - Every id noted here is a **source** id, recorded on the `index.json`
    `source` list — the executor can then tell a plan made for an item from one
    made for none.
  - The same read tells the interview which items share the check priority,
    which §8's check counts before it recommends `/vwf:execute`.
- The base repo's `docs/plans/index.json` — the plan index, the one file where
  every active plan of either kind, its status and its parents live. Read it
  with
  `node ${CLAUDE_PLUGIN_ROOT}/skills/plan-management/scripts/plan.mjs get docs/plans/index.json plans`.
  - `${CLAUDE_PLUGIN_ROOT}/skills/plan-management/references/plan-index.md` is
    the shape.
  - Like the backlog it is the base's alone, read from a member repo and never
    duplicated there.
  - The rows, of either kind, are where the parents of interview item 12 come
    from: each plan that the new one needs.
  - A row whose `gaps.open` is above `0` is a landed plan with gaps that no plan
    took yet. A request that takes them puts its folder on `gaps_of`, unasked,
    and takes every open gap, small included. A request that does not take them
    stops at halt H5 in `SKILL.md` when one is critical, high or medium: a
    landed plan's blocking gaps close before the next plan starts. When all are
    small, say one line, with the folder and the count, and continue. Interview
    item 2b owns the rule.
- The open lists of owed documents, the `docs-owed.md` files of earlier plans
  that no plan corrects yet, in the live and the archived folders of the base
  and of each cloned member. *Open lists* of
  `${CLAUDE_PLUGIN_ROOT}/assets/plan-interview.md` owns the test, which lists
  wait for the last plan, and the one question for each other list, which
  interview item 15 asks. A list of a repo that this plan does not change gets
  one line in the report.
- The `docs/memory/decisions/` and `docs/memory/gaps/` folders, by the recall
  rule of `${CLAUDE_PLUGIN_ROOT}/assets/memory.md`. Skip silently when a folder
  is absent. Skip a `gaps/` record whose name ends in `-accepted`: it is a
  settled decision, not a hole to close, unless its text holds the user's
  contrary decision with no later acceptance: that gap is open.

A standing decision the request contradicts is a **reversal**. Name it as one in
the interview, never as a fresh choice.

## Survey second

Dispatch **Explore** subagents, concurrently in one message, to map for the
request:

- The trees the change touches, and the project of each. Read the registry
  `docs/blueprint/registry.yaml` when the repo has one, each project's folder
  being `bootstrap config get repo.projects.<name>.folder --json` in the repo
  that holds it, `<name>` checked first per `## Passing values` of
  `${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md` — a bad name gets no
  read, and the survey reports it. Otherwise take the repo's top-level
  directories as the projects.
- The gates that already cover those trees: the task runner's list
  (`mise tasks ls --hidden`), the harness capabilities whose tasks it lists
  and the ports `bootstrap describe --json` reports present
  (`${CLAUDE_PLUGIN_ROOT}/assets/harness.md` maps each capability to its
  task), and the CI workflow files.
- The docs that describe the current behaviour: the README, `CLAUDE.md`,
  `docs/`, and any per-project README or home doc.
- The third-party dependencies each tree already has — a unit can then reuse
  before adding.
- The repo's commit convention: `.config/git-conventional-commits.yaml` where
  the repo has one, else whatever its commit-message gate reads. Every unit
  file's `## Commit` line then carries a type, and a scope, that gate accepts. A
  repo with no convention file takes these types: `feat`, `fix`, `perf`,
  `refactor`, `revert`, `test`, `ops`, `docs`, `merge` and `wip`.
- When the request retires or renames a name, the name itself, grepped across
  every tree the repo has: `.claude/`, `installer/`, `site/src/content/docs/`,
  `plugins/`, the root docs. Every hit is a passage the change falsifies, and
  needs an owner in some unit's `owns` before the plan is written — the three
  plans that skipped this left the docs unit inheriting nobody-owned passages at
  run time. In an earlier plan of several, a hit in a document needs no owner:
  its docs unit lists it for the last plan.

Instruct every Explore agent to return conclusions and `file:line` pointers
only, never file contents, diffs or directory dumps. Hold the findings: they
ground the questions and become the plan's facts section. Leave the files unread
yourself — the survey keeps the orchestrator context small, and the same rule
binds `/vwf:execute`.
