import type {
  ElementTable,
  RenderChildren,
} from "claude-code";

import type {
  AgentRun,
  Backlog,
  BacklogCounts,
  BacklogView,
  Block,
  GapCounts,
  GapSeverity,
  Graph,
  GraphNode,
  Identity,
  LiveChip,
  PlanGap,
  PlanRun,
  PlanState,
  PlanSummary,
  ReplayUnit,
  RunChip,
} from "../../types";
import {
  commandOf,
  groupsOf,
  MAX_GROUP,
  MAX_TITLE,
  shorten,
  wordOf,
} from "./backlog";
import {
  callOf,
  gapCounts,
  nameOf,
  openerOf,
  resumeOf,
  SEVERITIES,
  shortName,
  str,
  time,
  whoOf,
} from "./plan";
import { withoutPrivateUse } from "./project";

/** The elements of every surface that the two views draw with. */
type Ui = Pick<ElementTable, "Box" | "Text" | "Button">;
/** A graphical surface's elements: each one also has Svg. */
type GraphicUi = Pick<ElementTable<"desktop">, "Box" | "Text" | "Button" | "Svg">;

const FINISHED = ["green", "skipped"];

const FILL: Record<string, string> = {
  red: "#d9534f",
  gray: "#8a8f98",
  green: "#3fa66a",
  yellow: "#d9a520",
  blue: "#4a90d9",
  // A run waiting for the user's answer: not the red of a failure.
  purple: "#9b6dd6",
};
// The same colors as a pill's tint: the color at 15% over the pane.
const TINT = (color: string) => `${color}26`;
const PENDING = "#8a8f98";
const NOW_LINE = "#c9ccd1";

// A drawing's own units. The markup stretches across its slot at a fixed pixel
// height, so a corner's x radius is larger than its y radius.
const SVG_WIDTH = 2000;
const BAR_HEIGHT = 8;
const TRACK_HEIGHT = 12;

