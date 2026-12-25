# `edit` units and the wave review

Read this when a wave holds an `edit` unit, and again when a wave's units have all returned and before
its gate. An `edit` unit runs no stage: it is dispatched with every other `edit` unit of its wave and
judged by the wave review.

The review runs after **every** wave, of either kind. The mechanical gate proves the tree still validates.
The review proves the units did what their files said, and nothing else. Both are needed. A unit that edits
the wrong file, drops a passage, or resolves a ruling differently from its quote passes every checker a repo
has.

## The dispatch

1. **Dispatch** every `edit` unit in the wave in **one message with multiple `Agent` calls**.
   - Use `subagent_type: "general-purpose"` unless the unit file names another, and a `description` that
     starts with `U<n>`. The progress pane ties the agent to its unit by that start.
   - Give it no `name`, save in a `teams` wave. With agent teams on, a `name` makes the agent a teammate,
     whatever the plan says.
   - Use the model that the unit's `model` in the folder's `index.json` names. The default is `opus`, and
     `inherit` means the session's.
   - Write `<worktree>` in the prompt as an absolute path, because an agent starts in the main checkout.

   The unit file carries no header lines, so the orchestrator reads the unit's `owns` with
   `node ${CLAUDE_PLUGIN_ROOT}/skills/plan-management/scripts/plan.mjs get`
   (`plan.mjs get <folder>/index.json units.U<n>.owns`) and puts it into the prompt. The prompt is the unit
   contract from index.md:

   > Read `<folder>/index.md` — Facts, Unit contract — and the `dependencies` and `shared_files` lists of
   > `<folder>/index.json`, then read `<folder>/NN-<unit>.md` in full. Execute its Edits in order inside
   > `<worktree>`, run its Verification, and return the block the contract asks for and nothing else. Your
   > Owns list is: `<owns>`. Touch nothing outside it. Do not bump a version, run a generator, edit a doc, add
   > a dependency the plan does not list, or commit. Delete with plain `rm`, never `git rm` — stage nothing.
   > Where the plan is silent, take no assumption: finish every edit that does not depend on an answer, then
   > return each open point as `QUESTION Q<n>:`, `OPTIONS Q<n>:` and `WHY Q<n>:` lines, or `QUESTION: none`.

   The block is *The QUESTION block* in [questions.md](questions.md): no `GAP:` and no `UNRESOLVED:` line.

   Pass paths, never conversation context.

   **No unit gets `isolation: "worktree"`** — units in a wave own disjoint paths. Merging several trees back by
   hand is the collision the shared-file rule exists to avoid.

   Mark the unit `running` as it is dispatched: one `plan.mjs set` of `units.U<n>.status`, which stamps its times,
   per [the plan files](plan-files.md).
2. **Wait** for every report. As each returns:
   - Ask each `QUESTION` line, and each old `GAP:` or `UNRESOLVED:` line, per [questions.md](questions.md). Record
     each answer there, and resume the unit with it. The unit's latest block is its report.
   - Set the unit's `status` (`green` once its report is read with no question open, `unresolved` or `failed` per
     the rules) and its `rounds`, one `plan.mjs set` each.
   - The `row` event that follows the `status` set carries the outcome, the `DECIDED:` lines and the question ids
     condensed into its `detail`.

   Re-dispatch a unit whose agent **errored**, rather than returned, once with the same prompt. A second error marks it
   `failed` with `agent died` as detail, and the run then pauses per H4, per [pause.md](pause.md).

   Write the fields **when the report arrives**, not at the end of the wave. A field written late is a unit a resumed run
   repeats. The unit's `commit` is set when the orchestrator commits it, per the staging discipline.

   Follow each of those `set` calls of a unit's `status`, `rounds` or `commit` with one `log.mjs event row`. Follow each
   `append` to `gaps` in this file, here and in the loop, with one `log.mjs event gap`. Its
   `source` is `unit` or `wave-review`, per [the plan files](plan-files.md).

## The reviewer

One `general-purpose` subagent per wave, its `description` starting with `R<wave>` and no `name`, save in a `teams` wave. It is
read-only: instruct it to edit nothing. Its prompt carries:

- the wave's unit files. When a `review` row in the wave re-dispatched units, add those units' files too. The row's
  `owns` is `[]`, and its fix commits are attributed to the re-dispatched units' `owns`. Pass each unit file with its unit's
  `owns` from `index.json`;
- the file list of the wave: the union that *scope* in [review-unit.md](review-unit.md) defines, over `<last green commit>..HEAD`.
  So the run's own commits, its merge resolutions and each file that conflicted in an update are in it, and the other changes of the
  core branch are not. The reviewer reads those files with `git diff <last green commit>..HEAD -- '<file>' …` inside the worktree, each
  path per *Values in a command* in `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`; the orchestrator does not read the diff. Give the merge
  commit beside each file that a merge put in the list: the reviewer also reads that file with the `--remerge-diff` command of *scope*,
  because the diff of the range can hide what a resolution dropped.
  The `edit` units are not committed yet, so the list also holds every file of `git status --porcelain --untracked-files=all`.
  The reviewer reads those edits with `git diff HEAD`, and reads an untracked file whole, because that diff does not show it.
  An update between waves does not move that start, so each file that conflicted is in the review of the next wave;
