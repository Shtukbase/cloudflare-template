/* The component kit of the Shtukbase lenses.
 * A lens is an HTML file in a layer of the base. Its settings are YAML in the first HTML comment of the file (between the --- lines),
 * after the YAML comes the description of the lens in markdown. The kit reads the comment itself and runs the template.
 * The data is window.SHTUKS (built by `shtukbase-lenses build` into lib/data.js at the root of the base, not committed to git). Everything that the templates and the lenses of your own need is in window.Lens:
 *   Lens.rec(id), Lens.query({from, type, where, sort}), Lens.links(id), Lens.back(id)
 *   Lens.h(tag, attrs, ...children) - building the DOM
 *   Lens.card(id, opts), Lens.ref(id), Lens.chip(text, color), Lens.region(opts)
 *   Lens.open(id) - the record page on the right, as in Shtukbase
 *   Lens.edges(container, edges, opts) - arrows between elements with data-node
 *   Lens.page(cfg) - the shell of a lens page; Lens.run(cfg) - runs a template
 *   Lens.live, Lens.liveReady, Lens.api(method, path, body) - the live server (package live): editing records from a lens
 */
(function () {
  "use strict";
  const D = window.SHTUKS || { records: {}, types: {}, phases: {}, stats: { types: {}, relations: [] }, lenses: [] };
  const R = D.records;
  const Lens = (window.Lens = { data: D, templates: {}, cfg: {} });
  if (window.SHTUKS) document.documentElement.classList.add("lx-has-data");
  // The kit lies in one folder lib/ at the root of the base; a lens from any folder includes it
  // by a relative path (../lib/kit.js, ../../lib/kit.js ...). The kit folder and the root of the base are taken
  // from the address of kit.js itself, so the links work both in Shtukbase and from disk (double click).
  const KIT_SRC = (document.currentScript && document.currentScript.src) || window.LENS_FRAME_URL || location.href;
  Lens.kitHref = new URL("./", KIT_SRC).href;
  Lens.rootHref = new URL("../", KIT_SRC).href;
  // The texts of the records lie separately (bodies.js) and load when a record is opened the first time.
  let bodiesState = window.SHTUKS_BODIES ? "ready" : "none";
  const bodiesWait = [];
  function mergeBodies() {
    const B = window.SHTUKS_BODIES || {};
    for (const id in B) if (R[id]) R[id].body = B[id];
    bodiesState = "ready";
  }
  if (bodiesState === "ready") mergeBodies();
  Lens.loadBodies = function (cb) {
    if (bodiesState === "ready") return cb && cb(true);
    if (cb) bodiesWait.push(cb);
    if (bodiesState === "loading") return;
    bodiesState = "loading";
    const s = document.createElement("script");
    s.src = Lens.kitHref + "bodies.js";
    s.onload = () => { mergeBodies(); bodiesWait.splice(0).forEach((f) => f(true)); };
    // The file did not load (the server is stopped, there is no build): we tell the waiting ones about the error, the next opening tries again.
    s.onerror = () => { bodiesState = "none"; s.remove(); bodiesWait.splice(0).forEach((f) => f(false)); };
    document.head.append(s);
  };
  const bus = {};
  Lens.on = (ev, fn) => ((bus[ev] = bus[ev] || []).push(fn), fn);
  Lens.emit = (ev, ...a) => (bus[ev] || []).forEach((fn) => fn(...a));

  // ---------- DOM ----------
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
      else if (k === "html") el.innerHTML = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k.startsWith("--")) el.style.setProperty(k, v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }
  Lens.h = h;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  Lens.esc = esc;
  const COLORS = ["default", "gray", "brown", "orange", "yellow", "green", "blue", "purple", "pink", "red", "teal"];
  Lens.color = (c) => (COLORS.includes(c) ? `var(--c-${c})` : c || "var(--c-default)");
  /** A color tone as in Shtukbase (the Notion palette): the dot, the background and the text of a chip, the fill of a region. */
  Lens.tone = function (c) {
    c = c || "default";
    if (COLORS.includes(c)) return { "--cc": `var(--c-${c})`, "--cb": `var(--cb-${c})`, "--cf": `var(--cf-${c})`, "--ct": `var(--ct-${c})` };
    return { "--cc": c, "--cb": `color-mix(in srgb, ${c} 16%, transparent)`, "--cf": `color-mix(in srgb, ${c} 70%, var(--ink))`, "--ct": `color-mix(in srgb, ${c} 7%, var(--bg))` };
  };

  // ---------- data ----------
  Lens.rec = (id) => R[id];
  Lens.all = () => Object.values(R);
  Lens.typeInfo = (t) => D.types[t] || {};
  Lens.typeTitle = (t) => (D.types[t] && D.types[t].title) || t;
  const inDir = (id, d) => {
    d = "/" + d.replace(/^\/|\/$/g, "") + "/";
    return id.startsWith(d) && !id.slice(d.length).includes("/");
  };
  const matches = (v, want) => {
    if (Array.isArray(want)) return want.some((w) => matches(v, w));
    if (Array.isArray(v)) return v.some((x) => matches(x, want));
    if (want === true) return v != null && v !== "" && !(Array.isArray(v) && !v.length);
    if (want === false) return v == null || v === "";
    return v === want || String(v) === String(want);
  };
  Lens.prop = (r, k) => (k === "title" ? r.title : k === "type" ? r.type : k === "id" ? r.id : (r.props || {})[k]);
  // name / notName - the record file name without .md by a mask: "integrations-*"
  const globs = (g) => [].concat(g).map((x) => new RegExp("^" + String(x).replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$"));
  Lens.query = function (q) {
    q = q || {};
    let out = Object.values(R).filter((r) => {
      if (q.from && ![].concat(q.from).some((f) => inDir(r.id, f))) return false;
      if (q.type && r.type !== q.type && !(Array.isArray(q.type) && q.type.includes(r.type))) return false;
      if (q.ids && !q.ids.includes(r.id)) return false;
      if (q.name && !globs(q.name).some((re) => re.test(r.id.replace(/^.*\//, "").replace(/\.md$/, "")))) return false;
      if (q.notName && globs(q.notName).some((re) => re.test(r.id.replace(/^.*\//, "").replace(/\.md$/, "")))) return false;
      if (q.where) for (const [k, w] of Object.entries(q.where)) if (!matches(Lens.prop(r, k), w)) return false;
      if (q.not) for (const [k, w] of Object.entries(q.not)) if (matches(Lens.prop(r, k), w)) return false;
      return true;
    });
    return Lens.sort(out, q.sort);
  };
  Lens.sort = function (list, by) {
    const key = (r) => {
      const o = by ? Lens.prop(r, by) : (r.props || {}).order;
      return o == null ? "" : o;
    };
    return list.sort((a, b) => {
      const ka = key(a), kb = key(b);
      if (ka !== kb) return typeof ka === "number" && typeof kb === "number" ? ka - kb : String(ka).localeCompare(String(kb), "ru", { numeric: true });
      return a.title.localeCompare(b.title, "ru", { numeric: true });
    });
  };
  const isLink = (v) => typeof v === "string" && v.startsWith("/") && v.endsWith(".md") && R[v];
  /** The links of a record from its fields: [{field, id}]. fields limits to the fields. */
  Lens.links = function (id, fields) {
    const r = R[id], out = [];
    if (!r || !r.props) return out;
    const walk = (f, v) => {
      if (isLink(v)) out.push({ field: f, id: v });
      else if (Array.isArray(v)) v.forEach((x) => walk(f, x));
      else if (v && typeof v === "object") Object.values(v).forEach((x) => walk(f, x));
    };
    for (const [k, v] of Object.entries(r.props)) if (!fields || fields.includes(k)) walk(k, v);
    return out;
  };
  Lens.targets = (id, field) => Lens.links(id, [field]).map((l) => l.id);
  /** Who links to a record: [{field, id}]; field === "body" is a link from the text. */
  let backIdx = null;
  function backIndex() {
    if (backIdx) return backIdx;
    backIdx = {};
    for (const src in R) {
      for (const l of Lens.links(src)) (backIdx[l.id] = backIdx[l.id] || []).push([src, l.field]);
      for (const t of R[src].bl || []) if (R[t]) (backIdx[t] = backIdx[t] || []).push([src, "body"]);
    }
    return backIdx;
  }
  Lens.back = (id, field) => (backIndex()[id] || []).filter(([, f]) => !field || f === field).map(([src, f]) => ({ id: src, field: f }));

  // captions of fields and values come from the schema of the collection
  Lens.propSchema = (type, key) => ((D.types[type] || {}).properties || {})[key] || null;
  Lens.label = function (type, key) {
    const s = Lens.propSchema(type, key);
    return (s && s.label) || FIELD_LABELS[key] || key;
  };
  const FIELD_LABELS = { status: "State", body: "in the text", sourceDocs: "Sources", sourceMeetings: "Meetings", kind: "Kind", parent: "Inside" };
  /** The value of a field for display: {text, color} for options and phases, otherwise null. */
  Lens.option = function (type, key, value) {
    const s = Lens.propSchema(type, key);
    if (!s || value == null) return null;
    if (s.kind === "select" || s.kind === "multi_select" || s.options) {
      const o = (s.options || []).find((o) => o.name === value);
      if (o) return { text: o.label || o.name, color: o.color };
    }
    if (s.kind === "phase" && s.contour) {
      const ph = (D.phases[s.contour] || []).find((p) => p.name === value);
      if (ph) return { text: ph.title, color: ph.color || PHASE_COLORS[ph.category] || "gray" };
    }
    return null;
  };
  const PHASE_COLORS = { arriving: "blue", working: "orange", active: "green", done: "green", closed: "gray", parked: "gray", dropped: "gray", rejected: "red" };

  // ---------- elements ----------
  Lens.chip = (text, color, cls) => h("span", { class: "lx-chip " + (cls || ""), ...Lens.tone(color) }, text);
  Lens.optionChip = function (r, key) {
    const v = Lens.prop(r, key);
    if (v == null || v === "") return null;
    const o = Lens.option(r.type, key, v);
    return o ? Lens.chip(o.text, o.color, "dot") : Lens.chip(String(v), "default");
  };
  /** The icon of a record and the page its path is read from: the record's own `icon` (an emoji or a path to an .svg),
   *  else what its collection gives (`icons.item`), else the collection page's icon, else 📄. Tier `none` gives no icon;
   *  tier `kind` shows only the collection's (the package "Page icons", /base/icons.md). */
  function iconSource(r) {
    const t = D.types[r && r.type] || {};
    if (t.tier === "none") return ["", ""];
    const own = t.tier !== "kind" && r && typeof r.icon === "string" ? r.icon.trim() : "";
    if (own) return [own, r.id];
    if (t.item) return [t.item, t.collection || ""];
    return [t.icon || "📄", t.collection || ""];
  }
  Lens.iconOf = (r) => iconSource(r)[0];
  const SVG_ICON = /^[^\s<>:]+\.svg$/i;
  /** An icon value as a node: an emoji as text; a path to an .svg as an <img> (no script runs there), read from the root
   *  of the base ("/assets/icons/x.svg") or from the folder of the page `fromId` ("x.svg"). */
  Lens.glyph = function (v, fromId) {
    v = typeof v === "string" ? v.trim() : "";
    if (!v) return null;
    // an exported lens carries its pictures inside, as data addresses
    if (/^data:image\/svg\+xml[;,]/i.test(v)) return h("img", { class: "lx-glyph", src: v, alt: "", draggable: "false" });
    if (!SVG_ICON.test(v)) return v;
    const rel = v.startsWith("/") ? v.replace(/^\/+/, "") : String(fromId || "/").slice(1).split("/").slice(0, -1).concat(v).join("/");
    const packed = window.LENS_ASSETS && window.LENS_ASSETS[rel];
    if (packed) return h("img", { class: "lx-glyph", src: packed, alt: "", draggable: "false" });
    return h("img", { class: "lx-glyph", src: new URL(rel, Lens.rootHref).href, alt: "", draggable: "false", loading: "lazy" });
  };
  Lens.icon = function (r) {
    const g = Lens.glyph(...iconSource(r));
    return g == null ? null : h("i", { class: "lx-icon", "aria-hidden": "true" }, g);
  };
  Lens.ref = function (id, text) {
    const r = R[id];
    if (!r) return h("span", { class: "lx-ref missing", title: id }, text || id.split("/").pop());
    return h("a", { class: "lx-ref", href: "#" + id, title: r.title, onclick: (e) => (e.preventDefault(), e.stopPropagation(), Lens.open(id)) },
      Lens.icon(r), h("span", { class: "t" }, text || r.title));
  };
  /** A short description of a record for a card. */
  Lens.summary = function (r, field) {
    if (!r || !r.props) return "";
    if (typeof field === "function") return field(r) || "";
    const p = r.props;
    let s = field ? p[field] : p.description || p.why || p.quote || p.what || "";
    const name = (x) => (isLink(x) ? R[x].title : x);
    s = Array.isArray(s) ? s.map(name).join(", ") : name(s);
    if (!s && !field && r.sum) s = r.sum;
    else if (!s && !field && r.body) {
      const line = r.body.split("\n").find((l) => l.trim() && !/^(#|\||:::|---|```|>|!\[)/.test(l.trim()));
      s = line ? line.replace(/^[-*+]\s+|^\d+\.\s+/, "") : "";
    }
    return String(s || "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`]+/g, "").trim();
  };
  /** The standard record card. opts: sub (a field or a function), chips (fields), compact, count, extra (nodes),
   *  full - the text under the title whole, without cutting by lines (a paragraph card that is read on the canvas),
   *  art - the name of the field with the path to a picture from the root of the base ("/assets/icons/x.svg"): a large picture to the left of the title and text instead of the icon,
   *  size - the card size: "xs" (only a picture and a title), "s", "m", "l" or "auto" (by the length of the text under the title: up to 135 characters is s, up to 240 is m, longer is l);
   *  a record can set its own size by the field size. The sizes are laid out by the canvas grid (the region option units); a card is not taller than its text needs,
   *  ratio - the aspect ratio of the card, width to height ("3/2"); a long text still stretches the card down,
   *  icon: false - no icon, "own" - only the record's own icon (no type icon). */
  Lens.card = function (id, opts) {
    opts = opts || {};
    const r = R[id] || { id, title: id, type: "?" };
    const chips = (opts.chips || ["kind", "status"]).map((k) => (typeof k === "function" ? k(r) : livePickable(Lens.optionChip(r, k), r, k))).filter(Boolean);
    const sub = opts.sub === false ? "" : Lens.summary(r, opts.sub);
    const mono = opts.mono && !opts.compact ? Lens.monoLine(r, opts.mono) : "";
    const own = r.props && typeof r.props.size === "string" ? r.props.size.toLowerCase() : "";
    const size = !opts.size || opts.compact ? "" : opts.size === "xs" ? "xs" : ["xs", "s", "m", "l"].includes(own) ? own : ["s", "m", "l"].includes(opts.size) ? opts.size
      : sub.length <= 135 ? "s" : sub.length <= 240 ? "m" : "l";
    const artPath = opts.art && !opts.compact && r.props && typeof r.props[opts.art] === "string" ? r.props[opts.art] : "";
    const art = artPath ? new URL(artPath.replace(/^\/+/, ""), Lens.rootHref).href : "";
    const el = h("div", { class: "lx-card" + (opts.compact ? " compact" : "") + (opts.full && !opts.compact ? " full" : "") + (art ? " has-art" : "") + (size ? " sz-" + size : "") + (opts.flag && r.props && r.props[opts.flag] ? " lx-flag" : ""), "data-id": id, "data-node": opts.node === false ? null : id,
      "data-status": r.props && typeof r.props.status === "string" ? r.props.status : null, title: opts.compact ? sub || r.title : null },
      // a picture that did not load (the server cut the connection during a burst of requests) tries up to three more times
      art ? h("img", { class: "art", src: art, alt: "", draggable: "false", onerror: (e) => {
        const im = e.target, n = +(im.dataset.retry || 0);
        if (n < 3) { im.dataset.retry = n + 1; setTimeout(() => { im.src = art + (art.includes("?") ? "&" : "?") + "retry=" + (n + 1); }, 300 * (n + 1)); }
      } }) : null,
      h("div", { class: "hd" }, art || opts.icon === false || (opts.icon === "own" && !r.icon) ? null : Lens.icon(r), h("div", { class: "ttl" }, r.title), opts.count != null ? h("span", { class: "cnt" }, opts.count) : null),
      sub && !opts.compact ? h("div", { class: "sub" }, sub) : null,
      mono ? h("div", { class: "mono" }, mono) : null,
      chips.length && !opts.compact ? h("div", { class: "chips" }, chips) : null,
      opts.extra || null);
    if (opts.ratio && !opts.compact) el.style.aspectRatio = String(opts.ratio);
    el.addEventListener("click", (e) => { e.stopPropagation(); (opts.onclick || Lens.open)(id); });
    return el;
  };
  /** A monospace line under the description: the titles of linked records, for example the libraries of a component.
   *  m is {field} (links from the record) or {back} (records that link here by this field), plus where - a filter by their fields;
   *  or {fields: [field, ...]} - links from several fields; a string works too: "field" or "<-field". */
  Lens.monoLine = function (r, m) {
    if (typeof m === "string") m = m.startsWith("<-") ? { back: m.slice(2) } : { field: m };
    const ids = m.back ? Lens.back(r.id, m.back).map((x) => x.id) : m.fields ? Lens.links(r.id, m.fields).map((l) => l.id) : Lens.targets(r.id, m.field);
    return [...new Set(ids)].filter((x) => R[x] && (!m.where || Object.entries(m.where).every(([k, w]) => matches(Lens.prop(R[x], k), w))))
      .map((x) => R[x].title).join(" · ");
  };
  /** A region: a title + content. */
  Lens.region = function (o) {
    const t = Lens.tone(o.color);
    return h("section", { class: "lx-region " + (o.class || ""), ...t, "--rc": t["--cc"], style: o.area ? { gridArea: o.area } : null, "data-region": o.id },
      h("div", { class: "rh" }, h("b", {}, o.icon ? h("span", { class: "ri" }, Lens.glyph(o.icon)) : null, h("span", { class: "t" }, o.title || "")), o.count != null ? h("span", { class: "n" }, o.count) : null),
      o.hint ? hintBlock(o.hint) : null,
      o.body || null);
  };
  /** The explanation of a region: up to three lines; longer is cut, a click unfolds it whole and folds it back. */
  function hintBlock(text) {
    const el = h("div", { class: "rhint" }, text);
    const check = () => {
      const long = el.classList.contains("full") || el.scrollHeight > el.clientHeight + 1;
      el.classList.toggle("can-open", long);
      el.title = long ? (el.classList.contains("full") ? "Fold" : "Show in full") : "";
    };
    el.addEventListener("mouseenter", check);
    el.addEventListener("click", (e) => {
      if (!el.classList.contains("can-open")) return;
      e.stopPropagation();
      el.classList.toggle("full");
      check();
      Lens.emit("relayout");
    });
    return el;
  }

  // ---------- markdown ----------
  Lens.baseHref = Lens.rootHref;
  function resolveHref(href, fromId) {
    if (/^(https?:|mailto:|#)/.test(href)) return { ext: true, href };
    let path = href.split("#")[0];
    if (!path.startsWith("/")) {
      const dir = (fromId || "/").split("/").slice(0, -1);
      for (const part of path.split("/")) {
        if (part === "..") dir.pop();
        else if (part && part !== ".") dir.push(part);
      }
      path = dir.join("/");
    }
    try { path = decodeURIComponent(path); } catch (e) {}
    if (path.endsWith(".md")) return { id: path };
    return { href: Lens.baseHref + path.replace(/^\//, "") };
  }
  function inline(s, fromId) {
    const keep = [];
    const put = (html) => "\u0000" + (keep.push(html) - 1) + "\u0000";
    s = s.replace(/`([^`]+)`/g, (_, c) => put("<code>" + esc(c) + "</code>"));
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, (_, alt, src) => {
      const r = resolveHref(src, fromId);
      return put(`<img alt="${esc(alt)}" src="${esc(r.href || src)}">`);
    });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, (_, text, href) => {
      const r = resolveHref(href, fromId);
      const t = inline(text, fromId);
      if (r.id) return put(`<a class="int" href="#${esc(r.id)}" data-open="${esc(r.id)}">${t}</a>`);
      return put(`<a href="${esc(r.href)}" target="_blank" rel="noopener">${t}</a>`);
    });
    s = s.replace(/<(https?:\/\/[^>\s]+)>/g, (_, u) => put(`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a>`));
    s = esc(s);
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_]+)__/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^\w*])\*([^*\s][^*]*?)\*(?!\w)/g, "$1<em>$2</em>").replace(/(^|[\s(«])_([^_\n]+?)_(?=$|[\s.,;:!?)»])/g, "$1<em>$2</em>");
    s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[+i]);
  }
  /** Markdown → HTML. fromId is the record relative to which the links are resolved. */
  Lens.md = function (src, fromId) {
    const lines = String(src || "").replace(/\r/g, "").split("\n");
    const out = [];
    let i = 0;
    const isTableSep = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
    const cells = (l) => l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim());
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }
      let m;
      if ((m = l.match(/^(\s*)(```|~~~)(.*)$/))) {
        const fence = m[2], buf = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith(fence)) buf.push(lines[i++]);
        i++;
        out.push(`<pre><code>${esc(buf.join("\n"))}</code></pre>`);
        continue;
      }
      if ((m = l.match(/^:{3,}\s*(\w*)/))) {
        const name = m[1];
        out.push(name === "columns" ? '<div class="cols">' : name ? `<div class="${esc(name)}">` : "</div>");
        i++;
        continue;
      }
      if ((m = l.match(/^(#{1,6})\s+(.*?)\s*#*$/))) {
        out.push(`<h${m[1].length}>${inline(m[2], fromId)}</h${m[1].length}>`);
        i++;
        continue;
      }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push("<hr>"); i++; continue; }
      if (l.includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        const head = cells(l);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(cells(lines[i++]));
        out.push("<table><thead><tr>" + head.map((c) => `<th>${inline(c, fromId)}</th>`).join("") + "</tr></thead><tbody>" +
          rows.map((r) => "<tr>" + r.map((c) => `<td>${inline(c, fromId)}</td>`).join("") + "</tr>").join("") + "</tbody></table>");
        continue;
      }
      if (/^\s*>/.test(l)) {
        const buf = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ""));
        out.push(`<blockquote>${Lens.md(buf.join("\n"), fromId)}</blockquote>`);
        continue;
      }
      if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
        const items = [];
        while (i < lines.length && (lines[i].trim() === "" ? /^\s+([-*+]|\d+[.)])?\s*\S/.test(lines[i + 1] || "") : /^\s*([-*+]|\d+[.)])\s+|^\s{2,}\S/.test(lines[i]))) {
          items.push(lines[i++]);
        }
        out.push(list(items, fromId));
        continue;
      }
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|~~~|:{3}|\s*>|\s*([-*+]|\d+[.)])\s+)/.test(lines[i]) &&
             !(lines[i].includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1]))) buf.push(lines[i++].trim());
      if (buf.length) out.push(`<p>${buf.map((b) => inline(b, fromId)).join("<br>")}</p>`);
      else i++;
    }
    return out.join("\n");
  };
  function list(lines, fromId) {
    const indentOf = (l) => l.match(/^\s*/)[0].length;
    const base = indentOf(lines[0]);
    const ordered = /^\s*\d+[.)]/.test(lines[0]);
    const items = [];
    for (const l of lines) {
      if (!l.trim()) continue;
      if (indentOf(l) <= base && /^\s*([-*+]|\d+[.)])\s+/.test(l)) items.push({ text: l.replace(/^\s*([-*+]|\d+[.)])\s+/, ""), sub: [] });
      else if (items.length) items[items.length - 1].sub.push(l);
    }
    const tag = ordered ? "ol" : "ul";
    return `<${tag}>` + items.map((it) => {
      let t = it.text, cls = "";
      const task = t.match(/^\[([ xX])\]\s+/);
      if (task) { t = (task[1] === " " ? "☐ " : "☑ ") + t.slice(task[0].length); cls = ' class="task"'; }
      const subList = it.sub.filter((s) => /^\s*([-*+]|\d+[.)])\s+/.test(s));
      const cont = it.sub.filter((s) => !/^\s*([-*+]|\d+[.)])\s+/.test(s)).map((s) => " " + s.trim()).join("");
      return `<li${cls}>${inline(t + cont, fromId)}${subList.length ? list(it.sub.filter((s) => s.trim()), fromId) : ""}</li>`;
    }).join("") + `</${tag}>`;
  }
  /** Connect the transitions along internal links inside a node with markdown. */
  Lens.wire = function (root) {
    root.addEventListener("click", (e) => {
      const a = e.target.closest("a[data-open]");
      if (a) { e.preventDefault(); Lens.open(a.dataset.open); }
    });
    return root;
  };

  // ---------- the record page ----------
  // As in Shtukbase: a record opens on the side over the lens (720 px), in the center over the dimming,
  // in a pinned panel next to the lens or as a small card next to what was clicked.
  // The mode and the width (its own for each mode) are remembered for all lenses - see store.
  const OPEN_MODES = [
    { id: "side", icon: "sidepeek", title: "Side", hint: "over the lens on the right" },
    { id: "center", icon: "centerpeek", title: "Center", hint: "a window over the dimming" },
    { id: "panel", icon: "sidepanel", title: "Side panel", hint: "next to the lens, does not cover it" },
    { id: "card", icon: "cardpeek", title: "Card", hint: "a small window next to it, no dimming" },
  ];
  const READER_W = 720, READER_MIN = 360, CARD_W = 440, CARD_H = 520, CARD_MIN_W = 300, CARD_MIN_H = 200;
  // The look of a record in the reader. "Page": a sheet with a row of buttons on top, the icon on its own line, under it the title, the main
  // fields as a list, the text in a column in the middle. "Compact": the icon and the title in one line, the fields as a row of
  // chips, the text across the whole panel. Two more settings refine a look: the fields as a list or a row, the text in a column
  // or across the whole width; while they are not chosen, they follow the look. The card is a small window, so it has a look of
  // its own, compact until chosen. All of it is remembered for all lenses (lx-reader-look, lx-reader-look-card, lx-reader-fields,
  // lx-reader-text) and can be set for one showing from the address: ?reader-look=compact&reader-fields=row&reader-text=full.
  const READER_LOOKS = [["page", "Page"], ["compact", "Compact"]];
  const READER_FIELDS = [["list", "List"], ["row", "Row"]];
  const READER_TEXT = [["column", "Column"], ["full", "Full"]];
  const oneOf = (v, options, d) => (options.some(([id]) => id === v) ? v : d);
  const lookKey = (m) => (m === "card" ? "lx-reader-look-card" : "lx-reader-look");
  const readerLook = (m) => oneOf(store.get(lookKey(m), ""), READER_LOOKS, m === "card" ? "compact" : "page");
  const readerFields = (m) => oneOf(store.get("lx-reader-fields", ""), READER_FIELDS, readerLook(m) === "page" ? "list" : "row");
  const readerText = (m) => oneOf(store.get("lx-reader-text", ""), READER_TEXT, readerLook(m) === "page" ? "column" : "full");
  const LOOK_KEYS = ["lx-reader-look", "lx-reader-look-card", "lx-reader-fields", "lx-reader-text"];
  let pageWatch = null, sizing = false, full = false;
  let reader, readerBody, readerBar, readerName, readerMode, readerPin, readerFull, dim, menu = null;
  let openMode = "side", stack = [], current = null, dock = null, anchor = null, lastDown = null, cardSet = null;
  // what was clicked last: the "Card" is pressed to it (we listen from the very start, before the first record)
  document.addEventListener("pointerdown", (e) => { lastDown = { el: e.target, t: Date.now() }; }, true);
  const viewMode = () => (openMode === "panel" && !dock ? "side" : openMode);
  // the width is its own for "Side" and "Side panel"; the former common key lx-reader-w is a fallback
  const readerWidth = (m) => Math.max(READER_MIN, Math.min(+store.get("lx-reader-w-" + m, store.get("lx-reader-w", READER_W)) || READER_W, innerWidth - 120));
  const cardSize = () => ({
    w: Math.round(Math.max(CARD_MIN_W, Math.min(+store.get("lx-reader-w-card", CARD_W) || CARD_W, innerWidth - 16))),
    h: Math.round(Math.max(CARD_MIN_H, Math.min(+store.get("lx-reader-h-card", CARD_H) || CARD_H, innerHeight - 16))),
  });
  function ensureReader() {
    if (reader) return;
    openMode = store.get("lx-open-mode", "side");
    if (!OPEN_MODES.some((m) => m.id === openMode)) openMode = "side";
    const closeSide = Lens.iconBtn("dchev", "Close (Esc)", () => Lens.close());
    closeSide.classList.add("rclose-side");
    const closeX = Lens.iconBtn("close", "Close (Esc)", () => Lens.close());
    closeX.classList.add("rclose-x");
    const back = Lens.iconBtn("back", "Back", () => { stack.pop(); const prev = stack.pop(); prev ? Lens.open(prev) : Lens.close(); });
    back.classList.add("rback");
    // "full window" expands the record inside the lens itself: a link to the record file would show raw Markdown
    readerFull = Lens.iconBtn("expand", "Expand to the full window", (e) => { e.stopPropagation(); full = !full; placeReader(); });
    readerMode = Lens.iconBtn("sidepeek", "How to open records", (e) => { e.stopPropagation(); menu ? closeMenu() : openMenu(); });
    readerPin = Lens.iconBtn("pinwindow", "Pinning the card", (e) => { e.stopPropagation(); togglePin(); });
    readerPin.classList.add("rpin");
    const grip = h("div", { class: "rgrip", title: "Drag to change the width. Double click for the usual width" });
    readerBody = Lens.wire(h("div", { class: "rbody" }));
    readerName = h("div", { class: "rname" });
    // a header without a title: it is the only one, in the record itself. Compact: the buttons appear on hovering the record.
    // Page: the row always shows them, and on the left the collection of the record
    readerBar = h("div", { class: "rbar" }, readerName, back, readerFull, readerPin, readerMode, closeSide, closeX);
    reader = h("aside", { class: "lx-reader" }, grip, readerBar, readerBody);
    // the text went under the bar: the bar gets its own background and a line (the page look)
    readerBody.addEventListener("scroll", () => readerBar.classList.toggle("on", readerBody.scrollTop > 4), { passive: true });
    dim = h("div", { class: "lx-dim", onclick: () => Lens.close() });
    document.body.append(dim);
    placeReader();

    // width: we drag the left edge
    grip.addEventListener("pointerdown", (e) => {
      if (openMode === "center") return;
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      grip.classList.add("drag");
      document.documentElement.classList.add("lx-resizing");
      const x0 = e.clientX, w0 = reader.getBoundingClientRect().width;
      const move = (ev) => { reader.style.width = Math.max(READER_MIN, Math.min(w0 + x0 - ev.clientX, innerWidth - 120)) + "px"; };
      const up = () => {
        grip.removeEventListener("pointermove", move);
        grip.classList.remove("drag");
        document.documentElement.classList.remove("lx-resizing");
        store.set("lx-reader-w-" + viewMode(), String(Math.round(reader.getBoundingClientRect().width)));
      };
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", up, { once: true });
      grip.addEventListener("pointercancel", up, { once: true });
    });
    grip.addEventListener("dblclick", () => { store.set("lx-reader-w-" + viewMode(), String(READER_W)); placeReader(); });
    reader.addEventListener("pointerdown", () => { sizing = true; }, true);
    window.addEventListener("pointerup", () => { sizing = false; }, true);
    // card: the size is dragged by the bottom right corner; the new size is remembered
    new ResizeObserver(() => {
      if (!cardSet || viewMode() !== "card" || !current) return;
      const w = Math.round(reader.offsetWidth), hh = Math.round(reader.offsetHeight);
      if (Math.abs(w - cardSet.w) < 2 && Math.abs(hh - cardSet.h) < 2) return;
      cardSet = { w, h: hh };
      store.set("lx-reader-w-card", String(w));
      store.set("lx-reader-h-card", String(hh));
    }).observe(reader);
    // the card is moved by its header; the place and the size are remembered for the next records and lenses
    const bar = reader.querySelector(".rbar");
    bar.addEventListener("pointerdown", (e) => {
      if (viewMode() !== "card" || e.button !== 0 || e.target.closest("button, a")) return;
      e.preventDefault();
      bar.setPointerCapture(e.pointerId);
      const r = reader.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      document.documentElement.classList.add("lx-moving");
      const move = (ev) => placeAt(ev.clientX - dx, ev.clientY - dy);
      const up = () => {
        bar.removeEventListener("pointermove", move);
        document.documentElement.classList.remove("lx-moving");
        savePos();
      };
      bar.addEventListener("pointermove", move);
      bar.addEventListener("pointerup", up, { once: true });
      bar.addEventListener("pointercancel", up, { once: true });
    });
    // the window became smaller: we return the card inside
    window.addEventListener("resize", () => { if (viewMode() === "card" && current && !reader.classList.contains("pin-board")) positionCard(); });
    // the mode chosen in another open lens is picked up at once
    window.addEventListener("storage", (e) => {
      // a look chosen in another open lens; a look set by this lens's address stays for this showing
      if (LOOK_KEYS.includes(e.key)) { if (!(e.key in fromUrl)) { mem[e.key] = e.newValue == null ? "" : e.newValue; placeReader(); } return; }
      if (e.key !== "lx-open-mode" || !OPEN_MODES.some((m) => m.id === e.newValue)) return;
      openMode = e.newValue;
      placeReader();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (menu) return closeMenu();
      if (!isTyping()) Lens.close();
    });
    // a click elsewhere closes the record (except the pinned panel); a click on a card opens another one
    let down = null;
    document.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY }; }, true);
    document.addEventListener("click", (e) => {
      if (menu && !menu.contains(e.target)) closeMenu();
      if (!current || openMode === "panel") return;
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) return; // dragging the canvas
      const t = e.target;
      if (!t.isConnected || reader.contains(t) || (menu && menu.contains(t))) return;
      if (t.closest("[data-id], [data-open], .lx-card, .lx-ref, a, button, input, label, summary, select")) return;
      Lens.close();
    });
  }
  /** Places the record panel by the mode: over the page, in the center or in a row with the lens. */
  function placeReader() {
    const m = viewMode();
    const onBoard = m === "card" && cardPin() === "board" && !!boardEl() && !full;
    // has-back: there is an earlier record to return to (set here: the line below writes the whole list of classes)
    reader.className = "lx-reader m-" + m + (onBoard ? " pin-board" : "") + (full ? " m-full" : "") + (current ? " open" : "") + (stack.length > 1 ? " has-back" : "")
      + " rd-" + readerLook(m) + " rd-fields-" + readerFields(m) + " rd-text-" + readerText(m);
    readerFull.title = full ? "Fold back" : "Expand to the full window";
    // when closing, keep the size and place it had: resetting them here made the card unfold for a frame while it faded out
    if (current) {
      reader.style.width = m === "center" ? "" : m === "card" ? cardSize().w + "px" : readerWidth(m) + "px";
      reader.style.height = "";
      if (m === "card") fitCard();
    }
    if (m !== "card") { reader.style.left = reader.style.top = ""; cardSet = null; }
    if (m === "panel") dock.body.insertBefore(reader, dock.before);
    else if (onBoard) { if (reader.parentNode !== boardEl()) boardEl().append(reader); }
    else if (reader.parentNode !== document.body) document.body.append(reader);
    dim.classList.toggle("on", m === "center" && !!current);
    const mo = OPEN_MODES.find((x) => x.id === openMode);
    readerMode.replaceChildren(Lens.svgIcon(mo.icon));
    readerMode.title = "How to open records: " + mo.title.toLowerCase();
    readerPin.replaceChildren(Lens.svgIcon(onBoard ? "pinboard" : "pinwindow"));
    readerPin.title = readerPin.ariaLabel = onBoard
      ? "Pinned to the board: moves with the canvas. Click to put it on the window"
      : "Stands on the window: the canvas moves under it. Click to pin it to the board";
    if (m === "card" && current) positionCard();
    if (current) titleRoom();
  }
  /** Compact: the buttons appear over the first line of the title, so that line is kept shorter by the width they take. */
  function titleRoom() {
    const first = [...readerBar.querySelectorAll(".button")].find((b) => b.offsetParent);
    const pad = parseFloat(getComputedStyle(readerBody).paddingRight) || 0;
    const room = first ? reader.getBoundingClientRect().right - first.getBoundingClientRect().left - pad + 8 : 0;
    reader.style.setProperty("--rbar-room", Math.max(0, Math.round(room)) + "px");
  }
  // the "Card" stands on the window (position: fixed) or is pinned to the board - the canvas of the lens, and where there is no canvas, to the page
  const cardPin = () => (store.get("lx-card-pin", "window") === "board" ? "board" : "window");
  const boardEl = () => (Lens.board && Lens.board.isConnected ? Lens.board : Lens.ui && Lens.ui.main) || null;
  let boardPos = null; // the place on the board of this lens, in its coordinates
  function boardScale(b) { const r = b.getBoundingClientRect(); return { r, k: r.width / (b.offsetWidth || r.width) || 1 }; }
  const toBoard = (x, y) => { const b = boardEl(), { r, k } = boardScale(b); return { x: (x - r.left - b.clientLeft * k) / k + b.scrollLeft, y: (y - r.top - b.clientTop * k) / k + b.scrollTop }; };
  /** Puts the card at a window point (x, y): on the window not beyond the window edge, on the board recomputed for the board. */
  function placeAt(x, y) {
    const M = 8, W = reader.offsetWidth, H = reader.offsetHeight;
    if (reader.classList.contains("pin-board")) {
      const p = toBoard(x, y);
      boardPos = { x: Math.max(0, p.x), y: Math.max(0, p.y) };
      reader.style.left = Math.round(boardPos.x) + "px";
      reader.style.top = Math.round(boardPos.y) + "px";
      return;
    }
    reader.style.left = Math.round(Math.max(M, Math.min(x, innerWidth - W - M))) + "px";
    reader.style.top = Math.round(Math.max(M, Math.min(y, innerHeight - H - M))) + "px";
  }
  /** Remembers the place: on the window for all lenses; on the board for this lens, and also where it is now in the window. */
  function savePos() {
    const r = reader.getBoundingClientRect();
    store.set("lx-card-x", Math.round(r.left));
    store.set("lx-card-y", Math.round(r.top));
  }
  /** Switches "on the window" ↔ "on the board"; the card stays where it is visible now. */
  function togglePin() {
    const r = reader.getBoundingClientRect();
    store.set("lx-card-pin", cardPin() === "board" ? "window" : "board");
    boardPos = null;
    store.set("lx-card-x", Math.round(r.left));
    store.set("lx-card-y", Math.round(r.top));
    placeReader();
  }
  /**
   * The place of the card. On the window it is the remembered one (where it was put or where it opened the first time), moved inside
   * the window; the first time next to what was clicked: to the right, otherwise to the left, otherwise under or above it.
   * On the board where it was pinned in this lens; in a new lens where it would stand in the window.
   */
  function positionCard() {
    if (viewMode() !== "card" || !reader) return;
    const W = reader.offsetWidth, H = reader.offsetHeight, M = 8, G = 10;
    cardSet = { w: Math.round(W), h: Math.round(H) };
    if (reader.classList.contains("pin-board") && boardPos) {
      reader.style.left = Math.round(boardPos.x) + "px";
      reader.style.top = Math.round(boardPos.y) + "px";
      return;
    }
    const sx = store.get("lx-card-x", null), sy = store.get("lx-card-y", null);
    if (sx != null && sy != null && isFinite(+sx) && isFinite(+sy)) {
      const cx = Math.max(M, Math.min(+sx, innerWidth - W - M)), cy = Math.max(M, Math.min(+sy, innerHeight - H - M));
      return placeAt(cx, cy);
    }
    const a = anchor && anchor.isConnected ? anchor.getBoundingClientRect() : null;
    const r = a && a.width + a.height > 0 ? a : { left: innerWidth / 2, right: innerWidth / 2, top: (innerHeight - H) / 2, bottom: (innerHeight + H) / 2 };
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
    let x, y = clamp(r.top, M, innerHeight - H - M);
    if (r.right + G + W <= innerWidth - M) x = r.right + G;
    else if (r.left - G - W >= M) x = r.left - G - W;
    else {
      x = clamp(r.left, M, innerWidth - W - M);
      if (r.bottom + G + H <= innerHeight - M) y = r.bottom + G;
      else if (r.top - G - H >= M) y = r.top - G - H;
    }
    if (!a) x = clamp((innerWidth - W) / 2, M, innerWidth - W - M);
    placeAt(x, y);
    savePos();
  }
  function openMenu(focus) {
    const vm = viewMode();
    // a setting of the look: a row of two choices; the menu stays open, so that several can be tried in a row.
    // Choosing a look returns the two refinements to the look's own (`reset`).
    const setting = (title, hint, key, options, value, reset) => h("div", { class: "mrow", title: hint },
      title ? h("span", { class: "ml" }, title) : null,
      h("div", { class: "mseg", role: "radiogroup", "aria-label": title || "Record look" }, options.map(([id, label]) =>
        h("button", { type: "button", role: "radio", "aria-checked": id === value ? "true" : "false", "data-key": key, "data-v": id, onclick: (e) => {
          e.stopPropagation();
          store.set(key, id);
          (reset || []).forEach((k) => store.set(k, ""));
          placeReader();
          closeMenu();
          openMenu(key);
        } }, label))));
    menu = h("div", { class: "lx-menu", role: "menu" }, h("div", { class: "mh" }, "Open records"),
      OPEN_MODES.map((m) => h("button", { role: "menuitem", title: m.hint, onclick: (e) => {
        e.stopPropagation();
        openMode = m.id;
        store.set("lx-open-mode", m.id);
        closeMenu();
        placeReader();
      } }, Lens.svgIcon(m.icon), h("span", {}, m.title), m.id === openMode ? h("span", { class: "ck" }, Lens.svgIcon("check")) : null)),
      h("div", { class: "mh ms" }, vm === "card" ? "Record look in the card" : "Record look"),
      setting("", "Page: the icon, under it the title, the fields as a list, the text in a column. Compact: everything close together",
        lookKey(vm), READER_LOOKS, readerLook(vm), ["lx-reader-fields", "lx-reader-text"]),
      setting("Fields", "The main fields under the title: a list with their names or a row of chips", "lx-reader-fields", READER_FIELDS, readerFields(vm)),
      setting("Text width", "The text in a column in the middle or across the whole panel", "lx-reader-text", READER_TEXT, readerText(vm)));
    document.body.append(menu);
    const r = readerMode.getBoundingClientRect();
    if (focus) { const on = menu.querySelector(`[data-key="${focus}"][aria-checked="true"]`); if (on) on.focus(); }
    const mw = menu.offsetWidth;
    menu.style.top = r.bottom + 4 + "px";
    menu.style.left = Math.max(8, Math.min(r.right - mw, innerWidth - mw - 8)) + "px";
  }
  function closeMenu() { if (menu) menu.remove(); menu = null; }
  /** The card is not taller than its record: the height is by content, but not more than the remembered one; a long record scrolls inside. */
  function fitCard() {
    if (!reader || viewMode() !== "card" || !current || full) return;
    reader.style.height = "auto";
    const hh = Math.min(cardSize().h, reader.offsetHeight);
    reader.style.height = hh + "px";
    if (cardSet) cardSet.h = hh;
  }
  function propValue(r, key, v) {
    const opt = Lens.option(r.type, key, v);
    if (opt) return [Lens.chip(opt.text, opt.color, "dot")];
    if (isLink(v)) return [Lens.ref(v)];
    if (Array.isArray(v)) {
      const items = v.flatMap((x) => propValue(r, key, x));
      if (items.length > 14) {
        const rest = items.slice(14);
        const more = h("button", { ...btn("ghost"), onclick: (e) => { e.target.replaceWith(...rest); } }, `${rest.length} more`);
        return [...items.slice(0, 14), more];
      }
      return items;
    }
    if (v && typeof v === "object") {
      if (v.name || v.title) return [Lens.chip(v.title || v.name, v.color)];
      return [h("code", {}, JSON.stringify(v).slice(0, 300))];
    }
    if (typeof v === "string" && /^\/.+\.md$/.test(v)) return [Lens.ref(v)];
    if (typeof v === "boolean") return [v ? "yes" : "no"];
    const s = String(v);
    return [h("span", { class: "lx-md", style: { fontSize: "13px" }, html: inline(s, r.id) })];
  }
  /** The record page: icon, title, properties, text, backlinks. It can be embedded into a lens of your own. */
  Lens.pageOf = function (id) {
    const r = R[id];
    const page = Lens.wire(h("article", { class: "lx-page" }));
    if (!r) return page.append(h("p", { class: "lx-empty" }, "No such record in the base: " + id)), page;
    page.append(h("header", { class: "ph" }, h("span", { class: "pic" }, Lens.icon(r)), h("h1", { class: "pt", title: id }, r.title)));
    if (r.stub) {
      page.append(h("p", { class: "lx-empty" }, `${Lens.typeTitle(r.type)}. The text of this record is not included in the lens: open it in Shtukbase.`));
      return page;
    }
    const schemaProps = Object.keys((D.types[r.type] || {}).properties || {});
    const keys = [...schemaProps.filter((k) => k in r.props), ...Object.keys(r.props).filter((k) => !schemaProps.includes(k) && k[0] !== "_")];  // "_name" are service fields of the lens, not shown in the card
    // the main fields in one row under the title: the type and up to four choice fields; the rest under "Details"
    // a fact is a name and a value: the row form shows the values side by side (the name is in the tooltip), the list form both
    const fact = (label, chip, cls) => { chip.title = label; return h("div", { class: "fact" + (cls ? " " + cls : "") }, h("span", { class: "k" }, label), h("span", { class: "v" }, chip)); };
    const facts = h("div", { class: "lx-facts" }, fact("Type", Lens.chip(Lens.typeTitle(r.type), "gray"), "type"));
    const foldRow = h("div", { class: "lx-foldrow" });
    const props = h("div", { class: "lx-props" });
    for (const k of keys) {
      const v = r.props[k];
      if (v == null || v === "" || (Array.isArray(v) && !v.length)) continue;
      if (r.type === "Collection" && k === "properties") continue;
      const opt = (typeof v === "string" || typeof v === "number") && facts.children.length < 5 ? Lens.option(r.type, k, v) : null;
      if (opt) { facts.append(fact(Lens.label(r.type, k), Lens.chip(opt.text, opt.color, "dot"))); continue; }
      props.append(h("div", { class: "k", title: k }, Lens.label(r.type, k)), h("div", { class: "v" }, propValue(r, k, v)));
    }
    // "Details" and "Linked here": in the row form icons in the same row, visible on hovering the record; in the list form
    // buttons with words under the list. A click unfolds them under it, the choice is remembered
    const folds = h("div", { class: "lx-folds" });
    const fold = (cls, name, icon, title, count, body) => {
      const words = cls === "backs" ? title : `${count} more ${count === 1 ? "field" : "fields"}`;
      const btn = h("button", { class: "lx-fold " + cls, type: "button", title: `${title} · ${count}`, "aria-label": title },
        Lens.svgIcon(icon), h("span", { class: "t" }, words), cls === "backs" ? h("span", { class: "n" }, count) : null);
      const set = (open) => { body.hidden = !open; btn.setAttribute("aria-expanded", open ? "true" : "false"); };
      set(store.get(name, "") === "open");
      btn.onclick = () => { const open = body.hidden; set(open); store.set(name, open ? "open" : ""); };
      foldRow.append(btn);
      folds.append(body);
    };
    facts.append(foldRow);
    page.append(facts, folds);
    if (canWrite()) liveEditor(page, r);
    if (props.children.length) fold("more", "lx-details", "chevron", "Details", props.children.length / 2, props);
    if (r.body) page.append(h("div", { class: "lx-md", html: Lens.md(r.body, r.id) }));
    else if (r.hasBody) {
      const slot = h("div", { class: "lx-md" }, h("p", { class: "lx-empty" }, "Loading the text..."));
      page.append(slot);
      Lens.loadBodies((ok) => {
        if (r.body) return slot.replaceWith(Lens.wire(h("div", { class: "lx-md", html: Lens.md(r.body, r.id) })));
        slot.firstChild.textContent = ok
          ? "The text of this record is not in the build: rebuild the lenses."
          : "The text did not load: there is no bodies.js file or the server is stopped. Open the record again or rebuild the lenses.";
      });
    }
    if (r.type === "Collection" && r.props.itemType) {
      const items = Lens.query({ type: r.props.itemType });
      page.append(h("div", { class: "lx-back" }, h("h4", {}, `Records · ${items.length}`), h("div", { class: "bl" }, items.slice(0, 400).map((x) => Lens.ref(x.id)))));
    }
    const back = Lens.back(id);
    if (back.length) {
      const groups = {};
      back.forEach((b) => ((groups[b.field] = groups[b.field] || []).push(b.id)));
      const box = h("div", { class: "lx-back" }, h("h4", {}, `Linked here · ${back.length}`));
      for (const [f, ids] of Object.entries(groups).sort((a, b) => (a[0] === "body") - (b[0] === "body") || b[1].length - a[1].length)) {
        const t = R[ids[0]] ? R[ids[0]].type : "";
        const shown = ids.slice(0, 40).map((x) => Lens.ref(x));
        const bl = h("div", { class: "bl" }, shown);
        if (ids.length > 40) bl.append(h("button", { ...btn("ghost"), onclick: (e) => e.target.replaceWith(...ids.slice(40).map((x) => Lens.ref(x))) }, `${ids.length - 40} more`));
        box.append(h("div", { class: "bf" }, `${f === "body" ? "Mentioned in the text" : Lens.label(t, f)} · ${ids.length}`), bl);
      }
      fold("backs", "lx-backlinks", "link", "Linked here", back.length, box);
    }
    return page;
  };
  Lens.open = function (id) {
    ensureReader();
    // what to press the card to: what was just clicked; a move along a link inside a record does not change the place
    if (lastDown && Date.now() - lastDown.t < 1500 && lastDown.el.isConnected && !reader.contains(lastDown.el)) {
      anchor = lastDown.el.closest("[data-node], [data-id], [data-open], .lx-card, .lx-ref, a, button, li, tr") || lastDown.el;
    } else if (!current) anchor = null;
    lastDown = null;
    current = id;
    if (stack[stack.length - 1] !== id) stack.push(id);
    const r = R[id];
    reader.setAttribute("aria-label", r ? r.title : id);
    const page = Lens.pageOf(id);
    // the room under the row of buttons in the page look (the row lies over the scrolling text); the compact look does not show it
    readerBody.replaceChildren(h("div", { class: "rtop" }), page);
    readerBody.scrollTop = 0;
    readerBar.classList.remove("on");
    // the top row names the collection of the record (a link to it); for a record without a collection, its type
    const coll = r && D.types[r.type] ? D.types[r.type].collection : null;
    readerName.replaceChildren(...(!r ? [] : coll && R[coll] && coll !== id ? [Lens.ref(coll)] : [h("span", { class: "t" }, Lens.typeTitle(r.type))]));
    placeReader();
    // the record grew or shrank (the text came, the details were unfolded): the card adjusts; while it is dragged by the corner, we do not interfere
    if (pageWatch) pageWatch.disconnect();
    let seen = page.offsetHeight;
    pageWatch = new ResizeObserver(() => {
      if (sizing || page.offsetHeight === seen) return;
      seen = page.offsetHeight;
      fitCard();
    });
    pageWatch.observe(page);
    if (!window.LENS_FRAME_URL) history.replaceState(null, "", "#" + encodeURI(id));
    Lens.emit("select", id);
  };
  Lens.close = function () {
    if (!reader || !current) return;
    stack = [];
    current = null;
    full = false;
    closeMenu();
    placeReader();
    if (!window.LENS_FRAME_URL) history.replaceState(null, "", location.pathname + location.search);
    Lens.emit("select", null);
  };
  Lens.current = () => current;

  // ---------- arrows ----------
  /**
   * Draws arrows between elements with data-node inside container.
   * edges: [{from, to, kind, label}]; opts.kinds: {kind: {label, color, dash}}.
   * Returns {redraw, focus(id), hide(kind, bool)}.
   */
  // geometry for going around cards: whether a polyline crosses a rectangle (with a padding inward pad)
  function segHits(x1, y1, x2, y2, r) {
    let t0 = 0, t1 = 1;
    const dx = x2 - x1, dy = y2 - y1;
    const p = [-dx, dx, -dy, dy], q = [x1 - r.x, r.x + r.w - x1, y1 - r.y, r.y + r.h - y1];
    for (let i = 0; i < 4; i++) {
      if (p[i] === 0) { if (q[i] < 0) return false; continue; }
      const t = q[i] / p[i];
      if (p[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
    return true;
  }
  function polyHits(poly, o, pad) {
    const r = { x: o.x + pad, y: o.y + pad, w: o.w - 2 * pad, h: o.h - 2 * pad };
    if (r.w <= 0 || r.h <= 0) return false;
    for (let i = 1; i < poly.length; i++) if (segHits(poly[i - 1][0], poly[i - 1][1], poly[i][0], poly[i][1], r)) return true;
    return false;
  }
  const polyLen = (poly) => poly.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - poly[i - 1][0], p[1] - poly[i - 1][1]) : 0), 0);
  function pointAt(poly, f) {
    let need = polyLen(poly) * f;
    for (let i = 1; i < poly.length; i++) {
      const [ax, ay] = poly[i - 1], [bx, by] = poly[i], l = Math.hypot(bx - ax, by - ay);
      if (need <= l && l > 0) return [ax + ((bx - ax) * need) / l, ay + ((by - ay) * need) / l];
      need -= l;
    }
    return poly[poly.length - 1];
  }
  const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  Lens.edges = function (container, edges, opts) {
    opts = opts || {};
    const kinds = opts.kinds || {};
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "lx-edges");
    const defs = document.createElementNS(NS, "defs");
    svg.append(defs);
    // captions as a separate layer over the arrows and cards, on a plate in the canvas color
    const lsvg = document.createElementNS(NS, "svg");
    lsvg.setAttribute("class", "lx-edges lx-elabels");
    container.style.position = container.style.position || "relative";
    container.prepend(svg, lsvg);
    const hidden = new Set();
    const markerFor = {};
    let hover = null, pinned = null, drawn = [];
    const colorOf = (k) => Lens.color((kinds[k] || {}).color || "gray");
    Object.keys(kinds).concat(["_"]).forEach((k, i) => {
      const m = document.createElementNS(NS, "marker");
      m.setAttribute("id", `lx-arr-${i}-${Math.random().toString(36).slice(2, 7)}`);
      m.setAttribute("viewBox", "0 0 10 10"); m.setAttribute("refX", "9"); m.setAttribute("refY", "5");
      m.setAttribute("markerWidth", "7"); m.setAttribute("markerHeight", "7"); m.setAttribute("orient", "auto-start-reverse");
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", "M0,0 L10,5 L0,10 z");
      p.setAttribute("style", `fill:${colorOf(k)}`);
      m.append(p); defs.append(m);
      markerFor[k] = m.id;
    });
    // coordinates in the container's system; at a scale (transform: scale) we divide by it
    function box(el, cr) {
      const r = el.getBoundingClientRect();
      const z = cr.width / (container.offsetWidth || cr.width) || 1;
      return { x: (r.left - cr.left) / z + container.scrollLeft, y: (r.top - cr.top) / z + container.scrollTop, w: r.width / z, h: r.height / z };
    }
    // Obstacles sit in a grid of cells: an arrow is checked only against the cards in the cells it crosses, not against all of
    // them, so a map of thousands of cards routes its arrows in milliseconds.
    const CELL = 160;
    function gridOf(list) {
      const m = new Map();
      for (const o of list) gridAdd(m, o);
      return m;
    }
    function gridAdd(m, o) {
      for (let cx = Math.floor(o.x / CELL); cx <= Math.floor((o.x + o.w) / CELL); cx++)
        for (let cy = Math.floor(o.y / CELL); cy <= Math.floor((o.y + o.h) / CELL); cy++) {
          const k = cx * 65536 + cy, a = m.get(k);
          if (a) a.push(o); else m.set(k, [o]);
        }
    }
    function gridNear(m, x0, y0, x1, y1, out) {
      for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++)
        for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) {
          const a = m.get(cx * 65536 + cy);
          if (a) for (const o of a) out.add(o);
        }
      return out;
    }
    // the width of a caption from the font of the captions, without asking the browser to lay the page out for each one
    let measureCtx = null, captionFont = null;
    function captionSize(t, label) {
      if (!captionFont) {
        const cs = getComputedStyle(t);
        captionFont = { font: `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, h: parseFloat(cs.fontSize) * 1.2 || 12 };
        measureCtx = document.createElement("canvas").getContext("2d");
        if (measureCtx) measureCtx.font = captionFont.font;
      }
      return { width: measureCtx ? measureCtx.measureText(label).width : label.length * 6, height: captionFont.h };
    }
    // the state of the last drawing; arrows that are hidden until a card is hovered are routed only for that card
    let st = null, temp = [], tempFor = null;
    function redraw() {
      const nodes = {};
      container.querySelectorAll("[data-node]").forEach((el) => {
        if (!nodes[el.dataset.node] && el.offsetParent !== null) nodes[el.dataset.node] = el;
      });
      const cr = container.getBoundingClientRect();
      // the layer of arrows must not keep the container wide: shrink it first, then measure the content
      for (const s of [svg, lsvg]) { s.setAttribute("width", 0); s.setAttribute("height", 0); }
      const cw = container.scrollWidth, ch = container.scrollHeight;
      const boxes = {};
      for (const [id, el] of Object.entries(nodes)) boxes[id] = box(el, cr);
      for (const s of [svg, lsvg]) { s.setAttribute("width", cw); s.setAttribute("height", ch); s.querySelectorAll("g").forEach((x) => x.remove()); }
      const g = document.createElementNS(NS, "g"), lg = document.createElementNS(NS, "g");
      svg.append(g); lsvg.append(lg);
      // obstacles are cards (not regions): an arrow is led around them where possible, the caption is put past them
      const obst = Object.entries(nodes).filter(([, el]) => !el.hasAttribute("data-region")).map(([id]) => ({ id, ...boxes[id] }));
      // an arrow between areas goes around the other areas: their frames are its obstacles, not the cards inside them
      const areaObst = Object.entries(nodes).filter(([, el]) => el.hasAttribute("data-region") && el.parentElement && el.parentElement.classList.contains("lx-arow")).map(([id]) => ({ id, ...boxes[id] }));
      const all = edges.filter((e) => boxes[e.from] && boxes[e.to] && e.from !== e.to && !hidden.has(e.kind));
      // in the modes where card arrows show only on hover they are not routed now: hovering a card routes its own few
      const lazy = container.classList.contains("edges-areas") || container.classList.contains("edges-hover");
      const later = new Map();
      if (lazy) all.forEach((e) => { if (!e.agg) for (const n of [e.from, e.to]) (later.get(n) || later.set(n, []).get(n)).push(e); });
      st = { boxes, g, lg, grid: gridOf(obst), agrid: areaObst.length ? gridOf(areaObst) : null, labels: new Map(), later };
      drawn = []; temp = []; tempFor = null;
      drawn = route(lazy ? all.filter((e) => e.agg) : all);
      applyFocus();
    }
    /** Routes and draws arrows over the boxes of the last drawing; returns the drawn ones. */
    function route(es) {
      const { boxes, g, lg, labels } = st;
      const seen = new Set();
      const hitsOf = (poly, skipA, skipB, agg) => {
        const grid = agg && st.agrid ? st.agrid : st.grid;
        seen.clear();
        let n = 0;
        for (let i = 1; i < poly.length; i++) {
          const [ax, ay] = poly[i - 1], [bx, by] = poly[i];
          for (const o of gridNear(grid, Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by), new Set())) {
            if (seen.has(o) || o.id === skipA || o.id === skipB) continue;
            if (polyHits([poly[i - 1], poly[i]], o, 3)) { seen.add(o); n++; }
          }
        }
        return n;
      };
      // the sides of exit and entry
      const list = es.map((e) => {
        const a = boxes[e.from], b = boxes[e.to];
        let sa, sb;
        if (b.x >= a.x + a.w + 8) (sa = "r"), (sb = "l");
        else if (a.x >= b.x + b.w + 8) (sa = "l"), (sb = "r");
        else if (b.y >= a.y + a.h) (sa = "b"), (sb = "t");
        else if (a.y >= b.y + b.h) (sa = "t"), (sb = "b");
        else (sa = "r"), (sb = "r");
        if (sa === "b" || sa === "t") {
          // in one column we go around on the right, not to cut the neighbor cards
          if (Math.abs(a.x - b.x) < 30 && Math.abs(a.y - b.y) > 120) (sa = "r"), (sb = "r");
        }
        // the path through other cards: we try other sides of exit and entry
        if (hitsOf(geom(a, b, sa, sb, 0.5, 0.5, 1).poly, e.from, e.to, e.agg)) {
          let best = null;
          for (const pa of "rltb") for (const pb of "rltb") {
            const gm = geom(a, b, pa, pb, 0.5, 0.5, 1);
            const score = hitsOf(gm.poly, e.from, e.to, e.agg) * 1000 + (pa === sa && pb === sb ? 0 : 120) + polyLen(gm.poly) * 0.15;
            if (!best || score < best.score) best = { score, pa, pb };
          }
          sa = best.pa; sb = best.pb;
        }
        return { e, a, b, sa, sb };
      });
      const slots = {};
      const slot = (id, side, item, other) => ((slots[id + side] = slots[id + side] || []).push({ item, other }));
      list.forEach((it) => {
        slot(it.e.from, it.sa, it, it.b);
        slot(it.e.to, it.sb, it, it.a);
      });
      for (const [key, arr] of Object.entries(slots)) {
        const side = key.slice(-1);
        const vertical = side === "l" || side === "r";
        arr.sort((p, q) => (vertical ? p.other.y + p.other.h / 2 - (q.other.y + q.other.h / 2) : p.other.x + p.other.w / 2 - (q.other.x + q.other.w / 2)));
        arr.forEach((s, i) => {
          const f = arr.length === 1 ? 0.5 : 0.2 + (0.6 * i) / (arr.length - 1);
          if (s.item.a === s.other) s.item.fb = f; else s.item.fa = f;
        });
      }
      const out = [];
      for (const it of list) {
        // the arrow shape: ordinary, and if it cuts other cards, with another bend where there are fewer crossings
        let gm = null, gh = Infinity;
        for (const km of [1, 0.55, 1.7, 2.4]) {
          const c = geom(it.a, it.b, it.sa, it.sb, it.fa ?? 0.5, it.fb ?? 0.5, km);
          const n = hitsOf(c.poly, it.e.from, it.e.to, it.e.agg);
          if (n < gh) { gm = c; gh = n; }
          if (!n) break;
        }
        const path = document.createElementNS(NS, "path");
        const kind = kinds[it.e.kind] || {};
        path.setAttribute("d", gm.d);
        path.setAttribute("class", "e" + (kind.dash ? " dash" : "") + (it.e.agg ? " agg" : ""));
        path.style.setProperty("--ec", colorOf(it.e.kind));
        path.setAttribute("marker-end", `url(#${markerFor[it.e.kind] || markerFor._})`);
        g.append(path);
        let text = null;
        const label = it.e.label || kind.label;
        if (label) {
          text = document.createElementNS(NS, "g");
          text.setAttribute("class", "lbl" + (it.e.agg ? " agg" : ""));
          text.style.setProperty("--ec", colorOf(it.e.kind));
          const plate = document.createElementNS(NS, "rect");
          plate.setAttribute("rx", 3);
          const t = document.createElementNS(NS, "text");
          t.setAttribute("text-anchor", "middle");
          t.setAttribute("dominant-baseline", "central");
          t.textContent = label;
          text.append(plate, t);
          lg.append(text);
          const tb = captionSize(t, label);
          const w = tb.width + 8, hh = tb.height + 2;
          // the place of the caption: the middle of the arrow; if there is another card or another caption, a shift along the arrow
          const cands = [gm.lx != null ? [gm.lx, gm.ly] : null].concat([0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.12, 0.88].map((f) => pointAt(gm.poly, f))).filter(Boolean);
          let best = null;
          for (const [px, py] of cands) {
            const r = { x: px - w / 2, y: py - hh / 2, w, h: hh };
            let cost = 0;
            for (const o of gridNear(st.grid, r.x, r.y, r.x + w, r.y + hh, new Set())) cost += overlap(r, o);
            for (const o of gridNear(labels, r.x, r.y, r.x + w, r.y + hh, new Set())) cost += overlap(r, o) * 2;
            if (!best || cost < best.cost - 0.5) best = { cost, r, px, py };
            if (!cost) break;
          }
          t.setAttribute("x", best.px); t.setAttribute("y", best.py);
          plate.setAttribute("x", best.r.x); plate.setAttribute("y", best.r.y);
          plate.setAttribute("width", w); plate.setAttribute("height", hh);
          gridAdd(labels, best.r);
        }
        out.push({ e: it.e, path, text });
      }
      return out;
    }
    const pt = (bx, side, f) => side === "r" ? [bx.x + bx.w, bx.y + bx.h * f] : side === "l" ? [bx.x, bx.y + bx.h * f] : side === "t" ? [bx.x + bx.w * f, bx.y] : [bx.x + bx.w * f, bx.y + bx.h];
    const dir = { r: [1, 0], l: [-1, 0], t: [0, -1], b: [0, 1] };
    /** The path of an arrow from box a (side sa, share fa) to b: {d, poly - a polyline for checks, lx, ly - the caption place at right angles}. */
    function geom(a, b, sa, sb, fa, fb, km) {
      const [x1, y1] = pt(a, sa, fa), [x2, y2] = pt(b, sb, fb);
      if (opts.route === "ortho") return ortho(x1, y1, sa, x2, y2, sb);
      const dist = Math.hypot(x2 - x1, y2 - y1);
      let k = Math.max(30, Math.min(160, dist * 0.45));
      if (sa === sb) k = Math.max(40, Math.min(110, Math.abs(y2 - y1) * 0.35));
      k *= km;
      const [dx1, dy1] = dir[sa], [dx2, dy2] = dir[sb];
      const c1 = [x1 + dx1 * k, y1 + dy1 * k], c2 = [x2 + dx2 * k, y2 + dy2 * k];
      const poly = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24, u = 1 - t;
        poly.push([u * u * u * x1 + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * x2,
          u * u * u * y1 + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * y2]);
      }
      return { d: `M${x1},${y1} C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${x2},${y2}`, poly, lx: null, ly: null };
    }
    // a rectangular path with rounded corners: exit sideways, a vertical at the target, entry sideways (or from top/bottom)
    function ortho(x1, y1, sa, x2, y2, sb) {
      let pts;
      if ((sa === "r" || sa === "l") && sa !== sb) {
        const gap = Math.abs(x2 - x1);
        const xm = gap > 60 ? x2 + (sb === "l" ? -18 : 18) : (x1 + x2) / 2;
        pts = [[x1, y1], [xm, y1], [xm, y2], [x2, y2]];
      } else if (sa === sb && (sa === "r" || sa === "l")) {
        const xm = sa === "r" ? Math.max(x1, x2) + 16 : Math.min(x1, x2) - 16;
        pts = [[x1, y1], [xm, y1], [xm, y2], [x2, y2]];
      } else {
        const ym = Math.abs(y2 - y1) > 60 ? y2 + (sb === "t" ? -16 : 16) : (y1 + y2) / 2;
        pts = [[x1, y1], [x1, ym], [x2, ym], [x2, y2]];
      }
      pts = pts.filter((p, i) => i === 0 || Math.abs(p[0] - pts[i - 1][0]) + Math.abs(p[1] - pts[i - 1][1]) > 0.5);
      let d = `M${pts[0][0]},${pts[0][1]}`;
      for (let i = 1; i < pts.length; i++) {
        const [x, y] = pts[i];
        if (i === pts.length - 1) { d += ` L${x},${y}`; break; }
        const [px, py] = pts[i - 1], [nx, ny] = pts[i + 1];
        const r = Math.min(6, Math.hypot(x - px, y - py) / 2, Math.hypot(nx - x, ny - y) / 2);
        const ax = x - Math.sign(x - px) * r, ay = y - Math.sign(y - py) * r;
        const bx = x + Math.sign(nx - x) * r, by = y + Math.sign(ny - y) * r;
        d += ` L${ax},${ay} Q${x},${y} ${bx},${by}`;
      }
      // the caption is at the middle of the longest horizontal segment
      let best = null;
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
        if (ay === by && (!best || Math.abs(bx - ax) > best.len)) best = { len: Math.abs(bx - ax), x: (ax + bx) / 2, y: ay };
      }
      return { d, poly: pts, lx: best ? best.x : (x1 + x2) / 2, ly: best ? best.y : (y1 + y2) / 2 };
    }
    function applyFocus() {
      // a card without arrows of its own does not turn the focus on: otherwise hovering it would put out the summary arrows for nothing
      const touches = (n) => !!n && (drawn.some((d) => d.e.from === n || d.e.to === n) || !!(st && st.later.has(n)));
      // on a white canvas arrows are shown only by hovering: an open (pinned) card does not hold its arrows
      const id = touches(hover) ? hover : !isPaper() && touches(pinned) ? pinned : null;
      // the arrows of the focused card that were not routed at rest are routed now and dropped when the focus leaves
      if (id !== tempFor) {
        temp.forEach((d) => { d.path.remove(); d.text && d.text.remove(); });
        drawn = drawn.filter((d) => !temp.includes(d));
        temp = id && st && st.later.has(id) ? route(st.later.get(id)) : [];
        drawn = drawn.concat(temp);
        tempFor = id;
      }
      svg.classList.toggle("focus", !!id);
      lsvg.classList.toggle("focus", !!id);
      container.classList.toggle("lx-focus", !!id);
      container.querySelectorAll(".lx-card.hl, .lx-card.sel").forEach((c) => c.classList.remove("hl", "sel"));
      if (!id) { drawn.forEach((d) => { d.path.classList.remove("hl"); d.text && d.text.classList.remove("hl"); }); return; }
      const near = new Set([id]);
      drawn.forEach((d) => {
        const on = d.e.from === id || d.e.to === id;
        d.path.classList.toggle("hl", on);
        d.text && d.text.classList.toggle("hl", on);
        if (on) { near.add(d.e.from); near.add(d.e.to); }
        if (on) g_raise(d);
      });
      near.forEach((n) => container.querySelectorAll(`[data-node="${CSS.escape(n)}"]`).forEach((c) => c.classList.add(n === id ? "sel" : "hl")));
    }
    function g_raise(d) { d.path.parentNode.append(d.path); d.text && d.text.parentNode.append(d.text); }
    // leaving a card is put out with a delay: when crossing the gap to a neighbor the background does not flicker
    let leaveT = 0;
    function isPaper() { return container.classList.contains("lx-surface-paper"); }
    // On a white canvas hovering does not work at once: the cursor must stay on the card for half a second.
    // Passing through a card on the way to another does not light arrows.
    let enterT = 0, pending = null;
    const setHover = (id) => {
      clearTimeout(leaveT);
      if (id && id === pending) return;
      clearTimeout(enterT); pending = null;
      if (id === hover) return;
      if (id && isPaper()) {
        if (hover) { hover = null; applyFocus(); }
        pending = id;
        enterT = setTimeout(() => { pending = null; hover = id; applyFocus(); }, 500);
        return;
      }
      hover = id; applyFocus();
    };
    container.addEventListener("mouseover", (e) => {
      // regions can also be arrow ends (data-node), but hovering them does not highlight
      const n = e.target.closest("[data-node]:not([data-region])");
      if (n) return setHover(n.dataset.node);
      // on a white canvas arrows live only while the cursor is right on the card; in other views with a margin for the gap
      if (hover || pending) { clearTimeout(leaveT); leaveT = setTimeout(() => setHover(null), isPaper() ? 30 : 220); }
    });
    container.addEventListener("mouseleave", () => { clearTimeout(leaveT); leaveT = setTimeout(() => setHover(null), isPaper() ? 30 : 120); });
    Lens.on("select", (id) => { pinned = id; applyFocus(); });
    let raf = 0;
    // a slow drawing (a big map while pictures load and sizes change) is not repeated on every frame: calls in a burst merge into one
    let slow = 0, timer = 0;
    const timed = () => { const t0 = performance.now(); redraw(); slow = performance.now() - t0 > 40 ? 150 : 0; };
    const schedule = () => {
      cancelAnimationFrame(raf); clearTimeout(timer);
      if (slow) timer = setTimeout(() => { raf = requestAnimationFrame(timed); }, slow);
      else raf = requestAnimationFrame(timed);
    };
    new ResizeObserver(schedule).observe(container);
    window.addEventListener("resize", schedule);
    Lens.on("relayout", schedule);
    if (document.fonts) document.fonts.ready.then(schedule);
    schedule();
    return {
      redraw: schedule,
      focus: (id) => { pinned = id; applyFocus(); },
      hide: (kind, off) => { off ? hidden.add(kind) : hidden.delete(kind); schedule(); },
      count: (kind) => edges.filter((e) => e.kind === kind).length,
    };
  };
  /** The layout of regions in stacks: layout.stacks = [[id, id], [id], ...] - each stack is a column of its own,
   *  the regions in it go one under another without gaps. The widths of the columns are layout.columns (260px by default). */
  Lens.stack = function (grid, layout) {
    const stacks = (layout || {}).stacks;
    if (!stacks) return;
    const byId = {};
    grid.querySelectorAll(":scope > [data-region]").forEach((el) => { byId[el.dataset.region] = el; el.style.gridArea = ""; });
    grid.style.gridTemplateAreas = "";
    grid.style.gridTemplateColumns = layout.columns || `repeat(${stacks.length}, 260px)`;
    const used = new Set();
    for (const ids of stacks) {
      const col = h("div", { class: "lx-stack" });
      for (const id of ids) if (byId[id]) { col.append(byId[id]); used.add(id); }
      grid.append(col);
    }
    for (const id in byId) if (!used.has(id)) byId[id].remove();
  };

  /** The legend of links: rows for the side panel, a click hides and shows a kind of link. */
  Lens.legend = function (kinds, api, counts) {
    return Object.entries(kinds).map(([k, v]) => {
      const el = h("div", { class: "lx-legend", title: "Show or hide", "--ec": Lens.color(v.color || "gray") },
        h("i", { class: v.dash ? "dash" : "" }), h("span", { class: "t" }, v.label || k),
        counts && counts[k] != null ? h("span", { class: "n" }, counts[k]) : null);
      el.onclick = () => { const off = !el.classList.contains("off"); el.classList.toggle("off", off); api.hide(k, off); };
      if (v.off) { el.classList.add("off"); api.hide(k, true); }
      return el;
    });
  };
  /**
   * Arrows by link fields between the placed records.
   * placed: Map(record id → region id), list: [{field | fields, label, color, dash, from, to, reverse, off, id, edgeLabel}] -
   * from/to limit the regions (a string or a list); records with one id are folded into one kind of link (one legend row);
   * edgeLabel: true - the arrow has the caption of its field. Returns {edges, kinds} for Lens.edges.
   */
  /** Summary arrows between regions: links of cards from different regions are folded into one arrow
   *  "region → region" with the number of links. placed: Map(card id → region id). The end is "@" + the region id
   *  (the region element must have data-node="@id"). */
  Lens.areaEdges = function (edges, placed) {
    const sum = new Map();
    for (const e of edges) {
      const a = placed.get(e.from), b = placed.get(e.to);
      if (!a || !b || a === b) continue;
      const key = a + "|" + b + "|" + e.kind;
      if (!sum.has(key)) sum.set(key, { from: "@" + a, to: "@" + b, kind: e.kind, n: 0, agg: true });
      sum.get(key).n++;
    }
    return [...sum.values()].map((e) => ({ ...e, label: String(e.n) }));
  };

  Lens.fieldEdges = function (placed, list) {
    const edges = [], kinds = {};
    const inSet = (want, v) => !want || want === v || (Array.isArray(want) && want.includes(v));
    (list || []).forEach((e, i) => {
      // fields - several fields as one kind of link; edgeLabel - a caption on each arrow:
      // true - the field caption by the schema of the record type, a string - one for all
      const fields = e.fields || [e.field];
      const kind = e.id || `${fields.join("+")}${e.to ? ":" + e.to : ""}${e.from ? "<" + e.from : ""}#${i}`;
      kinds[kind] = { label: e.label || fields.join(", "), color: e.color, dash: e.dash, off: e.off };
      for (const [id, reg] of placed) {
        if (!inSet(e.from, reg)) continue;
        for (const f of fields) {
          const label = e.edgeLabel === true ? Lens.label((R[id] || {}).type, f) : e.edgeLabel || null;
          for (const t of Lens.targets(id, f)) {
            if (t === id || !placed.has(t) || !inSet(e.to, placed.get(t))) continue;
            const edge = e.reverse ? { from: t, to: id, kind } : { from: id, to: t, kind };
            if (label) edge.label = label;
            edges.push(edge);
          }
        }
      }
    });
    const counts = {};
    edges.forEach((e) => (counts[e.kind] = (counts[e.kind] || 0) + 1));
    for (const k of Object.keys(kinds)) if (!counts[k]) delete kinds[k];
    return { edges, kinds, counts };
  };

  /**
   * The "Filters" section in the side panel: for each field chips of values, a click turns it on and off.
   * Inside a field the values are combined by "or", the fields by "and". Cards that do not fit
   * go dark (class fout). A record whose type has no such field lights up if it is linked to a fitting one.
   */
  Lens.filtersPanel = function (ui, fields, ids) {
    if (!fields || !fields.length) return;
    const on = {};
    const has = (r, f) => !!Lens.propSchema(r.type, f);
    const vals = (r, f) => [].concat(Lens.prop(r, f) ?? []).map(String);
    const pass = (r) => Object.entries(on).every(([f, set]) => !set.size || !has(r, f) || vals(r, f).some((v) => set.has(v)));
    const own = (r) => Object.entries(on).some(([f, set]) => set.size && has(r, f));
    function apply() {
      const active = Object.values(on).some((s) => s.size);
      const ok = new Set();
      if (active) {
        for (const id of ids) { const r = R[id]; if (r && own(r) && pass(r)) ok.add(id); }
        for (const id of ids) {
          const r = R[id];
          if (!r || own(r) || ok.has(id)) continue;
          const near = Lens.links(id).map((l) => l.id).concat(Lens.back(id).map((b) => b.id));
          if (near.some((n) => ok.has(n))) ok.add(id);
        }
      }
      document.querySelectorAll(".lx-main .lx-card[data-id]").forEach((c) => c.classList.toggle("fout", active && !ok.has(c.dataset.id)));
      Lens.emit("filter", active ? ok : null);
    }
    const body = ui.section("Filters");
    for (const f of fields) {
      const count = new Map();
      let type = null;
      for (const id of ids) {
        const r = R[id];
        if (!r || !has(r, f)) continue;
        type = type || r.type;
        for (const v of vals(r, f)) count.set(v, (count.get(v) || 0) + 1);
      }
      if (!count.size) continue;
      on[f] = new Set();
      const s = Lens.propSchema(type, f) || {};
      const order = (s.options || []).map((o) => o.name);
      const keys = [...count.keys()].sort((a, b) => {
        const ia = order.indexOf(a), ib = order.indexOf(b);
        if (ia !== ib) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
        return count.get(b) - count.get(a);
      });
      const row = h("div", { class: "lx-filter" });
      for (const v of keys) {
        const o = Lens.option(type, f, v);
        const text = o ? o.text : R[v] ? R[v].title : v;
        const chip = h("button", { class: "lx-fchip", ...Lens.tone(o ? o.color : "default"), title: text },
          R[v] ? Lens.icon(R[v]) : h("i", { class: "dot" }), h("span", { class: "t" }, text), h("span", { class: "n" }, count.get(v)));
        chip.onclick = () => {
          const set = on[f];
          set.has(v) ? set.delete(v) : set.add(v);
          chip.classList.toggle("on", set.has(v));
          apply();
        };
        row.append(chip);
      }
      body.append(h("div", { class: "lx-fgroup" }, h("div", { class: "lx-flabel" }, Lens.label(type, f)), row));
    }
  };

  /** A switch of several options: options = [[value, label], ...]. */
  // The controls are the component library's (shtukbase-ui-html: button, select, the segmented choice of panel-section);
  // the kit draws their markup and the library's CSS draws them (the kit's fallback CSS when the project has no library).
  /** The attributes of a library button: variant default | secondary | outline | ghost | destructive, size sm | default | icon. */
  const btn = (variant, size, extra) => ({ type: "button", "data-slot": "button", class: "button" + (extra ? " " + extra : ""), "data-variant": variant, "data-size": size || "sm" });
  Lens.btn = btn;
  Lens.button = (label, variant, onclick, attrs) => h("button", { ...btn(variant || "secondary"), onclick, ...(attrs || {}) }, label);
  Lens.segmented = function (options, value, onchange) {
    const el = h("div", { class: "panel-section-seg lx-seg", role: "radiogroup" });
    const set = (v) => { value = v; el.querySelectorAll("button").forEach((b) => { const on = b.dataset.v === String(v); b.classList.toggle("on", on); b.setAttribute("aria-checked", on ? "true" : "false"); }); };
    for (const [v, label] of options) el.append(h("button", { type: "button", role: "radio", "data-v": v, title: String(label), onclick: () => { set(v); onchange(v); } }, label));
    set(value);
    return el;
  };
  /** A library select: a native <select> in a span with the chevron. options: [[value, label]]. */
  Lens.select = function (options, value, onchange, attrs) {
    const sel = h("select", { "data-slot": "select-trigger", class: "select-trigger", onchange: (e) => onchange(e.target.value), ...(attrs || {}) },
      options.map(([v, l]) => h("option", { value: String(v), ...(String(v) === String(value) ? { selected: "" } : {}) }, String(l))));
    const box = h("span", { "data-slot": "select", class: "select", "data-variant": "filled", "data-size": "sm",
      html: '<svg data-slot="select-icon" class="select-icon" viewBox="0 0 8 5" aria-hidden="true"><path d="M.5.5 4 4 7.5.5"/></svg>' });
    box.prepend(sel);
    return box;
  };

  /**
   * The "no long rows" rule: how many columns to give a group of count cards or regions.
   * Up to three stand in one row; more, and the group is folded into a grid close to a square (9 is 3×3, 6 is 3×2),
   * a row no longer than max (4 by default).
   */
  Lens.gridCols = (count, max) => Math.max(1, Math.min(max || 4, count <= 3 ? count || 1 : Math.ceil(Math.sqrt(count))));

  /** The rows "title - number" for the overview: pairs = [[label, value], ...]. */
  Lens.stats = (pairs) => pairs.map(([k, v]) => h("div", { class: "lx-stat" }, h("span", {}, k), h("b", {}, v)));
  /**
   * The "Links" section in the side panel: the display mode (all / on hover) and the legend switches.
   * container is the element with arrows (it gets the class edges-hover), mode is the initial mode.
   */
  Lens.edgesPanel = function (ui, container, kinds, api, counts, mode, withAreas) {
    const apply = (m) => {
      container.classList.toggle("edges-hover", m === "hover");
      container.classList.toggle("edges-areas", m === "areas");
      // card arrows hidden at rest are routed only on hover, so another mode needs another drawing
      if (api && api.redraw) api.redraw();
    };
    apply(mode || "all");
    const modes = [["all", "All"], ["hover", "On hover"]];
    if (withAreas) modes.unshift(["areas", "Regions"]);
    const lab = (m) => (modes.find(([v]) => v === m) || [, ""])[1];
    const body = ui.section("Links",
      Lens.segmented(modes, mode || "all", (m) => { apply(m); body.setAnswer(lab(m)); }),
      withAreas ? h("div", { class: "lx-hint" }, "\"Regions\" is one arrow between regions with the number of links; the arrows to cards are visible on hover.") : null,
      ...Lens.legend(kinds, api, counts));
    if (body.setAnswer) body.setAnswer(lab(mode || "all"));
  };

  /** The "Background" section in the side panel: clean, dots or grid. The choice is remembered for all lenses. */
  Lens.backgroundPanel = function (ui, main) {
    const KEY = "lx-bg";
    const apply = (v) => {
      ["plain", "dots", "grid"].forEach((k) => main.classList.toggle("bg-" + k, k === v));
      store.set(KEY, v);
    };
    const v = store.get(KEY, "dots");
    apply(v);
    const opts = [["plain", "Clean"], ["dots", "Dots"], ["grid", "Grid"]];
    const lab = (x) => (opts.find(([k]) => k === x) || [, ""])[1];
    const body = ui.section("Background", Lens.segmented(opts, v, (x) => { apply(x); body.setAnswer(lab(x)); }));
    if (body.setAnswer) body.setAnswer(lab(v));
  };

  // ---------- layers: readiness, stages, code, product, discrepancies ----------
  // A layer is a way to color the same cards. The data: the status of a record, the facts about the code from the build (D.code:
  // files and tests in repoPaths, the last commit, a table from the field code), the realizes* links with the product.
  const STAGES = [
    { id: "idea", label: "Idea", color: "gray", score: 0.1, words: ["proposed", "draft", "candidate", "needed", "idea", "backlog", "later"] },
    { id: "plan", label: "Planned", color: "blue", score: 0.3, words: ["planned", "accepted", "approved", "waiting-access", "ready", "todo", "demo", "stage2"] },
    { id: "work", label: "In progress", color: "orange", score: 0.6, words: ["in-progress", "progress", "preparing", "running", "building", "partial", "wip", "doing", "review"] },
    { id: "done", label: "Done", color: "green", score: 1, words: ["built", "exists", "done", "enforced", "live", "shipped", "released", "implemented", "library"] },
    { id: "gone", label: "Removed", color: "red", score: 0, words: ["removed", "deprecated", "rejected", "superseded", "archived"] },
  ];
  const STAGE = Object.fromEntries(STAGES.map((s) => [s.id, s]));
  const plural = (n, one, many) => n + " " + (Math.abs(n) === 1 ? one : many);
  const kilo = (n) => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + "k" : String(n));
  const shortDate = (d) => (d ? d.slice(8, 10) + "." + d.slice(5, 7) : "");
  const BUCKETS = [[80, "green"], [50, "yellow"], [20, "orange"], [0, "gray"]];
  const bucket = (p) => BUCKETS.find(([min]) => p >= min)[1];

  const facts = {
    words: {},
    stageOfWord(w) {
      if (typeof w !== "string") return null;
      const own = facts.words[w];
      if (own && STAGE[own]) return STAGE[own];
      return STAGES.find((s) => s.words.includes(w)) || null;
    },
    code: (id) => (D.code || {})[id] || null,
    /** The declared stage: by the status of the record. */
    declared: (r) => facts.stageOfWord(r && r.props && r.props.status),
    /** The stage that is visible by the fact: the declared one, and without a status by the table, the code or the field stage. */
    stage(r) {
      const st = facts.declared(r);
      if (st) return st;
      const f = facts.code(r.id);
      if (f && "table" in f) return f.table ? STAGE.done : facts.stageOfWord(r.props.stage) || STAGE.idea;
      if (f && f.files) return STAGE.work;
      return facts.stageOfWord(r.props && r.props.stage);
    },
    product(r) {
      const out = { total: 0, scored: 0, sum: 0, done: 0, byType: {}, byStage: {} };
      const seen = new Set();
      for (const l of Lens.links(r.id)) {
        if (!/^realizes/.test(l.field) || seen.has(l.id) || !R[l.id]) continue;
        seen.add(l.id);
        const t = R[l.id];
        out.total++;
        out.byType[t.type] = (out.byType[t.type] || 0) + 1;
        const st = facts.declared(t);
        if (!st) continue;
        out.scored++; out.sum += st.score;
        out.byStage[st.id] = (out.byStage[st.id] || 0) + 1;
        if (st.id === "done") out.done++;
      }
      out.score = out.scored ? out.sum / out.scored : null;
      return out;
    },
    /** Readiness 0-100 and what it is made of: [{label, weight, value}]. */
    readiness(r) {
      const sig = [], f = facts.code(r.id), st = facts.declared(r);
      if (st) sig.push({ label: "Status \"" + r.props.status + "\": " + st.label.toLowerCase(), weight: 2, value: st.score });
      if (f && f.files != null) {
        sig.push({ label: f.files ? "Code: " + plural(f.files, "file", "files") : "No code", weight: 2, value: f.files ? 1 : 0 });
        sig.push({ label: f.tests ? "Tests: " + f.tests : "No tests", weight: 1, value: f.tests ? 1 : 0 });
      }
      if (f && "table" in f) sig.push({ label: f.table ? "A table in the schema" : "No table in the schema", weight: 3, value: f.table ? 1 : 0 });
      if (!st && f && "table" in f && r.props.stage) {
        const s2 = facts.stageOfWord(r.props.stage);
        if (s2) sig.push({ label: "Stage \"" + r.props.stage + "\"", weight: 1, value: f.table ? 1 : s2.score });
      }
      const p = facts.product(r);
      if (p.score != null) sig.push({ label: "Product: done " + p.done + " of " + p.scored, weight: 1, value: p.score });
      if (!sig.length) return null;
      const w = sig.reduce((a, s) => a + s.weight, 0);
      return { pct: Math.round((sig.reduce((a, s) => a + s.weight * s.value, 0) / w) * 100), sig };
    },
    gaps(r) {
      const out = [], f = facts.code(r.id), st = facts.declared(r);
      if (f && f.missing) out.push({ tone: "red", text: "Path not found: " + f.missing.join(", ") });
      if (st && (st.id === "idea" || st.id === "plan") && f && f.files) out.push({ tone: "orange", text: `Status "${r.props.status}", but the code already exists (${plural(f.files, "file", "files")})` });
      if (st && st.id === "done" && f && f.files === 0 && !f.missing) out.push({ tone: "red", text: "Status \"done\", but there is no code" });
      if (f && f.files && !f.tests) out.push({ tone: "orange", text: "Code without tests" });
      if (f && f.table === null && (r.props.demo === true || r.props.stage === "demo")) out.push({ tone: "red", text: "Needed for the demo, but there is no table in the schema" });
      if (f && f.table && r.props.stage === "later") out.push({ tone: "gray", text: "Stage \"later\", but the table already exists" });
      if (st && st.id === "gone" && f && f.files) out.push({ tone: "orange", text: "Removed, but the code remains" });
      if (facts.realizingTypes().has(r.type) && !Object.keys(r.props || {}).some((k) => /^realizes/.test(k) && [].concat(r.props[k]).length))
        out.push({ tone: "gray", text: "Not linked to the product" });
      return out;
    },
    _rt: null,
    realizingTypes() {
      if (facts._rt) return facts._rt;
      facts._rt = new Set();
      for (const r of Object.values(R)) if (Object.keys(r.props || {}).some((k) => /^realizes/.test(k))) facts._rt.add(r.type);
      return facts._rt;
    },
  };
  Lens.facts = facts;

  const bar = (parts, title) => h("span", { class: "lx-bar", title },
    parts.filter(([, v]) => v > 0).map(([color, v]) => h("i", { style: { flexGrow: v, background: Lens.color(color) } })));
  const stageParts = (byStage) => STAGES.map((s) => [s.color, byStage[s.id] || 0]);

  const LAYERS = {
    plain: { label: "Schema", hint: "The ordinary view of the lens." },
    ready: {
      label: "Readiness",
      hint: "A percentage from the status (weight 2), the presence of code (2) and tests (1), a table in the schema (3) and the readiness of the linked parts of the product (1). Hover the bar to see what it is made of.",
      card(r, compact) {
        const rd = facts.readiness(r);
        if (!rd) return null;
        const title = rd.sig.map((s) => `${s.value >= 1 ? "✓" : s.value > 0 ? "◐" : "✗"} ${s.label}`).join("\n");
        return h("div", { class: "lx-lay ready", title, style: { "--lay": Lens.color(bucket(rd.pct)) } },
          h("span", { class: "lx-bar" }, h("i", { style: { width: rd.pct + "%", background: "var(--lay)" } })),
          h("b", {}, rd.pct + "%"), compact ? null : h("span", { class: "k" }, rd.sig.filter((s) => s.value < 1).length ? "" : "all there"));
      },
      tint: (r) => { const rd = facts.readiness(r); return rd ? bucket(rd.pct) : null; },
      region(recs) {
        const v = recs.map(facts.readiness).filter(Boolean);
        if (!v.length) return null;
        const avg = Math.round(v.reduce((a, x) => a + x.pct, 0) / v.length);
        return [h("span", { class: "lx-bar", title: `Average readiness ${avg}%` }, h("i", { style: { width: avg + "%", background: Lens.color(bucket(avg)) } })), h("span", { class: "v" }, avg + "%")];
      },
      total(recs) {
        const v = recs.map(facts.readiness).filter(Boolean);
        return v.length ? Math.round(v.reduce((a, x) => a + x.pct, 0) / v.length) + "%" : "";
      },
      legend: () => BUCKETS.map(([min, c], i) => Lens.chip(i ? `${min}–${BUCKETS[i - 1][0] - 1}%` : `${min}% and above`, c)),
    },
    stage: {
      label: "Stages",
      hint: "The stage by the status of the record. For records without a status, by the fact: whether there is a table or code.",
      card(r) {
        const st = facts.stage(r);
        if (!st) return null;
        const raw = r.props && (r.props.status || r.props.stage);
        return h("div", { class: "lx-lay stage" }, Lens.chip(st.label, st.color), raw ? h("span", { class: "k" }, raw) : null);
      },
      tint: (r) => { const st = facts.stage(r); return st ? st.color : null; },
      region(recs) {
        const by = {};
        for (const r of recs) { const st = facts.stage(r); if (st) by[st.id] = (by[st.id] || 0) + 1; }
        const n = Object.values(by).reduce((a, b) => a + b, 0);
        if (!n) return null;
        return [bar(stageParts(by), STAGES.filter((s) => by[s.id]).map((s) => `${s.label}: ${by[s.id]}`).join("\n")), h("span", { class: "v" }, (by.done || 0) + "/" + n)];
      },
      total(recs) { const n = recs.filter((r) => facts.stage(r) === STAGE.done).length; return n + "/" + recs.filter((r) => facts.stage(r)).length; },
      legend: (recs) => STAGES.map((s) => Lens.chip(`${s.label} · ${recs.filter((r) => facts.stage(r) === s).length}`, s.color)),
    },
    code: {
      label: "Code",
      hint: "Files and tests in the folders from repoPaths, lines, the date of the last commit. For tables: whether a table with the name from the field code exists in the Drizzle schema.",
      card(r, compact) {
        const f = facts.code(r.id);
        if (!f) return null;
        const bits = [];
        if (f.files != null) {
          if (f.files) {
            bits.push(h("span", { class: "ok" }, plural(f.files, "file", "files")));
            if (!compact) bits.push(h("span", {}, kilo(f.lines) + " lines"));
            bits.push(h("span", { class: f.tests ? "ok" : "warn" }, f.tests ? plural(f.tests, "test", "tests") : "no tests"));
            if (f.last && !compact) bits.push(h("span", { title: "Last commit " + f.last }, "changed " + shortDate(f.last)));
          } else bits.push(h("span", { class: "no" }, f.missing ? "path not found" : "no code"));
        }
        if ("table" in f) bits.push(f.table ? h("span", { class: "ok", title: f.table }, "table · " + f.table.split("/").pop()) : h("span", { class: "no" }, "no table"));
        return bits.length ? h("div", { class: "lx-lay code" }, bits) : null;
      },
      tint: (r) => { const f = facts.code(r.id); if (!f) return null; return f.files || f.table ? (f.files && !f.tests ? "yellow" : "green") : "red"; },
      region(recs) {
        const fs = recs.map((r) => facts.code(r.id)).filter(Boolean);
        if (!fs.length) return null;
        const has = fs.filter((f) => f.files || f.table).length;
        return [bar([["green", has], ["red", fs.length - has]], `With code ${has} of ${fs.length}`), h("span", { class: "v" }, has + "/" + fs.length)];
      },
      total(recs) { const fs = recs.map((r) => facts.code(r.id)).filter(Boolean); return fs.filter((f) => f.files || f.table).length + "/" + fs.length; },
      legend: () => [Lens.chip("code and tests", "green"), Lens.chip("code without tests", "yellow"), Lens.chip("no code", "red")],
    },
    product: {
      label: "Product",
      hint: "What of the product the record realizes (the realizes... fields): how many screens, capabilities, actions and concepts, and at which stage they are.",
      card(r, compact) {
        const p = facts.product(r);
        if (!p.total) return null;
        const types = Object.entries(p.byType).sort((a, b) => b[1] - a[1]);
        const title = types.map(([t, n]) => `${Lens.typeTitle(t)}: ${n}`).join("\n") + (p.scored ? `\nDone ${p.done} of ${p.scored}` : "");
        return h("div", { class: "lx-lay product", title },
          p.scored ? bar(stageParts(p.byStage)) : null,
          compact ? h("b", {}, p.total) : types.map(([t, n]) => h("span", {}, Lens.glyph((D.types[t] || {}).icon, (D.types[t] || {}).collection), " " + n)));
      },
      tint: (r) => { const p = facts.product(r); return p.total ? (p.score >= 0.8 ? "green" : p.score >= 0.4 ? "yellow" : "blue") : null; },
      region(recs) {
        let total = 0; const by = {};
        for (const r of recs) { const p = facts.product(r); total += p.total; for (const k in p.byStage) by[k] = (by[k] || 0) + p.byStage[k]; }
        return total ? [bar(stageParts(by)), h("span", { class: "v" }, total)] : null;
      },
      total(recs) { return String(recs.reduce((a, r) => a + facts.product(r).total, 0)); },
      legend: () => STAGES.slice(0, 4).map((s) => Lens.chip(s.label, s.color)),
    },
    gaps: {
      label: "Discrepancies",
      hint: "Where the base and the code say different things: the status lags behind the code, done without code, code without tests, a table needed for the demo is not created, a record is not linked to the product.",
      card(r, compact) {
        const g = facts.gaps(r);
        if (!g.length) return null;
        if (compact) return h("div", { class: "lx-lay gaps", title: g.map((x) => "• " + x.text).join("\n") }, h("span", { class: "gd", style: { background: Lens.color(g[0].tone) } }), h("b", {}, g.length));
        return h("div", { class: "lx-lay gaps" }, g.map((x) => h("div", { class: "gi" }, h("span", { class: "gd", style: { background: Lens.color(x.tone) } }), x.text)));
      },
      tint: (r) => { const g = facts.gaps(r); return g.length ? (g.some((x) => x.tone === "red") ? "red" : g.some((x) => x.tone === "orange") ? "orange" : "gray") : null; },
      region(recs) {
        const n = recs.reduce((a, r) => a + facts.gaps(r).length, 0);
        return n ? [h("span", { class: "v warn" }, "⚠ " + n)] : null;
      },
      total(recs) { const n = recs.reduce((a, r) => a + facts.gaps(r).length, 0); return n ? String(n) : ""; },
      legend: () => [Lens.chip("blocks", "red"), Lens.chip("worth fixing", "orange"), Lens.chip("for information", "gray")],
    },
  };
  Lens.layerDefs = LAYERS;

  /** The layers of a lens: a switch in the header (keys 1-6), coloring of the cards and a summary by regions.
   *  opts from YAML: true or { default, only: [ready, code, ...], stages: { status: idea|plan|work|done|gone } }. */
  Lens.layers = function (ui, opts) {
    opts = opts === true ? {} : opts || {};
    Object.assign(facts.words, opts.stages || {});
    const names = ["plain", ...(opts.only || ["ready", "stage", "code", "product", "gaps"])].filter((n) => LAYERS[n]);
    const KEY = "lx-layer:" + (Lens.cfg && Lens.cfg.id || location.pathname);
    // ?layer=code in the address opens the needed layer at once (handy for links)
    let cur = new URLSearchParams(location.search).get("layer") || store.get(KEY, opts.default || "plain");
    if (!names.includes(cur)) cur = "plain";
    const root = ui.main;
    const shown = () => [...new Set([...root.querySelectorAll(".lx-card[data-id]")].map((c) => c.dataset.id))].map((id) => R[id]).filter(Boolean);

    // the "Layer" section in the "Details" panel, first: option rows with a number and a check mark, below an explanation and a legend
    const box = ui.section("Layer");
    box.card.parentNode.prepend(box.card);
    const list = h("div", { class: "lx-opts", role: "radiogroup" });
    const btns = {};
    names.forEach((n, i) => {
      btns[n] = h("button", { class: "lx-opt", type: "button", role: "radio", "data-v": n, title: `${LAYERS[n].hint} (key ${i + 1})`, onclick: () => set(n) },
        h("span", { class: "t" }, LAYERS[n].label), h("span", { class: "n" }), h("span", { class: "k" }, String(i + 1)), Lens.svgIcon("check"));
      list.append(btns[n]);
    });
    const side = h("div", { class: "lx-laybody" });
    box.append(list, side);

    function decorate() {
      let changed = false;
      const L = LAYERS[cur];
      root.querySelectorAll(".lx-card[data-id]").forEach((card) => {
        if (card.dataset.lay === cur) return;
        changed = true;
        card.dataset.lay = cur;
        card.querySelectorAll(":scope > .lx-lay").forEach((x) => x.remove());
        card.classList.remove("lay-dim", "lay-tint");
        card.style.removeProperty("--lay-c");
        if (cur === "plain") return;
        const r = R[card.dataset.id];
        const compact = card.classList.contains("compact");
        const node = r && L.card(r, compact);
        const tint = r && L.tint(r);
        if (node) { if (compact) node.classList.add("mini"); card.append(node); }
        if (tint) { card.classList.add("lay-tint"); card.style.setProperty("--lay-c", Lens.color(tint)); }
        if (!node) card.classList.add("lay-dim");
      });
      root.querySelectorAll(".lx-region[data-region]").forEach((reg) => {
        const rh = reg.querySelector(":scope > .rh");
        // invisible wrapper rows (lx-plain) without a summary of their own: otherwise extra strips over the regions
        if (!rh || reg.classList.contains("lx-plain") || reg.dataset.lay === cur) return;
        changed = true;
        reg.dataset.lay = cur;
        reg.querySelectorAll(":scope > .lx-ragg").forEach((x) => x.remove());
        if (cur === "plain") return;
        const recs = [...new Set([...reg.querySelectorAll(".lx-card[data-id]")].map((c) => c.dataset.id))].map((id) => R[id]).filter(Boolean);
        const agg = recs.length && L.region(recs);
        // on a separate line under the title: in a narrow region the title does not shrink
        if (agg) rh.after(h("div", { class: "lx-ragg" }, agg));
      });
      if (changed) Lens.emit("relayout");
    }
    function renderSide() {
      side.replaceChildren();
      const L = LAYERS[cur];
      const recs = shown();
      side.append(h("div", { class: "lx-hint" }, L.hint));
      if (L.legend) side.append(h("div", { class: "lx-laylegend" }, L.legend(recs)));
      if (cur === "gaps") {
        const counts = {};
        for (const r of recs) for (const g of facts.gaps(r)) { const k = g.text.replace(/\(.*\)|: .*/, "").trim(); counts[k] = (counts[k] || 0) + 1; }
        side.append(...Lens.stats(Object.entries(counts).sort((a, b) => b[1] - a[1])));
      }
    }
    function set(n) {
      cur = n;
      store.set(KEY, n);
      root.dataset.layer = n;
      Object.entries(btns).forEach(([k, b]) => { b.classList.toggle("on", k === n); b.setAttribute("aria-checked", String(k === n)); });
      box.setAnswer(n === "plain" ? "" : LAYERS[n].label);
      decorate();
      renderSide();
    }
    function counts() {
      const recs = shown();
      for (const n of names) btns[n].querySelector(".n").textContent = LAYERS[n].total ? LAYERS[n].total(recs) : "";
    }
    document.addEventListener("keydown", (e) => {
      if (isTyping() || e.metaKey || e.ctrlKey || e.altKey) return;
      const i = Number(e.key) - 1;
      if (i >= 0 && i < names.length) set(names[i]);
    });
    let raf = 0;
    new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(decorate); }).observe(root, { childList: true, subtree: true });
    set(cur);
    counts();
    return { set, get: () => cur };
  };

  // ---------- icons (lines as in Shtukbase) ----------
  const ICONS = {
    panel: '<rect x="2.5" y="3.5" width="15" height="13" rx="2.5"/><path d="M12.5 3.5v13"/>',
    panelleft: '<rect x="2.5" y="3.5" width="15" height="13" rx="2.5"/><path d="M7.5 3.5v13"/>',
    sun: '<circle cx="10" cy="10" r="3.2"/><path d="M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M4.7 15.3 6 14M14 6l1.3-1.3"/>',
    moon: '<path d="M16 12.3A6.5 6.5 0 0 1 7.7 4a6.5 6.5 0 1 0 8.3 8.3z"/>',
    palette: '<path d="M10 2.8a7.2 7.2 0 1 0 0 14.4c1 0 1.5-.6 1.5-1.3 0-.9-.8-1.2-.8-2 0-.8.6-1.4 1.5-1.4h1.6a3.4 3.4 0 0 0 3.4-3.4c0-3.5-3.2-6.3-7.2-6.3z"/><circle cx="6.4" cy="9.4" r=".9"/><circle cx="8.6" cy="6.2" r=".9"/><circle cx="12.3" cy="6.4" r=".9"/>',
    search: '<circle cx="8.8" cy="8.8" r="5.3"/><path d="m12.8 12.8 4 4"/>',
    plus: '<path d="M10 4.5v11M4.5 10h11"/>',
    minus: '<path d="M4.5 10h11"/>',
    fit: '<path d="M3.5 7.5v-4h4M16.5 7.5v-4h-4M3.5 12.5v4h4M16.5 12.5v4h-4"/>',
    close: '<path d="m5 5 10 10M15 5 5 15"/>',
    back: '<path d="M12.5 4.5 7 10l5.5 5.5"/>',
    link: '<path d="M8.6 11.4a3 3 0 0 0 4.2 0l2.5-2.5a3 3 0 0 0-4.2-4.2l-.9.9M11.4 8.6a3 3 0 0 0-4.2 0l-2.5 2.5a3 3 0 0 0 4.2 4.2l.9-.9"/>',
    chevron: '<path d="m7.5 4.5 5.5 5.5-5.5 5.5"/>',
    dchev: '<path d="m4.5 5 5 5-5 5M10.5 5l5 5-5 5"/>',
    expand: '<path d="M12 3.5h4.5V8M16.5 3.5l-5 5M8 16.5H3.5V12M3.5 16.5l5-5"/>',
    check: '<path d="m4.5 10.5 3.5 3.5 7.5-8"/>',
    sidepeek: '<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><rect x="10.5" y="6" width="4.5" height="8" rx=".8" fill="currentColor" fill-opacity=".45" stroke="none"/>',
    centerpeek: '<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><rect x="5.5" y="6.5" width="9" height="7" rx=".8" fill="currentColor" fill-opacity=".45" stroke="none"/>',
    sidepanel: '<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><path d="M11.5 3.5v13"/><rect x="12.5" y="5" width="3.5" height="10" rx=".6" fill="currentColor" fill-opacity=".45" stroke="none"/>',
    cardpeek: '<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><rect x="5" y="6.5" width="3" height="2.5" rx=".6"/><rect x="9.5" y="8" width="5.5" height="6" rx="1.2" fill="currentColor" fill-opacity=".45" stroke="none"/>',
    pinwindow: '<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><rect x="9" y="7" width="6" height="6.5" rx="1" fill="currentColor" fill-opacity=".45" stroke="none"/><path d="M2.5 6.5h15"/>',
    pinboard: '<path d="M8 3.5h4l-.6 4.2 2.6 2.3H6l2.6-2.3z"/><path d="M10 10v6.5"/>',
  };
  Lens.svgIcon = (name) => h("span", { class: "lx-ico", html: `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ""}</svg>` });
  Lens.iconBtn = (name, title, onclick) => h("button", { ...btn("ghost", "icon"), title, "aria-label": title, onclick }, Lens.svgIcon(name));

  // ---------- shell ----------
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    store.set("lx-theme", t);
    const b = document.querySelector(".lx-theme-btn");
    if (b) b.replaceChildren(Lens.svgIcon(t === "dark" ? "sun" : "moon"));
  }
  // The view settings (record mode, widths, theme, background) are common for all lenses. localStorage is shared by the lenses of one
  // origin: a site, files from disk in Chrome and Electron. Where it is closed or separate for each file (a sandbox without
  // allow-same-origin, a private mode, file:// in Firefox), window.name helps: it lives while the tab or window lives,
  // and passes to the next lens opened in it. In the page memory, in case everything is closed.
  const PREFS = "lx-prefs:", mem = {};
  // Settings from the address apply to this showing and are not remembered: ?skin=keer&theme=dark&view=deps. The common keys (theme, skin,
  // bg, side, sidebar, left, open-mode, reader-look, reader-look-card, reader-fields, reader-text) are lx-<name>; ?sidebar=closed&panel=closed shows the folded sheets (a value of 0, closed or false is closed); the others are the lens's own settings (Lens.prefs.lens(name)), for example the view view.
  // Handy for links and shots. If the user chose another value, it is remembered as usual.
  const URL_SHARED = ["theme", "skin", "bg", "side", "sidebar", "left", "open-mode", "reader-look", "reader-look-card", "reader-fields", "reader-text"], URL_ALIAS = { panel: "side" }, fromUrl = {};
  try {
    for (const [k0, v] of new URLSearchParams(window.LENS_FRAME_URL ? new URL(window.LENS_FRAME_URL).search : location.search)) {
      const k = URL_ALIAS[k0] || k0;
      const key = URL_SHARED.includes(k) ? "lx-" + k : "lx-lens:" + decodeURI(location.pathname) + ":" + k;
      mem[key] = fromUrl[key] = v;
    }
  } catch (e) {}
  const named = () => { try { return window.name && window.name.startsWith(PREFS) ? JSON.parse(window.name.slice(PREFS.length)) : {}; } catch (e) { return {}; } };
  const store = {
    get: (k, d) => {
      if (k in mem) return mem[k];
      try { const v = localStorage.getItem(k); if (v != null) return v; } catch (e) {}
      const n = named();
      return k in n ? n[k] : d;
    },
    set: (k, v) => {
      mem[k] = v = String(v);
      if (k in fromUrl) { if (fromUrl[k] === v) return; delete fromUrl[k]; }
      try { localStorage.setItem(k, v); } catch (e) {}
      try { if (!window.name || window.name.startsWith(PREFS)) { const n = named(); n[k] = v; window.name = PREFS + JSON.stringify(n); } } catch (e) {}
    },
  };
  /**
   * Lens.prefs is the only place where the kit keeps the user's view settings. The keys have the prefix `lx-`.
   * Common for all lenses: lx-theme, lx-bg, lx-open-mode, lx-reader-w-<mode>, lx-card-x/-y/-pin, lx-reader-w-card/-h-card,
   * lx-reader-look (page | compact), lx-reader-look-card, lx-reader-fields (list | row), lx-reader-text (column | full),
   * lx-fold:<section>, lx-side. A lens's own: Lens.prefs.lens(name) → lx-lens:<lens path>:<name> (the scale and the place of the canvas).
   * lx-prefs-version is the version of the format: if the format changes, the old keys are converted by it.
   */
  const PREFS_VERSION = "1";
  Lens.prefs = {
    version: PREFS_VERSION,
    get: store.get,
    set: store.set,
    lens: (name) => "lx-lens:" + decodeURI(location.pathname) + ":" + name,
  };
  if (store.get("lx-prefs-version", null) !== PREFS_VERSION) store.set("lx-prefs-version", PREFS_VERSION);
  Lens.store = store;

  // ---------- style (skin) ----------
  // A skin is the values of the kit variables (colors, shadows, radii, font) for the light and the dark theme; they lie in the package
  // kit-style (skins/<id>.css), the build puts all of them into lib/kit.css. A skin sets data-skin on <html>. The choice is common to
  // all lenses (lx-skin); without a choice, the project style (the field skin in /base/lenses.md), otherwise "Kit".
  Lens.skins = [{ id: "kit", title: "Kit" }];
  Lens.skinDefault = "kit";
  Lens.skin = () => document.documentElement.dataset.skin || Lens.skinDefault;
  function applySkin(id, save) {
    const s = Lens.skins.find((x) => x.id === id) || Lens.skins.find((x) => x.id === Lens.skinDefault) || Lens.skins[0];
    document.documentElement.dataset.skin = s.id;
    if (save) store.set("lx-skin", s.id);
    const b = document.querySelector(".lx-skin-btn .t");
    if (b) b.textContent = s.title;
    Lens.emit && Lens.emit("skin", s.id);
  }
  /** The build calls it right after kit.js: which skins exist and which one is the project default. */
  Lens.useSkins = function (skins, def) {
    if (Array.isArray(skins) && skins.length) Lens.skins = skins;
    if (def && Lens.skins.some((x) => x.id === def)) Lens.skinDefault = def;
    applySkin(store.get("lx-skin", Lens.skinDefault), false);
  };
  Lens.setSkin = (id) => applySkin(id, true);
  /**
   * The lens layout (/design/conventions/layout.md) - the left
   * sidebar (the project, the search, the lenses by layer), the page in a layout, the right panel (the title once, the
   * description, the lens's sections, settings, appearance, about). No header.
   * Returns {main, panel, sidebar, top, section(title, ...nodes), settings(opts), left(title, ...nodes), showBar(), open(region, on)}.
   */
  Lens.page = function (cfg) {
    applyTheme(store.get("lx-theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
    document.title = cfg.title || document.title;
    const slot = (tag, name, attrs, ...kids) => {
      const a = { ...(attrs || {}) };
      a.class = name + (a.class ? " " + a.class : "");
      a["data-slot"] = name;
      return h(tag, a, ...kids);
    };
    const ICON = (name) => Lens.svgIcon(name);

    // ---- the left sidebar: the project, the search, the lenses by layer (the current one selected) ----
    const search = h("input", { type: "search", placeholder: "Search", "aria-label": "Search", title: "Find a card (/)" });
    search.addEventListener("input", () => Lens.emit("search", search.value.trim().toLowerCase()));
    search.addEventListener("keydown", (e) => {
      if (e.key === "Enter") document.querySelector(".lx-card.match")?.click();
    });
    const lensHref = (p) => Lens.rootHref + p.slice(1).split("/").map(encodeURIComponent).join("/");
    const item = (icon, label, href, active, badge) => slot("li", "sidebar-menu-item", null,
      slot("a", "sidebar-menu-button", { href, title: label, ...(active ? { "data-active": "true", "aria-current": "page" } : {}) },
        slot("span", "sidebar-menu-icon", null, icon ? Lens.glyph(icon) : null),
        slot("span", "sidebar-menu-label", null, label),
        badge != null ? slot("span", "sidebar-menu-badge", null, String(badge)) : null));
    const here = cfg.path || "";
    const groups = new Map();
    for (const l of D.lenses || []) {
      const k = l.layer || "";
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(l);
    }
    const content = slot("div", "sidebar-content");
    if (!window.LENS_STANDALONE) {
      content.append(slot("ul", "sidebar-menu", null, item("🔭", "All lenses", Lens.kitHref + "index.html", cfg.id === "index")));
      for (const [layer, list] of groups) {
        const lr = layer ? R["/" + layer + ".md"] : null;
        content.append(slot("div", "sidebar-group", null,
          slot("div", "sidebar-group-label", null, lr ? lr.title : layer || "Base"),
          slot("ul", "sidebar-menu", null, list.map((l) => item(l.icon || "🔭", l.title || l.path, lensHref(l.path), l.path === here)))));
      }
    } else content.append(slot("ul", "sidebar-menu", null, item(cfg.icon, cfg.title, "#", true)));
    const base = D.base || "Base";
    const searchBtn = cfg.search !== false ? slot("button", "sidebar-search-trigger", {
      type: "button", "aria-label": "Search", title: "Search (/)", "aria-expanded": "false",
    }, ICON("search")) : null;
    // the head: the project's mark and name as a heading, a search button and a fold button; the search field opens under them
    const sidebar = slot("nav", "sidebar", { "aria-label": "Lenses", "data-state": "expanded" },
      slot("div", "sidebar-header", null,
        slot("a", "sidebar-space", { href: window.LENS_STANDALONE ? "#" : Lens.kitHref + "index.html", title: base },
          slot("span", "sidebar-space-mark", null, String(base).trim().charAt(0).toUpperCase()),
          slot("span", "sidebar-space-name", null, base)),
        searchBtn,
        slot("button", "sidebar-trigger", { type: "button", "aria-label": "Hide the sidebar", title: "Hide the sidebar (Esc)" }, ICON("panelleft")),
        searchBtn ? slot("label", "sidebar-search", null, ICON("search"), search) : null),
      content);

    // ---- the right panel: the title once, the description, the lens's sections, settings, appearance, about ----
    const panelBody = slot("div", "panel-body");
    const footer = slot("div", "panel-footer", { hidden: true });
    const panel = slot("section", "panel", { "data-side": "right", "aria-label": cfg.title || "Details" },
      slot("header", "panel-header", null,
        slot("h2", "panel-title", { title: cfg.description || cfg.title || "" }, cfg.icon ? h("span", { class: "lx-title-pic" }, Lens.glyph(cfg.icon)) : null, cfg.title || ""),
        slot("button", "panel-close", { type: "button", "aria-label": "Fold the panel", title: "Fold the panel (Esc)", "aria-expanded": "true" }, ICON("panel"))),
      panelBody, footer);
    // ui.top: the first, bare block of the panel - the description, and whatever older lenses put into the header
    const lead = cfg.description ? h("p", { class: "panel-lead" }, cfg.description) : h("span", { hidden: true });
    const top = h("div", { class: "lx-panel-top" }, lead, h("div", { class: "lx-tools" }));
    const sections = h("div", { class: "lx-secs" });
    const settingsBox = h("div", { class: "lx-settings" });
    const tail = h("div", { class: "lx-panel-tail" });
    panelBody.append(top, sections, settingsBox, tail);

    // A section is a plain <details> of the panel: the title row folds it; the folded state is remembered by title.
    const makeSection = (title, nodes, foldDefault) => {
      const key = "lx-fold:" + title;
      const content = slot("div", "panel-section-content", { class: "sb" }, nodes);
      const ans = slot("span", "panel-section-meta");
      const sec = slot("details", "panel-section", { class: "lx-sec" },
        slot("summary", "panel-section-trigger", null, slot("span", "panel-section-title", { title }, title), ans), content);
      sec.open = store.get(key, foldDefault ? "1" : "0") !== "1";
      sec.addEventListener("toggle", () => store.set(key, sec.open ? "0" : "1"));
      content.setAnswer = (t) => { ans.textContent = t || ""; ans.title = t || ""; };
      content.card = sec;
      return { sec, body: content };
    };
    const section = (title, ...nodes) => {
      if (!title) { const sb = h("div", { class: "sb lx-bare" }, nodes); sections.append(sb); return sb; }
      const { sec, body } = makeSection(title, nodes);
      sections.append(sec);
      return body;
    };
    // Settings land in the panel through the explore kit (built into kit.js when the project has it), or a plain stand-in.
    const settings = (opts) => {
      if (window.Explore && window.Explore.panel && !window.Explore.standIn) return window.Explore.panel({ ...opts, shell: { body: settingsBox, footer } });
      return plainSettings(opts, settingsBox, makeSection);
    };
    // Appearance: the theme and the style, folded; settings live in the panel, never in a header.
    const themeSeg = Lens.segmented([["light", "Light"], ["dark", "Dark"]], document.documentElement.dataset.theme || "light", (t) => applyTheme(t));
    // the library's settings group: rows of a label and a control
    const prow = (label, control) => slot("div", "settings-group-row", null, slot("span", "settings-group-label", { title: label }, label), control);
    const look = [prow("Theme", themeSeg)];
    if (Lens.skins.length > 1) {
      const sel = Lens.select(Lens.skins.map((s) => [s.id, s.title]), Lens.skin(), (v) => applySkin(v, true), { "aria-label": "Style" });
      look.push(prow("Style", sel));
    }
    tail.append(makeSection("Appearance", [slot("div", "settings-group", { role: "group" }, look)], true).sec);
    if (cfg.about) {
      const about = Lens.wire(h("div", { class: "lx-md small", html: Lens.md(cfg.about, cfg.path || "/") }));
      tail.append(makeSection("About the lens", [about], true).sec);
    }
    tail.append(h("div", { class: "lx-hint keys" }, h("span", { class: "lx-kbd" }, "/"), " search · ", h("span", { class: "lx-kbd" }, "Esc"), " close the card"));

    // ---- the frame ----
    const layout = (typeof cfg.layout === "string" && FORMS.includes(cfg.layout) ? cfg.layout : null) || LAYOUTS[cfg.template] || null;
    // document and grid put their form on the page itself; a catalog lens draws its own tree and stage (with the slots
    // layout-catalog-tree and layout-catalog-stage) inside the page, and a canvas gets its viewport from Lens.zoom
    const flat = layout === "document" || layout === "grid";
    const main = h("div", { class: "lx-main" + (flat ? " layout-" + layout : ""), ...(flat ? { "data-slot": "layout-" + layout } : {}), ...(layout ? { "data-layout": layout } : {}) });
    const mainHost = layout === "canvas" ? slot("div", "layout-canvas", null, main) : main;
    const connect = (frame) => connectLayout(frame, slot, ICON, store);
    const frame = (window.Layout || plainLayout).mount(document.body, {
      sidebar, panel, page: mainHost, slot, icon: ICON, state: store, connect,
    });
    const { shell, body: shellMain } = frame;
    dock = { body: shellMain, before: null }; // the existing record reader uses the page edge

    // The optional left panel: opened by the first ui.left() call.
    let leftBody = null;
    const left = (title, ...nodes) => {
      if (!leftBody) {
        leftBody = slot("div", "panel-body");
        const lp = slot("section", "panel", { "data-side": "left", "aria-label": cfg.title || "" },
          slot("header", "panel-header", null, slot("h2", "panel-title", null, cfg.title || ""),
            slot("button", "panel-close", { type: "button", "aria-label": "Fold the panel", title: "Fold the panel (Esc)" }, ICON("panelleft"))), leftBody);
        frame.mountLeft(lp);
      }
      if (!title) { const sb = h("div", { class: "sb lx-bare" }, nodes); leftBody.append(sb); return sb; }
      const { sec, body } = makeSection(title, nodes);
      leftBody.append(sec);
      return body;
    };

    Lens.on("search", (q) => {
      document.querySelectorAll(".lx-card[data-id]").forEach((c) => {
        const r = R[c.dataset.id];
        const hit = q && ((r ? r.title + " " + r.id : c.textContent) + " " + c.textContent).toLowerCase().includes(q);
        c.classList.toggle("match", !!hit);
        c.classList.toggle("off", !!q && !hit);
      });
    });
    let overview = null;
    const showBar = () => overview || (overview = section("Overview"));
    const pageHead = () => {
      // only a page in the document or grid form; a lens with its own page form (layout: left out) draws its own head
      if (cfg.pageHead === false || (layout !== "document" && layout !== "grid") || main.classList.contains("layout-canvas-viewport") || main.querySelector(".lx-zoom, .layout-document-head")) return;
      main.prepend(slot("header", "layout-document-head", null, h("h1", {}, cfg.title || ""), cfg.description ? h("p", { class: "layout-document-lead" }, cfg.description) : null));
      lead.hidden = true; // the description stands under the title on the page; the panel does not repeat it
    };
    Lens.ui = { shell, main, top, side: panel, panel, sidebar, body: shellMain, layout: frame, section, settings, left, showBar, open: frame.open.bind(frame), pageHead,
      bar: { append: (...n) => showBar().append(...n) } };
    return Lens.ui;
  };
  const plainLayout = {
    mount(root, { sidebar, panel, page, slot, connect }) {
      const navigation = slot("aside", "shell-sidebar", null, sidebar);
      const settings = slot("aside", "shell-right", null, panel);
      const body = slot("main", "shell-main", null, page);
      const cardHost = slot("div", "layout-card-host", { hidden: true, "data-state": "closed" });
      const shell = slot("div", "shell", null, navigation, body, settings, cardHost);
      root.append(shell);
      return connect({
        shell, body, cardHost, sidebar: navigation, panel: settings,
        insertLeft(left) {
          const region = slot("aside", "shell-left", null, left);
          body.before(region);
          return region;
        },
      });
    },
  };

  // Shared behavior for layouts using the standard sidebar head and sheet controls.
  function connectLayout({ shell, body, sidebar, panel, cardHost, insertLeft }, slot, icon, state) {
    const regions = new Map();
    function render(region, on, focus) {
      const sheet = regions.get(region);
      sheet.wrapper.dataset.state = shell.dataset[region] = on ? "open" : "closed";
      sheet.close?.setAttribute("aria-expanded", String(on));
      sheet.trigger.setAttribute("aria-expanded", String(on));
      if (focus) (on ? sheet.close : sheet.trigger)?.focus();
    }
    function open(region, on, focus) {
      const sheet = regions.get(region);
      if (!sheet) return;
      render(region, on, focus);
      state.set(sheet.key, on ? "1" : "0");
    }
    function wire(region, wrapper, key, defaultOpen, label, pic) {
      const close = wrapper.querySelector(".sidebar-trigger, .panel-close");
      const trigger = slot("button", "shell-trigger", {
        type: "button", "data-target": region, "aria-label": label, title: label,
        onclick: () => open(region, true, true),
      }, icon(pic));
      body.append(trigger);
      regions.set(region, { wrapper, key, close, trigger });
      close?.addEventListener("click", () => open(region, false, true));
      wrapper.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { e.stopPropagation(); open(region, false, true); }
      });
      render(region, !["0", "closed", "false"].includes(state.get(key, defaultOpen ? "1" : "0")));
    }
    shell.dataset.left = "closed";
    wire("sidebar", sidebar, "lx-sidebar", innerWidth > 900, "Show the sidebar", "panelleft");
    wire("panel", panel, "lx-side", innerWidth > 1100, "Show the panel", "panel");

    const searchBtn = sidebar.querySelector(".sidebar-search-trigger");
    const search = sidebar.querySelector(".sidebar-search input");
    if (searchBtn && search) {
      const setSearch = (on) => {
        searchBtn.setAttribute("aria-expanded", String(on));
        if (on) {
          if (shell.dataset.sidebar === "closed") open("sidebar", true);
          search.focus();
        } else {
          search.value = "";
          search.dispatchEvent(new Event("input"));
          searchBtn.focus();
        }
      };
      searchBtn.addEventListener("click", () => setSearch(searchBtn.getAttribute("aria-expanded") !== "true"));
      search.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { e.stopPropagation(); setSearch(false); }
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "/" && !isTyping()) { e.preventDefault(); setSearch(true); }
      });
    }
    return {
      shell, body, cardHost, open,
      panel: () => panel.querySelector('[data-slot="panel"]'),
      mountLeft(left) { wire("left", insertLeft(left), "lx-left", true, "Show the left panel", "panelleft"); },
    };
  }

  // The page form of each template (the layouts of the lens shell); a lens may set its own with `layout:`.
  const LAYOUTS = { gallery: "grid", nest: "document", canvas: "canvas", types: "canvas", lanes: "canvas" };
  const FORMS = ["document", "grid", "catalog", "canvas"]; // `layout:` of a lens names a page form only when it is one of these (types reads its own `layout:`)
  /** Settings without the explore kit: one panel section per settings section, plain controls, values on the target. */
  function plainSettings(opts, box, makeSection) {
    const target = opts.target || document.documentElement, values = {}, made = [];
    const land = () => { for (const [k, v] of Object.entries(values)) { target.setAttribute("data-" + k, String(v)); target.style && target.style.setProperty("--x-" + k, typeof v === "number" ? String(v) : String(v)); } };
    const fire = () => { land(); if (opts.onChange) opts.onChange({ ...values }); };
    for (const s of opts.sections || []) {
      const rows = Object.entries(s.controls || {}).map(([name, c]) => {
        const o = (c.options || []).map((x) => (Array.isArray(x) ? x : x && typeof x === "object" ? [x.value, x.label] : [x, x]));
        values[name] = c.default != null ? c.default : o.length ? o[0][0] : c.kind === "bool" ? false : c.kind === "range" ? c.min : "";
        let w;
        if (c.kind === "bool") w = h("input", { type: "checkbox", ...(values[name] ? { checked: "" } : {}), onchange: (e) => { values[name] = e.target.checked; fire(); } });
        else if (c.kind === "range") w = h("input", { type: "range", min: c.min, max: c.max, step: c.step || 1, value: values[name], oninput: (e) => { values[name] = +e.target.value; fire(); } });
        else if (c.kind === "text") w = h("input", { type: "text", value: values[name], oninput: (e) => { values[name] = e.target.value; fire(); } });
        else w = Lens.select(o, values[name], (v) => { values[name] = v; fire(); });
        return h("div", { "data-slot": "settings-group-row", class: "settings-group-row" }, h("span", { "data-slot": "settings-group-label", class: "settings-group-label", title: c.label || name }, c.label || name), w);
      });
      const { sec } = makeSection(s.title || opts.title || "Settings", [h("div", { "data-slot": "settings-group", class: "settings-group", role: "group" }, rows)]);
      box.append(sec); made.push(sec);
    }
    fire();
    return { values: () => ({ ...values }), get: (k) => values[k], set: (k, v) => { values[k] = v; fire(); }, reset() {}, link: () => location.href, open() {}, close() {}, toggle() {}, destroy: () => made.forEach((n) => n.remove()) };
  }
  const isTyping = () => { const a = document.activeElement; return a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.isContentEditable); };

  /**
   * The canvas scale: target is scaled inside a scrollable scroller.
   * The wheel with Ctrl/⌘ or a pinch zooms to the point under the cursor; the keys + − 0; buttons in the corner.
   * The text stays sharp: it is a transform without will-change, the browser redraws the layer at the new scale.
   */
  Lens.zoom = function (scroller, target, opts) {
    opts = opts || {};
    const STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
    const MIN = STEPS[0], MAX = STEPS[STEPS.length - 1];
    const sizer = h("div", { class: "lx-zoom" });
    Lens.board = target; // the "Card" is pinned here in the "on the board" mode
    target.replaceWith(sizer);
    sizer.append(target);
    let z = 1, W = 0, H = 0;
    const label = h("button", { type: "button", "data-slot": "layout-canvas-zoom", class: "layout-canvas-zoom", title: "Back to 100% (0)", onclick: () => set(1) }, "100%");
    function measure() {
      target.style.width = ""; target.style.transform = ""; sizer.style.width = ""; sizer.style.height = "";
      W = target.offsetWidth; H = target.offsetHeight;
    }
    function apply() {
      if (z === 1) {
        target.style.width = ""; target.style.transform = ""; sizer.style.width = ""; sizer.style.height = "";
      } else {
        target.style.width = W + "px";
        target.style.transform = `scale(${z})`;
        sizer.style.width = W * z + "px"; sizer.style.height = H * z + "px";
      }
      label.textContent = Math.round(z * 100) + "%";
      sizer.classList.toggle("scaled", z !== 1);
      grow();
      Lens.emit("zoom", z);
    }
    // ax, ay is the point in the viewport of the scroller that must stay in place
    function set(nz, ax, ay) {
      nz = Math.min(MAX, Math.max(MIN, Math.round(nz * 100) / 100));
      if (nz === z) return;
      const sr = scroller.getBoundingClientRect();
      if (ax == null) { ax = scroller.clientWidth / 2; ay = scroller.clientHeight / 2; }
      const before = sizer.getBoundingClientRect();
      const wx = (scroller.scrollLeft + ax - (before.left - sr.left + scroller.scrollLeft)) / z;
      const wy = (scroller.scrollTop + ay - (before.top - sr.top + scroller.scrollTop)) / z;
      if (z === 1) measure();
      z = nz;
      apply();
      const after = sizer.getBoundingClientRect();
      const ox = after.left - sr.left + scroller.scrollLeft, oy = after.top - sr.top + scroller.scrollTop;
      scroller.scrollLeft = ox + wx * z - ax;
      scroller.scrollTop = oy + wy * z - ay;
    }
    const step = (dir) => {
      const next = dir > 0 ? STEPS.find((s) => s > z + 0.001) : [...STEPS].reverse().find((s) => s < z - 0.001);
      set(next || z);
    };
    // the sheets float over the canvas: the first view and the fit use the room between the open sheets
    function insets() {
      const shell = scroller.closest(".shell"), sr = scroller.getBoundingClientRect();
      let l = 0, r = 0;
      if (shell) for (const el of shell.querySelectorAll(":scope > .shell-sidebar, :scope > .shell-left, :scope > .shell-right")) {
        const b = el.getBoundingClientRect(), cs = getComputedStyle(el);
        if (!b.width || cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0) continue;
        if (el.classList.contains("shell-right")) r = Math.max(r, sr.right - b.left);
        else l = Math.max(l, b.right - sr.left);
      }
      return { l: Math.max(0, Math.round(l)), r: Math.max(0, Math.round(r)) };
    }
    function fit() {
      if (z === 1) measure();
      const pad = 24, gap = insets();
      const k = Math.min((scroller.clientWidth - gap.l - gap.r - pad) / W, (scroller.clientHeight - pad) / H, 1);
      set(Math.max(MIN, k));
      home();
    }
    // free movement (opts.pan): a margin P on all sides, the canvas is dragged by the mouse by an empty place
    let P = 0, extent = null;
    const home = () => scroller.scrollTo({ left: P - insets().l, top: P });
    function grow() {
      if (!extent) return;
      // while the margin is squeezed to zero, a small canvas loses its position: we remember it and return it
      const sl = scroller.scrollLeft, st = scroller.scrollTop;
      extent.style.width = extent.style.height = "0px";
      const w = scroller.scrollWidth, hh = scroller.scrollHeight;
      extent.style.width = Math.max(w + P, scroller.clientWidth + 2 * P) + "px";
      extent.style.height = Math.max(hh + P, scroller.clientHeight + 2 * P) + "px";
      scroller.scrollLeft = sl; scroller.scrollTop = st;
    }
    if (opts.pan) {
      P = Math.round(Math.max(240, insets().l + 48, Math.min(600, Math.max(scroller.clientWidth, scroller.clientHeight) * 0.45)));
      scroller.style.setProperty("--pan", P + "px");
      scroller.classList.add("lx-pan");
      extent = h("div", { class: "lx-pan-extent", "aria-hidden": "true" });
      scroller.append(extent);
      grow();
      home();
      const ro = new ResizeObserver(grow);
      ro.observe(target); ro.observe(scroller);
      let drag = null;
      scroller.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || e.pointerType !== "mouse") return;
        if (e.target.closest(".lx-card, a, button, input, select, textarea, label, summary, [data-id], [data-open], .lx-statbar, .lx-list, .lx-zoomctl, .lx-reader")) return;
        drag = { x: e.clientX, y: e.clientY, l: scroller.scrollLeft, t: scroller.scrollTop, on: false, id: e.pointerId };
      });
      window.addEventListener("pointermove", (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.on && Math.hypot(dx, dy) < 4) return;
        if (!drag.on) { drag.on = true; scroller.classList.add("panning"); getSelection().removeAllRanges(); }
        scroller.scrollLeft = drag.l - dx;
        scroller.scrollTop = drag.t - dy;
      });
      const stop = () => { if (drag) scroller.classList.remove("panning"); drag = null; };
      window.addEventListener("pointerup", stop);
      window.addEventListener("pointercancel", stop);
    }
    // Wheel events come more often than a frame: we accumulate them and set the scale once per frame. While the gesture goes, the layer is only
    // stretched (class zooming, will-change), and redrawn sharp once, when the wheel stopped.
    let wz = 0, wax = 0, way = 0, wraf = 0, wend = 0;
    scroller.addEventListener("wheel", (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const sr = scroller.getBoundingClientRect();
      wz = Math.min(MAX, Math.max(MIN, (wz || z) * Math.exp(-Math.max(-25, Math.min(25, e.deltaY)) * 0.01)));
      wax = e.clientX - sr.left; way = e.clientY - sr.top;
      sizer.classList.add("zooming");
      clearTimeout(wend); wend = setTimeout(() => sizer.classList.remove("zooming"), 220);
      if (!wraf) wraf = requestAnimationFrame(() => { wraf = 0; const nz = wz; wz = 0; set(nz, wax, way); });
    }, { passive: false });
    document.addEventListener("keydown", (e) => {
      if (isTyping() || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "+" || e.key === "=") step(1);
      else if (e.key === "-" || e.key === "_") step(-1);
      else if (e.key === "0") set(1);
      else if (e.key === "f" || e.key === "F") fit();
    });
    new ResizeObserver(() => { if (z !== 1) { measure(); apply(); } }).observe(scroller);
    const zb = (name, title, onclick) => h("button", { type: "button", title, "aria-label": title, onclick }, Lens.svgIcon(name));
    const ctl = h("div", { "data-slot": "layout-canvas-controls", class: "layout-canvas-controls lx-zoomctl" },
      zb("minus", "Zoom out (−)", () => step(-1)), label, zb("plus", "Zoom in (+)", () => step(1)),
      h("span", { class: "layout-canvas-sep" }), zb("fit", "Fit everything (F)", fit));
    scroller.classList.add("layout-canvas-viewport");
    scroller.dataset.slot = "layout-canvas-viewport";
    sizer.dataset.slot = "layout-canvas-stage";
    (opts.host || scroller.parentElement).append(ctl);
    // the scale and the place of the canvas are each lens's own: they survive a reload and a return to the lens
    const viewKey = Lens.prefs.lens("view");
    const api = { set, step, fit, home, insets, get: () => z, restored: false };
    let saveT = 0, ready = false;
    const saveView = () => {
      if (!ready) return;
      clearTimeout(saveT);
      saveT = setTimeout(() => store.set(viewKey, JSON.stringify({ z, l: Math.round(scroller.scrollLeft), t: Math.round(scroller.scrollTop) })), 250);
    };
    scroller.addEventListener("scroll", saveView, { passive: true });
    Lens.on("zoom", saveView);
    requestAnimationFrame(() => {
      let v = null;
      try { v = JSON.parse(store.get(viewKey, "null")); } catch (e) {}
      if (v && isFinite(v.z) && isFinite(v.l) && isFinite(v.t)) {
        if (v.z !== z) set(v.z);
        grow();
        scroller.scrollLeft = v.l; scroller.scrollTop = v.t;
        api.restored = true;
      }
      ready = true;
    });
    return api;
  };
  Lens.run = function (cfg) {
    Lens.cfg = cfg;
    if (cfg.baseHref) Lens.baseHref = cfg.baseHref;
    const start = () => {
      const tpl = Lens.templates[cfg.template];
      if (!tpl) { document.body.textContent = "No template \"" + cfg.template + "\""; return; }
      tpl(cfg);
      if (Lens.ui && Lens.ui.pageHead) Lens.ui.pageHead();
      if (cfg.layers && Lens.ui) Lens.layers(Lens.ui, cfg.layers);
      if (Lens.live) liveTools(cfg);
      const id = decodeURI(location.hash.slice(1));
      if (id && R[id]) Lens.open(id);
      if (Lens.live) liveRestore();
    };
    // from the live server the lens is drawn when it is known whether editing is possible (the answer of /api/hello comes at once)
    const go = () => Lens.liveReady.then(start);
    document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", go) : go();
  };

  // ---------- the live server (package live) ----------
  // Opened from the live server (shtuk run live serve), the lens edits records: fields by the schema, the phase by the contour, the text;
  // creates records and moves them to deleted/. The server is recognized by /api/hello; from disk and from a static server everything is
  // as before, read only. When files change, the server rebuilds the data and sends an event, the lens rereads.
  Lens.live = null;
  const httpPage = location.protocol === "http:" || location.protocol === "https:";
  Lens.liveReady = (httpPage && !window.LENS_NO_LIVE
    ? Promise.race([
      fetch(new URL("api/hello", Lens.rootHref), { cache: "no-store", credentials: "same-origin" })
        .then((r) => (r.ok ? r.json() : null)).then((j) => (j && j.live ? j : null)).catch(() => null),
      new Promise((ok) => setTimeout(() => ok(null), 2000)),
    ])
    : Promise.resolve(null)).then((j) => {
    Lens.live = j;
    if (j) liveStart();
    return j;
  });
  const canWrite = () => !!(Lens.live && Lens.live.write);

  /** A call of the live server API. An error is an exception: message in English, status, field and errors (422). */
  Lens.api = async function (method, path, body) {
    const r = await fetch(new URL(path.replace(/^\/+/, ""), Lens.rootHref), {
      method, credentials: "same-origin", cache: "no-store",
      headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || r.status + " " + r.statusText), { status: r.status, field: data.field || null, errors: data.errors || [] });
    return data;
  };

  // Reread the lens when an event came: not in the middle of editing (input, dragging, an open window).
  let liveBusy = 0, livePending = false;
  const liveHold = (on) => { liveBusy = Math.max(0, liveBusy + (on ? 1 : -1)); if (!liveBusy) liveFlush(); };
  function liveFlush() {
    if (!livePending) return;
    if (liveBusy || isTyping()) return setTimeout(liveFlush, 400);
    const main = Lens.ui && Lens.ui.main;
    try {
      sessionStorage.setItem("lx-live-scroll", JSON.stringify({ path: location.pathname, x: scrollX, y: scrollY,
        mt: main ? main.scrollTop : 0, ml: main ? main.scrollLeft : 0 }));
    } catch {}
    location.reload();
  }
  function liveRestore() {
    let s = null;
    try { s = JSON.parse(sessionStorage.getItem("lx-live-scroll") || "null"); sessionStorage.removeItem("lx-live-scroll"); } catch {}
    if (!s || s.path !== location.pathname) return;
    requestAnimationFrame(() => {
      scrollTo(s.x, s.y);
      const main = Lens.ui && Lens.ui.main;
      if (main) { main.scrollTop = s.mt; main.scrollLeft = s.ml; }
    });
  }
  function liveStart() {
    document.documentElement.classList.add("lx-live");
    const badge = h("div", { class: "lx-live-badge" + (canWrite() ? " w" : ""), title: canWrite()
      ? "Opened from the live server: edits are written to the project files"
      : "Opened from the live server without a token: read only. Open the link with ?token=... that the server printed" },
      h("i", {}), canWrite() ? "Live · editing" : "Live · read only");
    const put = () => document.body.append(badge);
    document.body ? put() : document.addEventListener("DOMContentLoaded", put);
    if (!window.EventSource) return;
    const es = new EventSource(new URL("api/events", Lens.rootHref));
    es.addEventListener("change", () => { livePending = true; liveFlush(); });
  }

  /** The record lies in a collection that the server edits: {coll, props} or null. */
  function liveColl(r) {
    const t = r && D.types[r.type];
    if (!t || !t.collection) return null;
    const coll = String(t.collection).replace(/\.md$/, "");
    const dir = t.dir || coll;
    const rest = r.id.startsWith(dir + "/") ? r.id.slice(dir.length + 1) : "";
    return rest && !rest.includes("/") && rest.endsWith(".md") ? { coll, props: t.properties || {} } : null;
  }
  /** A field that has a list of values: a choice (single) or a phase. The values are [{name, text, color}] or null. */
  function liveChoices(type, key) {
    const s = Lens.propSchema(type, key);
    if (!s) return null;
    if (s.kind === "phase" && s.contour && D.phases[s.contour]) return D.phases[s.contour].map((p) => ({ name: p.name, ...(Lens.option(type, key, p.name) || { text: p.title }) }));
    if ((s.kind === "select" || (!s.kind && s.options)) && !s.multiple && Array.isArray(s.options))
      return s.options.map((o) => (o && typeof o === "object" ? { name: o.name, text: o.label || o.name, color: o.color } : { name: o, text: String(o) }));
    return null;
  }
  Lens.liveChoices = liveChoices;
  /** Whether a field of the records of this type can be changed on this page by dragging (a board). */
  Lens.liveCan = (type, key) => canWrite() && !!D.types[type] && !!liveChoices(type, key);

  /** An error at an element (a field, a card): a red line inside it; an empty text removes it. */
  Lens.liveError = function (el, text) {
    if (!el) return;
    let e = el.querySelector(":scope > .lx-live-err");
    if (!text) { if (e) e.remove(); return; }
    if (!e) el.append((e = h("div", { class: "lx-live-err", role: "alert" })));
    e.textContent = text;
  };
  /** Change the fields of a record; show a 422 error at the field (slots: {field: element}) or at the fallback. true means written. */
  Lens.liveSet = async function (id, set, slots, fallback) {
    Object.values(slots || {}).forEach((el) => Lens.liveError(el, ""));
    if (fallback) Lens.liveError(fallback, "");
    try {
      await Lens.api("PATCH", "/api/record", { path: id, set });
      return true;
    } catch (e) {
      const list = e.errors && e.errors.length ? e.errors : [{ field: e.field, message: e.message }];
      for (const x of list) Lens.liveError((slots && slots[x.field]) || (slots && slots[Object.keys(set)[0]]) || fallback, x.message);
      return false;
    }
  };

  // a choice or phase chip on a card: a click shows the list of values
  let liveMenu = null;
  const liveMenuClose = () => { if (liveMenu) { liveMenu.remove(); liveMenu = null; } };
  document.addEventListener("pointerdown", (e) => { if (liveMenu && !liveMenu.contains(e.target)) liveMenuClose(); }, true);
  function livePickable(chip, r, key) {
    if (!chip || !canWrite() || !liveColl(r)) return chip;
    const choices = liveChoices(r.type, key);
    if (!choices) return chip;
    chip.classList.add("lx-pick");
    chip.title = Lens.label(r.type, key) + ": change";
    chip.addEventListener("click", (e) => {
      e.stopPropagation();
      liveMenuClose();
      const at = chip.getBoundingClientRect();
      const card = chip.closest(".lx-card") || chip.parentElement;
      liveMenu = h("div", { class: "lx-live-menu", role: "menu", style: { left: at.left + "px", top: at.bottom + 4 + "px" } },
        choices.map((c) => h("button", { type: "button", role: "menuitem", class: c.name === Lens.prop(r, key) ? "cur" : "",
          onclick: async (ev) => {
            ev.stopPropagation();
            liveMenuClose();
            if (c.name !== Lens.prop(r, key)) await Lens.liveSet(r.id, { [key]: c.name }, null, card);
          } }, Lens.chip(c.text, c.color, "dot"))));
      document.body.append(liveMenu);
    });
    return chip;
  }

  // a board: a card is dragged to another column - the field gets the value of the column. They drag with a pointer (mouse, pen,
  // finger): the same code works on a touch screen; a shift under 6 px is an ordinary click.
  const liveDrops = new WeakMap(); // column → {field, value}
  Lens.liveDraggable = function (card) {
    card.classList.add("lx-drag");
    // the click that the browser sends right after the release is not an opening of a record
    card.addEventListener("click", (ev) => { if (Date.now() - (card._dragEnd || 0) < 400) ev.stopImmediatePropagation(); }, true);
    card.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest(".lx-pick, button, a, input, select, textarea")) return;
      const x0 = e.clientX, y0 = e.clientY;
      let ghost = null, over = null;
      // the column under the pointer; below the cards the column ends - then the one in whose strip the pointer is
      const zoneAt = (x, y) => {
        const el = document.elementFromPoint(x, y), col = el && el.closest(".lx-col");
        if (col && liveDrops.has(col)) return col;
        if (!el || !el.closest(".lx-board")) return null;
        return [...document.querySelectorAll(".lx-col")].find((c) => { const r = c.getBoundingClientRect(); return liveDrops.has(c) && x >= r.left && x <= r.right && y >= r.top; }) || null;
      };
      const move = (ev) => {
        if (!ghost) {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
          const r = card.getBoundingClientRect();
          ghost = card.cloneNode(true);
          ghost.classList.add("lx-ghost");
          Object.assign(ghost.style, { width: r.width + "px", left: r.left + "px", top: r.top + "px" });
          ghost.dataset.dx = String(x0 - r.left); ghost.dataset.dy = String(y0 - r.top);
          document.body.append(ghost);
          card.classList.add("dragging");
          liveHold(true);
        }
        ghost.style.left = ev.clientX - +ghost.dataset.dx + "px";
        ghost.style.top = ev.clientY - +ghost.dataset.dy + "px";
        ghost.hidden = true;
        const z = zoneAt(ev.clientX, ev.clientY);
        ghost.hidden = false;
        if (z !== over) { if (over) over.classList.remove("lx-drop"); over = z; if (over) over.classList.add("lx-drop"); }
      };
      const up = async () => {
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        removeEventListener("pointercancel", up);
        if (!ghost) return;
        ghost.remove();
        card.classList.remove("dragging");
        card._dragEnd = Date.now();
        if (over) { over.classList.remove("lx-drop"); await liveDrop(card, over); }
        liveHold(false);
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
      addEventListener("pointercancel", up);
    });
    return card;
  };
  Lens.liveDropZone = function (col, field, value) { liveDrops.set(col, { field, value }); };
  async function liveDrop(card, col) {
    const { field, value } = liveDrops.get(col);
    const r = R[card.dataset.id];
    if (!r || (Lens.prop(r, field) ?? null) === value) return;
    const from = card.parentElement, next = card.nextSibling;
    const empty = col.querySelector(":scope > .lx-empty");
    if (empty) empty.hidden = true;
    col.append(card);
    const ok = await Lens.liveSet(r.id, { [field]: value }, null, card);
    if (!ok && from) { from.insertBefore(card, next); if (empty) empty.hidden = false; }
  }

  // a record in the reading window: fields by the schema, the text, "to the trash"
  function liveInput(kind, spec, v, choices, onsave) {
    let el;
    if (choices) {
      el = h("select", {}, h("option", { value: "" }, "—"), choices.map((c) => h("option", { value: c.name }, c.text)));
      if (v != null && v !== "" && !choices.some((c) => c.name === v)) el.append(h("option", { value: v }, String(v)));
      el.value = v == null ? "" : String(v);
    } else if (kind === "checkbox") {
      el = h("input", { type: "checkbox" });
      el.checked = v === true;
    } else {
      const text = Array.isArray(v) ? v.join(", ") : v == null ? "" : String(v);
      el = text.length > 60 || kind === "textarea" ? h("textarea", { rows: 2 }) : h("input", { type: kind === "number" ? "number" : kind === "date" ? "date" : "text" });
      el.value = text;
    }
    const read = () => {
      if (choices) return el.value === "" ? null : el.value;
      if (kind === "checkbox") return el.checked;
      const t = el.value.trim();
      if (t === "") return null;
      if (kind === "number") return Number(t);
      if (spec && spec.multiple) return t.split(",").map((x) => x.trim()).filter(Boolean);
      return t;
    };
    el.addEventListener("change", () => onsave(read(), el));
    el.addEventListener("keydown", (e) => { if (e.key === "Escape") el.blur(); e.stopPropagation(); });
    return el;
  }
  function liveEditor(page, r) {
    const where = liveColl(r);
    if (!where) return liveCollectionTools(page, r);
    const slots = {};
    const grid = h("div", { class: "lx-edit-grid" });
    const field = (key, label, input) => {
      const v = h("div", { class: "v" }, input);
      slots[key] = v;
      grid.append(h("div", { class: "k", title: key }, label), v);
    };
    const save = async (key, value, input) => {
      input.classList.add("saving");
      const ok = await Lens.liveSet(r.id, { [key]: value }, slots, box);
      input.classList.remove("saving");
      input.classList.toggle("bad", !ok);
      if (ok) { input.classList.add("saved"); setTimeout(() => input.classList.remove("saved"), 1200); }
    };
    field("title", "Title", liveInput("text", null, r.title, null, (v, el) => save("title", v, el)));
    for (const [k, s] of Object.entries(where.props)) {
      if (!s || typeof s !== "object" || k === "title") continue;
      const choices = liveChoices(r.type, k);
      const kind = s.kind === "checkbox" || s.kind === "number" || s.kind === "date" ? s.kind : "text";
      field(k, Lens.label(r.type, k), liveInput(kind, s, r.props[k], choices, (v, el) => save(k, v, el)));
    }
    const bodyBtn = h("button", { ...btn("secondary") }, "Edit text");
    const delBtn = h("button", { ...btn("destructive") }, "To the trash");
    const box = h("section", { class: "lx-edit", "aria-label": "Editing" }, h("h4", {}, "Editing"), grid, h("div", { class: "lx-edit-acts" }, bodyBtn, delBtn));
    bodyBtn.onclick = async () => {
      let rec;
      try { rec = await Lens.api("GET", "/api/record?path=" + encodeURIComponent(r.id)); } catch (e) { return Lens.liveError(box, e.message); }
      const ta = h("textarea", { class: "lx-edit-body", rows: 14 });
      ta.value = rec.body;
      liveHold(true);
      const done = () => { form.remove(); bodyBtn.hidden = false; liveHold(false); };
      const form = h("div", { class: "lx-edit-text" }, ta, h("div", { class: "lx-edit-acts" },
        h("button", { ...btn("default"), onclick: async () => {
          try { await Lens.api("PATCH", "/api/record", { path: r.id, body: ta.value, etag: rec.etag }); done(); }
          catch (e) { Lens.liveError(form, e.message); }
        } }, "Save text"),
        h("button", { ...btn("secondary"), onclick: done }, "Cancel")));
      bodyBtn.hidden = true;
      box.append(form);
      ta.focus();
    };
    delBtn.onclick = async () => {
      if (!confirm(`Move "${r.title}" to the trash (the deleted/ folder)? The file is not erased, it can be restored.`)) return;
      try { await Lens.api("DELETE", "/api/record?path=" + encodeURIComponent(r.id)); Lens.close(); } catch (e) { Lens.liveError(box, e.message); }
    };
    page.append(box);
  }
  /** A collection page: the "Create record" button. */
  function liveCollectionTools(page, r) {
    if (r.type !== "Collection" || !r.props.itemType || !D.types[r.props.itemType]) return;
    page.append(h("section", { class: "lx-edit" }, h("div", { class: "lx-edit-acts" },
      h("button", { ...btn("default"), onclick: () => Lens.liveCreate(r.props.itemType) }, "Create record"))));
  }

  /** The "Create record" window: the title and the required fields; the record stands at the entry of the contour. */
  Lens.liveCreate = function (type) {
    const t = D.types[type];
    if (!t || !canWrite()) return;
    const coll = String(t.collection).replace(/\.md$/, "");
    const slots = {}, inputs = {};
    const grid = h("div", { class: "lx-edit-grid" });
    const add = (key, label, el) => { inputs[key] = el; const v = h("div", { class: "v" }, el); slots[key] = v; grid.append(h("div", { class: "k" }, label), v); };
    add("title", "Title", h("input", { type: "text", required: true }));
    for (const [k, s] of Object.entries(t.properties || {}))
      if (s && typeof s === "object" && s.required === true && k !== "title") {
        const choices = liveChoices(type, k);
        add(k, Lens.label(type, k), choices ? h("select", {}, h("option", { value: "" }, "—"), choices.map((c) => h("option", { value: c.name }, c.text))) : h("input", { type: "text" }));
      }
    const err = h("div", {});
    const close = () => { dlg.remove(); liveHold(false); };
    const form = h("form", { class: "lx-dialog-box" }, h("h3", {}, "New record · " + (t.title || type)), grid, err,
      h("div", { class: "lx-edit-acts" }, h("button", { ...btn("default"), type: "submit" }, "Create"), h("button", { ...btn("secondary"), onclick: close }, "Cancel")));
    const dlg = h("div", { class: "lx-dialog", role: "dialog", "aria-modal": "true", onclick: (e) => { if (e.target === dlg) close(); } }, form);
    form.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") close(); });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const fields = {};
      for (const [k, el] of Object.entries(inputs)) if (el.value.trim() !== "") fields[k] = el.value.trim();
      Object.values(slots).forEach((s) => Lens.liveError(s, ""));
      Lens.liveError(err, "");
      try {
        const rec = await Lens.api("POST", "/api/records", { collection: coll, fields });
        history.replaceState(null, "", "#" + encodeURI(rec.path)); // after rereading the lens will open the new record
        close();
      } catch (x) {
        const list = x.errors && x.errors.length ? x.errors : [{ field: x.field, message: x.message }];
        for (const y of list) Lens.liveError(slots[y.field] || err, y.message);
      }
    };
    liveHold(true);
    document.body.append(dlg);
    inputs.title.focus();
  };
  /** The "Create" button in the header of a lens that shows the records of one collection. */
  function liveTools(cfg) {
    const type = cfg.type || cfg.recordType;
    if (!canWrite() || !type || !D.types[type] || !Lens.ui || !Lens.ui.top) return;
    const tools = Lens.ui.top.querySelector(".lx-tools");
    if (tools) tools.prepend(h("button", { ...btn("default", "sm", "lx-create"), title: "A new record in the collection \"" + (D.types[type].title || type) + "\"", onclick: () => Lens.liveCreate(type) }, "+ Create"));
  }

  // ---------- the lens settings from the HTML comment ----------
  /** Splits a text into YAML between --- and the description after it. */
  Lens.frontMatter = function (text) {
    const m = /^\s*---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n([\s\S]*))?$/.exec(text || "");
    if (!m) return null;
    let cfg = {};
    try { cfg = (window.jsyaml && jsyaml.load(m[1], { schema: jsyaml.CORE_SCHEMA })) || {}; }
    catch (e) { return { error: String(e.message || e) }; }
    if (typeof cfg !== "object" || Array.isArray(cfg)) cfg = {};
    const about = (m[2] || "").trim();
    if (about && !cfg.about) cfg.about = about;
    return cfg;
  };
  /** The lens header: the first comment of the document that holds `type: Lens` (it may stand before <!doctype> too).
   *  A host can put comments of its own ahead of it (an artifact viewer does), so the first comment alone is not enough. */
  function firstComment() {
    const w = document.createTreeWalker(document, NodeFilter.SHOW_COMMENT);
    let first = null;
    for (let c = w.nextNode(); c; c = w.nextNode()) {
      if (!first) first = c;
      if (/^\s*type:\s*["']?Lens["']?\s*$/m.test(c.data)) return c;
    }
    return first;
  }
  /** Where this lens lies in the base: /layer/name.html - from the root of the base. */
  function lensPath() {
    const here = decodeURI(location.href.split("#")[0].split("?")[0]);
    const name = here.split("/").pop();
    const root = decodeURI(Lens.rootHref);
    return here.startsWith(root) ? "/" + here.slice(root.length) : null;
  }
  Lens.boot = function () {
    if (window.LENS_MANUAL) return;
    const c = firstComment();
    const cfg = c && Lens.frontMatter(c.data);
    const missing = document.querySelector(".lx-missing");
    if (!cfg) return;
    if (cfg.error) { document.body.textContent = "Error in the lens settings: " + cfg.error; return; }
    if (!window.SHTUKS) return; // no data: the hint .lx-missing from the file itself stays
    if (missing) missing.remove();
    // type: Lens is the mark of the file itself; the record filter by type in the settings is called recordType
    cfg.type = cfg.recordType;
    cfg.path = cfg.path || window.LENS_PATH || lensPath() || "/";
    cfg.id = cfg.id || cfg.path.replace(/^.*\//, "").replace(/\.html?$/, "");
    const seg = cfg.path.split("/").filter(Boolean);
    if (!cfg.layer && seg.length > 1) cfg.layer = seg[0];
    if (cfg.layer && !cfg.layerTitle) cfg.layerTitle = (R["/" + cfg.layer + ".md"] || {}).title || cfg.layer;
    if (!cfg.template) cfg.template = "custom";
    Lens.run(cfg);
  };
  // A lens declares its own template in its own <script> before the page finishes loading: Lens.templates.custom = (cfg) => {...}.
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", () => Lens.boot()) : setTimeout(() => Lens.boot());
})();