function clock(ms: number | undefined): string {
  if (ms === undefined) {
    return "—";
  }
  const d = new Date(ms);

  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function span(from: number | undefined, to: number | undefined): string {
  if (from === undefined || to === undefined) {
    return "—";
  }
  const minutes = Math.round((to - from) / 60000);

  return minutes < 60
    ? `${minutes}m`
    : `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}`;
}

function fit(text: string, width: number): string {
  return text.length <= width
    ? text.padEnd(width)
    : text.slice(0, Math.max(0, width - 1)) + "…";
}

const readTime = (at: number | undefined) => at === undefined ? "—" : new Date(at).toTimeString().slice(0, 8);

/** A status's name in the color map: red, gray, green, yellow, blue, or none. */
function colorName(status: string, gaps = 0): string | undefined {
  if (/fail|unresolved|BLOCKED/.test(status)) {
    return "red";
  }
  if (status === "skipped") {
    return "gray";
  }
  if (status === "green" || status === "COMPLETE") {
    return gaps > 0 ? "yellow" : "green";
  }
  if (status === "running" || status === "RUNNING") {
    return "blue";
  }

  return undefined;
}

const fillOf = (status: string, gaps = 0) => FILL[colorName(status, gaps) ?? ""] ?? PENDING;

/** One rounded rectangle of a drawing, in its own units. */
function rect(
  x: number,
  width: number,
  height: number,
  fill: string,
  options: { rx?: number; opacity?: number } = {},
): string {
  const opacity = options.opacity === undefined ? "" : ` fill-opacity="${options.opacity}"`;

  return `<rect x="${x.toFixed(1)}" y="0" width="${Math.max(0, width).toFixed(1)}" height="${height}" rx="${
    options.rx ?? 12
  }" ry="${Math.min(3, height / 2)}" fill="${fill}"${opacity}/>`;
}

/** A drawing that fills its slot's width at a fixed height, or one of a width of its own. */
function svgOf(height: number, shapes: string[], width = SVG_WIDTH): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${
    shapes.join("")
  }</svg>`;
}

/** The progress bar: one segment for each unit. */
function segmentsSvg(fills: string[]): string {
  const gap = 10;
  const count = Math.max(1, fills.length);
  const size = (SVG_WIDTH - gap * (count - 1)) / count;

  return svgOf(
    BAR_HEIGHT,
    fills.map((fill, i) => rect(i * (size + gap), size, BAR_HEIGHT, fill, fill === PENDING ? { opacity: 0.35 } : {})),
  );
}

/** One track of the shared axis: the track, its bar and the now line. */
function trackSvg(
  axis: { from: number; to: number } | undefined,
  bar: { from: number; to: number; fill: string } | undefined,
  nowAt: number | undefined,
): string {
  const shapes = [rect(0, SVG_WIDTH, TRACK_HEIGHT, PENDING, { opacity: 0.15 })];
  if (axis !== undefined) {
    const size = Math.max(1, axis.to - axis.from);
    const at = (ms: number) => Math.min(1, Math.max(0, (ms - axis.from) / size)) * SVG_WIDTH;
    if (bar !== undefined) {
      shapes.push(
        rect(at(bar.from), Math.max(16, at(bar.to) - at(bar.from)), TRACK_HEIGHT, bar.fill),
      );
    }
    if (nowAt !== undefined) {
      shapes.push(rect(Math.min(SVG_WIDTH - 10, at(nowAt)), 10, TRACK_HEIGHT, NOW_LINE, { rx: 0 }));
    }
  }

  return svgOf(TRACK_HEIGHT, shapes);
}

/** A small rounded label with a tinted background. */
function pill(ui: Ui, key: string, text: string, color: string | undefined) {
  const { Box, Text } = ui;
  const hue = color === undefined ? PENDING : FILL[color] ?? PENDING;

  return (
    <Box
      key={key}
      flexShrink={0}
      borderStyle="round"
      borderColor={TINT(hue)}
      backgroundColor={TINT(hue)}
      paddingX="sm"
    >
      <Text size="caption" color={hue}>{text}</Text>
    </Box>
  );
}

export type Timeline = {
  plan: PlanRun;
  now: number;
  /** Each unit's status as drawn: pending with a live agent reads running. */
  shown: string[];
  gapCounts: number[];
  isClaiming: boolean;
  readAt?: number | undefined;
  problem?: string | undefined;
  isLive: boolean;
  isQuiet: boolean;
  isMainView: boolean;
  close: () => unknown;
  back: () => unknown;
  /** Opens Home. */
  home?: (() => unknown) | undefined;
  toggleQuiet: () => unknown;
  show: (label: string, agent: AgentRun | undefined) => unknown;
  openUnit?: string | undefined;
  openGaps: string[];
  toggleUnit: (id: string) => unknown;
  toggleGap: (id: string) => unknown;
  copyResume: (surface: string) => unknown;
  /** The summary of the backlog, from `drawBacklogLine`. */
  backlog: RenderChildren;
};

/** A log line older than this reads as a warning in the Now card. */
const QUIET_MS = 3 * 60 * 1000;

/** What the pane says while a run waits for the user's answer (D10). */
export const WAITING = "waiting for your answer";

/**
 * The lines of the open questions: while the run waits, one per question
 * (`<id> <owner> — <text>`); once a run.end follows, one per question that
 * the resume asks again (D41).
 */
export function questionLines(plan: PlanRun): string[] {
  const open = plan.replay.questions ?? [];
  if (plan.phase === "question") {
    return open
      .filter((one) => one.isWaiting)
      .map((one) => `${one.id} ${one.unit} — ${one.text}`);
  }

  return open
    .filter((one) => !one.isWaiting)
    .map((one) => `open question: ${one.id}, asked at the resume`);
}

/** The badge of a plan: its words and its color. */
function badgeOf(plan: PlanRun, isClaiming: boolean): { text: string; color: string } {
  const state = plan.replay.state;
  if (isClaiming) {
    return { text: "APPROVED · claim in progress", color: "blue" };
  }
  if (plan.phase === "not-run") {
    return { text: `${plan.row.status} · not run`, color: "yellow" };
  }
  if (state === "BLOCKED") {
    return { text: "BLOCKED", color: "red" };
  }
  if (plan.phase === "ended") {
    return { text: "COMPLETE", color: "green" };
  }
  if (plan.phase === "question") {
    return { text: `RUNNING · ${WAITING}`, color: "purple" };
  }

  return plan.phase === "paused"
    ? { text: "RUNNING · paused or stopped", color: "yellow" }
    : { text: "RUNNING · live", color: "blue" };
}

/** The state card's text, if the state has one. */
function messageOf(p: Timeline): string | undefined {
  const { plan, isClaiming } = p;
  const state = plan.replay;
  if (isClaiming) {
    return "/vwf:execute has started. The claim will set this plan to RUNNING. These details come from index.json.";
  }
  if (plan.phase === "not-run") {
    const required = plan.row.requires.join(", ");

    return `This plan did not run. Times will show after the claim.${required ? ` Requires ${required}.` : ""}`;
  }
  if (plan.phase === "paused") {
    return `No activity for 10 minutes. ${state.detail}`.trim();
  }
  if (state.state === "BLOCKED") {
    return state.detail || "The run stopped.";
  }
  if (plan.phase === "ended") {
    return state.detail || `The plan ended at ${clock(time(plan.row.ended))}.`;
  }

  return undefined;
}

/** Where the state came from, in the footer's words. */
function sourceOf(plan: PlanRun): string {
  if (plan.statePath.includes("/.worktrees/")) {
    return "worktree copy";
  }

  return plan.statePath.includes("/archived/") ? "archived copy" : "main copy";
}

/** The desktop, VS Code and mobile view of one plan: the approved timeline. */
export function drawTimeline(ui: GraphicUi, p: Timeline) {
  const { Box, Text, Button, Svg } = ui;
  const { plan, now, shown } = p;
  const state = plan.replay;
  const name = flat(nameOf(plan.folder));
  const units = state.units;
  const isEnded = plan.phase === "ended";
  const done = shown.filter((one) => FINISHED.includes(one)).length;
  const startedAt = time(plan.row.started);
  const endedAt = time(plan.row.ended);
  const badge = badgeOf(plan, p.isClaiming);
  const message = messageOf(p);
  const asking = questionLines(plan);

  // The axis runs from the first start to the last end, or to now while not ended.
  const dated = [
    ...units,
    ...state.waves,
    ...state.stages,
  ];
  const starts = dated
    .map((one) => time(one.started))
    .filter((one): one is number => one !== undefined);
  const ends = dated
    .map((one) => time(one.ended))
    .filter((one): one is number => one !== undefined);
  const from = Math.min(startedAt ?? Infinity, ...starts);
  const to = isEnded
    ? Math.max(endedAt ?? -Infinity, ...ends, ...starts)
    : now;
  const hasAxis = Number.isFinite(from) && Number.isFinite(to) && to > from;
  const axis = hasAxis ? { from, to } : undefined;
  const nowLine = !isEnded && hasAxis ? now : undefined;

  const barOf = (started: string, ended: string, status: string, gaps = 0) => {
    const s = time(started);
    if (s === undefined || !hasAxis) {
      return undefined;
    }

    return { from: s, to: time(ended) ?? (isEnded ? s : now), fill: fillOf(status, gaps) };
  };
  const duration = (started: string, ended: string) =>
    span(
      time(started),
      time(ended) ?? (time(started) !== undefined && !isEnded ? now : undefined),
    );
  // Percent widths, so that the drawing's own width cannot widen its row.
  const LABEL = "36%";
  const TRACK = "54%";
  const TOOK = "10%";
  const row = (
    key: string,
    label: RenderChildren,
    bar: ReturnType<typeof barOf>,
    took: string,
    alt: string,
  ) => (
    <Box key={key} flexDirection="row" alignItems="center" hover={{ backgroundColor: TINT(PENDING) }}>
      <Box width={LABEL} flexShrink={0} flexDirection="row" alignItems="center" gap="xs" overflow="hidden">
        {label}
      </Box>
      <Box width={TRACK} flexShrink={0} overflow="hidden">
        <Svg source={trackSvg(axis, bar, nowLine)} alt={alt} height={TRACK_HEIGHT} />
      </Box>
      <Box width={TOOK} flexShrink={0} justifyContent="flex-end">
        <Text dimColor tabular size="caption">{took}</Text>
      </Box>
    </Box>
  );
  const reviewLabel = (key: string, agent: AgentRun) => [
    <Button
      key={`review-${key}`}
      plain
      label={key}
      onPress={() => p.show(key, agent)}
    />,
    <Text key="title" wrap="truncate" size="footnote" dimColor>
      {agent.live ? "review, running" : "review, done"}
    </Text>,
  ];
  const reviewRow = (key: string, agent: AgentRun) =>
    row(
      `row-review-${key}`,
      reviewLabel(key, agent),
      undefined,
      "—",
      `${key} has no time on the axis`,
    );
  const unitRow = (unit: ReplayUnit) => {
    const i = units.indexOf(unit);
    const one = shown[i] ?? "pending";
    const gaps = p.gapCounts[i] ?? 0;
    const took = duration(unit.started, one === "running" ? "" : unit.ended);

    const isOpen = p.openUnit === unit.id;
    const detail = (label: string, value: string, isMono = false) => (
      <Box
        key={`detail-${unit.id}-${label}`}
        width="24%"
        flexDirection="column"
        borderStyle="round"
        borderColor={TINT(PENDING)}
        paddingX="sm"
      >
        <Text dimColor size="caption">{label}</Text>
        <Text size="caption" mono={isMono}>{value}</Text>
      </Box>
    );
    const until = time(unit.ended);
    const gapWord = gaps === 1 ? "1 gap" : `${gaps} gaps`;

    return (
      <Box key={`unit-block-${unit.id}`} flexDirection="column" gap="xs">
        {row(
          `row-${unit.id}`,
          [
            <Button
              key={`unit-${unit.id}`}
              plain
              label={unit.id}
              onPress={() => p.toggleUnit(unit.id)}
            />,
            <Text key="title" wrap="truncate" size="footnote" dimColor={one === "pending"}>
              {unit.title}
            </Text>,
          ],
          barOf(unit.started, one === "running" ? "" : unit.ended, one, gaps),
          took,
          `${unit.id} ${one}, ${took}`,
        )}
        {isOpen && (
          <Box key={`details-${unit.id}`} flexDirection="column" gap="xs">
            <Box flexDirection="row" justifyContent="space-between" flexWrap="wrap">
              {detail("Status", gaps > 0 ? `${one}, ${gapWord}` : one)}
              {detail("Rounds", String(unit.rounds))}
              {detail(
                "Start to end",
                `${clock(time(unit.started))} to ${clock(one === "running" ? undefined : until)}`,
              )}
              {detail("Commit", unit.commit || "—", true)}
            </Box>
            <Box flexDirection="row" justifyContent="flex-end">
              <Button
                key={`transcript-${unit.id}`}
                label="Open transcript"
                onPress={() => p.show(unit.id, unit.agent)}
              />
            </Box>
          </Box>
        )}
      </Box>
    );
  };
  const waves = [...new Set(units.map((unit) => unit.wave))].sort((a, b) => a - b);
  const stages = state.stages.filter((one) => one.state !== "skipped" && one.state !== "pending");
  const running = units.filter((_, i) => shown[i] === "running");
  // A live plan with no running unit is in a wave's review and gates.
  const activeWave = plan.phase === "live" && running.length === 0
    ? state.waves.find((wave) => wave.status === "running")
    : undefined;
  const activity = state.lastTool;
  const activityAge = activity?.at === undefined ? undefined : now - activity.at;
  const resume = state.state === "BLOCKED" || plan.phase === "paused" ? resumeOf(plan.folder) : undefined;
  const counts = gapCounts(plan.row, [...state.gaps, ...state.accepted]);
  const isWaveReview = (key: string, wave: number) => key === `R${wave}` || key === `R${wave}-late`;
  const card = (key: string, children: RenderChildren, color: string) => (
    <Box
      key={key}
      flexDirection="column"
      borderStyle="round"
      borderColor={color}
      backgroundColor={TINT(color)}
      paddingX="sm"
      paddingY="xs"
    >
      {children}
    </Box>
  );

  return (
    <Box flexDirection="column" gap="sm">
      {p.backlog}
      <Box flexDirection="row" justifyContent="space-between" gap="sm">
        <Box flexDirection="column" flexShrink={1}>
          <Text size="heading" weight="medium">{state.title || name}</Text>
          <Text mono dimColor size="caption">
            {plan.row.kind ? `${name} · ${plan.row.kind} plan` : name}
          </Text>
        </Box>
        {pill(ui, "badge", badge.text, badge.color)}
      </Box>

      <Box flexDirection="column" gap="xs">
        <Box flexDirection="row" justifyContent="space-between" gap="sm">
          <Text size="footnote" dimColor>{`${done} of ${units.length} units`}</Text>
          <Text size="footnote" dimColor tabular>
            {`Started ${clock(startedAt)} · Elapsed ${
              span(startedAt, endedAt ?? (isEnded || startedAt === undefined ? undefined : now))
            }${endedAt === undefined ? "" : ` · Ended ${clock(endedAt)}`}`}
          </Text>
        </Box>
        <Box width="100%" overflow="hidden">
          <Svg
            source={segmentsSvg(units.map((_, i) => fillOf(shown[i] ?? "pending", p.gapCounts[i] ?? 0)))}
            alt={`${done} of ${units.length} units finished`}
            height={BAR_HEIGHT}
          />
        </Box>
      </Box>

      {state.noData && !isEnded && plan.phase !== "not-run" && <Text dimColor size="footnote">no run data yet</Text>}

      {message !== undefined && card("message", <Text size="footnote">{message}</Text>, FILL[badge.color] ?? PENDING)}

      {asking.length > 0
        && card(
          "question",
          [
            ...(plan.phase === "question"
              ? [<Text key="question-head" size="footnote" weight="medium">{WAITING}</Text>]
              : []),
            ...asking.map((text, i) => (
              <Box key={`question-${i}`} overflow="hidden">
                <Text size="footnote" wrap="truncate">{text}</Text>
              </Box>
            )),
          ],
          FILL["purple"]!,
        )}

      {(running.length > 0 || activeWave !== undefined)
        && card(
          "now",
          [
            <Text key="now-head" dimColor size="caption">Now</Text>,
            ...running.map((unit) => (
              <Box key={`now-${unit.id}`} flexDirection="column">
                <Text size="footnote" weight="medium">{`${unit.id} · ${unit.title}`}</Text>
                <Text dimColor size="caption">
                  {[
                    unit.agent?.type.replace(/^vwf:/, ""),
                    unit.rounds > 0 ? `round ${unit.rounds}` : undefined,
                    `running ${duration(unit.started, "")}`,
                    `wave ${unit.wave}`,
                  ]
                    .filter((one) => one !== undefined)
                    .join(" · ")}
                </Text>
              </Box>
            )),
            ...(activeWave === undefined ? [] : [
              <Box key="now-wave" flexDirection="column">
                <Text size="footnote" weight="medium">
                  {`Wave ${activeWave.id.replace(/^W/, "")} · review and gates`}
                </Text>
                <Text dimColor size="caption">
                  {`every unit of the wave has finished · running ${duration(activeWave.started, "")}`}
                </Text>
              </Box>,
            ]),
            ...(activity === undefined ? [] : [
              <Box key="now-activity" flexDirection="row" justifyContent="space-between" gap="sm">
                <Box flexShrink={1} overflow="hidden">
                  <Text mono dimColor size="caption" wrap="truncate">
                    {/\w/.test(activity.summary) ? `${activity.tool} · ${activity.summary}` : activity.tool}
                  </Text>
                </Box>
                {activityAge !== undefined && (
                  <Box flexShrink={0}>
                    <Text
                      mono
                      size="caption"
                      {...(activityAge >= QUIET_MS ? { color: FILL["yellow"]! } : { dimColor: true })}
                    >
                      {`last activity ${span(0, activityAge)} ago`}
                    </Text>
                  </Box>
                )}
              </Box>,
            ]),
          ],
          FILL["blue"]!,
        )}

      <Box flexDirection="column" gap="xs">
        {hasAxis && (
          <Box flexDirection="row">
            <Box width={LABEL} flexShrink={0} />
            <Box width={TRACK} flexShrink={0} flexDirection="row" justifyContent="space-between">
              <Text dimColor size="caption" tabular>{clock(from)}</Text>
              <Text dimColor size="caption" tabular>{clock(from + (to - from) / 2)}</Text>
              <Text dimColor size="caption" tabular>{clock(to)}</Text>
            </Box>
          </Box>
        )}
        {waves.map((wave) => {
          const entry = state.waves.find((one) => one.id === `W${wave}`);

          return (
            <Box key={`wave-${wave}`} flexDirection="column">
              <Box flexDirection="row" gap="xs" alignItems="center">
                <Text size="caption" weight="medium">{`Wave ${wave}`}</Text>
                {entry !== undefined && entry.status !== "pending" && entry.status !== "green" && (
                  <Text
                    size="caption"
                    color={fillOf(entry.status)}
                  >
                    {entry.status}
                  </Text>
                )}
              </Box>
              {units.filter((unit) => unit.wave === wave).map(unitRow)}
              {Object
                .entries(state.reviews)
                .filter(([key]) => isWaveReview(key, wave))
                .map(([key, agent]) => reviewRow(key, agent))}
            </Box>
          );
        })}
        {Object
          .entries(state.reviews)
          .filter(([key]) => !waves.some((wave) => isWaveReview(key, wave)))
          .map(([key, agent]) => reviewRow(key, agent))}
        {stages.length > 0 && (
          <Box flexDirection="column">
            <Text size="caption" weight="medium">Final stages</Text>
            {stages.map((stage) =>
              row(
                `row-stage-${stage.name}`,
                <Text wrap="truncate" size="footnote">{stage.name}</Text>,
                barOf(stage.started, stage.ended, stage.state),
                duration(stage.started, stage.ended),
                `${stage.name} ${stage.state}`,
              )
            )}
          </Box>
        )}
      </Box>

      <Box flexDirection="column" gap="xs">
        <Box flexDirection="row" gap="sm" alignItems="center">
          <Text size="caption" weight="medium">Open gaps</Text>
          {countsOf(ui, "gap-counts", counts)}
          {counts.accepted > 0 && <Text size="caption" dimColor>{`${counts.accepted} accepted`}</Text>}
        </Box>
        {gapGroups(state.gaps).map(({ severity, gaps }) => (
          <Box key={`gaps-${severity}`} flexDirection="column" gap="xs">
            <Text size="caption" color={hueOf(severity)}>{severity}</Text>
            {gaps.map((gap) => (
              <Box key={`gap-${gap.id}`} flexDirection="column">
                <Box flexDirection="row" gap="xs" alignItems="center">
                  <Button
                    key={`gap-toggle-${gap.id}`}
                    plain
                    label={`${p.openGaps.includes(gap.id) ? "▾" : "▸"} ${gap.id}`}
                    onPress={() => p.toggleGap(gap.id)}
                  />
                  {(gap.unit || gap.stage) !== "" && (
                    <Box flexShrink={0}>
                      <Text mono dimColor size="caption">{gap.unit || gap.stage}</Text>
                    </Box>
                  )}
                  {!p.openGaps.includes(gap.id) && (
                    <Box flexShrink={1} overflow="hidden">
                      <Text size="footnote" wrap="truncate">{gap.text}</Text>
                    </Box>
                  )}
                </Box>
                {p.openGaps.includes(gap.id) && <Text size="footnote">{gap.text}</Text>}
              </Box>
            ))}
          </Box>
        ))}
      </Box>

      {state.partial && <Text dimColor size="caption">The log is over 4 MiB: the pane read its tail only.</Text>}
      {p.problem !== undefined && <Text size="footnote" color={FILL["red"]!}>{flat(p.problem)}</Text>}

      {resume !== undefined && (
        <Box flexDirection="row" justifyContent="space-between" alignItems="center" gap="sm">
          <Box flexShrink={1} overflow="hidden">
            <Text mono dimColor size="caption">{resume}</Text>
          </Box>
          <Box flexShrink={0}>
            <Button
              key="copy-resume"
              label="Copy resume command"
              onPress={(press) => p.copyResume(press.surface)}
            />
          </Box>
        </Box>
      )}

      <Box flexDirection="row" justifyContent="space-between" alignItems="center" gap="sm">
        <Box flexShrink={1} overflow="hidden">
          <Text mono dimColor size="caption" wrap="truncate">
            {`index.json read ${readTime(p.readAt)} · ${sourceOf(plan)}`}
          </Text>
        </Box>
        <Box flexDirection="row" flexShrink={0} gap="xs">
          {p.home !== undefined && <Button key="home" label="Home" onPress={p.home} />}
          {!p.isMainView && <Button key="back" label="Main transcript" onPress={p.back} />}
          {p.isLive && (
            <Button
              key="quiet"
              label={p.isQuiet ? "Show tool rows" : "Hide tool rows"}
              onPress={p.toggleQuiet}
            />
          )}
          <Button key="close" label="Close" role="dismiss" onPress={p.close} />
        </Box>
      </Box>
    </Box>
  );
}

/** The open gaps by category, the highest first; a category with none is left out. */
export const gapGroups = (gaps: PlanGap[]) =>
  SEVERITIES
    .map((severity) => ({ severity, gaps: gaps.filter((gap) => gap.severity === severity) }))
    .filter((one) => one.gaps.length > 0);

/** What the chip shows of the plan of this session. */
export function chipProps(plan: PlanRun, now: number): LiveChip {
  const state = plan.replay;
  const units = state.units;
  const shown = units.map((unit) => unit.agent?.live && unit.status === "pending" ? "running" : unit.status);
  const done = shown.filter((one) => FINISHED.includes(one)).length;
  const wave = state.waves.find((one) => one.status === "running")?.id.replace(/^W/, "")
    ?? units.find((_, i) => shown[i] === "running")?.wave;
  const isEnded = plan.phase === "ended";
  const word = state.state === "BLOCKED"
    ? "Blocked"
    : plan.phase === "question"
    ? "Waiting for your answer"
    : plan.phase === "paused"
    ? "Paused"
    : isEnded
    ? "Complete"
    : wave === undefined
    ? "Running"
    : `Wave ${wave}`;
  const startedAt = time(plan.row.started);

  return {
    kind: "plan",
    glyphs: units.map((unit, i) => {
      const one = shown[i] ?? "pending";
      const gaps = state.gaps.filter((gap) => gap.unit === unit.id).length;

      return one === "pending" ? null : fillOf(one, gaps);
    }),
    folder: nameOf(plan.folder),
    name: shortName(nameOf(plan.folder)),
    count: `${done}/${units.length}`,
    word,
    ...(word === "Complete" ? { isComplete: true } : {}),
    color: FILL[badgeOf(plan, false).color]!,
    took: span(startedAt, time(plan.row.ended) ?? (isEnded ? undefined : now)),
    gaps: gapCounts(plan.row, [...state.gaps, ...state.accepted]),
  };
}

/** A block's glyph and text, joined as claude-status joins a segment's. */
const blockText = (block: Block) => [block.glyph, block.text].filter((one) => one !== "").join(" ");

/**
 * The project and worktree blocks. The terminal draws them as claude-status's
 * powerline: a cap in the first block's color, each block padded, a separator
 * between two blocks (the thin one in `thinFg` when their backgrounds match),
 * and a closing separator. A graphical surface has no Nerd Font, so it draws
 * each block as text in the segment's background color, the blocks apart by a
 * dim dot, its private-use glyphs dropped.
 */
function drawBlocks(ui: Ui, isTerminal: boolean, identity: Identity) {
  const { Box, Text } = ui;
  const blocks = [identity.project, ...(identity.worktree === undefined ? [] : [identity.worktree])];
  if (!isTerminal) {
    const texts = blocks
      .map((block) => ({ block, text: withoutPrivateUse(blockText(block)) }))
      .filter((one) => one.text !== "");

    return [
      <Box key="blocks" flexShrink={0}>
        <Text>
          {texts.flatMap(({ block, text }, i) => [
            ...(i === 0 ? [] : [<Text key={`sep-${i}`} dimColor>{" · "}</Text>]),
            <Text key={`block-${i}`} color={block.bg} bold={block.bold}>{text}</Text>,
          ])}
        </Text>
      </Box>,
    ];
  }
  const first = blocks[0]!;
  const last = blocks[blocks.length - 1]!;

  return [
    <Box key="blocks" flexShrink={0}>
      <Text>
        <Text key="cap" color={first.bg}>{identity.cap}</Text>
        {blocks.flatMap((block, i) => {
          const next = blocks[i + 1];
          const seg = (
            <Text key={`block-${i}`} color={block.fg} backgroundColor={block.bg} bold={block.bold}>
              {` ${blockText(block)} `}
            </Text>
          );
          if (next === undefined) {
            return [seg];
          }

          return [
            seg,
            next.bg === block.bg
              ? <Text key={`sep-${i}`} color={identity.thinFg} backgroundColor={next.bg}>{identity.sepThin}</Text>
              : <Text key={`sep-${i}`} color={block.bg} backgroundColor={next.bg}>{identity.sep}</Text>,
          ];
        })}
        <Text key="end" color={last.bg}>{identity.sep}</Text>
      </Text>
    </Box>,
  ];
}

// Each of these takes two cells of the terminal.
const WIDE =
  /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6\u{1f000}-\u{3fffd}]|\p{Extended_Pictographic}/u;
/** The cells of a text in the terminal; never fewer than it takes. */
const cellsOf = (text: string) => [...text].reduce((sum, one) => sum + (WIDE.test(one) ? 2 : 1), 0);

// The Monitor button, `[ Monitor ]`, with the gap before it.
const BUTTON_CELLS = 12;
// What stays of a plan's name in the terminal when the row is narrow.
const NAME_CELLS = 8;

/**
 * True when the counts of the backlog have their whole place in the row: a cut
 * one would read as another number. The terminal gives the exact cells, and
 * there the plan's name gives way first, as it does without the counts. Another
 * surface draws a proportional font, so there this is an estimate, with the
 * whole name in it.
 */
function hasRoom(
  isTerminal: boolean,
  identity: Identity,
  chip: LiveChip | null,
  counts: RunChip | null,
  backlog: BacklogCounts,
  width: number,
): boolean {
  const blocks = [identity.project, ...(identity.worktree === undefined ? [] : [identity.worktree])];
  const parts = [
    isTerminal
      ? identity.cap
        + blocks
          .map((block, i) => ` ${blockText(block)} ${blocks[i + 1]?.bg === block.bg ? identity.sepThin : identity.sep}`)
          .join("")
      : blocks.map((block) => withoutPrivateUse(blockText(block))).filter((text) => text !== "").join(" · "),
  ];
  if (counts !== null) {
    parts.push(runParts(counts).map((one) => one.text).join(" · "));
  }
  if (chip !== null) {
    const gaps = SEVERITIES.filter((one) => chip.gaps[one] > 0).map((one) => ` · ${LETTERS[one]} ${chip.gaps[one]}`);
    parts.push(
      "▰".repeat(chip.glyphs.length),
      isTerminal ? " ".repeat(Math.min(NAME_CELLS, cellsOf(chip.name))) : chip.name,
      `${chip.count} ${chip.word}${gaps.join("")} ${chip.took}`,
    );
  }
  const dots = (isTerminal ? 0 : 1) + (parts.length > 1 ? 1 : 0);
  parts.push(...Array.from({ length: dots }, () => "·"));
  parts.push(`Backlog ${backlogParts(backlog).map((one) => one.text).join(" · ")}`);

  // One cell between two parts.
  return cellsOf(parts.join(" ")) + BUTTON_CELLS <= width;
}

/** The counts of the run, for the row above the prompt of its parent. */
function runParts(chip: RunChip): { key: string; text: string; color?: string }[] {
  return [
    { key: "running", text: `${chip.running} running` },
    { key: "waiting", text: `${chip.waiting} waiting` },
    { key: "done", text: `${chip.done} done` },
    ...(chip.failed > 0 ? [{ key: "failed", text: `${chip.failed} failed`, color: FILL["red"]! }] : []),
    ...(chip.needYou > 0 ? [{ key: "need-you", text: `${chip.needYou} need you`, color: FILL["purple"]! }] : []),
  ];
}

/**
 * The row above the prompt: the project and worktree blocks; then, in the
 * session of a plan, the plan in colored text, in the parent of a run the
 * counts of its plans; then, in each session, the counts of the backlog; and
 * always a Monitor button on the right. Outside a git repository there is no
 * identity, and so no backlog.
 * The glyphs sit outside the Button, since a desktop Button draws one plain
 * label.
 */
export function drawChip(
  ui: Ui,
  isTerminal: boolean,
  identity: Identity | null,
  shown: LiveChip | RunChip | null,
  open: () => unknown,
  backlog: BacklogCounts | null,
  width: number,
) {
  const { Box, Text, Button } = ui;
  // A value that an older version stored has no kind: it shows nothing.
  const chip = shown?.kind === "plan" ? shown : null;
  const counts = shown?.kind === "run" ? shown : null;
  const hasPlan = chip !== null || counts !== null;
  const hasBacklog = backlog !== null
    && identity !== null
    && width >= (hasPlan ? BACKLOG_WIDTH.withPlan : BACKLOG_WIDTH.alone)
    && hasRoom(isTerminal, identity, chip, counts, backlog, width);

  return (
    <Box
      flexDirection="row"
      justifyContent="space-between"
      alignItems="center"
      gap="sm"
    >
      <Box flexDirection="row" alignItems="center" gap="xs" flexShrink={1} overflow="hidden">
        {identity !== null && drawBlocks(ui, isTerminal, identity)}
        {!isTerminal && identity !== null && hasPlan && <Text dimColor>·</Text>}
        {counts !== null && (
          <Box flexShrink={1} overflow="hidden">
            <Text wrap="truncate">
              {runParts(counts).flatMap(({ key, text, color }, i) => [
                ...(i === 0 ? [] : [<Text key={`dot-${key}`} dimColor>{" · "}</Text>]),
                <Text key={key} {...(color === undefined ? {} : { color })}>{text}</Text>,
              ])}
            </Text>
          </Box>
        )}
        {chip !== null && (
          <Box flexDirection="row" alignItems="center" gap="xs" flexShrink={1} overflow="hidden">
            <Box flexShrink={0}>
              <Text>
                {chip.glyphs.map((color, i) =>
                  color === null
                    ? <Text key={`glyph-${i}`} dimColor>▰</Text>
                    : <Text key={`glyph-${i}`} color={color}>▰</Text>
                )}
              </Text>
            </Box>
            <Box flexShrink={1} overflow="hidden">
              <Text wrap="truncate">{chip.name}</Text>
            </Box>
            <Box flexShrink={0}>
              <Text>
                <Text key="count" dimColor>{`${chip.count} `}</Text>
                <Text key="word" color={chip.color}>{chip.word}</Text>
                {countsOf(ui, "gaps", chip.gaps, { isShort: true, lead: " · " })}
                <Text key="took" dimColor>{` ${chip.took}`}</Text>
              </Text>
            </Box>
          </Box>
        )}
        {hasBacklog && (!isTerminal || hasPlan) && <Text dimColor>·</Text>}
        {hasBacklog && (
          // Where the room is an estimate, a cut has to end in an ellipsis.
          <Box key="backlog" {...(isTerminal ? { flexShrink: 0 } : { flexShrink: 1, overflow: "hidden" })}>
            {backlogCounts(ui, backlog)}
          </Box>
        )}
      </Box>
      <Box flexShrink={0}>
        <Button key="vwf-chip" label="Monitor" onPress={open} />
      </Box>
    </Box>
  );
}

/** One line of a text from a plan file or of a folder name, with no control character. */
const flat = (text: string) => str(text).replace(/\s+/g, " ").trim();

const LETTERS: Record<GapSeverity, string> = { critical: "C", high: "H", medium: "M", small: "S" };
const HUES: Record<GapSeverity, string> = { critical: "red", high: "yellow", medium: "blue", small: "gray" };

/** The color of a category of gaps. */
export const hueOf = (severity: GapSeverity) => FILL[HUES[severity]]!;

/** The open gaps as four counts, `C 0 · H 1 · M 0 · S 2`; without those at 0 for the row above the prompt. */
export function countsOf(ui: Ui, key: string, gaps: GapCounts, options: { isShort?: boolean; lead?: string } = {}) {
  const { Text } = ui;
  const shown = SEVERITIES.filter((one) => options.isShort !== true || gaps[one] > 0);
  if (shown.length === 0) {
    return false;
  }

  return (
    <Text key={key} size="caption" wrap="truncate">
      {options.lead !== undefined && <Text key="lead" dimColor>{options.lead}</Text>}
      {shown.flatMap((one, i) => [
        ...(i === 0 ? [] : [<Text key={`dot-${one}`} dimColor>{" · "}</Text>]),
        gaps[one] === 0
          ? <Text key={one} dimColor>{`${LETTERS[one]} 0`}</Text>
          : <Text key={one} color={hueOf(one)}>{`${LETTERS[one]} ${gaps[one]}`}</Text>,
      ])}
    </Text>
  );
}

/** The open gaps of a plan of the graph, `gaps: 2 medium · 3 small`; as letters where the words have no room. */
function gapWords(ui: Ui, gaps: GapCounts, isComplete: boolean, room: number) {
  const { Text } = ui;
  const shown = SEVERITIES.filter((one) => gaps[one] > 0);
  if (shown.length === 0) {
    return <Text key="gaps" size="caption" dimColor>{isComplete ? "no open gaps" : " "}</Text>;
  }
  const length = "gaps: ".length + shown.map((one) => `${gaps[one]} ${one}`).join(" · ").length;

  return length > room
    ? countsOf(ui, "gaps", gaps, { isShort: true, lead: "gaps: " })
    : (
      <Text key="gaps" size="caption" wrap="truncate">
        <Text key="lead" dimColor>{"gaps: "}</Text>
        {shown.flatMap((one, i) => [
          ...(i === 0 ? [] : [<Text key={`dot-${one}`} dimColor>{" · "}</Text>]),
          <Text key={one} color={hueOf(one)}>{`${gaps[one]} ${one}`}</Text>,
        ])}
      </Text>
    );
}

/** The least characters of the row above the prompt that has the counts of the backlog. */
const BACKLOG_WIDTH = { alone: 80, withPlan: 120 };

const PRIORITY_HUES: Record<string, string> = { P0: "red", P1: "yellow" };
/** The color of a priority: red, yellow, or gray for each other one and for none. */
const priorityHue = (priority: string) => FILL[PRIORITY_HUES[priority] ?? "gray"]!;

/** The counts that show, each with its text. */
const backlogParts = (counts: BacklogCounts) =>
  (["P0", "P1", "P2", "none"] as const)
    .filter((one) => one !== "none" || counts.none > 0)
    .map((one) => ({ one, text: `${one} ${counts[one]}${counts.hasMore ? "+" : ""}` }));

/** The items that wait for a plan, `Backlog P0 7 · P1 14 · P2 30`: in the row, the summary and the list. */
export function backlogCounts(ui: Ui, counts: BacklogCounts) {
  const { Text } = ui;

  return (
    <Text key="backlog-counts" wrap="truncate">
      <Text key="lead" dimColor>{"Backlog "}</Text>
      {backlogParts(counts).flatMap(({ one, text }, i) => [
        ...(i === 0 ? [] : [<Text key={`dot-${one}`} dimColor>{" · "}</Text>]),
        <Text key={one} {...(counts[one] === 0 ? { dimColor: true } : { color: priorityHue(one) })}>
          {text}
        </Text>,
      ])}
    </Text>
  );
}

/** The summary of the backlog in each view of the pane, with the button that opens the list. */
export function drawBacklogLine(ui: Ui, backlog: Backlog | null, isTerminal: boolean, open: () => unknown) {
  if (backlog === null) {
    return false;
  }
  const { Box, Text, Button } = ui;

  return (
    <Box key="backlog-line" flexDirection="row" alignItems="center" gap={isTerminal ? 1 : "sm"}>
      {backlog.counts !== null
        ? backlogCounts(ui, backlog.counts)
        : <Text dimColor>{backlog.problem === null ? "Backlog: reading…" : "Backlog: not read"}</Text>}
      <Button key="backlog" label="Backlog" {...(isTerminal ? { hotkey: "b" } : {})} onPress={open} />
    </Box>
  );
}

export type BacklogList = {
  backlog: Backlog;
  view: BacklogView;
  now: number;
  isTerminal: boolean;
  /** The list is a screen of its own, with these two buttons. */
  over?: { back: () => unknown; close: () => unknown };
  /** The list is a part of Home: the P0 and P1 items that wait for a plan, and a button that opens the whole list. */
  home?: { open: () => unknown };
  refresh: () => unknown;
  /** Opens the text of an item, or closes it. */
  toggle: (id: string) => unknown;
  copyCommand: (command: string, surface: string) => unknown;
};

/** How many items that wait for a plan Home does not draw, and where they are; undefined for none. */
function restOf({ counts }: Backlog, drawn: number): string | undefined {
  const count = counts === null ? 0 : counts.P0 + counts.P1 + counts.P2 + counts.none - drawn;
  if (counts === null || count <= 0) {
    return undefined;
  }
  const names = [...(counts.P2 > 0 ? ["P2"] : []), ...(counts.none > 0 ? ["no priority"] : [])];

  return `▸ ${count}${counts.hasMore ? "+" : ""} more item${count === 1 ? "" : "s"}${
    names.length === 0 ? "" : `: ${names.join(", ")}`
  }`;
}

/** The list of the backlog, in place of the view of the pane or as a part of Home. */
export function drawBacklog(ui: Ui, p: BacklogList) {
  const { Box, Text, Button } = ui;
  const { backlog, isTerminal, over, home } = p;
  const items = home === undefined
    ? backlog.items
    : backlog.items.filter((item) => item.isCounted && ["P0", "P1"].includes(item.priority));
  const rest = home === undefined ? undefined : restOf(backlog, items.length);
  const hotkey = (key: string) => isTerminal ? { hotkey: key } : {};
  const age = backlog.isReading
    ? "reading…"
    : backlog.readAt === null
    ? "not read yet"
    : `read ${span(backlog.readAt, Math.max(p.now, backlog.readAt))} ago`;

  const itemRow = (item: Backlog["items"][number]) => {
    const isOpen = p.view.item?.id === item.id;
    const title = [item.ref, shorten(item.title, MAX_TITLE)].filter((one) => one !== "").join(" ");
    const head = `${isOpen ? "▾" : "▸"} ${title}`;
    const rest = [shorten(item.group, MAX_GROUP), wordOf(item)].filter((one) => one !== "").join(" · ");
    const command = commandOf(item);
    const onPress = () => p.toggle(item.id);

    return (
      <Box key={`row-${item.id}`} flexDirection="column">
        {isTerminal
          ? (
            <Button key={`item-${item.id}`} plain onPress={onPress}>
              {head}
              {rest !== "" && <Text dimColor>{` · ${rest}`}</Text>}
            </Button>
          )
          : (
            <Box flexDirection="row" flexWrap="wrap" alignItems="center" gap="xs">
              <Button key={`item-${item.id}`} plain label={head} onPress={onPress} />
              {rest !== "" && <Text dimColor size="caption">{rest}</Text>}
            </Box>
          )}
        {isOpen && (
          <Box key="item-open" flexDirection="column" paddingLeft={2} gap={isTerminal ? 0 : "xs"}>
            <Text key="item-text">{p.view.item?.text.trim() ? p.view.item.text : "This item has no text."}</Text>
            {command !== undefined && (
              <Box flexDirection="row">
                <Button
                  key="copy-command"
                  label="Copy plan command"
                  onPress={(press) => p.copyCommand(command, press.surface)}
                />
              </Box>
            )}
          </Box>
        )}
      </Box>
    );
  };

  return (
    <Box
      key={home === undefined ? "backlog-list" : "backlog-inline"}
      flexDirection="column"
      gap={isTerminal ? 0 : "sm"}
    >
      <Box
        key={home === undefined ? "backlog-head" : "backlog-line"}
        flexDirection="row"
        flexWrap="wrap"
        alignItems="center"
        gap={isTerminal ? 1 : "sm"}
      >
        {over !== undefined && <Button key="backlog-back" label="Back" {...hotkey("b")} onPress={over.back} />}
        {backlog.counts !== null
          ? backlogCounts(ui, backlog.counts)
          : home !== undefined && (
            <Text dimColor>{backlog.problem === null ? "Backlog: reading…" : "Backlog: not read"}</Text>
          )}
        <Text key="backlog-age" dimColor>{age}</Text>
        <Button key="backlog-refresh" label="Refresh" {...hotkey("r")} onPress={p.refresh} />
        {home !== undefined && <Button key="backlog" label="Backlog" {...hotkey("b")} onPress={home.open} />}
        {over !== undefined && (
          <Button
            key="close"
            label="Close"
            {...(isTerminal ? { hotkey: "c" } : { role: "dismiss" as const })}
            onPress={over.close}
          />
        )}
      </Box>
      {backlog.problem !== null && <Text key="backlog-problem" color={FILL["red"]!}>{backlog.problem}</Text>}
      {backlog.problem !== null && items.length > 0 && (
        <Text key="backlog-old" dimColor>These are the last items that were read.</Text>
      )}
      {backlog.readAt === null && backlog.isReading && <Text key="backlog-wait" dimColor>Reading the backlog…</Text>}
      {backlog.readAt !== null && items.length === 0 && rest === undefined && (
        <Text key="backlog-empty" dimColor>
          {home === undefined ? "The backlog is empty." : "No item waits for a plan."}
        </Text>
      )}
      {groupsOf(items).map(({ section, items }) => (
        <Box key={`section-${section}`} flexDirection="column" {...(isTerminal ? { marginTop: 1 } : {})}>
          <Text bold color={priorityHue(section)}>{section}</Text>
          {items.map(itemRow)}
        </Box>
      ))}
      {home !== undefined && rest !== undefined && <Button key="backlog-rest" plain label={rest} onPress={home.open} />}
      {home === undefined && backlog.last !== null && <Text key="backlog-last" dimColor>{backlog.last}</Text>}
    </Box>
  );
}

export type LineView = {
  text: string;
  isProblem: boolean;
  isTerminal: boolean;
  width: number;
  close: () => unknown;
  /** Opens Home. */
  home?: (() => unknown) | undefined;
  /** The summary of the backlog, from `drawBacklogLine`. */
  backlog: RenderChildren;
};

/** The Home and Close buttons of the line and of Home. */
function controlsOf(ui: Ui, p: { isTerminal: boolean; close: () => unknown; home?: (() => unknown) | undefined }) {
  const { Box, Text, Button } = ui;

  return (
    <Box key="controls" flexDirection="row" flexShrink={0} gap="xs">
      {p.home !== undefined && (
        <Button key="home" label="Home" {...(p.isTerminal ? { hotkey: "h" } : {})} onPress={p.home} />
      )}
      {p.isTerminal && p.home !== undefined && <Text>{" "}</Text>}
      <Button
        key="close"
        label="Close"
        {...(p.isTerminal ? { hotkey: "c" } : { role: "dismiss" as const })}
        onPress={p.close}
      />
    </Box>
  );
}

/** The pane with one line: a wait, a problem, or what runs in another session. */
export function drawLine(ui: Ui, p: LineView) {
  const { Box, Text } = ui;

  return (
    <Box flexDirection="column" gap="xs">
      {controlsOf(ui, p)}
      <Text {...(p.isProblem ? { color: FILL["red"]! } : {})}>{flat(p.text)}</Text>
      {p.backlog}
    </Box>
  );
}

const SIGNS: Record<PlanState, { sign: string; word: string; color?: string }> = {
  "done": { sign: "✓", word: "done", color: "green" },
  "needs-you": { sign: "?", word: "needs you", color: "purple" },
  "failed": { sign: "✗", word: "failed", color: "red" },
  "paused": { sign: "‖", word: "paused", color: "yellow" },
  "running": { sign: "▶", word: "running", color: "blue" },
  "starting": { sign: "…", word: "starting", color: "blue" },
  "ready": { sign: "○", word: "ready" },
  "waits": { sign: "·", word: "waits" },
};
/** The states in which a box has the wave and the units. */
const GOING: PlanState[] = ["needs-you", "paused", "running"];

export type GraphView = {
  graph: Graph;
  summaries: Record<string, PlanSummary>;
  openSummary?: string | undefined;
  isMoreOpen: boolean;
  /** `Run.collapsed`. */
  collapsed: string[];
  toggleCollapsed: (key: string) => unknown;
  /** The run ended: the graph keeps its last state. */
  isFrozen: boolean;
  problem?: string | undefined;
  readAt?: number | undefined;
  isTerminal: boolean;
  /** The characters of a line of the pane. */
  width: number;
  close: () => unknown;
  toggleSummary: (id: string) => unknown;
  toggleMore: () => unknown;
  /** Opens the details of a complete plan that is not in the columns. */
  pick: (id: string) => unknown;
  copyOpener: (id: string, surface: string) => unknown;
  /** The items of the backlog that wait, from `drawBacklog`. */
  backlog: RenderChildren;
};

/** The least characters of text in a column; with less, the graph is a list. */
const COLUMN_MIN = 22;
/** The most columns of a desktop. */
const COLUMNS_MAX = 6;
/** A terminal box: its frame and four lines; a line of the graph meets it at the state. */
const BOX_ROWS = 6;
const BOX_MAX = 40;
/** A desktop place and strip, in CSS pixels: a spacer of this height holds each place, so the lines meet the boxes. */
const PLACE_HEIGHT = 104;
const STRIP_WIDTH = 40;
/** What a strip takes of a desktop line, in characters. */
const STRIP_COLUMNS = 6;
/** An Svg has a largest size: a strip draws no more lines. */
const LINES_MAX = 800;

/** One part of a line, between two columns. */
type Leg = { from: string; at: number; to: number };

/** The parts of the lines between each two columns; lines that share a part draw it once. */
function legsOf(graph: Graph): Leg[][] {
  const column = new Map(graph.nodes.map((node) => [node.id, node.column]));
  const strips = graph.columns.slice(1).map(() => new Map<string, Leg>());
  for (const edge of graph.edges) {
    const first = column.get(edge.from) ?? 0;
    for (let i = 0; i + 1 < edge.places.length; i++) {
      const leg = { from: edge.from, at: edge.places[i]!, to: edge.places[i + 1]! };
      strips[first + i]?.set(`${leg.at} ${leg.to}`, leg);
    }
  }

  return strips.map((one) => [...one.values()]);
}

// A cell of a terminal strip by where its lines go: up 1, down 2, left 4, right 8.
const CORNERS = " │││─┘┐┤─└┌├─┴┬┼";

/** The lines of one place on the left of a strip: all of one parent. */
type Net = { at: number; targets: number[] };
/** One vertical part of a net: the rows where it is met from the left, and those where it leaves to the right. */
type Turn = { net: Net; lefts: number[]; rights: number[]; column: number };

/** The row of a place at which the lines meet its box. */
const rowOf = (place: number) => place * BOX_ROWS + 2;

/**
 * The vertical parts of a strip, each in its column. A net that leaves a row
 * turns left of each net that arrives on that row, so no two of them share a
 * piece of it. Where the nets need each other's place, one of them turns twice,
 * over a free row between the boxes.
 */
function turnsOf(nets: Net[], places: number): Turn[] {
  const span = ({ at, targets }: Net) => Math.max(...targets.map((to) => Math.abs(to - at)));
  // More targets first, so that a net can join them; then the shorter one, for fewer crossings.
  const left = nets
    .filter(({ at, targets }) => targets.some((to) => to !== at))
    .sort((a, b) => b.targets.length - a.targets.length || span(a) - span(b) || a.at - b.at);
  const turns: Turn[] = [];
  const ends = ({ lefts, rights }: Turn) => [Math.min(...lefts, ...rights), Math.max(...lefts, ...rights)] as const;
  const add = (net: Net, lefts: number[], rights: number[], after: Turn[]): Turn => {
    const turn: Turn = { net, lefts, rights, column: Math.max(0, ...after.map((one) => one.column)) + 1 };
    const [top, bottom] = ends(turn);
    const isTaken = () =>
      turns.some((one) => one.column === turn.column && ends(one)[0] <= bottom && top <= ends(one)[1]);
    while (isTaken()) {
      turn.column++;
    }
    turns.push(turn);

    return turn;
  };
  const leaves = new Map<Net, Turn>();
  const free = new Set(
    Array.from({ length: places * BOX_ROWS }, (_, row) => row).filter((row) => row % BOX_ROWS !== rowOf(0)),
  );
  while (left.length > 0) {
    const waitsFor = (net: Net) => left.some((one) => one !== net && !leaves.has(one) && net.targets.includes(one.at));
    const net = left.find((one) => !waitsFor(one));
    if (net !== undefined) {
      left.splice(left.indexOf(net), 1);
      const before = [...leaves].filter(([one]) => one !== net && net.targets.includes(one.at)).map(([, turn]) => turn);
      const first = leaves.get(net);
      const rights = net.targets.filter((to) => to !== net.at).map(rowOf);
      if (first === undefined) {
        leaves.set(net, add(net, [rowOf(net.at)], rights, before));
      } else {
        add(net, first.rights, rights, [...before, first]);
      }
      continue;
    }
    // Each one that is left waits: the first turns out of its row now, and to its targets later.
    const split = left.find((one) => !leaves.has(one))!;
    const from = rowOf(split.at);
    const aim = from + (split.targets.some((to) => to > split.at) ? 1 : -1) * BOX_ROWS / 2;
    const row = [...free].sort((a, b) => Math.abs(a - aim) - Math.abs(b - aim))[0]!;
    free.delete(row);
    leaves.set(split, add(split, [from], [row], []));
  }

  return turns;
}

/**
 * One strip between two terminal columns, as rows of box-drawing characters.
 * Where two lines cross, the horizontal one has a break. An arriving line joins
 * the lines on its row only when it leads to no place that they do not go to.
 */
export function stripRows(legs: Leg[], places: number): string[] {
  const nets: Net[] = [...new Set(legs.map((leg) => leg.at))].map((at) => ({
    at,
    targets: legs.filter((leg) => leg.at === at).map((leg) => leg.to),
  }));
  const turns = turnsOf(nets, places);
  const width = Math.max(1, ...turns.map((turn) => turn.column)) + 2;
  const cells = Array.from({ length: places * BOX_ROWS }, () => new Array<number>(width).fill(0));
  // The nets on each cell that a horizontal part passes.
  const passing = new Map<string, Net[]>();
  const pass = (net: Net, row: number, from: number, to: number) => {
    for (let x = from; x < to; x++) {
      cells[row]![x] = 12;
      passing.set(`${row} ${x}`, [...passing.get(`${row} ${x}`) ?? [], net]);
    }
  };
  for (const net of nets) {
    const mine = turns.filter((turn) => turn.net === net);
    const [first, last] = [mine[0], mine[mine.length - 1]];
    pass(net, rowOf(net.at), 0, net.targets.includes(net.at) ? width : first?.column ?? 0);
    if (first !== undefined && last !== undefined) {
      if (first !== last) {
        pass(net, first.rights[0]!, first.column + 1, last.column);
      }
      last.rights.forEach((row) => pass(net, row, last.column + 1, width));
    }
  }
  for (const { net, lefts, rights, column } of turns) {
    const rows = [...lefts, ...rights];
    const [top, bottom] = [Math.min(...rows), Math.max(...rows)];
    for (let row = top; row <= bottom; row++) {
      const others = passing.get(`${row} ${column}`)?.filter((one) => one !== net) ?? [];
      const isJoined = rights.includes(row)
        && others.length > 0
        && others.every((one) => net.targets.every((to) => one.targets.includes(to)));
      const isStraight = row === rowOf(net.at) && net.targets.includes(net.at);
      cells[row]![column] = (row > top ? 1 : 0)
        | (row < bottom ? 2 : 0)
        | (lefts.includes(row) || isJoined ? 4 : 0)
        | (rights.includes(row) || (isStraight && lefts.includes(row)) ? 8 : 0);
    }
  }

  return cells.map((line) => line.map((bits) => CORNERS[bits] ?? " ").join(""));
}

/** One strip between two desktop columns. */
function stripSvg(legs: Leg[], places: number): string {
  const middle = (place: number) => place * PLACE_HEIGHT + PLACE_HEIGHT / 2;
  const half = STRIP_WIDTH / 2;

  return svgOf(
    places * PLACE_HEIGHT,
    legs.slice(0, LINES_MAX).map(({ at, to }) =>
      `<path d="M0 ${middle(at)}C${half} ${middle(at)} ${half} ${middle(to)} ${STRIP_WIDTH} ${
        middle(to)
      }" fill="none" stroke="${PENDING}" stroke-width="1.5"/>`
    ),
    STRIP_WIDTH,
  );
}

