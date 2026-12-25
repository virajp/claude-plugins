# The Plan Index

`docs/plans/index.json` is the product's one view of its plans as a set. It
lives in the **base** repo, as the backlog project is the base's — a `repo` or
`monorepo` topology has only the base, and under `multi-repo` a command running
in a member repo addresses the base's file. Every skill that reads or writes the
file follows this contract; no skill reads a plan's status from anywhere else
when this file has a row for it.

The file holds **one list**, `plans`. Every plan folder is a row, whichever
skill wrote the folder and whichever repo holds it. Its writers are the verbs of
`plan-management`, called by `/vwf:plan`, `/vwf:change-plan` and
`/vwf:execute` — and, for `unclaim`, `accept` and `archive`, by a session on
the user's word — each making the one edit named under *Writers and their
edits*.

Every read and write goes through
`node ${CLAUDE_PLUGIN_ROOT}/skills/plan-management/scripts/plan.mjs`, written
`plan.mjs` below — `get`, `set`, `append` and `remove`, one field or one row
for each write, and `validate`. The sixth verb, `rewave`, which moves units and
rebuilds `waves` in one write, is a plan folder's alone: this file has no
waves, and `rewave` refuses it. No reader parses the file any other way, and
no writer rewrites it whole: the one exception is the first write, when `add`
finds the file absent and creates it, exactly `{"format": 1, "plans": []}` in
the script's layout — two-space indent, one trailing newline.

## The shape

```json
{
  "format": 1,
  "plans": [
    {
      "id": "2026-10-24-plan-json-format",
      "folder": "docs/plans/2026-10-24-plan-json-format",
      "kind": "change",
      "title": "Plan folders become JSON",
      "target_repo": null,
      "status": "APPROVED",
      "started": "",
      "ended": "",
      "gaps": null,
      "requires": [],
      "backlog": [],
      "backlog_pieces": []
    }
  ]
}
```

`format` is `1`. A row allows these keys and no other, save the ignored key
below; `plan.mjs validate` reports an unknown key, a missing one, a wrong type
and a value outside its set, and `set` and `append` refuse to write a file it
would report. `validate` also reports a loop, which the writes treat by a
narrower rule: *Loops and unknown parents*.

A row written by an older vwf can hold one more key, `priority`, an integer. It
stays valid and nothing reads it; `add` writes a row without it.

## The row

| Key              | Meaning                                                                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `id`             | the folder's basename — equal to the basename of `folder`, unique in the list; a path segment chooses the row by it           |
| `folder`         | the folder's path relative to its repo's root; re-pointed to `docs/plans/archived/<id>` when the folder is archived           |
| `kind`           | `cycle` or `change`, read from the folder's `index.json` `type` — `vwf-plan` is `cycle`, `vwf-change-plan` is `change`        |
| `title`          | the `title` of the folder's `index.json`                                                                                      |
| `target_repo`    | for a cycle plan, the member repo whose code it changes — the member its projects' `projects.<p>.repo` names in `.config/vwf.yaml`, resolved per `assets/membership.md`; `null` for a change plan, and for any plan in a `repo` or `monorepo` topology |
| `status`         | `APPROVED`, `RUNNING` or `COMPLETE` — nothing else                                                                            |
| `started`        | `""`, or the ISO-8601 UTC time with milliseconds (`new Date().toISOString()`) the row went `RUNNING`; `add` writes `""`        |
| `ended`          | `""`, or the time the row went `COMPLETE`; `add` writes `""`                                                                  |
| `gaps`           | `null` until the plan lands; then the counts, `{"open": <n>, "critical": <c>, "high": <h>, "medium": <m>, "small": <s>, "moved_to": []}` — see *The gap counts*; once a later plan's `gaps_of` takes them, all five `0` and `"moved_to": [<basename>, …]`, each later plan's basename added at the end |
| `requires`       | the plan's **parents** — the **basenames** of the folder's `requires` entries, one or many; `[]` when it has none             |
| `backlog`        | the ids of the folder's `backlog` list — the `Bnn` prefixes of the backlog project's items, the ones the plan finishes        |
| `backlog_pieces` | the ids of the folder's `backlog_pieces` list — the ones the plan lands a piece of                                            |

