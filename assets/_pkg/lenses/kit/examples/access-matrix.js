/* A custom layout of the lens "Access matrix": rows are agents, columns are accesses.
 * Uses the common elements of the kit: Lens.page, Lens.card, Lens.optionChip, Lens.open, the option colors.
 */
(function () {
  const { h } = Lens;
  Lens.templates.custom = function (cfg) {
    const ui = Lens.page(cfg);
    const agents = Lens.query({ from: "/product/agents", sort: "kind" });
    const access = Lens.query({ from: "/deal/access", sort: "status" });
    const need = new Set();
    for (const a of agents) for (const x of Lens.targets(a.id, "access")) need.add(a.id + "|" + x);
    const used = access.filter((x) => agents.some((a) => need.has(a.id + "|" + x.id)));
    const status = (x) => Lens.option(x.type, "status", Lens.prop(x, "status")) || { text: "no state", color: "gray" };
    const statusColor = (x) => status(x).color;

    const head = h("tr", {}, h("th", { class: "corner" }, "Agent \\ access"),
      ...used.map((x) => h("th", { class: "col" }, h("div", { class: "rot", title: x.title, onclick: () => Lens.open(x.id) },
        h("span", { class: "dot", "--c": Lens.color(statusColor(x)) }), x.title))));
    const rows = agents.map((a) => h("tr", {},
      h("th", { class: "row" }, Lens.card(a.id, { chips: ["kind"], sub: false })),
      ...used.map((x) => {
        const on = need.has(a.id + "|" + x.id);
        return h("td", { class: on ? "on" : "", "--c": Lens.color(statusColor(x)), title: on ? a.title + " → " + x.title : "",
          onclick: on ? () => Lens.open(x.id) : null }, on ? "●" : "");
      })));
    const seen = new Map();
    for (const x of used) { const st = status(x); seen.set(st.text, (seen.get(st.text) || { ...st, n: 0 })); seen.get(st.text).n++; }
    ui.showBar().append(...Lens.stats([["Agents", agents.length], ["Accesses", used.length], ["Marks", need.size]]));
    ui.section("States", h("div", { style: { display: "flex", flexWrap: "wrap", gap: "4px" } },
      [...seen.values()].map((st) => Lens.chip(`${st.text} · ${st.n}`, st.color, "dot"))));
    ui.main.append(h("div", { class: "mx-wrap" }, h("table", { class: "mx" }, h("thead", {}, head), h("tbody", {}, rows))));
  };
})();
