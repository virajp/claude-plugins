#!/usr/bin/env node
// The start of one /vwf:execute run, in one call.
//
//   node start.mjs <folder|next> --branch <name> [--member-branch <name>]
//                  [--worktree <repo-relative path>] [--parent <session id>]
//
// --branch names the base repo's work branch and is necessary;
// --member-branch names every member repo's work branch, necessary only when
// the run reads a member. --parent is the session of /vwf:execute all that
// started this one; the result returns it. The tip of a repo is origin/<branch> when the repo
// has an origin remote, else the local <branch>.
//
// Run from any directory inside the base repo or a member; the base is
// resolved per assets/membership.md. In order: the format test; for next, the
// pick; Resolve and the fresh-run refusals (workflows/folder.md); the log
// start, fresh or resume; the checks phase (doctor's blocking checks); the
// claim phase when the run is fresh. A fresh run runs the checks before its
// log start (D41), so that a stop before the claim leaves no log run open; its
// checks phase markers follow the log start and carry the true boundaries as
// started and ended. It prints one JSON object on stdout and
// nothing else there; progress and warnings go to stderr:
//
//   {result: ready|pending|refused|blocked|nothing, mode: fresh|resume|null,
//    parent, folder, completion, merged, kind, has_code_unit, has_covers,
//    projects, findings, open_questions, claim, message}
//
// completion is true on one resume only: the row reads RUNNING, and the folder
// reads COMPLETE in a commit, at its live path or archived, at the tip, on the
// local work branch or in the run's worktree. Its landing began, and its
// completion write did not land. No unit runs any more, so there is no checks
// phase: projects and findings are empty. folder is then the path where the
// folder is now. merged says whether the tip or the local work branch has that
// status commit; it is null when completion is false. The resume needs the
// run's worktree; without it the result is refused, and message says what to do.
//
// findings holds the blocking rows and the degraded lsp-check rows of
// code:lsp:check (lsp-check D4, D17); no other degraded row is kept, and none
// stops the run (D28). An lsp-check row stops a plan with a code unit: a fresh
// run returns blocked with no log start and no claim, a resume stops its log
// (lsp-check D14); a blocking row beside it takes the blocking path, and the
// message names both (D19). A plan with no code unit goes on, and each
// lsp-check row is one free lsp-check event of the log, {subject, message,
// remedy}, after the log start, for the final report (D23, D24).
// projects are the registry projects the owns paths fall under, each by its
// folder in the repo that holds it (bootstrap's repo.projects.<name>.folder,
// D11); a project bootstrap has no entry for is skipped (D26). open_questions
// is null on a fresh run; on a resume
// it is {gaps: [ids of open QUESTION gaps], events: [question events with no
// answer]}. claim is the plan.mjs claim result, or null.
//
// pending: the work branch lands through a pull request (its landing is pr), so
// the claim's merge task opened one (claim.kind pr, claim.url, claim.branch,
// claim.repo). The log stays open: execute waits for the pull request, then
// runs git:land:finish and goes on as on ready when it merged, or ends the log
// when it closed. A claim whose merge task failed, its hook pass included, is
// refused with the reason; one with claim.unpushed left its merge commit
// unpushed, and the message gives the push command — never retried.
//
// The claim runs under the landing lock (lib/files.mjs), which this script takes
// before it and releases after it. While another live session holds the lock it
// waits, 30 minutes at most, and prints the holder on stderr each minute. Three
// more refusals of the claim, each with the plan still APPROVED:
//
//   locked  the wait ended; claim.holder has the lock. Call again.
//   held    the lock is dead, but its plan left work: an open merge in a main
//           checkout, or a merge with no completion write; or it is of another
//           checkout. The lock stays; claim.holder and claim.reason name it.
//   busy    five landings of the claim in a row met a conflict.
//
// Under the lock, a local work branch with commits that origin does not have
// refuses the claim as failed, with unpushed: true and attempted: false: no
// merge was made.
//
// A marker of another session under active/ refuses a resume only while that
// session is live, or when nothing shows whether it is; the marker of a session
// that ended is removed.
//
// Exit 0 on ready, 1 on pending, refused, blocked or nothing, 2 on a usage or internal
// error (nothing on stdout then). Every row and folder value comes from the
// tip of the work branch; the working copy is only a fresh log start's --folder,
// and must equal the tip. A log call never stops the run: log.mjs runs as a
// child process and a failed call is a warning here. A refusal before the log
// start writes nothing to the log.

import { spawnSync } from "node:child_process";
import {
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import {
  basename,
  isAbsolute,
  join,
  relative,
  resolve as resolvePath,
} from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  BootstrapError,
  memberRepo,
  projectFolder,
  projectRepo,
  readMembers,
} from "../../doctor/scripts/lib/bootstrap.mjs";
import {
  ChecksError,
  runChecks,
} from "../../doctor/scripts/lib/index.mjs";
import {
  claim,
  pick,
  QueueError,
  REMOTE,
  resolve,
  resolveBase,
  tipRef,
} from "../../plan-management/scripts/lib/queue.mjs";
import { validateFolder } from "../../plan-management/scripts/lib/schema.mjs";
import {
  parseYaml,
  YamlError,
} from "../../plan-management/scripts/lib/yaml.mjs";
import {
  cacheDir,
  releaseLock,
  ROOT,
  SESSION,
  takeLock,
} from "./lib/files.mjs";
import {
  agents,
  isLive,
} from "./lib/sessions.mjs";

