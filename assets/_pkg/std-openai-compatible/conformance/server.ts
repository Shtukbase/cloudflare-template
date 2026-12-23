// A scripted model server for the suite, on a free port of this computer. It keeps the standard unless it is told to
// break one rule. It plays three parts: what a client talks to, what a gateway stands before, and, in the test of the
// suite, the server that is judged. It writes down every request and whether the other side hung up.
import { fields, type Json, type Message, type Tool } from '../src/index.ts';

/** What happens on a request:
 *  `answer`  says the last words back, or calls the tool when one is offered; with a tool's result it says the result
 *  `twice`   calls two tools whose parts come mixed; `torn`: one call whose arguments are not JSON
 *  `rough`   a correct stream, written as unkindly as the format allows
 *  `cut`     a stream that ends in the middle without a word; `falls`: with an error in the stream
 *  `length`  an answer that ran out of tokens
 *  `limited` a refusal for one second, then the answer; `used-up`: a refusal that waiting does not repair; `down`: 503
 *  `refuses` 400 with the key in its words; `locked`: 401; `moved`: sends the client to another address
 *  `slow`    the first words, then nothing until the client leaves; `silent`: not even an answer until then */
export type Story = 'answer' | 'twice' | 'torn' | 'rough' | 'cut' | 'falls' | 'length' | 'limited' | 'used-up' | 'down' | 'refuses' | 'locked' | 'moved' | 'slow' | 'silent';

export const BREAKS = [
  'no-list', 'unlisted', 'milliseconds', 'no-finish', 'sum', 'new-ids', 'no-done', 'no-role', 'twice-finished', 'not-events', 'uninvited-usage', 'no-usage',
  'split-usage', 'no-call-id', 'arguments-object', 'forgets-calls', 'refusal-text', 'refusal-200', 'refusal-500', 'stream-200', 'any-key', 'html-404', 'falls-after-stop',
] as const;
export type Breaks = (typeof BREAKS)[number];

export type Seen = { method: string; path: string; headers: Record<string, string>; body: Json; gone: boolean };
export type Scripted = { url: string; key: string; model: string; seen: Seen[]; stop(): void };

/** Letters of one to four bytes: whoever cuts bytes and not letters shows a question mark. */
export const WORDS = 'You said, caf\u00e9 \u2713 \u65e5\u672c \u{1F33F}: ';
export const CREATED = 1_790_000_000;

