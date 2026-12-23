/* The "canvas" template: regions with cards on a grid and arrows by link fields.
 *
 * layout:   {columns: "1fr 1fr ...", areas: ["a b c", "a d c"]}   - the CSS grid of the regions (areas may be omitted)
 * regions:  [{id, title, hint, color, from, type, where, not, sort, group, columns, card, area}]
 *           columns: auto (or units: auto with card.size) - the columns are counted by the "no long rows" rule, Lens.gridCols.
 *           from is the folder of records, type is the type, where/not filter by fields, group is the field for subgroups,
 *           name/notName is a mask of the record file name ("integrations-*"),
 *           card is {sub, chips, compact, mono, full, art} for the cards of the region; art is a field with the path to the card picture; ratio is the aspect ratio of the card ("3/2"); size is the card sizes s/m/l ("auto" - by the text length),
 *           then the region has units, its width in grid cells (s is 2 cells, m is 3, l is 4; a cell is 103 pixels); full is the whole card text, without cutting; mono is a monospace line from linked records:
 *           {back: usedBy, where: {status: taken}} - for example, the libraries of a component. A record goes to the first suitable region.
 *           linked: true - take only records linked to those already placed (the regions go in order).
 *           regions + layout - a frame: inside it a grid of its own with regions of its own (server → platform, agent...), any nesting.
 *           the layout of a frame understands columns, areas and stacks. plain: true - a frame without an outline and a title, only the layout.
 * surface:  "paper" - the regions are white (the color stays in the top strip and the title), the cards have a barely visible tint of the region
 *           and are raised by a shadow; works with the atlas look.
 * layout.rows: [[area, area, ...], ...] - rows of areas from top to bottom instead of a fixed grid: each row shares the width
 *           by the content, so the areas of a row come out about equally tall and nothing sticks out or leaves an empty sheet;
 *           the canvas is as wide as the window, without scaling. With it a frame takes layout: {flow: columns} - its sections
 *           stand in columns of the width layout.width (300 pixels by default) and fill them top to bottom without holes.
 * layout.groups: {name: [region, [region, region]]} - a stack of regions under one name in areas: the regions go one under another
 *           without gaps, a nested list stands in a row.
 * tree:     on a region - the name of the field "belongs to": the region is drawn as a tree from left to right. The roots are the records of the region without a parent,
 *           to the right of each are the records that refer to it by this field, to any depth; the order is by sort
 *           (sort: title - by title). Roots that nobody belongs to lie in a grid under the tree.
 *           flow: down - a tree from top to bottom: the root on top, its children in a row under it; spread: N is how many levels spread in a row
 *           (1 by default), deeper the children stand in a column with an indent; a record field kids: stack puts its branch in a column earlier. A record field color paints its branch.
 *           fold: N - branches deeper than N levels are folded (0 - only the roots are visible), they unfold by a button with the number of those inside;
 *           a folded branch builds its cards when first unfolded. More than eight leaves to the right of a card stand in a grid;
 *           columns: N on a tree from left to right puts more than eight roots into up to N columns.
 *           columns: N on a tree from top to bottom puts all its roots, with a branch or without, into a grid of N columns in their order;
 *           each branch unfolds under its root, and the area is as wide as that grid.
 * fold:     true | false on a region that is not a tree - the region opens and folds by a click on its title; folded, it shows a strip of
 *           its pictures and the number of its cards, and builds its cards only when first opened (a canvas of thousands stays fast).
 *           true starts folded. The side panel gets "Sections: Folded / Open" for all foldable regions; the choice is remembered.
 * modes:    [{id, label, card, columns, areas, units}] - card views with a switch in the side panel ("Cards"):
 *           card is appended to the card of each region, columns and areas replace the layout, units: {region: cells} - the width of a region.
 *           mode is the id of the default view; the reader's choice is remembered for this lens.
 * look:     "map" - the map look: light regions with frames, dashed for the proposed (status: proposed / candidate).
 *           "spec" - a blueprint: nodes in a thin frame without icons, groups with an uppercase caption, right-angle arrows.
 *           "atlas" - a colored blueprint: regions with a pastel fill, a colored strip on top and an icon (the icon of the region),
 *           white cards with the record icon, compact cards as plates in a row, right-angle arrows.
 * route:    "ortho" - right-angle arrows (the default for spec).
 * edges:    [{field, label, color, dash, from, to, reverse, id}]
 *           An arrow is drawn if a record field from the region `from` (or any) refers to a record
 *           on the canvas (in the region `to`, if set). reverse turns the arrow around.
 * show:     "all" | "hover" - links are visible always or only on hover.
 * summary:  N - in the atlas look the summary arrows join the frames N levels from the outside (1 - the outermost frames)
 *           instead of the innermost regions: one arrow "area → area" with the number of links.
 * counters: [[caption, number], ...] - counters in the "Overview" section of the side panel (instead of "Cards / Links").
 * list:     {title, hint, groups: [{title, color, ids}], card} - the record cards under the canvas, in groups;
 *           card is as in a region (sub, chips, mono). Without groups all records of the canvas form one group.
 * fit:      "width" - if the canvas is wider than the window, shrink it to the window width on opening (not below 67%).
 * areaMax:  the ceiling of the width of a region and a card, pixels or a CSS length (720px in the kit): raise it when the regions
 *           go across the whole width of a wide canvas.
 * hug:      true on a region - the region is as wide as its content and stands in the middle of its grid cell,
 *           and does not stretch over it (for example, a row of cards over wider frames).
 * A guide with an example: patterns/map.md.
 */
