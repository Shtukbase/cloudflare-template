// The conformance suite of std-openai-compatible (package format 1, checks.md section 4). A follower is a server, a
// gateway, a client, or more than one, and lists what it is in `features` of conformance/std-openai-compatible.adapter.ts;
// the runner is std-contract's. A server is asked by its address; a gateway and a client are given the scripted server
// of server.ts, which writes down what reached it.
import {
  answerProblems, callProblems, errorOf, fields, isObject, Joined, readEvents, repeatable, streamProblems,
  type ChatRequest, type ClientAnswer, type ClientAsk, type Json, type Message, type OpenAiSubject, type ServerSubject, type Tool,
} from '../src/index.ts';
import { scripted, WORDS, type Scripted, type Story } from './server.ts';

type Case = { id: string; norm: string; expects: string; band?: 'missing' | 'fallbacks'; needs?: string; run(subject: OpenAiSubject, env: { tmp: string; target: string }): void | Promise<void> };

const say = (value: unknown) => JSON.stringify(value)?.slice(0, 300) ?? String(value);
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
const fine = (problems: string[], what: string) => check(!problems.length, `${what}: ${problems.join('; ')}`);
const user = (content: string): Message => ({ role: 'user', content });

export const WEATHER: Tool = {
  type: 'function',
  function: { name: 'get_weather', description: 'The weather in a city now.', parameters: { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] } },
};

// ---- the server's side ------------------------------------------------------

