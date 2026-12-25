# Start: one script call

## The call

With `--parent`, first send HELLO, per *Messages* in [sessions.md](sessions.md), when
this session did not send it while it waited.

After the session question, the whole start of a run is one call, from the main
checkout (any directory inside the base repo or a member; the script resolves the
base per `${CLAUDE_PLUGIN_ROOT}/assets/membership.md`):

```sh
node ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/start.mjs '<folder|next>' --branch '<integration>' [--member-branch '<integration>'] [--worktree '<repo-relative path>'] [--parent <session id>]
```

Before the call, check each integration branch name, a member's too, and each path,
per *Values in a command* in `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`. A bad
value is a stop: make no call, and name the key and the repo that gave it. The same
section holds for each command below, with `claim.branch`, `claim.repo` and
`claim.url` checked as the result is read.

The claim sets up a worktree and runs every hook over the whole tree, once per
repo it lands on, which takes minutes. It also takes the landing lock, per *The
landing lock* in [sessions.md](sessions.md), and waits up to 30 minutes for it.
Run the call in the background and wait for its end. A call killed at a shorter
limit can stop in the middle of a claim.

`<folder|next>` is the argument: a folder or its `index.json`, or `next`. `--branch`
is necessary: the base repo's integration branch, per *The integration branch* in
`${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md` — the script never assumes a name.
`--member-branch` is the member repos' integration branch, necessary only when
the run reads a member — a folder whose row names a `target_repo`, or a `requires`
entry found only in a member; without it that read is refused. `--worktree` sets
the folder's `run.worktree` in place of the default `<dir>/<plan name>`. `--parent`
is the `--parent` of this run, when it has one.

In order, it:

1. runs the format test of `SKILL.md`;
2. for `next`, picks the plan, as `plan.mjs pick` does ([next.md](../workflows/next.md));
3. resolves the folder and makes the refusals of [folder.md](../workflows/folder.md):
   `plan.mjs validate`, the status and the row, `plan.mjs resolve`, and the fresh-run
   refusals or the resume refusal;
4. starts the action log, fresh or resume, per [the action log](action-log.md);
5. runs the checks phase: `checks.mjs`'s checks
   (`${CLAUDE_PLUGIN_ROOT}/skills/doctor/scripts/checks.mjs`), scoped to the plan's
   projects — the registry projects its units' `owns` fall under, each
   project's folder read with `bootstrap config get repo.projects.<name>.folder --json`
   in the repo that holds it, `<name>` checked first per `## Passing values` of
   `${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md` (a bad name gets no read, and the
   report names it), or the repo-level checks alone when none matches.
   A registry project with no `repo.projects.<name>` entry is skipped, and its
   row is `degraded`;
6. on any `blocking` row, stops with `blocked` and claims nothing; on an
   `lsp-check` row — bootstrap's `code:lsp:check` found a server missing, or the
   task is absent or failed — stops a plan with a `code` unit the same way, and
   a plan with no `code` unit goes on, each row logged as one `lsp-check` event
   for the final report;
7. runs the claim phase when the run is fresh — `plan.mjs claim`, per
   *Writing a row — the claim* in
   `${CLAUDE_PLUGIN_ROOT}/skills/plan-management/references/plan-index.md`. It takes
   the landing lock first, and under it compares the local integration branch with
   its remote: a branch that is behind is pulled, and one that is ahead or diverged
   stops the claim. It releases the lock after the claim.

A fresh run takes its checks before its log start, so a stop before the claim leaves
no log run open; its checks markers follow the log start and carry the true times.
Every row and folder value comes from the tip of the integration branch, never the
working copy: `origin/<integration>` when the repo has an `origin` remote, else the
local `<integration>` branch. A repo with no remote is supported: nothing is
fetched, pulled or pushed there, and the claim is a local commit. A fresh run's
working copy of the folder must equal that tip, or the run is refused: check out
the integration branch and pull, then re-run.

## The result

