export const noStore = { 'Cache-Control': 'no-store' };
const resourceMetadata = '/.well-known/oauth-protected-resource';
const serverMetadata = '/.well-known/oauth-authorization-server';
const authMethods = ['none', 'client_secret_basic', 'client_secret_post'] as const;
const accessLifetime = 3600;
const encodedSecret = /^[\w-]{43}$/;
const encoder = new TextEncoder();

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const digest = async (value: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
export const randomSecret = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
export const secretHash = async (value: string) => Array.from(await digest(value), (byte) => byte.toString(16).padStart(2, '0')).join('');
export const pkceChallenge = async (verifier: string) => base64url(await digest(verifier));

export function sameSecret(a: string, b: string): boolean {
  const received = encoder.encode(a);
  const expected = encoder.encode(b);
  if (received.length !== expected.length) return false;
  // The fallback also lets the protocol helpers run under Bun.
  if (typeof crypto.subtle.timingSafeEqual === 'function') return crypto.subtle.timingSafeEqual(received, expected);
  let diff = 0;
  for (let i = 0; i < received.length; i++) diff |= received[i] ^ expected[i];
  return diff === 0;
}

const cookieName = '__Host-shtuk-space';
export function spaceCredential(request: Request, cookieAllowed = true): string | null {
  const authorization = request.headers.get('Authorization');
  if (authorization !== null) return /^Bearer ([^\s]+)$/i.exec(authorization)?.[1] ?? null;
  return cookieAllowed ? cookieCredential(request) : null;
}

function cookieCredential(request: Request): string | null {
  const value = request.headers.get('Cookie')?.split(/;\s*/).find((part) => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  try {
    return value ? decodeURIComponent(value) : null;
  } catch {
    return null;
  }
}

export const spaceCookie = (credential: string) =>
  `${cookieName}=${encodeURIComponent(credential)}; Path=/; HttpOnly; Secure; SameSite=Lax`;

export const sameOrigin = (request: Request) => {
  const origin = request.headers.get('Origin');
  return origin === null || origin === new URL(request.url).origin;
};

export function mcpChallenge(url: URL, invalidToken: boolean): Response {
  const metadata = url.origin + resourceMetadata + url.pathname;
  const error = invalidToken ? ', error="invalid_token"' : '';
  return Response.json({ error: 'Unauthorized' }, {
    status: 401,
    headers: { ...noStore, 'WWW-Authenticate': `Bearer resource_metadata="${metadata}"${error}` },
  });
}

type Client = {
  id: string; name: string; redirects: string[]; auth: typeof authMethods[number]; secretHash: string | null;
};
type Grant = {
  client: string; redirect: string; resource: string; challenge: string; state: string | null;
};
export type OAuthData = {
  client: Client;
  consent: Grant;
  code: { grant: Grant; by: string };
  access: { resource: string; by: string; client: string };
};

export interface OAuthStore {
  saveOAuth<K extends keyof OAuthData>(kind: K, key: string, value: OAuthData[K], expires?: number): Promise<void>;
  readOAuth<K extends keyof OAuthData>(kind: K, key: string, consume?: boolean): Promise<OAuthData[K] | null>;
  credentialId(credential: string | null): Promise<string | null>;
  activeMember(id: string): Promise<boolean>;
}

function oauthError(error: string, status = 400): Response {
  const headers = new Headers(noStore);
  if (status === 401) headers.set('WWW-Authenticate', 'Basic');
  return Response.json({ error }, { status, headers });
}

function redirectGrant(grant: Grant, params: Record<string, string>, cookie?: string): Response {
  const location = new URL(grant.redirect);
  for (const [name, value] of Object.entries(params)) location.searchParams.set(name, value);
  if (grant.state !== null) location.searchParams.set('state', grant.state);
  location.searchParams.set('iss', new URL(grant.resource).origin);
  const headers = new Headers({ ...noStore, Location: location.href, 'Referrer-Policy': 'no-referrer' });
  if (cookie) headers.set('Set-Cookie', spaceCookie(cookie));
  return new Response(null, { status: 303, headers });
}

function validRedirect(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2048 || !/^https?:\/\//i.test(value) || /[#\\\s\x00-\x1f\x7f]/.test(value)) return false;
  try {
    const url = new URL(value);
    if (!/^(?:[a-z0-9.-]+|\[[a-f0-9:.]+\])$/.test(url.hostname)) return false;
    return !url.username && !url.password && (url.protocol === 'https:' ||
      (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)));
  } catch {
    return false;
  }
}

function registeredRedirect(redirects: string[], requested: string): boolean {
  if (redirects.includes(requested)) return true;
  // Native clients can choose a fresh literal loopback port when they open a callback listener.
  const loopback = /^(http:\/\/(?:127\.0\.0\.1|\[::1\]))(?::\d+)?(?=\/|\?|$)/i;
  if (!loopback.test(requested) || !validRedirect(requested)) return false;
  const withoutPort = requested.replace(loopback, '$1');
  return redirects.some((redirect) => redirect.replace(loopback, '$1') === withoutPort);
}

async function register(request: Request, store: OAuthStore): Promise<Response> {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const redirects = body?.redirect_uris;
  if (!Array.isArray(redirects) || !redirects.length || redirects.length > 10 || !redirects.every(validRedirect)) {
    return oauthError('invalid_redirect_uri');
  }
  const auth = authMethods.find((method) => method === (body?.token_endpoint_auth_method ?? 'client_secret_basic'));
  if (!auth) return oauthError('invalid_client_metadata');
  const label = typeof body?.client_name === 'string' ? body.client_name.trim().slice(0, 100) : '';
  const secret = auth === 'none' ? null : randomSecret();
  const client: Client = {
    id: randomSecret(), name: label || 'MCP client', redirects, auth, secretHash: secret ? await secretHash(secret) : null,
  };
  await store.saveOAuth('client', client.id, client);
  return Response.json({
    client_id: client.id, client_name: client.name, redirect_uris: redirects, token_endpoint_auth_method: auth,
    grant_types: ['authorization_code'], response_types: ['code'],
    ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}),
  }, { status: 201, headers: noStore });
}

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (character) => entities[character]);

