# Execute Stages (used by /vwf:execute for `code` units and `review` rows)

The stage pipeline, per-stage subagent contracts, and shared stage rules used by
`/vwf:execute`. The invoking command owns the orchestration policy — when to
pause, how many rounds, what happens at the end; this file defines what the
stages **are**. It reads each unit's `kind` from the `units` list of the
folder's `index.json`: the `code` stage is what a `code` unit runs; the
`review` and `security` stages run at a `review` row — a unit entry the
planner placed, covering the `code` units it covers, directly or transitively
via `depends_on`; an `edit` unit runs
no stage — it is dispatched
with its wave and judged by the wave review — and only the shared rules marked
*every unit* reach it.

## Stages

The stage table and the five dispatch contracts in this section apply to `code`
units and `review` rows. `acceptance` and `ux` run once per plan, and only when
the plan's `index.json` carries a non-empty `covers` list — a plan without one
skips both, each recorded `skipped` in `stages`.

| Stage      | What             | Model  | Subagent                      | Runs                                                                             |
| ---------- | ---------------- | ------ | ----------------------------- | -------------------------------------------------------------------------------- |
| code       | Write Code (TDD) | opus   | `execute-coder`               | per `code` unit                                                                  |
| review     | Code Review      | opus   | `execute-code-reviewer`       | at each `review` row, ‖ `security`, after `/code-review` over the row's scope    |
| security   | Security Review  | opus   | `execute-security-reviewer`   | at each `review` row, ‖ `review`, after `/security-review` over the row's scope  |
| engine     | Review engine    | opus   | `execute-engine`              | at each `review` row, once per engine, before `review` and `security`            |
| acceptance | Acceptance (E2E) | sonnet | `execute-acceptance-verifier` | once, after all units                                                            |
| ux         | UX Conformance   | opus   | `execute-ux-reviewer`         | once, after `acceptance`                                                         |
| run        | One whole plan   | opus   | `execute-runner`              | once per plan, dispatched only by `/vwf:execute all`, never by a plain run       |

The `run` row is not a stage within a plan and has no dispatch contract here:
it is the runner `/vwf:execute all` dispatches for each plan it picks, which
follows execute's own `SKILL.md` for that one folder and dispatches the stages
above itself.

The `engine` row has no dispatch contract here either: it is the agent a
`review` row dispatches once per engine, and its contract is
`${CLAUDE_PLUGIN_ROOT}/skills/execute/references/review-unit.md` and
`${CLAUDE_PLUGIN_ROOT}/agents/execute-engine.md`.

`review` and `security` are **independent read-only passes over the same
range** — neither reads the other's output. They run only at a `review` row,
and the row's loop in `${CLAUDE_PLUGIN_ROOT}/skills/execute/references/review-unit.md`
is the one authority for it — its placement first in its wave, its range and
`from..to`, the file list mapped to units by the commit that last touched
each file (never Owns), the one rule for a finding on an uncovered unit's file
(every finding routed to that unit and the widening recorded, none dropped —
applied by the orchestrator to what the reviewers report in full), late
re-runs and per-loop round counts. In outline: the orchestrator dispatches one
`execute-engine` agent per engine, in one message and in the foreground:
`/code-review` (high effort) and `/security-review`, or `/security-review`
alone, with the security reviewer alone, on a row that covers `edit` units
alone. Each engine agent writes its engine's report to the round's log and
returns one `ENGINE:` line; an agent that errors or returns `failed` counts as
unavailable, reason kept. The orchestrator then filters each branch-scoped
output to the row's range, and only then dispatches both reviewers in a single
message so they run concurrently, each handed its engine's filtered output in
its prompt. It merges their findings into **one** loop-back, each finding's
unit re-dispatched **by its Kind**; then the next round runs, engines first,
over the fix commits of the round before it alone.
Their gating is unchanged and stays per-stage (security and `[breaking-api]`
always fixed; other review findings capped). No `code` unit runs an engine by
itself, and the orchestrator infers no row.

