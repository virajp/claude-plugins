import type {
  AgentInfo,
  EngineInterface,
  Register,
  Timer,
} from "claude-code";
import {
  atom,
  read,
  update,
} from "claude-code";

import type {
  AgentRun,
  Backlog,
  BacklogView,
  GraphNode,
  LiveChip,
  PlanActivity,
  PlanFolder,
  PlanIndexRow,
  PlanRun,
  PlanSession,
  PlanState,
  PlanSummary,
  Replay,
  Role,
  Run,
  RunChip,
  RunFile,
  RunStart,
} from "../../types";
import type {
  Asker,
  BacklogIo,
  Repo,
  Seen,
} from "./backlog";
import {
  backlogOf,
  keyOf,
  readBacklog,
  repoOf,
  textOf,
} from "./backlog";
import {
  entryOf,
  expandHome,
  folderIn,
  gapCounts,
  indexRows,
  joinPath,
  layout,
  memberPaths,
  nameOf,
  openerOf,
  phaseOf,
  planSession,
  readFolder,
  readRunFile,
  replay,
  replayOf,
  resolveBase,
  resumeOf,
  roleOf,
  rowFromFolder,
  runCounts,
  runPlans,
  sessionLine,
  sessionOf,
  stateOf,
  str,
  time,
  whoOf,
} from "./plan";
import {
  identityOf,
  originUrl,
} from "./project";
import {
  chipProps,
  countsOf,
  drawBacklog,
  drawBacklogLine,
  drawChip,
  drawGraph,
  drawLine,
  drawTimeline,
  gapGroups,
  hueOf,
  questionLines,
  WAITING,
} from "./view";

const PANE = "vwf-monitor";
const SKILL = "vwf:execute";
const ENDED = ["completed", "failed", "killed"];
const FINISHED = ["green", "skipped"];

const run = atom({ plugin: "vwf", key: "monitorRun" } as const, null);
const notedPlan = atom({ plugin: "vwf", key: "monitorNoted" } as const, null);
const isQuiet = atom({ plugin: "vwf", key: "monitorQuiet" } as const, true);
const viewing = atom({ plugin: "vwf", key: "monitorViewing" } as const, null);
const live = atom({ plugin: "vwf", key: "monitorLive" } as const, null);
const identity = atom({ plugin: "vwf", key: "monitorIdentity" } as const, null);
const backlog = atom({ plugin: "vwf", key: "monitorBacklog" } as const, null);
// The list of the backlog, or the open item of Home: null for neither.
const list = atom({ plugin: "vwf", key: "monitorBacklogView" } as const, null);

type $ = EngineInterface;

/** True while the list of the backlog is over the view; an open item of Home is not. */
const isListOver = (view: BacklogView | null): view is BacklogView => view !== null && view.isInline !== true;

/** True for a run that an older version of the plugin stored: its replay has no `accepted` or no `starts`. */
function isOutdated(r: Run | null): boolean {
  const old: Partial<Replay> | undefined = r?.plan?.replay;

  return old !== undefined && (old.accepted === undefined || old.starts === undefined);
}

/** The run that the pane shows. An outdated one counts as none, also in a render before session.start drops it. */
async function current($: $): Promise<Run | null> {
  const r = await read($, run);

  return isOutdated(r) ? null : r;
}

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

// The widest dock and the tallest inline block the engine grants: requests, which a
// size the person dragged wins over. The dock reads `columns`, the inline block `rows`.
const WIDEST = 400;
const TALLEST = 200;

// Whether the pane is up: it gates the compact tool rows, and tells the
// AskUserQuestion hook whether there is a pane to reopen.
let isOpen = false;
// The questions for the person that wait now, and whether the pane opens after the last one.
const asking = new Set<object>();
let isOpenDue = false;
// The last plan that got a status line, until its run moves on or the person closes the pane.
// `notedPlan` has the same, for a reload; only `note` changes it.
let noted: string | undefined;
// Whether `note` was called since the module loaded: the stored plan is then an old one.
let isNoteCalled = false;
// What the status line shows; null when a reload lost that.
let statusText: string | undefined | null = null;

async function open($: $, columns = WIDEST) {
  const opened = await $.ui.open({
    id: PANE,
    title: "vwf:execute",
    columns,
    rows: TALLEST,
    closeOnEscape: true,
  });
  isOpen = true;

  return opened;
}

/** Opens the pane where nobody asked for it: never on top of a question, but after its answer. */
async function openAside($: $) {
  if (asking.size > 0) {
    isOpenDue = true;
  } else {
    await open($);
  }
}

async function close($: $) {
  isOpen = false;
  isOpenDue = false;
  await $.ui.close({ id: PANE });
}

/** Opens the pane that stepped aside or waited for a question, when no question waits. */
function openDue($: $) {
  if (asking.size === 0 && isOpenDue) {
    isOpenDue = false;
    void open($);
  }
}

/** True while a run of /vwf:execute all goes on with this session as its parent. */
async function isRunGoing($: $): Promise<boolean> {
  return (await read($, live))?.kind === "run";
}

/**
 * /vwf-monitor with no name. It starts over, but it keeps the wait for a claim:
 * a plan of another session, or a problem, is no such wait.
 */
async function attach($: $, columns?: number) {
  const r = await current($);
  if (r?.waiting !== undefined && (r.line === undefined || r.line.kind === "wait")) {
    if (!isOpen) {
      // The person closed the pane: the last state of an ended run went with it.
      // A read in progress would write it back.
      opening++;
      await update($, run, (value) => value ? forgotten(value) : value);
    }
    await open($, columns);
    await poke($, true);
  } else {
    await start($, "attached", false, () => open($, columns));
  }
}

/** A press on Monitor: the plan or the run of the row, else Home, as /vwf-monitor with no name. */
async function openFromChip($: $) {
  await closeList($);
  const shown = await read($, live);
  const chip = shown?.kind === "plan" && shown.isComplete === true ? null : shown;
  const r = await current($);
  const isShown = chip?.kind === "run"
    ? r?.isGraphOpen === true && !r.isFrozen
    : chip?.kind === "plan" && r?.plan !== undefined && nameOf(r.plan.folder) === chip.folder;
  // The person closed the pane: the last state of an ended run went with it.
  if (!isShown || (!isOpen && r?.frozen !== undefined)) {
    // With no plan and no run in the row, the pane keeps its wait, as /vwf-monitor does.
    if (chip !== null && r?.waiting !== undefined && !(r.isQueue && r.mode === "next")) {
      // The wait for a named plan is not what the row shows, but its claim still comes.
      repeat = {
        folder: chip.kind === "plan" ? chip.folder : "",
        at: r.waitStartedAt ?? r.startedAt,
        onClaim: "show",
        isByFolder: true,
      };
      await start($, "attached", false);
    } else {
      await attach($);
    }
  } else {
    await open($);
  }
  if (needsRefresh(await current($), await $.clock.now())) {
    startTimer($);
  }
  await poke($, true);
}

/** The person closed the pane: the status line goes with it, and no earlier claim opens it again. */
function letGo($: $) {
  isOpenDue = false;
  forgetStatus($);
  if (repeat?.onClaim === "open") {
    // In place, so that a read in progress sees it too.
    repeat.onClaim = "show";
  }
}

/** The person closes the pane. */
async function dismiss($: $) {
  letGo($);
  await close($);
  await closeList($);
}

/** Closes the list of the backlog. A closing message below it shows again, for its whole time. */
async function closeList($: $) {
  if ((await read($, list)) === null) {
    return;
  }
  await update($, list, () => null);
  await closeMessageLater($);
}

/** Starts the whole time of a closing message again, when the pane has one. */
async function closeMessageLater($: $) {
  if ((isOpen || isOpenDue) && (await current($))?.message !== undefined) {
    closeLater($);
  }
}

/** Opens the list of the backlog, with the copy as it is, and reads the project when that is due. */
async function openList($: $) {
  listings++;
  // The time of a closing message must not end during the write; `closeList` starts it again.
  closer?.cancel();
  closer = undefined;
  try {
    await update($, list, () => ({}));
  } catch (error) {
    await closeMessageLater($);
    throw error;
  }
  void lookAtBacklog($, "open");
}

/** Opens the text of an item of the list, or closes it. */
async function toggleItem($: $, id: string) {
  const text = here && textOf(seen.get(keyOf(here)), id);
  await update($, list, (value) =>
    value === null || (value.item?.id !== id && text === undefined)
      ? value
      : value.item?.id === id || text === undefined
      ? {}
      : { item: { id, text } });
}

/** The same for an item of the list on Home. */
async function toggleInline($: $, id: string) {
  const text = here && textOf(seen.get(keyOf(here)), id);
  await update($, list, (value) =>
    isListOver(value) || (value?.item?.id !== id && text === undefined)
      ? value
      : value?.item?.id === id || text === undefined
      ? null
      : { isInline: true, item: { id, text } });
}

/**
 * The repo of the backlog (D5): the base repo, else that of the session's
 * folder, and no `repo` for none on github.com. Undefined when a call failed,
 * so that nobody knows.
 */
async function repoHere($: $): Promise<{ repo?: Repo } | undefined> {
  const cwd = await $.session.cwd();
  const { base = cwd, isSure } = await findBase($, cwd);
  if (!isSure) {
    return undefined;
  }
  let isFailed = false;
  const fail = () => {
    isFailed = true;

    return undefined;
  };
  // A linked worktree has the config of its main checkout.
  const common = (await git($, base, ["rev-parse", "--path-format=absolute", "--git-common-dir"], fail))?.trim();
  const config = common?.startsWith("/") === true
    ? await $.fs.read(`${common}/config`).catch(fail)
    : undefined;
  // A base that a look with no failure replaced meanwhile says nothing either.
  if (isFailed || (bases.has(cwd) && (bases.get(cwd) ?? cwd) !== base)) {
    return undefined;
  }
  const repo = repoOf(originUrl(config ?? ""));

  return repo === undefined ? {} : { repo };
}

async function ioOf($: $): Promise<BacklogIo> {
  const home = await $.env.get("HOME");

  return {
    run: (argv, init) => $.process.run([...argv], init),
    store: {
      get: (key) => $.store.get(key, { isVersioned: true }),
      set: (key, value, ifVersion) => $.store.set(key, value, { ifVersion }),
      delete: (key, ifVersion) => $.store.delete(key, { ifVersion }),
      keys: () => $.store.keys(),
    },
    now: () => $.clock.now(),
    ...(home === undefined ? {} : { home }),
  };
}

/**
 * Looks at the copy of the backlog, and reads the project again when that is
 * due (D7). It can take as long as GitHub does, so nothing waits for it, and
 * no failure of it gets out.
 */
