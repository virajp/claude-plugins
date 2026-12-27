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

/** The plan of this session, as the row above the prompt shows it. */
export type LiveChip = {
  kind: "plan";
  /** One glyph for each unit: its color, or null while it is pending. */
  glyphs: (string | null)[];
  /** The plan's folder name. */
  folder: string;
  /** The folder name with its date dropped. */
  name: string;
  count: string;
  word: string;
  /** The plan is complete: Monitor opens Home. */
  isComplete?: boolean;
  color: string;
  took: string;
  /** The open gaps; the row leaves out a category with none. */
  gaps: GapCounts;
};

/** How many plans of the run are in each state; `running` has the paused and the starting ones too. */
export type RunCounts = {
  running: number;
  /** The ready ones too. */
  waiting: number;
  done: number;
  failed: number;
  needYou: number;
};

/** The run of `/vwf:execute all`, as the row above the prompt of its parent shows it. */
export type RunChip = RunCounts & { kind: "run" };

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
  /** The pane waits for the claim of the named plan, or of the one `next` picks. */
  waiting?: "claim";
  waitStartedAt?: number;
  plan?: PlanRun;
  /** An opening by /vwf:execute next: the claim changes the pane to its plan. */
  isQueue?: boolean;
  /**
   * When the last /vwf:execute next came that opened the pane or claimed another
   * plan, through each later view and /vwf-monitor: a plan that this session
   * started since is the one it claimed.
   */
  nextAt?: number;
  /** The graph of all plans, read while it is open. */
  graph?: Graph;
  /** The summary of each plan in `graph`, by its id. */
  summaries?: Record<string, PlanSummary>;
  isGraphOpen?: boolean;
  /** The graph shows, or showed before the details, the run of which this session is the parent. */
  isParent?: boolean;
  /** That run ended: the graph keeps its last state, and nothing is read. */
  isFrozen?: boolean;
  /** That last state, while the details or a line show in its place: the button back gives it. */
  frozen?: Run;
  /** The id of the plan whose summary shows under the graph. */
  openSummary?: string;
  /** What the person collapsed on Home: `run <id>` for a running plan, `tree <id>` for the plans under one. */
  collapsed?: string[];
  /** The names of the archived plans show. */
  isMoreOpen?: boolean;
  /** The one line that shows in place of the graph and the details. */
  line?: PaneLine;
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
 * The one line of the pane: the wait for a claim, a problem, or a plan or a run
 * in another live session. The last one stays until a new opening.
 */
export type PaneLine = { kind: "wait" | "problem" | "session"; text: string };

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
  /** The open gaps, with their texts. */
  openGaps?: PlanGap[];
  /** The session that runs or ran the plan, or the entry of a refused start. */
  session?: PlanSession;
  /** What the plan does now; only while it goes on. */
  activity?: PlanActivity;
};

/** What a plan that goes on does now, for the Running part of Home. */
export type PlanActivity = {
  /** Its glyphs, its units, its state in words and its elapsed time, as in the row above the prompt. */
  chip: LiveChip;
  /** The units, the wave reviews and the stages that run now; `agent` is the type of its live subagent. */
  work: { id: string; title: string; kind: string; started: string; agent?: string }[];
  /** The last tool call of the log. */
  tool?: { tool: string; summary: string; at?: number };
  /** The questions that wait for the user. */
  questions: string[];
};

/** The session of a plan. */
export type PlanSession = {
  /** The full id; "" when it is not known. */
  id: string;
  /** Its entry in all.json; absent for a plan that a user started by hand. */
  entry?: RunSession;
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
  /** `consent.end_all_run`: `all` starts nothing after this plan. */
  endsAllRun: boolean;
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
  /** A run.end follows the last run.start: the run paused, stopped or landed. */
  isOver?: boolean;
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

/** One item of the backlog, as the copy keeps it. An item that is Done or Closed is not kept. */
export type BacklogItem = {
  /** The id that GitHub gives it, which a new read keeps. */
  id: string;
  /** The `B<nn>` of its title; "" when it has none. */
  ref: string;
  /** The whole title without its `B<nn>`, on one line. */
  title: string;
  /** "" when not set, as `status` and `group`. */
  priority: string;
  status: string;
  /** Cut to the length that the list shows. */
  group: string;
  /** It waits for a plan: the counts have it (D1). */
  isCounted: boolean;
  /** Its body without control and invisible characters, cut after 10000 characters. */
  text: string;
};

/** How many items wait for a plan, for each priority; `none` is for another priority or none. */
export type BacklogCounts = {
  P0: number;
  P1: number;
  P2: number;
  none: number;
  /** The project has more items than were read: each count has a `+`. */
  hasMore: boolean;
};

/** The copy of the backlog of one repo, which $.store shares between the sessions. */
export type BacklogCopy = {
  format: number;
  /** When the last try started. */
  triedAt: number;
  /** That try has no result yet; after 90 seconds it counts as failed. */
  isClaim: boolean;
  /** When the last good read ended; null before the first one. */
  readAt: number | null;
  /** The sentence of the last try, if it failed. */
  problem: string | null;
  /** The last good read found no project of this repo: nothing of the backlog shows. */
  isNone: boolean;
  /** In the order of the list. */
  items: BacklogItem[];
  /** How many items were read, with the Done and the Closed ones. */
  read: number;
  /** How many items the project has. */
  total: number;
};

/** The backlog as the row, the summary and the list show it: a copy without the texts. */
export type Backlog = {
  /** `<owner>/<name>` in lower case: another one closes the list. */
  repo: string;
  /** A read goes on. */
  isReading: boolean;
  readAt: number | null;
  problem: string | null;
  /** Null before the first good read. */
  counts: BacklogCounts | null;
  /** The items that the list draws, in its order: 200 at most. */
  items: Omit<BacklogItem, "text">[];
  /** The last line of the list, when not all items are in it. */
  last: string | null;
};

/** The list of the backlog while it is open, or the open item of the one on Home. */
export type BacklogView = {
  /** The item is open on Home: the list is not over the view. */
  isInline?: boolean;
  /** The item that is open in the list, by the id of GitHub, with its text. */
  item?: { id: string; text: string };
};

declare module "claude-code" {
  interface PluginState {
    vwf: {
      monitorRun: Run | null;
      /** The folder of the plan that keeps a status line; null for none. */
      monitorNoted: string | null;
      monitorQuiet: boolean;
      monitorViewing: string | null;
      /** The plan of this session, or the run of which it is the parent; null for neither. */
      monitorLive: LiveChip | RunChip | null;
      /** The project and worktree blocks of the session's folder; null outside a git repository. */
      monitorIdentity: Identity | null;
      /** The backlog of the base repo; null when it has none, and before the first look at the store. */
      monitorBacklog: Backlog | null;
      /** The list of the backlog, over each other view, or an open item of Home; null for neither. */
      monitorBacklogView: BacklogView | null;
    };
  }
}
