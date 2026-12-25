// The queue verbs of plan.mjs: pick, resolve, graph and claim, over the plan index
// at the tip of the work branch (references/plan-index.md, *Resolution*,
// *Reading the queue* and *Writing a row — the claim*).
//
// The caller names the work branch: `branches.base` for the base repo,
// `branches.member` for every member repo. The tip of a repo is
// origin/<branch> when the repo has an origin remote, else the local branch
// <branch>; a repo without that ref is refused, and a member read with no
// member branch is refused. Every read of a row, a folder's index.json, an
// archived folder or a covers doc is `git show` / `git ls-tree` of the tip,
// never the working copy, except the folder that graph names, which can be a
// DRAFT and is read from the disk. Every git call is an argument array, never a shell
// string. The claim is never a direct commit on the work branch: it lands
// through bootstrap's git:land:open, git:land:close and git:land:abandon tasks
// (lib/land.mjs) — a worktree and local branch, a commit, a merge and a push,
// the worktree and branch removed; a branch whose landing is pr gets a pull
// request instead. A failed landing is never retried; one that left its merge
// commit unpushed carries unpushed: true and the task's reason. A conflict is
// not a failure: a claim is made again from the new tip, five times at most,
// unless the row no longer reads APPROVED there. A merge of the claim that
// stopped in the main checkout is aborted first. In a repo with no origin
// there is no fetch and no push.
//
// pick    → { pick: { folder, kind } } | { nothing: [{ folder, waits }] }
// resolve → { runnable, entries: [{ entry, kind, satisfied, reason }] }
// graph   → { nodes: [{ id, folder, kind, title, status, parents, ready }], loops: [[id]] }
//         | { parents, loop: [id] | null, overlaps: [{ id, folder, files }], unread: [{ id, reason }] }
// claim   → { claimed: true, commit[, warning] }
//         | { claimed: false, kind: pr, url, branch, repo, reason[, warning] }
//         | { claimed: false, kind: lost|busy|member-failed|failed, reason[, unpushed: true][, warning] }
// busy is the fifth conflict; the row still reads APPROVED. A member landing
// that fails puts the base row back to APPROVED, kind failed or busy;
// member-failed means that this failed too, and the row still reads RUNNING.
// An entry that closes a loop (graph.mjs) is never satisfied: its reason is
// `loop: <ids>`, so pick takes no row of a loop.

import { spawnSync } from "node:child_process";
import {
  existsSync,
  readFileSync,
  realpathSync,
} from "node:fs";
import {
  basename,
  dirname,
  join,
  relative,
  resolve as resolvePath,
} from "node:path";
import {
  BootstrapError,
  memberRepo,
  readHome,
  readMembers,
} from "../../../doctor/scripts/lib/bootstrap.mjs";
import {
  edgesOf,
  loopsOf,
  loopText,
  loopThrough,
  overlaps,
  ownedPaths,
  parentIds,
  reach,
} from "./graph.mjs";
import {
  abandon,
  close,
  LandError,
  open,
  worktreeDir,
} from "./land.mjs";
import { ID_RE } from "./schema.mjs";
import { parseFrontmatter } from "./yaml.mjs";

/** A refusal that is not a queue answer; plan.mjs exits 2 on it. */
export class QueueError extends Error {
  constructor(message) {
    super(message);
    this.name = "QueueError";
  }
}

export const REMOTE = "origin";
const INDEX = "docs/plans/index.json";
/** The times one landing of a claim is made when each meets a conflict. */
const CLAIM_TRIES = 5;
const PLAN = join(import.meta.dirname, "..", "plan.mjs");
/** The word of an entry that matches no row and no folder. */
const UNKNOWN = "unresolvable";

function git(cwd, args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  return {
    ok: r.status === 0,
    out: (r.stdout ?? "").trim(),
    err: ((r.stderr ?? "") || (r.error?.message ?? "")).trim(),
  };
}

function must(cwd, args) {
  const r = git(cwd, args);
  if (!r.ok) {
    throw new QueueError(`git ${args.join(" ")} failed in ${cwd}: ${r.err}`);
  }
  return r.out;
}

