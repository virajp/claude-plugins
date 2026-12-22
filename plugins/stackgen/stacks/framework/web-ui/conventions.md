# Web UI gate — conventions

This pack lands the repo's `ux-gate` skill, `.claude/skills/ux-gate/`, for a
web project. vwf's UX reviewer invokes it by that fixed name for a UI
slice: the skill renders each changed screen and scans it for
accessibility violations, and the reviewer judges what comes back.

The pack carries no language rules. Those are bootstrap's tool skills under
`.claude/skills/`, which bootstrap syncs into the repo with the tools the
project uses.
