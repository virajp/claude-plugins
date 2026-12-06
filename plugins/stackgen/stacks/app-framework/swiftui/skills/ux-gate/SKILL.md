---
name: ux-gate
description: Run a SwiftUI slice's visual and accessibility checks, returning
  findings in vwf's UX-gate vocabulary. Invoked by vwf's UX-review stage
  for a project whose stack this pack owns — not a general-purpose skill.
disable-model-invocation: false
model: sonnet
---

# ux-gate

vwf's UX-review stage knows a UI slice must have its screens rendered and
scanned. It does not know how. This skill is the how, for a SwiftUI project.

The repo's mise skill, .claude/skills/mise/, lists every task.

> **`invocation` must stay `both`.** A `user` skill is removed from the model's
> context entirely and cannot be invoked by vwf — and the failure is silent, not
> an error. vwf would see no gate and report `rendered: n/a` forever.

## Inputs

The reviewer passes the slice, the changed screens, the design system and
the flow's Screens contract. The design system's token and component values
are read from the Design System artifact — `project/tokens.json` and
`project/README.md`, through the claude-artifacts read tools — when
`design.design_system_id` is set in `.config/vwf.yaml`, and from
`docs/blueprint/design-system.md` on the text-only path. You run the
checks. **You do not judge** — conformance against the design system is the
reviewer's call, and duplicating it here would produce two verdicts that can
disagree.

## What to do

A SwiftUI surface is checked as **tests**, headless, through `xcodebuild test`
on a simulator the test run boots and shuts itself. Never drive a simulator
interactively.

1. **Resolve the viewport and the destination** for each changed screen's
   platform, at the platform's Apple OS frame — the OS token the table names.
   Read `design.viewports.<project>.<platform>` in `.config/vwf.yaml`: when it
   is a list of `{ os, size }` entries, the viewport is the `size` of the entry
   whose `os` is that token, else the table default; when it is a scalar
   `<W>x<H>`, the viewport is the scalar; when it is unset, the table default.
   Sizes are in points — the same OS frames vwf's design canvas uses. Never a
   size read back from the goldens, which is what is being judged. The
   destination is the platform the table names.

   | Platform | OS token | Default viewport | Destination platform |
   | --- | --- | --- | --- |
   | `mobile` | `ios` | 393×852, portrait | `iOS Simulator` |
   | `tablet` | `ios` | 834×1194, portrait | `iOS Simulator` |
   | `desktop` | `macos` | 1440×900 | `macOS` |
   | `auto` | `carplay` | 800×480, landscape | `iOS Simulator` |
   | `watch` | `watchos` | 208×248 | `watchOS Simulator` |
   | `tv` | `tvos` | 1920×1080, landscape | `tvOS Simulator` |
   | `spatial` | `visionos` | 1280×720, the default window | `visionOS Simulator` |

   Name the viewport you used in every finding's `where`; a golden rendered
   at another size is not evidence for this one.