/** A bootstrap read (D7), its failure a QueueError (D23). */
function fromBootstrap(read) {
  try {
    return read();
  } catch (e) {
    if (e instanceof BootstrapError) {
      throw new QueueError(e.message);
    }
    throw e;
  }
}

/**
 * The main checkout of the base repo from `cwd`, per assets/membership.md: a
 * linked worktree is read as its main checkout first, since every queue edit
 * is made there and never in a worktree. A repo whose bootstrap repo.home has
 * a value is a member, and its home folder names the base; with null it acts
 * as a base (D4, D25). A folder member's base is its git top level (D17).
 * A submodule with no repo.home, or none to read (bootstrap exit 2), falls
 * back to its git superproject (D38).
 */
export function resolveBase(cwd) {
  let dir = cwd;
  const seen = new Set();
  for (;;) {
    const top = git(dir, ["rev-parse", "--show-toplevel"]);
    if (!top.ok) {
      throw new QueueError(`${dir} is not inside a git repo`);
    }
    dir = top.out;
    if (seen.has(dir)) {
      throw new QueueError(`the base repo resolution loops at ${dir}`);
    }
    seen.add(dir);
    const super_ = git(dir, ["rev-parse", "--show-superproject-working-tree"]).out;
    const gitDir = must(dir, ["rev-parse", "--path-format=absolute", "--git-dir"]);
    const common = must(dir, ["rev-parse", "--path-format=absolute", "--git-common-dir"]);
    if (gitDir !== common && super_ === "") {
      dir = dirname(common);
      continue;
    }
    let home;
    try {
      home = readHome(dir);
    } catch (e) {
      if (e instanceof BootstrapError && e.code === 2 && super_ !== "") {
        dir = super_; // no .config/bootstrap/ in a submodule: its superproject (D38)
        continue;
      }
      throw e instanceof BootstrapError ? new QueueError(e.message) : e;
    }
    if (home !== null) {
      dir = resolvePath(dir, home.folder);
      continue;
    }
    if (existsSync(join(dir, ".config", "vwf.yaml"))) {
      return dir;
    }
    if (super_ !== "") {
      dir = super_; // repo.home null in a submodule: its superproject (D38)
      continue;
    }
    throw new QueueError(`${dir} is not a vwf repo: no .config/vwf.yaml and no repo.home back-link`);
  }
}

/** Whether `dir` has an origin remote. */
export function hasRemote(dir) {
  return git(dir, ["remote", "get-url", REMOTE]).ok;
}

/**
 * The tip of `branch` in `dir`: { remote, ref, full }. ref is origin/<branch>
 * with an origin remote, else <branch>; full is its refs/ name.
 */
export function tipRef(dir, branch) {
  const remote = hasRemote(dir);
  return remote
    ? { remote, ref: `${REMOTE}/${branch}`, full: `refs/remotes/${REMOTE}/${branch}` }
    : { remote, ref: branch, full: `refs/heads/${branch}` };
}

/** The tip reader of one repo: one fetch when it has a remote, then git show / ls-tree. */
class Tip {
  constructor(dir, branch, flag) {
    this.dir = dir;
    this.branch = branch;
    this.flag = flag;
    this.fetched = false;
    this.ref = branch ? tipRef(dir, branch).ref : null;
  }

  /** Fetch once; throws QueueError with no branch, or when the tip does not exist. */
  ready() {
    if (!this.branch) {
      throw new QueueError(`${this.dir} is a member repo; pass ${this.flag} <name>`);
    }
    const t = tipRef(this.dir, this.branch);
    if (t.remote && !this.fetched) {
      must(this.dir, ["fetch", REMOTE]);
      this.fetched = true;
    }
    if (!git(this.dir, ["rev-parse", "--verify", "--quiet", t.full]).ok) {
      throw new QueueError(`${t.ref} does not exist in ${this.dir}; the work branch is ${this.branch}`);
    }
  }

