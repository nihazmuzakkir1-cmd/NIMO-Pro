package com.nimoff.panel

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.hardware.display.DisplayManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Choreographer
import android.view.Display
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import kotlin.math.abs
import kotlin.math.roundToInt

class FloatingOverlayService : Service() {

    companion object {
        const val ACTION_START = "com.nimoff.panel.action.START_OVERLAY"
        const val ACTION_STOP = "com.nimoff.panel.action.STOP_OVERLAY"
        const val ACTION_UPDATE_CONFIG = "com.nimoff.panel.action.UPDATE_OVERLAY_CONFIG"

        const val EXTRA_OPACITY = "extra_opacity"
        const val EXTRA_SIZE = "extra_size"
        const val EXTRA_MINIMIZED = "extra_minimized"

        private const val CHANNEL_ID = "nimo_ff_overlay_channel"
        private const val NOTIFICATION_ID = 7401

        @Volatile
        var isRunning: Boolean = false
            private set
    }

    private lateinit var windowManager: WindowManager
    private var rootView: LinearLayout? = null
    private var minimizedPill: LinearLayout? = null
    private var expandedCard: LinearLayout? = null
    private lateinit var layoutParams: WindowManager.LayoutParams

    private var timerTextView: TextView? = null
    private var pillTimerTextView: TextView? = null
    private var fpsTextView: TextView? = null
    private var tabContentTextView: TextView? = null
    private var timerToggleBtn: Button? = null
    private var drillBtn: Button? = null

    private var isMinimized = false
    private var panelOpacity = 0.92f
    private var panelSize = "standard"

    private var timerRunning = true
    private var elapsedSeconds = 0
    private var activeTab = "sens" // sens | hud | aim
    private var drillActive = false
    private var drillSecondsLeft = 15

    private val handler = Handler(Looper.getMainLooper())
    private var lastFrameNanos = 0L
    private var frameCount = 0
    private var currentFps = 0
    private var maxDisplayHz = 60

