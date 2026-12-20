package app.tomo.kitchen;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;

// Foreground service for the offline Tomo Model download. Android suspends or
// kills a backgrounded WebView, so the download stops without this. The service
// keeps the process alive and shows the ongoing progress notification while
// WebLLM (JS in the WebView) fetches the model files.
public class TomoDownloadService extends Service {

    // New channel id so phones with the old low-importance channel get fresh
    // settings and see the progress notification.
    static final String CHANNEL_ID = "tomo_model_download_v2";
    static final int NOTIF_ID = 4242;
    static final String ACTION_PROGRESS = "app.tomo.kitchen.DOWNLOAD_PROGRESS";
    static final String ACTION_STOP = "app.tomo.kitchen.DOWNLOAD_STOP";

    private PowerManager.WakeLock wakeLock;

    static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm =
            (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CHANNEL_ID) != null) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "Tomo Model download",
            NotificationManager.IMPORTANCE_DEFAULT
        );
        channel.setDescription("Progress of the offline Tomo Model download");
        channel.setSound(null, null);
        channel.setShowBadge(false);
        nm.createNotificationChannel(channel);
    }

    static PendingIntent openAppIntent(Context context) {
        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (open == null) return null;
        open.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(context, NOTIF_ID, open, flags);
    }

    static Notification buildProgress(Context context, String title, int pct, boolean indeterminate) {
        ensureChannel(context);
        int clamped = Math.max(0, Math.min(100, pct));
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(context.getApplicationInfo().icon)
            .setContentTitle(title == null || title.isEmpty() ? "Downloading Tomo Model" : title)
            .setContentText(indeterminate ? "Preparing…" : clamped + "%")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setProgress(100, clamped, indeterminate);
        PendingIntent contentIntent = openAppIntent(context);
        if (contentIntent != null) builder.setContentIntent(contentIntent);
        return builder.build();
    }

    static void startOrUpdate(Context context, String title, int pct, boolean indeterminate) {
        Intent intent = new Intent(context, TomoDownloadService.class);
        intent.setAction(ACTION_PROGRESS);
        intent.putExtra("title", title);
        intent.putExtra("progress", pct);
        intent.putExtra("indeterminate", indeterminate);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent);
        } else {
            context.startService(intent);
        }
    }

    static void stop(Context context) {
        try {
            Intent intent = new Intent(context, TomoDownloadService.class);
            intent.setAction(ACTION_STOP);
            context.startService(intent);
        } catch (Exception ignored) {
            // Fall back to a direct stop below.
        }
        try {
            context.stopService(new Intent(context, TomoDownloadService.class));
        } catch (Exception ignored) {
            // Service was not running.
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannel(this);
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "tomo:model-download");
                wakeLock.setReferenceCounted(false);
            }
        } catch (Exception ignored) {
            wakeLock = null;
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_STOP.equals(action)) {
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }
        String title = intent != null ? intent.getStringExtra("title") : null;
        int pct = intent != null ? intent.getIntExtra("progress", 0) : 0;
        boolean indeterminate = intent != null && intent.getBooleanExtra("indeterminate", false);
        Notification notification = buildProgress(this, title, pct, indeterminate);
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(
                    NOTIF_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
                );
            } else {
                startForeground(NOTIF_ID, notification);
            }
        } catch (Exception error) {
            try {
                startForeground(NOTIF_ID, notification);
            } catch (Exception ignored) {
                // Notification permission or type issue; the service still runs.
            }
        }
        if (wakeLock != null && !wakeLock.isHeld()) {
            try {
                wakeLock.acquire(60 * 60 * 1000L);
            } catch (Exception ignored) {
                // Wake lock denied; the service still runs.
            }
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (Exception ignored) {
                // Already released.
            }
        }
        wakeLock = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
