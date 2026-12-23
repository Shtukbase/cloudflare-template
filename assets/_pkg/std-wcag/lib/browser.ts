// Looks at screens in a headless Chrome or Chromium: serves them, axe-core and the probe from one local address, starts
// the browser on it and waits for the report. An application at an address is passed through, so its pages have the
// origin of the probe.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Report, Screen } from './screens.ts';

const MAC = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
/** Headers that would keep a page out of a frame or the probe out of the page. */
const GUARDS = ['content-security-policy', 'x-frame-options', 'cross-origin-opener-policy', 'content-encoding', 'content-length'];

/** `$CHROME`, the application of macOS, or one on the PATH. */
export function findChrome(): string | null {
  const named = [process.env.CHROME, MAC].find((file) => file && existsSync(file));
  return named ?? ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].map((name) => Bun.which(name)).find(Boolean) ?? null;
}

export function findAxe(): string | null {
  try { return Bun.resolveSync('axe-core/axe.min.js', import.meta.dir); } catch { return null; }
}

/** Why the screens cannot be looked at on this machine, or null when they can. */
export function notHere(): string | null {
  if (!findAxe()) return 'axe-core is not installed: run `bun install` in the folder of std-wcag';
  if (!findChrome()) return 'no Chrome or Chromium: set CHROME to the path of one';
  return null;
}

const page = (script: string) => `<!doctype html><meta charset="utf-8"><title>std-wcag</title>
<style>body { margin: 0 } iframe { border: 0; display: block }</style><iframe title="screen"></iframe>
<script type="module">${script.replaceAll('</script', '<\\/script')}</script>`;
const html = (text: string) => new Response(text, { headers: { 'content-type': 'text/html; charset=utf-8' } });

/** One browser for so many screens; more browsers at once only when there are cores for them. */
const SCREENS_A_BROWSER = 40;

/** Opens the address in a browser of its own, with a profile of its own, and gives the way to stop it. */
export function start(address: string) {
  const profile = mkdtempSync(join(tmpdir(), 'std-wcag-'));
  // The browser refuses to run as root inside its sandbox; anywhere else the sandbox stays.
  const root = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  const browser = Bun.spawn([findChrome()!, '--headless=new', ...root, '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-component-update', '--disable-sync', '--force-prefers-reduced-motion',
    '--window-size=1400,900', '--remote-debugging-port=0', `--user-data-dir=${profile}`, address], { stdout: 'ignore', stderr: 'ignore' });
  return {
    exited: browser.exited,
    async stop() {
      browser.kill();
      await browser.exited;
      rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
    },
  };
}

/** Every screen, looked at once. Throws when a screen does not open or a browser does not answer in time. */
export async function lookAt(screens: readonly Screen[], { timeout = 240_000 } = {}): Promise<Report> {
  const why = notHere();
  if (why) throw new Error(why);
  const origins = new Set(screens.flatMap((s) => (s.url ? [new URL(s.url).origin] : [])));
  if (origins.size > 1) throw new Error(`the screens have several origins (${[...origins].join(', ')}): look at one application at a time`);
  const [origin] = origins;
  const tasks = screens.map(({ html: _, url, ...rest }, i) => {
    const at = url && new URL(url);
    return { ...rest, src: at ? at.pathname + at.search + at.hash : `/__wcag/screen/${i}` };
  });
  const probe = new Bun.Transpiler({ loader: 'ts', target: 'browser' }).transformSync(readFileSync(join(import.meta.dir, 'probe.ts'), 'utf8'));
  const jobs = Math.max(1, Math.min(4, availableParallelism() - 1, Math.ceil(screens.length / SCREENS_A_BROWSER)));
  const reports = Array.from({ length: jobs }, () => Promise.withResolvers<Report>());

  const server = Bun.serve({
    port: 0, hostname: '127.0.0.1', idleTimeout: 0,
    async fetch(request) {
      const { pathname, search } = new URL(request.url), job = Number(search.slice(1));
      if (pathname === '/__wcag/') return html(page(probe));
      if (pathname === '/__wcag/axe.js') return new Response(Bun.file(findAxe()!), { headers: { 'cache-control': 'max-age=3600' } });
      if (pathname === '/__wcag/tasks') return Response.json(tasks.filter((_, i) => i % jobs === job));
      const own = screens[Number(/^\/__wcag\/screen\/(\d+)$/.exec(pathname)?.[1])]?.html;
      if (own !== undefined) return html(own);
      if (pathname === '/__wcag/done') {
        const said = (await request.json()) as Report & { error?: string };
        said.error ? reports[job].reject(new Error(said.error)) : reports[job].resolve(said);
        return new Response();
      }
      if (!origin) return new Response(null, { status: 404 });
      const { method, headers } = request;
      const answer = await fetch(origin + pathname + search, { method, headers, redirect: 'manual', body: request.body });
      const kept = new Headers(answer.headers);
      for (const name of GUARDS) kept.delete(name);
      return new Response(answer.body, { status: answer.status, headers: kept });
    },
  });
  const browsers = reports.map((_, job) => start(`http://127.0.0.1:${server.port}/__wcag/?${job}`));
  const late = Promise.withResolvers<never>();
  const timer = setTimeout(() => late.reject(new Error(`the browser did not answer in ${timeout / 1000} seconds`)), timeout);
  try {
    const seen = await Promise.race([late.promise, Promise.all(reports.map((r) => r.promise)),
      ...browsers.map((b) => b.exited.then((code): never => { throw new Error(`the browser stopped with code ${code}`); }))]);
    const unsure: Report['unsure'] = {};
    for (const report of seen) for (const [rule, n] of Object.entries(report.unsure)) unsure[rule] = (unsure[rule] ?? 0) + n;
    return { screens: screens.map((s) => s.id), found: seen.flatMap((r) => r.found), unsure };
  } finally {
    clearTimeout(timer);
    await Promise.all(browsers.map((b) => b.stop()));
    server.stop(true);
  }
}
