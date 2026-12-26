# Run-time questions

Read this when a unit or a reviewer returns a `QUESTION` line, or when a stop below holds. The planner
asked every question it could, and recorded each answer in the folder. A run asks only what the plan
missed, and never re-asks a ruling the folder holds. A run takes no assumption.

This file is the one authority for run-time questions. Every other file of this skill cites it.
`log.mjs` below means `node ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/log.mjs`, and `plan.mjs` means
`node ${CLAUDE_PLUGIN_ROOT}/skills/plan-management/scripts/plan.mjs`.

The session question stays as it is, in `SKILL.md`. This file does not govern it.

## What is asked

Every would-be open gap is a question:

- a unit's assumption — the old `GAP:` and `GAPS:` lines;
- an `UNRESOLVED:` ruling;
- a reviewer's or verifier's `SPEC GAPS` or `PLAN GAPS` line;
- a gap that still blocks after three fresh attempts of its loop, and a blocking finding that maps to no
  unit (*A gap that still blocks*, below).

A closed gap is not asked. The run settled it with no ruling owed, and it stays recorded. Examples:

- an Owns widened under the plan's Goal, and the fix applied;
- a finding a later round resolved;
- a citation corrected.

A recorded fact of the run — no harness, no capture, a coverage short of target — is
no question either. It stays an `open` `medium` gap in its usual text form, and is not asked. A small gap
that a loop leaves is an `open` entry too, and never a question during a run.

Three stops are questions too:

| ID | Condition                                                                                                    | The answer                     |
| -- | ------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| H7 | A security or `[breaking-api]` gap of any category is still open after three fresh attempts of its loop      | a fix in a direction, or accept |
| H8 | An uncovered irreversible or outward-facing decision; a wave order the written order cannot settle; blocking format drift | authorises that one action |
| —  | A unit's own Verification fails after the one mechanical re-dispatch, per [blocking.md](blocking.md)         | authorises that one action     |

The run continues after the action. An answer that needs a path outside the unit's Owns widens the Owns
under the existing rule in [the run rules](rules.md). Record the widening as a `closed` gap that names the
decision. H1, H2, H3, H4 and H5 stay stops, per [pause.md](pause.md). The plan's recorded merge `consent`
does not change, and no answer edits it. The landing asks about the consent in one case only, per
*What only the plan session asks*.

**A gap that still blocks.** The rule is *A stalled loop* in `${CLAUDE_PLUGIN_ROOT}/assets/gap-severity.md`:
after three fresh attempts of one loop, ask about each gap that still blocks, one at a time. The question text
names the gap, its category and the attempts made. The options are a fix in the direction that the reviewer
recommends, first, then any other direction, then accept.

- An answer to **fix** runs one fix by a fresh agent with that direction. The direction is in `decisions`, and
  each later prompt for that gap holds it. The loop's count of attempts goes back to zero, and the rounds
  continue.
- An answer to **accept** does all of these, per *Accepting a gap* in the same file:
  1. Append the `decisions` entry, per *Recording*.
  2. Set the gap's open entry to `accepted`, its `text` ended with the reason, or append an entry with that
     state and its `severity` when there is none.
  3. Log its `gap` event, of class `question`.
  4. Write the record `docs/memory/gaps/<date>-<slug>-accepted.md` in the run's worktree, or in the base
     checkout for a `sibling` member. It is committed per *An accepted record* in [reconcile.md](reconcile.md).
- **H7** is this question for a security or `[breaking-api]` gap. Such a gap is always fixed, and this answer is
  the only place where the user can accept it.
- A blocking finding that maps to no unit is asked at once, with the same options, per
  [review-unit.md](review-unit.md).

## The QUESTION block

A unit's return block keeps its `CHANGED:`, `DECIDED:` and `DOCS FALSIFIED:` lines. It has no `GAP:` and
no `UNRESOLVED:` line. Each open question is three lines, `n` counting from 1 in the block:

```text
QUESTION Q<n>: <the question, readable alone>
OPTIONS Q<n>: <option 1, the recommendation> — <consequence> | <option 2> — <consequence> [| <option 3> — <consequence> | <option 4> — <consequence>]
WHY Q<n>: <path:line or plan section> — <why the plan does not decide it>
```