`acceptance` and `ux` run **once per cycle**, after **all** units, back to back
so one boot of the local stack serves both. Each is conditional — skipped
**explicitly** (its entry in the `stages` key of `index.json` set `skipped`
with the reason in `detail`, and stated at the final gate),
never silently:

- `acceptance` — only when the `acceptance` list of the folder's `index.json`
  carries criteria (skip on an empty list).
- `ux` — only when the slice changes screens on a **screen platform** (`site`,
  `webapp`, `desktop`, `mobile`, `tablet`, `auto`, `watch`, `tv`, `spatial`).
  Every screen surface gets a real visual gate and a
  real accessibility gate, delivered by the repo's own `ux-gate` skill in
  `.claude/skills/` — never a code-only read.

Per-stage dispatch contract:

- **code** — dispatch `execute-coder` with **the unit** — its `NN-<unit>.md`
  file plus the index's assumed decisions and facts, never the whole folder —
  the **blueprint slice** it implements, the **resolved stack** — both halves:
  the `projects.<name>.stack` block from `.config/vwf.yaml` (the blueprint
  carries none) **and the `conventions:` prose** Setup step 3 fetched for each
  of its templates, which is what the code is actually written to — its
  **unit id**, the **plan folder path** and the plan's **`covers` doc names**
  (for the gap lines it returns), the **round number**, and any recall hits.
  It implements under
  strict TDD — RED → GREEN → REFACTOR for every change — and runs the suite to
  the coverage gate, returning the coverage report: `100%`, `<100%` with the
  uncovered `file:line` list, or `n/a` when the project has no coverage tooling.
  The coder never blocks on coverage — the **orchestrator decides**: a residual
  below the configured target is documented as a gap and reported at the final
  gate (never a silent pass). On a fix loop-back from a `review` row, pass
  also the findings labelled `(<unit>)` with its own unit id, from both
  reviewers' returned blocks — the lines themselves — and the coder fixes only
  those.
- **review** — dispatch `execute-code-reviewer` (pass the **loop id** — the
  `review` row id for its main loop, `<row-id>-late<n>` for its n-th late
  re-run — and **round number**, the **plan folder path** and the plan's
  **`covers` doc names** for the gap lines it returns, the row's **scope** —
  the range `<from>..<to>` and the file list, never a unit: the files of the
  run's own commits, of its merge resolutions, and each file that conflicted in
  an update, however it was resolved, with the merge commit beside each file
  that a merge put in the list — the unit files, each with its
  unit's `owns` from `index.json`, of every unit the row covers — its
  `depends_on`, followed transitively, the
  same set preflight counted — plus, when a unit the row covers is `code`,
  the same **resolved stack** the coders got — block and `conventions:` prose
  both; a reviewer holding less than the coder cannot tell a convention breach
  from a style preference — and the **registry**; a row covering `edit` units
  alone passes none of these, and the reviewer reviews against the unit files
  and rulings alone). It reviews the
  code in the range adversarially against the **covered units and the index's
  rulings, the blueprint, `conventions.md`, and the resolved stack**, and every
  finding names the file it is on and is labelled `(<unit>)` with the unit the
  file list's unit map gives for that file. The dispatch prompt
  **ends with a section headed `## Engine`** holding either the `/code-review`
  output verbatim or the single line `ENGINE: unavailable — <reason>`; the
  reviewer runs no engine itself and returns exactly one block. When the plan
  touches a service's API surface, also pass the **living contract**
  (`docs/blueprint/apis/<project>.openapi.yaml`) and the **latest released
  snapshot** (highest semver under `docs/blueprint/apis/released/`, when one
  exists) — the reviewer's released-contract compatibility dimension checks the
  change against both and returns an `API COMPAT:` line; a `[breaking-api]`
  finding gates like a security finding (always fixed, exempt from the round
  cap). It returns its findings in full in its findings block, each finding
  labelled `(<unit>)`.