A path chooses a row by its `id`: `plans.<basename>.status`,
`plans.<basename>.gaps`. A wrong id is an error, never a new row.

No verb writes a time. `plan.mjs set` of `plans.<basename>.status` stamps
them in the same validated write: to `RUNNING`, `started` is set when it is
`""` and `ended` cleared; to `COMPLETE`, `ended` is set; to `APPROVED` (the
unclaim), both are cleared. So `claim`, `complete` and `unclaim` each stay
one `set` on the row's `status`. A direct `set … started <ts>` is for a hand
fix alone.

**The gap counts.** `open` is the count of entries of the folder's `gaps` list
whose `state` is `open`, and the sum of the four category counts; a `closed` or
an `accepted` entry is not counted. An entry's category is its `severity`, and
an entry without one counts as `medium`. The four category keys are all there or
all absent: `validate` refuses one to three of them, and a sum that is not
`open`. A row written before the categories has none; a reader takes its `open`
as that many `medium` gaps. A row whose `moved_to` is not empty stays at `0`
with its `moved_to` at every later write. The categories themselves are
`${CLAUDE_PLUGIN_ROOT}/assets/gap-severity.md`'s.

The three statuses:

- `APPROVED` — approved at hand-off and waiting to be picked up;
- `RUNNING` — claimed by a session, which may be mid-run, paused or blocked.
  The folder's own `status` in its `index.json` keeps that detail —
  `BLOCKED`, `RUNNING — paused …`, the worktree path; the index never mirrors
  it. A `RUNNING` row is opaque to every reader whatever the folder says;
- `COMPLETE` — landed, and kept only while another row's `requires` names it.

## Writers and their edits

| Verb       | Caller                          | Edit                                                                                                                                                                                                                                                                                                                                  |
| ---------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `add`      | `/vwf:plan`, `/vwf:change-plan` | appends the row, `APPROVED`, `gaps` `null`, and sets the `gaps` of each row its `gaps_of` names to an `open` and four category counts of `0` and `"moved_to": [… <basename>]`, in the planner's hand-off commit                                                                                                                                                        |
| `claim`    | `/vwf:execute`                  | sets `RUNNING` — before the worktree is cut — and the folder's `run` to the run's worktree and log paths; the commit `docs: plan queue — <folder> running`                                                                                                                                                                            |
| `unclaim`  | a session, on the user's word   | sets `APPROVED` back from `RUNNING` and the folder's `run` back to `{}` — the one reverse edit, in a core-branch write, once the run's worktree is gone and the user consents; invoked by a session on the user's word, never by `/vwf:execute`; the commit `docs: plan queue — <folder> unclaimed`                                     |
| `complete` | `/vwf:execute`                  | sets `COMPLETE` and the `gaps` counts after the merge lands, re-pointing `folder` under `archived/` when the landing archived the folder (no open gap and no completion warning from `archive`) and leaving it at the live path otherwise — `archive` re-points it later — then runs the **sweep**; the commit `docs: plan queue — <folder> complete` |
| `accept`   | a session, on the user's word   | writes the `gaps` counts of a landed folder's `COMPLETE` row again, after its entries went to `accepted`; the commit `docs: accept gaps — <folder>` |
| `archive`  | a session, on the user's word   | applies the landing edit to one folder's row, in the commit of the session that asked; a folder with no row gets none; on a landed folder with an open gap it first sets `COMPLETE` and the counts at the live path, and re-points `folder` only once no gap is open; after a move, prunes the action logs of archived plans older than 30 days                                                                                                                                      |

No verb commits: the caller named in each row commits the edit.

