/* The "types" template: the ontology of the base - which record types there are, how many, and what links them.
 * Built from the stats summary in data.js, nothing needs to be configured separately.
 *
 * layers:     [{id, title, hint, color}] - the layers (top folders of the base) in the needed order; the others at the end
 * skipTypes:  types not to show (service ones)
 * skipFields: fields whose links are not drawn (for example sourceDocs)
 * minCount:   do not draw links that occur less often
 * layout:     {columns, areas} - as in the canvas; the area of a region = the id of the layer
 */
(function () {
  const { h } = Lens;
  Lens.templates.types = function (cfg) {
    const ui = Lens.page(cfg);
    const S = Lens.data.stats;
    const skipT = new Set(cfg.skipTypes || []), skipF = new Set(cfg.skipFields || []);
    const types = Object.entries(S.types).filter(([t]) => !skipT.has(t));
    const layers = (cfg.layers || []).slice();
    for (const [, info] of types) if (!layers.find((l) => l.id === info.layer)) layers.push({ id: info.layer, title: info.layer });
    const grid = h("div", { class: "lx-canvas" });
    const layout = cfg.layout || {};
    grid.style.gridTemplateColumns = layout.columns || `repeat(${Math.min(layers.length, 5)}, minmax(230px, 1fr))`;
    if (layout.areas) grid.style.gridTemplateAreas = layout.areas.map((a) => `"${a}"`).join(" ");
    ui.main.append(grid);

    const nodeOf = {};
    const layerOf = {};
    for (const L of layers) {
      const list = types.filter(([, i]) => i.layer === L.id).sort((a, b) => b[1].count - a[1].count);
      if (!list.length) continue;
      const cards = list.map(([t, info]) => {
        const ti = Lens.typeInfo(t);
        const node = ti.collection || "type:" + t;
        nodeOf[t] = node;
        layerOf[t] = L.id;
        if (ti.collection && Lens.rec(ti.collection)) return Lens.card(ti.collection, { sub: () => ti.description, chips: [() => Lens.chip(t, "gray")], count: info.count });
        return h("div", { class: "lx-card", "data-node": node, "data-id": node },
          h("div", { class: "hd" }, h("i", { class: "lx-icon" }, "📄"), h("div", { class: "ttl" }, t), h("span", { class: "cnt" }, info.count)),
          h("div", { class: "sub" }, "A type without a collection"));
      });
      grid.append(Lens.region({ ...L, area: layout.areas ? L.id : null, count: list.length, body: h("div", { class: "lx-cards", "--cols": L.columns || 1 }, cards) }));
    }
    Lens.stack(grid, layout);

    // links of types: one arrow per pair of types, the fields in the caption
    const pairs = new Map();
    for (const rel of S.relations) {
      if (skipF.has(rel.field) || !nodeOf[rel.from] || !nodeOf[rel.to] || rel.from === rel.to) continue;
      if (rel.count < (cfg.minCount || 1)) continue;
      const key = rel.from + ">" + rel.to;
      const p = pairs.get(key) || { from: rel.from, to: rel.to, fields: [], count: 0 };
      p.fields.push(Lens.label(rel.from, rel.field));
      p.count += rel.count;
      pairs.set(key, p);
    }
    const kinds = {}, edges = [];
    for (const L of layers) kinds[L.id] = { label: "from: " + (L.title || L.id), color: L.color };
    for (const p of pairs.values()) edges.push({ from: nodeOf[p.from], to: nodeOf[p.to], kind: layerOf[p.from], label: `${p.fields.join(", ")} · ${p.count}` });
    const api = Lens.edges(grid, edges, { kinds });
    const counts = {};
    edges.forEach((e) => (counts[e.kind] = (counts[e.kind] || 0) + 1));
    for (const k of Object.keys(kinds)) if (!counts[k]) delete kinds[k];
    const total = types.reduce((s, [, i]) => s + i.count, 0);
    ui.showBar().append(...Lens.stats([["Types", types.length], ["Records", total], ["Links between types", edges.length]]));
    Lens.edgesPanel(ui, grid, kinds, api, counts, "hover");
    ui.main.classList.add("is-canvas");
    Lens.zoom(ui.main, grid);
  };
})();