const USAGE = "usage: node start.mjs <folder|next> --branch <name> [--member-branch <name>] "
  + "[--worktree <repo-relative path>] [--parent <session id>]";
const LOG = join(import.meta.dirname, "log.mjs");
const INDEX = "docs/plans/index.json";
/** The seconds that one call waits for the landing lock (D8). */
const LOCK_WAIT = Number(process.env.VWF_LOCK_WAIT_S ?? 30 * 60);
const MIGRATE = "This repo uses the old plan format. Migrate it with "
  + "https://github.com/virajp/claude-plugins/blob/main/docs/plans/migrate.md";

class UsageError extends Error {}

/** A refusal: the run stops with result refused and this message. */
class Refusal extends Error {}

function warn(msg) {
  process.stderr.write(`start.mjs: ${msg}\n`);
}

function git(cwd, args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  return { ok: r.status === 0, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim() };
}

function readYaml(file) {
  return existsSync(file) ? parseYaml(readFileSync(file, "utf8")) : null;
}

function readJsonFile(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

// --- the tip -------------------------------------------------------------------

const fetched = new Set();

/** The work branches: base for the base repo, member for every member repo. */
let branches = { base: undefined, member: undefined };
let baseDir;

/** The work branch of `dir`, or a Refusal when a member has none. */
function branchOf(dir) {
  if (dir === baseDir) {
    return branches.base;
  }
  if (branches.member === undefined) {
    throw new Refusal(`${dir} is a member repo; pass --member-branch <name>`);
  }
  return branches.member;
}

/** The tip of `dir`: fetched once when the repo has an origin remote. */
function tipOf(dir) {
  const branch = branchOf(dir);
  const t = tipRef(dir, branch);
  if (t.remote && !fetched.has(dir)) {
    const f = git(dir, ["fetch", REMOTE]);
    if (!f.ok) {
      warn(`git fetch ${REMOTE} failed in ${dir}: ${f.err}`);
    }
    fetched.add(dir);
  }
  return { ...t, branch };
}

/** A file's text at the tip of `dir`, or null; refuses without that ref. */
function tipShow(dir, path) {
  const t = tipOf(dir);
  if (!git(dir, ["rev-parse", "--verify", "--quiet", t.full]).ok) {
    throw new Refusal(`${t.ref} does not exist in ${dir}; the work branch is ${t.branch}`);
  }
  const r = git(dir, ["show", `${t.ref}:${path}`]);
  return r.ok ? r.out : null;
}

function tipJson(dir, path) {
  const text = tipShow(dir, path);
  if (text === null) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Refusal(`${tipOf(dir).ref}:${path} in ${dir} is not valid JSON (${e.message})`);
  }
}

// --- the log -------------------------------------------------------------------

/** One log.mjs call as a child process (D26); a failure is a warning. */
function log(cwd, args, input) {
  const r = spawnSync(process.execPath, [LOG, ...args], { cwd, encoding: "utf8", input });
  if (r.stderr) {
    process.stderr.write(r.stderr);
  }
  if (r.status !== 0) {
    warn(`log.mjs ${args[0]} exited ${r.status ?? r.signal}${r.error ? `: ${r.error.message}` : ""}`);
  }
}

function logPath(repoDir, id) {
  return join(cacheDir(repoDir), `${id}.jsonl`);
}

/**
 * Whether another session's marker under active/ names this log (D37 G7), as
 * isLive says of that session: null when nothing shows it. The marker of a
 * session that is not live is removed.
 */
function heldElsewhere(file) {
  const dir = join(ROOT, "active");
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return false;
  }
  const others = names.filter((name) => {
    if (name === SESSION || name === "nosession") {
      return false;
    }
    try {
      return readFileSync(join(dir, name), "utf8").split("\n")[0].trim() === file;
    } catch {
      return false;
    }
  });
  if (others.length === 0) {
    return false;
  }
  const rows = agents();
  if (rows === null) {
    return null;
  }
  const live = others.filter((session) => isLive(rows, { session }));
  for (const name of others.filter((o) => !live.includes(o))) {
    rmSync(join(dir, name), { force: true });
  }
  return live.length > 0;
}

/** The question events of the log with no later answer of the same id. */
function unanswered(file) {
  let lines;
  try {
    lines = readFileSync(file, "utf8").split("\n");
  } catch {
    return [];
  }
  const open = new Map();
  for (const line of lines) {
    let e;
    try {
      e = JSON.parse(line);
    } catch {
      continue;
    }
    if (e.event === "question" && typeof e.id === "string") {
      open.set(e.id, { id: e.id, unit: e.unit, text: e.text, options: e.options, why: e.why });
    } else if (e.event === "answer" && typeof e.id === "string") {
      open.delete(e.id);
    }
  }
  return [...open.values()];
}

