// Puts the chunks of a stream in the OpenAI format together into one answer, for a follower whose engine or library
// already gives the chunks as objects. A client of an address reads them from the wire itself (`models-lite`).
import type { Completion, CompletionDelta } from './index.ts';

export type Chunk = {
  choices?: { delta?: CompletionDelta | null; finish_reason?: string | null }[];
  usage?: Completion['usage'] | null;
  error?: unknown;
};

/** Rejects when the stream ends without its end (MO-R04) or when the caller stopped it (MO-R05). */
export async function gather(chunks: AsyncIterable<Chunk>, onDelta?: (delta: CompletionDelta) => void, signal?: AbortSignal): Promise<Completion> {
  const calls = new Map<number, Completion['tool_calls'][number]>();
  let content = '', thinking = '', usage: Completion['usage'], finished = false;
  for await (const chunk of chunks) {
    signal?.throwIfAborted();
    if (chunk.error) throw new Error('The model stopped with an error');
    usage = chunk.usage ?? usage;
    for (const { delta, finish_reason } of chunk.choices ?? []) {
      finished ||= !!finish_reason;
      if (!delta) continue;
      content += delta.content ?? '';
      thinking += delta.reasoning_content ?? delta.reasoning ?? '';
      for (const [i, part] of (delta.tool_calls ?? []).entries()) {
        const at = part.index ?? i, call = calls.get(at) ?? { id: '', type: 'function' as const, function: { name: '', arguments: '' } };
        call.id ||= part.id ?? '';
        call.function.name += part.function?.name ?? '';
        call.function.arguments += part.function?.arguments ?? '';
        calls.set(at, call);
      }
      onDelta?.(delta);
    }
  }
  signal?.throwIfAborted();
  if (!finished) throw new Error('The answer was cut before its end');
  return { role: 'assistant', content, thinking, tool_calls: [...calls].sort(([a], [b]) => a - b).map(([, call]) => call), ...(usage ? { usage } : {}) };
}
