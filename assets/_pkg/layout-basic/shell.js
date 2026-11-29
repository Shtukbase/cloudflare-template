// layout-basic shell: loads once; the sidebar and top never reload; lenses live in sandboxed frames
// and are swapped in only after shtuk.ready() (or a timeout). See package.md "How it stays fast".
(function () {
  'use strict';
  var T0 = performance.now();
  var READY_TIMEOUT = 800;
  var KEEP_FRAMES = 6;
  var POLL_MS = 5000;
  var base = location.pathname.includes('/_pkg/')
    ? location.pathname.split('/_pkg/')[0] + '/' : new URL('.', location.href).pathname;

  var $ = function (id) { return document.getElementById(id); };
  var side = $('side'), stage = $('stage'), tabsEl = $('tabs'), empty = $('empty');
  var root = document.documentElement;

  var timings = window.__shellTimings = { firstOpen: null, switches: [] };
  var state = {
    info: null,
    tree: [],
    byPath: new Map(),
    treeSig: '',
    path: null,
    lens: null,
    current: null,       // frame record on screen
    navToken: 0,
    collapsed: new Set(),
    seenDirs: new Set(),  // folders start folded the first time they appear
    lensChoice: new Map() // collection path -> last lens id
  };
  var frames = new Map(); // key -> {key, el, ready, waiters, used, lens, path}

  // ---------- API ----------
  function api(action, params) {
    return fetch(base + '_api', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.assign({ do: action }, params || {}))
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.error != null) throw new Error(d.error);
      return d ? d.result : undefined;
    });
  }

  // ---------- theme ----------
  function theme() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function skin() { return root.getAttribute('data-skin') || 'desktop'; }
  function postAll(msg) {
    frames.forEach(function (f) { if (f.el.contentWindow) f.el.contentWindow.postMessage(msg, '*'); });
  }
  $('theme').addEventListener('click', function () {
    var next = theme() === 'dark' ? 'light' : 'dark';
    if (next === 'dark') root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
    try { localStorage.setItem('lx-theme', next); } catch (e) {}
    postAll({ type: 'theme', skin: skin(), theme: next });
  });

  // ---------- lenses ----------
  function lensesFor(path) {
    var page = state.byPath.get(path);
    var lenses = (state.info && state.info.lenses) || [];
    // '/' is the space itself: its lenses (for: Space) are sidebar items at the top.
    var kind = path === '/' ? 'Space' : page && page.type === 'Collection' ? 'Collection' : 'Record';
    var list = lenses.filter(function (l) { return l.for === kind; });
    if (!list.length && kind === 'Collection') list = lenses.filter(function (l) { return l.for === 'Record'; });
    return list;
  }
  function pickLens(path, wanted) {
    var list = lensesFor(path);
    if (!list.length) return null;
    var id = wanted || state.lensChoice.get(path);
    return list.find(function (l) { return l.id === id; }) || list[0];
  }
  function frameKey(lens, path) { return lens.package + '/' + lens.file + '|' + path; }
  function frameUrl(lens, path) {
    return base + '_pkg/' + encodeURIComponent(lens.package) + '/' + lens.file.split('/').map(encodeURIComponent).join('/') +
      '?path=' + encodeURIComponent(path) + '&skin=' + skin() + '&theme=' + theme() + viewsParam(path);
  }
  // The views of a collection (its lenses) go in the frame URL, so a lens drawing its own switch needs no call.
  function viewsParam(path) {
    var list = lensesFor(path);
    if (list.length < 2) return '';
    return '&views=' + encodeURIComponent(list.map(function (l) { return l.id + ':' + (l.title || l.id); }).join('|'));
  }

  function ensureFrame(lens, path) {
    var key = frameKey(lens, path);
    var f = frames.get(key);
    if (f) { f.used = performance.now(); return f; }
    var el = document.createElement('iframe');
    el.className = 'ls-frame';
    // The bundled record renderer supplies safe external links that open as normal tabs.
    el.setAttribute('sandbox', lens.package === 'lenses-records' && lens.file === 'lens/record.html'
      ? 'allow-scripts allow-popups allow-popups-to-escape-sandbox' : 'allow-scripts');
    el.setAttribute('title', lens.title || lens.id);
    el.setAttribute('aria-hidden', 'true');
    el.tabIndex = -1;
    f = { key: key, el: el, ready: false, waiters: [], used: performance.now(), lens: lens, path: path };
    frames.set(key, f);
    el.src = frameUrl(lens, path);
    stage.appendChild(el);
    evict();
    return f;
  }
  function evict() {
    if (frames.size <= KEEP_FRAMES) return;
    var list = Array.from(frames.values()).filter(function (f) { return f !== state.current; });
    list.sort(function (a, b) { return a.used - b.used; });
    while (frames.size > KEEP_FRAMES && list.length) {
      var f = list.shift();
      frames.delete(f.key);
      f.el.remove();
    }
  }
  function whenReady(f) {
    if (f.ready) return Promise.resolve(true);
    return new Promise(function (resolve) {
      var done = false;
      var finish = function (ok) { if (!done) { done = true; resolve(ok); } };
      f.waiters.push(function () { finish(true); });
      setTimeout(function () { finish(false); }, READY_TIMEOUT);
    });
  }
  function markReady(f) {
    if (f.ready) return;
    f.ready = true;
    var w = f.waiters; f.waiters = [];
    w.forEach(function (fn) { fn(); });
  }
  function frameBySource(src) {
    var hit = null;
    frames.forEach(function (f) { if (f.el.contentWindow === src) hit = f; });
    return hit;
  }

  // ---------- messages from lenses ----------
  window.addEventListener('message', function (event) {
    var f = frameBySource(event.source);
    if (!f) return;
    var msg = event.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'ready') { noteOwnViews(f, msg.ownViews); markReady(f); }
    else if (msg.type === 'open' && typeof msg.path === 'string') navigate(msg.path, typeof msg.lens === 'string' ? msg.lens : null, true);
    else if (msg.type === 'call') {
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
  // Lenses that draw their own view switch (shtuk.ownViews): remembered so the top bar hides its tabs at once.
  var ownViews = (function () { try { return new Set(JSON.parse(localStorage.getItem('shtuk.ownViews') || '[]')); } catch (e) { return new Set(); } })();
  function noteOwnViews(f, own) {
    var id = f.lens && f.lens.package + '/' + f.lens.id;
    if (!id || ownViews.has(id) === !!own) return;
    if (own) ownViews.add(id); else ownViews.delete(id);
    try { localStorage.setItem('shtuk.ownViews', JSON.stringify(Array.from(ownViews))); } catch (e) {}
    if (state.lens === f.lens) renderTabs(state.path, state.lens);
  }
  function afterWrite(path) {
    postAll({ type: 'changed', path: path });
    refreshTree();
  }
  // An install brings new lenses: read space.info again; the sidebar updates row by row, open frames stay.
  var infoSig = '';
  function afterInstall() {
    return Promise.all([api('space.info'), refreshTree()]).then(function (res) {
      var next = res[0], sig = JSON.stringify(next);
      if (!next || sig === infoSig) return;
      infoSig = sig;
      var was = state.lens;
      state.info = next;
      // Keep the open lens object: frames and the top bar compare lenses by identity.
      if (was) (next.lenses || []).forEach(function (l, i) {
        if (l.id === was.id && l.package === was.package) next.lenses[i] = was;
      });
      renderSide();
      if (state.path && !state.lens) navigate(state.path, null, false);
      else if (state.path) { renderTabs(state.path, state.lens); markActive(state.path); }
      postAll({ type: 'changed', what: 'packages' });
    }).catch(function () {});
  }

  // ---------- navigation ----------
  function readUrl() {
    var q = new URLSearchParams(location.search);
    return { path: q.get('path'), lens: q.get('lens') };
  }
  function defaultPath() {
    var pages = state.tree;
    var home = pages.find(function (p) { return /^\/(index|home|README)\.md$/i.test(p.path); });
    return (home || pages[0] || {}).path || null;
  }

  function navigate(path, lensId, push) {
    if (!path) return;
    var lens = pickLens(path, lensId);
    var token = ++state.navToken;
    var t0 = performance.now();
    var sameView = state.path === path && state.lens && lens && state.lens.id === lens.id;
    state.path = path;
    state.lens = lens;
    if (lens && state.byPath.get(path) && state.byPath.get(path).type === 'Collection') state.lensChoice.set(path, lens.id);
    if (push && !sameView) {
      var url = '?path=' + encodeURIComponent(path) + (lens && lensesFor(path).length > 1 ? '&lens=' + encodeURIComponent(lens.id) : '');
      history.pushState({ path: path, lens: lens && lens.id }, '', url);
    }
    // Chrome of the shell updates at once; the lens area changes only when the new lens has drawn.
    markActive(path);
    renderCrumbs(path);
    renderTabs(path, lens);
    var page = state.byPath.get(path);
    document.title = (page && page.title || path) + ' · ' + ((state.info && state.info.name) || 'Shtukbase');
    if (!lens) { showEmpty('Нет линзы для этой страницы'); return Promise.resolve(); }
    var f = ensureFrame(lens, path);
    var cached = f.ready;
    return whenReady(f).then(function (ok) {
      if (token !== state.navToken) return;
      swapIn(f);
      var ms = Math.round(performance.now() - t0);
      if (timings.firstOpen == null) {
        timings.firstOpen = Math.round(performance.now());
        timings.bootToReady = Math.round(performance.now() - T0);
        console.debug('[shell] first open', timings.firstOpen, 'ms from navigationStart', ok ? '' : '(timeout)');
      } else {
        timings.switches.push({ path: path, lens: lens.id, ms: ms, cached: cached, ready: ok });
        console.debug('[shell] lens switch', path, lens.id, ms + 'ms', cached ? 'cached' : 'fresh', ok ? '' : '(timeout)');
      }
      preloadSiblings(path, lens);
    });
  }
  function swapIn(f) {
    var prev = state.current;
    empty.textContent = '';
    f.el.classList.add('on');
    f.el.removeAttribute('aria-hidden');
    f.el.tabIndex = 0;
    f.used = performance.now();
    if (prev && prev !== f) {
      prev.el.classList.remove('on');
      prev.el.setAttribute('aria-hidden', 'true');
      prev.el.tabIndex = -1;
    }
    state.current = f;
    evict();
  }
  function showEmpty(text) {
    if (state.current) { state.current.el.classList.remove('on'); state.current = null; }
    empty.textContent = text;
  }
  function preloadSiblings(path, lens) {
    var list = lensesFor(path);
    if (list.length < 2) return;
    setTimeout(function () {
      list.forEach(function (l) { if (l.id !== lens.id) ensureFrame(l, path); });
    }, 50);
  }
  window.addEventListener('popstate', function () {
    var u = readUrl();
    navigate(u.path || defaultPath(), u.lens, false);
  });

  // ---------- top: crumbs and tabs ----------
  function renderCrumbs(path) {
    var crumbs = $('crumbs');
    var page = state.byPath.get(path);
    var cur = crumbs.querySelector('.cur');
    if (!cur) {
      var sep = document.createElement('span'); sep.className = 'sep'; sep.textContent = '/';
      cur = document.createElement('span'); cur.className = 'lx-crumb cur';
      cur.innerHTML = '<span class="pic"></span><span class="t"></span>';
      crumbs.appendChild(sep); crumbs.appendChild(cur);
    }
    cur.querySelector('.pic').textContent = page && page.icon || '';
    cur.querySelector('.t').textContent = page && page.title || path;
  }
  function renderTabs(path, lens) {
    var list = lensesFor(path);
    var page = state.byPath.get(path);
    var show = page && page.type === 'Collection' && list.length > 1 && !(lens && ownViews.has(lens.package + '/' + lens.id));
    var sig = show ? path + '|' + list.map(function (l) { return l.id; }).join(',') : '';
    if (tabsEl.dataset.sig !== sig) {
      tabsEl.dataset.sig = sig;
      tabsEl.textContent = '';
      if (show) list.forEach(function (l) {
        var b = document.createElement('button');
        b.className = 'ls-tab'; b.setAttribute('role', 'tab');
        b.dataset.lens = l.id; b.textContent = l.title || l.id;
        b.addEventListener('click', function () { navigate(state.path, l.id, true); });
        b.addEventListener('mouseenter', function () { ensureFrame(l, state.path); });
        tabsEl.appendChild(b);
      });
    }
    Array.prototype.forEach.call(tabsEl.children, function (b) {
      var on = !!lens && b.dataset.lens === lens.id;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  // ---------- sidebar: a flat keyed list of rows, reconciled in place ----------
  // Pages under the folder of a Collection page (/leads/*.md for /leads.md) are its records: they
  // are reached through the collection's lens, not listed in the sidebar.
  function visibleRows(tree) {
    var pages = new Map(tree.map(function (p) { return [p.path, p]; }));
    var collections = tree.filter(function (p) { return p.type === 'Collection'; })
      .map(function (p) { return p.path.replace(/\.md$/, '/'); });
    var nodes = new Map(); // key -> {key, kind, page, depth, children}
    var top = [];
    function folderOf(path) { var i = path.lastIndexOf('/'); return path.slice(0, i + 1); }
    function ensureDir(dir) { // dir like /a/b/
      if (dir === '/') return null;
      var pagePath = dir.slice(0, -1) + '.md';
      if (pages.has(pagePath)) return ensurePage(pages.get(pagePath));
      var key = 'dir:' + dir;
      if (nodes.has(key)) return nodes.get(key);
      var n = { key: key, kind: 'dir', dir: dir, title: dir.slice(0, -1).split('/').pop(), children: [] };
      nodes.set(key, n);
      if (!state.seenDirs.has(key)) { state.seenDirs.add(key); state.collapsed.add(key); }
      attach(n, folderOf(dir.slice(0, -1)));
      return n;
    }
    function ensurePage(p) {
      var key = p.path;
      if (nodes.has(key)) return nodes.get(key);
      var n = { key: key, kind: 'page', page: p, title: p.title, children: [] };
      nodes.set(key, n);
      attach(n, folderOf(p.path));
      return n;
    }
    function attach(n, dir) {
      var parent = ensureDir(dir);
      (parent ? parent.children : top).push(n);
    }
    tree.forEach(function (p) {
      if (collections.some(function (c) { return p.path.indexOf(c) === 0; })) return;
      ensurePage(p);
    });
    var rows = [];
    function walk(list, depth) {
      list.forEach(function (n) {
        n.depth = depth;
        rows.push(n);
        if (n.children.length && !state.collapsed.has(n.key)) walk(n.children, depth + 1);
      });
    }
    walk(top, 0);
    var spaceRows = lensesFor('/').map(function (l) {
      return { key: 'space:' + l.package + '/' + l.id, kind: 'space', lens: l, title: l.title, depth: 0, children: [] };
    });
    return spaceRows.concat(rows);
  }
  var rowEls = new Map();
  var sideCap = document.createElement('div'); sideCap.className = 'ls-sec'; sideCap.textContent = 'Страницы';
  function rowSig(n) {
    return [n.depth, n.kind, n.title, n.page && n.page.icon, n.children.length, state.collapsed.has(n.key)].join('|');
  }
  function paintRow(el, n) {
    el.style.paddingLeft = (4 + n.depth * 24) + 'px';
    el.className = 'ls-row' + (n.kind === 'dir' ? ' dir' : '') + (isOn(n, state.path) ? ' on' : '');
    var car = n.children.length ? '<span class="car' + (state.collapsed.has(n.key) ? '' : ' open') + '">▶</span>' : '<span class="car"></span>';
    var icon = n.kind === 'dir' ? '📁' : n.kind === 'space' ? '✦' : (n.page.icon || (n.page.type === 'Collection' ? '▦' : '📄'));
    el.innerHTML = car + '<span class="ic"></span><span class="t"></span>';
    el.querySelector('.ic').textContent = icon;
    el.querySelector('.t').textContent = n.title || n.key;
    el.dataset.sig = rowSig(n);
  }
  function renderSide() {
    var rows = visibleRows(state.tree);
    var keep = new Set(rows.map(function (n) { return n.key; }));
    rowEls.forEach(function (el, key) { if (!keep.has(key)) { el.remove(); rowEls.delete(key); } });
    var prev = null, capDone = false;
    rows.forEach(function (n) {
      // The section caption, as the desktop sidebar: after the space's own lenses, before the pages.
      if (!capDone && n.kind !== 'space') {
        capDone = true;
        var w = prev ? prev.nextSibling : side.firstChild;
        if (w !== sideCap) side.insertBefore(sideCap, w);
        prev = sideCap;
      }
      var el = rowEls.get(n.key);
      if (!el) {
        el = document.createElement('a');
        el.dataset.key = n.key;
        if (n.kind === 'page') el.href = '?path=' + encodeURIComponent(n.key);
        rowEls.set(n.key, el);
        paintRow(el, n);
      } else if (el.dataset.sig !== rowSig(n)) {
        paintRow(el, n);
      }
      el._node = n;
      var want = prev ? prev.nextSibling : side.firstChild;
      if (want !== el) side.insertBefore(el, want);
      prev = el;
    });
  }
  function isOn(n, path) {
    return n.kind === 'space' ? path === '/' && !!state.lens && state.lens.id === n.lens.id && state.lens.package === n.lens.package : n.key === path;
  }
  function markActive(path) {
    rowEls.forEach(function (el) { el.classList.toggle('on', !!el._node && isOn(el._node, path)); });
  }
  side.addEventListener('click', function (e) {
    var el = e.target.closest('.ls-row');
    if (!el || !el._node) return;
    e.preventDefault();
    var n = el._node;
    if (e.target.closest('.car') && n.children.length || n.kind === 'dir') {
      if (state.collapsed.has(n.key)) state.collapsed.delete(n.key); else state.collapsed.add(n.key);
      renderSide();
      return;
    }
    if (n.kind === 'space') navigate('/', n.lens.id, true);
    else navigate(n.key, null, true);
  });
  var hoverTimer = 0;
  side.addEventListener('mouseover', function (e) {
    var el = e.target.closest('.ls-row');
    if (!el || !el._node || el._node.kind !== 'page') return;
    clearTimeout(hoverTimer);
    var path = el._node.key;
    hoverTimer = setTimeout(function () {
      var lens = pickLens(path);
      if (lens) ensureFrame(lens, path);
    }, 40);
  });

  // ---------- tree polling ----------
  function setTree(tree) {
    state.tree = tree;
    state.byPath = new Map(tree.map(function (p) { return [p.path, p]; }));
    state.treeSig = JSON.stringify(tree);
  }
  var refreshing = false;
  function refreshTree() {
    if (refreshing) return Promise.resolve();
    refreshing = true;
    return api('tree').then(function (tree) {
      refreshing = false;
      if (JSON.stringify(tree) === state.treeSig) return;
      var hadSig = state.treeSig;
      setTree(tree);
      renderSide();
      if (state.path) { renderCrumbs(state.path); markActive(state.path); }
      if (hadSig) postAll({ type: 'changed' });
    }, function () { refreshing = false; });
  }
  setInterval(function () { if (!document.hidden) refreshTree(); }, POLL_MS);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshTree(); });

  // ---------- boot ----------
  Promise.all([api('space.info'), api('tree')]).then(function (res) {
    state.info = res[0] || {};
    infoSig = JSON.stringify(res[0]);
    setTree(res[1] || []);
    $('space-name').textContent = state.info.name || 'Shtukbase';
    renderSide();
    var u = readUrl();
    var path = u.path || defaultPath();
    if (!u.path && path) history.replaceState({ path: path }, '', '?path=' + encodeURIComponent(path));
    if (path) navigate(path, u.lens, false); else showEmpty('Пространство пусто');
  }).catch(function (err) {
    showEmpty('Не удалось открыть пространство: ' + (err && err.message || err));
  });
})();
