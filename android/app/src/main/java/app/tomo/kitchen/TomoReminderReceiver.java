package app.tomo.kitchen;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.util.Calendar;

// Schedules the three daily meal reminders and cooking timers with
// AlarmManager, and posts the notification when an alarm fires.
public class TomoReminderReceiver extends BroadcastReceiver {

    public static final String ACTION_REMINDER = "app.tomo.kitchen.REMINDER";
    private static final String ACTION_BOOT = "android.intent.action.BOOT_COMPLETED";
    private static final String ACTION_REPLACED = "android.intent.action.MY_PACKAGE_REPLACED";
    private static final String CHANNEL = "tomo_reminders";
    private static final String PREFS = "tomo_reminders";
    private static final String KEY_MEALS = "meals_enabled";

    private static final int[] MEAL_HOURS = { 8, 12, 18 };
    private static final int[] MEAL_MINUTES = { 0, 30, 30 };
    private static final String[] MEAL_TITLES = {
        "Breakfast time", "Lunch time", "Dinner time"
    };
    private static final String[] MEAL_BODIES = {
        "Open Tomo for quick breakfast ideas from your kitchen.",
        "Open Tomo for lunch ideas from what you have.",
        "Open Tomo for dinner ideas from your kitchen."
    };

    private static PendingIntent alarmIntent(Context context, int requestCode, Intent intent) {
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(context, requestCode, intent, flags);
    }

    private static int timerRequestCode(String id) {
        return 200 + (Math.abs((id == null ? "cook" : id).hashCode()) % 100000);
    }

    public static void scheduleMeals(Context context, boolean enabled) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit().putBoolean(KEY_MEALS, enabled).apply();
        AlarmManager alarm = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarm == null) return;
        for (int i = 0; i < MEAL_HOURS.length; i++) {
            Intent intent = new Intent(context, TomoReminderReceiver.class);
            intent.setAction(ACTION_REMINDER);
            intent.putExtra("title", MEAL_TITLES[i]);
            intent.putExtra("body", MEAL_BODIES[i]);
            intent.putExtra("notif_id", 300 + i);
            PendingIntent pi = alarmIntent(context, 100 + i, intent);
            alarm.cancel(pi);
            if (!enabled) continue;
            Calendar next = Calendar.getInstance();
            next.set(Calendar.HOUR_OF_DAY, MEAL_HOURS[i]);
            next.set(Calendar.MINUTE, MEAL_MINUTES[i]);
            next.set(Calendar.SECOND, 0);
            next.set(Calendar.MILLISECOND, 0);
            if (next.getTimeInMillis() <= System.currentTimeMillis()) {
                next.add(Calendar.DAY_OF_YEAR, 1);
            }
            // Use an exact alarm so the reminder fires at the set time instead
            // of being batched/delayed by Doze. Fall back to an inexact
            // while-idle alarm when exact alarms are not permitted.
            boolean exact = Build.VERSION.SDK_INT < 31 || alarm.canScheduleExactAlarms();
            if (exact) {
                alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), pi);
            } else {
                alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), pi);
            }
        }
    }

    public static void scheduleTimer(Context context, String id, int seconds, String title, String body) {
        AlarmManager alarm = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarm == null) return;
        Intent intent = new Intent(context, TomoReminderReceiver.class);
        intent.setAction(ACTION_REMINDER);
        intent.putExtra("title", title);
        intent.putExtra("body", body);
        intent.putExtra("notif_id", timerRequestCode(id));
        PendingIntent pi = alarmIntent(context, timerRequestCode(id), intent);
        long triggerAt = System.currentTimeMillis() + Math.max(1, seconds) * 1000L;
        boolean exact = Build.VERSION.SDK_INT < 31 || alarm.canScheduleExactAlarms();
        if (exact) {
            alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);
        } else {
            // A cooking timer must not be delayed by Doze. setAlarmClock is
            // exact and needs no special permission.
            alarm.setAlarmClock(new AlarmManager.AlarmClockInfo(triggerAt, pi), pi);
        }
    }

    public static void cancelTimer(Context context, String id) {
        AlarmManager alarm = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarm == null) return;
        Intent intent = new Intent(context, TomoReminderReceiver.class);
        intent.setAction(ACTION_REMINDER);
        PendingIntent pi = alarmIntent(context, timerRequestCode(id), intent);
        alarm.cancel(pi);
    }

    private static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager =
            (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL,
            "Meal reminders and timers",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Breakfast, lunch and dinner reminders, plus cooking timers.");
        Uri soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        AudioAttributes audioAttrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        channel.setSound(soundUri, audioAttrs);
        channel.enableVibration(true);
        manager.createNotificationChannel(channel);
    }

    private static void showNotification(Context context, String title, String body, int notifId) {
        ensureChannel(context);
        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        PendingIntent contentIntent = null;
        if (open != null) {
            open.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
            contentIntent = PendingIntent.getActivity(context, notifId, open, flags);
        }
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(context.getApplicationInfo().icon)
            .setContentTitle(title == null ? "Tomo" : title)
            .setContentText(body == null ? "" : body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body == null ? "" : body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION))
            .setAutoCancel(true);
        if (contentIntent != null) builder.setContentIntent(contentIntent);
        try {
            NotificationManagerCompat.from(context).notify(notifId, builder.build());
        } catch (SecurityException ignored) {
            // Notification permission was not granted; the in-app UI still works.
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (ACTION_BOOT.equals(action) || ACTION_REPLACED.equals(action)) {
            SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            if (prefs.getBoolean(KEY_MEALS, false)) scheduleMeals(context, true);
            return;
        }
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        int notifId = intent.getIntExtra("notif_id", 300);
        showNotification(context, title, body, notifId);
        // Re-arm the daily meal alarms for their next occurrence (one-shot
        // exact alarms do not repeat on their own).
        if (notifId >= 300 && notifId <= 302) {
            SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            if (prefs.getBoolean(KEY_MEALS, false)) scheduleMeals(context, true);
        }
    }
}