  show(path) {
    this.ready();
    const r = git(this.dir, ["show", `${this.ref}:${path}`]);
    return r.ok ? r.out : null;
  }

  exists(path) {
    this.ready();
    return git(this.dir, ["ls-tree", "--name-only", this.ref, "--", path]).out !== "";
  }
}

/** The repos a queue read can reach: the base and its members. */
class Product {
  constructor(base, branches) {
    this.base = base;
    this.branches = branches ?? {};
    this.tips = new Map();
    this.listed = null;
  }

  /** The base's repo.members, read once (D7). */
  get members() {
    if (this.listed === null) {
      this.listed = fromBootstrap(() => readMembers(this.base));
    }
    return this.listed;
  }

  tip(dir) {
    if (!this.tips.has(dir)) {
      this.tips.set(
        dir,
        dir === this.base
          ? new Tip(dir, this.branches.base, "--branch")
          : new Tip(dir, this.branches.member, "--member-branch"),
      );
    }
    return this.tips.get(dir);
  }

  /** { dir } of a cloned member, or { reason } when it is unknown or not cloned. */
  member(name) {
    const m = this.members.find((x) => x.name === name);
    if (!m) {
      return { reason: `member ${name} is not listed in bootstrap's repo.members` };
    }
    const dir = memberRepo(this.base, m);
    if (dir !== this.base && !existsSync(join(dir, ".git"))) {
      return { reason: `member ${name} is not cloned; clone it to resolve this requirement` };
    }
    return { dir };
  }

  /** The repo dir a row's folder lives in, or { reason }. */
  repoOf(row) {
    return row.target_repo ? this.member(row.target_repo) : { dir: this.base };
  }

  clonedMembers() {
    return this
      .members
      .filter((m) => m.type !== "folder")
      .map((m) => this.member(m.name).dir)
      .filter((d) => d !== undefined);
  }

  /** The base tip's ref, for messages. */
  get ref() {
    return this.tip(this.base).ref;
  }

  /** The plan index at the tip, or null when the tip has none. */
  index() {
    const text = this.tip(this.base).show(INDEX);
    if (text === null) {
      return null;
    }
    try {
      return JSON.parse(text);
    } catch (e) {
      throw new QueueError(`${this.ref}:${INDEX} is not valid JSON (${e.message})`);
    }
  }
}

function kindOfType(type) {
  return type === "vwf-plan" ? "cycle" : type === "vwf-change-plan" ? "change" : null;
}

function readJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Whether every covers doc reads implementation: complete in the base tip. */
function coversSatisfied(product, folderDoc, entry) {
  const covers = Array.isArray(folderDoc?.covers) ? folderDoc.covers : [];
  for (const doc of covers) {
    const text = product.tip(product.base).show(doc);
    if (text === null) {
      return { satisfied: false, reason: `${entry}: covers doc ${doc} is not at ${product.ref}` };
    }
    let fm;
    try {
      fm = parseFrontmatter(text);
    } catch (e) {
      return { satisfied: false, reason: `${entry}: covers doc ${doc}: ${e.message}` };
    }
    const impl = fm?.implementation ?? "none";
    if (impl !== "complete") {
      return {
        satisfied: false,
        reason: `${entry}: covers doc ${doc} reads implementation: ${impl}`,
      };
    }
  }
  return { satisfied: true, reason: `${entry}: every covers doc reads implementation: complete` };
}

