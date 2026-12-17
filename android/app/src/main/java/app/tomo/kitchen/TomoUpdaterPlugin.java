package app.tomo.kitchen;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "TomoUpdater")
public class TomoUpdaterPlugin extends Plugin {

    private static final String PREFS = "tomo_ota";
    private static final String KEY_BUILD = "ota_build";
    private static final String KEY_BUILD_TIME = "ota_build_time";
    private static final String ACTIVE_DIR = "ota_active";
    private static final String STAGING_DIR = "ota_staging";
    private static final String DEFAULT_ORIGIN = "https://tomokitchen.vercel.app";

    public static File resolveActiveOtaDir(Context context) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            long otaTime = prefs.getLong(KEY_BUILD_TIME, 0L);
            if (otaTime <= 0L) return null;

            long bundledTime = readBundledBuildTime(context);
            File activeDir = new File(context.getFilesDir(), ACTIVE_DIR);
            File indexFile = new File(activeDir, "index.html");

            if (bundledTime >= otaTime || !indexFile.exists()) {
                deleteRecursive(activeDir);
                prefs.edit().clear().apply();
                return null;
            }
            return activeDir;
        } catch (Exception ignored) {
            return null;
        }
    }

    private static long readBundledBuildTime(Context context) {
        try (InputStream in = context.getAssets().open("public/version.json")) {
            String raw = readUtf8(in);
            JSONObject obj = new JSONObject(raw);
            return obj.optLong("buildTime", 0L);
        } catch (Exception ignored) {
            return 0L;
        }
    }

    private static String readUtf8(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) != -1) {
            out.write(buf, 0, n);
        }
        return out.toString(StandardCharsets.UTF_8.name());
    }

    private static void deleteRecursive(File target) {
        if (target == null || !target.exists()) return;
        if (target.isDirectory()) {
            File[] children = target.listFiles();
            if (children != null) {
                for (File child : children) deleteRecursive(child);
            }
        }
        //noinspection ResultOfMethodCallIgnored
        target.delete();
    }

    private static byte[] downloadBytes(String urlStr) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(25000);
        conn.setUseCaches(false);
        conn.setRequestProperty("Cache-Control", "no-cache");
        try {
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) {
                throw new Exception("HTTP " + code + " for " + urlStr);
            }
            try (InputStream in = conn.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[16384];
                int n;
                while ((n = in.read(buf)) != -1) {
                    out.write(buf, 0, n);
                }
                return out.toByteArray();
            }
        } finally {
            conn.disconnect();
        }
    }

    @PluginMethod
    public void syncUpdate(PluginCall call) {
        final String origin = call.getString("origin", DEFAULT_ORIGIN);
        new Thread(() -> {
            Context context = getContext();
            File staging = new File(context.getFilesDir(), STAGING_DIR);
            File active = new File(context.getFilesDir(), ACTIVE_DIR);
            try {
                deleteRecursive(staging);
                if (!staging.mkdirs()) {
                    throw new Exception("Could not create staging directory");
                }

                byte[] manifestBytes = downloadBytes(origin + "/version.json?t=" + System.currentTimeMillis());
                String manifestText = new String(manifestBytes, StandardCharsets.UTF_8);
                JSONObject manifest = new JSONObject(manifestText);
                String build = manifest.optString("build", "");
                long buildTime = manifest.optLong("buildTime", System.currentTimeMillis());
                JSONArray files = manifest.optJSONArray("files");

                if (build.isEmpty() || files == null || files.length() == 0) {
                    throw new Exception("Invalid remote version manifest");
                }

                for (int i = 0; i < files.length(); i++) {
                    String relPath = files.getString(i);
                    if (relPath == null || relPath.isEmpty() || relPath.contains("..")) continue;
                    String cleanRel = relPath.startsWith("/") ? relPath.substring(1) : relPath;
                    if (cleanRel.isEmpty()) continue;

                    byte[] data = downloadBytes(origin + "/" + cleanRel);
                    File dest = new File(staging, cleanRel);
                    File parent = dest.getParentFile();
                    if (parent != null && !parent.exists() && !parent.mkdirs()) {
                        throw new Exception("Could not create folder for " + cleanRel);
                    }
                    try (FileOutputStream fos = new FileOutputStream(dest)) {
                        fos.write(data);
                    }
                }

                File versionDest = new File(staging, "version.json");
                try (FileOutputStream fos = new FileOutputStream(versionDest)) {
                    fos.write(manifestBytes);
                }

                File indexCheck = new File(staging, "index.html");
                if (!indexCheck.exists() || indexCheck.length() == 0) {
                    throw new Exception("Downloaded bundle missing index.html");
                }

                deleteRecursive(active);
                if (!staging.renameTo(active)) {
                    throw new Exception("Could not activate downloaded bundle");
                }

                SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                prefs.edit()
                    .putString(KEY_BUILD, build)
                    .putLong(KEY_BUILD_TIME, buildTime)
                    .apply();

                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("build", build);

                if (getActivity() != null && getBridge() != null) {
                    getActivity().runOnUiThread(() -> {
                        getBridge().setServerBasePath(active.getAbsolutePath());
                        call.resolve(ret);
                    });
                } else {
                    call.resolve(ret);
                }
            } catch (Exception e) {
                deleteRecursive(staging);
                call.reject(e.getMessage() != null ? e.getMessage() : "Update sync failed");
            }
        }).start();
    }
}
