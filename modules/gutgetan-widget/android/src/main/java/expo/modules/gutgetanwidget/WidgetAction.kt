package expo.modules.gutgetanwidget

import android.content.Context

/**
 * Alle Aktionen des Widgets, unabhängig von der Oberfläche. Ein späterer Auslöser (NFC-Sticker,
 * Bluetooth-Taster) braucht nur `WidgetAction.GETRUNKEN.run(context)` aufzurufen.
 */
enum class WidgetAction {
  GETRUNKEN,
  PAUSE,
  ENERGIE_GUT,
  ENERGIE_MITTEL,
  ENERGIE_WENIG,
  RUECKGAENGIG;

  fun run(context: Context, now: Long = System.currentTimeMillis()) {
    val store = WidgetStore(context)
    when (this) {
      GETRUNKEN -> store.add(WidgetEvent.GLAS, null, now)
      PAUSE -> startPause(context, store, now)
      ENERGIE_GUT -> energy(store, "gut", now)
      ENERGIE_MITTEL -> energy(store, "mittel", now)
      ENERGIE_WENIG -> energy(store, "wenig", now)
      RUECKGAENGIG -> undo(context, store, now)
    }
    GutgetanWidget.refresh(context, now)
  }

  /** Doppeltipp auf dieselbe Stufe zählt als ein Eintrag, damit „Rückgängig“ sichtbar wirkt. */
  private fun energy(store: WidgetStore, value: String, now: Long) {
    val last = store.lastEnergy()
    if (last != null && last.value == value && now - last.at in 0..5_000) return
    store.add(WidgetEvent.ENERGIE, value, now)
  }

  /** Läuft schon eine Pause, passiert nichts – ein versehentlicher zweiter Tipp startet sie nicht neu. */
  private fun startPause(context: Context, store: WidgetStore, now: Long) {
    if (store.pauseEnd > now) return
    store.pauseEnd = now + store.pauseMinutes * 60_000L
    store.add(WidgetEvent.PAUSE, null, now)
    WidgetAlarms.schedulePauseEnd(context, store.pauseEnd)
  }

  private fun undo(context: Context, store: WidgetStore, now: Long) {
    val undone = store.undoLast(now) ?: return
    if (undone.kind == WidgetEvent.PAUSE) {
      store.pauseEnd = 0
      WidgetAlarms.cancelPauseEnd(context)
    }
  }
}
