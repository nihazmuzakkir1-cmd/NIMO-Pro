package com.nimoff.panel

import android.annotation.SuppressLint
import android.content.Context
import android.provider.Settings
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.security.MessageDigest
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

object SecureActivationStore {
    private const val PREFS_NAME = "nimo_secure_activation_prefs"
    private const val OVERLAY_PREFS_NAME = "nimo_overlay_config_prefs"
    private const val KEY_ALIAS = "NimoActivationKeystoreV1"
    private const val ANDROID_KEYSTORE = "AndroidKeyStore"
    private const val TRANSFORMATION = "AES/GCM/NoPadding"

    private const val FIELD_ACTIVATION_ENC = "activation_enc"
    private const val FIELD_ACTIVATION_IV = "activation_iv"
    private const val FIELD_DEVICE_SALT = "device_salt_uuid"
    private const val FIELD_SERVER_URL = "server_url"

    private const val KEY_POS_X = "overlay_pos_x"
    private const val KEY_POS_Y = "overlay_pos_y"
    private const val KEY_OPACITY = "overlay_opacity"
    private const val KEY_SIZE = "overlay_size"
    private const val KEY_MINIMIZED = "overlay_minimized"

    private fun getOrCreateSecretKey(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE)
        keyStore.load(null)
        val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) {
            return existing
        }

        val keyGenerator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            ANDROID_KEYSTORE
        )
        val spec = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build()
        keyGenerator.init(spec)
        return keyGenerator.generateKey()
    }

    @SuppressLint("HardwareIds")
    fun getDeviceId(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        var salt = prefs.getString(FIELD_DEVICE_SALT, null)
        if (salt.isNullOrBlank()) {
            salt = UUID.randomUUID().toString()
            prefs.edit().putString(FIELD_DEVICE_SALT, salt).apply()
        }
        val androidId = Settings.Secure.getString(
            context.contentResolver,
            Settings.Secure.ANDROID_ID
        ) ?: "unknown"
        val digest = MessageDigest.getInstance("SHA-256")
            .digest("$androidId:$salt".toByteArray(StandardCharsets.UTF_8))
        val hex = digest.take(6).joinToString("") { "%02X".format(it) }
        return "NIMO-$hex"
    }

    fun saveActivation(context: Context, jsonPayload: String) {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateSecretKey())
        val encryptedBytes = cipher.doFinal(jsonPayload.toByteArray(StandardCharsets.UTF_8))
        val ivBytes = cipher.iv

        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(FIELD_ACTIVATION_ENC, Base64.encodeToString(encryptedBytes, Base64.NO_WRAP))
            .putString(FIELD_ACTIVATION_IV, Base64.encodeToString(ivBytes, Base64.NO_WRAP))
            .apply()
    }

    fun getActivation(context: Context): String? {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val encStr = prefs.getString(FIELD_ACTIVATION_ENC, null) ?: return null
        val ivStr = prefs.getString(FIELD_ACTIVATION_IV, null) ?: return null
        return try {
            val encrypted = Base64.decode(encStr, Base64.NO_WRAP)
            val iv = Base64.decode(ivStr, Base64.NO_WRAP)
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateSecretKey(), GCMParameterSpec(128, iv))
            String(cipher.doFinal(encrypted), StandardCharsets.UTF_8)
        } catch (_: Exception) {
            null
        }
    }

    fun hasValidLocalActivation(context: Context): Boolean {
        val raw = getActivation(context) ?: return false
        return try {
            val obj = JSONObject(raw)
            val valid = obj.optBoolean("valid", false)
            val keyId = obj.optString("keyId", "")
            val receipt = obj.optString("receipt", "")
            val expiresAt = obj.optString("expiresAt", "")
            if (!valid || keyId.isBlank() || receipt.isBlank()) {
                return false
            }
            if (expiresAt.isNotBlank() && expiresAt != "null") {
                val cleaned = expiresAt.substringBefore(".").removeSuffix("Z")
                val sdf = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", java.util.Locale.US).apply {
                    timeZone = java.util.TimeZone.getTimeZone("UTC")
                }
                val expDate = sdf.parse(cleaned)
                if (expDate != null && System.currentTimeMillis() > expDate.time) {
                    return false
                }
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    fun clearActivation(context: Context) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .remove(FIELD_ACTIVATION_ENC)
            .remove(FIELD_ACTIVATION_IV)
            .apply()
    }

    fun saveServerUrl(context: Context, url: String) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(FIELD_SERVER_URL, url.trim())
            .apply()
    }

    fun getServerUrl(context: Context): String {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(FIELD_SERVER_URL, "") ?: ""
    }

    fun saveOverlayPosition(context: Context, x: Int, y: Int) {
        context.getSharedPreferences(OVERLAY_PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putInt(KEY_POS_X, x)
            .putInt(KEY_POS_Y, y)
            .apply()
    }

    fun getOverlayPosition(context: Context): Pair<Int, Int> {
        val prefs = context.getSharedPreferences(OVERLAY_PREFS_NAME, Context.MODE_PRIVATE)
        return Pair(prefs.getInt(KEY_POS_X, 36), prefs.getInt(KEY_POS_Y, 180))
    }

    fun saveOverlayConfig(
        context: Context,
        opacity: Float? = null,
        size: String? = null,
        minimized: Boolean? = null
    ) {
        val editor = context.getSharedPreferences(OVERLAY_PREFS_NAME, Context.MODE_PRIVATE).edit()
        if (opacity != null) editor.putFloat(KEY_OPACITY, opacity.coerceIn(0.35f, 1.0f))
        if (size != null) editor.putString(KEY_SIZE, size)
        if (minimized != null) editor.putBoolean(KEY_MINIMIZED, minimized)
        editor.apply()
    }

    fun getOverlayOpacity(context: Context): Float {
        return context.getSharedPreferences(OVERLAY_PREFS_NAME, Context.MODE_PRIVATE)
            .getFloat(KEY_OPACITY, 0.92f)
            .coerceIn(0.35f, 1.0f)
    }

    fun getOverlaySize(context: Context): String {
        return context.getSharedPreferences(OVERLAY_PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_SIZE, "standard") ?: "standard"
    }

    fun isOverlayMinimized(context: Context): Boolean {
        return context.getSharedPreferences(OVERLAY_PREFS_NAME, Context.MODE_PRIVATE)
            .getBoolean(KEY_MINIMIZED, false)
    }
}
