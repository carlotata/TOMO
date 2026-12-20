// Optional on-device language model through WebLLM (WebGPU).
// The library and the model weights load only when the cook turns this on.
// Two tiers keep the download honest: Lite is fast and about 380 MB, Full is
// smarter and needs about 1.6 GB of memory. Nothing runs without WebGPU.

import { isPhoneDevice, isNativeApp } from './platform.js';
import {
  showDownloadProgress,
  showDownloadComplete,
  dismissDownloadProgress,
  requestDownloadNotificationPermission,
} from './nativeDownloadNotify.js';

export const LITE_MODEL = {
  id: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
  altId: 'SmolLM2-360M-Instruct-q4f32_1-MLC',
  fallbackId: 'SmolLM2-360M-Instruct-q4f32_1-MLC',
  tier: 'lite',
  label: 'Tomo Model · Lite',
  sizeText: 'about 380 MB',
};

export const FULL_MODEL = {
  id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
  altId: 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC',
  fallbackId: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
  tier: 'full',
  label: 'Tomo Model · Full',
  sizeText: 'about 1.6 GB',
};

// Kept for older imports.
export const PHONE_MODEL = LITE_MODEL;
export const DESKTOP_MODEL = FULL_MODEL;

export const MODEL_TIERS = [
  {
    id: 'lite',
    label: 'Lite',
    sizeText: LITE_MODEL.sizeText,
    description:
      'About 380 MB. Faster answers and lighter on storage. Best for most phones.',
  },
  {
    id: 'full',
    label: 'Full',
    sizeText: FULL_MODEL.sizeText,
    description:
      'About 1.6 GB. Better recipes and longer answers. Needs a strong phone or computer.',
  },
];

let supportPromise = null;

