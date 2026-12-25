#!/usr/bin/env node
// Read, write and validate the two JSON plan files: a plan folder's
// index.json and the plan index, docs/plans/index.json.
//
//   node plan.mjs get <file> [<path>] [--raw]
//   node plan.mjs set <file> <path> <value> [--json]
//   node plan.mjs append <file> <path> --json <value>
//   node plan.mjs remove <file> <path>
//   node plan.mjs rewave <file> <unit>=<wave>...
//   node plan.mjs validate <file>
//   node plan.mjs pick --branch <name> [--member-branch <name>]
//   node plan.mjs resolve <folder> --branch <name> [--member-branch <name>]
//   node plan.mjs graph [<folder>] --branch <name> [--member-branch <name>]
//   node plan.mjs claim <folder> --branch <name> [--member-branch <name>]
//                       [--worktree <path>]
//
// `get` prints the value at the path as JSON; --raw prints a string without
// quotes; no path prints the whole file. Its <file> may be `-`, which reads
// the JSON from stdin.
//
// Arguments are taken by position, so a <value> may be any string, one that
// starts with `--` included; a flag counts only where a usage line puts it.
//
// `set` sets one field: the value is a string, or JSON with --json. A missing
// key on an object is created, at the end of the object; a list entry must
// already exist. `append` adds one entry to the list at the path; an object
// entry must carry an `id` the list does not hold. An `append` to the `gaps` of
// a plan folder's file also refuses an entry with no `severity`, exit 1, and
// writes nothing; `validate` accepts an older entry without one. `remove`
// deletes the one list entry the path names by its `id`; it never removes a
// key of an object.
//
// `rewave` moves each named unit to its wave and rebuilds `waves` as
// W1 ... W<n> in one validated write, n the highest wave of any unit: an
// existing entry is kept as it is, a missing one is added pending with empty
// times, one above n is dropped. It runs only on a DRAFT or APPROVED plan
// folder, and refuses a move that touches a unit or a wave that is not
// `pending`, a wave it would drop that is not `pending`, and a wave from W1 to
// W<n> that no unit sits in, exit 1. It stamps no time; a call that moves no
// unit writes nothing.
//
// `set` of `units.<id>.status`, `waves.<id>.status`, `stages.<name>.state` or
// a plan index row's `status` stamps that entry's `started`/`ended` in the
// same write: running/RUNNING sets `started` if it is "" and clears `ended`;
// a final status (COMPLETE on a row) sets `ended`; APPROVED clears both;
// pending changes nothing. The time is PLAN_NOW if set, else now, as
// `new Date().toISOString()` prints it.
//
// A path is dot-separated keys. A segment that follows a list chooses the
// entry whose `id` equals the segment — `units.U3.status`, `gaps.G2.state`,
// `plans.2026-10-24-x.status`, `consent.merge`. A wrong id is an error,
// never a new entry.
//
// `validate` examines the file against its schema: a path ending in
// docs/plans/index.json is the plan index, any other is a plan folder's file.
// `set`, `append`, `remove` and `rewave` validate the result before they
// write, then write a temporary file in the same directory and rename it over
// the original, so an error leaves the file as it was. A write is
// JSON.stringify(value, null, 2) plus one newline, in the file's own key order.
//
// A loop in the `requires` lists of the plan index is a finding, `loop: <ids>`,
// its rows in order; a plan that names itself is a loop. `validate` reports
// each one; `set`, `append` and `remove` refuse only an edit that makes a loop
// that was not there.
//
// `pick`, `resolve`, `graph` and `claim` are the queue verbs (lib/queue.mjs), run from
// any directory inside the base repo or a member; each reads the plan index at
// the tip of the work branch, never the working copy, and prints one JSON
// object on stdout. `pick` prints {pick: {folder, kind}}, exit 0, or
// {nothing: [{folder, waits}]}, exit 1: the first plan that can start, by the
// date prefix of its folder, then its name. `resolve` prints {runnable, entries:
// [{entry, kind, satisfied, reason}]}, exit 0 when runnable, else 1. An entry
// that closes a loop is not satisfied, its reason `loop: <ids>`. `graph` reads
// only, and exits 0 also with a loop or an unknown parent. With no folder it
// prints {nodes: [{id, folder, kind, title, status, parents: [{id, satisfied,
// reason}], ready}], loops: [[id]]}. With a folder, read from the disk and
// with or without a row, it prints {parents: [{id, known, satisfied, reason}],
// loop: [id] or null, overlaps: [{id, folder, files: [{mine, theirs}]}],
// unread: [{id, reason}]}: overlaps are the APPROVED and RUNNING plans of the
// same repo that own a path the folder owns, its ancestors and descendants
// left out, and unread the ones whose folder cannot be read. `claim`
// runs the claim procedure of references/plan-index.md in the base's main
// checkout — the row RUNNING and the folder's run, landed on the work branch
// through bootstrap's git:land tasks (a worktree and branch, a commit, a merge,
// a push when the repo has an origin remote, then clean-up), never a direct commit; a
// member folder's run is a second landing on the member's work branch —
// and prints {claimed: true, commit[, warning]}, exit 0, or {claimed: false,
// kind, reason[, warning]}, exit 1, kind lost, busy (five conflicts in a row; the
// row still reads APPROVED), member-failed or failed — or kind
// pr, with url, branch and repo, when the work branch lands through a pull
// request (its landing is pr) and the claim waits on it.
// --branch names the base repo's work branch and is necessary; --member-branch
// names every member repo's work branch, necessary only when a verb reads a
// member. The tip is origin/<branch> when the repo has an origin remote, else
// the local <branch>. --worktree sets run.worktree in place of <dir>/<plan
// name>. For pick, resolve and graph, a repo with no tip, a folder with no row
// (resolve), one that cannot be read from the disk or that no repo of the
// product holds, or an id to print that is not a safe plan id (graph): exit 2.
// For all four, no vwf repo: exit 2.
//
// Exit 0 on success. Exit 1 on a validation error, one finding per line on
// stderr as `<file>: <path>: <message>`. Exit 2 on a usage error, a path the
// file cannot answer, or a missing or unparsable file.

