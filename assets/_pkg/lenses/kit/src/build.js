// The Shtukbase lens builder: reads the records of the base and puts into the folder lib/ at the root of the base everything the HTML lenses need:
//   data.js   - records (properties, short description, backlinks), types, phases, summary, the list of lenses;
//   bodies.js - the texts of the records (a lens loads them when a record is opened the first time);
//   kit.js, kit.css - the component kit and the templates;
//   index.html - the gallery of all lenses of the base.
// The lenses themselves are HTML files in the layers of the base; their settings are YAML in the first HTML comment.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { codeFacts } from "./code.js";

// js-yaml lives in vendor/ as one file (build dist/js-yaml.min.js, MIT license next to it): the kit needs no
// node_modules and no installation of dependencies. The same file is embedded in lib/kit.js for the browser.
const YAML_FILE = fileURLToPath(new URL("../vendor/js-yaml.min.cjs", import.meta.url));
const yaml = createRequire(import.meta.url)(YAML_FILE);

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PKG = path.resolve(HERE, "..");
export const KIT = path.join(PKG, "kit");
export const OUT_DIR = "lib";
// The old name of the kit folder (before 2026-11-28 it was a copy next to each lens). The builder neither writes nor reads it.
const LEGACY_DIR = "_lenses";
const SKIP_DIRS = new Set([".shtukbase", ".git", "node_modules", "lab", "deleted", "__pycache__", "assets", OUT_DIR, LEGACY_DIR]);
const LINK_RE = /\]\((\/[^)\s#]+\.md)(?:#[^)]*)?\)/g;
const SERVICE_KEYS = new Set(["type", "title", "icon"]);
const BODY_SKIP = /^(#|\||:::|---|```|>|!\[)/;

// ---------- reading the base ----------

/** YAML without surprises: booleans only true/false, dates stay strings. */
export function loadYaml(text) {
  try {
    const v = yaml.load(text, { schema: yaml.CORE_SCHEMA });
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return null;
  }
}

/** Splits a text into the YAML header between the --- lines and the rest. */
export function splitFrontMatter(text) {
  const m = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  if (!m) return [{}, text];
  return [loadYaml(m[1]) || {}, text.slice(m[0].length)];
}

/** The lens settings: YAML in the first HTML comment of the file. null means it is not a lens. */
export function lensHeader(html) {
  const m = /^\s*<!--([\s\S]*?)-->/.exec(html);
  if (!m) return null;
  const inner = m[1].replace(/^\s*\n/, "");
  const fm = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n([\s\S]*))?$/.exec(inner.trimEnd() + "\n");
  if (!fm) return null;
  const cfg = loadYaml(fm[1]);
  if (!cfg || cfg.type !== "Lens") return null;
  return { cfg, about: (fm[2] || "").trim() };
}

function walk(root, onFile) {
  const go = (dir, rel) => {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of entries) {
      const r = rel ? rel + "/" + e.name : e.name;
      if (e.isDirectory()) {
        if (SKIP_DIRS.has(e.name) || e.name.startsWith(".")) continue;
        if (r === "documents/files") continue;
        go(path.join(dir, e.name), r);
      } else if (e.isFile()) onFile(r, path.join(dir, e.name));
    }
  };
  go(root, "");
}

function firstLine(body) {
  for (const raw of body.split("\n")) {
    const l = raw.trim();
    if (!l || BODY_SKIP.test(l)) continue;
    const s = l.replace(/^[-*+]\s+|^\d+\.\s+/, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`]+/g, "").trim();
    return s.length > 240 ? s.slice(0, 239) + "…" : s;
  }
  return "";
}

/** The mounts a project states in its head (index.md, `mounts`): another project's parts it reads, by name.
 *  A part is a standard id (project parts spec, section 4.3) whose folder is that standard's `files.root` unless the
 *  head moves it with `parts[].at`; reading `parts` as folder names is the fallback until a part standard for
 *  packages exists (build order P-01 onward), after which the mount resolves through the standard's id. */
export function mountsOf(root) {
  const head = path.join(root, "index.md");
  if (!fs.existsSync(head)) return [];
  const [fm] = splitFrontMatter(fs.readFileSync(head, "utf8"));
  return (Array.isArray(fm.mounts) ? fm.mounts : []).filter((m) => m && typeof m === "object" && m.name && m.project);
}

/** The folder of a mounted project, resolved by its name: the space's list of projects (its index.md, `projects`,
 *  by `slug` or `name`), else a project folder of that name beside this one. A project is never named by a path. */
export function resolveProject(root, name) {
  const projects = path.dirname(path.resolve(root));
  for (let dir = projects; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const index = path.join(dir, "index.md");
    if (!fs.existsSync(index)) continue;
    const [fm] = splitFrontMatter(fs.readFileSync(index, "utf8"));
    if (fm.type !== "Space") continue;
    const hit = (Array.isArray(fm.projects) ? fm.projects : []).find((p) => p && (p.slug === name || p.name === name) && p.path);
    if (hit && fs.existsSync(path.join(dir, hit.path, "index.md"))) return path.join(dir, hit.path);
    break;
  }
  const beside = path.join(projects, name);
  if (name === path.basename(name) && fs.existsSync(path.join(beside, "index.md"))) return beside;
  return null;
}

/** A project-rooted link of a mounted record, rebased into this project's addresses: `/x.md` becomes `/@<mount>/x.md`. */
const rebase = (mount, v) =>
  typeof v === "string" ? (v.startsWith("/") && v.endsWith(".md") && !v.startsWith("/@") ? `/@${mount}${v}` : v)
    : Array.isArray(v) ? v.map((x) => rebase(mount, x))
      : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, rebase(mount, x)])) : v;

function readRecord(abs, id, title) {
  const [fm, body] = splitFrontMatter(fs.readFileSync(abs, "utf8"));
  const props = {};
  for (const [k, v] of Object.entries(fm)) if (!SERVICE_KEYS.has(k)) props[k] = v;
  return { id, type: fm.type || "Page", title: String(fm.title || title), icon: fm.icon || "", props, body: body.replace(/^\n+|\n+$/g, "") };
}

export function readBase(root) {
  const records = {};
  const lenses = [];
  const artUse = new Set();
  // A mount (approach 2C of the project parts): each part it names is a folder of the mounted project, read with
  // its collection page; its records are addressed `/@<mount>/<part>/<file>.md`, and their own links are rebased.
  for (const m of mountsOf(root)) {
    const dir = resolveProject(root, String(m.project));
    if (!dir) { console.warn(`mount ${m.name}: no project ${m.project} in the space`); continue; }
    for (const part of (Array.isArray(m.parts) ? m.parts : [m.parts]).map(String).filter((p) => /^[\w-]+$/.test(p))) {
      const files = [[`${part}.md`, path.join(dir, `${part}.md`)]];
      const pdir = path.join(dir, part);
      if (fs.existsSync(pdir)) for (const f of fs.readdirSync(pdir).sort()) if (f.endsWith(".md")) files.push([`${part}/${f}`, path.join(pdir, f)]);
      for (const [rel, abs] of files) {
        if (!fs.existsSync(abs)) continue;
        const id = `/@${m.name}/${rel}`;
        const r = readRecord(abs, id, path.basename(rel, ".md"));
        r.props = rebase(m.name, r.props);
        r.body = r.body.replace(LINK_RE, (whole, link) => whole.replace(link, rebase(m.name, link)));
        records[id] = r;
      }
    }
  }
  walk(root, (rel, abs) => {
    if (rel.endsWith(".md")) {
      const [fm, body] = splitFrontMatter(fs.readFileSync(abs, "utf8"));
      const id = "/" + rel;
      const props = {};
      for (const [k, v] of Object.entries(fm)) if (!SERVICE_KEYS.has(k)) props[k] = v;
      records[id] = {
        id,
        type: fm.type || "Page",
        title: String(fm.title || path.basename(rel, ".md")),
        icon: fm.icon || "",
        props,
        body: body.replace(/^\n+|\n+$/g, ""),
      };
    } else if (rel.endsWith(".html")) {
      const head = fs.readFileSync(abs, "utf8").slice(0, 64 * 1024);
      const lh = lensHeader(head);
      if (!lh) return;
      for (const f of artFieldsOf(lh.cfg)) artUse.add(f);
      const seg = rel.split("/");
      lenses.push({
        path: "/" + rel,
        id: path.basename(rel, ".html"),
        layer: seg.length > 1 ? seg[0] : "",
        title: String(lh.cfg.title || path.basename(rel, ".html")),
        icon: lh.cfg.icon || "",
        description: lh.cfg.description || "",
        template: lh.cfg.template || "custom",
      });
    }
  });
  return { records, lenses, artUse };
}

/** The fields a lens shows as card pictures: every `art: <field>` in its settings (card, modes, regions). */
function artFieldsOf(cfg) {
  const out = [];
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { if (k === "art" && typeof x === "string") out.push(x); else walk(x); }
  };
  walk(cfg);
  return out;
}

/** A sticker is a detailed drawing of `studio-icons`, or one rendered by the simple set (`shtukbase-icons`, style 79 or
 *  79h): shapes in <defs>, used for the shadow and the white rim. A flat drawing has none of them. */
export const isSticker = (svg) => /<defs>/.test(svg) && /<use\s+href="#/.test(svg) && /stroke="#(?:fff|FFFFFF)"/i.test(svg);

/** Card pictures that are not stickers: [record id, field, file]. A card shows a detailed sticker (the owner,
 *  22.12.2026); a flat drawing on a card is the mistake this check stops. */
export function artProblems(root) {
  const { records, artUse } = readBase(root);
  const bad = [];
  for (const [id, r] of Object.entries(records)) for (const f of artUse) {
    const v = r.props && r.props[f];
    if (typeof v !== "string" || !/\.svg$/i.test(v) || /^[a-z]+:/i.test(v)) continue;
    const abs = path.resolve(root, v.replace(/^\/+/, ""));
    if (fs.existsSync(abs) && !isSticker(fs.readFileSync(abs, "utf8"))) bad.push([id, f, path.relative(root, abs)]);
  }
  return bad;
}

/** The links of a record: [field, target]. The field `body` is a link from the text. */
export function linksOf(rec, records) {
  const out = [];
  const walkV = (field, v) => {
    if (typeof v === "string") {
      if (v.startsWith("/") && v.endsWith(".md") && records[v]) out.push([field, v]);
    } else if (Array.isArray(v)) v.forEach((x) => walkV(field, x));
    else if (v && typeof v === "object") Object.values(v).forEach((x) => walkV(field, x));
  };
  for (const [k, v] of Object.entries(rec.props)) walkV(k, v);
  const seen = new Set();
  for (const m of rec.body.matchAll(LINK_RE)) {
    const t = m[1];
    if (records[t] && !seen.has(t)) { seen.add(t); out.push(["body", t]); }
  }
  return out;
}

/** Types (by collections) and phases (by contours), so that the captions are as in Shtukbase. */
export function schema(records) {
  const types = {}, phases = {};
  for (const r of Object.values(records)) {
    const p = r.props;
    if (r.type === "Collection" && p.itemType) {
      const items = p.items || {};
      types[p.itemType] = {
        collection: r.id, title: r.title, icon: r.icon, description: p.description || "",
        // page icons: the icon every record inherits and the tier (the package "Page icons")
        ...(p.icons && typeof p.icons === "object" ? { item: typeof p.icons.item === "string" ? p.icons.item : "", tier: typeof p.icons.tier === "string" ? p.icons.tier : "" } : {}),
        dir: items && typeof items === "object" ? items.path || null : null,
        properties: p.properties || {},
      };
    }
    if (r.type === "Contour") {
      phases[r.id.slice(0, -3)] = (p.phases || []).map((ph) => {
        const pr = records[ph + ".md"];
        const name = String(ph).split("/").pop();
        return { name, title: pr ? pr.title : name, category: (pr && pr.props.category) || "", color: (pr && pr.props.color) || "" };
      });
    }
  }
  return { types, phases };
}

/** A summary for the lenses about the structure of the base: how many records of each type and how the types are linked. */
export function stats(records, allLinks) {
  const count = {}, layer = {}, rel = new Map();
  for (const r of Object.values(records)) {
    count[r.type] = (count[r.type] || 0) + 1;
    const l = r.id.split("/")[1];
    (layer[r.type] = layer[r.type] || {})[l] = (layer[r.type][l] || 0) + 1;
  }
  for (const [src, links] of Object.entries(allLinks)) {
    const st = records[src].type;
    for (const [field, dst] of links) {
      if (field === "body") continue;
      const k = JSON.stringify([st, field, records[dst].type]);
      rel.set(k, (rel.get(k) || 0) + 1);
    }
  }
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0][0];
  const types = {};
  for (const [t, n] of Object.entries(count)) types[t] = { count: n, layer: top(layer[t]) };
  const relations = [...rel].map(([k, n]) => { const [from, field, to] = JSON.parse(k); return { from, field, to, count: n }; })
    .sort((a, b) => b.count - a.count || (a.from + a.field + a.to < b.from + b.field + b.to ? -1 : 1));
  return { types, relations };
}

export function buildData(root) {
  const { records, lenses } = readBase(root);
  const allLinks = {};
  for (const [id, r] of Object.entries(records)) allLinks[id] = linksOf(r, records);
  const { types, phases } = schema(records);
  const outRecs = {}, bodies = {};
  for (const id of Object.keys(records).sort()) {
    const r = records[id];
    const o = { id, type: r.type, title: r.title, icon: r.icon, props: r.props };
    const sum = firstLine(r.body);
    if (sum) o.sum = sum;
    if (r.body) { o.hasBody = true; bodies[id] = r.body; }
    const bl = allLinks[id].filter(([f]) => f === "body").map(([, t]) => t);
    if (bl.length) o.bl = bl; // links from the text; the kit computes the backlinks itself
    outRecs[id] = o;
  }
  for (const l of lenses) if (l.layer && records["/" + l.layer + ".md"]) l.layerTitle = records["/" + l.layer + ".md"].title;
  const code = codeFacts(root, records);
  const data = { base: path.basename(path.resolve(root)), records: outRecs, types, phases, stats: stats(records, allLinks), code, lenses };
  return { data, bodies };
}

// ---------- output ----------

const json = (v) => JSON.stringify(v).replace(/<\/(script)/gi, "<\\/$1").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

// The kit style is the kit-style package: the style (kit.css) and the skins (skins/<id>.css, "Kit" is skins/kit.css). In a project it
// lies as pages in design/kit-style/ (the kit-style installation puts them there), in the standard repository next to the package
// lenses (packages/kit-style/pages/design/kit-style/). The own part (canvas, arrows, views) is kept by kit/kit.css.
export const STYLE_REL = path.join("design", "kit-style");
export class StyleMissing extends Error {}

/** The kit-style folder: in the project, otherwise next to the lenses package. If there is none, a clear error. */
export function styleDir(root) {
  const places = [
    root ? path.join(root, STYLE_REL) : null,
    path.resolve(PKG, "..", "..", "kit-style", "pages", STYLE_REL),
  ].filter(Boolean);
  const ok = (d) => fs.existsSync(path.join(d, "kit.css")) && fs.existsSync(path.join(d, "skins", "kit.css"));
  const dir = places.find(ok);
  if (dir) return dir;
  const old = places.find((d) => fs.existsSync(path.join(d, "kit.css")));
  throw new StyleMissing(old
    ? `The kit-style style is outdated in ${old}: there is no skins/kit.css. Update the kit-style package to 0.2 (shtuk update kit-style).`
    : `The kit-style style is not found: there is no ${STYLE_REL}/kit.css in the project${root ? " " + root : ""} or next to the lenses package. `
      + "Install the kit-style package (shtuk install <path to kit-style>): the lenses take their style from it.");
}

/** The skins of the style: "Kit" first, then the others by file name. The title comes from the line "@skin <id> | <title>". */
export function skinFiles(dir) {
  const sdir = path.join(dir, "skins");
  return fs.readdirSync(sdir).filter((f) => f.endsWith(".css")).sort((a, b) => (a === "kit.css" ? -1 : b === "kit.css" ? 1 : a.localeCompare(b)))
    .map((f) => {
      const css = fs.readFileSync(path.join(sdir, f), "utf8");
      const m = /@skin\s+([\w-]+)\s*\|\s*([^\n*]+)/.exec(css);
      return { file: f, id: m ? m[1] : f.replace(/\.css$/, ""), title: m ? m[2].trim() : f.replace(/\.css$/, ""), css };
    });
}

/** The default style of the project: the field skin in the header of /base/lenses.md (none means "Kit"). */
export function projectSkin(root) {
  const p = root ? path.join(root, "base", "lenses.md") : null;
  if (!p || !fs.existsSync(p)) return "kit";
  const m = /^---\n([\s\S]*?)\n---/.exec(fs.readFileSync(p, "utf8"));
  try { const fm = m ? yaml.load(m[1]) : null; return fm && typeof fm.skin === "string" && fm.skin ? fm.skin : "kit"; } catch { return "kit"; }
}

// ---------- the design choices: style, libraries and layout ----------
// Sync supplies the resolved component CSS. Earlier projects can still use the library bundle.
function designChoice(root) {
  const p = root ? path.join(root, "design", "design.md") : null;
  if (!p || !fs.existsSync(p)) return { style: "", libraries: [], layout: "" };
  const m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?=\r?\n|$)/.exec(fs.readFileSync(p, "utf8"));
  try {
    const fm = (m && yaml.load(m[1])) || {};
    return {
      style: typeof fm.style === "string" ? fm.style : "",
      libraries: Array.isArray(fm.libraries) ? fm.libraries.map(String) : [],
      layout: typeof fm.layout === "string" ? fm.layout.trim() : "",
    };
  } catch { return { style: "", libraries: [], layout: "" }; }
}

/** Design assets for the build. A layout is available only when both entry points exist. */
export function designFiles(root) {
  const out = { style: null, library: null, layout: null };
  if (!root) return out;
  const { style, libraries, layout } = designChoice(root);
  const tokens = style ? path.join(root, "design", style, "tokens.css") : null;
  if (tokens && fs.existsSync(tokens)) out.style = { id: style, css: fs.readFileSync(tokens, "utf8") };
  const ddir = path.join(root, "design");
  if (/^[A-Za-z0-9][\w.-]*$/.test(layout)) {
    const dir = path.join(ddir, layout);
    const css = path.join(dir, "layout.css");
    const js = path.join(dir, "layout.js");
    const cardCss = path.join(dir, "card", "card.css");
    const cardJs = path.join(dir, "card", "card.js");
    const isFile = (file) => fs.existsSync(file) && fs.statSync(file).isFile();
    if ([css, js].every(isFile)) {
      const card = [cardCss, cardJs].every(isFile);
      out.layout = {
        id: layout,
        css: [css, ...(card ? [cardCss] : [])].map((file) => fs.readFileSync(file, "utf8")).join("\n"),
        js: [...(card ? [cardJs] : []), js].map((file) => fs.readFileSync(file, "utf8")).join("\n"),
      };
    }
  }
  const resolved = path.join(root, "lib", "design", "ui.css");
  if (fs.existsSync(resolved)) {
    const css = componentCss(resolved);
    if (css.trim()) {
      out.library = { id: "resolved components", css, hasParts: css.startsWith("/* Lens components included */") };
      return out;
    }
  }
  const all = fs.existsSync(ddir) ? fs.readdirSync(ddir).filter((d) => fs.existsSync(path.join(ddir, d, "components", "shell"))).sort() : [];
  const pick = libraries.find((l) => all.includes(l)) || (libraries.length ? null : all[0]) || null;
  const ui = pick ? path.join(ddir, pick, "ui.css") : null;
  if (ui && fs.existsSync(ui)) out.library = { id: pick, css: componentCss(ui), hasParts: true };
  return out;
}

// Bundles saved before layouts were packages can still contain the former frame component.
function componentCss(file) {
  return fs.readFileSync(file, "utf8").replace(/^\/\* ---- shell\/shell ---- \*\/[\s\S]*?(?=^\/\* ---- |(?![\s\S]))/m, "");
}

/**
 * The kit style for lib/: kit.css (the skin "Kit", the kit-style style, the own part of the lenses, the other skins) and a line for kit.js
 * that tells the kit the skins and the project style. Static lenses (the ontology graph) embed it too.
 */
export function kitStyle(root) {
  const sdir = styleDir(root);
  const skins = skinFiles(sdir);
  const def = projectSkin(root);
  if (!skins.some((s) => s.id === def)) console.error(`The style "${def}" from /base/lenses.md is not among the skins (${skins.map((s) => s.id).join(", ")}); "Kit" will be the default.`);
  const shell = fs.readFileSync(path.join(KIT, "shell.css"), "utf8");
  const [defaults, rest] = shell.split("/* ---- the frame ---- */");
  const [frame, components] = rest.split("/* ---- components ---- */");
  const design = designFiles(root);
  const explore = exploreFiles(root)["explore.css"];
  const css = [
    "/* @tokens - the Shtukbase lens kit: kit.css. Built by `shtukbase-lenses build`; do not edit: edit the packages kit-style and lenses.",
    " * Order: the contract defaults, the chosen style's tokens, the skin \"Kit\", the kit-style style, the own part of the lenses,",
    " * the explore kit, the components, the selected layout or built-in frame, and the other skins. */",
    "/* ---- lenses: kit/shell.css, the contract defaults ---- */", defaults,
    ...(design.style ? [`/* ---- the style ${design.style.id}: tokens.css ---- */`, design.style.css] : []),
    `/* ---- kit-style: skins/${skins[0].file} ---- */`, skins[0].css,
    "/* ---- kit-style: kit.css ---- */", fs.readFileSync(path.join(sdir, "kit.css"), "utf8"),
    "/* ---- lenses: kit.css ---- */", fs.readFileSync(path.join(KIT, "kit.css"), "utf8"),
    ...(explore ? ["/* ---- explore-kit: explore.css ---- */", explore] : []),
    ...(!design.library?.hasParts ? ["/* ---- lenses kit/shell.css, the fallback components ---- */", components] : []),
    ...(design.library ? [`/* ---- the component library ${design.library.id}: ui.css ---- */`, design.library.css] : []),
    ...(design.layout
      ? [`/* ---- layout ${design.layout.id}: layout.css ---- */`, design.layout.css]
      : ["/* ---- the built-in layout ---- */", frame]),
    ...skins.slice(1).flatMap((s) => [`/* ---- kit-style: skins/${s.file} ---- */`, s.css]),
  ].join("\n");
  const js = [
    "/* ---- styles (skins) from kit-style and the project style ---- */",
    `Lens.useSkins(${json(skins.map((s) => ({ id: s.id, title: s.title })))}, ${json(def)});`,
    ...(design.layout ? [`/* ---- layout ${design.layout.id}: layout.js ---- */`, design.layout.js] : []),
  ].join("\n");
  return { css, js };
}

export function kitFiles(root) {
  const style = kitStyle(root);
  const yamlMin = fs.readFileSync(YAML_FILE, "utf8");
  const tdir = path.join(KIT, "templates");
  const templates = fs.readdirSync(tdir).filter((f) => f.endsWith(".js")).sort()
    .map((f) => `/* ---- templates/${f} ---- */\n` + fs.readFileSync(path.join(tdir, f), "utf8"));
  const explore = exploreFiles(root)["explore.js"];
  const js = [
    "/* The Shtukbase lens kit. Built by `shtukbase-lenses build`; do not edit: edit the package shtukbase-html-lenses. */",
    "/* ---- js-yaml ---- */", yamlMin,
    // the explore kit first: Lens.ui.settings lands settings in the right panel through Explore.panel
    ...(explore ? ["/* ---- explore-kit: explore.js ---- */", explore] : []),
    "/* ---- kit.js ---- */", fs.readFileSync(path.join(KIT, "kit.js"), "utf8"),
    style.js,
    ...templates,
  ].join("\n");
  return { "kit.js": js, "kit.css": style.css };
}

export const INDEX_HTML = `<!--
---
type: Lens
title: Lenses
icon: "🔭"
template: gallery
---
-->
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lenses</title>
<link rel="stylesheet" href="kit.css">
<script src="data.js"></script>
<script src="kit.js"></script>
</head>
<body></body>
</html>
`;

// The explore kit (package explore-kit): when the project has it in design/explore-kit/, its explore.js and explore.css are
// copied into lib/ next to kit.js, so a lens links ../lib/explore.js the same way it links the lens kit.
export const EXPLORE_REL = path.join("design", "explore-kit");
export function exploreFiles(root) {
  const dir = root ? path.join(root, EXPLORE_REL) : null;
  if (!dir || !fs.existsSync(path.join(dir, "explore.js")) || !fs.existsSync(path.join(dir, "explore.css"))) return {};
  return {
    "explore.js": fs.readFileSync(path.join(dir, "explore.js"), "utf8"),
    "explore.css": fs.readFileSync(path.join(dir, "explore.css"), "utf8"),
  };
}

export function renderOutputs(root) {
  const { data, bodies } = buildData(root);
  const files = {
    "data.js": "// Built by shtukbase-lenses from the records of the base. Do not edit by hand.\nwindow.SHTUKS = " + json(data) + ";\n",
    "bodies.js": "// The texts of the records for the lenses. Built by shtukbase-lenses.\nwindow.SHTUKS_BODIES = " + json(bodies) + ";\nif (window.Lens && Lens.loadBodies) Lens.loadBodies();\n",
    ...kitFiles(root),
    ...exploreFiles(root),
    "index.html": INDEX_HTML,
    ".gitignore": LIB_IGNORE,
  };
  return { files, data };
}

// lib/ is the common folder of the project: the lens kit and other helper files. Git takes the kit (kit.js,
// kit.css), the gallery and the layer data files (*.data.js, written by generators). The data of the base (data.js,
// bodies.js) is built from markdown: git does not take it, `shtukbase-lenses build` rebuilds it.
export const LIB_IGNORE = "# Built by shtukbase-lenses build from the markdown of the base; not in git.\ndata.js\nbodies.js\nbase/packages.data.js\n";
// Files that the builder writes; it does not touch other files in lib/.
const KIT_NAMES = new Set(["data.js", "bodies.js", "kit.js", "kit.css", "explore.js", "explore.css", "index.html", ".gitignore"]);

export function build(root, { out = OUT_DIR, quiet = false } = {}) {
  const bad = artProblems(root);
  if (bad.length) {
    const dirs = [...new Set(bad.map(([, , f]) => path.dirname(f)))];
    throw new Error(`${bad.length} card picture(s) are flat drawings, not stickers: ${bad.slice(0, 5).map(([, , f]) => f).join(", ")}${bad.length > 5 ? ", …" : ""}.\n` +
      `Card pictures are stickers, the detailed ones of studio-icons first: shtuk run studio-icons export --split. When a map of its own things is drawn flat, keep the drawings in a folder of their own and render them with the simple set: ` +
      dirs.map((d) => `shtuk run shtukbase-icons sticker <flat-folder> --out ${d}`).join("; ") + `. See patterns/pictures.md.`);
  }
  const outDir = path.join(root, out);
  const { files, data } = renderOutputs(root);
  fs.mkdirSync(outDir, { recursive: true });
  let changed = 0;
  for (const [name, content] of Object.entries(files)) {
    const p = path.join(outDir, name);
    const old = fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null;
    if (old !== content) { fs.writeFileSync(p, content); changed++; }
  }
  for (const f of fs.readdirSync(outDir)) if (KIT_NAMES.has(f) && !(f in files)) fs.rmSync(path.join(outDir, f), { force: true });
  if (!quiet) {
    const kb = Math.round(Buffer.byteLength(files["data.js"]) / 1024);
    console.log(`Lenses: ${data.lenses.length}, records: ${Object.keys(data.records).length}, data.js ${kb} KB → ${path.relative(process.cwd(), outDir) || outDir}` + (changed ? "" : " (unchanged)"));
  }
  return { data, changed };
}
