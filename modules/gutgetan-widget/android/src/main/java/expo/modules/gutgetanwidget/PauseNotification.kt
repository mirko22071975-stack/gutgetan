package expo.modules.gutgetanwidget

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context

/** Tonlose Mitteilung am Pausenende. Smartwatches zeigen Mitteilungen des Handys meist von selbst an. */
object PauseNotification {
  const val CHANNEL = "gw_pausenende"
  const val ID = 4711

  private fun manager(context: Context) = context.getSystemService(NotificationManager::class.java)

  fun show(context: Context) {
    val text = GutgetanWidget.localized(context, WidgetStore(context).lang)
    // Normale Wichtigkeit, weil Uhren „stumme“ Mitteilungen oft weglassen. Ton und Vibration sind trotzdem
    // aus: Das Handy vibriert schon sanft über WidgetReceiver.
    manager(context).createNotificationChannel(
      NotificationChannel(CHANNEL, text.getString(R.string.gw_pause_over), NotificationManager.IMPORTANCE_DEFAULT).apply {
        setSound(null, null)
        enableVibration(false)
        setShowBadge(false)
      },
    )
    val open = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
      PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    // Fehlt die Erlaubnis für Benachrichtigungen, zeigt Android einfach nichts an
    manager(context).notify(
      ID,
      Notification.Builder(context, CHANNEL)
        .setSmallIcon(R.drawable.gw_rest)
        .setColor(context.getColor(R.color.gw_notification))
        .setContentTitle(text.getString(R.string.gw_pause_over))
        .setContentText(text.getString(R.string.gw_pause_over_text))
        .setContentIntent(open)
        .setAutoCancel(true)
        .setTimeoutAfter(30 * 60_000L)
        .build(),
    )
  }

  fun cancel(context: Context) = manager(context).cancel(ID)
}