const limit = (s: ServerSubject) => s.timeoutMs ?? 20_000;
function send(s: ServerSubject, path: string, body?: unknown, init: { key?: string | null; signal?: AbortSignal } = {}): Promise<Response> {
  const key = init.key === undefined ? s.key : init.key;
  const signal = AbortSignal.any([AbortSignal.timeout(limit(s)), ...(init.signal ? [init.signal] : [])]);
  return fetch(s.url.replace(/\/+$/, '') + path, {
    method: body === undefined ? 'GET' : 'POST', signal,
    headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...s.headers, ...(key ? { authorization: `Bearer ${key}` } : {}) },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
}
const chat = (s: ServerSubject, more: Partial<ChatRequest> = {}, init?: { signal?: AbortSignal }) =>
  send(s, '/chat/completions', { model: s.model, messages: [user(s.prompt)], ...more }, init);

async function read(response: Response, what: string): Promise<Json> {
  const text = await response.text();
  check(response.ok, `${what} was answered with ${response.status}: ${text.slice(0, 300)}`);
  try { return fields(JSON.parse(text)); } catch { throw new Error(`${what}: the answer is not JSON: ${text.slice(0, 200)}`); }
}
async function eventsOf(response: Response, what: string): Promise<string[]> {
  if (!response.ok) throw new Error(`${what} was answered with ${response.status}: ${(await response.text()).slice(0, 300)}`);
  const type = response.headers.get('content-type') ?? '';
  check(type.includes('text/event-stream') && response.body, `${what}: the content type is "${type}", not text/event-stream`);
  const events: string[] = [];
  for await (const event of readEvents(response.body)) events.push(event);
  return events;
}
const joined = (events: readonly string[]) => {
  const all = new Joined();
  for (const event of events) if (event !== '[DONE]') all.add(JSON.parse(event));
  return all;
};

/** A refusal: one of these statuses, JSON, and an error with words for a person and a name for a program. */
async function refused(response: Response, statuses: readonly number[], what: string) {
  const text = await response.text();
  check(statuses.includes(response.status), `${what}: expected ${statuses.join(' or ')}, got ${response.status}: ${text.slice(0, 200)}`);
  let body: unknown;
  try { body = JSON.parse(text); } catch { throw new Error(`${what}: the body is not JSON: ${text.slice(0, 200)}`); }
  const error = errorOf(body);
  check(isObject(fields(body).error) && error, `${what}: the body has no error object: ${say(body)}`);
  check(typeof fields(fields(body).error).message === 'string', `${what}: the error has no message: ${say(body)}`);
  check(error.type || error.code, `${what}: the error has neither a type nor a code: ${say(body)}`);
  return error;
}

/** One call of the weather tool, then its result: the way every agent goes. */
async function weather(s: ServerSubject, stream: boolean) {
  const question = user(s.tools!);
  let answer: Joined;
  if (stream) {
    const events = await eventsOf(await chat(s, { messages: [question], tools: [WEATHER], stream: true }), 'a stream with a tool');
    fine(streamProblems(events, false), 'the stream with a tool call');
    answer = joined(events);
  } else {
    const body = await read(await chat(s, { messages: [question], tools: [WEATHER] }), 'a question with a tool');
    fine(answerProblems(body), 'the answer with a tool call');
    answer = new Joined().add(body);
  }
  check(answer.calls.length, `the model called no tool; it said ${say(answer.text)}. The adapter's question has to make it call get_weather`);
  fine(callProblems(answer.calls), 'the joined calls');
  const call = answer.calls[0]!;
  check(call.function.name === 'get_weather', `the call is for ${say(call.function.name)}, which nobody offered`);
  let args: unknown;
  try { args = JSON.parse(call.function.arguments); } catch { throw new Error(`the arguments are not JSON: ${call.function.arguments}`); }
  check(typeof fields(args).city === 'string', `the arguments have no city: ${say(args)}`);
  check(answer.finish === 'tool_calls', `finish_reason is ${say(answer.finish)}, not "tool_calls": a client does not know that it has to act`);
  return { question, answer };
}

// ---- the gateway's side -----------------------------------------------------

async function behind(subject: OpenAiSubject, story: Story, work: (server: ServerSubject, upstream: Scripted) => Promise<void>) {
  const upstream = scripted({ story });
  try {
    const { server, stop } = await subject.gateway!({ url: upstream.url, key: upstream.key, model: upstream.model });
    try { await work(server, upstream); } finally { await stop?.(); }
  } finally {
    upstream.stop();
  }
}
const asked = (upstream: Scripted) => upstream.seen.filter((s) => s.path.endsWith('/chat/completions'));
async function until(seen: () => boolean, ms: number): Promise<boolean> {
  for (const end = Date.now() + ms; Date.now() < end; await Bun.sleep(20)) if (seen()) return true;
  return seen();
}

// ---- the client's side ------------------------------------------------------

type Outcome = ClientAnswer | Error;
async function ask(subject: OpenAiSubject, story: Story, work: (outcome: Outcome, server: Scripted, said: string[]) => void | Promise<void>, more: Partial<ClientAsk> & { to?: Partial<ChatRequest> } = {}, target?: string) {
  const server = scripted({ story, target });
  const said: string[] = [];
  const { to, ...rest } = more;
  try {
    const outcome = await Promise.race([
      subject.client!.ask({
        url: server.url, key: server.key, onText: (text) => said.push(text), ...rest,
        request: { model: server.model, messages: [user('hello')], stream: true, ...to },
      }).then((a) => a, (e: unknown) => (e instanceof Error ? e : new Error(String(e)))),
      Bun.sleep(12_000).then(() => new Error('the client did not finish in 12 seconds')),
    ]);
    await work(outcome, server, said);
  } finally {
    server.stop();
  }
}
const answered = (outcome: Outcome): ClientAnswer => {
  check(!(outcome instanceof Error), `the client gave up on a correct answer: ${(outcome as Error).message}`);
  return outcome;
};
const failed = (outcome: Outcome, what: string): Error & { status?: unknown; code?: unknown } => {
  check(outcome instanceof Error, `${what} was taken for an answer: ${say(outcome)}`);
  check(!outcome.message.includes('did not finish in'), `${what}: ${outcome.message}`);
  check(outcome.message, `${what}: the error has no words`);
  return outcome;
};

export const cases: Case[] = [
  {
    id: 'openai.role',
    norm: 'OAI-R01',
    expects: 'the adapter gives a server with a model and a question, a gateway, or a client',
    run({ server, gateway, client }) {
      check(server || gateway || client, 'the adapter gives neither a server, nor a gateway, nor a client');
      if (server) check(server.url && server.model && server.prompt, 'the server has no address, no model or no question to try');
    },
  },
  {
    id: 'server.models',
    norm: 'OAI-R01',
    needs: 'server',
    expects: 'GET /models gives a list of models by id, and the model that is asked is on it',
    async run({ server }) {
      const body = await read(await send(server!, '/models'), 'GET /models');
      check(body.object === 'list' && Array.isArray(body.data), `GET /models is ${say(body)}, not {"object": "list", "data": [...]}`);
      const ids = body.data.map((m) => fields(m).id);
      check(ids.every((id) => typeof id === 'string' && id), `a model has no id: ${say(body.data)}`);
      check(new Set(ids).size === ids.length, `a model is listed twice: ${say(ids)}`);
      check(ids.includes(server!.model), `the model ${server!.model} answers and is not on the list: ${say(ids)}`);
    },
  },
  {
    id: 'server.answer',
    norm: 'OAI-R02',
    needs: 'server',
    expects: 'an answer that is asked for whole has an id, a time in seconds, words, a reason to end and tokens that add up',
    async run({ server }) {
      const body = await read(await chat(server!), 'the question');
      fine(answerProblems(body), 'the answer');
      check(new Joined().add(body).text.trim(), `the answer has no words: ${say(body)}`);
    },
  },
  {
    id: 'server.stream',
    norm: 'OAI-R03',
    needs: 'server',
    expects: 'the same question as a stream gives parts of one id, one reason to end, then [DONE] and nothing more',
    async run({ server }) {
      const events = await eventsOf(await chat(server!, { stream: true }), 'the stream');
      fine(streamProblems(events, false), 'the stream');
      check(joined(events).text.trim(), 'the parts of the stream give no words');
    },
  },
  {
    id: 'server.usage',
    norm: 'OAI-R04',
    needs: 'server',
    expects: 'with include_usage the tokens come once, in a last chunk without a choice; without it no such chunk comes',
    async run({ server }) {
      const events = await eventsOf(await chat(server!, { stream: true, stream_options: { include_usage: true } }), 'the stream with usage');
      fine(streamProblems(events, true), 'the stream with usage');
    },
  },
  {
    id: 'server.tools',
    norm: 'OAI-R05',
    needs: 'tools',
    expects: 'a tool call has an id, the offered name and arguments as a JSON text, and its result is taken back',
    async run({ server }) {
      const { question, answer } = await weather(server!, false);
      const messages: Message[] = [question, answer.message, ...answer.calls.map((c): Message => ({ role: 'tool', tool_call_id: c.id, content: '4 degrees and rain' }))];
      const body = await read(await chat(server!, { messages, tools: [WEATHER] }), 'the question with the result of the tool');
      fine(answerProblems(body), 'the answer after the tool');
      check(new Joined().add(body).text.trim(), `after the result of the tool the model said nothing: ${say(body)}`);
    },
  },
  {
    id: 'server.tools-stream',
    norm: 'OAI-R05',
    needs: 'tools',
    expects: 'in a stream the parts of a call join by their index into the same call',
    run: async ({ server }) => void (await weather(server!, true)),
  },
  {
    id: 'server.refused',
    norm: 'OAI-R06',
    needs: 'server',
    expects: 'a body that is not JSON, no messages, an unknown model (also in a stream) and an unknown address are refused with a status nobody repeats and an error object',
    async run({ server }) {
      const wrong = [400, 404, 422];
      await refused(await send(server!, '/chat/completions', '{"model": '), wrong, 'a body that is not JSON');
      await refused(await chat(server!, { messages: [] }), wrong, 'a request without messages');
      await refused(await chat(server!, { model: 'no-such-model-9' }), wrong, 'an unknown model');
      await refused(await chat(server!, { model: 'no-such-model-9', stream: true }), wrong, 'an unknown model in a stream');
      await refused(await send(server!, '/no-such-address'), [404], 'an unknown address');
    },
  },
  {
    id: 'server.key-refused',
    norm: 'OAI-R06',
    needs: 'locked',
    expects: 'a request without a key is refused with 401, for the list and for a question',
    async run({ server }) {
      await refused(await send(server!, '/models', undefined, { key: null }), [401], 'the list without a key');
      await refused(await send(server!, '/chat/completions', { model: server!.model, messages: [user(server!.prompt)] }, { key: null }), [401], 'a question without a key');
    },
  },
  {
    id: 'server.stop',
    norm: 'OAI-R09',
    needs: 'long',
    expects: 'a client that leaves in the middle of a stream leaves a server that answers the next question',
    async run({ server }) {
      const leaving = new AbortController();
      const response = await chat(server!, { messages: [user(server!.long!)], stream: true }, { signal: leaving.signal });
      check(response.ok && response.body, `the long question was answered with ${response.status}`);
      try {
        for await (const event of readEvents(response.body)) if (joined([event]).text || joined([event]).reasoning) break;
      } finally {
        leaving.abort();
      }
      fine(answerProblems(await read(await chat(server!), 'the question after a stop')), 'the answer after a stop');
    },
  },
  {
    id: 'gateway.passes',
    norm: 'OAI-R14',
    needs: 'gateway',
    expects: 'fields the gateway does not know go through in both directions, and the address behind it gets its own key and model',
    run: (subject) => behind(subject, 'answer', async (server, upstream) => {
      const extra = { seed: 7, reasoning_effort: 'low', response_format: { type: 'json_object' }, x_of_tomorrow: { a: 1 } };
      const body = await read(await chat(server, extra), 'a question with fields of tomorrow');
      const got = asked(upstream)[0];
      check(got, 'the gateway answered and asked nobody');
      for (const [name, value] of Object.entries(extra)) check(say(got.body[name]) === say(value), `${name} was ${say(value)} and reached the model as ${say(got.body[name])}`);
      check(got.body.model === upstream.model, `the model behind was asked as ${say(got.body.model)}`);
      check(server.key === undefined || server.key === upstream.key || !say(got.headers).includes(server.key), "the client's own key went on to the provider");
      const message = fields(fields((body.choices as unknown[])?.[0]).message);
      check(message.reasoning_content === 'I was asked something.' && body.system_fingerprint === 'fp_scripted', `the answer lost what the gateway does not know: ${say(body)}`);
    }),
  },
  {
    id: 'gateway.tools',
    norm: 'OAI-R05',
    needs: 'gateway',
    expects: 'two calls whose parts come mixed arrive whole behind a gateway, streamed or not',
    run: (subject) => behind(subject, 'twice', async (server) => {
      const events = await eventsOf(await chat(server, { stream: true, tools: [WEATHER] }), 'the stream');
      fine(streamProblems(events, false), 'the stream');
      const whole = await read(await chat(server, { tools: [WEATHER] }), 'the answer');
      for (const answer of [joined(events), new Joined().add(whole)]) {
        check(say(answer.calls.map((c) => c.function.arguments)) === say(['{"city":"Oslo"}', '{"city":"Bergen"}']), `the calls became ${say(answer.calls)}`);
      }
    }),
  },
  {
    id: 'gateway.limit',
    norm: 'OAI-R07',
    needs: 'gateway',
    expects: "a provider's 429 reaches the client as 429 with its Retry-After, and a used-up quota keeps its name",
    async run(subject) {
      await behind(subject, 'limited', async (server) => {
        const response = await chat(server);
        await refused(response, [429], 'a limit of the provider');
        check(response.headers.get('retry-after') === '1', `Retry-After was 1 and arrived as ${say(response.headers.get('retry-after'))}: the client comes back too early`);
      });
      await behind(subject, 'used-up', async (server) => {
        const response = await chat(server);
        const body: unknown = await response.json().catch(() => null);
        check(!repeatable(response.status, errorOf(body)), `a used-up quota arrived as a trouble that passes, so a client waits for nothing: ${response.status} ${say(body)}`);
      });
    },
  },
  {
    id: 'gateway.trouble-refused',
    norm: 'OAI-R07',
    needs: 'gateway',
    expects: "a refused key of the gateway's own and a provider that is down are 5xx: the client has done nothing wrong",
    async run(subject) {
      for (const story of ['locked', 'down'] as const) {
        await behind(subject, story, async (server) => void (await refused(await chat(server), [500, 502, 503, 504], story === 'locked' ? "the gateway's key was refused" : 'the provider is down')));
      }
    },
  },
  {
    id: 'gateway.broken',
    norm: 'OAI-R08',
    needs: 'gateway',
    expects: 'a stream that breaks behind the gateway does not end as a finished answer',
    async run(subject) {
      for (const story of ['cut', 'falls'] as const) {
        await behind(subject, story, async (server) => {
          let events: string[] = [];
          try { events = await eventsOf(await chat(server, { stream: true }), 'the stream'); } catch (error) {
            if (/content type|answered with/.test((error as Error).message)) throw error;
            return; // the connection broke, and the client knows
          }
          const parts = events.filter((e) => e !== '[DONE]').map((e) => fields(JSON.parse(e)));
          const all = joined(events);
          check(all.finish === undefined, `half an answer got the reason ${say(all.finish)}`);
          if (story === 'falls') check(parts.some((p) => errorOf(p)), 'the error in the stream did not reach the client');
          check(!events.includes('[DONE]') || parts.some((p) => errorOf(p)), 'half an answer ended with [DONE]: the client takes it for the whole');
        });
      }
    },
  },
  {
    id: 'gateway.stop',
    norm: 'OAI-R09',
    needs: 'gateway',
    expects: 'when the client leaves, the gateway hangs up on the provider within two seconds, before the first word too',
    async run(subject) {
      for (const story of ['slow', 'silent'] as const) {
        await behind(subject, story, async (server, upstream) => {
          const leaving = new AbortController();
          const going = chat(server, { stream: story === 'slow' }, { signal: leaving.signal }).then(async (r) => {
            if (r.body) for await (const event of readEvents(r.body)) if (joined([event]).text) break;
          }).catch(() => {});
          check(await until(() => asked(upstream).length > 0, 5000), 'the gateway did not ask the provider in 5 seconds');
          if (story === 'slow') await going;
          leaving.abort();
          check(await until(() => asked(upstream).every((s) => s.gone), 2000), `the client left ${story === 'slow' ? 'after the first words' : 'before the first word'} and the provider goes on working for nobody`);
          await going;
        });
      }
    },
  },
  {
    id: 'gateway.key',
    norm: 'OAI-R13',
    needs: 'gateway',
    expects: "the provider's words about a refusal arrive without the gateway's key",
    run: (subject) => behind(subject, 'refuses', async (server, upstream) => {
      const response = await chat(server);
      const text = JSON.stringify([...response.headers]) + (await response.clone().text());
      check(!text.includes(upstream.key), `the key of the gateway is in the answer: ${text.replaceAll(upstream.key, '<key>').slice(0, 300)}`);
      await refused(response, [400, 422], 'a conversation that is too long');
    }),
  },
  {
    id: 'client.answer',
    norm: 'OAI-R10',
    needs: 'client',
    expects: 'the client reads an answer that comes whole: words, reason and tokens',
    run: (subject) => ask(subject, 'answer', (outcome, server) => {
      const answer = answered(outcome);
      check(answer.text === `${WORDS}hello`, `the client read ${say(answer.text)}`);
      check(answer.finish === 'stop', `the reason is ${say(answer.finish)}, not "stop"`);
      const sent = asked(server)[0]!;
      check(sent.headers['content-type']?.includes('application/json'), `the request is sent as ${say(sent.headers['content-type'])}`);
      check(sent.body.model === server.model && Array.isArray(sent.body.messages), `the request became ${say(sent.body)}`);
    }, { to: { stream: false } }),
  },
  {
    id: 'client.rough',
    norm: 'OAI-R10',
    needs: 'streams',
    expects: 'a stream in pieces of three bytes, with CR LF, comments, names of events and unknown fields gives the same words, once',
    run: (subject) => ask(subject, 'rough', (outcome, _server, said) => {
      const answer = answered(outcome);
      check(answer.text === `${WORDS}hello`, `the client read ${say(answer.text)}`);
      check(said.join('') === answer.text, `the words on the way were ${say(said.join(''))}`);
    }, { to: { stream_options: { include_usage: true } } }),
  },
  {
    id: 'client.calls',
    norm: 'OAI-R10',
    needs: 'calls',
    expects: 'two calls whose parts come mixed are told apart by their index, and arguments that are not JSON are handed on as they are',
    async run(subject) {
      const to: Partial<ChatRequest> = { tools: [WEATHER] };
      for (const stream of [true, false]) {
        await ask(subject, 'twice', (outcome) => {
          const { calls, finish } = answered(outcome);
          check(say(calls) === say([{ id: 'call_1', name: 'get_weather', arguments: '{"city":"Oslo"}' }, { id: 'call_2', name: 'get_weather', arguments: '{"city":"Bergen"}' }]), `the calls became ${say(calls)}`);
          check(finish === 'tool_calls', `the reason is ${say(finish)}, not "tool_calls"`);
        }, { to: { ...to, stream } });
      }
      await ask(subject, 'torn', (outcome) => {
        const { calls } = answered(outcome);
        check(calls[0]?.arguments === '{"city":"Oslo', `broken arguments were repaired or lost: ${say(calls)}. The caller has to see them to tell the model`);
      }, { to });
    },
  },
  {
    id: 'client.broken',
    norm: 'OAI-R08',
    needs: 'streams',
    expects: 'a stream that stops in the middle, silently or with an error, is a failure and is not asked for again',
    async run(subject) {
      for (const story of ['cut', 'falls'] as const) {
        await ask(subject, story, (outcome, server, said) => {
          const what = story === 'cut' ? 'a stream that ended without a reason' : 'a stream with an error in it';
          failed(outcome, what);
          check(asked(server).length === 1 || !said.length, `${what} was asked for ${asked(server).length} times after the first words were out: the person reads them twice`);
        });
      }
    },
  },
  {
    id: 'client.cut',
    norm: 'OAI-R11',
    needs: 'client',
    expects: 'an answer that ran out of tokens says so',
    run: (subject) => ask(subject, 'length', (outcome) => {
      if (outcome instanceof Error) return; // a client that gives no half answers is right too
      check(outcome.finish === 'length', `an answer cut at the limit of tokens has the reason ${say(outcome.finish)}: it is taken for the whole`);
    }, { to: { stream: false } }),
  },
  {
    id: 'client.refused',
    norm: 'OAI-R12',
    needs: 'client',
    expects: 'a refusal and a used-up quota reach the caller with their status and code after one request',
    async run(subject) {
      const refusals: [Story, number, string][] = [['refuses', 400, 'context_length_exceeded'], ['locked', 401, 'invalid_api_key'], ['used-up', 429, 'insufficient_quota']];
      for (const [story, status, code] of refusals) {
        await ask(subject, story, (outcome, server) => {
          const error = failed(outcome, `the refusal ${status} ${code}`);
          check(error.status === status, `the refusal ${status} arrived with the status ${say(error.status)}: ${error.message}`);
          check(error.code === code, `the refusal ${code} arrived with the code ${say(error.code)}: ${error.message}`);
          check(asked(server).length === 1, `${status} ${code} was asked ${asked(server).length} times: it is refused every time`);
        });
      }
    },
  },
  {
    id: 'client.waits',
    norm: 'OAI-R12',
    needs: 'repeats',
    expects: 'a limit is asked again after the time the server named, and a server that is down is not asked for ever',
    async run(subject) {
      await ask(subject, 'limited', (outcome, server) => {
        check(answered(outcome).text.endsWith('hello'), `the client read ${say(outcome)}`);
        check(asked(server).length === 2, `the client asked ${asked(server).length} times`);
      }, { onText: undefined });
      const began = Date.now();
      await ask(subject, 'limited', () => check(Date.now() - began >= 950, `the server asked for one second and the client came back after ${Date.now() - began} ms`));
      await ask(subject, 'down', (outcome, server) => {
        failed(outcome, 'a server that is down');
        check(asked(server).length > 1 && asked(server).length <= 6, `a server that is down was asked ${asked(server).length} times`);
      });
    },
  },
  {
    id: 'client.stop',
    norm: 'OAI-R09',
    needs: 'client',
    expects: 'a stop ends the request at once, before the first word and in the middle, and the server sees it',
    async run(subject) {
      for (const story of ['silent', 'slow'] as const) {
        const stop = new AbortController();
        let at = 0;
        const timer = setTimeout(() => { at = Date.now(); stop.abort(); }, 400);
        try {
          await ask(subject, story, async (outcome, server) => {
            failed(outcome, 'a stopped answer');
            check(Date.now() - at < 1000, `the client came back ${Date.now() - at} ms after the stop`);
            check(await until(() => asked(server).every((s) => s.gone), 2000), 'the client stopped waiting and left the server working');
          }, { signal: stop.signal, to: { stream: story === 'slow' } });
        } finally {
          clearTimeout(timer);
        }
      }
    },
  },
  {
    id: 'client.key',
    norm: 'OAI-R13',
    needs: 'client',
    expects: 'the key goes in Authorization to the one address, not along with a redirect, and is in no error',
    async run(subject) {
      await ask(subject, 'refuses', (outcome, server) => {
        const error = failed(outcome, 'a refusal');
        check(asked(server)[0]?.headers.authorization === `Bearer ${server.key}`, 'the key is not in Authorization');
        check(!`${error.message} ${say(error)} ${String(error.cause ?? '')}`.includes(server.key), 'the key is in the words of the error: it goes to a log and to a screen');
      });
      const other = scripted();
      try {
        await ask(subject, 'moved', () => {
          check(!other.seen.some((s) => s.headers.authorization?.includes(other.key)), 'the client followed a redirect to another address and gave it the key');
        }, {}, other.url);
      } finally {
        other.stop();
      }
    },
  },
  {
    id: 'client.models',
    norm: 'OAI-R01',
    needs: 'lists',
    expects: 'the client gives the ids of the models of the server',
    async run({ client }) {
      const server = scripted();
      try {
        const ids = await client!.models!({ url: server.url, key: server.key });
        check(say(ids) === say([server.model]), `the client listed ${say(ids)}`);
      } finally {
        server.stop();
      }
    },
  },
];
