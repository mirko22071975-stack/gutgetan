package expo.modules.gutgetanwidget

import android.app.AlarmManager
import android.app.Application
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Looper
import android.os.Vibrator
import android.view.View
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
import org.robolectric.shadows.ShadowAlarmManager
import java.time.LocalDateTime
import java.time.ZoneId
import java.util.TimeZone

/** Läuft ohne Handy: `./gradlew :gutgetan-widget:testDebugUnitTest` im erzeugten android-Ordner. */
@RunWith(RobolectricTestRunner::class)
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

  private fun view(now: Long, tall: Boolean = false): View =
    GutgetanWidget.build(context, now, tall).apply(context, FrameLayout(context))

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
    assertEquals("14:05", today.findViewById<TextView>(R.id.gw_low_time).text)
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

  @Test fun `Eingestellte Pausenlaenge gilt, Rueckgaengig beendet die Pause`() {
    store.pauseMinutes = 5
    WidgetAction.PAUSE.run(context, at(1, 14, 0))
    assertEquals("bis 14:05", view(at(1, 14, 1)).findViewById<TextView>(R.id.gw_pause_info).text)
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

  @Test fun `Tippflaechen sind bei kleinster Groesse mindestens 48 dp`() {
    for ((w, h, tall) in listOf(Triple(250, 110, false), Triple(250, 180, true))) {
      val v = view(at(1, 9, 0), tall)
      val d = context.resources.displayMetrics.density
      v.measure(
        View.MeasureSpec.makeMeasureSpec((w * d).toInt(), View.MeasureSpec.EXACTLY),
        View.MeasureSpec.makeMeasureSpec((h * d).toInt(), View.MeasureSpec.EXACTLY),
      )
      v.layout(0, 0, v.measuredWidth, v.measuredHeight)
      for (id in listOf(R.id.gw_title, R.id.gw_good, R.id.gw_medium, R.id.gw_low, R.id.gw_drink, R.id.gw_pause, R.id.gw_undo)) {
        val b = v.findViewById<View>(id)
        val name = context.resources.getResourceEntryName(id)
        assertTrue("$name ${b.width}x${b.height} bei $w x $h", b.width >= 48 * d && b.height >= 48 * d)
        assertTrue("$name ohne Beschriftung", !b.contentDescription.isNullOrEmpty())
      }
    }
  }

  @Test fun `Aktualisieren erreicht ein platziertes Widget`() {
    val shadow = shadowOf(AppWidgetManager.getInstance(context))
    val id = shadow.createWidget(GutgetanWidget::class.java, R.layout.gw_compact)
    WidgetAction.GETRUNKEN.run(context)
    assertEquals(1, AppWidgetManager.getInstance(context).getAppWidgetIds(ComponentName(context, GutgetanWidget::class.java)).size)
    assertEquals("1 Glas heute", shadow.getViewFor(id).findViewById<TextView>(R.id.gw_drink_count).text)
  }
}
