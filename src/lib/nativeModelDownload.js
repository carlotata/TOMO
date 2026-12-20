// Native Android model download bridge. The foreground service downloads the
// model files; these calls start it, follow its status and read the files
// into the WebLLM OPFS cache. No-op on web.
import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './platform.js';

const TomoDownload = registerPlugin('TomoDownload');

export function isNativeModelDownload() {
  return isNativeApp();
}

export async function startNativeModelDownload({
  modelId,
  label,
  modelUrl,
  modelLibUrl,
  modelManifest = '',
}) {
  if (!isNativeApp()) return false;
  const result = await TomoDownload.start({
    modelId,
    label: label || 'Tomo Model',
    modelUrl,
    modelLibUrl,
    modelManifest: modelManifest || '',
  });
  return Boolean(result?.started ?? true);
}

export async function getNativeModelDownloadStatus() {
  if (!isNativeApp()) return { phase: 'idle' };
  try {
    const status = await TomoDownload.getStatus();
    return status || { phase: 'idle' };
  } catch {
    return { phase: 'idle' };
  }
}

export async function cancelNativeModelDownload() {
  if (!isNativeApp()) return;
  try {
    await TomoDownload.cancel();
  } catch {
    // Ignore; the service may already be stopped.
  }
}

export async function getNativeModelBundle(modelId) {
  if (!isNativeApp() || !modelId) return { complete: false, files: [] };
  try {
    const bundle = await TomoDownload.getBundle({ modelId });
    return bundle || { complete: false, files: [] };
  } catch {
    return { complete: false, files: [] };
  }
}

export async function readNativeModelChunk({ modelId, scope, hash, offset, length }) {
  if (!isNativeApp()) throw new Error('Native download is not available.');
  const result = await TomoDownload.readChunk({
    modelId,
    scope,
    hash,
    offset,
    length,
  });
  return result || { data: '', eof: true, size: 0 };
}

export async function discardNativeModelBundle(modelId) {
  if (!isNativeApp() || !modelId) return;
  try {
    await TomoDownload.discard({ modelId });
  } catch {
    // Ignore; cleanup is best-effort.
  }
}
