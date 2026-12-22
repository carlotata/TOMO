// On-device language model powered by native Android llama.cpp (GGUF).
// Pom runs Qwen2.5-1.5B-Instruct (Q4_K_M, ~1.0 GB) natively on Android 9+
// arm64-v8a CPUs without needing WebGPU.

import { isNativeApp } from './platform.js';
import {
  cancelNativeLlmDownload,
  deleteNativeLlmModel,
  downloadNativeLlmModel,
  generateNativeLlm,
  getNativeLlmStatus,
  hasNativeLlmModel,
  isNativeLlmAvailable,
  loadNativeLlmModel,
  NATIVE_GGUF_MODEL,
  unloadNativeLlm,
} from './nativeLlm.js';

export const TOMO_MODEL = {
  ...NATIVE_GGUF_MODEL,
  backend: 'llama.cpp',
};

let supportPromise = null;

// Checks whether native llama.cpp is available on this device. Cached for the
// session. On web/PWA or older APKs without TomoLlm, returns android-only.
export function checkWebGpu() {
  if (!supportPromise) {
    supportPromise = (async () => {
      if (isNativeLlmAvailable()) {
        const status = await getNativeLlmStatus();
        if (status?.available) {
          return { ok: true, reason: '', f16: true, backend: 'llama.cpp' };
        }
      }
      return {
        ok: false,
        reason: isNativeApp() ? 'apk-update-needed' : 'android-only',
        f16: false,
        backend: 'none',
      };
    })();
  }
  return supportPromise;
}

export function pickModel(support) {
  if (!support?.ok) return null;
  return TOMO_MODEL;
}

export function idsForModel(model) {
  return model?.id ? [model.id] : [];
}

const IDLE_STATE = {
  phase: 'idle',
  modelId: null,
  progress: 0,
  text: '',
  error: '',
};

let downloadState = { ...IDLE_STATE };
const stateListeners = new Set();
const progressListeners = new Set();

function setDownloadState(next) {
  downloadState = { ...downloadState, ...next };
  stateListeners.forEach((fn) => {
    try {
      fn(downloadState);
    } catch {
      // Listener errors should not break model state.
    }
  });
  progressListeners.forEach((fn) => {
    try {
      fn(downloadState);
    } catch {
      // Ignore.
    }
  });
}

export function getDownloadState() {
  return downloadState;
}

export function subscribeModelState(listener) {
  stateListeners.add(listener);
  return () => stateListeners.delete(listener);
}

export function onModelProgress(handler) {
  progressListeners.add(handler);
  return () => progressListeners.delete(handler);
}

let engine = null;
let engineId = null;
let loading = null;
let loadingKey = null;
let loadToken = 0;
let cancelRequested = false;
let activeDownload = false;

export async function modelCached(model = TOMO_MODEL) {
  if (!model?.id || !isNativeLlmAvailable()) return false;
  return hasNativeLlmModel(model.id);
}

export function cancelDownload() {
  if (!loading) return;
  cancelRequested = true;
  loadToken += 1;
  loading = null;
  loadingKey = null;
  activeDownload = false;
  cancelNativeLlmDownload();
  setDownloadState({ ...IDLE_STATE });
}

export function ensureEngine(model = TOMO_MODEL) {
  if (!model?.id || !isNativeLlmAvailable()) {
    return Promise.reject(new Error('Offline model requires the Android app (APK).'));
  }
  if (engine && engineId === model.id) {
    return Promise.resolve(engine);
  }
  if (loading) {
    if (loadingKey === model.id) return loading;
    cancelDownload();
  }
  const token = ++loadToken;
  loadingKey = model.id;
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
      if (!already) {
        setDownloadState({
          phase: 'loading',
          modelId: model.id,
          progress: 0.96,
          text: `Loading ${model.label} into memory…`,
          error: '',
        });
      }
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
        activeDownload = false;
      }
    }
  })();

  loading = job;
  return job;
}

export function unloadEngine() {
  if (loading) return;
  if (isNativeLlmAvailable()) unloadNativeLlm();
  engine = null;
  engineId = null;
}

export async function deleteLocalModel(modelOrId = TOMO_MODEL.id) {
  if (activeDownload) return false;
  const modelId =
    typeof modelOrId === 'string'
      ? modelOrId
      : typeof modelOrId?.id === 'string'
        ? modelOrId.id
        : TOMO_MODEL.id;
  if (!modelId || loadingKey === modelId) {
    loadToken += 1;
    loading = null;
    loadingKey = null;
    cancelRequested = false;
    activeDownload = false;
  }
  if (!modelId || engineId === modelId) {
    engine = null;
    engineId = null;
  }
  if (isNativeLlmAvailable()) {
    await deleteNativeLlmModel(modelId);
  }
  if (!modelId || downloadState.modelId === modelId) {
    setDownloadState({ ...IDLE_STATE });
  }
  return true;
}

export async function generateLocal({ model = TOMO_MODEL, messages, system, user, onToken, signal }) {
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
    temperature: 0.6,
    topP: 0.9,
    maxTokens: 480,
    onToken,
    signal,
  });
}