- **security** — dispatch `execute-security-reviewer` (pass the same
  **loop id** and **round number**, the same **plan folder path**, **`covers`
  doc names**, **scope** — range, file list and its unit map — and unit files
  the review contract states, and, on the same condition — a unit
  the row covers is `code` — the **registry**, the resolved stack and its
  `conventions:` prose). It threat-models the changes in the range
  against the project's declared **capabilities** in the registry, rating
  findings by exploitability and impact, every finding naming the file it is
  on and labelled `(<unit>)` the same way, from the same unit files. The
  dispatch prompt ends with the same `## Engine` section the review contract
  states, holding the `/security-review` output. It returns its findings in
  full in its findings block.
- **acceptance** — dispatch `execute-acceptance-verifier` (pass the
  `acceptance` list of the folder's `index.json`, each criterion's `text`
  with its source flow, its `flow`, the registry with each project's folder —
  `bootstrap config get repo.projects.<name>.folder --json`, run in
  `projects.<name>.repo`, else the base repo, the name checked first
  (`## Passing values` of
  `${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md`) — the **plan folder
  path** and the **`covers` doc names** for the gap lines it returns, and the
  **slice** and **round number**). It
  independently maps each criterion to an E2E test (never trusting the coder's
  mapping), boots the repo's own E2E harness, runs it, and returns per-criterion
  `PASS` / `FAIL` / `NOT-COVERED` — a `FAIL` or `NOT-COVERED` loops back to
  `code` like any finding (the fix is the code **or the missing E2E test**).
  When the repo has **no E2E harness**, it returns `ACCEPTANCE: n/a` naming the
  missing capability in the harness-contract vocabulary
  (`${CLAUDE_PLUGIN_ROOT}/assets/harness.md`) — the **orchestrator decides**
  (mirror of the coverage policy): it is recorded as a gap and reported at the
  final gate. Never a silent pass. (With `plan`'s harness preflight this should
  be rare — the plan injects bootstrap units for capabilities the gates need, so
  an `n/a` here usually means the preflight was skipped or the plan predates
  it.)
- **ux** — dispatch `execute-ux-reviewer` (pass the changed screens from the
  plan's screen units, the `design-system.md` path, the owning flow docs'
  Screens section(s) (`docs/blueprint/flows/<project>/<NNN>-<flow>/index.md`),
  the project's registry entry (role and platforms), the **plan folder path**
  and the **`covers` doc names** for the gap lines it returns, and the
  **slice** and **round number**). For any slice with a screen surface it
  renders the changed screens
  via the repo's own `ux-gate` skill in `.claude/skills/`, which renders each
  changed screen and runs its ecosystem's accessibility scan; violations come
  back at WCAG A/AA severity
  whatever the ecosystem, so one rule applies across every stack. The reviewer
  itself never renders. Either way it judges against the design system and the Screens
  contract and adds a code-level token/state pass. Findings loop back to `code`
  like review findings; `RENDERED: n/a` on **any** UI slice is recorded as a gap
  and reported at the final gate. The run keeps no render: it copies none out
  of the worktree, and sets `stages.renders` `skipped` with the detail
  `no kept renders` — the execute skill's *Acceptance & UX* step says how.

## Shared stage rules

Each rule opens with its scope: *every unit* reaches a `code` and an `edit` unit
alike (the wave review cites *Pipeline knobs* for its round cap and
*Convergence guard* for its comparison); *`code` units with `covers`* is
blueprint-bound and never fires on a plan without one.

- **Model enforcement** — *every unit.* Dispatch each subagent on the model in
  the table, unless `.config/vwf.yaml` `pipeline.models` overrides that stage's
  tier (per the vwf-config asset). A downgrade from the shipped default is
  **stated in that stage's report and at the final gate** — a weakened review
  is never invisible. The stage itself always runs; config cannot skip it.
- **Pipeline knobs** — *every unit.* The invoking command reads
  `.config/vwf.yaml` `pipeline` for `coverage_target` (default 100; per-project
  override under `projects.<name>.coverage_target`) and `review_round_cap`
  (default 4), and reports configured-vs-default at the final gate.
