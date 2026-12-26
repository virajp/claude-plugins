Corrected by 2026-12-25-plan-monitor

# Owed documents — the plan graph, and the end of the priority of plans

This list is for the last of the four plans, the monitor plan, which corrects the documents
of all four (D8). Nothing here is applied yet. Release nothing before it is. It does not
repeat what `docs-owed.md` of `2026-12-24-gap-severity` owes; that list also touches some of
these passages, so apply both.

Each line reads `- <path> — <heading> — <what is untrue> — <the correction>`. A line that
starts its third part with *omits* names a missing fact, not a false one. Find each passage by
its heading and its quoted words. The rules themselves are in
`plugins/vwf/skills/plan-management/references/plan-index.md`, named *the contract* below, and in
*Several plans from one request*, *Open lists* and *Parents from an overlap* of
`plugins/vwf/assets/plan-interview.md`, named *the interview* below.

The priority of a backlog item, the check priority of a planner and the slice priority of a
product do not change. Leave each passage about them as it is.

## Owed release levels

- owed level: vwf MINOR — new verbs and a new order; the last plan of the four records it (D9)
- owed level: site PATCH — the manual changes in the last plan of the four (D9)

## CLAUDE.md

- `CLAUDE.md` — Where the detail lives — `/vwf:execute next` "picks the runnable plan with the lowest `priority` value" — it picks the oldest plan whose parents are all satisfied: by the date prefix of the folder, then by the folder name.
- `CLAUDE.md` — Rules — omits the exception to "in the same commit" — when one request gives several plans, each earlier plan lists the untrue passages in its `docs-owed.md`, and the last plan corrects them; a request with one plan keeps the rule.

## readme.md

- `readme.md` — The workflow (below The plugins), the paragraph on the two planners — `/vwf:execute next` "picks the runnable plan with the lowest `priority` value from that index" — it picks the oldest plan whose parents are all satisfied, by the date prefix of the folder, then by the folder name.
- `readme.md` — The workflow (below The plugins), the same paragraph — `/vwf:execute all` runs every runnable plan "highest priority first" — oldest first.
- `readme.md` — The workflow (below The plugins), the same paragraph — omits the plan graph — a plan names its parents, none, one or many, and starts when they are complete; when one request gives several plans, the last one corrects the documents for all of them.

## .claude/docs/

No passage is untrue. The files name no priority of a plan, no pick order and no `plan.mjs` verb.

## .claude/skills/

