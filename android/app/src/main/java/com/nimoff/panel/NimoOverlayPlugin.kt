package com.nimoff.panel

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

@CapacitorPlugin(
    name = "NimoOverlay",
    permissions = [
        Permission(
            strings = [Manifest.permission.POST_NOTIFICATIONS],
            alias = "notifications"
        )
    ]
)
class NimoOverlayPlugin : Plugin() {

    @PluginMethod
    fun getDeviceId(call: PluginCall) {
        val ret = JSObject()
        ret.put("deviceId", SecureActivationStore.getDeviceId(context))
        call.resolve(ret)
    }

    @PluginMethod
    fun saveActivation(call: PluginCall) {
        val payload = call.getString("payload")
        if (payload.isNullOrBlank()) {
            call.reject("Activation payload is required.")
            return
        }
        SecureActivationStore.saveActivation(context, payload)
        call.resolve()
    }

    @PluginMethod
    fun getActivation(call: PluginCall) {
        val ret = JSObject()
        ret.put("payload", SecureActivationStore.getActivation(context))
        call.resolve(ret)
    }

    @PluginMethod
    fun clearActivation(call: PluginCall) {
        SecureActivationStore.clearActivation(context)
        if (FloatingOverlayService.isRunning) {
            val stopIntent = Intent(context, FloatingOverlayService::class.java).apply {
                action = FloatingOverlayService.ACTION_STOP
            }
            context.startService(stopIntent)
        }
        call.resolve()
    }

    @PluginMethod
    fun setServerUrl(call: PluginCall) {
        val url = call.getString("url") ?: ""
        SecureActivationStore.saveServerUrl(context, url)
        call.resolve()
    }

    @PluginMethod
    fun getServerUrl(call: PluginCall) {
        val ret = JSObject()
        ret.put("url", SecureActivationStore.getServerUrl(context))
        call.resolve(ret)
    }

    @PluginMethod
    fun checkOverlayPermission(call: PluginCall) {
        val ret = JSObject()
        ret.put("granted", Settings.canDrawOverlays(context))
        call.resolve(ret)
    }

    @PluginMethod
    fun requestOverlayPermission(call: PluginCall) {
        if (Settings.canDrawOverlays(context)) {
            val ret = JSObject()
            ret.put("granted", true)
            call.resolve(ret)
            return
        }
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:${context.packageName}")
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        val ret = JSObject()
        ret.put("granted", false)
        ret.put("openedSettings", true)
        call.resolve(ret)
    }

    @PluginMethod
    fun requestNotificationPermission(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            val ret = JSObject()
            ret.put("granted", true)
            call.resolve(ret)
            return
        }
        if (getPermissionState("notifications") == PermissionState.GRANTED) {
            val ret = JSObject()
            ret.put("granted", true)
            call.resolve(ret)
            return
        }
        requestPermissionForAlias("notifications", call, "notificationPermissionCallback")
    }

    @PermissionCallback
    private fun notificationPermissionCallback(call: PluginCall) {
        val granted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
        val ret = JSObject()
        ret.put("granted", granted)
        call.resolve(ret)
    }

    @PluginMethod
    fun startOverlay(call: PluginCall) {
        if (!SecureActivationStore.hasValidLocalActivation(context)) {
            call.reject("App must be activated with a valid key first.")
            return
        }
        if (!Settings.canDrawOverlays(context)) {
            call.reject("Overlay permission (Display over other apps) is required.")
            return
        }

        val opacity = call.getFloat("opacity", SecureActivationStore.getOverlayOpacity(context)) ?: 0.92f
        val size = call.getString("size") ?: SecureActivationStore.getOverlaySize(context)

        val intent = Intent(context, FloatingOverlayService::class.java).apply {
            action = FloatingOverlayService.ACTION_START
            putExtra(FloatingOverlayService.EXTRA_OPACITY, opacity)
            putExtra(FloatingOverlayService.EXTRA_SIZE, size)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent)
        } else {
            context.startService(intent)
        }

        val ret = JSObject()
        ret.put("running", true)
        call.resolve(ret)
    }

    @PluginMethod
    fun stopOverlay(call: PluginCall) {
        val intent = Intent(context, FloatingOverlayService::class.java).apply {
            action = FloatingOverlayService.ACTION_STOP
        }
        context.startService(intent)
        val ret = JSObject()
        ret.put("running", false)
        call.resolve(ret)
    }

    @PluginMethod
    fun updateOverlayConfig(call: PluginCall) {
        val opacity = call.getFloat("opacity")
        val size = call.getString("size")
        val minimized = call.getBoolean("minimized")

        SecureActivationStore.saveOverlayConfig(context, opacity, size, minimized)

        if (FloatingOverlayService.isRunning) {
            val intent = Intent(context, FloatingOverlayService::class.java).apply {
                action = FloatingOverlayService.ACTION_UPDATE_CONFIG
                if (opacity != null) putExtra(FloatingOverlayService.EXTRA_OPACITY, opacity)
                if (size != null) putExtra(FloatingOverlayService.EXTRA_SIZE, size)
                if (minimized != null) putExtra(FloatingOverlayService.EXTRA_MINIMIZED, minimized)
            }
            context.startService(intent)
        }
        call.resolve()
    }

    @PluginMethod
    fun getOverlayStatus(call: PluginCall) {
        val (x, y) = SecureActivationStore.getOverlayPosition(context)
        val ret = JSObject()
        ret.put("running", FloatingOverlayService.isRunning)
        ret.put("permissionGranted", Settings.canDrawOverlays(context))
        ret.put("opacity", SecureActivationStore.getOverlayOpacity(context))
        ret.put("size", SecureActivationStore.getOverlaySize(context))
        ret.put("minimized", SecureActivationStore.isOverlayMinimized(context))
        ret.put("x", x)
        ret.put("y", y)
        call.resolve(ret)
    }
}
