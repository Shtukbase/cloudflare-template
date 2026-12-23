// Keep the active lens painted until the selected lens has a complete frame.
const scriptData = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");

function runLensFrame({ url, id, initial, configs, shared }) {
  const { Lens } = window;
  const pathFor = (key) => "/" + key + ".html";
  const send = (type, data) => parent.postMessage({ deck: true, type, ...data }, "*");
  const prefs = Lens.prefs.lens;
  Lens.prefs.lens = (name) => prefs(id + ":" + name);

  const byPath = new Map(Lens.data.lenses.map((lens) => [lens.path, lens]));
  Lens.data.lenses = Object.keys(configs).map((key) => byPath.get(pathFor(key))).filter(Boolean);
  Lens.data.base = "Shtukbase maps";
  for (const [key, value] of Object.entries(shared)) Lens.prefs.set(key, value);

  const getShared = () => Object.fromEntries(
    ["theme", "skin", "sidebar", "side"].map((name) => ["lx-" + name, Lens.prefs.get("lx-" + name, "")])
      .filter(([, value]) => value),
  );

  function linkTo(link, key) {
    link.href = url.split("#")[0] + "#document=" + encodeURIComponent(key);
    link.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      send("navigate", { key, shared: getShared() });
    });
  }

  const page = Lens.page;
  Lens.page = function (config) {
    const ui = page(config);
    for (const link of ui.sidebar.querySelectorAll(".sidebar-menu-button")) {
      const key = new URL(link.href).pathname.split("/").at(-1).replace(/\.html$/, "");
      if (Object.hasOwn(configs, key)) linkTo(link, key);
      else link.closest("li").remove();
    }
    const group = ui.sidebar.querySelector(".sidebar-group-label");
    if (group) group.textContent = "Documents";
    linkTo(ui.sidebar.querySelector(".sidebar-space"), initial);
    return ui;
  };

  const paint = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  async function settle() {
    await paint();
    const images = [...document.images].filter((image) => {
      const { width, height, top, bottom, left, right } = image.getBoundingClientRect();
      return width && height && top < innerHeight && bottom > 0 && left < innerWidth && right > 0;
    });
    for (const image of images) if (image.loading === "lazy") image.loading = "eager";
    await Promise.all([document.fonts.ready, ...images.map((image) => image.decode().catch(() => {}))]);
    await paint();
  }

  window.addEventListener("message", async (event) => {
    if (event.source !== parent || event.data?.deck !== true || event.data.type !== "prepare" || !Lens.ui) return;
    const command = event.data;
    if (command.shared["lx-theme"]) {
      document.documentElement.dataset.theme = command.shared["lx-theme"];
      Lens.prefs.set("lx-theme", command.shared["lx-theme"]);
    }
    if (command.shared["lx-skin"] && Lens.skin() !== command.shared["lx-skin"]) Lens.setSkin(command.shared["lx-skin"]);
    for (const [key, pane] of [["lx-sidebar", "sidebar"], ["lx-side", "panel"]]) {
      if (!command.shared[key]) continue;
      const open = !["0", "closed", "false"].includes(command.shared[key]);
      if ((Lens.ui.shell.dataset[pane] === "open") !== open) Lens.ui.layout.open(pane, open);
    }
    if (command.record && Lens.rec(command.record) && Lens.current() !== command.record) Lens.open(command.record);
    await settle();
    send("prepared", { ticket: command.ticket, record: Lens.current() });
  });

  Lens.on("select", (record) => send("record", { record }));
  document.addEventListener("DOMContentLoaded", async () => {
    document.querySelector(".lx-missing")?.remove();
    const config = configs[id];
    Lens.run({ ...config, id, path: pathFor(id), type: config.recordType });
    await Lens.liveReady;
    await settle();
    if (Lens.ui) send("ready", {});
  });
}

