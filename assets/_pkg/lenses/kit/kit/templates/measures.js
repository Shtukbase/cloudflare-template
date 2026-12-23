/* The "measures" template: a map of measures (hypotheses, changes, experiments) on a free canvas.
 * The records are measure pages of a collection; each says which area of the map it stands in, its status, its scores
 * and its measured or expected effect. The lens draws tiers (bands, top to bottom), areas inside them placed freely by
 * their width and offsets, a filled card per measure, arrows between areas, a "reserve" list and filters.
 * A guide with an example: patterns/measures.md.
 *
 * from      - the folder of the measure records (/measures); recordType - their type (Measure), also for "Create" on the live server
 * area      - the record field that places a measure on THIS map (turbineArea, harnessArea): a measure without it is not shown,
 *             so one collection feeds several maps
 * tiers     - [{id, n, title, sub}] - the bands of the map, top to bottom
 * areas     - [{id, tier, title, levels, color, icon, hint, w, dx, dy, hot, focus}] - color is a palette name, icon an emoji
 *             or a sticker path from the base root, w the width in pixels, dx/dy the offsets inside the band,
 *             hot: "text" a dashed ring with a flag (the bottleneck), focus: "text" a quiet ring with a flag
 *             registry: {from, aim} - an area of dots instead of cards: the pages of another folder (a mounted register)
 * links     - [{a, b, label}] - arrows between areas
 * effects   - the effect nominations of this map, in order: [speed, cap, lat, qual, econ]
 * nominations - {id: {label, short, hint, range: [lo, hi], invert}} - the score fields: imp, diff, prom (= potential x 2)
 *             and the effects; a record keeps them as flat number fields (imp: 8, speed: 3)
 * facts     - [{k, v, note, tone: good|warn|bad}] - the current numbers, in the "Now" section
 * bottleneck - one paragraph over the reserve list
 * settled   - the statuses that close a measure (kept, rejected): they go to the "Closed" part of the area
 * measured  - the statuses whose effect is a measurement, not an expectation
 * icons     - {status: icon name} - the glyph of each status tag (check, trend, pulse, box, hammer, bulb, wrench, x)
 * repo      - the URL prefix for `sources` (repository paths) in the reader
 * noun      - what one card is, for the counts: "мер" by default ("сборок" for a map of builds)
 * scores    - false: no score tiles, no score fills (a map of builds); reserve: false hides the reserve bars
 * fields    - [{field, label, count}] - key values printed on each card (count: the number of links in the field)
 * order     - the order of the statuses inside an area
 * The statuses, their labels and colors are the options of the `status` field in the collection schema.
 */
