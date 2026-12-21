// Small platform helpers for the web app and the Android wrapper.

export function isPhoneDevice() {
  if (typeof navigator === 'undefined') return false;
  if (navigator.userAgentData?.mobile) return true;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPod|Mobile/i.test(ua)) return true;
  // iPadOS reports a desktop Mac user agent.
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

// True inside the Capacitor Android install (APK).
export function isNativeApp() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.Capacitor?.isNativePlatform?.()) return true;
    if (window.location.protocol === 'capacitor:') return true;
    if (window.location.hostname === 'localhost' && /Android/i.test(navigator.userAgent || '') && /; wv\)/.test(navigator.userAgent || '')) {
      return true;
    }
  } catch {
    // Not in a native shell.
  }
  return false;
}

// True when the page runs as an installed PWA window.
export function isStandalone() {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      window.navigator.standalone === true
    );
  } catch {
    return false;
  }
}

// Which build of Tomo the cook is using:
// 'apk'  - the Android app (APK) wrapper.
// 'pwa'  - the website installed to the home screen from a browser.
// 'web'  - the website open in a normal browser tab.
export function platformKind() {
  if (isNativeApp()) return 'apk';
  if (isStandalone()) return 'pwa';
  return 'web';
}

export function platformName(kind = platformKind()) {
  if (kind === 'apk') return 'Android app (APK)';
  if (kind === 'pwa') return 'Installed web app (PWA)';
  return 'Website in a browser tab';
}