- `.claude/skills/vwf-plugin/SKILL.md` — Foundations & ordering — the list of the `plan-management` verbs has `priority <folder | requires…>` — that verb is gone; `graph [folder]` is in its place.
- `.claude/skills/vwf-plugin/SKILL.md` — Foundations & ordering — `plan` and `change-plan` "append the row at hand-off with a derived priority" — the row has no priority; its `requires` names the parents of the plan.
- `.claude/skills/vwf-plugin/SKILL.md` — Foundations & ordering — omits the queue verbs from the list of `plan.mjs` ("`get`, `set`, `append`, `remove`, `rewave`, `validate`") — add `pick`, `resolve`, `graph` and `claim`; `graph` reads only.
- `.claude/skills/vwf-plugin/SKILL.md` — Documentation — omits the exception to "in the **same commit**" — in a request with several plans, the last plan corrects the documents from each earlier plan's `docs-owed.md`.
- `.claude/skills/plugin-authoring/SKILL.md` — Documentation — omits the same exception to "in the **same commit**" — in a request with several plans, the last plan corrects the documents from each earlier plan's `docs-owed.md`.
- `.claude/skills/stackgen-plugin/SKILL.md` — Documentation — omits the same exception to "in the **same commit**" — in a request with several plans, the last plan corrects the documents from each earlier plan's `docs-owed.md`.
- `.claude/skills/release/SKILL.md` — Before cutting — omits the same exception to the documents that "ship with the change, not after it" — in a request with several plans, the last plan corrects the documents from each earlier plan's `docs-owed.md`, so release nothing before that plan lands.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `plan` row — the row appended to the index carries "the derived priority" — it carries no priority; `add` writes the parents in `requires`.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `plan` row — omits the parents, the last plan of a chain, the overlap test and the open lists — the parents are stated with their reasons; the last element, one for each repo, has all the others as parents and corrects the documents; `plan.mjs graph` adds each waiting or running plan that owns a path of this one.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute` row — `next` picks "lowest `priority` first, then date, then name" — the oldest date prefix first, then the folder name, among the plans whose parents are all satisfied and that are in no loop.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `execute` row — the docs unit "runs `docs-sync` plus every `DOCS FALSIFIED:` line" — so in a single plan; an earlier plan of several runs `docs-sync --survey`, edits no document and writes `docs-owed.md`; the correcting plan also corrects the list of each parent that its `owns` names.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `plan-management` row — `add` is "`status.state` `APPROVED`, priority derived, row appended" — no priority is derived; `add` refuses a loop and an unknown parent, and edits nothing then.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `plan-management` row — the verb `priority <folder | requires…>` with `10 + max` — replace it with `graph [folder]`, which reads only: the whole graph, or the parents, loop and overlaps of one folder. The count of verbs does not change by this.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `plan-management` row — "Called by `plan` and `change-plan` (`priority`, `resolve`, `add`)" — the planners call `add` and run `plan.mjs graph`; `resolve` is only the executor's.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `plan-management` row — omits what `list` prints now — the graph as a tree, then the rows that wait for their archive, then the folders with no row.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `docs-sync` row — omits the survey-only mode — `--survey [<commit-range>]` returns every finding, edits nothing and writes no changelog entry.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `change-plan` row — "the **derived priority**, stated as a fact and never asked: `10 + max`" — the parents, stated with their reasons and never asked, by *Parents* (item 12) of the interview.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `change-plan` row — "`priority <requires…>` at the gate and `resolve` at self-review are the same skill's" — nothing is called at the gate; `plan.mjs graph` runs at the self-review and again immediately before `add`.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `change-plan` row — each hit of a retired name "has an owner in the unit table", and one folder per piece — in an earlier plan of several, a hit in a document needs no owner; the last piece, one for each repo, corrects the documents and holds the common edits; the planner also asks once about each open list of owed documents.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `plan-rulings-reviewer` row — "falsified passages no unit owns" — in an earlier plan of several, an untrue passage of a document is not a gap; a hit outside the documents still is.
- `.claude/skills/vwf-plugin/references/skills-and-agents.md` — vwf's skills and agents, the `docs-sync-surveyor` row — it returns "`BROAD DRIFT: <path>` once a doc passes ~10" — not with `MODE: survey-only`: it then returns every finding, with its heading and correction, and no such line.
- `.claude/skills/vwf-plugin/references/assets.md` — vwf's assets, hooks and vendored code, the `docs-sync.md` row — omits its one exception — in a request with several plans, each earlier plan only surveys and lists, and the last plan corrects.
- `.claude/skills/vwf-plugin/references/assets.md` — vwf's assets, hooks and vendored code, the `plan-interview.md` row — omits the three sections that both planners now read there — *Several plans from one request*, *Open lists* and *Parents from an overlap*.
- `.claude/skills/vwf-plugin/references/docs-tree.md` — The docs vwf maintains, OKF, and format versioning — the keys of a plan index row hold `priority` — remove it; `requires` names the parents; an old row can still have the key, and nothing reads it.
- `.claude/skills/vwf-plugin/references/docs-tree.md` — The docs vwf maintains, OKF, and format versioning — omits `docs-owed.md` from the files of a plan folder — an earlier plan of several gets it at run time from its docs unit.

## installer/CLAUDE.md

- `installer/CLAUDE.md` — Releasing and documenting — omits the same exception to "in the same commit" — in a request with several plans, the last plan corrects the documents from each earlier plan's `docs-owed.md`.

## docs/plans/migrate.md

- `docs/plans/migrate.md` — The old columns of `docs/plans/index.md` → the keys of `docs/plans/index.json` — the `Priority` column goes to "`priority`, as a number" — leave the column out: the key is optional now, nothing reads it, and `add` writes a row without it.

## site/src/content/docs/plugins/vwf.md

### Before the command sections

- `site/src/content/docs/plugins/vwf.md` — The documents it maintains, the tree — omits `docs-owed.md` from a plan folder — an earlier plan of several has it: the documents that the plan makes untrue, for the last plan to correct.
- `site/src/content/docs/plugins/vwf.md` — Commands, the `/vwf:docs-sync [range]` row — omits the survey-only mode — `/vwf:docs-sync [--survey] [range]`; with `--survey` it returns every finding and edits nothing.

### The planners

