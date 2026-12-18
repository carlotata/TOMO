// Vercel serverless function: streams a grounded answer from Gemini.
// The API key stays on the server as GEMINI_API_KEY.
// The browser sends { system, user } and receives plain UTF-8 text chunks.
//
// Basic abuse protection: POST + JSON only, same-origin browser requests,
// body size cap, per-IP rate limit, bounded output and an upstream timeout.
// The limiter is in memory per warm instance. See SECURITY.md for its limits.

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const MAX_SYSTEM = 6000;
const MAX_USER = 5000;
const MAX_BODY_BYTES = 16000;
const RATE_LIMIT_MAX = 15;
const RATE_WINDOW_MS = 60_000;
const DAILY_LIMIT_MAX = 200;
const DAY_MS = 24 * 60 * 60 * 1000;
const UPSTREAM_TIMEOUT_MS = 30_000;

// IP -> recent request timestamps. Cleared lazily as entries age out.
const hits = new Map();
const dailyHits = new Map();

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
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'unknown';
}

// Browser requests from another site are rejected. Requests without an Origin
// header (curl, server-to-server) still pass and hit the rate limiter.
function isSameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  if (NATIVE_ORIGINS.has(origin)) return true;
  try {
    const host =
      request.headers.get('x-forwarded-host') || request.headers.get('host');
    if (!host) return true;
    return new URL(origin).host === host;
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
    const retryAfter = Math.ceil(
      (RATE_WINDOW_MS - (now - recent[0])) / 1000
    );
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

export async function POST(request) {
  if (!isSameOrigin(request)) {
    return json(403, { error: 'forbidden_origin' });
  }

  const limit = rateLimit(clientIp(request));
  if (!limit.ok) {
    return json(
      429,
      { error: 'rate_limited' },
      { 'Retry-After': String(limit.retryAfter) }
    );
  }

  const key = process.env.GEMINI_API_KEY;
  if (!key) return json(503, { error: 'not_configured' });

  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return json(415, { error: 'unsupported_media_type' });
  }

  const declared = Number(request.headers.get('content-length') || 0);
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return json(413, { error: 'too_large' });
  }

  let raw;
  try {
    raw = await request.text();
  } catch {
    return json(400, { error: 'bad_request' });
  }
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return json(413, { error: 'too_large' });
  }

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: 'bad_request' });
  }
  const system = typeof body?.system === 'string' ? body.system.slice(0, MAX_SYSTEM) : '';
  const user = typeof body?.user === 'string' ? body.user.slice(0, MAX_USER) : '';
  if (!user.trim()) return json(400, { error: 'empty' });

  const payload = {
    contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: {
      temperature: 0.4,
      topP: 0.9,
      maxOutputTokens: 260,
    },
  };
  if (system) payload.systemInstruction = { parts: [{ text: system }] };

  let upstream;
  try {
    const timeout =
      typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
        : undefined;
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
        signal: timeout,
      }
    );
  } catch {
    return json(502, { error: 'upstream_unreachable' });
  }
  if (!upstream.ok || !upstream.body) {
    return json(502, { error: 'upstream_error', status: upstream.status });
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  let buffer = '';

  const stream = new ReadableStream({
    async start(controller) {
      const reader = upstream.body.getReader();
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
        // Upstream stream broke. End the response.
      } finally {
        controller.close();
      }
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
