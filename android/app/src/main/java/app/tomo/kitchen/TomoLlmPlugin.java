package app.tomo.kitchen;

import android.content.Context;
import android.util.Log;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import net.ladenthin.llama.LlamaIterable;
import net.ladenthin.llama.LlamaModel;
import net.ladenthin.llama.parameters.InferenceParameters;
import net.ladenthin.llama.parameters.ModelParameters;
import net.ladenthin.llama.value.LlamaOutput;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Native Android llama.cpp Capacitor plugin backed by net.ladenthin:llama-android.
 * Runs GGUF models directly on arm64-v8a CPU via mmap without needing WebGPU.
 */
@CapacitorPlugin(name = "TomoLlm")
public class TomoLlmPlugin extends Plugin {
    private static final String TAG = "TomoLlm";
    private static final String GGUF_DIR = "gguf_models";
    private static final int CTX_SIZE = 4096;

    private final ExecutorService inferenceExecutor = Executors.newSingleThreadExecutor();
    private final ExecutorService downloadExecutor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean generationCancelled = new AtomicBoolean(false);
    private final AtomicBoolean downloadCancelled = new AtomicBoolean(false);
    private final Object modelLock = new Object();

    private volatile LlamaModel activeModel = null;
    private volatile String activeModelId = null;
    private volatile boolean downloading = false;
    private volatile HttpURLConnection activeConnection = null;

    private File ggufDir() {
        Context ctx = getContext();
        File dir = new File(ctx.getFilesDir(), GGUF_DIR);
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return dir;
    }

