// The plan graph: the parents of each plan index row, its loops, and the
// overlap of two owned paths. Pure functions over values; queue.mjs reads the
// repos, and schema.mjs reports a loop as a finding.

import {
  basename,
  posix,
} from "node:path";
import { isObject } from "./path.mjs";

/** The ids of the plans a `requires` list names, by basename, each once. */
export function parentIds(requires) {
  const list = Array.isArray(requires) ? requires.filter((r) => typeof r === "string") : [];
  return [...new Set(list.map((r) => basename(r)))];
}

/** Each row's id with its parents that have a row, in row order. */
export function edgesOf(rows) {
  const list = (Array.isArray(rows) ? rows : []).filter((r) => isObject(r) && typeof r.id === "string");
  const ids = new Set(list.map((r) => r.id));
  return new Map(list.map((r) => [r.id, parentIds(r.requires).filter((p) => ids.has(p))]));
}

/** Every id that `next` reaches from `ids`, `ids` themselves left out unless reached. */
export function reach(ids, next) {
  const seen = new Set();
  const queue = [...ids];
  while (queue.length > 0) {
    for (const id of next(queue.shift())) {
      if (!seen.has(id)) {
        seen.add(id);
        queue.push(id);
      }
    }
  }
  return seen;
}

/**
 * The shortest loop that the edge from `id` to `parent` closes, from `id` and
 * each plan followed by its parent, or null when the edge is on no loop.
 */
export function loopThrough(edges, id, parent) {
  if (id === parent) {
    return [id];
  }
  const from = new Map([[parent, null]]);
  const queue = [parent];
  while (queue.length > 0) {
    const at = queue.shift();
    for (const next of edges.get(at) ?? []) {
      if (next === id) {
        const path = [];
        for (let n = at; n !== null; n = from.get(n)) {
          path.unshift(n);
        }
        return [id, ...path];
      }
      if (!from.has(next)) {
        from.set(next, at);
        queue.push(next);
      }
    }
  }
  return null;
}

/**
 * The loops of the rows, each a list of ids that starts at its first row.
 * Every link that is on a loop is in one of them. With `old`, the rows before
 * an edit, only the loops that the edit makes.
 */
export function loopsOf(rows, old = []) {
  const edges = edgesOf(rows);
  const before = edgesOf(old);
  const order = [...edges.keys()];
  const listed = new Set();
  const key = (a, b) => JSON.stringify([a, b]);
  const loops = [];
  for (const [id, parents] of edges) {
    for (const parent of parents) {
      if (listed.has(key(id, parent)) || before.get(id)?.includes(parent)) {
        continue;
      }
      const loop = loopThrough(edges, id, parent);
      if (loop === null) {
        continue;
      }
      loop.forEach((n, i) => listed.add(key(n, loop[(i + 1) % loop.length])));
      const first = loop.indexOf(order.find((n) => loop.includes(n)));
      loops.push([...loop.slice(first), ...loop.slice(0, first)]);
    }
  }
  return loops;
}

/** The text of one loop, as a finding and an unsatisfied entry give it. */
export function loopText(loop) {
  return `loop: ${loop.join(", ")}`;
}

/** The path an owned entry holds: itself, or the folder before its first wildcard. */
function heldPath(entry) {
  const wild = entry.search(/[*?[{]/);
  const held = wild < 0 ? entry : entry.slice(0, entry.lastIndexOf("/", wild) + 1);
  const path = posix.normalize(held).replace(/\/+$/, "");
  return path === "." ? "" : path;
}

/** Whether two owned entries overlap: equal, or one holds the other. */
export function overlaps(a, b) {
  const [x, y] = [heldPath(a), heldPath(b)];
  return x === y || x === "" || y === "" || x.startsWith(`${y}/`) || y.startsWith(`${x}/`);
}

/** The owned paths of a plan folder's index.json, its docs and gates units left out. */
export function ownedPaths(doc) {
  const units = Array.isArray(doc?.units) ? doc.units.filter(isObject) : [];
  const owns = units
    .filter((u) => !/-(?:docs|gates)\.md$/.test(String(u.file)))
    .flatMap((u) => (Array.isArray(u.owns) ? u.owns : []))
    .filter((o) => typeof o === "string");
  return [...new Set(owns)];
}
