/**
 * One subagent of the plan as the pane shows it: the log's, its `live`
 * checked against $.agent.list() when the run is in this session.
 */
export type AgentRun = ReplayAgent;

/** A run as the pane shows it (T8): live, paused or stopped, ended, or not run. */
// Or `question`: waiting for the user's answer to a question (D10).
export type RunPhase = "live" | "paused" | "ended" | "not-run" | "question";

/** The plan the pane shows: a row's or a folder's plan, replayed with its log. */
export type PlanRun = {
  /** The row's folder, relative to its repo root (`docs/plans/<name>`). */
  folder: string;
  /** The row of docs/plans/index.json: the plan's status and times. */
  row: PlanIndexRow;
  /** The checkout that holds the folder: the base repo, or a member's. */
  repo: string;
  /** The index.json the state came from: the worktree, main or archived copy. */
  statePath: string;
  /** The log, `~` expanded; absent until the claim writes `run.log`. */
  logPath?: string;
  replay: Replay;
  /** Set at each refresh, from the statuses, the live agents and the log's last line. */
  phase: RunPhase;
};

/** The live plan, or the last one to be live, as the row above the prompt shows it. */
export type LiveChip = {
  /** One glyph for each unit: its color, or null while it is pending. */
  glyphs: (string | null)[];
  /** The plan's folder name. */
  folder: string;
  /** The folder name with its date dropped. */
  name: string;
  count: string;
  word: string;
  color: string;
  took: string;
  /** The folder's open gaps; the row shows the count when it is above 0. */
  gaps: number;
};

/** One block of the row above the prompt: its glyph, its text, and its colors as `#rrggbb`. */
export type Block = { glyph: string; text: string; fg: string; bg: string; bold: boolean };

/** The project and worktree blocks, as claude-status draws its `project` and `worktree` segments. */
export type Identity = {
  project: Block;
  /** Only in a folder under one that matches claude-status's `worktreePattern`. */
  worktree?: Block;
  /** The powerline glyphs: the cap before the first block, the separators after each. */
  cap: string;
  sep: string;
  sepThin: string;
  /** The color of `sepThin`, between two blocks of one background. */
  thinFg: string;
};

/** One opening of the pane, by /vwf:execute or /vwf-monitor. */
export type Run = {
  mode: string;
  cwd: string;
  startedAt: number;
  /** Set when the pane stops following: the closing message shows. */
  endedAt?: number;
  /** The folder name the opening named, until that plan has shown and gone. */
  named?: string;
  /** What the pane waits for: the named plan's claim, or an `all` run's next plan. */
  waiting?: "claim" | "next";
  waitStartedAt?: number;
  plan?: PlanRun;
  /** An opening by /vwf:execute next or all: the claim changes the pane to its plan. */
  isQueue?: boolean;
  /** The folders that read RUNNING before this run claimed: no claim of this run. */
  baseline?: string[];
  /** The plan list shows, over the plan if there is one. */
  isListOpen?: boolean;
  /** The plan list's rows, read while the list shows. */
  queue?: QueueRow[];
  /** The archived folder names, the latest first, read while the list shows. */
  archived?: string[];
  isArchivedOpen?: boolean;
  /** The graph of all plans, read while it is open or under a line. */
  graph?: Graph;
  /** The summary of each plan in `graph`, by its id. */
  summaries?: Record<string, PlanSummary>;
  isGraphOpen?: boolean;
  /** The graph was open before the details or the line: they have a button back. */
  hasGraphBefore?: boolean;
  /** The id of the plan whose summary shows under the graph. */
  openSummary?: string;
  /** The names of the other complete plans show. */
  isMoreOpen?: boolean;
  /** The one line that shows in place of the graph and the details. */
  line?: string;
  /** The unit whose details show on the timeline. */
  openUnit?: string;
  /** The gaps whose full text shows on the timeline. */
  openGaps?: string[];
  /** The message shown for 10 s before the pane closes. */
  message?: string;
  /** When the mod last read the plan files. */
  refreshedAt?: number;
  /** Why the last read failed, if it did. */
  problem?: string;
};

/**
 * A row of docs/plans/index.json. A time is an ISO-8601 UTC string,
 * "" when not set (or absent from an older row).
 */