A cycle plan's folder lives in the **target repo** — the member whose code it
changes — and is archived there, under that repo's `docs/plans/archived/`; its
row lives in the base, like every row. A change plan's folder and its row are
both the base's.

The **sweep**: after a row is set `COMPLETE`, remove every `COMPLETE` row
whose `folder` already points under `docs/plans/archived/` and that no
`APPROVED` or `RUNNING` row's `requires` names. A completed plan nobody still
waits on leaves the queue once its folder is archived; that folder is the
record. A `COMPLETE` row whose `folder` is a live path is never swept — it is
how the `archive` verb finds the folder it has yet to move.

**Every edit lands on the integration branch through a core-branch write**, the
`git:land:*` tasks (*A write to a core branch* of
`${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`): its own worktree and local
branch, cut from the integration branch's tip, one commit there, merged into
the integration branch, the worktree and branch removed — never a direct
commit. The run branch never touches this file, so two parallel landings cannot
conflict on it. The claim and the unclaim also carry one edit of the folder's
own `index.json` — its `run` key, set to the run's worktree and log paths at
the claim and back to `{}` at the unclaim. The three commit messages:

- the claim: `docs: plan queue — <folder> running`
- the unclaim: `docs: plan queue — <folder> unclaimed`
- the landing: `docs: plan queue — <folder> complete`

`/vwf:plan`'s and `/vwf:change-plan`'s rows ride their own approval commits,
and the `accept` and `archive` verbs' edits ride the commit of the session that
asked — each one a core-branch write too, never a direct commit. Its message is
`docs: archive plan <name>` when the folder moved,
`docs: accept gaps — <folder>` when gaps were accepted and it did not, and
`docs: plan gaps — <folder>` when only the row's counts were written.

A folder **landed** when its `index.json` at the tip of its repo's integration
branch has at least one unit `green`: a run writes that only on its own branch,
so its code is merged. `accept` takes a landed folder alone. `archive` closes
the open gaps of one that did not land, on one answer, and only when no worktree
of its run exists; it writes the close only with the move, after its warnings
are answered. A branch a person merged by hand has landed with its row
still `RUNNING`: `archive` sets that row `COMPLETE` with the counts and the live
path first, so a later plan can take the gaps through `gaps_of`.

## Resolution

Plans form a **graph**. The `requires` list of a plan names its **parents** —
none, one or many — and a plan can start when every parent is **satisfied**, by
the rule below. No other key holds the link.

A `requires` entry matches a row, or an archived folder, by its **basename**:
`docs/plans/X` and `docs/plans/archived/X` name the same plan, and a row's
`id` is that basename. No skill ever re-points a `requires` entry.

Whether an entry is **satisfied** depends on the kind of the **required** plan
— read from its row's `kind`, or, when there is no row, from the `type` of the
archived folder's `index.json`:

- a `change` requirement is satisfied when its basename resolves to a
  `COMPLETE` row, or to a folder under `docs/plans/archived/` with no row (it
  was swept, or archived before this contract). An entry that resolves to an
  `APPROVED` or `RUNNING` row is not yet satisfied;
- a `cycle` requirement is satisfied when every doc in the `covers` list of
  that plan's `index.json` reads `implementation: complete` in the base
  repo's blueprint. The row is not the test: a cycle folder lives in its
  target repo, which may not be cloned, while the blueprint is always the
  base's. The row is what the pick, the claim and visibility use;
- an archived folder with **no `index.json`** — archived before the JSON
  format, and never migrated — satisfies the entry, whatever the kind, and
  nothing is read from it.

An entry with no row and no folder anywhere — not under `docs/plans/`, not
under `docs/plans/archived/`, in the base or in any cloned member — is a
refusal, named.

### Loops and unknown parents

A **loop** is a chain of `requires` that comes back to the plan it started
from; a plan that names itself is a loop. No plan of a loop can ever start.

- `plan.mjs validate` on this file reports each loop as a finding, with its
  rows in order.
