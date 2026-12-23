// A page of a package in front of a host, with the hands of a person on it: real keys, a real pointer, pasted text, pictures of
// the screen. The page stands in the sandboxed frame every layout gives it; the host is a space in memory (space.ts). `openPage` is
// one page in front of a small host; `openSpace` is the whole space in a real layout, as a person has it.
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, extname, join, normalize, resolve } from 'node:path';
import type { Json, JsonObject } from '../../contract-app/src/index.ts';
import { newTab, type Session } from './chrome.ts';
import { MemorySpace } from './space.ts';

export { MemorySpace, split } from './space.ts';

export type OpenOptions = {
  /** The page inside the package, such as `lens/page.html`. */
  file: string;
  /** The path the page is opened on. */
  path: string;
  /** Whole Markdown files by their path, or a space made before. */
  space: MemorySpace | Record<string, string>;
  /** What `space.info` says beside the name: `{ lenses: [...] }`. */
  info?: JsonObject;
  theme?: 'light' | 'dark';
  width?: number; height?: number;
  /** More of the address, such as `&view=board`. */
  query?: string;
  /** Without a host: the page opened by itself. */
  alone?: boolean;
  /** Whether to wait for the page to say `ready`; true unless said. */
  ready?: boolean;
  /** Milliseconds to wait for what must come; 5,000 unless said. */
  patience?: number;
};

/** The whole space: the layout chooses the lens of `path` among `info.lenses`, unless `lens` names one. */
export type SpaceOptions = Omit<OpenOptions, 'file' | 'alone' | 'query' | 'ready'> & { layout: string; lens?: string };

export type At = string | { x: number; y: number };
export type Box = { x: number; y: number; width: number; height: number };

const KEYS: Record<string, [code: string, number, string?]> = {
  Enter: ['Enter', 13, '\r'], Tab: ['Tab', 9], Escape: ['Escape', 27], Backspace: ['Backspace', 8], Delete: ['Delete', 46], ' ': ['Space', 32, ' '],
  ArrowLeft: ['ArrowLeft', 37], ArrowUp: ['ArrowUp', 38], ArrowRight: ['ArrowRight', 39], ArrowDown: ['ArrowDown', 40],
  Home: ['Home', 36], End: ['End', 35], PageUp: ['PageUp', 33], PageDown: ['PageDown', 34],
};
const MODIFIERS: Record<string, number> = { Alt: 1, Control: 2, Meta: 4, Shift: 8 };
/** The shortcuts the browser itself turns into an act of editing, which it does not do for keys sent this way. */
const COMMANDS: Record<string, string> = { 'Control+a': 'selectAll', 'Control+z': 'undo', 'Control+Shift+Z': 'redo', 'Control+y': 'redo', 'Control+c': 'copy', 'Control+x': 'cut', 'Control+v': 'paste' };

const HOST = (src: string) => `<!doctype html><meta charset="utf-8"><title>host</title><style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%;display:block}</style>
<iframe id="page" sandbox="allow-scripts" allow="fullscreen; clipboard-write" src="${src.replaceAll('&', '&amp;')}"></iframe><script>
  const page = document.getElementById('page'), kept = {}, send = (m) => page.contentWindow.postMessage(m, '*');
  window.said = []; window.send = send;
  addEventListener('message', async ({ source, data }) => {
    if (source !== page.contentWindow || !data || typeof data !== 'object') return;
    window.said.push(data);
    if (data.type === 'storage') { if ('value' in data) kept[data.key] = data.value; send({ type: 'reply', id: data.id, result: kept[data.key] ?? null }); }
    if (data.type === 'confirm') send({ type: 'reply', id: data.id, result: true });
    if (data.type !== 'call') return;
    const answer = await (await fetch('/__host/call', { method: 'POST', body: JSON.stringify({ action: data.action, params: data.params ?? {} }) })).json();
    send({ type: 'reply', id: data.id, ...answer });
    if (data.action === 'records.write' && !answer.error) send({ type: 'changed', path: data.params.path });
  });
</script>`;