/** What a box says of a plan: the state line and the parts of the line below it. */
function wordsOf(node: GraphNode, summary: PlanSummary) {
  const { sign, word, color } = SIGNS[summary.state];
  const isGoing = GOING.includes(summary.state);
  const state = summary.state === "waits" ? `waits for ${node.openParents.length}` : word;

  return {
    sign,
    color: color === undefined ? undefined : FILL[color],
    state: isGoing && summary.wave !== undefined
      ? `${state} · wave ${summary.wave.at} of ${summary.wave.of}`
      : state,
    units: isGoing && summary.units !== undefined ? `${summary.units.done}/${summary.units.of} units` : "",
    problem: flat(node.problem ?? ""),
    member: flat(node.member ?? ""),
  };
}

/** The `[-]` or `[+]` button of a part of Home that collapses. */
function foldButton(ui: Ui, p: GraphView, key: string) {
  const { Button } = ui;

  return (
    <Button
      key={`fold-${key.replace(" ", "-")}`}
      plain
      label={p.collapsed.includes(key) ? "[+]" : "[-]"}
      onPress={() => p.toggleCollapsed(key)}
    />
  );
}

type Branch = { node: GraphNode; depth: number; below: number; isCollapsed: boolean };

/**
 * The plans as a tree, without those under a collapsed one. A plan sits under
 * the last of its parents, the one that holds it the longest; `below` counts
 * the plans under it at all depths.
 */