/** One requires entry, resolved by basename against the rows and the tips. */
function resolveEntry(product, rows, raw) {
  const entry = basename(raw);
  const row = rows.find((r) => r && r.id === entry);
  if (row) {
    if (row.kind === "change") {
      return {
        entry,
        kind: "change",
        satisfied: row.status === "COMPLETE",
        reason: `${entry}: row is ${row.status}`,
      };
    }
    const repo = product.repoOf(row);
    if (repo.dir === undefined) {
      return { entry, kind: "cycle", satisfied: false, reason: `${entry}: ${repo.reason}` };
    }
    const doc = readJson(product.tip(repo.dir).show(`${row.folder}/index.json`) ?? "");
    if (doc === null) {
      return {
        entry,
        kind: "cycle",
        satisfied: false,
        reason: `${entry}: ${row.folder}/index.json is not at ${product.tip(repo.dir).ref} of ${repo.dir}`,
      };
    }
    return { entry, kind: "cycle", ...coversSatisfied(product, doc, entry) };
  }
  for (const dir of [product.base, ...product.clonedMembers()]) {
    const tip = product.tip(dir);
    for (const path of [`docs/plans/archived/${entry}`, `docs/plans/${entry}`]) {
      if (!tip.exists(path)) {
        continue;
      }
      const archived = path.includes("/archived/");
      const text = tip.show(`${path}/index.json`);
      if (text === null) {
        if (archived) {
          return {
            entry,
            kind: null,
            satisfied: true,
            reason: `${entry}: archived with no index.json`,
          };
        }
        continue;
      }
      const doc = readJson(text);
      const kind = kindOfType(doc?.type);
      if (kind === "cycle") {
        return { entry, kind, ...coversSatisfied(product, doc, entry) };
      }
      if (kind === "change") {
        return archived
          ? { entry, kind, satisfied: true, reason: `${entry}: archived, its row swept` }
          : { entry, kind, satisfied: false, reason: `${entry}: ${path} has no row in the plan index` };
      }
      return {
        entry,
        kind: null,
        satisfied: false,
        reason: `${entry}: ${path}/index.json has no known type`,
      };
    }
  }
  return {
    entry,
    kind: null,
    satisfied: false,
    reason: `${entry}: ${UNKNOWN} — no row and no folder in the base or any cloned member; fix the entry by hand`,
  };
}

/** Each requires entry of a row, one that closes a loop never satisfied. */
function entriesOf(product, rows, row) {
  const edges = edgesOf(rows);
  const requires = Array.isArray(row.requires) ? row.requires : [];
  return requires.map((r) => {
    const entry = basename(r);
    const loop = edges.has(entry) ? loopThrough(edges, row.id, entry) : null;
    return loop === null
      ? resolveEntry(product, rows, r)
      : {
        entry,
        kind: rows.find((x) => x?.id === entry).kind,
        satisfied: false,
        reason: loopText(loop),
      };
  });
}

