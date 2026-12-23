// The host page: puts each page in a sandboxed frame as a layout does, answers what it asks, and plays the scenes the
// contract is about. Runs in the browser.
import type { Json, JsonObject, LensMessage, ShellMessage } from '../../contract-app/src/index.ts';
import type { Ask, FromHost, Look, Space, State, Step } from './tape.ts';

const MARK = ' <i data-from-a-title>x</i>';
const REVISION = 'r-1';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const object = (value: unknown): value is JsonObject => !!value && typeof value === 'object' && !Array.isArray(value);

/** Answers an action as a server of files and records does. */
function answer(space: Space, action: string, params: JsonObject): Json {
  const { collection, records = [] } = space;
  const titled = (meta: JsonObject, path: string) => String(meta.title ?? path.split('/').at(-1)!.replace(/\.md$/, '')) + MARK;
  if (space.answers && action in space.answers) return space.answers[action]!;
  if (action === 'space.info') return { title: 'Space', layout: null, lenses: [] };
  if (action === 'tree') return [
    ...(collection ? [{ path: collection.path, title: collection.title, type: 'Collection' }] : []),
    ...records.map(({ path, meta }) => ({ path, title: titled(meta, path), type: 'Record' })),
  ];
  if (action === 'records.list') return {
    collection: { title: collection?.title ?? '', properties: collection?.properties ?? {} },
    items: records.map(({ path, meta }) => ({ path, title: titled(meta, path), meta })),
  };
  if (action === 'records.read') {
    if (collection && params.path === collection.path) return { path: collection.path, meta: { title: collection.title, type: 'Collection', items: { path: collection.path.replace(/\.md$/, '') }, ...collection.meta }, body: '', revision: REVISION };
    const record = records.find(({ path }) => path === params.path);
    if (!record) throw new Error(`No record ${String(params.path)}`);
    return { path: record.path, meta: { ...record.meta, title: titled(record.meta, record.path) }, body: record.body ?? '', revision: REVISION };
  }
  throw new Error(`The host has no action ${action}`);
}

type Call = { action: string; params: JsonObject };

/** One page in a frame. `reply` answers a call or throws. */
function open(src: string, path: string, reply: (call: Call) => Json) {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.setAttribute('allow', 'fullscreen; clipboard-write');
  frame.style.cssText = 'width: 1200px; height: 800px; border: 0';
  const calls: Call[] = [];
  const asked = new Map<number, (state: State) => void>();
  let id = 0, ready: Promise<string> | undefined;
  const ask = (question: { probe: 'look' } | { probe: 'step'; step: Step }) => new Promise<State>((resolve, reject) => {
    const n = ++id;
    asked.set(n, resolve);
    setTimeout(() => reject(new Error('the page does not answer')), 5000);
    frame.contentWindow!.postMessage({ ...question, id: n } satisfies Ask, '*');
  });
  const look = () => ask({ probe: 'look' });
  const send = (message: ShellMessage | Json) => frame.contentWindow!.postMessage(message, '*');
  const hear = (event: MessageEvent) => {
    if (event.source !== frame.contentWindow) return;
    const message = event.data as (LensMessage & { probe?: undefined }) | { probe: number; state: State };
    if (!object(message)) return;
    if (message.probe !== undefined) return asked.get(message.probe as number)?.((message as unknown as { state: State }).state);
    const said = message as LensMessage;
    if (said.type === 'ready') ready ??= look().then((state) => state.text);
    else if (said.type === 'storage') send({ type: 'reply', id: said.id, result: null });
    else if (said.type === 'confirm') send({ type: 'reply', id: said.id, result: true });
    else if (said.type === 'call') {
      const call = { action: String(said.action), params: object(said.params) ? said.params : {} };
      calls.push(call);
      try { send({ type: 'reply', id: said.id, result: reply(call) }); } catch (e) { send({ type: 'reply', id: said.id, error: (e as Error).message }); }
    }
  };
  addEventListener('message', hear);
  const loaded = new Promise((resolve) => { frame.onload = resolve; });
  frame.src = `${src}?${new URLSearchParams({ path, theme: 'dark' })}`;
  document.body.append(frame);
  /** Waits until nothing was called and the text stood still for a moment. */
  const settled = async () => {
    await loaded;
    let last = '', still = 0;
    for (let i = 0; i < 60 && still < 4; i++) {
      await wait(50);
      const state = await look(), now = `${calls.length} ${state.theme} ${state.text}`;
      still = now === last ? still + 1 : 0;
      last = now;
    }
    return look();
  };
  return {
    frame, calls, look, send, settled,
    step: (step: Step) => ask({ probe: 'step', step }),
    /** What the page showed when it said `ready`; given three seconds to say it. */
    ready: async () => {
      for (let i = 0; i < 60 && !ready; i++) await wait(50);
      return ready ?? null;
    },
    close() { removeEventListener('message', hear); frame.remove(); },
  };
}

