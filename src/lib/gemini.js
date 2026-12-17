// Online answers through the server proxy (/api/chat), which holds the Gemini
// key. The proxy streams plain text chunks. Any error throws, so the caller
// can fall back to the on-device model or the plain recipe answers.

import { isNativeApp } from './platform.js';

const LIVE_CHAT_URL = 'https://tomokitchen.vercel.app/api/chat';

export async function generateOnline({ system, user, onToken, signal }) {
  const endpoint = isNativeApp() ? LIVE_CHAT_URL : '/api/chat';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ system, user }),
    signal,
  });
  if (!response.ok) throw new Error(`online-${response.status}`);
  const type = response.headers.get('content-type') || '';
  if (!type.includes('text/plain') || !response.body) {
    throw new Error('online-unavailable');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    const part = decoder.decode(value, { stream: true });
    if (part) {
      text += part;
      onToken(part);
    }
  }
  if (!text.trim()) throw new Error('online-empty');
  return text;
}
