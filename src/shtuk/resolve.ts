import { Fail } from "./fail.ts";
import { evalCond } from "./facts.ts";
import { compare, satisfies } from "./semver.ts";
function depsOf(p, facts, notes) {
  if (!p.pkg)
    return [];
  const out = Object.entries(p.pkg.requires).map(([id, range]) => ({ id, range, by: p.id }));
  if (p.pkg.kind === "set" || p.pkg.kind === "package")
    for (const inc of p.pkg.includes) {
      const v = evalCond(inc.when, facts);
      if (v.value === true)
        out.push({ id: inc.id, range: inc.range, by: p.id, soft: p.pkg.kind === "set" });
      else
        notes.push(`skipped ${inc.id} (included by ${p.id}): ${v.value === null ? "not decided: " : ""}${v.why.join("; ") || "condition"}`);
    }
  return out;
}
function choose(id, wants, lookup, installed, warnings, fresh) {
  const soft = wants.every((w) => w.soft);
  const ok = (v) => wants.every((w) => satisfies(v, w.range));
  const found = lookup(id);
  const have = installed[id];
  const fit = found.filter((c) => !c.yanked && ok(c.version)).sort((a, b) => compare(b.version, a.version))[0];
  if (have && ok(have) && !(fresh(id) && fit && compare(fit.version, have) > 0)) {
    const cand = found.find((c) => c.version === have);
    return { id, version: have, pkg: cand ? cand.load() : null, cand };
  }
  if (fit)
    return { id, version: fit.version, pkg: fit.load(), cand: fit };
  const asked = wants.map((w) => `${w.range} (by ${w.by})`).join(", ");
  if (soft) {
    warnings.push(`${id} is included but ${found.length ? `no version of it fits ${asked}` : "it was not found in any source"}: not installed`);
    return null;
  }
  throw new Fail(found.length ? `no version of ${id} satisfies ${asked}; available: ${found.map((c) => c.version + (c.yanked ? " (yanked)" : "")).join(", ")}` : `package ${id} was not found in any source (asked by ${wants.map((w) => w.by).join(", ")})`);
}
export function resolve(roots, lookup, facts, installed = {}, fresh = (_) => false) {
  let picks = new Map;
  for (let round = 0;round < 50; round++) {
    const wants = new Map, notes = [];
    const want = (d) => wants.set(d.id, [...wants.get(d.id) ?? [], d]);
    roots.forEach(want);
    for (const p of picks.values())
      depsOf(p, facts, notes).forEach(want);
    const next = new Map;
    for (const [id, ws] of [...wants].sort(([a], [b]) => a < b ? -1 : 1)) {
      const p = choose(id, ws, lookup, installed, notes, fresh);
      if (p)
        next.set(id, p);
    }
    if (next.size === picks.size && [...next].every(([id, p]) => picks.get(id)?.version === p.version))
      return { order: order(next, facts), notes };
    picks = next;
  }
  throw new Fail("the dependencies do not settle on one set of versions (a package asks for a version that changes what it asks for)");
}
function order(picks, facts) {
  const out = [], state = new Map;
  const visit = (id, path) => {
    if (state.get(id) === 2)
      return;
    if (state.get(id) === 1)
      throw new Fail(`a dependency cycle: ${[...path, id].join(" -> ")}`);
    state.set(id, 1);
    const p = picks.get(id);
    for (const d of depsOf(p, facts, []).sort((a, b) => a.id < b.id ? -1 : 1))
      if (picks.has(d.id))
        visit(d.id, [...path, id]);
    state.set(id, 2);
    out.push(p);
  };
  for (const id of [...picks.keys()].sort())
    visit(id, []);
  return out;
}