export type PlanIndexRow = {
  id: string;
  folder: string;
  kind: string;
  title: string;
  status: string;
  started: string;
  ended: string;
  target_repo: string | null;
  /** The folder names of the plans it requires. */
  requires: string[];
  /** The open gaps of a landed plan; null until it lands. */
  gaps: RowGaps | null;
};

/** The categories of a gap, the highest first. */
export type GapSeverity = "critical" | "high" | "medium" | "small";

/** The `gaps` of a plan index row; a row with no categories has all in `medium`. */
export type RowGaps = Record<GapSeverity, number> & {
  /** The later plans that took the gaps. */
  moved_to: string[];
};

/** The open gaps of a plan for each category, and beside them the accepted ones. */
export type GapCounts = Record<GapSeverity, number> & { accepted: number };

/** The parent session of `/vwf:execute all`, in all.json. */
export type RunParent = {
  /** The full session id. */
  session: string;
  /** What opens the session: a short id with the host cli, else the app's local id. */
  ref: string;
  name: string;
  host: string;
};

/** The session of one plan, in all.json. */
export type RunSession = RunParent & {
  /** The plan's folder name. `session` is "" until the session said HELLO. */
  plan: string;
  /** starting, waiting, running, question, landed, failed or stopped. */
  state: string;
  detail: string;
  started: string;
  ended: string;
};

/** What the mod reads from all.json, the run file of `/vwf:execute all`. */
export type RunFile = {
  /** The main checkout of the base repo. */
  root: string;
  started: string;
  /** "" while the run goes on. */
  ended: string;
  parent: RunParent;
  sessions: RunSession[];
};

/** What this session is: the parent of the open run, the session of a plan, or neither. */
export type Role =
  | { kind: "parent" }
  /** `folder` is that of the plan's row. */
  | { kind: "plan"; folder: string }
  | { kind: "none" };

/** The state of a plan in the graph; `waits` is for its open parents. */
export type PlanState =
  | "done"
  | "needs-you"
  | "failed"
  | "paused"
  | "running"
  | "starting"
  | "ready"
  | "waits";

/** One plan of the graph: a box. */
export type GraphNode = {
  /** The folder name: what `requires` names. */
  id: string;
  /** The id with its date dropped. */
  name: string;
  folder: string;
  title: string;
  /** The member repo of the plan, if any. */
  member?: string;
  /** Absent for an archived folder with no row. */
  row?: PlanIndexRow;
  /** The row reads COMPLETE, or the folder is archived. */
  isComplete: boolean;
  /** The ids of all its parents, in the order of `requires`. */
  parents: string[];
  /** Those that did not land: what the plan waits for. */
  openParents: string[];
  /** A loop or an unknown parent: the text to show in red. */
  problem?: string;
  /** The column, from 0. */
  column: number;
  /** The index in the column's slots. */
  place: number;
};

/** One place of a column: a plan, or an empty place where lines of `from` pass. */
export type GraphSlot =
  | { kind: "plan"; id: string }
  | { kind: "lane"; from: string; to: string[] };

/** A line from a parent, `from`, to a plan in a later column, `to`. */
export type GraphEdge = {
  from: string;
  to: string;
  /**
   * The place of the line in each column, from the parent's column to the
   * plan's: the first and the last are the two boxes, the others are lanes.
   */
  places: number[];
};

/** The graph of the plans, laid out in columns. */
export type Graph = {
  columns: GraphSlot[][];
  /** By column, then by place. */
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** The ids of the complete plans that are not in the columns, the latest first. */
  more: string[];
};

/** What the graph shows of one plan: its box, and the summary under the graph. */
export type PlanSummary = {
  id: string;
  title: string;
  state: PlanState;
  /** The detail of the folder's status, or of the plan's entry in all.json. */
  detail: string;
  /** The wave that runs, of all waves. */
  wave?: { at: number; of: number };
  /** The units finished, of all units. */
  units?: { done: number; of: number };
  started: string;
  ended: string;
  gaps: GapCounts;
  /** The session that runs or ran the plan. */
  session?: PlanSession;
};

/** The session of a plan. */
export type PlanSession = {
  /** The full id; "" when it is not known. */
  id: string;
  /** Its entry in all.json; absent for a plan that a user started by hand. */
  entry?: RunSession;
};