(function () {
  const { h, esc } = Lens;
  const ICON = {
    check: "M20 6 9 17l-5-5",
    trend: "M7 17 17 7M8 7h9v9",
    pulse: "M22 12h-4l-3 9L9 3l-3 9H2",
    box: "M21 8 12 3 3 8v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8",
    hammer: "M15 12l-8.5 8.5a2.1 2.1 0 0 1-3-3L12 9M17.6 15 22 10.6M20.9 11.7l-6.6-6.6a4 4 0 0 0-5.6 0L8 5.8l8.2 8.2",
    bulb: "M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V17h6v-.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z",
    wrench: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9l-3.8 3.8z",
    x: "M18 6 6 18M6 6l12 12",
    flame: "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.2.3 1.6 1.2 2.7 2.5 2.7z",
    minus: "M5 12h14", plus: "M12 5v14M5 12h14", fit: "M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4",
  };
  const svg = (name, size) => `<svg viewBox="0 0 24 24" width="${size || 14}" height="${size || 14}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[name] || ""}"/></svg>`;
  const num = (v) => (v == null || v === "" || isNaN(Number(v)) ? 0 : Number(v));
  const runLabel = (p) => {
    const b = String(p).replace(/\/$/, "").split("/").pop().replace(/\.md$/, "");
    const m = /run(\d+\w?)$/.exec(b) || /run-?(\d+\w?)/.exec(b);
    if (/^salad/.test(b) && m) return "Salad " + m[1];
    if (/^modal/.test(b)) return "Modal";
    if (m) return "run " + m[1];
    return b.length > 22 ? b.slice(0, 21) + "…" : b;
  };

  Lens.templates.measures = function (cfg) {
    const ui = Lens.page(cfg);
    const root = ui.main;
    root.classList.add("mx-root");
    const field = cfg.area || "area";
    const type = cfg.recordType || "Measure";
    const SETTLED = new Set(cfg.settled || ["kept", "rejected"]);
    const MEASURED = new Set(cfg.measured || ["kept", "win", "rejected", "broken"]);
    const EFF = cfg.effects || ["speed", "cap", "lat", "qual", "econ"];
    const NOM = cfg.nominations || {};
    const areas = cfg.areas || [];
    const tiers = cfg.tiers || [];
    const areaById = Object.fromEntries(areas.map((a) => [a.id, a]));
    // statuses: the options of the collection's status field (label, color), in their order
    const sch = Lens.propSchema(type, "status");
    const statuses = ((sch && sch.options) || []).map((o) => ({ id: o.name, label: o.label || o.name, short: o.short || o.label || o.name, color: o.color || "default", icon: (cfg.icons || {})[o.name] || "bulb" }));
    const statusById = Object.fromEntries(statuses.map((s) => [s.id, s]));
    const stOf = (m) => statusById[m.status] || { id: m.status, label: m.status, short: m.status, color: "default", icon: "bulb" };
    const ORDER = cfg.order || ["broken", "building", "running", "built", "win", "idea", "kept", "rejected"];
    const NOUN = cfg.noun || "мер";
    const SCORES = cfg.scores !== false;
    const RESERVE = cfg.reserve !== false && SCORES;
    const FIELDS = cfg.fields || [];

    const measures = Lens.query({ from: cfg.from, type }).filter((r) => areaById[Lens.prop(r, field)]).map((r) => {
      const p = r.props || {};
      const scores = {};
      for (const k of ["imp", "diff", ...EFF]) scores[k] = num(p[k]);
      return {
        id: r.id, title: r.title, area: p[field], status: String(p.status || "idea"), outcome: p.outcome || null,
        potential: num(p.potential), scores, note: r.sum || "", effect: p.effect || "", estimate: p.estimate || "",
        flag: p.flag || "", runs: [].concat(p.runs || []), sources: [].concat(p.sources || []),
        kv: FIELDS.map((f) => { const v = p[f.field]; return [f.label || f.field, f.count ? (v == null ? null : [].concat(v).length) : v]; }).filter(([, v]) => v != null && v !== "" && v !== 0),
      };
    });
    const regArea = areas.find((a) => a.registry);
    const registry = regArea ? Lens.query({ from: regArea.registry.from }) : [];
    const outcomeOf = (m) => m.outcome || (m.status === "kept" || m.status === "win" ? "win" : m.status === "rejected" ? "loss" : null);

    // ---- scores: one colour per indicator by its level (red bad, yellow middle, green good) ----
    const level = (v) => (v < 0.34 ? "red" : v < 0.67 ? "yellow" : "green");
    const lvl = (v) => `var(--c-${level(v)})`;
    const scoreOf = (m, id) => (id === "prom" ? (SETTLED.has(m.status) ? 0 : m.potential * 2) : m.scores[id] || 0);
    const good = (id, v) => (id === "prom" ? v / 10 : (NOM[id] || {}).invert ? 1 - (v - 1) / 9 : (v - 1) / 9);
    const netEffect = (m) => Math.max(-5, Math.min(5, EFF.reduce((a, k) => a + (m.scores[k] || 0), 0)));
    const measured = (m) => MEASURED.has(m.status) || (m.status === "running" && !!m.effect);
    const nom = (id) => NOM[id] || { label: id, short: id, hint: "" };
    const cells10 = (v) => { let s = ""; for (let i = 1; i <= 10; i++) s += `<i${i <= v ? " data-on" : ""}></i>`; return `<span class="mx-cells">${s}</span>`; };
    const tile = (m, id) => {
      const n = nom(id); const v = scoreOf(m, id);
      return `<div class="mx-score" title="${esc(n.label)}: ${v} — ${esc(n.hint || "")}" style="--c:${lvl(good(id, v))}"><span class="mx-score-k" data-full>${esc(n.label)}</span><span class="mx-score-k" data-short>${esc(n.short || n.label)}</span><b>${v}</b>${cells10(v)}</div>`;
    };
    const badge = (m, id) => {
      const n = nom(id); const v = scoreOf(m, id);
      return `<span class="mx-badge" title="${esc(n.label)}: ${v}" style="--c:${lvl(good(id, v))}">${esc(n.short || n.label)} <b>${v}</b></span>`;
    };
    const effColor = (v) => (v > 0 ? "var(--c-green)" : v < 0 ? "var(--c-red)" : "var(--lx-muted)");
    const effBar = (v) => {
      let s = "";
      for (let k = -5; k <= 5; k++) { if (k === 0) { s += "<s></s>"; continue; } s += `<i${(k < 0 ? v <= k : v >= k) ? " data-on" : ""}></i>`; }
      return `<span class="mx-dbar" style="--c:${effColor(v)}">${s}</span>`;
    };
    const effects = (m, all) => {
      const rows = EFF.filter((k) => all || (m.scores[k] || 0) !== 0);
      if (!rows.length) return "";
      const ms = measured(m);
      return `<div class="mx-effects"${ms ? "" : " data-exp"}><div class="mx-effects-h">${ms ? "Эффект · измерен" : "Эффект · ожидание"}</div>` +
        rows.map((k) => { const v = m.scores[k] || 0; const n = nom(k); return `<div class="mx-eff" title="${esc(n.label)}: ${v > 0 ? "+" : ""}${v} из ±5 — ${esc(n.hint || "")}"><span>${esc(n.label)}</span>${effBar(v)}<b style="--c:${effColor(v)}">${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}</b></div>`; }).join("") + "</div>";
    };

    // ---- state ----
    const state = { q: "", st: new Set(statuses.map((s) => s.id)), outcome: "all", tier: "all", fill: Lens.prefs ? (Lens.prefs.get ? null : null) : null };
    const FILLS = SCORES ? [["status", "статус"], ["eff", "эффект"], ["imp", nom("imp").label.toLowerCase()], ["prom", nom("prom").label.toLowerCase()], ["diff", nom("diff").label.toLowerCase()]] : [["status", "статус"]];
    state.fill = "status";
    const fillOf = (m) => {
      if (state.fill === "status") return `var(--c-${stOf(m).color})`;
      if (state.fill === "eff") { const n = netEffect(m); return n ? lvl((n + 5) / 10) : "var(--lx-muted)"; }
      return lvl(good(state.fill, scoreOf(m, state.fill)));
    };

    // ---- cards ----
    const card = (m, compact) => {
      const s = stOf(m);
      const n = h("div", { class: "mx-card", role: "button", tabindex: "0", "data-id": m.id, "data-st": m.status, style: `--st: var(--c-${s.color}); --fill: ${fillOf(m)}`, ...(compact ? { "data-compact": "" } : {}), ...(!compact && m.potential >= 4 ? { "data-wide": "" } : {}) });
      const text = m.effect ? `<p class="mx-text"><i>изм.</i>${esc(m.effect)}</p>` : m.estimate ? `<p class="mx-text"><i>ожид.</i>${esc(m.estimate)}</p>` : "";
      const tag = `<span class="mx-tag">${svg(s.icon, 12)}${esc(s.short)}</span>`;
      const kv = m.kv.length ? `<dl class="mx-kv">${m.kv.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(typeof v === "number" ? String(Math.round(v * 1000) / 1000) : String(v))}</dd>`).join("")}</dl>` : "";
      if (compact) {
        n.innerHTML = `${tag}<div class="mx-title">${esc(m.title)}</div><div class="mx-body">${SCORES ? `<div class="mx-badges">${badge(m, "imp")}${badge(m, "diff")}</div>` : ""}${kv}${effects(m)}${text}</div>`;
        return n;
      }
      const flag = m.flag ? `<span class="mx-chip" data-mono title="${esc(m.flag)}">${esc(m.flag.length > 34 ? m.flag.slice(0, 33) + "…" : m.flag)}</span>` : "";
      const runs = m.runs.slice(-3).map((r) => `<span class="mx-chip">${esc(runLabel(r))}</span>`).join("");
      n.innerHTML = `${tag}<div class="mx-title">${esc(m.title)}</div>${m.note ? `<div class="mx-note">${esc(m.note)}</div>` : ""}
        <div class="mx-body">${SCORES ? `<div class="mx-scores">${tile(m, "imp")}${tile(m, "prom")}${tile(m, "diff")}</div>` : ""}${kv}${effects(m)}${text}</div>
        ${flag || runs ? `<div class="mx-foot">${flag}${runs}</div>` : ""}`;
      return n;
    };
    const reserveOf = (aid) => measures.filter((m) => m.area === aid && !SETTLED.has(m.status)).reduce((a, m) => a + m.potential, 0);
    const maxReserve = Math.max(1, ...areas.filter((a) => !a.registry).map((a) => reserveOf(a.id)));

    const areaNode = (a) => {
      const wrap = h("div", { class: "mx-area", "data-area": a.id, style: `width:${a.w || 640}px`, ...Lens.tone(a.color), ...(a.hot ? { "data-hot": "" } : {}), ...(a.focus ? { "data-focus": "" } : {}) });
      if (a.hot) wrap.append(h("span", { class: "mx-flag", html: `${svg("flame", 13)} ${esc(a.hot)}` }));
      if (a.focus) wrap.append(h("span", { class: "mx-flag", "data-kind": "focus", html: `${svg("flame", 13)} ${esc(a.focus)}` }));
      const sec = h("section", { class: "mx-area-box" });
      const items = a.registry ? registry : measures.filter((m) => m.area === a.id);
      const head = h("header", { class: "mx-area-head" });
      const g = Lens.glyph(a.icon || "");
      if (g) head.append(h("span", { class: "mx-area-icon" }, g));
      head.append(...[h("b", { class: "mx-area-title" }, a.title), a.levels ? h("span", { class: "mx-area-levels" }, a.levels) : null, h("span", { class: "mx-area-count" }, String(items.length))].filter(Boolean));
      if (!a.registry && RESERVE) {
        const r = reserveOf(a.id);
        head.append(h("span", { class: "mx-area-reserve", title: "Сумма резерва открытых мер" }, h("span", {}, "резерв"), h("span", { class: "mx-bar" }, h("i", { style: `width:${Math.round((100 * r) / maxReserve)}%` })), h("b", {}, String(r))));
      }
      sec.append(head);
      if (a.hint) sec.append(h("p", { class: "mx-area-hint" }, a.hint));
      const content = h("div", { class: "mx-area-content" });
      if (a.registry) {
        const aimField = a.registry.aim || "aim";
        const groups = {};
        for (const r of items) { const v = [].concat(Lens.prop(r, aimField) || [])[0] || "—"; (groups[v] = groups[v] || []).push(r); }
        const box = h("div", { class: "mx-reg-groups" });
        const opt = (k, v) => { const s = Lens.propSchema(items[0] && items[0].type, k); const o = s && (s.options || []).find((x) => x.name === v); return o || { label: v, color: "default" }; };
        for (const [gname, list] of Object.entries(groups).sort((x, y) => y[1].length - x[1].length)) {
          const dots = h("div", { class: "mx-dots" });
          for (const r of list) { const o = opt("status", Lens.prop(r, "status")); dots.append(h("button", { type: "button", class: "mx-dot", "data-rid": r.id, style: `--c: var(--c-${o.color || "default"})`, title: `${r.title} — ${o.label || ""}` })); }
          box.append(h("div", { class: "mx-reg-group" }, h("div", { class: "mx-reg-h", html: `${esc(opt(aimField, gname).label || gname)}<b>${list.length}</b>` }), dots));
        }
        content.append(box);
      } else {
        const open = items.filter((m) => !SETTLED.has(m.status)).sort((x, y) => y.potential - x.potential || ORDER.indexOf(x.status) - ORDER.indexOf(y.status));
        const settled = items.filter((m) => SETTLED.has(m.status)).sort((x, y) => ORDER.indexOf(x.status) - ORDER.indexOf(y.status));
        if (open.length) content.append(h("div", { class: "mx-cards" }, open.map((m) => card(m))));
        if (settled.length) {
          const counts = [...SETTLED].map((s) => [stOf({ status: s }), settled.filter((m) => m.status === s).length]).filter(([, n]) => n);
          content.append(h("div", { class: "mx-settled" },
            h("p", { class: "mx-settled-h" }, "Закрыто: " + counts.map(([s, n]) => `${n} ${s.short.toLowerCase()}`).join(" · ")),
            h("div", { class: "mx-cards" }, settled.map((m) => card(m, true)))));
        }
      }
      sec.append(content);
      wrap.append(sec);
      return wrap;
    };

    // ---- the canvas: viewport > sizer > stage ----
    const sizer = h("div", { class: "mx-sizer" });
    const stage = h("div", { class: "mx-stage" });
    const linksSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    linksSvg.setAttribute("class", "mx-links");
    stage.append(linksSvg);
    sizer.append(stage);
    root.append(sizer);
    root.classList.add("layout-canvas-viewport", "mx-viewport");
    const host = root.parentElement;
    const zbtn = (name, title, fn) => h("button", { type: "button", title, "aria-label": title, onclick: fn, html: svg(name, 16) });
    const zoomLabel = h("button", { type: "button", class: "layout-canvas-zoom", title: "100 %", onclick: () => setZoom(1) }, "100%");
    host.append(h("div", { class: "layout-canvas-controls lx-zoomctl mx-zoomctl" }, zbtn("minus", "Отдалить", () => setZoom(zoom / 1.25)), zoomLabel, zbtn("plus", "Приблизить", () => setZoom(zoom * 1.25)), h("span", { class: "layout-canvas-sep" }), zbtn("fit", "Показать всё", () => fitAll())));
    const minimap = h("div", { class: "mx-minimap", title: "Карта целиком" });
    host.append(minimap);

    const FAR = 0.62, LEFT = 360, TOP = 120, GAP_Y = 190;
    let zoom = 1, W = 3400, H = 3000;
    const rects = {};
    let nodes = {};
    const render = () => {
      for (const n of [...stage.children]) if (n !== linksSvg) n.remove();
      nodes = {};
      for (const a of areas) { nodes[a.id] = areaNode(a); stage.append(nodes[a.id]); }
      stage.dataset.fill = state.fill;
      layout();
      applyFilters();
    };
    const layout = () => {
      for (const n of stage.querySelectorAll(".mx-band, .mx-tier, .mx-link-label")) n.remove();
      let top = TOP, maxRight = 0;
      const bands = [];
      for (const t of tiers) {
        let x = LEFT, bottom = top;
        for (const a of areas.filter((a) => String(a.tier) === String(t.id))) {
          x += a.dx || 0;
          const n = nodes[a.id];
          const hgt = n.offsetHeight;
          const y = top + (a.dy || 0);
          n.style.left = x + "px"; n.style.top = y + "px";
          rects[a.id] = { x, y, w: a.w || 640, h: hgt, tier: tiers.indexOf(t) };
          x += a.w || 640;
          bottom = Math.max(bottom, y + hgt);
        }
        maxRight = Math.max(maxRight, x);
        bands.push({ t, top, bottom });
        top = bottom + GAP_Y;
      }
      W = maxRight + 140; H = top - GAP_Y + 140;
      bands.forEach((b, i) => {
        stage.prepend(h("div", { class: "mx-band", ...(i % 2 ? { "data-alt": "" } : {}), style: `top:${b.top - 56}px; height:${b.bottom - b.top + 112}px` }));
        const tm = measures.filter((m) => String(areaById[m.area].tier) === String(b.t.id));
        const done = tm.filter((m) => SETTLED.has(m.status)).length;
        stage.append(h("div", { class: "mx-tier", style: `left:48px; top:${b.top}px` }, h("span", { class: "mx-tier-n" }, b.t.n || ""), h("span", { class: "mx-tier-t" }, b.t.title || ""),
          h("span", { class: "mx-tier-s" }, b.t.sub || ""), h("span", { class: "mx-tier-m" }, `${tm.length} ${NOUN}: закрыто ${done}, открыто ${tm.length - done}`)));
      });
      stage.style.width = W + "px"; stage.style.height = H + "px";
      sizer.style.width = W * zoom + "px"; sizer.style.height = H * zoom + "px";
      drawLinks(); drawMinimap();
    };
    const drawLinks = () => {
      linksSvg.setAttribute("width", W); linksSvg.setAttribute("height", H); linksSvg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      let out = "";
      for (const l of cfg.links || []) {
        const a = rects[l.a], b = rects[l.b];
        if (!a || !b) continue;
        let x1, y1, x2, y2;
        if (b.tier > a.tier) {
          const lo = Math.max(a.x, b.x) + 40, hi = Math.min(a.x + a.w, b.x + b.w) - 40;
          if (lo < hi) { x1 = x2 = (lo + hi) / 2; } else { x1 = Math.min(Math.max(b.x + b.w / 2, a.x + 60), a.x + a.w - 60); x2 = Math.min(Math.max(a.x + a.w / 2, b.x + 60), b.x + b.w - 60); }
          y1 = a.y + a.h + 14; y2 = b.y - 18;
          const dy = Math.max(60, (y2 - y1) / 2);
          out += `<path class="mx-link" d="M${x1} ${y1} C${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}"/><path class="mx-link-head" d="M${x2 - 6} ${y2 - 9} L${x2 + 6} ${y2 - 9} L${x2} ${y2}Z"/>`;
        } else {
          const right = b.x > a.x, s = right ? 1 : -1;
          x1 = right ? a.x + a.w + 12 : a.x - 12; x2 = right ? b.x - 16 : b.x + b.w + 16;
          y1 = a.y + Math.min(a.h, b.h) / 2; y2 = b.y + Math.min(a.h, b.h) / 2;
          const dx = (x2 - x1) / 2;
          out += `<path class="mx-link" d="M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}"/><path class="mx-link-head" d="M${x2 - 9 * s} ${y2 - 6} L${x2 - 9 * s} ${y2 + 6} L${x2} ${y2}Z"/>`;
        }
        if (l.label) stage.insertBefore(h("span", { class: "mx-link-label", style: `left:${(x1 + x2) / 2}px; top:${(y1 + y2) / 2}px` }, l.label), linksSvg.nextSibling);
      }
      linksSvg.innerHTML = out;
    };

    // ---- filters ----
    const matches = (m) => {
      if (!state.st.has(m.status)) return false;
      const o = outcomeOf(m);
      if (state.outcome === "open" ? SETTLED.has(m.status) : state.outcome === "none" ? o !== null : state.outcome !== "all" && o !== state.outcome) return false;
      if (state.tier !== "all" && String(areaById[m.area].tier) !== state.tier) return false;
      if (state.q) {
        const hay = [m.id, m.title, m.note, m.effect, m.estimate, m.flag, m.runs.map(runLabel).join(" "), areaById[m.area].title].join(" ").toLowerCase();
        if (!hay.includes(state.q)) return false;
      }
      return true;
    };
    const byId = Object.fromEntries(measures.map((m) => [m.id, m]));
    const count = h("div", { class: "mx-count" });
    const applyFilters = () => {
      let shown = 0;
      const hit = {};
      for (const n of stage.querySelectorAll(".mx-card[data-id]")) {
        const m = byId[n.dataset.id]; const ok = matches(m);
        n.toggleAttribute("data-dim", !ok);
        if (ok) { shown++; hit[m.area] = true; }
      }
      for (const n of stage.querySelectorAll("[data-rid]")) {
        const r = Lens.rec(n.dataset.rid);
        const ok = (state.tier === "all" || String(regArea.tier) === state.tier) && (!state.q || `${r.id} ${r.title}`.toLowerCase().includes(state.q));
        n.toggleAttribute("data-dim", !ok);
        if (ok) hit[regArea.id] = true;
      }
      for (const n of stage.querySelectorAll(".mx-settled")) n.toggleAttribute("data-dim", !n.querySelector(".mx-card:not([data-dim])"));
      for (const n of stage.querySelectorAll(".mx-area")) n.toggleAttribute("data-dim", !hit[n.dataset.area]);
      count.textContent = shown === measures.length ? `${measures.length} ${NOUN}${registry.length ? ` · реестр ${registry.length}` : ""}` : `показано ${shown} из ${measures.length}`;
    };
    const paintFill = () => {
      for (const n of stage.querySelectorAll(".mx-card[data-id]")) n.style.setProperty("--fill", fillOf(byId[n.dataset.id]));
      stage.dataset.fill = state.fill;
      renderLegend();
    };
    Lens.on("search", (q) => { state.q = q || ""; applyFilters(); });

    // ---- the side panel: now, filters, fill, reserve, legend ----
    if (cfg.facts && cfg.facts.length) {
      ui.section("Сейчас", h("div", { class: "mx-facts" }, cfg.facts.map((f) => h("div", { class: "mx-fact", "data-tone": f.tone || "" },
        h("span", { class: "mx-fact-k" }, f.k), h("b", { class: "mx-fact-v" }, f.v), f.note ? h("span", { class: "mx-fact-n" }, f.note) : null))));
    }
    const chips = h("div", { class: "mx-st-chips" });
    const renderChips = () => {
      chips.textContent = "";
      for (const s of statuses) {
        const n = measures.filter((m) => m.status === s.id).length;
        if (!n) continue;
        const b = h("button", { type: "button", class: "mx-st-chip", "aria-pressed": String(state.st.has(s.id)), style: `--st: var(--c-${s.color})`, title: `${s.label}. Клик: вкл/выкл, двойной клик: только этот`, html: `${svg(s.icon, 12)}${esc(s.short)} <b>${n}</b>` });
        b.addEventListener("click", () => { state.st.has(s.id) ? state.st.delete(s.id) : state.st.add(s.id); renderChips(); applyFilters(); });
        b.addEventListener("dblclick", () => { state.st = new Set([s.id]); renderChips(); applyFilters(); });
        chips.append(b);
      }
      if (state.st.size < statuses.length) chips.append(h("button", { type: "button", class: "mx-st-chip", "data-all": "", onclick: () => { state.st = new Set(statuses.map((s) => s.id)); renderChips(); applyFilters(); } }, "все"));
    };
    renderChips();
    const row = (label, ctl) => h("label", { class: "mx-row" }, h("span", {}, label), ctl);
    ui.section("Фильтры", count, chips,
      row("Итог", Lens.select([["all", "все"], ["open", "открытые"], ["win", "сработало"], ["loss", "не сработало"], ["neutral", "без эффекта"], ["none", "не измерено"]], "all", (v) => { state.outcome = v; applyFilters(); })),
      row("Уровень", Lens.select([["all", "все"]].concat(tiers.map((t) => [String(t.id), `${t.n} ${t.title}`])), "all", (v) => { state.tier = v; applyFilters(); })));
    const legend = h("div", { class: "mx-legend" });
    ui.section("Заливка карточек", Lens.segmented(FILLS, state.fill, (v) => { state.fill = v; paintFill(); }), legend);
    function renderLegend() {
      legend.textContent = "";
      if (state.fill === "status") for (const s of statuses) legend.append(h("div", { style: `--c: var(--c-${s.color})` }, h("i"), s.label));
      else {
        const ends = { eff: ["хуже", "лучше"], imp: ["не важно", "важно"], prom: ["резерва нет", "большой резерв"], diff: ["трудно", "легко"] }[state.fill];
        legend.append(h("div", { style: "--c: var(--c-red)" }, h("i"), `${ends[0]} (красный)`), h("div", { style: "--c: var(--c-yellow)" }, h("i"), "средне (жёлтый)"), h("div", { style: "--c: var(--c-green)" }, h("i"), `${ends[1]} (зелёный)`));
      }
      if (SCORES) legend.append(h("p", { class: "mx-legend-note" }, "Цвет шкалы один и зависит от уровня: красный плохо, жёлтый средне, зелёный хорошо. Эффект от −5 до +5: зелёный плюс, красный минус; сплошной измерен, штриховка ожидание."));
    }
    renderLegend();
    const rows = areas.filter((a) => !a.registry).map((a) => ({ a, r: reserveOf(a.id), n: measures.filter((m) => m.area === a.id && !SETTLED.has(m.status)).length })).sort((x, y) => y.r - x.r);
    if (RESERVE) ui.section("Где резерв", cfg.bottleneck ? h("p", { class: "mx-reserve-p" }, cfg.bottleneck) : null,
      rows.map(({ a, r, n }) => h("button", { type: "button", class: "mx-reserve-row", style: `--c: ${Lens.color(a.color)}`, title: "Показать сектор", onclick: () => focusArea(a.id) },
        h("span", {}, a.title), h("b", {}, `${r} · ${n}`), h("span", { class: "mx-bar" }, h("i", { style: `width:${Math.round((100 * r) / maxReserve)}%` })))));

    // ---- zoom, pan, minimap ----
    const setZoom = (z, at, keep) => {
      const nz = Math.min(2, Math.max(0.12, z));
      const vw = root.clientWidth, vh = root.clientHeight;
      const cx = at ? at.x : vw / 2, cy = at ? at.y : vh / 2;
      const wx = (root.scrollLeft + cx) / zoom, wy = (root.scrollTop + cy) / zoom;
      zoom = nz;
      stage.style.transform = `scale(${zoom})`;
      sizer.style.width = W * zoom + "px"; sizer.style.height = H * zoom + "px";
      const far = zoom < FAR;
      if (far !== stage.hasAttribute("data-far")) { stage.toggleAttribute("data-far", far); layout(); }
      if (!keep) { root.scrollLeft = wx * zoom - cx; root.scrollTop = wy * zoom - cy; }
      zoomLabel.textContent = Math.round(zoom * 100) + "%";
      drawMinimap();
    };
    const room = () => {
      const shell = root.closest(".shell"); const sr = root.getBoundingClientRect();
      let l = 0, r = 0;
      if (shell) for (const el of shell.querySelectorAll(":scope > .shell-sidebar, :scope > .shell-left, :scope > .shell-right")) {
        const b = el.getBoundingClientRect(), cs = getComputedStyle(el);
        if (!b.width || cs.visibility === "hidden" || cs.display === "none") continue;
        if (el.classList.contains("shell-right")) r = Math.max(r, sr.right - b.left); else l = Math.max(l, b.right - sr.left);
      }
      return { l, r };
    };
    const fitWidth = () => {
      const g = room(); const w = root.clientWidth - g.l - g.r - 24;
      setZoom(w / W, null, true); setZoom(w / W, null, true);
      root.scrollLeft = 0; root.scrollTop = 0; drawMinimap();
    };
    const fitAll = () => {
      const g = room();
      setZoom(Math.min((root.clientWidth - g.l - g.r - 30) / W, (root.clientHeight - 30) / H), null, true);
      root.scrollLeft = 0; root.scrollTop = 0; drawMinimap();
    };
    const focusArea = (id) => {
      const r = rects[id]; if (!r) return;
      const g = room();
      const z = Math.min(1, (root.clientWidth - g.l - g.r - 40) / (r.w + 80), (root.clientHeight - 40) / (r.h + 80));
      setZoom(Math.max(z, 0.5), null, true);
      root.scrollTo({ left: (r.x - 40) * zoom, top: (r.y - 60) * zoom, behavior: "smooth" });
    };
    root.addEventListener("wheel", (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const b = root.getBoundingClientRect();
      setZoom(zoom * Math.exp(-e.deltaY * 0.0022), { x: e.clientX - b.left, y: e.clientY - b.top });
    }, { passive: false });
    let drag = null;
    root.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest(".mx-card, .mx-dot, button, a, input, select")) return;
      drag = { x: e.clientX, y: e.clientY, l: root.scrollLeft, t: root.scrollTop };
      root.setPointerCapture(e.pointerId);
    });
    root.addEventListener("pointermove", (e) => { if (drag) { root.scrollLeft = drag.l - (e.clientX - drag.x); root.scrollTop = drag.t - (e.clientY - drag.y); } });
    root.addEventListener("pointerup", () => { drag = null; });
    root.addEventListener("scroll", () => drawMinimap(), { passive: true });
    window.addEventListener("resize", () => setZoom(zoom, null, true));
    function drawMinimap() {
      const mw = minimap.clientWidth || 180, mh = minimap.clientHeight || 110;
      const s = Math.min(mw / W, mh / H);
      let out = "";
      for (const a of areas) { const r = rects[a.id]; if (r) out += `<b style="left:${r.x * s}px;top:${r.y * s}px;width:${r.w * s}px;height:${r.h * s}px;--c:${Lens.color(a.color)}"></b>`; }
      const ml = 0;
      out += `<i style="left:${((root.scrollLeft - ml) / zoom) * s}px;top:${(root.scrollTop / zoom) * s}px;width:${(root.clientWidth / zoom) * s}px;height:${(root.clientHeight / zoom) * s}px"></i>`;
      minimap.innerHTML = out;
      minimap.dataset.scale = String(s);
    }
    minimap.addEventListener("click", (e) => {
      const s = Number(minimap.dataset.scale) || 1, b = minimap.getBoundingClientRect();
      root.scrollLeft = ((e.clientX - b.left) / s) * zoom - root.clientWidth / 2;
      root.scrollTop = ((e.clientY - b.top) / s) * zoom - root.clientHeight / 2;
    });

    // ---- open: the kit's record reader ----
    stage.addEventListener("click", (e) => {
      const n = e.target.closest("[data-id], [data-rid]");
      if (n) Lens.open(n.dataset.id || n.dataset.rid);
    });
    stage.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches(".mx-card")) e.target.click(); });

    const start = () => {
      render();
      const p = new URLSearchParams(location.search);
      if (p.get("area")) focusArea(p.get("area")); else if (p.get("fit") === "all") fitAll(); else fitWidth();
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => requestAnimationFrame(start)); else requestAnimationFrame(start);
  };
})();