/**
 * True when the log's last run.start has no run.end after it: the run was
 * stopped from outside (the user, or the session ended), not by its own stop.
 * Read before this start appends its own run.start.
 */
function stoppedOutside(file) {
  let lines;
  try {
    lines = readFileSync(file, "utf8").split("\n");
  } catch {
    return false;
  }
  let open = false;
  for (const line of lines) {
    let e;
    try {
      e = JSON.parse(line);
    } catch {
      continue;
    }
    if (e.event === "run.start") { open = true; }
    else if (e.event === "run.end") { open = false; }
  }
  return open;
}

// --- the folder ----------------------------------------------------------------

const units = (doc) => (Array.isArray(doc?.units) ? doc.units : []);

/** The ids a review row covers: its depends_on, transitively. */
function covered(doc, review) {
  const byId = new Map(units(doc).map((u) => [u.id, u]));
  const out = new Set();
  const walk = (ids) => {
    for (const id of Array.isArray(ids) ? ids : []) {
      if (!out.has(id)) {
        out.add(id);
        walk(byId.get(id)?.depends_on);
      }
    }
  };
  walk(review.depends_on);
  return out;
}

/** The three fresh-run refusals of folder.md, as messages. */
function freshRefusals(doc) {
  const reviews = units(doc).filter((u) => u.kind === "review");
  const covers = new Map(reviews.map((r) => [r.id, covered(doc, r)]));
  const out = [];
  const uncovered = units(doc)
    .filter((u) => u.kind === "code" && !reviews.some((r) => covers.get(r.id).has(u.id)))
    .map((u) => u.id);
  if (uncovered.length > 0) {
    out.push(`an uncovered code unit: no review row covers ${uncovered.join(", ")}`);
  }
  for (const r of reviews) {
    const set = covers.get(r.id);
    if (set.size === 0) {
      out.push(`a review row that covers nothing: ${r.id}`);
      continue;
    }
    for (const u of units(doc).filter((x) => set.has(x.id))) {
      if (!(r.wave > u.wave)) {
        out.push(`a review row placed wrong: ${r.id} (wave ${r.wave}) covers ${u.id} (wave ${u.wave})`);
      }
    }
    for (const u of units(doc)) {
      if (u.kind === "review" || u.wave >= r.wave || set.has(u.id)) {
        continue;
      }
      const earlier = reviews.some((o) => o.wave < r.wave && covers.get(o.id).has(u.id));
      if (!earlier) {
        out.push(
          `a review row placed wrong: ${r.id} does not cover ${u.id}, an earlier unit no earlier review row covers`,
        );
      }
    }
  }
  return out;
}

/** A non-green code unit with no review row ahead that covers it (the resume refusal). */
function resumeRefusals(doc) {
  const ahead = units(doc).filter((u) => u.kind === "review" && u.status !== "green");
  return units(doc)
    .filter((u) => u.kind === "code" && u.status !== "green")
    .filter((u) => !ahead.some((r) => covered(doc, r).has(u.id)))
    .map((u) => `a non-green code unit no review row ahead covers: ${u.id}`);
}

function validated(doc, dir) {
  const findings = validateFolder(doc, dir);
  if (findings.length > 0) {
    throw new Refusal(
      `plan.mjs validate: ${findings.map((f) => `${f.path || "(root)"}: ${f.message}`).join("; ")}`,
    );
  }
}

/** The base's members from bootstrap's repo.members (D7), read once; a failed call is a Refusal (D23). */
let listed = null;
function membersOf(base) {
  if (listed === null) {
    try {
      listed = readMembers(base);
    } catch (e) {
      if (e instanceof BootstrapError) {
        throw new Refusal(e.message);
      }
      throw e;
    }
  }
  return listed;
}

/** The member a row's target_repo names, or a Refusal. */
function targetMember(base, row, id) {
  const member = membersOf(base).find((m) => m.name === row.target_repo);
  if (!member) {
    throw new Refusal(`the target repo ${row.target_repo} of ${id} is not listed in bootstrap's repo.members`);
  }
  return member;
}

/**
 * The registry projects with their base-relative paths: each project's folder
 * read through bootstrap in the repo that holds it (D11). A project with no
 * repo.projects entry (D26), or whose member repo is absent, is skipped; a
 * failed bootstrap call is a Refusal.
 */
function projectPaths(base) {
  const registry = readYaml(join(base, "docs", "blueprint", "registry.yaml"));
  const names = (Array.isArray(registry?.projects) ? registry.projects : [])
    .filter((p) => p && typeof p.name === "string")
    .map((p) => p.name);
  if (names.length === 0) {
    return [];
  }
  const config = readYaml(join(base, ".config", "vwf.yaml"));
  const out = [];
  for (const name of names) {
    const repo = projectRepo(base, config, membersOf(base), name);
    if (!repo.present) {
      continue;
    }
    let folder;
    try {
      folder = projectFolder(repo.dir, name);
    } catch (e) {
      if (e instanceof BootstrapError) {
        throw new Refusal(e.message);
      }
      throw e;
    }
    if (folder !== null) {
      out.push({ name, path: relative(base, resolvePath(repo.dir, folder)) });
    }
  }
  return out;
}

