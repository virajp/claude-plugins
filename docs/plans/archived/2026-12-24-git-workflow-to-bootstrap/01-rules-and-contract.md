# U1 — The git rules and the contract

- **Read first:** every owned file, and the four Markdown files of
  `plugins/vwf/skills/git-workflow/`, whose rules this unit condenses. U5
  deletes that folder in the next wave.
- **Lazy-load:** `plugins/vwf/skills/plan-management/references/plan-index.md`.

## Ruling

- **D1:** "bootstrap owns it: the user-level skill git-workflow and the git:*
  tasks. vwf deletes its skill /vwf:git-workflow, with its references and
  land.mjs."
- **D2:** "When the session's skill list holds git-workflow, vwf calls it with
  declared preferences. When it does not, vwf follows
  plugins/vwf/assets/git-rules.md. Both paths run the same git:* tasks. vwf
  works whether or not the skill is available, and never asks for it. On each
  call vwf declares that it updates the work branch itself. A caller that
  isolates without a question today declares that and its branch name. Each
  other caller asks the user for the worktree as today, before the call, and
  declares the answer. So the skill makes no direct commit on a core branch
  unless the user refused the worktree."
- **D3:** "Through git:land:open, git:land:close, git:land:abandon and
  git:land:finish, never a direct commit. The queue scripts call them through
  one small library, plan-management/scripts/lib/land.mjs, which only starts the
  task and reads its JSON."
- **D4:** "A run locks its worktree with git worktree lock and the reason `vwf:
  <branch>` as soon as it exists. The lock stays until the landing is green: the
  merge runs with the worktree locked, and only the removal after it unlocks. A
  paused, blocked or stopped run, and a run that does not merge, keeps the
  lock."
- **D5:** "After each wave closes, except the last, the run calls
  git:worktree:update in its worktree. It merges the core branch, so every
  recorded commit id stays correct. When a repository moved, the run runs
  gates.wave once before the next wave. Before each update the run commits the
  open edits of its plan folder. When other uncommitted edits are in the tree,
  for example those of a unit that died, it runs no update until they are
  committed. A run with no commit of its own can get a fast-forward: the base of
  its commit range is then the new HEAD."
- **D6:** "The run dispatches one agent that makes the merge by hand with the
  ref that the task names, and resolves each conflict whose intent is clear on
  both sides. When the intent is not clear, the run asks the user. With no
  answer, it aborts that merge, records an open gap and goes on without the
  update. An agent that fails two times, or whose merge a hook refuses and it
  cannot correct, counts as no answer: no merge stays open. The run closes the
  gap when a later update merges the same files. A pause, or a resume that finds
  that merge open, aborts it first; the next update finds the conflict again."
- **D8:** "git:worktree:clean runs after a green landing, at the exit of
  /vwf:execute all, and in /vwf:handoff, with no question. The report names each
  item removed, and each item kept with its reason. /vwf:doctor runs it with
  --dry-run only and shows the rows as information. The exit of all runs it at
  each outcome, also after a stop or a no: a locked worktree always stays."
- **D9:** "By the ports of bootstrap describe --json, as for the present git
  tasks. The minimum bootstrap version stays 7.0.0, because the tasks come with
  the catalog and not with the engine. A missing git:land:* port stops the step
  with the hint of the contract. A missing git:worktree:update or
  git:worktree:clean port prints that hint once, and the run goes on without
  that step."
- **D10:** "The landing of the integration branch in repo.toml decides. Under
  pr, git:worktree:create pushes the branch and each commit is pushed after it
  is made. Under direct-merge or direct-commit the branch stays local until its
  landing. This replaces the rule that vwf never pushes a run branch before the
  landing. vwf still never merges before the landing. The rule holds for each
  vwf skill that works in a worktree, not only for a run. A push that fails is a
  warning: the next commit pushes again, and the landing pushes the branch
  itself. In /vwf:init the user's answer wins: after the answer commit, init
  pushes no commit, also under pr."
- **D11:** "The run always lands with the worktree kept, on both paths, and then
  removes it itself. Under a direct landing, it unlocks the worktree and removes
  it at once with git:worktree:delete. Under pr, it unlocks the worktree and
  leaves it for review corrections, and the cleanup removes it after the pull
  request merges. A refused removal is a warning."
- **D13:** "The section The contract of bootstrap in index.md. It is the JSON
  contract of bootstrap's plan 2026-12-24-git-workflow, approved on 2026-12-24.
  When a unit finds a field that the section does not give, it returns a
  QUESTION and does not guess."
- **D14:** "repo.default_branch when it has a value, else develop when
  repo.core_branches has it, else main. It is the rule that the git tasks use,
  so an update, a push and a landing always name the same branch. (Decided by
  the planner.)"

## Edits

1. **`plugins/vwf/assets/git-rules.md`** — new. It opens with what it is: how a
   vwf skill does git work. The other units cite these exact headings, so write
   each one word for word, as an H2:
   - `## The two paths` — the test (the session's skill list holds a skill named
     `git-workflow`, with no plugin prefix), then D2. With the skill: call it with
     the declared preferences. Without it: the sections below. A subagent makes the
     same test for itself. Never stop, and never tell the user to install the
     skill. The sections *A write to a core branch*, *The lock* and *Cleanup* hold
     on both paths.
   - `## Declared preferences` — the words a caller can declare, and what each
     means: *isolate without a question*; *the branch name*; *commit only* (commit,
     push only under the `pr` landing, never merge); *land and clean without a
     question*; *land and keep the worktree*;
     *the caller updates the work branch itself* (no `git:worktree:update` by the
     skill). State what each vwf call declares (D2). A preference never lifts a safety
     rule. With no preference, ask before a merge and before a push that the
     landing model does not already decide.
   - `## The integration branch` — D14, read with
     `bootstrap config get repo.default_branch --json` and
     `bootstrap config get repo.core_branches --json`. Then the landing model,
     `repo.branches.<b>.landing`, with a missing key read as `direct-merge`.
   - `## Isolate` — work in a worktree of the outermost superproject, never of a
     submodule; a sibling member is its own; a `folder` member is the base's. Keep
     the detection of an existing worktree and the submodule guard, in short
     form. The commands: `git:worktree:create -- <name> --from origin/<into>
     --no-setup`, then `git submodule update --init --recursive` when
     `.gitmodules` exists, then `git:worktree:setup` under `MISE_ENV=dev`. Never
     a worktree tool of Claude Code.
   - `## Commit` — the present step 3 in short form: `code:precommit` two times
     before the stage, `git add` with explicit paths, the types and scopes of
     `.config/git-conventional-commits.yaml`, `mise x -- git commit`, a new commit
     after a failed hook. Then D10: under the `pr` landing of the integration branch,
     `git push --set-upstream origin <branch>` after each commit, which also works
     when the first push failed.
   - `## Land` — submodules first, then `ops: update submodule pointers`, then
     `git:merge:<b> -- <branch>` from the worktree; a conflict in the main
     checkout is a hard stop that leaves the merge for the user; then D11. After a
     direct landing of a branch that is also on `origin`, name that remote branch in
     the report and do not delete it.
   - `## A write to a core branch` — D3, the four tasks, each result of
     `git:land:close` and what a caller does for it, the pull request wait (move
     the present text of `protected-branch.md`, *Waiting on a pull request*, and
     *Acting on a failed result*, with the new task names), the time that a call
     takes, and the present caller table with its branch names and messages.
     `finish` takes the branch name and runs in the main checkout.
   - `## The lock` — D4, with the commands `git worktree lock --reason
     "vwf: <branch>" <path>` and `git worktree unlock <path>`. Locking a worktree
     that already has this reason is not an error: read
     `git worktree list --porcelain` first. A lock with another reason is not
     vwf's: leave it, and say so.
   - `## Update a long run` — D5 and D6 as the rule. The steps are in execute's
     reference *update*, which U3 writes. Name it in words, with no
     `${CLAUDE_PLUGIN_ROOT}` path: the file does not exist when U1 is committed.
   - `## Cleanup` — D8: the command, the JSON Lines fields, and the report: one
     line for each `removed`, `reported` and `failed` item, and one line for each
     `kept` item with its `reason`. Exit 1 is a warning, never a stop. Never remove
     a kept item by hand.
   - `## Never` — no `--force`, `--no-verify`, `reset --hard` or force push; no
     direct commit on a core branch, except when the user refuses the worktree and
     the landing of that branch is `direct-commit`; no `--amend` after a failed hook; no change of
     git config; no `git merge --abort` in the main checkout.
