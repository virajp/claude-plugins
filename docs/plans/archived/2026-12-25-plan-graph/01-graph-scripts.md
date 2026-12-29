# U1 — The graph in the scripts

- **Read first:** `lib/queue.mjs`, `lib/schema.mjs`, `plan.mjs`, then the three test files.

## Ruling

- **D1:** "The requires list of a plan names its parents: none, one or many. A plan can start when every parent is satisfied, by the rule of today in plan-index.md. No key is added for the link."
- **D2:** "It is removed: no planner states it, no verb derives it, no pick reads it and no output shows it. The user: the priority order is not working out. The priority of a backlog item (P0, P1, P2) and of a product slice does not change."
- **D3:** "The date prefix of the folder, the oldest first, then the folder name."
- **D4:** "It stays valid: the schema takes the key as optional and nothing reads it. add writes a row without it. No format bump and no migration. A session that loaded an older vwf refuses a row without the key, so such a session must restart: U6 puts that in docs-owed.md as an upgrade note."
- **D5:** "A loop is a finding of plan.mjs validate on docs/plans/index.json, with the rows of the loop in order; a plan that names itself is a loop. set, append and remove refuse only an edit that makes a loop that was not there, so an old loop does not stop the claim or the completion of another plan. A parent that matches no row and no folder, live or archived, in the base or in a cloned member is unknown. add refuses both, in one line, and edits nothing. The pick never takes a row in a loop, and resolve reads runnable false for it: the entry that closes the loop reads satisfied false with the reason `loop: <ids>`, which start.mjs prints like any other unsatisfied entry, so a named run refuses it too."
- **D6:** "plan.mjs graph [<folder>] --branch <integration> reads only. It takes the options of pick, and --branch is necessary, as there. With no folder it prints {nodes: [{id, folder, kind, title, status, parents: [{id, satisfied, reason}], ready}], loops: [[id]]}, one node for each row, ready true for an APPROVED row whose parents are all satisfied and that is in no loop. With a folder, which can be a DRAFT with no row, it prints {parents: [{id, known, satisfied, reason}], loop: [id] or null, overlaps: [{id, folder, files: [{mine, theirs}]}], unread: [{id, reason}]}. It reads the rows and the folders of the other plans at the tip of the integration branch, as pick does, and the named folder from the disk. Exit 0, also with a loop or an unknown parent; exit 2 on a usage or a git error."
- **D7:** "The planner makes each plan that overlaps a parent of the new one. The other plans are the rows that are APPROVED or RUNNING in the same repo, by target_repo, except the named folder itself, its parents and ancestors, and its descendants, which already wait for it. The owned paths of a unit count, except those of the units whose file ends in -docs.md or -gates.md. The script takes the target_repo of the named folder from the repo that holds it: null for the base, else the name of the member. A folder in the base also compares with the rows of the members that have no repo of their own. Two entries overlap when they are equal, or when one holds the other. An entry with a wildcard holds everything below its folder. The folder of an entry with a wildcard is its text before the first wildcard, cut back to the last /. An entry with no wildcard is one path, which holds everything below it when it is a folder: `a/b` holds `a/b/c.md`, and two different files in one folder do not overlap. An empty folder part overlaps with everything. A match that is too wide only makes a plan wait. The planner runs graph on the written folder at the self-review, appends the parents to requires, writes one decisions entry with the files, tells the user in one line and does not ask. It runs graph one more time immediately before add, because the rulings review can widen an owns. A parent that comes from an overlap is satisfied by the same rule as any other parent. Two planners that hand off at the same time do not see each other: this is accepted, and the landing then meets a merge conflict, which the run resolves. A folder in unread gets one line of warning."
- **D14:** "Only what the end of priority needs: the types, the sort by D3 and the two texts that show the number. Its graph view is the fourth plan."

## Edits

1. **Tests first** — in `plan-queue.test.ts`: the order of D3; `graph` with no row, one root, two parents, a loop of one, of two and of three, an unknown parent, a parent in a member that is not cloned, an archived parent, a DRAFT folder with no row; the overlap of two equal paths, a path in a wildcard, two wildcards, a wildcard inside a name (`a/b-*.md` and `a/b-c.md` overlap), an entry `**`, two different files in one folder (no overlap), a folder with no wildcard and a file below it (overlap), a descendant left out, the folder's own row left out, a sibling folder with the same start of its name (`a/bc` and `a/b/**` do not overlap), a docs and a gates unit left out, an ancestor left out, a COMPLETE row left out, a different `target_repo`. In `plan-script.test.ts`: a row with and without `priority`, a loop, and a `set` on another row while a loop exists.
2. **`lib/schema.mjs`** — `priority` is optional on a row (D4). The index check gets the loop finding (D5).
3. **`lib/queue.mjs`** — `pick` sorts by D3, skips a row in a loop, and returns `{pick: {folder, kind}}`. New `graph`, by D6 and D7, on the `Product` class and `resolveEntry`.
4. **`plan.mjs`** — the verb `graph [<folder>] --branch <integration>` with the options of `pick`, the usage text and the header comment.
5. **`start.mjs`** — the key `priority` leaves its output and its comment.
6. **`hooks/monitor/plan.ts`, `view.tsx`, `types/index.d.ts` and the monitor tests** — D14.

## Verification

- `mise x -- pnpm vitest run`.
- `claude plugin test plugins/vwf` and `claude plugin validate --strict plugins/vwf`.
- `node plugins/vwf/skills/plan-management/scripts/plan.mjs graph docs/plans/2026-12-25-plan-graph --branch develop` prints JSON in this repo.
- `grep -rn priority plugins/vwf/skills/plan-management/scripts plugins/vwf/skills/execute/scripts plugins/vwf/hooks plugins/vwf/types` prints only the optional key of the schema.

## Guardrails

- Use `node:` modules only.
- Do not change when a parent is satisfied.
- Do not change the claim or its lost-claim test.
- `plugins/**/*.md` is not formatted: keep the fold width of each file by hand.

## Commit

`feat: read the plan index as a graph with a loop and overlap test`
