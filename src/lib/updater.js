// In-app update checker and OTA bundle sync for Web/PWA and Capacitor Android APK.
// Compares the running __APP_BUILD__ against /version.json (or the live
// origin when running inside the native APK). On Android, syncs the updated
// web bundle via TomoUpdaterPlugin, then reloads the WebView.

import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './platform.js';

const TomoUpdater = registerPlugin('TomoUpdater');

const LIVE_ORIGIN = 'https://tomokitchen.vercel.app';
const SYNC_TIMEOUT_MS = 4 * 60_000;
const CURRENT_VERSION =
  typeof __APP_VERSION__ !== 'undefined' ? String(__APP_VERSION__) : '0.0.0';
const CURRENT_BUILD =
  typeof __APP_BUILD__ !== 'undefined' ? __APP_BUILD__ : 'dev';
const CURRENT_BUILD_TIME =
  typeof __APP_BUILD_TIME__ !== 'undefined' ? Number(__APP_BUILD_TIME__) : 0;

export function getCurrentBuild() {
  return CURRENT_BUILD;
}

export function getCurrentVersion() {
  return CURRENT_VERSION;
}

let nativeVersionPromise = null;

// Installed APK version from the native shell (TomoUpdater.getAppVersion).
// Older APKs without that method return '0.0.0' so they get the APK prompt.
async function getNativeVersion() {
  if (!isNativeApp()) return '';
  if (!nativeVersionPromise) {
    nativeVersionPromise = TomoUpdater.getAppVersion()
      .then((result) => String(result?.version || '0.0.0'))
      .catch(() => {
        // Do not cache a failed read forever; retry on the next check.
        nativeVersionPromise = null;
        return '0.0.0';
      });
  }
  return nativeVersionPromise;
}

// Compares dotted version numbers like 1.2.0 and 1.10.0. Returns -1, 0 or 1.
export function compareVersions(a, b) {
  const left = String(a || '').split(/[^0-9]+/).filter(Boolean).slice(0, 4).map(Number);
  const right = String(b || '').split(/[^0-9]+/).filter(Boolean).slice(0, 4).map(Number);
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    const x = left[i] || 0;
    const y = right[i] || 0;
    if (x < y) return -1;
    if (x > y) return 1;
  }
  return 0;
}

export async function checkForUpdate() {
  if (CURRENT_BUILD === 'dev' && !isNativeApp()) {
    return { available: false, remoteBuild: CURRENT_BUILD, reason: 'dev' };
  }
  const url = isNativeApp()
    ? `${LIVE_ORIGIN}/version.json?t=${Date.now()}`
    : `/version.json?t=${Date.now()}`;
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(15_000) : undefined,
    });
    if (!res.ok) return { available: false, reason: 'offline' };
    const data = await res.json();
    const remoteBuild = String(data?.build || '');
    const remoteTime = Number(data?.buildTime || 0);
    const remoteVersion = String(data?.version || '');
    const remoteNativeMin = String(data?.nativeMin || '');
    const apkUrl = data?.apkUrl || `${LIVE_ORIGIN}/tomo.apk`;
    // Android over-the-air sync only replaces web files. If this bundle needs
    // a newer APK shell, ask the cook to install the APK instead.
    let needsApk = false;
    if (isNativeApp() && remoteNativeMin) {
      const nativeVersion = await getNativeVersion();
      needsApk =
        !nativeVersion || compareVersions(nativeVersion, remoteNativeMin) < 0;
    }
    // Compare app version numbers first, so a fresh deploy with no version
    // change does not keep the update notice on screen.
    if (remoteVersion) {
      if (compareVersions(remoteVersion, CURRENT_VERSION) <= 0) {
        if (needsApk) {
          return {
            available: true,
            needsApk: true,
            remoteVersion: CURRENT_VERSION,
            remoteBuild,
            apkUrl,
          };
        }
        return { available: false, remoteVersion: CURRENT_VERSION, reason: 'latest' };
      }
      return { available: true, needsApk, remoteVersion, remoteBuild, apkUrl };
    }
    // Older manifests without a version field: fall back to the build stamp.
    if (needsApk) {
      return {
        available: true,
        needsApk: true,
        remoteVersion: CURRENT_VERSION,
        remoteBuild,
        apkUrl,
      };
    }
    if (!remoteBuild || remoteBuild === CURRENT_BUILD) {
      return { available: false, remoteBuild: CURRENT_BUILD, reason: 'latest' };
    }
    if (CURRENT_BUILD_TIME > 0 && remoteTime > 0 && remoteTime <= CURRENT_BUILD_TIME) {
      return { available: false, remoteBuild: CURRENT_BUILD, reason: 'latest' };
    }
    return {
      available: true,
      remoteBuild,
      apkUrl,
    };
  } catch {
    return { available: false, reason: 'offline' };
  }
}

