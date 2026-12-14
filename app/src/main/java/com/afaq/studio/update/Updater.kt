package com.afaq.studio.update

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import com.afaq.studio.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/** A newer build published on GitHub Pages (update/version.json). */
data class UpdateInfo(val versionCode: Int, val versionName: String, val apkUrl: String, val notes: String)

object Updater {
    private fun open(url: String): HttpURLConnection =
        (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = 10_000; readTimeout = 20_000
            useCaches = false; setRequestProperty("Cache-Control", "no-cache")
        }

    /** Returns the published build when it is newer than this one, else null (also on any network error). */
    suspend fun check(): UpdateInfo? = withContext(Dispatchers.IO) {
        runCatching {
            val c = open(BuildConfig.UPDATE_URL + "?t=" + System.currentTimeMillis())
            val j = JSONObject(c.inputStream.bufferedReader().use { it.readText() })
            val base = BuildConfig.UPDATE_URL.substringBeforeLast('/') + "/"
            val apk = j.optString("apk", "AfaqStudio.apk")
            UpdateInfo(
                j.getInt("versionCode"), j.optString("versionName"),
                if (apk.startsWith("http")) apk else base + apk, j.optString("notes")
            )
        }.getOrNull()?.takeIf { it.versionCode > BuildConfig.VERSION_CODE }
    }

    suspend fun download(ctx: Context, info: UpdateInfo, progress: (Float) -> Unit): File = withContext(Dispatchers.IO) {
        val dir = File(ctx.cacheDir, "update").apply { mkdirs() }
        val out = File(dir, "AfaqStudio-${info.versionCode}.apk")
        val c = open(info.apkUrl + "?v=" + info.versionCode)
        val total = c.contentLengthLong.coerceAtLeast(1)
        c.inputStream.use { input ->
            out.outputStream().use { o ->
                val buf = ByteArray(64 * 1024); var done = 0L
                while (true) {
                    val n = input.read(buf); if (n < 0) break
                    o.write(buf, 0, n); done += n
                    progress((done.toFloat() / total).coerceIn(0f, 1f))
                }
            }
        }
        out
    }

    fun canInstall(ctx: Context) = ctx.packageManager.canRequestPackageInstalls()

    fun openInstallPermission(ctx: Context) {
        ctx.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.packageName)))
    }

    fun install(ctx: Context, apk: File) {
        val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".files", apk)
        ctx.startActivity(Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        })
    }
}

/** Checks GitHub Pages once per launch and offers to download and install a newer build. */
@Composable
fun UpdateDialog() {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var info by remember { mutableStateOf<UpdateInfo?>(null) }
    var progress by remember { mutableFloatStateOf(-1f) }
    var apk by remember { mutableStateOf<File?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(Unit) { info = Updater.check() }

    val u = info ?: return
    fun installNow(f: File) {
        if (Build.VERSION.SDK_INT >= 26 && !Updater.canInstall(ctx)) Updater.openInstallPermission(ctx)
        else Updater.install(ctx, f)
    }
    AlertDialog(
        onDismissRequest = { if (progress < 0f || apk != null) info = null },
        title = { Text("يتوفر تحديث جديد ${u.versionName}") },
        text = {
            Column {
                Text("نسختك الحالية ${BuildConfig.VERSION_NAME}.")
                if (u.notes.isNotBlank()) Text(u.notes)
                error?.let { Text(it) }
                if (progress >= 0f && apk == null) {
                    Spacer(Modifier.height(12.dp))
                    LinearProgressIndicator(progress = { progress }, modifier = Modifier.fillMaxWidth())
                    Text("جارٍ التحميل ${(progress * 100).toInt()}%")
                }
                if (apk != null && Build.VERSION.SDK_INT >= 26 && !Updater.canInstall(ctx))
                    Text("اسمح للتطبيق بتثبيت التحديثات من الإعدادات ثم عد واضغط «تثبيت».")
            }
        },
        confirmButton = {
            val f = apk
            when {
                f != null -> TextButton(onClick = { installNow(f) }) { Text("تثبيت") }
                progress < 0f -> TextButton(onClick = {
                    error = null; progress = 0f
                    scope.launch {
                        runCatching { Updater.download(ctx, u) { p -> progress = p } }
                            .onSuccess { apk = it; installNow(it) }
                            .onFailure { progress = -1f; error = "تعذّر التحميل، تحقق من الإنترنت وحاول مرة أخرى." }
                    }
                }) { Text("تحديث الآن") }
            }
        },
        dismissButton = {
            if (progress < 0f || apk != null) TextButton(onClick = { info = null }) { Text("لاحقاً") }
        }
    )
}
