package com.attendx.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;

public final class ReminderScheduler {
    private static final String PREFS = "attendx_reminders";
    private static final String CHANNEL = "class_reminders";
    private ReminderScheduler() {}

    private static JSONArray read(Context context) {
        try { return new JSONArray(context.getSharedPreferences(PREFS, 0).getString("entries", "[]")); }
        catch (Exception e) { return new JSONArray(); }
    }
    private static void save(Context context, JSONArray entries) {
        context.getSharedPreferences(PREFS, 0).edit().putString("entries", entries.toString()).apply();
    }
    public static synchronized void update(Context context, String json) {
        try { save(context, new JSONArray(json)); schedule(context); }
        catch (Exception ignored) { }
    }
    private static PendingIntent alarmIntent(Context context) {
        return PendingIntent.getBroadcast(context, 0, new Intent(context, ReminderReceiver.class),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    public static synchronized void schedule(Context context) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        if (alarms == null) return;
        PendingIntent intent = alarmIntent(context);
        alarms.cancel(intent);
        JSONArray entries = read(context);
        long next = Long.MAX_VALUE;
        for (int i = 0; i < entries.length(); i++) {
            JSONObject item = entries.optJSONObject(i);
            if (item != null) next = Math.min(next, item.optLong("at", Long.MAX_VALUE));
        }
        if (next != Long.MAX_VALUE) {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,
                Math.max(System.currentTimeMillis() + 1000, next), intent);
        }
    }
    public static synchronized void fire(Context context) {
        JSONArray entries = read(context), remaining = new JSONArray();
        long now = System.currentTimeMillis();
        for (int i = 0; i < entries.length(); i++) {
            JSONObject item = entries.optJSONObject(i);
            if (item == null) continue;
            long at = item.optLong("at", Long.MAX_VALUE);
            if (at > now) remaining.put(item);
            else if (now - at < 12 * 60 * 60 * 1000L) notifyClass(context, item);
        }
        save(context, remaining);
        schedule(context);
    }
    private static void notifyClass(Context context, JSONObject item) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return;
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Class reminders",
            NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open = PendingIntent.getActivity(context, 0, new Intent(context, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification notification = new Notification.Builder(context, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(item.optString("title", "Class reminder"))
            .setContentText(item.optString("body", "Your class is starting soon"))
            .setContentIntent(open).setAutoCancel(true).build();
        try { manager.notify(item.optString("id").hashCode(), notification); }
        catch (SecurityException ignored) { }
    }
}
