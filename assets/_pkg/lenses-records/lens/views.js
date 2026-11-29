// views.js: the collection page header shared by the table and board lenses, laid out as the desktop
// app (engine/gui guide: collections-table, collections-board): a big icon and title, the view tabs
// (pill tabs with icons; a click asks the shell for another lens of the same page), the count and
// the toolbar icons; plus the property kind icons and "+ Новая" (a new record in the writeTo folder).
// Icons are inline SVG on currentColor; colours come from the kit only.
(function () {
  "use strict";
  const svg = (body, size = 16) =>
    `<svg viewBox="0 0 16 16" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const icons = {
    board: svg('<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M6 3v10M10 3v10"/>'),
    table: svg('<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M2 6.5h12M2 10h12M6 6.5V13"/>'),
    lens: svg('<rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/>'),
    filter: svg('<path d="M2.5 4.5h11M4.5 8h7M6.5 11.5h3"/>'),
    sort: svg('<path d="M2.5 4.5h7M2.5 8h5M2.5 11.5h3M12 4v8M10 10l2 2 2-2"/>'),
    search: svg('<circle cx="7" cy="7" r="4.25"/><path d="M10.2 10.2 13.5 13.5"/>'),
    settings: svg('<path d="M2.5 5h6M11.5 5h2M2.5 11h2M7.5 11h6"/><circle cx="10" cy="5" r="1.5"/><circle cx="6" cy="11" r="1.5"/>'),
    plus: svg('<path d="M8 3v10M3 8h10"/>'),
    text: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><text x="1" y="12" font-size="10" font-weight="600" fill="currentColor" font-family="inherit">Aa</text></svg>',
    select: svg('<circle cx="8" cy="8" r="5.5"/><path d="M5.8 7.2 8 9.4l2.2-2.2"/>'),
    multi: svg('<path d="M3 5h10M3 8h10M3 11h6"/>'),
    number: svg('<path d="M6 2.5 5 13.5M11 2.5l-1 11M3 6h10.5M2.5 10H13"/>'),
    date: svg('<rect x="2.5" y="3.5" width="11" height="10" rx="1.5"/><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3"/>'),
    check: svg('<rect x="2.5" y="2.5" width="11" height="11" rx="2"/><path d="m5.3 8.2 1.9 1.9 3.6-3.8"/>'),
    link: svg('<path d="M7 9a2.5 2.5 0 0 0 3.5 0l2-2A2.5 2.5 0 0 0 9 3.5l-.7.7M9 7a2.5 2.5 0 0 0-3.5 0l-2 2A2.5 2.5 0 0 0 7 12.5l.7-.7"/>'),
    person: svg('<circle cx="8" cy="5.5" r="2.5"/><path d="M3 13.5a5 5 0 0 1 10 0"/>'),
    phase: svg('<circle cx="8" cy="8" r="5.5"/><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor"/>'),
  };
  const kindIcon = {
    title: "text", text: "text", string: "text", select: "select", status: "select", phase: "phase",
    multiselect: "multi", multi_select: "multi", tags: "multi", number: "number", money: "number",
    date: "date", datetime: "date", checkbox: "check", bool: "check", boolean: "check", url: "link",
    link: "link", relation: "link", email: "link", phone: "link", person: "person", people: "person",
  };
  function kindSvg(kind) { return icons[kindIcon[kind] || "text"]; }

  // Russian plural of the collection's noun: the collection may give nouns: [one, few, many]; else a guess
  // from its title (a plural noun: "Заявки" -> заявка / заявки / заявок), else "запись".
  function nounsFrom(meta) {
    if (Array.isArray(meta?.nouns) && meta.nouns.length === 3) return meta.nouns.map(String);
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
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }
  const lowerInitial = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  const el = (tag, cls, html) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (html != null) node.innerHTML = html;
    return node;
  };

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
    search.placeholder = "Поиск";
    search.hidden = true;
    const tool = (name, label) => {
      const b = el("button", "cv-tool", icons[name]);
      b.type = "button";
      b.title = label;
      b.setAttribute("aria-label", label);
      return b;
    };
    const searchBtn = tool("search", "Поиск");
    tools.append(count, tool("filter", "Фильтр"), tool("sort", "Сортировка"), search, searchBtn, tool("settings", "Настройки вида"));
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
    const param = new URLSearchParams(location.search).get("views");
    const fromParam = param
      ? Promise.resolve(param.split("|").map((s) => { const i = s.indexOf(":"); return { id: s.slice(0, i), title: s.slice(i + 1) }; }))
      : shtuk.framed ? Promise.resolve([]) : shtuk.call("space.info").then((info) =>
        (info?.lenses || []).filter((l) => l.for === "Collection" && (l.slot || "main") === "main"));
    fromParam.then((list) => {
      if (list.length < 2) return;
      for (const l of list) {
        const b = el("button", "cv-tab" + (l.id === lensId ? " on" : ""), (icons[l.id] || icons.lens) + "<span></span>");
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
        icon.textContent = collection.icon || meta?.icon || "";
        icon.hidden = !icon.textContent;
        title.textContent = collection.title;
        count.textContent = n + " " + lowerInitial(plural(n, nounsFrom(meta ?? { title: collection.title })));
      },
      get query() { return search.hidden ? "" : search.value.trim().toLowerCase(); },
    };
  }

  // A new record in the collection's folder: a free slug, title "Без названия", extra meta; then open it.
  async function createRecord(collectionPath, extra) {
    const { meta } = await shtuk.call("records.read", { path: collectionPath });
    const items = meta?.items && typeof meta.items === "object" ? meta.items.path : undefined;
    const folder = String(items || meta?.writeTo || collectionPath.replace(/\.md$/, "")).replace(/\/+$/, "");
    const tree = await shtuk.call("tree").catch(() => []);
    const taken = new Set((tree || []).map((p) => p.path));
    const base = "novaya-zapis";
    let path = folder + "/" + base + ".md";
    for (let i = 2; taken.has(path); i++) path = folder + "/" + base + "-" + i + ".md";
    const fields = { title: "Без названия" };
    if (meta?.itemType) fields.type = meta.itemType;
    Object.assign(fields, extra || {});
    await shtuk.call("records.write", { path, meta: fields, body: "" });
    shtuk.open(path);
    return path;
  }

  function newButton(label) {
    const b = el("button", "cv-new", icons.plus + "<span></span>");
    b.type = "button";
    b.lastChild.textContent = label;
    return b;
  }

  window.collectionViews = { mount, kindSvg, createRecord, newButton, icons };
})();
