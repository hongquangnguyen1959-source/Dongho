package com.gtnavpro.companion

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

/**
 * Keeps GPS tracking, voice TTS, and Huawei Wear Engine Bluetooth P2P streaming
 * active even when the rider locks the phone screen in their pocket.
 */
class NavigationForegroundService : Service() {
    companion object {
        const val CHANNEL_ID = "gt_nav_pro_active_route"
        const val NOTIFICATION_ID = 3001
        const val EXTRA_TITLE = "extra_title"
        const val EXTRA_SUBTITLE = "extra_subtitle"
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        createChannelIfNeeded()
        val title = intent?.getStringExtra(EXTRA_TITLE) ?: "GT Nav Pro dang dan duong"
        val subtitle = intent?.getStringExtra(EXTRA_SUBTITLE) ?: "Dang dong bo toi Huawei Watch GT 3 Pro"

        val notification: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(title)
            .setContentText(subtitle)
            .setSmallIcon(android.R.drawable.ic_menu_compass)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()

        startForeground(NOTIFICATION_ID, notification)
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun createChannelIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Dan duong GT Nav Pro",
                NotificationManager.IMPORTANCE_LOW
            )
            val manager = getSystemService(NotificationManager::class.java)
            manager?.createNotificationChannel(channel)
        }
    }
}