async function lookAtBacklog($: $, asker: Asker) {
  const mine = ++looks;
  try {
    const found = await repoHere($);
    if (found === undefined && hereAt === 0) {
      // After a reload the views can have a copy from before it: they keep that.
      return;
    }
    if (found !== undefined && mine > hereAt) {
      hereAt = mine;
      here = found.repo;
    }
    // A look that failed says nothing of the repo: the last one stays (D8).
    const repo = found === undefined ? here : found.repo;
    if (repo !== undefined) {
      await readBacklog(repo, asker, seen, await ioOf($), () => void showBacklog($).catch(() => undefined));
    }
    await showBacklog($);
  } catch {
    // The views keep what they show until the next look.
  }
}

/** Gives the views the newest copy, and keeps the list right for it (D9). */
async function showBacklog($: $) {
  const now = await $.clock.now();
  const value = (): Backlog | null => here === undefined ? null : backlogOf(here, seen.get(keyOf(here)), now);
  const before = await read($, backlog);
  const next = value();
  if (JSON.stringify(before) !== JSON.stringify(next)) {
    await update($, backlog, value);
  }
  if (next === null || (before !== null && before.repo !== next.repo)) {
    await closeList($);
    return;
  }
  const item = (await read($, list))?.item;
  const text = item && here && textOf(seen.get(keyOf(here)), item.id);
  if (item !== undefined && text !== item.text) {
    await update(
      $,
      list,
      (open) =>
        open?.item?.id !== item.id
          ? open
          : text !== undefined
          ? { ...open, item: { id: item.id, text } }
          : open.isInline
          ? null
          : {},
    );
  }
}

/** Each 5 seconds: looks while the list or a first read shows, and draws each list again when its time changes. */
async function tickBacklog($: $) {
  const shown = await read($, backlog);
  const isShown = isOpen && isListOver(await read($, list));
  const isDrawn = isShown || (isOpen && (await current($))?.isGraphOpen === true);
  if (isDrawn && shown?.readAt != null) {
    const age = Math.round((await $.clock.now() - shown.readAt) / 60_000);
    if (age !== drawnAge) {
      drawnAge = age;
      $.ui.invalidate("ui.render");
    }
  }
  if (isShown || (shown?.isReading === true && shown.readAt === null)) {
    await lookAtBacklog($, "timer");
  }
}

/** Reads the project and worktree blocks of the row above the prompt, as claude-status names them. */
async function refreshIdentity($: $, cwd: string) {
  const found = await identityOf(cwd, await $.env.get("HOME"), {
    kind: (path) => $.fs.stat(path).then((one) => one.kind, () => undefined),
    read: (path) => $.fs.read(path).catch(() => undefined),
  });
  if (JSON.stringify(await read($, identity)) !== JSON.stringify(found)) {
    await update($, identity, () => found);
  }
}

/**
 * What the row above the prompt shows by the role of this session (D2): its
 * plan, the counts of its run, or nothing. The plan stays with its last status
 * until its folder is archived or a /clear.
 */
async function chipOf($: $, scene: Scene): Promise<LiveChip | RunChip | null> {
  const { role } = scene;
  if (role.kind === "parent" && scene.file !== undefined) {
    const { states, inRun } = await survey($, scene, scene.file);

    return { kind: "run", ...runCounts(inRun.map((id) => states.get(id) ?? "waits")) };
  }
  const row = role.kind === "plan" ? scene.rows.find((one) => one.folder === role.folder) : undefined;
  if (row === undefined) {
    return null;
  }
  const now = await $.clock.now();
  const listed = await $.agent.list().catch(() => undefined);
  const found = await loadPlan($, scene.base, row);

  return found.kind === "problem"
    ? null
    : chipProps(settled(found.plan, listed, now, scene.session), now);
}

/** Reads the row above the prompt, whatever the pane shows. No plan file can stop its blocks. */
async function refreshLive($: $) {
  const cwd = await $.session.cwd();
  if (cwd !== liveCwd) {
    liveCwd = cwd;
    forgetUnread();
  }
  await refreshIdentity($, cwd);
  try {
    const base = (await baseOf($, cwd)) ?? cwd;
    const isOld = (await stat($, `${base}/docs/plans/index.md`)) !== undefined;
    const chip = isOld ? null : await chipOf($, await lookAt($, base));
    if (JSON.stringify(await read($, live)) !== JSON.stringify(chip)) {
      await update($, live, () => chip);
    }
  } catch {
    // The row keeps what it shows until the next read.
  }
}

/** What the status line says of a plan that is blocked, paused or asks; undefined for each other one. */
function statusOf({ folder, phase, replay }: PlanRun): string | undefined {
  const word = replay.state === "BLOCKED"
    ? "BLOCKED"
    : phase === "question"
    ? WAITING
    : phase === "paused"
    ? "paused or stopped"
    : undefined;
  const done = replay.units.filter((unit) => FINISHED.includes(unit.status)).length;

  return word && `vwf · ${str(nameOf(folder))} · ${word} · ${done} of ${replay.units.length} units`;
}

/** Sets the plan that keeps a status line, and stores it for a reload. */
function note($: $, folder: string | undefined) {
  isNoteCalled = true;
  noted = folder;
  // The value at the write, so that the last of two calls holds.
  void update($, notedPlan, () => noted ?? null);
}

/** Shows the status line only while the pane shows the plan it is for; that plan keeps it until its run moves on. */
function settleStatus($: $, plan: PlanRun | undefined) {
  const isNoted = plan !== undefined && plan.folder === noted;
  const text = isNoted ? statusOf(plan) : undefined;
  if (isNoted && text === undefined) {
    note($, undefined);
  }
  if (text !== statusText) {
    statusText = text;
    $.ui.status(text);
  }
}

function forgetStatus($: $) {
  note($, undefined);
  settleStatus($, undefined);
}

/**
 * Says what a run needs when it changes: a toast at the change, and from then
 * on a status line. Only a run seen going on does this, so that opening an old
 * plan says nothing.
 */
function notify($: $, before: PlanRun | undefined, after: PlanRun | undefined) {
  if (before === undefined || after === undefined || before.folder !== after.folder) {
    return;
  }
  const wasGoing = before.phase === "live" || before.phase === "paused" || before.phase === "question";
  if (!wasGoing || before.phase === after.phase && before.replay.state === after.replay.state) {
    return;
  }
  const title = after.replay.title || str(nameOf(after.folder));
  if (after.replay.state === "BLOCKED") {
    $.ui.toast(`${title} is BLOCKED.`);
  } else if (after.phase === "paused") {
    $.ui.toast(`${title} has no activity for 10 minutes.`);
  } else if (after.phase === "ended") {
    $.ui.toast(`${title} is complete.`);
  }
  if (statusOf(after) !== undefined) {
    note($, after.folder);
  }
}

/** Puts a text on the clipboard, or says that it cannot; no text is no safe one. */
async function copy($: $, what: string, text: string | undefined, surface: string) {
  if (text === undefined) {
    $.ui.toast(`Cannot copy ${what}: its id has an unknown form.`);
    return;
  }
  const copied = await $.ui.copy({ text, surface: surface as "terminal" });
  $.ui.toast(copied.isCopied ? `Copied ${what}.` : `Cannot copy: ${copied.reason}`);
}

/** Puts the plan's resume command on the clipboard. */
const copyResume = ($: $, folder: string, surface: string) => copy($, "the resume command", resumeOf(folder), surface);

/** A unit's color: failed red, skipped gray, green green, or yellow with gaps. */
function colorOf(state: string, gaps: number): string | undefined {
  if (/fail|unresolved/.test(state)) {
    return "red";
  }
  if (state === "skipped") {
    return "gray";
  }
  if (state === "green") {
    return gaps > 0 ? "yellow" : "green";
  }

  return undefined;
}

// How long the pane waits for a claim, and shows its closing message.
const PATIENCE_MS = 10 * 60 * 1000;
const CLOSE_MS = 10 * 1000;
const THROTTLE_MS = 3000;
// How often the row above the prompt reads the plan index.
const LIVE_MS = 5000;
// How often a session looks at the copy of the backlog while neither the list nor a first read shows.
const BACKLOG_MS = 30_000;
// $.fs.read refuses a file over 4 MiB: a larger log is read from its tail.
const READ_MAX = 4194304;
const TAIL_BYTES = "4000000";
let refreshing: Promise<void> | undefined;
let lastRefresh = -Infinity;
// Each opening and each press that changes the view: a read that began before
// one of them is dropped.
let opening = 0;
// Each opening of the list of the backlog, for a close of the pane that waits.
let listings = 0;
// The refresh timer: it runs only while a run is live, the pane waits, or it
// shows the graph.
let timer: Timer | undefined;
// The closing message's timer.
let closer: Timer | undefined;
// The copies of the backlog that this session saw, with the texts: the atoms have none but that of the open item.
const seen: Seen = new Map();
// The repo of the backlog, by the newest look that found it; undefined for none.
let here: Repo | undefined;
let hereAt = 0;
let looks = 0;
// The minutes since the last good read, as the list shows them.
let drawnAge: number | undefined;
// The base repo of each checkout, once a look with no failure resolved it.
const bases = new Map<string, string | undefined>();
// The looks in a row that could not read a config file of a checkout, and the time of the last
// one that counted. Looks at almost the same time count once.
const unread = new Map<string, { count: number; at: number }>();
const UNREAD_MAX = 3;
const UNREAD_MS = 2500;
// The base repo of a checkout with a config file that these looks could not read, and the time it
// was found: it holds for FALLBACK_MS, because the file can be readable again.
const fallbacks = new Map<string, { base: string | undefined; at: number }>();
const FALLBACK_MS = 60_000;
// Goes up when the looks start again: one that began before that changes none of these maps.
let lookEra = 0;
// The folder of the session at the last read of the row: a new one starts these counts again.
let liveCwd: string | undefined;
// The last read of each index.json and each log, by path, with the size and
// mtime it was read at: an unchanged file is not read again.
const states = new Map<
  string,
  { size: number; mtimeMs: number; folder?: PlanFolder; problem?: string }
>();
const logs = new Map<
  string,
  {
    size: number;
    mtimeMs: number;
    lines: string[];
    partial: boolean;
    problem?: string;
  }
>();
// The run.start lines of each log, by the lines they were read from.
const startsOfLog = new WeakMap<string[], RunStart[]>();
// The same for docs/plans/index.json and all.json, with their text.
const texts = new Map<string, { size: number; mtimeMs: number; text: string }>();
// The run.start lines of each plan that reads COMPLETE, read once in a session.
const ended = new Map<string, RunStart[]>();
// The last /clear: a plan that was complete before it is not this session's.
let clearedAt = -Infinity;
type Liveness = "live" | "ended" | "unknown";
type Who = { session: string; name?: string };
/**
 * The liveness test of one command that opened the pane. Each command has a new
 * one, and a read keeps the one it began with, so no two commands share a state.
 */
