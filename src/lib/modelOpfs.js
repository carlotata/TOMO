// Writes natively downloaded model files into WebLLM's OPFS cache layout.
// WebLLM stores each cached URL as
//   tvmjs-opfs-store/webllm/<scope>/<sha256(url)>.bin
//   tvmjs-opfs-store/webllm/<scope>/<sha256(url)>.record.json
// with a record { url, nbytes, contentType }. The Android service downloads
// the same URLs and keys them by the same SHA-256, so this copy is local only.

const ROOT = 'tvmjs-opfs-store';
const SCOPES = new Set(['model', 'config', 'wasm']);
// The Android bridge accepts up to 1 MiB per readChunk call. Larger chunks
// cut the bridge round-trips for the 1.6 GB Full model from ~25,000 to ~1,600.
export const CHUNK_SIZE = 1024 * 1024;

export function cleanModelUrl(modelUrl) {
  let url = String(modelUrl);
  url += url.endsWith('/') ? '' : '/';
  if (!/.+\/resolve\/.+\//.test(url)) url += 'resolve/main/';
  return new URL(url).href;
}

export async function sha256Hex(text) {
  const input = new TextEncoder().encode(String(text));
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function base64ToBytes(base64) {
  if (!base64) return new Uint8Array(0);
  // Native base64 decoding when the WebView provides it (Chrome 140+); the
  // atob loop is the fallback for older Android WebViews.
  const fromBase64 = typeof Uint8Array !== 'undefined' ? Uint8Array.fromBase64 : null;
  if (typeof fromBase64 === 'function') {
    try {
      return fromBase64(base64);
    } catch {
      // Fall through to the portable decoder.
    }
  }
  const binary = atob(base64);
  const length = binary.length;
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function getScopeDir(scope) {
  if (!SCOPES.has(scope)) throw new Error('Bad model file scope.');
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) {
    throw new Error('OPFS is not available.');
  }
  const root = await navigator.storage.getDirectory();
  const store = await root.getDirectoryHandle(ROOT, { create: true });
  const webllm = await store.getDirectoryHandle('webllm', { create: true });
  return webllm.getDirectoryHandle(scope, { create: true });
}

async function removeIfExists(dir, name) {
  try {
    await dir.removeEntry(name);
  } catch (error) {
    if (error?.name !== 'NotFoundError') throw error;
  }
}

async function isFilePresent(dir, hash, url, nbytes) {
  try {
    const recordHandle = await dir.getFileHandle(`${hash}.record.json`);
    const record = JSON.parse(await (await recordHandle.getFile()).text());
    if (!record || record.url !== url || record.nbytes !== nbytes) return false;
    const binHandle = await dir.getFileHandle(`${hash}.bin`);
    const file = await binHandle.getFile();
    return file.size === nbytes;
  } catch {
    return false;
  }
}

// Copies every bundle file into OPFS. Files already present with the right
// record and size are skipped, so an interrupted import can run again.
// `shouldAbort`, when provided, stops the copy between chunks (used when the
// cook switches model size or deletes the model mid-import).
export async function importModelBundleToOpfs({ files, readChunk, onProgress, shouldAbort }) {
  const list = Array.isArray(files) ? files : [];
  const totalBytes = list.reduce((sum, file) => sum + Number(file.nbytes || 0), 0);
  let doneBytes = 0;
  let doneFiles = 0;
  const abortedError = () => {
    const error = new Error('Import cancelled');
    error.code = 'aborted';
    return error;
  };
  for (const entry of list) {
    if (shouldAbort?.()) throw abortedError();
    const scope = String(entry.scope || '');
    const url = String(entry.url || '');
    const hash = String(entry.hash || '');
    const expected = Number(entry.nbytes);
    if (!SCOPES.has(scope) || !url || !/^[a-f0-9]{64}$/.test(hash) || !Number.isFinite(expected) || expected <= 0) {
      throw new Error('Bad model bundle entry.');
    }
    const dir = await getScopeDir(scope);
    if (await isFilePresent(dir, hash, url, expected)) {
      doneBytes += expected;
      doneFiles += 1;
      onProgress?.({ doneBytes, totalBytes, doneFiles, fileCount: list.length });
      continue;
    }
    await removeIfExists(dir, `${hash}.record.json`);
    const payloadHandle = await dir.getFileHandle(`${hash}.bin`, { create: true });
    const writer = await payloadHandle.createWritable();
    let written = 0;
    let offset = 0;
    try {
      for (;;) {
        if (shouldAbort?.()) throw abortedError();
        const result = await readChunk({ scope, hash, offset, length: CHUNK_SIZE });
        if (shouldAbort?.()) throw abortedError();
        const chunk = base64ToBytes(result?.data || '');
        const remaining = expected - written;
        if (remaining <= 0) break;
        const toWrite =
          chunk.byteLength > remaining ? chunk.slice(0, remaining) : chunk;
        if (toWrite.byteLength > 0) {
          await writer.write(toWrite);
          written += toWrite.byteLength;
          offset += chunk.byteLength;
        }
        onProgress?.({
          doneBytes: doneBytes + Math.min(written, expected),
          totalBytes,
          doneFiles,
          fileCount: list.length,
        });
        if (written >= expected || result?.eof || chunk.byteLength === 0) break;
      }
      await writer.close();
    } catch (error) {
      try {
        await writer.abort();
      } catch {
        // Already closed.
      }
      try {
        await dir.removeEntry(`${hash}.bin`);
      } catch {
        // Already gone.
      }
      throw error;
    }
    if (written !== expected) {
      try {
        await dir.removeEntry(`${hash}.bin`);
      } catch {
        // Already gone.
      }
      throw new Error('Model file size does not match.');
    }
    const record = { url, nbytes: expected };
    if (entry.contentType) record.contentType = entry.contentType;
    const recordHandle = await dir.getFileHandle(`${hash}.record.json`, { create: true });
    const recordWriter = await recordHandle.createWritable();
    await recordWriter.write(new TextEncoder().encode(JSON.stringify(record)));
    await recordWriter.close();
    doneBytes += expected;
    doneFiles += 1;
    onProgress?.({ doneBytes, totalBytes, doneFiles, fileCount: list.length });
  }
  return { doneBytes, totalBytes };
}
