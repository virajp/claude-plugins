# U3 — The run: lock, update, review range, landing and cleanup

- **Read first:** every owned file that `grep -rln
  "git-workflow\|land\.mjs\|worktree\|git merge\|\.\.HEAD\|branch delta"` finds
  in the owned paths, top to bottom, before editing.
- **Lazy-load:** the four Markdown files of `plugins/vwf/skills/git-workflow/`,
  which U5 deletes in the next wave.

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
- **D7:** "Only the run's own commits on the first-parent line, and each file
  that a merge commit resolved differently from both its parents. The changes of
  the core branch are not the run's. A conflict resolution, or a fix after an
  update, that lands after the last review row that covers its unit starts a
  late re-run of that row, as a late loop-back does. A resume finds that owed
  re-run from git: a merge commit after the row's recorded end that resolved a
  file of a covered unit. When it is not clear that the re-run was done, it runs
  again. In a plan with no review row, the wave review of the next wave examines
  a conflict resolution."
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
- **D17:** "At Setup, the update of a reused worktree runs no gate of its own.
  The preflight that follows is its gate, and a red line stops the run by the
  preflight rule. An unclear conflict there with no answer keeps the present
  rule: abort the merge, keep the worktree, set the folder BLOCKED and stop,
  because no work of that plan is lost. When the task is absent there, the
  present plain git merge of the integration branch stays. When it gives failed
  or exit 2, the folder is BLOCKED and the run stops, because the worktree can
  lack the plan. (Decided by the planner.)"

## Edits

`git-rules.md` below is `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`, which U1
writes in this wave. Its H2 headings are: *The two paths*, *Declared
preferences*, *The integration branch*, *Isolate*, *Commit*, *Land*, *A write to
a core branch*, *The lock*, *Update a long run*, *Cleanup*, *Never*.

1. **`references/update.md`** — new: the update of a run between waves (D5, D6).
   In order:
   1. When it runs: after a wave closed, its late re-runs and its last folder
      commit included, and before the next wave. Never after the last wave, never
      with a unit in flight. First commit the open edits of the plan folder,
      `docs: plan state — <folder> wave <n>`, also between the two updates of step 6.
      With other uncommitted edits in the tree, skip the update and print a
      `warning`; the next wave tries again. On a resume it runs once before the first
      wave that is left, by the same rule.
   2. The call, from the worktree: `mise x -- mise run git:worktree:update`, its
      stdout read as JSON, in the background or with the longest timeout.
   3. Every entry `current` → go on. No gate runs.
   4. An entry `moved` → log it, print a `warning`, and run every line of
      `gates.wave` once. A `setup` that reads `failed` is printed; the gate is the
      judge. A red line is handled as step 5 of `waves.md` handles one: the unit
      whose `owns` covers the failing path is re-dispatched; with no such unit, ask
      per `questions.md`.
   5. An entry `conflict` → dispatch one `general-purpose` agent with the entry's
      `path`, `ref` and `files`, the plan's `decisions` and the unit files whose
      `owns` cover those files. It runs `git merge <ref>` in `path`, keeps the
      intent of both sides, stages the files it resolved and commits with
      `mise x -- git commit --no-edit`. It returns `RESOLVED: <path> — <how>` per
      file, or `UNCLEAR: <path> — <the two intents>` and leaves that merge open. On
      `UNCLEAR`, the run asks the user per `questions.md`, then resumes the agent
      with the answer. With no answer, run `git merge --abort` in that worktree,
      append one `open` gap that names the files, and go on.
   6. After a merge by hand, run `git:worktree:setup` in that worktree. Under the
      `pr` landing, push the branch. When a submodule was the conflict, run the
      update once more, since its outer worktree was `skipped`. Then run
      `gates.wave` as in step 4. The agent failed: dispatch it one more time, then do
      as for no answer (D6). Never leave a merge open.
   7. An entry `failed`, or exit 2 → print the reason, log it, and go on; the next
      wave tries again. When the last update of the run failed, the final report
      names it. It is not a gap.
   8. The port is absent → print the hint of *The git ports* once for the run, and
      go on.
   9. The log: run the task through `log.mjs run --event update --wave <n> --`,
      which passes its stdout unchanged, and add that line to `action-log.md`.
   10. At Setup, D17: no `gates.wave`, no re-dispatch, and its own rules for an
       absent task, a `failed` result and a conflict.
   11. A resolution by hand, or a fix from the gate, on files of a unit that no later
       `review` row covers starts the late re-run of D7.
   12. After an update that merged, close each open gap of an earlier unclear
       conflict whose files are now merged.
2. **`references/waves.md`** — add step 8, the update, that cites `update.md`.
3. **`references/setup.md`** — step 1: isolate per `git-rules.md`, *The two paths*,
   with the preferences *isolate without a question*, the branch name and
   *commit only*, and the update preference of D2. Remove "never merge or push" in favour of D10's words. Then lock
   the worktree (D4), before `plan-management status`; a resume locks one that is
   not locked. For a `sibling` member, lock the member's worktree. Under an `all`
   override, a reused shared worktree is brought current with `update.md` in place
   of `git merge <integration branch>`; its unclear conflict with no answer is the
   present hard halt: abort that merge, keep the worktree, mark the folder
   `BLOCKED`.
   Also **`references/questions.md`**, *No one to answer*: an update conflict of a
   `W<n>` owner is an exception. Append the gap as step 1 there says, skip no unit,
   and go on. A resume asks it again only when its first update has the same
   conflict; else it closes the gap.
