// Small platform helpers for the web app.

export function isPhoneDevice() {
  if (typeof navigator === 'undefined') return false;
  if (navigator.userAgentData?.mobile) return true;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPod|Mobile/i.test(ua)) return true;
  // iPadOS reports a desktop Mac user agent.
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}
