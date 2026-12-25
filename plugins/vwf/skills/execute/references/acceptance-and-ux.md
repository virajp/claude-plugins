# Acceptance & UX (once, after all unit waves)

`execute-stages.md` below means `${CLAUDE_PLUGIN_ROOT}/assets/execute-stages.md`.

With `covers`, run the `acceptance` and `ux` stages back to back, when every unit wave is
done (or skipped per the gap rules). Their contracts are in `execute-stages.md`.

Skip each per its condition, with its `stages` entry set `skipped` and its `why`, never
silent:

- `acceptance` when the folder's `acceptance` list is `[]`: no flow touched.
- `ux` when the plan changes no screens in a UI project.

On anything short of a clean pass, follow the stage policy below. It holds the
loop-to-`code` rule, the `n/a` cases, and the spec-gap routing. Two rules hold whatever it
says:

- A residual is **never silently dropped**.
- Infrastructure is **never scaffolded beyond the plan's own units**.

Every loop-back here lands after the last `review` row. Each fix re-runs the row covering its
unit over the fix delta before the stages re-verify — *Late loop-backs re-run the last row* in
[review-unit.md](review-unit.md).

The rule for a plan without `covers` is in [waves.md](waves.md).

## Recording the stages

Record both stages in `stages` with `plan.mjs set`, each followed by its `row` event:

- `stages.<stage>.state` `running` as each starts.
- `green` or `failed` as each execution returns, with its result as `detail`.
- `skipped` with its `why` when the condition did not hold.

A resumed run reads `stages` to know whether they already passed, and runs a stage that reads
`green` or `skipped` no more. The report states each skip from its `detail`, not from
recollection.

## The renders stage

A run keeps no render. The ux reviewer still renders and judges each screen during the stage, and
the run copies none of it out of the worktree. After the stages, set `stages.renders` `skipped`
with the detail `no kept renders`, and log the same as its `row` event.

## The stage policy

Read this when the `acceptance` or `ux` stage returns anything other than a clean pass. A run whose both
stages pass first time, or whose skip conditions held, never needs it. The stage contracts themselves are
in `execute-stages.md`. The criteria come from the `acceptance` list of the folder's `index.json`.

Every write below is one call in the worktree to
`node ${CLAUDE_PLUGIN_ROOT}/skills/plan-management/scripts/plan.mjs`:
`set <folder>/index.json stages.<stage>.state <state>` and
`set <folder>/index.json stages.<stage>.detail '<one line>'` for the stage's result,
`append <folder>/index.json gaps --json '<entry>'` for a gap. Follow each `set` of a stage with one
`log.mjs event row`, `{"stage", "status"}` plus its `detail`. Follow each `append` with one
`log.mjs event gap` with its `source` `acceptance` or `ux`, per [the plan files](plan-files.md).

- **Each stage's result** goes to `stages.acceptance` and `stages.ux`, each set `running` as it starts.
  `plan.mjs` stamps its times, per [the plan files](plan-files.md). The final state is one of these:
  - `green` on a clean pass, or once the loop below ended and each question of it has its answer. An
    accepted gap counts as a pass, and `detail` names it. An open small gap does not hold the stage back.
  - `failed` with the residuals counted in `detail`.
  - `skipped` with its reason in `detail` when its skip condition held.

  A resume skips a stage that already reads `green` or `skipped`.
- **Acceptance `FAIL` / `NOT-COVERED`, and ux findings → loop to `code`** for the unit that owns the flow or
  screen. Dispatch `execute-coder` with the **finding lines** the stage returned; the fix is the code, the
  missing E2E test, or the style or state correction. Re-commit, and re-verify the affected stage. The loop is
  *The review loop* and *A stalled loop* of `${CLAUDE_PLUGIN_ROOT}/assets/gap-severity.md`, one loop per stage.
  - A `FAIL` is `high` and a `NOT-COVERED` is `medium`. A ux finding has the category that the reviewer gave,
    at least `high` when it breaks WCAG A.
  - A criterion that now returns `PASS` is resolved. One that returned `PASS` and fails again is back.
  - A finding on a flow or screen that no unit owns follows *A finding that maps to no unit* in
    [review-unit.md](review-unit.md), its question owned by the stage.
  - Each dispatch is a new coder. On a fresh attempt its prompt holds nothing of an earlier attempt, and its
    `description` starts with `U<n>-a<k>`, as in [edit-unit.md](edit-unit.md).
  - Ask about each gap that still blocks after the third fresh attempt, per [questions.md](questions.md). A
    residual is never silently dropped.
- **An accepted record**. Before each stage, run *The accepted records* in [waves.md](waves.md). Give the ux
  reviewer the paths. The acceptance verifier gets none and returns the real result: read a `FAIL` or a
  `NOT-COVERED` that has an accepted record as passed, append no gap for it, and name it in the final report. An
  accepted record of a missing harness counts so for each criterion that the harness runs, and the stage then
  records no new gap for that harness.
- **Acceptance `n/a — no harness`**, or **ux `RENDERED: n/a` on a web slice** → record it as an open
  `medium` gap, and proceed. No loop counts it, and the run does not ask about it. The gap names what harness
  or capture is missing, in the harness-contract vocabulary. Never scaffold infrastructure beyond the plan's
  own units.
- **Untestable criteria / unpinned states** — the verifier's and reviewer's `QUESTION` lines, and old `SPEC/PLAN GAPS`
  or `SPEC GAPS` lines → questions, per [questions.md](questions.md). The owner is the unit that owns the flow or
  screen, or the stage, `acceptance` or `ux`, when none does. Each answer continues that stage.
- **A gap** from either stage is one `gaps` entry: `{id, unit, stage, text, state: "open", severity}`, the
  next `G<n>`. Its `stage` is `acceptance` or `ux`. Its `unit` is the unit that owns the flow or screen, or
  `""` when none does.
