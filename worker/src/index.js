// Cloudflare Worker AI Proxy for games-1819.web.app
// Verifies Firebase Auth ID tokens and proxies streaming chat requests
// so logged-in users never need to enter any API keys.

const JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";
const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const COHERE_CHAT_URL = "https://api.cohere.com/v2/chat";
const OLLAMA_CLOUD_CHAT_URL = "https://ollama.com/v1/chat/completions";

const RATE_BUCKETS = new Map();
let cachedJwks = { keys: [], expiresAt: 0 };

function parseAllowedOrigins(env) {
  return (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const ALLOWED_PROVIDERS = new Set([
  "workers_ai",
  "gemini",
  "openrouter",
  "groq",
  "cohere",
  "ollama_cloud",
]);
const MODEL_ID_PATTERN = /^[A-Za-z0-9@._/:~-]{1,140}$/;

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = parseAllowedOrigins(env);
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && allowed.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  } else if (!origin && allowed.length) {
    headers["Access-Control-Allow-Origin"] = allowed[0];
  }

  return headers;
}

function decodeHtml(value) {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#x2F;/gi, "/");
}

function stripHtml(html) {
  return decodeHtml(
    html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " "),
  ).trim();
}

async function searchWeb(query) {
  const searchUrl =
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=3&format=json&origin=*`;
  const response = await fetch(searchUrl, {
    headers: {
      "User-Agent": "KalkiResearchPrototype/1.0 (website: games-1819.web.app)",
      Accept: "application/json",
    },
  });
  if (!response.ok) throw new Error(`Web search failed (${response.status}).`);
  const data = await response.json();
  const results = data.query?.search || [];
  if (!results.length) return [];

  const excerpts = [];
  for (const result of results) {
    const title = result.title || "";
    if (!title) continue;
    const extractUrl =
      `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exintro=1&titles=${encodeURIComponent(title)}&format=json&origin=*`;
    const extractResponse = await fetch(extractUrl, {
      headers: {
        "User-Agent": "KalkiResearchPrototype/1.0 (website: games-1819.web.app)",
        Accept: "application/json",
      },
    });
    if (!extractResponse.ok) continue;
    const extractData = await extractResponse.json();
    const pages = extractData.query?.pages || {};
    const page = Object.values(pages)[0];
    const text = String(page?.extract || "").replace(/\s+/g, " ").trim();
    if (text.length < 200) continue;
    excerpts.push({
      source: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
      text: text.slice(0, 1500),
    });
  }
  return excerpts.slice(0, 3);
}

async function fetchSourceExcerpt(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; KalkiResearchPrototype/1.0)" },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const contentType = response.headers.get("Content-Type") || "";
    if (!contentType.includes("text/html")) return null;
    const text = stripHtml(await response.text());
    if (text.length < 200) return null;
    return { source: url, text: text.slice(0, 1500) };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function jsonResponse(body, status, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function base64UrlToBytes(input) {
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  const b64 = (input + pad).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function decodeJwtPart(part) {
  const text = new TextDecoder().decode(base64UrlToBytes(part));
  return JSON.parse(text);
}

async function getGoogleJwks(forceRefresh = false) {
  if (!forceRefresh && Date.now() < cachedJwks.expiresAt && cachedJwks.keys.length) {
    return cachedJwks.keys;
  }
  const resp = await fetch(JWKS_URL);
  if (!resp.ok) throw new Error("Failed to fetch Firebase public keys.");
  const cacheControl = resp.headers.get("Cache-Control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlMs = (maxAgeMatch ? Number(maxAgeMatch[1]) : 3600) * 1000;
  const data = await resp.json();
  cachedJwks = { keys: data.keys || [], expiresAt: Date.now() + ttlMs };
  return cachedJwks.keys;
}

async function verifyFirebaseIdToken(token, projectId) {
  if (!token || token.length > 4096) throw new Error("Invalid token size.");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Malformed auth token.");

  const header = decodeJwtPart(parts[0]);
  const payload = decodeJwtPart(parts[1]);

  if (header.alg !== "RS256" || !header.kid || typeof header.kid !== "string") {
    throw new Error("Unsupported auth token algorithm.");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  if (payload.iss !== expectedIssuer) throw new Error("Invalid token issuer.");
  if (payload.aud !== projectId) throw new Error("Invalid token audience.");
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) throw new Error("Auth token expired.");
  if (typeof payload.iat !== "number" || payload.iat > nowSec + 60) throw new Error("Invalid token timestamp.");
  if (!payload.sub || typeof payload.sub !== "string") throw new Error("Missing token subject.");

  let jwks = await getGoogleJwks(false);
  let jwk = jwks.find((k) => k.kid === header.kid);
  if (!jwk) {
    jwks = await getGoogleJwks(true);
    jwk = jwks.find((k) => k.kid === header.kid);
  }
  if (!jwk) throw new Error("Signing key not found.");
  if ((jwk.use && jwk.use !== "sig") || (jwk.alg && jwk.alg !== "RS256")) {
    throw new Error("Incompatible signing key.");
  }

  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signedData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const signature = base64UrlToBytes(parts[2]);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, signedData);
  if (!valid) throw new Error("Invalid auth token signature.");

  return payload;
}

function checkRateLimit(uid, limitPerMin) {
  const now = Date.now();
  const windowMs = 60_000;
  const recent = (RATE_BUCKETS.get(uid) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= limitPerMin) {
    RATE_BUCKETS.set(uid, recent);
    return false;
  }
  recent.push(now);
  RATE_BUCKETS.set(uid, recent);
  if (RATE_BUCKETS.size > 5000) {
    for (const [k, v] of RATE_BUCKETS) {
      if (!v.length || now - v[v.length - 1] > windowMs) RATE_BUCKETS.delete(k);
    }
  }
  return true;
}

function providerAvailability(env) {
  return {
    workers_ai: Boolean(env.AI),
    gemini: Boolean(env.GEMINI_API_KEY),
    openrouter: Boolean(env.OPENROUTER_API_KEY),
    groq: Boolean(env.GROQ_API_KEY),
    cohere: Boolean(env.COHERE_API_KEY),
    ollama_cloud: Boolean(env.OLLAMA_API_KEY),
  };
}

function normalizeMessages(system, messages) {
  const clean = [];
  if (system && typeof system === "string") {
    clean.push({ role: "system", content: system.slice(0, 4000) });
  }
  if (Array.isArray(messages)) {
    for (const m of messages.slice(-16)) {
      if (!m || typeof m.content !== "string") continue;
      if (m.role !== "user" && m.role !== "assistant") continue;
      clean.push({ role: m.role, content: m.content.slice(0, 16000) });
    }
  }
  return clean;
}

function streamResponse(upstream, headers) {
  const contentType = upstream.headers.get("Content-Type") || "text/event-stream";
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

async function handleWorkersAI(env, model, messages, maxTokens, temperature, headers) {
  const result = await env.AI.run(model, {
    messages,
    stream: true,
    max_tokens: maxTokens,
    temperature,
  });

  if (result instanceof ReadableStream) {
    return new Response(result, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store",
        ...headers,
      },
    });
  }

  const text = result?.response || result?.choices?.[0]?.message?.content || "";
  return jsonResponse({ response: text }, 200, headers);
}

async function fetchWithTimeout(url, init, clientSignal, timeoutMs = 60_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Upstream timeout")), timeoutMs);
  const onClientAbort = () => controller.abort(clientSignal.reason);
  if (clientSignal) {
    if (clientSignal.aborted) {
      clearTimeout(timer);
      throw new Error("Request aborted.");
    }
    clientSignal.addEventListener("abort", onClientAbort, { once: true });
  }
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    if (clientSignal) clientSignal.removeEventListener("abort", onClientAbort);
  }
}

async function handleGemini(env, model, system, messages, maxTokens, temperature, clientSignal, headers) {
  if (!env.GEMINI_API_KEY) {
    return jsonResponse({ error: { message: "GEMINI_API_KEY secret is not configured on backend." } }, 503, headers);
  }
  const contents = messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
  const upstream = await fetchWithTimeout(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: system ? { parts: [{ text: system }] } : undefined,
        contents,
        generationConfig: {
          candidateCount: 1,
          maxOutputTokens: maxTokens,
          temperature,
        },
      }),
    },
    clientSignal,
  );
  return streamResponse(upstream, headers);
}

async function handleOpenAICompat(url, apiKey, providerName, model, messages, maxTokens, temperature, extraHeaders, clientSignal, headers) {
  if (!apiKey) {
    return jsonResponse({ error: { message: `${providerName} API key secret is not configured on backend.` } }, 503, headers);
  }
  const upstream = await fetchWithTimeout(
    url,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders,
      },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        max_tokens: maxTokens,
        temperature,
      }),
    },
    clientSignal,
  );
  return streamResponse(upstream, headers);
}

async function handleCohere(env, model, messages, maxTokens, temperature, clientSignal, headers) {
  if (!env.COHERE_API_KEY) {
    return jsonResponse({ error: { message: "COHERE_API_KEY secret is not configured on backend." } }, 503, headers);
  }
  const upstream = await fetchWithTimeout(
    COHERE_CHAT_URL,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.COHERE_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        max_tokens: maxTokens,
        temperature,
      }),
    },
    clientSignal,
  );
  return streamResponse(upstream, headers);
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return jsonResponse({ ok: true, providers: providerAvailability(env) }, 200, cors);
    }

    if (url.pathname === "/api/web-search" && request.method === "POST") {
      const authHeader = request.headers.get("Authorization") || "";
      if (!authHeader.startsWith("Bearer ")) {
        return jsonResponse({ error: { message: "Sign in required." } }, 401, cors);
      }
      let user;
      try {
        user = await verifyFirebaseIdToken(authHeader.slice(7).trim(), env.FIREBASE_PROJECT_ID || "games-1819");
      } catch (err) {
        return jsonResponse({ error: { message: `Auth failed: ${err.message}` } }, 401, cors);
      }
      const limit = Number(env.RATE_LIMIT_PER_MINUTE || 20);
      if (!checkRateLimit(`web:${user.sub}`, limit)) {
        return jsonResponse({ error: { message: `Rate limit reached (${limit} requests/min).` } }, 429, cors);
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: { message: "Invalid JSON body." } }, 400, cors);
      }
      const query = typeof body.query === "string" ? body.query.trim().slice(0, 500) : "";
      if (!query) return jsonResponse({ error: { message: "Search query is required." } }, 400, cors);
      try {
        const excerpts = await searchWeb(query);
        if (!excerpts.length) {
          return jsonResponse({ answer: "I could not find enough reliable web text to answer that question.", sources: [] }, 200, cors);
        }
        const answer = excerpts[0].text.slice(0, 350);
        return jsonResponse({ answer, sources: excerpts }, 200, cors);
      } catch (err) {
        return jsonResponse({ error: { message: `Web search failed: ${err.message}` } }, 502, cors);
      }
    }

    if (url.pathname !== "/api/chat" || request.method !== "POST") {
      return jsonResponse({ error: { message: "Not found" } }, 404, cors);
    }

    const authHeader = request.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return jsonResponse({ error: { message: "Sign in required." } }, 401, cors);
    }

    let user;
    try {
      const token = authHeader.slice(7).trim();
      user = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_ID || "games-1819");
    } catch (err) {
      return jsonResponse({ error: { message: `Auth failed: ${err.message}` } }, 401, cors);
    }

    const limit = Number(env.RATE_LIMIT_PER_MINUTE || 20);
    if (!checkRateLimit(user.sub, limit)) {
      return jsonResponse({ error: { message: `Rate limit reached (${limit} requests/min). Please wait a moment.` } }, 429, cors);
    }

    const contentType = request.headers.get("Content-Type") || "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return jsonResponse({ error: { message: "Expected application/json content type." } }, 415, cors);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: { message: "Invalid JSON body." } }, 400, cors);
    }

    const provider = String(body.provider || "").trim();
    const model = String(body.model || "").trim();
    const system = typeof body.system === "string" ? body.system.slice(0, 4000) : "";
    const messages = normalizeMessages(provider === "gemini" ? "" : system, body.messages);
    const maxTokens = Math.min(Math.max(Number(body.maxOutputTokens) || 1024, 64), 4096);
    const temperature = Math.min(Math.max(Number(body.temperature) ?? 0.7, 0), 2);

    if (!ALLOWED_PROVIDERS.has(provider) || !MODEL_ID_PATTERN.test(model) || !messages.length) {
      return jsonResponse({ error: { message: "Invalid provider, model ID, or messages." } }, 400, cors);
    }

    try {
      if (provider === "workers_ai") {
        if (!env.AI) return jsonResponse({ error: { message: "Workers AI binding not configured." } }, 503, cors);
        return await handleWorkersAI(env, model, messages, maxTokens, temperature, cors);
      }
      if (provider === "gemini") {
        return await handleGemini(env, model, system, messages, maxTokens, temperature, request.signal, cors);
      }
      if (provider === "openrouter") {
        return await handleOpenAICompat(
          OPENROUTER_CHAT_URL,
          env.OPENROUTER_API_KEY,
          "OPENROUTER",
          model,
          messages,
          maxTokens,
          temperature,
          {
            "HTTP-Referer": "https://games-1819.web.app",
            "X-Title": "Multi-Model Free AI Chat",
          },
          request.signal,
          cors,
        );
      }
      if (provider === "groq") {
        return await handleOpenAICompat(GROQ_CHAT_URL, env.GROQ_API_KEY, "GROQ", model, messages, maxTokens, temperature, {}, request.signal, cors);
      }
      if (provider === "cohere") {
        return await handleCohere(env, model, messages, maxTokens, temperature, request.signal, cors);
      }
      if (provider === "ollama_cloud") {
        return await handleOpenAICompat(
          OLLAMA_CLOUD_CHAT_URL,
          env.OLLAMA_API_KEY,
          "OLLAMA_CLOUD",
          model,
          messages,
          maxTokens,
          temperature,
          {},
          request.signal,
          cors,
        );
      }
      return jsonResponse({ error: { message: `Unsupported provider: ${provider}` } }, 400, cors);
    } catch (err) {
      return jsonResponse({ error: { message: `Upstream error: ${err.message}` } }, 502, cors);
    }
  },
};