import {
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import {
  basename,
  dirname,
  join,
} from "node:path";
import {
  append,
  get,
  isObject,
  PathError,
  remove,
  set,
  split,
} from "./lib/path.mjs";
import {
  claim,
  graph,
  pick,
  QueueError,
  resolve,
  resolveBase,
} from "./lib/queue.mjs";
import {
  isPlanIndex,
  SEVERITY,
  validate,
} from "./lib/schema.mjs";
import { YamlError } from "./lib/yaml.mjs";

const USAGE = `usage:
  plan.mjs get <file> [<path>] [--raw]
  plan.mjs set <file> <path> <value> [--json]
  plan.mjs append <file> <path> --json <value>
  plan.mjs remove <file> <path>
  plan.mjs rewave <file> <unit>=<wave>...
  plan.mjs validate <file>
  plan.mjs pick --branch <name> [--member-branch <name>]
  plan.mjs resolve <folder> --branch <name> [--member-branch <name>]
  plan.mjs graph [<folder>] --branch <name> [--member-branch <name>]
  plan.mjs claim <folder> --branch <name> [--member-branch <name>] [--worktree <path>]
`;

function usage(message) {
  process.stderr.write(`plan.mjs: ${message}\n${USAGE}`);
  process.exit(2);
}

function fail(file, path, message, code) {
  process.stderr.write(`${file}: ${path || "(file)"}: ${message}\n`);
  process.exit(code);
}

function load(file) {
  let text;
  try {
    text = readFileSync(file === "-" ? 0 : file, "utf8");
  } catch (e) {
    fail(file, "", `cannot read the file (${e.code ?? e.message})`, 2);
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    fail(file, "", `not valid JSON (${e.message})`, 2);
  }
}

function report(file, findings) {
  for (const f of findings) {
    process.stderr.write(`${file}: ${f.path}: ${f.message}\n`);
  }
  process.exit(1);
}

// `before` is the document as loaded, for the loops that were already there.
function write(file, doc, before) {
  const findings = validate(file, doc, before);
  if (findings.length > 0) {
    report(file, findings);
  }
  const tmp = join(dirname(file), `.${basename(file)}.${process.pid}.tmp`);
  try {
    writeFileSync(tmp, `${JSON.stringify(doc, null, 2)}\n`);
    renameSync(tmp, file);
  } catch (e) {
    rmSync(tmp, { force: true });
    fail(file, "", `cannot write the file (${e.code ?? e.message})`, 2);
  }
}

const FINAL = ["green", "failed", "unresolved", "skipped"];

// The `started`/`ended` stamp a `set` of a status path earns, in place on
// the entry the path names; any other path is left alone.
function stamp(file, doc, segments, value) {
  if (segments.length !== 3 || typeof value !== "string") {
    return;
  }
  const [list, , key] = segments;
  const onIndex = isPlanIndex(file);
  const known = onIndex
    ? list === "plans" && key === "status"
    : ((list === "units" || list === "waves") && key === "status")
      || (list === "stages" && key === "state");
  if (!known) {
    return;
  }
  const entry = get(doc, segments.slice(0, 2));
  if (!isObject(entry)) {
    return;
  }
  const now = process.env.PLAN_NOW || new Date().toISOString();
  if (value === "running" || value === "RUNNING") {
    if (!entry.started) {
      entry.started = now;
    }
    entry.ended = "";
  } else if (onIndex ? value === "COMPLETE" : FINAL.includes(value)) {
    entry.ended = now;
  } else if (onIndex && value === "APPROVED") {
    entry.started = "";
    entry.ended = "";
  }
}

function parseValue(file, path, raw, json) {
  if (!json) {
    return raw;
  }
  try {
    return JSON.parse(raw);
  } catch (e) {
    fail(file, path, `the --json value is not valid JSON (${e.message})`, 2);
  }
}

function at(file, path, action) {
  try {
    return action();
  } catch (e) {
    if (e instanceof PathError) {
      fail(file, path, e.message, e.code);
    }
    throw e;
  }
}

// Arguments are taken by position: a value is never read as a flag, so it
// may be any string, one starting with `--` included. A flag is recognised
// only where the verb's usage line puts one.
function parseArgs(verb, rest) {
  const flags = new Set();
  const flagsIn = (tokens, allowed) => {
    for (const t of tokens) {
      if (t !== allowed) {
        usage(
          t.startsWith("--")
            ? `${verb} takes no ${t}`
            : `${verb} takes too many arguments`,
        );
      }
      flags.add(t);
    }
  };
  switch (verb) {
    case "get": {
      const args = rest.filter((a) => a !== "--raw");
      if (rest.length > args.length) {
        flags.add("--raw");
      }
      const unknown = args.find((a) => a.startsWith("--"));
      if (unknown !== undefined) {
        usage(`get takes no ${unknown}`);
      }
      return { args, flags };
    }
    case "set":
      flagsIn(rest.slice(3), "--json");
      return { args: rest.slice(0, 3), flags };
    case "append":
      if (rest.length !== 4 || rest[2] !== "--json") {
        usage("append takes a file, a path and --json <value>");
      }
      flags.add("--json");
      return { args: [rest[0], rest[1], rest[3]], flags };
    case "remove":
      flagsIn(rest.slice(2), undefined);
      return { args: rest.slice(0, 2), flags };
    case "rewave": {
      const flag = rest.find((a) => a.startsWith("--"));
      if (flag !== undefined) {
        usage(`rewave takes no ${flag}`);
      }
      const pairs = rest.slice(1);
      if (pairs.length === 0) {
        usage("rewave takes a file and one <unit>=<wave> pair or more");
      }
      const seen = new Set();
      for (const p of pairs) {
        if (!/^[A-Za-z0-9_-]+=[1-9][0-9]*$/.test(p)) {
          usage(`rewave takes <unit>=<wave> pairs, not ${p}`);
        }
        const id = p.split("=")[0];
        if (seen.has(id)) {
          usage(`rewave names ${id} twice`);
        }
        seen.add(id);
      }
      return { args: rest, flags };
    }
    case "validate":
      flagsIn(rest.slice(1), undefined);
      return { args: rest.slice(0, 1), flags };
    default:
      usage(verb === undefined ? "no verb" : `unknown verb ${verb}`);
  }
}

// The queue verbs: one JSON object on stdout, exit 0 or 1 by the answer.
function queue(verb, rest) {
  const flags = { "--branch": undefined, "--member-branch": undefined, "--worktree": undefined };
  const args = [];
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a in flags) {
      const v = rest[i + 1];
      if (flags[a] !== undefined || (a === "--worktree" && verb !== "claim")) {
        usage(`${verb} takes ${a} at most once${a === "--worktree" ? ", and only claim takes it" : ""}`);
      }
      if (v === undefined || v === "" || v.startsWith("--")) {
        usage(a === "--worktree" ? "--worktree needs a repo-relative path" : `${a} needs a branch name`);
      }
      flags[a] = v;
      i++;
    } else if (a.startsWith("--")) {
      usage(`${verb} takes no ${a}`);
    } else {
      args.push(a);
    }
  }
  if (flags["--branch"] === undefined) {
    usage(`${verb} needs --branch <name>`);
  }
  const folder = args[0];
  if (verb === "pick" ? args.length > 0 : verb === "graph" ? args.length > 1 : args.length !== 1) {
    usage(
      verb === "pick"
        ? "pick takes no folder"
        : `${verb} takes ${verb === "graph" ? "at most " : ""}one folder`,
    );
  }
  const worktree = flags["--worktree"];
  const branches = { base: flags["--branch"], member: flags["--member-branch"] };
  try {
    const base = resolveBase(process.cwd());
    const result = verb === "pick"
      ? pick({ base, branches })
      : verb === "resolve"
      ? resolve({ base, folder, branches })
      : verb === "graph"
      ? graph({ base, folder, cwd: process.cwd(), branches })
      : claim({ base, folder, worktree, branches });
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    const ok = verb === "pick"
      ? result.pick !== undefined
      : verb === "resolve"
      ? result.runnable
      : verb === "graph" || result.claimed;
    process.exit(ok ? 0 : 1);
  } catch (e) {
    if (e instanceof QueueError || e instanceof YamlError) {
      process.stderr.write(`plan.mjs ${verb}: ${e.message}\n`);
      process.exit(2);
    }
    throw e;
  }
}

