// One headless Chrome spoken to over its own protocol, so that keys, the pointer and pasted text are those of a person and not
// events made by a script. No dependency: the protocol is JSON over a WebSocket.
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findChrome } from '../../std-wcag/lib/browser.ts';

type Reply = { id?: number; sessionId?: string; method?: string; params?: Record<string, unknown>; result?: Record<string, unknown>; error?: { message: string } };
type Listener = (method: string, params: Record<string, unknown>) => void;

export type Session = {
  send(method: string, params?: Record<string, unknown>): Promise<Record<string, any>>;
  listen(listener: Listener): void;
  close(): Promise<void>;
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

class Chrome {
  #id = 0;
  #waiting = new Map<number, { ok: (value: Record<string, unknown>) => void; no: (error: Error) => void }>();
  #listeners = new Map<string, Listener>();
  constructor(readonly socket: WebSocket, readonly stop: () => void) {
    socket.onmessage = ({ data }) => {
      const said = JSON.parse(String(data)) as Reply;
      if (said.id !== undefined) {
        const waiting = this.#waiting.get(said.id);
        this.#waiting.delete(said.id);
        said.error ? waiting?.no(new Error(said.error.message)) : waiting?.ok(said.result ?? {});
      } else if (said.sessionId && said.method) this.#listeners.get(said.sessionId)?.(said.method, said.params ?? {});
    };
    socket.onclose = () => { for (const { no } of this.#waiting.values()) no(new Error('the browser is gone')); this.#waiting.clear(); };
  }
  send(method: string, params: Record<string, unknown> = {}, sessionId?: string) {
    return new Promise<Record<string, any>>((ok, no) => {
      const id = ++this.#id;
      this.#waiting.set(id, { ok, no });
      this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }
  /** A new empty tab in a context of its own: nothing is left of the tab before. */
  async tab(): Promise<Session> {
    const { browserContextId } = await this.send('Target.createBrowserContext', { disposeOnDetach: true });
    const { targetId } = await this.send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true });
    return {
      send: (method, params) => this.send(method, params, sessionId as string),
      listen: (listener) => { this.#listeners.set(sessionId as string, listener); },
      close: async () => {
        this.#listeners.delete(sessionId as string);
        await this.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
      },
    };
  }
}

async function launch(): Promise<Chrome> {
  const file = findChrome();
  if (!file) throw new Error('no Chrome or Chromium: set CHROME to the path of one');
  const profile = mkdtempSync(join(tmpdir(), 'html-app-kit-'));
  const root = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  // A shell holds the browser and waits for its own input to end. That happens when `stop` closes it and also when this program is
  // gone in any way (`bun test` ends without the event `exit`), so no browser is ever left behind.
  const holder = Bun.spawn(['sh', '-c', 'profile=$1; shift; "$@" & read -r _; kill -9 $!; wait $! 2>/dev/null; rm -rf "$profile"', 'sh', profile, file, '--headless=new', ...root, '--disable-gpu', '--no-first-run',
    '--no-default-browser-check', '--hide-scrollbars', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-site-isolation-trials',
    // A sandboxed frame stays in the process of its page, so that one connection sees both.
    '--disable-features=IsolateOrigins,site-per-process,IsolateSandboxedIframes,Translate', '--window-size=1400,900', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'],
  { stdin: 'pipe', stdout: 'ignore', stderr: 'ignore' });
  holder.unref();
  const stop = () => { void holder.stdin.end(); };
  const port = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 400 && !(existsSync(port) && readFileSync(port, 'utf8').includes('\n')); i++) {
    await wait(25);
  }
  if (!existsSync(port)) { stop(); throw new Error(`the browser at ${file} did not start in ten seconds`); }
  const [at, path] = readFileSync(port, 'utf8').split('\n');
  const socket = new WebSocket(`ws://127.0.0.1:${at}${path}`);
  await new Promise((ok, no) => { socket.onopen = ok; socket.onerror = () => no(new Error('the browser does not answer')); });
  return new Chrome(socket, stop);
}

/** How long the browser waits for the next tab before it goes. */
const IDLE = 1500;
let running: Promise<Chrome> | undefined, tabs = 0, idle: ReturnType<typeof setTimeout> | undefined;

/** A tab of the one browser of this process. The browser goes a moment after the last tab is closed. */
export async function newTab(): Promise<Session> {
  clearTimeout(idle);
  tabs++;
  const from = (running ??= launch());
  try {
    const tab = await (await from).tab();
    return {
      ...tab,
      close: async () => {
        await tab.close();
        if (--tabs) return;
        idle = setTimeout(() => {
          if (running === from) running = undefined;
          void from.then((chrome) => { chrome.socket.close(); chrome.stop(); });
        }, IDLE);
      },
    };
  } catch (e) {
    tabs--;
    if (running === from) running = undefined;
    (await from.catch(() => undefined))?.stop();
    throw e;
  }
}
