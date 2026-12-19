package app.tomo.kitchen;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(TomoUpdaterPlugin.class);
        registerPlugin(TomoRemindersPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        File otaDir = TomoUpdaterPlugin.resolveActiveOtaDir(this);
        if (otaDir != null && getBridge() != null) {
            getBridge().setServerBasePath(otaDir.getAbsolutePath());
        }
    }
}
