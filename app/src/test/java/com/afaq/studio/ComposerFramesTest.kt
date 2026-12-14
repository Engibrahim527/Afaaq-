package com.afaq.studio

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import org.robolectric.RuntimeEnvironment
import com.afaq.studio.data.Office
import com.afaq.studio.data.Project
import com.afaq.studio.video.Composer
import com.afaq.studio.video.VideoFormat
import com.afaq.studio.video.VideoSpec
import com.afaq.studio.video.VideoStyle
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** Renders sample frames of every style to build/frames so they can be inspected. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34])
class ComposerFramesTest {
    private fun sample(dir: File, name: String, w: Int, h: Int, plan: Boolean): String {
        val b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888); val c = Canvas(b)
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        if (plan) {
            c.drawColor(Color.WHITE); p.color = Color.BLACK; p.strokeWidth = 8f
            for (i in 0..6) { c.drawLine(100f + i * 300f, 100f, 100f + i * 300f, h - 100f, p) }
            c.drawLine(100f, 100f, w - 100f, 100f, p); c.drawLine(100f, h - 100f, w - 100f, h - 100f, p)
            p.textSize = 60f; c.drawText("PLAN A-01", 200f, 220f, p)
        } else {
            p.shader = android.graphics.LinearGradient(0f, 0f, 0f, h.toFloat(), 0xFF87B5D9.toInt(), 0xFFE9D8B8.toInt(), android.graphics.Shader.TileMode.CLAMP)
            c.drawRect(0f, 0f, w.toFloat(), h.toFloat(), p); p.shader = null
            p.color = 0xFFECE3D3.toInt(); c.drawRect(w * 0.2f, h * 0.3f, w * 0.8f, h * 0.9f, p)
            p.color = 0xFF3A3F44.toInt(); c.drawRect(w * 0.3f, h * 0.45f, w * 0.45f, h * 0.65f, p); c.drawRect(w * 0.55f, h * 0.45f, w * 0.7f, h * 0.65f, p)
        }
        val f = File(dir, name); f.outputStream().use { b.compress(Bitmap.CompressFormat.JPEG, 90, it) }; return f.absolutePath
    }

    @Test fun renderFrames() {
        val ctx = RuntimeEnvironment.getApplication()
        val out = File("build/frames").apply { mkdirs() }
        val imgs = File(out, "src").apply { mkdirs() }
        val project = Project(name = "فيلا السيد أحمد", location = "بغداد - المنصور", plotW = "10", plotL = "20", floors = "2", rooms = "4", baths = "3", buildArea = "320")
        project.images += sample(imgs, "render.jpg", 1080, 1350, false)
        project.images += sample(imgs, "plan.jpg", 2400, 1700, true)
        project.captions[project.images[0]] = "الواجهة الأمامية — لقطة نهارية"
        val office = Office()
        for (style in VideoStyle.entries) for (fmt in listOf(VideoFormat.REEL, VideoFormat.WIDE)) {
            val comp = Composer(ctx, VideoSpec(project, office, style, fmt, 3.5f, scale = 0.5f))
            val times = listOf(1.8f, 4.0f, 6.2f, 9.3f, comp.duration - 5.5f, comp.duration - 2.0f, 2.95f, 5.65f)
            times.forEachIndexed { i, t ->
                val f = File(out, "${style.name}_${fmt.name}_$i.png")
                f.outputStream().use { comp.render(t).compress(Bitmap.CompressFormat.PNG, 100, it) }
            }
            println("${style.name} ${fmt.name} duration=${comp.duration}")
        }
    }
}
