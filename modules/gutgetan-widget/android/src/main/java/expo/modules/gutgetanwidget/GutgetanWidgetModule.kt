package expo.modules.gutgetanwidget

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray

/** Verbindung zwischen App (src/widget.ts) und Widget. */
class GutgetanWidgetModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("GutgetanWidget")

    Function("getEvents") {
      JSONArray(WidgetStore(context).events().map { it.toJson() }).toString()
    }

    Function("removeEvents") { ids: List<String> -> WidgetStore(context).remove(ids) }

    Function("clear") {
      WidgetStore(context).clear()
      WidgetAlarms.cancelPauseEnd(context)
      GutgetanWidget.refresh(context)
    }

    Function("setSettings") { pauseMinutes: Int, notifyPauseEnd: Boolean, lang: String ->
      val store = WidgetStore(context)
      store.pauseMinutes = pauseMinutes
      store.notifyPauseEnd = notifyPauseEnd
      store.lang = lang
      GutgetanWidget.refresh(context)
    }

    Function("canExact") { WidgetAlarms.canExact(context) }

    Function("openExactSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        context.startActivity(
          Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
      }
    }
  }
}
