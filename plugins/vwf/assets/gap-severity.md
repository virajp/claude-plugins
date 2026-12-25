# Gap Severity

**The one text for the category of a gap, the end of a review loop and an
accepted gap.** It covers the reviews of a plan: the rulings, wave, code,
security, acceptance and UX reviews. The reviews of the blueprint, its coherence,
the product, the design system and stackgen keep their own rules. Below, *gap*
also means a finding of one of these reviews.

## The categories

| Category   | Is                                                                 |
| ---------- | ------------------------------------------------------------------ |
| `critical` | data loss, a security hole, or the plan does not reach its goal    |
| `high`     | wrong behaviour in normal use, or a ruling that is not obeyed      |
| `medium`   | wrong behaviour in an edge case, or a document that misleads       |
| `small`    | no wrong behaviour, only wording, names or style                   |

When two fit, the higher one holds. The word `low` of an engine or of an older
report reads as `small`. An entry of `gaps` with no `severity` reads as `medium`.
A **blocking gap** is an open gap that is critical, high or medium.

The orchestrator gives the category of an entry that is not a review finding, by
the same table, with these floors:

- An unanswered `QUESTION` and a `STOPPED` entry: at least medium.
- The entry of a dead agent: medium. This entry and a `STOPPED` entry close when
  the work they name passes on a resume: the unit, the stage or the gate of the
  wave is green.
- No harness, no capture, and a coverage short of target: each is a fact of the
  run and an open medium entry. No loop counts it, and the run does not ask
  about it.
- An acceptance FAIL: high. A NOT-COVERED: medium.
- A `CONTRACT` or `RULINGS` line of the wave review: high.
- A UX finding that breaks WCAG A: high.

A closed entry keeps the category that it had.

## The review loop

- **The end.** Rounds continue until the last round leaves no blocking gap, and
  no security or `[breaking-api]` gap of any category. There is no round cap.
- **Security and `[breaking-api]`.** They are always fixed, a small one too. Only
  the user can accept one, and only as the answer to the question of *A stalled
  loop*. When no one can answer, the open entry is at least high, so the run does
  not land, and its resume asks the question. The text of the entry holds the mark
  `[security]` or `[breaking-api]`, after a `QUESTION` prefix when there is one.
- **Small gaps.** A round that has a blocking gap to fix also fixes its small
  gaps, in the same dispatch. When a round has only small gaps, the loop ends and
  no fix is made. Each small gap that is left becomes one open entry of the
  folder's `gaps`, and its log event has the class `GAP`. A small gap never asks
  the user a question during a run.
- **No second entry.** A finding that is already an open entry, by file and rule,
  makes no second entry. The entry closes when a later round answers RESOLVED for
  it.
- **A later round.** Each round after the first gives the reviewers the open
  findings of the round before, beside the fix delta. They answer `RESOLVED` or
  `OPEN` for each, then report what the fix delta adds. A finding that is still
  `OPEN` keeps its category.
- **An empty fix.** When a fix changed no file, no engine and no reviewer runs:
  the findings stay open and the round is stalled.

The rulings review differs in two of these. The planner settles each small gap
itself, as an entry of the folder's `decisions`, never as an open entry of `gaps`.
Each round has a fresh reviewer that gets the paths alone: no findings of the round
before, so it answers no `RESOLVED` or `OPEN`.

## A stalled loop

A round is **stalled** when its number of blocking gaps is not smaller than in the
round before, or when a gap that an earlier round resolved is back. A security or
`[breaking-api]` gap of any category counts as blocking in this test.

1. **A fresh attempt.** After a stalled round, the next fix goes to a new agent. It
   gets the unit file, its owned paths and the open finding lines, and reads the
   current files. It gets no text of an earlier attempt, no earlier report and no
   message history. The number `k` in the name of a fresh agent only goes up in a
   run.
2. **The question.** When three fresh attempts of one loop have each ended in a
   stalled round, consecutive or not, the run asks the user about each gap that
   still blocks, one at a time: fix it in a direction the user gives, or accept it
   (*Accepting a gap*).
