// Vercel serverless function: streams a grounded answer from Gemini.
// The API key stays on the server as GEMINI_API_KEY.
// The browser sends { system, user } and receives plain UTF-8 text chunks.

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const MAX_SYSTEM = 6000;
const MAX_USER = 5000;

function json(status, body) {
  return Response.json(body, { status });
}

export async function POST(request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return json(503, { error: 'not_configured' });

  let body;
  try {
    body = await request.json();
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
      thinkingConfig: { thinkingBudget: 0 },
    },
  };
  if (system) payload.systemInstruction = { parts: [{ text: system }] };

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
    },
  });
}