/**
 * The D8 projects: the registry project each owns path falls under, by path
 * segment. A folder member's work is the base's, so its owns paths are base
 * paths (D17).
 */
function projectsOf(base, row, doc) {
  const projects = projectPaths(base);
  if (projects.length === 0) {
    return [];
  }
  const member = row.target_repo ? membersOf(base).find((m) => m.name === row.target_repo) : null;
  const prefix = member && member.type !== "folder" ? member.folder : "";
  const segs = (p) => p.split("/").filter((s) => s !== "" && s !== ".");
  const out = [];
  for (const u of units(doc)) {
    for (const own of Array.isArray(u.owns) ? u.owns : []) {
      const path = segs(prefix ? `${prefix}/${own}` : own);
      let best = null;
      for (const p of projects) {
        const ps = segs(p.path);
        if (ps.every((s, i) => path[i] === s) && (best === null || ps.length > best.len)) {
          best = { name: p.name, len: ps.length };
        }
      }
      if (best !== null && !out.includes(best.name)) {
        out.push(best.name);
      }
    }
  }
  return out;
}

/** The fetch command for an absent member, by its own type (D10). */
function fetchCommand(member) {
  return member.type === "submodule"
    ? `git submodule update --init ${member.folder}`
    : `git clone ${member.url ?? "<url>"} ${member.folder}`;
}

/** The text of one unsatisfied requires entry, per folder.md. */
function entryText(rows, e) {
  if (e.reason.startsWith("loop: ")) {
    return e.reason;
  }
  if (e.kind === "cycle") {
    const m = e.reason.match(/covers doc (\S+) reads implementation: (\S+)/);
    return m
      ? `Prerequisite plan ${e.entry} has not been executed and merged (${m[1]} is implementation: ${
        m[2]
      }). Run /vwf:execute ${e.entry} first.`
      : e.reason;
  }
  if (e.kind === "change") {
    const status = rows.find((r) => r?.id === e.entry)?.status;
    if (status === "APPROVED") {
      return `run /vwf:execute ${e.entry} first`;
    }
    if (status === "RUNNING") {
      return `another session is running ${e.entry}; re-run this plan once it lands — or, when that run is gone, make the plan-management unclaim ${e.entry} request yourself`;
    }
    return e.reason;
  }
  return /unresolvable/.test(e.reason)
    ? `${e.entry} is neither in the plan index nor archived; fix the folder's requires list`
    : e.reason;
}

const another = (id) =>
  `another session is running ${id}; re-run once it lands, or make the plan-management unclaim ${id} request when that run is gone`;

/** The run's worktree that a folder's index.json records, or null. */
function worktreeOf(repoDir, doc) {
  return typeof doc?.run?.worktree === "string" ? resolvePath(repoDir, doc.run.worktree) : null;
}

/** Refuse a resume while another live session has the run, or when nothing shows whether it lives. */
function refuseHeld(id, logFile) {
  const held = heldElsewhere(logFile);
  if (held === null) {
    throw new Refusal(
      `another session has a run marker for ${id}, and claude agents failed, so nothing shows whether that session is live; re-run when \`claude agents --json --all\` works`,
    );
  }
  if (held) {
    throw new Refusal(another(id));
  }
}

/** What a resume still has to ask: the open QUESTION gaps, and the log's questions. */
function openQuestions(doc, logFile) {
  const gaps = (Array.isArray(doc.gaps) ? doc.gaps : [])
    .filter((g) => g?.state === "open" && /^QUESTION Q\d+: /.test(g.text ?? ""))
    .map((g) => g.id);
  return { gaps, events: unanswered(logFile), stopped_outside: stoppedOutside(logFile) };
}

/**
 * The resume of a RUNNING row whose landing is not complete (D29), or null when
 * no status commit shows that the plan finished. `tipDoc` is the folder at its
 * live path at the tip, or null.
 */
function resolveCompletion(repoDir, row, tipDoc) {
  const { id } = row;
  const complete = (dir, ref) => {
    const at = finishedAt(dir, ref, row);
    return at?.doc?.status?.state === "COMPLETE" ? at : null;
  };
  const tip = tipOf(repoDir);
  const atTip = complete(repoDir, tip.ref);
  const merged = atTip ?? complete(repoDir, `refs/heads/${tip.branch}`);
  const wt = worktreeOf(repoDir, tipDoc ?? merged?.doc);
  const present = wt !== null && existsSync(wt);
  const at = (present ? complete(wt, "HEAD") : null) ?? merged;
  if (at === null) {
    return null;
  }
  const logFile = logPath(repoDir, id);
  refuseHeld(id, logFile);
  if (!present) {
    const push = atTip === null && tip.remote
      ? `run git push ${REMOTE} ${tip.branch} in ${repoDir}, then `
      : "";
    throw new Refusal(
      `${id} is merged, but its row still reads RUNNING, and the run's worktree${
        wt === null ? "" : ` ${wt}`
      } does not exist, so the run cannot resume: ${push}make *The completion write* of the execute skill's land.md by hand, plan-management complete ${at.folder} with its release levels, in the worktree of a git:land:open write`,
    );
  }
  return {
    id,
    row,
    repoDir,
    doc: at.doc,
    folder: at.folder,
    folderDir: join(wt, at.folder),
    logCwd: wt,
    mode: "resume",
    completion: true,
    merged: merged !== null,
    openQuestions: openQuestions(at.doc, logFile),
  };
}

