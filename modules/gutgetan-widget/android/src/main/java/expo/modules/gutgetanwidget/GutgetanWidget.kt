package expo.modules.gutgetanwidget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

class GutgetanWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = refresh(context)

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) =
    refresh(context)

  companion object {
    /** Ab dieser Höhe (dp) passt eine eigene Titelzeile über die Knöpfe. */
    private const val TALL = 180

    fun refresh(context: Context, now: Long = System.currentTimeMillis()) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, GutgetanWidget::class.java))
      if (ids.isEmpty()) return
      for (id in ids) {
        val o = manager.getAppWidgetOptions(id)
        manager.updateAppWidget(
          id,
          RemoteViews(
            build(context, now, tall = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT) >= TALL),
            build(context, now, tall = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT) >= TALL),
          ),
        )
      }
      WidgetAlarms.scheduleNewDay(context, now)
    }

    fun build(context: Context, now: Long, tall: Boolean): RemoteViews {
      val store = WidgetStore(context)
      val text = localized(context, store.lang)
      val v = RemoteViews(context.packageName, if (tall) R.layout.gw_tall else R.layout.gw_compact)

      context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
        v.setOnClickPendingIntent(
          R.id.gw_title,
          PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE),
        )
      }
      v.setContentDescription(R.id.gw_title, text.getString(R.string.gw_open_a11y))

      // Energie: Farbe, Symbol und Wort; die letzte Auswahl trägt Rahmen, Haken und Uhrzeit
      val last = store.lastEnergy()
      for (e in ENERGIES) {
        val word = text.getString(e.label)
        val selected = last?.value == e.value
        val time = if (selected) timeLabel(text, last!!.at, now) else ""
        v.setInt(e.box, "setBackgroundResource", if (selected) e.bgSelected else e.bg)
        v.setImageViewResource(e.icon, if (selected) R.drawable.gw_check else e.symbol)
        v.setTextViewText(e.time, time)
        v.setViewVisibility(e.time, if (selected) View.VISIBLE else View.GONE)
        v.setTextViewText(e.word, word)
        v.setContentDescription(
          e.box,
          if (selected) text.getString(R.string.gw_energy_selected_a11y, word, time)
          else text.getString(R.string.gw_energy_a11y, word),
        )
        onTap(context, v, e.box, e.action)
      }

      val n = store.glassesOn(dayOf(now))
      val glasses = text.resources.getQuantityString(R.plurals.gw_glasses, n, n)
      v.setTextViewText(R.id.gw_drink_word, text.getString(R.string.gw_drink))
      v.setTextViewText(R.id.gw_drink_count, glasses)
      v.setContentDescription(R.id.gw_drink, text.getString(R.string.gw_drink_a11y, glasses))
      onTap(context, v, R.id.gw_drink, WidgetAction.GETRUNKEN)

      val running = store.pauseEnd > now
      v.setInt(R.id.gw_pause, "setBackgroundResource", if (running) R.drawable.gw_bg_pause_on else R.drawable.gw_bg_pause)
      v.setTextViewText(R.id.gw_pause_word, text.getString(R.string.gw_pause))
      if (running) {
        val until = clock(store.pauseEnd)
        v.setTextViewText(R.id.gw_pause_info, text.getString(R.string.gw_pause_until, until))
        v.setContentDescription(R.id.gw_pause, text.getString(R.string.gw_pause_running_a11y, until))
      } else {
        v.setTextViewText(R.id.gw_pause_info, text.getString(R.string.gw_pause_length, store.pauseMinutes))
        v.setContentDescription(R.id.gw_pause, text.getString(R.string.gw_pause_a11y, store.pauseMinutes))
      }
      onTap(context, v, R.id.gw_pause, WidgetAction.PAUSE)

      val undo = store.lastUndoable(now)
      v.setInt(R.id.gw_undo_icon, "setImageAlpha", if (undo == null) 90 else 255)
      v.setContentDescription(
        R.id.gw_undo,
        if (undo == null) text.getString(R.string.gw_undo_nothing_a11y)
        else text.getString(R.string.gw_undo_a11y, describe(text, undo)),
      )
      onTap(context, v, R.id.gw_undo, WidgetAction.RUECKGAENGIG)

      // Folgt der Schriftgröße des Handys, aber nur so weit, dass nichts abgeschnitten wird
      val scale = context.resources.configuration.fontScale
      val word = minOf(15f * scale, 16.5f)
      val time = if (tall) minOf(14f * scale, 18f) else minOf(12f * scale, 13f)
      for (id in listOf(R.id.gw_drink_word, R.id.gw_pause_word)) v.setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_DIP, word)
      for (e in ENERGIES) v.setTextViewTextSize(e.time, TypedValue.COMPLEX_UNIT_DIP, time)
      return v
    }

    private fun onTap(context: Context, v: RemoteViews, viewId: Int, action: WidgetAction) {
      val intent = Intent(context, WidgetReceiver::class.java)
        .setAction(action.name).addFlags(Intent.FLAG_RECEIVER_FOREGROUND)
      v.setOnClickPendingIntent(
        viewId,
        PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE),
      )
    }

    private fun describe(text: Context, e: WidgetEvent): String = when (e.kind) {
      WidgetEvent.GLAS -> text.getString(R.string.gw_one_glass)
      WidgetEvent.PAUSE -> text.getString(R.string.gw_pause)
      else -> text.getString(R.string.gw_energy_a11y, text.getString(ENERGIES.first { it.value == e.value }.label))
    }

    private fun localized(context: Context, lang: String?): Context {
      if (lang == null) return context
      val config = android.content.res.Configuration(context.resources.configuration)
      config.setLocale(Locale.forLanguageTag(lang))
      return context.createConfigurationContext(config)
    }

    private fun local(ms: Long) = Instant.ofEpochMilli(ms).atZone(ZoneId.systemDefault())

    private fun clock(ms: Long): String = local(ms).format(DateTimeFormatter.ofPattern("H:mm"))

    private fun timeLabel(text: Context, at: Long, now: Long): String {
      val day = local(at).toLocalDate()
      val today = local(now).toLocalDate()
      return when (day) {
        today -> clock(at)
        today.minusDays(1) -> text.getString(R.string.gw_yesterday)
        else -> day.format(DateTimeFormatter.ofPattern("d.M."))
      }
    }

    private class Energy(
      val value: String, val action: WidgetAction, val label: Int, val box: Int, val icon: Int, val time: Int,
      val word: Int, val symbol: Int, val bg: Int, val bgSelected: Int,
    )

    private val ENERGIES = listOf(
      Energy("gut", WidgetAction.ENERGIE_GUT, R.string.gw_good, R.id.gw_good, R.id.gw_good_icon, R.id.gw_good_time,
        R.id.gw_good_word, R.drawable.gw_energy_full, R.drawable.gw_bg_good, R.drawable.gw_bg_good_on),
      Energy("mittel", WidgetAction.ENERGIE_MITTEL, R.string.gw_medium, R.id.gw_medium, R.id.gw_medium_icon, R.id.gw_medium_time,
        R.id.gw_medium_word, R.drawable.gw_energy_half, R.drawable.gw_bg_medium, R.drawable.gw_bg_medium_on),
      Energy("wenig", WidgetAction.ENERGIE_WENIG, R.string.gw_low, R.id.gw_low, R.id.gw_low_icon, R.id.gw_low_time,
        R.id.gw_low_word, R.drawable.gw_energy_low, R.drawable.gw_bg_low, R.drawable.gw_bg_low_on),
    )
  }
}