/** One row of the plan list. */
export type QueueRow = {
  folder: string;
  title: string;
  kind: string;
  status: string;
  started: string;
  ended: string;
  group: "running" | "ready" | "waiting" | "complete";
  /** The place in the pick order, on a ready row. */
  number?: number;
  /** The required plans that did not land. */
  waitsFor: string[];
  /** The units finished and all units, when the folder was read. */
  done?: number;
  total?: number;
};

/** One unit of a plan folder's index.json. */
export type PlanUnit = {
  id: string;
  title: string;
  wave: number;
  file: string;
  kind: string;
  status: string;
  commit: string;
  rounds: number;
  range?: { from: string; to: string };
  started: string;
  ended: string;
};

/** One entry of a plan folder's `waves` (`W1` … `W<n>`). */
export type PlanWave = {
  id: string;
  status: string;
  started: string;
  ended: string;
};

/** One entry of a plan folder's `stages`, by its key. */
export type PlanStage = {
  name: string;
  state: string;
  started: string;
  ended: string;
};

/** One entry of a plan folder's `gaps`. */
export type PlanGap = {
  id: string;
  unit: string;
  stage: string;
  text: string;
  state: string;
  /** `medium` for an entry with none. */
  severity: GapSeverity;
};

/** What the mod reads from a plan folder's index.json. */
export type PlanFolder = {
  title: string;
  state: string;
  /** The folder's `status.detail`. */
  detail: string;
  units: PlanUnit[];
  waves: PlanWave[];
  stages: PlanStage[];
  gaps: PlanGap[];
  run: { worktree?: string; log?: string };
};

/** One subagent, as the action log records it. */
export type ReplayAgent = {
  /** The child id: the agent's transcript. */
  id: string;
  type: string;
  name?: string;
  description: string;
  /** Its agent.start: orders the agents, and settles the live check. */
  startedAt?: number;
  /** An agent.start and no agent.end. */
  live: boolean;
};

/** A unit with what the log adds: its latest agent. */
export type ReplayUnit = PlanUnit & {
  agent?: ReplayAgent;
};

/** An open question of the action log: a `question` event with no `answer`. */
export type ReplayQuestion = {
  /** The plan-wide id, `Q<n>`. */
  id: string;
  /** Its owner: a unit (`U<n>`), a wave (`W<n>`) or a stage name. */
  unit: string;
  text: string;
  at?: number;
  /**
   * Asked in the run still going: after the last run.start, and no run.end
   * after it. False once a run.end follows: asked again at the resume (D41).
   */
  isWaiting: boolean;
};

/** One run.start of the action log. */
export type RunStart = { session: string; at?: number };

/** The state of a plan: its folder's index.json, replayed with its log. */
export type Replay = {
  title: string;
  state: string;
  detail: string;
  units: ReplayUnit[];
  waves: PlanWave[];
  stages: PlanStage[];
  /** The open entries of the folder's `gaps`. */
  gaps: PlanGap[];
  /** The accepted entries of the folder's `gaps`. */
  accepted: PlanGap[];
  /** The last run.start's session, else the last line's. */
  session?: string;
  /** Each run.start of the part of the log that was read, in its order. */
  starts: RunStart[];
  /** The wave-review agents, by name (`R2`, `R2-late`, `R-late`). */
  reviews: Record<string, ReplayAgent>;
  /** The ids of the agents with an agent.start and no agent.end. */
  live: string[];
  /** The ts of the log's last line, for the freshness check. */
  lastAt?: number;
  /** The log's last tool call: what the run does now, and since when. */
  lastTool?: { tool: string; summary: string; at?: number };
  /**
   * The open questions: each `question` event with no later `answer` event
   * of its id, in the order asked. Absent when there is none.
   */
  questions?: ReplayQuestion[];
  /** The log was read from a tail (over 4 MiB). */
  partial: boolean;
  /** No log line yet. */
  noData: boolean;
  /** Lines that did not parse. */
  skipped: number;
};

declare module "claude-code" {
  interface PluginState {
    vwf: {
      monitorRun: Run | null;
      monitorQuiet: boolean;
      monitorViewing: string | null;
      /** The live plan, whoever runs it, else the last one, until it is archived or a /clear. */
      monitorLive: LiveChip | null;
      /** The project and worktree blocks of the session's folder; null outside a git repository. */
      monitorIdentity: Identity | null;
    };
  }
}
