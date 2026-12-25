---
name: execute
description: >-
  Runs an approved plan folder to completion in a dedicated worktree and a
  fresh context, and lands it per the plan's recorded consent. Use as
  /vwf:execute <plan-folder>, next or all, once /vwf:plan or /vwf:change-plan
  has approved a folder in docs/plans/. Not for writing a plan (use plan or
  change-plan).
argument-hint: "<plan-folder, its index.json, next, or all> [--parent <session id>]"
model: opus

user-invocable: true
disable-model-invocation: false
metadata:
  archetype: workflow
  depends-on: [plan-management, backlog, docs-sync, handoff, code-review, security-review]
---

# execute

Implement an approved plan to completion. The plan folder is the
contract, and its `index.json` is the input. `/vwf:plan` or `/vwf:change-plan`
wrote every consent, unit scope and gate line there. The prose is beside them in
`index.md`, and the rulings are in the unit files. Read them; never re-ask them.

**The argument** is `$ARGUMENTS`. A folder can have `--parent <session id>` after it:
the session that runs `/vwf:execute all` started this one, or a person resumes a
plan of its run. Read [sessions.md](references/sessions.md) then, before any other
step.

The orchestrator decides, reviews and verifies, and never reads unit work
inline. Every edit is a subagent's — this session's context stays the size of
the reports. Each unit's `kind` is the switch:

| `kind`   | What runs                                                                                                                                                                                                                                                                                                      |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `code`   | Passes code under TDD to the coverage gate and its commit. Implemented by `execute-coder`.                                                                                                                                                                                                                     |
| `edit`   | Dispatched with the other `edit` units of its wave, by the unit agents, and judged by the wave review.                                                                                                                                                                                                         |
| `review` | The planner placed it, by default once after the last code unit. Runs the two review engines, each in its own `execute-engine` agent, and two reviewers over the branch delta since the previous review row, the security half alone when it covers `edit` units alone. Findings loop back to the owning units before it counts as done. Each later round covers the previous round's fixes alone. |

Acceptance and UX conformance run once after all units when the plan has
`covers`. You own the orchestration, and dispatch the six stage subagents. These are
`execute-coder` for `code` units, `execute-engine` at `review` rows, once per
engine, `execute-code-reviewer` and `execute-security-reviewer` at `review`
rows, and `execute-acceptance-verifier` and `execute-ux-reviewer` once per
plan. You also dispatch the unit agents for `edit` units, and the wave
reviewer for every wave.

There are no per-stage human gates. Decisions come from
[the run rules](references/rules.md). The run stops only at a runtime
stop: a Pause Condition, or the final report when something stands in the way
of the landing. Each stop is reported with its resume command, save a refused
push of the completion write, per [land.md](references/land.md).

**A run asks only what the plan missed**. The planner asked every question it
could, and recorded each answer in the folder. Where the folder is silent and the
rules do not decide, the run asks the user, per
[questions.md](references/questions.md), and records the answer in the folder.
It never re-asks a ruling the folder holds, and never takes an assumption. With a
live parent, the parent asks the user, save what needs the user's own word in this
session, such as the landing of a plan whose `consent.merge` is `false`. The
session question below stays as it is.

Run in a fresh context: a fresh session, or a session that `all` starts. The
skill cannot check that. When the person typed `/vwf:execute`, the launch line
said it, and this skill trusts it.

Adopt the **Delivery driver** persona. Keep moving, and decide from the rules. Ask
where the plan is silent, and never assume. Isolate all work in one worktree. Land
only what the plan's `consent` already authorised.

## First, on every run

**The session question**. Ask it when the model invoked this skill itself,
through the `Skill` tool, with no `--parent`. Do not ask it on a command the person
typed, or on a call with `--parent`: that answers it with *continue here*. Ask it
before the format test and before anything else: run in a **new session**, or
**continue in this session**? Say why in one line: the run needs the whole
context window, and this session has already used part of it.

- **New session** → start a fresh session with the host's tool for that, where
  the host has one, its prompt the same `/vwf:execute <argument>` line. Where it
  has none, print that line for the person to run in a fresh session. Then stop:
  claim nothing, cut no worktree, start no log.
- **Continue in this session** → run here, from the format test on.

**The format test**. Whatever the argument is — a folder, `next` or `all` — look
at the base repo's local checkout before any other step. For a folder and
`next`, `start.mjs` runs it as its first step ([claim.md](references/claim.md))
and returns `refused` with the migration message below; under `all`, the parent
applies it itself before its first start. The session question above stays
first, and stays the model's.

- The repo is in the **old format** whenever `docs/plans/index.md` exists, with
  or without `docs/plans/index.json` (a migration stopped half way).
- A named folder is in the old format when it holds an `index.md` and no
  `index.json`.

On the old format, stop before any change: claim nothing, cut no worktree, start
no log, write nothing. Print the migration message:

