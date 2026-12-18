package com.gtnavpro.companion

import android.content.Context
import android.content.Intent
import android.os.Build
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.huawei.wearengine.HiWear
import com.huawei.wearengine.auth.AuthCallback
import com.huawei.wearengine.auth.Permission
import com.huawei.wearengine.device.Device
import com.huawei.wearengine.p2p.Message
import com.huawei.wearengine.p2p.P2pClient
import com.huawei.wearengine.p2p.Receiver
import com.huawei.wearengine.p2p.SendCallback
import org.json.JSONObject
import java.nio.charset.StandardCharsets

/**
 * Native Huawei Wear Engine P2P Bridge injected into WebView as `window.GtWatchBridge`.
 * Streams live turn-by-turn navigation JSON packets from the Android phone
 * directly to the Huawei Watch GT 3 Pro Lite Wearable app over Huawei Health Bluetooth.
 */
class GtWatchBridge(
    private val context: Context,
    private val webView: WebView
) {
    companion object {
        const val WATCH_BUNDLE_NAME = "com.gtnavpro.watch"
        // Replace with the SHA-256 fingerprint of your HarmonyOS DevEco Studio watch .hap signing cert
        const val WATCH_FINGERPRINT = "REPLACE_WITH_YOUR_WATCH_HAP_SHA256_FINGERPRINT"
    }

    private val authClient = HiWear.getAuthClient(context)
    private val deviceClient = HiWear.getDeviceClient(context)
    private val p2pClient: P2pClient = HiWear.getP2pClient(context).apply {
        setPeerPkgName(WATCH_BUNDLE_NAME)
        setPeerFingerPrint(WATCH_FINGERPRINT)
    }

    @Volatile
    private var connectedWatch: Device? = null

    private val receiver = Receiver { message ->
        val raw = String(message.data, StandardCharsets.UTF_8)
        emitToWeb("watch_message", JSONObject().put("raw", raw))
    }

    @JavascriptInterface
    fun isNativeBridgeAvailable(): Boolean = true

    @JavascriptInterface
    fun connectWatch() {
        authClient.requestPermission(object : AuthCallback {
            override fun onOk(permissions: Array<out Permission>?) {
                discoverAndBindWatch()
            }

            override fun onCancel() {
                emitToWeb("status", JSONObject()
                    .put("connected", false)
                    .put("message", "Nguoi dung chua cap quyen Huawei Wear Engine"))
            }
        }, Permission.DEVICE_MANAGER)
    }

    private fun discoverAndBindWatch() {
        deviceClient.bondedDevices.addOnSuccessListener { devices ->
            val target = devices.firstOrNull { it.isConnected } ?: devices.firstOrNull()
            if (target == null) {
                connectedWatch = null
                emitToWeb("status", JSONObject()
                    .put("connected", false)
                    .put("message", "Khong tim thay Huawei Watch GT 3 Pro trong Huawei Health"))
                return@addOnSuccessListener
            }

            connectedWatch = target
            p2pClient.registerReceiver(target, receiver)
            p2pClient.ping(target) { resultCode ->
                val ok = resultCode == 202 || resultCode == 0
                emitToWeb("status", JSONObject()
                    .put("connected", ok)
                    .put("deviceName", target.name)
                    .put("message", if (ok) "Da ket noi ${target.name}" else "Hay mo app GT Nav Pro tren dong ho (ma $resultCode)"))
            }
        }.addOnFailureListener { err ->
            connectedWatch = null
            emitToWeb("status", JSONObject()
                .put("connected", false)
                .put("message", "Loi tim thiet bi: ${err.localizedMessage}"))
        }
    }

    @JavascriptInterface
    fun sendTurnPacket(jsonPayload: String) {
        val watch = connectedWatch ?: return
        val message = Message.Builder()
            .setPayload(jsonPayload.toByteArray(StandardCharsets.UTF_8))
            .build()

        p2pClient.send(watch, message, object : SendCallback {
            override fun onSendResult(resultCode: Int) {
                emitToWeb("packet_ack", JSONObject()
                    .put("ok", resultCode == 207 || resultCode == 0)
                    .put("code", resultCode))
            }

            override fun onSendProgress(progress: Long) {}
        })

        // Update foreground notification so GPS + Voice keep running with screen off
        try {
            val obj = JSONObject(jsonPayload)
            if (obj.optString("type") == "nav_update") {
                val title = "${obj.optString("distanceText")} · ${obj.optString("streetName")}"
                val sub = "${obj.optString("remainingDuration")} · ${obj.optString("remainingDistance")}"
                updateForegroundNotification(title, sub)
            }
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun stopNavigation() {
        sendTurnPacket(JSONObject().put("type", "nav_stop").toString())
        context.stopService(Intent(context, NavigationForegroundService::class.java))
    }

    private fun updateForegroundNotification(title: String, subtitle: String) {
        val intent = Intent(context, NavigationForegroundService::class.java).apply {
            putExtra(NavigationForegroundService.EXTRA_TITLE, title)
            putExtra(NavigationForegroundService.EXTRA_SUBTITLE, subtitle)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent)
        } else {
            context.startService(intent)
        }
    }

    private fun emitToWeb(event: String, detail: JSONObject) {
        val payload = JSONObject()
            .put("event", event)
            .put("detail", detail)
            .toString()
        webView.post {
            webView.evaluateJavascript(
                "window.__onGtWatchEvent && window.__onGtWatchEvent($payload);",
                null
            )
        }
    }

    fun release() {
        connectedWatch?.let {
            p2pClient.unregisterReceiver(receiver)
        }
    }
}
