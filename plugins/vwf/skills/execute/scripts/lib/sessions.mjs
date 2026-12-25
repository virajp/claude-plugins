// The Claude sessions and the processes of this machine, as all.mjs and
// start.mjs read them. It writes nothing, and it calls `claude` for
// `agents --json --all` only.

import { spawnSync } from "node:child_process";
import { basename } from "node:path";

const MAX_OUTPUT = 64 * 1024 * 1024;
const AGENTS_TIMEOUT = 30_000;

/** Block this process for `ms`. */
export function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** Whether a process has this pid; one of another user counts. */
export function pidExists(pid) {
  if (!Number.isInteger(pid) || pid <= 0) {
    return false;
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
}

/** The stdout of ps, or null. One locale and time zone, so that two start times compare. */
function ps(args) {
  const r = spawnSync("ps", args, {
    encoding: "utf8",
    env: { ...process.env, LC_ALL: "C", TZ: "UTC" },
    maxBuffer: MAX_OUTPUT,
  });
  return r.status === 0 ? r.stdout : null;
}

/** The start time of a process, or null when ps does not give it. */
export function startedAt(pid) {
  return ps(["-o", "lstart=", "-p", String(pid)])?.trim().replace(/\s+/g, " ") || null;
}

/** The command line of a process, or "". */
export function commandOf(pid) {
  return ps(["-ww", "-o", "args=", "-p", String(pid)])?.trim() ?? "";
}

/** The pid of the nearest ancestor whose command has the basename claude, or null. */
export function claudePid() {
  const all = new Map();
  for (const line of (ps(["-A", "-o", "pid=,ppid=,comm="]) ?? "").split("\n")) {
    const m = line.match(/^\s*(\d+)\s+(\d+)\s+(.*?)\s*$/);
    if (m) {
      all.set(Number(m[1]), { parent: Number(m[2]), command: m[3] });
    }
  }
  const seen = new Set();
  for (let pid = process.ppid; all.has(pid) && !seen.has(pid); pid = all.get(pid).parent) {
    if (basename(all.get(pid).command) === "claude") {
      return pid;
    }
    seen.add(pid);
  }
  return null;
}

/** The rows of `claude agents --json --all`, or null when the command fails. */
export function agents() {
  const r = spawnSync("claude", ["agents", "--json", "--all"], {
    encoding: "utf8",
    maxBuffer: MAX_OUTPUT,
    stdio: ["ignore", "pipe", "ignore"],
    timeout: AGENTS_TIMEOUT,
  });
  if (r.status !== 0) {
    return null;
  }
  try {
    const rows = JSON.parse(r.stdout);
    return Array.isArray(rows) ? rows.filter((x) => x !== null && typeof x === "object") : null;
  } catch {
    return null;
  }
}

/** The rows of one session that have a live process; by the name when the id is empty. */
export function liveRows(rows, { session, name }) {
  return rows.filter((r) => (session ? r.sessionId === session : Boolean(name) && r.name === name) && pidExists(r.pid));
}

/** true, false, or null when the rows are not known: null is no proof of an end. */
export function isLive(rows, who) {
  return rows === null ? null : liveRows(rows, who).length > 0;
}