2. **Check the pins, and read the pinned platform.** Goldens are pixels from
   one simulator: `SIMULATOR_PLATFORM`, `SIMULATOR_DEVICE` and
   `SIMULATOR_OS`, from which the golden task builds the `-destination` — so
   the task, this gate and CI render on the same simulator. A repo pins them,
   and `XCODE_VERSION`, in the `[env]` of
   `.config/mise/conf.d/zz-repo/mise.<env>.toml`; a value it does not pin is
   found by `require_xcode` in the repo's `_scripts/xcode.py`, the Python
   module bootstrap ships. Read all four as the golden task does: from the
   repo root, run a Python 3.14 snippet that puts
   `.config/mise/tasks/_scripts` on `sys.path`, imports `helpers` and then
   `xcode`, and prints what `xcode.require_xcode("ux-gate")` returns — a
   dict of the four names that have a value, and writes no bytecode under
   `_scripts/`. The gate needs uv (bootstrap's python tool) and reports
   `rendered: n/a` when uv is missing:

   ```sh
   PYTHONDONTWRITEBYTECODE=1 mise x -- uv run --quiet --no-project --python 3.14 python -B -c 'import sys; sys.path.insert(0, ".config/mise/tasks/_scripts"); import helpers, xcode; print(xcode.require_xcode("ux-gate"))'
   ```

   It exits non-zero with its message on failure. When it fails — no Xcode
   selected, an `XCODE_VERSION` the selected Xcode is not, no iPhone
   simulator available — report `rendered: n/a` with its message and run
   nothing: the golden task refuses there, and the audit below calls
   `xcodebuild` directly, so this check is the only one it gets. When a
   platform other than `iOS` or `macOS` lacks its device or OS, report
   `rendered: n/a` with that reason rather than choosing a simulator
   yourself.

   Then name the **pinned platform** — the one vwf platform the pin renders.
   A `macOS` pin is `desktop`. A simulator pin is read from the pinned
   device's product family:

   ```sh
   type=$(xcrun simctl list devices available -j |
     jq -er --arg device "$SIMULATOR_DEVICE" '[.devices[][]
       | select(.name == $device) | .deviceTypeIdentifier][0] // empty')
   xcrun simctl list devicetypes -j |
     jq -er --arg type "$type" '.devicetypes[]
       | select(.identifier == $type) | .productFamily'
   ```

   | Product family | Pinned platform |
   | --- | --- |
   | `iPhone` | `mobile` |
   | `iPad` | `tablet` |
   | `Apple Watch` | `watch` |
   | `Apple TV` | `tv` |
   | `Apple Vision` | `spatial` |

   A device the lookup cannot find — no such available simulator, or a
   family not in the table — leaves no pinned platform: report
   `rendered: n/a` with that reason. `auto` is never the pinned platform:
   CarPlay is the iOS app's templates, which no simulator pin renders.
3. **Visual — the pinned platform only.** When the pinned platform is among
   the changed screens' platforms, run the repo's golden task once,
   `mise run test:golden`, on the pin (read the task list rather than
   assuming; a repo may name its snapshot target with `--target`). Every
   other changed platform — `auto` always among them, and on a simulator pin
   `desktop` too — is not run: the goldens were recorded on the pin, so a
   render on any other destination is compared with goldens from another
   platform, or finds no destination the snapshot target supports. Report
   each such platform as a finding that it is not the pinned platform, its
   `where` naming `<project>.<platform>` and its viewport — never run it on a
   destination you picked, and never report it `ok`.

   An unchanged platform is not run and is not reported. Never pass
   `--record`: recording overwrites the goldens the comparison is meant to
   judge. On a failed comparison, point the reviewer at the three in the
   finding's `where`, beside the golden's name and the viewport: the
   reference, the committed file under the test's `__Snapshots__` directory;
   the new render, under `.build/snapshot-artifacts/`; and the diff, an
   attachment in the result bundle at `.build/golden.xcresult`.

   **A changed screen with no golden at all is not a pass.** The task compares
   with recording off, so a missing golden fails it; report that as a finding,
   so it reaches vwf as a spec gap rather than as silence.
4. **Accessibility — the pinned platform, and `desktop`.** Run the
   accessibility audit Xcode offers:
   `XCUIApplication.performAccessibilityAudit()`, in the project's UI test
   target, over each changed screen an audit test
   reaches. The audit compares against no goldens, but a simulator renders
   the one device it is, so it runs on **exactly these destinations**, each
   only when its platform is among the changed ones:
   - the **pinned platform**, on the pinned destination — the simulator, or
     `platform=macOS` on a `macOS` pin;
   - **`desktop`**, on `platform=macOS`, which needs no simulator — once, not
     twice, when `desktop` is itself the pinned platform.

   The `desktop` pass targets a native macOS app. A Mac Catalyst target,
   which needs `variant=Mac Catalyst` in the destination, is not supported by
   this gate.

   Each run is
   `xcodebuild test -project <Name>.xcodeproj -scheme <scheme> -destination <that destination> -only-testing:<that target> -derivedDataPath .build/DerivedData -clonedSourcePackagesDirPath .build/SourcePackages -onlyUsePackageVersionsFromResolvedFile -resultBundlePath .build/a11y.xcresult -collect-test-diagnostics never`,
   removing `.build/a11y.xcresult` before each run, since xcodebuild will not
   overwrite one, and reading it before the next. Every other changed
   platform — `auto` always, and any platform whose device family is not the
   pin's, `tablet` on an iPhone pin say — has no destination this gate may
   choose: report it as a finding that it was not audited, its `where`
   naming `<project>.<platform>` and the reason, never as clean. Each audit
   issue — contrast, element description, hit region, Dynamic Type clipping,
   trait — is a finding, the equivalent of a WCAG A/AA violation; report it
   at that severity so vwf can apply one rule across every stack, its
   `where` naming the issue type and the destination it ran on. A changed
   screen no audit test reaches is a finding too, not a pass.
5. **Return** the payload below. Report what happened, not what should have.

## Return contract

Exactly vwf's three keys — no other key carries anything. The device or
viewport a result is for goes in `reason` when `n/a` and in each finding's
`where`.

```yaml
rendered: ok | n/a
reason: <one line> # required when n/a; names the device or viewport
findings:
  - severity: <critical | high | medium | low>
    screen: <screen>/<state>
    what: <the violation, in one line>
    # <project>.<platform> on <device or viewport>; the audit issue type,
    # or the golden's name and its three paths
    where: <platform, device or viewport; issue type or golden and paths>
```

**`n/a` is a legitimate answer and must be honest.** No snapshot test target,
no simulator pin, no simulator runtime for the platform, a suite that would
not build, no Xcode or the wrong one selected — each is a `reason`, and vwf
carries it to the final human gate rather than downgrading the slice to a
code-only review. `rendered: ok` means **at least one changed platform's
goldens were compared** — the golden task ran on the pin and its comparison
is in the findings. A run where only the accessibility audit ran — the pinned
platform unchanged, say, and `desktop` audited — is `rendered: n/a`, its
`reason` saying no goldens were compared, so vwf's human gate sees it; the
audit's findings are still returned. A platform whose goldens did not run is
a finding, never folded into the `ok`. Reporting `ok` for something this
skill did not render is the one failure mode it exists to prevent.

---

**This skill is materialized into the repo's own `.claude/skills/ux-gate/`.**
vwf invokes it by that fixed name rather than constructing
`<plugin>-ux-gate` from a stack pin — there is no plugin name to construct
from once stacks are packs, and a name built from configuration is a name
that can silently resolve to nothing.