It prints one JSON object on stdout, and nothing else there; progress and warnings
go to stderr. Exit 0 on `ready`; 1 on `pending`, `refused`, `blocked` or `nothing`; 2 on a
usage or internal error, with nothing on stdout — report the stderr line and stop.

| Key              | Holds                                                                                              |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| `result`         | `ready`, `pending` (the claim waits on a pull request), `refused`, `blocked` or `nothing`          |
| `mode`           | `fresh`, `resume`, or `null` when no folder was resolved                                           |
| `folder`         | the folder, repo-relative; with `completion`, the path where it is now, live or below `docs/plans/archived/` |
| `completion`     | `true` on the resume of a plan whose row reads `RUNNING` and whose folder has the status `COMPLETE` in a commit, live or archived, at the tip, on the local integration branch or in the worktree: its landing is not complete. Changes with no commit do not count. With no worktree, the result is `refused`, and `message` names the steps to do by hand |
| `merged`         | `true` when the finished folder is at the tip of `origin` or on the local integration branch, `false` when only the worktree has it; `null` when `completion` is `false` |
| `kind`           | the row's `kind`, `cycle` or `change`                                                              |
| `has_code_unit`  | whether a `units` entry has `kind` `code`                                                          |
| `has_covers`     | whether the folder has `covers`: a cycle plan, whose blueprint-bound steps run                     |
| `projects`       | the plan's projects the checks were scoped to                                                      |
| `findings`       | each `{rule, severity, project, subject, message, remedy}`: the rows of the checks phase: the `blocking` rows, and the `degraded` `lsp-check` rows of `code:lsp:check`; no other `degraded` row is kept. A `blocking` row stops every run; an `lsp-check` row stops a plan with a `code` unit only; `project` is `null` on a repo-level row |
| `open_questions` | `null` on a fresh run; on a resume, `{gaps, events, stopped_outside}`: the ids of the open `QUESTION` gaps, the `question` events with no `answer`, and `true` when the log's last `run.start` has no `run.end` |
| `claim`          | the `plan.mjs claim` result, `{claimed: true, commit}` (a `warning` beside it when the landing left one: a worktree setup that failed, a worktree it could not remove, or the task's output when the claim landed but the task's restoring checkout failed) or `{claimed: false, kind, reason}`, `kind` one of `lost`, `locked` with the `holder`, `held`, `busy`, `member-failed`, `failed` (with `unpushed: true` when the merge commit was not pushed, and with `attempted: false` beside it when the local integration branch was already ahead of its remote or diverged, so no claim was made), or `pr` with `url`, `branch` and `repo` on a pending claim; `null` when no claim ran |
| `parent`         | the session id of `--parent`, or `null`                                                            |
| `message`        | one line for the user                                                                              |

Hold `mode`, `folder`, `has_code_unit` and `has_covers` for every gate below.

## Acting on the result

With a live parent, each end below that stops the run also sends STATE, per *Messages*
in [sessions.md](sessions.md): `stopped` for the claim kind `busy` and for
`unpushed: true`, else `failed`. The claim kinds `locked` and `held` are no end: the
run makes the call again, per *The claim* below. Only when the run stops on one of
them, for example at an open merge that it must leave, does it send `stopped`.

- **`ready` with `completion: true`** → print `message`, send READY to a live parent,
  and go straight to *A landing that is not complete* in [land.md](land.md), with
  `merged` and `folder` from the result. Skip the format check, the recall, Setup, the
  units and the `open_questions`.
- **`ready`** → print `message`, send READY to a live parent, and continue to
  [Setup](setup.md). A `claim`
  `warning` is printed as it is; the claim landed, and the run continues in its
  own worktree. On a resume with a non-empty
  `open_questions`, ask each per [questions.md](questions.md) before Setup —
  each gap id and each event under its own id, once, per *No one to answer*
  there, which leaves an update conflict to the first update — unless its
  `stopped_outside` is `true`: the user stopped the last run, so ask nothing, per
  step 3 of *Resume* in [blocking.md](blocking.md).