function runDeck({ initial, configs, frameTemplate, frameCode }) {
  const host = document.querySelector(".lens-document-deck");
  const frames = new Map();
  let active;
  let pending;
  let ticket = 0;
  let shared = {};

  const routeFor = (id, record) => {
    const fields = new URLSearchParams({ document: id });
    if (record) fields.set("record", record);
    return "#" + fields;
  };

  function createFrame(key) {
    const frame = document.createElement("iframe");
    frame.title = configs[key].title;
    frame.inert = true;
    frame.setAttribute("aria-hidden", "true");
    frame.dataset.lensDocument = key;
    const url = location.href;
    const data = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");
    const context = data({ url, id: key, initial, configs, shared });
    const start = "<script>window.LENS_FRAME_URL = " + data(url) + "; window.LENS_MANUAL = true; window.LENS_NO_LIVE = true;</script>";
    const end = "<script>(" + frameCode + ")(" + context + ");</script>";
    frame.srcdoc = frameTemplate.replace("<head>", () => "<head>" + start).replace("</head>", () => end + "</head>");
    host.append(frame);
    const entry = { frame, ready: false };
    frames.set(key, entry);
    return entry;
  }

  function prepare(entry) {
    entry.frame.contentWindow.postMessage({
      deck: true, type: "prepare", ticket: pending.ticket, shared, record: pending.record,
    }, "*");
  }

  function select(key, record, push) {
    if (!Object.hasOwn(configs, key)) return;
    pending = { key, record, push, ticket: ++ticket };
    const entry = frames.get(key) || createFrame(key);
    if (entry.ready) prepare(entry);
  }

  window.addEventListener("message", (event) => {
    const source = [...frames].find(([, entry]) => entry.frame.contentWindow === event.source);
    if (!source || event.data?.deck !== true) return;
    const [key, entry] = source;
    const { type } = event.data;
    if (type === "navigate" && key === active) {
      shared = event.data.shared;
      select(event.data.key, null, event.data.key !== active);
    } else if (type === "ready") {
      entry.ready = true;
      if (key === pending.key) prepare(entry);
    } else if (type === "prepared" && key === pending.key && event.data.ticket === pending.ticket) {
      const previous = frames.get(active)?.frame;
      entry.frame.dataset.active = "true";
      entry.frame.inert = false;
      entry.frame.removeAttribute("aria-hidden");
      if (previous && previous !== entry.frame) {
        delete previous.dataset.active;
        previous.inert = true;
        previous.setAttribute("aria-hidden", "true");
      }
      active = key;
      document.title = configs[key].title;
      if (pending.push) {
        history.pushState(null, "", routeFor(key, event.data.record));
        pending.push = false;
        entry.frame.focus();
      }
    } else if (type === "record" && key === active && key === pending.key) {
      history.replaceState(null, "", routeFor(key, event.data.record));
    }
  });

  const restore = () => {
    const hash = location.hash.slice(1);
    const fields = new URLSearchParams(hash);
    const key = fields.get("document") || new URLSearchParams(location.search).get("document");
    select(Object.hasOwn(configs, key) ? key : initial, fields.get("record") || (hash.startsWith("/") ? hash : null), false);
  };
  window.addEventListener("popstate", restore);
  restore();
}

/** Build one offline host with a left document list and a prepared frame per visited lens. */
export function documentDeck({ initial, configs, frameTemplate }) {
  const data = scriptData({ initial, configs, frameTemplate, frameCode: runLensFrame.toString() });
  return [
    "<!doctype html>",
    '<html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>Lens documents</title>",
    "<style>",
    ":root { color-scheme: light dark; }",
    "body { margin: 0; }",
    ".lens-document-deck, .lens-document-deck iframe { position: fixed; inset: 0; width: 100%; height: 100%; }",
    ".lens-document-deck iframe { border: 0; opacity: 0; pointer-events: none; }",
    ".lens-document-deck iframe[data-active] { opacity: 1; pointer-events: auto; }",
    "</style></head><body>",
    '<main class="lens-document-deck" aria-label="Lens documents"></main>',
    "<script>(" + runDeck.toString().replaceAll("</script", "<\\/script") + ")(" + data + ");</script>",
    "</body></html>",
  ].join("\n");
}
