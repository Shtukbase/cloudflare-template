// The server over standard streams: one message a line. Nothing else may go to stdout, so a tool that wants to say
// something to a person writes to stderr. Requests run side by side; `notifications/cancelled` stops one.
import { ERRORS, type Id, type Message, type Reply } from '../../std-mcp/src/index.ts';
import type { Server } from './server.ts';

export type Streams = { input: AsyncIterable<Uint8Array>; write(line: string): void };

const process_ = (): Streams => ({ input: Bun.stdin.stream() as unknown as AsyncIterable<Uint8Array>, write: (line) => void process.stdout.write(line) });

/** Serves until the input ends, then waits for the answers still on their way. */
export async function serveStdio(server: Server<undefined>, streams: Streams = process_()): Promise<void> {
  const running = new Map<Id, AbortController>();
  const work = new Set<Promise<void>>();
  const send = (reply: Reply) => streams.write(`${JSON.stringify(reply)}\n`);

  async function take(line: string): Promise<void> {
    let message: Message;
    try { message = JSON.parse(line) as Message; } catch { return send({ jsonrpc: '2.0', id: null, error: { code: ERRORS.parse, message: 'Parse error' } }); }
    if (message?.method === 'notifications/cancelled') return running.get(message.params?.requestId as Id)?.abort();
    const stop = new AbortController();
    if (message?.id !== undefined) running.set(message.id, stop);
    const reply = await server.answer(message, { context: undefined, signal: stop.signal });
    if (running.get(message?.id as Id) === stop) running.delete(message.id as Id);
    if (reply && !stop.signal.aborted) send(reply);
  }

  const decoder = new TextDecoder();
  let rest = '';
  const start = (line: string) => {
    if (!line.trim()) return;
    const job = take(line).finally(() => work.delete(job));
    work.add(job);
  };
  for await (const chunk of streams.input) {
    const lines = (rest + decoder.decode(chunk, { stream: true })).split('\n');
    rest = lines.pop()!;
    lines.forEach(start);
  }
  start(rest);
  await Promise.all(work);
}
