package app.tomo.kitchen;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import org.json.JSONObject;

// Files and small state records for the native Tomo Model download.
// Each downloaded file is stored by the SHA-256 of its URL, the same key
// WebLLM uses for its OPFS cache, so JS can copy it into the exact place
// WebLLM expects without downloading it again.
final class TomoModelStore {

    private static final String PREFS = "tomo_model_download";
    private static final String STATUS_KEY = "status";

    private TomoModelStore() {}

    static String sha256Hex(String text) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(text.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                sb.append(String.format(Locale.US, "%02x", b));
            }
            return sb.toString();
        } catch (Exception error) {
            throw new IllegalStateException("SHA-256 unavailable", error);
        }
    }

    static boolean isSafeModelId(String id) {
        return id != null && id.matches("[A-Za-z0-9._-]{1,120}") && !id.contains("..");
    }

    static boolean isSafeScope(String scope) {
        return "model".equals(scope) || "config".equals(scope) || "wasm".equals(scope);
    }

    static boolean isSafeHash(String hash) {
        return hash != null && hash.matches("[a-f0-9]{64}");
    }

    static File rootDir(Context context) {
        return new File(context.getFilesDir(), "model_store");
    }

    static File modelDir(Context context, String modelId) {
        if (!isSafeModelId(modelId)) return null;
        return new File(rootDir(context), modelId);
    }

    static File binFile(Context context, String modelId, String scope, String hash) {
        File dir = scopeDir(context, modelId, scope);
        if (dir == null || !isSafeHash(hash)) return null;
        return new File(dir, hash + ".bin");
    }

    static File partFile(Context context, String modelId, String scope, String hash) {
        File dir = scopeDir(context, modelId, scope);
        if (dir == null || !isSafeHash(hash)) return null;
        return new File(dir, hash + ".bin.part");
    }

    private static File scopeDir(Context context, String modelId, String scope) {
        if (!isSafeScope(scope)) return null;
        File dir = modelDir(context, modelId);
        return dir == null ? null : new File(dir, scope);
    }

    static File manifestFile(Context context, String modelId) {
        File dir = modelDir(context, modelId);
        return dir == null ? null : new File(dir, "manifest.json");
    }

    static JSONObject readManifest(Context context, String modelId) {
        File file = manifestFile(context, modelId);
        if (file == null || !file.isFile()) return null;
        try {
            return new JSONObject(readText(file));
        } catch (Exception error) {
            return null;
        }
    }

    static void writeManifest(Context context, String modelId, JSONObject manifest) {
        File file = manifestFile(context, modelId);
        if (file == null) return;
        File parent = file.getParentFile();
        if (parent != null && !parent.exists()) parent.mkdirs();
        File temp = new File(parent, "manifest.json.tmp");
        try {
            writeText(temp, manifest.toString());
            if (file.exists()) file.delete();
            if (!temp.renameTo(file)) {
                writeText(file, manifest.toString());
                temp.delete();
            }
        } catch (Exception ignored) {
            // Manifest write failure is reported by the next status check.
        }
    }

    static String readStatus(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        return prefs.getString(STATUS_KEY, null);
    }

    static void writeStatus(Context context, String json) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit().putString(STATUS_KEY, json).apply();
    }

    static void clearStatus(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit().remove(STATUS_KEY).apply();
    }

    static void discardBundle(Context context, String modelId) {
        File dir = modelDir(context, modelId);
        if (dir != null) deleteRecursive(dir);
    }

    static void deletePartFiles(Context context, String modelId) {
        File dir = modelDir(context, modelId);
        if (dir == null || !dir.isDirectory()) return;
        File[] scopes = dir.listFiles();
        if (scopes == null) return;
        for (File scope : scopes) {
            if (!scope.isDirectory()) continue;
            File[] files = scope.listFiles();
            if (files == null) continue;
            for (File file : files) {
                if (file.getName().endsWith(".part")) file.delete();
            }
        }
    }

    static void deleteRecursive(File file) {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) {
                for (File child : children) deleteRecursive(child);
            }
        }
        file.delete();
    }

    static String readText(File file) throws Exception {
        try (FileInputStream in = new FileInputStream(file)) {
            byte[] data = new byte[(int) Math.min(file.length(), 16 * 1024 * 1024)];
            int offset = 0;
            while (offset < data.length) {
                int read = in.read(data, offset, data.length - offset);
                if (read < 0) break;
                offset += read;
            }
            return new String(data, 0, offset, StandardCharsets.UTF_8);
        }
    }

    static void writeText(File file, String text) throws Exception {
        try (FileOutputStream out = new FileOutputStream(file, false)) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        }
    }
}
