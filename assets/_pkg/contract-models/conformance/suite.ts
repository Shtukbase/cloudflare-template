// The conformance suite of contract-models (package format 1, checks.md section 4). Behind the follower the adapter puts
// a stand-in that plays `script`: each model of the script behaves in one way. `provider.ts` plays it in the OpenAI
// format; a follower with another format brings its own player.
import type { Completion, CompletionDelta, CompletionModels } from '../src/index.ts';

type Play =
  /** What a model streams, and how it ends: a finish reason, a cut, an error in the stream, or silence. */
  | { deltas: CompletionDelta[]; then: 'stop' | 'tool_calls' | 'cut' | 'error' | 'wait'; usage?: { prompt_tokens: number; completion_tokens: number } }
  /** The provider refuses with this status, and the text of its refusal holds the key. */
  | { refuse: number };

export const script = {
  'example-words': { deltas: [{ reasoning_content: 'Think ' }, { reasoning_content: 'first.' }, { content: 'Gr\u00fc\u00dfe, ' }, { content: '\u5408\u540c \ud83d\udcce' }, { content: '\nend' }], then: 'stop', usage: { prompt_tokens: 12, completion_tokens: 5 } },
  'example-unmeasured': { deltas: [{ content: 'Fine' }], then: 'stop' },
  // The first call has the index 1, as gateways number them that count the text as a part.
  'example-tools': {
    deltas: [
      { tool_calls: [{ index: 1, id: 'call-a', function: { name: 'records_find', arguments: '{"name":"Ex' } }] },
      { tool_calls: [{ index: 1, function: { arguments: 'ample"}' } }] },
      { tool_calls: [{ index: 2, id: 'call-b', function: { name: 'records_count', arguments: '{}' } }] },
    ], then: 'tool_calls', usage: { prompt_tokens: 20, completion_tokens: 9 },
  },
  'example-cut': { deltas: [{ content: 'The payment was ' }], then: 'cut' },
  'example-breaks': { deltas: [{ content: 'The payment was ' }], then: 'error' },
  'example-slow': { deltas: [{ content: 'One ' }], then: 'wait' },
  'example-refuses': { refuse: 401 },
} as const satisfies Record<string, Play>;
export type ScriptModel = keyof typeof script;

/** What an adapter gives. */
export type ModelsSubject = {
  models: CompletionModels;
  /** The name of a model of the script at this follower, when it adds a prefix of its own. */
  name?(model: string): string;
  /** Every completion that reached the provider, in order. */
  sent(): { model: string; messages: unknown }[];
  /** How many streams the caller left before their end. */
  hungUp(): number;
  /** The key of the provider: it must appear in no error. */
  secret: string;
};
type Case = { id: string; norm: string; expects: string; needs?: string; run(subject: ModelsSubject): Promise<void> };

function same(found: unknown, wanted: unknown, what: string) {
  const a = JSON.stringify(found), b = JSON.stringify(wanted);
  if (a !== b) throw new Error(`${what}: expected ${b}, got ${a}`);
}
const messages = [{ role: 'user', content: 'An example question' }];
const at = (s: ModelsSubject, model: ScriptModel | 'example-absent') => s.name?.(model) ?? model;
async function ask(s: ModelsSubject, model: ScriptModel, signal?: AbortSignal): Promise<{ answer: Completion; deltas: CompletionDelta[] }> {
  const deltas: CompletionDelta[] = [];
  return { answer: await s.models.complete({ model: at(s, model), messages }, (d) => deltas.push(d), signal), deltas };
}
async function failure(work: Promise<unknown>, what: string): Promise<Error> {
  let found: unknown;
  try { found = await work; } catch (e) {
    if (!(e instanceof Error) && !(e instanceof DOMException)) throw new Error(`${what}: rejected with ${JSON.stringify(e)}, not with an error`);
    return e as Error;
  }
  throw new Error(`${what}: expected an error, got ${JSON.stringify(found)?.slice(0, 200)}`);
}
/** Everything an error carries to a log. */
const said = (e: Error) => `${e.message} ${e.stack ?? ''} ${JSON.stringify(e)} ${e.cause instanceof Error ? e.cause.message : JSON.stringify(e.cause) ?? ''}`;

