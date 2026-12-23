// The adapter of models-lite to the suite of contract-models: its client against a provider on this computer that plays
// the script in the OpenAI format.
import { openAiProvider, SECRET } from '../../contract-models/conformance/provider.ts';
import type { CompletionModels } from '../../contract-models/src/index.ts';
import '../llm.js';

export const runsOn = ['desktop', 'vps', 'cli'];
export const features: string[] = [];
const { createModels } = (globalThis as typeof globalThis & { shtukLLM: { createModels(endpoint: string, key?: string): CompletionModels } }).shtukLLM;

export function create() {
  const provider = openAiProvider(), server = Bun.serve({ port: 0, hostname: '127.0.0.1', idleTimeout: 0, fetch: provider.fetch });
  return {
    subject: { models: createModels(`http://127.0.0.1:${server.port}/v1`, SECRET), sent: provider.sent, hungUp: provider.hungUp, secret: SECRET },
    dispose: () => server.stop(true),
  };
}
