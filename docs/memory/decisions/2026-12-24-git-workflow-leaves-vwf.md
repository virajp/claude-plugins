DECISION 2026-12-24 ★5 | plugin:vwf | the git workflow is bootstrap's — vwf
calls the user-level `git-workflow` skill when present, else follows
`assets/git-rules.md`, both over bootstrap's `git:*` tasks | alt a second copy
in vwf rejected

**Date** 2026-12-24 · **Branch** `git-workflow-to-bootstrap` · **Plan**
`docs/plans/2026-12-24-git-workflow-to-bootstrap`

## Why

The plugin skill `/vwf:git-workflow` and its `land.mjs` did what bootstrap's git
tasks now do. Two copies of one workflow can become different. bootstrap owns
the skill, at user level, and the tasks; vwf keeps only a short rules file for a
session without the skill, and a small library that starts the `git:land:*`
tasks for the plan queue.

## What this reverses

- **OW2 of 2026-11-14**: the plugin skill `git-workflow` was the one place for
  git decisions. It is deleted, and the decisions move to bootstrap.
- **No push of a run branch before its landing.** Under a `pr` landing the
  branch is now pushed when it is made, and after each commit (D10).
- **The shared worktree of `/vwf:execute all`** was refreshed with a plain
  `git merge` and removed with a plain `git worktree remove`. Both are now
  bootstrap tasks, `git:worktree:update` and `git:worktree:delete`.

## Rulings

- **D2 — two paths, one set of tasks.** When the session's skill list holds
  `git-workflow`, vwf calls it with declared preferences; else it follows
  `assets/git-rules.md`. It never asks for the skill. Each call declares that
  vwf updates the work branch itself. Rejected: never call the skill; require
  the skill.
- **D4 — a run locks its worktree** with the reason `vwf: <branch>` as soon as
  it exists. The lock stays until the landing is green, also through a pause, a
  block, a stop and a run that does not merge. Rejected: the cleanup reads vwf's
  plan index, since a lower layer never names a higher one.
- **D5 — a run updates between waves**, after each wave but the last, with
  `git:worktree:update`, which merges and never rebases, so each recorded commit
  id stays correct. When a repository moved, the wave gate runs once. Rejected:
  a rebase; an update in the middle of a wave.
- **D8 — the cleanup asks nothing.** `git:worktree:clean` runs after a green
  landing, at each exit of `/vwf:execute all` and in `/vwf:handoff`;
  `/vwf:doctor` runs it with `--dry-run` only. Rejected: a question before each
  removal; a check at the start of each run.
- **D10 — the landing model decides the push.** Under `pr` the run branch is
  pushed; under `direct-merge` and `direct-commit` it stays local until its
  landing. In `/vwf:init` the user's *commit* answer wins and pushes no commit.
  Rejected: never push before the landing, since `git:worktree:create` already
  pushed the branch and it would become old.
- **D12 — the change waits for bootstrap.** The run does not merge; the branch
  waits until bootstrap's git-workflow change is on its main branch and adopted
  on this Mac and in this repo, and the release waits too. Rejected: merge
  first and hold only the release, since a landing on `develop` stages a vwf
  that calls tasks that do not exist.
- **D14 — the integration branch** is `repo.default_branch` when it has a value,
  else `develop` when `repo.core_branches` has it, else `main`: the rule of the
  git tasks, so an update, a push and a landing name the same branch. Rejected:
  the earlier rule without `default_branch`.

## Supersedes

- OW2 of
  [`2026-11-14-bootstrap-plugins-split`](./2026-11-14-bootstrap-plugins-split.md)
