package expo.modules.gutgetanwidget

import android.app.AlarmManager
import android.app.Application
import android.app.Notification
import android.app.NotificationManager
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Rect
import android.os.Looper
import android.os.Vibrator
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.TextView
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowAlarmManager
import java.time.LocalDateTime
import java.time.ZoneId
import java.util.TimeZone

/** Läuft ohne Handy: `./gradlew :gutgetan-widget:testDebugUnitTest` im erzeugten android-Ordner. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "de", application = Application::class)
class WidgetTest {
  private lateinit var context: Context
  private val store get() = WidgetStore(context)
  private val zone = TimeZone.getDefault()

  @Before fun setUp() {
    TimeZone.setDefault(TimeZone.getTimeZone("Europe/Berlin"))
    context = RuntimeEnvironment.getApplication()
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
  }

  @After fun tearDown() = TimeZone.setDefault(zone)

  private fun at(day: Int, h: Int, m: Int, s: Int = 0) =
    LocalDateTime.of(2026, 7, day, h, m, s).atZone(ZoneId.of("Europe/Berlin")).toInstant().toEpochMilli()

  private fun view(now: Long, w: Int = 340, h: Int = 200): View =
    GutgetanWidget.build(context, now, w, h).apply(context, FrameLayout(context)).also {
      val d = context.resources.displayMetrics.density
      it.measure(
        View.MeasureSpec.makeMeasureSpec((w * d).toInt(), View.MeasureSpec.EXACTLY),
        View.MeasureSpec.makeMeasureSpec((h * d).toInt(), View.MeasureSpec.EXACTLY),
      )
      it.layout(0, 0, it.measuredWidth, it.measuredHeight)
    }

  private fun glasses(now: Long) = view(now).findViewById<TextView>(R.id.gw_drink_count).text.toString()

  private fun send(action: String) {
    context.sendBroadcast(Intent(context, WidgetReceiver::class.java).setAction(action))
    shadowOf(Looper.getMainLooper()).idle()
  }

  private fun alarm(action: String) = shadowOf(context.getSystemService(AlarmManager::class.java)).scheduledAlarms
    .firstOrNull { shadowOf(it.operation).savedIntent.action == action }

  @Test fun `Tipps auf das echte Widget zaehlen, auch schnell hintereinander`() {
    val v = view(System.currentTimeMillis())
    repeat(10) { v.findViewById<View>(R.id.gw_drink).performClick() }
    shadowOf(Looper.getMainLooper()).idle()
    assertEquals("10 Gläser heute", glasses(System.currentTimeMillis()))
    assertEquals(10, store.events().map { it.id }.toSet().size)
  }

  @Test fun `Um Mitternacht beginnt die Zaehlung neu, alte Eintraege bleiben`() {
    WidgetAction.GETRUNKEN.run(context, at(1, 12, 0))
    WidgetAction.GETRUNKEN.run(context, at(1, 23, 59, 59))
    assertEquals("2 Gläser heute", glasses(at(1, 23, 59, 59)))
    assertEquals("0 Gläser heute", glasses(at(2, 0, 0)))
    WidgetAction.GETRUNKEN.run(context, at(2, 0, 0, 1))
    assertEquals("1 Glas heute", glasses(at(2, 0, 1)))
    assertEquals(listOf("2026-07-01", "2026-07-01", "2026-07-02"), store.events().map { it.day })
  }

  @Test fun `Mitternacht wird eingeplant, auch bei Zeitumstellung`() {
    WidgetAlarms.scheduleNewDay(context, LocalDateTime.of(2026, 10, 25, 1, 0).atZone(ZoneId.of("Europe/Berlin")).toInstant().toEpochMilli())
    assertEquals(
      LocalDateTime.of(2026, 10, 26, 0, 0, 1).atZone(ZoneId.of("Europe/Berlin")).toInstant().toEpochMilli(),
      alarm(WidgetAlarms.NEW_DAY)!!.triggerAtMs,
    )
  }

  @Test fun `Energie speichert Wert mit Uhrzeit und bleibt sichtbar`() {
    WidgetAction.ENERGIE_GUT.run(context, at(1, 9, 0))
    WidgetAction.ENERGIE_WENIG.run(context, at(1, 14, 5))
    WidgetAction.ENERGIE_WENIG.run(context, at(1, 14, 5, 1)) // versehentlicher Doppeltipp
    assertEquals(listOf("gut", "wenig"), store.events().map { it.value })
    val today = view(at(1, 15, 0))
    assertEquals("seit 14:05", today.findViewById<TextView>(R.id.gw_low_time).text)
    assertEquals("Energie: Wenig, ausgewählt, 14:05", today.findViewById<View>(R.id.gw_low).contentDescription)
    assertEquals("Energie: Gut", today.findViewById<View>(R.id.gw_good).contentDescription)
    assertEquals("gestern", view(at(2, 8, 0)).findViewById<TextView>(R.id.gw_low_time).text)
  }

  @Test fun `Rueckgaengig nimmt Schritt fuer Schritt zurueck`() {
    WidgetAction.GETRUNKEN.run(context, at(1, 9, 0))
    WidgetAction.ENERGIE_MITTEL.run(context, at(1, 10, 0))
    WidgetAction.ENERGIE_WENIG.run(context, at(1, 11, 0))
    WidgetAction.RUECKGAENGIG.run(context, at(1, 11, 1))
    assertEquals("mittel", store.lastEnergy()!!.value)
    WidgetAction.RUECKGAENGIG.run(context, at(1, 11, 1))
    assertNull(store.lastEnergy())
    WidgetAction.RUECKGAENGIG.run(context, at(1, 11, 1))
    WidgetAction.RUECKGAENGIG.run(context, at(1, 11, 1)) // nichts mehr da
    assertEquals("0 Gläser heute", glasses(at(1, 11, 2)))
  }

  @Test fun `Rueckgaengig loescht am Morgen nichts von gestern, kurz nach Mitternacht aber schon`() {
    WidgetAction.GETRUNKEN.run(context, at(1, 23, 55))
    WidgetAction.RUECKGAENGIG.run(context, at(2, 8, 0))
    assertFalse(store.events().single().undone)
    WidgetAction.RUECKGAENGIG.run(context, at(2, 0, 1))
    assertTrue(store.events().single().undone)
  }

  @Test fun `Pause startet einmal, endet mit Vibration und ist danach vorbei`() {
    val now = System.currentTimeMillis()
    WidgetAction.PAUSE.run(context, now - 15 * 60_000 - 1000)
    WidgetAction.PAUSE.run(context, now - 15 * 60_000 - 500)
    assertEquals(1, store.events().size)
    assertEquals(now - 1000, alarm(WidgetAlarms.PAUSE_END)!!.triggerAtMs)
    send(WidgetAlarms.PAUSE_END)
    assertTrue(shadowOf(context.getSystemService(Vibrator::class.java)).isVibrating)
    assertEquals(0L, store.pauseEnd)
  }

  @Test fun `Mitteilung am Pausenende nur wenn eingeschaltet, ohne Ton, und weg bei neuer Pause`() {
    val manager = context.getSystemService(NotificationManager::class.java)
    fun finishPause() {
      store.pauseEnd = System.currentTimeMillis() - 1000
      send(WidgetAlarms.PAUSE_END)
    }
    finishPause()
    assertEquals(0, manager.activeNotifications.size)
    store.notifyPauseEnd = true
    finishPause()
    val n = manager.activeNotifications.single().notification
    assertEquals("Deine Pause ist zu Ende", n.extras.getString(Notification.EXTRA_TITLE))
    val channel = manager.getNotificationChannel(n.channelId)
    assertNull(channel.sound)
    assertFalse(channel.shouldVibrate())
    // selbst beendet: keine Mitteilung, und die alte verschwindet beim Start
    WidgetAction.PAUSE.run(context, at(1, 14, 0))
    WidgetAction.PAUSE.run(context, at(1, 14, 5))
    assertEquals(0, manager.activeNotifications.size)
  }

  @Test fun `Eingestellte Pausenlaenge gilt, Rueckgaengig beendet die Pause`() {
    store.pauseMinutes = 5
    WidgetAction.PAUSE.run(context, at(1, 14, 0))
    assertEquals("bis 14:05", view(at(1, 14, 1), 250, 110).findViewById<TextView>(R.id.gw_pause_info).text)
    WidgetAction.RUECKGAENGIG.run(context, at(1, 14, 1))
    assertEquals(0L, store.pauseEnd)
    assertNull(alarm(WidgetAlarms.PAUSE_END))
    assertEquals("5 Min.", view(at(1, 14, 1)).findViewById<TextView>(R.id.gw_pause_info).text)
  }

  @Test fun `Ohne Erlaubnis fuer puenktliche Wecker startet die Pause trotzdem`() {
    ShadowAlarmManager.setCanScheduleExactAlarms(false)
    WidgetAction.PAUSE.run(context)
    assertTrue(alarm(WidgetAlarms.PAUSE_END) != null)
  }

  @Test fun `Nach einem Neustart laeuft die Pause weiter und die Daten sind da`() {
    WidgetAction.GETRUNKEN.run(context)
    WidgetAction.PAUSE.run(context)
    WidgetAlarms.cancelPauseEnd(context) // Neustart löscht alle Wecker
    send(Intent.ACTION_BOOT_COMPLETED)
    assertEquals(store.pauseEnd, alarm(WidgetAlarms.PAUSE_END)!!.triggerAtMs)
    assertEquals("1 Glas heute", glasses(System.currentTimeMillis()))
  }

  @Test fun `Lief die Pause waehrend des Neustarts ab, vibriert nichts nachtraeglich`() {
    store.pauseEnd = System.currentTimeMillis() - 60_000
    send(Intent.ACTION_BOOT_COMPLETED)
    assertEquals(0L, store.pauseEnd)
    assertFalse(shadowOf(context.getSystemService(Vibrator::class.java)).isVibrating)
  }

  @Test fun `Sprache folgt der App`() {
    store.lang = "ru"
    repeat(3) { WidgetAction.GETRUNKEN.run(context, at(1, 9, it)) }
    assertEquals("Сегодня: 3", glasses(at(1, 10, 0)))
  }

  private val sizes = listOf(250 to 110, 276 to 118, 330 to 118, 250 to 180, 276 to 180, 330 to 200, 380 to 220)
  private val buttons = listOf(R.id.gw_title, R.id.gw_good, R.id.gw_medium, R.id.gw_low, R.id.gw_drink, R.id.gw_pause, R.id.gw_undo)

  @Test fun `Tippflaechen sind in jeder Groesse mindestens 48 dp`() {
    val d = context.resources.displayMetrics.density
    for ((w, h) in sizes) {
      val v = view(at(1, 9, 0), w, h)
      for (id in buttons) {
        val b = v.findViewById<View>(id)
        val name = context.resources.getResourceEntryName(id)
        assertTrue("$name ${b.width / d}x${b.height / d} bei $w x $h", b.width >= 48 * d && b.height >= 48 * d)
        assertTrue("$name ohne Beschriftung", !b.contentDescription.isNullOrEmpty())
      }
    }
  }

  private fun texts(v: View): List<TextView> = when {
    v.visibility != View.VISIBLE -> emptyList()
    v is TextView -> listOf(v)
    v is ViewGroup -> (0 until v.childCount).flatMap { texts(v.getChildAt(it)) }
    else -> emptyList()
  }

  @Test fun `Kein Text wird abgeschnitten oder beruehrt den Rand`() {
    val problems = mutableListOf<String>()
    for (font in listOf(1f, 1.5f, 2f)) for (lang in listOf("de", "en", "uk", "ru")) for (action in WidgetAction.entries.filter { it.name.startsWith("ENERGIE") }) {
      RuntimeEnvironment.setFontScale(font)
      store.clear()
      store.lang = lang
      repeat(12) { WidgetAction.GETRUNKEN.run(context, at(1, 20, it)) }
      action.run(context, at(1, 21, 44))
      for (pause in listOf(false, true)) {
        if (pause) WidgetAction.PAUSE.run(context, at(1, 21, 44))
        for ((w, h) in sizes) {
          val v = view(at(1, 21, 45), w, h)
          val d = context.resources.displayMetrics.density
          for (id in buttons) {
            val button = v.findViewById<ViewGroup>(id)
            for (label in texts(button)) {
              val r = Rect(0, 0, label.width, label.height)
              button.offsetDescendantRectToMyCoords(label, r)
              val side = (label.width - label.layout.getLineWidth(0)) / 2
              val gap = minOf(r.left + side, button.width - r.right + side) / d
              val ok = gap >= 4.5 && r.top >= 0 && r.bottom <= button.height &&
                label.layout.getEllipsisCount(0) == 0 && label.layout.height <= label.height + d && label.textSize / d >= 10
              if (!ok) problems += "$lang ${w}x$h Schrift $font „${label.text}“ Abstand $gap, ${r.top / d}..${r.bottom / d} von ${button.height / d}, Zeile ${label.layout.height / d} in ${label.height / d}"
            }
          }
        }
      }
    }
    assertTrue(problems.distinct().joinToString("\n"), problems.isEmpty())
  }

  @Test fun `Kleinste Groesse zeigt nur Haken und Wort`() {
    WidgetAction.ENERGIE_MITTEL.run(context, at(1, 21, 44))
    assertEquals(View.GONE, view(at(1, 22, 0), 250, 110).findViewById<View>(R.id.gw_medium_time).visibility)
  }

  @Test fun `Zweiter Tipp beendet die Pause ohne Vibration, Doppeltipp nicht`() {
    WidgetAction.PAUSE.run(context, at(1, 14, 0))
    WidgetAction.PAUSE.run(context, at(1, 14, 0, 1))
    assertTrue(store.pauseEnd > 0)
    assertEquals("Pause läuft bis 14:15. Tippen beendet sie", view(at(1, 14, 5)).findViewById<View>(R.id.gw_pause).contentDescription)
    WidgetAction.PAUSE.run(context, at(1, 14, 5))
    assertEquals(0L, store.pauseEnd)
    assertNull(alarm(WidgetAlarms.PAUSE_END))
    assertEquals(1, store.events().count { !it.undone })
    send(WidgetAlarms.PAUSE_END)
    assertFalse(shadowOf(context.getSystemService(Vibrator::class.java)).isVibrating)
  }

  @Test fun `Aktualisieren erreicht ein platziertes Widget`() {
    val shadow = shadowOf(AppWidgetManager.getInstance(context))
    val id = shadow.createWidget(GutgetanWidget::class.java, R.layout.gw_compact)
    WidgetAction.GETRUNKEN.run(context)
    assertEquals(1, AppWidgetManager.getInstance(context).getAppWidgetIds(ComponentName(context, GutgetanWidget::class.java)).size)
    assertEquals("1 Glas heute", shadow.getViewFor(id).findViewById<TextView>(R.id.gw_drink_count).text)
  }
}
