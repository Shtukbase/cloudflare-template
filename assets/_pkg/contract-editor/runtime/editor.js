// editor.js: the runtime of contract-editor, one classic script for a page in a frame, a page opened from disk and Bun.
//
// It has the three things every place where people write needs and no editor should own:
//   the register  `define`, `get`, `whenDefined`, `offered`, `load`: editors a space has, found and loaded by name;
//   the page      `page(...)`: a page of the space that is open for writing: what was read, what a person changed, one save at a
//                 time, two people's changes joined, and a question only when both touched the same lines;
//   the line      `bar(...)`: what a person sees of it: saved, saving, not saved and why, the choice after a clash.
// `plain` is the smallest editor that keeps the contract: a text field. The types are in src/index.ts.
(function (root) {
  'use strict';

  // ---------- the register ----------
  var editors = Object.create(null), waiting = Object.create(null);
  function define(id, editor) {
    if (!editor || typeof editor.mount !== 'function') throw new Error('An editor has a function mount: ' + id);
    editors[id] = editor;
    (waiting[id] || []).forEach(function (done) { done(editor); });
    delete waiting[id];
  }
  function get(id) { return editors[id] || null; }
  /** The editor once its script has run; null when it does not come in `ms`. */
  function whenDefined(id, ms) {
    if (editors[id]) return Promise.resolve(editors[id]);
    return new Promise(function (done) {
      (waiting[id] = waiting[id] || []).push(done);
      setTimeout(function () { done(editors[id] || null); }, ms || 8000);
    });
  }
  /** The editors the packages of a space offer: lenses with `for: PageEditor`, from the answer of `space.info`. */
  function offered(info) {
    return ((info && info.lenses) || []).filter(function (l) { return l.for === 'PageEditor'; })
      .map(function (l) { return { id: l.id, title: l.title || l.id, package: l.package, file: l.file }; });
  }
  var loading = Object.create(null);
  /** Loads the script of an offered editor, and the stylesheet of the same name beside it. `base` is the address before `_pkg/`. */
  function load(entry, base) {
    if (editors[entry.id]) return Promise.resolve(editors[entry.id]);
    if (loading[entry.id]) return loading[entry.id];
    var src = (base || '/') + '_pkg/' + entry.package + '/' + entry.file, d = root.document;
    loading[entry.id] = new Promise(function (done, failed) {
      var look = d.createElement('link'), script = d.createElement('script');
      look.rel = 'stylesheet'; look.href = src.replace(/\.js$/, '.css');
      script.src = src;
      script.onerror = function () { delete loading[entry.id]; failed(new Error('The editor ' + entry.title + ' could not be loaded.')); };
      script.onload = function () { whenDefined(entry.id).then(function (editor) { editor ? done(editor) : failed(new Error('The editor ' + entry.title + ' did not start.')); }); };
      d.head.appendChild(look); d.head.appendChild(script);
    });
    return loading[entry.id];
  }

  // ---------- two texts, line by line ----------
  var FAR = 2000;
  /** What makes the lines `b` of the lines `a`: pieces [a from, a to, b from, b to) in order (Myers, with a limit on the work). */
  function pieces(a, b) {
    var start = 0, enda = a.length, endb = b.length;
    while (start < enda && start < endb && a[start] === b[start]) start++;
    while (enda > start && endb > start && a[enda - 1] === b[endb - 1]) { enda--; endb--; }
    if (start === enda && start === endb) return [];
    var n = enda - start, m = endb - start, whole = [[start, enda, start, endb]];
    if (!n || !m) return whole;
    var limit = Math.min(n + m, FAR), size = 2 * limit + 2, v = new Int32Array(size + 1), trail = [], d, k, x, y, found = -1;
    for (d = 0; d <= limit && found < 0; d++) {
      trail.push(v.slice(limit - d, limit + d + 2));
      for (k = -d; k <= d; k += 2) {
        x = k === -d || (k !== d && v[limit + k - 1] < v[limit + k + 1]) ? v[limit + k + 1] : v[limit + k - 1] + 1;
        y = x - k;
        while (x < n && y < m && a[start + x] === b[start + y]) { x++; y++; }
        v[limit + k] = x;
        if (x >= n && y >= m) { found = d; break; }
      }
    }
    if (found < 0) return whole;
    var out = [], one = null;
    x = n; y = m;
    for (d = found; d > 0; d--) {
      var before = trail[d], at = function (diagonal) { return before[diagonal + d]; };
      k = x - y;
      var down = k === -d || (k !== d && at(k - 1) < at(k + 1)), from = down ? k + 1 : k - 1, px = at(from), py = px - from;
      var ex = down ? px : px + 1, ey = down ? py + 1 : py; // the end of this step, before the equal lines after it
      if (one && one[0] === start + ex && one[2] === start + ey) { one[0] = start + px; one[2] = start + py; }
      else out.push(one = [start + px, start + ex, start + py, start + ey]);
      x = px; y = py;
    }
    return out.reverse();
  }
  var linesOf = function (text) { return text.split('\n'); };

  /**
   * Two changes of one text put together, line by line. `clashes` counts the places both changed in different ways; there the
   * text takes `prefer` (`mine` unless said). `both: true` keeps two lines put in at one place instead of calling it a clash.
   */
  function merge(base, mine, theirs, options) {
    var prefer = (options && options.prefer) || 'mine', both = !!(options && options.both);
    if (mine === theirs || theirs === base) return { text: mine, clashes: 0 };
    if (mine === base) return { text: theirs, clashes: 0 };
    var o = linesOf(base), a = linesOf(mine), b = linesOf(theirs), left = pieces(o, a), right = pieces(o, b), out = [], at = 0, i = 0, j = 0, clashes = 0;
    var put = function (list, from, to) { for (var n = from; n < to; n++) out.push(list[n]); };
    /** Whether `p` comes before `q`: by its first line, and lines put in before the lines changed after them. */
    var earlier = function (p, q) { return !q || p[0] < q[0] || (p[0] === q[0] && p[0] === p[1] && q[0] !== q[1]); };
    while (i < left.length || j < right.length) {
      var l = left[i], r = right[j], li = i, rj = j, first = l && earlier(l, r) ? l : r, from = first[0], to = first[1];
      if (first === l) i++; else j++;
      // Both put lines in at one place: they belong together. Otherwise only what shares a line does.
      if (from === to && l && r && l[0] === from && r[0] === from && l[1] === from && r[1] === from) { i = li + 1; j = rj + 1; }
      for (var more = true; more;) {
        more = false;
        if ((l = left[i]) && l[0] < to) { to = Math.max(to, l[1]); i++; more = true; }
        if ((r = right[j]) && r[0] < to) { to = Math.max(to, r[1]); j++; more = true; }
      }
      put(o, at, from);
      /** The lines of one side for the lines from..to of the base. */
      var part = function (list, lines, start, end) { return lines.slice(list[start][2] - (list[start][0] - from), list[end - 1][3] + (to - list[end - 1][1])); };
      var am = i > li ? part(left, a, li, i) : null, bt = j > rj ? part(right, b, rj, j) : null;
      if (!bt || (am && am.join('\n') === bt.join('\n') && am.length === bt.length)) out = out.concat(am);
      else if (!am) out = out.concat(bt);
      else if (from === to && both) out = out.concat(am, bt);
      else if (am.length === to - from && bt.length === to - from) {
        // As many lines as before on both sides: each line is a place of its own, and only a line both changed is a clash.
        var asked = false;
        for (var n = 0; n < am.length; n++) {
          var old = o[from + n], ours = am[n] !== old, other = bt[n] !== old;
          if (ours && other && am[n] !== bt[n]) { asked = true; out.push(prefer === 'theirs' ? bt[n] : am[n]); } else out.push(ours ? am[n] : bt[n]);
        }
        if (asked) clashes++;
      } else { clashes++; out = out.concat(prefer === 'theirs' ? bt : am); }
      at = to;
    }
    put(o, at, o.length);
    return { text: out.join('\n'), clashes: clashes };
  }

  /** The smallest changes that make one text of the other, as places in the first: an editor applies them and the caret stays. */
  function changes(before, after) {
    var a = linesOf(before), b = linesOf(after), starts = [0];
    a.forEach(function (line) { starts.push(starts[starts.length - 1] + line.length + 1); });
    return pieces(a, b).map(function (p) {
      var insert = b.slice(p[2], p[3]).join('\n'), some = p[3] > p[2];
      if (p[1] < a.length) return { from: starts[p[0]], to: starts[p[1]], insert: some ? insert + '\n' : '' };
      if (p[1] > p[0] && some) return { from: starts[p[0]], to: before.length, insert: insert };
      return { from: p[1] > p[0] ? Math.max(0, starts[p[0]] - 1) : before.length, to: before.length, insert: p[1] > p[0] ? '' : '\n' + insert };
    });
  }

  /**
   * For an editor that reads Markdown into blocks and writes it in its own manner. `original` is what it was given, `written`
   * what it made of it before anybody touched it. The function returned takes what it writes later and gives the original with
   * only the person's changes in it: signs of lists, rules and tables nobody touched stay as they were.
   */
  function faithful(original, written) {
    return function (now) { return now === written ? original : merge(written, now, original).text; };
  }

  // ---------- a block of code inside a page ----------
  /**
   * The first fenced block with one of these languages: its text, and `put` which gives the page with another text in it. The
   * first and the last line of the block stay as they are; their signs grow when the new text has a row of them as long.
   */
  function fence(body, languages) {
    var wanted = [].concat(languages), lines = linesOf(body), open = null;
    for (var i = 0; i < lines.length; i++) {
      // Back ticks closed on their own line are words in code, not the beginning of a block.
      var m = /^( {0,3})(`{3,}(?!.*`)|~{3,})\s*([^\s`]*)(.*)$/.exec(lines[i]);
      if (!open && m) open = { at: i, mark: m[2], language: m[3] };
      else if (open && m && m[2][0] === open.mark[0] && m[2].length >= open.mark.length && !m[3] && !m[4].trim()) {
        if (wanted.indexOf(open.language) >= 0) return { found: true, language: open.language, line: open.at, text: lines.slice(open.at + 1, i).join('\n'), put: put(open, i) };
        open = null;
      }
    }
    // A block nobody closed goes to the end of the page, as every reader of Markdown takes it.
    if (open && wanted.indexOf(open.language) >= 0) return { found: true, language: open.language, line: open.at, text: lines.slice(open.at + 1).join('\n').replace(/\n$/, ''), put: put(open, lines.length) };
    return { found: false, language: wanted[0], line: -1, text: '', put: function (text) { return (body.trim() ? body.replace(/\n*$/, '\n\n') : '') + block(text, wanted[0]) + '\n'; } };
    function put(open, end) {
      return function (text) {
        var mark = signs(text, open.mark[0], open.mark.length), last = end < lines.length ? lines[end] : mark;
        if (mark.length > (/[`~]+/.exec(last))[0].length) last = last.replace(/[`~]+/, mark);
        return lines.slice(0, open.at).concat(lines[open.at].replace(open.mark, mark), text ? text.replace(/\n$/, '').split('\n') : [], last, end < lines.length ? lines.slice(end + 1) : ['']).join('\n');
      };
    }
  }
  /** The signs of a fence, longer than any row of them that begins a line of the text. */
  function signs(text, sign, least) {
    return sign.repeat((text.match(sign === '~' ? /^ {0,3}~{3,}/gm : /^ {0,3}`{3,}/gm) || []).reduce(function (n, run) { return Math.max(n, run.trim().length + 1); }, least));
  }
  function block(text, language) {
    var mark = signs(text, '`', 3);
    return mark + language + '\n' + (text ? text.replace(/\n$/, '') + '\n' : '') + mark;
  }

  /** The text with the line ends of `raw`, the same text as the space has it: a line keeps its own, a new one ends as the line before it. */
  function ends(raw, now) {
    if (raw.indexOf('\r\n') < 0) return now;
    var were = linesOf(raw), old = were.map(function (l) { return l.replace(/\r$/, ''); }), lines = linesOf(now), from = [], at = 0, last = /\r$/.test(were[0]);
    pieces(old, lines).concat([[old.length, 0, lines.length, 0]]).forEach(function (p) {
      for (; from.length < p[2]; at++) from.push(at);
      for (var n = 0; n < p[3] - p[2]; n++) from.push(p[1] - p[0] === p[3] - p[2] ? p[0] + n : -1);
      at = p[1];
    });
    return lines.map(function (line, i) {
      if (i === lines.length - 1) return line;
      // The last line of the space's text has no end of its own.
      if (from[i] >= 0 && from[i] < were.length - 1) last = /\r$/.test(were[from[i]]);
      return line + (last ? '\r' : '');
    }).join('\n');
  }

  // ---------- a page open for writing ----------
  function conflictOf(error) {
    try { var said = JSON.parse(String(error && error.message)); return said && said.kind === 'conflict' ? said : null; } catch (e) { return null; }
  }
  var same = function (a, b) { return a === b || JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b); };

  /** The pages of this window with words the space does not have yet. While there is one, the browser asks before the window is closed. */
  var unsaved = new Set();
  function waits(it, gone) {
    var before = unsaved.size;
    if (!gone && /^(changed|saving|conflict|failed)$/.test(it.state)) unsaved.add(it); else unsaved.delete(it);
    if (!before !== !unsaved.size && root.shtuk && root.shtuk.unsaved) root.shtuk.unsaved(!before);
  }

  /**
   * Opens a page of the space for writing.
   *
   * What a person writes goes in by `write(body)` and `field(name, value)` and is saved after a pause (`pause`, 700 ms) with the
   * revision that was read. When the page changed elsewhere, both changes are joined and `newer` tells the screen; when both
   * changed the same lines, `state` becomes `conflict` and waits for `choose('mine' | 'theirs')`. A refusal is `failed` with the
   * words of the host; what was written stays, and `save()` tries again.
   */
  function page(options) {
    var call = options.call, path = options.path, pause = options.pause === undefined ? 700 : options.pause, join = options.merge || merge;
    var listeners = { state: [], newer: [] };
    // What the space has, as last read: {body, meta, revision}, and `raw`, the text with its own line ends. The revision is null
    // from a write that went through until the page was read again.
    var read = null;
    var body = '', fields = {}, timer = 0, busy = null, closed = false;
    var it = { path: path, state: 'loading', error: null, conflict: null, joined: 0 };

    function tell(name, data) { listeners[name].slice().forEach(function (f) { f(data); }); }
    function become(state, error) { it.state = state; it.error = error || null; waits(it); tell('state', it); }
    function dirty() { return !!read && (body !== read.body || Object.keys(fields).length > 0); }
    function fetchPage() {
      return Promise.resolve(call('records.read', { path: path })).then(function (r) {
        var raw = String((r && r.body) || '');
        return { body: raw.replace(/\r\n/g, '\n'), raw: raw, meta: (r && r.meta) || {}, revision: r && r.revision };
      });
    }
    /** Takes in what the space has now. True when nothing is left to ask. */
    function take(now) {
      var before = read, was = body, joined = before ? join(before.body, body, now.body) : { text: now.body, clashes: 0 }, lost = [];
      Object.keys(fields).forEach(function (name) {
        if (same(now.meta[name], fields[name])) delete fields[name];
        else if (before && !same(now.meta[name], before.meta[name])) lost.push(name);
      });
      if (joined.clashes || lost.length) {
        it.conflict = { mine: body, theirs: now.body, fields: lost, now: now };
        return false;
      }
      var mixed = !!before && dirty() && now.body !== before.body && now.body !== body;
      read = now; body = joined.text; it.conflict = null;
      if (mixed) it.joined++;
      if (!before || body !== was || !same(before.meta, now.meta)) tell('newer', { body: body, meta: meta(), first: !before });
      return true;
    }
    function meta() { return Object.assign({}, read ? read.meta : {}, fields); }

    function save(tries) {
      clearTimeout(timer);
      if (busy) return busy.then(function () { return dirty() && it.state !== 'conflict' && it.state !== 'failed' ? save() : undefined; });
      if (!read || it.state === 'conflict' || (!dirty() && read.revision !== null)) return Promise.resolve();
      var sent = { body: body, fields: Object.assign({}, fields), revision: read.revision }, again = tries || 0;
      var params = { path: path, revision: sent.revision };
      if (sent.body !== read.body) params.body = ends(read.raw, sent.body);
      if (Object.keys(sent.fields).length) params.meta = sent.fields;
      become('saving');
      // The write before went through and the reading after it did not: the page is read first.
      busy = read.revision === null ? fetchPage().then(function (now) { return take(now) && 'again'; }) : Promise.resolve().then(function () { return call('records.write', params); }).then(function () {
        // The space answers a write without the new revision, so the page is read again. Until then the base is what was sent.
        read = { body: sent.body, raw: params.body === undefined ? read.raw : params.body, meta: Object.assign({}, read.meta, sent.fields), revision: null };
        Object.keys(sent.fields).forEach(function (name) { if (same(fields[name], sent.fields[name])) delete fields[name]; });
        return fetchPage().then(take);
      }, function (error) {
        if (!conflictOf(error)) throw error;
        return fetchPage().then(function (now) {
          // The host says "another revision" and shows the old one: there is nothing to join with, a person decides.
          if (now.revision === sent.revision || again >= 3) { it.conflict = { mine: body, theirs: now.body, fields: [], now: now }; return false; }
          return take(now) && 'again';
        });
      });
      busy = busy.then(function (clear) {
        busy = null;
        if (clear === false) return become('conflict');
        if (clear === 'again' && dirty()) return save(again + 1);
        if (dirty()) { become('changed'); return later(); }
        become('saved');
      }, function (error) {
        busy = null;
        // What was taken back meanwhile has nothing to be saved any more.
        Object.keys(fields).forEach(function (name) { if (same(read.meta[name], fields[name])) delete fields[name]; });
        become('failed', String((error && error.message) || error));
      });
      return busy;
    }
    function later() { clearTimeout(timer); if (!closed) timer = setTimeout(function () { save(); }, pause); }
    function touched() {
      if (it.state === 'conflict') return;
      if (!dirty()) { clearTimeout(timer); if (!busy) become('saved'); return; }
      if (it.state !== 'changed') become('changed');
      later();
    }

    it.open = function () { return fetchPage().then(function (now) { take(now); become(options.readOnly || typeof now.revision !== 'string' ? 'reading' : 'saved'); return it; }); };
    it.body = function () { return body; };
    it.meta = meta;
    it.dirty = dirty;
    it.write = function (next) { if (it.state === 'reading' || !read) return; body = String(next).replace(/\r\n/g, '\n'); touched(); };
    it.field = function (name, value) {
      if (it.state === 'reading' || !read) return;
      // While a save is on its way, a value taken back is a change of what is being written.
      if (!busy && same(read.meta[name], value)) delete fields[name]; else fields[name] = value === undefined ? null : value;
      touched();
    };
    it.save = function () { if (it.state === 'failed') become('changed'); return save(); };
    /** The host says the page changed: read it again and join. */
    it.refresh = function () {
      if (busy) return busy.then(function () {});
      if (!read) return it.open();
      return fetchPage().then(function (now) {
        if (busy || now.revision === read.revision) return;
        if (!take(now)) { clearTimeout(timer); return become('conflict'); }
        if (it.state === 'reading') return;
        if (!dirty()) return become('saved');
        // Both changes go together again: the question is gone, and what waits is saved.
        if (it.state === 'conflict') become('changed');
        touched();
      });
    };
    it.choose = function (side) {
      var c = it.conflict;
      if (!c) return Promise.resolve();
      // The answer is about the places both changed; what only one of the two did stays, whichever side is taken.
      body = join(read.body, body, c.now.body, { prefer: side === 'theirs' ? 'theirs' : 'mine' }).text;
      read = c.now; it.conflict = null;
      if (side === 'theirs') c.fields.forEach(function (name) { delete fields[name]; });
      tell('newer', { body: body, meta: meta(), first: false });
      become(dirty() ? 'changed' : 'saved');
      return dirty() ? save() : Promise.resolve();
    };
    it.on = function (name, listener) { listeners[name].push(listener); return it; };
    /** What is not saved yet goes out now. */
    it.close = function () { closed = true; var last = it.state === 'conflict' ? Promise.resolve() : save(); clearTimeout(timer); return last.then(function () { waits(it, true); }); };
    if (root.addEventListener) root.addEventListener('pagehide', function () { if (!closed) it.save(); });
    return it;
  }

  // ---------- what a person sees of it ----------
  var WORDS = {
    saved: 'Saved', changed: 'Not saved yet', saving: 'Saving…', reading: 'Read only', loading: 'Opening…', failed: 'Not saved', again: 'Try again',
    joined: 'Somebody else changed this page too. Both changes are in it.',
    clash: 'Somebody else changed the same lines while you were writing.', clashFields: 'Somebody else changed the same fields: ',
    mine: 'Keep mine', theirs: 'Take theirs', show: 'Show theirs',
  };
  /** Draws the state of a page into an element: a word when all is well, a question when it is not. The word for a clash may be a function of the conflict. */
  function bar(element, it, words) {
    var say = Object.assign({}, WORDS, words), d = element.ownerDocument, seen = 0;
    element.classList.add('ed-bar');
    var line = d.createElement('span'), box = d.createElement('div');
    line.className = 'ed-state'; line.setAttribute('role', 'status');
    box.className = 'ed-ask'; box.hidden = true;
    element.replaceChildren(line, box);
    function button(text, act, variant) {
      var b = d.createElement('button');
      b.type = 'button'; b.className = 'button'; b.setAttribute('data-slot', 'button'); b.setAttribute('data-variant', variant || 'outline'); b.setAttribute('data-size', 'sm');
      b.textContent = text; b.addEventListener('click', act);
      return b;
    }
    function draw() {
      var state = it.state, c = it.conflict, joined = state === 'saved' && it.joined > seen;
      if (state === 'saved') seen = it.joined;
      element.setAttribute('data-state', state);
      line.textContent = joined ? say.joined : state === 'conflict' ? '' : say[state] || '';
      box.hidden = state !== 'conflict' && state !== 'failed';
      box.replaceChildren();
      if (box.hidden) return;
      box.setAttribute('role', 'alert');
      var text = d.createElement('p');
      if (state === 'failed') {
        text.textContent = it.error || '';
        return box.append(text, button(say.again, function () { it.save(); }));
      }
      text.textContent = c.fields.length ? say.clashFields + c.fields.join(', ') : typeof say.clash === 'function' ? say.clash(c) : say.clash;
      var more = d.createElement('details'), title = d.createElement('summary'), theirs = d.createElement('pre');
      title.textContent = say.show; theirs.textContent = c.fields.map(function (name) { return name + ': ' + JSON.stringify(c.now.meta[name]); }).concat(c.theirs === c.mine ? [] : [c.theirs]).join('\n');
      more.append(title, theirs);
      box.append(text, button(say.mine, function () { it.choose('mine'); }, 'default'), button(say.theirs, function () { it.choose('theirs'); }), more);
    }
    it.on('state', draw);
    draw();
    return { draw: draw };
  }

  // ---------- the smallest editor ----------
  /** A text field with the Markdown as it is. What a space without another editor writes in, and the model of the contract. */
  var plain = {
    title: 'Plain text',
    features: ['source', 'files'],
    mount: function (element, options) {
      var d = element.ownerDocument, field = d.createElement('textarea'), gone = false;
      field.className = 'ed-plain textarea'; field.setAttribute('data-slot', 'textarea');
      field.setAttribute('aria-label', options.label || 'Text'); field.placeholder = options.placeholder || ''; field.spellcheck = true;
      field.value = options.markdown; field.readOnly = !!options.readOnly;
      if (options.language) field.lang = options.language;
      function said() { if (!gone) options.change(field.value); }
      field.addEventListener('input', said);
      field.addEventListener('paste', function (event) {
        var files = options.keep && !field.readOnly ? Array.prototype.slice.call((event.clipboardData && event.clipboardData.files) || []) : [];
        if (!files.length) return;
        event.preventDefault();
        files.reduce(function (before, file) {
          return before.then(function () { return options.keep(file); }).then(function (address) {
            if (gone) return;
            field.setRangeText((/^image\//.test(file.type) ? '!' : '') + '[' + file.name.replace(/[[\]\\]/g, '') + '](' + address + ')', field.selectionStart, field.selectionEnd, 'end');
            said();
          });
        }, Promise.resolve());
      });
      element.appendChild(field);
      return {
        markdown: function () { return field.value; },
        set: function (markdown) {
          if (markdown === field.value) return;
          // The caret stays with its words: what changed before it moves it, what changed around it leaves it at the change.
          var move = function (at, list) {
            return list.reduce(function (now, c) { return c.to <= at ? now + c.insert.length - (c.to - c.from) : c.from < at ? now + Math.min(at - c.from, c.insert.length) - (at - c.from) : now; }, at);
          };
          var list = changes(field.value, markdown), from = move(field.selectionStart, list), to = move(field.selectionEnd, list), top = field.scrollTop;
          field.value = markdown;
          field.setSelectionRange(from, to); field.scrollTop = top;
        },
        readOnly: function (value) { field.readOnly = !!value; },
        focus: function (at) {
          field.focus();
          if (at) { var n = at === 'end' ? field.value.length : 0; field.setSelectionRange(n, n); }
        },
        destroy: function () { gone = true; field.remove(); },
      };
    },
  };
  define('plain', plain);

  root.shtukEditors = { define: define, get: get, whenDefined: whenDefined, offered: offered, load: load, page: page, bar: bar, merge: merge, changes: changes, faithful: faithful, fence: fence };
})(typeof window === 'undefined' ? globalThis : window);