/**
 * Resolve one folder: {id, row, repoDir, doc, folderDir, logCwd, mode,
 * openQuestions}, with {folder, completion, merged} beside them for a landing
 * that is not complete, or a Refusal.
 */
function resolveFolder(base, arg) {
  const id = basename(arg.replace(/\/+$/, "").replace(/\/index\.(md|json)$/, ""));
  const index = tipJson(base, INDEX);
  const rows = Array.isArray(index?.plans) ? index.plans : [];
  const row = rows.find((r) => r?.id === id) ?? null;

  let repoDir = base;
  if (row?.target_repo) {
    const member = targetMember(base, row, id);
    repoDir = memberRepo(base, member);
    if (repoDir !== base && !existsSync(join(repoDir, ".git"))) {
      throw new Refusal(
        `the target repo ${row.target_repo} of ${id} is not on this machine; fetch it with \`${
          fetchCommand(member)
        }\`, then re-run /vwf:execute ${id}`,
      );
    }
  }
  const folder = row?.folder ?? relative(base, isAbsolute(arg) ? arg : resolvePath(base, arg));
  const tip = tipOf(repoDir);
  const notCommitted =
    `${id} is not on ${tip.branch}: run the planner again on it, or land it by hand with the git:land tasks, then re-launch`;
  const tipDoc = tipJson(repoDir, `${folder}/index.json`);
  if (row?.status === "RUNNING") {
    const landing = resolveCompletion(repoDir, row, tipDoc);
    if (landing !== null) {
      return landing;
    }
  }
  if (tipDoc === null) {
    throw new Refusal(
      finishedAt(repoDir, tip.ref, { id, folder }) === null ? notCommitted : `${id} is archived: nothing to do`,
    );
  }
  const state = tipDoc.status?.state;
  if (state === "DRAFT") {
    const planner = tipDoc.type === "vwf-plan" ? "/vwf:plan" : "/vwf:change-plan";
    throw new Refusal(`${id} is not approved; run the planner that wrote it to finish it — ${planner}`);
  }
  if (state === "COMPLETE" || state === "ARCHIVED") {
    throw new Refusal(`${id} is ${state}: nothing to do`);
  }
  if (row === null) {
    throw new Refusal(`${id} is not in the plan index; re-run the planner's hand-off, or add the row by hand`);
  }
  const resolved = resolve({ base, folder, branches });
  if (!resolved.runnable) {
    throw new Refusal(
      `${id} is not runnable: ${
        resolved.entries.filter((e) => !e.satisfied).map((e) => entryText(rows, e)).join("; ")
      }`,
    );
  }

  if (row.status === "RUNNING") {
    const wt = worktreeOf(repoDir, tipDoc);
    if (wt === null || !existsSync(wt)) {
      throw new Refusal(another(id));
    }
    const folderDir = join(wt, folder);
    const doc = readJsonFile(join(folderDir, "index.json"));
    if (doc === null) {
      throw new Refusal(
        `${
          join(folderDir, "index.json")
        } cannot be read in the run's worktree; when the landing moved the folder to docs/plans/archived/ and ended before its commit, commit that move there, then re-run`,
      );
    }
    validated(doc, folderDir);
    const logFile = logPath(repoDir, id);
    refuseHeld(id, logFile);
    const refusals = resumeRefusals(doc);
    if (refusals.length > 0) {
      throw new Refusal(
        `${
          refusals.join("; ")
        }; edit the folder in the worktree with plan.mjs (write a NN-review.md and append its units entry), then re-launch`,
      );
    }
    return { id, row, repoDir, doc, folderDir, logCwd: wt, mode: "resume", openQuestions: openQuestions(doc, logFile) };
  }
  if (row.status !== "APPROVED") {
    throw new Refusal(`${id}'s row reads ${row.status} at ${tipOf(base).ref}: nothing to run`);
  }

  // A fresh run (D34 G3): the working copy must equal the tip (D27).
  const folderDir = join(repoDir, folder);
  const local = readJsonFile(join(folderDir, "index.json"));
  if (local === null || !isDeepStrictEqual(local, tipDoc)) {
    throw new Refusal(
      `the working copy of ${folder} is ${
        local === null ? "absent" : `not the one at ${tip.ref}`
      }: check out ${tip.branch}${tip.remote ? " and pull" : ""}, then re-run`,
    );
  }
  validated(tipDoc, folderDir);
  const refusals = freshRefusals(tipDoc);
  if (refusals.length > 0) {
    throw new Refusal(`${refusals.join("; ")}; amend the folder and re-approve the plan`);
  }
  return { id, row, repoDir, doc: tipDoc, folderDir, logCwd: repoDir, mode: "fresh", openQuestions: null };
}

