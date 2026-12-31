package com.aimzo.app.blocker

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Shared state between the JS module, the service and the alarm receiver. */
object BlockerPrefs {
    const val NAME = "aimzo_blocker"
    const val KEY_ACTIVE = "active"
    const val KEY_PACKAGES = "packages"
    const val KEY_NAMES = "names"
    const val KEY_ENDS_AT = "endsAt"
    const val KEY_WHY = "why"
    const val KEY_BLOCK_NAME = "blockName"
    const val KEY_SCHEDULED = "scheduled"
    const val KEY_SCHEDULES = "schedulesJson"

    fun get(ctx: Context): SharedPreferences =
        ctx.getSharedPreferences(NAME, Context.MODE_PRIVATE)

    fun saveBlock(
        ctx: Context, packages: List<String>, names: List<String>,
        endsAt: Long, why: String, blockName: String, scheduled: Boolean
    ) {
        get(ctx).edit()
            .putBoolean(KEY_ACTIVE, true)
            .putString(KEY_PACKAGES, packages.joinToString("\n"))
            .putString(KEY_NAMES, names.joinToString("\n"))
            .putLong(KEY_ENDS_AT, endsAt)
            .putString(KEY_WHY, why)
            .putString(KEY_BLOCK_NAME, blockName)
            .putBoolean(KEY_SCHEDULED, scheduled)
            .apply()
    }

    fun clearBlock(ctx: Context) {
        get(ctx).edit().putBoolean(KEY_ACTIVE, false).putLong(KEY_ENDS_AT, 0L).apply()
    }

    fun packages(ctx: Context): Set<String> =
        (get(ctx).getString(KEY_PACKAGES, "") ?: "")
            .split("\n").filter { it.isNotBlank() }.toSet()

    fun names(ctx: Context): List<String> =
        (get(ctx).getString(KEY_NAMES, "") ?: "")
            .split("\n").filter { it.isNotBlank() }
}

/**
 * Foreground service that enforces a lock session: polls the foreground
 * app (UsageStatsManager) and covers blocked apps with a full-screen
 * overlay showing the countdown, the user's why, and a way back to Aimzo.
 */
class BlockerService : Service() {