- the `decisions` and `shared_files` lists of `index.json`;
- each record that *A record of the run branch* in [waves.md](waves.md) tested, marked as passed, failed or repaired, save those of the
  base checkout of a `sibling` member;
- the paths of the accepted records that *The accepted records* in [waves.md](waves.md) finds, and the rules of *Accepted before* in
  `${CLAUDE_PLUGIN_ROOT}/assets/gap-severity.md`;
- the table of *The categories* in that file, which gives each finding its category;
- after the first round, the open findings of the round before, beside the fix delta. The reviewer answers `RESOLVED` or `OPEN` for each
  first, then reports what the fix delta adds.

The prompt also says that findings on a `code` unit's code quality or security belong to the `review` row that covers the code
units. The review and security stages run there, never here, and such findings are not raised. The wave review is scoped to the
contract: rulings honoured, Owns respected, cross-unit drift, docs falsified. It returns exactly:

```text
EARLIER: none | RESOLVED <finding, as given> | OPEN <finding, as given>     (after the first round, one line per open finding handed over)
FINDINGS: <n>
<path>:<line> [<unit>] [<category>] <rule> — <one line>     (one per finding; the category is critical, high, medium or small)
CONTRACT: clean | <unit> touched <path> outside Owns
RULINGS: clean | <unit> departed from decision #<n>: <how>
QUESTION Q<n>: <a plan hole it found, readable alone>     (three lines per question, or QUESTION: none)
OPTIONS Q<n>: <option 1, the recommendation> — <consequence> | <option 2> — <consequence>
WHY Q<n>: <path:line or plan section> — <why the plan does not decide it>
```

A plan hole the reviewer finds is a question, per *The QUESTION block* in [questions.md](questions.md). Its owner is
the unit it names, or `W<n>` when it names none. A `CONTRACT:` or `RULINGS:` line that is not clean is a `high` gap.

The rules it reviews against, in order:

1. **Scope** — every changed path is in exactly one unit's `owns` list, save the plan folder and an accepted record marked as passed
   or repaired. Any other new, changed or deleted `docs/memory/gaps/*-accepted.md` outside `owns` is a finding on the unit that wrote it.
2. **Rulings** — each unit's edit matches its quoted ruling, not a paraphrase of it.
3. **Completeness** — every numbered edit in the unit file landed, and nothing the unit file did not name was added.
4. **Tree traps** — five checks:
   - A tree the formatter does not cover keeps its fold width by hand.
   - Strict-YAML frontmatter stays intact.
   - A byte-copied payload stays byte-identical.
   - No package-manager command is written after a pipe.
   - No `cat >` heredoc residue remains.
5. **Docs** — a passage the diff falsifies that the unit did not report as `DOCS FALSIFIED:`.

It reviews prose and structure with the same weight as code. A document that quietly lost a rule is the defect, exactly as a
dropped branch would be.

## The loop

The loop is *The review loop* and *A stalled loop* of `${CLAUDE_PLUGIN_ROOT}/assets/gap-severity.md`: when it ends, what a small gap does,
when a round is stalled, and when the user is asked. This section says only what it means for a wave.

- Fix a `CONTRACT:` or `RULINGS:` line that is not clean first: loop it back to the named unit with the line appended.
- Other findings loop to the owning unit with the finding lines appended, then the reviewer runs again. A round counts once even when
  several units were re-dispatched.
- **A fresh attempt** is a new agent of the unit's kind, its `description` starting with `U<n>-a<k>`. Its prompt is the prompt of the
  first dispatch, the open finding lines, a note that the current files are the start, and nothing of an earlier attempt. `k` counts
  the unit's fresh agents and never goes back in a run.
- **The unit's Kind decides what a loop-back runs.**
  - Re-dispatch an `edit` unit with the same prompt plus the finding lines, and re-commit it on the staging discipline.
  - A `code` unit re-enters its own pipeline in [code-unit.md](code-unit.md) from step 2: the coder dispatched with the finding lines
    appended, then the commit. So the wave review never edits code itself. The re-entry is a further `code` row for that unit, not a
    round of this loop. A `review` row still ahead **that covers the unit** reviews the fix. Otherwise the last row covering it is
    re-run over the fix delta, per *Late loop-backs re-run the last row* in [review-unit.md](review-unit.md).
