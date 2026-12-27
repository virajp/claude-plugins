import type {
  GapCounts,
  GapSeverity,
  Graph,
  GraphEdge,
  GraphNode,
  GraphSlot,
  PlanFolder,
  PlanGap,
  PlanIndexRow,
  PlanSession,
  PlanStage,
  PlanState,
  PlanUnit,
  PlanWave,
  Replay,
  ReplayAgent,
  ReplayQuestion,
  ReplayUnit,
  Role,
  RowGaps,
  RunCounts,
  RunFile,
  RunParent,
  RunPhase,
  RunSession,
  RunStart,
} from "../../types";

const FOLDER = /\b(\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]*)\b/;
const UNIT_ID = /\bU\d+\b/;
// C0/C1 control characters but the newline and the tab: no escape sequence
// from a plan file reaches the terminal.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g;

/** A folder's last path part. */
export const nameOf = (path: string) => path.replace(/\/+$/, "").split("/").pop() ?? "";

/** The plan folder that a text names, if any. */
export function folderIn(text: string): string | undefined {
  return text.match(FOLDER)?.[1];
}

// The ids /vwf:execute gives its agents: a unit (`U<n>`, a late loop
// `U<n>-late<k>`) and a wave review (`R<wave>`, `R<wave>-late`, `R-late`). A
// teammate carries the id as its name, and a name already taken may carry a
// `-<n>` suffix. A subagent has no name, so its description starts with the id.
const UNIT_NAME = /^(U\d+)(?:-late\d+)?(?:-\d+)?$/;
const REVIEW_NAME = /^(R\d+(?:-late)?|R-late)(?:-\d+)?$/;
const UNIT_START = /^(U\d+)(?:-late\d+)?\b/;
const REVIEW_START = /^(R\d+(?:-late)?|R-late)\b/;
const ROW_ID = /\bU\d+(?:-late\d+)?\b/g;
const PREFIX = "vwf:execute-";

/**
 * The wave review an agent's name, else the start of its description, says it
 * is (`R2`, `R2-late`, `R-late`).
 */
export function reviewName(
  name: string | undefined,
  description = "",
): string | undefined {
  return name?.match(REVIEW_NAME)?.[1] ?? description.match(REVIEW_START)?.[1];
}

// A review row's reviewers: their prompt names the row before the files of
// the units the row covers.
const REVIEWER = /(?:^|:)execute-(?:code|security)-reviewer$/;

/**
 * The unit that a dispatch is for: the agent's name; then, for a review-row
 * reviewer, the first row id of the plan in the text before a unit file's
 * name; for any other agent, a unit file's name before a row id.
 */
function unitOf(
  text: string,
  units: { id: string; file: string }[],
  name?: string,
  type?: string,
): string | undefined {
  const named = name?.match(UNIT_NAME)?.[1];
  if (named && (units.length === 0 || units.some((unit) => unit.id === named))) {
    return named;
  }
  const byRow = () => {
    for (const match of text.matchAll(ROW_ID)) {
      const id = match[0].match(UNIT_ID)?.[0];
      if (units.some((unit) => unit.id === id)) {
        return id;
      }
    }

    return undefined;
  };
  const byFile = () => units.find((unit) => unit.file !== "" && text.includes(unit.file))?.id;

  return type !== undefined && REVIEWER.test(type)
    ? byRow() ?? byFile()
    : byFile() ?? byRow();
}