    private String sanitizeId(String modelId) {
        if (modelId == null || modelId.isEmpty()) return "";
        return modelId.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    private File modelFileFor(String modelId) {
        String safe = sanitizeId(modelId);
        if (safe.isEmpty()) return null;
        return new File(ggufDir(), safe + ".gguf");
    }

    private int optimalThreads() {
        int cores = Runtime.getRuntime().availableProcessors();
        if (cores <= 2) return 2;
        if (cores <= 4) return 3;
        return Math.min(6, Math.max(4, cores - 2));
    }

    private LlamaModel ensureLoaded(String modelId) throws Exception {
        synchronized (modelLock) {
            if (activeModel != null && modelId.equals(activeModelId)) {
                return activeModel;
            }
            if (activeModel != null) {
                try {
                    activeModel.close();
                } catch (Exception ignored) {
                }
                activeModel = null;
                activeModelId = null;
            }
            File file = modelFileFor(modelId);
            if (file == null || !file.exists() || file.length() < 1024 * 1024) {
                throw new IllegalStateException("GGUF model file is missing: " + modelId);
            }
            ModelParameters params = new ModelParameters()
                    .setModel(file.getAbsolutePath())
                    .setCtxSize(CTX_SIZE)
                    .setThreads(optimalThreads())
                    .setThreadsBatch(optimalThreads());
            activeModel = new LlamaModel(params);
            activeModelId = modelId;
            return activeModel;
        }
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("available", true);
        ret.put("ready", activeModel != null);
        ret.put("modelId", activeModelId);
        ret.put("downloading", downloading);
        ret.put("backend", "llama.cpp");
        call.resolve(ret);
    }

    @PluginMethod
    public void hasModel(PluginCall call) {
        String modelId = call.getString("modelId", "");
        File file = modelFileFor(modelId);
        boolean exists = file != null && file.exists() && file.length() > 1024 * 1024;
        JSObject ret = new JSObject();
        ret.put("cached", exists);
        ret.put("bytes", exists ? file.length() : 0);
        call.resolve(ret);
    }

    @PluginMethod
    public void downloadModel(PluginCall call) {
        String modelId = call.getString("modelId", "");
        String urlStr = call.getString("url", "");
        if (modelId.isEmpty() || urlStr.isEmpty()) {
            call.reject("modelId and url are required.");
            return;
        }
        if (downloading) {
            call.reject("A model download is already in progress.");
            return;
        }
        downloadCancelled.set(false);
        downloading = true;

        downloadExecutor.execute(() -> {
            HttpURLConnection conn = null;
            File target = modelFileFor(modelId);
            File part = new File(ggufDir(), sanitizeId(modelId) + ".gguf.part");
            try {
                if (target != null && target.exists() && target.length() > 1024 * 1024) {
                    downloading = false;
                    JSObject done = new JSObject();
                    done.put("ok", true);
                    done.put("cached", true);
                    call.resolve(done);
                    return;
                }
                URL url = new URL(urlStr);
                conn = (HttpURLConnection) url.openConnection();
                activeConnection = conn;
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(30_000);
                conn.setReadTimeout(60_000);
                conn.connect();

                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) {
                    throw new IllegalStateException("HTTP " + code + " downloading GGUF model");
                }
                long total = conn.getContentLengthLong();
                long loaded = 0;
                long lastEmit = 0;

                try (InputStream in = new BufferedInputStream(conn.getInputStream(), 65536);
                     FileOutputStream out = new FileOutputStream(part)) {
                    byte[] buf = new byte[65536];
                    int read;
                    while ((read = in.read(buf)) != -1) {
                        if (downloadCancelled.get()) {
                            throw new InterruptedException("Download cancelled");
                        }
                        out.write(buf, 0, read);
                        loaded += read;
                        long now = System.currentTimeMillis();
                        if (now - lastEmit >= 200) {
                            lastEmit = now;
                            JSObject ev = new JSObject();
                            ev.put("modelId", modelId);
                            ev.put("loaded", loaded);
                            ev.put("total", total);
                            ev.put("progress", total > 0 ? Math.min(0.99, (double) loaded / (double) total) : 0.0);
                            notifyListeners("downloadProgress", ev);
                        }
                    }
                    out.flush();
                }

                if (target.exists()) {
                    target.delete();
                }
                if (!part.renameTo(target)) {
                    throw new IllegalStateException("Could not finalize GGUF file");
                }

                JSObject ev = new JSObject();
                ev.put("modelId", modelId);
                ev.put("loaded", loaded);
                ev.put("total", loaded);
                ev.put("progress", 1.0);
                notifyListeners("downloadProgress", ev);

                downloading = false;
                JSObject res = new JSObject();
                res.put("ok", true);
                res.put("bytes", loaded);
                call.resolve(res);
            } catch (InterruptedException e) {
                if (part.exists()) part.delete();
                downloading = false;
                call.reject("cancelled");
            } catch (Exception e) {
                Log.e(TAG, "GGUF download failed", e);
                if (part.exists()) part.delete();
                downloading = false;
                call.reject(e.getMessage() != null ? e.getMessage() : "GGUF download failed");
            } finally {
                activeConnection = null;
                if (conn != null) conn.disconnect();
            }
        });
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        downloadCancelled.set(true);
        HttpURLConnection conn = activeConnection;
        if (conn != null) {
            try {
                conn.disconnect();
            } catch (Exception ignored) {
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void deleteModel(PluginCall call) {
        if (downloading) {
            call.reject("Cannot delete while a download is running.");
            return;
        }
        String modelId = call.getString("modelId", "");
        inferenceExecutor.execute(() -> {
            synchronized (modelLock) {
                if (activeModel != null && (modelId.isEmpty() || modelId.equals(activeModelId))) {
                    try {
                        activeModel.close();
                    } catch (Exception ignored) {
                    }
                    activeModel = null;
                    activeModelId = null;
                }
            }
            if (modelId.isEmpty()) {
                File[] files = ggufDir().listFiles();
                if (files != null) {
                    for (File f : files) {
                        f.delete();
                    }
                }
            } else {
                File f = modelFileFor(modelId);
                if (f != null && f.exists()) f.delete();
                File p = new File(ggufDir(), sanitizeId(modelId) + ".gguf.part");
                if (p.exists()) p.delete();
            }
            JSObject res = new JSObject();
            res.put("ok", true);
            call.resolve(res);
        });
    }

    @PluginMethod
    public void loadModel(PluginCall call) {
        String modelId = call.getString("modelId", "");
        if (modelId.isEmpty()) {
            call.reject("modelId is required.");
            return;
        }
        inferenceExecutor.execute(() -> {
            try {
                ensureLoaded(modelId);
                JSObject res = new JSObject();
                res.put("ok", true);
                res.put("modelId", modelId);
                call.resolve(res);
            } catch (Exception e) {
                Log.e(TAG, "Failed to load GGUF model", e);
                call.reject(e.getMessage() != null ? e.getMessage() : "Failed to load model");
            }
        });
    }

    @PluginMethod
    public void generate(PluginCall call) {
        String modelId = call.getString("modelId", "");
        JSArray messages = call.getArray("messages");
        float temperature = call.getFloat("temperature", 0.8f);
        float topP = call.getFloat("topP", 0.95f);
        int maxTokens = call.getInt("maxTokens", 900);

        if (modelId.isEmpty() || messages == null) {
            call.reject("modelId and messages are required.");
            return;
        }

        generationCancelled.set(false);

        inferenceExecutor.execute(() -> {
            try {
                LlamaModel model = ensureLoaded(modelId);
                InferenceParameters params = new InferenceParameters("")
                        .withMessagesJson(messages.toString())
                        .withTemperature(temperature)
                        .withTopP(topP)
                        .withNPredict(maxTokens)
                        .withFrequencyPenalty(0.25f)
                        .withPresencePenalty(0.2f);

                LlamaIterable stream = model.generateChat(params);
                for (LlamaOutput output : stream) {
                    if (generationCancelled.get()) {
                        break;
                    }
                    if (output != null && output.text != null && !output.text.isEmpty()) {
                        JSObject ev = new JSObject();
                        ev.put("text", output.text);
                        notifyListeners("token", ev);
                    }
                }
                JSObject res = new JSObject();
                res.put("ok", true);
                res.put("cancelled", generationCancelled.get());
                call.resolve(res);
            } catch (Exception e) {
                Log.e(TAG, "GGUF generation failed", e);
                call.reject(e.getMessage() != null ? e.getMessage() : "Native generation failed");
            }
        });
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        generationCancelled.set(true);
        call.resolve();
    }

    @PluginMethod
    public void unload(PluginCall call) {
        generationCancelled.set(true);
        inferenceExecutor.execute(() -> {
            synchronized (modelLock) {
                if (activeModel != null) {
                    try {
                        activeModel.close();
                    } catch (Exception ignored) {
                    }
                    activeModel = null;
                    activeModelId = null;
                }
            }
            call.resolve();
        });
    }

    @Override
    protected void handleOnDestroy() {
        generationCancelled.set(true);
        downloadCancelled.set(true);
        HttpURLConnection conn = activeConnection;
        if (conn != null) {
            try {
                conn.disconnect();
            } catch (Exception ignored) {
            }
        }
        // Close native model on the inference executor so it never races with
        // an active generateChat() loop (prevents native use-after-free).
        inferenceExecutor.execute(() -> {
            synchronized (modelLock) {
                if (activeModel != null) {
                    try {
                        activeModel.close();
                    } catch (Exception ignored) {
                    }
                    activeModel = null;
                    activeModelId = null;
                }
            }
        });
        inferenceExecutor.shutdown();
        downloadExecutor.shutdownNow();
        super.handleOnDestroy();
    }
}
