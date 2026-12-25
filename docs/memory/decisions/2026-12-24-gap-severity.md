DECISION 2026-12-24 ★5 | plugin:vwf | each gap of a plan review has a category
and a loop repeats until only small gaps are left → no round cap; the user can
accept a gap, with a record in `docs/memory/gaps/` | alt a round cap rejected:
it ends a loop with a large gap still open

**Date** 2026-12-24 · **Branch** `all-2026-12-25-1944` · **Plan**
`docs/plans/2026-12-24-gap-severity`, plan 1 of 4

## Why

A review loop stopped at a fixed number of rounds, also with a large gap open.
Every open gap, also a gap about wording, stopped the next plan. Nothing
recorded that the user had decided to live with a gap, so a later review
reported it again, and a folder could be archived with gaps that nobody had
decided on.

The rules are in one text, `plugins/vwf/assets/gap-severity.md`.

## What this reverses

- **The round caps**: two rounds for the wave review, four for the other
  reviews, and the closing pass after them.
- **Any open gap of a landed plan stops the next plan** (interview item 2b).
  Now only a critical, high or medium gap does.
- **A run writes no record in `docs/memory/gaps/`.** Now it writes one for an
  accepted gap.
- **An accepted finding leaves only a `decisions` entry**
  (`2026-11-08-execute-asks-the-user.md`). Now it is also a gap with the state
  `accepted`.

## Rulings

- **D1 — four categories.** critical: data loss, a security hole, or the plan
  does not reach its goal. high: wrong behaviour in normal use, or a ruling
  that is not obeyed. medium: wrong behaviour in an edge case, or a document
  that misleads. small: only wording, names or style. When two fit, the higher
  one holds. A blocking gap is an open gap that is critical, high or medium.
  Rejected: `low` of the security reviewer, since the user named small.
- **D2 — the end of a loop.** Rounds continue until the last round leaves no
  blocking gap, and no security or breaking-API gap of any category. Rejected:
  a round cap.
- **D3 — a loop that does not converge.** A round is stalled when its number
  of blocking gaps does not go down, or when a resolved gap is back. The next
  fix is then a fresh agent with no text of an earlier attempt. After three
  such attempts the run asks about each gap that still blocks: fix it in a
  direction, or accept it. The user: try it a few times before asking, and
  make sure that the attempts are fresh without stale context. Rejected: ask
  at the first stalled round; never stop.
- **D4 — security and breaking-API gaps** are always fixed, a small one too.
  Only the user accepts one, and only as the answer of D3; the `accept` verb
  and the archive refuse it. Rejected: the same rule as for other gaps.
- **D5 — small gaps** are fixed only beside a blocking one. One that is left
  is an open entry of the folder's `gaps`, and never a question during a run.
  Rejected: fix every small gap; drop them from the record.
- **D6 — the rulings review** has no cap. The planner asks about each blocking
  gap and settles each small one itself, in `decisions`. After three rounds in
  a row with no reduction it asks once: continue, or accept. Rejected: ask
  about each small gap; leave small gaps open for the run.
- **D7 — a new plan** is stopped only by a blocking gap of a landed plan. A
  plan that takes the gaps of a folder takes every open one. Rejected: every
  open gap; none.
- **D8 — accepting** sets the state `accepted`, ends the text with the user's
  reason, and writes `docs/memory/gaps/<date>-<slug>-accepted.md`. An accepted
  gap blocks nothing and is not counted. Rejected: a closed gap plus a
  `decisions` entry only; a record in `docs/memory/decisions/`.
- **D9 — the archive** asks about each open gap, the highest category first:
  accept it, or fix it in a new plan. The folder moves only when no gap is
  open, and `--force` does not skip this. Rejected: one yes for all gaps; an
  archive with open gaps.
- **D10 — the landing** asks nothing. An open critical or high gap stops it,
  and an open `QUESTION` or `STOPPED` entry, save that of an update conflict.
  Any other medium or small gap lands, and the folder stays live. A blueprint
  stamp is held back by a blocking gap, not by a small one. Rejected: ask at
  the landing.
- **D11 — the counts** of the four categories are in the row of
  `docs/plans/index.json`, all four or none. Rejected: count the gaps of each
  folder at each read.
- **D12 — an entry with no category** reads as medium, so older folders stay
  valid; `plan.mjs append` refuses a new one. Rejected: a new format number
  with a migration.
- **D13 — `pipeline.review_round_cap` is retired.** The key is ignored where a
  repo still has it, with no migration. Rejected: keep it as an upper limit.
- **D14 — an entry that is not a finding** gets its category from the
  orchestrator, with floors, for example medium for a question with no answer
  and for a missing harness, high for an acceptance FAIL. Rejected: one fixed
  category for all.
- **D15 — a gap accepted before** is not reported again, unless the code
  changed so that the reason is no longer true. The acceptance verifier still
  returns the real result. Rejected: reviewers do not know about accepted
  gaps.
- **D20 — a later round** gets the open findings of the round before, and
  answers RESOLVED or OPEN for each. A fix that changed no file is a stalled
  round. Rejected: a narrow closing check at the end only.
- **D21 — a finding on a file that no unit committed** is asked at once when
  it blocks, or is security or breaking-API of any category; any other small
  one is an open entry. Rejected: record it with no fix.
- **D22 — an accepted criterion counts as passed**, for the stage, the
  implementation stamp and `/vwf:verify`, and is named as accepted. The user:
  an acceptance counts as a pass. `accept` sets a stamp that only the accepted
  gap held back. Rejected: the flow stays partial until the criterion passes.
- **D23 — the accepted record of a run** rides the next commit that the
  orchestrator makes on the run branch. Rejected: only the memory step of
  Reconcile, which runs for code units alone.
- **D24 — `accept` works on a landed folder**: one whose `index.json` on the
  integration branch has at least one green unit. It refuses a folder that did
  not land, an archived one, and one whose gaps a later plan took. Rejected:
  edit the copy in the worktree of the run.
- **D25 — an archive of a folder that did not land** refuses while a worktree
  of its run exists. With none, it asks one question: close all open gaps
  because the plan did not land, or stop. For a branch that a person merged by
  hand, it first sets the row `COMPLETE` with the counts. Rejected: let
  `gaps_of` take the gaps of a plan that did not land.
- **D26 — the skills that look for open work** skip a record whose name ends
  in `-accepted`: it is a settled decision. Rejected: the rule in `memory.md`
  alone.
- **D27 — backlog item B110 is finished**: the loop ends by a rule. Rejected:
  record it as a piece.
- **D28 — the documents wait.** The last of the four plans corrects them for
  all four, from `docs-owed.md` in the plan folder. No release until that plan
  lands. This suspends the rule of `CLAUDE.md` that docs ship with the change.
  Rejected: each plan corrects its own documents.

## Supersedes

- In
  [`2026-11-08-execute-asks-the-user`](./2026-11-08-execute-asks-the-user.md):
  D9, the contested findings and oscillations with one targeted fix; D12, B110
  stays open; and of D8, that the answer to H7 authorises one action only.
- In [`2026-09-17-review-rows`](./2026-09-17-review-rows.md): of the findings
  loop, the round cap, the guard that ends the loop and the `contested` exit.
- In [`2026-09-16-one-executor`](./2026-09-16-one-executor.md): of the wave
  review, the two-round cap, the guard and the `contested` residue.
