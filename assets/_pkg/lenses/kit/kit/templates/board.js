/* The "board" template: columns by the value of a field, cards in the columns.
 *
 * from/type/where/sort - which records to take
 * by        - the field to lay out into columns. If it is a link, a column is the target record
 * columns   - where to take the columns from if `by` is a link: {from, type, where, sort}; otherwise the options of the field
 * card      - {sub, chips, compact} for the cards
 * meters    - [{label, field}] - counters on the card: how many links are in the field of the record
 *             or {label, back: field} - how many records link to the card by this field
 * empty     - show empty columns (yes by default)
 *
 * From the live server (package live) a card can be dragged to another column: the field `by` (a choice or a phase) changes in the file.
 */
(function () {
  const { h } = Lens;
  Lens.templates.board = function (cfg) {
    const ui = Lens.page(cfg);
    const recs = Lens.query(cfg);
    const by = cfg.by;
    const cols = new Map();
    let colDefs;
    const type = cfg.type || (recs[0] && recs[0].type);
    // live server: a card can be dragged to another column - the field `by` gets the value of the column
    const live = !cfg.columns && Lens.liveCan && Lens.liveCan(type, by);
    if (cfg.columns) {
      colDefs = Lens.query(cfg.columns).map((c) => ({ key: c.id, rec: c }));
    } else {
      // columns are the options of a choice or the phases of a contour in order
      const ch = Lens.liveChoices ? Lens.liveChoices(type, by) : null;
      const s = type && Lens.propSchema(type, by);
      colDefs = ch ? ch.map((c) => ({ key: c.name, title: c.text, color: c.color }))
        : s && s.options ? s.options.map((o) => ({ key: o.name, title: o.label || o.name, color: o.color })) : [];
    }
    colDefs.forEach((c) => cols.set(c.key, { ...c, items: [] }));
    for (const r of recs) {
      let v = Lens.prop(r, by);
      for (const key of Array.isArray(v) ? v : [v]) {
        const k = key == null || key === "" ? "—" : key;
        if (!cols.has(k)) cols.set(k, { key: k, title: k === "—" ? "no value" : String(k), items: [] });
        cols.get(k).items.push(r);
      }
    }
    const meters = (r) => {
      const m = (cfg.meters || []).map((mt) => {
        const n = mt.back ? Lens.back(r.id, mt.back).length : Lens.targets(r.id, mt.field).length;
        return h("span", {}, mt.label + " ", h("b", {}, n));
      });
      return m.length ? h("div", { class: "lx-meter" }, m) : null;
    };
    const board = h("div", { class: "lx-board" });
    for (const c of cols.values()) {
      if (!c.items.length && cfg.empty === false) continue;
      const head = c.rec
        ? h("div", { class: "ch", onclick: () => Lens.open(c.rec.id) }, Lens.icon(c.rec), c.rec.title, h("span", { class: "n" }, c.items.length))
        : h("div", { class: "ch" }, c.color ? Lens.chip(c.title, c.color, "dot") : c.title, h("span", { class: "n" }, c.items.length));
      const desc = c.rec ? Lens.summary(c.rec, cfg.columns.sub) : "";
      const col = h("div", { class: "lx-col", "data-key": c.key }, head, desc ? h("div", { class: "cd" }, desc) : null,
        c.items.map((r) => {
          const card = Lens.card(r.id, { ...(cfg.card || {}), extra: meters(r) });
          return live ? Lens.liveDraggable(card) : card;
        }),
        c.items.length ? null : h("div", { class: "lx-empty" }, "Empty"));
      if (live) Lens.liveDropZone(col, by, c.key === "—" ? null : c.key);
      board.append(col);
    }
    ui.main.append(board);
    ui.showBar().append(...Lens.stats([["Cards", recs.length], ["Columns", cols.size]]));
  };
})();