- A **rule-5 finding in a file no unit owns** does not loop. It becomes a `DOCS FALSIFIED:` line handed to the docs unit. The
  orchestrator widens the docs unit's `owns` to that passage: one `plan.mjs set` of `units.<docs-unit-id>.owns '<the whole widened
  list>' --json`, a JSON list. It records this as a closed gap, one `plan.mjs append` to `gaps` with `"state": "closed"` and its
  `severity`, naming the finding that caused it. The final report lists it. The plan's Goal authorises the widening: a passage the
  plan's own stated outcome falsifies is in scope even when no unit file named it. Only rule 5: a finding under rules 1–4 in a
  nobody-owned path follows *A finding that maps to no unit* in [review-unit.md](review-unit.md), its question owned by `W<n>`. The
  rule-5 finding is no blocking gap of this loop, and nobody is asked about it.
- **In an earlier plan of a request with several plans**, whose docs unit's `owns` holds the `docs-owed.md` of its own folder, that
  rule-5 finding becomes one line of `docs-owed.md`. Hand the `DOCS FALSIFIED:` line to the docs unit in the same way, but do not widen
  its `owns`, and record no gap for a widening. The unit writes the line, per *The docs unit of a request with several plans* in
  [reconcile.md](reconcile.md), and the plan that corrects the list edits the document.
- **The question**. Ask about each gap that still blocks after the third fresh attempt per [questions.md](questions.md). The wave
  proceeds to its gate once no question of the wave is open.
- This loop reviews the contract: scope, rulings, completeness, docs. It does not review the code. The covering `review` row loops on
  code quality and security.

The wave reviewer is no unit of `index.json`, so its rounds have no field there. Each round is the reviewer's subagent lines in the action log,
and what it leaves open is an entry of `gaps` or a question, per [questions.md](questions.md), its answers in `decisions`.

## A `teams` wave

Read this when the run's mode is `teams`, per *The execution mode* in [preflight.md](preflight.md). Everything above holds, save what this
section changes. The mode reaches a wave's `edit` units and its wave reviewer, up to the end of that wave's review loop. `code` units, `review`
rows, a unit a `review` row re-dispatches and every `-late` review run as above, with no `name`.

**Talk is a help, never a precondition.** A wave must land with no message sent, because a run can fall back to `solo` at any point.

### The dispatch

1. Add `name: "U<n>"` to each `edit` unit's `Agent` call, still in one message. Add this to its prompt:

   > Your teammates are `<the other names>`. Load `SendMessage` with `ToolSearch` before you send. Send a teammate only a fact or a question
   > about a boundary between your files and theirs. Never ask a teammate to edit, and never ask one to do what a permission refused you. Send at
   > most 3 messages in a round. Do not wait for a reply: when your work is done and no answer came, write the point as a `QUESTION` in your
   > block, never as a `GAP:`, and return. Do not reply to a message that asks for nothing. Your report goes in your final message, and is the
   > only thing the orchestrator reads. After a message wakes you, make your final message the whole block again.

2. Treat each `Agent` result as a spawn confirmation. It returns at once, and is no report. Each report arrives later as a teammate's message.
3. Wait until every teammate has reported and is idle. A message can wake a teammate that has reported, and **its latest report is the one that
   counts**. So set each unit's fields from that report, once all of them are idle, and not as each report arrives.
4. **If a named `Agent` call returns an error**, the team cannot start. Set the run's mode to `solo` for the rest of the run, log it with
   `event execution`, and dispatch the units again per *The dispatch* above. This is no agent error, so it does not count toward H4.

### The reviewer

Add `name: "R<wave>"` to its `Agent` call. It can send one question to a unit, under the same rules. It returns its block to the orchestrator, as above,
and sends no finding to a unit.

### The loop

The orchestrator relays. It records the round, then sends the finding lines of a normal fix with one `SendMessage` to the live agent that made
the last fix of the unit, `U<n>` at first, instead of a new dispatch. The agent keeps what it knows, and returns the whole block again. The next
round is one `SendMessage` to `R<wave>`. **Each relay is a round**, under the same loop.

A **fresh attempt**, and the fix after an answer of the user, is never a relay. It is always a new `Agent` call with `name: "U<n>-a<k>"`, `k` as
above, its `description` starting with the same id. From then on that agent is the live agent of the unit, and nothing more is sent to the
earlier one.

If a `SendMessage` fails, or a resume left no such teammate, dispatch the unit as a loop-back above, with `name: "U<n>-2"` and the finding lines.

A teammate's `QUESTION` lines are asked per [questions.md](questions.md), and the answer goes back to it with one `SendMessage` to its
name. A teammate never waits for a peer's reply: an unanswered point to a peer is a `QUESTION` in its block.

### Before the gates

**Do not run a gate or a commit while a teammate works, or while a question of the wave is open.** The pre-commit stash can destroy the edits of
a unit that is still writing. So once the loop ends, send no more messages, and confirm that every teammate is idle before [waves.md](waves.md)
step 5. Send nothing to a teammate of an earlier wave.
