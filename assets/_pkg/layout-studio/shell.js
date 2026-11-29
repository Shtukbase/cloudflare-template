// layout-studio shell: tabs, a split main area and a resizable right panel. Lenses are the same as
// in layout-basic (they link /_pkg/layout-basic/lens.js). All view state lives in the URL; frames of
// open tabs stay alive, closed ones go to an LRU. See README.md.
import { groupSidebar } from './sidebar.js';

(function () {
  'use strict';
  var T0 = performance.now();
  var READY_TIMEOUT = 800;
  var KEEP_SPARE = 8;          // hidden frames not used by any open tab
  var POLL_MS = 5000;
  var PANEL_W = { rest: 320, least: 240, most: 560 };
  var MIN_DOC = 480;
  var base = location.pathname.includes('/_pkg/')
    ? location.pathname.split('/_pkg/')[0] + '/' : new URL('.', location.href).pathname;
  var lastKey = base === '/' ? 'studio.last' : 'studio.last:' + base;
  var groupKey = 'studio.sidebarGroups:' + base;

  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;
  var app = $('app'), side = $('side'), stage = $('stage'), pstage = $('pstage'), tabsEl = $('tabs');
  var timings = window.__shellTimings = { firstOpen: null, switches: [] };

  var info = { name: '', lenses: [], contributions: null };
  var tree = [], byPath = new Map(), treeSig = '';
  var settings = { tabs: true, panel: true, sidebarWidth: 'normal' };
  var settingDefs = [];
  // state: everything that the URL carries.
  var state = { tabs: [], active: 0, split: null, focus: 'L', ptab: '' };
  var frames = new Map();       // key -> frame record
  var current = { L: null, R: null, P: null };
  var slotTok = { L: 0, R: 0, P: 0 };
  var toggledGroups = new Set();
  try {
    var savedGroups = JSON.parse(localStorage.getItem(groupKey));
    if (Array.isArray(savedGroups)) toggledGroups = new Set(savedGroups);
  } catch (e) {}
  var seq = 0;

  // ---------------------------------------------------------------- api
  function api(action, params) {
    return fetch(base + '_api', {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.assign({ do: action }, params || {}))
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.error != null) throw new Error(d.error);
      return d ? d.result : undefined;
    });
  }

  // ---------------------------------------------------------------- settings
  // Defaults come from package.md `settings:`; values from localStorage `studio.<key>`.
  function parseSettings(md) {
    var out = [], m = /\nsettings:\n((?:\s+- .*\n)+)/.exec(md);
    if (!m) return out;
    m[1].split('\n').forEach(function (line) {
      var b = /- \{(.*)\}\s*$/.exec(line);
      if (!b) return;
      var d = {}, re = /(\w+):\s*("[^"]*"|\[[^\]]*\]|[^,]+)/g, x;
      while ((x = re.exec(b[1]))) {
        var v = x[2].trim();
        if (v[0] === '"') v = v.slice(1, -1);
        else if (v[0] === '[') v = v.slice(1, -1).split(',').map(function (s) { return s.trim(); });
        else if (v === 'true' || v === 'false') v = v === 'true';
        d[x[1]] = v;
      }
      if (d.key) out.push(d);
    });
    return out;
  }
  function loadSettings(defs) {
    settingDefs = defs;
    defs.forEach(function (d) {
      var v = null;
      try { v = localStorage.getItem('studio.' + d.key); } catch (e) {}
      if (v == null) settings[d.key] = d['default'];
      else settings[d.key] = d.kind === 'bool' ? v === 'true' : v;
    });
  }
  function setSetting(key, value) {
    settings[key] = value;
    try { localStorage.setItem('studio.' + key, String(value)); } catch (e) {}
    if (key === 'tabs' && !value && state.tabs.length > 1) {
      state.tabs = [state.tabs[state.active]]; state.active = 0; commit(false);
    }
    applySettings();
    render();
  }
  function applySettings() {
    app.classList.toggle('no-tabs', !settings.tabs);
    root.setAttribute('data-side', settings.sidebarWidth);
    renderSettings();
  }
  function renderSettings() {
    var pop = $('settings');
    pop.textContent = '';
    settingDefs.forEach(function (d) {
      if (d.key === 'panel' && !panelLenses().length) return;
      var row = document.createElement('label');
      row.className = 'st-set';
      var t = document.createElement('span');
      t.textContent = d.label || d.key;
      var input;
      if (d.kind === 'bool') {
        input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = !!settings[d.key];
        input.onchange = function () { setSetting(d.key, input.checked); };
        row.appendChild(input); row.appendChild(t);
      } else {
        input = document.createElement('select');
        (d.options || []).forEach(function (o) {
          var op = document.createElement('option');
          op.value = o; op.textContent = o; input.appendChild(op);
        });
        input.value = settings[d.key];
        input.onchange = function () { setSetting(d.key, input.value); };
        row.appendChild(t); row.appendChild(input);
        row.classList.add('sel');
      }
      pop.appendChild(row);
    });
  }
  $('settings-btn').addEventListener('click', function (e) {
    e.stopPropagation();
    var pop = $('settings'), open = pop.hidden;
    pop.hidden = !open;
    this.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', function (e) {
    var pop = $('settings');
    if (!pop.hidden && !pop.contains(e.target)) { pop.hidden = true; $('settings-btn').setAttribute('aria-expanded', 'false'); }
  });
  $('panel-btn').addEventListener('click', function () { setSetting('panel', !settings.panel); });

  // ---------------------------------------------------------------- theme
  function skin() { return root.getAttribute('data-skin') || 'desktop'; }
  function theme() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  // Top bar, as the desktop: sidebar toggle (kept), back and forward through the browser history.
  $('side-btn').addEventListener('click', function () {
    var root = document.documentElement, hide = !root.hasAttribute('data-side-hidden');
    if (hide) root.setAttribute('data-side-hidden', ''); else root.removeAttribute('data-side-hidden');
    try { localStorage.setItem('shtuk.sideHidden', hide ? '1' : '0'); } catch (e) {}
  });
  $('back-btn').addEventListener('click', function () { history.back(); });
  $('fwd-btn').addEventListener('click', function () { history.forward(); });
  $('theme').addEventListener('click', function () {
    var next = theme() === 'dark' ? 'light' : 'dark';
    if (next === 'dark') root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
    try { localStorage.setItem('lx-theme', next); } catch (e) {}
    postAll({ type: 'theme', skin: skin(), theme: next });
  });

  // ---------------------------------------------------------------- lenses
  function mainLenses() { return (info.lenses || []).filter(function (l) { return (l.slot || 'main') === 'main'; }); }
  function panelLenses() {
    var c = info.contributions;
    if (Array.isArray(c)) {
      return c.filter(function (x) { return x.slot === 'panel'; }).map(function (x) {
        return { id: x.lens || x.id, package: x.package, file: x.file, title: x.title, slot: 'panel' };
      });
    }
    return (info.lenses || []).filter(function (l) { return l.slot === 'panel'; });
  }
  function kindOf(page) { return page && page.type === 'Collection' ? 'Collection' : 'Record'; }
  function lensesFor(path) {
    var page = byPath.get(path), kind = kindOf(page);
    return mainLenses().filter(function (l) { return l.for === kind; });
  }
  function pickLens(view) {
    var list = lensesFor(view.path);
    return list.find(function (l) { return l.id === view.lens; }) || list[0] || null;
  }
  function lensSrc(lens, path) {
    return base + '_pkg/' + lens.package + '/' + lens.file.split('/').map(encodeURIComponent).join('/') +
      '?path=' + encodeURIComponent(path) + '&skin=' + skin() + '&theme=' + theme() + viewsParam(lens, path);
  }
  // The views of a collection (its lenses) go in the frame URL, so a lens drawing its own switch needs no call.
  function viewsParam(lens, path) {
    if ((lens.slot || 'main') !== 'main') return '';
    var list = lensesFor(path);
    if (list.length < 2) return '';
    return '&views=' + encodeURIComponent(list.map(function (l) { return l.id + ':' + (l.title || l.id); }).join('|'));
  }

  // ---------------------------------------------------------------- frames
  // A frame record: {key, base, el, ready, waiters, used, slot, lens, path, t0}.
  // `base` is what it shows ('L|lens|path' kind of identity without the copy number); two slots
  // showing the same view get two frames.
  function frameBase(lens, path) { return lens.package + '/' + lens.id + '|' + path; }
  function ensureFrame(lens, path, slot) {
    var base = slot === 'P' ? 'panel|' + lens.package + '/' + lens.id : frameBase(lens, path);
    var free = null;
    frames.forEach(function (f) {
      if (f.base !== base) return;
      if (f.slot === slot || slot == null) free = f;   // a preload (slot null) takes any copy
      else if (!f.slot && !free) free = f;
    });
    if (free) { free.used = performance.now(); return free; }
    var el = document.createElement('iframe');
    el.className = 'st-frame';
    // The bundled record renderer supplies safe external links that open as normal tabs.
    el.setAttribute('sandbox', lens.package === 'lenses-records' && lens.file === 'lens/record.html'
      ? 'allow-scripts allow-popups allow-popups-to-escape-sandbox' : 'allow-scripts');
    el.setAttribute('title', lens.title || lens.id);
    el.setAttribute('aria-hidden', 'true');
    el.tabIndex = -1;
    var f = { key: base + '#' + (++seq), base: base, el: el, ready: false, waiters: [], used: performance.now(),
      slot: null, lens: lens, path: path, t0: performance.now() };
    el.src = lensSrc(lens, path);
    (slot === 'P' ? pstage : stage).appendChild(el);
    frames.set(f.key, f);
    return f;
  }
  function markReady(f) {
    if (f.ready) return;
    f.ready = true;
    var w = f.waiters; f.waiters = [];
    w.forEach(function (fn) { fn(); });
  }
  function onReady(f, fn) {
    if (f.ready) { fn(); return; }
    f.waiters.push(fn);
    if (f.waiters.length === 1) setTimeout(function () { markReady(f); }, READY_TIMEOUT);
  }
  function frameBySource(src) {
    var hit = null;
    frames.forEach(function (f) { if (f.el.contentWindow === src) hit = f; });
    return hit;
  }
  function pinnedBases() {
    var s = new Set();
    state.tabs.concat(state.split ? [state.split] : []).forEach(function (v) {
      var l = pickLens(v);
      if (l) s.add(frameBase(l, v.path));
    });
    return s;
  }
  function evict() {
    var pinned = pinnedBases(), spare = [];
    frames.forEach(function (f) {
      if (f.slot || current.L === f || current.R === f || current.P === f) return;
      if (pinned.has(f.base)) return;
      spare.push(f);
    });
    spare.sort(function (a, b) { return a.used - b.used; });
    while (spare.length > KEEP_SPARE) {
      var f = spare.shift();
      f.el.remove();
      frames.delete(f.key);
    }
  }
  // Show frame f in slot (L, R or P). The old frame stays on screen until the new one has drawn.
  function show(slot, f, meta) {
    var tok = ++slotTok[slot];
    var prev = current[slot];
    if (prev === f) return;
    f.slot = slot;
    var t = performance.now(), cached = f.ready;
    onReady(f, function () {
      if (tok !== slotTok[slot]) { if (current[slot] !== f && f.slot === slot) f.slot = null; return; }
      if (prev) { prev.el.classList.remove('on', 'L', 'R'); prev.el.setAttribute('aria-hidden', 'true'); if (prev.slot === slot) prev.slot = null; }
      f.el.classList.remove('L', 'R');
      f.el.classList.add('on');
      if (slot !== 'P') f.el.classList.add(slot);
      f.el.removeAttribute('aria-hidden');
      current[slot] = f;
      f.used = performance.now();
      var ms = Math.round((performance.now() - t) * 10) / 10;
      if (slot !== 'P') {
        if (timings.firstOpen == null) {
          timings.firstOpen = Math.round(performance.now() - T0);
          timings.navigationStart = Math.round(performance.now());
        }
        timings.switches.push({ slot: slot, path: f.path, lens: f.lens.id, ms: ms, cached: cached });
        if (window.console && console.debug) console.debug('[studio] ' + slot + ' ' + f.lens.id + ' ' + f.path + ' ' + ms + 'ms' + (cached ? ' cached' : ''));
      }
      if (slot === 'P') postFocus();
      evict();
    });
  }
  function clearSlot(slot) {
    slotTok[slot]++;
    var f = current[slot];
    if (f) { f.el.classList.remove('on', 'L', 'R'); f.el.setAttribute('aria-hidden', 'true'); f.slot = null; current[slot] = null; }
    frames.forEach(function (x) { if (x.slot === slot) x.slot = null; });
  }
  function postAll(msg) { frames.forEach(function (f) { try { f.el.contentWindow.postMessage(msg, '*'); } catch (e) {} }); }

  // ---------------------------------------------------------------- messages from lenses
  window.addEventListener('message', function (event) {
    var f = frameBySource(event.source);
    if (!f) return;
    var msg = event.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'ready') { noteOwnViews(f, msg.ownViews); markReady(f); return; }
    var from = f.slot === 'R' ? 'R' : f.slot === 'L' ? 'L' : null;
    if (msg.type === 'open' && typeof msg.path === 'string') {
      if (from && from !== state.focus) state.focus = from;
      var fv = focusedView();
      if (typeof msg.lens === 'string' && msg.lens && fv && fv.path === msg.path) { setLens(msg.lens); return; }
      open(msg.path, msg.mode === 'tab' || msg.mode === 'split' ? msg.mode : 'here');
    } else if (msg.type === 'call') {
      var src = event.source;
      api(msg.action, msg.params).then(function (result) {
        src.postMessage({ type: 'reply', id: msg.id, result: result }, '*');
        if (msg.action === 'records.write') afterWrite(msg.params && msg.params.path);
        if (msg.action === 'packages.install' || msg.action === 'project.create') afterInstall();
      }, function (err) {
        src.postMessage({ type: 'reply', id: msg.id, error: String(err && err.message || err) }, '*');
      });
    } else if (msg.type === 'changed' && msg.what === 'packages') {
      afterInstall();
    } else if (msg.type === 'storage' && typeof msg.key === 'string') {
      // Lens storage (lens.js shtuk.storage): sandboxed frames have none, the shell keeps it.
      var k = 'shtuk.lens.' + (f.lens && f.lens.package) + '.' + msg.key, r = null;
      try {
        if ('value' in msg) localStorage.setItem(k, JSON.stringify(msg.value));
        else { var s = localStorage.getItem(k); r = s == null ? null : JSON.parse(s); }
      } catch (e) { /* blocked or full */ }
      event.source.postMessage({ type: 'reply', id: msg.id, result: r }, '*');
    }
  });
  function afterWrite(path) { postAll({ type: 'changed', path: path }); refreshTree(); }
  // An install brings new lenses: read space.info again and redraw only what lists lenses.
  // Open frames stay; the tree is refreshed in place.
  var infoSig = '';
  function afterInstall() {
    refreshTree();
    return api('space.info').then(function (next) {
      var sig = JSON.stringify(next);
      if (!next || sig === infoSig) return;
      infoSig = sig;
      if (!state.ptab && current.P && current.P.lens) state.ptab = current.P.lens.id;
      info = next;
      renderSettings();
      render();
      postAll({ type: 'changed', what: 'packages' });
    }).catch(function () {});
  }

  // ---------------------------------------------------------------- URL state
  // ?t=<lens>:<path> (one per tab, lens may be empty) &a=<active index> &s=<lens>:<path> (split)
  // &f=R (focus right) &p=<panel lens id>. ?path=&lens= (layout-basic links) are accepted.
  function enc(v) { return (v.lens || '') + ':' + v.path; }
  function dec(s) { var i = s.indexOf(':'); return i < 0 ? { lens: '', path: s } : { lens: s.slice(0, i), path: s.slice(i + 1) }; }
  function readUrl(search) {
    var q = new URLSearchParams(search);
    var s = { tabs: q.getAll('t').map(dec).filter(function (v) { return v.path; }), active: +(q.get('a') || 0),
      split: q.get('s') ? dec(q.get('s')) : null, focus: q.get('f') === 'R' ? 'R' : 'L', ptab: q.get('p') || '' };
    if (!s.tabs.length && q.get('path')) s.tabs = [{ path: q.get('path'), lens: q.get('lens') || '' }];
    if (!(s.active >= 0 && s.active < s.tabs.length)) s.active = 0;
    if (!s.split) s.focus = 'L';
    return s;
  }
  function writeUrl() {
    var q = new URLSearchParams();
    state.tabs.forEach(function (v) { q.append('t', enc(v)); });
    if (state.active) q.set('a', String(state.active));
    if (state.split) q.set('s', enc(state.split));
    if (state.split && state.focus === 'R') q.set('f', 'R');
    if (state.ptab) q.set('p', state.ptab);
    var s = q.toString();
    return base + (s ? '?' + s.replace(/%2F/g, '/').replace(/%3A/g, ':') : '');
  }
  function commit(push) {
    var url = writeUrl();
    if (url !== location.pathname + location.search) {
      if (push) history.pushState(null, '', url); else history.replaceState(null, '', url);
    }
    try { localStorage.setItem(lastKey, url.slice(base.length)); } catch (e) {}
  }
  window.addEventListener('popstate', function () { state = readUrl(location.search); render(); });

  // ---------------------------------------------------------------- navigation
  function focusedView() { return state.focus === 'R' && state.split ? state.split : state.tabs[state.active] || null; }
  // mode: 'here' (the focused side's current tab), 'tab' (new tab), 'split' (the right side).
  function open(path, mode) {
    var i = state.tabs.findIndex(function (v) { return v.path === path; });
    if (mode === 'split') {
      state.split = { path: path, lens: '' }; state.focus = 'R';
    } else if (state.split && state.split.path === path && mode !== 'tab') {
      state.focus = 'R';
    } else if (i >= 0 && (settings.tabs || i === state.active)) {
      state.active = i; state.focus = 'L';
    } else if (mode === 'here' && state.split && state.focus === 'R') {
      state.split = { path: path, lens: '' };
    } else if (mode === 'tab' && settings.tabs || !state.tabs.length) {
      state.tabs.push({ path: path, lens: '' }); state.active = state.tabs.length - 1; state.focus = 'L';
    } else {
      state.tabs[state.active] = { path: path, lens: '' }; state.focus = 'L';
    }
    commit(true);
    render();
  }
  function closeTab(i) {
    state.tabs.splice(i, 1);
    if (state.active > i || state.active >= state.tabs.length) state.active = Math.max(0, state.active - 1);
    commit(true);
    render();
  }
  function setLens(id) {
    var v = focusedView();
    if (!v || v.lens === id) return;
    v.lens = id;
    commit(true);
    render();
  }
  function setFocus(slot) {
    if (slot === state.focus || (slot === 'R' && !state.split)) return;
    state.focus = slot;
    commit(false);
    renderChrome();
    postFocus();
  }
  $('split').addEventListener('click', function () {
    if (state.split) { state.split = null; state.focus = 'L'; }
    else { var v = state.tabs[state.active]; if (!v) return; state.split = { path: v.path, lens: v.lens }; state.focus = 'R'; }
    commit(true);
    render();
  });

  // ---------------------------------------------------------------- render
  function viewFrame(v, slot) {
    var lens = pickLens(v);
    if (!lens) return null;
    return ensureFrame(lens, v.path, slot);
  }
  function render() {
    var main = $('main');
    main.classList.toggle('split', !!state.split);
    var L = state.tabs[state.active];
    var fl = L && viewFrame(L, 'L');
    if (fl) show('L', fl); else clearSlot('L');
    var fr = state.split && viewFrame(state.split, 'R');
    if (fr) show('R', fr); else clearSlot('R');
    var empty = $('empty');
    empty.textContent = !L ? 'Откройте страницу в дереве слева' : !fl && byPath.size ? 'Нет линзы для этой страницы' : '';
    renderPanel();
    renderChrome();
  }
  function renderChrome() {
    $('main').classList.toggle('focus-r', state.focus === 'R' && !!state.split);
    $('split').classList.toggle('on', !!state.split);
    renderTabs();
    renderSplitHead();
    renderCrumbs();
    renderLensTabs();
    markActive();
    var v = focusedView(), p = v && byPath.get(v.path);
    document.title = (p ? p.title + ' · ' : '') + (info.name || 'Shtukbase');
  }
  function pageTitle(path) { var p = byPath.get(path); return p ? p.title : path.split('/').pop().replace(/\.md$/, ''); }
  function pageIcon(path) { var p = byPath.get(path); return p && p.icon || ''; }
  function renderTabs() {
    var sig = state.tabs.map(enc).join('\n') + '|' + state.active + '|' + state.focus + '|' + byPath.size;
    if (tabsEl.dataset.sig === sig) return;
    tabsEl.dataset.sig = sig;
    tabsEl.textContent = '';
    state.tabs.forEach(function (v, i) {
      var b = document.createElement('div');
      b.className = 'st-tab' + (i === state.active ? ' on' : '');
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(i === state.active));
      b.title = v.path;
      var ic = document.createElement('span'); ic.className = 'ic'; ic.textContent = pageIcon(v.path);
      var t = document.createElement('span'); t.className = 't'; t.textContent = pageTitle(v.path);
      var x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.title = 'Закрыть'; x.setAttribute('aria-label', 'Закрыть вкладку');
      x.addEventListener('click', function (e) { e.stopPropagation(); closeTab(i); });
      b.appendChild(ic); b.appendChild(t); b.appendChild(x);
      b.addEventListener('mousedown', function (e) { if (e.button === 1) e.preventDefault(); });
      b.addEventListener('auxclick', function (e) { if (e.button === 1) { e.preventDefault(); closeTab(i); } });
      b.addEventListener('click', function () {
        if (state.active === i && state.focus === 'L') return;
        state.active = i; state.focus = 'L';
        commit(true); render();
      });
      tabsEl.appendChild(b);
    });
  }
  function renderSplitHead() {
    var h = $('splithead');
    h.textContent = '';
    if (!state.split) return;
    var t = document.createElement('span'); t.className = 'st-tab on r';
    t.innerHTML = '<span class="ic"></span><span class="t"></span>';
    t.firstChild.textContent = pageIcon(state.split.path);
    t.children[1].textContent = pageTitle(state.split.path);
    var x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.title = 'Закрыть половину';
    x.addEventListener('click', function (e) { e.stopPropagation(); state.split = null; state.focus = 'L'; commit(true); render(); });
    t.appendChild(x);
    t.addEventListener('click', function () { setFocus('R'); });
    h.appendChild(t);
  }
  function renderCrumbs() {
    var c = $('crumbs');
    while (c.children.length > 1) c.removeChild(c.lastChild);
    var v = focusedView();
    if (!v) return;
    var sep = document.createElement('span'); sep.className = 'sep'; sep.textContent = '/';
    var cur = document.createElement('span'); cur.className = 'lx-crumb cur';
    cur.innerHTML = '<span class="pic"></span><span class="t"></span>';
    cur.firstChild.textContent = pageIcon(v.path);
    cur.lastChild.textContent = pageTitle(v.path);
    c.appendChild(sep); c.appendChild(cur);
  }
  // Lenses that draw their own view switch (shtuk.ownViews): remembered so the bar hides its tabs at once.
  var ownViews = (function () { try { return new Set(JSON.parse(localStorage.getItem('shtuk.ownViews') || '[]')); } catch (e) { return new Set(); } })();
  function noteOwnViews(f, own) {
    var id = f.lens && f.lens.package + '/' + f.lens.id;
    if (!id || ownViews.has(id) === !!own) return;
    if (own) ownViews.add(id); else ownViews.delete(id);
    try { localStorage.setItem('shtuk.ownViews', JSON.stringify(Array.from(ownViews))); } catch (e) {}
    renderLensTabs();
  }
  function renderLensTabs() {
    var el = $('lenses'), v = focusedView();
    el.textContent = '';
    if (!v) return;
    var list = lensesFor(v.path), cur = pickLens(v);
    if (list.length < 2 || (cur && ownViews.has(cur.package + '/' + cur.id))) return;
    list.forEach(function (l) {
      var b = document.createElement('button');
      b.className = 'st-ltab' + (cur && l.id === cur.id ? ' on' : '');
      b.setAttribute('role', 'tab');
      b.textContent = l.title || l.id;
      b.addEventListener('click', function () { setLens(l.id); });
      b.addEventListener('mouseenter', function () { ensureFrame(l, v.path, null); });
      el.appendChild(b);
    });
  }

  // ---------------------------------------------------------------- right panel
  function renderPanel() {
    var list = panelLenses();
    var button = $('panel-btn');
    var open = list.length > 0 && settings.panel;
    button.hidden = !list.length;
    button.classList.toggle('on', open);
    button.setAttribute('aria-expanded', String(open));
    app.classList.toggle('no-panel', !open);
    if (!open) { clearSlot('P'); return; }
    var ptabs = $('ptabs');
    var cur = list.find(function (l) { return l.id === state.ptab; }) || list[0];
    ptabs.textContent = '';
    list.forEach(function (l) {
      var b = document.createElement('button');
      b.className = 'st-ptab' + (l === cur ? ' on' : '');
      b.setAttribute('role', 'tab');
      b.textContent = l.title || l.id;
      b.addEventListener('click', function () { if (state.ptab === l.id) return; state.ptab = l.id; commit(true); renderPanel(); });
      ptabs.appendChild(b);
    });
    var v = focusedView();
    show('P', ensureFrame(cur, v ? v.path : '/', 'P'));
    postFocus();
  }
  var lastFocusSent = null;
  function postFocus() {
    var f = current.P, v = focusedView();
    if (!f || !f.ready) return;
    var path = v ? v.path : null;
    if (f.focusPath === path) return;
    f.focusPath = path;
    try { f.el.contentWindow.postMessage({ type: 'focus', path: path }, '*'); } catch (e) {}
    lastFocusSent = path;
  }
  // Resize: a thin edge with a wider reach; drag, arrows, double-click resets.
  (function () {
    var h = $('handle'), startX = 0, startW = 0;
    function width() { return parseInt(getComputedStyle(root).getPropertyValue('--st-panel-w'), 10) || PANEL_W.rest; }
    function clamp(w) {
      var room = window.innerWidth - side.offsetWidth - MIN_DOC;
      return Math.round(Math.max(PANEL_W.least, Math.min(PANEL_W.most, Math.min(room, w))));
    }
    function set(w, save) {
      w = clamp(w);
      root.style.setProperty('--st-panel-w', w + 'px');
      h.setAttribute('aria-valuenow', String(w));
      if (save) try { localStorage.setItem('studio.panelWidth', String(w)); } catch (e) {}
    }
    h.setAttribute('aria-valuemin', String(PANEL_W.least));
    h.setAttribute('aria-valuemax', String(PANEL_W.most));
    h.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      startX = e.clientX; startW = width();
      h.setPointerCapture(e.pointerId);
      app.classList.add('resizing');
      e.preventDefault();
    });
    h.addEventListener('pointermove', function (e) {
      if (!app.classList.contains('resizing')) return;
      set(startW - (e.clientX - startX), false);
    });
    function end(e) {
      if (!app.classList.contains('resizing')) return;
      app.classList.remove('resizing');
      set(width(), true);
    }
    h.addEventListener('pointerup', end);
    h.addEventListener('pointercancel', end);
    h.addEventListener('dblclick', function () { set(PANEL_W.rest, true); });
    h.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') set(width() + 16, true);
      else if (e.key === 'ArrowRight') set(width() - 16, true);
      else if (e.key === 'Home') set(PANEL_W.rest, true);
      else return;
      e.preventDefault();
    });
  })();

  // Which side has focus: a click inside a frame moves focus to it; the shell sees activeElement.
  function checkFocus() {
    var a = document.activeElement;
    if (!a || a.tagName !== 'IFRAME' || !state.split) return;
    if (current.R && a === current.R.el) setFocus('R');
    else if (current.L && a === current.L.el) setFocus('L');
  }
  window.addEventListener('blur', function () { setTimeout(checkFocus, 0); });
  setInterval(function () { if (state.split && !document.hidden) checkFocus(); }, 300);

  // ---------------------------------------------------------------- sidebar
  function setTree(list) {
    tree = list;
    byPath = new Map(list.map(function (p) { return [p.path, p]; }));
  }
  function sideLabel(row, node) {
    var ic = document.createElement('span');
    ic.className = 'ic';
    ic.textContent = node.page && node.page.icon || '';
    ic.setAttribute('aria-hidden', 'true');
    var t = document.createElement('span');
    t.className = 't';
    t.textContent = node.title;
    row.appendChild(ic);
    row.appendChild(t);
  }
  function sideLink(node) {
    var a = document.createElement('a');
    a.className = 'st-row';
    a.href = base + '?t=' + encodeURIComponent(':' + node.page.path);
    a.dataset.path = node.page.path;
    sideLabel(a, node);
    return a;
  }
  function renderSide() {
    side.textContent = '';
    var locale = root.lang || 'ru';
    var russian = locale.toLowerCase().startsWith('ru');
    var sec = document.createElement('div');
    sec.className = 'st-sec';
    sec.textContent = russian ? 'Страницы' : 'Pages';
    side.appendChild(sec);

    function appendNode(parent, node, depth) {
      var inset = (6 + depth * 24) + 'px';
      if (!node.children.length) {
        var link = sideLink(node);
        link.style.paddingLeft = (28 + depth * 24) + 'px';
        parent.appendChild(link);
        return;
      }
      var branch = document.createElement('div');
      branch.className = 'st-branch';
      branch.style.paddingLeft = inset;
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'lx-btn st-fold' + (node.page ? ' icon' : ' st-row');
      var car = document.createElement('span');
      car.className = 'car';
      car.textContent = '▸';
      car.setAttribute('aria-hidden', 'true');
      button.appendChild(car);
      if (node.page) button.setAttribute('aria-label', node.title);
      else sideLabel(button, node);
      branch.appendChild(button);
      if (node.page) branch.appendChild(sideLink(node));
      parent.appendChild(branch);

      var children = document.createElement('div');
      var collapsed = !!node.collapsed !== toggledGroups.has(node.key);
      function showChildren() {
        children.hidden = collapsed;
        button.setAttribute('aria-expanded', String(!collapsed));
        if (!collapsed && !children.firstChild) {
          node.children.forEach(function (child) { appendNode(children, child, depth + 1); });
        }
      }
      button.addEventListener('click', function () {
        collapsed = !collapsed;
        if (collapsed === !!node.collapsed) toggledGroups.delete(node.key);
        else toggledGroups.add(node.key);
        try { localStorage.setItem(groupKey, JSON.stringify(Array.from(toggledGroups))); } catch (e) {}
        showChildren();
        markActive();
      });
      showChildren();
      parent.appendChild(children);
    }
    groupSidebar(tree, locale).forEach(function (node) { appendNode(side, node, 0); });
    markActive();
  }
  function markActive() {
    var paths = new Set(state.tabs.map(function (v) { return v.path; }));
    var v = focusedView();
    side.querySelectorAll('.st-row[data-path]').forEach(function (el) {
      el.classList.toggle('on', !!v && el.dataset.path === v.path);
      el.classList.toggle('open', paths.has(el.dataset.path));
    });
  }
  side.addEventListener('click', function (e) {
    var a = e.target.closest('.st-row[data-path]');
    if (!a) return;
    e.preventDefault();
    open(a.dataset.path, e.altKey ? 'split' : (e.metaKey || e.ctrlKey) ? 'tab' : 'here');
  });
  side.addEventListener('auxclick', function (e) {
    var a = e.target.closest('.st-row[data-path]');
    if (!a || e.button !== 1) return;
    e.preventDefault();
    open(a.dataset.path, 'tab');
  });
  var hoverTimer = 0;
  side.addEventListener('mouseover', function (e) {
    var a = e.target.closest('.st-row[data-path]');
    clearTimeout(hoverTimer);
    if (!a) return;
    hoverTimer = setTimeout(function () {
      var v = { path: a.dataset.path, lens: '' }, l = pickLens(v);
      if (l) ensureFrame(l, v.path, null);
    }, 60);
  });

  // The tree is polled only while the page and the sidebar are visible.
  var refreshing = null;
  function refreshTree() {
    if (refreshing) return refreshing;
    refreshing = api('tree').then(function (list) {
      var sig = JSON.stringify(list);
      if (sig !== treeSig) { treeSig = sig; setTree(list); renderSide(); renderChrome(); }
    }).catch(function () {}).then(function () { refreshing = null; });
    return refreshing;
  }
  setInterval(function () { if (!document.hidden && side.offsetWidth > 0) refreshTree(); }, POLL_MS);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshTree(); });

  // ---------------------------------------------------------------- boot
  function defaultPath() {
    var home = byPath.get('/index.md') || tree.find(function (p) { return /\/(index|home|README)\.md$/i.test(p.path); }) || tree[0];
    return home ? home.path : null;
  }
  Promise.all([
    api('space.info'),
    api('tree'),
    fetch(base + '_pkg/layout-studio/package.md').then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; })
  ]).then(function (res) {
    info = res[0] || info;
    infoSig = JSON.stringify(res[0]);
    treeSig = JSON.stringify(res[1] || []);
    setTree(res[1] || []);
    loadSettings(parseSettings(res[2]));
    applySettings();
    $('space-name').textContent = info.name || 'Shtukbase';
    var s = readUrl(location.search);
    if (!s.tabs.length) {
      var last = null;
      try { last = localStorage.getItem(lastKey); } catch (e) {}
      if (last) s = readUrl(last);
    }
    if (!s.tabs.length) { var d = defaultPath(); if (d) s.tabs = [{ path: d, lens: '' }]; }
    if (!settings.tabs && s.tabs.length > 1) { s.tabs = [s.tabs[s.active]]; s.active = 0; }
    state = s;
    commit(false);
    renderSide();
    render();
    // The other open tabs load in the background after the first view, so switching is instant.
    setTimeout(function () {
      state.tabs.forEach(function (v) { var l = pickLens(v); if (l) ensureFrame(l, v.path, null); });
    }, 300);
  }).catch(function (err) {
    $('empty').textContent = 'Не удалось открыть пространство: ' + (err && err.message || err);
  });
})();
