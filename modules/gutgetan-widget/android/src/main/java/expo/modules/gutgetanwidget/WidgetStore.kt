package expo.modules.gutgetanwidget

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId
import java.util.UUID

/** Ein Tipp im Widget. `day` ist der Kalendertag beim Tippen (YYYY-MM-DD, wie in der App). */
data class WidgetEvent(
  val id: String,
  val day: String,
  val at: Long,
  val kind: String,
  val value: String? = null,
  val undone: Boolean = false,
) {
  fun toJson(): JSONObject = JSONObject()
    .put("id", id).put("day", day).put("at", at).put("kind", kind).putOpt("value", value).put("undone", undone)

  companion object {
    const val GLAS = "glas"
    const val PAUSE = "pause"
    const val ENERGIE = "energie"

    fun fromJson(o: JSONObject) = WidgetEvent(
      o.getString("id"), o.getString("day"), o.getLong("at"), o.getString("kind"),
      if (o.has("value")) o.getString("value") else null, o.optBoolean("undone"),
    )
  }
}

fun dayOf(ms: Long): String = Instant.ofEpochMilli(ms).atZone(ZoneId.systemDefault()).toLocalDate().toString()

/**
 * Eingangskorb des Widgets, nur auf dem Gerät. Die App übernimmt die Einträge beim Öffnen
 * (src/widget.ts) – das Widget schreibt nie selbst in das Tagesprotokoll der App.
 */
class WidgetStore(context: Context) {
  private val prefs: SharedPreferences =
    context.applicationContext.getSharedPreferences("gutgetan_widget", Context.MODE_PRIVATE)

  fun events(): List<WidgetEvent> = synchronized(LOCK) {
    val arr = JSONArray(prefs.getString("events", "[]"))
    List(arr.length()) { WidgetEvent.fromJson(arr.getJSONObject(it)) }
  }

  private fun save(events: List<WidgetEvent>) {
    val arr = JSONArray()
    events.forEach { arr.put(it.toJson()) }
    prefs.edit().putString("events", arr.toString()).commit()
  }

  fun add(kind: String, value: String?, now: Long) = synchronized(LOCK) {
    save(events() + WidgetEvent(UUID.randomUUID().toString(), dayOf(now), now, kind, value))
  }

  /** Letzter Eintrag, der sich zurücknehmen lässt: von heute oder gerade eben (kurz nach Mitternacht). */
  fun lastUndoable(now: Long): WidgetEvent? =
    events().lastOrNull { !it.undone && (it.day == dayOf(now) || now - it.at in 0..UNDO_AFTER_MIDNIGHT) }

  /** Nur markieren, nicht löschen: Die App hat den Eintrag vielleicht schon übernommen und nimmt ihn dann auch zurück. */
  fun undoLast(now: Long): WidgetEvent? = synchronized(LOCK) {
    val last = lastUndoable(now) ?: return null
    save(events().map { if (it.id == last.id) it.copy(undone = true) else it })
    last
  }

  fun remove(ids: Collection<String>) = synchronized(LOCK) { save(events().filter { it.id !in ids }) }

  fun clear() = synchronized(LOCK) {
    save(emptyList())
    pauseEnd = 0
  }

  fun glassesOn(day: String): Int = events().count { !it.undone && it.kind == WidgetEvent.GLAS && it.day == day }

  fun lastEnergy(): WidgetEvent? = events().lastOrNull { !it.undone && it.kind == WidgetEvent.ENERGIE }

  /** Ende der laufenden Pause in Millisekunden, 0 = keine Pause */
  var pauseEnd: Long
    get() = prefs.getLong("pauseEnd", 0)
    set(v) { prefs.edit().putLong("pauseEnd", v).commit() }

  var pauseMinutes: Int
    get() = prefs.getInt("pauseMinutes", 15)
    set(v) { prefs.edit().putInt("pauseMinutes", v).commit() }

  /** Zusätzlich eine tonlose Mitteilung am Pausenende, z. B. für die Smartwatch */
  var notifyPauseEnd: Boolean
    get() = prefs.getBoolean("notifyPauseEnd", false)
    set(v) { prefs.edit().putBoolean("notifyPauseEnd", v).commit() }

  /** In der App gewählte Sprache; null = Sprache des Handys */
  var lang: String?
    get() = prefs.getString("lang", null)
    set(v) { prefs.edit().putString("lang", v).commit() }

  private companion object {
    val LOCK = Any()
    const val UNDO_AFTER_MIDNIGHT = 10 * 60_000L
  }
}