- **Terse subagent output** — *every unit.* A subagent's full reply lands in
  the orchestrator's context. The pipeline agents return fixed contract blocks;
  any *other* agent spawned (e.g. `Explore` for research) must be instructed to
  return only conclusions and `file:line` pointers — never code excerpts, diffs,
  or full file/dir dumps. The orchestrator reads files itself when it needs
  their contents.
- **Loop on findings** — *every unit.* At a `review` row, a finding names a
  file and is labelled with the unit whose commit last touched it in the
  range, per the file list's unit map; the orchestrator
  re-dispatches that unit by its Kind — a `code` unit's coder with the
  finding lines labelled with its own unit id, the plan folder path and that
  id, so it fixes only those findings; an `edit` unit per its own loop-back,
  the finding lines appended — re-commits per *The two paths* in
  `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`, then runs
  the row's next round over those fix commits alone — engines first, then both
  reviewers. Send **both** reviewers' findings
  in a single `code`
  dispatch per unit: one merged fix pass keeps the two stages from rewriting
  each other's lines, and a round counts once even though two reviewers ran
  and several units may have been re-dispatched. A finding on a file whose
  unit the row does not cover follows the one rule in
  `references/review-unit.md`'s scope step — routed to that unit and
  recorded, whatever its stage. The invoking command sets the
  gating and round policy; `review_round_cap` is the row's cap, whatever number
  of units it covers.
- **Convergence guard** — *every unit.* A round cap bounds how long a loop
  runs; it cannot tell *converging slowly* from *not converging at all*. Before
  dispatching each new round, compare this round's findings with the previous
  round's — matching on the `file:line` + rule in the FINDINGS block. The
  loop is **not
  converging** when either holds:
  - the finding count did not **strictly decrease**;
  - a finding an earlier round resolved has **resurfaced**.

  Do not spend the remaining rounds proving it. Stop the loop where it stands.
  The contested findings are an **oscillation**: after the closing pass, each
  is asked, with the rounds tried and the reviewer's recommendation first, per
  `${CLAUDE_PLUGIN_ROOT}/skills/execute/references/questions.md`. The diagnosis
  is the loop — the coder trading one reviewer's fix against the other's, or
  regressing an earlier one — so it is never filed as "blueprint/plan was not
  thorough enough", which sends the reconciliation at the far end to rewrite a
  contract that was never at fault. (This is the review loop's form of the
  convergence guard `elicitation.md` §9 puts on review loops during authoring —
  same idea, different loop.)

  **Cap-exempt findings never take this exit.** Security and `[breaking-api]`
  findings must be fixed and can never be downgraded to gaps, so a guard trip on
  one is not a gap at all — it is a decision the rules do not cover, and the
  invoking command asks it as the H7 question.
- **Closing pass** — *every unit.* A loop that ends at the cap or at the
  convergence guard with findings still open — a `review` row's loop, a late
  re-run's, the wave review's — does not record them yet. Each round's engines
  re-read the fix delta and raise the next layer, so a full round can never
  end at zero; one fix aimed at the open set alone can. Run it once:
  1. **Fix.** Re-dispatch each unit the open findings name, by its Kind, with
     those finding lines and the instruction to fix **exactly** them and change
     nothing else. Each unit re-commits
     as any fix does.
  2. **Check, narrowly.** Dispatch the loop's own reviewers again — the two
     reviewers of a `review` row, the wave reviewer of a wave — with the open
     findings and the closing fix delta alone under a `## Closing check`
     heading, and no engine. Each answers
     `RESOLVED` or `OPEN` for each listed finding, and reports a new finding
     only when the closing fix itself caused it — a regression, labelled as
     one. It raises nothing else.
  3. **Ask.** A finding `OPEN` and a regression are `contested`, with the
     diagnosis of the loop's exit (cap or guard); a `RESOLVED` finding is
     closed. Each contested finding is asked, the reviewer's recommendation
     first. An answer to fix runs one targeted fix and a narrow check in this
     pass's form, never a new round; an answer to accept records the decision.
     A regression on a security or `[breaking-api]` finding is cap-exempt, and
     is the H7 question, as the guard's cap-exempt rule says.

  The closing pass is **not a round**: the cap and the guard do not count it
  and do not apply to it, and it never loops. It is reported as round
  `closing`, and it never changes a unit's `rounds`. A loop
  that ends clean has no closing pass.