2. **`plugins/vwf/assets/bootstrap-contract.md`** — in *The git ports*, add the
   six new ports with their commands, in the form of the present list, and
   `git:worktree:update` and `git:worktree:clean` with D9's softer rule. Add one
   subsection, `### The JSON of the git tasks`, that carries the fields and the exit
   codes of *The contract of bootstrap* of the plan's `index.md`. The version
   text stays 7.0.0. The sentence about stackgen's copy stays true: that copy has
   no *The git ports* section.
3. **`plugins/vwf/assets/docs-sync.md`**, **`membership.md`** and
   **`vwf-config.md`** — replace each mention of `/vwf:git-workflow` or
   `git-workflow` with a citation of
   `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`. Keep each rule around it.

## Verification

- `mise x -- mise run code:lint --all` and `mise x -- mise run p:plugins:check`.
- `grep -rn "vwf:git-workflow\|land\.mjs" plugins/vwf/assets/{git-rules,bootstrap-contract,docs-sync,membership,vwf-config}.md`
  prints only the line about the queue library in `git-rules.md`, or nothing.
- Each H2 above is in `git-rules.md`, spelled the same.
- Every present rule of the deleted skill is in `git-rules.md`, in a `git:*`
  task of the contract, or named in a `DECIDED:` line with the reason that it
  goes. Check them one by one.

## Guardrails

- Do not touch `plugins/vwf/assets/execute-stages.md`: U3 owns it.
- Do not touch `plugins/stackgen/**`.
- Name no technology that vwf does not name now, except the bootstrap tasks.
- Match the fold width of the file by hand: dprint does not format it.

## Commit

`feat: add the git rules and the contract of the bootstrap git tasks`
