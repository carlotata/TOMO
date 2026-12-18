// Optional on-device language model through WebLLM (WebGPU).
// The library and the model weights load only when the cook turns this on.
// Phones get SmolLM2-360M (about 210 MB); larger screens get Qwen2.5-1.5B
// (about 870 MB). Nothing here runs if the browser has no WebGPU.

import { isPhoneDevice } from './platform.js';

export const PHONE_MODEL = {
  id: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
  altId: 'SmolLM2-360M-Instruct-q4f32_1-MLC',
  fallbackId: 'SmolLM2-360M-Instruct-q4f32_1-MLC',
  label: 'Tomo Model · small',
  sizeText: 'about 210 MB',
};

export const DESKTOP_MODEL = {
  id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
  altId: 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC',
  fallbackId: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
  label: 'Tomo Model · large',
  sizeText: 'about 870 MB',
};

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

export function pickModel(support) {
  if (!isPhoneDevice()) {
    // Qwen2.5 q4f16 needs shader-f16. Without it, use the q4f32 build.
    if (support && support.f16 === false) {
      return { ...DESKTOP_MODEL, id: DESKTOP_MODEL.altId };
    }
    return DESKTOP_MODEL;
  }
  // SmolLM2 q4f16 needs shader-f16. Without it, use the q4f32 build.
  if (support && support.f16 === false) return { ...PHONE_MODEL, id: PHONE_MODEL.altId };
  return PHONE_MODEL;
}

function webllmCacheNames() {
  if (typeof caches === 'undefined') return Promise.resolve([]);
  return caches.keys().then((names) => names.filter((name) => name.startsWith('webllm/')));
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

// Checks both our completion marker and the browser cache that WebLLM uses.
// Requiring the completion marker prevents a partial/aborted download (where
// only the config JSON was cached at 0%) from showing up as "Downloaded".
export async function modelCached(model) {
  if (!model?.id) return false;
  const ids = candidateIds(model);
  const ready = ids.some((id) => readReadyMarker(id));
  if (!ready) return false;
  try {
    const names = await webllmCacheNames();
    const modelCaches = names.filter((name) => name === 'webllm/model' || name.startsWith('webllm/model'));
    for (const name of modelCaches) {
      const cache = await caches.open(name);
      const keys = await cache.keys();
      if (ids.some((id) => keys.some((request) => request.url.toLowerCase().includes(String(id).toLowerCase())))) {
        return true;
      }
    }
    writeReadyMarker(model.id, false);
    return false;
  } catch {
    return false;
  }
}

let engine = null;
let engineId = null;
let loading = null;
let progressHandler = null;
const listeners = new Set();

let downloadState = {
  phase: 'idle', // 'idle' | 'downloading' | 'ready' | 'error'
  modelId: null,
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

// Loads (and on first use, downloads) the model. Reports progress 0..1.
// Tries the primary id first, then the q4f32 build, then the smaller model,
// so a shader incompatibility on one build can still succeed on another.
export function ensureEngine(model) {
  if (engine && candidateIds(model).includes(engineId)) return Promise.resolve(engine);
  if (loading) return loading;

  const ids = candidateIds(model);
  loading = (async () => {
    let lastError = null;
    for (let i = 0; i < ids.length; i += 1) {
      const id = ids[i];
      engineId = id;
      setDownloadState({
        phase: 'downloading',
        modelId: id,
        progress: 0,
        text: 'Starting download…',
        error: '',
      });
      try {
        const webllm = await import('@mlc-ai/web-llm');
        const created = await webllm.CreateMLCEngine(id, {
          initProgressCallback: (report) => {
            const progress = typeof report.progress === 'number' ? report.progress : 0;
            const text = report.text || '';
            setDownloadState({
              phase: 'downloading',
              modelId: id,
              progress,
              text,
              error: '',
            });
            progressHandler?.({ progress, text });
          },
        });
        engine = created;
        writeReadyMarker(id, true);
        setDownloadState({
          phase: 'ready',
          modelId: id,
          progress: 1,
          text: 'Ready on this device.',
          error: '',
        });
        return created;
      } catch (error) {
        lastError = error;
        console.error('ensureEngine failed for', id, error);
        engine = null;
        engineId = null;
      }
    }

    engineId = null;
    const message = String(lastError?.message || lastError || 'Download failed.');
    setDownloadState({
      phase: 'error',
      modelId: model?.id ?? null,
      progress: 0,
      text: '',
      error: message,
    });
    throw lastError;
  })();

  return loading.then(
    (value) => {
      loading = null;
      return value;
    },
    (error) => {
      loading = null;
      throw error;
    }
  );
}

export function unloadEngine() {
  try {
    engine?.unload?.();
  } catch {
    // Already unloaded.
  }
  engine = null;
  engineId = null;
  loading = null;
  if (downloadState.phase === 'downloading') {
    setDownloadState({ phase: 'idle', modelId: null, progress: 0, text: '', error: '' });
  }
}

// Removes the downloaded model files from this browser.
export async function deleteLocalModel() {
  unloadEngine();
  clearAllReadyMarkers();
  setDownloadState({ phase: 'idle', modelId: null, progress: 0, text: '', error: '' });
  try {
    const names = await webllmCacheNames();
    for (const name of names) await caches.delete(name);
  } catch {
    // Cache storage unavailable.
  }
}

// Streams an answer from the loaded on-device model.
export async function generateLocal({ model, system, user, onToken, signal }) {
  const llm = await ensureEngine(model);
  const chunks = await llm.chat.completions.create({
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    stream: true,
    temperature: 0.4,
    max_tokens: 200,
  });
  for await (const chunk of chunks) {
    if (signal?.aborted) {
      llm.interruptGenerate?.();
      break;
    }
    const token = chunk.choices?.[0]?.delta?.content;
    if (token) onToken(token);
  }
}