- `set`, `append` and `remove` refuse only an edit that makes a loop that was
  not there, so an old loop does not stop the claim or the completion of
  another plan.
- The pick never takes a row in a loop, and `plan.mjs resolve` reads
  `runnable` false for it: the entry that closes the loop reads `satisfied`
  false with the reason `loop: <ids>`, so a named run refuses it too.

An **unknown** parent matches no row and no folder, live or archived, in the
base or in a cloned member.

`add` refuses a folder that makes a loop or that names an unknown parent, in
one line, and edits nothing.

`plan.mjs graph` shows both: its two objects are under `graph` in
`plan-management`.

## The overlap of two plans

Two plans that own the same path must not run at the same time, so the planner
makes each plan that **overlaps** the new one a parent of it.
`plan.mjs graph <folder> --branch <integration>` finds them, in its `overlaps`.

**Which plans.** The `APPROVED` and `RUNNING` rows of the same repo, by
`target_repo`, except the named folder itself, its parents and ancestors, and
its descendants, which already wait for it. The `target_repo` of the named
folder comes from the repo that holds it: `null` for the base, else the name of
the member. A folder in the base is also compared with the rows of the members
that have no repo of their own.

**Which paths.** The `owns` of each unit, except of a unit whose `file` ends in
`-docs.md` or `-gates.md`. Two entries overlap when they are equal, or when one
holds the other:

- an entry with a wildcard holds everything below its folder — its text before
  the first wildcard, cut back to the last `/`. An empty folder part, as in
  `**`, overlaps with everything;
- an entry with no wildcard is one path, which holds everything below it when
  it is a folder: `a/b` holds `a/b/c.md`, and two different files in one folder
  do not overlap.

A match that is too wide only makes a plan wait.

**What the planner does.** It runs `graph` on the written folder at its
self-review, appends the new parents to `requires`, writes one `decisions`
entry with the files, and tells the user in one line; it does not ask. It runs
`graph` one more time immediately before `add`, because the rulings review can
widen an `owns`. A folder in `unread` gets one line of warning. A parent that
comes from an overlap is satisfied by the same rule as any other.

Two planners that hand off at the same time do not see each other. This is
accepted: the landing then meets a merge conflict, which the run resolves.

## The pick

`next` is taken by the one executor — `/vwf:execute next` reads this file
alone, rows of either kind. `/vwf:execute all` takes no pick: it starts a session
for every candidate of `plan.mjs graph` at the same time, and reads the graph
again after each plan that lands. For `next`:

- **candidates** are `APPROVED` rows, `cycle` or `change`, whose every
  `requires` entry is satisfied and that are in no loop;
- **order** is the folder's date prefix, the oldest first, then folder name;
- the pick prints the `folder` and its `kind`;
- a `RUNNING` row is **never** taken by `next`, nor by `all`, with one
  exception: `all` that takes over its own earlier run resumes the plans of
  that run whose session is gone, after one question to the user. Else resuming
  one is `/vwf:execute <folder>`, and a claim whose session is gone is released by
  `unclaim <folder>`, once the worktree it names is gone, in a commit on the
  integration branch;
- a row waiting on an unsatisfied requirement is not a candidate;
- nothing runnable → print each `APPROVED` row and the parents that hold it, and
  stop;
- no file at the tip, or an empty `plans` list → say so and stop.

The claim is the row set to `RUNNING`, committed and pushed **before** the
worktree is cut.

## The procedure