    private val frameCallback = object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
            if (!isRunning) return
            if (lastFrameNanos == 0L) {
                lastFrameNanos = frameTimeNanos
            }
            frameCount++
            val elapsedNanos = frameTimeNanos - lastFrameNanos
            if (elapsedNanos >= 1_000_000_000L) {
                currentFps = ((frameCount * 1_000_000_000.0) / elapsedNanos).roundToInt()
                frameCount = 0
                lastFrameNanos = frameTimeNanos
                updateFpsReadout()
            }
            Choreographer.getInstance().postFrameCallback(this)
        }
    }

    private val timerRunnable = object : Runnable {
        override fun run() {
            if (!isRunning) return
            if (timerRunning) {
                elapsedSeconds++
                updateTimerReadout()
            }
            if (drillActive) {
                if (drillSecondsLeft > 1) {
                    drillSecondsLeft--
                } else {
                    drillActive = false
                    drillSecondsLeft = 15
                }
                if (activeTab == "aim") {
                    renderActiveTab()
                }
            }
            handler.postDelayed(this, 1000L)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        maxDisplayHz = readDisplayRefreshRate()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopSelfCleanly()
                return START_NOT_STICKY
            }
            ACTION_UPDATE_CONFIG -> {
                if (intent.hasExtra(EXTRA_OPACITY)) {
                    panelOpacity = intent.getFloatExtra(EXTRA_OPACITY, panelOpacity)
                    SecureActivationStore.saveOverlayConfig(this, opacity = panelOpacity)
                }
                if (intent.hasExtra(EXTRA_SIZE)) {
                    panelSize = intent.getStringExtra(EXTRA_SIZE) ?: panelSize
                    SecureActivationStore.saveOverlayConfig(this, size = panelSize)
                }
                if (intent.hasExtra(EXTRA_MINIMIZED)) {
                    isMinimized = intent.getBooleanExtra(EXTRA_MINIMIZED, isMinimized)
                    SecureActivationStore.saveOverlayConfig(this, minimized = isMinimized)
                }
                applyOverlayVisualConfig()
                return START_STICKY
            }
        }

        if (!Settings.canDrawOverlays(this) || !SecureActivationStore.hasValidLocalActivation(this)) {
            stopSelfCleanly()
            return START_NOT_STICKY
        }

        panelOpacity = SecureActivationStore.getOverlayOpacity(this)
        panelSize = SecureActivationStore.getOverlaySize(this)
        isMinimized = SecureActivationStore.isOverlayMinimized(this)

        if (intent != null) {
            if (intent.hasExtra(EXTRA_OPACITY)) {
                panelOpacity = intent.getFloatExtra(EXTRA_OPACITY, panelOpacity)
                SecureActivationStore.saveOverlayConfig(this, opacity = panelOpacity)
            }
            if (intent.hasExtra(EXTRA_SIZE)) {
                panelSize = intent.getStringExtra(EXTRA_SIZE) ?: panelSize
                SecureActivationStore.saveOverlayConfig(this, size = panelSize)
            }
        }

        startForegroundNotification()
        if (rootView == null) {
            buildAndAttachOverlay()
        } else {
            applyOverlayVisualConfig()
        }

        if (!isRunning) {
            isRunning = true
            handler.postDelayed(timerRunnable, 1000L)
            Choreographer.getInstance().postFrameCallback(frameCallback)
        }

        return START_STICKY
    }

    override fun onDestroy() {
        isRunning = false
        handler.removeCallbacks(timerRunnable)
        Choreographer.getInstance().removeFrameCallback(frameCallback)
        rootView?.let { view ->
            try {
                windowManager.removeView(view)
            } catch (_: Exception) {
            }
        }
        rootView = null
        super.onDestroy()
    }

    private fun stopSelfCleanly() {
        isRunning = false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } else {
            @Suppress("DEPRECATION")
            stopForeground(true)
        }
        stopSelf()
    }

    private fun startForegroundNotification() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "NIMO FF PANEL Companion",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Keeps the floating gaming companion overlay active over other apps."
            }
            val nm = getSystemService(NotificationManager::class.java)
            nm?.createNotificationChannel(channel)
        }

        val openAppIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val openPending = PendingIntent.getActivity(
            this,
            0,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val stopIntent = Intent(this, FloatingOverlayService::class.java).apply {
            action = ACTION_STOP
        }
        val stopPending = PendingIntent.getService(
            this,
            1,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("NIMO FF PANEL Overlay Active")
            .setContentText("Companion timer, refresh rate & HUD guides running.")
            .setSmallIcon(R.drawable.ic_nimo_overlay)
            .setOngoing(true)
            .setContentIntent(openPending)
            .addAction(0, "Stop Overlay", stopPending)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun readDisplayRefreshRate(): Int {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val dm = getSystemService(DisplayManager::class.java)
                dm?.getDisplay(Display.DEFAULT_DISPLAY)?.refreshRate?.roundToInt() ?: 60
            } else {
                @Suppress("DEPRECATION")
                windowManager.defaultDisplay?.refreshRate?.roundToInt() ?: 60
            }
        } catch (_: Exception) {
            60
        }
    }

    private fun dp(value: Int): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            resources.displayMetrics
        ).roundToInt()
    }

    private fun buildAndAttachOverlay() {
        val (savedX, savedY) = SecureActivationStore.getOverlayPosition(this)
        val windowType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        layoutParams = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            windowType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = savedX
            y = savedY
        }

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }

        // 1. Minimized floating draggable pill
        val pill = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(12), dp(8), dp(12), dp(8))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#EE0B0B10"))
                cornerRadius = dp(24).toFloat()
                setStroke(dp(1), Color.parseColor("#E11D48"))
            }
        }

        val pillBadge = TextView(this).apply {
            text = "NIMO"
            setTextColor(Color.parseColor("#FB7185"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setTypeface(Typeface.DEFAULT_BOLD)
        }
        pillTimerTextView = TextView(this).apply {
            text = "00:00"
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setTypeface(Typeface.MONOSPACE)
            setPadding(dp(8), 0, dp(8), 0)
        }
        val expandLabel = TextView(this).apply {
            text = "OPEN"
            setTextColor(Color.parseColor("#F43F5E"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
            setTypeface(Typeface.DEFAULT_BOLD)
        }
        pill.addView(pillBadge)
        pill.addView(pillTimerTextView)
        pill.addView(expandLabel)
        attachDragTouchListener(pill) {
            isMinimized = false
            SecureActivationStore.saveOverlayConfig(this, minimized = false)
            applyOverlayVisualConfig()
        }

        // 2. Expanded floating companion card
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12), dp(10), dp(12), dp(12))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#F20B0B10"))
                cornerRadius = dp(16).toFloat()
                setStroke(dp(1), Color.parseColor("#E11D48"))
            }
        }

        // Header bar (draggable)
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(8))
        }
        val titleView = TextView(this).apply {
            text = "NIMO FF PANEL"
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTypeface(Typeface.DEFAULT_BOLD)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val minBtn = makeActionChip("—", "#27272F", Color.WHITE) {
            isMinimized = true
            SecureActivationStore.saveOverlayConfig(this, minimized = true)
            applyOverlayVisualConfig()
        }
        val closeBtn = makeActionChip("STOP", "#BE123C", Color.WHITE) {
            stopSelfCleanly()
        }.apply {
            val lp = layoutParams as LinearLayout.LayoutParams
            lp.marginStart = dp(6)
            layoutParams = lp
        }
        header.addView(titleView)
        header.addView(minBtn)
        header.addView(closeBtn)
        attachDragTouchListener(header, null)
        card.addView(header)

        // Timer & FPS telemetry row
        val statsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8), dp(6), dp(8), dp(6))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#14141B"))
                cornerRadius = dp(10).toFloat()
                setStroke(dp(1), Color.parseColor("#27272F"))
            }
        }

        timerTextView = TextView(this).apply {
            text = "00:00"
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTypeface(Typeface.MONOSPACE, Typeface.BOLD)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        fpsTextView = TextView(this).apply {
            text = "${maxDisplayHz}Hz"
            setTextColor(Color.parseColor("#FB7185"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setTypeface(Typeface.MONOSPACE)
        }
        statsRow.addView(timerTextView)
        statsRow.addView(fpsTextView)
        card.addView(statsRow)

        // Timer quick controls
        val timerControls = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(6), 0, dp(8))
        }
        timerToggleBtn = makeActionChip("Pause Timer", "#1C1C24", Color.parseColor("#E4E4E7")) {
            timerRunning = !timerRunning
            timerToggleBtn?.text = if (timerRunning) "Pause Timer" else "Resume Timer"
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(32), 1f)
        }
        val resetTimerBtn = makeActionChip("Reset", "#1C1C24", Color.parseColor("#A1A1AA")) {
            elapsedSeconds = 0
            updateTimerReadout()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(dp(64), dp(32)).apply {
                marginStart = dp(6)
            }
        }
        timerControls.addView(timerToggleBtn)
        timerControls.addView(resetTimerBtn)
        card.addView(timerControls)

        // Companion Guide Tabs
        val tabsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, 0, 0, dp(6))
        }
        val sensTab = makeActionChip("Sens", "#E11D48", Color.WHITE) {
            activeTab = "sens"
            renderActiveTab()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(30), 1f)
        }
        val hudTab = makeActionChip("HUD", "#1C1C24", Color.parseColor("#D4D4D8")) {
            activeTab = "hud"
            renderActiveTab()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(30), 1f).apply {
                marginStart = dp(4)
            }
        }
        val aimTab = makeActionChip("Aim", "#1C1C24", Color.parseColor("#D4D4D8")) {
            activeTab = "aim"
            renderActiveTab()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(30), 1f).apply {
                marginStart = dp(4)
            }
        }
        tabsRow.addView(sensTab)
        tabsRow.addView(hudTab)
        tabsRow.addView(aimTab)
        card.addView(tabsRow)

        tabContentTextView = TextView(this).apply {
            setTextColor(Color.parseColor("#D4D4D8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setPadding(dp(8), dp(8), dp(8), dp(8))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#111116"))
                cornerRadius = dp(10).toFloat()
                setStroke(dp(1), Color.parseColor("#27272F"))
            }
        }
        card.addView(tabContentTextView)

        // Bottom shortcut row
        val bottomRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(8), 0, 0)
        }
        drillBtn = makeActionChip("Start 15s Drill", "#272730", Color.WHITE) {
            activeTab = "aim"
            drillActive = !drillActive
            if (drillActive) drillSecondsLeft = 15
            renderActiveTab()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(32), 1f)
        }
        val openPanelBtn = makeActionChip("Open App", "#E11D48", Color.WHITE) {
            val openIntent = Intent(this@FloatingOverlayService, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            }
            startActivity(openIntent)
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(32), 1f).apply {
                marginStart = dp(6)
            }
        }
        bottomRow.addView(drillBtn)
        bottomRow.addView(openPanelBtn)
        card.addView(bottomRow)

        minimizedPill = pill
        expandedCard = card
        container.addView(pill)
        container.addView(card)
        rootView = container

        applyOverlayVisualConfig()
        renderActiveTab()
        updateFpsReadout()
        updateTimerReadout()

        windowManager.addView(container, layoutParams)
    }

    private fun makeActionChip(
        label: String,
        bgHex: String,
        textColor: Int,
        onClick: () -> Unit
    ): Button {
        return Button(this).apply {
            text = label
            isAllCaps = false
            setTextColor(textColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setPadding(dp(8), dp(2), dp(8), dp(2))
            minHeight = 0
            minimumHeight = 0
            minWidth = 0
            minimumWidth = 0
            background = GradientDrawable().apply {
                setColor(Color.parseColor(bgHex))
                cornerRadius = dp(8).toFloat()
            }
            setOnClickListener { onClick() }
        }
    }

    private fun attachDragTouchListener(targetView: View, onTap: (() -> Unit)?) {
        var initialX = 0
        var initialY = 0
        var touchX = 0f
        var touchY = 0f
        var moved = false

        targetView.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = layoutParams.x
                    initialY = layoutParams.y
                    touchX = event.rawX
                    touchY = event.rawY
                    moved = false
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (event.rawX - touchX).roundToInt()
                    val dy = (event.rawY - touchY).roundToInt()
                    if (abs(dx) > 6 || abs(dy) > 6) {
                        moved = true
                    }
                    layoutParams.x = initialX + dx
                    layoutParams.y = initialY + dy
                    rootView?.let { view ->
                        try {
                            windowManager.updateViewLayout(view, layoutParams)
                        } catch (_: Exception) {
                        }
                    }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    SecureActivationStore.saveOverlayPosition(this, layoutParams.x, layoutParams.y)
                    if (!moved) {
                        onTap?.invoke()
                    }
                    true
                }
                else -> false
            }
        }
    }

    private fun applyOverlayVisualConfig() {
        val pill = minimizedPill ?: return
        val card = expandedCard ?: return
        val root = rootView ?: return

        root.alpha = panelOpacity.coerceIn(0.35f, 1.0f)

        val widthDp = when (panelSize) {
            "compact" -> 210
            "large" -> 285
            else -> 244
        }
        card.layoutParams = LinearLayout.LayoutParams(
            dp(widthDp),
            LinearLayout.LayoutParams.WRAP_CONTENT
        )

        pill.visibility = if (isMinimized) View.VISIBLE else View.GONE
        card.visibility = if (isMinimized) View.GONE else View.VISIBLE

        try {
            if (root.isAttachedToWindow) {
                windowManager.updateViewLayout(root, layoutParams)
            }
        } catch (_: Exception) {
        }
    }

    private fun updateTimerReadout() {
        val mins = elapsedSeconds / 60
        val secs = elapsedSeconds % 60
        val formatted = String.format("%02d:%02d", mins, secs)
        timerTextView?.text = if (elapsedSeconds >= 1800) "$formatted · Break" else formatted
        pillTimerTextView?.text = formatted
    }

    private fun updateFpsReadout() {
        val text = if (currentFps > 0) {
            "$currentFps FPS · ${maxDisplayHz}Hz"
        } else {
            "${maxDisplayHz}Hz Display"
        }
        fpsTextView?.text = text
    }

    private fun renderActiveTab() {
        val view = tabContentTextView ?: return
        drillBtn?.text = if (drillActive) "Drill: ${drillSecondsLeft}s" else "Start 15s Drill"
        view.text = when (activeTab) {
            "hud" -> {
                "HUD Layout Guide\n" +
                    "• 3-Finger Claw: Left thumb move, left index fire, right thumb aim\n" +
                    "• 4-Finger Claw: Separate crouch/jump onto right index\n" +
                    "• Keep fire button 52-60% scale near thumb arc"
            }
            "aim" -> {
                val status = if (drillActive) "ACTIVE (${drillSecondsLeft}s left)" else "Ready"
                "Aim Training Shortcuts ($status)\n" +
                    "• 15s Flick Warm-up: Smooth 3-target horizontal sweep\n" +
                    "• Burst Cadence: 3-round tap pacing at medium range\n" +
                    "• Tap Open App for interactive training arena"
            }
            else -> {
                "Sensitivity Guide (Reference)\n" +
                    "• Rush: Gen 100 · Red Dot 95 · 2x 86 · 4x 74\n" +
                    "• Balanced: Gen 92 · Red Dot 86 · 2x 78 · 4x 68\n" +
                    "• Sniper: Gen 78 · Red Dot 72 · 4x 62 · AWM 44"
            }
        }
    }
}
