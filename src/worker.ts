import { Space as BaseSpace } from './members.ts';
import { noStore, sameOrigin, sameSecret, spaceCookie, spaceCredential, spaceOAuth } from './oauth.ts';

import leadFiles from './blueprint-leads.json';
export class Space extends BaseSpace {
  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== '/_setup') return super.fetch(request);
    const choice = url.searchParams.get('choice');
    return this.ctx.blockConcurrencyWhile(async () => {
      if ((await this.list('/')).length) return new Response(null, { status: 204 });
      if (choice === null) return new Response(`<!doctype html><html lang="en">
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Set up your space</title><link rel="stylesheet" href="/_kit/components.css">
<link rel="stylesheet" href="/_kit/style.css">
<main class="kx-page"><h1>Set up your space</h1><form method="post" action="/_setup">
<button name="choice" value="leads">Leads</button>
<button name="choice" value="empty">Empty space</button></form></main></html>`,
      { headers: { ...noStore, 'Content-Type': 'text/html; charset=utf-8' } });
      const files = choice === 'leads' ? leadFiles : [{ path: '/index.md', text: '---\ntype: Space\ntitle: Home\n---\n' }];
      await this.ctx.storage.transaction(async () => {
        for (const { path, text } of files) await this.put(path, text);
      });
      return new Response(null, { status: 204 });
    });
  }
}
async function firstRun(request: Request, env: Env, url: URL): Promise<Response | undefined> {
  if (!authorized(request, env.SPACE_TOKEN)) {
    return request.method === 'POST' ? loginRedirect(302) : undefined;
  }
  const setup = new URL('/_setup', url);
  if (request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 });
    const choice = (await request.formData().catch(() => null))?.get('choice');
    if (choice !== 'leads' && choice !== 'empty') return new Response(null, { status: 400 });
    setup.searchParams.set('choice', choice);
  }
  const response = await env.SPACE.get(env.SPACE.idFromName('space')).fetch(new Request(setup));
  if (response.status !== 204) return response;
  if (request.method === 'POST') return new Response(null, { status: 303, headers: { ...noStore, Location: '/' } });
}

interface Env {
  SPACE: DurableObjectNamespace<Space>;
  ASSETS: Fetcher;
  SPACE_TOKEN?: string;
  SPACE_INFO: string;
}

function textContentType(path: string): string {
  const extension = path.split('.').at(-1)?.toLowerCase();
  const types: Record<string, string> = {
    css: 'text/css', csv: 'text/csv', html: 'text/html', js: 'text/javascript', mjs: 'text/javascript',
    json: 'application/json', map: 'application/json', md: 'text/markdown', svg: 'image/svg+xml',
    txt: 'text/plain', yaml: 'application/yaml', yml: 'application/yaml', xml: 'application/xml',
  };
  return (extension && Object.hasOwn(types, extension) ? types[extension] : 'text/plain') + '; charset=utf-8';
}

function authorized(request: Request, token: string | undefined): boolean {
  const credential = spaceCredential(request);
  return Boolean(credential && token && sameSecret(credential, token));
}

function loginRedirect(status: number, cookie?: string): Response {
  const headers = new Headers({ ...noStore, Location: cookie ? '/' : '/_login' });
  if (cookie) headers.set('Set-Cookie', spaceCookie(cookie));
  return new Response(null, { status, headers });
}

const loginPage = `<!doctype html>
<html lang="en" data-skin="calm">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in</title>
<link rel="stylesheet" href="/_kit/components.css">
<link rel="stylesheet" href="/_kit/style.css">
</head>
<body><main class="kx-page">
<h1>Sign in</h1>
<form method="post" action="/_login">
<label>Space or member token <input type="password" name="token" autocomplete="current-password" required></label>
<button class="lx-btn on" type="submit">Sign in</button>
</form>
</main></body></html>`;

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const { method } = request;
    const reading = method === 'GET' || method === 'HEAD';
    const space = env.SPACE.get(env.SPACE.idFromName('space'));

    if (path.startsWith('/.well-known/') || path.startsWith('/oauth/')) {
      const response = await spaceOAuth(request, space, JSON.parse(env.SPACE_INFO).name);
      if (response) return response;
    }

    if (path === '/_login') {
      if (reading) return new Response(method === 'HEAD' ? null : loginPage, {
        headers: { ...noStore, 'Content-Type': 'text/html; charset=utf-8' },
      });
      if (method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD, POST' } });
      if (!sameOrigin(request)) return new Response(null, { status: 403, headers: noStore });
      const token = (await request.formData().catch(() => null))?.get('token');
      if (typeof token !== 'string' || !await space.credentialId(token)) {
        return new Response('Invalid space token', { status: 401, headers: noStore });
      }
      return loginRedirect(303, token);
    }

    if (path === '/_api' || path === '/mcp') {
      if (!sameOrigin(request)) return new Response(null, { status: 403, headers: noStore });
      return space.fetch(request);
    }

    if ((path === '/' && method === 'GET') || (path === '/_setup' && method === 'POST')) {
      const setup = await firstRun(request, env, url);
      if (setup) return setup;
    }
    if (!reading) return new Response(null, { status: 404 });
    let shell = path === '/';
    let segments: string[] = [];
    if (!shell) {
      if (!path.startsWith('/_pkg/') && !path.startsWith('/_kit/')) return new Response(null, { status: 404 });
      try {
        segments = path.slice(1).split('/').map(decodeURIComponent);
      } catch {
        return new Response(null, { status: 404 });
      }
      if (segments.some((part) => !part || part.startsWith('.') || /[/\\\0]/.test(part))) {
        return new Response(null, { status: 404 });
      }
      if (segments[0] === '_pkg' && (segments.length < 3 || !/^[A-Za-z0-9][\w.-]*$/.test(segments[1]))) {
        return new Response(null, { status: 404 });
      }
      if (segments[0] === '_pkg' && segments[1] === 'gallery' && ['_registry.json', '_packages.lock'].includes(segments[2])) {
        return new Response(null, { status: 404 });
      }
      const { layout } = JSON.parse(env.SPACE_INFO);
      shell = segments.join('/') === `_pkg/${layout.package}/${layout.file}`;
    }
    if (shell && !authorized(request, env.SPACE_TOKEN) && !await space.credentialId(spaceCredential(request))) {
      return loginRedirect(302);
    }
    if (path === '/') url.pathname = '/index.html';
    const assetHeaders = new Headers(request.headers);
    assetHeaders.delete('Authorization');
    assetHeaders.delete('Cookie');
    let asset = await env.ASSETS.fetch(new Request(url, { method, headers: assetHeaders }));
    if (asset.status === 404 && segments.length) {
      const file = (segments[0] === '_pkg' ? '/.shtukbase/packages' : '/design/kit-style') + '/' + segments.slice(1).join('/');
      const text = await space.get(file);
      if (text !== null) {
        const headers = new Headers({ 'Content-Type': textContentType(file), 'X-Content-Type-Options': 'nosniff' });
        if (/\.svg$/i.test(file)) headers.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
        asset = new Response(method === 'HEAD' ? null : text, { headers });
      }
    }
    const response = new Response(asset.body, asset);
    if (shell) response.headers.set('Vary', 'Authorization, Cookie');
    const immutable = !shell && Boolean(url.searchParams.get('v')) && (asset.ok || asset.status === 304);
    response.headers.set('Cache-Control', immutable ? 'public, max-age=31536000, immutable' : 'no-cache');
    return response;
  },
} satisfies ExportedHandler<Env>;
