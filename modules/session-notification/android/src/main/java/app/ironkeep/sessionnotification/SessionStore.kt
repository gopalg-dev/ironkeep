package app.ironkeep.sessionnotification

import android.content.ContentValues
import android.database.sqlite.SQLiteDatabase
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/** Native taps use the same SQLite file as Expo, with one short transaction and no background service. */
class SessionStore(private val file: File) {
  fun transact(action: String? = null, id: String? = null, token: String? = null, now: Long = System.currentTimeMillis()): SessionState? {
    if (!file.isFile) return null // Never create a second empty database or run migrations here.
    return SQLiteDatabase.openDatabase(file.path, null, SQLiteDatabase.OPEN_READWRITE or SQLiteDatabase.ENABLE_WRITE_AHEAD_LOGGING).use { db ->
      db.beginTransactionNonExclusive()
      try {
        val state = read(db)
        SessionControls.observe(db, state, now)
        val paused = state?.pausedAt
        val target = if (action == "done") state?.current() else null
        if (state != null && action != null && state.id == id && state.token() == token && state.apply(action, now)) {
          // Only successful user actions count as activity. Widget and notification refreshes never do.
          val clock = db.rawQuery("SELECT value FROM prefs WHERE key = 'session-clock'", null).use {
            if (it.moveToFirst()) runCatching { JSONObject(it.getString(0)) }.getOrNull() else null
          }?.takeIf { it.optString("workout") == id } ?: JSONObject().put("workout", state.id)
          val times = clock.optJSONObject("times") ?: JSONObject()
          val pauses = clock.optJSONArray("pauses") ?: JSONArray()
          if (target != null) times.put("${target.first.optString("exerciseId")}:${target.second}", now)
          if (action == "resume" && paused != null) pauses.put(JSONArray().put(SessionTime.parse(paused)).put(now))
          clock.put("activity", now).put("times", times).put("pauses", pauses)
          db.insertWithOnConflict("prefs", null, ContentValues().apply {
            put("key", "session-clock")
            put("value", clock.toString())
          }, SQLiteDatabase.CONFLICT_REPLACE)
          val patch = ContentValues().apply {
            put("entries", state.entries.toString())
            put("paused_at", state.pausedAt)
            put("paused_ms", state.pausedMs)
          }
          db.update("workouts", patch, "id = ? AND status = 'in_progress'", arrayOf(state.id))
          SessionControls.observe(db, state, now)
        }
        db.setTransactionSuccessful()
        state
      } finally {
        db.endTransaction()
      }
    }
  }

  private fun read(db: SQLiteDatabase): SessionState? {
    val notificationsEnabled = db.rawQuery("SELECT value FROM prefs WHERE key = 'workout-notifications'", null).use {
      !it.moveToFirst() || it.getString(0) == "true"
    }
    val settings = db.rawQuery("SELECT value FROM settings WHERE id = 1", null).use {
      if (it.moveToFirst()) JSONObject(it.getString(0)) else JSONObject()
    }
    return db.rawQuery(
      "SELECT id, day_name, started_at, paused_at, paused_ms, entries FROM workouts WHERE status = 'in_progress' ORDER BY started_at DESC LIMIT 1", null,
    ).use {
      if (!it.moveToFirst()) null else SessionState(
        it.getString(0), it.getString(1), it.getString(2), if (it.isNull(3)) null else it.getString(3),
        if (it.isNull(4)) 0 else it.getLong(4), JSONArray(it.getString(5)), settings, notificationsEnabled,
      )
    }
  }
}
