# Plan — vwf uses bootstrap's git workflow (2026-12-24)

## Goal

vwf ships no git workflow of its own. It calls the user-level `git-workflow`
skill of bootstrap when the session has it, and works from a short rules file
when it does not. Both paths run the same `git:*` tasks of bootstrap. A run
locks its worktree, stays current with the core branch between waves, and
cleans finished worktrees after it lands.

This reverses three standing rules:

- **OW2** of 2026-11-14: the plugin skill `git-workflow` is the one place for
  git decisions. It moves to bootstrap.
- vwf never pushes a run branch before its landing. Under a `pr` landing the
  branch is now pushed when it is made (D10).
- A shared worktree under `/vwf:execute all` is refreshed with a plain
  `git merge`, and removed with a plain `git worktree remove`. Both become
  bootstrap tasks.

## Facts the survey established

- The skill to delete is `plugins/vwf/skills/git-workflow/`: `SKILL.md`,
  `references/{landing,worktree-setup,protected-branch}.md`,
  `scripts/land.mjs` and `scripts/lib/land.mjs`.
- `plugins/vwf/skills/plan-management/scripts/lib/queue.mjs` imports
  `abandon`, `close`, `LandError`, `open` and `worktreeDir` from that skill's
  `lib/land.mjs`. `landClaim` is their one caller. No other script imports it.
- `execute/scripts/start.mjs` names `land.mjs` in one comment and one message.
- The plain `git worktree remove` at the exit of `all.md` fails on a worktree
  that has submodules, and leaves the branch.
- `scripts/src/git-land.test.ts` tests only the deleted script. Bootstrap's
  plan carries its cases over. `plan-queue.test.ts` and
  `execute-start.test.ts` run stub `git:*` tasks through a stub `mise`.
- The files that name it are many: 43 vwf files outside the skill name it. Each is in the `owns` of one unit.
- stackgen's `materializer.md` already says "the git-workflow skill when
  present", so no stackgen file changes.
- `git diff <from>..<to>` over a branch that merged the core branch also lists
  the core changes. `git log --first-parent --no-merges --name-only` does not.
  `git diff-tree --cc -r --name-only --no-commit-id <merge>` lists each file
  that a merge resolved differently from both parents. Both were tested on
  2026-12-24.
- `git worktree remove` refuses a locked worktree. `git worktree list
  --porcelain` shows `locked <reason>`.
- `mise run test` runs no test in this repo: it has no `test:NN` part, and exits
  0. The tests run with `mise x -- pnpm vitest run`, as in CI.
- The commit hook `plugins-check` refuses a `${CLAUDE_PLUGIN_ROOT}` path that
  does not exist, and the hook `plugins-marketplace` refuses a manifest that does
  not agree with the generated file. Both run on each commit below `plugins/`.
- `code:precommit` without `--all` examines only uncommitted files, so over a
  committed tree it runs no hook.
- Bootstrap's skill commits a small change directly on a `direct-commit` branch,
  and runs `git:worktree:update` after a commit and before a landing. A preference
  of the caller wins over both.
- The keywords of `plugin.json` are copied to `.claude-plugin/marketplace.json`.
- `plugins/**/*.md` is not formatted by dprint: match the fold width by hand.
- A code span that wraps a line, and an escaped backtick in a code span, are
  damaged by the formatter in the docs that it formats.

## The contract of bootstrap

This is the JSON contract of bootstrap's plan `2026-12-24-git-workflow`, read on
2026-12-24 after its approval (commit `70e848d` of bootstrap).

**Common.** The ports are `git:land:open`, `git:land:close`,
`git:land:abandon`, `git:land:finish`, `git:worktree:update` and
`git:worktree:clean`. Each task works in the repo that the call runs in, also
in a submodule. stdout holds only the JSON. All other text is on stderr. Exit 2
is a usage error, or a failure with no result below: stdout is empty, and stderr
has the reason and names each item that stays. `git:land:open` that fails removes
what it made, and exits 2. A call from a shell in a submodule of that repo is
also exit 2. Paths are absolute, and commit ids are full. A key marked
`?` is absent when it has no value.

**`git:land:*`** always print one JSON object.