/** The frame a person sees: a layout keeps others alive and hides them. */
const ON_SCREEN = `[...document.querySelectorAll('iframe')].find((f) => f.classList.contains('on') || !f.hasAttribute('aria-hidden'))`;

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class Opened {
  constructor(readonly space: MemorySpace, readonly address: string, private tab: Session, private server: { stop(close?: boolean): unknown }, private context: () => number | undefined | Promise<number | undefined>, readonly errors: string[], private patience: number, private stream?: (event: string) => void) {}

  /** Runs a function inside the page and gives what it returned. Its arguments must be JSON. */
  async run<T>(work: string | ((...args: any[]) => T | Promise<T>), ...args: unknown[]): Promise<T> {
    let contextId = await this.context();
    for (let i = 0; contextId === undefined && i < 200; i++) { await wait(25); contextId = await this.context(); }
    const expression = typeof work === 'string' ? work : `(${work})(...${JSON.stringify(args)})`;
    const said = await this.tab.send('Runtime.evaluate', { expression, contextId, awaitPromise: true, returnByValue: true, userGesture: true });
    if (said.exceptionDetails) throw new Error(said.exceptionDetails.exception?.description ?? said.exceptionDetails.text);
    return said.result.value as T;
  }
  /** Runs an expression in the window of the host: the layout, or the small page around the frame. */
  async host<T>(expression: string): Promise<T> {
    return (await this.tab.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value as T;
  }
  /** Waits until the function gives something true, and gives it back. */
  async until<T>(work: string | ((...args: any[]) => T), ...args: unknown[]): Promise<NonNullable<T>> {
    let last: unknown;
    for (const end = performance.now() + this.patience; performance.now() < end;) {
      try { const now = await this.run(work as (...a: any[]) => T, ...args); if (now) return now as NonNullable<T>; last = now; } catch (e) { last = (e as Error).message; }
      await wait(25);
    }
    throw new Error(`it did not come in ${this.patience} ms: ${typeof work === 'string' ? work : work.toString().slice(0, 160)}; last: ${JSON.stringify(last)}`);
  }
  text(): Promise<string> { return this.run(() => document.body.innerText); }
  /** What the page told its host, the messages in order; none while the host itself is still opening. */
  said(): Promise<Record<string, Json>[]> { return this.host('window.said ?? []'); }
  /** Sends a message of a host to the page. */
  async tell(message: JsonObject): Promise<void> { await this.host(`(window.send ?? ((m) => { for (const f of document.querySelectorAll('iframe')) f.contentWindow.postMessage(m, '*'); }))(${JSON.stringify(message)})`); await wait(30); }
  /** Another person or program writes a file; the page is told. In a whole space the stream of the server says it, as it is. */
  async elsewhere(path: string, text: string): Promise<void> {
    this.space.files.set(path, text);
    if (!this.stream) return this.tell({ type: 'changed', path });
    this.stream(`event: change\ndata: ${JSON.stringify({ paths: [path], collections: [] })}\n\n`); await wait(30);
  }

  /** The box of the first element of a selector, or of the first text that holds the words after `text=`. */
  box(at: string): Promise<Box> {
    return this.until((at: string) => {
      let found: Element | Range | null = null;
      if (at.startsWith('text=')) {
        const words = at.slice(5), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let node = walk.nextNode() as Text | null; node && !found; node = walk.nextNode() as Text | null) {
          const start = node.data.indexOf(words);
          if (start < 0 || /^(SCRIPT|STYLE)$/.test(node.parentElement!.tagName)) continue;
          const range = document.createRange();
          range.setStart(node, start); range.setEnd(node, start + words.length);
          if (range.getClientRects().length) found = range;
        }
      } else found = document.querySelector(at);
      if (!found) return null;
      const element = 'closest' in found ? found : found.startContainer.parentElement!;
      const seen = found.getBoundingClientRect();
      if (seen.bottom < 0 || seen.top > innerHeight || seen.right < 0 || seen.left > innerWidth) element.scrollIntoView({ block: 'center', inline: 'center' });
      const { x, y, width, height } = found.getBoundingClientRect();
      return width || height ? { x, y, width, height } : null;
    }, at).catch(() => { throw new Error(`nothing is seen on the page at \`${at}\``); });
  }
  async #point(at: At) {
    if (typeof at !== 'string') return at;
    const { x, y, width, height } = await this.box(at), frame = await this.host<{ x: number; y: number }>(`(() => { const f = ${ON_SCREEN}, r = f && f.getBoundingClientRect(); return { x: r ? r.x : 0, y: r ? r.y : 0 }; })()`);
    return { x: frame.x + x + width / 2, y: frame.y + y + height / 2 };
  }
  #mouse(type: string, { x, y }: { x: number; y: number }, more: Record<string, unknown> = {}) { return this.tab.send('Input.dispatchMouseEvent', { type, x, y, ...more }); }
  async hover(at: At) { await this.#mouse('mouseMoved', await this.#point(at)); }
  /** Presses the pointer once. `count: 2` is a double press; `held` are the keys kept down, such as `Shift`. */
  async click(at: At, { count = 1, button = 'left', held = '' }: { count?: number; button?: 'left' | 'right'; held?: string } = {}) {
    const point = await this.#point(at), modifiers = held.split('+').reduce((sum, key) => sum + (MODIFIERS[key] ?? 0), 0);
    await this.#mouse('mouseMoved', point, { modifiers });
    for (let n = 1; n <= count; n++) {
      await this.#mouse('mousePressed', point, { button, clickCount: n, modifiers });
      await this.#mouse('mouseReleased', point, { button, clickCount: n, modifiers });
    }
    await wait(20);
  }
  /** Drags from one place to another in some steps. */
  async drag(from: At, to: At, { steps = 8, held = '', drop = true }: { steps?: number; held?: string; drop?: boolean } = {}) {
    const start = await this.#point(from), end = await this.#point(to), modifiers = held.split('+').reduce((sum, key) => sum + (MODIFIERS[key] ?? 0), 0);
    await this.#mouse('mouseMoved', start, { modifiers });
    await this.#mouse('mousePressed', start, { button: 'left', clickCount: 1, modifiers });
    for (let i = 1; i <= steps; i++) await this.#mouse('mouseMoved', { x: start.x + (end.x - start.x) * i / steps, y: start.y + (end.y - start.y) * i / steps }, { button: 'left', buttons: 1, modifiers });
    if (drop) await this.#mouse('mouseReleased', end, { button: 'left', clickCount: 1, modifiers });
    await wait(20);
  }
  async wheel(at: At, deltaX: number, deltaY: number, held = '') {
    await this.#mouse('mouseWheel', await this.#point(at), { deltaX, deltaY, modifiers: held.split('+').reduce((sum, key) => sum + (MODIFIERS[key] ?? 0), 0) });
    await wait(40);
  }
  /** Types a text key by key; a line break is Enter. */
  async type(text: string) {
    for (const letter of text) {
      if (letter === '\n') { await this.press('Enter'); continue; }
      await this.tab.send('Input.dispatchKeyEvent', { type: 'keyDown', text: letter, unmodifiedText: letter, key: letter });
      await this.tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: letter });
    }
    await wait(20);
  }
  /** Presses a key with those held down: `Enter`, `Control+z`, `Control+Shift+Z`, `Alt+ArrowUp`. */
  async press(chord: string) {
    const parts = chord === '+' ? ['+'] : chord.split('+'), key = parts.pop()!, modifiers = parts.reduce((sum, name) => sum + (MODIFIERS[name] ?? 0), 0);
    const [code, number, text] = KEYS[key] ?? [/^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : /^\d$/.test(key) ? `Digit${key}` : key, key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0, key.length === 1 ? key : undefined];
    const command = COMMANDS[chord], says = modifiers & 7 ? undefined : text;
    await this.tab.send('Input.dispatchKeyEvent', { type: says ? 'keyDown' : 'rawKeyDown', key, code, windowsVirtualKeyCode: number, modifiers, ...(says ? { text: says } : {}), ...(command ? { commands: [command] } : {}) });
    await this.tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: number, modifiers });
    await wait(20);
  }
  /** Puts text into the clipboard of the page's own paste event, as Ctrl+V does. */
  async paste(text: string, more: Record<string, string> = {}) {
    await this.run((kinds: Record<string, string>) => {
      const data = new DataTransfer();
      for (const [kind, value] of Object.entries(kinds)) data.setData(kind, value);
      const target = document.activeElement ?? document.body;
      const taken = !target.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
      if (!taken) document.execCommand('insertText', false, kinds['text/plain']);
    }, { 'text/plain': text, ...more });
    await wait(20);
  }
  async resize(width: number, height: number, ratio = 1) {
    await this.tab.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: ratio, mobile: false });
    await wait(60);
  }
  async theme(theme: 'light' | 'dark') { await this.tell({ type: 'theme', theme }); }
  /** What a screen reader is told of the page: roles with their names. */
  async spoken(): Promise<{ role: string; name: string; value: string; focused: boolean }[]> {
    const { frameTree } = await this.tab.send('Page.getFrameTree');
    const frameId = frameTree.childFrames?.[0]?.frame.id ?? frameTree.frame.id;
    const { nodes } = await this.tab.send('Accessibility.getFullAXTree', { frameId });
    return (nodes as any[]).filter((n) => !n.ignored).map((n) => ({
      role: String(n.role?.value ?? ''), name: String(n.name?.value ?? ''), value: String(n.value?.value ?? ''), focused: !!n.properties?.some((p: any) => p.name === 'focused' && p.value.value),
    }));
  }
  /** Writes a picture of the window. `ratio: 2` for one a person will see. */
  async picture(file: string, { width, height, ratio = 1 }: { width?: number; height?: number; ratio?: number } = {}) {
    const now = await this.host<{ w: number; h: number }>('({ w: innerWidth, h: innerHeight })');
    await this.resize(width ?? now.w, height ?? now.h, ratio);
    await Bun.write(file, Buffer.from((await this.tab.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    return file;
  }
  /** The page as a PDF, laid out for paper. Only a page opened `alone` prints whole. */
  async pdf(file: string, options: Record<string, unknown> = {}) {
    await Bun.write(file, Buffer.from((await this.tab.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, ...options })).data, 'base64'));
    return file;
  }
  async close() { await this.tab.close(); this.server.stop(true); }
}

