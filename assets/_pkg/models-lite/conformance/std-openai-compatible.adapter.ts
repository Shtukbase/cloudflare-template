import type { CompletionModels } from '../../contract-models/src/index.ts';
import type { OpenAiSubject } from '../../std-openai-compatible/src/index.ts';
import '../llm.js';

const { createModels } = (globalThis as typeof globalThis & { shtukLLM: { createModels(endpoint: string, key?: string): CompletionModels } }).shtukLLM;

export const runsOn = ['any'];
/** It always asks for a stream and sends no request twice, so `repeats` is not here. */
export const features = ['client', 'streams', 'calls', 'lists'];

export const create = () => ({
  subject: {
    client: {
      async ask({ url, key, request, signal, onText }) {
        const answer = await createModels(url, key).complete(request, (delta) => { if (delta.content) onText?.(delta.content); }, signal);
        return { text: answer.content, finish: answer.finish_reason, calls: answer.tool_calls.map((c) => ({ id: c.id, ...c.function })) };
      },
      models: ({ url, key }) => createModels(url, key).list(),
    },
  } satisfies OpenAiSubject,
});
