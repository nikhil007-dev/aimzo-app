package com.aimzo.app.blocker

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import java.util.Calendar

/**
 * Scheduled blocks without opening the app: JS stores the schedule JSON
 * natively; exact alarms fire at each block start/end, and this receiver
 * starts/stops the blocker service to match the current window.
 *
 * Schedule JSON (from JS): [{name, days:[0-6 Sun..Sat], start:"HH:MM",
 * end:"HH:MM", apps:[names], packages:[packageNames], enabled:bool, why}]
 */
object BlockScheduler {
    private const val ACTION = "com.aimzo.app.BLOCK_ALARM"
    private const val REQUEST_CODE = 4202

    data class Block(
        val name: String, val days: List<Int>, val start: String, val end: String,
        val apps: List<String>, val packages: List<String>, val why: String
    )

    fun readBlocks(ctx: Context): List<Block> {
        val json = BlockerPrefs.get(ctx).getString(BlockerPrefs.KEY_SCHEDULES, "[]") ?: "[]"
        val out = ArrayList<Block>()
        try {
            val arr = JSONArray(json)
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                if (!o.optBoolean("enabled", true)) continue
                val days = ArrayList<Int>()
                val dArr = o.optJSONArray("days") ?: JSONArray()
                for (j in 0 until dArr.length()) days.add(dArr.getInt(j))
                fun strings(key: String): List<String> {
                    val a = o.optJSONArray(key) ?: return emptyList()
                    return (0 until a.length()).map { a.getString(it) }
                }
                out.add(
                    Block(
                        o.optString("name", "Scheduled block"), days,
                        o.optString("start", "22:30"), o.optString("end", "06:00"),
                        strings("apps"), strings("packages"), o.optString("why", "")
                    )
                )
            }
        } catch (_: Exception) {
        }
        return out
    }

    /** If now is inside a block window, return that block + its end time. */
    fun activeWindow(ctx: Context, now: Calendar = Calendar.getInstance()): Pair<Block, Long>? {
        val day = now.get(Calendar.DAY_OF_WEEK) - 1 // 0 = Sunday
        val hhmm = String.format(
            "%02d:%02d", now.get(Calendar.HOUR_OF_DAY), now.get(Calendar.MINUTE)
        )
        for (b in readBlocks(ctx)) {
            if (b.packages.isEmpty()) continue
            val overnight = b.end <= b.start
            // For overnight blocks, the early-morning part belongs to the
            // previous day's schedule entry.
            val startedToday = b.days.contains(day) && hhmm >= b.start &&
                (overnight || hhmm < b.end)
            val startedYesterday = overnight && b.days.contains((day + 6) % 7) && hhmm < b.end
            if (!startedToday && !startedYesterday) continue
            val (eh, em) = b.end.split(":").map { it.toInt() }
            val end = now.clone() as Calendar
            end.set(Calendar.HOUR_OF_DAY, eh)
            end.set(Calendar.MINUTE, em)
            end.set(Calendar.SECOND, 0)
            end.set(Calendar.MILLISECOND, 0)
            if (end.timeInMillis <= now.timeInMillis) end.add(Calendar.DAY_OF_YEAR, 1)
            return b to end.timeInMillis
        }
        return null
    }

    /** Start/stop the service to match the schedule right now, then re-arm. */
    fun evaluate(ctx: Context) {
        val prefs = BlockerPrefs.get(ctx)
        val window = activeWindow(ctx)
        val manualActive = prefs.getBoolean(BlockerPrefs.KEY_ACTIVE, false) &&
            !prefs.getBoolean(BlockerPrefs.KEY_SCHEDULED, false) &&
            System.currentTimeMillis() < prefs.getLong(BlockerPrefs.KEY_ENDS_AT, 0L)
        if (window != null && !manualActive) {
            val (block, endsAt) = window
            BlockerPrefs.saveBlock(
                ctx, block.packages, block.apps, endsAt, block.why, block.name, true
            )
            BlockerService.start(ctx)
        } else if (window == null &&
            prefs.getBoolean(BlockerPrefs.KEY_ACTIVE, false) &&
            prefs.getBoolean(BlockerPrefs.KEY_SCHEDULED, false)
        ) {
            BlockerPrefs.clearBlock(ctx)
            BlockerService.stop(ctx)
        }
        arm(ctx)
    }

    /** Arm one exact alarm at the next block start or end, whichever is first. */
    fun arm(ctx: Context) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pending = PendingIntent.getBroadcast(
            ctx, REQUEST_CODE,
            Intent(ctx, BlockAlarmReceiver::class.java).setAction(ACTION),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val now = Calendar.getInstance()
        var next: Long? = null
        for (b in readBlocks(ctx)) {
            for (offset in 0..7) {
                val dayCal = now.clone() as Calendar
                dayCal.add(Calendar.DAY_OF_YEAR, offset)
                val day = dayCal.get(Calendar.DAY_OF_WEEK) - 1
                if (!b.days.contains(day)) continue
                for (time in listOf(b.start, b.end)) {
                    val (h, m) = time.split(":").map { it.toInt() }
                    val at = dayCal.clone() as Calendar
                    at.set(Calendar.HOUR_OF_DAY, h)
                    at.set(Calendar.MINUTE, m)
                    at.set(Calendar.SECOND, 0)
                    at.set(Calendar.MILLISECOND, 0)
                    // Overnight end lands the next morning.
                    if (time == b.end && b.end <= b.start) at.add(Calendar.DAY_OF_YEAR, 1)
                    if (at.timeInMillis > now.timeInMillis &&
                        (next == null || at.timeInMillis < next)
                    ) next = at.timeInMillis
                }
            }
        }
        if (next == null) {
            am.cancel(pending)
            return
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pending)
            } else {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pending)
            }
        } catch (_: Exception) {
            try {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pending)
            } catch (_: Exception) {
            }
        }
    }
}

class BlockAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        BlockScheduler.evaluate(context)
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action == Intent.ACTION_BOOT_COMPLETED) {
            BlockScheduler.evaluate(context)
        }
    }
}
