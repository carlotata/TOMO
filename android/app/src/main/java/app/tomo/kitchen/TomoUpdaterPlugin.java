package app.tomo.kitchen;

import android.content.Context;
import android.os.Build;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "TomoUpdater")
public class TomoUpdaterPlugin extends Plugin {

    private static final String PREFS = "tomo_ota";
    private static final String KEY_BUILD = "ota_build";
    private static final String KEY_BUILD_TIME = "ota_build_time";
    private static final String KEY_PENDING_RESTART = "pending_restart";
    private static final String ACTIVE_DIR = "ota_active";
    private static final String STAGING_DIR = "ota_staging";
    private static final String ORIGIN = "https://tomokitchen.vercel.app";
    private static final int MAX_MANIFEST_BYTES = 512 * 1024;
    private static final int MAX_FILE_BYTES = 12 * 1024 * 1024;
    private static final int MAX_TOTAL_BYTES = 80 * 1024 * 1024;
    private static final int MAX_FILES = 400;
    private static final Pattern SAFE_REL_PATH =
        Pattern.compile("^[A-Za-z0-9][A-Za-z0-9._/-]*$");
    private static final Pattern INDEX_ASSET =
        Pattern.compile("/assets/[A-Za-z0-9_.-]+");
    private static final Pattern REF_ATTR =
        Pattern.compile("(?:src|href)=\"(/[^\"?#]+)\"");
    private static final Pattern REL_JS_IMPORT =
        Pattern.compile("[\"'`]\\./([A-Za-z0-9_.-]+\\.js)[\"'`]");
    private static final long MAX_VALIDATE_JS_BYTES = 4L * 1024L * 1024L;
    private static final AtomicBoolean SYNCING = new AtomicBoolean(false);

    // Live progress for the updating screen. getProgress() reads these while
    // syncUpdate() downloads on its background thread.
    private static volatile boolean PROGRESS_RUNNING = false;
    private static volatile String PROGRESS_PHASE = "idle";
    private static volatile int PROGRESS_FILES_DONE = 0;
    private static volatile int PROGRESS_FILES_TOTAL = 0;
    private static volatile long PROGRESS_BYTES = 0L;

    private static JSONObject readBundleManifest(File dir) {
        try (InputStream in = new FileInputStream(new File(dir, "version.json"))) {
            return new JSONObject(readUtf8(in));
        } catch (Exception ignored) {
            return null;
        }
    }

    private static String readFileText(File file) throws Exception {
        try (InputStream in = new FileInputStream(file)) {
            return readUtf8(in);
        }
    }

    // A bundle is usable only when every file listed in its manifest exists,
    // every asset index.html points at is part of that manifest, and a JS
    // chunk carries the manifest build. This rejects a bundle downloaded while
    // the live site redeployed, so an out-of-date index can never replace the
    // working app with a white screen.
    private static boolean isCompleteBundle(File dir, String expectedBuild, long expectedTime) {
        try {
            if (dir == null || !dir.isDirectory()) return false;
            File index = new File(dir, "index.html");
            if (!index.isFile() || index.length() == 0L) return false;

            JSONObject manifest = readBundleManifest(dir);
            if (manifest == null) return false;
            String build = manifest.optString("build", "");
            long buildTime = manifest.optLong("buildTime", 0L);
            if (build.isEmpty() || buildTime <= 0L) return false;
            if (expectedBuild != null && !expectedBuild.isEmpty() && !expectedBuild.equals(build)) {
                return false;
            }
            if (expectedTime > 0L && buildTime != expectedTime) return false;

            JSONArray files = manifest.optJSONArray("files");
            if (files == null || files.length() == 0 || files.length() > MAX_FILES) {
                return false;
            }
            Set<String> relSet = new HashSet<>();
            for (int i = 0; i < files.length(); i++) {
                String rel = safeRelativePath(files.getString(i));
                File file = new File(dir, rel);
                if (!file.isFile() || file.length() == 0L) return false;
                relSet.add(rel);
            }
            if (!relSet.contains("index.html")) return false;

            String html = readFileText(index);
            if (html.isEmpty()) return false;

            Matcher refMatcher = REF_ATTR.matcher(html);
            while (refMatcher.find()) {
                String ref = refMatcher.group(1);
                if (!ref.startsWith("/assets/") && !ref.contains(".")) continue;
                String rel = safeRelativePath(ref);
                if (!relSet.contains(rel)) return false;
            }
            // Catches the inline workspace preload path as well as tags.
            Matcher assetMatcher = INDEX_ASSET.matcher(html);
            while (assetMatcher.find()) {
                String rel = safeRelativePath(assetMatcher.group());
                if (!relSet.contains(rel)) return false;
            }

            boolean buildFound = false;
            for (String rel : relSet) {
                if (!rel.endsWith(".js")) continue;
                File file = new File(dir, rel);
                if ((long) file.length() > MAX_VALIDATE_JS_BYTES) continue;
                String js = readFileText(file);
                // Every relative JS import (for example the lazy WebLLM
                // library chunk) must be part of the bundle.
                Matcher importMatcher = REL_JS_IMPORT.matcher(js);
                while (importMatcher.find()) {
                    String imported = importMatcher.group(1);
                    int slash = rel.lastIndexOf('/');
                    String sibling = slash >= 0 ? rel.substring(0, slash + 1) + imported : imported;
                    if (!relSet.contains(sibling)) return false;
                }
                if (!buildFound && js.contains(build)) buildFound = true;
            }
            return buildFound;
        } catch (Exception ignored) {
            return false;
        }
    }

