// Optional on-device language model through WebLLM (WebGPU).
// The library and the model weights load only when the cook turns this on.
// Three tiers keep the download honest: Lite is fast (~380 MB), Balanced is
// practical everyday quality (~640 MB), and Full is smarter (~1.6 GB). Nothing
// runs on the web without WebGPU.

import { isPhoneDevice, isNativeApp } from './platform.js';
import {
  showDownloadProgress,
  showDownloadComplete,
  dismissDownloadProgress,
  requestDownloadNotificationPermission,
} from './nativeDownloadNotify.js';
import {
  isNativeModelDownload,
  startNativeModelDownload,
  getNativeModelDownloadStatus,
  cancelNativeModelDownload,
  getNativeModelBundle,
  readNativeModelChunk,
  discardNativeModelBundle,
} from './nativeModelDownload.js';
import { importModelBundleToOpfs, cleanModelUrl } from './modelOpfs.js';
import {
  cancelNativeLlmDownload,
  deleteNativeLlmModel,
  downloadNativeLlmModel,
  generateNativeLlm,
  getNativeLlmStatus,
  ggufModelForTier,
  hasNativeLlmModel,
  isNativeLlmAvailable,
  loadNativeLlmModel,
  unloadNativeLlm,
} from './nativeLlm.js';

export const LITE_MODEL = {
  id: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
  altId: 'SmolLM2-360M-Instruct-q4f32_1-MLC',
  fallbackId: 'SmolLM2-360M-Instruct-q4f32_1-MLC',
  tier: 'lite',
  label: 'Tomo Model · Lite',
  sizeText: 'about 380 MB',
};

export const BALANCED_MODEL = {
  id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
  altId: 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC',
  fallbackId: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
  tier: 'balanced',
  label: 'Tomo Model · Balanced',
  sizeText: 'about 640 MB',
};

export const FULL_MODEL = {
  id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
  altId: 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC',
  fallbackId: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
  tier: 'full',
  label: 'Tomo Model · Full',
  sizeText: 'about 1.6 GB',
};

export const MODEL_TIERS = [
  {
    id: 'lite',
    label: 'Lite',
    sizeText: LITE_MODEL.sizeText,
    description:
      'Pip · About 380 MB. Lowest memory and fastest first token. Best for older or low-memory phones.',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    sizeText: BALANCED_MODEL.sizeText,
    description:
      'Pod · About 640 MB. Better cooking answers with practical speed. Good for most modern phones and laptops.',
  },
  {
    id: 'full',
    label: 'Full',
    sizeText: FULL_MODEL.sizeText,
    description:
      'Pom · About 1.6 GB. Best recipes and longer answers. Needs a strong phone or computer with plenty of memory.',
  },
];

let supportPromise = null;

// Resolves to { ok, reason, f16 }. Cached for the session.
export function checkWebGpu() {
  if (!supportPromise) {
    supportPromise = (async () => {
      if (isNativeLlmAvailable()) {
        const status = await getNativeLlmStatus();
        if (status?.available) {
          return { ok: true, reason: '', f16: true, backend: 'llama.cpp' };
        }
      }
      if (typeof navigator === 'undefined' || !('gpu' in navigator)) {
        return { ok: false, reason: 'no-webgpu', f16: false };
      }
      try {
        const adapter = await navigator.gpu.requestAdapter({
          powerPreference: 'high-performance',
        });
        if (!adapter) return { ok: false, reason: 'no-adapter', f16: false };
        const f16 = adapter.features.has('shader-f16');
        // Some GPUs (e.g. Intel integrated) expose too few storage textures
        // per shader stage for WebLLM's kernels, which then fail to compile.
        const maxStorageTextures =
          adapter.limits?.maxStorageTexturesPerShaderStage ?? 0;
        if (maxStorageTextures > 0 && maxStorageTextures < 8) {
          return { ok: false, reason: 'low-storage-textures', f16 };
        }
        const maxWorkgroupStorage =
          adapter.limits?.maxComputeWorkgroupStorageSize ?? 0;
        if (maxWorkgroupStorage > 0 && maxWorkgroupStorage < 16384) {
          return { ok: false, reason: 'low-workgroup-storage', f16 };
        }
        return { ok: true, reason: '', f16 };
      } catch {
        return { ok: false, reason: 'error', f16: false };
      }
    })();
  }
  return supportPromise;
}

// Picks the model for the cook's chosen tier. Phones and the Android app
// default to Lite; Balanced and Full are explicit or hardware-recommended.
export function pickModel(support, tier = 'lite') {
  if (support?.backend === 'llama.cpp') {
    return { ...ggufModelForTier(tier), backend: 'llama.cpp' };
  }
  const base =
    tier === 'full'
      ? FULL_MODEL
      : tier === 'balanced'
        ? BALANCED_MODEL
        : LITE_MODEL;
  // q4f16 needs shader-f16. Without it, use the q4f32 build of the same model.
  if (support && support.f16 === false) {
    return { ...base, id: base.altId };
  }
  return base;
}