// bootstrap's `.config/bootstrap/repo.toml`: the pane reads its
// `[members.<name>]` and `[home]` tables only, and writes nothing.
const TOML_HEADER = /^\s*\[\s*([^[\]]+?)\s*\]\s*(?:#.*)?$/;
const TOML_KEY = /^\s*("[^"]*"|'[^']*'|[A-Za-z0-9_-]+)\s*=\s*(.*)$/;

/** A TOML key or header part, its quotes dropped. */
function unquote(part: string): string {
  const one = part.trim();

  return /^(["']).*\1$/.test(one) ? one.slice(1, -1) : one;
}

/** A TOML string value, else undefined. */
function tomlString(raw: string): string | undefined {
  const text = raw.trim();
  const basic = text.match(/^"((?:[^"\\]|\\.)*)"/);
  if (basic) {
    return basic[1].replace(/\\(["\\])/g, "$1");
  }

  return text.match(/^'([^']*)'/)?.[1];
}

/** The string keys of each standard table of a TOML text, by header parts. */
function tomlTables(toml: string): { path: string[]; keys: Map<string, string> }[] {
  const tables: { path: string[]; keys: Map<string, string> }[] = [];
  let current: Map<string, string> | undefined;
  for (const line of toml.split("\n")) {
    const header = line.match(TOML_HEADER);
    if (header && !/^\s*\[\[/.test(line)) {
      current = new Map();
      tables.push({
        path: (header[1].match(/"[^"]*"|'[^']*'|[^.]+/g) ?? []).map(unquote),
        keys: current,
      });
      continue;
    }
    const pair = line.match(TOML_KEY);
    const text = pair ? tomlString(pair[2]) : undefined;
    if (current && pair && text !== undefined) {
      current.set(unquote(pair[1]), text);
    }
  }

  return tables;
}

/**
 * The `folder` of each `[members.<name>]` of a `repo.toml`, `<name>` by
 * default. A `folder` member is part of the base repo's tree, so it is left
 * out: its plans are the base repo's.
 */
export function memberPaths(toml: string): string[] {
  return tomlTables(toml)
    .filter(({ path, keys }) => path.length === 2 && path[0] === "members" && keys.get("type") !== "folder")
    .map(({ path, keys }) => keys.get("folder") || path[1]);
}

/** The `folder` of the `[home]` of a `repo.toml`: set only in a member. */
export function homeOf(toml: string): string | undefined {
  const home = tomlTables(toml).find(({ path }) => path.length === 1 && path[0] === "home");
  const folder = home?.keys.get("folder");

  return folder === undefined || folder === "" ? undefined : folder;
}

/** `rel` resolved against the directory `base`, `.` and `..` folded. */
export function joinPath(base: string, rel: string): string {
  const parts: string[] = [];
  for (
    const part of (rel.startsWith("/") ? rel : `${base}/${rel}`).split("/")
  ) {
    if (part === "..") {
      parts.pop();
    } else if (part !== "" && part !== ".") {
      parts.push(part);
    }
  }

  return "/" + parts.join("/");
}

/** What `resolveBase` reads with: a file's text, a git command's stdout. */
export type BaseIo = {
  read: (path: string) => Promise<string | undefined>;
  git: (cwd: string, args: string[]) => Promise<string | undefined>;
};

/** One absolute path from a git command's stdout, else undefined. */
function onePath(out: string | undefined): string | undefined {
  const line = out?.trim();

  return line && !line.includes("\n") && line.startsWith("/")
    ? line
    : undefined;
}

/**
 * The base repo of a checkout: a member's `[home]` folder in its
 * `.config/bootstrap/repo.toml`, else `.config/vwf.yaml` here, else a linked
 * worktree's main checkout, tried again from there. A repo with no `[home]`,
 * or no `repo.toml`, acts as a base; a folder member is its git top level's.
 */
export async function resolveBase(
  cwd: string,
  io: BaseIo,
): Promise<string | undefined> {
  let dir = cwd;
  for (let hop = 0; hop < 3; hop++) {
    const root = onePath(await io.git(dir, ["rev-parse", "--show-toplevel"]))
      ?? dir;
    const repo = await io.read(`${root}/.config/bootstrap/repo.toml`);
    const home = repo === undefined ? undefined : homeOf(repo);
    if (home !== undefined) {
      const base = joinPath(root, home);
      if ((await io.read(`${base}/.config/vwf.yaml`)) !== undefined) {
        return base;
      }
    } else if ((await io.read(`${root}/.config/vwf.yaml`)) !== undefined) {
      return root;
    }
    const common = onePath(
      await io.git(root, [
        "rev-parse",
        "--path-format=absolute",
        "--git-common-dir",
      ]),
    );
    const main = common?.endsWith("/.git") ? common.slice(0, -5) : undefined;
    if (!main || main === root) {
      return undefined;
    }
    dir = main;
  }

  return undefined;
}

// The JSON plan format and the action log.

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A string field, control characters stripped; "" when absent. Also for each other text that is drawn. */
export function str(value: unknown): string {
  return typeof value === "string" ? value.replace(CONTROL, "") : "";
}

function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/** A time string as epoch ms; undefined when "" or not a time. */
export function time(value: unknown): number | undefined {
  const ms = typeof value === "string" && value !== ""
    ? Date.parse(value)
    : NaN;

  return Number.isNaN(ms) ? undefined : ms;
}

/** How long a RUNNING plan with no live agent stays live after its last log line. */
export const FRESH_MS = 10 * 60 * 1000;

/**
 * Whether a plan's run is live, paused, ended or not run (T8): the folder
 * BLOCKED, COMPLETE or ARCHIVED, or the row COMPLETE, ends it; a row that
 * reads APPROVED or DRAFT did not run; else it is live while an agent is live
 * or the log's last line (none yet: the row's start) is under FRESH_MS old,
 * and paused or stopped otherwise. A question the run still going asked and
 * nobody answered makes it `question` (D10, D41), however old the last line.
 */
export function phaseOf(facts: {
  state: string;
  rowStatus: string;
  hasLiveAgent: boolean;
  isAsking?: boolean;
  lastAt?: number;
  rowStarted?: number;
  now: number;
}): RunPhase {
  if (
    facts.state === "BLOCKED"
    || facts.state === "COMPLETE"
    || facts.state === "ARCHIVED"
    || facts.rowStatus === "COMPLETE"
  ) {
    return "ended";
  }
  if (facts.rowStatus === "APPROVED" || facts.rowStatus === "DRAFT") {
    return "not-run";
  }
  if (facts.isAsking === true) {
    return "question";
  }
  const last = facts.lastAt ?? facts.rowStarted;

  return facts.hasLiveAgent
      || (last !== undefined && facts.now - last < FRESH_MS)
    ? "live"
    : "paused";
}

function parse(text: string): { value?: unknown; problem?: string } {
  try {
    return { value: JSON.parse(text) };
  } catch (error) {
    // The message may quote the bad input, control characters and all.
    return {
      problem: str(error instanceof Error ? error.message : String(error)),
    };
  }
}

/**
 * The unit an agent is for, from the type and the name of its Agent
 * `tool.start` summary: a unit name (`U<n>`, `U<n>-late<k>`, a `-<n>`
 * suffix) first; then a description that starts with a unit id; then, for a
 * `vwf:execute-*` agent, today's rules over `text` (the summary's
 * description) — a review-row reviewer by the row id, any other by a unit
 * file's name.
 */
export function unitForAgent(
  type: string,
  name: string | undefined,
  units: { id: string; file: string }[],
  text = "",
): string | undefined {
  const named = name?.match(UNIT_NAME)?.[1];
  if (named && units.some((unit) => unit.id === named)) {
    return named;
  }
  const started = text.match(UNIT_START)?.[1];
  if (started && units.some((unit) => unit.id === started)) {
    return started;
  }
  if (!type.startsWith(PREFIX)) {
    return undefined;
  }

  return unitOf(text, units, undefined, type);
}

/** The categories of a gap, the highest first. */
export const SEVERITIES: GapSeverity[] = ["critical", "high", "medium", "small"];

/** A row's `gaps`; one with an `open` and no categories has all in `medium`. */
function rowGaps(value: unknown): RowGaps | null {
  if (!isObject(value)) {
    return null;
  }
  const isOld = !SEVERITIES.some((one) => typeof value[one] === "number");

  return {
    critical: num(value["critical"]),
    high: num(value["high"]),
    medium: num(value[isOld ? "open" : "medium"]),
    small: num(value["small"]),
    moved_to: (Array.isArray(value["moved_to"]) ? value["moved_to"] : [])
      .map(str)
      .filter((one) => one !== ""),
  };
}

/** Every row of a docs/plans/index.json text. */
export function indexRows(
  text: string,
): { rows: PlanIndexRow[]; problem?: string } {
  const { value, problem } = parse(text);
  if (problem !== undefined) {
    return { rows: [], problem: `docs/plans/index.json: ${problem}` };
  }
  const plans = isObject(value) && Array.isArray(value["plans"])
    ? value["plans"]
    : undefined;
  if (plans === undefined) {
    return { rows: [], problem: "docs/plans/index.json: no plans list" };
  }
  const rows = plans
    .filter(isObject)
    .map((row) => ({
      id: str(row["id"]),
      folder: str(row["folder"]),
      kind: str(row["kind"]),
      title: str(row["title"]),
      status: str(row["status"]),
      started: str(row["started"]),
      ended: str(row["ended"]),
      target_repo: typeof row["target_repo"] === "string"
        ? str(row["target_repo"])
        : null,
      requires: (Array.isArray(row["requires"]) ? row["requires"] : [])
        .map((one) => nameOf(str(one)))
        .filter((one) => one !== ""),
      gaps: rowGaps(row["gaps"]),
    }))
    .filter((row) => row.folder !== "");

  return { rows };
}

/** The RUNNING rows of a docs/plans/index.json text. */
export function runningRows(
  text: string,
): { rows: PlanIndexRow[]; problem?: string } {
  const { rows, problem } = indexRows(text);

  return {
    rows: rows.filter((row) => row.status === "RUNNING"),
    ...(problem === undefined ? {} : { problem }),
  };
}

/**
 * The row of a plan the index does not hold: status from the folder, started
 * from the earliest start of its units and waves, ended from the latest end.
 */
export function rowFromFolder(
  folder: string,
  plan: PlanFolder,
): PlanIndexRow {
  const dated = [...plan.units, ...plan.waves];
  const starts = dated
    .map((one) => one.started)
    .filter((one) => time(one) !== undefined)
    .sort((a, b) => (time(a) ?? 0) - (time(b) ?? 0));
  const ends = dated
    .map((one) => one.ended)
    .filter((one) => time(one) !== undefined)
    .sort((a, b) => (time(a) ?? 0) - (time(b) ?? 0));

  return {
    id: nameOf(folder),
    folder,
    kind: "",
    title: plan.title,
    status: plan.state,
    started: starts[0] ?? "",
    ended: ends[ends.length - 1] ?? "",
    target_repo: null,
    requires: [],
    gaps: null,
  };
}

/** What the pane shows of a plan folder's index.json text. */
export function readFolder(
  text: string,
): { folder?: PlanFolder; problem?: string } {
  const { value, problem } = parse(text);
  if (problem !== undefined || !isObject(value)) {
    return { problem: `index.json: ${problem ?? "not an object"}` };
  }
  const status = isObject(value["status"]) ? value["status"] : {};
  const run = isObject(value["run"]) ? value["run"] : {};
  const units: PlanUnit[] = (Array.isArray(value["units"]) ? value["units"] : [])
    .filter(isObject)
    .map((unit) => {
      const out: PlanUnit = {
        id: str(unit["id"]),
        title: str(unit["title"]),
        wave: num(unit["wave"]),
        file: str(unit["file"]),
        kind: str(unit["kind"]),
        status: str(unit["status"]) || "pending",
        commit: str(unit["commit"]),
        rounds: num(unit["rounds"]),
        started: str(unit["started"]),
        ended: str(unit["ended"]),
      };
      const range = unit["range"];
      if (isObject(range)) {
        out.range = { from: str(range["from"]), to: str(range["to"]) };
      }

      return out;
    });
  const gaps: PlanGap[] = (Array.isArray(value["gaps"]) ? value["gaps"] : [])
    .filter(isObject)
    .map((gap) => ({
      id: str(gap["id"]),
      unit: str(gap["unit"]),
      stage: str(gap["stage"]),
      text: str(gap["text"]),
      state: str(gap["state"]),
      severity: SEVERITIES.find((one) => one === gap["severity"]) ?? "medium",
    }));
  const waves: PlanWave[] = (Array.isArray(value["waves"]) ? value["waves"] : [])
    .filter(isObject)
    .map((wave) => ({
      id: str(wave["id"]),
      status: str(wave["status"]) || "pending",
      started: str(wave["started"]),
      ended: str(wave["ended"]),
    }));
  const stages: PlanStage[] = Object
    .entries(isObject(value["stages"]) ? value["stages"] : {})
    .filter((entry): entry is [string, Json] => isObject(entry[1]))
    .map(([name, stage]) => ({
      name: str(name),
      state: str(stage["state"]) || "pending",
      started: str(stage["started"]),
      ended: str(stage["ended"]),
    }));
  const folder: PlanFolder = {
    title: str(value["title"]),
    state: str(status["state"]),
    detail: str(status["detail"]),
    units,
    waves,
    stages,
    gaps,
    endsAllRun: isObject(value["consent"]) && value["consent"]["end_all_run"] === true,
    run: {},
  };
  if (str(run["worktree"]) !== "") {
    folder.run.worktree = str(run["worktree"]);
  }
  if (str(run["log"]) !== "") {
    folder.run.log = str(run["log"]);
  }

  return { folder };
}

/** A leading `~/` becomes `home + "/"`. */
export function expandHome(path: string, home: string): string {
  return path.startsWith("~/") ? `${home}/${path.slice(2)}` : path;
}

/**
 * An Agent `tool.start` summary split at its first two ` :: `: three parts
 * give type, name and description, two give type and description.
 */
function splitSummary(
  summary: string,
): { type: string; name?: string; description: string } {
  const parts = summary.replace(/ \[bg\]$/, "").split(" :: ");
  if (parts.length >= 3) {
    return {
      type: parts[0] ?? "",
      name: parts[1],
      description: parts.slice(2).join(" :: "),
    };
  }

  return { type: parts[0] ?? "", description: parts[1] ?? "" };
}

/**
 * The plan's state: `folder` (the worktree copy of its index.json, else the
 * main or archived copy) gives the status, the units, waves and stages with
 * their times, and the open gaps; the log lines add each unit's agents, the
 * wave-review agents, the live agents, the session for the pick and the ts of
 * the last line, and the open questions: each `question` event with no later
 * `answer` of its id. `plan.snapshot`, `row` and `gap` events are no source of
 * state.
 */
export function replay(
  lines: string[],
  folder: PlanFolder,
  options: { partial?: boolean } = {},
): Replay {
  let skipped = 0;
  let lastSession: string | undefined;
  const starts: RunStart[] = [];
  let lastAt: number | undefined;
  let lastTool: Replay["lastTool"];
  // The Agent calls, by tool_use_id; the agents, by id.
  const calls = new Map<
    string,
    {
      type: string;
      name?: string;
      description: string;
      at?: number;
      child?: string;
    }
  >();
  const pending: string[] = [];
  const agents = new Map<
    string,
    { call?: string; startedAt?: number; started: boolean; ended: boolean }
  >();
  const agentOf = (id: string) => {
    let agent = agents.get(id);
    if (agent === undefined) {
      agent = { started: false, ended: false };
      agents.set(id, agent);
    }

    return agent;
  };
  let count = 0;
  // The open questions by id, and where the last run.start and run.end fall.
  const asked = new Map<string, { unit: string; text: string; at?: number; index: number }>();
  let lastStart = -1;
  let lastEnd = -1;

  for (const raw of lines) {
    if (raw.trim() === "") {
      continue;
    }
    let e: unknown;
    try {
      e = JSON.parse(raw);
    } catch {
      skipped++;
      continue;
    }
    if (!isObject(e)) {
      skipped++;
      continue;
    }
    count++;
    const ts = time(e["ts"]);
    if (ts !== undefined) {
      lastAt = ts;
    }
    const session = str(e["session"]);
    if (session !== "") {
      lastSession = session;
    }
    switch (str(e["event"])) {
      case "run.start":
        starts.push({ session, ...(ts === undefined ? {} : { at: ts }) });
        lastStart = count;
        break;
      case "run.end":
        lastEnd = count;
        break;
      case "question": {
        const id = str(e["id"]);
        if (id !== "") {
          // A question asked again under its id moves to its latest asking.
          asked.delete(id);
          asked.set(id, {
            unit: str(e["unit"]),
            text: str(e["text"]),
            index: count,
            ...(ts === undefined ? {} : { at: ts }),
          });
        }
        break;
      }
      case "answer":
        asked.delete(str(e["id"]));
        break;
      case "tool.start": {
        const tool = str(e["tool"]);
        const id = str(e["tool_use_id"]);
        if (tool !== "") {
          lastTool = { tool, summary: str(e["summary"]) };
          if (ts !== undefined) {
            lastTool.at = ts;
          }
        }
        if ((tool === "Agent" || tool === "Task") && id !== "") {
          calls.set(id, { ...splitSummary(str(e["summary"])), at: ts });
          pending.push(id);
        }
        break;
      }
      case "tool.end": {
        const id = str(e["tool_use_id"]);
        const child = str(e["child"]);
        const call = calls.get(id);
        if (call !== undefined && child !== "") {
          // The child the hook recorded wins over a guess at agent.start.
          for (const [other, agent] of agents) {
            if (agent.call === id && other !== child) {
              agent.call = undefined;
            }
          }
          call.child = child;
          agentOf(child).call = id;
        }
        const index = pending.indexOf(id);
        if (index >= 0) {
          pending.splice(index, 1);
        }
        break;
      }
      case "agent.start": {
        const id = str(e["agent"]);
        if (id === "") {
          break;
        }
        const agent = agentOf(id);
        agent.started = true;
        // A message wakes an idle teammate: the same agent starts again.
        agent.ended = false;
        agent.startedAt ??= ts;
        // A foreground Agent call ends after its agent: tie the agent to the
        // oldest open call of its type until tool.end names the child.
        if (agent.call === undefined) {
          const type = str(e["agent_type"]);
          const index = pending.findIndex((call) => {
            const one = calls.get(call);

            return one !== undefined
              && one.child === undefined
              && ![...agents.values()].some((a) => a.call === call)
              && (one.type === type || one.type === "");
          });
          if (index >= 0) {
            agent.call = pending[index];
          }
        }
        break;
      }
      case "agent.end": {
        const id = str(e["agent"]);
        if (id !== "") {
          agentOf(id).ended = true;
        }
        break;
      }
      default:
        break;
    }
  }

  const session = starts[starts.length - 1]?.session ?? lastSession;

  // Each agent with its call, oldest first.
  const tied: {
    agent: ReplayAgent;
    unit?: string;
    review?: string;
    order: number;
  }[] = [];
  for (const [id, agent] of agents) {
    const call = agent.call === undefined ? undefined : calls.get(agent.call);
    if (call === undefined) {
      continue;
    }
    const one: ReplayAgent = {
      id,
      type: call.type,
      description: call.description,
      live: agent.started && !agent.ended,
    };
    if (call.name !== undefined) {
      one.name = call.name;
    }
    if (agent.startedAt !== undefined) {
      one.startedAt = agent.startedAt;
    }
    const review = reviewName(call.name, call.description);
    tied.push({
      agent: one,
      review,
      order: agent.startedAt ?? call.at ?? 0,
      unit: review === undefined
        ? unitForAgent(call.type, call.name, folder.units, call.description)
        : undefined,
    });
  }
  tied.sort((a, b) => a.order - b.order);

  const reviews: Record<string, ReplayAgent> = {};
  for (const one of tied) {
    if (one.review !== undefined) {
      reviews[one.review] = one.agent;
    }
  }

  const units: ReplayUnit[] = folder.units.map((unit) => {
    const mine = tied.filter((one) => one.unit === unit.id).map((one) => one.agent);
    const out: ReplayUnit = { ...unit };
    const latest = mine[mine.length - 1];
    if (latest !== undefined) {
      out.agent = latest;
    }

    return out;
  });

  const state: Replay = {
    title: folder.title,
    state: folder.state,
    detail: folder.detail,
    units,
    waves: folder.waves,
    stages: folder.stages,
    gaps: folder.gaps.filter((gap) => gap.state === "open"),
    accepted: folder.gaps.filter((gap) => gap.state === "accepted"),
    starts,
    reviews,
    live: [...agents]
      .filter(([, agent]) => agent.started && !agent.ended)
      .map(([id]) => id),
    partial: options.partial === true,
    noData: count === 0,
    skipped,
  };
  if (session !== undefined) {
    state.session = session;
  }
  if (lastAt !== undefined) {
    state.lastAt = lastAt;
  }
  if (lastStart >= 0 && lastEnd > lastStart) {
    state.isOver = true;
  }
  if (lastTool !== undefined) {
    state.lastTool = lastTool;
  }
  if (asked.size > 0) {
    // Waiting: asked after the last run.start, with no run.end after it.
    state.questions = [...asked].map(([id, one]): ReplayQuestion => ({
      id,
      unit: one.unit,
      text: one.text,
      ...(one.at === undefined ? {} : { at: one.at }),
      isWaiting: one.index > lastStart && lastEnd < one.index,
    }));
  }

  return state;
}

// By the lines and the folder that each one was made from.
const replays = new WeakMap<string[], WeakMap<PlanFolder, Replay>>();

/** The replay of a log, made again only when the log or the folder was read again. */
export function replayOf(log: { lines: string[]; partial: boolean }, folder: PlanFolder): Replay {
  const byFolder = replays.get(log.lines) ?? new WeakMap<PlanFolder, Replay>();
  replays.set(log.lines, byFolder);
  const made = byFolder.get(folder) ?? replay(log.lines, folder, { partial: log.partial });
  byFolder.set(folder, made);

  return made;
}

/**
 * The gaps of a plan for each category: from the `gaps` of its folder (the
 * open and the accepted ones are enough), else from its row. A row whose gaps
 * moved to a later plan holds over the folder.
 */
export function gapCounts(row: { gaps: RowGaps | null } | undefined, gaps?: PlanGap[]): GapCounts {
  const held = row?.gaps ?? undefined;
  const isRow = gaps === undefined || (held !== undefined && held.moved_to.length > 0);
  const count = (one: GapSeverity) =>
    isRow
      ? held?.[one] ?? 0
      : gaps.filter((gap) => gap.state === "open" && gap.severity === one).length;

  return {
    critical: count("critical"),
    high: count("high"),
    medium: count("medium"),
    small: count("small"),
    accepted: (gaps ?? []).filter((gap) => gap.state === "accepted").length,
  };
}

// all.json, the run file of `/vwf:execute all`, and the sessions.

/**
 * The run of an all.json text. `root` is the main checkout of the base repo,
 * also when the session is in a worktree. A text that is no run file, or that
 * is of another root, reads as a missing file; only an unknown format gives a
 * problem.
 */
export function readRunFile(text: string, root: string): { run?: RunFile; problem?: string } {
  const { value } = parse(text);
  if (!isObject(value)) {
    return {};
  }
  const own = str(value["root"]);
  const bare = (path: string) => path.replace(/\/+$/, "");
  if (own !== "" && bare(own) !== bare(root)) {
    return {};
  }
  if (value["format"] !== 1) {
    const format = value["format"];
    const shown = typeof format === "number" || typeof format === "string" ? ` ${str(String(format))}` : "";

    return { problem: `all.json: unknown format${shown}` };
  }
  if (own === "" || !isObject(value["parent"]) || !Array.isArray(value["sessions"])) {
    return {};
  }
  const who = (one: Json): RunParent => ({
    session: str(one["session"]),
    ref: str(one["ref"]),
    name: str(one["name"]),
    host: str(one["host"]),
  });

  return {
    run: {
      root: own,
      started: str(value["started"]),
      ended: str(value["ended"]),
      parent: who(value["parent"]),
      sessions: value["sessions"]
        .filter(isObject)
        .map((one): RunSession => ({
          ...who(one),
          plan: nameOf(str(one["plan"])),
          state: str(one["state"]),
          detail: str(one["detail"]),
          started: str(one["started"]),
          ended: str(one["ended"]),
        }))
        .filter((one) => one.plan !== ""),
    },
  };
}

const ARCHIVED = "docs/plans/archived/";

/**
 * What the session is (D1). `plans` has, for each row that reads RUNNING or
 * COMPLETE, the starts of its log; the caller can leave the other rows in.
 */
export function roleOf(
  session: string | undefined,
  run: RunFile | undefined,
  plans: { folder: string; status: string; starts: RunStart[] }[],
): Role {
  if (session === undefined || session === "") {
    return { kind: "none" };
  }
  if (run !== undefined && run.ended === "" && run.parent.session === session) {
    return { kind: "parent" };
  }
  const mine = plans
    .filter((plan) =>
      plan.status === "RUNNING"
      || (plan.status === "COMPLETE" && !plan.folder.startsWith(ARCHIVED))
    )
    .map((plan) => ({ folder: plan.folder, start: plan.starts[plan.starts.length - 1] }))
    .filter((plan) => plan.start?.session === session)
    .sort((a, b) => (b.start?.at ?? 0) - (a.start?.at ?? 0))[0];

  return mine === undefined ? { kind: "none" } : { kind: "plan", folder: mine.folder };
}

/** The starts of a plan after its entry in all.json. */
const startsAfter = (entry: RunSession, starts: RunStart[]) => {
  const from = time(entry.started) ?? 0;

  return starts.filter((one) => (one.at ?? 0) > from);
};

/**
 * The entry of a plan in all.json, unless another session started the plan
 * after it. Before its HELLO an entry has no session id, and its ref tells: a
 * refused start has none, so each start is of another session; that of a
 * terminal starts the id; that of the desktop does not show in the log, so
 * only a second session is known to be another one.
 */
export function entryOf(run: RunFile | undefined, id: string, starts: RunStart[]): RunSession | undefined {
  const entry = run?.sessions.find((one) => one.plan === id);
  if (entry === undefined) {
    return undefined;
  }
  const later = startsAfter(entry, starts).map((one) => one.session);
  const isOwn = (session: string) => {
    if (entry.session !== "") {
      return session === entry.session;
    }
    if (entry.ref === "") {
      return false;
    }

    return entry.host === "cli" ? session.startsWith(entry.ref) : session === later[0];
  };

  return later.every(isOwn) ? entry : undefined;
}

/**
 * The session of a plan: that of its entry in all.json, else that of the last
 * run.start. Undefined when nothing names one. The id is empty for an entry
 * whose session did not start the plan yet; its name then finds the session.
 */
export function planSession(
  run: RunFile | undefined,
  id: string,
  starts: RunStart[],
): PlanSession | undefined {
  const entry = entryOf(run, id, starts);
  const lastOf = (some: RunStart[]) => some[some.length - 1]?.session ?? "";
  // An entry with neither is a refused start: it has no session.
  if (entry !== undefined && (entry.session !== "" || entry.ref !== "")) {
    return { id: entry.session || lastOf(startsAfter(entry, starts)), entry };
  }
  const last = lastOf(starts);

  return last === "" ? undefined : { id: last };
}

/**
 * The pids that the text of `claude agents --json --all` gives for a session,
 * by its name when its id is not known: it is live when one of these processes
 * exists. Undefined when the text is no list, which is no proof of an end.
 */
export function sessionOf(
  text: string,
  who: { session: string; name?: string },
): { pids: number[] } | undefined {
  const { value } = parse(text);
  if (!Array.isArray(value)) {
    return undefined;
  }
  const isMine = (row: Json) =>
    who.session !== ""
      ? row["sessionId"] === who.session
      : who.name !== undefined && who.name !== "" && row["name"] === who.name;

  return {
    pids: value
      .filter(isObject)
      .filter(isMine)
      .map((row) => num(row["pid"]))
      .filter((pid) => Number.isInteger(pid) && pid > 0),
  };
}

/**
 * The state of a plan in the graph: the first that fits (D6). `phase` is that
 * of phaseOf, `isAsking` says that a question of the log waits now, and
 * `folderState` is the state of the folder's index.json.
 */
export function stateOf(
  node: Pick<GraphNode, "id" | "isComplete" | "row" | "openParents">,
  facts: {
    run?: RunFile;
    starts?: RunStart[];
    folderState?: string;
    phase?: RunPhase;
    isAsking?: boolean;
  } = {},
): PlanState {
  const said = facts.run?.ended === ""
    ? entryOf(facts.run, node.id, facts.starts ?? [])?.state
    : undefined;
  const isRunning = node.row?.status === "RUNNING";
  if (node.isComplete) {
    return "done";
  }
  if (said === "question" || facts.isAsking === true) {
    return "needs-you";
  }
  if (said === "failed" || facts.folderState === "BLOCKED") {
    return "failed";
  }
  if ((isRunning && said === "stopped") || facts.phase === "paused") {
    return "paused";
  }
  if (isRunning || said === "running") {
    return "running";
  }
  if (said === "starting") {
    return "starting";
  }

  return node.openParents.length === 0 ? "ready" : "waits";
}

/**
 * The plans of the run (D2): those in all.json, and those that `all` can start
 * later: the row reads APPROVED, and each open ancestor is a plan of the run
 * and not failed. `complete` has the ids of the complete plans. With
 * `isClosed`, after a plan that ends the run, only those in all.json count.
 */
export function runPlans(
  rows: PlanIndexRow[],
  run: RunFile,
  options: { complete: Set<string>; failed: Set<string>; isClosed: boolean },
): string[] {
  const inFile = new Set(run.sessions.map((one) => one.plan));
  // What a later plan can wait for: a loop or an unknown parent never gets in.
  const good = new Set(options.complete);
  const open = rows
    .map((row) => ({ id: nameOf(row.folder), row }))
    .filter(({ id, row }) =>
      !good.has(id) && !options.failed.has(id) && (inFile.has(id) || (!options.isClosed && row.status === "APPROVED"))
    );
  for (let size = -1; size !== good.size;) {
    size = good.size;
    open.filter(({ row }) => row.requires.every((one) => good.has(one))).forEach(({ id }) => good.add(id));
  }

  return [...new Set([...inFile, ...open.map(({ id }) => id).filter((id) => good.has(id))])];
}

/** The counts of the row of the parent (D2). */
export function runCounts(states: PlanState[]): RunCounts {
  const count = (...some: PlanState[]) => states.filter((one) => some.includes(one)).length;

  return {
    running: count("running", "paused", "starting"),
    waiting: count("waits", "ready"),
    done: count("done"),
    failed: count("failed"),
    needYou: count("needs-you"),
  };
}

const SHORT_ID = /^[0-9a-f]{8}$/;
const APP_ID = /^local_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * The text that opens the session of an entry: a command for a terminal, a
 * link for the app. Undefined for an id of another form: a text of the file
 * never gets into a command.
 */
export function openerOf(entry: RunSession): string | undefined {
  if (entry.host === "cli") {
    return SHORT_ID.test(entry.ref) ? `claude attach ${entry.ref}` : undefined;
  }

  return entry.host === "desktop" && APP_ID.test(entry.ref) ? `claude://claude.ai/epitaxy/${entry.ref}` : undefined;
}

const PLAN_PATH = /^docs\/plans\/(?:archived\/)?[A-Za-z0-9_][A-Za-z0-9._-]*$/;

/** The command that resumes a plan; undefined when its folder is no plain path. */
export const resumeOf = (folder: string) => PLAN_PATH.test(folder) ? `/vwf:execute ${folder}` : undefined;

/** What a session is called: its name, else the start of its id; "" for neither. */
export const callOf = (who: { session: string; name?: string }) => who.name || who.session.slice(0, 8);

/** The name and the id of a plan's session; with neither, what opens it. */
export const whoOf = ({ id, entry }: PlanSession): { session: string; name?: string } => {
  const name = entry?.name || (id === "" ? entry?.ref : undefined);

  return { session: id, ...(name ? { name } : {}) };
};

/** The one line in place of what runs in another session; `isTested` is false when nothing shows that it is live. */
export function sessionLine(
  what: string,
  who: { session: string; name?: string } | undefined,
  isTested = true,
): string {
  const name = who === undefined ? "" : callOf(who);

  return `${what} runs in ${name === "" ? "a session with no known name" : `the session ${name}`}${
    isTested ? "" : ", but the monitor could not test whether that session is live"
  }`;
}

// The graph of the plans.

/** A folder name with its date, and its time of day, dropped. */
export const shortName = (id: string) => id.replace(/^\d{4}-\d{2}-\d{2}-(?:\d{4}-)?(?=.)/, "");

/** The date starts the id, so this is by date, then by name. */
const byId = (a: { id: string }, b: { id: string }) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

/** The shortest loop that the parent closes, from `id`, each plan before its parent. */
function loopThrough(
  parentsOf: (id: string) => string[],
  id: string,
  parent: string,
): string[] | undefined {
  if (id === parent) {
    return [id];
  }
  const child = new Map<string, string>([[parent, id]]);
  // A Map keeps its order and goes on over what is added: a queue.
  for (const [at] of child) {
    for (const next of parentsOf(at)) {
      if (next === id) {
        const loop = [at];
        for (let one = child.get(at); one !== undefined; one = child.get(one)) {
          loop.unshift(one);
        }

        return loop;
      }
      if (!child.has(next)) {
        child.set(next, at);
      }
    }
  }

  return undefined;
}

/**
 * The graph of the plans (D6): each plan that is not complete, each plan of
 * `inRun` (folder names), and each complete parent of those. A plan is in the
 * column after the last of its parents. A plan with a loop or an unknown
 * parent, and each plan that waits for one, is in the column after all others.
 * A line that a longer path covers is left out, also when that path goes
 * through a plan that is not in the graph, and so is one inside a column.
 * `archived` has the folders of docs/plans/archived, of each repo.
 */
export function layout(
  rows: PlanIndexRow[],
  options: { archived?: { id: string; member?: string }[]; inRun?: string[] } = {},
): Graph {
  const archived = new Map((options.archived ?? []).map((one) => [
    str(one.id),
    one.member === undefined ? undefined : str(one.member),
  ]));
  const all = new Map<string, GraphNode>();
  for (const row of rows) {
    const id = nameOf(row.folder);
    if (!all.has(id)) {
      all.set(id, {
        id,
        name: shortName(id),
        folder: row.folder,
        title: row.title,
        ...(row.target_repo === null ? {} : { member: row.target_repo }),
        row,
        isComplete: row.status === "COMPLETE" || row.folder.startsWith(ARCHIVED) || archived.has(id),
        parents: [...new Set(row.requires)],
        openParents: [],
        column: 0,
        place: 0,
      });
    }
  }
  for (const [id, member] of archived) {
    if (id !== "" && !all.has(id)) {
      all.set(id, {
        id,
        name: shortName(id),
        folder: `${ARCHIVED}${id}`,
        title: "",
        ...(member === undefined ? {} : { member }),
        isComplete: true,
        parents: [],
        openParents: [],
        column: 0,
        place: 0,
      });
    }
  }

  // The open parents, the loops and the unknown parents, over all plans.
  const parentsOf = (id: string) => all.get(id)?.parents ?? [];
  for (const node of all.values()) {
    const problems = new Set<string>();
    let loop: string[] | undefined;
    for (const id of node.parents) {
      const parent = all.get(id);
      const through = parent === undefined ? undefined : loopThrough(parentsOf, node.id, id);
      loop ??= through;
      if (parent === undefined && !node.isComplete) {
        problems.add(`unknown parent: ${id}`);
      }
      // plan.mjs never takes a parent on a loop as landed.
      if (parent?.isComplete !== true || through !== undefined) {
        node.openParents.push(id);
      }
    }
    if (loop !== undefined) {
      problems.add(`loop: ${loop.join(", ")}`);
    }
    if (problems.size > 0) {
      node.problem = [...problems].join("; ");
    }
  }

  const inRun = new Set((options.inRun ?? []).map(nameOf));
  const shown = new Map<string, GraphNode>();
  for (const node of all.values()) {
    const isArchived = node.folder.startsWith(ARCHIVED) || archived.has(node.id);
    if (!node.isComplete || inRun.has(node.id) || !isArchived) {
      shown.set(node.id, node);
    }
  }
  // The parents of a complete plan outside the run say nothing any more.
  for (const node of [...shown.values()].filter((one) => !one.isComplete || inRun.has(one.id))) {
    for (const parent of node.parents.map((id) => all.get(id))) {
      if (parent !== undefined) {
        shown.set(parent.id, parent);
      }
    }
  }
  const nodes = [...shown.values()].sort(byId);
  const near = (node: GraphNode) =>
    node.parents.map((id) => shown.get(id)).filter((one): one is GraphNode => one !== undefined);

  // The plans of the last column: those with a problem, and all that follow.
  const late = new Set(nodes.filter((node) => node.problem !== undefined));
  for (let size = -1; size !== late.size;) {
    size = late.size;
    nodes.filter((node) => near(node).some((one) => late.has(one))).forEach((node) => late.add(node));
  }
  const depths = new Map<GraphNode, number>();
  const depth = (node: GraphNode): number => {
    const known = depths.get(node);
    if (known !== undefined) {
      return known;
    }
    const found = Math.max(-1, ...near(node).map(depth)) + 1;
    depths.set(node, found);

    return found;
  };
  const normal = nodes.filter((node) => !late.has(node));
  const last = Math.max(-1, ...normal.map(depth)) + 1;
  const columns: GraphSlot[][] = [];
  for (const node of nodes) {
    node.column = depths.get(node) ?? last;
    const slots = columns[node.column] ??= [];
    node.place = slots.length;
    slots.push({ kind: "plan", id: node.id });
  }
  nodes.sort((a, b) => a.column - b.column || a.place - b.place);

  // The lines. A parent inside the column has no line, so it covers none.
  const lines: { from: GraphNode; to: GraphNode }[] = [];
  for (const node of nodes) {
    const parents = near(node).filter((one) => one.column < node.column);
    const others = node.parents.filter((id) => (shown.get(id)?.column ?? -1) < node.column);
    for (const from of parents) {
      // Over all plans: the parents of `other` lead up to `from`.
      const isCovered = others.some((other) =>
        other !== from.id && loopThrough(parentsOf, from.id, other) !== undefined
      );
      if (!isCovered) {
        lines.push({ from, to: node });
      }
    }
  }

  // One lane for each parent in each column that its lines pass.
  const lanes = new Map<GraphNode, Map<number, number>>();
  for (const from of nodes) {
    const mine = lines.filter((line) => line.from === from).map((line) => line.to);
    const places = new Map([[from.column, from.place]]);
    for (let column = from.column + 1;; column++) {
      const to = mine.filter((one) => one.column > column).map((one) => one.id);
      if (to.length === 0) {
        break;
      }
      const slots = columns[column] ??= [];
      places.set(column, slots.length);
      slots.push({ kind: "lane", from: from.id, to });
    }
    lanes.set(from, places);
  }
  const edges = lines.map(({ from, to }): GraphEdge => {
    const places: number[] = [];
    for (let column = from.column; column < to.column; column++) {
      places.push(lanes.get(from)?.get(column) ?? 0);
    }

    return { from: from.id, to: to.id, places: [...places, to.place] };
  });

  return {
    columns,
    nodes,
    edges,
    more: [...all.values()]
      .filter((node) => node.isComplete && !shown.has(node.id))
      .sort(byId)
      .reverse()
      .map((node) => node.id),
  };
}
