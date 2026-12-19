import { useCallback, useEffect, useState } from 'react';
import {
  cancelDownload,
  checkWebGpu,
  deleteLocalModel,
  ensureEngine,
  getDownloadState,
  modelCached,
  pickModel,
  subscribeModelState,
  unloadEngine,
} from './localModel.js';

// Owns the on-device model state for every screen: WebGPU support, which
// model fits the chosen tier, whether its weights are cached, and download
// progress. Nothing downloads until download() is called.
export function useLocalModel(tier = 'lite') {
  const [support, setSupport] = useState({ phase: 'checking', reason: '' });
  const [model, setModel] = useState(null);
  const [cached, setCached] = useState(false);
  const [downloadState, setDownloadState] = useState(() => getDownloadState());

  useEffect(
    () =>
      subscribeModelState((next) => {
        setDownloadState(next);
        if (next.phase === 'ready') setCached(true);
      }),
    []
  );

  useEffect(() => {
    let alive = true;
    setSupport({ phase: 'checking', reason: '' });
    setCached(false);
    (async () => {
      const result = await checkWebGpu();
      if (!alive) return;
      if (!result.ok) {
        setSupport({ phase: 'unsupported', reason: result.reason || 'error' });
        setModel(null);
        return;
      }
      const nextModel = pickModel(result, tier);
      setModel(nextModel);
      setSupport({ phase: 'ready', reason: '' });
      const isCached = await modelCached(nextModel);
      if (alive) setCached(isCached);
    })();
    return () => {
      alive = false;
    };
  }, [tier]);

  const download = useCallback(async () => {
    if (!model) return { ok: false, error: 'no-model' };
    try {
      await ensureEngine(model);
      setCached(true);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: String(error?.message || error || 'download failed') };
    }
  }, [model]);

  const cancel = useCallback(() => {
    cancelDownload();
  }, []);

  const remove = useCallback(async () => {
    const removed = await deleteLocalModel();
    if (removed) setCached(false);
    return removed;
  }, []);

  // Frees GPU and memory when the cook switches back to Online mode.
  const release = useCallback(() => {
    unloadEngine();
  }, []);

  return { support, model, cached, downloadState, download, cancel, remove, release };
}