(function () {
  const { h } = Lens;
  Lens.templates.canvas = function (cfg) {
    const ui = Lens.page(cfg);
    look = cfg.look || null;
    const grid = h("div", { class: "lx-canvas" + (cfg.look ? " lx-look-" + cfg.look : "") + (cfg.surface ? " lx-surface-" + cfg.surface : "") });
    // areaMax is the ceiling of the width of a region and a card on this canvas (--block-max in the kit, 720px)
    if (cfg.areaMax != null) grid.style.setProperty("--block-max", typeof cfg.areaMax === "number" ? cfg.areaMax + "px" : String(cfg.areaMax));
    // card views: a switch in the side panel; a view appends the card options of the regions and may give a layout of its own
    const modes = Array.isArray(cfg.modes) ? cfg.modes : [];
    const modeKey = Lens.prefs.lens("mode");
    const mode = modes.find((m) => m.id === Lens.store.get(modeKey, cfg.mode || null)) || modes.find((m) => m.id === cfg.mode) || modes[0] || null;
    let layout = cfg.layout || {};
    // foldable regions: the side panel opens or folds them all; the reader's choice is remembered for this lens
    const foldKey = Lens.prefs.lens("sections");
    foldables = [];
    foldAll = { folded: true, open: false }[Lens.store.get(foldKey, null)];
    if (foldAll === undefined) foldAll = null;
    let regions = cfg.regions || [];
    if (mode) {
      if (mode.columns) layout = { ...layout, columns: mode.columns };
      if (mode.areas) layout = { ...layout, areas: mode.areas };
      // the view reaches the regions inside frames too
      const apply = (r) => ({ ...r, card: { ...(r.card || {}), ...(mode.card || {}) }, ...(mode.units && mode.units[r.id] != null ? { units: mode.units[r.id] } : {}),
        ...(r.regions ? { regions: r.regions.map(apply) } : {}) });
      regions = regions.map(apply);
    }
    if (modes.length > 1) ui.section("Cards", Lens.segmented(modes.map((m) => [m.id, m.label || m.id]), mode.id, (v) => {
      Lens.store.set(modeKey, v);
      try { localStorage.removeItem(Lens.prefs.lens("view")); } catch (e) { /* storage is closed: the view just will not reset */ }
      location.reload();
    }));
    // counters are in the side panel ("Overview"), fixed: the canvas under them moves and scales
    if (cfg.counters) ui.showBar().append(...Lens.stats(cfg.counters));
    ui.main.append(grid);

    const placed = new Map(); // record id → region id
    fill(grid, regions, layout, placed);
    if (foldables.length) ui.section("Sections", Lens.segmented([["folded", "Folded"], ["open", "Open"]],
      foldAll == null ? (foldables.every((b) => b.start) ? "folded" : "open") : foldAll ? "folded" : "open", (v) => {
        Lens.store.set(foldKey, v);
        for (const b of foldables) b.fold(v === "folded");
      }));
    Lens.stack(grid, layout);
    // layout.groups are named stacks inside the areas layout: {name: [region, [region, region], ...]}.
    // The name is put into areas; the regions of the stack go one under another without gaps, a nested list goes in a row.
    if (layout.groups && !layout.stacks) for (const [name, items] of Object.entries(layout.groups)) {
      const take = (id) => { const el = grid.querySelector(`:scope > [data-region="${id}"]`); if (el) el.style.gridArea = ""; return el; };
      const col = h("div", { class: "lx-stack lx-group", style: { gridArea: name } });
      for (const item of items) {
        if (!Array.isArray(item)) { const el = take(item); if (el) col.append(el); continue; }
        const row = h("div", { class: "lx-stackrow" }, item.map(take).filter(Boolean));
        if (row.children.length) col.append(row);
      }
      if (col.children.length) grid.append(col);
    }
    if (cfg.look === "spec" || cfg.look === "atlas") ui.section("Nodes", h("div", { class: "lx-legend-spec" },
      h("div", {}, h("i"), "planned"), h("div", {}, h("i", { class: "p" }), "proposed"), h("div", {}, h("i", { class: "d" }), "already done, exists or taken")));
    if (cfg.look === "map") ui.section("Frames", h("div", { class: "lx-hint" },
      "A solid frame is planned, dashed is proposed, green is already done. Big dashed frames show where it lives (the server, the outside world)."));

    const { edges, kinds, counts } = Lens.fieldEdges(placed, cfg.edges);
    // summary arrows between regions: in the atlas look they are always there, except show: hover - then the canvas has only the arrows of the card under the cursor
    const areas = (cfg.look === "atlas" || cfg.show === "areas") && cfg.show !== "hover";
    if (areas) grid.querySelectorAll("[data-region]").forEach((el) => { el.dataset.node = "@" + el.dataset.region; });
    // summary: N - the summary arrows join the frames N levels from the outside (1 - the outermost frames), not the innermost regions
    const upTo = new Map();
    if (areas && cfg.summary) grid.querySelectorAll("[data-region]").forEach((el) => {
      const chain = [];
      for (let p = el; p && p !== grid; p = p.parentElement) if (p.dataset && p.dataset.region) chain.unshift(p.dataset.region);
      upTo.set(el.dataset.region, chain[Math.min(+cfg.summary, chain.length) - 1]);
    });
    const sumPlaced = upTo.size ? new Map([...placed].map(([id, reg]) => [id, upTo.get(reg) || reg])) : placed;
    const api = Lens.edges(grid, areas ? edges.concat(Lens.areaEdges(edges, sumPlaced)) : edges, { kinds, route: cfg.route || (cfg.look === "spec" || cfg.look === "atlas" ? "ortho" : null) });
    if (!cfg.counters) ui.showBar().append(...Lens.stats([["Cards", placed.size], ["Links", edges.length]]));
    Lens.edgesPanel(ui, grid, kinds, api, counts, cfg.show || (areas ? "areas" : "all"), areas);
    ui.main.classList.add("is-canvas");
    Lens.backgroundPanel(ui, ui.main);
    const zoom = Lens.zoom(ui.main, grid, { pan: true });
    if (layout.rows) rowsLayout(grid, layout, ui.main, zoom);
    if (cfg.list) ui.main.append(listBelow(cfg.list, placed));
    if (cfg.fit === "width") {
      const fitWidth = () => {
        const room = ui.main.clientWidth, need = grid.scrollWidth;
        if (!zoom.restored && zoom.get() === 1 && need > room + 1) { zoom.set(Math.max(0.67, Math.floor((room / need) * 100) / 100)); zoom.home(); }
      };
      requestAnimationFrame(fitWidth);
    }
    Lens.emit("ready", { grid, placed, edges, api });
  };

  // the cards under the canvas: groups with a title and a counter, the cards in a grid by the window width
  function listBelow(list, placed) {
    const groups = list.groups || [{ ids: [...placed.keys()] }];
    const card = { node: false, ...(list.card || {}) };
    return h("section", { class: "lx-list" },
      list.title ? h("h2", {}, list.title) : null,
      list.hint ? h("p", { class: "lx-list-hint" }, list.hint) : null,
      groups.filter((g) => g.ids && g.ids.length).map((g) => {
        const t = Lens.tone(g.color);
        return h("div", { class: "lx-list-group", ...t },
          g.title ? h("div", { class: "lx-list-gh" }, h("i", {}), h("span", { class: "t" }, g.title), h("span", { class: "n" }, String(g.ids.length))) : null,
          h("div", { class: "lx-cards lx-list-cards" }, g.ids.filter((id) => Lens.rec(id)).map((id) => Lens.card(id, card))));
      }));
  }

  // lays the regions out into a container; a region with regions is a frame with a grid of its own inside (the layout of the frame)
  function fill(container, regions, layout, placed) {
    if (layout.flow === "columns") container.classList.add("lx-colflow");
    else container.style.gridTemplateColumns = layout.columns || `repeat(${regions.length}, minmax(220px, 1fr))`;
    if (layout.areas && !layout.rows) container.style.gridTemplateAreas = layout.areas.map((a) => `"${a}"`).join(" ");
    for (const reg of regions) {
      const area = layout.areas && !layout.rows ? reg.area || reg.id : null;
      const own = !reg.regions || reg.from || reg.type || reg.ids;
      let recs = own ? Lens.query(reg).filter((r) => !placed.has(r.id)) : [];
      if (reg.linked) recs = recs.filter((r) => isLinked(r.id, placed));
      // only records without a parent stand in the roots of a tree: whoever has a parent comes with it, in whatever region it stands
      if (reg.tree) recs = withKids(recs.filter((r) => !Lens.targets(r.id, reg.tree).some((t) => t !== r.id && Lens.rec(t))), reg.tree, placed);
      recs.forEach((r) => placed.set(r.id, reg.id));
      if (!reg.regions) {
        // fold: true or false on a region that is not a tree - the region folds by a click on its title; a folded region
        // shows a strip of its pictures and builds its cards only when it is first opened, so a canvas of thousands stays fast
        const foldable = !reg.tree && typeof reg.fold === "boolean" && recs.length > 0;
        const body = foldable ? foldBody(reg, recs) : regionBody(reg, recs);
        const sec = Lens.region({ ...reg, class: (reg.hug ? "lx-hug " : "") + (foldable ? "lx-foldable " : "") + (reg.class || ""), area, count: recs.length, body });
        if (foldable) {
          const head = sec.querySelector(".rh");
          head.setAttribute("role", "button");
          head.title = "Open or fold the section";
          head.addEventListener("click", (e) => { e.stopPropagation(); body.fold(!sec.classList.contains("folded")); });
          body.section = sec;
          body.fold(body.start);
          foldables.push(body);
        }
        container.append(sec);
        continue;
      }
      const inner = h("div", { class: "lx-subgrid" });
      const before = placed.size;
      fill(inner, reg.regions, reg.layout || {}, placed);
      Lens.stack(inner, reg.layout);
      const body = recs.length ? [regionBody(reg, recs), inner] : [inner];
      container.append(Lens.region({ ...reg, class: "lx-frame " + (reg.plain ? "lx-plain " : "") + (reg.hug ? "lx-hug " : "") + (reg.class || ""), area, count: reg.count === false ? null : placed.size - before + recs.length, body }));
    }
  }

  // a tree region: to the records of the region we add all that refer to them by the field tree ("belongs to"), to any depth
  function withKids(roots, field, placed) {
    const out = [], seen = new Set();
    const walk = (r) => {
      if (!r || seen.has(r.id) || placed.has(r.id)) return;
      seen.add(r.id); out.push(r);
      Lens.back(r.id).filter((b) => b.field === field).forEach((b) => walk(Lens.rec(b.id)));
    };
    roots.forEach(walk);
    return out;
  }
  // a tree from left to right: a card, to the right of it a column of those who belong to it; the lines are drawn by CSS
  function treeBody(reg, recs, card, cards) {
    const ids = new Set(recs.map((r) => r.id)), kids = new Map(), roots = [];
    const ord = (r) => +Lens.prop(r, reg.sort || "order") || 0;
    const by = reg.sort === "title" ? (a, b) => String(a.title).localeCompare(String(b.title), "ru") : (a, b) => ord(a) - ord(b);
    // fold: N - branches deeper than N levels are folded (0 - only the roots are visible); a folded branch has a button with the number of all inside
    const fold = reg.fold == null ? null : +reg.fold;
    const inside = (id) => (kids.get(id) || []).reduce((n, k) => n + 1 + inside(k.id), 0);
    for (const r of recs) {
      const p = Lens.targets(r.id, reg.tree).find((t) => t !== r.id && ids.has(t));
      if (!p) { roots.push(r); continue; }
      if (!kids.has(p)) kids.set(p, []);
      kids.get(p).push(r);
    }
    // flow: down - a tree from top to bottom: the top spread levels spread in a row, deeper the children stand in a column under the parent.
    // A record may have a field color: its branch is painted in this color.
    const down = reg.flow === "down", spread = reg.spread == null ? 1 : +reg.spread;
    // a record with the field kids: stack puts its branch in a column before the level spread
    const node = (r, depth, forced) => {
      const k = (kids.get(r.id) || []).sort(by);
      const stacked = down && (forced || depth >= spread || (r.props && r.props.kids === "stack"));
      const tone = down && r.props && typeof r.props.color === "string" ? Lens.tone(r.props.color) : {};
      const head = down ? h("div", { class: "lx-thead" }, Lens.card(r.id, card)) : Lens.card(r.id, card);
      const el = h("div", { class: "lx-tnode" + (stacked ? " lx-tstack" : ""), ...tone }, head);
      if (!k.length) return el;
      // a folded branch builds its cards only when it is first unfolded: a tree of thousands of records stays fast.
      // Many leaves to the right of a card stand in a grid of up to four columns, not in one long column.
      const leaves = !down && k.length > 8 && k.every((c) => !kids.has(c.id));
      let box = null;
      const grow = () => {
        if (box) return;
        box = h("div", { class: "lx-tkids" + (stacked ? " lx-stackkids" : "") + (leaves ? " lx-tleaves" : ""),
          style: leaves ? { "--leafcols": String(Math.min(4, Math.ceil(k.length / 10))) } : {} }, k.map((c) => node(c, depth + 1, stacked)));
        el.append(box);
      };
      if (fold != null) {
        const n = inside(r.id);
        const btn = h("button", { class: "lx-tfold", type: "button", title: "Unfold or fold the branch" });
        const set = (f) => { if (!f) grow(); el.classList.toggle("folded", f); btn.textContent = f ? "+" + n : "−"; };
        btn.addEventListener("click", (e) => { e.stopPropagation(); set(!el.classList.contains("folded")); Lens.emit("relayout"); });
        set(depth >= fold);
        (down ? head : el).append(btn);
      } else grow();
      return el;
    };
    // roots that nobody belongs to do not drag a branch behind them: they lie in an ordinary grid under the tree, not in a long column
    roots.sort(by);
    const grown = roots.filter((r) => kids.has(r.id)), alone = roots.filter((r) => !kids.has(r.id));
    if (!grown.length) return cards(alone);
    // columns: N on a tree from top to bottom - all the roots, with a branch or without, stand in a grid of N columns in their
    // order, each branch unfolding under its own root (a canvas of concepts, each with its packages)
    if (down && +reg.columns > 1) {
      const n = Math.min(+reg.columns, roots.length);
      return h("div", { class: "lx-tree lx-down lx-tcols", style: { "--tcols": String(n) } }, roots.map((r) => node(r, 0)));
    }
    // columns: N on a tree from left to right - more than eight roots stand in N columns instead of one long column
    const cols = !down && +reg.columns > 1 && grown.length > 8 ? Math.min(+reg.columns, Math.ceil(grown.length / 6)) : 0;
    return h("div", { class: "lx-treewrap" }, h("div", { class: "lx-tree" + (down ? " lx-down" : "") + (cols ? " lx-tcols" : ""),
      style: cols ? { "--tcols": String(cols) } : {} }, grown.map((r) => node(r, 0))), alone.length ? cards(alone) : null);
  }

  // layout.rows: the areas go in rows; the width of a row is shared by the content of its areas (see balanceRows)
  function rowsLayout(grid, layout, scroller, zoom) {
    grid.classList.add("lx-rows");
    grid.style.gridTemplateColumns = ""; grid.style.gridTemplateAreas = "";
    const byId = {};
    grid.querySelectorAll(":scope > [data-region]").forEach((el) => { byId[el.dataset.region] = el; el.style.gridArea = ""; });
    const used = new Set();
    for (const ids of layout.rows) {
      const row = h("div", { class: "lx-arow" });
      for (const id of ids) if (byId[id]) { row.append(byId[id]); used.add(id); }
      if (row.children.length) grid.append(row);
    }
    // an area the rows forgot still gets a row of its own, at the bottom
    for (const id in byId) if (!used.has(id)) grid.append(h("div", { class: "lx-arow" }, byId[id]));
    const colw = +layout.width || 300;
    // Rows use the whole viewport. Opening an overlay sheet leaves card layout and pan untouched.
    let last = 0;
    const run = () => {
      const w = Math.max(colw * 3, scroller.clientWidth - 24);
      if (!scroller.clientWidth) return;
      if (w !== last) { last = w; grid.style.width = w + "px"; }
      balanceRows(grid, colw);
    };
    // the balance runs once for a burst of signals (opening all sections sends one per section) and before the arrows,
    // which are redrawn in the next frame
    let queued = false;
    Lens.on("relayout", () => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; run(); }); });
    let t = 0;
    const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => { const before = last; run(); if (last !== before) Lens.emit("relayout"); }, 80); });
    ro.observe(scroller);
    run();
    zoom.home();
  }

  /**
   * Shares the width of each row of areas by their content. First every area is measured in one column of the standard
   * width (the sum of the heights of its sections); then columns are added one by one to the area that is tallest per
   * column while the row has room. An area with c columns grows by c, so the spare width is shared in the same proportion.
   */
  function balanceRows(grid, colw) {
    const subOf = (a) => a.querySelector(":scope > .lx-subgrid.lx-colflow");
    const px = (v) => parseFloat(v) || 0;
    const cardMax = px(getComputedStyle(grid).getPropertyValue("--lx-card-max")) || 360;
    // an area without sections holds its cards right inside: they take the columns the way sections do
    const cardsOf = (a) => (subOf(a) ? null : a.querySelector(":scope > .lx-cards, :scope > .lx-rfold > .lx-cards"));
    const rows = [...grid.querySelectorAll(":scope > .lx-arow")].map((row) => ({ row, info: [...row.children].map((a) => ({ a, s: subOf(a), k: cardsOf(a), c: 1 })) }));
    // reads and writes go in separate passes: the page is laid out once to measure, not once per area
    for (const { info } of rows) for (const it of info) {
      const cs = getComputedStyle(it.a);
      it.o = px(cs.paddingLeft) + px(cs.paddingRight) + px(cs.borderLeftWidth) + px(cs.borderRightWidth);
      it.gap = it.s ? px(getComputedStyle(it.s).columnGap) : 0;
      // an area that holds a grid of tree roots (a tree with columns) is as wide as that grid: its cards keep their size
      it.t = it.s || it.k ? null : it.a.querySelector(".lx-tree.lx-tcols");
    }
    for (const { info } of rows) for (const it of info) {
      it.a.style.flex = `0 0 ${it.o + colw}px`;
      if (it.s) it.s.style.columnCount = "1";
      if (it.k) it.k.style.setProperty("--lx-cols", "1");
    }
    for (const r of rows) {
      r.room = r.row.clientWidth - px(getComputedStyle(r.row).columnGap) * (r.info.length - 1);
      for (const it of r.info) {
        const kids = it.s ? [...it.s.children] : [];
        // the areas of a row are stretched to one height: an area without sections is measured by its cards
        it.w = kids.length ? kids.reduce((n, k) => n + k.offsetHeight + px(getComputedStyle(k).marginBottom), 0) : it.k ? it.k.offsetHeight : it.a.offsetHeight;
        if (it.t) it.fixed = it.o + it.t.scrollWidth;
        it.max = it.t ? 1 : it.s ? Math.max(1, kids.length) : it.k ? Math.max(1, it.k.children.length) : 1;
        // the tallest section stays in one column: a column is added only while it makes the area shorter
        it.tall = kids.length ? Math.max(...kids.map((k) => k.offsetHeight)) : 0;
        if (it.k) it.gap = px(getComputedStyle(it.k).columnGap);
      }
    }
    for (const { info, room } of rows) {
      const width = (it, c) => it.fixed || it.o + c * colw + (c - 1) * it.gap;
      let used = info.reduce((n, it) => n + width(it, 1), 0);
      for (;;) {
        let best = null;
        for (const it of info) {
          if (it.c >= it.max || used - width(it, it.c) + width(it, it.c + 1) > room) continue;
          if (it.s && it.w / it.c <= it.tall * 1.05) continue;
          const h = (x) => Math.max(x.tall, x.w / x.c);
          if (!best || h(it) > h(best)) best = it;
        }
        if (!best) break;
        used += colw + best.gap;
        best.c++;
      }
      for (const it of info) {
        it.a.style.flex = it.fixed ? `0 0 ${it.fixed}px` : `${it.c} 1 ${width(it, it.c)}px`;
        if (it.fixed) { it.a.style.maxWidth = ""; continue; }
        // an area grows with the row only until its columns reach the widest card: a wider place gets no longer cards
        it.a.style.maxWidth = `${it.o + it.c * cardMax + (it.c - 1) * it.gap}px`;
        if (it.s) it.s.style.columnCount = String(it.c);
        if (it.k) it.k.style.setProperty("--lx-cols", String(it.c));
      }
    }
  }

  // whether a record is linked to something that already lies on the canvas (in either direction)
  function isLinked(id, placed) {
    if (Lens.links(id).some((l) => placed.has(l.id))) return true;
    return Lens.back(id).some((b) => b.field !== "body" && placed.has(b.id));
  }

  let look = null;
  // the foldable regions of the canvas and the reader's choice for all of them (null - as each region says)
  let foldables = [], foldAll = null;

  // the body of a foldable region: a strip of up to twelve pictures and the number when folded, the cards when open
  function foldBody(reg, recs) {
    const card = { ...(reg.card || {}) };
    const box = h("div", { class: "lx-rfold" });
    const arts = card.art ? recs.map((r) => r.props && r.props[card.art]).filter((a) => typeof a === "string") : [];
    const peek = h("button", { class: "lx-peek", type: "button", title: "Open the section" },
      [...new Set(arts)].slice(0, 12).map((a) => h("img", { src: new URL(a.replace(/^\/+/, ""), Lens.rootHref).href, alt: "", loading: "lazy", draggable: "false" })),
      h("span", { class: "n" }, "Show " + recs.length));
    peek.addEventListener("click", (e) => { e.stopPropagation(); box.fold(false); });
    box.append(peek);
    let built = null;
    box.start = foldAll == null ? reg.fold : foldAll;
    box.fold = (f) => {
      if (!f && !built) { built = regionBody(reg, recs); box.append(built); }
      if (box.section) box.section.classList.toggle("folded", f);
      Lens.emit("relayout");
    };
    return box;
  }

  function regionBody(reg, recs) {
    const card = { ...(look === "atlas" ? { icon: "own" } : {}), ...(reg.card || {}) };
    // card.size - cards of three sizes on a grid of small cells: s takes 2×2 cells, m 3×3, l 4×4; units is the width of a region in cells
    // columns: auto and units: auto - the "no long rows" rule (Lens.gridCols): a grid close to a square, a row no longer than four cards
    const cells = { s: 2, m: 3, l: 4 }[card.size] || 3;
    const cols = (list) => (reg.columns === "auto" || reg.units === "auto" ? Lens.gridCols(list.length) : reg.columns || 1);
    const cards = (list) => h("div", { class: "lx-cards" + (card.size ? " lx-sized" : ""), "--cols": cols(list), "--units": card.size ? (reg.units === "auto" ? cols(list) * cells : reg.units || cols(list) * 3) : null },
      list.map((r) => Lens.card(r.id, card)));
    if (!recs.length) return h("div", { class: "lx-empty" }, "Empty so far");
    if (reg.tree) return treeBody(reg, recs, card, cards);
    if (!reg.group) return cards(recs);
    if (reg.groupLayout === "row") {
      // the groups stand side by side in columns, in each of them short rows by reg.rows in a column
      const rows = reg.rows || 10, groups = new Map();
      for (const r of recs) { const v = Lens.prop(r, reg.group); const k = Array.isArray(v) ? v[0] : v; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
      return h("div", { class: "lx-grprow" }, [...groups].map(([k, list]) => {
        const o = Lens.option(list[0].type, reg.group, k);
        return h("div", { class: "lx-grpcol" },
          h("div", { class: "grp" }, h("span", {}, o ? o.text : k || "no value"), h("span", { class: "n" }, String(list.length))),
          h("div", { class: "lx-cards", "--cols": Math.ceil(list.length / rows) }, list.map((r) => Lens.card(r.id, card))));
      }));
    }
    const groups = new Map();
    for (const r of recs) {
      const v = Lens.prop(r, reg.group);
      const key = Array.isArray(v) ? v[0] : v;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    }
    const out = [];
    for (const [k, list] of groups) {
      const o = Lens.option(list[0].type, reg.group, k);
      const title = o ? o.text : k && Lens.rec(k) ? Lens.rec(k).title : k || "no value";
      out.push(h("div", { class: "grp" }, `${title} · ${list.length}`), cards(list));
    }
    return out;
  }
})();