function consentPage(
  space: string, client: string, target: string, nonce: string, tokenPrompt: boolean, invalid = false,
): Response {
  return new Response(`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Connect to Shtukbase</title>
<link rel="stylesheet" href="/_kit/components.css">
<link rel="stylesheet" href="/_kit/style.css">
</head><body><main class="kx-page lx-md">
<h1>Connect to Shtukbase</h1>
<p>Allow <strong>${escapeHtml(client)}</strong> to use MCP tools in <strong>${escapeHtml(space)}</strong>?</p>
<p>After approval you will return to <code>${escapeHtml(target)}</code>.</p>
${invalid ? '<p role="alert">Invalid or expired space credential. Enter a valid token.</p>' : ''}
<form method="post" action="/oauth/authorize" class="kx-row">
<input type="hidden" name="consent" value="${nonce}">
${tokenPrompt ? '<label>Space or member token <input type="password" name="token" autocomplete="current-password" required></label>' : ''}
<button class="lx-btn on" type="submit" name="decision" value="allow">Allow</button>
<button class="lx-btn" type="submit" name="decision" value="deny" formnovalidate>Deny</button>
</form></main></body></html>`, {
    status: invalid ? 401 : 200,
    headers: {
      ...noStore, 'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': `default-src 'none'; style-src 'self'; font-src 'self'; form-action 'self' ${target}; base-uri 'none'; frame-ancestors 'none'`,
    },
  });
}

async function authorize(request: Request, url: URL, store: OAuthStore, space: string): Promise<Response> {
  const params = url.searchParams;
  const client = await store.readOAuth('client', params.get('client_id') ?? '');
  const redirect = params.get('redirect_uri') ?? '';
  const resource = url.origin + '/mcp';
  const challenge = params.get('code_challenge') ?? '';
  if (!client || !registeredRedirect(client.redirects, redirect) || params.get('resource') !== resource ||
      params.get('response_type') !== 'code' || params.get('code_challenge_method') !== 'S256' ||
      !encodedSecret.test(challenge)) return oauthError('invalid_request');
  if (params.get('scope')) return oauthError('invalid_scope');
  const nonce = randomSecret();
  await store.saveOAuth('consent', await secretHash(nonce), {
    client: client.id, redirect, resource, challenge, state: params.get('state'),
  }, Date.now() + 600_000);
  const by = await store.credentialId(cookieCredential(request));
  return consentPage(space, client.name, new URL(redirect).origin, nonce, !by);
}

const field = (input: URLSearchParams, name: string) => input.get(name) ?? '';
async function form(request: Request): Promise<URLSearchParams> {
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded') {
    return new URLSearchParams();
  }
  return new URLSearchParams(await request.text());
}

