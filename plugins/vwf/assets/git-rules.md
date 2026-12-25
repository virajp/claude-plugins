# Git Rules

**How a vwf skill does git work.** Every vwf skill, agent and script that cuts a
worktree, commits, lands a branch or cleans up follows this file. The git tasks
are bootstrap's, named in *The git ports* of
`${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md`, which also holds the JSON
that they print. `<b>` below is a destination branch, `<into>` the integration
branch, and `<branch>` the work branch.

## The two paths

The test: does the session's skill list hold a skill named `git-workflow`, with
no plugin prefix? A subagent makes the same test for itself.

- **It does** — call that skill, and declare the caller's preferences in the
  words of *Declared preferences*.
- **It does not** — follow the sections below.

Both paths run the same `git:*` tasks. vwf works on either one: never stop
because the skill is absent, and never tell the user to install it.

*Values in a command*, *A write to a core branch*, *The lock* and *Cleanup* hold
on both paths: vwf does these itself, also when the skill is present.

## Values in a command

A branch name, a path or a message can come from a cloned repo, so a shell
metacharacter in it can run as a command. This section covers every command of
this file, each call of a vwf script that takes such a value, and each command
printed for the user. The forms below show placeholders without their quotes.

**A branch name** is each value of `repo.default_branch`, each entry of
`repo.core_branches`, each declared or made name, and each `ref` or `branch` that
a task prints. Check it where it is read, before any use, in this order:

1. Look at the value in the output that gave it, with no shell command that holds
   it. It has only letters, digits, `.`, `_`, `/` and `-`, and does not start with
   `-`.
2. Only then, `git check-ref-format --branch '<value>'` exits 0.

When one check fails, stop, run nothing with the value, and name the config key,
or the source, that gave it. The values of each member get the same check.

**Quote.** Pass each value in single quotes, never bare and never in double
quotes. Quote the whole word that holds it: `--from 'origin/<into>'`. A `'` in a
message or a path follows the *Quote* rule in `## Passing values` of
`${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md`.

- **A message** holds no backslash, newline or other control character, and does
  not start with `-`: word it again without them. A commit body is one more `-m`.
- **A path** with a backslash or a control character is a stop that names it.
  Write a relative path that starts with `-` as `./-…`.
- **A pull request URL** starts with `https://`, and has only letters, digits,
  `.`, `_`, `/`, `:` and `-`. It then goes bare into the loop of *Waiting on a pull
  request*, which can itself be in single quotes. Any other URL is not watched:
  treat it as `null`.
- **A session id, or a session `ref`,** has only letters, digits, `_` and `-`, and
  does not start with `-`. Look at it as in step 1 of *A branch name*, before any
  use.
- **A session name** can come from a message. It holds no control character and no
  backslash, and each `'` in it is written `'\''`, per that *Quote* rule.

A `HELLO` message with a bad session id, `ref` or name is ignored, and named to the
user.

## Declared preferences

A caller states its preferences in the text of the call, in these words. On the
path without the skill, the same words drive the sections below.

| Preference                                    | Means                                                                                |
| --------------------------------------------- | ------------------------------------------------------------------------------------ |
| *isolate without a question*                  | work in a worktree; do not ask first                                                 |
| *the branch name* `<name>`                    | the branch and its worktree take this name                                           |
| *the start point* `origin/<into>`             | a new branch is cut from it: `git:worktree:create` gets `--from`, never its own default |
| *commit only*                                 | commit, push only under the `pr` landing (*Commit*), never merge; do not ask what next |
| *land and clean without a question*           | land the branch, then remove its worktree                                            |
| *land and keep the worktree*                  | land the branch without a question; leave the worktree to the caller                 |
| *the caller updates the work branch itself*   | the skill never runs `git:worktree:update`                                           |

What a vwf call declares:

- **Every call:** *the caller updates the work branch itself*.
- **Every call that can make a worktree:** *the start point* `origin/<into>`, after
  the caller's own `git fetch origin`, and `<into>` with no `origin` remote.
  Without it, the task cuts from the local integration branch, which can be behind
  `origin` and lack the claim or the plan folder.
- **A caller that isolates without a question** — `/vwf:execute` is one: that
  preference, and *the branch name*.
- **Every other caller** asks the user for the worktree itself, before the call,
  and declares the answer: *isolate without a question* with the branch name, or
  that the user refused the worktree and the work stays in place. So the skill
  makes no direct commit on a core branch unless the user refused the worktree.
  The one exception is the first commit of a repo that has no commit (*Never*).