/** What serves a space in memory: the packages beside `root`, the look of a space that has chosen none, and the answers of its host. */
function serve(root: string, kept: MemorySpace, page: (pathname: string) => string | undefined, listeners = new Set<ReadableStreamDefaultController<string>>()) {
  // As `shtuk serve` gives it: a page that leans on the look of its own fallback is seen here as people see it.
  const kit: Record<string, string> = { 'style.css': 'style-desktop/style.css', 'components.css': 'components-kit/components.css' };
  return Bun.serve({
    port: 0, hostname: '127.0.0.1', idleTimeout: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url), own = page(pathname);
      if (own !== undefined) return new Response(own, { headers: { 'content-type': TYPES['.html']! } });
      if (pathname === '/__host/call' || pathname === '/_api') {
        const { action, params, do: named, ...rest } = await request.json() as { action?: string; params?: JsonObject; do?: string };
        if (kept.slow) await wait(kept.slow);
        try { return Response.json({ result: kept.answer(action ?? named ?? '', params ?? rest as JsonObject) }); } catch (e) { return Response.json({ error: (e as Error).message }); }
      }
      if (pathname === '/_events') {
        let one: ReadableStreamDefaultController<string>;
        return new Response(new ReadableStream<string>({ start(c) { listeners.add(one = c); c.enqueue(': open\n\n'); }, cancel() { listeners.delete(one); } }), { headers: { 'content-type': 'text/event-stream' } });
      }
      // What a package has in `pages/` is laid into the project and is not served with its other files.
      if (/^\/_pkg\/[^/]+\/pages\//.test(pathname)) return new Response(null, { status: 404 });
      const inside = pathname.startsWith('/_kit/') ? kit[pathname.slice(6)] : pathname.startsWith('/_pkg/') ? decodeURIComponent(pathname.slice(6)) : undefined;
      const found = inside && join(root, normalize(inside));
      if (!found || !found.startsWith(root) || !extname(found) || !existsSync(found)) return new Response(null, { status: 404 });
      const type = TYPES[extname(found)];
      return new Response(type ? readFileSync(found) : Bun.file(found), type ? { headers: { 'content-type': type } } : undefined);
    },
  });
}