4. **`references/rules.md`** — *All git through …* cites `git-rules.md`. The list
   of exceptions becomes: the claim and completion writes, the staging discipline,
   the lock and unlock, and `git merge` with its `--abort` in `update.md`. The entry
   for `git worktree remove` goes. The preferences are *isolate without a question*
   and *commit only*. The rule on push follows D10.
5. **`references/review-unit.md`** and **`references/edit-unit.md`** (D7):
   - The row's file list is the union of
     `git log --first-parent --no-merges --name-only --format= <from>..<to>` and,
     for each merge commit of `git log --first-parent --merges --format=%H
     <from>..<to>`, of `git diff-tree --cc -r --name-only --no-commit-id <merge>`.
   - `<base>` is the HEAD of the worktree when the run starts its first wave. After a
     fast-forward with no commit of the run, it is the new HEAD (D5).
   - The commit → unit map reads `git log --first-parent --no-merges
     <base>..HEAD`. A file that only a merge resolved goes to the unit that last
     touched it on that list, else to the unit whose `owns` covers it, else it is
     `(unmapped)`. A merge commit is never refused at map time.
   - *Late loop-backs re-run the last row* gets D7's trigger. The range of that
     re-run starts at the parent of the update's merge commit, and its file list
     follows the same union.
   - An engine finding on a file that the range changed only through the core
     branch is dropped, unless it names a change of the run as its cause. Count the
     dropped findings in the round's `row` event.
   - The wave diff is the same union over `<last green commit>..HEAD`, and the
     reviewer reads those files with `git diff <last green commit>..HEAD -- <files>`.
     An update does not move
     that start, so a resolution by hand is in the next wave review.
6. **`references/reconcile.md`** — the docs unit gets an explicit range:
   `<merge-base>..HEAD`, `<merge-base>` from `git merge-base <the integration tip>
   HEAD`, so the core changes stay out.
7. **`references/land.md`** — `/vwf:git-workflow` step 4 becomes a landing per
   `git-rules.md`, *The two paths*, with *land and keep the worktree* in every
   case (D11). The worktree stays locked through the merge. After a green direct
   landing, unlock it and run `git:worktree:delete`, save for a shared one; under
   `pr`, unlock it only. The completion write uses `git:land:open`, `close`,
   `abandon` and `finish`, run from the main checkout with the branch name. On
   **no**, the worktree stays locked, and the report prints
   `git worktree unlock <path>` beside the branch. After the completion lands, run
   the cleanup (D8), except under a shared worktree, where the exit of `all` does.
   An abandon that is refused is reported with its `reason`.
8. **`references/claim.md`**, **`references/code-unit.md`**,
   **`workflows/folder.md`**, **`SKILL.md`** (its `depends-on` list too),
   **`agents/execute-runner.md`** and **`assets/execute-stages.md`** — each mention
   of git-workflow, `protected-branch.md` or `land.mjs` becomes `git-rules.md` with
   the section, or the `git:land:*` task. In `claim.md` the pull request wait ends
   with `mise x -- mise run git:land:finish -- <claim.branch> --into <integration>`
   in `<claim.repo>`. `SKILL.md` lists `update.md` in its routing.
9. **`workflows/all.md`** — *The exit*, step 1: when every held plan landed, unlock
   the shared worktree and remove it with `git:worktree:delete`. Run the cleanup at
   each exit (D8). Under `pr`, unlock it and leave it (D11). Otherwise it stays locked,
   and the exit names its path, its branch and the unlock command. A failed removal
   is a warning, not a stop.
10. **`references/final-report.md`** — add the updates that moved or failed, the
    items that the cleanup removed, and those it kept with the reason.
11. **`agents/execute-code-reviewer.md`**, **`agents/execute-security-reviewer.md`**
    and **`assets/templates/plan-folder.md`** — where they define the scope of a
    review as the commit range or the branch delta, add D7: the run's own commits and
    its merge resolutions, given by the dispatched file list. A change of the core
    branch in that range is out of scope. The same for item 10a of
    **`assets/plan-interview.md`**.
12. **`references/pause.md`** and **`references/blocking.md`** — the abort of an open update merge (D6), then one
    sentence each:
    the lock stays, so the cleanup cannot remove the worktree. In the resume steps of
    `blocking.md`, add the owed re-run after a merge resolution (D7).

## Verification

- `mise x -- mise run code:lint --all` and `mise x -- mise run p:plugins:check`.
- `grep -rn "vwf:git-workflow\|protected-branch\.md\|land\.mjs\|git worktree remove" plugins/vwf/skills/execute/{SKILL.md,references,workflows} plugins/vwf/agents plugins/vwf/assets/execute-stages.md`
  prints nothing.
- Each `git-rules.md` section that is cited is one of the headings listed above.
- Each link to `update.md` resolves.

## Guardrails

- Do not touch `plugins/vwf/skills/execute/scripts/`: U2 owns `start.mjs`, and
  no other script changes.
- The daily start stays lean: add no cleanup and no new check to it.
- Never remove or unlock a worktree on a pause, a block or a stop.
- Match the fold width of each file by hand: dprint does not format it.

## Commit

`feat: lock, update and clean the worktrees of a run`