A preference never lifts a safety rule (*Never*). With no preference, ask before
a merge, and before a push that the landing model does not already decide.

## The integration branch

The integration branch is `repo.default_branch` when it has a value, else
`develop` when `repo.core_branches` has it, else `main`. The git tasks use the
same rule, so an update, a push and a landing name the same branch. Read both
keys from the root of the repo that lands; the base repo and each member have
their own:

```sh
mise x -- bootstrap config get repo.default_branch --json
mise x -- bootstrap config get repo.core_branches --json
```

Check each value that they give, per *Values in a command*, before anything uses
it. A bad one is a stop: run nothing, and name the key and the repo.

With both `develop` and `main`, work moves feature → `develop` → `main`; with
one, each feature lands on that branch. A core branch that exists only on
`origin` gets a local branch that tracks `origin/<b>` before anything lands on
it.

**The landing model** is held per destination `<b>`:

```sh
mise x -- bootstrap config get repo.branches.<b>.landing --json
```

| `data.value`                              | A landing on `<b>`                                                 |
| ----------------------------------------- | ------------------------------------------------------------------ |
| `direct-merge`, also when the key is absent | merges the branch and pushes `<b>`                                 |
| `direct-commit`                           | the same, and a commit made on `<b>` itself is also allowed        |
| `pr`                                      | pushes the branch and opens a pull request; merges nothing locally |

`<b>` is a segment of this key, so it also needs the narrower name check of
`## Passing values` of `${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md`, which
allows no `.` and no `/`: a name that fails gets no read, and the report names it.
When a read fails, or its envelope's `ok` is
false, stop with the envelope's `errors` messages as bootstrap gives them, and
land nothing: a model that cannot be read is not guessed.

## Isolate

Make every substantive change in a worktree, never in the main checkout. The one
exception is a repo with no commit, where `git rev-parse --verify -q HEAD` exits
1: there is no `<into>` to cut from. `/vwf:init` asks for no worktree there, and
makes the first commit in place (*Commit*, *Never*).

1. **Find the repo.** While `git rev-parse --show-superproject-working-tree`
   prints a path, go to that path and repeat. The worktree belongs to the
   outermost superproject, never to a submodule. A `sibling` member is an
   ordinary repo: the walk ends there, and its worktree is its own. A `folder`
   member is part of the base's tree: its worktree is the base's. The base repo
   is reached from a member through `repo.home`, never by the walk
   (`${CLAUDE_PLUGIN_ROOT}/assets/membership.md`).
2. **Look for an existing worktree.** Compare the absolute paths of
   `git rev-parse --git-dir` and `git rev-parse --git-common-dir`. They differ:
   this is a linked worktree already, so work here and make no other. Do this
   only after step 1, because the paths also differ inside a submodule.
3. **Get the consent.** In the main checkout, ask for an isolated worktree,
   unless the caller declared the answer. When the user refuses, work in place.
4. **Name the branch.** Take the declared name; the worktree takes it too.
   `/vwf:execute` declares the plan's name: the folder's `<name>` or `<slice>`
   without its date. With no declared name, make a short kebab-case one from the
   task, and confirm it with the user.
5. **Check the ignore.** `git check-ignore -q .worktrees/x` must exit 0, or the
   same for `worktrees/x`. Probe a child path: the bare name reads as not ignored
   until the folder exists. When neither is ignored, stop and say so. The line is
   bootstrap's, so never write `.gitignore` for it.
6. **Create it**, from the tip of the integration branch on `origin`. With no
   `origin` remote, skip the fetch and use `--from <into>`:

   ```sh
   git fetch origin
   mise x -- mise run git:worktree:create -- <name> --from origin/<into> --no-setup
   ```

   Go to the path that `git worktree list --porcelain` gives for
   `refs/heads/<name>`. When the task fails with a permission error, report it
   and work in the current directory.
7. **Fill the submodules**, when the worktree has a `.gitmodules`:
   `git submodule update --init --recursive`. When one cannot be fetched, report
   it and ask the user how to go on.
8. **Set it up**, from the root of the worktree:

   ```sh
   MISE_ENV=dev mise x -- mise run git:worktree:setup
   ```

   Look for the name in `mise x -- mise tasks --hidden`. When it is absent, run
   `setup` in the same way, and with neither, skip the step. Never pass
   `--upgrade`: a worktree moves no lockfile. When the setup fails, report it and
   ask the user how to go on.

Worktrees are the work of bootstrap's tasks. Never use a worktree tool of Claude
Code: not `EnterWorktree`, not `ExitWorktree`, and not the worktree isolation of
an agent. Such a tool cuts from another branch, and its session refuses `git`.