The `next` pick, the claim at the start of a run, and the `COMPLETE` row after
a landing are each a read or a write of this file, and every step of them is
one plain git command or one `plan.mjs` call. The pick, the resolution of a
`requires` list and the claim are scripted: `plan.mjs pick`, `plan.mjs resolve
<folder>` and `plan.mjs claim <folder> [--worktree <path>]` implement the steps
below, which stay the rule they implement. Each takes `--branch <integration>`,
necessary, and `--member-branch <integration>` for the member repos, necessary
only when it reads a member; neither has a default. The unclaim and the completion stay
procedures the model follows step by step. Every write is started from the
**main checkout of the base repo**, and made in the core-branch write's
own worktree (*Writing a row*), never in a run's worktree. The index is the base
repo's, as the backlog project is — a run started in a member repo addresses
the base's file, resolved the way `${CLAUDE_PLUGIN_ROOT}/assets/membership.md`
resolves it. `<integration>` below is the branch that *The integration branch*
of `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md` resolves; this contract never
assumes its name. A repo with no `origin` remote is supported: its tip is the
local `<integration>` branch, and every fetch, pull and push below is skipped
there — the claim is a local commit.

Both run after `plan-management`'s format test, which reads the local
checkout: a repo still in the old format stops there, before either begins.

### Reading the queue

1. `git fetch origin`, when the repo has an `origin` remote.
2. Read the rows at the integration branch's tip, never the working copy —
   `git show origin/<integration>:docs/plans/index.json` (`<integration>:` with
   no remote), piped into
   `plan.mjs get - plans`. The working copy may be stale, dirty, or checked
   out on another branch; the tip is what every other session pushed to.
3. No file at the tip — `git show` fails on the path — or an empty list → say
   there is no runnable plan and stop.
4. Resolve every `requires` entry by **basename**: `docs/plans/X` and
   `docs/plans/archived/X` name the same plan, so an entry is matched against
   each row's `id`, and its kind is read from that row — or from the archived
   folder's `index.json` `type` when no row matches.
   - A row matches and the required plan is a `change` plan → the entry is
     satisfied when that row's `status` is `COMPLETE`, and unsatisfied when it
     is `APPROVED` or `RUNNING`.
   - No row matches, the required plan is a `change` plan, and
     `docs/plans/archived/<basename>/` exists on disk in the base repo →
     satisfied: the plan landed and its row was swept.
   - No row matches and `docs/plans/archived/<basename>/` holds no
     `index.json` → satisfied, whatever the kind; nothing is read from it.
   - The required plan is a `cycle` plan → the entry is satisfied when every
     doc in its `covers` reads `implementation: complete` in the base repo's
     blueprint, whatever its row says and whether or not its folder is on
     disk.
   - Neither a row nor a folder → the entry is **unresolvable**, and the plan
     that names it is refused, naming the entry and the plan. No skill
     re-points a `requires` entry; the user fixes the entry by hand.
   - The entry closes a loop → unsatisfied, whatever its kind, with the
     reason `loop: <ids>`.
5. The candidates are the `APPROVED` rows whose every entry is satisfied and
   that are in no loop, of either kind. A `RUNNING` row is never a candidate,
   however stale — a claim is released only by `unclaim <folder>`, once the
   worktree it names is gone, in a commit on the integration branch — and a
   row waiting on a `RUNNING` requirement is not one either.
6. Order the candidates by the folder's date prefix, the oldest first, then by
   folder name. The first is the pick; print its `folder` and `kind`.
7. No candidate → print each `APPROVED` row with what it waits on
   — the requirement that is `APPROVED` or `RUNNING`, the `covers` doc not
   yet `implementation: complete`, the loop it is in, or the entry that
   resolves to nothing — and stop.

For a **named** folder the same read applies to its one row:
`plan.mjs get - plans.<basename>` over the same `git show`, resolve its
`requires` the same way, and refuse on the same conditions. The executor says
what each row status means for a named run.

### Writing a row — the claim, and the completion

The claim, the unclaim and the completion each land one commit on the
integration branch, and each takes the same path: a core-branch write, the
`git:land:*` tasks (*A write to a core branch* of
`${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`) — never a direct commit.
`plan.mjs claim` starts those tasks itself, through `scripts/lib/land.mjs` of
this skill; the unclaim and the completion run them step by step, each command
in the main checkout of `<base>`. The edits are made **in the write's
worktree**, never in the main checkout, so the main checkout's own changes are
never swept into the commit.

