/* components-kit page.js: the light or dark theme of a page that is not a lens (a report, a mock, a dashboard).
 *
 * Link it in <head> after the CSS, without defer, so the page never flashes in the wrong theme:
 *   <script src="/_kit/page.js"></script>
 * The style itself (desktop, calm ...) is not chosen here: it is the space's setting, and the host serves the active
 * style at /_kit/style.css. The theme uses the lenses' key lx-theme in localStorage, so a theme picked anywhere holds
 * for every page; without a choice it follows the system. A small switch is drawn in the corner; a page that draws its
 * own puts data-kx-switch="off" on <html>, and a page in a frame has none (its host decides).
 */
(function () {
  var root = document.documentElement;
  var labels = /^ru(?:-|$)/i.test(root.lang)
    ? { light: "Светлая", dark: "Тёмная", title: "Переключить светлую или тёмную тему" }
    : { light: "Light", dark: "Dark", title: "Light or dark theme" };
  function get() { try { return localStorage.getItem("lx-theme"); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem("lx-theme", v); } catch (e) {} }
  function apply() {
    var t = get() || (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    root.setAttribute("data-theme", t === "dark" ? "dark" : "light");
    if (btn) btn.textContent = labels[root.getAttribute("data-theme")];
  }
  var btn = null;
  function draw() {
    if (root.getAttribute("data-kx-switch") === "off" || window.self !== window.top) return;
    var box = document.createElement("div"); box.className = "kx-switch floating";
    btn = document.createElement("button");
    btn.type = "button"; btn.title = labels.title; box.appendChild(btn);
    btn.addEventListener("click", function () { set(root.getAttribute("data-theme") === "dark" ? "light" : "dark"); apply(); });
    document.body.appendChild(box); apply();
  }
  apply();
  window.addEventListener("storage", function (e) { if (e.key === "lx-theme") apply(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", draw); else draw();
})();
