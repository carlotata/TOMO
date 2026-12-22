// JS bridge for the native Android llama.cpp Capacitor plugin (`TomoLlm`).
// Lets Android run fast offline GGUF inference on CPU without depending on
// WebGPU. Gracefully returns unavailable on web or older APKs.

import { Capacitor, registerPlugin } from '@capacitor/core';
import { isNativeApp } from './platform.js';

const TomoLlm = registerPlugin('TomoLlm');

export const NATIVE_GGUF_MODEL = {
  id: 'Qwen2.5-1.5B-Instruct-Q4_K_M',
  url: 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf',
  label: 'Tomo Model (Pom)',
  sizeText: 'about 1.0 GB',
};

export function isNativeLlmAvailable() {
  if (!isNativeApp()) return false;
  try {
    return Capacitor.isPluginAvailable('TomoLlm');
  } catch {
    return false;
  }
}

export async function getNativeLlmStatus() {
  if (!isNativeLlmAvailable()) {
    return { available: false, ready: false, modelId: null, backend: 'none' };
  }
  try {
    return await TomoLlm.getStatus();
  } catch {
    return { available: false, ready: false, modelId: null, backend: 'none' };
  }
}

export async function hasNativeLlmModel(modelId) {
  if (!isNativeLlmAvailable() || !modelId) return false;
  try {
    const res = await TomoLlm.hasModel({ modelId });
    return Boolean(res?.cached);
  } catch {
    return false;
  }
}

export async function downloadNativeLlmModel({ modelId, url, onProgress }) {
  if (!isNativeLlmAvailable()) {
    throw new Error('native-llm-unavailable');
  }
  const listener = await TomoLlm.addListener('downloadProgress', (event) => {
    if (event?.modelId === modelId && typeof onProgress === 'function') {
      onProgress(event);
    }
  });
  try {
    return await TomoLlm.downloadModel({ modelId, url });
  } finally {
    await listener?.remove?.().catch(() => {});
  }
}

export async function cancelNativeLlmDownload() {
  if (!isNativeLlmAvailable()) return;
  try {
    await TomoLlm.cancelDownload();
  } catch {
    // Ignore cancel errors when idle.
  }
}

export async function deleteNativeLlmModel(modelId = '') {
  if (!isNativeLlmAvailable()) return false;
  try {
    await TomoLlm.deleteModel({ modelId });
    return true;
  } catch {
    return false;
  }
}

export async function loadNativeLlmModel(modelId) {
  if (!isNativeLlmAvailable()) {
    throw new Error('native-llm-unavailable');
  }
  return TomoLlm.loadModel({ modelId });
}

export async function generateNativeLlm({
  modelId,
  messages,
  temperature = 0.8,
  topP = 0.95,
  maxTokens = 900,
  onToken,
  signal,
}) {
  if (!isNativeLlmAvailable()) {
    throw new Error('native-llm-unavailable');
  }
  const tokenListener = await TomoLlm.addListener('token', (event) => {
    if (event?.text && typeof onToken === 'function') {
      onToken(event.text);
    }
  });
  const onAbort = () => {
    TomoLlm.cancel().catch(() => {});
  };
  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    await TomoLlm.generate({
      modelId,
      messages,
      temperature,
      topP,
      maxTokens,
    });
  } finally {
    signal?.removeEventListener('abort', onAbort);
    await tokenListener?.remove?.().catch(() => {});
  }
}

export async function cancelNativeLlm() {
  if (!isNativeLlmAvailable()) return;
  try {
    await TomoLlm.cancel();
  } catch {
    // Ignore cancel errors when idle.
  }
}

export async function unloadNativeLlm() {
  if (!isNativeLlmAvailable()) return;
  try {
    await TomoLlm.unload();
  } catch {
    // Ignore unload errors when idle.
  }
}