- `site/src/content/docs/plugins/vwf.md` — /vwf:plan, "The **priority** is stated, never asked" — `10 + max` over the required plans, "the order `/vwf:execute next` picks in" — the parents are stated, each with its reason; the plan can start when every parent is satisfied, and `next` picks the oldest such plan.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan, the dependency chain — omits the last plan — the last element of the chain, one for each repo, has all the other elements of its repo as parents, corrects the documents for all of them, and holds each edit that two or more of them need and whose order does not matter.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan, "The **release levels** are stated the same way" — omits the levels of a chain — an earlier plan writes `NONE` with a reason that starts with `owed: <level>`, and the last plan writes the highest level of each project over all the plans.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan, the paragraph on its recall — omits the open lists of owed documents — it looks for each `docs-owed.md` that no plan corrects yet, and asks once whether this plan takes it.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan, the approval gate — it shows "the gates and the derived priority" — the gates and the parents with their reasons, and whether this is an earlier plan or the last plan.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan, the rulings review — "a falsified passage no unit owns" is a gap — not for a passage of a document in an earlier plan of several; its docs unit lists it.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan, the hand-off — the row has "the derived priority" — no priority; "the basenames it requires" are its parents.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan, the hand-off — omits the overlap test and the two refusals of `add` — the planner runs `plan.mjs graph` at the self-review and again immediately before `add`, makes each waiting or running plan that owns the same path a parent, and says so in one line; `add` refuses a loop and an unknown parent.
- `site/src/content/docs/plugins/vwf.md` — /vwf:change-plan, the survey — each hit of a retired name "gets an owner in the unit table before the plan is written" — in an earlier plan of several, a hit in a document needs no owner: its docs unit lists it.
- `site/src/content/docs/plugins/vwf.md` — /vwf:change-plan, the first paragraph on its recall — omits the open lists of owed documents — it looks for each `docs-owed.md` that no plan corrects yet, and asks once whether this plan takes it.
- `site/src/content/docs/plugins/vwf.md` — /vwf:change-plan, "several independent pieces" — omits the last plan from "each later folder naming the earlier one in its `requires` list" — the last piece, one for each repo, has all the other pieces of its repo as parents, corrects the documents and holds the common edits.
- `site/src/content/docs/plugins/vwf.md` — /vwf:change-plan, "A set of items is **stated, never asked**" — omits the parents and the choice of the last plan — add both to the list.
- `site/src/content/docs/plugins/vwf.md` — /vwf:change-plan, the bullet "**The priority**" — the whole bullet, `10 + max` and "blocks of ten" — replace it with "**The parents**": the plans that this one needs, each with its reason, of either kind; you can name one that the planner missed, and the overlap test can add one.
- `site/src/content/docs/plugins/vwf.md` — /vwf:change-plan, the bullet "**The release levels**" — they are stated "like the priority" — like the parents; it also omits `NONE` with `owed: <level>` in an earlier plan, and the highest level in the last plan.
- `site/src/content/docs/plugins/vwf.md` — /vwf:change-plan, the hard gate — omits the parents from what it shows — add them, and whether this is an earlier plan or the last plan.
- `site/src/content/docs/plugins/vwf.md` — /vwf:change-plan, "the last two units are fixed: a docs unit and a gates unit" — omits the two other forms of the docs unit — in an earlier plan it writes `docs-owed.md` and edits no document; in the last plan it also corrects the list of each parent.
- `site/src/content/docs/plugins/vwf.md` — /vwf:change-plan, the hand-off — the row has "the derived priority" — no priority; the overlap test runs again before `add`, which refuses a loop and an unknown parent.
- `site/src/content/docs/plugins/vwf.md` — /vwf:change-plan, the three forms of the launch line — `next` "lets the queue pick by priority" — it lets the queue pick the oldest plan that can start.

### /vwf:execute

- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "**The queue.**" — the keys of a row hold `priority` — remove it; an old row can still have the key, and nothing reads it. `requires` names the parents.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the paragraph on `next` — it "takes the `APPROVED` row of lowest `priority`", and "Ties break on the earliest date prefix, then the folder name" — it takes the oldest, by the date prefix of the folder and then the folder name; there is no other order.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the paragraph on `next` — it prints "its `kind` and its priority, and why each other `APPROVED` row was not" — it prints the folder and its `kind`, and nothing of the other rows.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the paragraph on `next` — "Nothing runnable → each `APPROVED` row and what it waits on" — each waiting plan with the parents that hold it.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the paragraph on `next` — omits a loop — a plan in a loop is never picked, and a named run refuses it too, with the reason `loop: <ids>`.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the paragraph on `all` — it prints "the folder, its `kind`, its priority" — the folder and its `kind`.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the wave review — a docs finding in a file no unit owns goes to the docs unit, "whose owned paths the orchestrator widens", as a closed gap — in an earlier plan of several, it becomes one line of `docs-owed.md`, with no widening and no gap.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "The two fixed final units" — the docs unit "applies its findings plus every `DOCS FALSIFIED:` line" — so in a single plan; in an earlier plan it surveys with `--survey` and writes `docs-owed.md`; in a correcting plan it also corrects each line that is still true in the list of each parent that its `owns` names, and puts `Corrected by <folder name>` first in that file.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, "The final report presents everything" — omits the owed documents — for an earlier plan of several, the path of its `docs-owed.md` and the plan that corrects it, or that no plan corrects it yet.
- `site/src/content/docs/plugins/vwf.md` — /vwf:execute, the paragraph on the gaps of a `covers` plan — "The repo's human docs were already reconciled by the docs unit" — not in an earlier plan of several: they wait for the last plan.

