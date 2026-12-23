/*
---
name: probe
title: "Try any model server with an OpenAI-compatible address against this standard (sends it a dozen short questions)"
helper: doctor
effect: write
---
*/
// `probe --url <address with /v1>`, with
//   --model <id>        the model to ask; by default the first one on the server's list
//   --key-env <NAME>    the variable that holds the key; the key itself is never an argument, where others can read it
//   --prompt "<text>"   a question with a short answer
//   --tools yes|"<text>" the model can call tools: tries a call and its result
//   --long yes|"<text>" stops a long answer halfway and asks again
//   --seconds <n>       how long one answer may take, 60 by default
// One line per case; exits 1 when a case failed. Every case is a real question or a few, and somebody may pay for them.
import { helperArgs } from '../../std-standard/lib/kit.ts';
import { cases } from '../conformance/suite.ts';
import { fields, type ServerSubject } from '../src/index.ts';

export type ProbeOptions = { url: string; key?: string; model?: string; prompt?: string; tools?: string; long?: string; seconds?: number };
export type ProbeLine = { id: string; norm: string; status: 'passed' | 'failed' | 'skipped'; why?: string };

export async function probe(o: ProbeOptions, report: (line: ProbeLine) => void = () => {}): Promise<ProbeLine[]> {
  const url = o.url.replace(/\/+$/, '');
  let model = o.model;
  if (!model) {
    const list = await fetch(`${url}/models`, { headers: o.key ? { authorization: `Bearer ${o.key}` } : {}, signal: AbortSignal.timeout(20_000) });
    const data = fields(await list.json().catch(() => null)).data;
    model = String(fields(Array.isArray(data) ? data[0] : undefined).id ?? '');
    if (!model) throw new Error(`${url}/models answered ${list.status} and names no model: say which one with --model`);
  }
  const server: ServerSubject = {
    url, model, ...(o.key ? { key: o.key } : {}), timeoutMs: (o.seconds ?? 60) * 1000,
    prompt: o.prompt ?? 'Answer with the one word "ready".',
    tools: o.tools === 'yes' ? 'What is the weather in Oslo now? Use the tool get_weather.' : o.tools,
    long: o.long === 'yes' ? 'Write the numbers from 1 to 500, one on each line.' : o.long,
  };
  const features = ['server', ...(o.key ? ['locked'] : []), ...(server.tools ? ['tools'] : []), ...(server.long ? ['long'] : [])];
  const lines: ProbeLine[] = [];
  for (const { id, norm, needs, run } of cases) {
    if (!needs || !/^server\./.test(id)) continue; // about the adapter, a gateway or a client
    let line: ProbeLine = { id, norm, status: 'skipped' };
    if (features.includes(needs)) {
      try {
        await run({ server }, { tmp: '', target: 'any' });
        line = { id, norm, status: 'passed' };
      } catch (error) {
        const why = (error as Error).message.split('\n')[0]!;
        line = { id, norm, status: 'failed', why: o.key ? why.replaceAll(o.key, '<key>') : why };
      }
    }
    lines.push(line);
    report(line);
  }
  return lines;
}

if (import.meta.main) {
  const { options } = helperArgs(process.argv.slice(2));
  if (!options.url) {
    console.error('usage: probe --url <address with /v1> [--model <id>] [--key-env <NAME>] [--prompt <text>] [--tools yes] [--long yes] [--seconds <n>]');
    process.exit(2);
  }
  const key = options['key-env'] ? process.env[options['key-env']] : undefined;
  if (options['key-env'] && !key) {
    console.error(`The variable ${options['key-env']} is empty: put the key of the server there.`);
    process.exit(2);
  }
  const lines = await probe(
    { url: options.url, key, model: options.model, prompt: options.prompt, tools: options.tools, long: options.long, ...(options.seconds ? { seconds: Number(options.seconds) } : {}) },
    (l) => { if (l.status !== 'skipped') console.log(`${l.status === 'passed' ? 'ok  ' : 'FAIL'} ${l.norm} ${l.id}${l.why ? `: ${l.why}` : ''}`); },
  );
  const count = (status: ProbeLine['status']) => lines.filter((l) => l.status === status).length;
  console.log(`${count('passed')} passed, ${count('failed')} failed, ${count('skipped')} do not apply`);
  process.exit(count('failed') ? 1 : 0);
}
