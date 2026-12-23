// The part of the OpenAI format we keep: `GET /models` and `POST /chat/completions`, whole and streamed. The types, how
// a stream is read and joined, what is wrong with an answer in words, and what a follower gives to the suite.
// Source of every rule: https://developers.openai.com/api/reference/resources/chat and the guides about errors and rate
// limits (read 2026-12-22). Dependency-free, so a page, a worker and a server use the same file.

export type Json = Record<string, unknown>;
export const isObject = (value: unknown): value is Json => value !== null && typeof value === 'object' && !Array.isArray(value);
/** The value as an object, empty when it is something else: what the other side sent is never trusted to have a shape. */
export const fields = (value: unknown): Json => (isObject(value) ? value : {});

// ---- the request ------------------------------------------------------------

export type Call = { id: string; type: 'function'; function: { name: string; arguments: string } };
export type Part = { type: string; [key: string]: unknown };
export type Message =
  | { role: 'system' | 'developer' | 'user'; content: string | Part[]; [key: string]: unknown }
  | { role: 'assistant'; content?: string | null; tool_calls?: Call[]; [key: string]: unknown }
  | { role: 'tool'; tool_call_id: string; content: string; [key: string]: unknown };
export type Tool = { type: 'function'; function: { name: string; description?: string; parameters?: Json; strict?: boolean } };
/** What we name; any other field of the format goes through as it is. */
export type ChatRequest = {
  model: string;
  messages: Message[];
  tools?: Tool[];
  tool_choice?: unknown;
  stream?: boolean;
  stream_options?: { include_usage?: boolean; [key: string]: unknown } | null;
  [key: string]: unknown;
};

// ---- the answer -------------------------------------------------------------

/** `length` and `content_filter` say that the answer was cut: its text is not the whole answer. */
export const FINISH_REASONS = ['stop', 'length', 'tool_calls', 'content_filter', 'function_call'] as const;
export type FinishReason = (typeof FINISH_REASONS)[number];
export type Usage = { prompt_tokens: number; completion_tokens: number; total_tokens: number; [key: string]: unknown };
export type ApiError = { message: string; type?: string; code?: string; param?: string };

/** The error in a body or in a chunk, whatever the server left out; nothing when there is none. */
export function errorOf(value: unknown): ApiError | undefined {
  const raw = fields(value).error;
  if (typeof raw === 'string' && raw) return { message: raw };
  if (!isObject(raw)) return undefined;
  const text = (key: string) => (typeof raw[key] === 'string' && raw[key] ? { [key]: raw[key] as string } : {});
  return { message: 'The server gave no reason.', ...text('message'), ...text('type'), ...text('code'), ...text('param') };
}

/** A 429 that waiting does not repair: the money or the agreed volume is used up. */
const USED_UP = /insufficient_quota|credit_balance|spend_limit|usage_limit|billing|budget/;

/** Whether the same request may be sent again after a while. A refused request stays refused, and so does a bill. */
export function repeatable(status: number, error?: ApiError): boolean {
  if (status === 429) return !USED_UP.test(`${error?.code ?? ''} ${error?.type ?? ''}`);
  return status === 408 || status === 409 || (status >= 500 && status !== 501);
}

/** How long the server asks to wait, in milliseconds: `Retry-After` in seconds or as a date; nothing when it does not say. */
export function askedWait(headers: Headers, now = Date.now()): number | undefined {
  const said = headers.get('retry-after')?.trim();
  if (!said) return undefined;
  const ms = /^\d+(\.\d+)?$/.test(said) ? Number(said) * 1000 : Date.parse(said) - now;
  return Number.isFinite(ms) ? Math.max(0, ms) : undefined;
}

// ---- a stream ---------------------------------------------------------------

/** One server-sent event; its name is empty when the server gave none. */
export type ServerEvent = { event: string; data: string };

/**
 * Every server-sent event with its name, in order. Bytes may be split anywhere, also inside a letter; lines may end with
 * CR, LF or both; comments (`: ping`) and other fields are passed over. Leaving the loop ends the request.
 */
export async function* readNamedEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<ServerEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = '';
  let event = '';
  let data: string[] = [];
  try {
    for (;;) {
      const { value, done } = await reader.read();
      rest += decoder.decode(value, { stream: !done });
      // A CR at the very end may be the first half of CR LF, so it waits for the next bytes.
      const lines = rest.split(done ? /\r\n|\r|\n/ : /\r\n|\n|\r(?!$)/);
      rest = lines.pop()!;
      if (done) lines.push(rest, '');
      for (const line of lines) {
        if (line.startsWith('data:')) data.push(line.slice(line[5] === ' ' ? 6 : 5));
        else if (line.startsWith('event:')) event = line.slice(line[6] === ' ' ? 7 : 6);
        else if (line === '') {
          if (data.length) yield { event, data: data.join('\n') };
          event = '';
          data = [];
        }
      }
      if (done) return;
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}

/** The data of every event alone: this format gives its events no names. */
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  for await (const { data } of readNamedEvents(body)) yield data;
}