## Commit

Work from the root of the repository.

1. **Run the hooks before you stage**, when the repo has the task:

   ```sh
   mise x -- mise run code:precommit || true   # pass 1: may fix, may fail
   mise x -- mise run code:precommit           # pass 2: must be clean
   ```

   A hook that corrects a file fails by design, so only the first pass can fail.
   A red second pass is a stop: a hook found something that it cannot correct.
2. `git status`, then `git add` with explicit paths. Never `git add -A`.
3. `git diff --cached`, and examine what is staged.
4. Take the type and the scope from `.config/git-conventional-commits.yaml`.
   Never invent a scope; leave it out when the change covers more than one area.
   A specification or a design document is `docs`.
5. Before a commit on a core branch, read the `no-commit-to-branch` hook in
   `.config/pre-commit-config.yaml` and the branch's landing model (*Never*). The
   first commit of a repo that has no commit is allowed under any model. For that
   one commit only, skip that one hook:
   `SKIP=no-commit-to-branch mise x -- git commit …`, and the same `SKIP` before
   both `code:precommit` passes of step 1. Every other hook still runs, with no
   `--no-verify`: when one refuses the commit, stop and report the output. Push
   that commit only when the user selected *commit and push*: when `origin`
   exists, push the branch that `git init` made; if not, report
   `not pushed: no remote`.
6. `mise x -- git commit -m '<type>(<scope>): <description>'` — lowercase,
   imperative, below 72 characters, with no period at the end.
7. When a hook fails, correct the cause and make a **new** commit.

**The push of a work branch.** The landing model of the integration branch
decides it:

- **Under `pr`**, `git:worktree:create` pushed the new branch. Push after each
  commit: `git push --set-upstream origin <branch>`, which also works when the
  first push failed. A push that fails is a warning: the next commit pushes
  again, and the landing pushes the branch itself.
- **Under `direct-merge` or `direct-commit`**, the branch stays local until its
  landing.

This holds for each vwf skill that works in a worktree. The one exception is
`/vwf:init`, where the user's answer wins: after the answer *commit*, it pushes
no commit, also under `pr`. A push of a work branch is never a landing: vwf
merges nothing before the landing.

**What comes next.** When the caller declared it, do that. Otherwise read the
landing model of the destination, then ask with three options: commit only; land
and clean up; land and keep the worktree. Word the two landing options by the
model. Under `pr`, say that the change lands only when a person merges the pull
request, and recommend that the worktree is kept for review corrections.

## Land

A landing is always bootstrap's `git:merge:<b>`, which applies the landing
model. There is no fallback merge: when the task is absent, stop with the hint of
*The git ports*.

1. **Land each changed submodule**, from the outer worktree. `<b>` is the
   integration branch of that member, and its own landing model applies:

   ```sh
   mise x --cd <submodule> -- mise run git:merge:<b> -- <branch>
   ```

   A submodule under `pr` opens its own pull request, and the outer pointer
   cannot move before that merges: report it and stop.
2. **Commit the moved pointers** on the work branch: `git add <submodule paths>`,
   then `mise x -- git commit -m "ops: update submodule pointers"`. Under `pr` too,
   so that the pointers are in the pull request.
3. **Land the outer repo**, from the worktree:

   ```sh
   mise x -- mise run git:merge:<b> -- <branch>
   ```

   A `sibling` member lands in the same way in its own worktree.
4. **Remove the worktree**, unless the caller or the user keeps it. The landing
   itself always keeps it, on both paths, and the removal is a step of its own:
   - After a **direct landing**: unlock the worktree when vwf locked it (*The
     lock*), then, from the main checkout, run
     `mise x -- mise run git:worktree:delete -- <branch>`.
   - Under **`pr`**: unlock it only. It stays for review corrections, and
     *Cleanup* removes it after the pull request merges.

   A run of `/vwf:execute` does this step only after its completion write landed,
   on both paths: a resume of its landing needs the worktree.

   A refused removal is a warning. Never remove the worktree or an unmerged
   branch by hand in its place.

The task refuses a dirty tree where it runs: untracked files, uncommitted changes
or unpushed commits. Correct that on the branch that caused it, then run it
again. The uncommitted changes of the main checkout stay uncommitted, and are
never part of the merge. The landing also stops when git refuses the checkout or
the merge, or when the hook pass over the whole tree fails or rewrites a file.