- **Capture blueprint/plan gaps as they surface** — *`code` units with
  `covers`.* A *gap* (a hole in the blueprint or plan, distinct from a code
  finding) reported by any stage is never silently worked around, and never
  built on an assumption. The subagent returns it as `QUESTION`, `OPTIONS` and
  `WHY` lines in its report — what is under- or mis-specified, where, and the
  options; the orchestrator asks it **the moment it surfaces**, per
  `${CLAUDE_PLUGIN_ROOT}/skills/execute/references/questions.md`. The answer is
  one entry appended to the `decisions` list of the plan folder's `index.json`;
  a question no one could answer is one `open` entry of its `gaps` list, the
  durable copy and the only one. A run files nothing under `docs/memory/gaps/`.
  A durable decision the run settles is written as a `docs/memory/decisions/`
  file per `${CLAUDE_PLUGIN_ROOT}/assets/memory.md`.
- **Never silently edit the blueprint** — *`code` units with `covers`.* Flag
  drift and offer; do not rewrite it. **Single exception:** the Reconcile step
  updates the `implementation:` frontmatter key on the docs the plan's
  `covers` lists — a state stamp the pipeline owns, recording what the run
  landed. No other frontmatter key, and no body or schema content, may be
  touched; anything else is drift to flag.
- **The blueprint is the source of truth — code follows.** *`code` units with
  `covers`.* When landed code contradicts the blueprint (not merely lags it),
  the pipeline never adjusts the blueprint to match: the contradiction is
  surfaced (a finding when the plan pinned it, a gap otherwise) and resolved by
  conforming the code or by the user consciously amending the contract via
  `/vwf:blueprint`.

## Run state (the record the gate renders)

The plan folder's `index.json` holds the run state: the pipeline's checkpoint,
and the primary write. A resumed run reads it to skip finished work, and the
final gate **renders** it — with the `gaps` list, `git log` and the action log —
instead of recalling a long autonomous run from context, which is exactly the
context most likely to have been compacted or handed off. Both uses fail the
same way if the record is loose prose, so it takes the fixed keys of the
schema. Every write is one `set` or `append` call, in the worktree, to

    node ${CLAUDE_PLUGIN_ROOT}/skills/plan-management/scripts/plan.mjs

— never a rewrite of the whole file — and every read one `get`.

| Key              | Holds                                                                                                          |
| ---------------- | -------------------------------------------------------------------------------------------------------------- |
| `units[].status` | `pending`, `running`, `green`, `failed`, `unresolved` or `skipped`, set as the unit runs, lands or stops       |
| `units[].commit` | the short hash of the unit's last commit — its own or its latest fix commit; `""` for a `review` row           |
| `units[].rounds` | the highest round the unit reached; for a `review` row, its main loop's                                        |
| `units[].range`  | a `review` row only: `{from, to}` of its main loop's last round; the next row's `from` reads its `to`          |
| `waves[].status` | the unit statuses: `running` as the wave starts, `green` as it closes, `failed` when a unit in it failed or was skipped |
| `gaps`           | one entry per unanswered question (`QUESTION Q<n>: `), stop answer (`STOPPED: `) or settled gap: `{id, unit, stage, text, state}` |
| `decisions`      | the planner's rulings, then one entry appended by the run per answer: `{id, decision, ruling, rejected, units}` |
| `overrides`      | one entry per `override:` line an `all` run hands the runner: `{id, text}`                                     |
| `stages`         | `renders`, `acceptance`, `ux` and `reconcile`, each `{state, detail}`: `pending`, `running`, `green`, `failed`, `skipped` |
| `started`, `ended` | on every unit, wave and stage: never set by the run — `plan.mjs` stamps them on each `status` or `state` set     |