const [verb, ...rest] = process.argv.slice(2);
if (["pick", "resolve", "graph", "claim"].includes(verb)) {
  queue(verb, rest);
}
const { args, flags } = parseArgs(verb, rest);
const file = args[0];
if (file === undefined) {
  usage(`${verb} needs a file`);
}
if (file.startsWith("--")) {
  usage(`${verb} takes no ${file}`);
}
if (file === "-" && verb !== "get") {
  usage(`only get reads stdin; ${verb} needs a file path`);
}

switch (verb) {
  case "get": {
    if (args.length > 2) {
      usage("get takes a file and at most one path");
    }
    const path = args[1] ?? "";
    const doc = load(file);
    const value = at(file, path, () => get(doc, split(path)));
    process.stdout.write(
      flags.has("--raw") && typeof value === "string"
        ? `${value}\n`
        : `${JSON.stringify(value, null, 2)}\n`,
    );
    break;
  }
  case "set": {
    if (args.length !== 3) {
      usage("set takes a file, a path and a value");
    }
    const [, path, raw] = args;
    const doc = load(file);
    const before = structuredClone(doc);
    const value = parseValue(file, path, raw, flags.has("--json"));
    at(file, path, () => {
      set(doc, split(path), value);
      stamp(file, doc, split(path), value);
    });
    write(file, doc, before);
    break;
  }
  case "append": {
    if (args.length !== 3 || !flags.has("--json")) {
      usage("append takes a file, a path and --json <value>");
    }
    const [, path, raw] = args;
    const doc = load(file);
    const before = structuredClone(doc);
    const value = parseValue(file, path, raw, true);
    at(file, path, () => append(doc, split(path), value));
    if (
      path === "gaps"
      && !isPlanIndex(file)
      && isObject(value)
      && !Object.hasOwn(value, "severity")
    ) {
      fail(
        file,
        `gaps.${value.id}.severity`,
        `is missing; a new gap is one of ${SEVERITY.join(", ")}`,
        1,
      );
    }
    write(file, doc, before);
    break;
  }
  case "remove": {
    if (args.length !== 2) {
      usage("remove takes a file and a path");
    }
    const [, path] = args;
    const doc = load(file);
    const before = structuredClone(doc);
    at(file, path, () => remove(doc, split(path)));
    write(file, doc, before);
    break;
  }
  case "rewave": {
    if (isPlanIndex(file)) {
      usage(
        "rewave takes a plan folder's index.json; the plan index has no waves",
      );
    }
    const doc = load(file);
    const units = Array.isArray(doc.units) ? doc.units : [];
    const waves = Array.isArray(doc.waves) ? doc.waves : [];
    const entry = (id) => waves.find((w) => isObject(w) && w.id === id);
    const moves = [];
    for (const p of args.slice(1)) {
      const [id, wave] = p.split("=");
      const unit = units.find((u) => isObject(u) && u.id === id);
      if (unit === undefined) {
        fail(file, `units.${id}`, "is not a unit of this plan", 2);
      }
      if (unit.wave !== Number(wave)) {
        moves.push({ unit, from: unit.wave, to: Number(wave) });
      }
    }
    const refusals = [];
    const refuse = (path, message) => {
      if (!refusals.some((r) => r.path === path && r.message === message)) {
        refusals.push({ path, message });
      }
    };
    const state = isObject(doc.status) ? doc.status.state : undefined;
    if (state !== "DRAFT" && state !== "APPROVED") {
      refuse(
        "status.state",
        `is ${state}; rewave runs only on a DRAFT or APPROVED plan`,
      );
    }
    for (const { unit, from, to } of moves) {
      if (unit.status !== "pending") {
        refuse(
          `units.${unit.id}.status`,
          `is ${unit.status}; rewave moves only pending units`,
        );
      }
      const old = entry(`W${from}`);
      if (old !== undefined && old.status !== "pending") {
        refuse(
          `waves.W${from}.status`,
          `is ${old.status}; rewave moves no unit out of a wave that is not pending`,
        );
      }
      const next = entry(`W${to}`);
      if (next !== undefined && next.status !== "pending") {
        refuse(
          `waves.W${to}.status`,
          `is ${next.status}; rewave moves no unit into a wave that is not pending`,
        );
      }
    }
    for (const { unit, to } of moves) {
      unit.wave = to;
    }
    const placed = units
      .filter((u) => isObject(u) && Number.isInteger(u.wave))
      .map((u) => u.wave);
    const top = Math.max(0, ...placed);
    const want = Array.from({ length: top }, (_, i) => `W${i + 1}`);
    for (const w of waves) {
      if (isObject(w) && !want.includes(w.id) && w.status !== "pending") {
        refuse(
          `waves.${w.id}.status`,
          `is ${w.status}; rewave drops only a pending wave`,
        );
      }
    }
    for (let i = 1; i <= top; i++) {
      if (!placed.includes(i)) {
        refuse(`waves.W${i}`, "has no unit");
      }
    }
    if (refusals.length > 0) {
      report(file, refusals);
    }
    if (moves.length === 0) {
      break;
    }
    doc.waves = want.map((id) => entry(id) ?? { id, status: "pending", started: "", ended: "" });
    write(file, doc);
    break;
  }
  case "validate": {
    if (args.length !== 1) {
      usage("validate takes one file");
    }
    const findings = validate(file, load(file));
    if (findings.length > 0) {
      report(file, findings);
    }
    process.stdout.write(`${file}: valid\n`);
    break;
  }
}
