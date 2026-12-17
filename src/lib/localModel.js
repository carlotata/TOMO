// Optional on-device language model through WebLLM (WebGPU).
// The library and the model weights load only when the cook turns this on.
// Phones get SmolLM2-360M (about 210 MB); larger screens get Qwen2.5-1.5B
// (about 870 MB). Nothing here runs if the browser has no WebGPU.

import { isPhoneDevice } from './platform.js';

export const PHONE_MODEL = {
  id: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
  altId: 'SmolLM2-360M-Instruct-q4f32_1-MLC',
  label: 'Tomo Model · small',
  sizeText: 'about 210 MB',
};

export const DESKTOP_MODEL = {
  id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
  altId: null,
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
        return { ok: true, reason: '', f16: adapter.features.has('shader-f16') };
      } catch {
        return { ok: false, reason: 'error', f16: false };
      }
    })();
  }
  return supportPromise;
}

export function pickModel(support) {
  if (!isPhoneDevice()) return DESKTOP_MODEL;
  // SmolLM2 q4f16 needs shader-f16. Without it, use the q4f32 build.
  if (support && support.f16 === false) return { ...PHONE_MODEL, id: PHONE_MODEL.altId };
  return PHONE_MODEL;
}

function webllmCacheNames() {
  if (typeof caches === 'undefined') return Promise.resolve([]);
  return caches.keys().then((names) => names.filter((name) => name.startsWith('webllm/')));
}

// Checks the browser cache that WebLLM uses for model weights.
export async function modelCached(model) {
  try {
    const names = await webllmCacheNames();
    const modelCaches = names.filter((name) => name === 'webllm/model' || name.startsWith('webllm/model'));
    for (const name of modelCaches) {
      const cache = await caches.open(name);
      const keys = await cache.keys();
      if (keys.some((request) => request.url.toLowerCase().includes(String(model.id).toLowerCase()))) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

let engine = null;
let engineId = null;
let loading = null;
let progressHandler = null;

export function onModelProgress(handler) {
  progressHandler = handler;
}

// Loads (and on first use, downloads) the model. Reports progress 0..1.
export async function ensureEngine(model) {
  if (engine && engineId === model.id) return engine;
  if (loading && engineId === model.id) return loading;
  engineId = model.id;
  loading = import('@mlc-ai/web-llm')
    .then((webllm) =>
      webllm.CreateMLCEngine(model.id, {
        initProgressCallback: (report) => {
          progressHandler?.({
            progress: typeof report.progress === 'number' ? report.progress : 0,
            text: report.text || '',
          });
        },
      })
    )
    .then((created) => {
      engine = created;
      loading = null;
      return created;
    })
    .catch((error) => {
      loading = null;
      engineId = null;
      throw error;
    });
  return loading;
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
}

// Removes the downloaded model files from this browser.
export async function deleteLocalModel() {
  unloadEngine();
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