1. `mise x -- mise run git:land:open -- <name> --into <integration>`, run in
   the main checkout of `<base>`, `<name>` `vwf-claim-<plan name>`,
   `vwf-unclaim-<plan name>` or `vwf-complete-<plan name>`. It cuts the
   worktree from the tip, so the row read there is the tip's row, and sets it
   up; its JSON gives the `worktree`. Print a `warning` it returns and go on.
   Exit 2 is a refusal: report the end of stderr.
2. In that worktree, re-read the row and edit it, each change one
   `plan.mjs set` on `docs/plans/index.json`:
   - **Claim** — the row must still read `APPROVED`, else the claim is lost
     (`git:land:abandon`); `plans.<basename>.status` to `RUNNING`, then
     `set <folder>/index.json run '<value>' --json` with the worktree and log paths, as
     `plan-management`'s `claim` derives them.
   - **Unclaim** — the row must still read `RUNNING`, else `abandon` and
     report that the row changed; `plans.<basename>.status` back to
     `APPROVED`, once the verb's liveness check and the user's consent have
     passed; then the folder's status as that verb says, and
     `set <folder>/index.json run '{}' --json`.
   - **Completion** — `plans.<basename>.status` to `COMPLETE`, and
     `plans.<basename>.gaps`, with `--json`, to the counts of *The gap
     counts*,
     `{"open": <n>, "critical": <c>, "high": <h>, "medium": <m>, "small": <s>, "moved_to": []}`,
     unless its `moved_to` is not empty; then the sweep below.
     `plans.<basename>.folder` is re-pointed to
     `docs/plans/archived/<basename>` by whichever skill moves the folder: the
     completion edit itself when the landing left no gap open, `archive`
     returned no completion warning, and `/vwf:execute` archives the folder
     at landing; the `archive` verb when a gap was open or a completion
     warning left the folder live as the working record. A `COMPLETE` row
     whose `folder` is still a live path is one `archive` has yet to move, and
     the sweep leaves it alone until `archive`'s own landing edit re-points
     it.

   The worktree carries `docs/plans/index.json`, plus `<folder>/index.json`
   for a claim or an unclaim, and nothing else. The one exception is a
   completion whose release-levels write changed a key or moved an old
   file: `/vwf:execute` sets the levels in `.config/bootstrap/releases.toml`
   through `bootstrap config` in the same worktree, and deletes a
   `.config/releases.yaml` it moved there, per its release-levels write.
3. `mise x -- mise run git:land:close -- <name> --into <integration> --message '<message>'`,
   run in the main checkout of `<base>`, never in the write's worktree:
   `docs: plan queue — <folder> running` for a claim, `… — <folder> unclaimed`
   for an unclaim, `… — <folder> complete` for a completion. `<folder>` is the
   basename. It commits, brings the branch up to date with the tip in its own
   worktree, then merges and pushes under a direct landing model, or opens a
   pull request under `pr`. The main checkout's uncommitted changes are never
   part of the merge.
