// views.js: the collection page header shared by the table and board lenses, laid out as the desktop
// app (engine/gui guide: collections-table, collections-board): a big icon and title, the view tabs
// (pill tabs with icons; a click asks the shell for another lens of the same page), the count and
// the toolbar icons; plus the property kind icons and "+ Новая" (a new record in the writeTo folder).
// Icons are inline SVG on currentColor; colours come from the kit only. An icon is kept as [tag, attributes, ...children],
// and `draw` builds its nodes: no text of this page is ever read as HTML.
(function () {
  "use strict";
  // The words of the three pages, by the language the layout gives (shtuk.lang). Another language reads the English.
  const WORDS = {
    ru: {
      table: "Таблица", board: "Доска", record: "Запись", records: "Записи", name: "Название", add: "Новая", search: "Поиск", filter: "Фильтр", sort: "Сортировка", settings: "Настройки вида",
      untitled: "Без названия", slug: "novaya-zapis", empty: "Пусто", unset: "Без значения", listFailed: "Не удалось загрузить записи.", recordFailed: "Не удалось загрузить запись.",
      save: "Сохранить", cancel: "Отмена", changed: "Запись изменилась, пока вы её правили", reload: "Показать новую версию", keep: "Сохранить мою", editTitle: "Изменить название", editText: "Изменить текст", text: "Текст записи",
      badJson: "Проверьте формат JSON.", saveFailed: "Не удалось сохранить запись. Попробуйте ещё раз.", approve: "Одобрить", giveBack: "Вернуть", edit: "Изменить", letter: "Текст на одобрение",
    },
    en: {
      table: "Table", board: "Board", record: "Record", records: "Records", name: "Name", add: "New", search: "Search", filter: "Filter", sort: "Sort", settings: "View settings",
      untitled: "Untitled", slug: "new-record", empty: "Empty", unset: "No value", listFailed: "The records could not be loaded.", recordFailed: "The record could not be loaded.",
      save: "Save", cancel: "Cancel", changed: "The record changed while you were editing it", reload: "Show the new version", keep: "Keep mine", editTitle: "Change the name", editText: "Change the text", text: "Text of the record",
      badJson: "Check the JSON.", saveFailed: "The record could not be saved. Try again.", approve: "Approve", giveBack: "Send back", edit: "Edit", letter: "Text to approve",
    },
  };
  const lang = window.shtuk?.lang || "ru";
  const russian = /^ru\b/i.test(lang);
  const words = russian ? WORDS.ru : WORDS.en;
  const NS = "http://www.w3.org/2000/svg";
  const draw = ([tag, attributes, ...children]) => {
    const node = document.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    node.append(...children.map((child) => typeof child === "string" ? child : draw(child)));
    return node;
  };
  const svg = (...body) => ["svg", { viewBox: "0 0 16 16", width: 16, height: 16, fill: "none", stroke: "currentColor",
    "stroke-width": 1.3, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }, ...body];
  const path = (d, more = {}) => ["path", { d, ...more }];
  const circle = (cx, cy, r) => ["circle", { cx, cy, r }];
  const rect = (x, y, width, height, rx) => ["rect", { x, y, width, height, rx }];
  const icons = {
    board: svg(rect(2, 3, 12, 10, 1.5), path("M6 3v10M10 3v10")),
    table: svg(rect(2, 3, 12, 10, 1.5), path("M2 6.5h12M2 10h12M6 6.5V13")),
    lens: svg(rect(2.5, 2.5, 11, 11, 1.5)),
    filter: svg(path("M2.5 4.5h11M4.5 8h7M6.5 11.5h3")),
    sort: svg(path("M2.5 4.5h7M2.5 8h5M2.5 11.5h3M12 4v8M10 10l2 2 2-2")),
    search: svg(circle(7, 7, 4.25), path("M10.2 10.2 13.5 13.5")),
    settings: svg(path("M2.5 5h6M11.5 5h2M2.5 11h2M7.5 11h6"), circle(10, 5, 1.5), circle(6, 11, 1.5)),
    pencil: svg(path("M10.8 2.9l2.3 2.3-7.4 7.4-2.9.6.6-2.9z")),
    plus: svg(path("M8 3v10M3 8h10")),
    text: ["svg", { viewBox: "0 0 16 16", width: 16, height: 16, "aria-hidden": "true" },
      ["text", { x: 1, y: 12, "font-size": 10, "font-weight": 600, fill: "currentColor", "font-family": "inherit" }, "Aa"]],
    select: svg(circle(8, 8, 5.5), path("M5.8 7.2 8 9.4l2.2-2.2")),
    multi: svg(path("M3 5h10M3 8h10M3 11h6")),
    number: svg(path("M6 2.5 5 13.5M11 2.5l-1 11M3 6h10.5M2.5 10H13")),
    date: svg(rect(2.5, 3.5, 11, 10, 1.5), path("M2.5 6.5h11M5.5 2v3M10.5 2v3")),
    check: svg(rect(2.5, 2.5, 11, 11, 2), path("m5.3 8.2 1.9 1.9 3.6-3.8")),
    link: svg(path("M7 9a2.5 2.5 0 0 0 3.5 0l2-2A2.5 2.5 0 0 0 9 3.5l-.7.7M9 7a2.5 2.5 0 0 0-3.5 0l-2 2A2.5 2.5 0 0 0 7 12.5l.7-.7")),
    person: svg(circle(8, 5.5, 2.5), path("M3 13.5a5 5 0 0 1 10 0")),
    phase: svg(circle(8, 8, 5.5), path("M8 2.5a5.5 5.5 0 0 1 0 11z", { fill: "currentColor" })),
  };
  const kindIcon = {
    title: "text", text: "text", string: "text", select: "select", status: "select", phase: "phase",
    multiselect: "multi", multi_select: "multi", tags: "multi", number: "number", money: "number",
    date: "date", datetime: "date", checkbox: "check", bool: "check", boolean: "check", url: "link",
    link: "link", relation: "link", email: "link", phone: "link", person: "person", people: "person",
  };
  const sign = (name) => draw(icons[Object.hasOwn(icons, name) ? name : "lens"]);

  // The name of a property with the icon of its kind, for the head of a table and the list of a record.
  function label(node, kind, text) {
    const mark = el("span", "kind", sign(Object.hasOwn(kindIcon, kind) ? kindIcon[kind] : "text"));
    const name = el("span");
    name.textContent = text;
    node.append(mark, name);
  }

  // The forms of the collection's noun after a number: the collection may give them, nouns: [one, few, many] in Russian and
  // [one, many] elsewhere. Without them Russian guesses from a plural title ("Заявки" -> заявка / заявки / заявок), else "запись".
  function nounsFrom(meta) {
    if (Array.isArray(meta?.nouns) && meta.nouns.length === (russian ? 3 : 2)) return meta.nouns.map(String);
    if (!russian) return ["record", "records"];
    const word = String(meta?.title || "").trim();
    if (/^[А-ЯЁа-яё]+$/.test(word)) {
      const stem = word.slice(0, -1);
      if (/[кгх]и$/i.test(word)) return [stem + "а", word, stem.slice(0, -1) + "о" + stem.slice(-1)];
      if (/[чшщж]и$/i.test(word)) return [stem + "а", word, stem];
      if (/[^аеёиоуыэюя]ы$/i.test(word)) return [stem + "а", word, stem];
    }
    return ["запись", "записи", "записей"];
  }
  function plural(n, [one, few, many]) {
    if (!russian) return n === 1 ? one : few;
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }
  const lowerInitial = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  const el = (tag, cls, ...children) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    node.append(...children);
    return node;
  };

  // The icon of a page: a picture that stands in the space (icon: /icons/inbox.svg) or a short sign. False when there is none.
  function drawIcon(node, icon) {
    const src = window.shtuk?.picture?.(icon);
    node.textContent = src || typeof icon !== "string" || icon.length > 4 ? "" : icon;
    if (src) {
      const img = el("img");
      img.alt = "";
      img.src = src;
      img.onerror = () => { img.remove(); };
      node.replaceChildren(img);
    }
    return !!src || !!node.textContent;
  }

  // mount(container, { lensId, onSearch }) -> { update(collectionMeta, collection, count) }
  function mount(container, { lensId, onSearch }) {
    shtuk.ownViews = true;
    const head = el("header", "cv-head");
    const titleRow = el("div", "cv-title");
    const icon = el("span", "cv-icon");
    const title = el("h1");
    titleRow.append(icon, title);
    const bar = el("div", "cv-bar");
    const tabs = el("div", "cv-tabs");
    tabs.setAttribute("role", "tablist");
    const tools = el("div", "cv-tools");
    const count = el("span", "cv-count");
    const search = el("input", "cv-search");
    search.type = "search";
    search.placeholder = words.search;
    search.hidden = true;
    const tool = (name, label) => {
      const b = el("button", "cv-tool", sign(name));
      b.type = "button";
      b.title = label;
      b.setAttribute("aria-label", label);
      return b;
    };
    const searchBtn = tool("search", words.search);
    tools.append(count, tool("filter", words.filter), tool("sort", words.sort), search, searchBtn, tool("settings", words.settings));
    bar.append(tabs, tools);
    head.append(titleRow, bar);
    container.prepend(head);

    searchBtn.onclick = () => {
      search.hidden = !search.hidden;
      if (!search.hidden) search.focus();
      else { search.value = ""; onSearch?.(""); }
    };
    search.oninput = () => onSearch?.(search.value.trim().toLowerCase());
    search.onkeydown = (e) => { if (e.key === "Escape") searchBtn.onclick(); };

    // The views of a collection: the shell puts them in the frame URL (views=id:title|...); standalone, space.info.
    const param = (window.shtuk?.query ?? new URLSearchParams(location.search)).get("views");
    const fromParam = param
      ? Promise.resolve(param.split("|").map((s) => { const i = s.indexOf(":"); return { id: s.slice(0, i), title: s.slice(i + 1) }; }))
      : shtuk.framed ? Promise.resolve([]) : shtuk.call("space.info").then((info) =>
        (info?.lenses || []).filter((l) => l.for === "Collection" && (l.slot || "main") === "main"));
    fromParam.then((list) => {
      if (list.length < 2) return;
      for (const l of list) {
        const b = el("button", "cv-tab" + (l.id === lensId ? " on" : ""), sign(l.id), el("span"));
        b.type = "button";
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", l.id === lensId ? "true" : "false");
        b.lastChild.textContent = l.title || l.id;
        b.onclick = () => { if (l.id !== lensId) shtuk.open(shtuk.path, { lens: l.id }); };
        tabs.append(b);
      }
    }).catch(() => {});

    return {
      update(meta, collection, n) {
        icon.hidden = !drawIcon(icon, collection.icon || meta?.icon);
        title.textContent = collection.title;
        count.textContent = n + " " + lowerInitial(plural(n, nounsFrom(meta ?? collection)));
      },
      get query() { return search.hidden ? "" : search.value.trim().toLowerCase(); },
    };
  }

  // A new record in the collection's folder: a free slug, the title "Без названия" ("Untitled"), extra meta; then open it.
  async function createRecord(collectionPath, extra) {
    const { meta } = await shtuk.call("records.read", { path: collectionPath });
    const items = meta?.items && typeof meta.items === "object" ? meta.items.path : undefined;
    const folder = String(items || meta?.writeTo || collectionPath.replace(/\.md$/, "")).replace(/\/+$/, "");
    const tree = await shtuk.call("tree").catch(() => []);
    const taken = new Set((tree || []).map((p) => p.path));
    const base = words.slug;
    let path = folder + "/" + base + ".md";
    for (let i = 2; taken.has(path); i++) path = folder + "/" + base + "-" + i + ".md";
    const fields = { title: words.untitled };
    if (meta?.itemType) fields.type = meta.itemType;
    Object.assign(fields, extra || {});
    await shtuk.call("records.write", { path, meta: fields, body: "" });
    shtuk.open(path);
    return path;
  }

  function newButton(label) {
    const b = el("button", "cv-new", sign("plus"), el("span"));
    b.type = "button";
    b.lastChild.textContent = label;
    return b;
  }

  // The fields of a collection with the options of its phases and relations filled in, as [name, field] pairs.
  const fieldsOf = async (properties) => Object.entries((await shtuk.fields?.(properties ?? {})) ?? properties ?? {});
  const hues = new Set("default gray brown orange yellow green blue purple pink red teal".split(" "));
  const hueOf = (color) => (hues.has(color) ? color : "default");
  const bare = (path) => String(path).replace(/\.md$/, "");
  const optionOf = (value, field) => field?.options?.find(({ name }) => name === (field.kind === "relation" ? bare(value) : value));
  // A value as text in the language of the page: the label of an option, the title of a related record, a date, an amount.
  function textOf(value, field) {
    if (Array.isArray(value)) return value.map((one) => textOf(one, field)).join(", ");
    const option = optionOf(value, field);
    if (option) return String(option.label ?? option.name);
    if (field?.kind === "relation") return bare(value).split("/").at(-1);
    const written = shtuk.format?.(value, field) ?? window.ShtukValues?.field(value, field, lang);
    return written ?? (value !== null && typeof value === "object" ? JSON.stringify(value) : String(value));
  }

  window.collectionViews = { mount, label, sign, createRecord, newButton, words, drawIcon, fieldsOf, hueOf, optionOf, textOf };
})();
