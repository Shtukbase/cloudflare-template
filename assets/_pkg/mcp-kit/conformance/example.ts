// A small server for the suite and for a first try: `bun conformance/example.ts` serves it over standard streams.
import { createServer, serveStdio, type Surface } from '../src/index.ts';

export const surface: Surface<{ user: string } | undefined> = {
  name: 'mcp-kit-example',
  version: '0.1.0',
  instructions: 'Use sum to add numbers.',
  tools: [
    {
      name: 'sum',
      title: 'Add numbers',
      description: 'Adds a list of numbers.',
      inputSchema: { type: 'object', properties: { numbers: { type: 'array', items: { type: 'number' } }, unit: { type: 'string', 'x-mcp-header': 'Unit' } }, required: ['numbers'] },
      outputSchema: { type: 'object', properties: { sum: { type: 'number' } }, required: ['sum'] },
      annotations: { readOnlyHint: true },
    },
  ],
  async call(_name, args) {
    const numbers = args.numbers;
    if (!Array.isArray(numbers) || !numbers.every((n) => typeof n === 'number')) throw new Error('numbers has to be a list of numbers');
    const sum = numbers.reduce((a, b) => a + b, 0);
    return { content: [{ type: 'text', text: JSON.stringify({ sum }) }], structuredContent: { sum } };
  },
};

if (import.meta.main) await serveStdio(createServer(surface as Surface));