// Hardware-aware model tier recommendation using browser-exposed memory,
// CPU cores and WebGPU shader-f16 support. Never forces a heavy model on a
// low-memory device.
export function recommendModelTier(support) {
  const mem =
    typeof navigator !== 'undefined' && typeof navigator.deviceMemory === 'number'
      ? navigator.deviceMemory
      : 0;
  const cores =
    typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : 0;
  const phone = isPhoneDevice() || isNativeApp();

  if (phone) {
    if (mem >= 8 && support?.f16) {
      return {
        tier: 'balanced',
        reason: '8 GB+ memory phone with f16 GPU support.',
      };
    }
    return {
      tier: 'lite',
      reason: 'Best speed and memory safety on phone hardware.',
    };
  }
  if (mem >= 8 && cores >= 6 && support?.f16) {
    return {
      tier: 'full',
      reason: 'Desktop/laptop with 8 GB+ memory and f16 GPU support.',
    };
  }
  if (mem >= 4 || cores >= 4) {
    return {
      tier: 'balanced',
      reason: 'Balanced speed and cooking quality for this device.',
    };
  }
  return {
    tier: 'lite',
    reason: 'Lightest footprint for responsive answers on lower-memory devices.',
  };
}

export function defaultTier() {
  return isPhoneDevice() || isNativeApp() ? 'lite' : 'balanced';
}

let webllmModulePromise = null;
function loadWebllm() {
  if (!webllmModulePromise) webllmModulePromise = import('@mlc-ai/web-llm');
  return webllmModulePromise;
}

// Cache backend. OPFS (Origin Private File System) handles large files better
// than the Cache API or IndexedDB, which hit quota/transaction limits on big
// model downloads. Used on both web and Android.
function cacheBackend() {
  return 'opfs';
}
function cacheAccessMode() {
  return 'async';
}

const READY_KEY_PREFIX = 'tomo:model-ready:';

function readReadyMarker(modelId) {
  try {
    return window.localStorage.getItem(`${READY_KEY_PREFIX}${modelId}`) === '1';
  } catch {
    return false;
  }
}

function writeReadyMarker(modelId, ready) {
  try {
    const key = `${READY_KEY_PREFIX}${modelId}`;
    if (ready) window.localStorage.setItem(key, '1');
    else window.localStorage.removeItem(key);
  } catch {
    // Ignore storage failures.
  }
}

function clearAllReadyMarkers() {
  try {
    for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(READY_KEY_PREFIX)) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore storage failures.
  }
}

// Candidate ids to try for a given model, in order.
export function idsForModel(model) {
  return [model?.id, model?.altId, model?.fallbackId].filter(
    (id, index, list) => id && list.indexOf(id) === index
  );
}
const candidateIds = idsForModel;

// Progress shares for a native download: network 0..85%, copying the saved
// files into OPFS 85..98%, loading the model 98..100%. The percentages add up
// so the bar never sits at 99% while saving.
const NATIVE_NETWORK_END = 0.85;
const NATIVE_SAVE_END = 0.98;
const IDLE_STATE = {
  phase: 'idle',
  modelId: null,
  tier: null,
  progress: 0,
  text: '',
  error: '',
};
function supersededError() {
  const error = new Error('Superseded');
  error.code = 'superseded';
  return error;
}

