// apps/shtuk/src/core/tools.ts
var path = { type: "string", description: "Space-relative Markdown path with a leading slash." };
var empty = { type: "object", properties: {} };
var tools = [
  {
    name: "space_info",
    description: "Get the space name and its installed layout and lenses.",
    inputSchema: empty
  },
  {
    name: "tree",
    description: "List Markdown pages with their paths, types, titles, and icons.",
    inputSchema: empty
  },
  {
    name: "records_list",
    description: "Read a collection schema and list its records with their metadata.",
    inputSchema: {
      type: "object",
      properties: { collection: { ...path, description: "Path to the Markdown collection page, starting with /." } },
      required: ["collection"]
    }
  },
  {
    name: "records_read",
    description: "Read a Markdown page or record, including metadata, body, and the revision for a guarded write.",
    inputSchema: { type: "object", properties: { path }, required: ["path"] }
  },
  {
    name: "records_write",
    description: "Create or update a Markdown page or record. Pass the revision from records_read when editing and send only changed metadata keys. On conflict, review the current text before retrying with the new revision. Omit revision for legacy unconditional writes.",
    inputSchema: {
      type: "object",
      properties: {
        path,
        meta: { type: "object" },
        body: { type: "string" },
        revision: { type: "string", description: "Revision returned by records_read or a conflict." }
      },
      required: ["path"]
    }
  },
  {
    name: "space_export",
    description: "Export the space as paths and raw file contents.",
    inputSchema: empty
  },
  {
    name: "packages_list",
    description: "List installed packages, versions, titles, and contributions.",
    inputSchema: empty
  },
  {
    name: "gallery_list",
    description: "Browse available packages and blueprints and see which are installed.",
    inputSchema: empty
  },
  {
    name: "packages_install",
    description: "Install a registry package and its dependencies into the space.",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] }
  },
  {
    name: "project_create",
    description: "Create a project at a space folder from a registry blueprint using default answers.",
    inputSchema: {
      type: "object",
      properties: {
        blueprint: { type: "string" },
        at: { type: "string", description: "Space folder with a leading slash, for example /clients/acme/." },
        defaults: { anyOf: [{ const: true }, { type: "object" }], description: "Use blueprint defaults or supply a map of answer overrides." }
      },
      required: ["blueprint", "at"]
    }
  }
];
function toolAction(name) {
  return name.replace("_", ".");
}

// apps/cloud/src/lang.ts
var langs = ["en", "ru", "es", "zh"];
var names = { en: "English", ru: "Русский", es: "Español", zh: "中文" };
function langOf(request2) {
  const known = (code) => langs.find((lang) => lang === code?.trim().slice(0, 2).toLowerCase());
  return known(new URL(request2.url).searchParams.get("lang")) ?? request2.headers.get("Accept-Language")?.split(",").map((part) => known(part.split(";")[0])).find(Boolean) ?? "en";
}
var signInWords = {
  en: {
    title: "Sign in",
    token: "Space or member token",
    button: "Sign in",
    inside: "You are signed in",
    open: "Open",
    out: "Sign out",
    wrong: "This token does not fit. Check it and try again.",
    none: "This space has no owner's token, or it is shorter than 24 characters. Set <code>SPACE_TOKEN</code> in the settings of the Worker.",
    allowTitle: "Connect to Shtukbase",
    allow: "Allow",
    deny: "Deny",
    expired: "This token does not fit or is out of date. Enter another one.",
    ask: (client, space) => `Allow ${client} to use ${space} in your name?`,
    back: (target) => `After approval you will return to ${target}.`
  },
  ru: {
    title: "Вход",
    token: "Ключ хозяина или участника",
    button: "Войти",
    inside: "Вы вошли",
    open: "Открыть",
    out: "Выйти",
    wrong: "Этот ключ не подходит. Проверьте его и попробуйте ещё раз.",
    none: "У этого места нет ключа хозяина, или он короче 24 знаков. Задайте <code>SPACE_TOKEN</code> в настройках Worker.",
    allowTitle: "Подключение к Shtukbase",
    allow: "Разрешить",
    deny: "Отказать",
    expired: "Этот ключ не подходит или устарел. Введите другой.",
    ask: (client, space) => `Разрешить ${client} работать в ${space} от вашего имени?`,
    back: (target) => `После этого вы вернётесь на ${target}.`
  },
  es: {
    title: "Entrar",
    token: "Clave del dueño o de un miembro",
    button: "Entrar",
    inside: "Has entrado",
    open: "Abrir",
    out: "Salir",
    wrong: "Esta clave no sirve. Revísala e inténtalo de nuevo.",
    none: "Este espacio no tiene clave del dueño, o tiene menos de 24 caracteres. Define <code>SPACE_TOKEN</code> en los ajustes del Worker.",
    allowTitle: "Conectar con Shtukbase",
    allow: "Permitir",
    deny: "Rechazar",
    expired: "Esta clave no sirve o ha caducado. Escribe otra.",
    ask: (client, space) => `¿Permitir que ${client} use ${space} en tu nombre?`,
    back: (target) => `Después volverás a ${target}.`
  },
  zh: {
    title: "登录",
    token: "所有者或成员的密钥",
    button: "登录",
    inside: "您已登录",
    open: "打开",
    out: "退出登录",
    wrong: "密钥不正确，请检查后重试。",
    none: "这个空间没有所有者密钥，或密钥少于 24 个字符。请在 Worker 的设置中填写 <code>SPACE_TOKEN</code>。",
    allowTitle: "连接到 Shtukbase",
    allow: "允许",
    deny: "拒绝",
    expired: "密钥不正确或已过期，请输入另一个。",
    ask: (client, space) => `允许 ${client} 以您的名义使用 ${space} 吗？`,
    back: (target) => `之后您会回到 ${target}。`
  }
};

