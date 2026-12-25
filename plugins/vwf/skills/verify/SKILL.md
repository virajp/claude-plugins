---
name: verify
description: Verify a deployed environment against the blueprint —
  health-check each
  deployed project and re-run the flows' acceptance criteria in staging mode.
  Run after you (or CI) deploy; vwf never deploys. A clean pass against the
  production environment offers to record a release, freezing each deployed
  service's API contract into docs/blueprint/apis/released/. Failures route
  through the feedback machinery.
argument-hint: "[environment, e.g. staging]"
model: sonnet

disable-model-invocation: true
---

# verify — Check a Deployed Environment Against the Blueprint

Run **after a deploy** (yours or CI's) to answer: does the deployed product
still do what the blueprint promises? vwf never deploys — deployment is yours;
this command only observes and verifies.

Two passes: **health** (is every deployed project up) and **acceptance** (do the
blueprint's flow criteria hold against the real environment). A failure here is
production feedback — it routes exactly like `/vwf:feedback` input. A clean run
against **production** additionally offers to record a **release** (§5) —
freezing each deployed service's API contract and every stored entity's schema,
the point from which backward compatibility is enforced.

## Halt Conditions

- No flow docs with Acceptance blocks under `docs/blueprint/flows/` **and** no
  deployable project in the registry → nothing to verify; say so and stop.
- `$ARGUMENTS` names no environment and more than one is plausible → ask which
  (staging, production, …) and wait.

## Format Check

Run the preflight in `${CLAUDE_PLUGIN_ROOT}/assets/format-check.md`; nudge
`/vwf:setup` on drift (proceed unless the needed Acceptance blocks are missing —
a pre-format-4 repo has nothing to verify flows against; tell the user to run
`/vwf:setup` then stop).

## Pipeline

### 1. Resolve the target

Read the registry (`docs/blueprint/registry.yaml`) for the deployed projects
(any project declaring `service`, `worker`, `site` or `webapp` — the deployed
surfaces; device screen platforms ship through a store and `iac`, `data` and
`system` platforms are not deployed environments vwf checks) and the Acceptance
blocks of every flow under
`docs/blueprint/flows/*/*/index.md`. Resolve each project's base URL for the
named environment from **`repo.deploy.<env>.<project>`** first, read with
`bootstrap config get repo.deploy --json` in the base repo
(`${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md`); fall back to the repo's
own configuration (deploy manifests, env files by **name** via
`docs/blueprint/environment.md`, mise tasks) — ask the user for anything
unresolvable, never guess a hostname, and **offer to pin what was
resolved/asked**, with
`bootstrap config set repo.deploy.<env>.<project> '<url>' --json`, so the next
run asks nothing. Pass the URL per `## Passing values` of
`${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md`: raw text, each `'`
replaced with `'\''`, the whole value in single quotes, and a stop on a
backslash, a newline or another control character. Check `<env>` and
`<project>` first: letters, digits, `_` and `-` only, no `.`. A bad name stops
that write with a report that names it, and nothing is written for it. A
failed `bootstrap` call stops the run with the envelope's `errors` as
bootstrap gives them. Health probes honor any
per-project override
(`projects.<name>.harness.health` — a declared `n/a` is reported as such, not
"unverifiable").

**Environment names are canonical** per
`${CLAUDE_PLUGIN_ROOT}/assets/delivery-pipeline.md`: `development` / `staging` /
`production`. Resolve a synonym the user types (`dev`, `test`, `stage`, `prod`)
to its canonical environment, and flag a synonym **key** under `repo.deploy` as
drift (offer the rename; never normalize silently).

**The release environment** is the one named `production`, unless
`repo.release_env` names another — read with
`bootstrap config get repo.release_env --json`. Note whether
this run targets it — §5 fires only then. A staging run is never a release
(`pipeline/staging-is-not-a-release`).

**Deferred core token (production runs only).** When this run targets the
release environment, read the registry for any `<foundation>: deferred-preprod`
core token (per the product-foundations skill) and report it as a **blocking**
finding — the product is shipping to customers on a foundation it explicitly
said was not ready; §5 (release) does not fire while one is present.

**Recall.** Per `${CLAUDE_PLUGIN_ROOT}/assets/memory.md`, read
`docs/memory/gaps/` and `docs/memory/problems/` for still-open items — a
criterion already known-failing is reported as **known**, not rediscovered.
A gap record whose name ends in `-accepted` is a settled decision, which §4
reads, and not a still-open item, unless its text holds the user's contrary
decision with no later acceptance: that gap is open. Skip silently if a folder
is absent.

### 2. Health pass

For each deployed project: probe its health/readiness endpoint (or root) and
record up/down + version where exposed. The probes are independent — **issue
them all in a single message** so they run concurrently rather than serially
down the registry. A `worker` with no HTTP surface is checked by its own
observable (its queue/schedule heartbeat if the repo exposes one) or reported
`unverifiable — no health surface` (a candidate gap, not a silent skip).

**Version cross-check (report-only).** Where a `service` project exposes a
version and has a living contract `docs/blueprint/apis/<project>.openapi.yaml`,
compare the deployed version to the contract's `info.version` — a mismatch is
reported as a warning (deploys lag contracts), never a halt.

**Reliability targets (report-only).** When `conventions.md#reliability` exists
(the reliability-targets foundation), judge the health pass against it: a probe
that succeeds but breaches the service's stated latency SLO is reported as a
**warning**, never a pass — and never a halt.

### 3. Acceptance pass (against the environment)

Dispatch `execute-acceptance-verifier` in **environment mode**: pass the
Acceptance blocks of **every** flow (`docs/blueprint/flows/*/*/index.md` —
regressions in untouched flows are the point, not just the last plan's), the
registry, the target environment's base URLs, and the repo's staging-mode E2E
mechanism per the harness contract (`${CLAUDE_PLUGIN_ROOT}/assets/harness.md` —
the one task `test:e2e:staging`, present when
`mise tasks ls --json --no-global --hidden` lists it in the repo that holds
the project under test; a failed `mise` call stops the run with its error
output) —
it runs the suite against the deployed environment, never against local
emulators, and returns the standard per-criterion `PASS` / `FAIL` /
`NOT-COVERED` block. `n/a — no staging
harness` → report what is missing (the
harness is a gap).

### 4. Report & route

**Accepted criteria first.** A `FAIL` or `NOT-COVERED` criterion counts as
**passed** when a `docs/memory/gaps/` record whose name ends in `-accepted` has
a `Subject` that names that criterion and its flow, or the missing harness that
runs it. Read the record's text first: one that holds the user's contrary
decision, with no later acceptance, does not count, here or for the harness
below. Write no new record for a passed criterion, route nothing, and name it in
the report as accepted, with its record.

The verifier's single line `n/a — <what's missing>` names no criterion, so read
it by the harness: when each missing harness of that line has such a record,
its `Subject` naming it, every criterion of §3 counts as **passed**, with the
same report and no new record. A missing harness with no such record is routed
below.

Present: per-project health, then per-criterion results. Route every other
failure per the **feedback routing** (`/vwf:feedback`'s rules — this command's
failures are just automated feedback):

- **Criterion FAIL** (behavior regression) → write a `docs/memory/gaps/` file;
  offer the fix path now — `/vwf:blueprint <flow|entity>` if the blueprint is
  wrong, `/vwf:plan <slice>` for a fix cycle. Deferred → record one line in the
  owning flow doc's **Open Questions** too, so the contract carries it.
- **Health down / infrastructure failure** → report precisely (project, probe,
  error); this is operational, not a blueprint gap — do not file it as one. On
  a **production** run, additionally name the matching runbook from the
  `conventions.md#incidents` alert-condition table (the incident-response
  foundation) when one exists, and offer `/vwf:feedback incident` to file the
  incident and its postmortem stub.
- **NOT-COVERED / no harness** (the `n/a` line) → a testing gap; write a
  `docs/memory/gaps/` file and offer a plan step next cycle.
- **`QUESTION Q<n>:`** (a criterion untestable as written, from §3's
  verifier return, with its `OPTIONS Q<n>:` and `WHY Q<n>:` lines) → write
  each question, its options and its why as one `docs/memory/gaps/` record per
  `${CLAUDE_PLUGIN_ROOT}/assets/memory.md`, naming the flow doc it concerns (a
  name that exists takes the next `-2`, `-3` suffix), and offer
  `/vwf:blueprint <flow>` to pin the criterion down.

**Production failures: name the rollback first.** When this run targeted the
release environment and a probe or criterion failed, the **first offered
remedy** is "roll back to `<previous tag>`" — the previous release the release
record names (the latest prior `apis/released/` snapshot, per
`pipeline/rollback-path` in
`${CLAUDE_PLUGIN_ROOT}/assets/delivery-pipeline.md`) — then fix-forward via the
routes above. This command **names** the rollback; it never executes a deploy —
deployment is yours. A release record naming no rollback target (an
irreversible release) leaves only the fix-forward routes; say so.

### 5. Release (production only)

Runs only when this run targeted the **release environment** (§1) **and** both
passes came back clean (every probed project healthy, every criterion `PASS` or
accepted per §4, an `n/a` return for an accepted missing harness included — an
accepted one does not hold the release).
Only then, read [Release freeze](references/release-freeze.md) and follow it —
the confirmation prompt, the per-`service` snapshot into `apis/released/`, the
per-entity `schema.yaml` snapshot into its sibling `entities/` dir (same copy
machinery, same freeze moment), and the never-overwrite rule. A staging run, or
any run with a failure, skips this section entirely.

**Persist.** Per `${CLAUDE_PLUGIN_ROOT}/assets/memory.md`, write the run's
outcome (environment, per-criterion results, routing, any release recorded) as
one `docs/memory/problems/` file (a release also as one
`docs/memory/decisions/` file); each gap is already its own
`docs/memory/gaps/` file from the routing above.

If any doc was edited (deferred routings, release snapshots), commit per
`${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`: in the main checkout, ask the user
for a worktree first, then declare the answer and the branch name. Verify is
otherwise read-only.
