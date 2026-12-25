# §5 — Present the shape: the hard gate

Write nothing to disk before this gate, save a parked record, which
[scope-check.md](scope-check.md) owns. Present these sections, scaled to their
weight, in one message. Ask no question per section: each default the interview
stated, not asked, is shown here, and this gate is where the user changes it.

1. The goal and the reversals, if any.
2. The decisions: every ruling and its rejected alternatives.
3. The unit map: id, wave, owned paths, depends-on. State why each wave is safe
   to run concurrently, and the named reason each unit in a later wave waits.
   State the execution mode and its reason.
4. Every new third-party dependency any unit introduces: package, what for,
   which unit. The user consents to a dependency here, and a unit adds none the
   plan does not name.
5. The unit gate, the wave gate, the plan gate, the after-landing steps, the
   gates the orchestrator keeps, and the parents.
6. The consent — `merge` and `end_all_run` — and the release levels with their
   reasons. State each as a fact, like the parents. The user may change any of
   them here.
7. The parked list.

**The parents** are the `requires` entries item 12 settled. State each as a fact,
with the reason this plan needs it, or "no parent: it can start at once". Never
ask them. The user may name here a parent the interview missed. Say that §7 can
add a parent, when a waiting or running plan owns a path of this one. When the
request gives several plans, say whether this one is an earlier plan or the last
plan, and what the last plan holds.

Then ask once: **approve**, **revise** or **abandon**. *Revise* names the
section, or the stated default, to change. Only approve continues.
Halt H1 in `SKILL.md` covers the other two.