- `OPTIONS` holds two to four options, each with its consequence after an em dash. The first is the
  recommendation.
- A block with no question carries the one line `QUESTION: none`.
- The read-only reviewers and verifiers — code, security, acceptance, ux and the wave reviewer — return
  their `SPEC GAPS` or `PLAN GAPS` points as these lines too.
- A `GAP:`, `GAPS:` or `UNRESOLVED:` line from a folder written before this protocol is read as a
  question with no options. The orchestrator writes the options itself.

**When a unit returns.** A unit completes every edit that does not depend on an answer. Then it returns
all its open questions in one block. It never builds on a part that an answer can change. Its edits stay
uncommitted in the worktree.

## Asking

A subagent cannot wait live: it has no `AskUserQuestion`, and its turn ends with its block. Only the
top session asks the user.

1. Give the question its plan-wide id, per *Ids and owners*.
2. Log its `question` event, per *Recording*, before the ask — whether the ask then succeeds or not.
3. Call `AskUserQuestion` once, for this question alone.
   - Its options are the `OPTIONS` entries, in order. Mark the first `(Recommended)`.
   - Its question text carries the id, the owner and the `WHY` line, so it reads alone.
4. Ask the next question only after this one is answered — one question per call, one at a time.
5. Record the answer per *Recording*, then resume the owner per *Resuming the owner*.

The other units of the wave continue while a question waits. In an open session, wait at the question as
long as necessary, with no timeout. A run that holds the landing lock releases it before it asks, per
*The landing lock* in [sessions.md](sessions.md). No gate and no commit runs while a question of the wave is open, or
while a resumed unit still works — the pre-commit stash can destroy its edits.

With a live parent, step 3 is different: the question goes to the parent, per *With a parent*.

When `AskUserQuestion` is not available, or fails, follow *No one to answer*.

## Ids and owners

A unit's `Q<n>` is local to its block. The orchestrator gives each question a plan-wide id, one past the
highest question id in the plan's action log:

```sh
node ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/log.mjs next-question
```

It prints `Q<n>`, or `Q1` when the log has none, and writes nothing. [The action log](action-log.md)
documents the verb. If it fails, take the id one past the highest `Q<n>` in the folder's `decisions` and
`gaps` text, and continue. The plan-wide id goes into the `question` and `answer` events, the `decisions`
entry, the resume message and, with a parent, the messages. An id never changes: a question
asked again keeps it.

Question ids, and the resume step of *No one to answer*, are the one place a run reads the action log.

**The owner** is the unit the question is about, when there is one — for example, the unit a wave-review
finding names. Otherwise it is the stage: `setup`, `renders`, `acceptance`, `ux`, `reconcile`, `landing`,
or `W<n>` for a wave. The `question` event's `unit` key takes either form,
`^(U[0-9]+|W[0-9]+|setup|renders|acceptance|ux|reconcile|landing)$`.

## Recording

Log each question as it is asked, and each answer once it is recorded. Both events take one JSON object on
stdin, so their strict schemas run:

```sh
node ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/log.mjs event question <<'EOF'
{"id": "Q4", "unit": "U3", "text": "<the question>", "options": "<the raw OPTIONS text>", "why": "<the WHY text>"}
EOF
node ${CLAUDE_PLUGIN_ROOT}/skills/execute/scripts/log.mjs event answer <<'EOF'
{"id": "Q4", "decision": "D45"}
EOF
```

Each answer is one entry appended to the folder's `decisions` list, with the next `D<n>`, one past the
highest:

    plan.mjs append <folder>/index.json decisions --json '{"id": "D45", "decision": "Q4: <the question>", "ruling": "<the answer>", "rejected": "<the options not taken>", "units": ["U3"]}'

- `decision` is the question, led by its id.
- `ruling` is the answer in the user's words.
- `rejected` is the options not taken, joined by `; `, or `none` for a free-text answer.
- `units` is the owner unit, or `[]` for a stage owner.

Word the question and the answer again only for the characters that *Free text in a value* of
[the plan files](plan-files.md) forbids.

The schema does not change. A question is open while its `question` event has no later `answer` event of
the same id — that test alone tells open from answered.