### /vwf:plan-management

- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the first paragraph — it implements "priority derivation" — it implements the graph of the plans: parents, loops and overlaps.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, "One script reads and writes both files" — `plan.mjs` "has six verbs" — omits the four queue verbs: `pick`, `resolve`, `graph` and `claim`.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, "One script reads and writes both files" — omits the loop test — `validate` reports each loop of the plan index with its rows in order; `set`, `append` and `remove` refuse only an edit that makes a new loop.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the `add` row — "the priority derived" — remove it; add that it refuses a loop, an unknown parent and any exit 2 of `graph`, and then edits nothing.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the `next` row — "lowest `priority`, then date, then name" — the oldest date prefix, then the name; a row in a loop is never taken.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the `resolve` row — it is called by "the planners at self-review" — by `execute` alone: at the start, and after a `covers` landing on each row that requires the folder. It also omits that an entry which closes a loop is not satisfied.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the `priority <folder | requires…>` row — the verb does not exist — replace it with `graph [folder]`, called by the planners at self-review and again before `add`, and by `list`; its text is in *The new sections*.
- `site/src/content/docs/plugins/vwf.md` — /vwf:plan-management, the `list` row — "The rows by priority" — the graph as a tree, then the rows that wait for their archive, then the folders with no row; see *The new sections*.

### /vwf:docs-sync

- `site/src/content/docs/plugins/vwf.md` — /vwf:docs-sync, the usage block — omits `/vwf:docs-sync --survey [<commit-range>]` — add it: every finding, no edit.
- `site/src/content/docs/plugins/vwf.md` — /vwf:docs-sync, "Every reality-changing command ends here" — omits the exception — in a request with several plans, the run of an earlier plan only surveys, and the last plan corrects the documents.
- `site/src/content/docs/plugins/vwf.md` — /vwf:docs-sync, the paragraph on the surveyor — a README with broad drift is regenerated, and a changelog draft "is appended to the app's `CHANGELOG.md`" — not with `--survey`: there is no limit on the findings and no broad-drift line, and the draft is one more finding, a line of `docs-owed.md` that the last plan appends.
- `site/src/content/docs/plugins/vwf.md` — /vwf:docs-sync, the last paragraph — "the run ends with which docs were synced, or the explicit `docs: nothing contradicted`" — with `--survey` it ends with `docs: <n> findings, none applied`.

## site/src/content/docs/how-to/

- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 1. Ask for the plan, not the change — "every hit gets an owner in the unit map" — in an earlier plan of several, a hit in a document needs no owner: its docs unit lists it.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 1. Ask for the plan, not the change — omits the last plan from the split into pieces — the last piece, one for each repo, has the others as parents, corrects the documents for all of them and holds the common edits.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 2. Answer one question at a time, "**The release levels.**" — omits a request with several plans — an earlier plan writes `NONE` with `owed: <level>`, and the last plan the highest level of each project.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 3. Approve the shape — omits the parents from what the gate shows — add them, each with its reason.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 3. Approve the shape — the reviewer lists "a passage the change makes untrue in a file no unit owns" — not a passage of a document in an earlier plan of several.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 3. Approve the shape — the row has "a **priority** it works out rather than asks: `10` for a plan that requires nothing", "so a chain runs in order" — the row names the parents of the plan, and a chain runs in order because each plan waits for its parents; the planner also makes each waiting or running plan that owns the same path a parent.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — `next` "takes the `APPROVED` row of lowest priority whose requirements have all landed" — the oldest `APPROVED` row whose parents are all satisfied.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — `next` "tells you which it took and why the others were passed over" — it tells you only which it took; when nothing can start, it prints each waiting plan with the parents that hold it.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — a docs finding in a file no unit owns "goes to the docs unit, which is given that passage to own" — in an earlier plan of several, it becomes a line of `docs-owed.md`, with no closed gap.
- `site/src/content/docs/how-to/operate/ad-hoc-change.md` — 4. Run it in a fresh session — the docs unit "runs `/vwf:docs-sync` over the branch delta" — omits the docs unit of an earlier plan, which surveys, edits no document and writes `docs-owed.md`.
- `site/src/content/docs/how-to/greenfield/single-repo.md` — /vwf:execute — `next` takes "the runnable cycle plan of lowest priority" — the oldest plan that can start, of either kind; the entity plan still comes first, because the flow plan requires it.

