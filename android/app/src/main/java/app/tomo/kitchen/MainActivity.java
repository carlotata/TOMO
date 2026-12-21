package app.tomo.kitchen;

import android.content.res.Configuration;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {

    private boolean loaded = false;
    private boolean restarting = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(TomoUpdaterPlugin.class);
        registerPlugin(TomoRemindersPlugin.class);
        registerPlugin(TomoDownloadPlugin.class);
        registerPlugin(TomoLlmPlugin.class);
        super.onCreate(savedInstanceState);

        EdgeToEdge.enable(this);

        File otaDir = TomoUpdaterPlugin.resolveActiveOtaDir(this);
        Bridge bridge = getBridge();
        if (bridge == null) return;
        if (otaDir != null) {
            bridge.getLocalServer().hostFiles(otaDir.getAbsolutePath());
        }
        // A finished update may have set a pending-restart flag. Clear it only
        // on a true cold start, not during a configuration-change recreation,
        // so a pending update is not lost.
        if (savedInstanceState == null && TomoUpdaterPlugin.isPendingRestart(this)) {
            TomoUpdaterPlugin.clearPendingRestart(this);
        }

        // Wait for the first insets before loading, so --sa-* are present in
        // the very first HTML (see the inline script in index.html). Fall back
        // to loading without params if insets never arrive.
        ViewCompat.setOnApplyWindowInsetsListener(getWindow().getDecorView(), (v, insets) -> {
            if (!loaded) loadWithInsets(bridge, insets);
            injectInsets(bridge, insets);
            return insets;
        });
        bridge.getWebView().postDelayed(() -> {
            if (!loaded) {
                Bridge b = getBridge();
                if (b != null) loadWithoutInsets(b);
            }
        }, 500);
    }

    private void loadWithInsets(Bridge bridge, WindowInsetsCompat insets) {
        if (loaded || bridge == null) return;
        loaded = true;
        androidx.core.graphics.Insets sb = insets.getInsets(WindowInsetsCompat.Type.systemBars());
        float density = getResources().getDisplayMetrics().density;
        int top = Math.round(sb.top / density);
        int bottom = Math.round(sb.bottom / density);
        int left = Math.round(sb.left / density);
        int right = Math.round(sb.right / density);
        String base = bridge.getLocalUrl();
        if (base == null || base.isEmpty()) { loadWithoutInsets(bridge); return; }
        String url = (base.endsWith("/") ? base : base + "/") +
            "?tomo=" + System.currentTimeMillis() +
            "&saTop=" + top + "&saBottom=" + bottom +
            "&saLeft=" + left + "&saRight=" + right;
        bridge.getWebView().loadUrl(url);
    }

    private void loadWithoutInsets(Bridge bridge) {
        if (loaded || bridge == null) return;
        loaded = true;
        String base = bridge.getLocalUrl();
        if (base == null || base.isEmpty()) return;
        String url = (base.endsWith("/") ? base : base + "/") +
            "?tomo=" + System.currentTimeMillis();
        bridge.getWebView().loadUrl(url);
    }

    @Override
    public void onResume() {
        super.onResume();
        Bridge bridge = getBridge();
        if (bridge != null) injectInsets(bridge, ViewCompat.getRootWindowInsets(getWindow().getDecorView()));
        // Apply a pending update on foreground return: host the new bundle and
        // restart the activity instead of loading a URL directly.
        if (restarting) return;
        if (isChangingConfigurations() || isFinishing()) return;
        if (TomoUpdaterPlugin.isPendingRestart(this)) {
            restarting = true;
            // commit() is synchronous, so the clear lands before recreate().
            TomoUpdaterPlugin.clearPendingRestart(this);
            File otaDir = TomoUpdaterPlugin.resolveActiveOtaDir(this);
            if (otaDir != null && bridge != null) {
                bridge.getLocalServer().hostFiles(otaDir.getAbsolutePath());
            }
            recreate();
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        Bridge bridge = getBridge();
        if (bridge != null) {
            bridge.getWebView().postDelayed(() -> injectInsets(bridge, ViewCompat.getRootWindowInsets(getWindow().getDecorView())), 100);
        }
    }

    private void injectInsets(Bridge bridge, WindowInsetsCompat insets) {
        if (bridge == null || bridge.getWebView() == null || insets == null) return;
        androidx.core.graphics.Insets sb = insets.getInsets(WindowInsetsCompat.Type.systemBars());
        float density = getResources().getDisplayMetrics().density;
        int top = Math.round(sb.top / density);
        int bottom = Math.round(sb.bottom / density);
        int left = Math.round(sb.left / density);
        int right = Math.round(sb.right / density);
        String js = "try{var r=document.documentElement.style;" +
            "r.setProperty('--sa-top','" + top + "px');" +
            "r.setProperty('--sa-bottom','" + bottom + "px');" +
            "r.setProperty('--sa-left','" + left + "px');" +
            "r.setProperty('--sa-right','" + right + "px');" +
            "}catch(e){}";
        bridge.getWebView().evaluateJavascript(js, null);
    }
}