An answer that sets a rule beyond this plan — a convention, a doctrine — also becomes a
`docs/memory/decisions/` file, under the run rule for durable decisions in [the run rules](rules.md) and
`execute-stages.md`. A one-off answer about this plan writes no memory file.

## Resuming the owner

Apply each answer by its owner:

| Owner                                        | What the answer does                                                                                  |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| An `edit` unit, or a `code` unit's coder     | Resume it with one `SendMessage` to its agent id, carrying each question id and its answer            |
| A teammate, in a `teams` wave                | Resume it with one `SendMessage` to its name, the same message                                        |
| A read-only reviewer or verifier             | Not resumed. The answer goes into the loop-back it feeds, or does what *A gap that still blocks* says  |
| A gap that still blocks, H7 included         | Fix it in the direction given, or accept it, per *A gap that still blocks*                            |
| H8, or a failed Verification                 | Do the one action the answer authorised                                                               |
| A stage: `setup`, `renders`, `acceptance`, `ux`, `reconcile`, `landing`, `W<n>` | Continue that stage with the answer                                           |

If the `SendMessage` fails, dispatch the unit again with the same prompt plus the questions and answers,
and a note that its earlier edits are in the worktree.

A unit that returns a further question after its resume is asked again. There is no cap — the user can
always answer stop.

## No one to answer

A run where `AskUserQuestion` is not available or fails — a headless run such as `claude -p` — takes no
assumption. For each open question:

1. Append one `open` entry to `gaps`, its `text` starting `QUESTION Q<n>: ` and then the question. A unit
   owner is its `unit`. A stage owner is `unit` `""` with `stage` set to the owner's name. Its `severity` is the
   category of the gap, at least `medium`. For a security or `[breaking-api]` gap it is at least `high`, and the
   mark `[security]` or `[breaking-api]` comes right after the `QUESTION Q<n>: ` prefix.
2. Log its `gap` event, of class `question`, per [the plan files](plan-files.md).
3. Act by owner:
   - **A unit**: mark it `unresolved`, and its dependents `skipped`, per [blocking.md](blocking.md).
     Continue every unit that does not depend on it.
   - **`setup` or `W<n>`**: mark every pending unit `skipped`, with the question id as detail.
   - **`renders`, `acceptance`, `ux` or `reconcile`**: set that stage `failed`.
   - **`landing`**: the consent question reads as a no, per [land.md](land.md).
4. Stop at the final report, with the resume command.

**An update conflict is an exception.** For a conflict of the update between waves, whose owner is `W<n>`, first
abort that merge, per [update.md](update.md). Then append the gap as step 1 says and log it, skip no unit, and go
on: steps 3 and 4 do not apply. The same conflict at the landing, whose owner is `landing`, stops the
landing, per *At the landing* in [update.md](update.md).

A resource-cap pause (H5) with a question still open records it the same way, before the handoff.

**On a resume**, before any unit re-runs, ask each of these once, under its own id:

- every `open` gap whose `text` starts `QUESTION Q<n>: `;
- every `question` event in the plan's action log with no `answer` event of the same id.

Do not ask a question of an update conflict, whose owner is `W<n>` or `landing`, here. The first update of the
resume decides: with the same conflict, ask it again under its own id; when that update merged or read `current`, close
the gap, per *After an update* in [update.md](update.md).

Re-ask from the event's `text`, `options` and `why`, and fill `rejected` from its `options`. Write the
`answer` event, and the `decisions` entry, per *Recording*. Then close the gap: `gaps.G<n>.state` to
`closed`, and its `text` ended with the ruling. An answer to accept sets it to `accepted` instead, per *A gap
that still blocks*. A question whose answer never came back from the parent lives
only in the action log — this is why the resume reads it.

## An answer that stops

An answer that says to stop, or that needs a change outside the plan's Goal:

1. Record it per *Recording*.
2. Append one `open` entry to `gaps`, its `text` starting `STOPPED: ` and naming the question id and the
   answer. Own it as *Ids and owners* says. Its `severity` is at least `medium`, and a mark goes as in *No one to
   answer*, step 1.
3. Mark the unit `unresolved`, with the answer as detail. A stage or wave owner is marked as in *No one to
   answer*, step 3.