type Probe = {
  /** True from the command to its test: until then a read asks for each session it needs. */
  isAsking: boolean;
  asked: Map<string, Who>;
  /** The tested sessions; one that is not here started later, or its test still runs, and counts as live. */
  verdicts: Map<string, Liveness>;
  /** What the pane showed before the line for another session, while no answer came. */
  replaced?: Run;
  /** An answer other than live came: the next read starts from `replaced`. */
  isAnswered: boolean;
};
const newProbe = (): Probe => ({ isAsking: true, asked: new Map(), verdicts: new Map(), isAnswered: false });
// The one of the last command; the answer of an earlier one is dropped.
let probe: Probe = { ...newProbe(), isAsking: false };
/**
 * The last skill call that read as a repeat of the claim of `folder`, or the
 * wait for a named plan that a press on Monitor left for `folder`. No file
 * tells it from a new next, so a plan that this session starts since then is a
 * new claim. `onClaim` is what the pane does then: `open` opens it for that
 * plan, `show` changes it to that plan, and `keep` leaves the view that the
 * person picked since. `isByFolder` is for a named plan, whose start is no claim
 * of next. A new /vwf:execute drops it.
 */
let repeat:
  | { folder: string; at: number; onClaim: "open" | "show" | "keep"; isByFolder?: boolean }
  | undefined;

/** True while the pane waits for a claim or follows a run that did not end. */
function isLive(r: Run | null): boolean {
  return r !== null
    && r.endedAt === undefined
    && (r.waiting !== undefined
      || r.plan?.phase === "live"
      || r.plan?.phase === "paused"
      || r.plan?.phase === "question");
}

/** True while the claim of a named plan can still come after a press on Monitor. */
function isClaimDue(now: number): boolean {
  return repeat?.isByFolder === true && now - repeat.at < PATIENCE_MS;
}

/** True while a read can change what the pane shows. */
function needsRefresh(r: Run | null, now: number): boolean {
  return r !== null
    && r.endedAt === undefined
    && (isClaimDue(now)
      || (r.isFrozen !== true
        && (isLive(r)
          || (isOpen
            && (r.isGraphOpen === true
              || (r.plan === undefined
                ? r.line?.kind !== "session"
                : r.plan.phase !== "ended" || r.plan.replay.state === "BLOCKED"))))));
}

/** The plan's phase from its row, its folder, its live agents and its log (T8). */
function phased(plan: PlanRun, now: number): PlanRun {
  return {
    ...plan,
    phase: phaseOf({
      state: plan.replay.state,
      rowStatus: plan.row.status,
      hasLiveAgent: plan.replay.live.length > 0,
      isAsking: plan.replay.questions?.some((one) => one.isWaiting) === true,
      lastAt: plan.replay.lastAt,
      rowStarted: time(plan.row.started),
      now,
    }),
  };
}

function stopTimer() {
  timer?.cancel();
  timer = undefined;
}

function startTimer($: $) {
  stopTimer();
  timer = $.clock.every(THROTTLE_MS, () => void poke($));
}

/** The name that a /vwf-monitor argument gives with no date: its last path part. */
function bareName(token: string): string | undefined {
  return token === "" || token === "attached" || token === "next" || token === "all"
    ? undefined
    : nameOf(token);
}

/**
 * Starts following. /vwf:execute <folder> waits for that plan's claim, and
 * /vwf:execute next for the claim of the plan it picks; /vwf:execute all opens
 * the graph; /vwf-monitor shows the named plan, else what the role gives.
 * The pane opens before the first read, and no caller waits for the test of a
 * session: that one can take as long as `claude agents` does.
 */
async function start($: $, args: string, isExecute: boolean, openPane: () => unknown = () => open($)) {
  const wasOpen = isOpen;
  // The pane opens below: the first read must not stop the timer.
  isOpen = true;
  const now = await $.clock.now();
  const cwd = await $.session.cwd();
  const token = args.trim().split(/\s+/)[0] ?? "";
  const named = folderIn(args) ?? (isExecute ? undefined : bareName(token));
  const mode = token || "next";
  await closeList($);
  closer?.cancel();
  closer = undefined;
  bases.clear();
  const hadFallback = fallbacks.has(cwd);
  forgetUnread();
  if (hadFallback) {
    // The backlog can be that of the fallback: without this, it changes only after the list is open.
    void lookAtBacklog($, "timer");
  }
  states.clear();
  logs.clear();
  texts.clear();
  const mine = newProbe();
  probe = mine;
  if (isExecute) {
    repeat = undefined;
  } else if (repeat !== undefined) {
    repeat = { ...repeat, onClaim: named === undefined ? "show" : "keep" };
  }
  opening++;
  const isAll = isExecute && named === undefined && mode === "all";
  await update($, run, (before) => {
    const value: Run = { mode, cwd, startedAt: now };
    if (isAll) {
      value.isGraphOpen = true;

      return value;
    }
    if (wasOpen && before) {
      // The last state of an ended run stays until the pane closes (D11).
      const last = before.isFrozen ? before : before.frozen;
      if (last !== undefined) {
        value.frozen = last;
      }
      if (before.isParent) {
        value.isParent = true;
      }
    }
    if (named !== undefined) {
      value.named = named;
    }
    if (before?.collapsed !== undefined) {
      value.collapsed = before.collapsed;
    }
    if (!isExecute && before?.nextAt !== undefined) {
      value.nextAt = before.nextAt;
    }
    if (isExecute) {
      value.waiting = "claim";
      value.waitStartedAt = now;
      if (named === undefined) {
        value.isQueue = true;
      }
      if (mode === "next") {
        value.nextAt = now;
      }
    }

    return value;
  });
  startTimer($);
  await openPane();
  await poke($, true);
  void testAsked($, mine);
}

/** Shows one message, then closes the pane after CLOSE_MS. */
async function finish($: $, message: string) {
  stopTimer();
  const now = await $.clock.now();
  await update($, run, (value) =>
    value
      ? {
        mode: value.mode,
        cwd: value.cwd,
        startedAt: value.startedAt,
        endedAt: now,
        message,
        refreshedAt: now,
      }
      : value);
  forgetStatus($);
  closeLater($);
}

/** Closes the pane after CLOSE_MS, but not while the list of the backlog is over the message. */
function closeLater($: $) {
  closer?.cancel();
  closer = $.clock.after(CLOSE_MS, async () => {
    closer = undefined;
    // Nothing can cancel this any more: an opening during the read keeps the pane.
    const before = [opening, listings];
    const isListShut = !isListOver(await read($, list));
    if (isListShut && before[0] === opening && before[1] === listings) {
      await close($);
    }
  });
}

/** A git command's stdout, or undefined when it failed; `onFail` hears of a call with no answer of git at all. */
async function git(
  $: $,
  cwd: string,
  args: string[],
  onFail: () => undefined = () => undefined,
): Promise<string | undefined> {
  const out = await $
    .process
    .run(["git", ...args], { cwd })
    .catch(onFail);

  return out && out.exitCode === 0 ? out.stdout : undefined;
}

/** The main checkout of a repo: a linked worktree has an old copy of the plan index. */
async function mainOf($: $, base: string | undefined, onFail: () => undefined): Promise<string | undefined> {
  const common = base === undefined
    ? undefined
    : (await git($, base, ["rev-parse", "--path-format=absolute", "--git-common-dir"], onFail))?.trim();

  return common?.startsWith("/") === true && common.endsWith("/.git") ? common.slice(0, -5) : base;
}

/** Starts the count of the looks that could not read a config file again, with no base from them. */
function forgetUnread() {
  lookEra++;
  unread.clear();
  fallbacks.clear();
}

/** Counts a look that could not read a config file; true when that is no passing failure any more. */
function isNeverRead(cwd: string, now: number): boolean {
  const last = unread.get(cwd);
  const isNew = last === undefined || Math.abs(now - last.at) >= UNREAD_MS;
  const count = (last?.count ?? 0) + (isNew ? 1 : 0);
  if (isNew) {
    unread.set(cwd, { count, at: now });
  }

  return count >= UNREAD_MAX;
}

/** The base repo of a checkout as an earlier look found it, while that holds. */
function knownBase(cwd: string, now: number): { base: string | undefined } | undefined {
  if (bases.has(cwd)) {
    return { base: bases.get(cwd) };
  }
  const last = fallbacks.get(cwd);

  return last !== undefined && Math.abs(now - last.at) < FALLBACK_MS ? { base: last.base } : undefined;
}

/**
 * The base repo of a checkout. One that a failed call can have changed is not
 * `isSure`, and the next call looks again. A config file that some looks in a
 * row could not read counts as missing for FALLBACK_MS, then for as long again
 * after each look that still cannot read it.
 */
async function findBase($: $, cwd: string): Promise<{ base?: string | undefined; isSure: boolean }> {
  const era = lookEra;
  const known = knownBase(cwd, await $.clock.now());
  if (known !== undefined) {
    return { ...known, isSure: true };
  }
  let isGitSure = true;
  let isRead = true;
  const failGit = () => {
    isGitSure = false;

    return undefined;
  };
  const failRead = () => {
    isRead = false;

    return undefined;
  };
  const found = await resolveBase(cwd, {
    // Most repos have none of these files: only a read of one that is there is a failure.
    read: (path) =>
      $.fs.read(path).catch(async () => await $.fs.exists(path).catch(() => true) ? failRead() : undefined),
    git: (dir, args) => git($, dir, args, failGit),
  });
  const base = await mainOf($, found, failGit);
  // Looks overlap: nothing below waits, so that no other one gets between a test and its write.
  const now = await $.clock.now();
  if (isRead && isGitSure) {
    if (era === lookEra) {
      bases.set(cwd, base);
      unread.delete(cwd);
      if (fallbacks.delete(cwd)) {
        // The backlog can be that of the fallback: its own timer is slow.
        void lookAtBacklog($, "timer");
      }
    }

    return { base, isSure: true };
  }
  if (bases.has(cwd)) {
    // A look that ended during this one had no failure.
    return { base: bases.get(cwd), isSure: true };
  }
  if (era !== lookEra || !isGitSure || !isNeverRead(cwd, now)) {
    return { base, isSure: false };
  }
  fallbacks.set(cwd, { base, at: now });

  return { base, isSure: true };
}

async function baseOf($: $, cwd: string): Promise<string | undefined> {
  return (await findBase($, cwd)).base;
}

async function stat($: $, path: string) {
  return $.fs.stat(path).catch(() => undefined);
}

/** A file's text, read again only when its size or mtime moved; undefined when it cannot be read. */
async function readText($: $, path: string): Promise<string | undefined> {
  const now = await stat($, path);
  if (now === undefined) {
    return undefined;
  }
  const last = texts.get(path);
  if (last && last.size === now.size && last.mtimeMs === now.mtimeMs) {
    return last.text;
  }
  const text = await $.fs.read(path).catch(() => undefined);
  if (text !== undefined) {
    texts.set(path, { size: now.size, mtimeMs: now.mtimeMs, text });
  }

  return text;
}

/** A folder's index.json, read again only when its size or mtime moved. */
async function readState(
  $: $,
  path: string,
): Promise<{ folder?: PlanFolder; problem?: string }> {
  const now = await stat($, path);
  if (now === undefined) {
    return { problem: `Cannot read ${path}.` };
  }
  const last = states.get(path);
  if (last && last.size === now.size && last.mtimeMs === now.mtimeMs) {
    return last;
  }
  const text = await $.fs.read(path).catch(() => undefined);
  const read = text === undefined
    ? { problem: `Cannot read ${path}.` }
    : readFolder(text);
  states.set(path, { size: now.size, mtimeMs: now.mtimeMs, ...read });

  return read;
}

