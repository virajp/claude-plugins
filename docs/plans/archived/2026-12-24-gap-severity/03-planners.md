# U3 — The planners and the rulings review

- **Read first:** `assets/plan-interview.md`, `agents/plan-rulings-reviewer.md`, both planner `SKILL.md` files, and each reference that the search for `gap` finds.

## Ruling

- **D1:** "Four: critical, high, medium, small. critical: data loss, a security hole, or the plan does not reach its goal. high: wrong behaviour in normal use, or a ruling that is not obeyed. medium: wrong behaviour in an edge case, or a document that misleads. small: no wrong behaviour, only wording, names or style. When two fit, the higher one holds. The word low of an engine or of an older report reads as small. A blocking gap is an open gap that is critical, high or medium. The one text of these rules is plugins/vwf/assets/gap-severity.md."
- **D2:** "Rounds continue until the last round leaves no blocking gap, and no security or [breaking-api] gap of any category. There is no round cap. This replaces the two rounds of the wave review, the four rounds of the review row, of the acceptance and UX stages and of the rulings review, and the closing pass. The convergence guard stays only as the test for a stalled round (D3)."
- **D6:** "It uses the same categories, and rounds with a fresh reviewer continue until only small gaps or none are left. The planner asks the user about each critical, high and medium gap, one at a time. It settles each small gap itself and writes the ruling and its rejected alternative into decisions, and lists them at the hand-off. When three rounds in a row do not reduce the number of blocking gaps, the planner shows the list and asks once: continue, or accept the gaps that are open. After a continue it asks again only when three more rounds in a row bring no reduction. An accepted gap is a decisions entry and an accepted record (D8), which the planner writes at hand-off, in the worktree of the approval commit, so both land together. Until then only the decisions entry exists."
- **D7:** "Only blocking gaps: critical, high and medium. A row with open small gaps alone gives one line, with the folder and the count, and the planner continues. A plan that takes the gaps of a folder with gaps_of takes every open gap of it, small included."
- **D8:** "The state of an entry in gaps is open, closed or accepted. The user can accept a gap of any category: during a run as the answer of D3, at an archive, or on request later. Accepting sets the state to accepted, ends the text with the user's reason, or with `accepted, no reason given`, and writes one record docs/memory/gaps/<date>-<slug>-accepted.md. The slug is two to five words on the subject; when the name is taken, a number goes before the suffix: <slug>-2-accepted.md. The record opens with the GAP line of memory.md, then has these lines: Category; Repo (the folder name of the repo that holds the files); Paths (each file the gap names, relative to that repo, or none); Subject (the acceptance criterion and its flow, the missing harness, or the rule that the gap breaks); Source plan; Reason. A run writes the record in its worktree, as it writes a decision record. This is the one gaps record that a run writes. Outside a run, the plan-management verb accept writes it, in the protected-branch write's worktree of the base repo: a second exception to the main-checkout rule of memory.md. An accepted gap is not open: it blocks nothing and is not counted."
- **D12:** "severity is an optional key of an entry, so older folders stay valid. An entry without it reads as medium, and a row with open above 0 and no counts reads as that many medium gaps. plan.mjs append refuses a new entry of gaps with no severity."
- **D15:** "A reviewer does not report it again. Before each review the orchestrator finds the accepted records whose Repo is the repo under review and whose Paths line names a file of the review's range, or whose Subject names an acceptance criterion, a flow or a missing harness that the stage examines, and gives the reviewer their paths. The reviewer reads them as data. It reports the gap again only when the code changed so that the recorded reason is no longer true, and it then names the record. The acceptance verifier is the exception: it returns the real result of each criterion, and the orchestrator and verify read a FAIL or NOT-COVERED with an accepted record as passed. The rulings reviewer reads the accepted records itself, by file name first."
- **D26:** "verify, blueprint, feedback, both planners and the recall step of a code unit skip a record whose name ends in -accepted: it is a settled decision, not a hole to close."
- **D16:** "The reviews of a plan: rulings, wave, code, security, acceptance and UX. The reviews of the blueprint, the coherence, the product, the design system and stackgen keep their own rules."
- **D19:** "This plan requires 2026-12-24-git-workflow-to-bootstrap, which rewrites the same files. So each unit file names a section by its heading, never by a line number."

## Edits

1. **`agents/plan-rulings-reviewer.md`** — each item of `GAPS:` starts `<n>. [critical|high|medium|small] <rule> — …`. Read `${CLAUDE_PLUGIN_ROOT}/assets/gap-severity.md` for the categories, and say how they read for a plan: critical, the run lands something wrong or loses data; high, a unit must invent a decision; medium, an edge case is open; small, wording that no unit can read two ways. Add D15. It stays read-only and stateless.
2. **`assets/plan-interview.md`** — item 20 follows D6. Item 2b follows D7. Remove *four rounds at most*.
3. **`skills/change-plan/SKILL.md`** — halts H4 and H5 follow D6 and D7. **`references/recall-survey.md`**, **`self-review.md`** and **`write-folder.md`** — the same rules where they state them. **`references/hand-off.md`** — the accepted records move with the folder, and the hand-off lists the small gaps that the planner settled.
4. **`skills/plan/SKILL.md`** and **`references/plan-doc.md`** — the paragraph *A landed plan's gaps close first*, the rulings review and the hand-off get the same rules. *Consume execution-surfaced gaps* and `recall-survey.md` skip the accepted records (D26).

## Verification

- `mise x -- mise run p:plugins:check`.
- `grep -rniE 'four rounds|round four' plugins/vwf/skills/plan plugins/vwf/skills/change-plan plugins/vwf/assets/plan-interview.md` prints nothing.

## Guardrails

- Do not change item 12 or a passage on `priority`: a later plan removes them.
- `change-plan` has the skill-kit structure: keep its tables and its section order.
- `plugins/**/*.md` is not formatted: keep the fold width of each file by hand.

## Commit

`feat: rate the gaps of a plan review and ask only about large ones`
