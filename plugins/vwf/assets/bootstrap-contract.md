# The bootstrap Contract

**How a plugin reaches bootstrap.** vwf cites this file wherever a skill needs
a bootstrap fact. stackgen carries the same body, less two parts: the one
exception below (the `/vwf:execute` progress pane) and the section
`## The git ports`. It is in stackgen's own `assets/bootstrap-contract.md`,
because `${CLAUDE_PLUGIN_ROOT}` names only the plugin it is read in.

A plugin reaches bootstrap only through its CLI and the JSON contract it
prints. It never reads or writes a file in `.config/bootstrap/` directly, and
never falls back to reading one; it may stage such a file with git.

**The one exception** is vwf's `/vwf:execute` progress pane, which runs no
`bootstrap` command: it reads the `[members.*]` and `[home]` tables of
`.config/bootstrap/repo.toml` itself, with a small TOML read, to find a plan's
member repos. It writes no file of the repo, and keeps one copy of the backlog
in the store of the plugin. The commands it runs are `git rev-parse`, `tail`
for a large log, and, when a person opens it, `claude agents` and `ps`, to test
whether a session is live. In each session it also runs `gh repo view`,
`gh project list` and `gh project item-list`, to read the backlog. With no
`repo.toml`, it reads the repo as a base. Every other reader of those keys runs
`bootstrap config get`.

## The contract check

Before a skill uses a bootstrap fact, it runs:

```sh
mise x -- bootstrap contract --json
```

or `bootstrap contract --json` when mise has no pin for it. The check passes
when the command runs, `data.versions` of its output holds `1`, and
`data.cli_version` is 7.0.0 or newer. A local build reports `dev`, and passes.

When the `bootstrap` command is absent, `data.versions` has no `1`, or
`data.cli_version` names an install older than 7.0.0, the skill stops with
this hint, word for word:

> bootstrap 7.0.0 or newer is required: install it as bootstrap's README says
> (https://github.com/virajp/bootstrap)

`/vwf:doctor` reports the same stop as a blocking finding.

## The shaped test

A repo is shaped when

```sh
bootstrap config get repo.format --json
```

prints an envelope with `ok` true. Code 2 means the repo is not shaped, is in
the old form, has both forms, or has a broken folder; the envelope's `errors`
text tells which (`run bootstrap migrate`). On a code 2, a caller that reports
it shows the `errors` messages as bootstrap gives them, and writes no text of
its own per case. Each caller then:

- `/vwf:init` takes code 2 as the answer *not shaped*, and runs
  `bootstrap migrate` for that repo.
- `/vwf:setup` shows the messages and offers `/vwf:init`, which runs
  `bootstrap migrate`.
- `/vwf:recall` shows the line and goes on.
- `/vwf:doctor` reports a blocking row.
- `/stackgen:stackgen-stack-template` shows the messages and stops the whole
  landing set before anything is written.
- `/stackgen:stackgen-sync` reports the messages and offers no bootstrap line.

A failed contract check is not this case: it still stops.

## The envelope

Every `--json` command prints one compact object on stdout, on one line:

```text
{"contract":1,"command":"config get","ok":true,"code":0,"data":{...},"errors":[],"warnings":[]}
```

- `contract` is the contract version; `command` is the full command words
  (`config get`); `ok` is true only when `code` is 0; `data` is the result,
  `null` when the command fails before it has one.
- Human lines go to stderr. The process exit code equals `code`.
- Each item of `errors` and `warnings` is `{code, message, path}`; `path` is
  left out when no file is known. A list is always `[]`, never `null`.

| Code | Meaning                           |
| ---- | --------------------------------- |
| 0    | ok                                |
| 1    | failure                           |
| 2    | usage or config error             |
| 3    | a name bootstrap does not know    |
| 5    | the clone is stale and offline    |

## The calls the plugins use

- `bootstrap contract --json` — the contract versions and the CLI version.
- `bootstrap config get|set|unset <key> --json` — read or write one repo
  value; `releases.<project>` keeps the higher level on `set`.
- `bootstrap describe --json` — the repo facts, tools, members and ports.
- `bootstrap catalog --json` — the tools, categories and packs it ships.
- `bootstrap check --json` — the stages of the repo check and their findings.
- `bootstrap sync --dry-run --json` — what a sync would change.
- `bootstrap migrate --json` and `bootstrap add tool <name> --json` — first
  with `--dry-run`, then with `--yes`.
- `--answer <tool>.<key>=<value>` — gives one answer to a question; repeats.

With `--json`, `add`, `remove`, `replace`, `migrate` and `detect --add` need
`--yes` or `--dry-run`, else they stop with code 2. `config set`,
`config unset` and `sync` need neither. A pending question stops a `--yes` run
with code 2 and is listed in `data.plan.pending`.

## Passing values

`bootstrap config set` takes the value as one positional argument, with no
stdin or file form. A value or a name can come from a cloned repo, so a shell
metacharacter in it can run as a command. Every bootstrap write follows the
rules below, and the name check also covers every read whose key is built
from a name.

**Values.** These rules apply to the value argument of `bootstrap config set`
and to each `--answer <tool>.<key>=<value>` argument of `bootstrap migrate`,
`bootstrap add tool` and `bootstrap remove tool`, whatever the source of the
value:

1. **Refuse.** When the value holds a backslash, a newline or another control
   character, stop that one write: report the key, and write nothing for it.
   In fish, a backslash inside single quotes escapes the next quote, so the
   quoting below is not safe for such a value.
2. **Serialize.** For `config set`, encode a list or a table as JSON. Pass a
   scalar, free text included, as its raw text, and never encode it as a JSON
   string: bootstrap then stores the double quotes too. An `--answer` value is
   never JSON: pass it in the form that `bootstrap questions --json` shows for
   that question.
3. **Quote.** Replace each `'` with `'\''`, then wrap the whole value in
   single quotes. For `--answer`, wrap the whole `<tool>.<key>=<value>`
   argument as one single-quoted word: `--answer '<tool>.<key>=<value>'`.
   Never pass a value unquoted or in double quotes.

For example, the JSON value `{"folder":"it's"}` is written as
`'{"folder":"it'\''s"}'`. Without a backslash or a control character, this
form is the same in sh, bash, zsh and fish, and bootstrap stores the value
exactly, with no command run inside it.

**Names in a key.** This check covers every bootstrap call whose key is
built from a name: the writes, and the reads `config get` and `config unset`
alike. A name that becomes one segment of a key path contains only letters,
digits, `_` and `-`. A `.` is not allowed, because it splits the
path into a nested key. The key shapes are:

- `repo.members.<name>`, and the `<field>` of `repo.members.<name>.<field>`;
- `repo.projects.<name>`, and the name of
  `config unset repo.projects.<old name>`;
- `tools.<tool>.projects`;
- `releases.<key>`;
- `repo.branches.<b>`, the `<b>` of `repo.branches.<b>.landing`;
- the `<env>` and the `<project>` of `repo.deploy.<env>.<project>`.

Check each name before the call. A bad name stops that one call with a report
that names it, and nothing is run for it. A `.` stays allowed
inside a JSON value, for example in the `<name>@<marketplace>` keys of
`tools.claude.plugins.project`.

**Tool names.** A tool name given to `bootstrap add tool` or
`bootstrap remove tool` passes the name check above, and is also a `name` of
`data.tools` of `bootstrap catalog --json`. A name that fails either check
stops that one write with a report that names it, and nothing is written for
it.

**Printed commands.** A command that a skill or a script prints for the user
to run by hand follows the same quoting and the same name checks. When a name
fails, print no command for it: name it, and say why. A command that shows
only placeholders, for example `bootstrap add tool <tool>`, is a form: whoever
fills it in applies these rules to the real values and names.

A skill that writes to bootstrap cites this section at the step that builds
the command.

## The git ports

Every git action of vwf that lands, cuts or removes a branch's worktree runs
through bootstrap's git tasks, never raw git in their place. Check and quote each
name and message in them per *Values in a command* of
`${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`:

- `git:merge:<branch>` — lands a branch on the core branch `<branch>`, under
  that branch's landing model, `repo.branches.<branch>.landing`:
  `mise x -- mise run git:merge:<branch> -- <source>`.
- `git:worktree:create` —
  `mise x -- mise run git:worktree:create -- <name> --from <base> --no-setup`.
- `git:worktree:setup` — sets up a fresh worktree, run inside it.
- `git:worktree:delete` — `mise x -- mise run git:worktree:delete -- <name>`.
- `git:land:open` — makes a locked worktree for a write to a core branch:
  `mise x -- mise run git:land:open -- <name> --into <branch>`.
- `git:land:close` — commits that write and lands it:
  `mise x -- mise run git:land:close -- <name> --into <branch> --message <text>`.
- `git:land:abandon` — drops it:
  `mise x -- mise run git:land:abandon -- <name>`.
- `git:land:finish` — cleans up after its pull request merged:
  `mise x -- mise run git:land:finish -- <name> --into <branch>`.
- `git:worktree:update` — merges the core branch into the worktree it runs in:
  `mise x -- mise run git:worktree:update`.
- `git:worktree:clean` — removes the finished worktrees and branches of the repo
  and its members: `mise x -- mise run git:worktree:clean`, with `-- --dry-run`
  to change nothing.

A repo has a port when `bootstrap describe --json` lists it in `data.ports`
with `present` true. When a port a skill needs is absent, the skill stops with
this hint, word for word:

> the repo has no bootstrap git task for this step: run `bootstrap migrate`

`git:worktree:update` and `git:worktree:clean` are softer: when one is absent,
the skill prints the same hint once and goes on without that step. The ports, and
not the CLI version, show which tasks a repo has: the tasks come with the catalog
and not with the engine.

### The JSON of the git tasks

The six tasks `git:land:*`, `git:worktree:update` and `git:worktree:clean` print
JSON. How vwf acts on it is `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`. A key
marked `?` is absent when it has no value.

**Common.** Each task works in the repo that the call runs in, also in a
submodule. stdout holds only the JSON; all other text is on stderr. Exit 2 is a
usage error, or a failure with no result below: stdout is empty, and stderr has
the reason and names each item that stays. A call from a shell in a submodule of
that repo is also exit 2. Paths are absolute, and commit ids are full.

**`git:land:*`** always print one JSON object:

| Task      | Output                                                                                                   | Exit |
| --------- | -------------------------------------------------------------------------------------------------------- | ---- |
| `open`    | `{worktree, branch, into, base, warning?}`                                                               | 0    |
| `close`   | landed: `{landed: true, commit, warning?}`                                                               | 0    |
|           | request: `{landed: false, kind: "pr", url, branch, warning?}`, `url` a string or `null`                   | 1    |
|           | conflict: `{landed: false, kind: "conflict", files, reason, warning?}`                                   | 1    |
|           | failed: `{landed: false, kind: "failed", reason, unpushed?, warning?}`                                   | 1    |
| `abandon` | `{abandoned: true, branch, warning?}`                                                                    | 0    |
|           | refused: `{abandoned: false, branch, reason}`                                                            | 1    |
| `finish`  | `{finished: true, warning?}`                                                                             | 0    |
|           | `{finished: false, reason, command}`                                                                     | 1    |

- Each task takes the branch name, never the worktree path.
- `base` is the ref: `origin/<into>`, or `<into>` with no remote.
- A `warning` of `open` means that the setup failed; the worktree is usable. An
  `open` that fails removes what it made, and exits 2.
- The message is one argument, and must not start with `-`.
- The same `close` call continues after a `failed` result whose cause is
  corrected, with no new `open`. After `unpushed` and a push by hand, it does not
  merge again: it removes the worktree and the branch.
- `close` works only on a branch that `open` made; another branch gives `failed`.
- A refused `abandon` keeps the worktree. `finish` gives `finished: false` with
  the command when a worktree or the branch cannot be removed.
- `open` locks its worktree with the reason `git:land: <branch>`. `close`,
  `abandon` and `finish` unlock it.

**`git:worktree:update [--no-setup]`** runs in the worktree and merges the core
branch; it never rebases. It prints one JSON object when stdout is not a terminal:
`{repositories: [...]}`. Each entry has:

| Key               | Value                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------- |
| `path`, `branch`  | the worktree and its branch                                                                   |
| `type`            | `root`, `submodule` or `sibling`                                                              |
| `ref?`            | the merged ref, for example `origin/develop`; a merge by hand uses the same                   |
| `result`          | `moved`, `current`, `conflict`, `skipped` or `failed`                                         |
| `before`, `after` | the HEAD ids; when `moved`, `after` is the merge commit, or the new tip after a fast-forward  |
| `files?`          | the conflict files, only on `conflict`                                                        |
| `reason?`         | on `conflict`, `skipped` and `failed`                                                         |
| `pushed`          | true only under the `pr` landing                                                              |
| `setup`           | `ran`, `failed` or `skipped`                                                                  |
| `warning?`        | for example a failed push, or the end of a failed setup                                       |

- Exit 0 when each result is `moved` or `current`, else 1.
- On a conflict the task aborts that merge, so the worktree is clean.
- A failed fetch is the result `failed`. `ref` is absent only when the values of
  the repository cannot be read.
- When a submodule stops, its outer worktree is `skipped`; a sibling moves.
- The task commits no submodule pointer; that is a step of the landing.
- A failed check before the first change moves nothing: the cause is `failed`, the
  others are `skipped`. Uncommitted changes are such a cause.
- It refuses only a lock whose reason starts with `git:land: `.

**`git:worktree:clean [--dry-run]`** prints JSON Lines when stdout is not a
terminal, one line for each item:
`{repository, kind, path?, branch?, result, reason?, lock?}`.

- `repository` is the path of the main checkout. `kind` is `worktree`, `branch`,
  `folder` or `repository`.
- `result` is `removed`, `would-remove`, `kept`, `reported` or `failed`;
  `would-remove` comes only with `--dry-run`.
- `reason` is absent only on `removed` and `would-remove`. `lock` is the reason
  text of a locked worktree.
- It covers the repo and each member. It keeps a worktree that is locked, that had
  a commit, merge or checkout in the last 24 hours, or that has unmerged commits,
  uncommitted or untracked files, submodule commits that are not on origin, or a
  process in it.
- It deletes a finished local branch, and never a branch on origin. It keeps each
  branch that `git:land:open` made until `git:land:finish` runs.
- A removed worktree and its branch give two lines. The kind `repository` is one
  `failed` line, the only line of that repository: its fetch failed, or its values
  cannot be read.
- Exit 0 also when items stay. Exit 1 when a fetch or a removal failed, or when
  the values of a repository cannot be read.

**The two older worktree tasks** print no JSON. `git:worktree:delete` refuses a
locked worktree with exit 1. It removes the worktree, then deletes the branch only
when its commits landed. It also refuses submodule commits that are not on origin,
a submodule stash, and a changed copy of a file that `git:worktree:create` copied.
`git:worktree:create` pushes the new branch when the landing of the integration
branch is `pr`; in each other case the branch stays local.
