// Record Markdown uses the lens kit's lx-md and cols markup.
// Only the parser emits HTML. Text and attribute values always pass through escape().
(function () {
  'use strict';
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escape = (text) => text.replace(/[&<>"']/g, (ch) => entities[ch]);
  const tokens = new RegExp([
    /\\(?<literal>[\\`*_![\]()|])/,
    /(?<ticks>`+)(?<code>.+?)\k<ticks>(?!`)/,
    /(?<image>!)?\[(?<label>[^\]\n]+)\]\((?<href>(?:[^\s()]|\([^\s()]*\))+)(?:[ \t]+(?:"[^"\n]*"|'[^'\n]*'))?[ \t]*\)/,
    /(?<bold>\*\*|__)(?<strong>[^*_].*?)\k<bold>/,
    /(?<![\w*_])(?<italic>\*|_)(?<em>[^\s*_].*?)\k<italic>(?![\w*_])/,
  ].map((pattern) => pattern.source).join('|'), 'g');

  function link(text, href) {
    if (/^https?:\/\//i.test(href)) {
      try {
        const url = new URL(href);
        return `<a href="${escape(url.href)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
      } catch {
        return text;
      }
    }
    if (!href.startsWith('/') || href.startsWith('//')) return text;
    try {
      const path = decodeURIComponent(href.split('#')[0]);
      if (path.endsWith('.md') && !/[\\?\u0000-\u001f]/.test(path) &&
          path.slice(1).split('/').every((part) => part && !part.startsWith('.'))) {
        return `<a class="int" href="#" data-open="${escape(path)}">${text}</a>`;
      }
    } catch { /* malformed percent encoding */ }
    return text;
  }

  function inline(text, depth = 0) {
    if (depth === 4) return escape(text);
    let html = '';
    let end = 0;
    for (const match of text.matchAll(tokens)) {
      html += escape(text.slice(end, match.index));
      end = match.index + match[0].length;
      const { literal, code, image, label, href, strong, em } = match.groups;
      if (literal) html += escape(literal);
      else if (code) html += `<code>${escape(code)}</code>`;
      else if (image) html += escape(match[0]);
      else if (href) html += link(inline(label, depth + 1), href);
      else if (strong) html += `<strong>${inline(strong, depth + 1)}</strong>`;
      else html += `<em>${inline(em, depth + 1)}</em>`;
    }
    return html + escape(text.slice(end));
  }

  const item = /^[ \t]*([-*+]|\d{1,9}[.)])[ \t]+(.*)$/;
  const ordered = (marker) => /^\d/.test(marker);
  const cells = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((cell) => cell.trim());

  function render(body) {
    const lines = body.replace(/\r\n?/g, '\n').split('\n');
    const html = [];
    let paragraph = [];
    let columns = false;
    let column = false;

    function flushParagraph() {
      if (paragraph.length) html.push(`<p>${paragraph.map((line) => inline(line)).join(' ')}</p>`);
      paragraph = [];
    }
    function closeColumn() {
      if (column) html.push('</div>');
      column = false;
    }
    function closeColumns() {
      closeColumn();
      if (columns) html.push('</div>');
      columns = false;
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const text = line.trim();
      const fence = /^(`{3,}|~{3,})/.exec(text);
      const heading = /^(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?$/.exec(text);
      const first = item.exec(line);
      const header = text.includes('|') && i + 1 < lines.length ? cells(text) : [];
      const separator = header.length ? cells(lines[i + 1]) : [];
      if (!text) flushParagraph();
      else if (fence) {
        flushParagraph();
        const marker = fence[0];
        const close = new RegExp('^' + marker[0] + '{' + marker.length + ',}$');
        const code = [];
        while (++i < lines.length && !close.test(lines[i].trim())) code.push(lines[i]);
        html.push(`<pre><code>${escape(code.join('\n'))}</code></pre>`);
      } else if (text === '::::columns') {
        flushParagraph();
        closeColumns();
        html.push('<div class="cols">');
        columns = true;
      } else if (columns && text === ':::col') {
        flushParagraph();
        closeColumn();
        html.push('<div>');
        column = true;
      } else if (columns && (text === ':::' || text === '::::')) {
        flushParagraph();
        if (column && text === ':::') closeColumn();
        else closeColumns();
      } else if (heading) {
        flushParagraph();
        const tag = 'h' + heading[1].length;
        html.push(`<${tag}>${inline(heading[2])}</${tag}>`);
      } else if (header.length && header.length === separator.length && separator.every((cell) => /^:?-{3,}:?$/.test(cell))) {
        flushParagraph();
        const row = (cols, tag) => '<tr>' + cols.map((cell) => `<${tag}>${inline(cell)}</${tag}>`).join('') + '</tr>';
        html.push('<table><thead>' + row(header, 'th') + '</thead><tbody>');
        i++;
        while (i + 1 < lines.length && lines[i + 1].includes('|')) {
          const next = cells(lines[i + 1]);
          if (next.length !== header.length) break;
          html.push(row(next, 'td'));
          i++;
        }
        html.push('</tbody></table>');
      } else if (first) {
        flushParagraph();
        const isOrdered = ordered(first[1]);
        const tag = isOrdered ? 'ol' : 'ul';
        const start = isOrdered ? Number.parseInt(first[1], 10) : 1;
        html.push(start === 1 ? `<${tag}>` : `<ol start="${start}">`);
        html.push(`<li>${inline(first[2])}</li>`);
        while (i + 1 < lines.length) {
          const next = item.exec(lines[i + 1]);
          if (!next || ordered(next[1]) !== isOrdered) break;
          html.push(`<li>${inline(next[2])}</li>`);
          i++;
        }
        html.push(`</${tag}>`);
      } else paragraph.push(text);
    }
    flushParagraph();
    closeColumns();
    return html.join('');
  }

  window.recordMarkdown = render;
})();