// apps/cloud/src/pages.ts
var entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
var escapeHtml = (text) => text.replace(/[&<>"']/g, (character) => entities[character]);
var mark = '<svg width="26" height="26" viewBox="0 0 96 96" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" opacity="0.5"><path d="M16 31V24Q16 16 24 16H31"/><path d="M65 16H72Q80 16 80 24V31"/><path d="M80 65V72Q80 80 72 80H65"/><path d="M31 80H24Q16 80 16 72V65"/></g><rect x="31" y="31" width="34" height="34" rx="6" fill="var(--sb-accent)"/></svg>';
var layout = `
body { margin: 0; background: var(--background); color: var(--foreground); font: 15px/1.5 var(--font-sans); }
.saas-top { display: flex; align-items: center; gap: 4px; padding: 12px 24px; }
.saas-brand { display: inline-flex; align-items: center; gap: 9px; margin-inline-end: auto; color: inherit; font: 600 19px/1 var(--font-display); letter-spacing: -.02em; text-decoration: none; }
.saas-top nav { display: flex; gap: 4px; }
.saas-top nav a { padding: 7px 11px; border-radius: var(--radius); color: inherit; font-weight: 500; text-decoration: none; }
.saas-top nav a:hover { background: color-mix(in srgb, var(--foreground) 6%, transparent); }
.saas-page { max-width: 34rem; margin: 0 auto; padding: 40px 24px 72px; }
.saas-page h1 { margin: 0 0 7px; font: 600 clamp(28px, 3.1vw, 36px)/1.1 var(--font-display); letter-spacing: -.035em; }
.saas-page h2 { margin: 0 0 12px; font: 600 21px/1.2 var(--font-display); letter-spacing: -.024em; }
.saas-page p { margin: 0 0 14px; }
.saas-page a { color: inherit; }
.saas-page :is(a, button, input, select):focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
.saas-lead { margin-bottom: 24px; color: var(--muted-foreground); font-size: 16px; line-height: 1.45; }
.saas-crumbs, .saas-muted { color: var(--muted-foreground); }
.saas-alert { padding: 10px 14px; border-radius: var(--radius); background: color-mix(in srgb, var(--foreground) 5%, transparent); color: var(--destructive); }
.kx-section { margin-top: 40px; }
.saas-form { display: grid; gap: 16px; margin: 0 0 16px; }
.saas-form label { display: grid; gap: 6px; font-weight: 500; font-size: 14.5px; }
.saas-form :is(input[type=text], input[type=email], input[type=password], input:not([type]), select) { box-sizing: border-box; width: 100%; height: 38px; padding: 0 11px; border: 0; border-radius: var(--radius);
  background: var(--card); color: inherit; box-shadow: var(--sb-edge); font: 400 15px/1 var(--font-sans); }
.lx-btn { display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; width: fit-content; min-height: 38px; padding: 0 15px; border: 0; border-radius: var(--radius);
  background: color-mix(in srgb, var(--foreground) 7%, transparent); color: inherit; font: 500 15px/1.2 var(--font-sans); text-decoration: none; cursor: pointer; }
.lx-btn:hover { background: color-mix(in srgb, var(--foreground) 15%, transparent); }
.saas-page :is(.lx-btn.on, .saas-primary) { background: var(--primary); color: var(--primary-foreground); }
.saas-page :is(.lx-btn.on, .saas-primary):hover { background: color-mix(in srgb, var(--primary) 86%, var(--background)); }
.lx-btn:disabled { opacity: .5; cursor: default; }
.saas-or { display: grid; gap: 8px; margin-top: 24px; }
.saas-or .lx-btn { width: 100%; }
.lx-card { border-radius: calc(var(--radius) + 2px); background: var(--card); box-shadow: var(--sb-edge); }
.saas-choices { display: grid; gap: 8px; margin: 0; padding: 0; border: 0; }
.saas-choices legend { margin: 0 0 6px; padding: 0; font-weight: 500; }
.saas-form .saas-choice { grid-template-columns: auto minmax(0, 1fr); gap: 2px 10px; padding: 11px 14px; font-weight: 400; cursor: pointer; }
.saas-choice input { grid-row: span 2; margin: 4px 0 0; accent-color: var(--primary); }
.saas-choice strong { font-weight: 500; }
.saas-choice span { color: var(--muted-foreground); font-size: 13px; }
.saas-choice:has(input:checked) { box-shadow: inset 0 0 0 2px var(--primary); }
.saas-list { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.saas-list li { padding: 12px 14px; }
.saas-list li p { margin: 0 0 8px; }
.saas-list .saas-form { margin: 0; gap: 12px; }
.saas-list form { margin: 0; }
.kx-row, .saas-space { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.saas-list li.kx-row > :first-child, .saas-space > a:first-child { flex: 1; font-weight: 500; text-decoration: none; }
.saas-token { overflow-wrap: anywhere; white-space: pre-wrap; padding: 12px 14px; border-radius: var(--radius); background: color-mix(in srgb, var(--foreground) 4%, transparent); }
.saas-page code { font: 400 13.5px/1.45 var(--font-mono); overflow-wrap: anywhere; }
.saas-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
.saas-form .own-choice { grid-template-columns: auto 44px minmax(0, 1fr); gap: 0 12px; align-items: center; }
.own-choice input { grid-row: auto; margin: 0; }
.own-choice strong { display: block; color: var(--foreground); font-size: 15px; }
.saas-page .own-open { color: var(--primary-foreground); }
.saas-top nav a[aria-current] { background: color-mix(in srgb, var(--foreground) 6%, transparent); }
@media (max-width: 560px) { .saas-top { flex-wrap: wrap; } .saas-top { padding: 10px 16px; } .saas-page { padding: 20px 18px 56px; } }
`;
function shell({ title, body, nav = "", lang = "en", brand, icon }) {
  const name = `${mark}<span>Shtukbase</span>`;
  return `<!doctype html>
<html lang="${lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · Shtukbase</title>
${icon ? '<link rel="icon" type="image/svg+xml" href="/favicon.svg">\n' : ""}<script src="/_kit/id/theme.js"><\/script>
<link rel="stylesheet" href="/_kit/id/style.css">
<style>${layout}</style></head>
<body><header class="saas-top">${brand ? `<a class="saas-brand" href="${brand}">${name}</a>` : `<span class="saas-brand">${name}</span>`}${nav}</header>
<main class="saas-page"><h1>${escapeHtml(title)}</h1>${body}</main></body></html>`;
}
var plainPage = (html, status = 200, formTo = "") => new Response(html, { status, headers: {
  "Cache-Control": "no-store",
  "Content-Type": "text/html; charset=utf-8",
  "Referrer-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; form-action 'self'${formTo && " " + formTo}; base-uri 'none'; frame-ancestors 'none'`
} });

// apps/cloud/src/oauth.ts
var noStore = { "Cache-Control": "no-store" };
var resourceMetadata = "/.well-known/oauth-protected-resource";
var serverMetadata = "/.well-known/oauth-authorization-server";
var authMethods = ["none", "client_secret_basic", "client_secret_post"];
var accessLifetime = 3600;
var encodedSecret = /^[\w-]{43}$/;
var encoder = new TextEncoder();
var base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
var digest = async (value) => new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
var randomSecret = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
var secretHash = async (value) => Array.from(await digest(value), (byte) => byte.toString(16).padStart(2, "0")).join("");
var pkceChallenge = async (verifier) => base64url(await digest(verifier));
var ownerToken = (token2) => {
  const value = token2?.trim() ?? "";
  const repeats = Array.from({ length: 11 }, (_, n) => n + 1).some((n) => value.slice(n) === value.slice(0, -n));
  return value.length >= 24 && new Set(value).size >= 8 && !repeats ? value : void 0;
};
function sameSecret(a, b) {
  const received = encoder.encode(a);
  const expected = encoder.encode(b);
  if (received.length !== expected.length) return false;
  if (typeof crypto.subtle.timingSafeEqual === "function") return crypto.subtle.timingSafeEqual(received, expected);
  let diff = 0;
  for (let i = 0; i < received.length; i++) diff |= received[i] ^ expected[i];
  return diff === 0;
}
var cookieName = "__Host-shtuk-space";
function spaceCredential(request2, cookieAllowed = true) {
  const authorization = request2.headers.get("Authorization");
  if (authorization !== null) return /^Bearer ([^\s]+)$/i.exec(authorization)?.[1] ?? null;
  return cookieAllowed ? cookieCredential(request2) : null;
}
function cookieCredential(request2) {
  const value = request2.headers.get("Cookie")?.split(/;\s*/).find((part) => part.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
  try {
    return value ? decodeURIComponent(value) : null;
  } catch {
    return null;
  }
}
var spaceCookie = (credential) => `${cookieName}=${encodeURIComponent(credential)}; Path=/; HttpOnly; Secure; SameSite=Lax`;
var noCookie = `${cookieName}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
var sameOrigin = (request2) => {
  const origin = request2.headers.get("Origin");
  return origin === null || origin === new URL(request2.url).origin;
};
function mcpChallenge(url, invalidToken) {
  const metadata = url.origin + resourceMetadata + url.pathname;
  const error2 = invalidToken ? ', error="invalid_token"' : "";
  return Response.json({ error: "Unauthorized" }, {
    status: 401,
    headers: { ...noStore, "WWW-Authenticate": `Bearer resource_metadata="${metadata}"${error2}` }
  });
}
function oauthError(error2, status = 400) {
  const headers = new Headers(noStore);
  if (status === 401) headers.set("WWW-Authenticate", "Basic");
  return Response.json({ error: error2 }, { status, headers });
}
function redirectGrant(grant, params, cookie) {
  const location = new URL(grant.redirect);
  for (const [name, value] of Object.entries(params)) location.searchParams.set(name, value);
  if (grant.state !== null) location.searchParams.set("state", grant.state);
  location.searchParams.set("iss", new URL(grant.resource).origin);
  const headers = new Headers({ ...noStore, Location: location.href, "Referrer-Policy": "no-referrer" });
  if (cookie) headers.set("Set-Cookie", spaceCookie(cookie));
  return new Response(null, { status: 303, headers });
}
function validRedirect(value) {
  if (typeof value !== "string" || value.length > 2048 || !/^https?:\/\//i.test(value) || /[#\\\s\x00-\x1f\x7f]/.test(value)) return false;
  try {
    const url = new URL(value);
    if (!/^(?:[a-z0-9.-]+|\[[a-f0-9:.]+\])$/.test(url.hostname)) return false;
    return !url.username && !url.password && (url.protocol === "https:" || url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
  } catch {
    return false;
  }
}
function registeredRedirect(redirects, requested) {
  if (redirects.includes(requested)) return true;
  const loopback = /^(http:\/\/(?:127\.0\.0\.1|\[::1\]))(?::\d+)?(?=\/|\?|$)/i;
  if (!loopback.test(requested) || !validRedirect(requested)) return false;
  const withoutPort = requested.replace(loopback, "$1");
  return redirects.some((redirect) => redirect.replace(loopback, "$1") === withoutPort);
}
async function register(request2, store) {
  const body = await request2.json().catch(() => null);
  const redirects = body?.redirect_uris;
  if (!Array.isArray(redirects) || !redirects.length || redirects.length > 10 || !redirects.every(validRedirect)) {
    return oauthError("invalid_redirect_uri");
  }
  const auth = authMethods.find((method) => method === (body?.token_endpoint_auth_method ?? "client_secret_basic"));
  if (!auth) return oauthError("invalid_client_metadata");
  const label2 = typeof body?.client_name === "string" ? body.client_name.trim().slice(0, 100) : "";
  const secret = auth === "none" ? null : randomSecret();
  const client = {
    id: randomSecret(),
    name: label2 || "MCP client",
    redirects,
    auth,
    secretHash: secret ? await secretHash(secret) : null
  };
  await store.saveOAuth("client", client.id, client, Date.now() + 864e5);
  return Response.json({
    client_id: client.id,
    client_name: client.name,
    redirect_uris: redirects,
    token_endpoint_auth_method: auth,
    grant_types: ["authorization_code"],
    response_types: ["code"],
    ...secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}
  }, { status: 201, headers: noStore });
}
function consentPage(request2, space, client, target, nonce, tokenPrompt, invalid = false) {
  const lang = langOf(request2), w = signInWords[lang], strong = (text) => `<strong>${escapeHtml(text)}</strong>`;
  const body = `<p class="saas-lead">${w.ask(strong(client), strong(space))}</p>
<p>${w.back(`<code>${escapeHtml(target)}</code>`)}</p>
${invalid ? `<p class="saas-alert" role="alert">${w.expired}</p>` : ""}
<form class="saas-form" method="post" action="/oauth/authorize">
<input type="hidden" name="consent" value="${nonce}">
${tokenPrompt ? `<label>${w.token} <input type="password" name="token" autocomplete="current-password" required></label>` : ""}
<div class="kx-row"><button class="lx-btn on" type="submit" name="decision" value="allow">${w.allow}</button>
<button class="lx-btn" type="submit" name="decision" value="deny" formnovalidate>${w.deny}</button></div>
</form>`;
  return plainPage(shell({ title: w.allowTitle, body, lang, icon: true }), invalid ? 401 : 200, target);
}
async function authorize(request2, url, store, space) {
  const params = url.searchParams;
  const client = await store.readOAuth("client", params.get("client_id") ?? "");
  const redirect = params.get("redirect_uri") ?? "";
  const resource = url.origin + "/mcp";
  const challenge = params.get("code_challenge") ?? "";
  if (!client || !registeredRedirect(client.redirects, redirect) || params.get("resource") !== resource || params.get("response_type") !== "code" || params.get("code_challenge_method") !== "S256" || !encodedSecret.test(challenge)) return oauthError("invalid_request");
  if (params.get("scope")) return oauthError("invalid_scope");
  const nonce = randomSecret();
  await store.saveOAuth("consent", await secretHash(nonce), {
    client: client.id,
    redirect,
    resource,
    challenge,
    state: params.get("state")
  }, Date.now() + 6e5);
  const by = await store.credentialId(cookieCredential(request2));
  return consentPage(request2, space, client.name, new URL(redirect).origin, nonce, !by);
}
var field = (input, name) => input.get(name) ?? "";
async function form(request2) {
  if (request2.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/x-www-form-urlencoded") {
    return new URLSearchParams();
  }
  return new URLSearchParams(await request2.text());
}
async function consent(request2, store, space) {
  const input = await form(request2);
  const nonce = field(input, "consent");
  const decision = field(input, "decision");
  if (!encodedSecret.test(nonce) || !["allow", "deny"].includes(decision)) return oauthError("invalid_request");
  const key = await secretHash(nonce);
  const pending = await store.readOAuth("consent", key);
  if (!pending || pending.resource !== new URL(request2.url).origin + "/mcp") return oauthError("invalid_request");
  const supplied = input.get("token");
  if (decision === "deny") {
    if (!await store.readOAuth("consent", key, true)) return oauthError("invalid_request");
    return redirectGrant(pending, { error: "access_denied" });
  }
  const by = await store.credentialId(supplied ?? cookieCredential(request2));
  if (!by) {
    const client = await store.readOAuth("client", pending.client);
    return consentPage(request2, space, client?.name ?? "MCP client", new URL(pending.redirect).origin, nonce, true, true);
  }
  const grant = await store.readOAuth("consent", key, true);
  if (!grant) return oauthError("invalid_request");
  const code = randomSecret();
  await store.saveOAuth("code", await secretHash(code), { grant, by }, Date.now() + 12e4);
  return redirectGrant(grant, { code }, supplied ?? void 0);
}
function clientCredentials(header, input) {
  const id = field(input, "client_id");
  const secret = field(input, "client_secret");
  if (!header) return { id, secret, method: secret ? "client_secret_post" : "none" };
  const basic = /^Basic ([A-Za-z0-9+/=]+)$/i.exec(header);
  if (!basic || secret) return null;
  try {
    const decoded = atob(basic[1]);
    const separator = decoded.indexOf(":");
    if (separator < 1 || id && id !== decoded.slice(0, separator)) return null;
    return { id: decoded.slice(0, separator), secret: decoded.slice(separator + 1), method: "client_secret_basic" };
  } catch {
    return null;
  }
}
async function token(request2, store, resource) {
  const input = await form(request2);
  const credentials = clientCredentials(request2.headers.get("Authorization"), input);
  const client = credentials?.id ? await store.readOAuth("client", credentials.id) : null;
  if (!credentials || !client || credentials.method !== client.auth || client.secretHash && !sameSecret(await secretHash(credentials.secret), client.secretHash)) {
    return oauthError("invalid_client", 401);
  }
  if (field(input, "grant_type") !== "authorization_code") return oauthError("unsupported_grant_type");
  const code = field(input, "code");
  const verifier = field(input, "code_verifier");
  if (!encodedSecret.test(code) || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return oauthError("invalid_grant");
  const key = await secretHash(code);
  const pending = await store.readOAuth("code", key);
  if (!pending || pending.grant.client !== client.id || pending.grant.redirect !== field(input, "redirect_uri") || pending.grant.resource !== resource || resource !== field(input, "resource") || !sameSecret(pending.grant.challenge, await pkceChallenge(verifier)) || !await store.activeMember(pending.by) || !await store.readOAuth("code", key, true)) return oauthError("invalid_grant");
  await store.saveOAuth("client", client.id, client);
  const access = randomSecret();
  await store.saveOAuth("access", await secretHash(access), {
    by: pending.by,
    resource,
    client: client.name
  }, Date.now() + accessLifetime * 1e3);
  return Response.json({ access_token: access, token_type: "Bearer", expires_in: accessLifetime }, {
    headers: { ...noStore, Pragma: "no-cache" }
  });
}
async function spaceOAuth(request2, store, space) {
  const url = new URL(request2.url);
  const { origin, pathname } = url;
  if (request2.method === "GET") {
    if (pathname === serverMetadata) {
      return Response.json({
        issuer: origin,
        authorization_endpoint: origin + "/oauth/authorize",
        token_endpoint: origin + "/oauth/token",
        registration_endpoint: origin + "/oauth/register",
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: authMethods,
        authorization_response_iss_parameter_supported: true
      }, { headers: noStore });
    }
    if (pathname === resourceMetadata || pathname === resourceMetadata + "/mcp") {
      return Response.json({
        resource: origin + "/mcp",
        authorization_servers: [origin],
        bearer_methods_supported: ["header"]
      }, { headers: noStore });
    }
    if (pathname === "/oauth/authorize") return authorize(request2, url, store, space);
  }
  if (request2.method === "POST") {
    if (pathname === "/oauth/register") return register(request2, store);
    if (pathname === "/oauth/authorize") {
      return sameOrigin(request2) ? consent(request2, store, space) : oauthError("invalid_request", 403);
    }
    if (pathname === "/oauth/token") return token(request2, store, origin + "/mcp");
  }
  return null;
}

// apps/cloud/src/space.ts
import { DurableObject } from "cloudflare:workers";

// apps/cloud/src/yaml.ts
import { load, JSON_SCHEMA } from "js-yaml";
var spaceYaml = { parse: (text) => load(text, { schema: JSON_SCHEMA }) };

// ../../../tmp/t/rel3/apps/standard/packages/contract-store/src/index.ts
function isSpacePath(path2) {
  return typeof path2 === "string" && path2.startsWith("/") && !/[\\\0]/.test(path2) && path2.slice(1).split("/").every((part) => part && !part.startsWith("."));
}

// apps/shtuk/src/core/checks.ts
var bundled = /* @__PURE__ */ new WeakMap();
async function runLightChecks(view, changed, checks, readMeta) {
  return Promise.all(checks.map(async ({ run, pkg, id, norm: norm2, mode }) => {
    const notes = await run(view, changed, readMeta);
    const findings = notes.map(({ path: path2, message }) => ({ path: path2, message, pkg, id, norm: norm2, mode }));
    return { pkg, id, norm: norm2, mode, findings };
  }));
}
var findingLine = ({ path: path2, message }) => `${path2}: ${message}`;
async function writeChecked(store, config, path2, text, readMeta, seen) {
  config ??= bundled.get(store);
  const findings = config?.checks.length ? (await runLightChecks({
    get: (key) => key === path2 ? Promise.resolve(text) : isSpacePath(key) ? store.get(key) : Promise.resolve(null),
    async list(prefix) {
      const folder2 = prefix.endsWith("/") ? prefix : `${prefix}/`;
      if (folder2 !== "/" && !isSpacePath(folder2.slice(0, -1))) return [];
      const paths = (await store.list(folder2)).filter(isSpacePath);
      return path2.startsWith(folder2) && !paths.includes(path2) ? [...paths, path2].sort() : paths;
    }
  }, [path2], config.checks, readMeta)).flatMap((result2) => result2.findings) : [];
  if (findings.some((f) => f.mode === "enforce")) throw new Error(findings.map(findingLine).join("\n"));
  if (seen === void 0 || !store.swap) await store.put(path2, text);
  else if (!await store.swap(path2, text, seen)) return null;
  if (!config || !findings.length) return { path: path2 };
  try {
    await config.append(findings);
  } catch (error2) {
    return { path: path2, findings, findingsLogError: String(error2) };
  }
  return { path: path2, findings };
}

// apps/shtuk/src/core/digest.ts
var digest2 = async (text) => Array.from(
  new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))),
  (byte) => byte.toString(16).padStart(2, "0")
).join("");

// apps/shtuk/src/compat.ts
var MANIFESTS = ["package.md", "bundle.md"];
var LOCKS = ["packages.lock", "bundles.lock"];
var LIST_PAGES = ["base/packages.md", "base/bundles.md", "bundles.md"];
var KINDS = {
  "": "layer",
  schema: "layer",
  layer: "layer",
  pack: "norms",
  norms: "norms",
  method: "methods",
  methods: "methods",
  set: "set",
  package: "package",
  interface: "interface"
};
var normKind = (kind) => KINDS[String(kind ?? "")];
var pick = (o, now, old) => o && now in o ? o[now] : o?.[old];
var manifestFile = (paths) => {
  const set = new Set(paths);
  return MANIFESTS.find((m) => set.has(m));
};

// apps/shtuk/src/fail.ts
var Fail = class extends Error {
};

// apps/shtuk/src/facts.ts
var list = (v) => v == null || v === "" ? [] : Array.isArray(v) ? v : [v];
var norm = (v) => String(v).toLowerCase();
var isMap = (v) => !!v && typeof v === "object" && !Array.isArray(v);
function lookup(facts, name) {
  if (name in facts) return { known: facts[name] != null, value: facts[name] };
  let cur = facts;
  for (const part of name.split(".")) {
    if (!isMap(cur) || !(part in cur)) return { known: false, value: null };
    cur = cur[part];
  }
  return { known: cur != null, value: cur };
}
var all = (v) => v.includes(false) ? false : v.includes(null) ? null : true;
var any = (v) => v.includes(true) ? true : v.includes(null) ? null : false;
function evalCond(c, facts) {
  if (c == null || isMap(c) && !Object.keys(c).length) return { value: true, why: [] };
  if (typeof c === "string") return { value: null, why: [`a question for the owner: "${c.trim().replace(/\s+/g, " ")}"`] };
  if (!isMap(c)) return { value: null, why: ["the condition is not understood"] };
  const vals = [], why = [];
  for (const [k, v] of Object.entries(c)) {
    if (k === "scope" && isMap(v)) {
      for (const [axis, want] of Object.entries(v)) {
        const { known, value } = lookup(facts, `scope.${axis}`);
        const wanted = list(want).map(norm);
        if (!known) {
          vals.push(null);
          why.push(`scope.${axis} is not known (one of ${wanted.join(", ")} is needed)`);
          continue;
        }
        const hit = wanted.filter((w) => list(value).map(norm).includes(w));
        vals.push(hit.length > 0);
        why.push(`scope.${axis} ${hit.length ? "has" : "lacks"} ${(hit.length ? hit : wanted).join(", ")}`);
      }
    } else if (k === "when") {
      const r = evalCond(v, facts);
      vals.push(r.value);
      why.push(...r.why);
    } else if (k === "all" || k === "any") {
      const sub = list(v).map((x) => evalCond(x, facts));
      vals.push((k === "all" ? all : any)(sub.map((s) => s.value)));
      why.push(...sub.flatMap((s) => s.why));
    } else if (k === "fact") {
      const { known, value } = lookup(facts, String(v));
      if (!known) {
        vals.push(null);
        why.push(`${v} is not known`);
      } else if ("equals" in c) {
        const ok = norm(value) === norm(c.equals);
        vals.push(ok);
        why.push(`${v} ${ok ? "=" : "!="} ${c.equals}`);
      } else if ("contains" in c) {
        const ok = list(value).map(norm).includes(norm(c.contains));
        vals.push(ok);
        why.push(`${v} ${ok ? "has" : "lacks"} ${c.contains}`);
      }
    }
  }
  return { value: all(vals), why };
}

// apps/shtuk/src/semver.ts
var isVersion = (s) => /^\d+\.\d+\.\d+$/.test(s);
function parseVersion(s) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(s));
  if (!m) throw new Fail(`version "${s}" is not X.Y.Z`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}
function compare(a, b) {
  const x = parseVersion(a), y = parseVersion(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}
var partial = (s) => {
  const p = s.split(".").map(Number);
  return [p[0], p[1] ?? 0, p[2] ?? 0];
};
var cmp3 = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
function satisfies(version, range) {
  const v = parseVersion(version);
  for (const tok of String(range).trim().split(/\s+/)) {
    if (tok === "*") continue;
    const m = /^(\^|~|>=|<=|>|<|=)?(\d+(?:\.\d+){0,2})$/.exec(tok);
    if (!m) throw new Fail(`version range "${range}" is not understood`);
    const op = m[1] ?? "=", n = partial(m[2]);
    const c = cmp3(v, n);
    let ok;
    if (op === "^") ok = c >= 0 && cmp3(v, n[0] > 0 ? [n[0] + 1, 0, 0] : n[1] > 0 ? [0, n[1] + 1, 0] : [0, 0, n[2] + 1]) < 0;
    else if (op === "~") ok = c >= 0 && cmp3(v, [n[0], n[1] + 1, 0]) < 0;
    else ok = { ">=": c >= 0, "<=": c <= 0, ">": c > 0, "<": c < 0, "=": c === 0 }[op];
    if (!ok) return false;
  }
  return true;
}
var checkRange = (range) => void satisfies("0.0.0", range);

// apps/shtuk/src/resolve.ts
function depsOf(p, facts, notes) {
  if (!p.pkg) return [];
  const out = Object.entries(p.pkg.requires).map(([id, range]) => ({ id, range, by: p.id }));
  if (p.pkg.kind === "set" || p.pkg.kind === "package")
    for (const inc of p.pkg.includes) {
      const v = evalCond(inc.when, facts);
      if (v.value === true) out.push({ id: inc.id, range: inc.range, by: p.id, soft: p.pkg.kind === "set" });
      else notes.push(`skipped ${inc.id} (included by ${p.id}): ${v.value === null ? "not decided: " : ""}${v.why.join("; ") || "condition"}`);
    }
  return out;
}
function choose(id, wants, lookup2, installed, warnings, fresh) {
  const soft = wants.every((w) => w.soft);
  const ok = (v) => wants.every((w) => satisfies(v, w.range));
  const found = lookup2(id);
  const have = Object.hasOwn(installed, id) ? installed[id] : void 0;
  const fit = found.filter((c) => !c.yanked && ok(c.version)).sort((a, b) => compare(b.version, a.version))[0];
  if (have && ok(have) && !(fresh(id) && fit && compare(fit.version, have) > 0)) {
    const cand = found.find((c) => c.version === have);
    if (cand?.yanked) throw new Fail(`${id}@${have}: version is yanked`);
    const left = found.length ? void 0 : lookup2.why?.(id);
    if (left?.passed) warnings.push(left.why);
    return { id, version: have, cand };
  }
  if (fit) return { id, version: fit.version, cand: fit };
  const asked = wants.map((w) => `${w.range} (by ${w.by})`).join(", ");
  if (soft) {
    warnings.push(`${id} is included but ${found.length ? `no version of it fits ${asked}` : "it was not found in any source"}: not installed`);
    return null;
  }
  const why = lookup2.why?.(id)?.why;
  throw new Fail((found.length ? `no version of ${id} satisfies ${asked}; available: ${found.map((c) => c.version + (c.yanked ? " (yanked)" : "")).join(", ")}` : `package ${id} was not found in any source (asked by ${wants.map((w) => w.by).join(", ")})`) + (why ? `. ${why}` : ""));
}
function* picksFor(roots, lookup2, facts, installed = {}, fresh = (_) => false) {
  let picks = /* @__PURE__ */ new Map();
  for (let round = 0; round < 50; round++) {
    const wants = /* @__PURE__ */ new Map(), notes = [];
    const want = (d) => wants.set(d.id, [...wants.get(d.id) ?? [], d]);
    roots.forEach(want);
    for (const p of picks.values()) depsOf(p, facts, notes).forEach(want);
    const next = /* @__PURE__ */ new Map();
    for (const [id, ws] of [...wants].sort(([a], [b]) => a < b ? -1 : 1)) {
      const p = choose(id, ws, lookup2, installed, notes, fresh);
      if (p) next.set(id, { ...p, pkg: p.cand ? yield p.cand : null });
    }
    if (next.size === picks.size && [...next].every(([id, p]) => picks.get(id)?.version === p.version)) return { order: order(next, facts), notes };
    picks = next;
  }
  throw new Fail("the dependencies do not settle on one set of versions (a package asks for a version that changes what it asks for)");
}
function resolve(roots, lookup2, facts, installed, fresh) {
  const work = picksFor(roots, lookup2, facts, installed, fresh);
  let next = work.next();
  while (!next.done) next = work.next(next.value.load());
  return next.value;
}
function order(picks, facts) {
  const out = [], state = /* @__PURE__ */ new Map();
  const visit = (id, path2) => {
    if (state.get(id) === 2) return;
    if (state.get(id) === 1) throw new Fail(`a dependency cycle: ${[...path2, id].join(" -> ")}`);
    state.set(id, 1);
    const p = picks.get(id);
    for (const d of depsOf(p, facts, []).sort((a, b) => a.id < b.id ? -1 : 1)) if (picks.has(d.id)) visit(d.id, [...path2, id]);
    state.set(id, 2);
    out.push(p);
  };
  for (const id of [...picks.keys()].sort()) visit(id, []);
  return out;
}

// apps/shtuk/src/core/answers.ts
var INTERVIEW = "setup/interview.yaml";
var KINDS2 = ["text", "choice", "many", "number", "yes-no", "date", "time", "timezone", "email", "url", "cron"];
var map = (v) => !!v && typeof v === "object" && !Array.isArray(v);
var items = (v) => Array.isArray(v) ? v : [];
function kindOf({ default: usual, options }) {
  if (Array.isArray(usual)) return "many";
  if (options?.length) return "choice";
  return typeof usual === "number" ? "number" : typeof usual === "boolean" ? "yes-no" : "text";
}
function askedBy(pkg, yaml2) {
  const text = pkg.questions.length ? pkg.files.get(INTERVIEW) : void 0;
  let file;
  try {
    file = text === void 0 ? void 0 : yaml2.parse(text);
  } catch (e) {
    throw new Fail(`${pkg.where}/${INTERVIEW}: ${e.message}`);
  }
  const told = new Map(items(map(file) ? file.steps : void 0).flatMap((step) => items(map(step) ? step.questions : void 0)).filter(map).map((q) => [String(q.fact), q]));
  const bound = (v) => typeof v === "number" ? v : void 0;
  return pkg.questions.map((q) => {
    const more = told.get(q.fact), kind = Array.isArray(q.default) ? "many" : KINDS2.find((k) => k === more?.kind) ?? kindOf(q);
    return { ...q, kind, min: bound(more?.min), max: bound(more?.max) };
  });
}
var zoned = (tz) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};
var isDay = (day) => /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day);
var isUrl = (text) => URL.canParse(text) && /^https?:$/.test(new URL(text).protocol);
var SHAPES = {
  date: [isDay, "a day written 2026-12-31"],
  time: [(t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t), "a time written 07:30"],
  timezone: [zoned, "a time zone such as Europe/Lisbon"],
  email: [(t) => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(t), "an address such as name@example.com"],
  url: [isUrl, "an address that starts with https://"],
  cron: [(t) => /^\S+(?:\s+\S+){4}$/.test(t), "five fields, such as 0 9 * * 1-5"]
};
function accepted(q, raw) {
  const said = Array.isArray(raw) ? raw.map(String).join(", ") : String(raw).trim();
  const refuse = (what) => new Fail(`${q.fact}: "${said}" ${what} (${q.ask})`);
  const option = (text) => {
    const found = q.options?.find((o) => String(o) === text);
    if (found === void 0) throw new Fail(`${q.fact}: "${text}" is not one of ${q.options.join(", ")}`);
    return found;
  };
  if (q.kind === "many") {
    const list3 = (Array.isArray(raw) ? raw.map(String) : said.replace(/^\[([\s\S]*)\]$/, "$1").split(",")).map((x) => x.trim()).filter(Boolean);
    return q.options ? list3.map(option) : list3;
  }
  if (Array.isArray(raw)) throw refuse("is a list, and one answer is asked for");
  if (q.options?.length) return option(said);
  if (q.kind === "number") {
    if (/^-?\d[\d ]*(?:,\d+)+(?:\.\d+)?$/.test(said)) throw refuse("is not a number: write cents after a point, 4.99, and thousands together, 1000");
    if (!/^-?\d+(?:\.\d+)?$/.test(said)) throw refuse("is not a number");
    const n = Number(said);
    if (q.min !== void 0 && n < q.min) throw refuse(`is too little, at least ${q.min}`);
    if (q.max !== void 0 && n > q.max) throw refuse(`is too much, at most ${q.max}`);
    return n;
  }
  if (q.kind === "yes-no") {
    if (!/^(?:yes|no|true|false)$/i.test(said)) throw refuse("is neither yes nor no");
    return typeof q.default === "string" ? said : /^(?:yes|true)$/i.test(said);
  }
  const [fits, example] = SHAPES[q.kind] ?? [];
  if (fits && !fits(said)) throw refuse(`is not ${example}`);
  return said;
}

// apps/shtuk/src/core/fill.ts
var textOf = (v) => Array.isArray(v) ? v.join(", ") : String(v);
var escapeDouble = (v) => v.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t");
var nameSafe = (v) => /^[\p{L}\p{N}_./+@-]+$/u.test(v) && !/^[-@]/.test(v);
var plainSafe = (v, flow) => !/[\n\r\t]|:(?:\s|$)|\s#|^\s|\s$|^[-?:](?:\s|$)|^[,[\]{}#&*!|>'"%@`]/.test(v) && !(flow && /[,[\]{}]/.test(v));
var scalar = (v, flow) => typeof v !== "string" || plainSafe(v, flow) ? String(v) : `"${escapeDouble(v)}"`;
var fillText = (text, get) => text.replace(/\{\{([\s\S]*?)\}\}/g, (mark2, key) => {
  const v = get(key.trim());
  return v === void 0 ? mark2 : textOf(v);
});
function blockOf(line) {
  const [, dashes, key, text] = /^(\s*(?:-\s+)*)(.*?:\s+)?(?:[&!]\S*\s+)*([|>][-+\d]*)\s*(?:#.*)?$/.exec(line) ?? [];
  return text === void 0 ? -1 : key ? dashes.length : Math.max(dashes.lastIndexOf("-"), 0);
}
function fillYaml(rel, text, get, header) {
  let block = -1, depth = 0;
  const put = (key, v, before, after, quote) => {
    const answer2 = key.startsWith("fact:"), said = textOf(v);
    if (!answer2 && !header) return said;
    if (quote) return quote === '"' ? escapeDouble(said) : said.replaceAll("'", "''");
    const fail = () => new Fail(`${rel}: the value of {{${key}}} cannot stand unquoted in ${header ? "a page header" : "YAML"}; quote it in the template`);
    if (!answer2) {
      if (nameSafe(said)) return said;
      throw fail();
    }
    if (Array.isArray(v)) return depth ? v.map((x) => scalar(x, true)).join(", ") : said;
    if (typeof v !== "string" || plainSafe(said, depth > 0)) return said;
    if (/(?:^|[:,[{-])\s*$/.test(before) && /^\s*(?:$|[,\]}]|:(?:\s|$)|#)/.test(after)) return scalar(v, depth > 0);
    throw fail();
  };
  const fillLine = (line) => {
    let out = "", quote = "";
    for (let i = 0; i < line.length; ) {
      const end = line.startsWith("{{", i) ? line.indexOf("}}", i) : -1;
      if (end > 0) {
        const key = line.slice(i + 2, end).trim(), v = get(key);
        out += v === void 0 ? line.slice(i, end + 2) : put(key, v, line.slice(0, i), line.slice(end + 2), quote);
        i = end + 2;
        continue;
      }
      const c = line[i], first = /(?:^|[\s,:[{])$/.test(line.slice(0, i));
      if (quote) {
        if (c === "\\" && quote === '"') {
          out += line.slice(i, i + 2);
          i += 2;
          continue;
        }
        if (c === quote) quote = "";
      } else if (c === "#" && (i === 0 || /\s/.test(line[i - 1]))) return out + fillText(line.slice(i), get);
      else if ((c === '"' || c === "'") && first) quote = c;
      else if ((c === "{" || c === "[") && (depth || first)) depth += 1;
      else if ((c === "}" || c === "]") && depth) depth -= 1;
      out += c;
      i += 1;
    }
    return out;
  };
  return text.split("\n").map((line) => {
    const indent = line.search(/\S/);
    if (block >= 0 && (indent < 0 || indent > block)) return fillText(line, get);
    block = depth ? -1 : blockOf(line);
    return fillLine(line);
  }).join("\n");
}
function fillPage(rel, text, get) {
  if (/\.ya?ml$/.test(rel)) return fillYaml(rel, text, get, false);
  const head = /^---\n([\s\S]*?)^---\r?(?:\n|$)/m.exec(text), at = head?.index === 0 ? head[0].length : 0;
  const front = at ? `---
${fillYaml(rel, head[1], get, true)}${text.slice(4 + head[1].length, at)}` : "";
  const parts = text.slice(at).split(/(^[ \t]*```ya?ml\b[^\n]*\n[\s\S]*?^[ \t]*```[ \t]*$)/m);
  return front + parts.map((part, n) => n % 2 ? fillYaml(rel, part, get, false) : fillText(part, get)).join("");
}

// apps/shtuk/src/core/format1.ts
var FORMATS = [1];
var ID = /^[A-Za-z0-9][\w.-]*$/;
var PAGE = /^[\w.-]+(?:\/[\w.-]+)*\/conventions\/[\w.-]+$/;
function formatOf(v, at) {
  if (v == null) return void 0;
  if (!FORMATS.includes(v)) throw new Fail(`${at}: format ${JSON.stringify(v)} is not known to this shtuk (it reads the integer ${FORMATS.join(", ")}); update shtuk`);
  return v;
}
function parseFollow(x, at) {
  const s = typeof x === "string" ? x.trim() : "";
  const atSign = s.indexOf("@");
  if (atSign > 0) {
    const id = s.slice(0, atSign), range = s.slice(atSign + 1).trim().replace(/\s+/g, " ");
    if (!ID.test(id)) throw new Fail(`${at}: "${s}": "${id}" is not a plain package name`);
    if (!range) throw new Fail(`${at}: "${s}" has no range after @`);
    try {
      checkRange(range);
    } catch {
      throw new Fail(`${at}: "${s}": the range "${range}" is not understood`);
    }
    return { kind: "standard", id, range };
  }
  const path2 = s.replace(/^\/+/, "").replace(/\.md$/, "");
  if (!PAGE.test(path2) || path2.split("/").some((p) => p === "." || p === ".."))
    throw new Fail(`${at}: "${String(x)}" is not <standard-id>@<range> or <area>/conventions/<name>`);
  return { kind: "page", path: path2 };
}
var followText = (f) => f.kind === "standard" ? `${f.id}@${f.range}` : f.path;
function followsList(v, at) {
  if (v == null) return [];
  const items2 = typeof v === "string" ? [v] : v;
  if (!Array.isArray(items2)) throw new Fail(`${at} must be a list`);
  const out = [], seen = /* @__PURE__ */ new Set();
  for (const x of items2) {
    const f = parseFollow(x, at), t = followText(f);
    if (!seen.has(t)) seen.add(t), out.push(f);
  }
  return out;
}

// ../../../tmp/t/rel3/apps/standard/packages/contract-layout/src/regions.ts
var layoutRegions = ["sidebar", "left", "main", "panel", "dialog"];
var layoutFeatures = ["tabs", "split"];
var LayoutError = class extends Error {
  constructor(code, message) {
    super(`${code}: ${message}`);
    this.code = code;
    this.name = "LayoutError";
  }
  code;
};
var isRegion = (value) => layoutRegions.includes(value);
var isFeature = (value) => layoutFeatures.includes(value);
function parseLayoutDeclaration(value) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new LayoutError("invalid_declaration", "a layout declaration is an object");
  const d = value;
  if (d.contract !== 1 && d.contract !== 2)
    throw new LayoutError("unsupported_version", `contract ${JSON.stringify(d.contract)} is not 1 or 2`);
  if (d.mode !== "shell" && d.mode !== "document")
    throw new LayoutError("invalid_declaration", "mode is shell or document");
  const mode = d.mode;
  const list3 = (key) => {
    const v = d[key] ?? [];
    if (!Array.isArray(v)) throw new LayoutError("invalid_declaration", `${key} is a list`);
    return v;
  };
  const defaults = typeof d.defaults === "string" ? { defaults: d.defaults } : {};
  if (d.contract === 1) {
    const old = list3("regions");
    if (old.some((r) => r !== "tabs" && r !== "panel" && r !== "split"))
      throw new LayoutError("invalid_declaration", "0.1 regions are tabs, panel and split");
    const features2 = old.filter(isFeature);
    const regions2 = old.includes("panel") ? ["sidebar", "main", "panel"] : ["sidebar", "main"];
    return { contract: 2, mode, regions: regions2, ...features2.length ? { features: features2 } : {}, ...defaults };
  }
  const regions = list3("regions"), features = list3("features");
  const bad = [...regions.filter((r) => !isRegion(r)), ...features.filter((f) => !isFeature(f))];
  if (bad.length) throw new LayoutError("invalid_declaration", `unknown regions or features: ${bad.join(", ")}`);
  if (!regions.includes("main")) throw new LayoutError("invalid_declaration", "a layout provides main");
  const fs = [...new Set(features.filter(isFeature))];
  return { contract: 2, mode, regions: [...new Set(regions.filter(isRegion))], ...fs.length ? { features: fs } : {}, ...defaults };
}

// ../../../tmp/t/rel3/apps/standard/packages/contract-pane/src/index.ts
var PaneError = class extends Error {
  constructor(code, message) {
    super(`${code}: ${message}`);
    this.code = code;
    this.name = "PaneError";
  }
  code;
};
function parseContribution(value) {
  const bad = (why) => {
    throw new PaneError("invalid_contribution", why);
  };
  if (!value || typeof value !== "object" || Array.isArray(value)) bad("a contribution is an object");
  const c = value;
  if (typeof c.pane !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(c.pane)) bad("pane is a lowercase id");
  if (typeof c.file !== "string" || c.file === "" || c.file.startsWith("/") || c.file.includes("..")) bad("file is a path inside the package");
  if (!Array.isArray(c.regions) || !c.regions.length || !c.regions.every(isRegion)) bad("regions lists sidebar, left, main, panel or dialog");
  if (c.for !== void 0 && (!Array.isArray(c.for) || !c.for.every((k) => typeof k === "string" && k !== ""))) bad("for lists target kinds");
  if (c.slots !== void 0) {
    if (!c.slots || typeof c.slots !== "object" || Array.isArray(c.slots)) bad("slots is a map of names");
    for (const [name, s] of Object.entries(c.slots)) {
      if (!s || typeof s !== "object" || Array.isArray(s)) bad(`slot ${name} is an object`);
    }
  }
  return c;
}

// apps/shtuk/src/core/manifest.ts
var CONTRIBUTION_KINDS = ["layout", "lens", "style", "theme", "page", "components", "executor", "pane"];
var EXECUTOR_KINDS = ["agent", "build", "test", "shell"];
var isId = (s) => /^[A-Za-z0-9][\w.-]*$/.test(s);
function safeRel(rel, what = "path") {
  const parts = rel.split("/");
  if (!rel || rel.startsWith("/") || rel.includes("\\") || rel.includes("\0") || parts.some((p) => p === "" || p === ".." || p === "."))
    throw new Fail(`${what} "${rel}" is not a plain relative path`);
  return rel;
}
function pagePath(rel) {
  safeRel(rel, "page path");
  if (rel.split("/").some((p) => p.startsWith("."))) throw new Fail(`page path "${rel}" has a hidden part: packages do not write there`);
  return rel;
}
function splitPage(text) {
  if (!text.startsWith("---\n")) return { head: null, body: text };
  const end = text.indexOf("\n---\n", 3);
  if (end !== -1) return { head: text.slice(4, end), body: text.slice(end + 5) };
  if (text.endsWith("\n---")) return { head: text.slice(4, -4), body: "" };
  return { head: null, body: text };
}
function parseHead(text, name, yaml2) {
  const { head } = splitPage(text);
  if (head === null || !head.trim()) return {};
  let v;
  try {
    v = yaml2.parse(head);
  } catch (e) {
    throw new Fail(`${name}: the header cannot be read: ${e.message}`);
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Fail(`${name}: the header is not a map`);
  return v;
}
function parseContributes(value, at) {
  return list2(value, `${at}: contributes`).map((c) => {
    if (c?.executor !== void 0) {
      if (typeof c.executor !== "string" || !isId(c.executor) || typeof c.file !== "string" || !Array.isArray(c.can) || !c.can.length || c.can.some((kind) => !EXECUTOR_KINDS.includes(kind)))
        throw new Fail(`${at}: an executor contribution needs a plain id, file, and one or more supported kinds`);
      return { executor: c.executor, file: pagePath(c.file), can: c.can };
    }
    if (typeof c?.layout === "string") {
      const layout2 = pagePath(c.layout);
      if (c.contract === void 0 && c.mode === void 0 && c.regions === void 0 && c.features === void 0 && c.defaults === void 0) return { layout: layout2 };
      const old = (r) => r === "tabs" || r === "panel" || r === "split";
      if (c.contract === 2 || c.contract === void 0 && (c.features !== void 0 || Array.isArray(c.regions) && !c.regions.every(old))) {
        if (c.defaults !== void 0 && typeof c.defaults !== "string") throw new Fail(`${at}: layout defaults is a path`);
        let d;
        try {
          d = parseLayoutDeclaration({ ...c, contract: 2 });
        } catch (e) {
          throw new Fail(`${at}: a contract-layout 0.2 declaration: ${e.message}`);
        }
        return { layout: layout2, ...d, ...d.defaults && { defaults: pagePath(d.defaults) } };
      }
      if (c.contract !== void 0 && c.contract !== 1 || !["shell", "document"].includes(c.mode) || c.regions !== void 0 && (!Array.isArray(c.regions) || c.regions.some((region) => typeof region !== "string" || !["tabs", "panel", "split"].includes(region)) || new Set(c.regions).size !== c.regions.length) || c.defaults !== void 0 && typeof c.defaults !== "string")
        throw new Fail(`${at}: layout needs mode: shell or document (and contract: 1 or 2 in a header before format 1), and optional regions and defaults`);
      return { layout: layout2, contract: 1, mode: c.mode, ...c.regions && { regions: c.regions }, ...c.defaults && { defaults: pagePath(c.defaults) } };
    }
    if (typeof c?.lens === "string" && typeof c.file === "string" && typeof c.title === "string" && typeof c.for === "string") {
      const slot = c.slot ?? "main";
      if (slot !== "main" && slot !== "panel") throw new Fail(`${at}: slot must be main or panel`);
      return { lens: c.lens, file: pagePath(c.file), title: c.title, for: c.for, slot };
    }
    if (typeof c?.theme === "string") {
      if (!["light", "dark", "both"].includes(c.mode) || c.preview !== void 0 && typeof c.preview !== "string")
        throw new Fail(`${at}: theme requires mode light, dark or both and an optional preview path`);
      return { theme: pagePath(c.theme), mode: c.mode, ...c.preview && { preview: pagePath(c.preview) } };
    }
    if (typeof c?.page === "string") {
      if (c.file !== void 0 && (typeof c.file !== "string" || !isId(c.page)))
        throw new Fail(`${at}: a named page contribution needs a plain id and file`);
      const file = pagePath(c.file ?? c.page);
      if (!file.startsWith("pages/")) throw new Fail(`${at}: a page contribution points into pages/`);
      return c.file === void 0 ? { page: file } : { page: c.page, file, ...typeof c.title === "string" && { title: c.title } };
    }
    if (typeof c?.style === "string") return { style: pagePath(c.style) };
    if (typeof c?.components === "string") return { components: pagePath(c.components), ...typeof c.script === "string" ? { script: pagePath(c.script) } : {} };
    if (c?.pane !== void 0) {
      let pane;
      try {
        pane = parseContribution(c);
      } catch (e) {
        throw new Fail(`${at}: a pane contribution (contract-pane): ${e.message}`);
      }
      return { ...pane, file: pagePath(pane.file) };
    }
    const keys = c && typeof c === "object" && !Array.isArray(c) ? Object.keys(c) : [];
    if (!keys.length || keys.some((key) => CONTRIBUTION_KINDS.includes(key)))
      throw new Fail(`${at}: a contribution needs layout, style, theme, page, components, executor, pane or a lens with file, title and for`);
    return { extra: keys[0], entry: { ...c } };
  });
}
function questionsOf(value, at) {
  return list2(value, `${at}: questions`).map((q) => {
    if (!q?.fact) throw new Fail(`${at}: a question has no "fact"`);
    return { fact: String(q.fact), ask: String(q.ask ?? q.fact), options: q.options, default: q.default };
  });
}
function list2(v, at) {
  if (v == null) return [];
  if (!Array.isArray(v)) throw new Fail(`${at} must be a list`);
  return v;
}
function followsOf(v, at) {
  return followsList(v, at).map(followText);
}
function mapOfRanges(v, at) {
  if (v == null) return {};
  if (typeof v !== "object" || Array.isArray(v)) throw new Fail(`${at} must be a map "package: range"`);
  const out = {};
  for (const [k, r] of Object.entries(v)) {
    if (!isId(k)) throw new Fail(`${at}: "${k}" is not a plain package name`);
    checkRange(String(r));
    out[k] = String(r);
  }
  return out;
}
function seeds(pkg) {
  const out = /* @__PURE__ */ new Map();
  for (const [rel, text] of pkg.files) if (rel.startsWith("seeds/")) out.set(pagePath(rel.slice(6)), text);
  return out;
}

// apps/shtuk/src/core/packages.ts
var packageRoot = "/.shtukbase/packages";
var packageLock = `/.shtukbase/${LOCKS[0]}`;
function packageFiles(pkg, names2, yaml2) {
  const pages = pkg.kind === "package" || pkg.kind === "interface" || pkg.kind === "layer" ? renderPages(pkg, names2, yaml2) : seeds(pkg);
  const files = pkg.actions.length || pkg.contributes.length || pkg.kind === "package" || pkg.kind === "interface" ? [...pkg.files].filter(([path2]) => !/^(seeds|project|pages)\//.test(path2)) : [];
  return { pages, files };
}
var map2 = (value) => !!value && typeof value === "object" && !Array.isArray(value);
var slug = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
function packageApi(store, yaml2, info, options) {
  async function localOrSeed(path2) {
    return await store.get(path2) ?? await options?.seed?.(path2) ?? null;
  }
  async function lock() {
    for (const filename of LOCKS) {
      const path2 = `/.shtukbase/${filename}`;
      const text = await localOrSeed(path2);
      if (text === null) continue;
      const data = yaml2.parse(text);
      if (!map2(data) || data.lockVersion !== 1) throw new Fail(`Invalid package lock: ${path2}`);
      const packages = Object.assign(/* @__PURE__ */ Object.create(null), pick(data, "packages", "bundles"));
      return { name: String(data.name), project: String(data.project), packages };
    }
    return { name: info.name, project: slug(info.name) || "space", packages: /* @__PURE__ */ Object.create(null) };
  }
  async function installed() {
    if (!options) return [];
    const state = await lock();
    return Promise.all(Object.keys(state.packages).sort().map(async (id) => {
      const version = String(state.packages[id].version);
      if (!isId(id) || !isVersion(version)) throw new Fail(`Invalid installed package: ${id}`);
      for (const filename of MANIFESTS) {
        const path2 = `${packageRoot}/${id}/${filename}`;
        const text = await localOrSeed(path2);
        if (text === null) continue;
        const head = parseHead(text, path2, yaml2);
        return { id, version, title: String(head.title ?? id), contributes: parseContributes(head.contributes, path2) };
      }
      return { id, version, title: id, contributes: [] };
    }));
  }
  async function spaceInfo() {
    const lenses = [...info.lenses];
    for (const pkg of await installed()) {
      for (const contribution of pkg.contributes) {
        if (!("lens" in contribution)) continue;
        const { lens: id, ...rest } = contribution;
        if (!lenses.some((item) => item.package === pkg.id && item.id === id && item.file === rest.file)) {
          lenses.push({ id, package: pkg.id, ...rest });
        }
      }
    }
    return { ...info, lenses };
  }
  async function gallery() {
    if (!options) return [];
    const [registry, state] = await Promise.all([options.registry(), lock()]);
    return registry.packages.map(({ files, icon, ...card }) => {
      const installed2 = Object.hasOwn(state.packages, card.id);
      const redeploy = !files && (!installed2 || card.kind === "blueprint");
      return {
        ...card,
        installed: installed2,
        icon: icon && files?.[icon] ? `data:image/svg+xml,${encodeURIComponent(files[icon])}` : null,
        ...redeploy && { redeploy: redeployCommand(registry, card.id) ?? "" }
      };
    });
  }
  async function facts() {
    for (const rel of LIST_PAGES) {
      const page = await store.get("/" + rel);
      if (page === null) continue;
      const value = parseHead(page, rel, yaml2).facts;
      return map2(value) ? value : {};
    }
    return {};
  }
  async function install(id, project) {
    if (typeof id !== "string" || !isId(id)) throw new Fail("Expected a package id");
    if (!options) throw new Fail("No package registry is configured");
    const [registry, state, spaceFacts] = await Promise.all([options.registry(), lock(), facts()]);
    const catalog = new Map(registry.packages.map((entry2) => [entry2.id, entry2]));
    const entry = catalog.get(id);
    if (!entry) {
      if (!project && Object.hasOwn(state.packages, id)) return { path: null, installed: [] };
      throw new Fail(`Package not in the registry: ${id}`);
    }
    if (project ? entry.kind !== "blueprint" : entry.kind === "blueprint") {
      throw new Fail(project ? `${id} is not a blueprint` : `Use project.create for blueprint ${id}`);
    }
    if (!project && !entry.files && Object.hasOwn(state.packages, id)) return { path: null, installed: [] };
    const unavailable = (key) => {
      const command = redeployCommand(registry, id);
      return new Fail(`${key} needs a redeploy.${command ? ` Run: ${command}` : ""}`);
    };
    const loaded = /* @__PURE__ */ new Map();
    function load2(data) {
      const old = loaded.get(data.id);
      if (old) return old;
      if (!data.files) throw unavailable(data.id);
      const files = new Map(Object.entries(data.files));
      for (const [path3, text] of files) {
        if (!isSpacePath("/" + path3) || typeof text !== "string") throw new Fail(`Invalid file in ${data.id}: ${path3}`);
      }
      const pkg = loadPackageData(files, data.id, yaml2);
      if (pkg.version !== data.version) throw new Fail(`Registry version differs from manifest: ${data.id}`);
      loaded.set(pkg.id, pkg);
      return pkg;
    }
    const root = load2(entry);
    const at = project ? folder(project.at) : "";
    const answers = project ? answer(root, project.defaults, yaml2) : spaceFacts;
    const installedVersions = /* @__PURE__ */ Object.create(null);
    for (const [key, value] of Object.entries(state.packages)) {
      if (!project || key !== id) installedVersions[key] = String(value.version);
    }
    const { order: order2 } = resolve([{ id, range: project ? root.version : "*", by: "request" }], (key) => {
      const item = catalog.get(key);
      if (item && !item.files && installedVersions[key] === item.version) return [];
      return item ? [{ version: item.version, yanked: false, load: () => load2(item) }] : [];
    }, answers, installedVersions);
    const owners = new Map(Object.entries(state.packages).flatMap(([key, value]) => Object.keys(value.pages ?? {}).map((path3) => ["/" + path3, key])));
    const writes = /* @__PURE__ */ new Map();
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const installedIds = [];
    let path2 = null;
    async function plan(file, text) {
      if (writes.has(file)) throw new Fail(`Install conflict at ${file}: two package files use this path`);
      const existing = await store.get(file);
      if (existing !== null && existing !== text) throw new Fail(`Install conflict at ${file}: file already exists`);
      if (existing === null) writes.set(file, text);
    }
    for (const chosen of order2) {
      const previous = installedVersions[chosen.id];
      if (previous) {
        if (previous !== chosen.version) throw new Fail(`Version conflict for ${chosen.id}: installed ${previous}, required ${chosen.version}`);
        continue;
      }
      const pkg = chosen.pkg;
      const create2 = !!project && pkg.id === id;
      const names2 = create2 ? { project: slug(at.split("/").at(-1) ?? "") || slug(id), name: at.split("/").at(-1) || info.name, today, facts: answers } : { project: state.project, name: state.name, today, facts: spaceFacts };
      const { pages, files } = packageFiles(pkg, names2, yaml2);
      const owned = /* @__PURE__ */ Object.create(null);
      for (const [rel, text] of pages) {
        const file = (create2 ? at : "") + "/" + rel;
        const owner2 = owners.get(file);
        if (owner2) throw new Fail(`Install conflict at ${file}: owned by package ${owner2}`);
        owners.set(file, pkg.id);
        await plan(file, create2 ? relocate(text, rel, pages, at, yaml2) : text);
        if (!create2) owned[rel] = { base: await digest2(text), state: "clean" };
        if (pkg.id === id && (rel === "index.md" || !path2 && rel.endsWith(".md"))) path2 = file;
      }
      if (create2) {
        if (!path2) throw new Fail(`Blueprint ${id} has no Markdown page to open`);
        continue;
      }
      for (const [rel, text] of files) await plan(`${packageRoot}/${pkg.id}/${rel}`, text);
      state.packages[pkg.id] = {
        kind: pkg.kind,
        version: pkg.version,
        installed: today,
        pages: owned,
        sha256: await digest2(await treeHashInput(pkg.files, digest2)),
        ...catalog.get(pkg.id)?.provenance,
        ...Object.keys(pkg.requires).length ? { requires: pkg.requires } : {},
        ...pkg.follows.length ? { follows: pkg.follows } : {}
      };
      installedIds.push(pkg.id);
    }
    const occupied = /* @__PURE__ */ new Set([...await store.list("/"), ...await store.list(packageRoot + "/"), ...writes.keys()]);
    const folders = /* @__PURE__ */ new Set();
    for (const file of occupied) {
      for (let i = file.indexOf("/", 1); i !== -1; i = file.indexOf("/", i + 1)) folders.add(file.slice(0, i));
    }
    for (const file of writes.keys()) {
      if (folders.has(file)) throw new Fail(`Install conflict at ${file}: a folder uses this path`);
      for (let i = file.indexOf("/", 1); i !== -1; i = file.indexOf("/", i + 1)) {
        const parent = file.slice(0, i);
        if (occupied.has(parent)) throw new Fail(`Install conflict at ${parent}: a file uses this path`);
      }
    }
    for (const [file, text] of writes) await store.put(file, text);
    if (installedIds.length) await store.put(packageLock, JSON.stringify({ lockVersion: 1, ...state }, null, 2) + "\n");
    return { path: path2, installed: installedIds };
  }
  return { installed, spaceInfo, gallery, install };
}
function redeployCommand(registry, id) {
  const command = registry.redeploy;
  if (!command || !isId(id)) return;
  return command.includes("{id}") ? command.replaceAll("{id}", id) : `${command} ${id}`;
}
function folder(at) {
  if (at === "/") return "";
  const path2 = typeof at === "string" ? at.replace(/\/$/, "") : at;
  if (!isSpacePath(path2)) throw new Fail("Invalid project folder: use a space path such as /clients/acme/");
  return path2;
}
function answer(pkg, defaults, yaml2) {
  if (defaults !== void 0 && defaults !== true && !map2(defaults)) throw new Fail("defaults must be true or a map of answers");
  const facts = Object.assign(/* @__PURE__ */ Object.create(null), map2(defaults) ? defaults : {});
  for (const question of askedBy(pkg, yaml2)) {
    const said = facts[question.fact];
    if ((said ?? question.default) == null) throw new Fail(`Missing answer for ${question.fact}: ${question.ask}`);
    facts[question.fact] = said == null || said === question.default ? question.default : accepted(question, said);
  }
  return facts;
}
function relocate(text, rel, pages, at, yaml2) {
  if (!at || !rel.endsWith(".md")) return text;
  const folderPath = (value) => {
    if (typeof value !== "string") return value;
    if (value === "/" || isSpacePath(value.replace(/\/$/, ""))) return at + value;
    return value;
  };
  const target = (value) => {
    const ref = value.split(/[?#]/, 1)[0].replace(/\/$/, "");
    if (!ref.startsWith("/")) return value;
    const path2 = ref.slice(1);
    return pages.has(path2) || pages.has(path2 + ".md") || [...pages.keys()].some((name) => name.startsWith(path2 + "/")) ? at + value : value;
  };
  const rewrite = (value) => {
    if (typeof value === "string") return target(value);
    if (Array.isArray(value)) return value.map(rewrite);
    if (map2(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, rewrite(item)]));
    return value;
  };
  const { head, body } = splitPage(text);
  const next = body.replace(/(\]\(|\[\[)(\/[^\s\])|]+)(?=[\])|])/g, (_, start, ref) => start + target(ref));
  if (head === null) return next;
  const meta = parseHead(text, rel, yaml2);
  const changed = rewrite(meta);
  if (meta.type === "Collection") {
    if (typeof meta.writeTo === "string") changed.writeTo = folderPath(meta.writeTo);
    if (map2(meta.items) && map2(changed.items) && typeof meta.items.path === "string") {
      changed.items.path = folderPath(meta.items.path);
    }
  }
  if (JSON.stringify(changed) === JSON.stringify(meta)) return text.slice(0, text.length - body.length) + next;
  const fields = Object.entries(changed).map(([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)}`);
  return ["---", ...fields, "---", next].join("\n");
}
function loadPackageData(files, id, yaml2) {
  const mf = manifestFile(files.keys());
  if (!mf) throw new Fail(`${id}: missing package manifest`);
  const at = `${id}/${mf}`;
  const h = parseHead(files.get(mf), at, yaml2);
  if (String(h.id ?? id) !== id) throw new Fail(`${at}: manifest id differs from the registry id`);
  const version = String(h.version ?? "");
  if (!isVersion(version)) throw new Fail(`${at}: version "${version}" is not X.Y.Z`);
  const format = formatOf(h.format, `${at}: format`);
  const kind = (h.kind == null || format) && mf === "package.md" ? "package" : normKind(h.kind);
  if (!kind || !format && h.kind === "package") throw new Fail(`${at}: kind "${h.kind}" is not layer, norms, methods, set or interface`);
  const requires = mapOfRanges(h.requires, `${at}: requires`);
  const follows = followsOf(h.follows, `${at}: follows`);
  const includes = list2(h.includes, `${at}: includes`).map((i) => {
    const target = String(pick(i, "package", "pack") ?? "");
    if (!isId(target)) throw new Fail(`${at}: an include needs a package id`);
    const range = String(i.version ?? "*");
    checkRange(range);
    return { id: target, range, when: i.when };
  });
  const questions = questionsOf(h.questions, at);
  const actions = [...list2(h.actions, `${at}: actions`), ...list2(format ? void 0 : h.enforcers, `${at}: enforcers`)];
  const contributes = parseContributes(h.contributes, at);
  return { id, version, kind, title: String(h.title ?? id), requires, follows, includes, questions, actions, contributes, files, exec: /* @__PURE__ */ new Set(), where: id };
}
function renderPages(pkg, names2, yaml2) {
  const root = pkg.kind === "layer" ? "project/" : "pages/";
  const template = pkg.files.get("template.md");
  if (template !== void 0 && parseHead(template, `${pkg.where}/template.md`, yaml2).asks?.length)
    throw new Fail(`${pkg.id} asks questions at install time, which this tool does not support`);
  const { project, name, today } = names2;
  if (!/^[a-z0-9][a-z0-9-]*$/.test(project)) throw new Fail(`the project slug "${project}" must be lowercase letters, digits and "-"`);
  if (!name.trim() || /[\n\r]/.test(name) || name.includes("{{") || name.includes("}}")) throw new Fail("the project name must be one plain line");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Fail(`the day "${today}" is not YYYY-MM-DD`);
  const values = { project, name, today, owner_telegram_id: "" };
  const get = (k) => {
    if (Object.hasOwn(values, k)) return values[k];
    if (!k.startsWith("fact:")) return void 0;
    const { known, value } = lookup(names2.facts ?? {}, k.slice(5).trim());
    if (known) return value;
    names2.missing?.add(k.slice(5).trim());
  };
  const out = /* @__PURE__ */ new Map();
  for (const [path2, text] of pkg.files) {
    if (!path2.startsWith(root)) continue;
    const rel = path2.slice(root.length);
    if (rel.split("/").some((p) => p.startsWith("."))) continue;
    out.set(pagePath(rel), fillPage(rel, text, get));
  }
  return out;
}
async function treeHashInput(files, hash2) {
  return (await Promise.all([...files.keys()].sort().map(async (path2) => `${await hash2(files.get(path2))}  ${path2}
`))).join("");
}

// apps/shtuk/src/core/api.ts
var isMap2 = (value) => !!value && typeof value === "object" && !Array.isArray(value);
var fileTitle = (path2) => path2.slice(path2.lastIndexOf("/") + 1, -3);
function checkedPath(path2, markdown = false) {
  if (!isSpacePath(path2) || markdown && !path2.endsWith(".md")) throw new Error("Invalid space path");
  return path2;
}
function splitPage2(text) {
  const match = /^---(\r?\n)([\s\S]*?)^---(?:\r?\n|$)/m.exec(text);
  if (!match || match.index !== 0) return { header: "", body: text, head: "", eol: "\n" };
  return { header: match[0], body: text.slice(match[0].length), head: match[2], eol: match[1] };
}
function parseMeta(yaml2, head) {
  if (!head.trim()) return {};
  const meta = yaml2.parse(head);
  if (meta == null && !head.split(/\r?\n/).some((line) => line.trim() && !line.trimStart().startsWith("#"))) return {};
  if (!isMap2(meta)) throw new Error("Front matter must be a YAML map");
  return meta;
}
function replaceMeta(yaml2, head, changes, eol) {
  const previous = parseMeta(yaml2, head);
  const fields = new Map(Object.entries(changes));
  const field2 = (key, value) => {
    const name = /^[A-Za-z_][\w.-]*$/.test(key) && !/^(true|false|null)$/i.test(key) ? key : JSON.stringify(key);
    return `${name}: ${JSON.stringify(value)}`;
  };
  const lines = head ? head.replace(/\r?\n$/, "").split(/\r?\n/) : [];
  const indent = lines.find((line) => line.trim() && !line.trimStart().startsWith("#"))?.match(/^ */)?.[0] ?? "";
  const next = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], content = line.slice(indent.length);
    const key = /^(?:"(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s#{}[\]?:][^:]*?):(?=\s|$)/.exec(content)?.[0];
    const name = key?.slice(0, -1).trimEnd();
    const update = name?.startsWith('"') || name?.startsWith("'") ? Object.keys(yaml2.parse(`${name}: null`))[0] : name;
    if (!line.startsWith(indent) || update === void 0 || !fields.has(update)) {
      next.push(line);
      continue;
    }
    next.push(indent + field2(update, fields.get(update)));
    fields.delete(update);
    while (i + 1 < lines.length) {
      const continuation = lines[i + 1].slice(indent.length);
      if (!lines[i + 1].startsWith(indent) || !/^(?:[ \t]+\S|-(?:\s|$))/.test(continuation)) break;
      i++;
    }
  }
  next.push(...[...fields].map(([key, value]) => indent + field2(key, value)));
  const merged = { ...previous, ...changes };
  const candidate = next.join(eol) + eol;
  try {
    const parsed = parseMeta(yaml2, candidate);
    if (Object.keys(parsed).length === Object.keys(merged).length && Object.entries(merged).every(
      ([key, value]) => Object.hasOwn(parsed, key) && JSON.stringify(parsed[key]) === JSON.stringify(value)
    )) return candidate;
  } catch {
  }
  const rewritten = Object.entries(merged).map(([key, value]) => field2(key, value)).join(eol) + eol;
  parseMeta(yaml2, rewritten);
  return rewritten;
}
var fileRevision = async (text) => text === null ? "missing" : (await digest2(text)).slice(0, 32);
var RevisionConflict = class extends Error {
  constructor(revision, text) {
    super(JSON.stringify({ kind: "conflict", message: "The file changed since you read it.", revision, text }));
    this.revision = revision;
    this.text = text;
  }
  revision;
  text;
  kind = "conflict";
};
function sameFields(yaml2, base, current, patch) {
  if (base === current) return true;
  let remaining = 1024;
  function equal(a, b) {
    if (--remaining < 0) return false;
    if (Object.is(a, b)) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
    const prototype = Object.getPrototypeOf(a);
    if (prototype !== Object.getPrototypeOf(b) || ![null, Object.prototype, Array.prototype].includes(prototype)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && equal(a[key], b[key]));
  }
  try {
    const before = parseMeta(yaml2, base);
    const now = parseMeta(yaml2, current);
    return Object.keys(patch).every((key) => Object.hasOwn(before, key) === Object.hasOwn(now, key) && equal(before[key], now[key]));
  } catch {
    return false;
  }
}
function makeApi(store, yaml2, host) {
  const packages = packageApi(store, yaml2, host.info, host.packages);
  const readHeaders = /* @__PURE__ */ new Map();
  const headerKey = (path2, revision) => path2 + "\0" + revision;
  async function readPage(path2) {
    const text = await store.get(path2);
    if (text === null) throw new Error(`File not found: ${path2}`);
    const { head, body } = splitPage2(text);
    return { text, head, meta: parseMeta(yaml2, head), body };
  }
  const title = (path2, meta) => meta.title || fileTitle(path2);
  const list3 = async (prefix = "/") => (await store.list(prefix)).filter(isSpacePath).sort();
  const markdown = (paths) => paths.filter((path2) => path2.endsWith(".md"));
  let writes = Promise.resolve();
  async function call(action, params) {
    const args = isMap2(params) ? params : {};
    switch (action) {
      case "space.info":
        return packages.spaceInfo();
      case "space.tools":
        return tools.map((tool) => ({ ...tool, action: toolAction(tool.name) }));
      case "packages.list":
        return packages.installed();
      case "gallery.list":
        return packages.gallery();
      case "packages.install":
        return packages.install(args.id);
      case "project.create":
        return packages.install(args.blueprint, { at: args.at, defaults: args.defaults });
      case "tree":
        return Promise.all(markdown(await list3()).map(async (path2) => {
          const { meta } = await readPage(path2);
          return { path: path2, type: meta.type ?? "Page", title: title(path2, meta), icon: meta.icon ?? null };
        }));
      case "records.list": {
        const path2 = checkedPath(args.collection, true);
        const { meta } = await readPage(path2);
        if (meta.type !== "Collection") throw new Error(`Not a Collection: ${path2}`);
        const folder2 = (isMap2(meta.items) ? meta.items.path : void 0) || meta.writeTo;
        const dir = typeof folder2 === "string" ? folder2.replace(/\/$/, "") : folder2;
        const prefix = folder2 === "/" ? "/" : checkedPath(dir) + "/";
        const direct = markdown(await list3(prefix)).filter((item) => item.startsWith(prefix) && !item.slice(prefix.length).includes("/"));
        const items2 = await Promise.all(direct.map(async (item) => {
          const { meta: meta2 } = await readPage(item);
          return { path: item, meta: meta2, title: title(item, meta2) };
        }));
        return { collection: { path: path2, title: title(path2, meta), icon: meta.icon ?? null, ...Array.isArray(meta.nouns) ? { nouns: meta.nouns } : {}, properties: meta.properties ?? {} }, items: items2 };
      }
      case "records.read": {
        const path2 = checkedPath(args.path, true);
        const { text, head, meta, body } = await readPage(path2);
        const revision = await fileRevision(text);
        if (head.length <= 32768) {
          const key = headerKey(path2, revision);
          readHeaders.delete(key);
          readHeaders.set(key, head);
          const oldest = readHeaders.keys().next().value;
          if (readHeaders.size > 64 && oldest !== void 0) readHeaders.delete(oldest);
        }
        return { path: path2, meta, body, revision };
      }
      case "records.write": {
        const path2 = checkedPath(args.path, true);
        const { meta, body, revision } = args;
        if (meta !== void 0 && !isMap2(meta)) throw new Error("meta must be a map");
        if (body !== void 0 && typeof body !== "string") throw new Error("body must be a string");
        if (revision !== void 0 && typeof revision !== "string") throw new Error("revision must be a string");
        for (let tries = 0; tries < 20; tries++) {
          const text = await store.get(path2);
          const page = splitPage2(text ?? "");
          if (revision !== void 0) {
            const current = await fileRevision(text);
            if (revision !== current) {
              const base = readHeaders.get(headerKey(path2, revision));
              if (text === null || base === void 0 || body !== void 0 || !meta || !Object.keys(meta).length || !sameFields(yaml2, base, page.head, meta)) throw new RevisionConflict(current, text);
            }
          }
          let header = page.header;
          if (meta && Object.keys(meta).length) {
            const head = replaceMeta(yaml2, page.head, meta, page.eol);
            header = `---${page.eol}${head}---${page.eol}`;
          } else if (header && body && !header.endsWith("\n")) {
            header += page.eol;
          }
          const written = await writeChecked(store, host.checks, path2, header + (body ?? page.body), (text2) => parseMeta(yaml2, splitPage2(text2).head), text);
          if (written) return written;
        }
        throw new Error(`${path2} is written by others without a pause`);
      }
      case "space.export": {
        const files = await Promise.all((await list3()).map(async (path2) => ({ path: path2, text: await store.get(path2) })));
        return { files: files.filter((file) => file.text !== null) };
      }
      case "space.import": {
        if (!Array.isArray(args.files)) throw new Error("files must be an array");
        const files = args.files.map((file) => {
          if (!isMap2(file) || typeof file.text !== "string") throw new Error("File text must be a string");
          return { path: checkedPath(file.path), text: file.text };
        });
        for (const { path: path2, text } of files) await store.put(path2, text);
        return { count: files.length };
      }
      default:
        throw new Error(`Unknown action: ${action}`);
    }
  }
  return (action, params) => {
    if (!["records.write", "space.import", "packages.install", "project.create"].includes(action)) return call(action, params);
    const result2 = writes.then(() => call(action, params));
    writes = result2.then(() => {
    }, () => {
    });
    return result2;
  };
}

// ../../../tmp/t/rel3/apps/standard/packages/std-mcp/src/index.ts
var VERSION = "2026-07-28";
var LEGACY_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
var META = {
  version: "io.modelcontextprotocol/protocolVersion",
  capabilities: "io.modelcontextprotocol/clientCapabilities",
  client: "io.modelcontextprotocol/clientInfo",
  server: "io.modelcontextprotocol/serverInfo"
};
var ERRORS = {
  parse: -32700,
  invalidRequest: -32600,
  methodNotFound: -32601,
  invalidParams: -32602,
  internal: -32603,
  headerMismatch: -32020,
  missingCapability: -32021,
  unsupportedVersion: -32022
};
var SENTINEL = /^=\?base64\?(.*)\?=$/s;
function fromHeader(value) {
  const coded = SENTINEL.exec(value);
  if (!coded) return value;
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(coded[1])) throw new Error(`${value} is not whole Base64`);
  return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(coded[1]), (c) => c.charCodeAt(0)));
}
var NAMED = { "tools/call": "name", "prompts/get": "name", "resources/read": "uri" };
var nameOf = (message) => {
  const value = message.params?.[NAMED[message.method] ?? ""];
  return typeof value === "string" ? value : void 0;
};
function headerParams(schema2) {
  const found = [];
  const walk = (node, path2, reachable) => {
    if (Array.isArray(node)) return node.forEach((n) => walk(n, path2, false));
    if (typeof node !== "object" || node === null) return;
    const at = node;
    if ("x-mcp-header" in at) {
      const header = at["x-mcp-header"];
      if (typeof header !== "string" || !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(header)) throw new Error(`x-mcp-header ${JSON.stringify(header)} is not a header name`);
      if (!reachable || path2.length === 0) throw new Error(`x-mcp-header ${header} stands where no plain argument is`);
      if (!["string", "integer", "boolean"].includes(String(at.type))) throw new Error(`x-mcp-header ${header} is on a ${String(at.type)}; only string, integer and boolean are allowed`);
      if (found.some((f) => f.header.toLowerCase() === header.toLowerCase())) throw new Error(`x-mcp-header ${header} is used twice`);
      found.push({ header, path: path2, type: String(at.type) });
    }
    for (const [key, value] of Object.entries(at)) {
      if (key === "properties" && typeof value === "object" && value !== null) {
        for (const [name, sub] of Object.entries(value)) walk(sub, [...path2, name], reachable);
      } else if (!["default", "const", "enum", "examples"].includes(key)) walk(value, path2, false);
    }
  };
  walk(schema2, [], true);
  return found;
}
function paramText(args, path2) {
  let at = args;
  for (const step of path2) at = typeof at === "object" && at !== null ? at[step] : void 0;
  return at === void 0 || at === null ? void 0 : String(at);
}

// ../../../tmp/t/rel3/apps/standard/packages/mcp-kit/src/server.ts
var McpError = class extends Error {
  code;
  data;
  constructor(code, message, data) {
    super(message);
    this.code = code;
    this.data = data;
  }
};
var isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var metaOf = (message) => isObject(message.params?._meta) ? message.params._meta : {};
var NO_SIGNAL = new AbortController().signal;
function createServer(surface) {
  const legacy = surface.legacy ?? LEGACY_VERSIONS;
  const versions = [VERSION, ...legacy];
  const info = { name: surface.name, version: surface.version };
  const toolsFor = async (context) => typeof surface.tools === "function" ? surface.tools(context) : surface.tools;
  const isModern = (message, headers) => metaOf(message)[META.version] !== void 0 || legacy.length === 0 || message.method === "server/discover" || headers?.get("MCP-Protocol-Version") === VERSION;
  async function run(message, modern, context, signal) {
    const params = message.params ?? {};
    const kept = modern ? { ttlMs: surface.ttlMs ?? 0, cacheScope: surface.cacheScope ?? "private" } : {};
    if (modern) {
      const meta = metaOf(message);
      const asked = meta[META.version];
      if (typeof asked !== "string" && message.method === "initialize") throw new McpError(ERRORS.unsupportedVersion, `This server speaks ${versions.join(", ")} and has no initialize`, { supported: versions });
      if (typeof asked !== "string") throw new McpError(ERRORS.invalidParams, `_meta has no ${META.version}`);
      if (asked !== VERSION) throw new McpError(ERRORS.unsupportedVersion, "Unsupported protocol version", { supported: versions, requested: asked });
      if (!isObject(meta[META.capabilities])) throw new McpError(ERRORS.invalidParams, `_meta has no ${META.capabilities}`);
    }
    switch (message.method) {
      case "server/discover":
        return { supportedVersions: versions, capabilities: { tools: {} }, ...surface.instructions ? { instructions: surface.instructions } : {}, ...kept };
      case "tools/list":
        return { tools: await toolsFor(context), ...kept };
      case "tools/call": {
        const { name, arguments: args = {} } = params;
        if (!isObject(args)) throw new McpError(ERRORS.invalidParams, "Expected an object for tool arguments");
        if (typeof name !== "string" || !(await toolsFor(context)).some((t) => t.name === name)) throw new McpError(ERRORS.invalidParams, "Unknown or missing tool name");
        try {
          return await surface.call(name, args, { signal, context, meta: metaOf(message) });
        } catch (error2) {
          if (error2 instanceof McpError) throw error2;
          return { isError: true, content: [{ type: "text", text: error2 instanceof Error ? error2.message : String(error2) }] };
        }
      }
    }
    if (!modern && message.method === "ping") return {};
    if (!modern && message.method === "initialize") {
      const asked = params.protocolVersion;
      return {
        protocolVersion: typeof asked === "string" && legacy.includes(asked) ? asked : legacy[0],
        capabilities: { tools: {} },
        serverInfo: info,
        ...surface.instructions ? { instructions: surface.instructions } : {}
      };
    }
    throw new McpError(ERRORS.methodNotFound, "Method not found");
  }
  async function answer2(body, about) {
    const refuse = (error2, id2 = null) => ({ jsonrpc: "2.0", id: id2, error: error2 });
    if (!isObject(body) || body.jsonrpc !== "2.0" || typeof body.method !== "string") return refuse({ code: ERRORS.invalidRequest, message: "Invalid request" });
    if (body.id === void 0) return null;
    if (typeof body.id !== "string" && typeof body.id !== "number") return refuse({ code: ERRORS.invalidRequest, message: "Invalid request ID" });
    const message = body;
    const id = body.id;
    if (message.params !== void 0 && !isObject(message.params)) return refuse({ code: ERRORS.invalidParams, message: "Expected an object for params" }, id);
    const modern = isModern(message, about.headers);
    try {
      const result2 = await run(message, modern, about.context, about.signal ?? NO_SIGNAL);
      if (!modern) return { jsonrpc: "2.0", id, result: result2 };
      return { jsonrpc: "2.0", id, result: { resultType: "complete", ...result2, _meta: { [META.server]: info, ...result2._meta } } };
    } catch (error2) {
      if (error2 instanceof McpError) return refuse({ code: error2.code, message: error2.message, ...error2.data ? { data: error2.data } : {} }, id);
      return refuse({ code: ERRORS.internal, message: "Internal error" }, id);
    }
  }
  async function headerProblem(message, headers, context) {
    if (metaOf(message)[META.version] === void 0) return void 0;
    const compare2 = (header, value) => {
      const got = headers.get(header);
      if (got === null) return value === void 0 ? void 0 : `${header} is missing`;
      let read3;
      try {
        read3 = header === "MCP-Protocol-Version" || header === "Mcp-Method" ? got : fromHeader(got);
      } catch {
        return `${header} cannot be read`;
      }
      if (value !== void 0 && typeof value !== "string" && Number(read3) === value) return void 0;
      return read3 === (value === void 0 ? void 0 : String(value)) ? void 0 : `${header} is '${got}', the body says '${String(value)}'`;
    };
    const plain = compare2("MCP-Protocol-Version", metaOf(message)[META.version]) ?? compare2("Mcp-Method", message.method) ?? compare2("Mcp-Name", nameOf(message));
    if (plain || message.method !== "tools/call") return plain;
    const tool = (await toolsFor(context)).find((t) => t.name === message.params?.name);
    const args = message.params?.arguments;
    if (!tool || !isObject(args)) return void 0;
    for (const { header, path: path2, type } of headerParams(tool.inputSchema)) {
      const text = paramText(args, path2);
      const problem = compare2(`Mcp-Param-${header}`, text === void 0 ? void 0 : type === "integer" ? Number(text) : text);
      if (problem) return problem;
    }
    return void 0;
  }
  return { surface, versions, isModern, answer: answer2, headerProblem };
}

// ../../../tmp/t/rel3/apps/standard/packages/mcp-kit/src/http.ts
var NO_STORE = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
function statusOf(code, modern) {
  if (code === void 0 || !modern) return 200;
  if (code === ERRORS.methodNotFound) return 404;
  return code === ERRORS.internal ? 500 : 400;
}
async function respond(server2, body, about) {
  const message = body;
  const isMessage = typeof message === "object" && message !== null && typeof message.method === "string";
  if (isMessage && message.id !== void 0) {
    const problem = await server2.headerProblem(message, about.headers, about.context);
    if (problem) return Response.json({ jsonrpc: "2.0", id: message.id, error: { code: ERRORS.headerMismatch, message: `Header mismatch: ${problem}` } }, { status: 400, headers: NO_STORE });
    const version = about.headers.get("MCP-Protocol-Version");
    if (version !== null && !server2.versions.includes(version)) {
      const error2 = { code: ERRORS.unsupportedVersion, message: "Unsupported protocol version", data: { supported: server2.versions, requested: version } };
      return Response.json({ jsonrpc: "2.0", id: message.id, error: error2 }, { status: 400, headers: NO_STORE });
    }
  }
  const reply = await server2.answer(body, about);
  if (reply === null) return new Response(null, { status: 202, headers: NO_STORE });
  return Response.json(reply, { status: statusOf(reply.error?.code, !isMessage || server2.isModern(message, about.headers)), headers: NO_STORE });
}

// ../../../tmp/t/rel3/apps/standard/packages/ops-router/src/mcp-wire.ts
var server = (call, surface) => createServer({
  name: surface.name,
  version: "0.1.0",
  instructions: surface.instructions,
  tools: surface.tools,
  legacy: surface.protocolVersions ?? ["2025-06-18", "2025-03-26"],
  async call(name, args) {
    const result2 = await call(surface.action(name), args);
    return { content: [{ type: "text", text: JSON.stringify(result2, null, 2) ?? "null" }] };
  }
});
var respondMcp = (body, headers, call, surface) => respond(server(call, surface), body, { context: void 0, headers });

// apps/shtuk/src/core/mcp.ts
var spaceSurface = {
  tools,
  name: "shtukbase-space",
  instructions: "This space holds Markdown pages and collections.\nUse tree to discover pages and records_list to inspect a collection before writing records.",
  action: toolAction
};
var respondMcp2 = (body, headers, call, surface = spaceSurface) => respondMcp(body, headers, call, surface);

// ../../../tmp/t/rel3/apps/standard/packages/store-sqlite/src/index.ts
var schema = "CREATE TABLE IF NOT EXISTS files (path TEXT PRIMARY KEY, text TEXT NOT NULL, updated INTEGER NOT NULL)";
var read = "SELECT text FROM files WHERE path = ?";
var write = "INSERT INTO files VALUES (?, ?, ?) ON CONFLICT(path) DO UPDATE SET text = excluded.text, updated = excluded.updated";
var create = "INSERT INTO files VALUES (?, ?, ?) ON CONFLICT(path) DO NOTHING RETURNING path";
var swap = "UPDATE files SET text = ?, updated = ? WHERE path = ? AND text = ? RETURNING path";
var descendants = "SELECT path FROM files WHERE path >= ? AND path < ?";
function bounds(prefix) {
  const start = prefix.endsWith("/") ? prefix : prefix + "/";
  return [start, start.slice(0, -1) + "0"];
}
function spacePath(path2, own) {
  if (!isSpacePath(own && path2.startsWith(own + "/") ? path2.slice(own.length) : path2)) throw new Error("Invalid space path");
  return path2;
}
function makeSqliteStore(rows, own) {
  rows(schema);
  return {
    async get(path2) {
      return rows(read, spacePath(path2, own))[0]?.text ?? null;
    },
    async put(path2, text) {
      rows(write, spacePath(path2, own), text, Date.now());
    },
    async swap(path2, text, seen) {
      const at = spacePath(path2, own);
      return (seen === null ? rows(create, at, text, Date.now()) : rows(swap, text, Date.now(), at, seen)).length > 0;
    },
    async list(prefix) {
      return rows(descendants, ...bounds(prefix)).map(({ path: path2 }) => path2).sort();
    }
  };
}

// ../../../tmp/t/rel3/apps/standard/packages/store-d1/src/index.ts
async function makeD1Store(db, own) {
  await db.prepare(schema).run();
  return {
    async get(path2) {
      return (await db.prepare(read).bind(spacePath(path2, own)).first())?.text ?? null;
    },
    async put(path2, text) {
      await db.prepare(write).bind(spacePath(path2, own), text, Date.now()).run();
    },
    async swap(path2, text, seen) {
      const at = spacePath(path2, own), query = seen === null ? db.prepare(create).bind(at, text, Date.now()) : db.prepare(swap).bind(text, Date.now(), at, seen);
      return await query.first() !== null;
    },
    async list(prefix) {
      const { results } = await db.prepare(descendants).bind(...bounds(prefix)).all();
      return results.map(({ path: path2 }) => path2).sort();
    }
  };
}

// ../../../tmp/t/rel3/apps/standard/packages/host-hub/src/index.ts
var ownFolder = "/.shtukbase";
function hubStore(selector, bindings) {
  switch (selector ?? "sqlite") {
    case "sqlite":
      if (bindings.sqlite) return makeSqliteStore(bindings.sqlite, ownFolder);
      break;
    case "d1":
      if (bindings.d1) return makeD1Store(bindings.d1, ownFolder);
      break;
  }
  throw new Error("Hub store is unsupported or missing its binding");
}

// ../../../tmp/t/rel3/apps/standard/packages/crypto-pq1/node_modules/@noble/hashes/utils.js
function clean(...arrays) {
  for (let i = 0; i < arrays.length; i++) {
    arrays[i].fill(0);
  }
}
function utf8ToBytes(str) {
  if (typeof str !== "string")
    throw new TypeError("string expected");
  const encoded = new TextEncoder().encode(str);
  try {
    return new Uint8Array(encoded);
  } finally {
    clean(encoded);
  }
}

// ../../../tmp/t/rel3/apps/standard/packages/crypto-pq1/src/suite.ts
var label = utf8ToBytes("pq1");
var headerSize = label.length + 1;
var kemCiphertextSize = 1088;
var nonceSize = 12;
var sealedHeaderSize = headerSize + kemCiphertextSize + nonceSize;

// ../../../tmp/t/rel3/apps/standard/packages/build-standard/build.schema.json
var build_schema_default = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  title: "Shtukbase Build Standard v1",
  type: "object",
  properties: {
    package: {
      type: "object",
      properties: {
        id: {
          $ref: "#/$defs/packageName"
        },
        version: {
          type: "string",
          pattern: "^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)$"
        }
      },
      required: [
        "id",
        "version"
      ],
      additionalProperties: false
    },
    extends: {
      const: "shtukbase/build-standard@1"
    },
    requires: {
      type: "object",
      propertyNames: {
        $ref: "#/$defs/packageName"
      },
      additionalProperties: {
        type: "string",
        minLength: 1
      }
    },
    targets: {
      type: "array",
      minItems: 1,
      uniqueItems: true,
      items: {
        $ref: "#/$defs/target"
      }
    },
    profiles: {
      type: "object",
      minProperties: 1,
      propertyNames: {
        $ref: "#/$defs/profileName"
      },
      additionalProperties: {
        $ref: "#/$defs/profile"
      }
    },
    formats: {
      type: "array",
      minItems: 1,
      uniqueItems: true,
      items: {
        type: "string",
        pattern: "^[a-z][a-z0-9]*(\\.[a-z0-9]+)*$"
      }
    },
    options: {
      type: "object"
    }
  },
  required: [
    "package",
    "extends",
    "targets",
    "formats"
  ],
  additionalProperties: false,
  $defs: {
    packageName: {
      type: "string",
      pattern: "^[a-z][a-z0-9-]*(\\.[a-z][a-z0-9-]*)*/[a-z][a-z0-9-]{0,63}$"
    },
    target: {
      enum: [
        "darwin-arm64",
        "darwin-x64",
        "linux-x64",
        "linux-arm64",
        "linux-x64-musl",
        "linux-arm64-musl",
        "windows-x64",
        "any"
      ]
    },
    profileName: {
      type: "string",
      pattern: "^(thin|standalone)(-bundle(-[a-z][a-z0-9]*(\\.[a-z][a-z0-9]*)*)?)?(-record)?$"
    },
    profile: {
      type: "object",
      properties: {
        delivery: {
          enum: [
            "thin",
            "standalone"
          ]
        },
        system: {
          anyOf: [
            {
              enum: [
                "use",
                "bundle"
              ]
            },
            {
              type: "object",
              minProperties: 1,
              propertyNames: {
                pattern: "^(?!record$)[a-z][a-z0-9]*$"
              },
              additionalProperties: {
                enum: [
                  "use",
                  "bundle"
                ]
              }
            }
          ]
        },
        size: {
          enum: [
            "main",
            "record"
          ]
        },
        tradeoffs: {
          type: "array",
          minItems: 1,
          uniqueItems: true,
          items: {
            type: "string",
            pattern: "^[^\\r\\n]*\\S[^\\r\\n]*$"
          }
        },
        targets: {
          type: "array",
          minItems: 1,
          uniqueItems: true,
          items: {
            $ref: "#/$defs/target"
          }
        }
      },
      required: [],
      additionalProperties: false,
      if: {
        properties: {
          size: {
            const: "record"
          }
        },
        required: [
          "size"
        ]
      },
      then: {
        required: [
          "tradeoffs"
        ]
      },
      else: {
        not: {
          required: [
            "tradeoffs"
          ]
        }
      }
    }
  }
};

// apps/shtuk/src/build-standard.ts
var BUILD_TARGETS = build_schema_default.$defs.target.enum;

// apps/shtuk/src/app-manifest.ts
var APP_ARTIFACT_LIMIT = 32 * 1024 * 1024;

// apps/shtuk/src/pq1-wire.ts
import { spawnSync } from "node:child_process";

// apps/shtuk/src/release-signature.ts
var publisherPolicyFile = "trusted-publishers.json";
var publisherPolicyPath = "/.shtukbase/" + publisherPolicyFile;

// apps/cloud/src/space.ts
function bundledPackages(assets) {
  const asset = async (path2) => {
    const response = await assets.fetch("https://assets.internal" + path2);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Cannot read bundled asset: ${path2}`);
    return response.text();
  };
  const metadata = async (path2) => await asset(path2) ?? asset("/_pkg/gallery" + path2);
  let registry;
  let lock;
  return {
    async registry() {
      if (registry) return registry;
      const text = await metadata("/_registry.json");
      return registry = text === null ? { packages: [] } : JSON.parse(text);
    },
    async seed(path2) {
      if (path2 === packageLock) {
        if (lock === void 0) lock = await metadata("/_packages.lock");
        return lock;
      }
      if (!path2.startsWith(packageRoot + "/")) return null;
      return asset("/_pkg/" + path2.slice(packageRoot.length + 1).split("/").map(encodeURIComponent).join("/"));
    }
  };
}
var Space = class extends DurableObject {
  store;
  call;
  info;
  packages;
  constructor(ctx, env) {
    super(ctx, env);
    this.store = Promise.resolve(hubStore(env.SPACE_STORE, {
      sqlite: (query, ...args) => ctx.storage.sql.exec(query, ...args).toArray(),
      d1: env.RECORDS
    }));
    this.info = JSON.parse(env.SPACE_INFO);
    this.packages = env.ASSETS && bundledPackages(env.ASSETS);
    this.call = makeApi(this, spaceYaml, {
      info: this.info,
      packages: this.packages
    });
  }
  async get(path2) {
    return (await this.store).get(path2);
  }
  async put(path2, text) {
    return (await this.store).put(path2, text);
  }
  async list(prefix) {
    return (await this.store).list(prefix);
  }
  /** Internal RPC for a verified registry closure. The planner stages writes before a SQLite commit. */
  async installRegistryPackage(id, catalog, publisherPolicy) {
    if (this.env.SPACE_STORE && this.env.SPACE_STORE !== "sqlite") {
      throw new Error("Registry installation requires a SQLite space");
    }
    const reads2 = /* @__PURE__ */ new Map([[publisherPolicyPath, publisherPolicy]]);
    const listings = /* @__PURE__ */ new Map();
    const changes = /* @__PURE__ */ new Map();
    const staged = {
      get: async (path2) => {
        if (!reads2.has(path2)) reads2.set(path2, await this.get(path2));
        return changes.get(path2) ?? reads2.get(path2) ?? null;
      },
      put: async (path2, text) => {
        changes.set(path2, text);
      },
      list: async (prefix) => {
        if (!listings.has(prefix)) listings.set(prefix, await this.list(prefix));
        return listings.get(prefix);
      }
    };
    const result2 = await packageApi(staged, spaceYaml, this.info, {
      seed: this.packages?.seed,
      registry: async () => catalog
    }).install(id);
    const { sql } = this.ctx.storage;
    this.ctx.storage.transactionSync(() => {
      if (this.ctx.storage.kv.get("hub-space-state") === "deleted") throw new Error("Space deleted");
      for (const [path2, expected] of reads2) {
        const actual = sql.exec(read, path2).toArray()[0]?.text ?? null;
        if (actual !== expected) throw new Error("Space changed during install. Retry.");
      }
      for (const [prefix, expected] of listings) {
        const actual = sql.exec(descendants, ...bounds(prefix)).toArray().map(({ path: path2 }) => path2).sort();
        if (actual.length !== expected.length || actual.some((path2, i) => path2 !== expected[i])) {
          throw new Error("Space changed during install. Retry.");
        }
      }
      const updated = Date.now();
      for (const [path2, text] of changes) sql.exec(write, path2, text, updated);
    });
    return result2;
  }
  async fetch(request2) {
    const headers = { "Cache-Control": "no-store" };
    if (new URL(request2.url).pathname === "/mcp") {
      let body;
      try {
        body = await request2.json();
      } catch {
        return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400, headers });
      }
      return respondMcp2(body, request2.headers, this.call);
    }
    try {
      const { do: action, ...params } = await request2.json();
      if (typeof action !== "string") throw new Error('Expected an action in "do"');
      return Response.json({ result: await this.call(action, params) }, { headers });
    } catch (error2) {
      return Response.json({ error: error2.message }, { status: 400, headers });
    }
  }
};

// apps/cloud/src/members.ts
var owner = { id: "owner", name: "Space owner", role: "owner" };
var reads = /* @__PURE__ */ new Set(["space.info", "space.tools", "tree", "records.list", "records.read", "space.export", "packages.list", "gallery.list"]);
var error = (message, status) => Response.json({ error: message }, { status, headers: noStore });
var result = (value, status = 200) => Response.json({ result: value }, { status, headers: noStore });
var Space2 = class extends Space {
  db = this.ctx.storage.sql;
  ownerToken;
  writing;
  constructor(ctx, env) {
    super(ctx, env);
    this.ownerToken = ownerToken(env.SPACE_TOKEN);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS members (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, hash TEXT NOT NULL UNIQUE
      );
      CREATE TABLE IF NOT EXISTS oauth (
        kind TEXT NOT NULL, key TEXT NOT NULL, payload TEXT NOT NULL, expires INTEGER,
        PRIMARY KEY (kind, key)
      );
      CREATE INDEX IF NOT EXISTS oauth_expiry ON oauth (expires);
      CREATE TABLE IF NOT EXISTS write_journal (
        id INTEGER PRIMARY KEY, at INTEGER NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL,
        "by" TEXT NOT NULL, by_name TEXT NOT NULL, client TEXT
      );
      CREATE TABLE IF NOT EXISTS owner_key (hash TEXT NOT NULL);
    `);
    void ctx.blockConcurrencyWhile(() => this.followOwnerKey());
  }
  /** A new owner's token also ends what was let in with the old one. */
  async followOwnerKey() {
    const hash2 = this.ownerToken ? await secretHash(this.ownerToken) : "";
    const known = this.db.exec("SELECT hash FROM owner_key").toArray()[0]?.hash;
    if (known === hash2) return;
    this.ctx.storage.transactionSync(() => {
      if (known !== void 0) this.db.exec("DELETE FROM oauth WHERE kind IN ('code', 'access') AND payload ->> 'by' = ?", owner.id);
      this.db.exec("DELETE FROM owner_key WHERE true");
      this.db.exec("INSERT INTO owner_key VALUES (?)", hash2);
    });
  }
  saveOAuth(kind, key, value, expires) {
    this.db.exec("DELETE FROM oauth WHERE expires <= ?", Date.now());
    this.db.exec("INSERT OR REPLACE INTO oauth VALUES (?, ?, ?, ?)", kind, key, JSON.stringify(value), expires ?? null);
  }
  readOAuth(kind, key, consume = false) {
    const sql = consume ? "DELETE FROM oauth WHERE kind = ? AND key = ? AND expires > ? RETURNING payload" : "SELECT payload FROM oauth WHERE kind = ? AND key = ? AND (expires IS NULL OR expires > ?)";
    const row = this.db.exec(sql, kind, key, Date.now()).toArray()[0];
    return row ? JSON.parse(row.payload) : null;
  }
  activeMember(id) {
    return this.member(id) !== null;
  }
  async credentialId(credential) {
    return (await this.actor(credential))?.id ?? null;
  }
  member(id) {
    if (id === owner.id) return this.ownerToken ? owner : null;
    return this.db.exec("SELECT id, name, role FROM members WHERE id = ?", id).toArray()[0] ?? null;
  }
  async actor(credential, resource) {
    if (!credential) return null;
    if (this.ownerToken && sameSecret(credential, this.ownerToken)) return owner;
    if (!/^[\w-]{43}$/.test(credential)) return null;
    const hash2 = await secretHash(credential);
    const member = this.db.exec("SELECT id, name, role FROM members WHERE hash = ?", hash2).toArray()[0];
    if (member || !resource) return member ?? null;
    const access = this.readOAuth("access", hash2);
    const by = access?.resource === resource ? this.member(access.by) : null;
    return by && access ? { ...by, client: access.client } : null;
  }
  journal(actor, action, target, now = Date.now()) {
    this.db.exec(
      'INSERT INTO write_journal (at, action, target, "by", by_name, client) VALUES (?, ?, ?, ?, ?, ?)',
      now,
      action,
      target,
      actor.id,
      actor.name,
      actor.client ?? null
    );
  }
  async put(path2, text) {
    const { actor, action } = this.writing ?? { actor: owner, action: "space.setup" };
    this.ctx.storage.transactionSync(() => {
      const now = Date.now();
      this.db.exec(`
        INSERT INTO files VALUES (?, ?, ?)
        ON CONFLICT(path) DO UPDATE SET text = excluded.text, updated = excluded.updated`, path2, text, now);
      this.journal(actor, action, path2, now);
    });
  }
  async members(action, body, actor) {
    if (action === "members.list") {
      return result(this.db.exec("SELECT id, name, role FROM members ORDER BY name, id").toArray());
    }
    if (action === "members.add") {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const role = body.role;
      if (!name || name.length > 100 || role !== "owner" && role !== "editor" && role !== "viewer") {
        return error("Expected a name of up to 100 characters and a role of owner, editor or viewer", 400);
      }
      const id = crypto.randomUUID();
      const token2 = randomSecret();
      const hash2 = await secretHash(token2);
      this.ctx.storage.transactionSync(() => {
        this.db.exec("INSERT INTO members VALUES (?, ?, ?, ?)", id, name, role, hash2);
        this.journal(actor, action, id);
      });
      return result({ id, name, role, token: token2 });
    }
    if (action === "members.remove") {
      if (typeof body.id !== "string" || !body.id) return error("Expected a member id", 400);
      const id = body.id;
      return this.ctx.storage.transactionSync(() => {
        const removed = this.db.exec("DELETE FROM members WHERE id = ?", id).rowsWritten > 0;
        if (removed) this.journal(actor, action, id);
        return result({ removed });
      });
    }
    return error("Unknown member action", 400);
  }
  async fetch(request2) {
    const url = new URL(request2.url);
    const mcp = url.pathname === "/mcp";
    const credential = spaceCredential(request2, !mcp);
    const actor = await this.actor(credential, mcp ? url.origin + url.pathname : void 0);
    if (!actor) {
      return mcp ? mcpChallenge(url, request2.headers.has("Authorization")) : Response.json({ error: "Unauthorized" }, {
        status: 401,
        headers: { ...noStore, "WWW-Authenticate": "Bearer" }
      });
    }
    if (request2.method !== "POST") return new Response(null, { status: 405, headers: { ...noStore, Allow: "POST" } });
    const body = await request2.clone().json().catch(() => null);
    const tool = body?.params?.name;
    const action = mcp ? body?.method === "tools/call" && typeof tool === "string" ? toolAction(tool) : null : typeof body?.do === "string" ? body.do : null;
    if (!action || reads.has(action)) return super.fetch(request2);
    if (actor.role !== "owner" && !(actor.role === "editor" && action === "records.write")) {
      return error("This role cannot perform the requested action", 403);
    }
    return this.ctx.blockConcurrencyWhile(async () => {
      if (!this.activeMember(actor.id)) return error("Unauthorized", 401);
      if (!mcp && action.startsWith("members.")) return this.members(action, body, actor);
      this.writing = { actor, action };
      try {
        return await super.fetch(request2);
      } finally {
        this.writing = void 0;
      }
    });
  }
};

// apps/cloud/src/named.ts
function named(files, blueprint, name) {
  const title = `title: ${JSON.stringify(name)}`, home = files.find(({ path: path2 }) => path2 === "/index.md");
  if (!home) return [{ path: "/index.md", text: `---
type: Space
${title}
---
` }, ...files];
  const text = home.text.replace(`title: "${blueprint}"`, () => title).replaceAll(`"${blueprint}"`, () => `«${name}»`);
  return files.map((file) => file === home ? { ...home, text } : file);
}

// apps/cloud/src/worker.ts
function behindProxy(request2, env) {
  if (env.TRUST_PROXY_HTTPS !== "1" || request2.headers.get("X-Forwarded-Proto") !== "https") return request2;
  const url = new URL(request2.url);
  if (url.protocol !== "http:") return request2;
  url.protocol = "https:";
  return new Request(url, request2);
}
function textContentType(path2) {
  const extension = path2.split(".").at(-1)?.toLowerCase();
  const types = {
    css: "text/css",
    csv: "text/csv",
    html: "text/html",
    js: "text/javascript",
    mjs: "text/javascript",
    json: "application/json",
    map: "application/json",
    md: "text/markdown",
    svg: "image/svg+xml",
    txt: "text/plain",
    yaml: "application/yaml",
    yml: "application/yaml",
    xml: "application/xml"
  };
  return (extension && Object.hasOwn(types, extension) ? types[extension] : "text/plain") + "; charset=utf-8";
}
function authorized(request2, token2) {
  const credential = spaceCredential(request2), own = ownerToken(token2);
  return Boolean(credential && own && sameSecret(credential, own));
}
function loginRedirect(status, cookie) {
  const headers = new Headers({ ...noStore, Location: cookie ? "/" : "/_login" });
  if (cookie) headers.set("Set-Cookie", spaceCookie(cookie));
  return new Response(null, { status, headers });
}
function loginPage(request2, problem) {
  const lang = langOf(request2), w = signInWords[lang];
  return plainPage(shell({ title: w.title, lang, icon: true, body: `${problem ? `<p class="saas-alert" role="alert">${w[problem]}</p>` : ""}
<form class="saas-form" method="post" action="/_login">
<label>${w.token} <input type="password" name="token" autocomplete="current-password" required></label>
<button class="lx-btn on" type="submit">${w.button}</button>
</form>` }), problem === "wrong" ? 401 : 200);
}
function insidePage(request2) {
  const lang = langOf(request2), w = signInWords[lang];
  return plainPage(shell({ title: w.inside, lang, icon: true, body: `<form class="saas-form" method="post" action="/_logout">
<div class="kx-row"><a class="lx-btn on" href="/">${w.open}</a>
<button class="lx-btn" type="submit">${w.out}</button></div>
</form>` }));
}
var worker_default = {
  async fetch(incoming, env) {
    const request2 = behindProxy(incoming, env);
    const url = new URL(request2.url);
    const path2 = url.pathname;
    const { method } = request2;
    const reading = method === "GET" || method === "HEAD";
    const space = env.SPACE.get(env.SPACE.idFromName("space"));
    if (path2.startsWith("/.well-known/") || path2.startsWith("/oauth/")) {
      const response2 = await spaceOAuth(request2, space, JSON.parse(env.SPACE_INFO).name);
      if (response2) return response2;
    }
    if (path2 === "/_login") {
      if (reading) {
        const inside2 = ownerToken(env.SPACE_TOKEN) && await space.credentialId(spaceCredential(request2));
        const page = inside2 ? insidePage(request2) : loginPage(request2, ownerToken(env.SPACE_TOKEN) ? void 0 : "none");
        return method === "HEAD" ? new Response(null, page) : page;
      }
      if (method !== "POST") return new Response(null, { status: 405, headers: { Allow: "GET, HEAD, POST" } });
      if (!sameOrigin(request2)) return new Response(null, { status: 403, headers: noStore });
      const typed = (await request2.formData().catch(() => null))?.get("token");
      const token2 = typeof typed === "string" ? typed.trim() : "";
      if (!await space.credentialId(token2)) {
        return loginPage(request2, "wrong");
      }
      return loginRedirect(303, token2);
    }
    if (path2 === "/_logout") {
      if (method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
      if (!sameOrigin(request2)) return new Response(null, { status: 403, headers: noStore });
      return new Response(null, { status: 303, headers: { ...noStore, Location: "/_login", "Set-Cookie": noCookie } });
    }
    if (path2 === "/_api" || path2 === "/mcp") {
      if (!sameOrigin(request2)) return new Response(null, { status: 403, headers: noStore });
      return space.fetch(request2);
    }
    if (!reading) return new Response(null, { status: 404 });
    let home = path2 === "/";
    let segments = [];
    if (!home) {
      if (!path2.startsWith("/_pkg/") && !path2.startsWith("/_kit/") && path2 !== "/favicon.svg") return new Response(null, { status: 404 });
      try {
        segments = path2.slice(1).split("/").map(decodeURIComponent);
      } catch {
        return new Response(null, { status: 404 });
      }
      if (segments.some((part) => !part || part.startsWith(".") || /[/\\\0]/.test(part))) {
        return new Response(null, { status: 404 });
      }
      if (segments[0] === "_pkg" && (segments.length < 3 || !/^[A-Za-z0-9][\w.-]*$/.test(segments[1]))) {
        return new Response(null, { status: 404 });
      }
      if (segments[0] === "_pkg" && segments[1] === "gallery" && ["_registry.json", "_packages.lock"].includes(segments[2])) {
        return new Response(null, { status: 404 });
      }
      const { layout: layout2 } = JSON.parse(env.SPACE_INFO);
      home = segments.join("/") === `_pkg/${layout2.package}/${layout2.file}`;
    }
    if (home && !authorized(request2, env.SPACE_TOKEN) && !await space.credentialId(spaceCredential(request2))) {
      return loginRedirect(302);
    }
    if (path2 === "/") url.pathname = "/index.html";
    const assetHeaders = new Headers(request2.headers);
    assetHeaders.delete("Authorization");
    assetHeaders.delete("Cookie");
    let inside = false, asset = await env.ASSETS.fetch(new Request(url, { method, headers: assetHeaders }));
    if (asset.status === 404 && segments.length) {
      const file = (segments[0] === "_pkg" ? "/.shtukbase/packages" : "/design/kit-style") + "/" + segments.slice(1).join("/");
      inside = !/\.(?:css|m?js|svg)$/i.test(file);
      const may = !inside || authorized(request2, env.SPACE_TOKEN) || await space.credentialId(spaceCredential(request2));
      const text = may ? await space.get(file) : null;
      if (text !== null) {
        const headers = new Headers({ "Content-Type": textContentType(file), "X-Content-Type-Options": "nosniff" });
        if (/\.svg$/i.test(file)) headers.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'");
        asset = new Response(method === "HEAD" ? null : text, { headers });
      }
    }
    const response = new Response(asset.body, asset);
    if (home) response.headers.set("Vary", "Authorization, Cookie");
    const immutable = !home && !inside && Boolean(url.searchParams.get("v")) && (asset.ok || asset.status === 304);
    response.headers.set("Cache-Control", immutable ? "public, max-age=31536000, immutable" : inside ? "private, no-store" : "no-cache");
    return response;
  }
};

// apps/cloud/template/words.ts
var words = {
  en: {
    title: "What do you start with?",
    lead: "A copy of your own appears in this space. Change anything in it later.",
    name: "Name",
    none: "An empty project",
    noneLine: "One page, nothing else.",
    start: "Start",
    wrong: "Choose a system and give it a name of up to 100 characters.",
    done: "It works",
    doneLead: "Everything here is kept in your own Cloudflare account. We cannot see it.",
    open: "Open",
    address: "Its address",
    agent: "Let an agent in",
    agentLine: "Put your token where it says YOUR_TOKEN. The agent can then read and change everything here.",
    mine: "See it among your things",
    mineLine: "Adds the address to your page in the Hub: only the address, never the token.",
    add: "Add to my page"
  },
  ru: {
    title: "С чего начнёте?",
    lead: "Здесь появится ваша собственная копия. Потом меняйте в ней что угодно.",
    name: "Название",
    none: "Пустой проект",
    noneLine: "Одна страница и больше ничего.",
    start: "Начать",
    wrong: "Выберите систему и дайте ей название, не длиннее 100 знаков.",
    done: "Работает",
    doneLead: "Всё лежит в вашем собственном Cloudflare. Мы этого не видим.",
    open: "Открыть",
    address: "Адрес",
    agent: "Впустить агента",
    agentLine: "Поставьте свой ключ вместо YOUR_TOKEN. После этого агент сможет читать и менять здесь всё.",
    mine: "Видеть это среди своего",
    mineLine: "Добавляет адрес на вашу страницу в Хабе: только адрес, без ключа.",
    add: "Добавить на мою страницу"
  },
  es: {
    title: "¿Con qué empiezas?",
    lead: "Aquí aparecerá tu propia copia. Después cambia en ella lo que quieras.",
    name: "Nombre",
    none: "Un proyecto vacío",
    noneLine: "Una página y nada más.",
    start: "Empezar",
    wrong: "Elige un sistema y ponle un nombre de hasta 100 caracteres.",
    done: "Funciona",
    doneLead: "Todo se guarda en tu propia cuenta de Cloudflare. Nosotros no lo vemos.",
    open: "Abrir",
    address: "La dirección",
    agent: "Dejar entrar a un agente",
    agentLine: "Pon tu clave en lugar de YOUR_TOKEN. El agente podrá leer y cambiar todo lo que hay aquí.",
    mine: "Verlo entre tus cosas",
    mineLine: "Añade la dirección a tu página en el Hub: solo la dirección, nunca la clave.",
    add: "Añadir a mi página"
  },
  zh: {
    title: "从哪里开始？",
    lead: "这里会出现您自己的一份副本，之后可以随意修改。",
    name: "名称",
    none: "空项目",
    noneLine: "只有一个页面。",
    start: "开始",
    wrong: "请选择一个系统，并填写不超过 100 个字的名称。",
    done: "已经可以使用",
    doneLead: "所有内容都保存在您自己的 Cloudflare 账户里，我们看不到。",
    open: "打开",
    address: "地址",
    agent: "让智能体进来",
    agentLine: "把 YOUR_TOKEN 换成您的密钥。之后智能体可以读取和修改这里的所有内容。",
    mine: "在您的页面上看到它",
    mineLine: "把地址加到您在 Hub 的页面：只有地址，没有密钥。",
    add: "加到我的页面"
  }
};

// apps/cloud/template/worker.ts
var hub = "https://hub.shtukbase.com";
async function read2(env, path2) {
  const response = await env.ASSETS.fetch("https://assets.internal" + path2);
  if (!response.ok) throw new Error(`This copy of the template has no ${path2}`);
  return response.json();
}
var Space3 = class extends Space2 {
  assets;
  constructor(ctx, env) {
    super(ctx, env);
    this.assets = env;
    this.info.name = ctx.storage.kv.get("name") ?? this.info.name;
  }
  /** What the space started from; null while it has no page at all. */
  state() {
    const some = this.ctx.storage.sql.exec("SELECT 1 FROM files LIMIT 1").toArray().length > 0;
    return some ? { system: this.ctx.storage.kv.get("system") ?? null } : null;
  }
  /**
   * Lays the first pages, once: a second press, or a second window, changes nothing. The pages are read here and not in the
   * Worker: a Worker of the free plan has ten milliseconds of work for a request, and the largest system is over a megabyte.
   */
  async start(system, name) {
    const files = named(system === "empty" ? [] : await read2(this.assets, `/_start/${system}.json`), system, name);
    return this.ctx.storage.transactionSync(() => {
      if (this.state()) return false;
      const now = Date.now();
      for (const { path: path2, text } of files) this.ctx.storage.sql.exec("INSERT INTO files VALUES (?, ?, ?)", path2, text, now);
      this.journal(owner, "space.start", system, now);
      this.ctx.storage.kv.put("system", system);
      this.ctx.storage.kv.put("name", name);
      this.info.name = name;
      return true;
    });
  }
};
var switcher = (lang) => `<nav aria-label="Language">${langs.map((l) => `<a href="?lang=${l}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ""}>${names[l]}</a>`).join("")}</nav>`;
function choose2({ systems }, lang, wrong = false) {
  const w = words[lang];
  const choice = (id, sticker, title, line, first) => `<label class="saas-choice own-choice lx-card">
<input type="radio" name="system" value="${escapeHtml(id)}"${first ? " checked" : ""} required><img src="/_kit/id/stickers/${escapeHtml(sticker)}.svg" alt="" width="44" height="44">
<span><strong>${escapeHtml(title)}</strong>${escapeHtml(line)}</span></label>`;
  const body = `<p class="saas-lead">${w.lead}</p>${wrong ? `<p class="saas-alert" role="alert">${w.wrong}</p>` : ""}
<form class="saas-form" method="post" action="/_start?lang=${lang}">
<div class="saas-choices">${systems.map(({ id, sticker, words: say }, i) => choice(id, sticker, say[lang].title, say[lang].line, i === 0)).join("")}
${choice("empty", "folder", w.none, w.noneLine, false)}</div>
<label>${w.name} <input type="text" name="name" maxlength="100" value="Shtukbase" required autocomplete="off"></label>
<button class="lx-btn on" type="submit">${w.start}</button></form>`;
  return plainPage(shell({ title: w.title, body, lang, icon: true, nav: switcher(lang) }), wrong ? 400 : 200);
}
function ready(origin, system, lang) {
  const w = words[lang], add = `${hub}${lang === "en" ? "" : `/${lang}`}/my/new/?at=${encodeURIComponent(origin)}${system ? `&what=${encodeURIComponent(system)}` : ""}`;
  const code = (text) => `<pre class="saas-token"><code>${escapeHtml(text)}</code></pre>`;
  const body = `<p class="saas-lead">${w.doneLead}</p><p><a class="lx-btn saas-primary own-open" href="/">${w.open}</a></p>
<section class="kx-section"><h2>${w.address}</h2>${code(origin)}</section>
<section class="kx-section"><h2>${w.agent}</h2><p>${w.agentLine}</p>${code(`claude mcp add --transport http shtukbase ${origin}/mcp --header "Authorization: Bearer YOUR_TOKEN"`)}</section>
<section class="kx-section"><h2>${w.mine}</h2><p>${w.mineLine}</p><p><a class="lx-btn" href="${escapeHtml(add)}">${w.add}</a></p></section>`;
  return plainPage(shell({ title: w.done, body, lang, icon: true, nav: switcher(lang) }));
}
var go = (location) => new Response(null, { status: 303, headers: { "Cache-Control": "no-store", Location: location } });
var worker_default2 = {
  async fetch(request2, env, ctx) {
    const url = new URL(request2.url), path2 = url.pathname, space = env.SPACE.get(env.SPACE.idFromName("space"));
    if (path2 === "/_about" && request2.method === "GET") {
      const [{ version }, state2] = await Promise.all([read2(env, "/_start.json"), space.state()]);
      return Response.json({ shtukbase: "space", version, started: state2 !== null }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
    }
    const first = path2 === "/" && request2.method === "GET";
    if (!first && path2 !== "/_start" && path2 !== "/_ready") return worker_default.fetch(request2, env);
    if (await space.credentialId(spaceCredential(request2)) !== owner.id) return first ? worker_default.fetch(request2, env) : go("/_login");
    const state = await space.state(), lang = langOf(request2);
    if (path2 === "/_start" && request2.method === "POST") {
      if (!sameOrigin(request2)) return new Response(null, { status: 403 });
      const input = await request2.formData().catch(() => null), start = await read2(env, "/_start.json");
      const system = input?.get("system"), typed = input?.get("name"), name = typeof typed === "string" ? typed.trim() : "";
      const known = system === "empty" || start.systems.some(({ id }) => id === system);
      if (typeof system !== "string" || !known || !name || name.length > 100) return choose2(start, lang, true);
      if (!state) await space.start(system, name);
      return go(`/_ready?lang=${lang}`);
    }
    if (request2.method !== "GET") return new Response(null, { status: 405, headers: { Allow: "GET" } });
    if (!state) return choose2(await read2(env, "/_start.json"), lang);
    if (path2 === "/_ready") return ready(url.origin, state.system, lang);
    return first ? worker_default.fetch(request2, env) : go("/");
  }
};
export {
  Space3 as Space,
  worker_default2 as default
};
