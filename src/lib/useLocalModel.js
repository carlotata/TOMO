import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cancelDownload,
  checkWebGpu,
  deleteLocalModel,
  ensureEngine,
  getDownloadState,
  idsForModel,
  modelCached,
  pickModel,
  subscribeModelState,
  unloadEngine,
} from './localModel.js';

// Owns the on-device Pom model state for every screen: device support, whether
// Pom's weights are cached, and download progress. Nothing is checked until
// enabled is true (Offline mode or the onboarding model step), and nothing
// downloads until download() is called.
export function useLocalModel(enabled = true, warm = false) {
  const [support, setSupport] = useState(() => ({
    phase: enabled ? 'checking' : 'idle',
    reason: '',
  }));
  const [model, setModel] = useState(null);
  const [cached, setCached] = useState(false);
  const [downloadState, setDownloadState] = useState(() => getDownloadState());
  const modelRef = useRef(null);

  useEffect(
    () =>
      subscribeModelState((next) => {
        setDownloadState(next);
        if (next.phase === 'ready' && next.modelId) {
          const current = modelRef.current;
          if (current && idsForModel(current).includes(next.modelId)) setCached(true);
        }
      }),
    []
  );

  useEffect(() => {
    if (!enabled) {
      setSupport((current) =>
        current.phase === 'checking' ? { phase: 'idle', reason: '' } : current
      );
      return undefined;
    }
    let alive = true;
    setSupport({ phase: 'checking', reason: '' });
    setCached(false);
    modelRef.current = null;
    setModel(null);
    (async () => {
      const result = await checkWebGpu();
      if (!alive) return;
      if (!result.ok) {
        setSupport({ phase: 'unsupported', reason: result.reason || 'error' });
        return;
      }
      const nextModel = pickModel(result);
      modelRef.current = nextModel;
      setModel(nextModel);
      setSupport({ phase: 'ready', reason: '' });
      const isCached = await modelCached(nextModel);
      if (alive) setCached(isCached);
    })();
    return () => {
      alive = false;
    };
  }, [enabled]);

  // Load an already-cached model into memory while the app is idle so the
  // first Offline question does not pay the full cold load.
  useEffect(() => {
    if (!warm || !enabled || !cached || !model) return undefined;
    const activeModel = model;
    const run = () => {
      if (modelRef.current !== activeModel) return;
      ensureEngine(activeModel).catch(() => {});
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 2500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(run, 800);
    return () => window.clearTimeout(id);
  }, [warm, enabled, cached, model]);

  const download = useCallback(async () => {
    let target = modelRef.current || model;
    if (!target) {
      const result = await checkWebGpu();
      if (!result.ok) return { ok: false, error: 'unsupported' };
      target = pickModel(result);
    }
    if (!target) return { ok: false, error: 'no-model' };
    if (modelRef.current !== target) {
      modelRef.current = target;
      setModel(target);
    }
    try {
      await ensureEngine(target);
      setCached(true);
      return { ok: true };
    } catch (error) {
      if (error?.code === 'superseded') {
        return { ok: false, error: 'superseded' };
      }
      return { ok: false, error: String(error?.message || error || 'download failed') };
    }
  }, [model]);

  const cancel = useCallback(() => {
    cancelDownload();
  }, []);

  const remove = useCallback(async () => {
    const targetId = modelRef.current?.id || '';
    if (!targetId) return false;
    const removed = await deleteLocalModel(targetId);
    if (removed) setCached(false);
    return removed;
  }, []);

  // Frees memory when the cook switches back to Online mode.
  const release = useCallback(() => {
    unloadEngine();
  }, []);

  return {
    support,
    model,
    cached,
    downloadState,
    download,
    cancel,
    remove,
    release,
  };
}
