package expo.modules.gutgetanwidget

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator

/** Nimmt Tipps aus dem Widget, das Pausenende und Neustart/Zeitwechsel entgegen. Nicht von außen erreichbar. */
class WidgetReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val tapped = WidgetAction.entries.find { it.name == intent.action }
    if (tapped != null) {
      tapped.run(context)
      return
    }
    val store = WidgetStore(context)
    val now = System.currentTimeMillis()
    when (intent.action) {
      WidgetAlarms.PAUSE_END -> if (store.pauseEnd in 1..now) {
        store.pauseEnd = 0
        vibrateSoftly(context)
        if (store.notifyPauseEnd) PauseNotification.show(context)
      }
      WidgetAlarms.NEW_DAY -> Unit
      // Neustart, App-Update, neue Uhrzeit oder Erlaubnis: laufende Pause wieder einplanen
      else -> if (store.pauseEnd > now) WidgetAlarms.schedulePauseEnd(context, store.pauseEnd) else store.pauseEnd = 0
    }
    GutgetanWidget.refresh(context, now)
  }

  private fun vibrateSoftly(context: Context) {
    val vibrator = context.getSystemService(Vibrator::class.java)
    val effect = VibrationEffect.createWaveform(longArrayOf(0, 350, 450, 350), intArrayOf(0, 90, 0, 90), -1)
    // Als „Alarm“ gekennzeichnet, sonst unterdrückt Android Vibration aus dem Hintergrund
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      vibrator.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM))
    } else {
      @Suppress("DEPRECATION")
      vibrator.vibrate(effect, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
    }
  }
}
