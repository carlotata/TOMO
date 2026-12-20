package app.tomo.kitchen;

import android.content.res.Configuration;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.view.View;
import androidx.activity.EdgeToEdge;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(TomoUpdaterPlugin.class);
        registerPlugin(TomoRemindersPlugin.class);
        super.onCreate(savedInstanceState);

        // Keep edge-to-edge for the full-bleed look, but push the system bar
        // insets into the page as CSS variables (--sa-top/--sa-bottom/...) so
        // older WebViews that do not report env(safe-area-inset-*) still pad
        // correctly and the bottom nav never sits under the system nav bar.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        EdgeToEdge.enable(this);

        File otaDir = TomoUpdaterPlugin.resolveActiveOtaDir(this);
        Bridge bridge = getBridge();
        if (bridge == null) return;
        if (otaDir != null) {
            bridge.getLocalServer().hostFiles(otaDir.getAbsolutePath());
        }
        String base = bridge.getLocalUrl();
        if (base == null || base.isEmpty()) return;
        String url = (base.endsWith("/") ? base : base + "/") +
            "?tomo=" + System.currentTimeMillis();
        bridge.getWebView().loadUrl(url);

        // Inject insets now (may be early) and again shortly after load.
        injectInsets(bridge);
        bridge.getWebView().postDelayed(() -> injectInsets(bridge), 300);
        ViewCompat.setOnApplyWindowInsetsListener(bridge.getWebView(), (v, insets) -> {
            injectInsets(bridge);
            return insets;
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        Bridge bridge = getBridge();
        if (bridge != null) injectInsets(bridge);
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        Bridge bridge = getBridge();
        if (bridge != null) {
            bridge.getWebView().postDelayed(() -> injectInsets(bridge), 100);
        }
    }

    private void injectInsets(Bridge bridge) {
        if (bridge == null || bridge.getWebView() == null) return;
        View decor = getWindow().getDecorView();
        WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(decor);
        if (insets == null) return;
        androidx.core.graphics.Insets systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars());
        float density = getResources().getDisplayMetrics().density;
        int top = Math.round(systemBars.top / density);
        int bottom = Math.round(systemBars.bottom / density);
        int left = Math.round(systemBars.left / density);
        int right = Math.round(systemBars.right / density);
        String js = "try{var r=document.documentElement.style;" +
            "r.setProperty('--sa-top','" + top + "px');" +
            "r.setProperty('--sa-bottom','" + bottom + "px');" +
            "r.setProperty('--sa-left','" + left + "px');" +
            "r.setProperty('--sa-right','" + right + "px');" +
            "}catch(e){}";
        bridge.getWebView().evaluateJavascript(js, null);
    }
}