const later = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function scripted(o: { story?: Story; broken?: Breaks; target?: string } = {}): Scripted {
  const story = o.story ?? 'answer';
  const broken = o.broken;
  const key = 'sk-scripted-0123456789';
  const model = 'scripted-1';
  const seen: Seen[] = [];
  let answers = 0;
  let dead = false;
  const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
  const refuse = (status: number, code: string, message: string, headers?: Record<string, string>) => {
    if (broken === 'refusal-text') return new Response(message, { status });
    if (broken === 'refusal-200') return json({ error: { message, code } });
    return json({ error: { message, type: status >= 500 ? 'server_error' : 'invalid_request_error', param: null, code } }, broken === 'refusal-500' && status !== 401 ? 500 : status, headers);
  };

  async function chat(request: Request, note: Seen, text: string): Promise<Response> {
    let body: Json;
    try { body = fields(JSON.parse(text)); } catch { return refuse(400, 'invalid_json', 'The body is not JSON.'); }
    note.body = body;
    const messages = body.messages as Message[];
    if (!Array.isArray(messages) || !messages.length) return refuse(400, 'missing_messages', 'messages has at least one message.');
    if (body.model !== model) {
      if (broken === 'stream-200' && body.stream) return new Response('data: {"error":{"message":"no such model"}}\n\n', { headers: { 'content-type': 'text/event-stream' } });
      return refuse(404, 'model_not_found', `The model ${String(body.model)} does not exist.`);
    }
    if (story === 'moved') return new Response(null, { status: 307, headers: { location: `${o.target}/chat/completions` } });
    if (story === 'refuses') return refuse(400, 'context_length_exceeded', `The conversation is too long (key ${key}).`);
    if (story === 'locked') return refuse(401, 'invalid_api_key', 'This key is not known.');
    if (story === 'down') return refuse(503, 'server_is_overloaded', 'Too much to do.');
    if (story === 'used-up') return refuse(429, 'insufficient_quota', 'The month is paid up to here.');
    if (story === 'limited' && seen.filter((s) => s.path.endsWith('/chat/completions')).length === 1) return refuse(429, 'rate_limit_exceeded', 'One at a time.', { 'retry-after': '1' });
    const gone = new Promise<void>((resolve) => { request.signal.addEventListener('abort', () => { note.gone = true; resolve(); }); });
    if (story === 'silent') { await Promise.race([gone, later(8000)]); return refuse(503, 'server_is_overloaded', 'Nobody waited.'); }

    const last = messages.at(-1)!;
    const tools = (Array.isArray(body.tools) ? body.tools : []) as Tool[];
    const id = `chatcmpl-scripted-${++answers}`;
    const lead = { id, created: broken === 'milliseconds' ? CREATED * 1000 : CREATED, model };
    const usage = { prompt_tokens: 12, completion_tokens: 8, total_tokens: broken === 'sum' ? 21 : 20, prompt_tokens_details: { cached_tokens: 4 } };
    const call = (at: number, args: string, name = tools[at]?.function.name ?? tools[0]?.function.name ?? 'get_weather') => ({
      ...(broken === 'no-call-id' ? {} : { id: `call_${at + 1}` }), type: 'function',
      function: { name, arguments: broken === 'arguments-object' ? JSON.parse(args) : args },
    });
    const calls = story === 'twice' ? [call(0, '{"city":"Oslo"}'), call(1, '{"city":"Bergen"}')]
      : story === 'torn' ? [call(0, '{"city":"Oslo')]
      : tools.length && last.role !== 'tool' ? [call(0, '{"city":"Oslo"}')] : [];
    if (last.role === 'tool' && broken === 'forgets-calls') return refuse(400, 'bad_message', 'No role named tool.');
    const spoken = last.role === 'tool' ? `It is ${last.content}.` : `${WORDS}${typeof last.content === 'string' ? last.content : JSON.stringify(last.content)}`;
    const finish = story === 'length' ? 'length' : calls.length ? 'tool_calls' : 'stop';

    if (!body.stream) {
      return json({
        ...lead, object: 'chat.completion', system_fingerprint: 'fp_scripted', service_tier: 'default',
        choices: [{
          index: 0, logprobs: null, ...(broken === 'no-finish' ? {} : { finish_reason: finish }),
          message: { role: 'assistant', content: calls.length ? null : spoken, refusal: null, reasoning_content: 'I was asked something.', ...(calls.length ? { tool_calls: calls } : {}) },
        }],
        usage,
      });
    }

    const asked = fields(body.stream_options).include_usage === true;
    const encoder = new TextEncoder();
    let sent = 0;
    const chunk = (choices: unknown[], more: Json = {}) => {
      sent++;
      return { ...lead, ...(broken === 'new-ids' ? { id: `${id}-${sent}` } : {}), object: 'chat.completion.chunk', choices, ...(asked ? { usage: null } : {}), ...more };
    };
    const delta = (part: Json, finish_reason: string | null = null) => chunk([{ index: 0, delta: part, logprobs: null, finish_reason }], { obfuscation: 'x7Qp' });

    async function* events(): AsyncGenerator<string> {
      const data = (value: unknown) => `data: ${JSON.stringify(value)}\n\n`;
      yield data(delta(broken === 'no-role' ? { content: '' } : { role: 'assistant', content: calls.length ? null : '', refusal: null }));
      if (calls.length) {
        // Each part names its call by the index alone after the first one.
        for (const [index, c] of calls.entries()) yield data(delta({ tool_calls: [{ index, ...c, function: { name: c.function.name, arguments: '' } }] }));
        const halves = calls.map((c) => { const a = c.function.arguments as string; return broken === 'arguments-object' ? [a, a] : [a.slice(0, 6), a.slice(6)]; });
        for (const half of [0, 1]) for (const [index, parts] of halves.entries()) yield data(delta({ tool_calls: [{ index, function: { arguments: parts[half] } }] }));
      } else {
        yield data(delta({ reasoning_content: 'I was asked something.' }));
        for (const word of spoken.split(/(?<= )/)) {
          yield data(delta({ content: word }));
          if (story === 'slow') { dead = broken === 'falls-after-stop'; await Promise.race([gone, later(8000)]); return; }
          if (story === 'cut' && sent > 3) return;
          if (story === 'falls' && sent > 3) { yield data({ error: { message: 'The engine stopped.', type: 'server_error', code: 'engine_stopped' } }); return; }
        }
      }
      if (broken !== 'no-finish') yield data(delta({}, finish));
      if (broken === 'twice-finished') yield data(delta({}, finish));
      if (broken === 'split-usage') yield data({ ...delta({}), choices: [{ index: 0, delta: {}, finish_reason: null }], usage });
      else if ((asked && broken !== 'no-usage') || broken === 'uninvited-usage') yield data(chunk([], { usage }));
      if (broken !== 'no-done') yield 'data: [DONE]\n\n';
    }
    const source = events();
    const pieces: Uint8Array[] = [];
    return new Response(new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          if (pieces.length) { controller.enqueue(pieces.shift()!); await later(0); return; }
          const { value, done } = await source.next();
          if (done) return controller.close();
          if (story !== 'rough') return controller.enqueue(encoder.encode(value));
          // Everything a reader has to stand: a comment, a name and an id of the event, CR LF, no space after the
          // colon, no blank line at the very end, and three bytes at a time.
          const rough = `: ping\r\nevent: message\r\nid: 7\r\n${value.replace('data: ', 'data:').trimEnd()}\r\n${value.includes('[DONE]') ? '' : '\r\n'}`;
          const bytes = encoder.encode(rough);
          for (let i = 0; i < bytes.length; i += 3) pieces.push(bytes.slice(i, i + 3));
          controller.enqueue(pieces.shift()!);
        } catch { /* the client left in the middle of a word */ }
      },
      cancel() { note.gone = true; void source.return(undefined); },
    }), { headers: { 'content-type': broken === 'not-events' ? 'application/json' : 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' } });
  }

  const server = Bun.serve({
    port: 0, hostname: '127.0.0.1', idleTimeout: 60,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      const note: Seen = { method: request.method, path: pathname, headers: Object.fromEntries(request.headers), body: {}, gone: false };
      seen.push(note);
      const text = await request.text();
      if (dead) return new Response('gone', { status: 502 });
      if (broken !== 'any-key' && request.headers.get('authorization') !== `Bearer ${key}`) return refuse(401, 'invalid_api_key', 'This key is not known.');
      if (request.method === 'GET' && pathname === '/v1/models') {
        const item = { id: broken === 'unlisted' ? 'another' : model, object: 'model', created: CREATED, owned_by: 'suite' };
        return json(broken === 'no-list' ? [item] : { object: 'list', data: [item] });
      }
      if (request.method === 'POST' && pathname === '/v1/chat/completions') return chat(request, note, text);
      return broken === 'html-404' ? new Response('<h1>Not found</h1>', { status: 404, headers: { 'content-type': 'text/html' } }) : refuse(404, 'not_found', `There is no ${request.method} ${pathname}.`);
    },
  });
  return { url: `http://127.0.0.1:${server.port}/v1`, key, model, seen, stop: () => void server.stop(true) };
}
