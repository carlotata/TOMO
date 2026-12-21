// JS bridge for the optional native Android llama.cpp Capacitor plugin
// (`TomoLlm`). Lets Android run fast offline GGUF inference on CPU/Vulkan
// without depending on WebGPU. Gracefully returns unavailable on web or older
// APKs that do not include the plugin yet.

import { Capacitor, registerPlugin } from '@capacitor/core';
import { isNativeApp } from './platform.js';

const TomoLlm = registerPlugin('TomoLlm');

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
