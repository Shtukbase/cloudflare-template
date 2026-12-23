/*
---
name: probe
title: "Try a running MCP server, ours or somebody else's, against this standard (sends requests and one call that only reads)"
helper: doctor
effect: read
---
*/
// `probe <address> [--token-env NAME]` or `probe --command "<command>"`, both with
// `[--call <tool> --args '<json>']`. Without --call it takes a tool that says it only reads and needs no arguments.
// One line per case; exits 1 when a case failed. Nothing of the answers is kept.
import { helperArgs } from '../../std-standard/lib/kit.ts';
import { cases } from '../conformance/suite.ts';
import { headersOf, readReply, request, type Json, type SampleCall, type ServerSubject, type Tool } from '../src/index.ts';

export type ProbeOptions = { url?: string; command?: string; headers?: Record<string, string>; call?: SampleCall };
export type ProbeLine = { id: string; norm: string; status: 'passed' | 'failed' | 'skipped'; why?: string };

/** What the server shows of itself: which cases apply to it, and a call that is safe to make. */
async function look(o: ProbeOptions): Promise<{ features: string[]; call: SampleCall }> {
  if (o.command) {
    if (!o.call) throw new Error('a command needs --call <tool> [--args <json>]: name a tool that only reads');
    return { features: ['server', 'stdio'], call: o.call };
  }
  const ask = async (method: string, headers: Record<string, string>) => {
    const message = request(method);
    const response = await fetch(o.url!, { method: 'POST', headers: { ...headersOf(message), ...headers }, body: JSON.stringify(message) });
    return { status: response.status, reply: await readReply(response, message.id) };
  };
  const found = await ask('server/discover', o.headers ?? {});
  if (found.status === 401) throw new Error('the server asks to sign in: give --token-env <the variable that holds a token>');
  const versions = (found.reply?.result?.supportedVersions ?? []) as string[];
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(o.url!).hostname);
  const features = ['server', 'http', ...(local ? ['local'] : []), ...(versions.length > 1 ? ['legacy'] : [])];
  if (o.headers?.Authorization && (await ask('server/discover', {})).status === 401) features.push('auth');
  if (o.call) return { features, call: o.call };
  const tools = ((await ask('tools/list', o.headers ?? {})).reply?.result?.tools ?? []) as Tool[];
  const safe = tools.find((t) => t.annotations?.readOnlyHint === true && !(t.inputSchema as Json).required);
  if (!safe) throw new Error(`no tool says it only reads and needs no arguments: give --call, one of ${tools.map((t) => t.name).join(', ') || '(the server lists none)'}`);
  return { features, call: { name: safe.name, arguments: {} } };
}

export async function probe(o: ProbeOptions): Promise<ProbeLine[]> {
  const { features, call } = await look(o);
  const server: ServerSubject = { call, ...(o.url ? { http: { url: o.url, headers: o.headers } } : { stdio: { command: ['sh', '-c', o.command!] } }) };
  const lines: ProbeLine[] = [];
  for (const { id, norm, needs, run } of cases) {
    if (!needs) continue; // about the adapter, not about a server
    if (!features.includes(needs) || (id === 'server.call-failed' && !server.fails)) { lines.push({ id, norm, status: 'skipped' }); continue; }
    try {
      await run({ server }, { tmp: '', target: 'any' });
      lines.push({ id, norm, status: 'passed' });
    } catch (error) {
      lines.push({ id, norm, status: 'failed', why: (error as Error).message.split('\n')[0] });
    }
  }
  return lines;
}

if (import.meta.main) {
  const { options, positionals } = helperArgs(process.argv.slice(2));
  const token = options['token-env'] ? process.env[options['token-env']] : undefined;
  if (!positionals[0] === !options.command) {
    console.error('usage: probe <address> [--token-env NAME] | --command "<command>"  [--call <tool> --args <json>]');
    process.exit(2);
  }
  try {
    const lines = await probe({
      url: positionals[0], command: options.command,
      ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
      ...(options.call ? { call: { name: options.call, arguments: JSON.parse(options.args ?? '{}') } } : {}),
    });
    for (const l of lines) if (l.status !== 'skipped') console.log(`${l.status === 'passed' ? 'ok  ' : 'FAIL'} ${l.norm} ${l.id}${l.why ? `: ${l.why}` : ''}`);
    const failed = lines.filter((l) => l.status === 'failed').length;
    console.log(`${lines.filter((l) => l.status === 'passed').length} passed, ${failed} failed, ${lines.filter((l) => l.status === 'skipped').length} do not apply`);
    process.exit(failed ? 1 : 0);
  } catch (error) {
    console.error(`probe: ${(error as Error).message}`);
    process.exit(2);
  }
}