/**
 * The log's lines, read again only when its size or mtime moved; over 4 MiB,
 * the lines of its last 4000000 bytes, the first (cut) one dropped. A missing
 * log has no lines.
 */
async function readLog(
  $: $,
  path: string,
): Promise<{ lines: string[]; partial: boolean; problem?: string }> {
  const now = await stat($, path);
  if (now === undefined) {
    return { lines: [], partial: false };
  }
  const last = logs.get(path);
  if (last && last.size === now.size && last.mtimeMs === now.mtimeMs) {
    return last;
  }
  let read: { lines: string[]; partial: boolean; problem?: string };
  if (now.size > READ_MAX) {
    const out = await $
      .process
      .run(["tail", "-c", TAIL_BYTES, path])
      .catch(() => undefined);
    read = {
      lines: (out?.stdout ?? "").split("\n").slice(1),
      partial: true,
    };
    if (out === undefined || out.exitCode !== 0 || out.isStdoutTruncated) {
      read.problem = `tail -c ${TAIL_BYTES} ${path}: ${
        out === undefined
          ? "did not run"
          : out.isStdoutTruncated
          ? "output cut"
          : `exit ${out.exitCode}`
      }`;
    }
  } else {
    const text = await $.fs.read(path).catch(() => undefined);
    read = text === undefined
      ? { lines: [], partial: false, problem: `Cannot read ${path}.` }
      : { lines: text.split("\n"), partial: false };
  }
  logs.set(path, { size: now.size, mtimeMs: now.mtimeMs, ...read });

  return read;
}

const OLD_FORMAT =
  "This repo is on the old plan format (docs/plans/index.md): the pane reads docs/plans/index.json only.";

type Found =
  | { kind: "plan"; plan: PlanRun; endsAllRun: boolean; problem?: string }
  | { kind: "problem"; problem: string };

/** The repos a plan can be in: the base, and each member for a `target_repo` row. */
async function reposOf($: $, base: string, isMember: boolean): Promise<string[]> {
  const repos = [base];
  if (isMember) {
    const toml = (await readText($, `${base}/.config/bootstrap/repo.toml`)) ?? "";
    memberPaths(toml).forEach((path) => repos.push(joinPath(base, path)));
  }

  return repos;
}

/**
 * A row's index.json in its main checkout: its folder, else the archived
 * copy, in the base repo or a member's.
 */
async function mainCopy(
  $: $,
  repos: string[],
  folder: string,
): Promise<{ repo: string; path: string; hasMd: boolean } | { hasMd: boolean }> {
  const name = nameOf(folder);
  let hasMd = false;
  for (const repo of repos) {
    for (
      const dir of [
        `${repo}/${folder}`,
        `${repo}/docs/plans/archived/${name}`,
      ]
    ) {
      if ((await stat($, `${dir}/index.json`)) !== undefined) {
        return { repo, path: `${dir}/index.json`, hasMd };
      }
      hasMd ||= (await stat($, `${dir}/index.md`)) !== undefined;
    }
  }

  return { hasMd };
}

/** The absolute path of a plan's log; another one could read as an option of tail. */
function logOf(folder: PlanFolder, home: string): string | undefined {
  const path = folder.run.log === undefined ? "" : expandHome(folder.run.log, home);

  return path.startsWith("/") ? path : undefined;
}

const NO_FOLDER: PlanFolder = {
  title: "",
  state: "",
  detail: "",
  units: [],
  waves: [],
  stages: [],
  gaps: [],
  endsAllRun: false,
  run: {},
};

/** The run.start lines of a row's plan: its folder's `run.log`, then that log, and no other file (D10). */
async function startsOf($: $, base: string, row: PlanIndexRow): Promise<RunStart[]> {
  const main = await mainCopy($, await reposOf($, base, row.target_repo !== null), row.folder);
  const folder = "path" in main ? (await readState($, main.path)).folder : undefined;
  const path = folder === undefined ? undefined : logOf(folder, (await $.env.get("HOME")) ?? "");
  if (path === undefined) {
    return [];
  }
  const { lines } = await readLog($, path);
  const starts = startsOfLog.get(lines) ?? replay(lines, NO_FOLDER).starts;
  startsOfLog.set(lines, starts);

  return starts;
}

/** True for a plan that this session started after an opening; the log can be a little early. */
const isSince = (own: { at: number }, opened: number) => own.at >= opened - 1000;

/** The plan index, the run file, and what this session is by them. */
type Scene = {
  base: string;
  rows: PlanIndexRow[];
  hasIndex: boolean;
  problem?: string;
  /** all.json, also after the end of its run. */
  file?: RunFile;
  fileProblem?: string;
  session?: string;
  role: Role;
  /** The plan of this session, also in a parent; `at` is its last start. */
  own?: { folder: string; at: number };
};

async function lookAt($: $, base: string): Promise<Scene> {
  const text = await readText($, `${base}/docs/plans/index.json`);
  const { rows, problem } = text === undefined ? { rows: [], problem: undefined } : indexRows(text);
  const session = await $.session.id().catch(() => undefined);
  const home = await $.env.get("HOME");
  const saved = home === undefined
    ? undefined
    : await readText($, `${home}/Library/Caches/vwf/${nameOf(base)}/all.json`);
  const file = saved === undefined ? {} : readRunFile(saved, base);
  const plans: { folder: string; status: string; starts: RunStart[] }[] = [];
  for (const row of rows) {
    if (row.status === "RUNNING") {
      ended.delete(row.folder);
      plans.push({ ...row, starts: await startsOf($, base, row) });
    } else if (row.status === "COMPLETE" && !row.folder.startsWith("docs/plans/archived/")) {
      const starts = ended.get(row.folder) ?? await startsOf($, base, row);
      ended.set(row.folder, starts);
      plans.push({ ...row, starts: (starts[starts.length - 1]?.at ?? 0) > clearedAt ? starts : [] });
    }
  }
  const own = roleOf(session, undefined, plans);
  const starts = own.kind === "plan" ? plans.find((one) => one.folder === own.folder)?.starts : undefined;

  return {
    base,
    rows,
    hasIndex: text !== undefined,
    ...(problem === undefined ? {} : { problem }),
    ...(file.run === undefined ? {} : { file: file.run }),
    ...(file.problem === undefined ? {} : { fileProblem: file.problem }),
    ...(session === undefined ? {} : { session }),
    role: roleOf(session, file.run, plans),
    ...(own.kind === "plan" ? { own: { folder: own.folder, at: starts?.[starts.length - 1]?.at ?? 0 } } : {}),
  };
}

/** The text of `claude agents`; undefined when no claude gives a list. */
async function readAgents($: $): Promise<string | undefined> {
  const home = await $.env.get("HOME");
  for (const claude of ["claude", "/opt/homebrew/bin/claude", ...(home ? [`${home}/.local/bin/claude`] : [])]) {
    const out = await $
      .process
      .run([claude, "agents", "--json", "--all"], { timeoutMs: 10_000 })
      .catch(() => undefined);
    if (out?.exitCode === 0 && sessionOf(out.stdout, { session: "" }) !== undefined) {
      return out.stdout;
    }
  }

  return undefined;
}

/** Whether a session is live, by the test of this command. Before that test it asks for one that is not known. */
function livenessOf({ isAsking, asked, verdicts }: Probe, who: Who): Liveness {
  const key = who.session === "" ? `name ${who.name ?? ""}` : who.session;
  const known = verdicts.get(key);
  if (known === undefined && isAsking) {
    asked.set(key, who);
  }

  return known ?? "live";
}

/**
 * Tests the sessions that a command asked for, then reads the pane again when
 * one of them is not live: a process of one of its rows exists. `unknown` is
 * no proof of an end. Nothing waits for it.
 */
async function testAsked($: $, mine: Probe) {
  mine.isAsking = false;
  if (mine !== probe || mine.asked.size === 0) {
    return;
  }
  const text = await readAgents($);
  const found = new Map<string, Liveness>();
  for (const [key, who] of mine.asked) {
    const row = text === undefined ? undefined : sessionOf(text, who);
    let verdict: Liveness = row === undefined ? "unknown" : "ended";
    for (const pid of row?.pids ?? []) {
      const out = await $.process.run(["ps", "-p", String(pid)]).catch(() => undefined);
      if (out === undefined || out.exitCode === 0) {
        verdict = "live";
        break;
      }
    }
    found.set(key, verdict);
  }
  if (mine !== probe) {
    return;
  }
  mine.verdicts = found;
  if ([...found.values()].every((one) => one === "live")) {
    return;
  }
  mine.isAnswered = true;
  await poke($, true);
}

/** The line for a plan that runs in another live session; undefined when its details can show (D4). */
function elsewhere(scene: Scene, plan: PlanRun, test: Probe): string | undefined {
  const id = nameOf(plan.folder);
  if (plan.row.status !== "RUNNING" || (scene.own !== undefined && nameOf(scene.own.folder) === id)) {
    return undefined;
  }
  const session = planSession(scene.file, id, plan.replay.starts);
  if (session === undefined) {
    return sessionLine(id, undefined);
  }
  if (session.id !== "" && session.id === scene.session) {
    return undefined;
  }
  const verdict = livenessOf(test, { session: session.id, name: session.entry?.name });

  return verdict === "ended" ? undefined : sessionLine(id, whoOf(session), verdict === "live");
}

/**
 * A row's plan: its folder's index.json in the main checkout (the base repo,
 * or a member's for a `target_repo` row) for `run`; the state from the run's
 * worktree copy when it exists — live, else archived during the landing — else
 * the main or archived copy; then the log at `run.log`.
 */
async function loadPlan(
  $: $,
  base: string,
  row: PlanIndexRow,
): Promise<Found> {
  const name = nameOf(row.folder);
  const repos = await reposOf($, base, row.target_repo !== null);
  const main = await mainCopy($, repos, row.folder);
  if (!("path" in main)) {
    return {
      kind: "problem",
      problem: main.hasMd
        ? `${name}: old format, no details.`
        : `Cannot find ${row.folder}/index.json.`,
    };
  }
  const read = await readState($, main.path);
  if (read.folder === undefined) {
    return { kind: "problem", problem: read.problem ?? main.path };
  }
  let folder = read.folder;
  let statePath = main.path;
  if (read.folder.run.worktree !== undefined) {
    const tree = joinPath(main.repo, read.folder.run.worktree);
    for (
      const path of [
        `${tree}/${row.folder}/index.json`,
        `${tree}/docs/plans/archived/${name}/index.json`,
      ]
    ) {
      if ((await stat($, path)) === undefined) {
        continue;
      }
      const copy = await readState($, path);
      if (copy.folder !== undefined) {
        folder = copy.folder;
        statePath = path;
        break;
      }
    }
  }
  const home = (await $.env.get("HOME")) ?? "";
  const logPath = logOf(read.folder, home);
  const log = logPath === undefined
    ? { lines: [], partial: false }
    : await readLog($, logPath);
  const plan: PlanRun = phased({
    folder: row.folder,
    row,
    repo: main.repo,
    statePath,
    replay: replayOf(log, folder),
    phase: "live",
  }, await $.clock.now());
  if (logPath !== undefined) {
    plan.logPath = logPath;
  }
  const found: Found = { kind: "plan", plan, endsAllRun: read.folder.endsAllRun };
  if (log.problem !== undefined) {
    found.problem = log.problem;
  }

  return found;
}

