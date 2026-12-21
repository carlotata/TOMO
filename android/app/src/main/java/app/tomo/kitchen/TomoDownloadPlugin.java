package app.tomo.kitchen;

import android.app.NotificationManager;
import android.content.Context;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.RandomAccessFile;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "TomoDownload")
public class TomoDownloadPlugin extends Plugin {

    private static final int MAX_CHUNK = 1024 * 1024;

    // Starts the native foreground-service download. The service fetches the
    // model files itself (no WebView JS) and stores them for OPFS import.
    @PluginMethod
    public void start(PluginCall call) {
        Context ctx = getContext();
        String modelId = call.getString("modelId", "");
        String label = call.getString("label", "Tomo Model");
        String modelUrl = call.getString("modelUrl", "");
        String modelLibUrl = call.getString("modelLibUrl", "");
        String modelManifest = call.getString("modelManifest", "");
        if (
            modelId == null || modelId.isEmpty() ||
            !TomoModelStore.isSafeModelId(modelId) ||
            modelUrl == null || modelUrl.isEmpty() ||
            modelLibUrl == null || modelLibUrl.isEmpty()
        ) {
            call.reject("Missing model download details.");
            return;
        }
        // Write the first status now. Android starts the service a little
        // later, and JS polls at once; without this it read an empty or old
        // (cancelled / error) status and reported a failed download.
        try {
            JSONObject first = new JSONObject();
            first.put("modelId", modelId);
            first.put("label", label == null ? "Tomo Model" : label);
            first.put("phase", "downloading");
            first.put("doneBytes", 0);
            first.put("totalBytes", 0);
            first.put("text", "Starting download…");
            first.put("error", "");
            first.put("updatedAt", System.currentTimeMillis());
            TomoModelStore.writeStatus(ctx, first.toString());
        } catch (Exception ignored) {
            // Status is best-effort; the service writes its own.
        }
        try {
            TomoDownloadService.startDownload(
                ctx,
                modelId,
                label == null ? "Tomo Model" : label,
                modelUrl,
                modelLibUrl,
                modelManifest == null ? "" : modelManifest
            );
        } catch (Exception error) {
            call.reject("Could not start the download service: " + error.getMessage());
            return;
        }
        JSObject ret = new JSObject();
        ret.put("started", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        Context ctx = getContext();
        JSObject ret = new JSObject();
        String raw = TomoModelStore.readStatus(ctx);
        if (raw == null || raw.isEmpty()) {
            ret.put("phase", "idle");
            call.resolve(ret);
            return;
        }
        try {
            JSONObject st = new JSONObject(raw);
            String phase = st.optString("phase", "idle");
            long updatedAt = st.optLong("updatedAt", 0);
            if (
                "downloading".equals(phase) &&
                !TomoDownloadService.isRunning() &&
                System.currentTimeMillis() - updatedAt > 20000
            ) {
                phase = "error";
                ret.put("error", "The download stopped. Tap to try again.");
            } else {
                ret.put("error", st.optString("error", ""));
            }
            ret.put("phase", phase);
            ret.put("modelId", st.optString("modelId", ""));
            ret.put("label", st.optString("label", ""));
            ret.put("doneBytes", st.optLong("doneBytes", 0));
            ret.put("totalBytes", st.optLong("totalBytes", 0));
            ret.put("text", st.optString("text", ""));
        } catch (Exception error) {
            ret.put("phase", "idle");
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        Context ctx = getContext();
        TomoDownloadService.stop(ctx);
        NotificationManager nm =
            (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(TomoDownloadService.NOTIF_ID);
        call.resolve();
    }

    @PluginMethod
    public void getBundle(PluginCall call) {
        Context ctx = getContext();
        String modelId = call.getString("modelId", "");
        JSObject ret = new JSObject();
        ret.put("complete", false);
        ret.put("files", new JSArray());
        JSONObject manifest = TomoModelStore.readManifest(ctx, modelId);
        if (manifest == null || !manifest.optBoolean("complete", false)) {
            call.resolve(ret);
            return;
        }
        JSONArray rawFiles = manifest.optJSONArray("files");
        JSArray files = new JSArray();
        if (rawFiles != null) {
            for (int i = 0; i < rawFiles.length(); i++) {
                JSONObject file = rawFiles.optJSONObject(i);
                if (file == null) continue;
                JSObject item = new JSObject();
                item.put("url", file.optString("url", ""));
                item.put("scope", file.optString("scope", ""));
                item.put("hash", file.optString("hash", ""));
                item.put("nbytes", file.optLong("nbytes", 0));
                item.put("contentType", file.optString("contentType", ""));
                files.put(item);
            }
        }
        ret.put("complete", files.length() > 0);
        ret.put("modelId", modelId);
        ret.put("files", files);
        call.resolve(ret);
    }

    // Returns a base64 chunk of one downloaded file so JS can stream it into
    // the WebLLM OPFS cache.
    @PluginMethod
    public void readChunk(PluginCall call) {
        Context ctx = getContext();
        String modelId = call.getString("modelId", "");
        String scope = call.getString("scope", "");
        String hash = call.getString("hash", "");
        Long offsetValue = call.getLong("offset", 0L);
        Integer lengthValue = call.getInt("length", 262144);
        long offset = offsetValue == null ? 0L : offsetValue;
        int length = lengthValue == null ? 262144 : lengthValue;
        if (offset < 0) {
            call.reject("Bad offset.");
            return;
        }
        if (length <= 0) length = 262144;
        if (length > MAX_CHUNK) length = MAX_CHUNK;
        File file = TomoModelStore.binFile(ctx, modelId, scope, hash);
        if (file == null || !file.isFile()) {
            call.reject("Model file not found.");
            return;
        }
        try (RandomAccessFile raf = new RandomAccessFile(file, "r")) {
            long size = raf.length();
            JSObject ret = new JSObject();
            ret.put("size", size);
            if (offset >= size) {
                ret.put("data", "");
                ret.put("eof", true);
                call.resolve(ret);
                return;
            }
            int toRead = (int) Math.min((long) length, size - offset);
            byte[] buffer = new byte[toRead];
            raf.seek(offset);
            raf.readFully(buffer, 0, toRead);
            ret.put("data", Base64.encodeToString(buffer, Base64.NO_WRAP));
            ret.put("eof", offset + toRead >= size);
            call.resolve(ret);
        } catch (Exception error) {
            call.reject("Could not read model file: " + error.getMessage());
        }
    }

    // Deletes the native copy after JS imported it into OPFS (or on delete).
    @PluginMethod
    public void discard(PluginCall call) {
        Context ctx = getContext();
        String modelId = call.getString("modelId", "");
        TomoModelStore.discardBundle(ctx, modelId);
        if (!TomoDownloadService.isRunning()) {
            String raw = TomoModelStore.readStatus(ctx);
            if (raw != null) {
                try {
                    JSONObject st = new JSONObject(raw);
                    if (modelId != null && modelId.equals(st.optString("modelId", ""))) {
                        TomoModelStore.clearStatus(ctx);
                    }
                } catch (Exception ignored) {
                    // Keep the old status if it is unreadable.
                }
            }
        }
        call.resolve();
    }

    // Legacy notification helpers used by older web bundles.
    @PluginMethod
    public void showProgress(PluginCall call) {
        Context ctx = getContext();
        TomoDownloadService.ensureChannel(ctx);
        String title = call.getString("title", "Downloading Tomo Model");
        Integer progress = call.getInt("progress", 0);
        Boolean indeterminate = call.getBoolean("indeterminate", false);
        int pct = progress != null ? progress : 0;
        boolean ind = indeterminate != null && indeterminate;
        try {
            TomoDownloadService.startOrUpdate(ctx, title, pct, ind);
        } catch (Exception error) {
            // Ignore; notification is best-effort.
        }
        call.resolve();
    }

    @PluginMethod
    public void complete(PluginCall call) {
        Context ctx = getContext();
        TomoDownloadService.ensureChannel(ctx);
        String title = call.getString("title", "Tomo Model ready");
        String body = call.getString("body", "Offline answers are now available.");
        TomoDownloadService.stop(ctx);
        NotificationManager nm =
            (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(TomoDownloadService.NOTIF_ID);
        androidx.core.app.NotificationCompat.Builder builder =
            new androidx.core.app.NotificationCompat.Builder(ctx, TomoDownloadService.CHANNEL_ID)
                .setSmallIcon(ctx.getApplicationInfo().icon)
                .setContentTitle(title)
                .setContentText(body)
                .setOngoing(false)
                .setAutoCancel(true)
                .setCategory(androidx.core.app.NotificationCompat.CATEGORY_STATUS)
                .setPriority(androidx.core.app.NotificationCompat.PRIORITY_DEFAULT);
        android.app.PendingIntent contentIntent = TomoDownloadService.openAppIntent(ctx);
        if (contentIntent != null) builder.setContentIntent(contentIntent);
        try {
            androidx.core.app.NotificationManagerCompat.from(ctx).notify(
                TomoDownloadService.NOTIF_DONE_ID,
                builder.build()
            );
        } catch (SecurityException ignored) {
            // Notification permission was not granted.
        }
        call.resolve();
    }

    @PluginMethod
    public void dismiss(PluginCall call) {
        Context ctx = getContext();
        TomoDownloadService.stop(ctx);
        NotificationManager nm =
            (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.cancel(TomoDownloadService.NOTIF_ID);
            nm.cancel(TomoDownloadService.NOTIF_DONE_ID);
        }
        call.resolve();
    }

    @PluginMethod
    public void isNative(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("value", true);
        call.resolve(ret);
    }
}