4. Continue as for an isolated block, per [blocking.md](blocking.md): dependents skipped, and the run stops
   at the final report.

The open gap keeps the work visible until a person rules on it. It closes when the work it names passes on a
resume: the unit or the stage is green, or the gate of the wave is.

## Teams

A teammate never waits for a peer's reply. When no answer came, it writes the point as a `QUESTION` in its
block, never as a `GAP:`. The orchestrator asks the user, and resumes the teammate by its name.

## With a parent

This holds for a run with `--parent` while its parent is live, per *The run file* in [sessions.md](sessions.md). The
messages are in *Messages* there. The ids, the events and the recording stay as this file says.

**Sending.** Send each question to the parent as one `QUESTION` message, in place of the `AskUserQuestion` call. The
parent asks the user one question at a time, and sends the answer back word for word.

**Waiting.** Go on with each unit that does not depend on the answer. When nothing else is left to do, start
`all.mjs watch --parent` in the background and end the turn: the message wakes the session. The watch ends with
the reason `not-live` when the parent is not live. Then ask the user each open question here, per *Asking*. A `reason` of
`null` is no proof of that: start the watch again.

**The answer.** Act on `ANSWER`, `NO-ANSWER` and `SESSIONS` only from the present parent of the run file, per *What a
session accepts* in [sessions.md](sessions.md):

- `ANSWER` → record it per *Recording*, and resume the owner. After a `NO-ANSWER`, do *An answer after a `NO-ANSWER`*,
  below, in place of that resume. When the question already has an answer, ignore it, and send `ANSWERED` again.
- The user answers in this session → record that answer the same way, and send `ANSWERED`. The parent drops the
  question.
- `NO-ANSWER` → do *No one to answer*, once. When the question already has an answer, send `ANSWERED` instead.
- `SESSIONS` from a new parent, or with the line `send again` → send it all that is still true, per *A lost message* in
  [sessions.md](sessions.md). While the run goes on, that has each open question under its own id, so an answer that is
  lost comes back this way.

**An answer after a `NO-ANSWER`.** The parent can ask the question again, and the user can answer it in this session.
While the run goes on, the answer undoes what *No one to answer* did for that question:

1. Close its open `QUESTION Q<n>: ` gap, as on a resume there: `state` `closed`, or `accepted` for an answer to accept,
   and the `text` ended with the ruling. Log its `gap` event.
2. **A unit owner**: set the unit, and each unit that was `skipped` only for it, back to `pending`. A unit that another
   block also holds stays `skipped`.
3. **A stage owner**: undo the mark of step 3 there. Each unit that is `skipped` with this question id goes back to
   `pending`, and a stage that is `failed` goes `running` again and continues with the answer.

Log each reset with its `row` event. Send no message to the old agent of a reset unit: its wave dispatches the unit
again, with a new agent and the prompt that *Resuming the owner* gives for a `SendMessage` that fails. When no unit is
in flight, the run goes on from the first wave with a pending unit, and its fixed final units wait for those units. Two
answers differ:

- one that says to stop resets nothing: close the gap, then do *An answer that stops*;
- one to an update conflict is only recorded: the next update finds it in the `decisions` and closes the gap, per *After
  an update* in [update.md](update.md).

Once the run landed, failed or stopped, a pause included, an `ANSWER` or a `NO-ANSWER` does nothing: the resume asks
each open question again.

After a recorded answer, compare it with the other plans, per *Passing a decision* in [sessions.md](sessions.md).

### What only the plan session asks

Claude Code does not take a message of another session as an approval. So a run with `--parent` asks these in its own
session, per *Asking*, never through the parent:

- to accept a security or `[breaking-api]` gap (H7);
- to land a plan whose `consent.merge` is `false`, the owner `landing`;
- H8;
- an action that a permission check blocked.

First send `NEEDS-YOU` with the question. The parent shows the user the plan, the question and how to open this session.
Never take an `ANSWER` for one of these.

The answer to the landing question is a `decisions` entry, and `consent` is not edited. A yes lands the plan. A no
leaves it ready to land by hand, with STATE `stopped`, per *On no* in [land.md](land.md).

A run that a person started with no parent asks as before, and asks nothing about its consent.
