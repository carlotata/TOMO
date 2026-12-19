// In-app update checker and OTA bundle sync for Web/PWA and Capacitor Android APK.
// Compares the running __APP_BUILD__ against /version.json (or the live
// origin when running inside the native APK). On Android, syncs the updated
// web bundle via TomoUpdaterPlugin, then reloads the WebView.

import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './platform.js';

const TomoUpdater = registerPlugin('TomoUpdater');

const LIVE_ORIGIN = 'https://tomokitchen.vercel.app';
const CURRENT_BUILD =
  typeof __APP_BUILD__ !== 'undefined' ? __APP_BUILD__ : 'dev';
const CURRENT_BUILD_TIME =
  typeof __APP_BUILD_TIME__ !== 'undefined' ? Number(__APP_BUILD_TIME__) : 0;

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
    const remoteTime = Number(data?.buildTime || 0);
    if (!remoteBuild || remoteBuild === CURRENT_BUILD) {
      return { available: false, remoteBuild: CURRENT_BUILD, reason: 'latest' };
    }
    if (CURRENT_BUILD_TIME > 0 && remoteTime > 0 && remoteTime <= CURRENT_BUILD_TIME) {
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

// Remove Tomo's cache-first service worker and its caches before an update.
// Older Android builds registered the service worker and kept the old `/`
// index in a `tomo-*` cache, so the OTA reload kept showing the old bundle.
// The downloaded Tomo Model lives in `webllm/*` caches and stays.
async function clearTomoShellCache() {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map((reg) =>
          reg.update().catch(() => {}).then(() => reg.unregister().catch(() => {}))
        )
      );
    }
  } catch {
    // Continue to the reload even if the worker cannot be removed.
  }
  try {
    if (typeof caches !== 'undefined') {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith('tomo-'))
          .map((name) => caches.delete(name))
      );
    }
  } catch {
    // Continue to the reload even if cache cleanup fails.
  }
}

export async function applyAppUpdate(onStatus) {
  if (isNativeApp()) {
    onStatus?.('Clearing old files…');
    await clearTomoShellCache();
    onStatus?.('Syncing update inside Tomo…');
    try {
      await TomoUpdater.syncUpdate({ origin: LIVE_ORIGIN });
      onStatus?.('Update synced. Reloading…');
      // syncUpdate switches the local server to the new bundle and loads it
      // with a cache-busting query. This reload is only a fallback if that
      // navigation did not start.
      window.setTimeout(() => window.location.reload(), 1200);
      return { ok: true };
    } catch (err) {
      const message = `Could not sync the update (${err?.message || 'network error'}). Try again when online.`;
      onStatus?.(message);
      return { ok: false, error: message };
    }
  }

  onStatus?.('Applying update…');
  await clearTomoShellCache();
  onStatus?.('Restarting Tomo…');
  // Let the updating screen paint before the page goes away.
  await new Promise((resolve) => setTimeout(resolve, 450));
  window.location.reload();
  return { ok: true };
}