**A conflict is a hard stop.** Under a direct model, a conflict leaves the main
checkout in the middle of the merge. Do not resolve it, and do not abort it: it is
the user's to resolve and commit, or to abort. Keep the worktree, and report the
files of `git diff --name-only --diff-filter=U` in the main checkout. The same
holds for a submodule under a direct model.

**`/vwf:execute` alone does it another way**, for its landing, its claim and its
completion write. It merges under its landing lock, so a conflict in the main
checkout can come only from a push that no lock covers. The session that began the
merge aborts it with `git merge --abort`, puts the main checkout back on the branch
that it had, updates its worktree and lands again. At the third conflict it aborts
and stops; a claim stops at the fifth. The steps are in the references *land* and
*claim* of the `execute` skill.

After a direct landing of a branch that is also on `origin`, name that remote
branch in the report, and do not delete it.

## A write to a core branch

Each branch of `repo.core_branches` is protected: vwf never commits on it
directly. A change that must reach one outside a branch's own landing — a
plan-queue row, a planner's approved folder, the release levels — goes through
four tasks:

```sh
mise x -- mise run git:land:open -- <name> --into <b>
mise x -- mise run git:land:close -- <name> --into <b> --message '<message>'
mise x -- mise run git:land:abandon -- <name>
mise x -- mise run git:land:finish -- <name> --into <b>
```

Run each one in the main checkout of the repo that gets the change. Each takes
the **branch name**, never the worktree path. No vwf skill or script makes its
own commit, branch or worktree for such a write. The plan-queue scripts call the
tasks through the small library `scripts/lib/land.mjs` of `plan-management`,
which only starts the task and reads its JSON.

1. **`open`** makes the worktree. Edit the files in the `worktree` of its JSON,
   never in the main checkout. Show a `warning`, which means that the setup
   failed, and go on.
2. **`close`** commits the change and lands it under the landing model of `<b>`.
   Act on its result:

   | Result             | What the caller does                                                                                                 |
   | ------------------ | -------------------------------------------------------------------------------------------------------------------- |
   | `landed: true`     | goes on                                                                                                              |
   | `kind: "pr"`       | waits for the pull request, below; the change has not landed                                                         |
   | `kind: "conflict"` | the only result that can be tried again: `abandon`, then a new `open`, as the caller says; else reports `files` and stops |
   | `kind: "failed"`   | stops and reports `reason`; see below                                                                                |
   | exit 2             | stops and reports the end of stderr, which names each item that stays                                                |

   Show a `warning` on any of them.
3. **`abandon`** drops a change that will not land. When it is refused, the
   worktree stays: report the `reason`.
4. **`finish`** runs after the pull request merged. On `finished: false`, report
   the `reason` and the `command`, and go on: the change landed.

**After a `failed` result**, never try again before the cause is corrected. Then
the same `close` call lands the change, with no new `open`. On `unpushed`, the
merge commit is already on the local `<b>`: stop, and report
`git push origin <b>`, run from the main checkout. After that push, the same
`close` call does not merge again: it removes the worktree and the branch.

**The time it takes.** `open` runs a full setup and `close` runs every hook over
the whole tree: minutes each in a large repo. Run each call in the background and
wait for its end — a subagent that cannot be notified waits with `TaskOutput` —
or give it the longest timeout that the shell takes. A call that is killed can
stop in the middle of a landing.

**Waiting on a pull request.** Wait with **one background watch**, never with a
foreground loop or a call that blocks past the shell's limit:

```sh
until state=$(mise x -- gh pr view <url> --json state --jq .state) && [ "$state" != OPEN ]; do sleep 60; done; echo "$state"
```

The session is notified when it ends. A subagent that cannot be notified
runs the same loop in the foreground, each call below the
shell's limit (`timeout 540 sh -c '<the loop>'`), again and again until the state
is not `OPEN`. A run of `/vwf:execute` releases its landing lock during the wait.
Tell the user in one line the URL, and that the write waits on it.
Then:

- `MERGED` → `finish`, then go on as after `landed: true`.
- `CLOSED` → the write did not land. Whether the branch is deleted is the user's
  call: say so, and stop as the caller says for a failed write.

When `url` is `null`, name the pushed branch and `<b>`, ask the user to open the
pull request, and wait for their word that it merged before `finish`.

**The callers:**