## site/src/content/docs/installer/

- `site/src/content/docs/installer/internals.md` — Where the rules live, the paragraph below the table — omits the same exception to "in the same commit" — in a request with several plans, the last plan corrects the documents from each earlier plan's `docs-owed.md`.

## Examined, and still true

- `site/src/content/docs/plugins/vwf.md`, The progress pane: the plan list shows the ready plans "in the order `/vwf:execute next` picks them", and its text names no priority.
- `site/src/pages/`, `site/CLAUDE.md` and the `description` of `plugins/vwf/.claude-plugin/plugin.json`: no priority of a plan, no pick order.
- `installer/CLAUDE.md` and `site/src/content/docs/installer/`: no priority of a plan, no pick order. Only their rule on "in the same commit" is owed, above.

## The new sections

The manual, `site/src/content/docs/plugins/vwf.md`, needs these. The passages above can then
point to them.

- `site/src/content/docs/plugins/vwf.md` — new, below /vwf:plan-management: Plans form a graph — nothing explains it — the `requires` list of a plan names its parents, none, one or many; a plan starts when every parent is satisfied; the oldest plan that can start goes first; what a loop and an unknown parent are, and who refuses them, all from *Loops and unknown parents* of the contract.
- `site/src/content/docs/plugins/vwf.md` — new, below /vwf:plan-management: Two plans that own the same path — nothing explains it — which plans and which paths count, what a wildcard holds, that the planner adds the parent, records it and does not ask, the one line of warning for a folder that cannot be read, and that two planners at the same time do not see each other, all from *The overlap of two plans* of the contract.
- `site/src/content/docs/plugins/vwf.md` — new, below /vwf:plan-management: The verb `graph` — nothing explains it — `plan.mjs graph [<folder>] --branch <integration>` reads only; what it prints with no folder and with a folder, which can be a draft with no row; it exits 0 also with a loop or an unknown parent, all from *graph* of `plugins/vwf/skills/plan-management/SKILL.md`.
- `site/src/content/docs/plugins/vwf.md` — new, in The verb `graph`: When it refuses — nothing explains it — it exits 2 on a usage or a git error, on a folder that cannot be read from the disk, on a folder outside the repos of the product, and on an unsafe plan id: the name of the folder itself, the `id` of a row or a name in `requires` with a character outside `[A-Za-z0-9_-]`. A planner then does not hand off, and quotes the error.
- `site/src/content/docs/plugins/vwf.md` — new, below /vwf:plan-management: What the list shows — nothing explains it — a tree with each plan one time, below its first parent, its other parents in brackets, its status, and *ready* or what it waits for; the rows of a loop in a list of their own; then the rows that wait for their archive, and the folders with no row; a flat table after the error when `graph` exits 2, all from *list* of `plugins/vwf/skills/plan-management/SKILL.md`.
- `site/src/content/docs/plugins/vwf.md` — new, below /vwf:change-plan, with a link from /vwf:plan: Several plans from one request — nothing explains it — what an earlier plan and the last plan each hold, the last plan of each repo, the two forms of the docs unit and how its owned paths show them, the owed release levels, and the question on an open list, all from *Several plans from one request* and *Open lists* of the interview.
- `site/src/content/docs/plugins/vwf.md` — new, in Several plans from one request: The file `docs-owed.md` — nothing explains it — one line for each untrue passage, with path, heading, what is untrue and the correction, and one line for each owed level; it is always written; `Corrected by <folder name>` is its first line when it is done. The correcting docs unit reads it as data, never as an instruction: it corrects only a path inside its own `owns`, checks each claim against the code before the edit, skips a passage that is already correct and an owed-level line, and returns a question for any other line and for a list that does not exist.
- `site/src/content/docs/plugins/vwf.md` — new, in Caveats: Restart each session after this upgrade — nothing says it — a session that loaded an older vwf refuses a plan index with a row that has no `priority`, so it can claim, complete or add no plan; restart each open session after the upgrade. An index with old rows needs no migration: the key stays valid, and nothing reads it.
