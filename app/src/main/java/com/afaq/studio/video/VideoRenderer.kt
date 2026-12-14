package com.afaq.studio.video

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import java.io.File
import kotlin.coroutines.coroutineContext

object VideoRenderer {
    /**
     * Renders the whole video and saves it to the gallery (Movies/AfaqStudio).
     * Returns the gallery Uri. [progress] receives 0..1 and a status line.
     */
    suspend fun render(
        ctx: Context, spec: VideoSpec, music: MusicStyle, musicUri: Uri?,
        progress: (Float, String) -> Unit,
    ): Uri = withContext(Dispatchers.Default) {
        var comp = Composer(ctx, spec)
        val dir = File(ctx.cacheDir, "render").apply { deleteRecursively(); mkdirs() }
        val silent = File(dir, "video.mp4")
        val frames = (comp.duration * spec.fps).toInt()
        val bitrate = (comp.W * comp.H * spec.fps * 0.22f).toInt().coerceIn(4_000_000, 16_000_000)
        val enc = try {
            FrameEncoder(comp.W, comp.H, spec.fps, bitrate, silent)
        } catch (e: Exception) {
            // Some phones cannot encode full-HD portrait; fall back to 720p.
            comp.release()
            val small = VideoSpec(spec.project, spec.office, spec.style, spec.format, spec.slideSec, spec.phonesBar, spec.showSpecs, spec.headline, spec.fps, 0.667f)
            comp = Composer(ctx, small)
            FrameEncoder(comp.W, comp.H, spec.fps, bitrate / 2, silent)
        }
        try {
            for (i in 0 until frames) {
                coroutineContext.ensureActive()
                enc.addFrame(comp.render(i.toFloat() / spec.fps))
                if (i % 5 == 0) progress(i * 0.9f / frames, "رسم المشاهد ${i * 100 / frames}%")
            }
            enc.finish()
        } catch (e: Throwable) {
            runCatching { enc.release() }; comp.release(); throw e
        }
        val dur = comp.duration.toDouble()
        comp.release()

        val final: File = if (music == MusicStyle.NONE || (music == MusicStyle.FILE && musicUri == null)) silent else {
            progress(0.92f, "إضافة الموسيقى")
            val pcm = if (music == MusicStyle.FILE) Audio.decode(ctx, musicUri!!, dur) else Audio.synth(music, dur)
            File(dir, "final.mp4").also { Audio.muxWithVideo(silent, pcm, it) }
        }
        progress(0.97f, "الحفظ في المعرض")
        val name = "Afaq_${spec.project.name.replace(Regex("[^\\p{L}\\p{N}]+"), "_")}_${System.currentTimeMillis() / 1000}.mp4"
        val uri = saveToGallery(ctx, final, name)
        progress(1f, "تم")
        uri
    }

    fun saveToGallery(ctx: Context, file: File, name: String, mime: String = "video/mp4"): Uri {
        val values = ContentValues().apply {
            put(MediaStore.Video.Media.DISPLAY_NAME, name)
            put(MediaStore.Video.Media.MIME_TYPE, mime)
            if (Build.VERSION.SDK_INT >= 29) {
                put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/AfaqStudio")
                put(MediaStore.Video.Media.IS_PENDING, 1)
            } else {
                val d = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES), "AfaqStudio").apply { mkdirs() }
                @Suppress("DEPRECATION") put(MediaStore.Video.Media.DATA, File(d, name).absolutePath)
            }
        }
        val resolver = ctx.contentResolver
        val uri = resolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values)!!
        resolver.openOutputStream(uri)!!.use { out -> file.inputStream().use { it.copyTo(out) } }
        if (Build.VERSION.SDK_INT >= 29) {
            values.clear(); values.put(MediaStore.Video.Media.IS_PENDING, 0); resolver.update(uri, values, null, null)
        }
        return uri
    }
}