/** A folder's entries; none when it cannot be read. */
async function dirs($: $, path: string): Promise<string[]> {
  const entries = await $.fs.list(path).catch(() => []);

  return entries
    .filter((one) => one.kind === "dir")
    .map((one) => one.name);
}

/** The folder a name means: an exact name, else one that ends in `-<name>`. */
function matchName(names: string[], name: string): string | undefined {
  return names.includes(name)
    ? name
    : names.filter((one) => one.endsWith(`-${name}`)).sort().pop();
}

/**
 * The named plan: its row, else a folder in docs/plans or docs/plans/archived
 * that has no row, in the base repo or a member's.
 */
async function loadNamed(
  $: $,
  base: string,
  rows: PlanIndexRow[],
  name: string,
): Promise<Found> {
  const hit = matchName(rows.map((row) => nameOf(row.folder)), name);
  const row = rows.find((one) => nameOf(one.folder) === hit);
  if (row !== undefined) {
    return loadPlan($, base, row);
  }
  for (const repo of await reposOf($, base, true)) {
    for (const parent of ["docs/plans", "docs/plans/archived"]) {
      const folder = matchName(await dirs($, `${repo}/${parent}`), name) ?? name;
      const path = `${repo}/${parent}/${folder}`;
      const read = (await stat($, `${path}/index.json`)) === undefined
        ? undefined
        : await readState($, `${path}/index.json`);
      if (read?.folder !== undefined) {
        return loadPlan($, base, {
          ...rowFromFolder(`${parent}/${folder}`, read.folder),
          target_repo: repo === base ? null : nameOf(repo),
        });
      }
      if ((await stat($, `${path}/index.md`)) !== undefined) {
        return { kind: "problem", problem: `${folder}: old format, no details.` };
      }
    }
  }

  return { kind: "problem", problem: `No plan named ${name}.` };
}

/** The names in docs/plans/archived of the base repo and of each member. */
async function archivedOf($: $, base: string): Promise<{ id: string; member?: string }[]> {
  const out: { id: string; member?: string }[] = [];
  for (const repo of await reposOf($, base, true)) {
    const member = repo === base ? {} : { member: nameOf(repo) };
    (await dirs($, `${repo}/docs/plans/archived`)).forEach((id) => out.push({ id, ...member }));
  }

  return out;
}

/** The plan of an archived folder that has no row. */
async function loadArchived($: $, base: string, id: string, member?: string): Promise<Found> {
  const folder = `docs/plans/archived/${id}`;
  const main = await mainCopy($, await reposOf($, base, member !== undefined), folder);
  const read = "path" in main ? (await readState($, main.path)).folder : undefined;

  return read === undefined
    ? { kind: "problem", problem: `${id}: no details.` }
    : loadPlan($, base, { ...rowFromFolder(folder, read), target_repo: member ?? null });
}

/**
 * The plans of an open run and the state of each: every plan that is not
 * complete, and every plan of all.json. With no run, of the open plans alone.
 */
async function survey($: $, scene: Scene, file: RunFile | undefined) {
  const { base, rows } = scene;
  const archived = await archivedOf($, base);
  const complete = new Set([
    ...archived.map((one) => one.id),
    ...rows
      .filter((row) => row.status === "COMPLETE" || row.folder.startsWith("docs/plans/archived/"))
      .map((row) => nameOf(row.folder)),
  ]);
  const open = file?.ended === "" ? file : undefined;
  const entries = new Set(open?.sessions.map((one) => one.plan) ?? []);
  const found = new Map<string, Found>();
  const states = new Map<string, PlanState>();
  let isClosed = false;
  const look = (node: Pick<GraphNode, "id" | "isComplete" | "row" | "openParents">, one: Found | undefined) => {
    const plan = one?.kind === "plan" ? one.plan : undefined;

    return stateOf(node, {
      ...(open === undefined ? {} : { run: open }),
      ...(plan === undefined ? {} : {
        starts: plan.replay.starts,
        folderState: plan.replay.state,
        phase: plan.phase,
        isAsking: plan.row.status === "RUNNING" && plan.replay.questions?.some((ask) => ask.isWaiting) === true,
      }),
    });
  };
  for (const id of new Set([...rows.map((row) => nameOf(row.folder)), ...entries])) {
    const isComplete = complete.has(id);
    if (isComplete && !entries.has(id)) {
      continue;
    }
    const row = rows.find((one) => nameOf(one.folder) === id);
    const one = row !== undefined
      ? await loadPlan($, base, row)
      : isComplete
      ? await loadArchived($, base, id, archived.find((other) => other.id === id)?.member)
      : undefined;
    if (one !== undefined) {
      found.set(id, one);
    }
    if (isComplete && one?.kind === "plan" && one.endsAllRun) {
      isClosed = true;
    }
    const openParents = row?.requires.filter((parent) => !complete.has(parent)) ?? [];
    states.set(id, look({ id, isComplete, openParents, ...(row === undefined ? {} : { row }) }, one));
  }
  const failed = new Set([...states].filter(([, state]) => state === "failed").map(([id]) => id));
  const inRun = open === undefined ? [] : runPlans(rows, open, { complete, failed, isClosed });

  return { archived, found, states, inRun, look };
}

/** What a plan that goes on does now. */
function activityOf(plan: PlanRun, now: number): PlanActivity {
  const { units, reviews, stages, lastTool } = plan.replay;

  return {
    chip: chipProps(plan, now),
    work: [
      ...units
        .filter((unit) => unit.status === "running" || (unit.agent?.live === true && !FINISHED.includes(unit.status)))
        .map(({ id, title, kind, started, agent }) => ({
          id,
          title,
          kind,
          started,
          ...(agent?.live === true ? { agent: agent.type } : {}),
        })),
      ...Object.entries(reviews).filter(([, agent]) => agent.live).map(([id, agent]) => ({
        id,
        title: "",
        kind: "review",
        started: agent.startedAt === undefined ? "" : new Date(agent.startedAt).toISOString(),
        agent: agent.type,
      })),
      ...stages.filter((stage) => stage.state === "running").map(({ name, started }) => ({
        id: name,
        title: "",
        kind: "stage",
        started,
      })),
    ],
    ...(lastTool === undefined ? {} : { tool: lastTool }),
    questions: plan.phase === "question" ? questionLines(plan) : [],
  };
}

/** The graph of all plans, and the summary of each one in it (D6, D7). */
async function loadGraph($: $, scene: Scene, file: RunFile | undefined): Promise<Pick<Run, "graph" | "summaries">> {
  const { base, rows } = scene;
  const now = await $.clock.now();
  const { archived, found, inRun, look } = await survey($, scene, file);
  const graph = layout(rows, { archived, inRun });
  const summaries: Record<string, PlanSummary> = {};
  for (const node of graph.nodes) {
    const one = found.get(node.id)
      ?? (node.row === undefined
        ? await loadArchived($, base, node.id, node.member)
        : await loadPlan($, base, node.row));
    const plan = one.kind === "plan" ? one.plan : undefined;
    const state = look(node, one);
    const starts = plan?.replay.starts ?? [];
    const of: PlanSession | undefined = planSession(file ?? scene.file, node.id, starts);
    // Also that of a refused start, which has no session.
    const entry = entryOf(file ?? scene.file, node.id, starts);
    const summary: PlanSummary = {
      id: node.id,
      title: plan?.replay.title || node.title,
      state,
      detail: (state === "failed" || state === "paused" ? entry?.detail : "")
        || (one.kind === "plan" ? one.plan.replay.detail : one.problem),
      started: plan?.row.started ?? "",
      ended: plan?.row.ended ?? "",
      gaps: gapCounts(plan?.row ?? node.row, plan && [...plan.replay.gaps, ...plan.replay.accepted]),
      openGaps: plan?.replay.gaps ?? [],
      ...(plan !== undefined && ["running", "paused", "needs-you"].includes(state)
        ? { activity: activityOf(plan, now) }
        : {}),
    };
    if (plan !== undefined && plan.replay.units.length > 0) {
      const { units, waves } = plan.replay;
      summary.units = { done: units.filter((unit) => FINISHED.includes(unit.status)).length, of: units.length };
      const at = waves.findIndex((wave) => wave.status === "running");
      if (at >= 0) {
        summary.wave = { at: at + 1, of: waves.length };
      }
    }
    if (entry !== undefined) {
      summary.session = { id: of?.id ?? "", entry };
    } else if (of !== undefined) {
      summary.session = of;
    }
    summaries[node.id] = summary;
  }

  return { graph, summaries };
}

/** Refreshes at most once each THROTTLE_MS, and never twice at the same time. */
async function poke($: $, force = false) {
  while (refreshing) {
    if (!force) {
      return;
    }
    await refreshing;
  }
  const now = await $.clock.now();
  if (!force && now - lastRefresh < THROTTLE_MS) {
    return;
  }
  lastRefresh = now;
  refreshing = refresh($).finally(() => {
    refreshing = undefined;
  });
  await refreshing;
}

/**
 * The replay with each live agent that $.agent.list() shows as done, or does
 * not list, ended — in the run's own session only. An agent that started
 * after the list was read is not ended for missing from it.
 */
function settle(
  state: Replay,
  listed: AgentInfo[] | undefined,
  listedAt: number,
  session: string | undefined,
): Replay {
  if (listed === undefined || session === undefined) {
    return state;
  }
  if (state.session !== session) {
    return state;
  }
  const isOver = (id: string, startedAt?: number) => {
    const info = listed.find((one) => one.id === id);

    return info
      ? ENDED.includes(info.status)
      : startedAt === undefined || startedAt < listedAt;
  };
  const fix = (agent: AgentRun): AgentRun =>
    agent.live && isOver(agent.id, agent.startedAt)
      ? { ...agent, live: false }
      : agent;
  const starts = new Map<string, number | undefined>();
  state.units.forEach((unit) => {
    if (unit.agent) {
      starts.set(unit.agent.id, unit.agent.startedAt);
    }
  });
  Object.values(state.reviews).forEach((agent) => {
    starts.set(agent.id, agent.startedAt);
  });
  const reviews: Record<string, AgentRun> = {};
  for (const [key, agent] of Object.entries(state.reviews)) {
    reviews[key] = fix(agent);
  }

  return {
    ...state,
    units: state.units.map((unit) => unit.agent ? { ...unit, agent: fix(unit.agent) } : unit),
    reviews,
    live: state.live.filter((id) => !isOver(id, starts.get(id))),
  };
}

