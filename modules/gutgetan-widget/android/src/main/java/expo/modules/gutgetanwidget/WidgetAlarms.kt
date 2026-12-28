package expo.modules.gutgetanwidget

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import java.time.Instant
import java.time.ZoneId

object WidgetAlarms {
  const val PAUSE_END = "expo.modules.gutgetanwidget.PAUSE_END"
  const val NEW_DAY = "expo.modules.gutgetanwidget.NEW_DAY"

  private fun manager(context: Context) = context.getSystemService(AlarmManager::class.java)

  private fun intent(context: Context, action: String): PendingIntent = PendingIntent.getBroadcast(
    context, 0,
    Intent(context, WidgetReceiver::class.java).setAction(action).addFlags(Intent.FLAG_RECEIVER_FOREGROUND),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  fun canExact(context: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.S || manager(context).canScheduleExactAlarms()

  fun schedulePauseEnd(context: Context, at: Long) {
    val pi = intent(context, PAUSE_END)
    // Ohne Erlaubnis weckt Android ungefähr zur Zeit, das kann später sein.
    if (canExact(context)) manager(context).setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    else manager(context).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
  }

  fun cancelPauseEnd(context: Context) = manager(context).cancel(intent(context, PAUSE_END))

  /** Weckt das Handy nicht auf: Ist der Bildschirm aus, wird beim nächsten Aufwachen aktualisiert. */
  fun scheduleNewDay(context: Context, now: Long) {
    val zone = ZoneId.systemDefault()
    val midnight = Instant.ofEpochMilli(now).atZone(zone).toLocalDate().plusDays(1).atStartOfDay(zone)
    manager(context).setWindow(
      AlarmManager.RTC, midnight.toInstant().toEpochMilli() + 1000, 10 * 60_000L, intent(context, NEW_DAY),
    )
  }
}
