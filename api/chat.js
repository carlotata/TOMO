// Vercel serverless function: streams a grounded answer from Gemini for
// Online mode. The API key stays on the server as GEMINI_API_KEY.
// The browser sends { system, user } and receives plain UTF-8 text chunks.
//
// Abuse protection: POST + JSON only, same-origin browser requests (plus the
// Capacitor app origins), body size cap, per-IP minute and daily limits,
// bounded output and an upstream timeout. The limiter is in memory per warm
// serverless instance; see SECURITY.md for its limits.

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const MAX_SYSTEM = 8000;
const MAX_USER = 7000;
const MAX_BODY_BYTES = 16000;
const RATE_LIMIT_MAX = Math.max(1, Number(process.env.GEMINI_RATE_LIMIT_PER_MIN) || 15);
const RATE_WINDOW_MS = 60_000;
const DAILY_LIMIT_MAX = Math.max(1, Number(process.env.GEMINI_IP_DAILY_LIMIT) || 200);
const GLOBAL_DAILY_LIMIT = Math.max(1, Number(process.env.GEMINI_GLOBAL_DAILY_LIMIT) || 1000);
const MAX_CONCURRENT = Math.max(1, Number(process.env.GEMINI_MAX_CONCURRENT) || 4);
const MAX_OUTPUT_TOKENS = Math.min(2048, Math.max(100, Number(process.env.GEMINI_MAX_OUTPUT_TOKENS) || 1400));
const DAY_MS = 24 * 60 * 60 * 1000;
const UPSTREAM_TIMEOUT_MS = 30_000;
const CIRCUIT_FAILURE_THRESHOLD = 3;
const CIRCUIT_COOLDOWN_MS = 60_000;
const AUTH_COOLDOWN_MS = 5 * 60_000;

// IP -> recent request timestamps. Cleared lazily as entries age out.
const hits = new Map();
const dailyHits = new Map();

// Global instance-level quota governor & circuit breaker.
// Note: Vercel serverless instances do not share memory; for strict
// cross-instance global limits, attach a shared store (e.g. Upstash Redis)
// or configure Vercel Firewall rate limiting.
let activeConcurrent = 0;
let globalDayStart = Date.now();
let globalDayRequests = 0;
let globalDayEstTokens = 0;
let circuitFailures = 0;
let circuitOpenUntil = 0;
let circuitReason = '';

// Origins used by the Capacitor Android/iOS wrapper. They are allowed to call
// the hosted function from inside the installed app.
const NATIVE_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);

function corsHeaders(request) {
  const origin = request.headers.get('origin') || '';
  if (!NATIVE_ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

function json(status, body, headers = {}, request = null) {
  return Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      ...(request ? corsHeaders(request) : {}),
      ...headers,
    },
  });
}

function clientIp(request) {
  const real = request.headers.get('x-real-ip');
  if (real) return real.trim();
  const vercel = request.headers.get('x-vercel-forwarded-for');
  if (vercel) return vercel.split(',')[0].trim();
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'unknown';
}

// Browser requests from another site are rejected. Requests without an Origin
// header (server-to-server) still pass and hit the rate limiter.
function isSameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  if (NATIVE_ORIGINS.has(origin)) return true;
  try {
    const url = new URL(origin);
    const host =
      request.headers.get('x-forwarded-host') || request.headers.get('host');
    if (!host || url.host !== host) return false;
    // Local development runs on http. Everything else must be https.
    return url.protocol === 'https:' || /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(url.host);
  } catch {
    return false;
  }
}

export async function OPTIONS(request) {
  return new Response(null, {
    status: 204,
    headers: {
      'Cache-Control': 'no-store',
      ...corsHeaders(request),
    },
  });
}

function rateLimit(ip, now = Date.now()) {
  const recent = (hits.get(ip) || []).filter((time) => now - time < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    hits.set(ip, recent);
    const retryAfter = Math.ceil((RATE_WINDOW_MS - (now - recent[0])) / 1000);
    return { ok: false, retryAfter: Math.max(1, retryAfter) };
  }
  const dayRecent = (dailyHits.get(ip) || []).filter((time) => now - time < DAY_MS);
  if (dayRecent.length >= DAILY_LIMIT_MAX) {
    dailyHits.set(ip, dayRecent);
    const retryAfter = Math.ceil((DAY_MS - (now - dayRecent[0])) / 1000);
    return { ok: false, retryAfter: Math.max(60, retryAfter) };
  }
  recent.push(now);
  hits.set(ip, recent);
  dayRecent.push(now);
  dailyHits.set(ip, dayRecent);
  if (hits.size > 2000) {
    for (const [key, times] of hits) {
      if (!times.some((time) => now - time < RATE_WINDOW_MS)) hits.delete(key);
    }
  }
  if (dailyHits.size > 5000) {
    for (const [key, times] of dailyHits) {
      if (!times.some((time) => now - time < DAY_MS)) dailyHits.delete(key);
    }
  }
  return { ok: true };
}

