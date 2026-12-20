package app.tomo.kitchen;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "TomoDownload")
public class TomoDownloadPlugin extends Plugin {

    private static final String CHANNEL_ID = "tomo_model_download";
    private static final int NOTIF_ID = 4242;

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel channel = nm.getNotificationChannel(CHANNEL_ID);
        if (channel == null) {
            channel = new NotificationChannel(CHANNEL_ID, "Tomo Model download", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Progress of the offline Tomo Model download");
            nm.createNotificationChannel(channel);
        }
    }

    @PluginMethod
    public void showProgress(PluginCall call) {
        ensureChannel();
        String title = call.getString("title", "Downloading Tomo Model");
        Integer progress = call.getInt("progress", 0);
        Boolean indeterminate = call.getBoolean("indeterminate", false);
        int pct = progress != null ? progress : 0;

        NotificationCompat.Builder builder = new NotificationCompat.Builder(getContext(), CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle(title)
            .setContentText(indeterminate != null && indeterminate ? "Preparing…" : pct + "%")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setProgress(100, pct, indeterminate != null && indeterminate);

        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(NOTIF_ID, builder.build());
        call.resolve();
    }

    @PluginMethod
    public void complete(PluginCall call) {
        ensureChannel();
        String title = call.getString("title", "Tomo Model ready");
        String body = call.getString("body", "Offline answers are now available.");

        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.cancel(NOTIF_ID);
            NotificationCompat.Builder builder = new NotificationCompat.Builder(getContext(), CHANNEL_ID)
                .setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setContentTitle(title)
                .setContentText(body)
                .setOngoing(false)
                .setAutoCancel(true);
            nm.notify(NOTIF_ID + 1, builder.build());
        }
        call.resolve();
    }

    @PluginMethod
    public void dismiss(PluginCall call) {
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(NOTIF_ID);
        call.resolve();
    }

    @PluginMethod
    public void isNative(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("value", true);
        call.resolve(ret);
    }
}
