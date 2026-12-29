package expo.modules.gutgetanwidget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Paint
import android.graphics.Typeface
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
    private const val MIN_WIDTH = 250

    fun refresh(context: Context, now: Long = System.currentTimeMillis()) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, GutgetanWidget::class.java))
      if (ids.isEmpty()) return
      for (id in ids) {
        val o = manager.getAppWidgetOptions(id)
        manager.updateAppWidget(
          id,
          RemoteViews(
            // quer: breit und niedrig, hochkant: schmal und hoch
            build(context, now, o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH), o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT)),
            build(context, now, o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)),
          ),
        )
      }
      WidgetAlarms.scheduleNewDay(context, now)
    }

    /** Größe in dp; 0 = unbekannt, dann gilt die kleinste Größe. */
    fun build(context: Context, now: Long, width: Int, height: Int): RemoteViews {
      val tall = height >= TALL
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

      // Platz für Text in den Knöpfen (dp), passend zu den Abständen in den Layouts
      val inner = maxOf(width, MIN_WIDTH) - if (tall) 16 else 10
      val energyRoom = (inner - (if (tall) 0 else 50) - 8) / 3f - 12
      val fontScale = context.resources.configuration.fontScale

      // Energie: Farbe, Symbol und Wort; die letzte Auswahl trägt Rahmen, Haken und Uhrzeit
      val last = store.lastEnergy()
      val wordSize = largestSize(ENERGIES.map { text.getString(it.label) }, energyRoom, max = if (tall) 20f else 18f)
      val timeSize = minOf(12f * fontScale, if (tall) 16f else 13f)
      for (e in ENERGIES) {
        val word = text.getString(e.label)
        val selected = last?.value == e.value
        val time = if (selected) timeLabel(text, last!!.at, now) else ""
        // Uhrzeit nur, wenn sie neben den Haken passt; in der großen Ansicht möglichst mit „seit“
        val since = if (tall && selected && dayOf(last!!.at) == dayOf(now)) text.getString(R.string.gw_since, time) else time
        val shown = listOf(since, time).firstOrNull { fits(it, timeSize, energyRoom - 20) }
        v.setInt(e.box, "setBackgroundResource", if (selected) e.bgSelected else e.bg)
        v.setImageViewResource(e.icon, if (selected) R.drawable.gw_check else e.symbol)
        v.setTextViewText(e.time, shown ?: "")
        v.setViewVisibility(e.time, if (selected && shown != null) View.VISIBLE else View.GONE)
        v.setTextViewTextSize(e.time, TypedValue.COMPLEX_UNIT_DIP, timeSize)
        v.setTextViewText(e.word, word)
        v.setTextViewTextSize(e.word, TypedValue.COMPLEX_UNIT_DIP, wordSize)
        v.setContentDescription(
          e.box,
          if (selected) text.getString(R.string.gw_energy_selected_a11y, word, time)
          else text.getString(R.string.gw_energy_a11y, word),
        )
        onTap(context, v, e.box, e.action)
      }

      // Rückgängig: nur in der großen Ansicht mit Wort – neben dem Pfeil, sonst darunter, wenn genug Platz bleibt
      val undoWord = text.getString(R.string.gw_undo)
      val beside = 44 + textWidth(undoWord, 14f)
      val below = maxOf(48f, 16 + textWidth(undoWord, 13f))
      val undoWidth = if (!tall) 48f else listOf(beside, below).firstOrNull { (inner - it - 8) / 2 >= 100 } ?: 48f
      v.setViewVisibility(R.id.gw_undo_beside, if (undoWidth == beside) View.VISIBLE else View.GONE)
      v.setViewVisibility(R.id.gw_undo_below, if (undoWidth == below) View.VISIBLE else View.GONE)
      v.setTextViewText(R.id.gw_undo_beside, undoWord)
      v.setTextViewText(R.id.gw_undo_below, undoWord)
      val undo = store.lastUndoable(now)
      v.setInt(R.id.gw_undo_icon, "setImageAlpha", if (undo == null) 90 else 255)
      v.setContentDescription(
        R.id.gw_undo,
        if (undo == null) text.getString(R.string.gw_undo_nothing_a11y)
        else text.getString(R.string.gw_undo_a11y, describe(text, undo)),
      )
      onTap(context, v, R.id.gw_undo, WidgetAction.RUECKGAENGIG)

      val actionRoom = (inner - undoWidth - 8) / 2 - 12
      fun label(wordId: Int, infoId: Int, word: String, info: String) {
        v.setTextViewText(wordId, word)
        v.setTextViewTextSize(wordId, TypedValue.COMPLEX_UNIT_DIP, largestSize(listOf(word), actionRoom - 20, minOf(15f * fontScale, 18f)))
        v.setTextViewText(infoId, info)
        v.setTextViewTextSize(infoId, TypedValue.COMPLEX_UNIT_DIP, largestSize(listOf(info), actionRoom, minOf(14f * fontScale, 16f)))
      }

      val n = store.glassesOn(dayOf(now))
      val glasses = text.resources.getQuantityString(R.plurals.gw_glasses, n, n)
      label(R.id.gw_drink_word, R.id.gw_drink_count, text.getString(R.string.gw_drink), glasses)
      v.setContentDescription(R.id.gw_drink, text.getString(R.string.gw_drink_a11y, glasses))
      onTap(context, v, R.id.gw_drink, WidgetAction.GETRUNKEN)

      val running = store.pauseEnd > now
      v.setInt(R.id.gw_pause, "setBackgroundResource", if (running) R.drawable.gw_bg_pause_on else R.drawable.gw_bg_pause)
      v.setImageViewResource(R.id.gw_pause_icon, if (running) R.drawable.gw_stop else R.drawable.gw_rest)
      if (running) {
        val until = clock(store.pauseEnd)
        val withStop = text.getString(R.string.gw_pause_until_stop, until)
        // „Pause / bis 21:59 · Stopp“, bei wenig Platz „Stopp / bis 21:59“
        if (fits(withStop, 12f, actionRoom)) label(R.id.gw_pause_word, R.id.gw_pause_info, text.getString(R.string.gw_pause), withStop)
        else label(R.id.gw_pause_word, R.id.gw_pause_info, text.getString(R.string.gw_stop), text.getString(R.string.gw_pause_until, until))
        v.setContentDescription(R.id.gw_pause, text.getString(R.string.gw_pause_running_a11y, until))
      } else {
        label(R.id.gw_pause_word, R.id.gw_pause_info, text.getString(R.string.gw_pause), text.getString(R.string.gw_pause_length, store.pauseMinutes))
        v.setContentDescription(R.id.gw_pause, text.getString(R.string.gw_pause_a11y, store.pauseMinutes))
      }
      onTap(context, v, R.id.gw_pause, WidgetAction.PAUSE)
      return v
    }

    /** Breite in dp, fett gemessen und mit etwas Reserve für andere Schriften. */
    private fun textWidth(text: String, size: Float): Float =
      Paint().apply { typeface = Typeface.DEFAULT_BOLD; textSize = size * 10 }.measureText(text) / 10 * 1.05f

    private fun fits(text: String, size: Float, room: Float) = textWidth(text, size) <= room

    /** Größte Schrift, mit der alle Texte in den Platz passen (höchstens `max`, mindestens 10 dp). */
    private fun largestSize(texts: List<String>, room: Float, max: Float): Float {
      var size = max
      while (size > 10f && texts.any { !fits(it, size, room) }) size -= 0.5f
      return size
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

    internal fun localized(context: Context, lang: String?): Context {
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
