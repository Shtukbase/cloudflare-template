// lens.js: the client every lens links (contract §7). Gives the page window.shtuk.
// In a frame (sandbox="allow-scripts", opaque origin) it talks to the shell by postMessage and
// matches replies by id; standalone (no parent) it calls the space API itself.
// Link it in <head> without defer: it sets data-skin / data-theme on <html> before the first paint.
(function () {
  'use strict';
  var root = document.documentElement;
  var lensLocation = window.shtukFrameUrl ? new URL(window.shtukFrameUrl) : location;
  var query = new URLSearchParams(lensLocation.search);
  var framed = window.parent !== window;
  var packagePath = lensLocation.pathname.indexOf('/_pkg/');
  var base = packagePath === -1 ? '/' : lensLocation.pathname.slice(0, packagePath + 1);

  // The language of the words: the shell puts it in the frame URL as `lang`; a page opened by itself keeps its own.
  if (/^[a-z]{2,3}(-[a-z0-9]+)*$/i.test(query.get('lang') || '')) root.lang = query.get('lang');
  var lang = root.lang || 'en';

  function applyTheme(skin, theme) {
    root.setAttribute('data-skin', skin || 'desktop');
    if (theme === 'dark') root.setAttribute('data-theme', 'dark');
    else root.removeAttribute('data-theme');
  }

  // Theme before paint: the shell puts it in the frame URL; standalone reads the page.js keys.
  (function () {
    var skin = query.get('skin');
    var theme = query.get('theme');
    if (!framed) {
      try {
        skin = skin || localStorage.getItem('lx-skin');
        theme = theme || localStorage.getItem('lx-theme');
      } catch (e) { /* storage may be blocked */ }
      if (!theme && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) theme = 'dark';
    }
    applyTheme(skin, theme);
  })();

  var handlers = { changed: [], theme: [], focus: [], part: [] };
  var part = null; // a heading a link named, until the lens listens
  var pending = new Map();
  var seq = 0;
  var readySent = false;

  function emit(name, data) {
    var list = handlers[name] || [];
    for (var i = 0; i < list.length; i++) {
      try { list[i](data); } catch (e) { console.error(e); }
    }
  }

  // One secret of this page in every message: the shell answers the page it loaded, not one that comes after it into the
  // same frame. The first message goes out before anything else in the page runs.
  var page = framed ? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-') : '';
  function post(msg) { msg.page = page; window.parent.postMessage(msg, '*'); }

  if (framed) {
    post({ type: 'hello' });
    window.addEventListener('message', function (event) {
      if (event.source !== window.parent) return;
      var msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'reply') {
        var p = pending.get(msg.id);
        if (!p) return;
        pending.delete(msg.id);
        if (msg.error != null) p.reject(new Error(msg.error));
        else p.resolve(msg.result);
      } else if (msg.type === 'theme') {
        applyTheme(msg.skin, msg.theme);
        emit('theme', msg);
      } else if (msg.type === 'invalidate') {
        emit('invalidate', msg);
        emit('changed', msg);
      } else if (msg.type === 'changed') {
        emit('changed', msg);
      } else if (msg.type === 'part' && typeof msg.part === 'string') {
        if (handlers.part.length) emit('part', msg.part); else part = msg.part;
      } else if (msg.type === 'focus' && typeof msg.path === 'string') {
        window.shtuk.path = msg.path;
        emit('focus', msg);
      }
    });
  }

  function stay(event) { event.preventDefault(); }
  function ask(msg) {
    return new Promise(function (resolve, reject) {
      msg.id = ++seq;
      pending.set(msg.id, { resolve: resolve, reject: reject });
      post(msg);
    });
  }

  // Per-lens storage. A sandboxed frame has no localStorage: the shell keeps the values under
  // shtuk.lens.<package>.<key>; standalone, the same key in this page's localStorage.
  var pkg = (lensLocation.pathname.match(/\/_pkg\/([^/]+)\//) || [])[1] || 'page';
  function localKey(key) { return 'shtuk.lens.' + pkg + '.' + key; }
  var storage = {
    get: function (key) {
      if (framed) return ask({ type: 'storage', key: String(key) });
      try { var s = localStorage.getItem(localKey(key)); return Promise.resolve(s == null ? null : JSON.parse(s)); }
      catch (e) { return Promise.resolve(null); }
    },
    set: function (key, value) {
      if (framed) return ask({ type: 'storage', key: String(key), value: value === undefined ? null : value });
      try { localStorage.setItem(localKey(key), JSON.stringify(value === undefined ? null : value)); } catch (e) { /* blocked or full */ }
      return Promise.resolve(null);
    }
  };

  function call(action, params) {
    if (framed) return ask({ type: 'call', action: action, params: params || {} });
    var body = Object.assign({}, params || {}, { do: action });
    return fetch(base + '_api', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) { return r.json(); }).then(function (data) {
      if (data && data.error != null) throw new Error(data.error);
      var result = data ? data.result : undefined;
      if (action === 'records.write') setTimeout(function () { emit('changed', { path: params && params.path }); }, 0);
      return result;
    });
  }

  // A script or a stylesheet of a package, loaded once and only when it is needed: `load('markdown-view/browser/markdown.js')`.
  var loaded = {};
  function load(file) {
    return loaded[file] = loaded[file] || new Promise(function (resolve, reject) {
      var css = /\.css$/.test(file), el = document.createElement(css ? 'link' : 'script');
      if (css) { el.rel = 'stylesheet'; el.href = base + '_pkg/' + file; } else el.src = base + '_pkg/' + file;
      el.onload = function () { resolve(); };
      el.onerror = function () { delete loaded[file]; el.remove(); reject(new Error('Could not load ' + file)); };
      document.head.appendChild(el);
    });
  }

  // What a view needs to know of a collection's fields and cannot read in them: the options of a phase stand in its contour
  // (`/x/contours/y` names the phases, each a page with a title and a colour), the options of a relation are the titles of
  // the records it points at. Answers the same fields with `options` filled in; one that cannot be read stays as it is.
  function fields(properties) {
    var out = {}, names = Object.keys(properties || {}), lists = {};
    var bare = function (path) { return String(path).replace(/\.md$/, ''); };
    var read = function (path) { return call('records.read', { path: bare(path) + '.md' }); };
    return Promise.all(names.map(function (name) {
      var field = properties[name];
      out[name] = field;
      if (!field || field.options) return null;
      var options = field.kind === 'phase' && field.contour ? read(field.contour).then(function (page) {
        return Promise.all((page.meta.phases || []).map(function (path) {
          var key = bare(path).split('/').pop();
          return read(path).then(function (phase) { return { name: key, label: phase.meta.title || key, color: phase.meta.color }; }, function () { return { name: key }; });
        }));
      }) : field.kind === 'relation' && field.collection ? lists[field.collection] || (lists[field.collection] = call('records.list', { collection: bare(field.collection) + '.md' }).then(function (list) {
        return (list.items || []).map(function (item) { return { name: bare(item.path), label: item.title }; });
      })) : null;
      return options && options.then(function (found) { if (found.length) out[name] = Object.assign({}, field, { options: found }); }, function () {});
    })).then(function () { return out; });
  }

  // A value as the reader's language writes it: a date, an amount, a number. Undefined for every other kind.
  function format(value, field) {
    var kind = field && field.kind;
    if (value == null || value === '' || typeof value === 'object') return undefined;
    if (kind === 'date' || kind === 'datetime') {
      var at = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/.exec(value);
      if (!at) return undefined;
      return new Intl.DateTimeFormat(lang, Object.assign({ day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }, at[2] ? { hour: 'numeric', minute: '2-digit' } : null))
        .format(new Date(at[1] + 'T' + (at[2] || '00:00') + ':00Z')).replace(' г.', '');
    }
    if ((kind !== 'number' && kind !== 'money') || typeof value !== 'number') return undefined;
    var money = kind === 'money' && /^[A-Z]{3}$/.test(field.currency || '');
    return new Intl.NumberFormat(lang, money ? { style: 'currency', currency: field.currency, maximumFractionDigits: value % 1 ? 2 : 0 } : { maximumFractionDigits: 2 }).format(value);
  }

  // The address of a picture that stands in the space (`icon: /icons/inbox.svg`), or null when the icon is a sign.
  function picture(icon) {
    return typeof icon === 'string' && /^\/(?!\/)[^?#]+\.(svg|png|webp|jpe?g|gif)$/i.test(icon) ? base + icon.slice(1).split('/').map(encodeURIComponent).join('/') : null;
  }

  window.shtuk = {
    path: query.get('path') || '/',
    load: load,
    lang: lang,
    fields: fields,
    format: format,
    picture: picture,
    framed: framed,
    query: query,
    call: call,
    storage: storage,
    confirm: function (message) {
      if (framed) return ask({ type: 'confirm', message: String(message) });
      return Promise.resolve(window.confirm(String(message)));
    },
    // opts.mode: 'tab' | 'split' (studio); opts.lens: another lens of the page (a collection's views); opts.part: a heading on it,
    // which the lens that opens gets as on('part').
    open: function (path, opts) {
      var mode = opts && opts.mode;
      var lens = opts && opts.lens;
      var msg = { type: 'open', path: path };
      if (mode) msg.mode = mode;
      if (lens) msg.lens = String(lens);
      if (opts && opts.part) msg.part = String(opts.part);
      if (framed) post(msg);
      // An address outside the space: the shell shows it and asks; standalone it is a tab of its own.
      else if (/^(https?|mailto|tel):/i.test(path)) window.open(path, '_blank', 'noopener,noreferrer');
      else location.href = base + '?path=' + encodeURIComponent(path) + (lens ? '&lens=' + encodeURIComponent(lens) : '') + (query.get('lang') ? '&lang=' + encodeURIComponent(lang) : '');
    },
    // A person has written something that is not in the space yet (`true`), or all of it is there again (`false`): while something
    // is not, the browser asks before the page is closed.
    unsaved: function (on) {
      if (framed) post({ type: 'unsaved', on: !!on });
      else window[on ? 'addEventListener' : 'removeEventListener']('beforeunload', stay);
    },
    // The heading the person has in sight, as a link names it, '' above the first one: another lens of this page that is opened
    // after this one gets it as on('part').
    at: function (part) { if (framed) post({ type: 'at', part: String(part) }); },
    // A lens that draws its own view switch sets shtuk.ownViews = true before ready: the shell hides its own.
    ownViews: false,
    ready: function () {
      if (readySent) return;
      readySent = true;
      if (framed) post(window.shtuk.ownViews ? { type: 'ready', ownViews: true } : { type: 'ready' });
    },
    on: function (name, fn) {
      (handlers[name] = handlers[name] || []).push(fn);
      if (name === 'part' && part !== null) { var waited = part; part = null; emit('part', waited); }
    }
  };
})();