| Caller                                                                   | Branch name                | Message                                                      |
| ------------------------------------------------------------------------ | -------------------------- | ------------------------------------------------------------ |
| `plan.mjs claim`, inside `start.mjs`                                     | `vwf-claim-<plan name>`    | `docs: plan queue — <folder> running`                        |
| `plan-management` `unclaim`; `plan.mjs claim` when the member landing fails | `vwf-unclaim-<plan name>`  | `docs: plan queue — <folder> unclaimed`                      |
| `/vwf:execute` completion                                                | `vwf-complete-<plan name>` | `docs: plan queue — <folder> complete`                       |
| `/vwf:plan`, `/vwf:change-plan` hand-off                                 | `vwf-approve-<plan name>`  | `docs: plan — <slice> — approved, …` / `docs: change plan — …` |

`plan.mjs claim` reads a conflict on `docs/plans/index.json` as a lost claim only
when the row of its plan no longer reads `APPROVED` at the new tip. Else it makes
the claim again, five times at most.

## The lock

A run locks its worktree as soon as it exists, so that no cleanup removes it:

```sh
git worktree lock --reason 'vwf: <branch>' <path>
git worktree unlock <path>
```

Read `git worktree list --porcelain` first; it shows `locked <reason>`:

- **Not locked** → lock it.
- **Locked with this reason** → it is the run's own lock. That is no error; go
  on.
- **Locked with another reason** → it is not vwf's. Leave it, and say so.

The lock stays until the completion write of the run landed. The merge and that
write run with the worktree locked, and only *Land*, step 4, after them unlocks
it. A paused, blocked or stopped run, and a run that does not merge, keeps the
lock.

**The worktree of a dead plan** is the one exception to whose lock it is: the
session of `/vwf:execute` that wrote the completion of that plan unlocks and
removes its worktree, right after that write landed. The steps are in *A dead
lock* of the reference *sessions* of the `execute` skill.

## Update a long run

A run stays current with the integration branch between its waves. The steps are
in the reference *update* of the `execute` skill; the rule is:

- After each wave closes, except the last, and at its landing, the run calls
  `mise x -- mise run git:worktree:update` in its worktree. The task merges and
  never rebases, so every recorded commit id stays correct.
- Before it, the run commits the open edits of its plan folder. With other
  uncommitted edits in the tree, it runs no update until they are committed.
- When a repository moved, the run runs `gates.wave` once before the next wave, and
  the plan gate at the landing.
- A run with no commit of its own can get a fast-forward. The base of its commit
  range is then the new HEAD.
- **On a conflict**, one agent makes the merge by hand with the `ref` that the
  task names, and resolves each conflict whose intent is clear on both sides.
  When the intent is not clear, the run asks the user. With no answer, it aborts
  that merge, records an open gap and goes on without the update. At the landing
  it stops in place of going on.
- An agent that fails two times, or whose merge a hook refuses and it cannot
  correct, counts as no answer. No merge stays open. The run closes the gap when a
  later update merges the same files.
- A pause, or a resume that finds that merge open, aborts it first. The next
  update finds the conflict again.

When the port is absent, print the hint of *The git ports* once, and go on
without the update.

## Cleanup

`git:worktree:clean` removes the finished worktrees and branches of the repo and
of each member. Run it from the main checkout of the base repo, with no question:

```sh
mise x -- mise run git:worktree:clean
```

It runs after a green landing and in `/vwf:handoff`. `/vwf:doctor` runs it
with `-- --dry-run` only, and shows the rows as information. A locked worktree
always stays.

It prints JSON Lines, one object for each item:
`{repository, kind, path?, branch?, result, reason?, lock?}`. `kind` is
`worktree`, `branch`, `folder` or `repository`; `lock` is the reason text of a
locked worktree. The report has one line for each item:

- `removed` — the item;
- `kept` — the item and its `reason`;
- `reported` and `failed` — the item and its `reason`.

Exit 1 is a warning, never a stop. Never remove a kept item by hand. When the port
is absent, print the hint of *The git ports* once, and go on.

## Never

- `--force`, `--no-verify`, `reset --hard` or a force push.
- A direct commit on a core branch, except when the user refused the worktree
  **and** the landing model of that branch is `direct-commit`. When the user
  refused and the model is another one, make no commit: say why. **The one
  exception** is the first commit of a repo that has no commit: `/vwf:init` makes
  it in place, on the branch that `git init` made, under any landing model, with
  `SKIP=no-commit-to-branch` for that commit only. It skips no other hook.
- `--amend` after a failed hook.
- A change of the git config.
- `git merge --abort` in the main checkout, except by `/vwf:execute` for a merge that
  it began, or that a dead run left, under its landing lock (*Land*).
- The deletion of an unmerged branch or of a remote branch by hand, or any other
  destructive command, unless the user asks for it.
