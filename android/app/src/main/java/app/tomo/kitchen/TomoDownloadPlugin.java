package app.tomo.kitchen;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.app.PendingIntent;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "TomoDownload")
public class TomoDownloadPlugin extends Plugin {

    private static final int NOTIF_ID = TomoDownloadService.NOTIF_ID;

    // Starts the foreground service that keeps the WebView download alive and
    // shows the progress notification.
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
            // Fall back to a plain notification if the service cannot start.
            try {
                NotificationManagerCompat.from(ctx).notify(
                    NOTIF_ID,
                    TomoDownloadService.buildProgress(ctx, title, pct, ind)
                );
            } catch (Exception ignored) {
                // Notification permission denied; nothing else to do.
            }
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
        if (nm != null) nm.cancel(NOTIF_ID);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, TomoDownloadService.CHANNEL_ID)
            .setSmallIcon(ctx.getApplicationInfo().icon)
            .setContentTitle(title)
            .setContentText(body)
            .setOngoing(false)
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT);
        PendingIntent contentIntent = TomoDownloadService.openAppIntent(ctx);
        if (contentIntent != null) builder.setContentIntent(contentIntent);
        try {
            NotificationManagerCompat.from(ctx).notify(NOTIF_ID + 1, builder.build());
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
