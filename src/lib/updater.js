// In-app update checker for Web/PWA and Capacitor Android APK.
// Compares the running __APP_BUILD__ against /version.json (or the live
// Vercel origin when running inside the native APK).

import { isNativeApp } from './platform.js';

const LIVE_ORIGIN = 'https://tomokitchen.vercel.app';
const CURRENT_BUILD =
  typeof __APP_BUILD__ !== 'undefined' ? __APP_BUILD__ : 'dev';

export function getCurrentBuild() {
  return CURRENT_BUILD;
}

export async function checkForUpdate() {
  if (CURRENT_BUILD === 'dev' && !isNativeApp()) {
    return { available: false, remoteBuild: CURRENT_BUILD, reason: 'dev' };
  }
  const url = isNativeApp()
    ? `${LIVE_ORIGIN}/version.json?t=${Date.now()}`
    : `/version.json?t=${Date.now()}`;
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return { available: false, reason: 'offline' };
    const data = await res.json();
    const remoteBuild = String(data?.build || '');
    if (!remoteBuild || remoteBuild === CURRENT_BUILD) {
      return { available: false, remoteBuild: CURRENT_BUILD, reason: 'latest' };
    }
    return {
      available: true,
      remoteBuild,
      apkUrl: data?.apkUrl || `${LIVE_ORIGIN}/tomo.apk`,
    };
  } catch {
    return { available: false, reason: 'offline' };
  }
}

export async function applyAppUpdate(apkUrl) {
  if (isNativeApp()) {
    // Inside the Android APK, reload from the latest live build or fetch the updated package.
    window.location.href = apkUrl || `${LIVE_ORIGIN}/tomo.apk`;
    return;
  }
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const reg of regs) {
        await reg.update().catch(() => {});
        if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
    }
    if (typeof caches !== 'undefined') {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => !name.startsWith('webllm/'))
          .map((name) => caches.delete(name))
      );
    }
  } catch {
    // Continue to reload even if cache cleanup fails.
  }
  window.location.reload();
}