    // Mark that a downloaded update still needs a restart to take effect.
    // Used when the app is backgrounded or on another screen during sync.
    public static void markPendingRestart(Context context) {
        try {
            // commit() is synchronous, so the flag is on disk before any
            // recreate() that depends on it.
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putBoolean(KEY_PENDING_RESTART, true).commit();
        } catch (Exception ignored) {
        }
    }

    public static boolean isPendingRestart(Context context) {
        try {
            return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .getBoolean(KEY_PENDING_RESTART, false);
        } catch (Exception ignored) {
            return false;
        }
    }

    public static void clearPendingRestart(Context context) {
        try {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putBoolean(KEY_PENDING_RESTART, false).commit();
        } catch (Exception ignored) {
        }
    }

    public static File resolveActiveOtaDir(Context context) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            long otaTime = prefs.getLong(KEY_BUILD_TIME, 0L);
            if (otaTime <= 0L) return null;

            long bundledTime = readBundledBuildTime(context);
            File activeDir = new File(context.getFilesDir(), ACTIVE_DIR);
            String storedBuild = prefs.getString(KEY_BUILD, "");

            // Self-heal a missing or mismatched OTA bundle instead of loading
            // a blank page; the bundled app then offers the update again.
            if (bundledTime >= otaTime || !isCompleteBundle(activeDir, storedBuild, otaTime)) {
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
    public void getAppVersion(PluginCall call) {
        try {
            PackageInfo info = getContext().getPackageManager()
                .getPackageInfo(getContext().getPackageName(), 0);
            JSObject ret = new JSObject();
            ret.put("version", info.versionName != null ? info.versionName : "0.0.0");
            ret.put("code", Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode);
            call.resolve(ret);
        } catch (Exception error) {
            call.reject(error.getMessage() != null ? error.getMessage() : "Could not read app version");
        }
    }

    @PluginMethod
    public void getProgress(PluginCall call) {
        boolean running = PROGRESS_RUNNING;
        String phase = PROGRESS_PHASE;
        int total = PROGRESS_FILES_TOTAL;
        int done = PROGRESS_FILES_DONE;
        int percent = 0;
        if (running) {
            if ("install".equals(phase) || "reload".equals(phase)) {
                percent = 99;
            } else if (total > 0) {
                percent = (int) Math.floor((done * 100.0) / total);
                if (percent > 99) percent = 99;
                if (percent < 0) percent = 0;
            }
        }
        JSObject ret = new JSObject();
        ret.put("running", running);
        ret.put("phase", phase);
        ret.put("filesDone", done);
        ret.put("filesTotal", total);
        ret.put("bytes", PROGRESS_BYTES);
        ret.put("percent", percent);
        call.resolve(ret);
    }

    @PluginMethod
    public void syncUpdate(PluginCall call) {
        if (!SYNCING.compareAndSet(false, true)) {
            call.reject("Update already running");
            return;
        }
        PROGRESS_RUNNING = true;
        PROGRESS_PHASE = "manifest";
        PROGRESS_FILES_DONE = 0;
        PROGRESS_FILES_TOTAL = 0;
        PROGRESS_BYTES = 0L;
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
                PROGRESS_BYTES = manifestBytes.length;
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
                PROGRESS_FILES_TOTAL = files.length();
                PROGRESS_PHASE = "download";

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
                    PROGRESS_FILES_DONE = i + 1;
                    PROGRESS_BYTES += data.length;
                }

                File versionDest = new File(staging, "version.json");
                try (FileOutputStream fos = new FileOutputStream(versionDest)) {
                    fos.write(manifestBytes);
                }

                File indexCheck = new File(staging, "index.html");
                if (!hasIndex || !indexCheck.exists() || indexCheck.length() == 0) {
                    throw new Exception("Downloaded bundle missing index.html");
                }
                PROGRESS_PHASE = "install";
                if (!isCompleteBundle(staging, build, buildTime)) {
                    throw new Exception("Downloaded update is incomplete. Try again.");
                }

                deleteRecursive(active);
                if (!staging.renameTo(active)) {
                    throw new Exception("Could not activate downloaded bundle");
                }

                SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                prefs.edit()
                    .putString(KEY_BUILD, build)
                    .putLong(KEY_BUILD_TIME, buildTime)
                    .commit();
                // Persist a pending-restart flag so the new bundle is applied
                // on the next launch or foreground return, even if the app is
                // not on this screen right now. Do not load the URL directly.
                markPendingRestart(context);
                PROGRESS_PHASE = "reload";

                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("build", build);

                if (getActivity() != null && getBridge() != null) {
                    getActivity().runOnUiThread(() -> {
                        com.getcapacitor.Bridge bridge = getBridge();
                        bridge.getLocalServer().hostFiles(active.getAbsolutePath());
                        call.resolve(ret);
                        // Restart the activity instead of loading the new URL
                        // directly, so the update applies cleanly.
                        android.app.Activity activity = getActivity();
                        if (activity != null && !activity.isFinishing()) {
                            activity.recreate();
                        }
                    });
                } else {
                    call.resolve(ret);
                }
            } catch (Exception e) {
                PROGRESS_PHASE = "error";
                deleteRecursive(staging);
                call.reject(e.getMessage() != null ? e.getMessage() : "Update sync failed");
            } finally {
                PROGRESS_RUNNING = false;
                SYNCING.set(false);
            }
        }).start();
    }
}
