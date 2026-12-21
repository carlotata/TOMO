import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  cancelDownload,
  cancelStaleDownload,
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

const IDLE_STATE = {
  phase: 'idle',
  modelId: null,
  tier: null,
  progress: 0,
  text: '',
  error: '',
};

// Owns the on-device model state for every screen: WebGPU support, which
// model fits the chosen tier, whether its weights are cached, and download
// progress. Nothing is checked until enabled is true (Offline mode or the
// onboarding model step), and nothing downloads until download() is called.
export function useLocalModel(tier = 'lite', enabled = true, warm = false) {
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
        // Only mark the selected size as downloaded when its own model
        // finished; a ready event for the other tier must not leak through.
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
      const nextModel = pickModel(result, tier);
      modelRef.current = nextModel;
      setModel(nextModel);
      setSupport({ phase: 'ready', reason: '' });
      // Switching size cancels an in-flight download for the other model so
      // its progress cannot be mistaken for this size.
      cancelStaleDownload(nextModel);
      // Import a bundle that finished in the Android background while Tomo was
      // closed. The import runs in the background with its own saving progress.
      const isCached = await modelCached(nextModel, { isStale: () => !alive });
      if (alive) setCached(isCached);
    })();
    return () => {
      alive = false;
    };
  }, [tier, enabled]);

  // Load an already-cached model into GPU memory while the app is idle so the
  // first Offline question does not pay the full cold load. Never starts a
  // network download: only runs after modelCached() said the files are there.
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

  const download = useCallback(
    async (tierOverride) => {
      const wantedTier =
        tierOverride === 'full' ||
        tierOverride === 'balanced' ||
        tierOverride === 'lite'
          ? tierOverride
          : tier;
      let target = model;
      if (!target || target.tier !== wantedTier) {
        const result = await checkWebGpu();
        if (!result.ok) return { ok: false, error: 'unsupported' };
        target = pickModel(result, wantedTier);
      }
      if (!target) return { ok: false, error: 'no-model' };
      // Keep the hook's model in step when a tier override starts a download
      // before the tier-change effect has finished checking WebGPU.
      if (modelRef.current !== target) {
        modelRef.current = target;
        setModel(target);
      }
      try {
        await ensureEngine(target);
        if (modelRef.current && idsForModel(modelRef.current).includes(target.id)) {
          setCached(true);
        }
        return { ok: true };
      } catch (error) {
        if (error?.code === 'superseded') {
          return { ok: false, error: 'superseded' };
        }
        return { ok: false, error: String(error?.message || error || 'download failed') };
      }
    },
    [model, tier]
  );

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

  // Hide progress that belongs to the other model size. Only the active size
  // shows its own download state.
  const visibleDownloadState = useMemo(() => {
    if (!model || !downloadState.modelId) return downloadState;
    return idsForModel(model).includes(downloadState.modelId)
      ? downloadState
      : IDLE_STATE;
  }, [model, downloadState]);

  return {
    support,
    model,
    cached,
    downloadState: visibleDownloadState,
    download,
    cancel,
    remove,
    release,
  };
}