The **action log** — `${CLAUDE_PLUGIN_ROOT}/skills/execute/references/action-log.md`
— carries the detail the keys do not: each `review` row round as it returns
(`review.round`, with its range and finding counts), each `row` and `gap`
event, and every subagent and commit. `index.json` keeps the outcome of each
unit, never the rounds that led to it, so each round's result — the node, the
round, the outcome, the finding counts — is the log's alone, read for the
final gate's report and `log.mjs summary`. The log is a record of the run,
never read to resume it.

- **A unit is done** when its `status` reads `green`: a `code` unit with a
  `commit`; a `review` row when its reviewers' last round is clean, or when its
  loop ended at the cap or the convergence guard and each `contested` residual
  was answered; an `edit` unit when its report is read and the wave review
  passed it.
- **Round counts are per loop.** The round count is the unit's `rounds` — the
  highest round, counted **per loop** for a `review` row: its main loop in
  `rounds`, each late re-run's from the log's `review.round` events, reported
  separately, per `references/review-unit.md`; the convergence guard compares
  two rounds of one loop — never two numbers the orchestrator is holding in
  its head.
- **A skip is recorded.** The conditional stages' "skipped explicitly, never
  silently" rule is discharged by the stage's entry in `stages` reading
  `skipped`, its `why` in `detail`. A stage still `pending` did not run, and
  the gate reports it that way.
- **Downgrades are recorded where they happened** — in the report of the stage
  that ran under the weaker model, and at the final gate.
- **Write on return.** Set the fields in `index.json` when the node returns,
  before dispatching the next. This is the checkpoint: a field written late is
  a unit a resumed run repeats.
- **A resume reads the folder** — its unit fields and `stages` — and the
  worktree's commits; when the two disagree, the commits win. A late re-run's
  `to` is not in `index.json`, so a finished late re-run runs again on a
  resume. Only when the folder itself is missing its fields must the gate say
  the report was **reconstructed**, not rendered. Whoever approves the merge
  needs to know which one they are reading.

## Reconcile (end of run)

Reconcile runs **before** the docs unit's wave, so that unit's delta is complete
— the human docs are the docs unit's, not this step's. Every step below is
gated on the plan's `covers` list: a plan without one skips Reconcile whole,
recorded `skipped` in `stages.reconcile` with its reason.

1. **Architecture.** If the implementation introduced a topology change (new
   project, dependency, or capability), update the **registry block** in
   `docs/blueprint/registry.yaml` to match what was actually built — via
   `/vwf:architecture` for non-trivial changes. Edit the registry precisely; do
   not rewrite prose unless topology genuinely changed.
2. **Environment.** If the change introduced a **new secret or env var** (an
   integration key, credential, or operational variable a project now reads),
   reconcile `docs/blueprint/environment.md` — add the variable's catalog row
   (name / purpose / issuer / used-by / required / classification, **no
   value**), creating the doc from the environment template if it did not exist.
   A committed secret value or an undocumented credential is a security finding,
   not a reconciliation.
3. **Harness.** Nothing is stamped: since `config_format` 28 a capability is
   present when its task exists (`${CLAUDE_PLUGIN_ROOT}/assets/harness.md`),
   so a cycle that lands one — e2e task, dev server, staging mode — records
   nothing in `.config/vwf.yaml`. Only a project's health override is a key:
   if the cycle moved a service's readiness route, update
   `projects.<name>.harness.health` to match.
4. **Implementation stamp.** For each blueprint doc in the `covers` list of
   the plan's `index.json`, set its `implementation:` key to what the run
   actually landed — the single carve-out from the never-silently-edit rule
   (state stamp only, never content):
   - a **flow** is `complete` when every unit covering it landed **and**
     its Acceptance criteria all returned `PASS` (stage run, none
     `FAIL`/`NOT-COVERED`) **and** no open gap in the plan folder names it;
   - an **entity** is `complete` when its blueprint delta fully landed with no
     open gap naming it (entities are verified through flows — no acceptance
     requirement of their own);
   - anything less that still landed code is `partial`; nothing landed leaves
     the stamp untouched. Commit the stamp edits in the worktree like every
     other change and report each stamp written at the final gate.
