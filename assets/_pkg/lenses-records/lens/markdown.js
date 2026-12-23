// Record Markdown uses the lens kit's lx-md and cols markup.
// The parser gives a tree: a node is a text or [tag, attributes, ...children]. recordNode() makes the elements of it, so
// no text of a record is ever read as HTML.
(function () {
  'use strict';
  const tokens = new RegExp([
    /\\(?<literal>[!-/:-@[-`{-~])/,
    /(?<ticks>`+)(?<code>.+?)\k<ticks>(?!`)/,
    /(?<image>!)?\[(?<label>(?:[^[\]\\\n]|\\.)+)\]\((?<href>(?:[^\s()]|\([^\s()]*\))+)(?:[ \t]+(?:"[^"\n]*"|'[^'\n]*'))?[ \t]*\)/,
    /(?<bold>\*\*|__)(?<strong>[^*_].*?)\k<bold>/,
    /(?<![\w*_])(?<italic>\*|_)(?<em>[^\s*_].*?)\k<italic>(?![\w*_])/,
  ].map((pattern) => pattern.source).join('|'), 'g');

  function link(text, href) {
    if (/^https?:\/\//i.test(href)) {
      try {
        const url = new URL(href);
        return [['a', { href: url.href, target: '_blank', rel: 'noopener noreferrer' }, ...text]];
      } catch {
        return text;
      }
    }
    if (!href.startsWith('/') || href.startsWith('//')) return text;
    try {
      const path = decodeURIComponent(href.split('#')[0]);
      if (path.endsWith('.md') && !/[\\?\u0000-\u001f]/.test(path) &&
          path.slice(1).split('/').every((part) => part && !part.startsWith('.'))) {
        return [['a', { class: 'int', href: '#', 'data-open': path }, ...text]];
      }
    } catch { /* malformed percent encoding */ }
    return text;
  }

  function inline(text, depth = 0) {
    if (depth === 4) return [text];
    const nodes = [];
    let end = 0;
    for (const match of text.matchAll(tokens)) {
      nodes.push(text.slice(end, match.index));
      end = match.index + match[0].length;
      const { literal, code, image, label, href, strong, em } = match.groups;
      if (literal) nodes.push(literal);
      else if (code) nodes.push(['code', {}, code]);
      else if (image) nodes.push(match[0]);
      else if (href) nodes.push(...link(inline(label, depth + 1), href));
      else if (strong) nodes.push(['strong', {}, ...inline(strong, depth + 1)]);
      else nodes.push(['em', {}, ...inline(em, depth + 1)]);
    }
    nodes.push(text.slice(end));
    return nodes.filter((node) => node !== '');
  }

  const item = /^[ \t]*([-*+]|\d{1,9}[.)])[ \t]+(.*)$/;
  const quote = /^[ \t]*> ?/;
  // As CommonMark has it, so that what a writer kept inside a code block does not come out of it here.
  const fenced = /^ {0,3}(`{3,}(?!.*`)|~{3,})/;
  const spaces = (line) => /^[ \t]*/.exec(line)[0].replace(/\t/g, '    ');
  const width = (line) => spaces(line).length;
  const less = (line, columns) => spaces(line).slice(columns) + line.replace(/^[ \t]+/, '');
  const ordered = (marker) => /^\d/.test(marker);
  const cells = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((cell) => cell.trim());

  const joined = (lines) => lines.flatMap((line, i) => (i ? [' ', ...inline(line)] : inline(line)));

  // What stands in an item or a quote is Markdown of its own. Eight deep is enough for people; below that it is shown as text.
  const within = (lines, depth) => (depth < 8 ? render(lines, depth + 1) : [['p', {}, ...joined(lines.map((line) => line.trim()))]]);

  function render(lines, depth) {
    const page = [];
    let place = page; // where the next block goes: the page, a row of columns or one column
    let paragraph = [];
    let columns = null;

    function flushParagraph() {
      if (paragraph.length) place.push(['p', {}, ...joined(paragraph)]);
      paragraph = [];
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const text = line.trim();
      const fence = fenced.exec(line);
      const heading = /^(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?$/.exec(text);
      const first = item.exec(line);
      const header = text.includes('|') && i + 1 < lines.length ? cells(text) : [];
      const separator = header.length ? cells(lines[i + 1]) : [];
      if (!text) flushParagraph();
      else if (fence) {
        flushParagraph();
        const marker = fence[1];
        const close = new RegExp('^ {0,3}' + marker[0] + '{' + marker.length + ',}[ \\t]*$');
        const code = [];
        while (++i < lines.length && !close.test(lines[i])) code.push(lines[i]);
        place.push(['pre', {}, ['code', {}, code.join('\n')]]);
      } else if (text === '::::columns') {
        flushParagraph();
        columns = ['div', { class: 'cols' }];
        page.push(columns);
        place = columns;
      } else if (columns && text === ':::col') {
        flushParagraph();
        place = ['div', {}];
        columns.push(place);
      } else if (columns && (text === ':::' || text === '::::')) {
        flushParagraph();
        if (place !== columns && text === ':::') place = columns;
        else {
          columns = null;
          place = page;
        }
      } else if (heading) {
        flushParagraph();
        place.push(['h' + heading[1].length, {}, ...inline(heading[2])]);
      } else if (header.length && header.length === separator.length && separator.every((cell) => /^:?-{3,}:?$/.test(cell))) {
        flushParagraph();
        const row = (cols, tag) => ['tr', {}, ...cols.map((cell) => [tag, {}, ...inline(cell)])];
        const rows = ['tbody', {}];
        place.push(['table', {}, ['thead', {}, row(header, 'th')], rows]);
        i++;
        while (i + 1 < lines.length && lines[i + 1].includes('|')) {
          const next = cells(lines[i + 1]);
          if (next.length !== header.length) break;
          rows.push(row(next, 'td'));
          i++;
        }
      } else if (quote.test(line)) {
        flushParagraph();
        const quoted = [line];
        while (i + 1 < lines.length && quote.test(lines[i + 1])) quoted.push(lines[++i]);
        place.push(['blockquote', {}, ...within(quoted.map((one) => one.replace(quote, '')), depth)]);
      } else if (first) {
        flushParagraph();
        const isOrdered = ordered(first[1]);
        const tag = isOrdered ? 'ol' : 'ul';
        const start = isOrdered ? Number.parseInt(first[1], 10) : 1;
        const items = [tag, start === 1 ? {} : { start: String(start) }];
        place.push(items);
        for (let next = first; next; next = item.exec(lines[i + 1] ?? '')) {
          if (ordered(next[1]) !== isOrdered) break;
          if (next !== first) i++;
          // What is indented under an item belongs to it: it is never an item of this list.
          const inner = width(lines[i]) + 2;
          let end = i + 1;
          for (let at = end; at < lines.length && (!lines[at].trim() || width(lines[at]) >= inner); at++) if (lines[at].trim()) end = at + 1;
          const under = lines.slice(i + 1, end).map((one) => less(one, inner));
          const own = fenced.test(next[2]) || quote.test(next[2]);
          items.push(['li', {}, ...(own ? within([next[2], ...under], depth) : [...inline(next[2]), ...(under.length ? within(under, depth) : [])])]);
          i = end - 1;
        }
      } else paragraph.push(text);
    }
    flushParagraph();
    return page;
  }

  function recordNode(node) {
    if (typeof node === 'string') return document.createTextNode(node);
    const [tag, attributes, ...children] = node;
    const element = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    element.append(...children.map(recordNode));
    return element;
  }


  window.recordMarkdown = (body) => render(body.replace(/\r\n?/g, '\n').split('\n'), 0);
  window.recordNode = recordNode;
})();