/** The order between plans: the folder's date prefix, then its name, both in the id. */
function byDate(a, b) {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** The D17 resolve result for one named folder. */
export function resolve({ base, folder, branches }) {
  const product = new Product(base, branches);
  const index = product.index();
  const id = basename(folder);
  const row = index?.plans?.find?.((r) => r && r.id === id);
  if (!row) {
    throw new QueueError(`no row for ${id} in ${product.ref}:${INDEX}`);
  }
  const entries = entriesOf(product, index.plans, row);
  return { runnable: entries.every((e) => e.satisfied), entries };
}

/** The D17 pick result: the first runnable APPROVED row, or what each waits on. */
export function pick({ base, branches }) {
  const product = new Product(base, branches);
  const index = product.index();
  const rows = Array.isArray(index?.plans) ? index.plans : [];
  const runnable = [];
  const nothing = [];
  for (const row of rows) {
    if (!row || row.status !== "APPROVED") {
      continue;
    }
    const entries = entriesOf(product, rows, row);
    if (entries.every((e) => e.satisfied)) {
      runnable.push(row);
    } else {
      nothing.push({
        folder: row.folder,
        waits: entries.filter((e) => !e.satisfied).map((e) => e.reason),
      });
    }
  }
  if (runnable.length === 0) {
    return { nothing };
  }
  const p = runnable.sort(byDate)[0];
  return { pick: { folder: p.folder, kind: p.kind } };
}

/** Refuses an id that graph prints and a planner puts in a command; never repeats it. */
function mustBeSafe(id, place) {
  if (!ID_RE.test(id)) {
    throw new QueueError(`${place} is not a safe plan id: it must match ${ID_RE}`);
  }
}

function mustHaveSafeParents(id, requires) {
  (Array.isArray(requires) ? requires : []).forEach((r, i) => {
    mustBeSafe(typeof r === "string" ? basename(r) : "", `requires[${i}] of ${id}`);
  });
}

/** The plan graph: every row, or one folder against the rows. Reads only. */
export function graph({ base, folder, cwd, branches }) {
  const product = new Product(base, branches);
  const plans = product.index()?.plans;
  const list = Array.isArray(plans) ? plans : [];
  list.forEach((r, i) => {
    if (typeof r?.id === "string") {
      mustBeSafe(r.id, `${product.ref}:${INDEX}: plans[${i}].id`);
    }
  });
  const rows = list.filter((r) => r && typeof r.id === "string").sort(byDate);
  if (folder !== undefined) {
    return folderGraph(product, rows, folder, cwd);
  }
  rows.forEach((r) => mustHaveSafeParents(r.id, r.requires));
  const nodes = rows.map((row) => {
    const entries = entriesOf(product, rows, row);
    return {
      id: row.id,
      folder: row.folder,
      kind: row.kind,
      title: row.title,
      status: row.status,
      parents: entries.map((e) => ({ id: e.entry, satisfied: e.satisfied, reason: e.reason })),
      ready: row.status === "APPROVED" && entries.every((e) => e.satisfied),
    };
  });
  return { nodes, loops: loopsOf(rows) };
}

/**
 * The folder graph names, on the disk: from the cwd, its git top level, or the
 * base. Links are resolved, and nothing is read before a repo of the product
 * is known to hold it; an error never repeats the text of the file.
 */
function folderOnDisk(product, folder, cwd) {
  const top = git(cwd, ["rev-parse", "--show-toplevel"]);
  const found = [cwd, ...(top.ok ? [top.out] : []), product.base]
    .map((d) => resolvePath(d, folder))
    .find((d) => existsSync(join(d, "index.json")));
  if (found === undefined) {
    throw new QueueError(`${folder} has no index.json on the disk`);
  }
  const dir = realpathSync(found);
  const repo = holderOf(product, dir);
  const file = join(dir, "index.json");
  if (realpathSync(file) !== file) {
    throw new QueueError(`${file} is a link out of its folder`);
  }
  let doc;
  try {
    doc = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    throw new QueueError(`${file} cannot be read as JSON`);
  }
  return { dir, repo, doc };
}

/** The main checkout, the base's or a member's, of the repo that holds `dir`. */
function holderOf(product, dir) {
  const common = (d) => must(d, ["rev-parse", "--path-format=absolute", "--git-common-dir"]);
  const mine = common(dir);
  if (mine === common(product.base)) {
    return product.base;
  }
  const holder = product.clonedMembers().find((d) => common(d) === mine);
  if (holder === undefined) {
    throw new QueueError(`${dir} is in no repo of the product at ${product.base}`);
  }
  return holder;
}

function folderGraph(product, rows, folder, cwd) {
  const { dir, repo, doc } = folderOnDisk(product, folder, cwd);
  const id = basename(dir);
  mustBeSafe(id, "the name of the folder");
  mustHaveSafeParents(id, doc?.requires);
  // The folder on the disk stands in for its row, which it can lack.
  const row = { ...rows.find((r) => r.id === id), id, requires: doc?.requires };
  const all = [...rows.filter((r) => r.id !== id), row];
  const edges = edgesOf(all);
  const parents = entriesOf(product, all, row).map((e) => ({
    id: e.entry,
    known: !e.reason.startsWith(`${e.entry}: ${UNKNOWN}`),
    satisfied: e.satisfied,
    reason: e.reason,
  }));
  const loop = edges.get(id).map((p) => loopThrough(edges, id, p)).find((l) => l !== null) ?? null;

  const ancestors = reach([id], (n) => edges.get(n) ?? []);
  const descendants = reach([id], (n) => all.filter((r) => parentIds(r.requires).includes(n)).map((r) => r.id));
  const mine = ownedPaths(doc);
  const found = [];
  const unread = [];
  for (const other of rows) {
    if (
      other.id === id
      || ancestors.has(other.id)
      || descendants.has(other.id)
      || (other.status !== "APPROVED" && other.status !== "RUNNING")
    ) {
      continue;
    }
    const at = product.repoOf(other);
    if (at.dir !== repo) {
      // A member the product does not list could be a folder of the base; an
      // absent one is a repo of its own.
      if (at.dir === undefined && repo === product.base && !product.members.some((m) => m.name === other.target_repo)) {
        unread.push({ id: other.id, reason: `${other.id}: ${at.reason}` });
      }
      continue;
    }
    const theirs = readJson(product.tip(repo).show(`${other.folder}/index.json`) ?? "");
    if (!Array.isArray(theirs?.units)) {
      const why = `${other.folder}/index.json is not a plan file at ${product.tip(repo).ref} of ${repo}`;
      unread.push({ id: other.id, reason: `${other.id}: ${why}` });
      continue;
    }
    const owned = ownedPaths(theirs);
    const files = mine.flatMap((m) => owned.filter((t) => overlaps(m, t)).map((t) => ({ mine: m, theirs: t })));
    if (files.length > 0) {
      found.push({ id: other.id, folder: other.folder, files });
    }
  }
  return { parents, loop, overlaps: found, unread };
}

/** The plan's name: the <name> of <date>-<name>, the <slice> of <date>-<HHMM>-<slice>. */
export function planName(id) {
  const m = id.match(/^\d{4}-\d{2}-\d{2}-(?:\d{4}-)?(.+)$/);
  return m ? m[1] : id;
}

/** The repo's name as log.mjs derives it, from the git common dir. */
function repoName(repo) {
  return basename(dirname(must(repo, ["rev-parse", "--path-format=absolute", "--git-common-dir"])));
}

/** One plan.mjs set through the script itself, so it stamps and validates. */
function planSet(cwd, file, path, value, json) {
  const r = spawnSync(
    process.execPath,
    [PLAN, "set", file, path, value, ...(json ? ["--json"] : [])],
    { cwd, encoding: "utf8" },
  );
  return r.status === 0 ? null : (r.stderr || r.error?.message || "plan.mjs set failed").trim();
}

/** Where the HEAD of the main checkout `dir` is: a branch, or a commit when detached. */
function headOf(dir) {
  const branch = git(dir, ["symbolic-ref", "--short", "-q", "HEAD"]);
  return branch.ok ? { branch: branch.out } : { commit: git(dir, ["rev-parse", "HEAD"]).out };
}

/**
 * Abort the merge of `branch` that a landing left open in the main checkout
 * `dir`, and go back to `head`. null when no merge of that branch is open there,
 * else { warning }, a string when a step failed.
 */
function abortMerge(dir, branch, head) {
  const merging = git(dir, ["rev-parse", "--verify", "--quiet", "MERGE_HEAD"]);
  if (!merging.ok || merging.out !== git(dir, ["rev-parse", `refs/heads/${branch}`]).out) {
    return null;
  }
  const abort = git(dir, ["merge", "--abort"]);
  if (!abort.ok) {
    return { warning: `git merge --abort failed in ${dir}: ${abort.err}` };
  }
  const now = headOf(dir);
  if (now.branch === head.branch && (head.branch !== undefined || now.commit === head.commit)) {
    return { warning: null };
  }
  const back = git(dir, head.branch === undefined ? ["checkout", "--detach", head.commit] : ["checkout", head.branch]);
  return { warning: back.ok ? null : `git checkout failed in ${dir}: ${back.err}` };
}

/**
 * landOnce, made again from the new tip after each conflict, CLAIM_TRIES times
 * at most: then kind busy. `lost()` reads the new tip and gives the reason why
 * the claim is lost, or null.
 */
function landClaim({ lost = () => null, ...landing }) {
  for (let i = 1;; i++) {
    const { conflict, ...out } = landOnce(landing);
    if (!conflict) {
      return out;
    }
    const reason = lost();
    if (reason !== null) {
      return { ...out, kind: "lost", reason };
    }
    if (i === CLAIM_TRIES) {
      return { ...out, kind: "busy", reason: `${CLAIM_TRIES} landings in a row met a conflict: ${out.reason}` };
    }
  }
}

/**
 * One queue commit on `into` of `dir`, through the git:land tasks: open makes a
 * worktree and local branch cut from the tip, `edit(worktree)` runs there, then
 * close commits, lands and cleans up. `edit` returns null, { lost: reason } or
 * { failed: reason }. A conflict on `contested`, or a merge of this branch that
 * stopped in the main checkout, has conflict: true beside kind failed.
 * `verb` and `state` word the branch and the message: a claim, or its undo.
 */
function landOnce({ dir, into, id, contested, edit, verb = "claim", state = "running" }) {
  const fail = (reason) => ({ claimed: false, kind: "failed", reason });
  let opened;
  try {
    opened = open({ repo: dir, into, name: `vwf-${verb}-${planName(id)}` });
  } catch (e) {
    if (e instanceof LandError) {
      return fail(e.message);
    }
    throw e;
  }
  const drop = () => {
    try {
      return abandon({ repo: dir, name: opened.branch }).warning ?? null;
    } catch (e) {
      return e.message;
    }
  };
  const edited = edit(opened.worktree);
  if (edited !== null) {
    const left = drop();
    const out = edited.lost ? { claimed: false, kind: "lost", reason: edited.lost } : fail(edited.failed);
    return left === null ? out : { ...out, warning: left };
  }
  const head = headOf(dir);
  const r = close({ repo: dir, name: opened.branch, into, message: `docs: plan queue — ${id} ${state}` });
  const landWarning = [opened.warning, r.warning].filter(Boolean).join("; ");
  const keep = (out) => (landWarning ? { ...out, warning: landWarning } : out);
  if (r.landed) {
    return keep({ claimed: true, commit: r.commit });
  }
  if (r.kind === "pr") {
    return keep({
      claimed: false,
      kind: "pr",
      url: r.url ?? null,
      branch: r.branch,
      repo: dir,
      reason: r.reason ?? `${into} lands through a pull request; the claim waits on it`,
    });
  }
  const aborted = abortMerge(dir, opened.branch, head);
  const left = drop();
  // A conflict file is a path in the repo; an absolute one is in the worktree.
  const inRepo = (file) => relative(opened.worktree, resolvePath(opened.worktree, file));
  const conflict = aborted === null
    ? r.kind === "conflict" && r.files.some((file) => inRepo(file) === contested)
    : aborted.warning === null;
  const out = {
    ...fail(r.reason),
    ...(conflict ? { conflict } : {}),
    ...(r.unpushed ? { unpushed: true } : {}),
  };
  const warning = [r.warning, aborted?.warning, left].filter(Boolean).join("; ");
  return warning ? { ...out, warning } : out;
}

/**
 * The D17 claim: the row RUNNING and the folder's run, landed on the base's
 * work branch through the git:land tasks — never a direct commit; a member
 * folder's run is a second landing on that member's work branch (D19). A
 * work branch whose landing is pr returns kind pr: the claim waits on that
 * pull request. `worktree` overrides the default <dir>/<plan name> (D20).
 */
export function claim({ base, folder, worktree, branches }) {
  const id = basename(folder);
  const product = new Product(base, branches);
  let row;
  try {
    row = product.index()?.plans?.find?.((r) => r && r.id === id);
  } catch (e) {
    if (e instanceof QueueError) {
      return { claimed: false, kind: "failed", reason: e.message };
    }
    throw e;
  }
  if (!row) {
    return { claimed: false, kind: "failed", reason: `no row for ${id} in ${product.ref}:${INDEX}` };
  }
  if (row.status === "RUNNING") {
    return { claimed: false, kind: "lost", reason: `${id} is already RUNNING at ${product.ref}` };
  }
  if (row.status !== "APPROVED") {
    return { claimed: false, kind: "failed", reason: `${id} is ${row.status} at ${product.ref}, not APPROVED` };
  }
  const repo = product.repoOf(row);
  if (repo.dir === undefined) {
    return { claimed: false, kind: "failed", reason: repo.reason };
  }
  const folderDir = repo.dir;
  const member = folderDir !== base;
  if (member) {
    try {
      product.tip(folderDir).ready();
    } catch (e) {
      return { claimed: false, kind: "failed", reason: e.message };
    }
  }
  const run = JSON.stringify({
    worktree: worktree ?? `${worktreeDir(folderDir)}/${planName(id)}`,
    log: `~/Library/Caches/vwf/${repoName(folderDir)}/${id}.jsonl`,
  });
  const folderIndex = `${row.folder}/index.json`;

  const setRun = (dir) => {
    if (!existsSync(join(dir, folderIndex))) {
      return { failed: `${folderIndex} is not at the tip of ${dir}` };
    }
    const err = planSet(dir, folderIndex, "run", run, true);
    return err === null ? null : { failed: err };
  };

  /** Why the claim is lost by the row of `index`, or null. */
  const taken = (index) => {
    const now = index?.plans?.find?.((r) => r && r.id === id);
    return now?.status === "APPROVED" ? null : `${id} is ${now ? now.status : "gone"} at the tip`;
  };

  const baseResult = landClaim({
    dir: base,
    into: product.branches.base,
    id,
    contested: INDEX,
    lost: () => {
      try {
        return taken(new Product(base, branches).index());
      } catch (e) {
        if (e instanceof QueueError) {
          return null; // The next landing meets the same failure and gives it.
        }
        throw e;
      }
    },
    edit: (wt) => {
      const lost = taken(readJson(readFileSync(join(wt, INDEX), "utf8")));
      if (lost !== null) {
        return { lost };
      }
      const err = planSet(wt, INDEX, `plans.${id}.status`, "RUNNING", false);
      if (err !== null) {
        return { failed: err };
      }
      return member ? null : setRun(wt);
    },
  });
  if (!baseResult.claimed || !member) {
    return baseResult;
  }
  const memberResult = landClaim({
    dir: folderDir,
    into: product.branches.member,
    id,
    contested: folderIndex,
    edit: setRun,
  });
  const warning = [baseResult.warning, memberResult.warning].filter(Boolean).join("; ");
  if (memberResult.kind === "pr") {
    const out = { ...memberResult, reason: `the row is RUNNING at ${baseResult.commit}; ${memberResult.reason}` };
    return warning ? { ...out, warning } : out;
  }
  if (!memberResult.claimed) {
    const undo = landClaim({
      dir: base,
      into: product.branches.base,
      id,
      contested: INDEX,
      edit: (wt) => {
        const current = readJson(readFileSync(join(wt, INDEX), "utf8"));
        const now = current?.plans?.find?.((r) => r && r.id === id);
        if (now?.status !== "RUNNING") {
          return { lost: `${id} is ${now ? now.status : "gone"} at the tip` };
        }
        const err = planSet(wt, INDEX, `plans.${id}.status`, "APPROVED", false);
        return err === null ? null : { failed: err };
      },
      verb: "unclaim",
      state: "unclaimed",
    });
    const why = `the member run commit failed: ${memberResult.reason}`;
    const out = {
      claimed: false,
      kind: undo.claimed ? memberResult.kind : "member-failed",
      reason: undo.claimed
        ? `${why}; the base row reads APPROVED again at ${undo.commit}`
        : `the row is RUNNING at ${baseResult.commit}, but ${why}; the row could not be put back: ${undo.reason}; make the plan-management unclaim ${id} request`,
      ...(memberResult.unpushed || undo.unpushed ? { unpushed: true } : {}),
    };
    const all = [warning, undo.warning].filter(Boolean).join("; ");
    return all ? { ...out, warning: all } : out;
  }
  return warning
    ? { claimed: true, commit: baseResult.commit, warning }
    : { claimed: true, commit: baseResult.commit };
}
