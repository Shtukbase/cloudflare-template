// A provider that plays the script of the suite over the OpenAI format, for the adapters: give its `fetch` to a server
// on this computer, or in place of the global one. It keeps what it was sent and notices who hung up.
import type { CompletionDelta } from '../src/index.ts';
import { script } from './suite.ts';

export const SECRET = 'example-secret-of-the-provider';
export type Sent = { model: string; messages: unknown; authorization: string | null };

const usageOf = (u: { prompt_tokens: number; completion_tokens: number }) => ({ ...u, total_tokens: u.prompt_tokens + u.completion_tokens });

export function openAiProvider() {
  const sent: Sent[] = [];
  let hungUp = 0;
  const line = (value: unknown) => new TextEncoder().encode(`data: ${typeof value === 'string' ? value : JSON.stringify(value)}\n\n`);
  const chunk = (delta: object, finish_reason: string | null = null) => line({ id: 'answer', object: 'chat.completion.chunk', created: 1, model: 'script', choices: [{ index: 0, delta, finish_reason }] });
  async function handler(request: Request): Promise<Response> {
    const at = new URL(request.url).pathname;
    if (request.method === 'GET' && at.endsWith('/models')) return Response.json({ object: 'list', data: Object.keys(script).map((id) => ({ id, object: 'model', owned_by: 'script' })) });
    if (request.method !== 'POST' || !at.endsWith('/chat/completions')) return Response.json({ error: { message: 'No such route' } }, { status: 404 });
    const body = await request.json() as { model: string; messages: unknown; stream?: boolean; stream_options?: { include_usage?: boolean } };
    sent.push({ model: body.model, messages: body.messages, authorization: request.headers.get('authorization') });
    const play = script[body.model as keyof typeof script];
    if (!play) return Response.json({ error: { code: 'model_not_found', message: 'No such model' } }, { status: 404 });
    if ('refuse' in play) return Response.json({ error: { code: 'provider_failed', message: `The key ${SECRET} is not good enough for this model` } }, { status: play.refuse });
    if (!body.stream) {
      if (play.then !== 'stop' && play.then !== 'tool_calls') return Response.json({ error: { message: 'The provider stopped' } }, { status: 500 });
      const calls = new Map<number, { id: string; type: 'function'; function: { name: string; arguments: string } }>();
      for (const part of play.deltas.flatMap((d: CompletionDelta) => d.tool_calls ?? [])) {
        const call = calls.get(part.index!) ?? { id: part.id!, type: 'function' as const, function: { name: part.function!.name!, arguments: '' } };
        call.function.arguments += part.function?.arguments ?? '';
        calls.set(part.index!, call);
      }
      const content = play.deltas.map((d: CompletionDelta) => d.content ?? '').join('');
      const message = { role: 'assistant', content: content || null, ...(calls.size ? { tool_calls: [...calls.values()] } : {}) };
      return Response.json({ id: 'answer', object: 'chat.completion', created: 1, model: body.model, choices: [{ index: 0, message, finish_reason: play.then }], ...('usage' in play ? { usage: usageOf(play.usage) } : {}) });
    }
    let stop = () => {};
    const stream = new ReadableStream<Uint8Array>({
      async start(to) {
        let open = true;
        stop = () => { if (open) { open = false; hungUp++; } };
        request.signal.addEventListener('abort', () => stop(), { once: true });
        to.enqueue(chunk({ role: 'assistant', content: '' }));
        for (const delta of play.deltas) {
          if (!open) return;
          const bytes = chunk(delta), half = Math.floor(bytes.length / 2);
          // Each packet comes in two parts, so a character may be cut in the middle.
          to.enqueue(bytes.slice(0, half));
          await new Promise((done) => setTimeout(done, 1));
          if (!open) return;
          to.enqueue(bytes.slice(half));
        }
        if (play.then === 'wait') return;
        open = false;
        if (play.then === 'cut') return void to.close();
        if (play.then === 'error') { to.enqueue(line({ error: { message: 'The provider stopped' } })); to.enqueue(line('[DONE]')); return void to.close(); }
        to.enqueue(chunk({}, play.then));
        // As at OpenAI: the count of a stream comes only to who asked for it.
        if ('usage' in play && body.stream_options?.include_usage) to.enqueue(line({ id: 'answer', object: 'chat.completion.chunk', created: 1, model: 'script', choices: [], usage: usageOf(play.usage) }));
        to.enqueue(line('[DONE]'));
        to.close();
      },
      cancel() { stop(); },
    });
    return new Response(stream, { headers: { 'content-type': 'text/event-stream' } });
  }
  return { fetch: handler, sent: () => sent, hungUp: () => hungUp };
}