// Remove Tomo's cache-first service worker and its caches before an update.
// Older Android builds registered the service worker and kept the old `/`
// index in a `tomo-*` cache, so the OTA reload kept showing the old bundle.
// The downloaded Tomo Model GGUF files live in app-private storage and stay.
async function clearTomoShellCache() {
  // Never let a slow worker or cache call hold the Update button forever.
  await Promise.race([
    clearTomoShellCacheNow(),
    new Promise((resolve) => setTimeout(resolve, 6000)),
  ]);
}

async function clearTomoShellCacheNow() {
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

function updateProgressFromPlugin(progress) {
  const total = Math.max(0, Number(progress?.filesTotal) || 0);
  const done = Math.max(0, Math.min(total, Number(progress?.filesDone) || 0));
  const percent = Math.max(
    0,
    Math.min(100, Math.round(Number(progress?.percent) || 0))
  );
  const phase = String(progress?.phase || '');
  let text = 'Preparing update…';
  if (phase === 'manifest') text = 'Checking the new version…';
  else if (phase === 'download') {
    text = done > 0 ? 'Downloading the new version…' : 'Fetching the new version…';
  } else if (phase === 'install') text = 'Installing the new version…';
  else if (phase === 'reload') text = 'Restarting with the new version…';
  else if (phase === 'error') text = 'The update stopped.';
  return {
    text,
    detail: '',
    percent,
    indeterminate: total === 0,
  };
}

export async function applyAppUpdate(onStatus) {
  if (isNativeApp()) {
    onStatus?.({ text: 'Clearing old files…', detail: '', percent: 0, indeterminate: true });
    await clearTomoShellCache();
    onStatus?.({ text: 'Checking the new version…', detail: '', percent: 0, indeterminate: true });
    const timer = window.setInterval(() => {
      TomoUpdater.getProgress()
        .then((progress) => {
          if (progress?.running) onStatus?.(updateProgressFromPlugin(progress));
        })
        .catch(() => {});
    }, 150);
    try {
      await Promise.race([
        TomoUpdater.syncUpdate({ origin: LIVE_ORIGIN }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('timed out')), SYNC_TIMEOUT_MS)
        ),
      ]);
      window.clearInterval(timer);
      onStatus?.({ text: 'Restarting with the new version…', detail: '', percent: 100, indeterminate: false });
      // syncUpdate switches the local server to the new bundle and loads it
      // with a cache-busting query. This replace is only a fallback if that
      // navigation did not start; it also skips any old service worker cache.
      window.setTimeout(() => {
        window.location.replace(`/?tomo=${Date.now()}`);
      }, 3000);
      return { ok: true };
    } catch (err) {
      window.clearInterval(timer);
      const message = `Could not sync the update (${err?.message || 'network error'}). Try again when online.`;
      onStatus?.({ text: message, detail: '', percent: 0, indeterminate: true });
      return { ok: false, error: message };
    }
  }

  onStatus?.({ text: 'Applying update…', detail: '', percent: 0, indeterminate: true });
  await clearTomoShellCache();
  onStatus?.({ text: 'Restarting Tomo…', detail: '', percent: 0, indeterminate: true });
  // Let the updating screen paint before the page goes away.
  await new Promise((resolve) => setTimeout(resolve, 450));
  window.location.reload();
  return { ok: true };
}