// --- the claim -----------------------------------------------------------------

/**
 * Where the plan of `row` is finished at `ref` of `dir`, COMPLETE there or
 * archived: { folder, doc }, else null. doc is null when it cannot be read. An
 * archive that found its name taken has a number at its end; such a folder is
 * this plan's only when its run names this plan's log.
 */
function finishedAt(dir, ref, row) {
  const read = (folder) => {
    const r = git(dir, ["show", `${ref}:${folder}/index.json`]);
    try {
      return r.ok ? JSON.parse(r.out) : null;
    } catch {
      return null;
    }
  };
  const live = read(row.folder);
  if (live !== null) {
    return ["COMPLETE", "ARCHIVED"].includes(live.status?.state) ? { folder: row.folder, doc: live } : null;
  }
  const number = (name) => name.startsWith(`${row.id}-`) ? name.slice(row.id.length + 1) : "";
  const names = git(dir, ["ls-tree", "--name-only", ref, "--", "docs/plans/archived/"]).out.split("\n").map((p) =>
    basename(p)
  );
  const numbered = names
    .filter((name) => /^\d+$/.test(number(name)))
    .sort((a, b) => Number(number(b)) - Number(number(a)));
  for (const name of numbered) {
    const folder = `docs/plans/archived/${name}`;
    const doc = read(folder);
    if (typeof doc?.run?.log === "string" && basename(doc.run.log) === `${row.id}.jsonl`) {
      return { folder, doc };
    }
  }
  const folder = `docs/plans/archived/${row.id}`;
  return names.includes(row.id) ? { folder, doc: read(folder) } : null;
}

/**
 * The work that the owner of a dead lock left (D5), as a reason, or null: an
 * open merge in a main checkout that its plan lands in, or its plan merged with
 * the row still RUNNING. What cannot be read is a reason too.
 */
function leftBy(base, holder) {
  try {
    fetched.clear();
    const row = tipJson(base, INDEX)?.plans?.find?.((r) => r?.id === holder.plan) ?? null;
    const dirs = [base];
    if (row?.target_repo) {
      const dir = memberRepo(base, targetMember(base, row, row.id));
      if (dir !== base) {
        dirs.push(dir);
      }
    }
    for (const dir of dirs) {
      if (git(dir, ["rev-parse", "--verify", "--quiet", "MERGE_HEAD"]).ok) {
        return `a merge is open in ${dir}`;
      }
      if (row?.status === "RUNNING") {
        const tip = tipOf(dir);
        if ([tip.ref, `refs/heads/${tip.branch}`].some((ref) => finishedAt(dir, ref, row) !== null)) {
          return `${row.id} is merged in ${dir}, and its row still reads RUNNING: its completion is not written`;
        }
      }
    }
    return null;
  } catch (e) {
    if (e instanceof Refusal) {
      return e.message;
    }
    throw e;
  }
}

/** Why the local work branch of `dir` cannot take a claim, or null: it has commits that origin does not have. */
function unpushed(dir) {
  fetched.delete(dir);
  const { remote, full, branch } = tipOf(dir);
  const local = `refs/heads/${branch}`;
  if (!remote || !git(dir, ["rev-parse", "--verify", "--quiet", local]).ok) {
    return null;
  }
  const count = (range) => Number(git(dir, ["rev-list", "--count", range]).out);
  if (count(`${full}..${local}`) === 0) {
    return null;
  }
  return count(`${local}..${full}`) === 0
    ? `the local ${branch} of ${dir} is ahead of ${REMOTE}/${branch}: run git push ${REMOTE} ${branch} there`
    : `the local ${branch} of ${dir} and ${REMOTE}/${branch} have diverged: merge ${REMOTE}/${branch}, then run git push ${REMOTE} ${branch} there`;
}

/** The claim under the landing lock: the plan.mjs claim result, or a refusal of this script. */
function lockedClaim({ base, f, worktree }) {
  const who = (h) => `${h.plan} (session ${h.session}, since ${h.at})`;
  const lock = takeLock({
    base,
    plan: f.id,
    wait: LOCK_WAIT,
    look: (holder) => leftBy(base, holder),
    onWait: (holder) => warn(`waiting for the landing lock of ${who(holder)}`),
  });
  if (!lock.locked) {
    const { holder } = lock;
    return lock.dead
      ? { claimed: false, kind: "held", reason: `the landing lock of ${who(holder)} is dead: ${lock.reason}`, holder }
      : { claimed: false, kind: "locked", reason: `the landing lock is held by ${who(holder)}`, holder };
  }
  if (lock.replaced) {
    warn(`replaced the dead landing lock of ${lock.replaced.plan} (session ${lock.replaced.session})`);
  }
  try {
    for (const dir of new Set([base, f.repoDir])) {
      const reason = unpushed(dir);
      if (reason !== null) {
        return { claimed: false, kind: "failed", reason, unpushed: true, attempted: false };
      }
    }
    return claim({ base, folder: f.row.folder, worktree, branches });
  } finally {
    releaseLock({ base, plan: f.id });
  }
}