export function treeOf(nodes: GraphNode[], collapsed: string[]): Branch[] {
  const children = new Map<string | undefined, GraphNode[]>();
  for (const node of nodes) {
    // A parent is in an earlier column, so no loop can come in.
    const above = nodes.filter((one) => node.parents.includes(one.id) && one.column < node.column).pop()?.id;
    children.set(above, [...(children.get(above) ?? []), node]);
  }
  const under = (id: string | undefined, depth: number): Branch[] =>
    (children.get(id) ?? []).flatMap((node) => {
      const rest = under(node.id, depth + 1);
      const isCollapsed = rest.length > 0 && collapsed.includes(`tree ${node.id}`);

      return [{ node, depth, below: rest.length, isCollapsed }, ...(isCollapsed ? [] : rest)];
    });

  return under(undefined, 0);
}

/** The time since `at`, in seconds below one minute. */
const ageOf = (at: number, now: number) =>
  now - at < 60_000 ? `${Math.max(0, Math.round((now - at) / 1000))}s` : span(at, now);

/** The Running part of Home: each plan that goes on, and what it does now. Those that need the user come first. */
function drawRunning(ui: Ui, p: GraphView) {
  const { Box, Text } = ui;
  const now = p.readAt ?? 0;
  const going = p.graph.nodes.flatMap((node) => {
    const summary = p.summaries[node.id];

    return summary !== undefined && (summary.activity !== undefined || summary.state === "starting")
      ? [{ node, summary }]
      : [];
  });
  if (p.isFrozen || going.length === 0) {
    return false;
  }
  const order = [...going].sort((a, b) =>
    Number(b.summary.state === "needs-you") - Number(a.summary.state === "needs-you")
  );

  return (
    <Box key="running" flexDirection="column" gap={p.isTerminal ? 0 : "xs"}>
      <Text key="running-title" bold>{`Running · ${going.length} plan${going.length === 1 ? "" : "s"}`}</Text>
      {order.map(({ node, summary }) => {
        const words = wordsOf(node, summary);
        const { activity } = summary;
        const hue = words.color === undefined ? {} : { color: words.color };
        const line = (key: string, text: string, more: { color?: string; dimColor?: boolean } = {}) => (
          <Text key={key} size="caption" wrap="truncate" {...more}>{flat(text)}</Text>
        );
        const who = summary.session === undefined ? "" : callOf(whoOf(summary.session));
        const tool = activity?.tool;
        const facts = [words.state, words.units, activity?.chip.took ?? ""].filter((one) => one !== "").join(" · ");

        return (
          <Box key={`run-${node.id}`} flexDirection="column">
            <Box flexDirection="row" gap={1} alignItems="center">
              {foldButton(ui, p, `run ${node.id}`)}
              <Box flexShrink={1} overflow="hidden">
                <Text wrap="truncate" bold>{`${words.sign} ${flat(node.name)}`}</Text>
              </Box>
              <Box flexShrink={0}>
                <Text key="facts" {...hue}>{facts}</Text>
              </Box>
            </Box>
            {!p.collapsed.includes(`run ${node.id}`) && (
              <Box key="run-open" flexDirection="column" paddingLeft={p.isTerminal ? 4 : 2}>
                {activity !== undefined && activity.chip.glyphs.length > 0 && (
                  <Text key="glyphs">
                    {activity.chip.glyphs.map((color, i) => (
                      <Text key={`glyph-${i}`} {...(color === null ? { dimColor: true } : { color })}>▰</Text>
                    ))}
                  </Text>
                )}
                {activity?.questions.map((text, i) => line(`ask-${i}`, text, { color: FILL["purple"]! }))}
                {activity?.work.map((one) => {
                  const from = time(one.started);

                  return line(
                    `work-${one.id}`,
                    [
                      [one.id, one.title].filter((text) => text !== "").join(" "),
                      one.kind,
                      one.agent ?? "",
                      from === undefined ? "" : ageOf(from, now),
                    ]
                      .filter((text) => text !== "")
                      .join(" · "),
                  );
                })}
                {activity !== undefined
                  && activity.work.length === 0
                  && summary.state === "running"
                  && line("idle", "between two steps", { dimColor: true })}
                {tool !== undefined && line(
                  "tool",
                  `Last call: ${[tool.tool, tool.summary].filter((one) => one !== "").join(" — ")}${
                    tool.at === undefined ? "" : ` · ${ageOf(tool.at, now)} ago`
                  }`,
                  { dimColor: true },
                )}
                {summary.state === "paused" && summary.detail !== "" && line("why", summary.detail)}
                {line("run-session", who === "" ? "In a session with no known name" : `Session ${who}`, {
                  dimColor: true,
                })}
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
}

/** Home: the graph of the plans, in columns with lines or as a list where they do not fit, and the backlog. */
export function drawGraph(ui: Ui, p: GraphView) {
  const { Box, Text, Button } = ui;
  const { graph, isTerminal } = p;
  const drawn = graph.nodes.flatMap((node) => {
    const summary = p.summaries[node.id];

    return summary === undefined ? [] : [{ node, summary, words: wordsOf(node, summary) }];
  });
  const byId = new Map(drawn.map((one) => [one.node.id, one]));
  const legs = legsOf(graph);
  const count = Math.max(1, graph.columns.length);
  const places = Math.max(0, ...graph.columns.map((slots) => slots.length));
  const strips = isTerminal ? legs.map((some) => stripRows(some, places)) : [];
  const stripsWidth = isTerminal
    ? strips.reduce((sum, rows) => sum + (rows[0]?.length ?? 0), 0)
    : STRIP_COLUMNS * legs.length;
  // Two characters of a column are its frame.
  const size = Math.min(BOX_MAX, Math.floor((p.width - stripsWidth) / count));
  const isList = size - 2 < COLUMN_MIN || (!isTerminal && graph.columns.length > COLUMNS_MAX);

  const nameButton = ({ node, words }: (typeof drawn)[number], room: number) => {
    const text = flat(node.name);
    const onPress = () => p.toggleSummary(node.id);

    // A desktop Button draws one plain label.
    return isTerminal
      ? (
        <Button key={`plan-${node.id}`} plain onPress={onPress}>
          <Text {...(words.color === undefined ? {} : { color: words.color })}>{words.sign}</Text>
          {` ${fit(text, room)}`}
        </Button>
      )
      : <Button key={`plan-${node.id}`} plain label={`${words.sign} ${text}`} onPress={onPress} />;
  };
  const stateText = ({ words }: (typeof drawn)[number]) => (
    <Text
      key="state"
      size="caption"
      wrap="truncate"
      {...(words.color === undefined ? { dimColor: true } : { color: words.color })}
    >
      {words.state}
    </Text>
  );
  // The units, the red problem and the member share one line: each box has the same height.
  const moreText = ({ words }: (typeof drawn)[number], after = "") => {
    const parts = [
      { key: "units", text: words.units },
      { key: "problem", text: words.problem },
      { key: "member", text: words.member },
      { key: "after", text: after },
    ]
      .filter(({ text }) => text !== "");

    return (
      <Text key="more" size="caption" wrap="truncate">
        {parts.length === 0 && " "}
        {parts.flatMap(({ key, text }, i) => [
          ...(i === 0 ? [] : [<Text key={`dot-${key}`} dimColor>{" · "}</Text>]),
          key === "problem"
            ? <Text key={key} color={FILL["red"]!}>{text}</Text>
            : <Text key={key} dimColor>{text}</Text>,
        ])}
      </Text>
    );
  };
  const borderOf = ({ node, words }: (typeof drawn)[number]) => {
    const hue = node.problem === undefined ? words.color ?? PENDING : FILL["red"]!;

    return p.openSummary === node.id || isTerminal ? hue : `${hue}80`;
  };
  const boxLines = (one: (typeof drawn)[number]) => [
    nameButton(one, size - 4),
    stateText(one),
    moreText(one),
    gapWords(ui, one.summary.gaps, one.summary.state === "done", size - 4),
  ];

  const list = () =>
    treeOf(drawn.map((one) => one.node), p.collapsed).map(({ node, depth, below, isCollapsed }) => {
      const one = byId.get(node.id)!;
      const indent = Math.min(12, 2 * depth);
      const parents = node.parents.map(shortName).map(flat).join(", ");

      return (
        <Box key={`item-${node.id}`} flexDirection="column" paddingLeft={indent}>
          <Box flexDirection="row" gap={1} alignItems="center">
            {below === 0
              ? <Text key="leaf" dimColor>{isTerminal ? " · " : "·"}</Text>
              : foldButton(ui, p, `tree ${node.id}`)}
            {nameButton(one, Math.min(flat(node.name).length, Math.max(8, p.width - indent - 40)))}
            {stateText(one)}
            {isCollapsed && <Text key="hidden" dimColor size="caption">{`+${below} hidden`}</Text>}
          </Box>
          <Box flexDirection="row" gap={1} paddingLeft={isTerminal ? 6 : 2}>
            <Box flexShrink={0}>
              {gapWords(ui, one.summary.gaps, one.summary.state === "done", Math.floor(p.width / 2))}
            </Box>
            <Box flexShrink={1} overflow="hidden">
              {moreText(one, parents === "" ? "" : `after ${parents}`)}
            </Box>
          </Box>
        </Box>
      );
    });

  const terminalColumns = () => (
    <Box key="columns" flexDirection="row">
      {graph.columns.flatMap((slots, i) => [
        <Box key={`column-${i}`} flexDirection="column" width={size} flexShrink={0}>
          {slots.map((slot, place) => {
            const one = slot.kind === "plan" ? byId.get(slot.id) : undefined;

            return one === undefined
              ? (
                <Box key={`lane-${place}`} height={BOX_ROWS} paddingTop={2}>
                  {slot.kind === "lane" && <Text dimColor>{"─".repeat(size)}</Text>}
                </Box>
              )
              : (
                <Box
                  key={`box-${one.node.id}`}
                  flexDirection="column"
                  height={BOX_ROWS}
                  borderStyle={p.openSummary === one.node.id ? "bold" : "round"}
                  borderColor={borderOf(one)}
                  overflow="hidden"
                >
                  {boxLines(one)}
                </Box>
              );
          })}
        </Box>,
        ...(strips[i] === undefined ? [] : [
          <Box key={`strip-${i}`} flexDirection="column" flexShrink={0}>
            {strips[i].map((row, at) => <Text key={`row-${at}`} dimColor>{row}</Text>)}
          </Box>,
        ]),
      ])}
    </Box>
  );

  const desktopColumns = () => {
    const { Svg } = ui as GraphicUi;
    const spacer = <Svg key="spacer" source={svgOf(PLACE_HEIGHT, [], 1)} alt=" " width={1} height={PLACE_HEIGHT} />;

    return (
      <Box key="columns" flexDirection="row" alignItems="flex-start">
        {graph.columns.flatMap((slots, i) => [
          <Box
            key={`column-${i}`}
            flexDirection="column"
            width={`${Math.floor(100 / count)}%`}
            flexShrink={1}
            minWidth={0}
            overflow="hidden"
          >
            {slots.map((slot, place) => {
              const one = slot.kind === "plan" ? byId.get(slot.id) : undefined;

              return one === undefined
                ? (
                  <Box key={`lane-${place}`} overflow="hidden">
                    <Svg
                      source={svgOf(
                        PLACE_HEIGHT,
                        slot.kind === "lane"
                          ? [`<path d="M0 ${PLACE_HEIGHT / 2}H${SVG_WIDTH}" stroke="${PENDING}" stroke-width="1.5"/>`]
                          : [],
                      )}
                      alt="a line that passes"
                      height={PLACE_HEIGHT}
                    />
                  </Box>
                )
                : (
                  <Box key={`place-${one.node.id}`} flexDirection="row" alignItems="stretch" overflow="hidden">
                    {spacer}
                    <Box
                      key={`box-${one.node.id}`}
                      flexDirection="column"
                      flexGrow={1}
                      flexShrink={1}
                      minWidth={0}
                      justifyContent="center"
                      borderStyle="round"
                      borderColor={borderOf(one)}
                      paddingX="xs"
                      marginY="xs"
                      overflow="hidden"
                    >
                      {boxLines(one)}
                    </Box>
                  </Box>
                );
            })}
          </Box>,
          ...(legs[i] === undefined ? [] : [
            <Box key={`strip-${i}`} flexShrink={0}>
              <Svg
                source={stripSvg(legs[i], places)}
                alt="the lines from the parents"
                width={STRIP_WIDTH}
                height={places * PLACE_HEIGHT}
              />
            </Box>,
          ]),
        ])}
      </Box>
    );
  };

  const open = p.openSummary === undefined ? undefined : byId.get(p.openSummary);
  const more = graph.more.length;

  return (
    <Box flexDirection="column" gap="sm">
      <Box key="head" flexDirection="row" justifyContent="space-between" gap="sm">
        <Text size="heading" weight="medium">Home</Text>
        {controlsOf(ui, { isTerminal, close: p.close })}
      </Box>
      {drawRunning(ui, p)}
      <Text key="plans-title" bold>Plans</Text>
      {p.problem !== undefined && <Text key="problem" color={FILL["red"]!}>{flat(p.problem)}</Text>}
      {drawn.length === 0 && <Text key="empty" dimColor>No plan is open.</Text>}
      {drawn.length > 0 && (isList
        ? <Box key="list" flexDirection="column" gap={isTerminal ? 0 : "xs"}>{list()}</Box>
        : isTerminal
        ? terminalColumns()
        : desktopColumns())}
      {open !== undefined && drawSummary(ui, p, open.node, open.summary)}
      {more > 0 && (
        <Button
          key="more"
          plain
          label={`${p.isMoreOpen ? "▾" : "▸"} ${more} archived plan${more === 1 ? "" : "s"}`}
          onPress={p.toggleMore}
        />
      )}
      {p.isMoreOpen && more > 0 && (
        <Box key="more-names" flexDirection="column">
          {graph.more.map((id) => <Button key={`more-${id}`} plain label={flat(id)} onPress={() => p.pick(id)} />)}
        </Box>
      )}
      {p.backlog}
      <Text key="read" mono dimColor size="caption" wrap="truncate">
        {`${p.isFrozen ? "The run ended · read" : "Read"} ${readTime(p.readAt)}`}
      </Text>
    </Box>
  );
}

/** The summary of one plan, under the graph (D7). */
function drawSummary(ui: Ui, p: GraphView, node: GraphNode, summary: PlanSummary) {
  const { Box, Text, Button } = ui;
  const { session } = summary;
  const who = session === undefined ? undefined : whoOf(session);
  const line = (key: string, text: string) => <Text key={key} size="footnote">{flat(text)}</Text>;
  const words = wordsOf(node, summary);
  const from = time(summary.started);
  const to = time(summary.ended);
  const parents = node.parents.map(shortName).join(", ");
  const lines = () => [
    <Text key="title" weight="medium">{flat(summary.title || node.name)}</Text>,
    line("state", [words.state, summary.detail].filter((one) => one !== "").join(" — ")),
    node.problem !== undefined
    && <Text key="problem" size="footnote" color={FILL["red"]!}>{flat(node.problem)}</Text>,
    line("parents", parents === "" ? "Parents: none" : `Parents: ${parents}`),
    summary.wave !== undefined && line("wave", `Wave ${summary.wave.at} of ${summary.wave.of}`),
    summary.units !== undefined && line("units", `${summary.units.done} of ${summary.units.of} units`),
    from !== undefined
    && line(
      "time",
      `Started ${clock(from)} · Elapsed ${span(from, to ?? p.readAt)}${
        to === undefined ? "" : ` · Ended ${clock(to)}`
      }`,
    ),
    countsOf(ui, "gaps", summary.gaps),
    ...gapGroups(summary.openGaps ?? []).flatMap(({ severity, gaps }) => [
      <Text key={`gaps-${severity}`} size="footnote" color={hueOf(severity)}>{severity}</Text>,
      ...gaps.map((gap) => line(`gap-${gap.id}`, `- ${gap.id} · ${gap.unit || gap.stage} · ${gap.text}`)),
    ]),
    summary.gaps.accepted > 0 && line("accepted", `${summary.gaps.accepted} accepted`),
    session !== undefined && who !== undefined && line(
      "session",
      session.entry === undefined
        ? `started by hand · session ${session.id.slice(0, 8)}`
        : `Session ${callOf(who)} · ${session.entry.host}`,
    ),
    session?.entry !== undefined && openerOf(session.entry) !== undefined && (
      <Box key="open-row" flexDirection="row">
        <Button
          key="copy-opener"
          label={session.entry.host === "cli" ? "Copy attach command" : "Copy session link"}
          onPress={(press) => p.copyOpener(node.id, press.surface)}
        />
      </Box>
    ),
  ];

  return (
    <Box
      key="summary"
      flexDirection="column"
      borderStyle="round"
      borderColor={words.color ?? PENDING}
      paddingX={p.isTerminal ? 1 : "sm"}
      paddingY={p.isTerminal ? 0 : "xs"}
    >
      {lines()}
    </Box>
  );
}