/** A new tab, with the mistakes of its pages and the frame each piece of script runs in. */
async function watched(width: number, height: number) {
  const tab = await newTab(), errors: string[] = [], contexts = new Map<number, string>(), frames: string[] = [];
  tab.listen((method, params: any) => {
    if (method === 'Runtime.executionContextCreated' && params.context.auxData?.isDefault) contexts.set(params.context.id, params.context.auxData.frameId);
    if (method === 'Runtime.executionContextDestroyed') contexts.delete(params.executionContextId);
    if (method === 'Runtime.executionContextsCleared') contexts.clear();
    if (method === 'Page.frameAttached') frames.push(params.frameId);
    if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
  });
  for (const domain of ['Page', 'Runtime', 'DOM']) await tab.send(`${domain}.enable`);
  await tab.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await tab.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  return { tab, errors, contexts, frames };
}
/** The first picture is on the screen. */
const drawn = (opened: Opened) => opened.run(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

/** Opens a page of the package in `dir` in front of a host, and waits until it is drawn. */
export async function openPage(dir: string, { file, path, space, info, theme = 'light', width = 1200, height = 800, query = '', alone = false, ready = true, patience = 5000 }: OpenOptions): Promise<Opened> {
  const at = resolve(dir), kept = space instanceof MemorySpace ? space : new MemorySpace(space, info);
  const address = `/_pkg/${basename(at)}/${file}?${new URLSearchParams({ path, theme })}${query}`;
  const server = serve(dirname(at), kept, (pathname) => (pathname === '/__host' ? HOST(address) : undefined)), base = `http://127.0.0.1:${server.port}`;
  const { tab, errors, contexts, frames } = await watched(width, height), whole = (await tab.send('Page.getFrameTree')).frameTree.frame.id as string;
  await tab.send('Page.navigate', { url: alone ? base + address : `${base}/__host` });
  const opened = new Opened(kept, base + address, tab, server, () => [...contexts].findLast(([, f]) => f === (alone ? whole : frames[0]))?.[0], errors, patience);
  try {
    if (alone) await opened.until(() => document.readyState === 'complete' && location.protocol !== 'about:');
    else if (ready) {
      const isReady = async () => (await opened.said()).some((m) => m.type === 'ready');
      for (const end = performance.now() + 2 * patience; !(await isReady()) && performance.now() < end;) await wait(25);
      if (!(await isReady())) throw new Error(`the page never said ready${errors.length ? `: ${errors[0]}` : ''}`);
    }
    await drawn(opened);
  } catch (e) { await opened.close(); throw e; }
  return opened;
}

/**
 * Opens a space in a real layout, `packages` being the folder where all packages lie. The hands then work in the frame that is on
 * the screen, also after the person went on to another page; `host` runs in the layout itself.
 */
export async function openSpace(packages: string, { layout, lens, path, space, info, theme = 'light', width = 1200, height = 800, patience = 5000 }: SpaceOptions): Promise<Opened> {
  const root = resolve(packages), kept = space instanceof MemorySpace ? space : new MemorySpace(space, { layout: { package: layout, file: 'shell.html' }, events: '_events', ...info });
  const shell = `/_pkg/${layout}/shell.html`, address = `${shell}?${new URLSearchParams({ path, ...(lens ? { lens } : {}) })}`;
  const page = readFileSync(join(root, layout, 'shell.html'), 'utf8').replace('{{space:mount}}', () => readFileSync(join(root, 'layout-basic/space-mount.inc'), 'utf8'))
    .replace(/{{[^}]*}}/g, '').replace('<head>', `<head><script>localStorage.setItem('lx-theme', ${JSON.stringify(theme)})</script>`);
  const listeners = new Set<ReadableStreamDefaultController<string>>(), server = serve(root, kept, (pathname) => (pathname === shell ? page : undefined), listeners), base = `http://127.0.0.1:${server.port}`;
  const { tab, errors, contexts } = await watched(width, height), whole = (await tab.send('Page.getFrameTree')).frameTree.frame.id as string;
  const seen = async (): Promise<number | undefined> => {
    const { result } = await tab.send('Runtime.evaluate', { expression: ON_SCREEN });
    if (!result?.objectId) return undefined;
    const { node } = await tab.send('DOM.describeNode', { objectId: result.objectId });
    return [...contexts].findLast(([, f]) => f === node.frameId && f !== whole)?.[0];
  };
  await tab.send('Page.navigate', { url: base + address });
  const opened = new Opened(kept, base + address, tab, server, seen, errors, patience, (event) => { for (const one of listeners) one.enqueue(event); });
  try { await opened.until(() => document.readyState === 'complete' && location.protocol !== 'about:'); await drawn(opened); } catch (e) { await opened.close(); throw e; }
  return opened;
}
