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
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "TomoUpdater")
public class TomoUpdaterPlugin extends Plugin {

    private static final String PREFS = "tomo_ota";
    private static final String KEY_BUILD = "ota_build";
    private static final String KEY_BUILD_TIME = "ota_build_time";
    private static final String ACTIVE_DIR = "ota_active";
    private static final String STAGING_DIR = "ota_staging";
    private static final String ORIGIN = "https://tomokitchen.vercel.app";
    private static final int MAX_MANIFEST_BYTES = 512 * 1024;
    private static final int MAX_FILE_BYTES = 12 * 1024 * 1024;
    private static final int MAX_TOTAL_BYTES = 80 * 1024 * 1024;
    private static final int MAX_FILES = 400;
    private static final Pattern SAFE_REL_PATH =
        Pattern.compile("^[A-Za-z0-9][A-Za-z0-9._/-]*$");
    private static final AtomicBoolean SYNCING = new AtomicBoolean(false);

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

    // Downloads a fixed-origin URL with a hard byte limit. Same-origin
    // redirects are followed up to 3 hops, but any redirect to another host
    // is refused.
    private static byte[] downloadBytes(String urlStr, int maxBytes) throws Exception {
        String current = urlStr;
        for (int hop = 0; hop <= 3; hop++) {
            if (current == null || !current.startsWith(ORIGIN + "/")) {
                throw new Exception("Blocked non-Tomo URL");
            }
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(25000);
            conn.setUseCaches(false);
            conn.setInstanceFollowRedirects(false);
            conn.setRequestProperty("Cache-Control", "no-cache");
            conn.setRequestProperty("Accept-Encoding", "identity");
            try {
                int code = conn.getResponseCode();
                if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                    String location = conn.getHeaderField("Location");
                    if (location == null || location.isEmpty()) {
                        throw new Exception("Redirect without location for " + current);
                    }
                    String next = new URL(current).toURI().resolve(location).toString();
                    if (!next.startsWith(ORIGIN + "/")) {
                        throw new Exception("Blocked redirect to " + location);
                    }
                    current = next;
                    continue;
                }
                if (code < 200 || code >= 300) {
                    throw new Exception("HTTP " + code + " for " + current);
                }
                long declared = conn.getContentLengthLong();
                if (declared > maxBytes) {
                    throw new Exception("File too large: " + current);
                }
                try (InputStream in = conn.getInputStream()) {
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    byte[] buf = new byte[16384];
                    int n;
                    int total = 0;
                    while ((n = in.read(buf)) != -1) {
                        total += n;
                        if (total > maxBytes) {
                            throw new Exception("File exceeds size cap: " + current);
                        }
                        out.write(buf, 0, n);
                    }
                    return out.toByteArray();
                }
            } finally {
                conn.disconnect();
            }
        }
        throw new Exception("Too many redirects for " + urlStr);
    }

    // Returns a safe relative path or throws. Rejects traversal, backslashes,
    // percent-encoding, empty path segments and any path outside allowed chars.
    private static String safeRelativePath(String relPath) throws Exception {
        if (relPath == null) throw new Exception("Missing file path");
        String clean = relPath.startsWith("/") ? relPath.substring(1) : relPath;
        if (clean.isEmpty() || clean.length() > 240) {
            throw new Exception("Invalid file path");
        }
        if (clean.contains("\\") || clean.contains("..") || clean.contains("%") || clean.contains("//")) {
            throw new Exception("Invalid file path: " + relPath);
        }
        if (!SAFE_REL_PATH.matcher(clean).matches()) {
            throw new Exception("Invalid file path: " + relPath);
        }
        return clean;
    }

    @PluginMethod
    public void syncUpdate(PluginCall call) {
        if (!SYNCING.compareAndSet(false, true)) {
            call.reject("Update already running");
            return;
        }
        // The origin is fixed in code. Any origin passed by the caller is ignored.
        new Thread(() -> {
            Context context = getContext();
            File staging = new File(context.getFilesDir(), STAGING_DIR);
            File active = new File(context.getFilesDir(), ACTIVE_DIR);
            try {
                deleteRecursive(staging);
                if (!staging.mkdirs()) {
                    throw new Exception("Could not create staging directory");
                }
                final String stagingRoot = staging.getCanonicalPath() + File.separator;

                byte[] manifestBytes = downloadBytes(
                    ORIGIN + "/version.json?t=" + System.currentTimeMillis(),
                    MAX_MANIFEST_BYTES
                );
                String manifestText = new String(manifestBytes, StandardCharsets.UTF_8);
                JSONObject manifest = new JSONObject(manifestText);
                String build = manifest.optString("build", "");
                long buildTime = manifest.optLong("buildTime", 0L);
                JSONArray files = manifest.optJSONArray("files");

                if (build.isEmpty() || build.length() > 80 || buildTime <= 0L ||
                        files == null || files.length() == 0) {
                    throw new Exception("Invalid remote version manifest");
                }
                if (files.length() > MAX_FILES) {
                    throw new Exception("Too many files in update");
                }

                long totalBytes = manifestBytes.length;
                boolean hasIndex = false;
                for (int i = 0; i < files.length(); i++) {
                    String cleanRel = safeRelativePath(files.getString(i));
                    byte[] data = downloadBytes(
                        ORIGIN + "/" + cleanRel,
                        MAX_FILE_BYTES
                    );
                    totalBytes += data.length;
                    if (totalBytes > MAX_TOTAL_BYTES) {
                        throw new Exception("Update exceeds total size cap");
                    }
                    File dest = new File(staging, cleanRel);
                    if (!dest.getCanonicalPath().startsWith(stagingRoot)) {
                        throw new Exception("Invalid file path: " + cleanRel);
                    }
                    File parent = dest.getParentFile();
                    if (parent != null && !parent.exists() && !parent.mkdirs()) {
                        throw new Exception("Could not create folder for " + cleanRel);
                    }
                    try (FileOutputStream fos = new FileOutputStream(dest)) {
                        fos.write(data);
                    }
                    if ("index.html".equals(cleanRel)) hasIndex = true;
                }

                File versionDest = new File(staging, "version.json");
                try (FileOutputStream fos = new FileOutputStream(versionDest)) {
                    fos.write(manifestBytes);
                }

                File indexCheck = new File(staging, "index.html");
                if (!hasIndex || !indexCheck.exists() || indexCheck.length() == 0) {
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
                        com.getcapacitor.Bridge bridge = getBridge();
                        // Switch the local server without its automatic plain `/`
                        // load, then load with a cache-busting query so an old
                        // service worker cache cannot serve the previous index.html.
                        bridge.getLocalServer().hostFiles(active.getAbsolutePath());
                        call.resolve(ret);
                        String base = bridge.getLocalUrl();
                        String url = base == null || base.isEmpty()
                            ? null
                            : (base.endsWith("/") ? base : base + "/") +
                                "?tomo=" + System.currentTimeMillis();
                        if (url != null) {
                            bridge.getWebView().loadUrl(url);
                        } else {
                            bridge.reload();
                        }
                    });
                } else {
                    call.resolve(ret);
                }
            } catch (Exception e) {
                deleteRecursive(staging);
                call.reject(e.getMessage() != null ? e.getMessage() : "Update sync failed");
            } finally {
                SYNCING.set(false);
            }
        }).start();
    }
}