    private val handler = Handler(Looper.getMainLooper())
    private var overlay: View? = null
    private var countdownText: TextView? = null
    private var titleText: TextView? = null
    private var lastForeground: String? = null
    private var running = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        startForegroundWithNotification()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val prefs = BlockerPrefs.get(this)
        if (!prefs.getBoolean(BlockerPrefs.KEY_ACTIVE, false) ||
            System.currentTimeMillis() >= prefs.getLong(BlockerPrefs.KEY_ENDS_AT, 0L)
        ) {
            BlockerPrefs.clearBlock(this)
            stopSelf()
            return START_NOT_STICKY
        }
        startForegroundWithNotification()
        if (!running) {
            running = true
            handler.post(poll)
        }
        return START_STICKY
    }

    override fun onDestroy() {
        running = false
        handler.removeCallbacksAndMessages(null)
        hideOverlay()
        super.onDestroy()
    }

    private val poll = object : Runnable {
        override fun run() {
            if (!running) return
            tick()
            handler.postDelayed(this, 700)
        }
    }

    private fun tick() {
        val prefs = BlockerPrefs.get(this)
        val endsAt = prefs.getLong(BlockerPrefs.KEY_ENDS_AT, 0L)
        val now = System.currentTimeMillis()
        if (!prefs.getBoolean(BlockerPrefs.KEY_ACTIVE, false) || now >= endsAt) {
            BlockerPrefs.clearBlock(this)
            hideOverlay()
            stopSelf()
            return
        }
        val fg = foregroundPackage() ?: lastForeground
        if (fg != null) lastForeground = fg
        val blocked = BlockerPrefs.packages(this)
        if (fg != null && fg != packageName && blocked.contains(fg)) {
            showOverlay(fg, endsAt - now, prefs)
        } else {
            hideOverlay()
        }
        updateCountdown(endsAt - now)
    }

    private fun foregroundPackage(): String? {
        return try {
            val usm = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
            val now = System.currentTimeMillis()
            var latest: String? = null
            var latestTime = 0L
            val events = usm.queryEvents(now - 20_000, now)
            val event = UsageEvents.Event()
            while (events.hasNextEvent()) {
                events.getNextEvent(event)
                if (event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND &&
                    event.timeStamp >= latestTime
                ) {
                    latestTime = event.timeStamp
                    latest = event.packageName
                }
            }
            if (latest != null) return latest
            // Fallback (first poll after service start): most recently used app.
            val stats = usm.queryUsageStats(
                UsageStatsManager.INTERVAL_DAILY, now - 3_600_000, now
            )
            stats?.maxByOrNull { it.lastTimeUsed }?.packageName
        } catch (e: Exception) {
            null
        }
    }

    private fun appLabel(pkg: String): String = try {
        val pm = packageManager
        pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
    } catch (e: Exception) {
        val names = BlockerPrefs.names(this)
        val pkgs = BlockerPrefs.packages(this).toList()
        val i = pkgs.indexOf(pkg)
        if (i in names.indices) names[i] else pkg
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun showOverlay(pkg: String, remainingMs: Long, prefs: SharedPreferences) {
        if (!Settings.canDrawOverlays(this)) return
        if (overlay == null) {
            val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
            val root = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(dp(32), dp(32), dp(32), dp(32))
                setBackgroundColor(Color.parseColor("#0E140D"))
            }
            fun text(size: Float, color: String, bold: Boolean = false): TextView =
                TextView(this).apply {
                    textSize = size
                    setTextColor(Color.parseColor(color))
                    gravity = Gravity.CENTER
                    if (bold) setTypeface(typeface, Typeface.BOLD)
                }
            root.addView(text(44f, "#A8D97A").apply { text = "🔒" })
            titleText = text(26f, "#F4F4F5", true).apply {
                setPadding(0, dp(14), 0, dp(6))
            }
            root.addView(titleText)
            countdownText = text(52f, "#A8D97A", true)
            root.addView(countdownText)
            root.addView(text(14f, "#A1A1AA").apply { text = "left in this lock" })
            val why = prefs.getString(BlockerPrefs.KEY_WHY, "") ?: ""
            if (why.isNotBlank()) {
                root.addView(text(17f, "#E8F0E0").apply {
                    text = "“$why”"
                    setTypeface(typeface, Typeface.ITALIC)
                    setPadding(0, dp(22), 0, 0)
                })
            }
            root.addView(text(14f, "#A1A1AA").apply {
                text = "Stay anchored to your why."
                setPadding(0, dp(10), 0, dp(28))
            })
            fun pill(label: String, filled: Boolean): Button = Button(this).apply {
                text = label
                textSize = 16f
                isAllCaps = false
                setTextColor(Color.parseColor(if (filled) "#111113" else "#F4F4F5"))
                background = GradientDrawable().apply {
                    cornerRadius = dp(999).toFloat()
                    if (filled) setColor(Color.parseColor("#A8D97A"))
                    else {
                        setColor(Color.parseColor("#1A1B1D"))
                        setStroke(dp(1), Color.parseColor("#3A3D3A"))
                    }
                }
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, dp(56)
                ).apply { topMargin = dp(10) }
                setOnClickListener { openAimzo() }
            }
            root.addView(pill("Back to Aimzo home", true))
            root.addView(pill("Break lock in Aimzo", false))

            val params = WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                else @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE,
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
            )
            try {
                wm.addView(root, params)
                overlay = root
            } catch (e: Exception) {
                overlay = null
            }
        }
        titleText?.text = "${appLabel(pkg)} is locked"
        updateCountdown(remainingMs)
    }

    private fun updateCountdown(remainingMs: Long) {
        val totalSec = maxOf(0L, remainingMs / 1000)
        val h = totalSec / 3600
        val m = (totalSec % 3600) / 60
        val s = totalSec % 60
        countdownText?.text = if (h > 0)
            String.format(Locale.US, "%d:%02d:%02d", h, m, s)
        else
            String.format(Locale.US, "%02d:%02d", m, s)
    }

    private fun hideOverlay() {
        val view = overlay ?: return
        overlay = null
        countdownText = null
        titleText = null
        try {
            (getSystemService(Context.WINDOW_SERVICE) as WindowManager).removeView(view)
        } catch (_: Exception) {
        }
    }

    private fun openAimzo() {
        hideOverlay()
        val intent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP
            )
        }
        if (intent != null) startActivity(intent)
    }

    private fun startForegroundWithNotification() {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            nm.createNotificationChannel(
                NotificationChannel(
                    CHANNEL_ID, "Aimzo lock", NotificationManager.IMPORTANCE_LOW
                ).apply { description = "Shows while a lock session is blocking apps" }
            )
        }
        val prefs = BlockerPrefs.get(this)
        val endsAt = prefs.getLong(BlockerPrefs.KEY_ENDS_AT, 0L)
        val until = if (endsAt > 0)
            SimpleDateFormat("h:mm a", Locale.US).format(Date(endsAt)) else ""
        val count = BlockerPrefs.packages(this).size
        val openIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        val pending = PendingIntent.getActivity(
            this, 0, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
            Notification.Builder(this, CHANNEL_ID) else @Suppress("DEPRECATION")
            Notification.Builder(this)
        val notification = builder
            .setContentTitle("Aimzo lock active 🔒")
            .setContentText(
                "Blocking $count app${if (count == 1) "" else "s"}" +
                    if (until.isNotEmpty()) " until $until" else ""
            )
            .setSmallIcon(android.R.drawable.ic_lock_lock)
            .setContentIntent(pending)
            .setOngoing(true)
            .build()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(
                    NOTIFICATION_ID, notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                )
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
        } catch (e: Exception) {
            // If the system refuses FGS (rare), keep running as a plain service.
            try { startForeground(NOTIFICATION_ID, notification) } catch (_: Exception) {}
        }
    }

    companion object {
        private const val CHANNEL_ID = "aimzo-blocker"
        private const val NOTIFICATION_ID = 4201

        fun start(ctx: Context) {
            val intent = Intent(ctx, BlockerService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ctx.startForegroundService(intent)
            } else {
                ctx.startService(intent)
            }
        }

        fun stop(ctx: Context) {
            ctx.stopService(Intent(ctx, BlockerService::class.java))
        }
    }
}
