package io.github.akkuun.veillevinyl;

import android.app.*;
import android.content.*;
import android.os.Build;
import java.util.Calendar;

/** Notification quotidienne a 8 h, programmee par le telephone. Rattrapee au demarrage s'il etait eteint. */
public class Rappel extends BroadcastReceiver {
    static final int HEURE = 8;

    @Override public void onReceive(Context c, Intent i) {
        long prevue = prefs(c).getLong("prochaine", 0);
        if (prevue > 0 && System.currentTimeMillis() >= prevue)
            notifier(c, "Ta veille vinyle du jour", "Touche pour lancer la recherche.");
        programmer(c);
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("veille", Context.MODE_PRIVATE); }

    static void programmer(Context c) {
        Calendar h = Calendar.getInstance();
        h.set(Calendar.HOUR_OF_DAY, HEURE); h.set(Calendar.MINUTE, 0); h.set(Calendar.SECOND, 0); h.set(Calendar.MILLISECOND, 0);
        if (h.getTimeInMillis() <= System.currentTimeMillis()) h.add(Calendar.DATE, 1);
        long t = h.getTimeInMillis();
        prefs(c).edit().putLong("prochaine", t).apply();
        AlarmManager a = c.getSystemService(AlarmManager.class);
        PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, Rappel.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (Build.VERSION.SDK_INT < 31 || a.canScheduleExactAlarms()) a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p);
        else a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p);
    }

    static void notifier(Context c, String titre, String texte) {
        NotificationManager n = c.getSystemService(NotificationManager.class);
        n.createNotificationChannel(new NotificationChannel("rappel", "Rappel quotidien", NotificationManager.IMPORTANCE_HIGH));
        PendingIntent p = PendingIntent.getActivity(c, 0, new Intent(c, Principale.class), PendingIntent.FLAG_IMMUTABLE);
        n.notify(1, new Notification.Builder(c, "rappel").setSmallIcon(R.drawable.notif).setColor(0xffb3391f)
                .setContentTitle(titre).setContentText(texte).setContentIntent(p).setAutoCancel(true).build());
    }
}