> This repo uses the old plan format. Migrate it with
> `https://github.com/virajp/claude-plugins/blob/main/docs/plans/migrate.md`
> — in a local clone of `virajp/claude-plugins`, paste "Read
> `<local path>/docs/plans/migrate.md` and follow it in this repo." — then
> run the same command again.

After the migration the same command runs on the new format. A repo with neither
file has no plan: `next` and `all` report no runnable plan, and a named folder
halts as [folder.md](workflows/folder.md) says.

## Invoke

| Form                            | Workflow                       | Loads     |
| ------------------------------- | ------------------------------ | --------- |
| `<plan-folder>`, its index.json | [folder.md](workflows/folder.md) | always    |
| `next`                          | [next.md](workflows/next.md), then folder.md | sometimes |
| `all`                           | [all.md](workflows/all.md)     | sometimes |
| `<plan-folder> --parent <session id>` | [sessions.md](references/sessions.md), then folder.md | sometimes |

## Routing

| Doing                                               | Read                                             | Loads     |
| --------------------------------------------------- | ------------------------------------------------ | --------- |
| Reading or writing the folder                       | [plan-files.md](references/plan-files.md)        | always    |
| Deciding anything during the run                    | [rules.md](references/rules.md)                  | always    |
| Each call to `log.mjs`, read once at Resolve        | [action-log.md](references/action-log.md)        | always    |
| Resolve, for `validate` and the release levels; Setup steps 2 and 3 with a `code` unit | [preflight.md](references/preflight.md) | always |
| A wave holds a `code` unit                          | [code-unit.md](references/code-unit.md)          | sometimes |
| A wave holds an `edit` unit, and every wave's review | [edit-unit.md](references/edit-unit.md)         | always    |
| A wave holds a `review` row                         | [review-unit.md](references/review-unit.md)      | sometimes |
| A wave closed and another is left; a resume; the landing | [update.md](references/update.md) | sometimes |
| On failure, and on a resume                         | [blocking.md](references/blocking.md)            | sometimes |
| A Pause Condition holds                             | [pause.md](references/pause.md)                  | sometimes |
| The argument is `all` or holds `--parent`; a message of another session; the landing lock | [sessions.md](references/sessions.md) | sometimes |
| A unit returns a question, or H7, H8 or a failed Verification holds | [questions.md](references/questions.md) | sometimes |

Read each `sometimes` file where it applies, and never upfront.

## State

| File                                                                                                                  | Access                       | Owner                         |
| --------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------------------------- |
| Plan: `docs/plans/<date>-<HHMM>-<slice>/` (target repo), `docs/plans/<date>-<name>/` (base): `index.json`, `index.md`, unit files | read; written through `plan.mjs` | the planner; this run for run facts |
| Plan index: `docs/plans/index.json` (base repo), its `plans` list                                                     | read; written through its verbs | `plan-management`             |
| Plan template: `${CLAUDE_PLUGIN_ROOT}/assets/templates/plan-folder.md`                                                | read                         | vwf                           |
| Membership: `${CLAUDE_PLUGIN_ROOT}/assets/membership.md`                                                              | read                         | vwf                           |
| Backlog: a project on the base repo's forge, never a path                                                             | marked done or partial through its verbs | `/vwf:backlog`    |
| `<folder>/engine/<loop-id>-<round>.log`, each engine's output | written at a `review` row; committed with the folder | this skill |
| `<log root>/active/<session id>`, the session's run marker | written by `log.mjs`; deleted by `log.mjs` and the `SessionEnd` hook | this skill and its hooks |
| `~/Library/Caches/vwf/<repo>/<folder basename>.jsonl`, the action log                                                 | append only                  | this skill and its hooks      |
| `~/Library/Caches/vwf/<repo>/all.json`, the run file of `all`                                                         | read; written through `all.mjs` | the parent of `all`        |
| `~/Library/Caches/vwf/<repo>/landing.lock`, the landing lock                                                         | taken and released through `all.mjs` and `start.mjs` | the run that holds it |
| The release levels in `.config/bootstrap/releases.toml`, through `bootstrap config` only                              | raised on a merged landing   | this skill; the release step clears |
| `docs/memory/decisions/`, `docs/memory/problems/`, `docs/memory/gaps/`                                                | read; decisions and the records of accepted gaps written | the memory rule               |
| `.config/vwf.yaml`                                                                                                    | read                         | the repo                      |
| Registry: `docs/blueprint/registry.yaml` — *cycle plans only*                                                         | read; updated at Reconcile   | the blueprint                 |
| Flow (slice): `docs/blueprint/flows/<project>/<NNN>-<flow>/index.md` — *cycle plans only*                             | read                         | the blueprint                 |
| Entity: `docs/blueprint/entities/<entity>/` (`index.md` + schema) — *cycle plans only*                                | read                         | the blueprint                 |
| API contract: `docs/blueprint/apis/<project>.openapi.yaml` — *cycle plans only*                                       | read                         | the blueprint                 |
| Released APIs: `docs/blueprint/apis/released/` — *cycle plans only*                                                   | read                         | the blueprint                 |
| Conventions: `docs/blueprint/conventions.md` — *cycle plans only*                                                     | read                         | the blueprint                 |
| Environment: `docs/blueprint/environment.md` — *cycle plans only*                                                     | read; updated at Reconcile   | the blueprint                 |
| The `implementation:` stamp of each `covers` doc — *cycle plans only*                                                 | written at Reconcile         | this skill                    |

