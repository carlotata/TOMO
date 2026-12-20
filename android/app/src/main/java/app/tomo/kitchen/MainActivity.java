package app.tomo.kitchen;

import android.os.Bundle;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(TomoUpdaterPlugin.class);
        registerPlugin(TomoRemindersPlugin.class);
        super.onCreate(savedInstanceState);
        // Let the system reserve space for the status and navigation bars so the
        // WebView height matches the usable area on every phone. Drawing behind
        // the bars (edge-to-edge) relied on CSS env(safe-area-inset-*) which
        // older Android WebViews do not report, hiding the bottom navigation.

        File otaDir = TomoUpdaterPlugin.resolveActiveOtaDir(this);
        Bridge bridge = getBridge();
        if (bridge == null) return;
        if (otaDir != null) {
            bridge.getLocalServer().hostFiles(otaDir.getAbsolutePath());
        }
        // Load with a cache-busting query. An old cache-first service worker
        // from a previous APK matched the plain `/` URL and served the stale
        // index.html from its `tomo-*` cache. The query makes that cache miss
        // so the WebView gets the current index from Capacitor's local server.
        String base = bridge.getLocalUrl();
        if (base == null || base.isEmpty()) return;
        String url = (base.endsWith("/") ? base : base + "/") +
            "?tomo=" + System.currentTimeMillis();
        bridge.getWebView().loadUrl(url);
    }
}