async function consent(request: Request, store: OAuthStore, space: string): Promise<Response> {
  const input = await form(request);
  const nonce = field(input, 'consent');
  const decision = field(input, 'decision');
  if (!encodedSecret.test(nonce) || !['allow', 'deny'].includes(decision)) return oauthError('invalid_request');
  const key = await secretHash(nonce);
  const pending = await store.readOAuth('consent', key);
  if (!pending || pending.resource !== new URL(request.url).origin + '/mcp') return oauthError('invalid_request');
  const supplied = input.get('token');
  if (decision === 'deny') {
    if (!await store.readOAuth('consent', key, true)) return oauthError('invalid_request');
    return redirectGrant(pending, { error: 'access_denied' });
  }
  const by = await store.credentialId(supplied ?? cookieCredential(request));
  if (!by) {
    const client = await store.readOAuth('client', pending.client);
    return consentPage(space, client?.name ?? 'MCP client', new URL(pending.redirect).origin, nonce, true, true);
  }
  const grant = await store.readOAuth('consent', key, true);
  if (!grant) return oauthError('invalid_request');
  const code = randomSecret();
  await store.saveOAuth('code', await secretHash(code), { grant, by }, Date.now() + 120_000);
  return redirectGrant(grant, { code }, supplied ?? undefined);
}

function clientCredentials(header: string | null, input: URLSearchParams) {
  const id = field(input, 'client_id');
  const secret = field(input, 'client_secret');
  if (!header) return { id, secret, method: secret ? 'client_secret_post' : 'none' };
  const basic = /^Basic ([A-Za-z0-9+/=]+)$/i.exec(header);
  if (!basic || secret) return null;
  try {
    const decoded = atob(basic[1]);
    const separator = decoded.indexOf(':');
    if (separator < 1 || (id && id !== decoded.slice(0, separator))) return null;
    return { id: decoded.slice(0, separator), secret: decoded.slice(separator + 1), method: 'client_secret_basic' };
  } catch {
    return null;
  }
}

async function token(request: Request, store: OAuthStore, resource: string): Promise<Response> {
  const input = await form(request);
  const credentials = clientCredentials(request.headers.get('Authorization'), input);
  const client = credentials?.id ? await store.readOAuth('client', credentials.id) : null;
  if (!credentials || !client || credentials.method !== client.auth ||
      (client.secretHash && !sameSecret(await secretHash(credentials.secret), client.secretHash))) {
    return oauthError('invalid_client', 401);
  }
  if (field(input, 'grant_type') !== 'authorization_code') return oauthError('unsupported_grant_type');
  const code = field(input, 'code');
  const verifier = field(input, 'code_verifier');
  if (!encodedSecret.test(code) || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return oauthError('invalid_grant');
  const key = await secretHash(code);
  const pending = await store.readOAuth('code', key);
  if (!pending || pending.grant.client !== client.id || pending.grant.redirect !== field(input, 'redirect_uri') ||
      pending.grant.resource !== resource || resource !== field(input, 'resource') ||
      !sameSecret(pending.grant.challenge, await pkceChallenge(verifier)) || !await store.activeMember(pending.by) ||
      !await store.readOAuth('code', key, true)) return oauthError('invalid_grant');
  const access = randomSecret();
  await store.saveOAuth('access', await secretHash(access), {
    by: pending.by, resource, client: client.name,
  }, Date.now() + accessLifetime * 1000);
  return Response.json({ access_token: access, token_type: 'Bearer', expires_in: accessLifetime }, {
    headers: { ...noStore, Pragma: 'no-cache' },
  });
}

export async function spaceOAuth(request: Request, store: OAuthStore, space: string): Promise<Response | null> {
  const url = new URL(request.url);
  const { origin, pathname } = url;
  if (request.method === 'GET') {
    if (pathname === serverMetadata) {
      return Response.json({
        issuer: origin, authorization_endpoint: origin + '/oauth/authorize',
        token_endpoint: origin + '/oauth/token', registration_endpoint: origin + '/oauth/register',
        response_types_supported: ['code'], grant_types_supported: ['authorization_code'],
        code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: authMethods,
        authorization_response_iss_parameter_supported: true,
      }, { headers: noStore });
    }
    if (pathname === resourceMetadata || pathname === resourceMetadata + '/mcp') {
      return Response.json({
        resource: origin + '/mcp', authorization_servers: [origin], bearer_methods_supported: ['header'],
      }, { headers: noStore });
    }
    if (pathname === '/oauth/authorize') return authorize(request, url, store, space);
  }
  if (request.method === 'POST') {
    if (pathname === '/oauth/register') return register(request, store);
    if (pathname === '/oauth/authorize') {
      return sameOrigin(request) ? consent(request, store, space) : oauthError('invalid_request', 403);
    }
    if (pathname === '/oauth/token') return token(request, store, origin + '/mcp');
  }
  return null;
}
