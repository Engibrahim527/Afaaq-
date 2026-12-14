package com.afaq.studio.tour

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import com.afaq.studio.data.Office
import com.afaq.studio.data.ProjectStore
import com.afaq.studio.video.VideoRenderer
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

/** Hosts the Three.js studio (assets/tour) in a full-screen WebView. */
class TourActivity : ComponentActivity() {
    companion object {
        fun start(ctx: Context, projectId: String?) {
            ctx.startActivity(Intent(ctx, TourActivity::class.java).putExtra("project", projectId))
        }
    }

    private lateinit var web: WebView
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private val chooser = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val uri = r.data?.data
        fileCallback?.onReceiveValue(if (r.resultCode == Activity.RESULT_OK && uri != null) arrayOf(uri) else null)
        fileCallback = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val loader = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            setBackgroundColor(0xFF0B6E5F.toInt())
            addJavascriptInterface(TourBridge(this@TourActivity, intent.getStringExtra("project")), "Afaq")
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    loader.shouldInterceptRequest(request.url)
            }
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                    fileCallback?.onReceiveValue(null); fileCallback = cb
                    return try { chooser.launch(params.createIntent()); true } catch (e: Exception) { fileCallback = null; false }
                }
            }
        }
        setContentView(web)
        hideBars()
        web.loadUrl("https://appassets.androidplatform.net/assets/tour/index.html")
    }

    private fun hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let {
                it.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        }
    }

    override fun onDestroy() { web.destroy(); super.onDestroy() }
}

/** Methods the 3D studio page can call as window.Afaq.* */
class TourBridge(private val act: Activity, private val projectId: String?) {
    private val modelFile: File get() =
        if (projectId != null) File(ProjectStore.dir(act, projectId), "tour.json") else File(act.filesDir, "tour_default.json")
    private var videoFile: File? = null
    private var videoExt = "mp4"

    @JavascriptInterface fun getModel(): String = modelFile.takeIf { it.exists() }?.readText() ?: ""
    @JavascriptInterface fun saveModel(json: String) { modelFile.writeText(json) }
    @JavascriptInterface fun getProjectName(): String = projectId?.let { ProjectStore.get(act, it)?.name } ?: "جولة ثلاثية الأبعاد"
    @JavascriptInterface fun getOffice(): String = Office.load(act).let {
        JSONObject().put("name", it.name).put("tagline", it.tagline).put("phone1", it.phone1).put("phone2", it.phone2).put("social", it.social).toString()
    }
    @JavascriptInterface fun close() { act.runOnUiThread { act.finish() } }
    @JavascriptInterface fun toast(msg: String) { act.runOnUiThread { Toast.makeText(act, msg, Toast.LENGTH_SHORT).show() } }

    @JavascriptInterface fun saveImage(b64: String, name: String) {
        val bytes = Base64.decode(b64, Base64.DEFAULT)
        val values = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, name)
            put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
            if (Build.VERSION.SDK_INT >= 29) put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/AfaqStudio")
            else {
                val d = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), "AfaqStudio").apply { mkdirs() }
                @Suppress("DEPRECATION") put(MediaStore.Images.Media.DATA, File(d, name).absolutePath)
            }
        }
        val uri = act.contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values) ?: return
        act.contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
        // keep a copy in the project so it can go straight into a video
        projectId?.let { id ->
            ProjectStore.get(act, id)?.let { p ->
                val f = File(ProjectStore.dir(act, id), "3d_${System.currentTimeMillis()}.jpg"); f.writeBytes(bytes)
                p.images.add(f.absolutePath); p.captions[f.absolutePath] = "منظور ثلاثي الأبعاد"; ProjectStore.save(act, p)
            }
        }
    }

    @JavascriptInterface fun videoBegin(ext: String) {
        videoExt = if (ext == "webm") "webm" else "mp4"
        videoFile = File(act.cacheDir, "tour_rec.$videoExt").apply { delete() }
    }
    @JavascriptInterface fun videoChunk(b64: String) {
        val f = videoFile ?: return
        FileOutputStream(f, true).use { it.write(Base64.decode(b64, Base64.DEFAULT)) }
    }
    @JavascriptInterface fun videoEnd() {
        val f = videoFile ?: return
        if (f.length() > 0) VideoRenderer.saveToGallery(act, f, "Afaq_Tour_${System.currentTimeMillis() / 1000}.$videoExt", if (videoExt == "webm") "video/webm" else "video/mp4")
        f.delete(); videoFile = null
    }

    @JavascriptInterface fun shareText(text: String, name: String) {
        val f = File(act.cacheDir, name.replace(Regex("[^\\p{L}\\p{N}._-]+"), "_")); f.writeText(text)
        val uri = FileProvider.getUriForFile(act, act.packageName + ".files", f)
        act.runOnUiThread {
            act.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("application/json").putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "مشاركة المخطط"))
        }
    }
}
