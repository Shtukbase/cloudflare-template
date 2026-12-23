import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const DEFAULT_UPSTREAM = "https://api.commandcode.ai/provider/v1";

function settings() {
  const env = process.env;
  const file = env.SHTUK_ENV_FILE ||
    join(env.XDG_CONFIG_HOME || join(homedir(), ".config"), "shtukbase", ".env");
  let text = "";
  try { text = readFileSync(file, "utf8"); } catch {}
  const value = (name: string) => env[name] || text.match(new RegExp(
    `^\\s*(?:export\\s+)?${name}[ \\t]*=[ \\t]*([^\\r\\n]*)`, "m",
  ))?.[1].trim().replace(/^(["'])(.*)\1$/, "$2") || "";
  const gateway = value("SHTUK_LLM_GATEWAY_URL");
  const key = value(gateway ? "SHTUK_LLM_GATEWAY_KEY" : "SHTUK_LLM_API_KEY");
  if (!gateway && !key) throw new Error("Set SHTUK_LLM_API_KEY or SHTUK_LLM_GATEWAY_URL in the Shtukbase configuration.");
  return { upstream: gateway || env.CHAT_UPSTREAM || DEFAULT_UPSTREAM, key };
}

export function modelRelay(upstream: string, key: string, origins: ReadonlySet<string>) {
  const base = new URL(upstream.replace(/\/+$/, ""));
  if (base.username || base.password || base.search || base.hash ||
    (base.protocol !== "https:" && !(base.protocol === "http:" && !key && ["localhost", "127.0.0.1"].includes(base.hostname)))) {
    throw new Error("Use an HTTPS model endpoint or a local HTTP gateway without a provider key.");
  }
  return async (request: Request) => {
    const origin = request.headers.get("origin");
    if (origin && !origins.has(origin)) return new Response("Origin not allowed", { status: 403 });
    const headers = new Headers({ "cache-control": "no-store", vary: "Origin" });
    if (origin) headers.set("access-control-allow-origin", origin);
    const path = new URL(request.url).pathname;
    const verb = path === "/v1/models" ? "GET" : path === "/v1/chat/completions" ? "POST" : "";
    if (!verb) return new Response("Not found", { status: 404, headers });
    if (request.method === "OPTIONS") {
      headers.set("access-control-allow-methods", verb);
      headers.set("access-control-allow-headers", "content-type");
      headers.set("access-control-allow-private-network", "true");
      return new Response(null, { status: 204, headers });
    }
    if (verb !== request.method) return new Response("Method not allowed", { status: 405, headers });
    if (verb === "POST" && !request.headers.get("content-type")?.startsWith("application/json"))
      return new Response("Expected JSON", { status: 415, headers });
    try {
      const response = await fetch(base.href + path.slice(3), {
        method: verb, redirect: "error", signal: request.signal,
        headers: { ...(key ? { authorization: `Bearer ${key}` } : {}), "content-type": "application/json" },
        body: verb === "POST" ? request.body : undefined,
      });
      headers.set("content-type", response.headers.get("content-type") ?? "application/json");
      return new Response(response.body, { status: response.status, headers });
    } catch {
      return new Response("Model endpoint unavailable", { status: 502, headers });
    }
  };
}

export function serveModels() {
  const { upstream, key } = settings();
  const origins = new Set(["http://127.0.0.1:8831", "http://localhost:8831"]);
  const origin = process.env.CHAT_DEV_ORIGIN;
  if (origin && /^http:\/\/(?:localhost|127\.0\.0\.1):[0-9]{1,5}$/.test(origin)) origins.add(origin);
  const server = Bun.serve({
    hostname: "127.0.0.1", port: Number(process.env.CHAT_PROXY_PORT ?? 8840), idleTimeout: 255,
    fetch: modelRelay(upstream, key, origins),
  });
  console.log(`Models Lite listening on 127.0.0.1:${server.port}`);
}