export const cases: Case[] = [
  {
    id: 'models.list-names-what-answers', norm: 'MO-R01',
    expects: 'the list gives the names a completion takes, each once, and the question reaches that model unchanged',
    async run(s) {
      const list = await s.models.list(), wanted = at(s, 'example-words');
      if (!Array.isArray(list) || list.some((id) => typeof id !== 'string')) throw new Error(`the list is not a list of names: ${JSON.stringify(list)?.slice(0, 200)}`);
      if (!list.includes(wanted)) throw new Error(`the list does not name ${wanted}`);
      same(list.length, new Set(list).size, 'the number of different names');
      await ask(s, 'example-words');
      same(s.sent().map((x) => ({ model: x.model, messages: x.messages })), [{ model: 'example-words', messages }], 'what reached the provider');
    },
  },
  {
    id: 'models.absent-model-refused', norm: 'MO-R01',
    expects: 'a name no model has is an error, and no other model answers in its place',
    async run(s) {
      await failure(s.models.complete({ model: at(s, 'example-absent'), messages }), 'an absent model');
      const other = s.sent().find((x) => x.model !== 'example-absent');
      if (other) throw new Error(`the question went to ${other.model}`);
    },
  },
  {
    id: 'models.parts-make-the-answer', norm: 'MO-R02',
    expects: 'the parts come in order while the model writes; put together they are the answer, and thinking stays apart from the text',
    async run(s) {
      const { answer, deltas } = await ask(s, 'example-words');
      same([answer.role, answer.content, answer.thinking], ['assistant', 'Gr\u00fc\u00dfe, \u5408\u540c \ud83d\udcce\nend', 'Think first.'], 'the answer');
      same(deltas.map((d) => d.content ?? '').join(''), answer.content, 'the parts of the text');
      same(deltas.map((d) => d.reasoning_content ?? d.reasoning ?? '').join(''), answer.thinking, 'the parts of the thinking');
      if (deltas.filter((d) => d.content).length < 2) throw new Error('the text came in one part');
      same(answer.tool_calls, [], 'the calls of tools');
    },
  },
  {
    id: 'models.whole-tool-calls', norm: 'MO-R03',
    expects: 'a call of a tool that came in parts is one call with its id, name and whole arguments; the calls keep their order, without gaps',
    async run(s) {
      const { answer } = await ask(s, 'example-tools');
      same(answer.tool_calls, [
        { id: 'call-a', type: 'function', function: { name: 'records_find', arguments: '{"name":"Example"}' } },
        { id: 'call-b', type: 'function', function: { name: 'records_count', arguments: '{}' } },
      ], 'the calls of tools');
    },
  },
  {
    id: 'models.cut-answer-refused', norm: 'MO-R04',
    expects: 'an answer that was cut, or that ends with an error, is an error and never a shorter answer',
    async run(s) {
      for (const model of ['example-cut', 'example-breaks'] as const) await failure(ask(s, model), `the model ${model}`);
      same((await ask(s, 'example-unmeasured')).answer.content, 'Fine', 'the next answer');
    },
  },
  {
    id: 'models.stopped-by-the-caller', norm: 'MO-R05',
    expects: 'a stop ends the wait at once with an error and hangs up at the provider; a call that is stopped before it starts sends nothing',
    async run(s) {
      const before = s.hungUp(), controller = new AbortController();
      let heard!: () => void;
      const first = new Promise<void>((done) => { heard = done; });
      const work = s.models.complete({ model: at(s, 'example-slow'), messages }, (d) => { if (d.content) heard(); }, controller.signal);
      work.catch(() => {});
      await Promise.race([first, work.then(() => { throw new Error('the slow model ended by itself'); })]);
      controller.abort();
      const ended = await Promise.race([failure(work, 'a stopped call').then(() => true), new Promise((done) => setTimeout(done, 2000, false))]);
      if (!ended) throw new Error('the call did not end within two seconds after the stop');
      for (let i = 0; s.hungUp() === before; i++) {
        if (i === 100) throw new Error('the provider still writes two seconds after the stop');
        await new Promise((done) => setTimeout(done, 20));
      }
      const sent = s.sent().length;
      await failure(ask(s, 'example-words', AbortSignal.abort()), 'a call that was stopped before it started');
      same(s.sent().length, sent, 'the completions sent after it');
    },
  },
  {
    id: 'models.error-without-the-key', norm: 'MO-R06',
    expects: 'a refusal of the provider is an error, and neither its text nor what it carries holds the key',
    async run(s) {
      const text = said(await failure(ask(s, 'example-refuses'), 'the model example-refuses'));
      if (text.includes(s.secret)) throw new Error('the error holds the key of the provider');
    },
  },
  {
    id: 'models.usage-as-measured', norm: 'MO-R07',
    expects: 'the tokens are those the provider counted; when it counted none, usage is absent and not zero',
    async run(s) {
      const { answer } = await ask(s, 'example-words');
      same([answer.usage?.prompt_tokens, answer.usage?.completion_tokens], [12, 5], 'the tokens');
      const none = (await ask(s, 'example-unmeasured')).answer.usage;
      if (none?.prompt_tokens === 0 || none?.completion_tokens === 0) throw new Error('tokens nobody counted are given as zero');
    },
  },
];