- **`pending`** → print `message`, wait for the claim's pull request, then go on
  as *The claim* below says: to Setup on `MERGED`, a stop on `CLOSED`.
- **`refused`** → for the claim kinds `locked` and `held`, act as *The claim* below
  says. Else print `message` and stop. It names the refusal and its fix, in
  the words of [folder.md](../workflows/folder.md). Under `next` it names the picked
  folder too.
- **`blocked`** → print `message`, then each finding with its remedy, and stop.
  A blocking row is mandated tooling or the closed stack menu, so this is a hard
  halt with the remedy, not a question. A plan with a `code` unit is also
  blocked by an `lsp-check` row: `message` reads
  `<folder>: LSP check: <subject> — <remedy>; …`, one entry per row, and the
  user fixes each before a re-run. On a fresh run that stop comes before the
  log start, so it writes no log; on a resume it closes the log. With a
  `blocking` row beside it, the run takes the blocking stop, and `message`
  names both kinds of row. No consent applies.
- **`nothing`** → print `message` and stop: no runnable plan, with each waiting
  plan and the parents that hold it, or that no approved plan was found.

### Why the checks run before the claim

A run started without the mandated tooling fails later and less legibly. A run
started against an undefined stack does not fail at all: it builds with the
conventions, harness and UX gate silently absent. So a `blocked` result leaves no
claim, no worktree and no `status` edit, and the fix and a re-run need no unclaim.
When the stop comes after the log start, `start.mjs` closes the log itself: an
`event stop`, then `end --outcome blocked`. A refusal before the log start writes
nothing to the log.

### The claim

These are the **two** edits the claim lands on the integration branch: the row,
set `RUNNING`, and the folder's `run`, set to
`{"worktree": "<dir>/<branch>", "log": "~/Library/Caches/vwf/<repo>/<folder basename>.jsonl"}`
— the worktree this run will use and its log, the `~` literal. One commit,
`docs: plan queue — <folder> running`, and **never a direct commit**: the claim is
made with the `git:land:*` tasks, per *A write to a core branch* in
`${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md` — its own worktree and local branch
`vwf-claim-<plan name>`, the commit there, landed on the integration branch with
its `git:merge:<integration>` task, pushed when the repo has an `origin` remote,
the worktree and branch removed. When the folder lives in a member repo, its
`run` edit is a second such write on that repo's integration branch, with the
same message, after the base's; its `<repo>` and worktree are that repo's. They
land on the integration branch, before the run's worktree exists, on purpose:

- The pushed row is what another session's `next` reads, so a claim that lived only
  on the run branch would claim nothing.
- `run` is how a reader such as the progress pane finds the worktree and the log.
- The run branch must never carry `docs/plans/index.json`, or two plans landing in
  parallel would conflict on it.

A claim on an integration branch whose landing model is `pr`
(`repo.branches.<integration>.landing`) is **pending**, not failed. `start.mjs`
returns `result` `pending`, exit 1, with `claim`
`{claimed: false, kind: "pr", url, branch, repo, reason}`: the task pushed the
claim branch and opened a pull request. A landing the hooks refuse is `failed`,
never a pull request. The log stays open. Wait for the pull request per *A write to
a core branch* in `git-rules.md` — one background watch, the URL told to the user
in one line:

- `MERGED` → `mise x -- mise run git:land:finish -- '<claim.branch>' --into '<integration>'`
  in `<claim.repo>`, then go on to Setup as on `ready`. The row is `RUNNING` at
  the tip. A `{finished: false, reason, command}` result keeps the branch: print
  its `command` for the user, and go on.
- `CLOSED` → the claim did not land: log
  `event stop --reason 'claim pull request closed'` and `end --outcome claim-failed`, report it, and stop.

A claim that does not land otherwise is one of these outcomes, and `start.mjs` closes
the log for each with an `event stop` and an `end`:

- **Locked** (`kind` `locked`): a live run still held the landing lock after 30
  minutes. Send the NEEDS-YOU of *Taking it* in [sessions.md](sessions.md), then make
  the same call again. There is no limit on these calls.
- **Held** (`kind` `held`): a dead run holds the lock, with an open merge or a merge
  that has no completion. Take the lock, do the steps of *A dead lock* in
  [sessions.md](sessions.md), release it, then make the same call again.
- **Busy** (`kind` `busy`): the write conflicted five times, each time with the change
  of another row. The row still reads `APPROVED`. Print `message` and stop.
- **Lost** (`kind` `lost`): another session claimed the row first. A conflict on the
  index is a lost claim only when the row of this plan no longer reads `APPROVED` at
  the new tip; else the script makes the claim again, five times at most, the landing
  in a member too. A conflict in the main checkout is aborted there. Under `next`,
  `start.mjs` ends the log with `--outcome claim-lost` and picks again on its own;
  under a named folder, the result is `refused`.
- **Failed** (`kind` `failed` or `member-failed`): a commit, the
  `git:merge:<integration>` task or its push failed for another reason, its hook
  pass included; the claim's worktree and branch are removed. A `failed` claim
  with `unpushed: true` is one of two cases. Send its `message` as NEEDS-YOU in both:
  - **With `attempted: false`**, no claim was made, and the row still reads
    `APPROVED`: the local integration branch was ahead of its remote, or the two had
    diverged. The `message` names the repo and what the person does there: the push,
    after a merge of the remote branch when they diverged. It then says to run
    `/vwf:execute <folder>` again, which makes the claim.
  - **With no `attempted`**, the claim left its merge commit on the local integration
    branch. The `message` gives `git push origin <integration>`, which the person runs
    from the main checkout, and the claim is never retried.

  The result is `refused` under `next` and a named folder alike, with no re-pick,
  and the log ends with `--outcome claim-failed`. When the member's landing fails after the
  base row is `RUNNING`, the claim puts that row back to `APPROVED` in a second
  landing, `docs: plan queue — <folder> unclaimed`, and the kind is `failed`. It
  is `member-failed` only when that landing fails too: the base row still reads
  `RUNNING`, its `message` names the `plan-management unclaim <folder>`
  request, which the person makes; the run never makes it.

A resume whose row already reads `RUNNING` takes no claim; one whose row reads
`APPROVED` was unclaimed, and is claimed again as a fresh run.

## The action log from here

`start.mjs` has started this run's log ([the action log](action-log.md)), and written
the `checks` and `claim` phase markers. From here log each phase, gate line, commit,
review round, row, gap and stop at the point that reference names. The log is one
append-only file for each plan, at the folder's `run.log`. It is outside the repo,
and is never committed. A log call never stops the run. Under `all`, each plan
session's `start.mjs` starts its own folder's log, and the parent logs nothing.

**No active run**. When a `log.mjs event` or `run` call prints
`log.mjs: no active run in session <id>` during a run, the session's marker is
gone. Run `log.mjs start --mode resume --folder <folder>`, which appends to the same
file, then repeat the call. The call itself exited 0, and a gate it wrapped kept its
own exit code.

## The folder's status

Once Setup step 1 has cut the worktree, invoke
`plan-management status <folder> RUNNING 'RUNNING since <ts> in <worktree>'` there.
The folder's `status` is the verb's. Every later change to it (a pause, a block, the
landing) is the same verb with a different state and detail.

From there, edit the folder in the worktree only, through `plan.mjs`, and commit it
with each unit. A session that dies still leaves a legible plan on the branch. Never
edit it in the main checkout, which would dirty the integration branch. The one
exception is the claim's two edits above, the index row and the folder's `run`. These
are committed and pushed in the main checkout, and never edited in the worktree.

The row does not change on a pause or a block. The index carries `APPROVED`, `RUNNING`
or `COMPLETE` only, and the folder's status line keeps the run detail.
