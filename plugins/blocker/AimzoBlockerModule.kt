package com.aimzo.app.blocker

import android.app.AppOpsManager
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray

/**
 * AimzoBlocker — real Android app blocking + Do Not Disturb control.
 *
 * Blocking runs in [BlockerService] (foreground service): it watches the
 * foreground app via UsageStatsManager (Usage Access permission) and shows
 * a full-screen overlay (Display over other apps permission) whenever a
 * blocked app comes to the front during a lock session.
 */
class AimzoBlockerModule(private val ctx: ReactApplicationContext) :
    ReactContextBaseJavaModule(ctx) {

    override fun getName(): String = "AimzoBlocker"

    private fun hasUsageAccess(): Boolean {
        val appOps = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName
            )
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName
            )
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    private fun notificationManager(): NotificationManager =
        ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    @ReactMethod
    fun getStatus(promise: Promise) {
        try {
            val nm = notificationManager()
            val prefs = BlockerPrefs.get(ctx)
            val map = Arguments.createMap().apply {
                putBoolean("usageAccess", hasUsageAccess())
                putBoolean("overlay", Settings.canDrawOverlays(ctx))
                putBoolean("dndAccess", nm.isNotificationPolicyAccessGranted)
                putBoolean(
                    "dndOn",
                    nm.currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_ALL
                )
                putBoolean("blocking", prefs.getBoolean(BlockerPrefs.KEY_ACTIVE, false))
                putDouble("blockEndsAt", prefs.getLong(BlockerPrefs.KEY_ENDS_AT, 0L).toDouble())
            }
            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("status_error", e.message)
        }
    }

    /** Launcher apps the user can pick from (name + package), sorted by name. */
    @ReactMethod
    fun getInstalledApps(promise: Promise) {
        try {
            val pm = ctx.packageManager
            val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
            val resolved = pm.queryIntentActivities(intent, 0)
            val seen = HashSet<String>()
            val arr = Arguments.createArray()
            val apps = resolved
                .map { it.activityInfo.packageName to it.loadLabel(pm).toString() }
                .filter { (pkg, _) -> pkg != ctx.packageName && seen.add(pkg) }
                .sortedBy { it.second.lowercase() }
            for ((pkg, name) in apps) {
                arr.pushMap(Arguments.createMap().apply {
                    putString("packageName", pkg)
                    putString("name", name)
                })
            }
            promise.resolve(arr)
        } catch (e: Exception) {
            promise.reject("apps_error", e.message)
        }
    }

    @ReactMethod
    fun startBlocking(
        packages: ReadableArray,
        names: ReadableArray,
        endsAtMs: Double,
        why: String,
        blockName: String,
        promise: Promise
    ) {
        try {
            val pkgs = ArrayList<String>()
            for (i in 0 until packages.size()) packages.getString(i)?.let { pkgs.add(it) }
            val appNames = ArrayList<String>()
            for (i in 0 until names.size()) names.getString(i)?.let { appNames.add(it) }
            BlockerPrefs.saveBlock(ctx, pkgs, appNames, endsAtMs.toLong(), why, blockName, false)
            BlockerService.start(ctx)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("start_error", e.message)
        }
    }

    @ReactMethod
    fun stopBlocking(promise: Promise) {
        try {
            BlockerPrefs.clearBlock(ctx)
            BlockerService.stop(ctx)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("stop_error", e.message)
        }
    }

    /** Store scheduled blocks (JSON) natively and arm exact alarms for them. */
    @ReactMethod
    fun setSchedules(json: String, promise: Promise) {
        try {
            BlockerPrefs.get(ctx).edit()
                .putString(BlockerPrefs.KEY_SCHEDULES, json).apply()
            BlockScheduler.arm(ctx)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("schedules_error", e.message)
        }
    }

    /** Turn Do Not Disturb on/off. Needs notification-policy access. */
    @ReactMethod
    fun setDnd(on: Boolean, promise: Promise) {
        try {
            val nm = notificationManager()
            if (!nm.isNotificationPolicyAccessGranted) {
                promise.resolve(false)
                return
            }
            nm.setInterruptionFilter(
                if (on) NotificationManager.INTERRUPTION_FILTER_NONE
                else NotificationManager.INTERRUPTION_FILTER_ALL
            )
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("dnd_error", e.message)
        }
    }

    /** Deep-link to the exact system Settings screen for a permission. */
    @ReactMethod
    fun openSettings(kind: String) {
        val intent = when (kind) {
            "usage" -> Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
            "overlay" -> Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:${ctx.packageName}")
            )
            "dnd" -> Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)
            else -> Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:${ctx.packageName}")
            )
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            ctx.startActivity(intent)
        } catch (e: Exception) {
            try {
                ctx.startActivity(
                    Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
            } catch (_: Exception) {
            }
        }
    }
}
