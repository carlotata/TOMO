package app.tomo.kitchen;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

// Foreground service for the offline Tomo Model download. The network download
// runs here in Java, so it does not depend on WebView JavaScript or on the
// WebView staying in the foreground. Files are saved under filesDir/model_store
// keyed by the SHA-256 of their URL. WebView JS later copies them into the
// WebLLM OPFS cache (same URL hashes) without another network download.
public class TomoDownloadService extends Service {

    // New channel id so phones with the old low-importance channel get fresh
    // settings and see the progress notification.
    static final String CHANNEL_ID = "tomo_model_download_v2";
    static final int NOTIF_ID = 4242;
    static final int NOTIF_DONE_ID = NOTIF_ID + 1;
    static final String ACTION_PROGRESS = "app.tomo.kitchen.DOWNLOAD_PROGRESS";
    static final String ACTION_STOP = "app.tomo.kitchen.DOWNLOAD_STOP";
    static final String ACTION_START = "app.tomo.kitchen.DOWNLOAD_START";

    private static volatile TomoDownloadService instance;
    private static volatile boolean running = false;

    static boolean isRunning() {
        return running;
    }

    private PowerManager.WakeLock wakeLock;
    private ExecutorService executor;
    private volatile int jobSeq = 0;
    private volatile String currentModelId = null;
    private volatile String currentLabel = "Tomo Model";
    private volatile HttpURLConnection activeConnection = null;
    private long lastPublishAt = 0;