/** The plan with its settled replay, and the phase that this gives. */
function settled(
  plan: PlanRun,
  listed: AgentInfo[] | undefined,
  listedAt: number,
  session: string | undefined,
): PlanRun {
  return phased({ ...plan, replay: settle(plan.replay, listed, listedAt, session) }, listedAt);
}

/** The run without what one view shows, before another one. `isParent` stays: the graph can come back. */
function cleared(r: Run): Run {
  const next: Run = { ...r };
  delete next.plan;
  delete next.line;
  delete next.graph;
  delete next.summaries;
  delete next.isGraphOpen;
  delete next.isFrozen;
  delete next.openUnit;
  delete next.openGaps;

  return next;
}

/** The last state of an ended run, with the claim of the last `next`, which can be later than that state. */
function lastState(r: Run, frozen: Run): Run {
  const next: Run = { ...frozen };
  delete next.nextAt;

  return r.nextAt === undefined ? next : { ...next, nextAt: r.nextAt };
}

/** The run that shows a new claim, of the next at `nextAt` if there is one, in place of any view (D3). */
function followed(r: Run, folder: string, nextAt: number | undefined): Run {
  return {
    ...cleared(r),
    named: nameOf(folder),
    ...(nextAt === undefined ? {} : { nextAt }),
    ...(r.isFrozen ? { frozen: r } : {}),
  };
}

/** What the pane shows at this read (D1, D3, D4, D11). */
async function view(
  $: $,
  r: Run,
  scene: Scene,
  now: number,
  listed: AgentInfo[] | undefined,
  test: Probe,
): Promise<Run> {
  const { role, own, file } = scene;
  const next: Run = { ...r, refreshedAt: now };
  delete next.problem;
  const open = file?.ended === "" ? file : undefined;
  if (role.kind === "parent") {
    // This session has a new run: the last state of the old one goes.
    delete next.frozen;
  }

  // /vwf:execute next: the plan whose last run.start names this session.
  if (next.isQueue) {
    if (own !== undefined && isSince(own, r.startedAt)) {
      next.named = nameOf(own.folder);
      delete next.isQueue;
      delete next.line;
    } else {
      const isOver = now - (next.waitStartedAt ?? now) >= PATIENCE_MS;
      if (isOver) {
        delete next.waiting;
      }
      next.line = {
        kind: "wait",
        text: isOver || next.waiting === undefined ? "No plan was claimed" : "Waiting for the claim",
      };

      return next;
    }
  }

  // A line for another session stays, but for this session's own plan or run.
  // At the answer of the test, `r` is what the line replaced.
  if (next.line?.kind === "session") {
    const isOwn = next.named === undefined
      ? role.kind === "parent"
      : own !== undefined && nameOf(own.folder) === next.named;
    if (!isOwn) {
      if (next.waiting !== undefined && now - (next.waitStartedAt ?? now) >= PATIENCE_MS) {
        delete next.waiting;
      }

      return next;
    }
    delete next.line;
    if (next.named === undefined) {
      next.isGraphOpen = true;
    }
  }

  // /vwf-monitor with no name: the plan that this session runs, else Home.
  if (next.named === undefined && !next.isGraphOpen) {
    const isRunning = role.kind === "plan"
      && scene.rows.some((row) => row.folder === role.folder && row.status !== "COMPLETE");
    if (role.kind === "plan" && isRunning) {
      next.named = nameOf(role.folder);
    } else {
      next.isGraphOpen = true;
    }
  }

  if (next.isGraphOpen) {
    // An `all` that another live parent refused names that parent; each other opening shows the plans.
    if (next.mode === "all" && open !== undefined && role.kind !== "parent") {
      const verdict = livenessOf(test, open.parent);
      if (verdict !== "ended") {
        delete next.isParent;

        return {
          ...cleared(next),
          line: { kind: "session", text: sessionLine("/vwf:execute all", open.parent, verdict === "live") },
        };
      }
    }
    if (role.kind !== "parent" && next.frozen !== undefined) {
      return lastState(next, next.frozen);
    }
    // The run of this parent ended, by all.json or with it: the last state stays.
    const isOver = next.isParent === true
      && open === undefined
      && (file === undefined ? next.graph !== undefined : file.parent.session === scene.session);
    if (isOver) {
      return {
        ...next,
        ...(file === undefined ? {} : await loadGraph($, scene, { ...file, ended: "" })),
        isFrozen: true,
      };
    }
    if (role.kind === "parent") {
      next.isParent = true;
    } else {
      delete next.isParent;
    }
    if (scene.fileProblem !== undefined) {
      next.problem = scene.fileProblem;
    }

    return { ...next, ...await loadGraph($, scene, open) };
  }

  const found = await loadNamed($, scene.base, scene.rows, next.named ?? "");
  if (found.kind === "problem") {
    return { ...cleared(next), line: { kind: "problem", text: found.problem } };
  }
  const line = elsewhere(scene, found.plan, test);
  if (
    line !== undefined
    && next.waiting !== undefined
    && r.plan?.row.status === "APPROVED"
    && now - (next.waitStartedAt ?? now) < PATIENCE_MS
    && found.plan.replay.starts.length === r.plan.replay.starts.length
  ) {
    // The claim landed, and its run.start did not come yet: it says whose it is.
    return next;
  }
  if (next.waiting !== undefined) {
    if (line === undefined && found.plan.row.status !== "APPROVED") {
      delete next.waiting;
      delete next.waitStartedAt;
    } else if (now - (next.waitStartedAt ?? now) >= PATIENCE_MS) {
      delete next.waiting;
      delete next.waitStartedAt;
    }
  }
  if (line !== undefined) {
    // The full name, so that a later start of this session is found by it.
    return { ...cleared(next), named: nameOf(found.plan.folder), line: { kind: "session", text: line } };
  }
  delete next.line;
  next.plan = settled(found.plan, listed, now, scene.session);
  if (found.problem !== undefined) {
    next.problem = found.problem;
  }

  return next;
}

/** Reads the plan files again, and shows what they give for this session. */
async function refresh($: $) {
  // Before the first wait: an opening or an answer that comes after this is for the next read.
  const mine = opening;
  const test = probe;
  const { isAnswered, replaced } = test;
  const shown = await current($);
  if (!shown || shown.endedAt !== undefined || (shown.isFrozen && repeat === undefined)) {
    return;
  }
  const now = await $.clock.now();
  // The list first: an agent the log shows starting after this was not listed.
  const listed = await $.agent.list().catch(() => undefined);
  const cwd = await $.session.cwd();
  const base = (await baseOf($, cwd)) ?? (await baseOf($, shown.cwd)) ?? shown.cwd;
  if ((await stat($, `${base}/docs/plans/index.md`)) !== undefined) {
    await finish($, OLD_FORMAT);
    return;
  }
  const scene = await lookAt($, base);
  const { own } = scene;
  const again = repeat;
  const isNewClaim = again !== undefined
    && own !== undefined
    && nameOf(own.folder) !== nameOf(again.folder)
    && isSince(own, again.at);
  const nextAt = again?.isByFolder ? undefined : again?.at;
  if (isNewClaim && again.onClaim === "keep") {
    if (mine === opening) {
      // The view stays, but the next call compares with this claim.
      repeat = undefined;
      await update($, run, (value) => value && nextAt !== undefined ? { ...value, nextAt } : value);
      await refresh($);
    }

    return;
  }
  if (shown.isFrozen && !isNewClaim) {
    if (!needsRefresh(shown, now)) {
      stopTimer();
    }

    return;
  }
  const r = isNewClaim
    ? followed(shown, own.folder, nextAt)
    : isAnswered && shown.line?.kind === "session" && replaced !== undefined
    ? lastState(shown, replaced)
    : shown;
  // With no index Home still has the backlog; each other view has nothing to show.
  const isBare = r.named === undefined && r.isQueue !== true && r.mode !== "all";
  if (!scene.hasIndex && !isBare) {
    await finish($, `No docs/plans/index.json in ${base}.`);
    return;
  }
  const { problem } = scene;
  const next = problem === undefined
    ? await view($, r, scene, now, listed, test)
    : r.plan === undefined && r.graph === undefined
    ? { ...r, line: { kind: "problem" as const, text: problem }, refreshedAt: now }
    : { ...r, problem, refreshedAt: now };
  if (mine !== opening) {
    return;
  }
  if (isAnswered) {
    delete test.replaced;
  } else if (next.line?.kind === "session" && shown.line?.kind !== "session") {
    test.replaced = shown;
  }
  if (isNewClaim) {
    repeat = undefined;
  }
  await update($, run, (value) => {
    if (!value || isNewClaim) {
      return next;
    }
    // A press during this read stays.
    const merged: Run = { ...next };
    const { openUnit, openGaps, openSummary, isMoreOpen, collapsed } = value;
    delete merged.openUnit;
    delete merged.openGaps;
    delete merged.openSummary;
    delete merged.isMoreOpen;
    delete merged.collapsed;

    return {
      ...merged,
      ...(openUnit === undefined ? {} : { openUnit }),
      ...(openGaps === undefined ? {} : { openGaps }),
      ...(openSummary === undefined ? {} : { openSummary }),
      ...(isMoreOpen === undefined ? {} : { isMoreOpen }),
      ...(collapsed === undefined ? {} : { collapsed }),
    };
  });
  if (mine !== opening) {
    // An opening or a press came during the write: it reads the pane itself.
    return;
  }
  if (isNewClaim && again.onClaim === "open" && !isOpen) {
    void openAside($);
  }
  notify($, shown.plan, next.plan);
  settleStatus($, next.plan);
  await refreshLive($);
  const after = await current($);
  if (needsRefresh(after, now)) {
    if (timer === undefined) {
      startTimer($);
    }
  } else {
    stopTimer();
  }
}

/** Changes the view of the pane on a press, and reads it. */
async function show($: $, change: (value: Run) => Run) {
  opening++;
  if (repeat !== undefined) {
    repeat = { ...repeat, onClaim: "keep" };
  }
  await update($, run, (value) => value ? change(value) : value);
  if ((await current($))?.isFrozen) {
    stopTimer();
    // No read comes that settles the status line.
    settleStatus($, undefined);

    return;
  }
  startTimer($);
  await poke($, true);
}

/** True when a skill argument with no date names the plan of `folder`: a row of that very name wins. */
function isNamed(rows: PlanIndexRow[], folder: string, token: string): boolean {
  const name = nameOf(token.replace(/\/index\.(md|json)$/, ""));
  const own = nameOf(folder);

  return own === name
    || (own.replace(/^\d{4}-\d{2}-\d{2}-(\d{4}-)?/, "") === name && !rows.some((row) => nameOf(row.folder) === name));
}

/**
 * The folder of the plan that a skill call names again while it still runs,
 * whatever the pane shows: for `next` the plan that the last `next` claimed,
 * else the plan of this session with that name. A plan that its folder started
 * is no claim of `next`, and a run that paused is over.
 */