// --- the run -------------------------------------------------------------------

function parseArgs(argv) {
  const [target, ...rest] = argv;
  if (target === undefined || target.startsWith("--")) {
    throw new UsageError(USAGE);
  }
  let worktree;
  let branch;
  let memberBranch;
  let parent;
  const value = (i) => rest[i + 1] && !rest[i + 1].startsWith("--");
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === "--worktree" && worktree === undefined && value(i)) {
      worktree = rest[++i];
    } else if (rest[i] === "--branch" && branch === undefined && value(i)) {
      branch = rest[++i];
    } else if (rest[i] === "--member-branch" && memberBranch === undefined && value(i)) {
      memberBranch = rest[++i];
    } else if (rest[i] === "--parent" && parent === undefined && value(i)) {
      parent = rest[++i];
    } else {
      throw new UsageError(USAGE);
    }
  }
  if (branch === undefined) {
    throw new UsageError(USAGE);
  }
  return { target, worktree, branch, memberBranch, parent };
}

/** The rows the result keeps: the blocking rows and the lsp-check rows (lsp-check D17). */
function kept(rows) {
  return rows.filter((r) => r.severity === "blocking" || r.rule === "lsp-check");
}

function lspRows(rows) {
  return rows.filter((r) => r.rule === "lsp-check");
}

/** The LSP part of a blocked message: each server and its remedy (lsp-check D4). */
function lspText(rows) {
  return `LSP check: ${rows.map((r) => `${r.subject} — ${r.remedy}`).join("; ")}`;
}

/** The --parent of this call, or null. */
let parentSession = null;

function result(over) {
  return {
    result: "refused",
    mode: null,
    parent: parentSession,
    folder: null,
    completion: false,
    merged: null,
    kind: null,
    has_code_unit: null,
    has_covers: null,
    projects: [],
    findings: [],
    open_questions: null,
    claim: null,
    message: "",
    ...over,
  };
}

/** The format test of SKILL.md, before anything else. */
function oldFormat(base, target) {
  if (existsSync(join(base, "docs", "plans", "index.md"))) {
    return true;
  }
  if (target === "next") {
    return false;
  }
  const dirs = isAbsolute(target) ? [target] : [resolvePath(process.cwd(), target), resolvePath(base, target)];
  return dirs.some((d) => existsSync(join(d, "index.md")) && !existsSync(join(d, "index.json")));
}