| Task                                                     | Output                                                                                     | Exit |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---- |
| `git:land:open <name> --into <branch>`                   | `{worktree, branch, into, base, warning?}`                                                 | 0    |
| `git:land:close <name> --into <branch> --message <text>` | landed: `{landed: true, commit, warning?}`                                                 | 0    |
|                                                          | request: `{landed: false, kind: "pr", url, branch, warning?}`, `url` a string or `null`     | 1    |
|                                                          | conflict: `{landed: false, kind: "conflict", files, reason, warning?}`                     | 1    |
|                                                          | failed: `{landed: false, kind: "failed", reason, unpushed?, warning?}`                     | 1    |
| `git:land:abandon <name>`                                | `{abandoned: true, branch, warning?}`                                                      | 0    |
|                                                          | refused: `{abandoned: false, branch, reason}`                                              | 1    |
| `git:land:finish <name> --into <branch>`                 | `{finished: true, warning?}`                                                               | 0    |
|                                                          | `{finished: false, reason, command}`                                                       | 1    |

- Each task takes the **branch name**, never the worktree path.
- `base` is the ref: `origin/<into>`, or `<into>` with no remote.
- A `warning` of `open` means that the setup failed; the worktree is usable.
- The message is one argument, and must not start with `-`.
- The same `close` call continues after a `failed` result whose cause is
  corrected, with no new `open`. After `unpushed` and a push by hand, it does not
  merge again: it removes the worktree and the branch.
- `close` works only on a branch that `open` made; another branch gives `failed`.
- A refused `abandon` keeps the worktree. `finish` gives `finished: false` with
  the command when a worktree or the branch cannot be removed.
- `open` locks its worktree with the reason `git:land: <branch>`. `close`,
  `abandon` and `finish` unlock it.

**`git:worktree:update [--no-setup]`** runs in the worktree and merges the
core branch; it never rebases. It prints one JSON object when stdout is not a
terminal: `{repositories: [...]}`. Each entry has:

| Key               | Value                                                                       |
| ----------------- | --------------------------------------------------------------------------- |
| `path`, `branch`  | the worktree and its branch                                                 |
| `type`            | `root`, `submodule` or `sibling`                                            |
| `ref?`            | the merged ref, for example `origin/develop`; a merge by hand uses the same |
| `result`          | `moved`, `current`, `conflict`, `skipped` or `failed`                       |
| `before`, `after` | the HEAD ids; when `moved`, `after` is the merge commit, or the new tip after a fast-forward                     |
| `files?`          | the conflict files, only on `conflict`                                      |
| `reason?`         | on `conflict`, `skipped` and `failed`                                       |
| `pushed`          | true only under the `pr` landing                                            |
| `setup`           | `ran`, `failed` or `skipped`                                                |
| `warning?`        | for example a failed push, or the end of a failed setup                     |

- On a conflict the task aborts that merge, so the worktree is clean.
- A failed fetch is the result `failed` with exit 1. `ref` is absent only when the
  values of the repository cannot be read.
- When a submodule stops, its outer worktree is `skipped`; a sibling moves.
- The task commits no submodule pointer; that is a step of the landing.
- A failed check before the first change moves nothing: the cause is `failed`,
  the others are `skipped`. Uncommitted changes are such a cause.
- It refuses only a lock whose reason starts with `git:land: `.
- Exit 0 when each result is `moved` or `current`, else 1.

**`git:worktree:clean [--dry-run]`** prints JSON Lines when stdout is not a
terminal, one line for each item:
`{repository, kind, path?, branch?, result, reason?, lock?}`.

- `kind` is `worktree`, `branch`, `folder` or `repository`.
- `result` is `removed`, `would-remove`, `kept`, `reported` or `failed`.
  `would-remove` comes only with `--dry-run`.
- `reason` is absent only on `removed` and `would-remove`. `lock` is the
  reason text of a locked worktree.
- It covers this repo and each member. It keeps each locked worktree, and
  each worktree with a commit, merge or checkout in the last 24 hours. It also
  keeps one with unmerged commits, with uncommitted or untracked files, with
  submodule commits that are not on origin, or with a process in it.
- It deletes a finished local branch, and never a branch on origin. It keeps each
  branch that `git:land:open` made until `git:land:finish` runs.
- The kind `repository` is one `failed` line for a failed fetch or for values that
  cannot be read, and it is then the only line of that repository.
- A removed worktree and its branch give two lines. `repository` is the path of
  the main checkout.
