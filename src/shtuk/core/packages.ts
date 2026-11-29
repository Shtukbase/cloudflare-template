import { LIST_PAGES, LOCKS, MANIFESTS, manifestFile, normKind, pick } from "../compat.ts";
import { Fail } from "../fail.ts";
import { lookup } from "../facts.ts";
import { resolve } from "../resolve.ts";
import { checkRange, isVersion } from "../semver.ts";
import { isSpacePath } from "./store.ts";
export const packageRoot = "/.shtukbase/packages";
export const packageLock = `/.shtukbase/${LOCKS[0]}`;
export function packageFiles(pkg, names, yaml) {
  const pages = pkg.kind === "package" || pkg.kind === "layer" ? renderPages(pkg, names, yaml) : seeds(pkg);
  const files = pkg.actions.length || pkg.contributes.length || pkg.kind === "package" ? [...pkg.files].filter(([path]) => !/^(seeds|project|pages)\//.test(path)) : [];
  return { pages, files };
}
const map = (value) => !!value && typeof value === "object" && !Array.isArray(value);
const slug = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const digest = async (text) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))), (byte) => byte.toString(16).padStart(2, "0")).join("");
function assetHost(store) {
  const assets = store.env?.ASSETS;
  if (!assets)
    return;
  const read = (path) => assets.fetch("https://assets.internal" + path);
  let registry;
  let lock;
  return {
    async registry() {
      if (registry)
        return registry;
      const response = await read("/_registry.json");
      if (response.status === 404)
        return { packages: [] };
      if (!response.ok)
        throw new Fail("Cannot load the package registry");
      return registry = await response.json();
    },
    async seed(path) {
      if (path === packageLock)
        return lock ??= read("/_packages.lock").then((response) => response.ok ? response.text() : null);
      if (!path.startsWith(packageRoot + "/"))
        return null;
      const relative = path.slice(packageRoot.length + 1).split("/").map(encodeURIComponent).join("/");
      const response = await read("/_pkg/" + relative);
      return response.ok ? response.text() : null;
    }
  };
}
export function packageApi(store, yaml, info, host) {
  const options = host ?? assetHost(store);
  async function localOrSeed(path) {
    return await store.get(path) ?? await options?.seed?.(path) ?? null;
  }
  async function lock() {
    for (const filename of LOCKS) {
      const path = `/.shtukbase/${filename}`;
      const text = await localOrSeed(path);
      if (text === null)
        continue;
      const data = yaml.parse(text);
      if (!map(data) || data.lockVersion !== 1)
        throw new Fail(`Invalid package lock: ${path}`);
      const packages = Object.assign(Object.create(null), pick(data, "packages", "bundles"));
      return { name: String(data.name), project: String(data.project), packages };
    }
    return { name: info.name, project: slug(info.name) || "space", packages: Object.create(null) };
  }
  async function installed() {
    if (!options)
      return [];
    const state = await lock();
    return Promise.all(Object.keys(state.packages).sort().map(async (id) => {
      const version = String(state.packages[id].version);
      if (!isId(id) || !isVersion(version))
        throw new Fail(`Invalid installed package: ${id}`);
      for (const filename of MANIFESTS) {
        const path = `${packageRoot}/${id}/${filename}`;
        const text = await localOrSeed(path);
        if (text === null)
          continue;
        const head = parseHead(text, path, yaml);
        return { id, version, title: String(head.title ?? id), contributes: parseContributes(head.contributes, path) };
      }
      return { id, version, title: id, contributes: [] };
    }));
  }
  async function spaceInfo() {
    const lenses = [...info.lenses];
    for (const pkg of await installed()) {
      for (const contribution of pkg.contributes) {
        if (!("lens" in contribution))
          continue;
        const { lens: id, ...rest } = contribution;
        if (!lenses.some((item) => item.package === pkg.id && item.id === id && item.file === rest.file)) {
          lenses.push({ id, package: pkg.id, ...rest });
        }
      }
    }
    return { ...info, lenses };
  }
  async function gallery() {
    if (!options)
      return [];
    const [registry, state] = await Promise.all([options.registry(), lock()]);
    return registry.packages.map(({ files, icon, ...card }) => ({
      ...card,
      installed: Object.hasOwn(state.packages, card.id),
      icon: icon && files[icon] ? `data:image/svg+xml,${encodeURIComponent(files[icon])}` : null
    }));
  }
  async function facts() {
    for (const rel of LIST_PAGES) {
      const page = await store.get("/" + rel);
      if (page === null)
        continue;
      const value = parseHead(page, rel, yaml).facts;
      return map(value) ? value : {};
    }
    return {};
  }
  async function install(id, project) {
    if (typeof id !== "string" || !isId(id))
      throw new Fail("Expected a package id");
    if (!options)
      throw new Fail("No package registry is configured");
    const [registry, state, spaceFacts] = await Promise.all([options.registry(), lock(), facts()]);
    const catalog = new Map(registry.packages.map((entry) => [entry.id, entry]));
    const entry = catalog.get(id);
    if (!entry)
      throw new Fail(`Package not in the registry: ${id}`);
    if (project ? entry.kind !== "blueprint" : entry.kind === "blueprint") {
      throw new Fail(project ? `${id} is not a blueprint` : `Use project.create for blueprint ${id}`);
    }
    const loaded = new Map;
    function load(data) {
      const old = loaded.get(data.id);
      if (old)
        return old;
      const files = new Map(Object.entries(data.files));
      for (const [path, text] of files) {
        if (!isSpacePath("/" + path) || typeof text !== "string")
          throw new Fail(`Invalid file in ${data.id}: ${path}`);
      }
      const pkg = loadPackageData(files, data.id, yaml);
      if (pkg.version !== data.version)
        throw new Fail(`Registry version differs from manifest: ${data.id}`);
      loaded.set(pkg.id, pkg);
      return pkg;
    }
    const root = load(entry);
    const at = project ? folder(project.at) : "";
    const answers = project ? answer(root, project.defaults) : spaceFacts;
    const installedVersions = Object.create(null);
    for (const [key, value] of Object.entries(state.packages)) {
      if (!project || key !== id)
        installedVersions[key] = String(value.version);
    }
    const { order } = resolve([{ id, range: project ? root.version : "*", by: "request" }], (key) => {
      const item = catalog.get(key);
      return item ? [{ version: item.version, yanked: false, load: () => load(item) }] : [];
    }, answers, installedVersions);
    const owners = new Map(Object.entries(state.packages).flatMap(([key, value]) => Object.keys(value.pages ?? {}).map((path) => ["/" + path, key])));
    const writes = new Map;
    const today = new Date().toISOString().slice(0, 10);
    const installedIds = [];
    let path = null;
    async function plan(file, text) {
      if (writes.has(file))
        throw new Fail(`Install conflict at ${file}: two package files use this path`);
      const existing = await store.get(file);
      if (existing !== null && existing !== text)
        throw new Fail(`Install conflict at ${file}: file already exists`);
      if (existing === null)
        writes.set(file, text);
    }
    for (const chosen of order) {
      const previous = installedVersions[chosen.id];
      if (previous) {
        if (previous !== chosen.version)
          throw new Fail(`Version conflict for ${chosen.id}: installed ${previous}, required ${chosen.version}`);
        continue;
      }
      const pkg = chosen.pkg;
      const create = !!project && pkg.id === id;
      const names = create ? { project: slug(at.split("/").at(-1) ?? "") || slug(id), name: at.split("/").at(-1) || info.name, today, facts: answers } : { project: state.project, name: state.name, today, facts: spaceFacts };
      const { pages, files } = packageFiles(pkg, names, yaml);
      const owned = Object.create(null);
      for (const [rel, text] of pages) {
        const file = (create ? at : "") + "/" + rel;
        const owner = owners.get(file);
        if (owner)
          throw new Fail(`Install conflict at ${file}: owned by package ${owner}`);
        owners.set(file, pkg.id);
        await plan(file, create ? relocate(text, rel, pages, at, yaml) : text);
        if (!create)
          owned[rel] = { base: await digest(text), state: "clean" };
        if (pkg.id === id && (rel === "index.md" || !path && rel.endsWith(".md")))
          path = file;
      }
      if (create) {
        if (!path)
          throw new Fail(`Blueprint ${id} has no Markdown page to open`);
        continue;
      }
      for (const [rel, text] of files)
        await plan(`${packageRoot}/${pkg.id}/${rel}`, text);
      state.packages[pkg.id] = {
        kind: pkg.kind,
        version: pkg.version,
        installed: today,
        pages: owned,
        sha256: await digest(await treeHashInput(pkg.files, digest)),
        ...Object.keys(pkg.requires).length ? { requires: pkg.requires } : {},
        ...pkg.follows.length ? { follows: pkg.follows } : {}
      };
      installedIds.push(pkg.id);
    }
    const occupied = new Set([...await store.list("/"), ...await store.list(packageRoot + "/"), ...writes.keys()]);
    const folders = new Set;
    for (const file of occupied) {
      for (let i = file.indexOf("/", 1);i !== -1; i = file.indexOf("/", i + 1))
        folders.add(file.slice(0, i));
    }
    for (const file of writes.keys()) {
      if (folders.has(file))
        throw new Fail(`Install conflict at ${file}: a folder uses this path`);
      for (let i = file.indexOf("/", 1);i !== -1; i = file.indexOf("/", i + 1)) {
        const parent = file.slice(0, i);
        if (occupied.has(parent))
          throw new Fail(`Install conflict at ${parent}: a file uses this path`);
      }
    }
    for (const [file, text] of writes)
      await store.put(file, text);
    if (installedIds.length)
      await store.put(packageLock, JSON.stringify({ lockVersion: 1, ...state }, null, 2) + `
`);
    return { path, installed: installedIds };
  }
  return { installed, spaceInfo, gallery, install };
}
function folder(at) {
  if (at === "/")
    return "";
  const path = typeof at === "string" ? at.replace(/\/$/, "") : at;
  if (!isSpacePath(path))
    throw new Fail("Invalid project folder: use a space path such as /clients/acme/");
  return path;
}
function answer(pkg, defaults) {
  if (defaults !== undefined && defaults !== true && !map(defaults))
    throw new Fail("defaults must be true or a map of answers");
  const facts = Object.assign(Object.create(null), map(defaults) ? defaults : {});
  for (const question of pkg.questions) {
    const value = facts[question.fact] ?? question.default;
    if (value == null)
      throw new Fail(`Missing answer for ${question.fact}: ${question.ask}`);
    if (question.options && !question.options.map(String).includes(String(value))) {
      throw new Fail(`${question.fact} must be one of ${question.options.join(", ")}`);
    }
    facts[question.fact] = value;
  }
  return facts;
}
function relocate(text, rel, pages, at, yaml) {
  if (!at || !rel.endsWith(".md"))
    return text;
  const folderPath = (value) => {
    if (typeof value !== "string")
      return value;
    if (value === "/" || isSpacePath(value.replace(/\/$/, "")))
      return at + value;
    return value;
  };
  const target = (value) => {
    const ref = value.split(/[?#]/, 1)[0].replace(/\/$/, "");
    if (!ref.startsWith("/"))
      return value;
    const path = ref.slice(1);
    return pages.has(path) || pages.has(path + ".md") || [...pages.keys()].some((name) => name.startsWith(path + "/")) ? at + value : value;
  };
  const rewrite = (value) => {
    if (typeof value === "string")
      return target(value);
    if (Array.isArray(value))
      return value.map(rewrite);
    if (map(value))
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, rewrite(item)]));
    return value;
  };
  const { head, body } = splitPage(text);
  const next = body.replace(/(\]\(|\[\[)(\/[^\s\])|]+)(?=[\])|])/g, (_, start, ref) => start + target(ref));
  if (head === null)
    return next;
  const meta = parseHead(text, rel, yaml);
  const changed = rewrite(meta);
  if (meta.type === "Collection") {
    if (typeof meta.writeTo === "string")
      changed.writeTo = folderPath(meta.writeTo);
    if (map(meta.items) && map(changed.items) && typeof meta.items.path === "string") {
      changed.items.path = folderPath(meta.items.path);
    }
  }
  if (JSON.stringify(changed) === JSON.stringify(meta))
    return text.slice(0, text.length - body.length) + next;
  const fields = Object.entries(changed).map(([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)}`);
  return ["---", ...fields, "---", next].join(`
`);
}
const isId = (s) => /^[A-Za-z0-9][\w.-]*$/.test(s);
function pagePath(rel) {
  const parts = rel.split("/");
  if (/[\\\0]/.test(rel) || parts.some((part) => !part || part === "." || part === "..")) {
    throw new Fail(`page path "${rel}" is not a plain relative path`);
  }
  if (parts.some((part) => part.startsWith("."))) {
    throw new Fail(`page path "${rel}" has a hidden part: packages do not write there`);
  }
  return rel;
}
function splitPage(text) {
  if (!text.startsWith(`---
`))
    return { head: null, body: text };
  const end = text.indexOf(`
---
`, 3);
  if (end !== -1)
    return { head: text.slice(4, end), body: text.slice(end + 5) };
  if (text.endsWith(`
---`))
    return { head: text.slice(4, -4), body: "" };
  return { head: null, body: text };
}
function parseHead(text, name, yaml) {
  const { head } = splitPage(text);
  if (head === null || !head.trim())
    return {};
  let v;
  try {
    v = yaml.parse(head);
  } catch (e) {
    throw new Fail(`${name}: the header cannot be read: ${e.message}`);
  }
  if (!v || typeof v !== "object" || Array.isArray(v))
    throw new Fail(`${name}: the header is not a map`);
  return v;
}
function loadPackageData(files, id, yaml) {
  const mf = manifestFile(files.keys());
  if (!mf)
    throw new Fail(`${id}: missing package manifest`);
  const at = `${id}/${mf}`;
  const h = parseHead(files.get(mf), at, yaml);
  if (String(h.id ?? id) !== id)
    throw new Fail(`${at}: manifest id differs from the registry id`);
  const version = String(h.version ?? "");
  if (!isVersion(version))
    throw new Fail(`${at}: version "${version}" is not X.Y.Z`);
  const kind = h.kind == null && mf === "package.md" ? "package" : normKind(h.kind);
  if (!kind || h.kind === "package")
    throw new Fail(`${at}: kind "${h.kind}" is not layer, norms, methods or set`);
  const requires = mapOfRanges(h.requires, `${at}: requires`);
  const follows = followsOf(h.follows, `${at}: follows`);
  const includes = list(h.includes, `${at}: includes`).map((i) => {
    const target = String(pick(i, "package", "pack") ?? "");
    if (!isId(target))
      throw new Fail(`${at}: an include needs a package id`);
    const range = String(i.version ?? "*");
    checkRange(range);
    return { id: target, range, when: i.when };
  });
  const questions = list(h.questions, `${at}: questions`).map((q) => {
    if (!q?.fact)
      throw new Fail(`${at}: a question has no "fact"`);
    return { fact: String(q.fact), ask: String(q.ask ?? q.fact), options: q.options, default: q.default };
  });
  const actions = [...list(h.actions, `${at}: actions`), ...list(h.enforcers, `${at}: enforcers`)];
  const contributes = parseContributes(h.contributes, at);
  return { id, version, kind, title: String(h.title ?? id), requires, follows, includes, questions, actions, contributes, files, exec: new Set, where: id };
}
function parseContributes(value, at) {
  return list(value, `${at}: contributes`).map((c) => {
    if (typeof c?.layout === "string")
      return { layout: pagePath(c.layout) };
    if (typeof c?.lens === "string" && typeof c.file === "string" && typeof c.title === "string" && typeof c.for === "string") {
      const slot = c.slot ?? "main";
      if (slot !== "main" && slot !== "panel")
        throw new Fail(`${at}: slot must be main or panel`);
      return { lens: c.lens, file: pagePath(c.file), title: c.title, for: c.for, slot };
    }
    if (typeof c?.style === "string")
      return { style: pagePath(c.style) };
    if (typeof c?.components === "string")
      return { components: pagePath(c.components), ...typeof c.script === "string" ? { script: pagePath(c.script) } : {} };
    throw new Fail(`${at}: a contribution needs "layout", "style", "components" or "lens", "file", "title" and "for"`);
  });
}
function list(v, at) {
  if (v == null)
    return [];
  if (!Array.isArray(v))
    throw new Fail(`${at} must be a list`);
  return v;
}
function followsOf(v, at) {
  const out = [];
  for (const x of list(typeof v === "string" ? [v] : v, at)) {
    const path = typeof x === "string" ? x.trim().replace(/^\/+/, "").replace(/\.md$/, "") : "";
    if (!/^[\w.-]+(?:\/[\w.-]+)*\/conventions\/[\w.-]+$/.test(path) || path.split("/").some((p) => p === "." || p === ".."))
      throw new Fail(`${at}: "${String(x)}" is not <area>/conventions/<name>`);
    if (!out.includes(path))
      out.push(path);
  }
  return out;
}
function mapOfRanges(v, at) {
  if (v == null)
    return {};
  if (typeof v !== "object" || Array.isArray(v))
    throw new Fail(`${at} must be a map "package: range"`);
  const out = {};
  for (const [k, r] of Object.entries(v)) {
    if (!isId(k))
      throw new Fail(`${at}: "${k}" is not a plain package name`);
    checkRange(String(r));
    out[k] = String(r);
  }
  return out;
}
function seeds(pkg) {
  const out = new Map;
  for (const [rel, text] of pkg.files)
    if (rel.startsWith("seeds/"))
      out.set(pagePath(rel.slice(6)), text);
  return out;
}
const plainSafe = (v) => /^[\p{L}\p{N}_./+@-]+$/u.test(v) && !/^[-@]/.test(v);
const escapeDouble = (v) => v.replace(/\\/g, "\\\\").replace(/"/g, "\\\"").replace(/\n/g, "\\n").replace(/\t/g, "\\t");
function trackQuotes(text, quoted) {
  let escaped = false;
  for (const c of text) {
    if (c === `
`)
      quoted = false;
    else if (c === "\\" && quoted && !escaped) {
      escaped = true;
      continue;
    } else if (c === '"' && !escaped)
      quoted = !quoted;
    escaped = false;
  }
  return quoted;
}
function fill(text, get, put) {
  let out = "", rest = text, quoted = false;
  for (;; ) {
    const at = rest.indexOf("{{");
    if (at < 0)
      return out + rest;
    const before = rest.slice(0, at);
    quoted = trackQuotes(before, quoted);
    out += before;
    const tail = rest.slice(at + 2), end = tail.indexOf("}}");
    if (end < 0)
      return out + rest.slice(at);
    const k = tail.slice(0, end).trim();
    const v = get(k);
    out += v !== undefined ? put(k, v, quoted) : `{{${tail.slice(0, end)}}}`;
    rest = tail.slice(end + 2);
  }
}
function fillPage(rel, text, get) {
  const m = /^---\n([\s\S]*?)^---\r?(?:\n|$)/m.exec(text);
  if (!m || m.index !== 0)
    return fill(text, get, (_, v) => v);
  const front = fill(m[1], get, (k, v, quoted) => {
    if (quoted)
      return escapeDouble(v);
    if (plainSafe(v))
      return v;
    if (k.startsWith("fact:") && !/[\n\r]|: | #|^[-?:,[\]{}#&*!|>'"%@`]/.test(v))
      return v;
    throw new Fail(`${rel}: the value of {{${k}}} cannot stand unquoted in a page header; quote it in the template`);
  });
  return `---
${front}${text.slice(4 + m[1].length, m[0].length)}${fill(text.slice(m[0].length), get, (_, v) => v)}`;
}
function renderPages(pkg, names, yaml) {
  const root = pkg.kind === "package" ? "pages/" : "project/";
  const template = pkg.files.get("template.md");
  if (template !== undefined && parseHead(template, `${pkg.where}/template.md`, yaml).asks?.length)
    throw new Fail(`${pkg.id} asks questions at install time, which this tool does not support`);
  const { project, name, today } = names;
  if (!/^[a-z0-9][a-z0-9-]*$/.test(project))
    throw new Fail(`the project slug "${project}" must be lowercase letters, digits and "-"`);
  if (!name.trim() || /[\n\r]/.test(name) || name.includes("{{") || name.includes("}}"))
    throw new Fail("the project name must be one plain line");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today))
    throw new Fail(`the day "${today}" is not YYYY-MM-DD`);
  const values = { project, name, today, owner_telegram_id: "" };
  const get = (k) => {
    if (Object.hasOwn(values, k))
      return values[k];
    if (!k.startsWith("fact:"))
      return;
    const { known, value } = lookup(names.facts ?? {}, k.slice(5).trim());
    if (known)
      return Array.isArray(value) ? value.join(", ") : String(value);
    names.missing?.add(k.slice(5).trim());
  };
  const out = new Map;
  for (const [path, text] of pkg.files) {
    if (!path.startsWith(root))
      continue;
    const rel = path.slice(root.length);
    if (rel.split("/").some((p) => p.startsWith(".")))
      continue;
    out.set(pagePath(rel), fillPage(rel, text, get));
  }
  return out;
}
async function treeHashInput(files, hash) {
  return (await Promise.all([...files.keys()].sort().map(async (path) => `${await hash(files.get(path))}  ${path}
`))).join("");
}
