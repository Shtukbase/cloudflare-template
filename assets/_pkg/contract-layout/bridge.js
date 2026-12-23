// The shell's side of the lens protocol. A shell calls `holdLens` for each lens frame it makes, answers only what `fromLens`
// lets through, and hands the rest to `lensRequest`.
//
// Why: the window of a frame stays the same when the page in it goes to another address, also to another server. A check of
// the sender alone would let that page speak with the trust of the lens: read the whole space and write to it.

const base = location.pathname.includes('/_pkg/') ? location.pathname.split('/_pkg/')[0] + '/' : new URL('.', location.href).pathname;

// The browser lets a frame of this page show files of the packages and nothing else, whoever starts the navigation.
// Loading this file is enough. A policy cannot name a host written as an IPv6 address, there `'self'` has to do, nor a path in a
// scheme of an application's own.
const packages = !/^https?:$/.test(location.protocol) ? location.protocol : location.hostname.startsWith('[') ? "'self'"
  : new URL(base + '_pkg/', location.href).href.replace(/;/g, '%3B').replace(/,/g, '%2C');
const policy = document.createElement('meta');
policy.setAttribute('http-equiv', 'Content-Security-Policy');
policy.setAttribute('content', `frame-src ${packages}`);
document.head.append(policy);

const held = new WeakMap();

/**
 * Keeps a frame to the lens it was made for. Call it before the frame gets its address. When another page comes into the
 * frame, a notice takes its place and `left(notice)` runs once; the button of the notice runs `again`.
 */
export function holdLens(frame, { left, again }) {
  const lens = { page: undefined, loads: 0, left, again };
  held.set(frame, lens);
  frame.addEventListener('load', () => {
    // A frame that is put on the page before it has an address loads an empty document first.
    if (!frame.hasAttribute('src') && !frame.hasAttribute('srcdoc')) return;
    if (++lens.loads > 1) release(frame, lens);
  });
}

/**
 * Whether the lens itself sent this message. `lens.js` puts one secret of its page into every message, the first of them
 * before anything else runs in the page, so a page that comes later cannot know it.
 */
export function fromLens(frame, message) {
  const lens = held.get(frame);
  if (!lens || !message || typeof message !== 'object') return false;
  const page = message.page ?? null;
  if (lens.page === undefined) lens.page = page;
  if (lens.page === page) return true;
  release(frame, lens);
  return false;
}

function release(frame, { left, again }) {
  if (!held.delete(frame)) return;
  writing.delete(frame.contentWindow);
  const notice = document.createElement('div');
  notice.className = frame.className;
  notice.setAttribute('data-lens-left', '');
  notice.setAttribute('role', 'alert');
  if (frame.hasAttribute('aria-hidden')) notice.setAttribute('aria-hidden', frame.getAttribute('aria-hidden'));
  notice.style.cssText = 'display: grid; place-content: center; justify-items: center; gap: 12px; padding: 24px; text-align: center; color: var(--lx-muted); font-size: 14px';
  const words = document.createElement('p');
  words.style.margin = '0';
  words.textContent = 'Линза открыла в своей рамке другой адрес. Доступ к пространству для этой рамки закрыт.';
  const button = document.createElement('button');
  button.className = 'lx-btn outline';
  button.textContent = 'Открыть линзу заново';
  button.addEventListener('click', again);
  notice.append(words, button);
  frame.replaceWith(notice);
  left(notice);
}

// Call only for a message that `fromLens` let through.
export function lensRequest(source, message, { api, pkg, active, afterWrite, afterInstall }) {
  const reply = (result) => source.postMessage({ type: 'reply', id: message.id, result }, '*');
  if (message.type === 'call') {
    const { action, params } = message;
    if (typeof action !== 'string') return;
    api(action, params).then((result) => {
      reply(result);
      if (action === 'records.write') afterWrite(params?.path);
      if (action === 'packages.install' || action === 'project.create') afterInstall();
    }, (error) => source.postMessage({
      type: 'reply', id: message.id, error: String(error?.message || error)
    }, '*'));
  } else if (message.type === 'confirm' && typeof message.message === 'string') {
    reply(active && window.confirm(message.message));
  } else if (message.type === 'storage' && typeof message.key === 'string') {
    const key = 'shtuk.lens.' + pkg + '.' + message.key;
    let result = null;
    try {
      if ('value' in message) localStorage.setItem(key, JSON.stringify(message.value));
      else result = JSON.parse(localStorage.getItem(key));
    } catch { /* Storage may be blocked or full. */ }
    reply(result);
  } else if (message.type === 'changed' && message.what === 'packages') {
    afterInstall();
  } else if (message.type === 'unsaved') {
    if (message.on === true) writing.add(source); else writing.delete(source);
    if (writing.size) window.addEventListener('beforeunload', askToStay); else window.removeEventListener('beforeunload', askToStay);
  }
}

