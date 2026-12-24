// The queue's way to bootstrap's git:land:* tasks: it starts a task and reads
// its JSON, and does no git work itself (assets/git-rules.md, *A write to a
// core branch*). stdout alone is the result; stderr alone is the reason. An
// output that is not the JSON of the contract is never read as a success.
//
// open    → { worktree, branch, into, base[, warning] }
// close   → { landed: true, commit[, warning] }
//         | { landed: false, kind: pr, url, branch[, warning] }
//         | { landed: false, kind: conflict, files, reason[, warning] }
//         | { landed: false, kind: failed, reason[, unpushed: true][, warning] }
// abandon → { abandoned: true, branch[, warning] }
//
// open and abandon throw a LandError on every other result; close returns
// kind failed. Each function throws a LandError on a branch name that a task
// can read as an option.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

/** The hint when a bootstrap git port is missing (bootstrap-contract.md, the git ports). */
const MIGRATE = "the repo has no bootstrap git task for this step: run `bootstrap migrate`";
/** The lines of a task's stderr a reason keeps. */
const TAIL = 20;
/** The output one task can print; the 1 MiB default of spawnSync kills a long setup. */
const MAX_OUTPUT = 64 * 1024 * 1024;

export class LandError extends Error {
  constructor(message) {
    super(message);
    this.name = "LandError";
  }
}

/** The worktree directory of a repo: .worktrees unless only worktrees exists. */
export function worktreeDir(repo) {
  return !existsSync(join(repo, ".worktrees")) && existsSync(join(repo, "worktrees"))
    ? "worktrees"
    : ".worktrees";
}

const text = (v) => typeof v === "string" && v !== "";

function refuseOption(what, value) {
  if (!text(value) || value.startsWith("-")) {
    throw new LandError(`${what} must be a branch name that does not start with "-", not ${JSON.stringify(value)}`);
  }
}

/** The one JSON object of `out`, or null. */
function parse(out) {
  try {
    const v = JSON.parse(out);
    return v !== null && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

/** One task, `mise run <name> -- <args>` in `repo`: { status, json, reason }. */
function task(repo, name, args) {
  const r = spawnSync("mise", ["run", name, "--", ...args], {
    cwd: repo,
    encoding: "utf8",
    maxBuffer: MAX_OUTPUT,
  });
  const err = (r.stderr ?? "").trim();
  const missing = r.status !== 0 && err.includes(`no task ${name} found`);
  const why = [r.error?.message, err.split("\n").slice(-TAIL).join("\n")].filter(Boolean).join("\n");
  return {
    status: r.status,
    json: parse(r.stdout ?? ""),
    missing,
    reason: missing ? MIGRATE : `${name} gave no result (exit ${r.status ?? r.signal ?? "none"}): ${why}`,
  };
}

/** A new worktree on a new branch `name`, cut from the tip of `into` in `repo`. */
export function open({ repo, into, name }) {
  refuseOption("the branch to land on", into);
  refuseOption("the name", name);
  const r = task(repo, "git:land:open", [name, "--into", into]);
  if (r.status === 0 && text(r.json?.worktree) && text(r.json.branch)) {
    return r.json;
  }
  throw new LandError(r.reason);
}

/** Whether `json` is a result of git:land:close for the exit code `status`. */
function isCloseResult(status, json) {
  if (status === 0) {
    return json?.landed === true && text(json.commit);
  }
  if (status !== 1 || json?.landed !== false) {
    return false;
  }
  return json.kind === "pr"
    ? text(json.branch)
    : json.kind === "conflict"
    ? Array.isArray(json.files) && json.files.every(text) && text(json.reason)
    : json.kind === "failed" && text(json.reason);
}

/** Commit the worktree of the branch `name` with `message` and land it on `into`. */
export function close({ repo, name, into, message }) {
  refuseOption("the name", name);
  refuseOption("the branch to land on", into);
  const r = task(repo, "git:land:close", [name, "--into", into, "--message", message]);
  if (isCloseResult(r.status, r.json)) {
    return r.json;
  }
  return {
    landed: false,
    kind: "failed",
    reason: r.missing ? r.reason : `${r.reason}\nread the tip of ${into} to see whether the change landed`,
  };
}

/** Remove the worktree and the branch `name` of a change that will not land. */
export function abandon({ repo, name }) {
  refuseOption("the name", name);
  const r = task(repo, "git:land:abandon", [name]);
  if (r.status === 0 && r.json?.abandoned === true) {
    return r.json;
  }
  throw new LandError(
    r.status === 1 && r.json?.abandoned === false && text(r.json.reason)
      ? `git:land:abandon kept ${name}: ${r.json.reason}`
      : r.reason,
  );
}