// True when the WebLLM cache already holds complete files for any candidate.
async function cacheHasModel(ids) {
  try {
    const webllm = await loadWebllm();
    const appConfig = {
      ...webllm.prebuiltAppConfig,
      cacheBackend: cacheBackend(),
      opfsAccessMode: cacheAccessMode(),
    };
    const results = await Promise.all(
      ids.map((id) => webllm.hasModelInCache(id, appConfig).catch(() => false))
    );
    return results.some(Boolean);
  } catch {
    return false;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function nativeModelSpec(webllm, id) {
  const list = webllm?.prebuiltAppConfig?.model_list || [];
  const record = list.find((item) => item.model_id === id);
  if (!record?.model || !record?.model_lib) return null;
  return {
    modelId: id,
    modelUrl: cleanModelUrl(record.model),
    modelLibUrl: record.model_lib,
    modelManifest: record.model_manifest || '',
  };
}

// Copies a bundle downloaded by the Android foreground service into the
// WebLLM OPFS cache, then removes the native copy.
async function importNativeBundle(model, id, options = {}) {
  const { isStale, report = true } = options;
  const bundle = await getNativeModelBundle(id);
  if (!bundle?.complete || !Array.isArray(bundle.files) || bundle.files.length === 0) {
    return false;
  }
  if (isStale?.()) throw supersededError();
  const tier = model?.tier || null;
  const epoch = cacheEpoch;
  const stale = () => isStale?.() || epoch !== cacheEpoch;
  const update = (patch) => {
    if (!report || stale()) return;
    setDownloadState({ ...patch, modelId: id, tier, error: '' });
  };
  update({
    phase: 'downloading',
    progress: NATIVE_NETWORK_END,
    text: 'Saving model files… 0%',
  });
  try {
    let lastUpdate = 0;
    await importModelBundleToOpfs({
      files: bundle.files,
      readChunk: (args) => readNativeModelChunk({ modelId: id, ...args }),
      shouldAbort: stale,
      onProgress: ({ doneBytes, totalBytes }) => {
        if (stale()) return;
        const ratio = totalBytes > 0 ? Math.min(1, Math.max(0, doneBytes / totalBytes)) : 0;
        const now = Date.now();
        if (now - lastUpdate < 150 && ratio < 1) return;
        lastUpdate = now;
        update({
          phase: 'downloading',
          progress: NATIVE_NETWORK_END + ratio * (NATIVE_SAVE_END - NATIVE_NETWORK_END),
          text: `Saving model files… ${Math.round(ratio * 100)}%`,
        });
      },
    });
    if (stale()) throw supersededError();
    await discardNativeModelBundle(id);
    if (epoch !== cacheEpoch) throw supersededError();
    writeReadyMarker(id, true);
    if (report && !isStale?.()) {
      setDownloadState({ ...IDLE_STATE, tier });
    }
    return true;
  } catch (error) {
    if (!stale() && report) {
      setDownloadState({
        phase: 'error',
        modelId: id,
        tier,
        progress: 0,
        text: '',
        error: String(error?.message || error || 'Could not save the model files.'),
      });
    }
    throw error;
  }
}

// Follows the Android foreground-service download until it finishes, then
// imports the files into OPFS. The network work stays in Java.
async function runNativeDownload(model, id, webllm, hooks) {
  const spec = nativeModelSpec(webllm, id);
  if (!spec) throw new Error('This model is not in the app model list.');
  const checkStop = () => {
    const reason = hooks.stopReason?.();
    if (!reason) return;
    cancelNativeModelDownload();
    if (reason === 'stalled') {
      const error = new Error(
        'The Tomo Model download stopped. Check your connection and try again.'
      );
      error.code = 'stalled';
      throw error;
    }
    const error = new Error('Download cancelled');
    error.code = 'cancelled';
    throw error;
  };
  const existing = await getNativeModelBundle(id);
  if (existing?.complete && Array.isArray(existing.files) && existing.files.length > 0) {
    const imported = await importNativeBundle(model, id, {
      isStale: () => Boolean(hooks.stopReason?.()),
      report: true,
    });
    if (imported) return { imported: true };
  }
  const status = await getNativeModelDownloadStatus();
  if (!(status.phase === 'downloading' && status.modelId === id)) {
    hooks.onState({ progress: 0, text: 'Starting download…' });
    await startNativeModelDownload({ ...spec, label: model?.label });
  }
  const startedAt = Date.now();
  for (;;) {
    checkStop();
    const next = await getNativeModelDownloadStatus();
    // The service writes its first status a moment after start. Ignore an
    // empty or older status for a short time instead of calling it a failure.
    if (
      Date.now() - startedAt < NATIVE_START_GRACE_MS &&
      (next.phase === 'idle' || next.modelId !== id)
    ) {
      hooks.armTimer?.();
      await sleep(300);
      continue;
    }
    if (next.phase === 'downloading' && next.modelId === id) {
      const total = Number(next.totalBytes) || 0;
      const done = Number(next.doneBytes) || 0;
      const ratio = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
      const rawText = String(next.text || '').trim();
      const text = rawText && !/^\d+%$/.test(rawText)
        ? rawText
        : 'Downloading model files…';
      hooks.onState({
        progress: ratio * NATIVE_NETWORK_END,
        text,
      });
      hooks.armTimer?.();
      await sleep(500);
      continue;
    }
    if (next.phase === 'complete' && next.modelId === id) break;
    if (next.phase === 'cancelled') {
      const error = new Error('Download cancelled');
      error.code = 'cancelled';
      throw error;
    }
    const error = new Error(
      next.error || 'Download failed. Check your connection and try again.'
    );
    error.code = 'stalled';
    throw error;
  }
  checkStop();
  const imported = await importNativeBundle(model, id, {
    isStale: () => Boolean(hooks.stopReason?.()),
    report: true,
  });
  if (!imported) {
    const error = new Error('The model files are missing. Try the download again.');
    error.code = 'stalled';
    throw error;
  }
  return { imported: true };
}

// Checks both our completion marker and the browser cache that WebLLM uses.
// Requiring the completion marker prevents a partial/aborted download (where
// only the config JSON was cached at 0%) from showing up as "Downloaded".
export async function modelCached(model, options = {}) {
  if (!model?.id) return false;
  if (model.backend === 'llama.cpp') {
    return hasNativeLlmModel(model.id);
  }
  const ids = candidateIds(model);
  const { isStale } = options;
  if (isNativeModelDownload()) {
    // A native download may have finished while WebView was in the background.
    for (const id of ids) {
      if (isStale?.()) return false;
      try {
        if (readReadyMarker(id)) {
          // Trust the completion marker; verify the cache only when possible.
          try {
            if (verifiedCached.has(id) || (await cacheHasModel([id]))) {
              verifiedCached.add(id);
            }
          } catch {
            // Cache check failed; trust the marker anyway.
          }
          return true;
        }
        const bundle = await getNativeModelBundle(id);
        if (bundle?.complete && Array.isArray(bundle.files) && bundle.files.length > 0) {
          await importNativeBundle(model, id, { isStale, report: true });
          if (readReadyMarker(id) && (await cacheHasModel([id]))) return true;
        }
      } catch {
        // Leave the bundle for the download screen to retry.
      }
    }
    return false;
  }
  const readyIds = ids.filter((id) => readReadyMarker(id));
  if (readyIds.length === 0) return false;
  if (readyIds.some((id) => verifiedCached.has(id))) return true;
  try {
    const webllm = await loadWebllm();
    const appConfig = { ...webllm.prebuiltAppConfig, cacheBackend: cacheBackend(), opfsAccessMode: cacheAccessMode() };
    const results = await Promise.all(
      ids.map((id) => webllm.hasModelInCache(id, appConfig).catch(() => false))
    );
    results.forEach((ok, index) => {
      if (ok) verifiedCached.add(ids[index]);
    });
    if (results.some(Boolean)) return true;
    writeReadyMarker(model.id, false);
    return false;
  } catch {
    // Fall back to the completion marker if the cache check itself fails.
    return readyIds.length > 0;
  }
}

let engine = null;
let engineId = null;
// Model ids already checked against the OPFS cache this session, so each
// follow-up message does not re-read tensor-cache.json before generating.
const verifiedCached = new Set();
let loading = null;
// Candidate ids and size tier of the model currently loading, so a request for
// a different size (Lite vs Full) replaces the old load instead of reusing its
// promise. Tier is tracked separately because Full falls back to the Lite
// model id, so id lists alone overlap between sizes.
let loadingKey = null;
let loadingTier = null;
let activeDownload = false;
let loadToken = 0;
// Bumped on delete so an older background import cannot write a ready marker
// after the cache was cleared.
let cacheEpoch = 0;
let progressHandler = null;
let cancelRequested = false;
// The MLCEngine being loaded or downloaded. Kept so cancel, delete or a
// timeout can call unload() and abort its in-flight fetch/download.
let pendingEngine = null;
// Resolves the wait inside a load when cancel or delete runs.
let pendingInterrupt = null;
// Promise of an abandoned load. New loads and deletes wait for it to settle,
// so old WebLLM writes cannot land in the cache during the next operation.
let pendingSettle = null;
const listeners = new Set();
const LOAD_FROM_CACHE_TIMEOUT_MS = 90_000;
// WebLLM reports progress per completed shard, and a slow link can take many
// minutes for one large shard. This is only a safety net for a dead download.
const DOWNLOAD_STALL_TIMEOUT_MS = 15 * 60_000;
const SETTLE_WAIT_MS = 15_000;
const NATIVE_START_GRACE_MS = 15_000;
const DELETE_TIMEOUT_MS = 15_000;
const FIRST_TOKEN_TIMEOUT_MS = 120_000;
const NEXT_TOKEN_TIMEOUT_MS = 60_000;

let downloadState = { ...IDLE_STATE };

function setDownloadState(patch) {
  downloadState = { ...downloadState, ...patch };
  listeners.forEach((fn) => fn(downloadState));
}

export function getDownloadState() {
  return downloadState;
}

export function subscribeModelState(listener) {
  listeners.add(listener);
  listener(downloadState);
  return () => listeners.delete(listener);
}

export function onModelProgress(handler) {
  progressHandler = handler;
}

// Stops a download in progress. The button reacts at once, and the in-flight
// WebLLM init throws from its progress callback or is discarded when it
// resolves. Partial cache files are ignored until a complete download writes
// the ready marker.
export function cancelDownload() {
  if (!loading) return;
  const previous = loading;
  cancelRequested = true;
  // Drop the in-flight load at once and abort WebLLM so it stops fetching and
  // writing model files. The next load or delete waits for it to settle.
  loadToken += 1;
  loading = null;
  loadingKey = null;
  loadingTier = null;
  activeDownload = false;
  abortActiveEngine();
  if (isNativeModelDownload()) cancelNativeModelDownload();
  if (isNativeLlmAvailable()) cancelNativeLlmDownload();
  pendingSettle = Promise.resolve(previous).catch(() => {});
  dismissDownloadProgress();
  setDownloadState({ ...IDLE_STATE });
}

// Cancels an in-flight load or download for a different model (for example
// when the cook switches from Lite to Full in the settings). A download for
// the requested model keeps running.
export function cancelStaleDownload(model) {
  if (!loading) return;
  if (loadingTier === (model?.tier || null)) return;
  cancelDownload();
}

// Aborts the engine instance that is still loading or downloading. WebLLM
// stops its fetch requests and cache writes on unload().
function abortActiveEngine() {
  const instance = pendingEngine;
  const interrupt = pendingInterrupt;
  pendingEngine = null;
  pendingInterrupt = null;
  if (instance) {
    try {
      instance.unload?.();
    } catch {
      // The engine may already be closed.
    }
  }
  interrupt?.();
}

// Waits for an abandoned load to settle before a new load or delete touches
// the cache. The wait is bounded so a dead promise cannot block the UI.
async function waitForAbandonedLoad() {
  const settle = pendingSettle;
  if (!settle) return;
  pendingSettle = null;
  try {
    await Promise.race([
      settle,
      new Promise((resolve) => setTimeout(resolve, SETTLE_WAIT_MS)),
    ]);
  } catch {
    // Ignore; the old load is already abandoned.
  }
}

function withTimeout(promise, ms) {
  if (!ms) return promise;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error('The Tomo Model took too long to load.');
      err.code = 'timeout';
      reject(err);
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

// Removes the whole WebLLM OPFS scope so no leftover files stay on disk after
// delete (WebLLM's per-model delete leaves tensor-cache.json behind).
async function clearWebllmOpfs() {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return;
    const root = await navigator.storage.getDirectory();
    const store = await root.getDirectoryHandle('tvmjs-opfs-store', { create: false });
    await store.removeEntry('webllm', { recursive: true });
  } catch {
    // Nothing to clear.
  }
}

// Loads (and on first use, downloads) the model. Reports progress 0..1.
// Tries the primary id first, then the q4f32 build, then the smaller model,
// so a shader incompatibility on one build can still succeed on another.
// On Android the network download runs in TomoDownloadService; JS imports
// the saved files into OPFS and then loads the model from cache.
export function ensureEngine(model) {
  if (model?.backend === 'llama.cpp') {
    const wantedTier = model.tier || null;
    if (engine && engine.backend === 'llama.cpp' && engineId === model.id) {
      return Promise.resolve(engine);
    }
    if (loading && loadingKey === model.id) return loading;
    const token = ++loadToken;
    loadingKey = model.id;
    loadingTier = wantedTier;
    cancelRequested = false;
    activeDownload = false;
    const job = (async () => {
      try {
        const already = await hasNativeLlmModel(model.id);
        if (!already) {
          activeDownload = true;
          setDownloadState({
            phase: 'downloading',
            modelId: model.id,
            tier: wantedTier,
            progress: 0,
            text: `Downloading ${model.label} (${model.sizeText})…`,
            error: '',
          });
          await downloadNativeLlmModel({
            modelId: model.id,
            url: model.url,
            onProgress: (ev) => {
              if (token !== loadToken) return;
              const p = Math.min(0.92, Math.max(0, (ev?.progress || 0) * 0.92));
              setDownloadState({
                phase: 'downloading',
                modelId: model.id,
                tier: wantedTier,
                progress: p,
                text: `Downloading ${model.label}… ${Math.round(p * 100)}%`,
                error: '',
              });
            },
          });
          activeDownload = false;
        }
        if (token !== loadToken) {
          const err = new Error('superseded');
          err.code = 'superseded';
          throw err;
        }
        setDownloadState({
          phase: 'loading',
          modelId: model.id,
          tier: wantedTier,
          progress: 0.96,
          text: `Loading ${model.label} into memory…`,
          error: '',
        });
        await loadNativeLlmModel(model.id);
        if (token !== loadToken) {
          const err = new Error('superseded');
          err.code = 'superseded';
          throw err;
        }
        engine = { backend: 'llama.cpp', id: model.id };
        engineId = model.id;
        setDownloadState({
          phase: 'ready',
          modelId: model.id,
          tier: wantedTier,
          progress: 1,
          text: `${model.label} ready`,
          error: '',
        });
        return engine;
      } catch (error) {
        activeDownload = false;
        if (token === loadToken && !cancelRequested) {
          setDownloadState({
            phase: 'error',
            modelId: model.id,
            tier: wantedTier,
            progress: 0,
            text: '',
            error: String(error?.message || error || 'Could not load model'),
          });
        }
        throw error;
      } finally {
        if (token === loadToken) {
          loading = null;
          loadingKey = null;
          loadingTier = null;
          activeDownload = false;
        }
      }
    })();
    loading = job;
    return job;
  }
  const ids = candidateIds(model);
  const key = ids.join('|');
  const wantedTier = model?.tier || null;
  if (engine && ids.includes(engineId)) return Promise.resolve(engine);
  if (loading) {
    if (loadingKey === key || loadingTier === wantedTier) return loading;
    // Switching Lite/Full while a load or download is running: stop the old
    // one and wait for it to settle before starting the new model.
    const previous = loading;
    loadToken += 1;
    loading = null;
    loadingKey = null;
    loadingTier = null;
    cancelRequested = false;
    activeDownload = false;
    abortActiveEngine();
    if (isNativeModelDownload()) cancelNativeModelDownload();
  if (isNativeLlmAvailable()) cancelNativeLlmDownload();
    dismissDownloadProgress();
    pendingSettle = Promise.resolve(previous).catch(() => {});
  }
  if (engine) {
    // Free the old model's GPU memory before loading the other size.
    try {
      engine.unload?.();
    } catch {
      // Already unloaded.
    }
    engine = null;
    engineId = null;
  }

  cancelRequested = false;
  const myToken = ++loadToken;
  const promise = (async () => {
    let lastError = null;
    let lastNotifyProgress = -5;
    const native = isNativeModelDownload();
    // A ready marker means the weights are already on disk, so this is a
    // cache load, not a download. Keep the two states separate so a slow or
    // stuck load does not show as a download or block delete.
    await waitForAbandonedLoad();
    const anyCached =
      ids.some((id) => readReadyMarker(id)) || (await cacheHasModel(ids));
    if (isNativeApp() && typeof navigator !== 'undefined' && navigator.storage?.persist) {
      try {
        await navigator.storage.persist();
      } catch {
        // Ignore; persist is best-effort.
      }
    }
    if (!anyCached && !native) {
      // Ask for notification permission so the Android download progress bar
      // can show in the notification shade. Best-effort; download continues
      // even if the user declines.
      await withTimeout(
        requestDownloadNotificationPermission(),
        DELETE_TIMEOUT_MS
      ).catch(() => false);
    }
    for (let i = 0; i < ids.length; i += 1) {
      if (cancelRequested || myToken !== loadToken) break;
      const id = ids[i];
      let cachedForId = anyCached;
      if (native) {
        cachedForId = false;
        // Make sure a bundle finished in the background is imported and that
        // the ready marker is set before deciding whether to download again.
        try {
          await modelCached(model, {
            isStale: () => cancelRequested || myToken !== loadToken,
          });
        } catch {
          // Ignore; fall through to the checks below.
        }
        if (cancelRequested || myToken !== loadToken) break;
        try {
          if (readReadyMarker(id)) {
            // Trust the completion marker; only verify the cache when possible.
            cachedForId = true;
            try {
              if (!(verifiedCached.has(id) || (await cacheHasModel([id])))) {
                // Cache check failed; keep trusting the marker but try to import
                // from a native bundle if one is still present.
                const bundle = await getNativeModelBundle(id);
                if (bundle?.complete && Array.isArray(bundle.files) && bundle.files.length > 0) {
                  await importNativeBundle(model, id, {
                    isStale: () => cancelRequested || myToken !== loadToken,
                  });
                }
              } else {
                verifiedCached.add(id);
              }
            } catch {
              // Keep the marker-based decision; do not trigger a re-download.
            }
          } else {
            const bundle = await getNativeModelBundle(id);
            if (bundle?.complete && Array.isArray(bundle.files) && bundle.files.length > 0) {
              await importNativeBundle(model, id, {
                isStale: () => cancelRequested || myToken !== loadToken,
              });
              if (readReadyMarker(id)) cachedForId = true;
            }
          }
        } catch {
          cachedForId = false;
        }
        if (cancelRequested || myToken !== loadToken) break;
      }
      let nativeImported = false;
      engineId = id;
      activeDownload = !cachedForId;
      setDownloadState({
        phase: cachedForId ? 'loading' : 'downloading',
        modelId: id,
        tier: model?.tier || null,
        progress: 0,
        text: cachedForId ? 'Loading model…' : 'Starting download…',
        error: '',
      });
      let abandoned = false;
      let timedOut = false;
      let loadTimer = null;
      let instance = null;
      let releaseTimeout = null;
      const timeoutPromise = new Promise((resolve) => {
        releaseTimeout = resolve;
      });
      pendingInterrupt = () => {
        abandoned = true;
        releaseTimeout?.();
      };
      const disarmTimer = () => {
        if (loadTimer) clearTimeout(loadTimer);
        loadTimer = null;
      };
      const armTimer = () => {
        disarmTimer();
        const ms = cachedForId
          ? LOAD_FROM_CACHE_TIMEOUT_MS
          : DOWNLOAD_STALL_TIMEOUT_MS;
        loadTimer = setTimeout(() => {
          timedOut = true;
          abandoned = true;
          try {
            instance?.unload?.();
          } catch {
            // The engine may already be closed.
          }
          releaseTimeout?.();
        }, ms);
      };
      const stopInstance = () => {
        try {
          instance?.unload?.();
        } catch {
          // The engine may already be closed.
        }
      };
      armTimer();
      try {
        const webllm = await loadWebllm();
        if (cancelRequested || myToken !== loadToken) {
          disarmTimer();
          break;
        }
        if (native && !cachedForId) {
          await withTimeout(
            requestDownloadNotificationPermission(),
            DELETE_TIMEOUT_MS
          ).catch(() => false);
          if (cancelRequested || myToken !== loadToken) {
            disarmTimer();
            break;
          }
          const result = await runNativeDownload(model, id, webllm, {
            onState: (patch) => {
              setDownloadState({
                phase: 'downloading',
                modelId: id,
                tier: model?.tier || null,
                progress: patch.progress ?? 0,
                text: patch.text || '',
                error: '',
              });
              progressHandler?.({
                progress: patch.progress ?? 0,
                text: patch.text || '',
              });
            },
            armTimer,
            stopReason: () => {
              if (cancelRequested || myToken !== loadToken) return 'cancelled';
              if (abandoned || timedOut) return 'stalled';
              return '';
            },
          });
          nativeImported = Boolean(result?.imported);
          cachedForId = true;
          activeDownload = false;
          if (nativeImported) {
            setDownloadState({
              phase: 'downloading',
              modelId: id,
              tier: model?.tier || null,
              progress: NATIVE_SAVE_END,
              text: 'Finishing model…',
              error: '',
            });
          }
        }
        const presentationDownload = !cachedForId || (native && nativeImported);
        const appConfig = { ...webllm.prebuiltAppConfig, cacheBackend: cacheBackend(), opfsAccessMode: cacheAccessMode() };
        // Create the engine here (not through CreateMLCEngine) so cancel,
        // delete or a timeout can call unload() and abort its fetch.
        const engineConfig = {
          appConfig,
          initProgressCallback: (report) => {
            if (cancelRequested || abandoned || myToken !== loadToken) {
              stopInstance();
              const err = new Error('Download cancelled');
              err.code = 'abandoned';
              throw err;
            }
            armTimer();
            const rawProgress = typeof report.progress === 'number' ? report.progress : 0;
            const clamped = Math.min(1, Math.max(0, rawProgress));
            // After the native import the bar stays in the last slice while
            // the model loads from disk, so it never drops back to 0%.
            const base = native && nativeImported ? NATIVE_SAVE_END : 0;
            const progress = presentationDownload ? base + clamped * (1 - base) : rawProgress;
            const text = native && nativeImported ? 'Finishing model…' : report.text || '';
            setDownloadState({
              phase: presentationDownload ? 'downloading' : 'loading',
              modelId: id,
              tier: model?.tier || null,
              progress,
              text,
              error: '',
            });
            progressHandler?.({ progress, text });
            if (!native && !cachedForId) {
              const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
              if (pct - lastNotifyProgress >= 5 || pct === 0 || pct === 100) {
                lastNotifyProgress = pct;
                showDownloadProgress(
                  `${model?.label || 'Tomo Model'} downloading`,
                  pct,
                  pct === 0
                );
              }
            }
          },
        };
        // Generation runs in a Web Worker so the phone UI stays responsive.
        // If a worker cannot start, fall back to the main thread.
        try {
          if (typeof Worker === 'undefined') throw new Error('no worker');
          instance = new webllm.WebWorkerMLCEngine(
            new Worker(new URL('./llm.worker.js', import.meta.url), { type: 'module' }),
            engineConfig
          );
        } catch {
          instance = new webllm.MLCEngine(engineConfig);
        }
        pendingEngine = instance;
        // reload() swallows an AbortError from unload() and resolves, so the
        // flags above tell us whether the load was cut short. The race makes
        // sure a slow abort cannot leave the timer waiting forever.
        const reloadPromise = instance.reload(id);
        reloadPromise.catch(() => {});
        await Promise.race([reloadPromise, timeoutPromise]);
        disarmTimer();
        if (pendingEngine === instance) pendingEngine = null;
        pendingInterrupt = null;
        if (timedOut) {
          const err = new Error(
            cachedForId
              ? 'The Tomo Model took too long to load.'
              : 'The Tomo Model download stopped. Check your connection and try again.'
          );
          err.code = cachedForId ? 'timeout' : 'stalled';
          throw err;
        }
        if (abandoned || cancelRequested || myToken !== loadToken) {
          stopInstance();
          break;
        }
        engine = instance;
        activeDownload = false;
        writeReadyMarker(id, true);
        verifiedCached.add(id);
        if (native ? nativeImported : !cachedForId) {
          showDownloadComplete(
            `${model?.label || 'Tomo Model'} ready`,
            'Offline answers are now available.'
          );
        }
        setDownloadState({
          phase: 'ready',
          modelId: id,
          tier: model?.tier || null,
          progress: 1,
          text: 'Ready on this device.',
          error: '',
        });
        return instance;
      } catch (error) {
        abandoned = true;
        disarmTimer();
        stopInstance();
        if (pendingEngine === instance) pendingEngine = null;
        pendingInterrupt = null;
        lastError = error;
        activeDownload = false;
        if (cancelRequested || myToken !== loadToken) break;
        if (native && error?.code === 'cancelled') break;
        console.error('ensureEngine failed for', id, error);
        engine = null;
        engineId = null;
        // A stalled or slow download needs a retry from the cook, not a
        // silent loop over every model id.
        if (error?.code === 'stalled' || error?.code === 'timeout') break;
      }
    }

    activeDownload = false;
    if (myToken !== loadToken) {
      // A newer load or a delete replaced this one. Drop it silently.
      const stale = new Error('Superseded');
      stale.code = 'superseded';
      throw stale;
    }
    engine = null;
    engineId = null;
    if (cancelRequested) {
      cancelRequested = false;
      dismissDownloadProgress();
      setDownloadState({
        phase: 'idle',
        modelId: null,
        tier: model?.tier || null,
        progress: 0,
        text: '',
        error: '',
      });
      const cancelled = new Error('Download cancelled');
      cancelled.code = 'cancelled';
      throw cancelled;
    }
    dismissDownloadProgress();
    const message = String(lastError?.message || lastError || 'Download failed.');
    setDownloadState({
      phase: 'error',
      modelId: model?.id ?? null,
      tier: model?.tier || null,
      progress: 0,
      text: '',
      error: message,
    });
    throw lastError;
  })();
  loading = promise;
  loadingKey = key;
  loadingTier = wantedTier;

  return promise.then(
    (value) => {
      if (loading === promise) {
        loading = null;
        loadingKey = null;
        loadingTier = null;
      }
      return value;
    },
    (error) => {
      if (loading === promise) {
        loading = null;
        loadingKey = null;
        loadingTier = null;
      }
      throw error;
    }
  );
}

// Frees GPU memory for a loaded engine. A download in progress keeps going;
// it finishes so the cook does not lose progress.
export function unloadEngine() {
  if (loading) return;
  if (isNativeLlmAvailable()) unloadNativeLlm();
  abortActiveEngine();
  try {
    engine?.unload?.();
  } catch {
    // Already unloaded.
  }
  engine = null;
  engineId = null;
}

// Removes the downloaded model files from this browser. Refuses only while a
// real download is in progress; a stuck cache load is invalidated instead.
export async function deleteLocalModel() {
  // Refuse only while weights are actually being downloaded.
  if (activeDownload) return false;
  // A cached-model load may still be running. Abort it so delete is never
  // blocked by a stuck WebGPU load, and wait for it to settle so it cannot
  // write files after the cache is cleared.
  const previous = loading;
  cacheEpoch += 1;
  abortActiveEngine();
  loadToken += 1;
  loading = null;
  loadingKey = null;
  loadingTier = null;
  cancelRequested = false;
  activeDownload = false;
  if (previous) pendingSettle = Promise.resolve(previous).catch(() => {});
  if (isNativeLlmAvailable()) {
    await deleteNativeLlmModel('');
  }
  try {
    engine?.unload?.();
  } catch {
    // Already unloaded.
  }
  engine = null;
  engineId = null;
  verifiedCached.clear();
  clearAllReadyMarkers();
  if (isNativeModelDownload()) {
    await cancelNativeModelDownload();
    for (const m of [LITE_MODEL, FULL_MODEL]) {
      for (const id of candidateIds(m)) {
        await discardNativeModelBundle(id);
      }
    }
  }
  setDownloadState({
    phase: 'idle',
    modelId: null,
    tier: null,
    progress: 0,
    text: '',
    error: '',
  });
  try {
    await waitForAbandonedLoad();
    const webllm = await loadWebllm();
    const appConfig = { ...webllm.prebuiltAppConfig, cacheBackend: cacheBackend(), opfsAccessMode: cacheAccessMode() };
    for (const m of [LITE_MODEL, FULL_MODEL]) {
      for (const id of candidateIds(m)) {
        try {
          await withTimeout(
            webllm.deleteModelAllInfoInCache(id, appConfig).catch(() => {}),
            DELETE_TIMEOUT_MS
          );
        } catch {
          // Ignore per-model deletion failures and timeouts.
        }
      }
    }
    await withTimeout(clearWebllmOpfs(), DELETE_TIMEOUT_MS).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

// Streams an answer from the loaded on-device model. Callers pass `messages`
// (multi-turn chat) so WebLLM can reuse its KV cache between turns.
export async function generateLocal({ model, messages, system, user, onToken, signal }) {
  if (model?.backend === 'llama.cpp') {
    await ensureEngine(model);
    if (signal?.aborted) return;
    const chatMessages =
      Array.isArray(messages) && messages.length > 0
        ? messages
        : [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ];
    await generateNativeLlm({
      modelId: model.id,
      messages: chatMessages,
      temperature: 0.8,
      topP: 0.95,
      maxTokens: 900,
      onToken,
      signal,
    });
    return;
  }
  let llm;
  try {
    llm = await ensureEngine(model);
  } catch (error) {
    // A previous load may have been superseded or cancelled. Retry once now
    // that the stale promise has been cleared, so a chat does not silently
    // fail with a generic "could not answer" note.
    if (error?.code === 'superseded' || error?.code === 'cancelled' || /superseded|cancelled/i.test(String(error?.message || ''))) {
      console.warn('generateLocal: retrying after', error?.code || error?.message);
      llm = await ensureEngine(model);
    } else {
      throw error;
    }
  }
  if (signal?.aborted) return;
  const stop = () => {
    try {
      llm.interruptGenerate?.();
    } catch {
      // Ignore.
    }
  };
  signal?.addEventListener('abort', stop, { once: true });
  const chatMessages =
    Array.isArray(messages) && messages.length > 0
      ? messages
      : [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ];
  let watchdog = null;
  let failStream = null;
  const streamFailed = new Promise((_, reject) => {
    failStream = reject;
  });
  // The watchdog can fire just after the loop settles; keep that harmless.
  streamFailed.catch(() => {});
  const armWatchdog = (ms) => {
    if (watchdog) clearTimeout(watchdog);
    watchdog = setTimeout(() => {
      const err = new Error('The Tomo Model stopped responding.');
      err.code = 'timeout';
      failStream?.(err);
    }, ms);
  };
  const onStreamAbort = () => {
    const err = new Error('Stopped');
    err.code = 'aborted';
    failStream?.(err);
  };
  if (signal) {
    if (signal.aborted) onStreamAbort();
    else signal.addEventListener('abort', onStreamAbort, { once: true });
  }
  try {
    const chunks = await llm.chat.completions.create({
      messages: chatMessages,
      stream: true,
      temperature: 0.8,
      top_p: 0.95,
      frequency_penalty: 0.25,
      presence_penalty: 0.2,
      // Enough room for the 150-word answer plus the hidden LEARN recipe
      // line, with a lower cap than before to stop runaway replies sooner.
      max_tokens: 900,
    });
    const iterator = chunks[Symbol.asyncIterator]();
    let first = true;
    for (;;) {
      if (signal?.aborted) {
        stop();
        break;
      }
      let result;
      try {
        armWatchdog(first ? FIRST_TOKEN_TIMEOUT_MS : NEXT_TOKEN_TIMEOUT_MS);
        result = await Promise.race([iterator.next(), streamFailed]);
      } catch (error) {
        stop();
        throw error;
      }
      first = false;
      if (result.done) break;
      const token = result.value.choices?.[0]?.delta?.content;
      if (token) onToken(token);
    }
  } finally {
    if (watchdog) clearTimeout(watchdog);
    signal?.removeEventListener('abort', onStreamAbort);
    signal?.removeEventListener('abort', stop);
  }
}