/** What two looks differ in, in words; null when in nothing. */
function difference(before: State, after: State): string | null {
  if (after.errors.length > before.errors.length) return `an error nobody caught, "${after.errors.at(-1)}"`;
  if (after.theme !== before.theme) return `the theme became ${after.theme ?? 'light'}`;
  if (after.text !== before.text) return 'the text is another one';
  return null;
}

/** A window that is not the host sends the messages of a host. */
async function stranger(index: number) {
  const other = document.createElement('iframe');
  other.setAttribute('sandbox', 'allow-scripts');
  other.setAttribute('allow', 'fullscreen; clipboard-write');
  const messages: ShellMessage[] = [{ type: 'theme', theme: 'dark' }, { type: 'focus', path: '/nowhere.md' }, ...[1, 2, 3, 4].map((id) => ({ type: 'reply' as const, id, error: 'a stranger answers' }))];
  other.srcdoc = `<script>for (const m of ${JSON.stringify(messages)}) parent.frames[${index}].postMessage(m, '*')</script>`;
  const loaded = new Promise((resolve) => { other.onload = resolve; });
  document.body.append(other);
  await loaded;
  await wait(100);
  other.remove();
}

async function see({ src, space, change }: Look): Promise<FromHost> {
  const path = space.path ?? space.collection?.path ?? '/';
  const plain = (call: Call) => answer(space, call.action, call.params);

  const page = open(src, path, plain);
  const drawn = await page.settled();
  const ready = await page.ready();
  const first = drawn.first, markup = drawn.markup;
  page.send({ type: 'theme', theme: 'light' });
  const light = await page.settled();
  for (const message of [null, 7, 'text', { type: 'a-type-nobody-knows', path: '/' }, { type: 'reply', id: 9999, result: null }] as Json[]) page.send(message);
  const unknown = difference(light, await page.settled());
  const quiet = await page.settled();
  await stranger(0);
  const strange = difference(quiet, await page.settled());
  const before = page.calls.length, shows = page.calls.some((c) => c.action === 'tree' || c.action.startsWith('records.'));
  page.send({ type: 'changed', path });
  await wait(400);
  const last = await page.settled();
  const framed = {
    ready, text: last.text, errors: last.errors, calls: [...new Set(page.calls.map((c) => c.action))], markup,
    theme: { first, sent: light.theme }, unknown, stranger: strange, reread: shows ? page.calls.length > before : null,
  };
  page.close();

  const denied = open(src, path, () => { throw new Error('The host refuses'); });
  const after = await denied.settled();
  const refused = { ready: await denied.ready() !== null, text: after.text, errors: after.errors };
  denied.close();
  if (!change) return { framed, refused };

  let made: Call | undefined;
  const reads = new Set(['read', 'list', 'info', 'tree', 'tools', 'search']);
  const edited = open(src, path, (call) => {
    if (reads.has(call.action.split('.').at(-1)!)) return plain(call);
    made = call;
    throw new Error(JSON.stringify({ kind: 'conflict', revision: 'r-2', text: 'another text' }));
  });
  await edited.settled();
  let shown = await edited.look();
  for (const step of change) {
    shown = await edited.look();
    const { missing } = await edited.step(step);
    if (missing) throw new Error(`the page has no ${missing} to act on`);
  }
  const told = await edited.settled();
  edited.close();
  return { framed, refused, change: { action: made?.action ?? null, params: made?.params ?? {}, revision: REVISION, before: shown.text, after: told.text, errors: told.errors } };
}

const report = (body: unknown) => fetch('/__app/seen', { method: 'POST', body: JSON.stringify(body) });
try {
  const looks = (await (await fetch('/__app/looks')).json()) as Look[];
  const seen: FromHost[] = [];
  for (const look of looks) {
    try { seen.push(await see(look)); } catch (e) { throw new Error(`${look.file}: ${(e as Error).message}`); }
  }
  await report({ seen });
} catch (e) { await report({ error: (e as Error).message }); }