// Reads the body as a stream and stops as soon as it passes the cap, so a
// chunked request cannot make the function hold a large payload in memory.
async function readCappedBody(request, maxBytes) {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

function upstreamSignal(request) {
  const timeout =
    typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
      : undefined;
  if (typeof AbortSignal.any === 'function' && request.signal && timeout) {
    return AbortSignal.any([request.signal, timeout]);
  }
  return timeout;
}

function checkGlobalGovernor(now = Date.now()) {
  if (now < circuitOpenUntil) {
    return {
      ok: false,
      status: 503,
      error: circuitReason || 'provider_cooldown',
      retryAfter: Math.max(5, Math.ceil((circuitOpenUntil - now) / 1000)),
    };
  }
  if (now - globalDayStart >= DAY_MS) {
    globalDayStart = now;
    globalDayRequests = 0;
    globalDayEstTokens = 0;
  }
  if (globalDayRequests >= GLOBAL_DAILY_LIMIT) {
    const retryAfter = Math.max(60, Math.ceil((DAY_MS - (now - globalDayStart)) / 1000));
    return { ok: false, status: 429, error: 'global_quota_reached', retryAfter };
  }
  if (activeConcurrent >= MAX_CONCURRENT) {
    return { ok: false, status: 503, error: 'server_busy', retryAfter: 3 };
  }
  return { ok: true };
}

function recordUpstreamSuccess() {
  circuitFailures = 0;
  circuitReason = '';
}

function recordUpstreamFailure(status, retryAfterHeader) {
  const now = Date.now();
  if (status === 401 || status === 403) {
    circuitOpenUntil = now + AUTH_COOLDOWN_MS;
    circuitReason = 'provider_auth_error';
    return;
  }
  if (status === 429) {
    const parsed = Number(retryAfterHeader);
    const waitMs =
      Number.isFinite(parsed) && parsed > 0
        ? Math.min(parsed * 1000, AUTH_COOLDOWN_MS)
        : CIRCUIT_COOLDOWN_MS;
    circuitOpenUntil = now + waitMs;
    circuitReason = 'provider_rate_limited';
    return;
  }
  circuitFailures += 1;
  if (circuitFailures >= CIRCUIT_FAILURE_THRESHOLD) {
    circuitOpenUntil = now + CIRCUIT_COOLDOWN_MS;
    circuitReason = 'provider_unavailable';
    circuitFailures = 0;
  }
}

export async function POST(request) {
  if (!isSameOrigin(request)) {
    return json(403, { error: 'forbidden_origin' });
  }

  const key = process.env.GEMINI_API_KEY;
  if (!key) return json(503, { error: 'not_configured' }, {}, request);

  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return json(415, { error: 'unsupported_media_type' }, {}, request);
  }

  const declared = Number(request.headers.get('content-length') || 0);
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return json(413, { error: 'too_large' }, {}, request);
  }

  const governor = checkGlobalGovernor();
  if (!governor.ok) {
    return json(
      governor.status,
      { error: governor.error },
      { 'Retry-After': String(governor.retryAfter) },
      request
    );
  }

  const limit = rateLimit(clientIp(request));
  if (!limit.ok) {
    return json(
      429,
      { error: 'rate_limited' },
      { 'Retry-After': String(limit.retryAfter) },
      request
    );
  }

  const raw = await readCappedBody(request, MAX_BODY_BYTES);
  if (raw === null) {
    return json(413, { error: 'too_large' }, {}, request);
  }

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: 'bad_request' }, {}, request);
  }
  const system = typeof body?.system === 'string' ? body.system.slice(0, MAX_SYSTEM) : '';
  const user = typeof body?.user === 'string' ? body.user.slice(0, MAX_USER) : '';
  if (!user.trim()) return json(400, { error: 'empty' }, {}, request);

  const payload = {
    contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: {
      temperature: 0.8,
      topP: 0.95,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
    },
  };
  if (system) payload.systemInstruction = { parts: [{ text: system }] };

  activeConcurrent += 1;
  globalDayRequests += 1;
  globalDayEstTokens += Math.ceil((system.length + user.length) / 4);

  let upstream;
  try {
    upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        MODEL
      )}:streamGenerateContent?alt=sse`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key,
        },
        body: JSON.stringify(payload),
        signal: upstreamSignal(request),
      }
    );
  } catch {
    activeConcurrent = Math.max(0, activeConcurrent - 1);
    if (!request.signal?.aborted) recordUpstreamFailure(502);
    return json(502, { error: 'upstream_unreachable' }, {}, request);
  }
  if (!upstream.ok || !upstream.body) {
    activeConcurrent = Math.max(0, activeConcurrent - 1);
    const retryAfter = upstream.headers.get('retry-after');
    recordUpstreamFailure(upstream.status, retryAfter);
    if (upstream.status === 429) {
      return json(
        429,
        { error: 'provider_rate_limited' },
        retryAfter ? { 'Retry-After': String(Math.max(1, Math.min(300, Number(retryAfter) || 60))) } : { 'Retry-After': '60' },
        request
      );
    }
    return json(502, { error: 'upstream_error' }, {}, request);
  }
  recordUpstreamSuccess();

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body.getReader();
  let buffer = '';

  const stream = new ReadableStream({
    async start(controller) {
      const emit = (chunk) => {
        for (const line of chunk.split('\n')) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const data = trimmed.slice(5).trim();
          if (!data || data === '[DONE]') continue;
          try {
            const parsed = JSON.parse(data);
            const parts = parsed?.candidates?.[0]?.content?.parts || [];
            for (const part of parts) {
              if (typeof part.text === 'string' && part.text) {
                controller.enqueue(encoder.encode(part.text));
              }
            }
          } catch {
            // Ignore keep-alive or incomplete fragments.
          }
        }
      };
      try {
        while (true) {
          if (request.signal?.aborted) {
            await reader.cancel().catch(() => {});
            break;
          }
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const cut = buffer.lastIndexOf('\n');
          if (cut >= 0) {
            emit(buffer.slice(0, cut));
            buffer = buffer.slice(cut + 1);
          }
        }
        emit(buffer + '\n');
      } catch {
        // Upstream stream broke, or the client went away.
      } finally {
        activeConcurrent = Math.max(0, activeConcurrent - 1);
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders(request),
    },
  });
}