// Resolves to { ok, reason, f16 }. Cached for the session.
export function checkWebGpu() {
  if (!supportPromise) {
    supportPromise = (async () => {
      if (typeof navigator === 'undefined' || !('gpu' in navigator)) {
        return { ok: false, reason: 'no-webgpu', f16: false };
      }
      try {
        const adapter = await navigator.gpu.requestAdapter();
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
// default to Lite; Full is always an explicit choice.
export function pickModel(support, tier = 'lite') {
  const wanted = tier === 'full' ? 'full' : 'lite';
  const base = wanted === 'full' ? FULL_MODEL : LITE_MODEL;
  // q4f16 needs shader-f16. Without it, use the q4f32 build of the same model.
  if (support && support.f16 === false) {
    return { ...base, id: base.altId };
  }
  return base;
}

export function defaultTier() {
  return isPhoneDevice() || isNativeApp() ? 'lite' : 'lite';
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
function candidateIds(model) {
  return [model?.id, model?.altId, model?.fallbackId].filter(
    (id, index, list) => id && list.indexOf(id) === index
  );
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

// Checks both our completion marker and the browser cache that WebLLM uses.
// Requiring the completion marker prevents a partial/aborted download (where
// only the config JSON was cached at 0%) from showing up as "Downloaded".
export async function modelCached(model) {
  if (!model?.id) return false;
  const ids = candidateIds(model);
  const ready = ids.some((id) => readReadyMarker(id));
  if (!ready) return false;
  try {
    const webllm = await loadWebllm();
    const appConfig = { ...webllm.prebuiltAppConfig, cacheBackend: cacheBackend(), opfsAccessMode: cacheAccessMode() };
    const results = await Promise.all(
      ids.map((id) => webllm.hasModelInCache(id, appConfig).catch(() => false))
    );
    if (results.some(Boolean)) return true;
    writeReadyMarker(model.id, false);
    return false;
  } catch {
    // Fall back to the completion marker if the cache check itself fails.
    return ready;
  }
}

let engine = null;
let engineId = null;
let loading = null;
let activeDownload = false;
let loadToken = 0;
let progressHandler = null;
let cancelRequested = false;
const listeners = new Set();
const LOAD_FROM_CACHE_TIMEOUT_MS = 90_000;
const DOWNLOAD_STALL_TIMEOUT_MS = 60_000;
const DELETE_TIMEOUT_MS = 15_000;
const FIRST_TOKEN_TIMEOUT_MS = 120_000;
const NEXT_TOKEN_TIMEOUT_MS = 60_000;

let downloadState = {
  phase: 'idle', // 'idle' | 'loading' | 'downloading' | 'ready' | 'error'
  modelId: null,
  tier: null,
  progress: 0,
  text: '',
  error: '',
};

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
  cancelRequested = true;
  // Drop the in-flight load at once. A stalled WebLLM fetch may never settle,
  // and it must not keep delete blocked or the next chat stuck waiting.
  loadToken += 1;
  loading = null;
  activeDownload = false;
  dismissDownloadProgress();
  setDownloadState({
    phase: 'idle',
    modelId: null,
    tier: null,
    progress: 0,
    text: '',
    error: '',
  });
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
export function ensureEngine(model) {
  if (engine && candidateIds(model).includes(engineId)) return Promise.resolve(engine);
  if (loading) return loading;

  cancelRequested = false;
  const ids = candidateIds(model);
  const myToken = ++loadToken;
  loading = (async () => {
    let lastError = null;
    let lastNotifyProgress = -5;
    // A ready marker means the weights are already on disk, so this is a
    // cache load, not a download. Keep the two states separate so a slow or
    // stuck load does not show as a download or block delete.
    const alreadyCached =
      ids.some((id) => readReadyMarker(id)) || (await cacheHasModel(ids));
    if (isNativeApp() && typeof navigator !== 'undefined' && navigator.storage?.persist) {
      try {
        await navigator.storage.persist();
      } catch {
        // Ignore; persist is best-effort.
      }
    }
    if (!alreadyCached) {
      // Ask for notification permission so the Android download progress bar
      // can show in the notification shade. Best-effort; download continues
      // even if the user declines.
      await requestDownloadNotificationPermission();
    }
    for (let i = 0; i < ids.length; i += 1) {
      if (cancelRequested || myToken !== loadToken) break;
      const id = ids[i];
      engineId = id;
      activeDownload = !alreadyCached;
      setDownloadState({
        phase: alreadyCached ? 'loading' : 'downloading',
        modelId: id,
        tier: model?.tier || null,
        progress: 0,
        text: alreadyCached ? 'Loading model…' : 'Starting download…',
        error: '',
      });
      let abandoned = false;
      let stallTimer = null;
      let rejectStall = null;
      const stallPromise = new Promise((_, reject) => {
        rejectStall = reject;
      });
      const disarmStall = () => {
        if (stallTimer) clearTimeout(stallTimer);
        stallTimer = null;
      };
      const armStall = () => {
        if (alreadyCached) return;
        disarmStall();
        stallTimer = setTimeout(() => {
          abandoned = true;
          const err = new Error('The Tomo Model download stopped. Check your connection and try again.');
          err.code = 'stalled';
          rejectStall(err);
        }, DOWNLOAD_STALL_TIMEOUT_MS);
      };
      armStall();
      try {
        const webllm = await loadWebllm();
        const appConfig = { ...webllm.prebuiltAppConfig, cacheBackend: cacheBackend(), opfsAccessMode: cacheAccessMode() };
        const created = await withTimeout(
          Promise.race([
            webllm.CreateMLCEngine(id, {
              appConfig,
              initProgressCallback: (report) => {
                if (cancelRequested || abandoned || myToken !== loadToken) {
                  throw new Error('Download cancelled');
                }
                armStall();
                const progress = typeof report.progress === 'number' ? report.progress : 0;
                const text = report.text || '';
                setDownloadState({
                  phase: alreadyCached ? 'loading' : 'downloading',
                  modelId: id,
                  tier: model?.tier || null,
                  progress,
                  text,
                  error: '',
                });
                progressHandler?.({ progress, text });
                if (!alreadyCached) {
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
            }),
            stallPromise,
          ]),
          alreadyCached ? LOAD_FROM_CACHE_TIMEOUT_MS : 0
        );
        disarmStall();
        if (cancelRequested || myToken !== loadToken) {
          try {
            await created.unload?.();
          } catch {
            // Ignore unload failures after cancel.
          }
          break;
        }
        engine = created;
        activeDownload = false;
        writeReadyMarker(id, true);
        if (!alreadyCached) {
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
        return created;
      } catch (error) {
        abandoned = true;
        disarmStall();
        lastError = error;
        activeDownload = false;
        if (cancelRequested || myToken !== loadToken) break;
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

  return loading.then(
    (value) => {
      if (myToken === loadToken) loading = null;
      return value;
    },
    (error) => {
      if (myToken === loadToken) loading = null;
      throw error;
    }
  );
}

// Frees GPU memory for a loaded engine. A download in progress keeps going;
// it finishes so the cook does not lose progress.
export function unloadEngine() {
  if (loading) return;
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
  // A cached-model load may still be running. Invalidate it so delete is
  // never blocked by a stuck WebGPU load.
  loadToken += 1;
  loading = null;
  cancelRequested = false;
  activeDownload = false;
  try {
    engine?.unload?.();
  } catch {
    // Already unloaded.
  }
  engine = null;
  engineId = null;
  clearAllReadyMarkers();
  setDownloadState({
    phase: 'idle',
    modelId: null,
    tier: null,
    progress: 0,
    text: '',
    error: '',
  });
  try {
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

async function nextWithTimeout(iterator, ms, signal) {
  let timer;
  let onAbort;
  try {
    return await Promise.race([
      iterator.next(),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error('The Tomo Model stopped responding.');
          err.code = 'timeout';
          reject(err);
        }, ms);
        if (signal) {
          onAbort = () => {
            const err = new Error('Stopped');
            err.code = 'aborted';
            reject(err);
          };
          if (signal.aborted) onAbort();
          else signal.addEventListener('abort', onAbort, { once: true });
        }
      }),
    ]);
  } finally {
    clearTimeout(timer);
    if (onAbort) signal?.removeEventListener('abort', onAbort);
  }
}

// Streams an answer from the loaded on-device model.
export async function generateLocal({ model, system, user, onToken, signal }) {
  const llm = await ensureEngine(model);
  if (signal?.aborted) return;
  const stop = () => {
    try {
      llm.interruptGenerate?.();
    } catch {
      // Ignore.
    }
  };
  signal?.addEventListener('abort', stop, { once: true });
  try {
    const chunks = await llm.chat.completions.create({
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      stream: true,
      temperature: 0.8,
      top_p: 0.95,
      frequency_penalty: 0.25,
      presence_penalty: 0.2,
      // Enough room for the detailed steps plus the hidden LEARN recipe line.
      // 650 tokens often cut the answer off before LEARN, so no recipe card
      // appeared in Offline mode.
      max_tokens: 1200,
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
        result = await nextWithTimeout(
          iterator,
          first ? FIRST_TOKEN_TIMEOUT_MS : NEXT_TOKEN_TIMEOUT_MS,
          signal
        );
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
    signal?.removeEventListener('abort', stop);
  }
}