- Exit 0 also when items stay. Exit 1 when a fetch or a removal failed, or when
  the values of a repository cannot be read.

**`git:worktree:delete <branch>`** refuses a locked worktree with exit 1. It
removes the worktree, then deletes the branch only when its commits landed. It
also refuses submodule commits that are not on origin, a submodule stash, and a
changed copy of a file that `git:worktree:create` copied.

**`git:worktree:create`** pushes the new branch when the landing of
`default_branch` is `pr`. In each other case the branch stays local. With no
`default_branch`, each task takes `develop` when it is a core branch, else
`main`. In this repo the key has no value, so it is `develop`.

**The skill** has the name `git-workflow` and the path
`~/.claude/skills/git-workflow/SKILL.md`. A caller declares its preferences in
words: isolate without a question, the branch name, commit only, land and clean
without a question.

## Before the merge

The run ends with the branch not merged (D12). These steps come after it, in
order, and a person starts each one:

1. The run of bootstrap's plan `2026-12-24-git-workflow` is complete, and its
   changes are on `main`. This Mac is synced, and this repo is synced on
   `develop`.
2. Compare *The contract of bootstrap* above with bootstrap's
   `docs/sync/vwf.md`. A difference is corrected on this branch first.
3. In a scratch repo with a local bare `origin` and the synced git tasks, run
   this branch's scripts for a claim, an unclaim, a landing and a completion.
   Then run `git:worktree:update` with a clean merge and with a conflict, and
   `git:worktree:clean --dry-run`. Each result has the fields named above.
4. Bring the branch up to date with `develop`, and run the plan gate again.
5. Merge the branch, then ask the session to archive this folder.
6. Run `mise run p:plugins:local`. A merge by hand does not run it.
7. Raise the release levels of `index.json` with `bootstrap config set`. Ask
   the user before each release task.

## Unit contract

Every unit prompt carries, in order: its ruling quoted from this plan, its
owned paths plus "touch nothing outside this list", the facts section, the
section *The contract of bootstrap*, the plan's shared files, and the return
block below. A unit never bumps a version, never runs a generator, never edits
a doc, never adds a dependency the plan does not list, never commits. A unit
deletes with plain `rm`, never `git rm` — it stages nothing. A unit never writes
a lock file by hand.

A unit returns exactly this block and nothing else — no file contents, no diff:

    CHANGED: <path> — <one line>            (one per file)
    DECIDED: <what> — <why>                 (choices made inside scope, or none)
    DOCS FALSIFIED: <path> — <passage>      (reported, never edited; or none)
    QUESTION Q<n>: <the question, readable alone>
    OPTIONS Q<n>: <option 1, the recommendation> — <consequence> | <option 2> — <consequence> [| <option 3> | <option 4>]
    WHY Q<n>: <path:line or plan section> — <why the plan does not decide it>

The three QUESTION lines repeat per question, `n` counting from 1 in the block,
with two to four options; a block with no question carries the one line
`QUESTION: none`. A question is a point the plan does not decide and the unit
cannot settle inside its scope; the unit never proceeds on an assumption.

A unit completes every edit that does not depend on an answer, never builds on a
part an answer can change, then returns all its open questions in one block. Its
edits stay uncommitted in the worktree. The orchestrator asks the user, records
each answer in `decisions`, and resumes the unit with the question ids and
answers; the resumed unit applies them and returns the whole block again.

## Out of scope

- The skill and the tasks themselves: bootstrap's plan makes them.
- A scratch branch of the old `land.mjs` that a stopped write left. The new
  tasks do not know it, and `git:worktree:clean` reports it as not merged.
- The move of stackgen's knowledge and generator: it has its own contract.
- A push for a branch that worktrunk creates.

## Parked

- The plan queue verbs that find the integration branch themselves and land
  queue commits past a protected branch: backlog item B151, not started.

## Launch

This folder is already committed and pushed on the branch it was planned on, so
the run's worktree — cut from the integration branch — can see it.

Run this plan by its folder. Do not use `all` before bootstrap is adopted (D12):
one landing question covers every held plan there.

Run in a fresh context — a fresh session, or a runner that `all` dispatches —
whichever kind the plan is:

/vwf:execute docs/plans/2026-12-24-git-workflow-to-bootstrap

or let the queue pick it, by priority:

/vwf:execute next