function start({ target, worktree, branch, memberBranch, parent = null }) {
  parentSession = parent;
  const base = resolveBase(process.cwd());
  baseDir = base;
  branches = { base: branch, member: memberBranch };
  if (oldFormat(base, target)) {
    return result({ message: MIGRATE });
  }
  const lost = new Set();

  for (;;) {
    let arg = target;
    let picked = null;
    if (target === "next") {
      let p;
      try {
        p = pick({ base, branches });
      } catch (e) {
        if (e instanceof QueueError) {
          return result({ message: e.message });
        }
        throw e;
      }
      if (p.pick === undefined) {
        const waits = p.nothing.map((n) => `${n.folder} waits on ${n.waits.join("; ")}`);
        return result({
          result: "nothing",
          message: waits.length > 0
            ? `no runnable plan: ${waits.join(" | ")}`
            : "No approved plan found. Run /vwf:plan or /vwf:change-plan first.",
        });
      }
      picked = p.pick;
      if (lost.has(basename(picked.folder))) {
        return result({ folder: picked.folder, message: `${picked.folder} was picked again after a lost claim` });
      }
      arg = picked.folder;
    }

    let f;
    try {
      f = resolveFolder(base, arg);
    } catch (e) {
      if (e instanceof Refusal || e instanceof QueueError) {
        return result({
          folder: picked?.folder ?? arg,
          kind: picked?.kind ?? null,
          message: picked ? `picked ${picked.folder}: ${e.message}` : e.message,
        });
      }
      throw e;
    }

    const folder = f.folder ?? f.row.folder;
    const base_ = {
      mode: f.mode,
      folder,
      kind: f.row.kind,
      has_code_unit: units(f.doc).some((u) => u.kind === "code"),
      has_covers: Array.isArray(f.doc.covers),
      open_questions: f.openQuestions,
    };
    const stop = (reason, outcome) => {
      log(f.logCwd, ["event", "stop", "--reason", reason, "--resume", `/vwf:execute ${folder}`]);
      log(f.logCwd, ["end", "--outcome", outcome]);
    };

    const logStart = ["start", "--folder", f.folderDir, "--mode", f.mode, ...(parent ? ["--parent", parent] : [])];
    if (f.completion) {
      log(f.logCwd, logStart);
      return result({
        ...base_,
        result: "ready",
        completion: true,
        merged: f.merged,
        message: `${folder}: resume ready: the plan finished, and ${
          f.merged ? "its completion is not written" : "its branch is not merged"
        }`,
      });
    }
    const projects = projectsOf(base, f.row, f.doc);
    const fresh = f.mode === "fresh";
    let checks;
    let failed = null;
    if (fresh) {
      // D41: the checks run before the log start; the markers follow it.
      const started = new Date().toISOString();
      try {
        checks = runChecks({ cwd: base, projects });
      } catch (e) {
        failed = e;
      }
      const ended = new Date().toISOString();
      // lsp-check D14: a fresh code-unit plan stopped by the LSP check alone writes no log.
      if (failed === null && !checks.findings.some((r) => r.severity === "blocking")) {
        const lsp = lspRows(checks.findings);
        if (base_.has_code_unit && lsp.length > 0) {
          return result({
            ...base_,
            result: "blocked",
            projects,
            findings: kept(checks.findings),
            message: `${folder}: ${lspText(lsp)}`,
          });
        }
      }
      log(f.logCwd, logStart);
      log(f.logCwd, ["event", "phase.start", "--phase", "checks", "--started", started]);
      log(f.logCwd, ["event", "phase.end", "--phase", "checks", "--ended", ended]);
    } else {
      log(f.logCwd, logStart);
      log(f.logCwd, ["event", "phase.start", "--phase", "checks"]);
      try {
        checks = runChecks({ cwd: base, projects });
      } catch (e) {
        failed = e;
      }
      log(f.logCwd, ["event", "phase.end", "--phase", "checks"]);
    }
    if (failed !== null) {
      stop(`the checks failed: ${failed.message}`, "blocked");
      throw failed;
    }
    const findings = kept(checks.findings);
    const blocking = findings.filter((r) => r.severity === "blocking");
    const lsp = lspRows(findings);
    if (blocking.length > 0) {
      // lsp-check D19: the blocking path, the message naming both kinds of row.
      const why = `blocking findings: ${blocking.map((r) => `${r.rule} ${r.subject}`).join(", ")}${
        lsp.length > 0 ? `; ${lspText(lsp)}` : ""
      }`;
      stop(why, "blocked");
      return result({ ...base_, result: "blocked", projects, findings, message: `${folder}: ${why}` });
    }
    if (lsp.length > 0 && base_.has_code_unit) {
      // lsp-check D4, D14: only a resume reaches here; its log start is written.
      const why = lspText(lsp);
      stop(why, "blocked");
      return result({ ...base_, result: "blocked", projects, findings, message: `${folder}: ${why}` });
    }
    // lsp-check D23, D24: a plan with no code unit goes on; the final report reads these.
    // A captured value that starts with `--` would read as a flag to log.mjs: a leading space keeps it a value.
    for (const r of lsp) {
      const args = ["event", "lsp-check"];
      for (const k of ["subject", "message", "remedy"]) {
        const v = String(r[k]);
        args.push(`--${k}`, v.startsWith("--") ? ` ${v}` : v);
      }
      log(f.logCwd, args);
    }

    if (f.mode !== "fresh") {
      return result({ ...base_, result: "ready", projects, findings, message: `${folder}: resume ready` });
    }

    log(f.logCwd, ["event", "phase.start", "--phase", "claim"]);
    const c = lockedClaim({ base, f, worktree });
    log(f.logCwd, ["event", "phase.end", "--phase", "claim"]);
    if (c.claimed) {
      const message = c.warning
        ? `${folder}: claimed at ${c.commit}; warning: ${c.warning}`
        : `${folder}: claimed at ${c.commit}`;
      return result({ ...base_, result: "ready", projects, findings, claim: c, message });
    }
    if (c.kind === "pr") {
      return result({
        ...base_,
        result: "pending",
        projects,
        findings,
        claim: c,
        message: `${folder}: the claim waits on its pull request ${c.url ?? `(open one for ${c.branch})`}: ${c.reason}`,
      });
    }
    if (c.kind === "lost") {
      stop(`claim lost: ${c.reason}`, "claim-lost");
      if (target === "next") {
        warn(`the claim of ${folder} was lost (${c.reason}); picking again`);
        lost.add(f.id);
        continue;
      }
      return result({ ...base_, projects, findings, claim: c, message: `${folder}: the claim was lost: ${c.reason}` });
    }
    stop(`claim failed: ${c.reason}`, "claim-failed");
    const unclaim = c.kind === "member-failed" && !c.reason.includes("unclaim")
      ? `; make the plan-management unclaim ${f.id} request`
      : "";
    let unpushed = "";
    if (c.unpushed) {
      unpushed = c.attempted === false
        ? `; no claim was made — do what the reason says, then re-run /vwf:execute ${folder}`
        : "; the merge commit is not pushed — push it as the reason says, never retry the claim";
    }
    return result({
      ...base_,
      projects,
      findings,
      claim: c,
      message: `${folder}: the claim failed: ${c.reason}${unclaim}${unpushed}`,
    });
  }
}

let args;
try {
  args = parseArgs(process.argv.slice(2));
} catch (e) {
  warn(e.message);
  process.exit(2);
}
try {
  const out = start(args);
  process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
  process.exitCode = out.result === "ready" ? 0 : 1;
} catch (e) {
  if (e instanceof QueueError || e instanceof ChecksError || e instanceof YamlError) {
    warn(e.message);
  } else {
    warn(e.stack ?? String(e));
  }
  process.exitCode = 2;
}