4. By its result:
   - `landed: true` → done.
   - `kind: "conflict"` on `docs/plans/index.json` → the landing met another
     session's change to the index.
     `mise x -- mise run git:land:abandon -- <name>`, then by kind of edit:
     - A **completion** starts again at step 1 — a completion never re-picks.
       At the third conflict, on the index or in the main checkout, it stops:
       the branch is merged, the row still reads `RUNNING`, and the report
       gives the resume command, `/vwf:execute <folder>`.
     - A **claim** reads its row at the new tip. When it no longer reads
       `APPROVED`, the claim is lost: for `next`, a re-pick through *Reading the
       queue*; for a named folder, a row now `RUNNING` under another session
       is refused by the executor. When it still reads `APPROVED`, another
       row changed: the claim starts again at step 1, five times at most.
       After the fifth conflict it returns
       `{claimed: false, kind: busy, reason}`, and the row stays `APPROVED`.
       The member's write of a claim follows the same rule.
     - An **unclaim** stops: the same row changed under it — the run landed,
       or another session released it — so the verb reports that and the
       user asks again after reading the queue.
   - `kind: "pr"` → the landing model is `pr`, and a pull request is open.
     The write waits on it, per *Waiting on a pull request* of the same section
     of `git-rules.md`; on `MERGED`,
     `mise x -- mise run git:land:finish -- <name> --into <integration>`, then
     go on as on `landed: true`. A claim waiting so reports `pending`
     (`/vwf:execute`'s `references/claim.md`).
   - `kind: "failed"`, or a conflict on another file → `git:land:abandon`,
     and the write is refused with the reason, never retried. A `failed`
     that the task's hook pass gave, or a conflict of the task in the main
     checkout, is reported as the task words it; the main checkout is left
     mid-merge for the user. **The exception** is a conflict in the main
     checkout at a claim or a completion of `/vwf:execute`: the session that
     began the merge aborts it with `git merge --abort`, under the landing
     lock, puts the main checkout back on the branch that it had, and makes the
     write again. A claim and a completion count it in their limits above.
     With `unpushed: true` the merge commit stays on
     the local integration branch, and the reason gives
     `git push origin <integration>`: the write stops and reports it, and is
     never retried, since a retry would conflict with that commit.
   - exit 2, with no JSON → the write is refused: report the end of stderr,
     which names each item that stays, and read the tip before anything else.

When the folder lives in a member repo, the claim's base write comes first —
the row in the base is the claim — and then the folder's `run` is a second
write in the member repo, the same steps run in that repo's main checkout, with
`--into` the member's integration branch. If that write does not land, the
claim puts the base row back to `APPROVED` with a write of its own,
`vwf-unclaim-<plan name>`, and returns
`{claimed: false, kind: failed, reason}`. Only when that write does not land
either, it returns `kind: member-failed`, the reason naming both failures and
the `plan-management unclaim <folder>` request, because the row still reads
`RUNNING`. The base stays first, although a failure then costs one more
landing: the row is the lock, and a member landed first would carry the `run`
of a session that can still lose the claim. A landed write can carry a
`warning` from the tasks, which the caller prints. This reverses the older rule
that the row was the one edit the run made there (approved 2026-10-24): a
reader of the folder now finds a running plan's worktree and action log without
searching.

Every command is one plain call; none of them is `--force`, `reset --hard` or
`--no-verify`, which `git-rules.md` forbids everywhere. The write carries
no plan-folder edit save the claim's and the unclaim's `run` key, and no run
branch commit: the run branch never touches `docs/plans/index.json`, which is
what lets two sessions land in parallel without a conflict on it.

### The sweep

Runs inside the completion edit, after the row is set `COMPLETE`. A sweep
candidate is a `COMPLETE` row whose `folder` already points under
`docs/plans/archived/`; remove each candidate whose `id` appears in no
`APPROVED` or `RUNNING` row's `requires`. A candidate that something still
requires stays until the last row that names it is itself complete and swept
— a later completion sweeps it then. A `COMPLETE` row whose `folder` is a live
path is not a candidate: it stays until the `archive` verb moves the folder
and re-points it, after which that landing edit's own sweep may remove it.

The sweep removes each swept row with one call,
`plan.mjs remove docs/plans/index.json plans.<id>`, and leaves every other
row as it was and in its order. It never writes the whole `plans` list. No
candidate → no write.

## After landing

A plan folder's `after_landing` list carries one `mode` per step, and the mode
is `run`: the planner's interview records every step it keeps as `run`, or
drops it. On a green landing `/vwf:execute` runs every step in list order
without a prompt — the `run` in the folder is its authorisation. A mode other
than `run` is a `plan.mjs validate` finding, refused at execute's preflight,
naming the planner to re-run.