// The windows of the lenses with words that are not in the space yet. A frame cannot hold the page that is being closed, the shell can:
// the browser asks the person, and what was written is saved in the meantime. A closed frame keeps nobody.
const writing = new Set();
function askToStay(event) {
  if ([...writing].some((lens) => !lens.closed)) event.preventDefault();
}
/** Whether the lens in this frame still has words to save: such a frame is not thrown away to make room. */
export const isWriting = (frame) => writing.has(frame.contentWindow);

/**
 * The stream of changes of a space, which `space.info` names in `events`. A lens in its sandbox has none and hears of a change from the
 * shell: `post` gives a message to every lens, `refresh` reads the tree again. The function returned says whether the stream is open;
 * while it is not, the shell asks for the tree now and then.
 */
export function watchChanges(events, { post, refresh }) {
  let open = false;
  if (events !== '_events' || typeof EventSource !== 'function') return () => false;
  const stream = new EventSource(base + events);
  stream.addEventListener('open', () => { open = true; refresh(); });
  stream.addEventListener('error', () => { open = false; });
  stream.addEventListener('change', (event) => {
    let data;
    try { data = JSON.parse(event.data); } catch { return; }
    post({ type: 'invalidate', paths: data.paths || [], collections: data.collections || [] });
    refresh(false);
  });
  window.addEventListener('pagehide', (event) => { if (!event.persisted) stream.close(); });
  return () => open;
}

/**
 * Two lenses of one page follow each other in the place where the person reads: a lens says the heading in sight by `shtuk.at`, the
 * shell keeps it as `at` of that lens, and the one that comes next is sent there. `before` and `now` are records {el, path, at}.
 */
export function keepPlace(before, now) {
  if (before && before !== now && before.path === now.path && typeof before.at === 'string') now.el.contentWindow?.postMessage({ type: 'part', part: before.at }, '*');
}

// A lens cannot open an address outside the space: its frame has no windows, and an address can carry data out. It asks by
// `shtuk.open('https://…')`; a person sees the whole address and presses the link. True when the message was about such an address.
export function openOutside(address, { active = true, document: page = document } = {}) {
  let url;
  try { url = new URL(address); } catch { return false; }
  if (!/^(https?|mailto|tel):$/.test(url.protocol)) return false;
  if (!active || page.querySelector('dialog.outside')) return true;
  const russian = page.documentElement.lang === 'ru', make = (tag, words, more) => Object.assign(page.createElement(tag), { textContent: words }, more);
  const dialog = make('dialog', '', { className: 'outside' }), row = make('p', ''), close = () => { dialog.close(); dialog.remove(); };
  dialog.style.cssText = 'max-width:min(30rem,calc(100vw - 2rem));padding:20px;border:1px solid var(--border,var(--line));border-radius:8px;background:var(--card,var(--panel));color:var(--foreground,var(--ink));font:400 14px/1.5 var(--font-sans,var(--font));box-shadow:var(--shadow-lg,var(--shadow))';
  row.style.cssText = 'display:flex;gap:12px;align-items:center;margin:16px 0 0';
  const go = make('a', russian ? 'Открыть в новой вкладке' : 'Open in a new tab', { href: url.href, target: '_blank', rel: 'noopener noreferrer' });
  const where = make('p', url.href); where.style.cssText = 'margin:8px 0 0;overflow-wrap:anywhere;color:var(--muted-foreground,var(--lx-muted))';
  const head = make('p', russian ? 'Адрес вне этого пространства' : 'An address outside this space'); head.style.cssText = 'margin:0;font-weight:600';
  const stay = make('button', russian ? 'Остаться' : 'Stay', { type: 'button' }); stay.style.cssText = 'font:inherit;padding:4px 10px;border:1px solid var(--border,var(--line));border-radius:6px;background:transparent;color:inherit;cursor:pointer';
  go.style.cssText = 'font-weight:600;color:var(--primary,var(--lx-accent))';
  go.addEventListener('click', () => setTimeout(close)); stay.addEventListener('click', close); dialog.addEventListener('close', () => dialog.remove());
  row.append(go, stay); dialog.append(head, where, row); page.body.append(dialog); dialog.showModal();
  return true;
}

// Compare shells and standalone kit pages using the same stored theme.
export function watchTheme(apply) {
  window.addEventListener('storage', (event) => {
    if (event.key === 'lx-theme') {
      apply(event.newValue || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
    }
  });
}