    static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm =
            (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CHANNEL_ID) != null) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "Tomo Model download",
            NotificationManager.IMPORTANCE_DEFAULT
        );
        channel.setDescription("Progress of the offline Tomo Model download");
        channel.setSound(null, null);
        channel.setShowBadge(false);
        nm.createNotificationChannel(channel);
    }

    static PendingIntent openAppIntent(Context context) {
        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (open == null) return null;
        open.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(context, NOTIF_ID, open, flags);
    }

    static Notification buildProgress(Context context, String title, int pct, boolean indeterminate) {
        ensureChannel(context);
        int clamped = Math.max(0, Math.min(100, pct));
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(context.getApplicationInfo().icon)
            .setContentTitle(title == null || title.isEmpty() ? "Downloading Tomo Model" : title)
            .setContentText(indeterminate ? "Preparing…" : clamped + "%")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setProgress(100, clamped, indeterminate);
        PendingIntent contentIntent = openAppIntent(context);
        if (contentIntent != null) builder.setContentIntent(contentIntent);
        return builder.build();
    }

    static void startOrUpdate(Context context, String title, int pct, boolean indeterminate) {
        Intent intent = new Intent(context, TomoDownloadService.class);
        intent.setAction(ACTION_PROGRESS);
        intent.putExtra("title", title);
        intent.putExtra("progress", pct);
        intent.putExtra("indeterminate", indeterminate);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent);
        } else {
            context.startService(intent);
        }
    }

    static void startDownload(
        Context context,
        String modelId,
        String label,
        String modelUrl,
        String modelLibUrl,
        String modelManifest
    ) {
        Intent intent = new Intent(context, TomoDownloadService.class);
        intent.setAction(ACTION_START);
        intent.putExtra("modelId", modelId);
        intent.putExtra("label", label);
        intent.putExtra("modelUrl", modelUrl);
        intent.putExtra("modelLibUrl", modelLibUrl);
        intent.putExtra("modelManifest", modelManifest == null ? "" : modelManifest);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent);
        } else {
            context.startService(intent);
        }
    }

    static void stop(Context context) {
        TomoDownloadService service = instance;
        if (service != null) {
            service.stopSafely();
            return;
        }
        try {
            context.stopService(new Intent(context, TomoDownloadService.class));
        } catch (Exception ignored) {
            // Service was not running.
        }
    }

    private void stopSafely() {
        Handler handler = new Handler(Looper.getMainLooper());
        handler.post(this::cancelCurrentJob);
    }

    private void cancelCurrentJob() {
        boolean active = running;
        jobSeq++;
        disconnectActive();
        if (active) {
            running = false;
            String modelId = currentModelId;
            if (modelId != null) {
                TomoModelStore.deletePartFiles(this, modelId);
                TomoModelStore.writeStatus(
                    this,
                    makeStatus(modelId, currentLabel, "cancelled", 0, 0, "", "").toString()
                );
            }
        }
        try {
            stopForeground(true);
        } catch (Exception ignored) {
            // Service was not in the foreground.
        }
        stopSelf();
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannel(this);
        instance = this;
        executor = Executors.newSingleThreadExecutor();
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "tomo:model-download");
                wakeLock.setReferenceCounted(false);
            }
        } catch (Exception ignored) {
            wakeLock = null;
        }
    }

    private void acquireWakeLock() {
        if (wakeLock != null && !wakeLock.isHeld()) {
            try {
                wakeLock.acquire(6 * 60 * 60 * 1000L);
            } catch (Exception ignored) {
                // Wake lock denied; the service still runs.
            }
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_STOP.equals(action)) {
            stopSafely();
            return START_NOT_STICKY;
        }
        if (ACTION_START.equals(action)) {
            String modelId = intent != null ? intent.getStringExtra("modelId") : null;
            String label = intent != null ? intent.getStringExtra("label") : null;
            String modelUrl = intent != null ? intent.getStringExtra("modelUrl") : null;
            String modelLibUrl = intent != null ? intent.getStringExtra("modelLibUrl") : null;
            String modelManifest = intent != null ? intent.getStringExtra("modelManifest") : "";
            if (
                modelId == null || modelId.isEmpty() ||
                !TomoModelStore.isSafeModelId(modelId) ||
                modelUrl == null || modelUrl.isEmpty() ||
                modelLibUrl == null || modelLibUrl.isEmpty()
            ) {
                // startForegroundService() requires startForeground() first,
                // or Android kills the app for not starting it in time.
                try {
                    startForeground(NOTIF_ID, buildProgress(this, "Tomo Model", 0, true));
                } catch (Exception ignored) {
                    // Nothing more to do; stop right away.
                }
                stopSelf();
                return START_NOT_STICKY;
            }
            String safeLabel = label == null || label.isEmpty() ? "Tomo Model" : label;
            final int myJob = ++jobSeq;
            disconnectActive();
            currentModelId = modelId;
            currentLabel = safeLabel;
            running = true;
            lastPublishAt = 0;
            Notification initial = buildProgress(this, safeLabel + " downloading", 0, true);
            try {
                if (Build.VERSION.SDK_INT >= 34) {
                    startForeground(
                        NOTIF_ID,
                        initial,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
                    );
                } else {
                    startForeground(NOTIF_ID, initial);
                }
            } catch (Exception error) {
                try {
                    startForeground(NOTIF_ID, initial);
                } catch (Exception ignored) {
                    // Notification permission or type issue; the service still runs.
                }
            }
            acquireWakeLock();
            TomoModelStore.writeStatus(
                this,
                makeStatus(modelId, safeLabel, "downloading", 0, 0, "Starting download…", "").toString()
            );
            final String finalManifest = modelManifest == null ? "" : modelManifest;
            executor.execute(() ->
                runDownload(myJob, modelId, safeLabel, modelUrl, modelLibUrl, finalManifest)
            );
            return START_REDELIVER_INTENT;
        }
        // Legacy notification-only updates (shown while WebView JS does the work).
        if (!running) {
            String title = intent != null ? intent.getStringExtra("title") : null;
            int pct = intent != null ? intent.getIntExtra("progress", 0) : 0;
            boolean indeterminate = intent != null && intent.getBooleanExtra("indeterminate", false);
            Notification notification = buildProgress(this, title, pct, indeterminate);
            try {
                if (Build.VERSION.SDK_INT >= 34) {
                    startForeground(
                        NOTIF_ID,
                        notification,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
                    );
                } else {
                    startForeground(NOTIF_ID, notification);
                }
            } catch (Exception error) {
                try {
                    startForeground(NOTIF_ID, notification);
                } catch (Exception ignored) {
                    // Notification permission or type issue; the service still runs.
                }
            }
            acquireWakeLock();
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        jobSeq++;
        running = false;
        disconnectActive();
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (Exception ignored) {
                // Already released.
            }
        }
        wakeLock = null;
        if (executor != null) {
            executor.shutdownNow();
            executor = null;
        }
        try {
            stopForeground(true);
        } catch (Exception ignored) {
            // Already stopped.
        }
        if (instance == this) instance = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    // --- Download worker -------------------------------------------------

    private static class CancelledException extends Exception {
        CancelledException() {
            super("cancelled");
        }
    }

    private static class Entry {
        String url;
        String scope;
        String hash;
        String contentType;
        long expected = -1;
        long nbytes = 0;
        boolean complete = false;
    }

    private static class Progress {
        long doneBytes = 0;
        long totalBytes = 0;
        String text = "";
        boolean silent = false;
    }

    private JSONObject makeStatus(
        String modelId,
        String label,
        String phase,
        long doneBytes,
        long totalBytes,
        String text,
        String error
    ) {
        JSONObject status = new JSONObject();
        try {
            status.put("modelId", modelId == null ? "" : modelId);
            status.put("label", label == null ? "" : label);
            status.put("phase", phase);
            status.put("doneBytes", doneBytes);
            status.put("totalBytes", totalBytes);
            status.put("text", text == null ? "" : text);
            status.put("error", error == null ? "" : error);
            status.put("updatedAt", System.currentTimeMillis());
        } catch (Exception ignored) {
            // JSONObject put failures are not expected with these values.
        }
        return status;
    }

    private void checkActive(int jobId) throws CancelledException {
        if (jobId != jobSeq || Thread.currentThread().isInterrupted()) {
            throw new CancelledException();
        }
    }

    private void disconnectActive() {
        HttpURLConnection conn = activeConnection;
        activeConnection = null;
        if (conn != null) {
            try {
                conn.disconnect();
            } catch (Exception ignored) {
                // Already closed.
            }
        }
    }

    private void disconnect(HttpURLConnection conn) {
        if (conn == null) return;
        synchronized (this) {
            if (activeConnection == conn) activeConnection = null;
        }
        try {
            conn.disconnect();
        } catch (Exception ignored) {
            // Already closed.
        }
    }

    private static void closeQuietly(java.io.Closeable closeable) {
        if (closeable == null) return;
        try {
            closeable.close();
        } catch (Exception ignored) {
            // Already closed.
        }
    }

    private void runDownload(
        int jobId,
        String modelId,
        String label,
        String modelUrl,
        String modelLibUrl,
        String modelManifest
    ) {
        try {
            checkActive(jobId);
            TomoModelStore.writeStatus(
                this,
                makeStatus(modelId, label, "downloading", 0, 0, "Checking model files…", "").toString()
            );
            Progress silent = new Progress();
            silent.silent = true;
            LinkedHashMap<String, Entry> entries = new LinkedHashMap<>();

            // 1. Read the model manifest (when the model uses one), the chat
            // config and the tensor-cache manifest to learn the file list.
            String chatConfigRel = "mlc-chat-config.json";
            String tensorManifestRel = "tensor-cache.json";
            if (modelManifest != null && !modelManifest.isEmpty()) {
                String manifestUrl = resolve(modelUrl, modelManifest);
                Entry manifestEntry = addEntry(entries, "config", manifestUrl, -1);
                byte[] data = ensureEntry(jobId, modelId, label, manifestEntry, silent, true);
                JSONObject obj = new JSONObject(new String(data, StandardCharsets.UTF_8));
                String cc = obj.optString("chat_config", "");
                if (!cc.isEmpty()) chatConfigRel = cc;
                JSONObject weights = obj.optJSONObject("weights");
                if (weights != null) {
                    String tm = weights.optString("manifest", "");
                    if (!tm.isEmpty()) tensorManifestRel = tm;
                }
            }
            String chatConfigUrl = resolve(modelUrl, chatConfigRel);
            Entry chatEntry = addEntry(entries, "config", chatConfigUrl, -1);
            byte[] chatData = ensureEntry(jobId, modelId, label, chatEntry, silent, true);
            JSONObject chat = new JSONObject(new String(chatData, StandardCharsets.UTF_8));
            String tokenizerName = "";
            JSONArray tokenizerFiles = chat.optJSONArray("tokenizer_files");
            if (tokenizerFiles != null) {
                boolean hasJson = false;
                boolean hasModel = false;
                for (int i = 0; i < tokenizerFiles.length(); i++) {
                    String name = tokenizerFiles.optString(i, "");
                    if ("tokenizer.json".equals(name)) hasJson = true;
                    if ("tokenizer.model".equals(name)) hasModel = true;
                }
                tokenizerName = hasJson ? "tokenizer.json" : (hasModel ? "tokenizer.model" : "");
            }
            if (tokenizerName.isEmpty()) {
                throw new IOException("The model has no tokenizer file.");
            }
            String tensorManifestUrl = resolve(modelUrl, tensorManifestRel);
            Entry tensorEntry = addEntry(entries, "model", tensorManifestUrl, -1);
            byte[] tensorData = ensureEntry(jobId, modelId, label, tensorEntry, silent, true);
            JSONObject tensor = new JSONObject(new String(tensorData, StandardCharsets.UTF_8));
            String tensorBase = resolve(tensorManifestUrl, ".");
            JSONArray records = tensor.optJSONArray("records");
            if (records != null) {
                for (int i = 0; i < records.length(); i++) {
                    JSONObject record = records.optJSONObject(i);
                    if (record == null) continue;
                    String dataPath = record.optString("dataPath", "");
                    if (dataPath.isEmpty()) continue;
                    long nbytes = record.optLong("nbytes", -1);
                    addEntry(entries, "model", resolve(tensorBase, dataPath), nbytes);
                }
            }
            addEntry(entries, "model", resolve(modelUrl, tokenizerName), -1);
            addEntry(entries, "wasm", modelLibUrl, -1);

            // 2. Download the remaining files with progress.
            Progress prog = new Progress();
            for (Entry entry : entries.values()) {
                if (entry.complete) {
                    prog.doneBytes += entry.nbytes;
                    prog.totalBytes += entry.nbytes;
                } else if (entry.expected > 0) {
                    prog.totalBytes += entry.expected;
                }
            }
            publish(jobId, modelId, label, prog, 0, true);
            for (Entry entry : entries.values()) {
                checkActive(jobId);
                if (entry.complete) continue;
                ensureEntry(jobId, modelId, label, entry, prog, false);
            }

            // 3. Mark the bundle complete and write its manifest.
            checkActive(jobId);
            JSONObject manifest = new JSONObject();
            manifest.put("modelId", modelId);
            manifest.put("label", label);
            manifest.put("modelUrl", modelUrl);
            manifest.put("complete", true);
            JSONArray files = new JSONArray();
            for (Entry entry : entries.values()) {
                JSONObject file = new JSONObject();
                file.put("url", entry.url);
                file.put("scope", entry.scope);
                file.put("hash", entry.hash);
                file.put("nbytes", entry.nbytes);
                if (entry.contentType != null && !entry.contentType.isEmpty()) {
                    file.put("contentType", entry.contentType);
                }
                files.put(file);
            }
            manifest.put("files", files);
            TomoModelStore.writeManifest(this, modelId, manifest);
            long total = Math.max(prog.totalBytes, prog.doneBytes);
            TomoModelStore.writeStatus(
                this,
                makeStatus(modelId, label, "complete", prog.doneBytes, total, "Files downloaded. Saving model…", "").toString()
            );
            running = false;
            try {
                stopForeground(true);
            } catch (Exception ignored) {
                // Already stopped.
            }
            postDone(label, "Saving " + label + "…", "Files downloaded. Open Tomo to finish loading.");
            stopSelf();
        } catch (CancelledException cancelled) {
            // Cancel already wrote the cancelled status and stopped the service.
        } catch (Exception error) {
            if (jobId != jobSeq) return;
            String message = String.valueOf(error.getMessage() == null ? "Download failed." : error.getMessage());
            TomoModelStore.writeStatus(
                this,
                makeStatus(modelId, label, "error", 0, 0, "", message).toString()
            );
            running = false;
            try {
                stopForeground(true);
            } catch (Exception ignored) {
                // Already stopped.
            }
            postDone(label, label + " download stopped", "Open Tomo to try again.");
            stopSelf();
        }
    }

    private Entry addEntry(
        Map<String, Entry> entries,
        String scope,
        String url,
        long expected
    ) throws Exception {
        URL parsed = new URL(url);
        if (!"https".equals(parsed.getProtocol())) {
            throw new IOException("Model URL must use HTTPS.");
        }
        String normalized = parsed.toString();
        String key = scope + "|" + normalized;
        Entry existing = entries.get(key);
        if (existing != null) {
            if (existing.expected <= 0 && expected > 0) existing.expected = expected;
            return existing;
        }
        Entry entry = new Entry();
        entry.url = normalized;
        entry.scope = scope;
        entry.hash = TomoModelStore.sha256Hex(normalized);
        entry.expected = expected;
        entries.put(key, entry);
        return entry;
    }

    private static String resolve(String base, String relative) throws Exception {
        URL resolved = new URL(new URL(base), relative);
        if (!"https".equals(resolved.getProtocol())) {
            throw new IOException("Model URL must use HTTPS.");
        }
        return resolved.toString();
    }

    private byte[] ensureEntry(
        int jobId,
        String modelId,
        String label,
        Entry entry,
        Progress prog,
        boolean returnBytes
    ) throws Exception {
        File bin = TomoModelStore.binFile(this, modelId, entry.scope, entry.hash);
        File part = TomoModelStore.partFile(this, modelId, entry.scope, entry.hash);
        if (bin == null || part == null) throw new IOException("Bad model file path.");
        if (bin.isFile() && bin.length() > 0) {
            long size = bin.length();
            if (entry.expected <= 0 || size == entry.expected) {
                entry.nbytes = size;
                entry.complete = true;
                return returnBytes ? readBytes(bin) : null;
            }
            bin.delete();
        }
        File parent = bin.getParentFile();
        if (parent != null && !parent.exists()) parent.mkdirs();
        if (part.isFile() && entry.expected > 0 && part.length() == entry.expected) {
            if (bin.exists()) bin.delete();
            if (part.renameTo(bin)) {
                entry.nbytes = bin.length();
                entry.complete = true;
                if (prog != null && !prog.silent) {
                    prog.doneBytes += entry.nbytes;
                    publish(jobId, modelId, label, prog, 0, true);
                }
                return returnBytes ? readBytes(bin) : null;
            }
        }
        streamDownload(jobId, modelId, label, entry, part, prog);
        if (bin.exists()) bin.delete();
        if (!part.renameTo(bin)) {
            copyFile(part, bin);
            part.delete();
        }
        entry.nbytes = bin.length();
        if (entry.nbytes <= 0) {
            bin.delete();
            throw new IOException("Downloaded file is empty.");
        }
        if (entry.expected > 0 && entry.nbytes != entry.expected) {
            bin.delete();
            part.delete();
            throw new IOException("Downloaded file size does not match.");
        }
        entry.complete = true;
        if (prog != null && !prog.silent) {
            prog.doneBytes += entry.nbytes;
            if (entry.expected <= 0) {
                entry.expected = entry.nbytes;
                prog.totalBytes += entry.nbytes;
            }
            publish(jobId, modelId, label, prog, 0, true);
        }
        return returnBytes ? readBytes(bin) : null;
    }

    private void streamDownload(
        int jobId,
        String modelId,
        String label,
        Entry entry,
        File part,
        Progress prog
    ) throws Exception {
        Exception lastError = null;
        for (int attempt = 0; attempt < 4; attempt++) {
            checkActive(jobId);
            HttpURLConnection conn = null;
            FileOutputStream out = null;
            InputStream in = null;
            try {
                long have = part.isFile() ? part.length() : 0;
                if (entry.expected > 0 && have > entry.expected) {
                    part.delete();
                    have = 0;
                }
                if (entry.expected > 0 && have == entry.expected && have > 0) return;
                URL current = new URL(entry.url);
                if (!"https".equals(current.getProtocol())) {
                    throw new IOException("Model URL must use HTTPS.");
                }
                int code = 0;
                for (int hops = 0; hops < 6; hops++) {
                    conn = (HttpURLConnection) current.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(30000);
                    conn.setReadTimeout(60000);
                    conn.setRequestMethod("GET");
                    conn.setRequestProperty("User-Agent", "Tomo-Android");
                    conn.setRequestProperty("Accept-Encoding", "identity");
                    if (have > 0) conn.setRequestProperty("Range", "bytes=" + have + "-");
                    synchronized (this) {
                        activeConnection = conn;
                    }
                    code = conn.getResponseCode();
                    if (
                        code == 301 || code == 302 || code == 303 ||
                        code == 307 || code == 308
                    ) {
                        String location = conn.getHeaderField("Location");
                        disconnect(conn);
                        conn = null;
                        if (location == null) throw new IOException("Bad redirect from server.");
                        URL next = new URL(current, location);
                        if (!"https".equals(next.getProtocol())) {
                            throw new IOException("Unsafe redirect from server.");
                        }
                        current = next;
                        continue;
                    }
                    break;
                }
                if (conn == null) throw new IOException("Too many redirects.");
                if (code == 416) {
                    disconnect(conn);
                    conn = null;
                    part.delete();
                    continue;
                }
                if (code != 200 && code != 206) {
                    throw new IOException("Server error " + code);
                }
                boolean append = code == 206 && have > 0;
                if (code == 200 && have > 0) have = 0;
                long contentLength = conn.getContentLengthLong();
                String contentType = conn.getContentType();
                if (contentType != null && !contentType.isEmpty()) {
                    entry.contentType = contentType;
                }
                long totalExpected = -1;
                if (contentLength >= 0) totalExpected = append ? have + contentLength : contentLength;
                if (entry.expected <= 0 && totalExpected > 0) {
                    entry.expected = totalExpected;
                    if (prog != null && !prog.silent) prog.totalBytes += totalExpected;
                }
                File parent = part.getParentFile();
                if (parent != null && !parent.exists()) parent.mkdirs();
                out = new FileOutputStream(part, append);
                in = conn.getInputStream();
                byte[] buffer = new byte[64 * 1024];
                long writtenThis = 0;
                int read;
                while ((read = in.read(buffer)) != -1) {
                    checkActive(jobId);
                    out.write(buffer, 0, read);
                    writtenThis += read;
                    long bytesSoFar = (append ? have : 0) + writtenThis;
                    if (prog != null && !prog.silent) {
                        publish(jobId, modelId, label, prog, bytesSoFar, false);
                    }
                }
                out.flush();
                closeQuietly(out);
                out = null;
                closeQuietly(in);
                in = null;
                disconnect(conn);
                conn = null;
                if (contentLength >= 0 && writtenThis != contentLength) {
                    throw new IOException("Download was cut off.");
                }
                if (!part.isFile() || part.length() == 0) {
                    throw new IOException("Downloaded file is empty.");
                }
                return;
            } catch (CancelledException cancelled) {
                closeQuietly(in);
                closeQuietly(out);
                disconnect(conn);
                throw cancelled;
            } catch (Exception error) {
                closeQuietly(in);
                closeQuietly(out);
                disconnect(conn);
                lastError = error;
                checkActive(jobId);
                if (attempt < 3) {
                    try {
                        Thread.sleep(1500L * (attempt + 1));
                    } catch (InterruptedException interrupted) {
                        Thread.currentThread().interrupt();
                        throw new CancelledException();
                    }
                }
            }
        }
        if (lastError != null) throw lastError;
        throw new IOException("Download failed.");
    }

    private void publish(
        int jobId,
        String modelId,
        String label,
        Progress prog,
        long currentBytes,
        boolean force
    ) {
        if (jobId != jobSeq || prog == null || prog.silent) return;
        long now = System.currentTimeMillis();
        if (!force && now - lastPublishAt < 300) return;
        lastPublishAt = now;
        long done = prog.doneBytes + Math.max(0, currentBytes);
        long total = Math.max(prog.totalBytes, done);
        boolean indeterminate = total <= 0;
        int pct = indeterminate ? 0 : (int) Math.min(100, done * 100 / total);
        String text = indeterminate
            ? (prog.text.isEmpty() ? "Preparing…" : prog.text)
            : (prog.text.isEmpty() ? pct + "%" : prog.text + " " + pct + "%");
        try {
            NotificationManagerCompat.from(this).notify(
                NOTIF_ID,
                buildProgress(this, label + " downloading", pct, indeterminate)
            );
        } catch (Exception ignored) {
            // Notification permission denied; the download still runs.
        }
        TomoModelStore.writeStatus(
            this,
            makeStatus(modelId, label, "downloading", done, total, text, "").toString()
        );
    }

    private void postDone(String label, String title, String body) {
        ensureChannel(this);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(getApplicationInfo().icon)
            .setContentTitle(title)
            .setContentText(body)
            .setOngoing(false)
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT);
        PendingIntent contentIntent = openAppIntent(this);
        if (contentIntent != null) builder.setContentIntent(contentIntent);
        try {
            NotificationManagerCompat.from(this).notify(NOTIF_DONE_ID, builder.build());
        } catch (Exception ignored) {
            // Notification permission was not granted.
        }
    }

    private static byte[] readBytes(File file) throws IOException {
        try (FileInputStream in = new FileInputStream(file)) {
            long length = file.length();
            if (length > 16 * 1024 * 1024) {
                throw new IOException("Model JSON file is too large.");
            }
            byte[] data = new byte[(int) length];
            int offset = 0;
            while (offset < data.length) {
                int read = in.read(data, offset, data.length - offset);
                if (read < 0) break;
                offset += read;
            }
            if (offset != data.length) throw new IOException("Short read from model file.");
            return data;
        }
    }

    private static void copyFile(File source, File target) throws IOException {
        try (
            FileInputStream in = new FileInputStream(source);
            FileOutputStream out = new FileOutputStream(target, false)
        ) {
            byte[] buffer = new byte[64 * 1024];
            int read;
            while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
            out.getFD().sync();
        }
    }
}