Read the *cycle plans only* rows on a plan with `covers`, and never otherwise.

## Phases

| Phase                                     | Gate                                       | File                                                       | Loads     |
| ----------------------------------------- | ------------------------------------------ | ---------------------------------------------------------- | --------- |
| Session question                          | user, only when the model invoked it       | [SKILL.md](SKILL.md)                                       | always    |
| Parent: start the sessions, ask, report   | user, at a question, only under `all`      | [all.md](workflows/all.md)                                 | sometimes |
| Resolve: read the folder, refuse early    | auto                                       | [folder.md](workflows/folder.md)                           | always    |
| Start: one script, checks and claim       | auto                                       | [claim.md](references/claim.md)                            | always    |
| Format check, recall, setup               | auto                                       | [setup.md](references/setup.md)                            | always    |
| Waves                                     | auto                                       | [waves.md](references/waves.md)                            | always    |
| Questions                                 | user, when the plan is silent              | [questions.md](references/questions.md)                    | sometimes |
| Acceptance and UX, with `covers`          | auto                                       | [acceptance-and-ux.md](references/acceptance-and-ux.md)    | sometimes |
| Reconcile and the fixed final waves       | auto                                       | [reconcile.md](references/reconcile.md)                    | always    |
| The final report                          | auto                                       | [final-report.md](references/final-report.md)              | always    |
| Land                                      | auto, by the recorded `consent`            | [land.md](references/land.md)                              | always    |
| After landing                             | auto, on a green landing                   | [after-landing.md](references/after-landing.md)            | always    |

## Halt and pause

These are the only stops before the final report. Refusals at Resolve come
first, and stop before the claim: [folder.md](workflows/folder.md). The steps of
a pause are [pause.md](references/pause.md).

| ID | Condition                                                                                                                                                                                                 | Action                                                     |
| -- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| H1 | No approved plan, or a plan with `covers` and a missing blueprint for a needed slice                                                                                                                      | Hard halt                                                  |
| H2 | The test, coverage or build harness cannot run at all (TDD cannot be verified) when a `code` unit is planned                                                                                              | Hard halt                                                  |
| H3 | A git or merge conflict that cannot be safely resolved. Three are not this halt: one of an update, per [update.md](references/update.md); one of the claim on the plan index, which is made again, per [claim.md](references/claim.md); and one of a landing in the main checkout, which is aborted there and landed again, and stops the run at the third time, per [land.md](references/land.md) | Hard halt                                                  |
| H4 | A stage subagent errors twice in a row (after one re-dispatch) on the same unit. A reviewer that returned without its `REVIEW:` / `SECURITY:` block counts as an error                                    | Commit each green unit, record the unit blocked, pause     |
| H5 | Resource caps: context > 65%, 5-hour > 90%, or 7-day > 80%, delivered by an external hook                                                                                                                 | Pause per [pause.md](references/pause.md)                  |
| H7 | A security or `[breaking-api]` gap of any category is still open after three fresh attempts of its loop                                                                                                   | Ask, per [questions.md](references/questions.md)           |
| H8 | Uncovered decision: irreversible or outward-facing and not covered by the rules or the folder; an ambiguous wave order the written order cannot settle; blocking format drift                              | Ask, per [questions.md](references/questions.md)           |

An isolated block does not pause: an unanswered question (no one to answer) or
a stop answer marks the unit `unresolved`, skips its dependents, and the run
continues per [questions.md](references/questions.md). An all-blocking one ends at
the final report. Everything else is decided from the rules — do not pause for
routine approvals. Refuse destructive
operations (`--force`, `reset --hard`, deleting a file outside the unit's Owns,
except a file that the run created), and never pause on them.

## Output

- The [final report](references/final-report.md), rendered from the record.
- At a stop, a report with its resume command, `/vwf:execute <folder>`, with
  `--parent <session id>` after it while the parent lives. A refused push of the
  completion write gives the push command and the after-landing steps instead.
- With a live parent, also the messages of [sessions.md](references/sessions.md).
- As the parent, the table of [*The end*](workflows/all.md).

## Never

The full list is [*What this skill never does*](references/rules.md).

- Read a unit's owned files or do a unit's work inline; dispatch it — the
  session's context stays the size of the reports.
- Take an assumption where the folder is silent; ask per
  [questions.md](references/questions.md) — the answer goes into the folder.
- Merge the run branch before the landing, or past the recorded `consent`;
  commit in the worktree — the plan holds the only authorisation. Push it before
  the landing only under the `pr` landing, per
  `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`.
- Bump a version; record a release level at the landing — a person runs the
  release step that bumps it.
- Run a gate the plan does not name, or skip a named one; run the written
  gates — the run invents no gate.