async function claimOf($: $, { nextAt }: Run, token: string): Promise<string | undefined> {
  const isNext = token === "next";
  if (isNext && nextAt === undefined) {
    return undefined;
  }
  const now = await $.clock.now();
  const listed = await $.agent.list().catch(() => undefined);
  const cwd = await $.session.cwd();
  const { base, rows, own, session } = await lookAt($, (await baseOf($, cwd)) ?? cwd);
  const isClaim = own !== undefined
    && (isNext ? isSince(own, nextAt ?? Infinity) : isNamed(rows, own.folder, token));
  const row = isClaim ? rows.find((one) => one.folder === own.folder) : undefined;
  if (row?.status !== "RUNNING") {
    return undefined;
  }
  const found = await loadPlan($, base, row);
  if (found.kind === "problem" || found.plan.replay.isOver === true) {
    return undefined;
  }
  const { phase } = settled(found.plan, listed, now, session);

  return phase === "live" || phase === "question" ? row.folder : undefined;
}

/** The run without the last state of an ended one, which a /clear drops. */
function forgotten(r: Run): Run {
  const next: Run = { ...r };
  delete next.frozen;
  delete next.isParent;

  return next;
}

export const register: Register = (on) => {
  // A /clear starts the session over, with no session.start: the row forgets.
  on("session.end", async ($, e, next) => {
    if (e.reason === "clear") {
      clearedAt = await $.clock.now();
      repeat = undefined;
      // A question that was interrupted may never settle.
      asking.clear();
      if (probe.replaced !== undefined) {
        probe.replaced = forgotten(probe.replaced);
      }
      await update($, live, () => null);
      await closeList($);
      const r = await current($);
      if (r?.isFrozen) {
        await update($, run, () => null);
        forgetStatus($);
        await close($);
      } else if (r?.frozen !== undefined || r?.isParent) {
        opening++;
        await update($, run, (value) => value ? forgotten(value) : value);
      }
      openDue($);
    }

    return next(e);
  });

  on("session.start", async ($, e, next) => {
    if (isOutdated(await read($, run))) {
      await update($, run, () => null);
    }
    await $.command.register({
      name: "vwf-monitor",
      description: "Open the vwf:execute monitor pane",
    });
    // After a reload: the pane may still be up, and a live run goes on.
    const panes = await $.ui.panes().catch(() => []);
    isOpen = panes.some((pane) => pane.id === PANE);
    const stored = (await read($, notedPlan)) ?? undefined;
    if (!isNoteCalled) {
      noted = stored;
    }
    const r = await current($);
    if (needsRefresh(r, await $.clock.now())) {
      startTimer($);
    }
    await refreshLive($);
    $.clock.every(LIVE_MS, () => void refreshLive($));
    void lookAtBacklog($, "timer");
    $.clock.every(BACKLOG_MS, () => void lookAtBacklog($, "timer"));
    $.clock.every(LIVE_MS, () => void tickBacklog($));

    return next(e);
  });

  // /vwf-monitor [plan]: a plan by name, else this session's plan or the graph.
  // /vwf-monitor close: closes the pane.
  on("command.run", { command: "vwf-monitor" }, async ($, e) => {
    if (e.args.trim() === "close") {
      await dismiss($);

      return { text: "The vwf:execute monitor is closed." };
    }
    await closeList($);
    if (e.args.trim() === "") {
      await attach($, e.presentation.columns);
    } else {
      await start($, e.args, false, () => open($, e.presentation.columns));
    }

    return { text: "The vwf:execute monitor is open." };
  });

  // A typed /vwf:execute: the person asked, so the pane opens at any width.
  on("prompt.submit", async ($, e, next) => {
    if (e.command?.name === SKILL) {
      await start($, e.command.args, true);
    }

    return next(e);
  });

  // The model ran the skill: the pane opens where the terminal is wide enough.
  on("tool.call", { tool: "Skill" }, async ($, e, next) => {
    if (e.skill !== SKILL) {
      return next(e);
    }
    const r = await current($);
    const args = e.args ?? "";
    const named = folderIn(args);
    const token = args.trim().split(/\s+/)[0] || "next";
    // Each all can be a new run, so it always starts over with the live graph.
    const isAll = named === undefined && token === "all";
    const shown = isAll || r?.endedAt !== undefined ? null : r;
    // The typed command opened it already, or an earlier call of the skill did.
    const isSame = shown !== null && !shown.isFrozen && (named !== undefined
      ? shown.named === named
      : shown.mode === token && shown.isQueue === true && shown.waiting !== undefined);
    if (!isSame) {
      const at = await $.clock.now();
      const folder = shown === null || named !== undefined
        ? undefined
        : await claimOf($, shown, token).catch(() => undefined);
      if (folder === undefined) {
        await start($, args, true, () => void openAside($));
      } else {
        if (repeat !== undefined && repeat.folder !== folder) {
          // The pane did not read the claim of the call before this one yet.
          await poke($, true);
        }
        repeat = { folder, at, onClaim: isOpen ? "show" : "open" };
        await closeList($);
      }
    }

    return next(e);
  });

  // Each tool call in the session also refreshes, at most once each THROTTLE_MS.
  on("tool.call", async ($, e, next) => {
    const result = await next(e);
    const r = await current($);
    if (r && r.endedAt === undefined) {
      void poke($);
    }

    return result;
  });

  // A question for the person: an open pane steps aside until it is answered,
  // and no claim opens one meanwhile.
  on("tool.call", { tool: "AskUserQuestion" }, async ($, e, next) => {
    if (e.agentId !== undefined) {
      return next(e);
    }
    const question = {};
    asking.add(question);
    try {
      const r = await current($);
      const isFollowing = r !== null && r.endedAt === undefined;
      if (isOpen && (isFollowing || (await read($, list)) !== null)) {
        await close($);
        isOpenDue = true;
      }

      return await next(e);
    } finally {
      asking.delete(question);
      openDue($);
    }
  });

  // The person closed the pane.
  on("ui.close", async ($, e, next) => {
    const closed = await next(e);
    if (e.id === PANE) {
      isOpen = false;
      if (e.origin.kind === "person") {
        letGo($);
        await closeList($);
      }
    }

    return closed;
  });

  // A new agent: the log has its Agent call; read it.
  on("agent.spawn", async ($, e, next) => {
    const spawned = await next(e);
    const r = await current($);
    if (r && r.endedAt === undefined) {
      void poke($);
    }

    return spawned;
  });

  // The main loop ended its turn: read the plan again.
  on("turn.complete", async ($, e, next) => {
    // A later turn can ask while this waits: its question is not of this turn.
    const before = [...asking];
    const done = await next(e);
    if (e.agentId === undefined) {
      // A question that was interrupted may never settle.
      before.forEach((question) => asking.delete(question));
      openDue($);
    }
    const r = await current($);
    if (r && r.endedAt === undefined && e.agentId === undefined) {
      await poke($, true);
    }

    return done;
  });

  // While the run is live, the pane is up and the main view shows, tool rows draw as one dim line.
  on("ui.render", { component: "ToolUse" }, async ($, e, next) => {
    const r = await current($);
    if (
      !isOpen
      || !isLive(r)
      || !(await read($, isQuiet))
      || (await read($, viewing)) !== null
    ) {
      return next(e);
    }
    const { Text } = $.ui.resolve(e);

    return <Text dimColor>· {e.props.tool}</Text>;
  });

  // The row above the prompt: the project and worktree blocks, the live plan,
  // the counts of the backlog, and Monitor. A question takes the band, and
  // outside a git repository the row has the button alone.
  on("ui.render", { component: "AbovePrompt" }, async ($, e, next) => {
    if (e.props.hasSurvey) {
      return next(e);
    }

    return drawChip(
      $.ui.resolve(e),
      e.surface === "terminal",
      await read($, identity),
      await read($, live),
      () => openFromChip($),
      (await read($, backlog))?.counts ?? null,
      e.props.bodyColumns,
    );
  });

  on("ui.render", { component: "Pane", requestId: PANE }, async ($, e) => {
    isOpen = true;
    const { Box, Text, Button } = $.ui.resolve(e);
    const r = await current($);
    const quiet = await read($, isQuiet);
    const width = Math.max(40, e.props.bodyColumns);
    const p = r?.plan;
    const isMainView = e.props.view.agentId === undefined;
    const live = isLive(r);
    // The terminal lays columns out in cells; a graphical surface draws a proportional
    // font, so its text is never padded and its tables are rows of sized boxes.
    const isTerminal = e.surface === "terminal";
    const cut = (text: string, size: number) => isTerminal ? fit(text, size) : text;

    const back = async () => {
      await $.ui.view({});
      await update($, viewing, () => null);
    };
    const buttons = (
      <Box>
        <Button
          key="close"
          label="Close"
          hotkey="c"
          {...(isTerminal ? {} : { role: "dismiss" as const })}
          onPress={() => dismiss($)}
        />
        {!isMainView && <Text>{" "}</Text>}
        {!isMainView && (
          <Button
            key="back"
            label="Main transcript"
            hotkey="m"
            onPress={back}
          />
        )}
        {live && <Text>{" "}</Text>}
        {live && (
          <Button
            key="quiet"
            label={quiet ? "Show tool rows" : "Hide tool rows"}
            hotkey="t"
            onPress={() => update($, isQuiet, (value) => !value)}
          />
        )}
        {isTerminal && <Text dimColor>{"  Esc closes · ctrl+x tab, then a hotkey"}</Text>}
      </Box>
    );
    const problem = r?.problem !== undefined && <Text color="red">{cut(str(r.problem), width)}</Text>;

    const items = await read($, backlog);
    const openedList = await read($, list);
    const listOf = (backlog: Backlog, now: number) => ({
      backlog,
      view: openedList ?? {},
      now,
      isTerminal,
      refresh: () => void lookAtBacklog($, "refresh"),
      copyCommand: (command: string, surface: string) => copy($, "the plan command", command, surface),
    });
    if (items !== null && isListOver(openedList)) {
      return drawBacklog($.ui.resolve(e), {
        ...listOf(items, await $.clock.now()),
        over: { back: () => closeList($), close: () => dismiss($) },
        toggle: (id) => toggleItem($, id),
      });
    }
    const backlogLine = drawBacklogLine($.ui.resolve(e), items, isTerminal, () => openList($));

    if (!r) {
      return (
        <Box flexDirection="column">
          {buttons}
          <Text dimColor>No plan is open. Run /vwf-monitor.</Text>
          {backlogLine}
        </Box>
      );
    }
    if (r.message !== undefined) {
      return (
        <Box flexDirection="column">
          {buttons}
          <Text>{str(r.message)}</Text>
          <Text dimColor>The pane closes in 10 s.</Text>
          {backlogLine}
        </Box>
      );
    }
    const toHome = !r.isGraphOpen
      ? async () => {
        // While a new run of this session goes on, the graph is the live one.
        const isRunning = await isRunGoing($);
        await show($, (value) => {
          if (value.frozen !== undefined && !isRunning) {
            return lastState(value, value.frozen);
          }
          const next = cleared(value);
          delete next.named;
          if (!isRunning) {
            // The person asked for Home, not for the run of another session.
            next.mode = "attached";
          }
          delete next.waiting;
          delete next.waitStartedAt;
          delete next.isQueue;
          next.isGraphOpen = true;

          return next;
        });
      }
      : undefined;
    if (r.isGraphOpen && r.graph !== undefined) {
      return drawGraph($.ui.resolve(e), {
        graph: r.graph,
        summaries: r.summaries ?? {},
        openSummary: r.openSummary,
        isMoreOpen: r.isMoreOpen === true,
        collapsed: r.collapsed ?? [],
        toggleCollapsed: (key) =>
          update($, run, (value) => {
            if (!value) {
              return value;
            }
            const held = value.collapsed ?? [];

            return { ...value, collapsed: held.includes(key) ? held.filter((one) => one !== key) : [...held, key] };
          }),
        isFrozen: r.isFrozen === true,
        problem: r.problem,
        readAt: r.refreshedAt,
        isTerminal,
        width: e.props.bodyColumns,
        close: () => dismiss($),
        toggleSummary: (id) =>
          update($, run, (value) => {
            if (!value) {
              return value;
            }
            const next: Run = { ...value };
            if (value.openSummary === id) {
              delete next.openSummary;
            } else {
              next.openSummary = id;
            }

            return next;
          }),
        toggleMore: () => update($, run, (value) => value ? { ...value, isMoreOpen: !value.isMoreOpen } : value),
        pick: (id) =>
          show($, (value) => ({
            ...cleared(value),
            named: id,
            ...(value.isFrozen ? { frozen: value } : {}),
          })),
        copyOpener: (id, surface) => {
          const entry = r.summaries?.[id]?.session?.entry;

          return copy($, "what opens the session", entry && openerOf(entry), surface);
        },
        backlog: items !== null && drawBacklog($.ui.resolve(e), {
          ...listOf(items, await $.clock.now()),
          home: { open: () => openList($) },
          toggle: (id) => toggleInline($, id),
        }),
      });
    }
    if (!p || r.line !== undefined) {
      return drawLine($.ui.resolve(e), {
        text: r.line?.text ?? r.problem ?? "Reading the plans…",
        isProblem: r.line?.kind === "problem" || (r.line === undefined && r.problem !== undefined),
        isTerminal,
        width,
        close: () => dismiss($),
        home: toHome,
        backlog: backlogLine,
      });
    }

    const now = r.refreshedAt ?? Date.now();
    const state = p.replay;
    const isEnded = p.phase === "ended";
    const units = state.units;
    const shown = units.map((unit) => unit.agent?.live && unit.status === "pending" ? "running" : unit.status);
    const done = shown.filter((one) => FINISHED.includes(one)).length;
    const unitGaps = units.map((unit) => state.gaps.filter((gap) => gap.unit === unit.id).length);
    const isClaiming = r.waiting === "claim" && r.isQueue !== true;
    const barWidth = Math.max(units.length * 2, width - 10);
    const segment = units.length === 0
      ? 0
      : Math.max(1, Math.floor((barWidth - (units.length - 1)) / units.length));
    const startedAt = time(p.row.started);
    const endedAt = time(p.row.ended);
    const phase = isClaiming
      ? "claim in progress"
      : p.phase === "not-run"
      ? "not run"
      : p.phase === "paused"
      ? `paused or stopped${state.detail ? ` — ${state.detail}` : ""}`
      : p.phase === "question"
      ? WAITING
      : p.phase;
    const asking = questionLines(p);
    // A start and end, and the time between, or up to now while not ended.
    const times = (started: string, ended: string) => {
      const from = time(started);
      const end = time(ended);

      return fit(clock(from), 7) + fit(clock(end), 7) + fit(
        span(
          from,
          end ?? (from !== undefined && !isEnded ? now : undefined),
        ),
        7,
      );
    };
    const reviews = Object.entries(state.reviews);
    const isResumable = (state.state === "BLOCKED" || p.phase === "paused") && resumeOf(p.folder) !== undefined;
    const counts = gapCounts(p.row, [...state.gaps, ...state.accepted]);
    const name = str(nameOf(p.folder));

    const showAgent = async (label: string, agent: AgentRun | undefined) => {
      if (!agent) {
        $.ui.toast(`${label} has no subagent in the log.`);
        return;
      }
      const moved = await $.ui.view({ agentId: agent.id });
      if (moved.deny) {
        $.ui.toast(`Cannot show ${label}: ${moved.deny}`);
      } else {
        await update($, viewing, () => agent.id);
      }
    };

    const footer = `Read ${
      r.refreshedAt === undefined
        ? "—"
        : new Date(r.refreshedAt).toTimeString().slice(0, 8)
    } · ${e.props.placement} · ${
      e.viewport?.isFullscreen === undefined
        ? "layout unknown"
        : e.viewport.isFullscreen
        ? "fullscreen"
        : "normal layout"
    } · ${p.logPath ?? "no run.log yet"}`;

    if (e.surface !== "terminal") {
      return drawTimeline($.ui.resolve(e), {
        plan: p,
        now,
        shown,
        gapCounts: unitGaps,
        isClaiming,
        readAt: r.refreshedAt,
        problem: r.problem,
        isLive: live,
        isQuiet: quiet,
        isMainView,
        close: () => dismiss($),
        back,
        home: toHome,
        toggleQuiet: () => update($, isQuiet, (value) => !value),
        show: showAgent,
        ...(r.openUnit === undefined ? {} : { openUnit: r.openUnit }),
        openGaps: r.openGaps ?? [],
        toggleUnit: (id: string) =>
          update($, run, (value) => {
            if (!value) {
              return value;
            }
            const next: Run = { ...value };
            if (value.openUnit === id) {
              delete next.openUnit;
            } else {
              next.openUnit = id;
            }

            return next;
          }),
        toggleGap: (id: string) =>
          update($, run, (value) => {
            if (!value) {
              return value;
            }
            const open = value.openGaps ?? [];

            return {
              ...value,
              openGaps: open.includes(id) ? open.filter((one) => one !== id) : [...open, id],
            };
          }),
        copyResume: (surface: string) => copyResume($, p.folder, surface),
        backlog: backlogLine,
      });
    }

    return (
      <Box flexDirection="column">
        {backlogLine}
        <Box>
          {buttons}
          {toHome !== undefined && <Text>{" "}</Text>}
          {toHome !== undefined && <Button key="home" label="Home" hotkey="h" onPress={toHome} />}
          {isResumable && <Text>{" "}</Text>}
          {isResumable && (
            <Button
              key="copy-resume"
              label="Copy resume command"
              hotkey="y"
              onPress={(press) => copyResume($, p.folder, press.surface)}
            />
          )}
        </Box>
        <Text bold>{fit(state.title || name, width)}</Text>
        <Text dimColor>
          {fit(
            `${name} · ${state.state || "…"} · ${phase} · ${str(r.mode)}`,
            width,
          )}
        </Text>
        <Text>
          Started {clock(startedAt)} · Ended {clock(endedAt)} · Elapsed{" "}
          {span(startedAt, endedAt ?? (isEnded ? undefined : now))}
        </Text>
        <Text>
          {units.map((unit, i) => {
            const one = shown[i] ?? "";
            const gap = i < units.length - 1 ? " " : "";

            return one === "pending"
              ? <Text dimColor>{"░".repeat(segment) + gap}</Text>
              : (
                <Text color={colorOf(one, unitGaps[i] ?? 0)}>
                  {"█".repeat(segment) + gap}
                </Text>
              );
          })} {done}/{units.length}
        </Text>
        {state.noData && <Text dimColor>no run data yet</Text>}
        {p.phase === "question" && <Text color="magenta" bold>{fit(WAITING, width)}</Text>}
        {asking.map((text, i) => <Text key={`question-${i}`} color="magenta">{fit(text, width)}</Text>)}
        <Text>{" "}</Text>
        <Text dimColor>
          {fit(
            "Unit  Title                Wave Kind    Status      Start  End    Time   Gaps",
            width,
          )}
        </Text>
        {units.map((unit, i) => {
          const one = shown[i] ?? "";
          const gaps = unitGaps[i] ?? 0;

          return (
            <Button
              key={`unit-${unit.id}`}
              plain
              onPress={() => showAgent(unit.id, unit.agent)}
            >
              {fit(unit.id, 6)}
              {fit(unit.title, 21)}
              {fit(String(unit.wave), 5)}
              {fit(unit.kind, 8)}
              <Text color={colorOf(one, gaps)}>{fit(one, 12)}</Text>
              {times(unit.started, one === "running" ? "" : unit.ended)}
              <Text color={gaps > 0 ? "yellow" : undefined}>
                {String(gaps)}
              </Text>
            </Button>
          );
        })}
        {state.waves.map((wave) => (
          <Text key={`wave-${wave.id}`}>
            {fit(wave.id, 32)}
            {fit("wave", 8)}
            <Text color={colorOf(wave.status, 0)}>{fit(wave.status, 12)}</Text>
            {times(wave.started, wave.ended)}
          </Text>
        ))}
        {reviews.map(([key, agent]) => (
          <Button
            key={`review-${key}`}
            plain
            onPress={() => showAgent(key, agent)}
          >
            {fit(key, 32)}
            {fit("review", 8)}
            <Text>{fit(agent.live ? "running" : "done", 12)}</Text>
          </Button>
        ))}
        {state.stages.map((stage) => (
          <Text key={`stage-${stage.name}`}>
            {fit(stage.name, 32)}
            {fit("stage", 8)}
            <Text color={colorOf(stage.state, 0)}>{fit(stage.state, 12)}</Text>
            {times(stage.started, stage.ended)}
          </Text>
        ))}
        <Text>{" "}</Text>
        <Box key="gaps-head">
          <Text bold>{"Gaps  "}</Text>
          {countsOf($.ui.resolve(e), "gap-counts", counts)}
          {counts.accepted > 0 && <Text dimColor>{`  ${counts.accepted} accepted`}</Text>}
        </Box>
        {gapGroups(state.gaps).flatMap(({ severity, gaps }) => [
          <Text key={`gaps-${severity}`} color={hueOf(severity)}>{severity}</Text>,
          ...gaps.map((gap) => (
            <Text key={`gap-${gap.id}`} color={hueOf(severity)}>
              {fit(`- ${gap.id} · ${gap.unit || gap.stage} · ${gap.text}`, width)}
            </Text>
          )),
        ])}
        <Text>{" "}</Text>
        <Text dimColor>{fit(footer, width)}</Text>
        {state.partial && (
          <Text dimColor>
            {fit(
              `partial replay: the log is over 4 MiB, its last ${TAIL_BYTES} bytes read`,
              width,
            )}
          </Text>
        )}
        {problem}
      </Box>
    );
  });
};