/** The parts of one answer put together: the first choice, the calls by their index, the usage wherever it stands. */
export class Joined {
  text = '';
  /** What a model thought aloud, in the two names servers use for it; OpenAI itself sends none. */
  reasoning = '';
  refusal = '';
  calls: Call[] = [];
  finish: string | undefined;
  model: string | undefined;
  usage: Usage | undefined;

  /** Takes one chunk of a stream, or a whole answer: they differ in `delta` and `message` only. */
  add(value: unknown): this {
    const chunk = fields(value);
    if (typeof chunk.model === 'string' && chunk.model) this.model = chunk.model;
    if (isObject(chunk.usage)) this.usage = chunk.usage as Usage;
    // A chunk with the usage has no choice, and a server may add chunks of its own.
    const choice = fields((Array.isArray(chunk.choices) ? chunk.choices : []).find((c) => (fields(c).index ?? 0) === 0));
    const part = fields(choice.delta ?? choice.message);
    if (typeof part.content === 'string') this.text += part.content;
    const thought = part.reasoning_content ?? part.reasoning;
    if (typeof thought === 'string') this.reasoning += thought;
    if (typeof part.refusal === 'string') this.refusal += part.refusal;
    for (const raw of Array.isArray(part.tool_calls) ? part.tool_calls : []) {
      const piece = fields(raw);
      const f = fields(piece.function);
      const at = typeof piece.index === 'number' ? piece.index : piece.id || !this.calls.length ? this.calls.length : this.calls.length - 1;
      const call = (this.calls[at] ??= { id: '', type: 'function', function: { name: '', arguments: '' } });
      if (typeof piece.id === 'string' && piece.id) call.id = piece.id;
      if (typeof f.name === 'string') call.function.name += f.name;
      if (typeof f.arguments === 'string') call.function.arguments += f.arguments;
    }
    if (typeof choice.finish_reason === 'string' && choice.finish_reason) this.finish = choice.finish_reason;
    return this;
  }

  /** The answer as the next request has to repeat it in `messages`. */
  get message(): Extract<Message, { role: 'assistant' }> {
    const calls = this.calls.filter(Boolean);
    return { role: 'assistant', content: this.text || (calls.length ? null : ''), ...(calls.length ? { tool_calls: calls } : {}) };
  }
}

// ---- what is wrong, in words ------------------------------------------------

const say = (value: unknown) => JSON.stringify(value)?.slice(0, 200) ?? String(value);
const count = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

export function usageProblems(usage: unknown): string[] {
  const u = fields(usage);
  if (!count(u.prompt_tokens) || !count(u.completion_tokens) || !count(u.total_tokens)) return [`usage is ${say(usage)}: prompt_tokens, completion_tokens and total_tokens are whole numbers`];
  return u.total_tokens === u.prompt_tokens + u.completion_tokens ? [] : [`usage does not add up: ${say(usage)}`];
}

function headProblems(value: Json, object: string): string[] {
  const problems: string[] = [];
  if (typeof value.id !== 'string' || !value.id) problems.push('the answer has no id');
  if (value.object !== object) problems.push(`object is ${say(value.object)}, not "${object}"`);
  if (typeof value.model !== 'string' || !value.model) problems.push('the answer does not name its model');
  // Milliseconds would be a date thousands of years away.
  if (!count(value.created) || value.created < 1e9 || value.created > 1e10) problems.push(`created is ${say(value.created)}, not a time in seconds`);
  return problems;
}

/** One whole answer. */
export function answerProblems(value: unknown): string[] {
  const answer = fields(value);
  const problems = headProblems(answer, 'chat.completion');
  const choice = fields(Array.isArray(answer.choices) ? answer.choices[0] : undefined);
  const message = fields(choice.message);
  if (choice.index !== 0) problems.push(`the first choice has the index ${say(choice.index)}`);
  if (message.role !== 'assistant') problems.push(`the role of the answer is ${say(message.role)}`);
  if (message.content !== null && typeof message.content !== 'string' && !Array.isArray(message.tool_calls)) problems.push(`content is ${say(message.content)}`);
  if (!(FINISH_REASONS as readonly unknown[]).includes(choice.finish_reason)) problems.push(`finish_reason is ${say(choice.finish_reason)}, not one of ${FINISH_REASONS.join(', ')}`);
  return [...problems, ...callProblems(message.tool_calls), ...usageProblems(answer.usage)];
}