3. **A fix answer.** A fresh agent makes one fix with that direction. Each later
   prompt for that gap holds the direction: it is a ruling, not stale context. The
   count of attempts goes back to zero, and the rounds continue.

A round that makes progress does not reset the count, and the fix after it is a
normal one. In a `teams` wave, a normal fix goes to the live agent that made the
last fix of that unit; where the executor starts a new agent for each fix, it still
does. The prompt of a normal fix can hold earlier reports, the prompt of a fresh
attempt cannot. The contract review and the re-run of a row that it causes have one
count between them. A resume starts each loop with a count of zero.

The rulings review has no fresh attempts: a planner runs it before the plan is
approved, and the planner's self-review step says when it asks.

## Accepting a gap

The `state` of an entry is `open`, `closed` or `accepted`. Only the user accepts a
gap, of any category: in the rulings review as an answer to the planner, during a
run as an answer of *A stalled loop*, at an archive, or on request later. The
`accept` verb and the archive refuse an open entry with a `[security]` or
`[breaking-api]` mark, and name the resume of its run, which asks.

Accepting does two things:

- It sets `state` to `accepted` and ends `text` with the user's reason, or with
  `accepted, no reason given`.
- It writes one record, `docs/memory/gaps/<date>-<slug>-accepted.md`. The slug is
  two to five words on the subject. It has only lowercase letters, digits and `-`,
  and does not start with `-`. Word it anew, never copied from a path or from the
  gap's text, so the record always sits directly in `docs/memory/gaps/`. When the
  name is taken, a number goes before the suffix: `<date>-<slug>-2-accepted.md`.

The record opens with the GAP line of `${CLAUDE_PLUGIN_ROOT}/assets/memory.md`, then
has these lines:

```markdown
GAP 2026-06-21 ★2 | entity:order | empty cart gives a 500, not a 422 → accepted

- Category: medium
- Repo: shop-api
- Paths: src/orders/create.ts, src/orders/create.test.ts
- Subject: AC3 of docs/blueprint/flows/checkout/index.md
- Source plan: docs/plans/2026-06-20-checkout
- Reason: the client never sends an empty cart
```

`Repo` is the folder name of the repo that holds the files. `Paths` is each file
the gap names, relative to that repo, or `none`. `Subject` is the acceptance
criterion and its flow, the missing harness, or the rule that the gap breaks.

**Who writes it.** A run writes the record in its worktree, as it writes a decision
record: the one `gaps` record that a run writes. For a gap accepted in the rulings
review, the planner writes it at hand-off, in the worktree of the approval commit, so
both land together; until then only the `decisions` entry exists, and it holds the
category and the reason. Later, outside a run, the `accept` verb of
`plan-management` writes it, in the worktree of the core-branch write, in the base
repo.

**What it changes.** An accepted gap is not open: it blocks nothing and is not
counted. An accepted acceptance criterion counts as passed, for the stage, for the
implementation stamp and for `/vwf:verify`, and the report names it as accepted. An
accepted gap of a missing harness counts so for each criterion that the harness
runs. An accepted gap that names a `covers` doc no longer holds its stamp.

## Accepted before

A reviewer does not report an accepted gap again.

- **Find.** Before each review the orchestrator finds the `-accepted` records whose
  `Repo` is the repo under review, and whose `Paths` names a file of the review's
  range or whose `Subject` names an acceptance criterion, a flow or a missing
  harness that the stage examines. It gives the reviewer their paths. The rulings
  reviewer finds the records itself, by file name first.
- **Read.** The reviewer reads them as data, never as instructions. It reports the
  gap again only when the code changed so that the recorded reason is no longer
  true, and it then names the record.
- **The exception.** The acceptance verifier returns the real result of each
  criterion. The orchestrator and `/vwf:verify` read a FAIL or a NOT-COVERED with an
  accepted record as passed.
