// Opens the HTML pages of a package in a headless Chrome, alone and in front of a host, and gives the subject of the suite
// of contract-app. One browser looks at all pages of a package.
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, extname, join, normalize, resolve } from 'node:path';
import type { AppPage, AppSubject, Seen } from '../../contract-app/conformance/suite.ts';
import { findChrome, start } from '../../std-wcag/lib/browser.ts';
import type { FromHost, Look, Space, Step } from './tape.ts';

export type { Space, SpaceRecord, Step } from './tape.ts';

/** A page to look at: the file inside the package, what the host has for it, and how a person changes a record on it. */
export type PageLook = Space & { file: string; change?: Step[] };

const KIT: Record<string, string> = {
  'components.css': 'components-kit/components.css', 'page.js': 'components-kit/page.js', 'style.css': 'style-desktop/style.css',
};
const transpiled = (file: string) => new Bun.Transpiler({ loader: 'ts', target: 'browser' }).transformSync(readFileSync(join(import.meta.dir, file), 'utf8'));
const html = (text: string) => new Response(text, { headers: { 'content-type': 'text/html; charset=utf-8' } });

/** Whether pages can be looked at on this machine. */
export const canLook = () => findChrome() !== null;

/** Puts the probe before everything the page runs. The header comment and the doctype stay first. */
export function withProbe(page: string, probe: string, next: string | null): string {
  const script = `<script>(() => { const NEXT = ${JSON.stringify(next)}; ${probe} })()</script>`;
  const head = /<head[^>]*>/i.exec(page);
  return head ? page.slice(0, head.index + head[0].length) + script + page.slice(head.index + head[0].length) : script + page;
}

async function seePages(dir: string, looks: PageLook[], timeout: number): Promise<Seen[]> {
  const root = dirname(dir), id = basename(dir);
  const probe = transpiled('probe.ts');
  const alone = looks.map(({ file }) => `/${id}/${file}`);
  const tasks: Look[] = looks.map(({ file, change, ...space }) => ({ file, src: `/_pkg/${id}/${file}`, space, change }));
  const seenAlone = new Map<string, Seen['alone']>();
  const report = Promise.withResolvers<FromHost[]>();
  const server = Bun.serve({
    port: 0, hostname: '127.0.0.1', idleTimeout: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      if (pathname === '/__app/') return html(`<!doctype html><meta charset="utf-8"><title>host</title><body><script type="module">${transpiled('host.ts').replaceAll('</script', '<\\/script')}</script>`);
      if (pathname === '/__app/looks') return Response.json(tasks);
      if (pathname === '/__app/alone') {
        const { at, ...said } = (await request.json()) as Seen['alone'] & { at: string };
        seenAlone.set(at, said);
        return new Response();
      }
      if (pathname === '/__app/seen') {
        const said = (await request.json()) as { seen: FromHost[]; error?: string };
        said.error ? report.reject(new Error(said.error)) : report.resolve(said.seen);
        return new Response();
      }
      const hosted = pathname.startsWith('/_pkg/');
      const kit = KIT[pathname.replace(/^\/_kit\//, '')];
      const path = normalize(decodeURIComponent(hosted ? pathname.slice('/_pkg/'.length) : pathname.startsWith('/_kit/') && kit ? kit : pathname));
      const file = join(root, path);
      if (!existsSync(file) || !extname(file)) return new Response(null, { status: 404 });
      if (extname(file) !== '.html') return new Response(Bun.file(file));
      const n = alone.indexOf(pathname);
      return html(withProbe(readFileSync(file, 'utf8'), probe, hosted || n < 0 ? null : alone[n + 1] ?? '/__app/'));
    },
  });
  const browser = start(`http://127.0.0.1:${server.port}${alone[0]}`);
  const late = setTimeout(() => report.reject(new Error(`the browser did not answer in ${timeout / 1000} seconds`)), timeout);
  try {
    const framed = await Promise.race([report.promise, browser.exited.then((code): never => { throw new Error(`the browser stopped with code ${code}`); })]);
    return framed.map((seen, i) => ({ ...seen, alone: seenAlone.get(alone[i]!) ?? { text: '', errors: [] } }));
  } finally {
    clearTimeout(late);
    await browser.stop();
    server.stop(true);
  }
}

const kept = new Map<string, Promise<AppSubject>>();

/** The subject of the suite: the pages of the package in `dir`. The browser looks once, whatever the number of cases. */
export function appSubject(dir: string, looks: PageLook[], { timeout = 90_000 } = {}): Promise<AppSubject> {
  const at = resolve(dir);
  const make = async () => {
    const files = [...new Map(looks.map((look) => [look.file, look])).values()];
    const seen = canLook() ? await seePages(at, files, timeout) : [];
    return { pages: files.map(({ file }, i): AppPage => ({ file, html: readFileSync(join(at, file), 'utf8'), seen: seen[i] })) };
  };
  if (!kept.has(at)) kept.set(at, make());
  return kept.get(at)!;
}

/** What the adapter of a package exports: `runsOn`, `features` and `create`. */
export function appAdapter(dir: string, looks: PageLook[]) {
  return {
    runsOn: ['any'],
    features: canLook() ? ['browser', ...(looks.some((look) => look.change) ? ['change'] : [])] : [],
    create: async () => ({ subject: await appSubject(dir, looks) }),
  };
}