/** The calls of one answer, whole or joined: each can be found, carried out and answered. */
export function callProblems(calls: unknown): string[] {
  if (calls === undefined || calls === null) return [];
  if (!Array.isArray(calls)) return [`tool_calls is ${say(calls)}`];
  const problems: string[] = [];
  const ids = new Set<unknown>();
  for (const raw of calls) {
    const call = fields(raw);
    const f = fields(call.function);
    if (typeof call.id !== 'string' || !call.id) problems.push(`a tool call has no id: ${say(raw)}`);
    else if (ids.has(call.id)) problems.push(`two tool calls have the id ${call.id}`);
    ids.add(call.id);
    if (call.type !== 'function') problems.push(`the type of a tool call is ${say(call.type)}`);
    if (typeof f.name !== 'string' || !f.name) problems.push(`a tool call names no function: ${say(raw)}`);
    if (typeof f.arguments !== 'string') problems.push(`the arguments of a tool call are ${say(f.arguments)}, not a JSON text`);
  }
  return problems;
}

/** A whole stream, the data of its events in order. `usage`: whether the request asked for it. */
export function streamProblems(events: readonly string[], usage: boolean): string[] {
  const problems: string[] = [];
  const add = (problem: string) => { if (!problems.includes(problem)) problems.push(problem); };
  if (events.at(-1) !== '[DONE]') add(`the stream ends with ${say(events.at(-1))}, not with [DONE]`);
  if (events.slice(0, -1).includes('[DONE]')) add('something came after [DONE]');
  let id: unknown;
  let finished = 0;
  let counted = 0;
  let first = true;
  for (const text of events) {
    if (text === '[DONE]') continue;
    let chunk: Json;
    try { chunk = fields(JSON.parse(text)); } catch { add(`an event is not JSON: ${say(text)}`); continue; }
    if (chunk.error) { add(`the stream carries an error: ${say(chunk.error)}`); continue; }
    for (const problem of headProblems(chunk, 'chat.completion.chunk')) add(problem);
    if (id !== undefined && chunk.id !== id) add(`the id changes from ${say(id)} to ${say(chunk.id)} inside one stream`);
    id ??= chunk.id;
    if (!Array.isArray(chunk.choices)) { add(`a chunk has no list of choices: ${say(text)}`); continue; }
    if (counted) add('a chunk came after the one with the usage');
    if (isObject(chunk.usage) && !chunk.choices.length) { counted++; for (const problem of usageProblems(chunk.usage)) add(problem); }
    if (!chunk.choices.length) {
      if (!usage) add('a chunk without a choice came though nobody asked for the usage: a client that reads the first choice falls on it');
      continue;
    }
    const choice = fields(chunk.choices[0]);
    const delta = fields(choice.delta);
    if (first && delta.role !== 'assistant') add(`the first part has the role ${say(delta.role)}, not "assistant"`);
    first = false;
    if (finished && (delta.content || delta.tool_calls)) add('a part of the answer came after its finish_reason');
    if (choice.finish_reason === undefined) add('a chunk leaves finish_reason out; it is null until the end');
    else if (choice.finish_reason !== null) {
      finished++;
      if (!(FINISH_REASONS as readonly unknown[]).includes(choice.finish_reason)) add(`finish_reason is ${say(choice.finish_reason)}, not one of ${FINISH_REASONS.join(', ')}`);
    }
  }
  if (finished !== 1) add(`the stream gives ${finished} finish reasons, not one`);
  if (usage && counted !== 1) add(`the usage was asked for and came in ${counted} chunks of its own, not in one`);
  return problems;
}

// ---- what a follower gives to the suite -------------------------------------

/** A server as the suite reaches it: by its address, as any client would. */
export type ServerSubject = {
  /** The address with its version, such as `http://127.0.0.1:4201/v1`. */
  url: string;
  key?: string;
  headers?: Record<string, string>;
  model: string;
  /** A question that is answered in a few words. */
  prompt: string;
  /** For `tools`: a question that makes the model call the tool `get_weather` for a city; the suite offers it. */
  tools?: string;
  /** For `long`: a question that is answered long enough to be stopped halfway. */
  long?: string;
  /** How long one answer may take; 20 seconds by default. A real model needs more than a test one. */
  timeoutMs?: number;
};

/** A program between a client and another server of the same format. The suite gives it the server and looks at both ends. */
export type Gateway = (upstream: { url: string; key: string; model: string }) => Promise<{ server: ServerSubject; stop?: () => unknown }>;

export type ClientAsk = { url: string; key: string; request: ChatRequest; signal?: AbortSignal; onText?: (text: string) => void };
export type ClientAnswer = { text: string; calls: { id: string; name: string; arguments: string }[]; finish: string; usage?: { input: number; output: number } };
export type ClientSubject = {
  /**
   * One answer. Rejects when there is none: the error has the `status` and the `code` of a refusal, and words without
   * the key. With `request.stream` false the answer is asked for whole.
   */
  ask(ask: ClientAsk): Promise<ClientAnswer>;
  models?(server: { url: string; key: string }): Promise<string[]>;
};

/** What a follower gives to the suite, by what it is. */
export type OpenAiSubject = { server?: ServerSubject; gateway?: Gateway; client?: ClientSubject };
