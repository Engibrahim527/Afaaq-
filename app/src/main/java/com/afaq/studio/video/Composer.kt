package com.afaq.studio.video

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PathMeasure
import android.graphics.RadialGradient
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.core.content.res.ResourcesCompat
import com.afaq.studio.R
import com.afaq.studio.data.Office
import com.afaq.studio.data.Project
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

enum class VideoStyle(val label: String, val desc: String) {
    CINEMATIC("سينمائي", "حركة كاميرا بطيئة وإطار سينمائي ولمسات ذهبية"),
    MODERN("عصري بألوان المكتب", "بطاقات وألوان آفاق العمارة وانتقالات منزلقة"),
    BLUEPRINT("مخطط أزرق هندسي", "شبكة هندسية وخط مسح يكشف كل لوحة"),
    LUXURY("فخم", "خلفية سوداء وإطار ذهبي يُرسم وانتقال دائري"),
    DYNAMIC("ديناميكي للريلز", "قطعات سريعة وزووم وشرائط مائلة"),
}

enum class VideoFormat(val label: String, val w: Int, val h: Int) {
    REEL("ريلز / ستوري 9:16", 1080, 1920),
    PORTRAIT("منشور 4:5", 1080, 1350),
    SQUARE("مربع 1:1", 1080, 1080),
    WIDE("يوتيوب 16:9", 1920, 1080),
}

class VideoSpec(
    val project: Project,
    val office: Office,
    val style: VideoStyle,
    val format: VideoFormat,
    val slideSec: Float = 3.5f,
    val phonesBar: Boolean = true,
    val showSpecs: Boolean = true,
    val headline: String = "",
    val fps: Int = 30,
    val scale: Float = 1f, // 1 = full HD, 0.667 = 720p (faster)
)

private class Pal(val bg: Int, val fg: Int, val accent: Int, val accent2: Int, val accent3: Int, val dark: Boolean)

/** Draws any frame of the video. All motion is a pure function of time, so previews match the render. */
class Composer(ctx: Context, val spec: VideoSpec) {
    val W = (spec.format.w * spec.scale).toInt() / 16 * 16
    val H = (spec.format.h * spec.scale).toInt() / 16 * 16
    private val u = min(W, H) / 1080f
    private val wide = W > H

    private val tfReg: Typeface = ResourcesCompat.getFont(ctx, R.font.tajawal_regular)!!
    private val tfBold: Typeface = ResourcesCompat.getFont(ctx, R.font.tajawal_bold)!!
    private val tfBlack: Typeface = ResourcesCompat.getFont(ctx, R.font.tajawal_extrabold)!!
    private val logo: Bitmap = BitmapFactory.decodeResource(ctx.resources, R.drawable.logo)

    private val pal = when (spec.style) {
        VideoStyle.CINEMATIC -> Pal(0xFF0E1114.toInt(), Color.WHITE, 0xFFD9B26F.toInt(), 0xFF2BB39B.toInt(), 0xFF1F7FA3.toInt(), true)
        VideoStyle.MODERN -> Pal(0xFFF3F6F5.toInt(), 0xFF0E2A26.toInt(), 0xFF0B6E5F.toInt(), 0xFF8BD62A.toInt(), 0xFF1F7FA3.toInt(), false)
        VideoStyle.BLUEPRINT -> Pal(0xFF0A3A66.toInt(), Color.WHITE, 0xFF7FD8FF.toInt(), 0xFFFFFFFF.toInt(), 0xFF8BD62A.toInt(), true)
        VideoStyle.LUXURY -> Pal(0xFF0A0A0A.toInt(), 0xFFF4EBDD.toInt(), 0xFFC9A45C.toInt(), 0xFFE8D3A2.toInt(), 0xFF8C6A35.toInt(), true)
        VideoStyle.DYNAMIC -> Pal(0xFF0B6E5F.toInt(), Color.WHITE, 0xFF8BD62A.toInt(), 0xFF1F7FA3.toInt(), 0xFFFFC83D.toInt(), true)
    }

    // ---------- timeline ----------
    private sealed class Scene(val dur: Float) {
        class Intro(d: Float) : Scene(d)
        class Title(d: Float) : Scene(d)
        class Img(d: Float, val index: Int) : Scene(d)
        class Specs(d: Float) : Scene(d)
        class Outro(d: Float) : Scene(d)
    }

    private val trans = if (spec.style == VideoStyle.DYNAMIC) 0.4f else 0.7f
    private val scenes: List<Scene>
    private val starts: FloatArray
    val duration: Float

    private val images: List<Bitmap>
    private val blurred: List<Bitmap>
    private val specItems: List<Pair<String, String>>

    init {
        val list = mutableListOf<Scene>(Scene.Intro(3.2f), Scene.Title(2.8f))
        spec.project.images.indices.forEach { list.add(Scene.Img(spec.slideSec, it)) }
        specItems = buildList {
            val p = spec.project
            if (p.plotArea.isNotBlank()) add(p.plotArea to "م² مساحة القطعة")
            if (p.buildArea.isNotBlank()) add(p.buildArea to "م² مساحة البناء")
            if (p.floors.isNotBlank()) add(p.floors to "طوابق")
            if (p.rooms.isNotBlank()) add(p.rooms to "غرف نوم")
            if (p.baths.isNotBlank()) add(p.baths to "حمامات")
        }.take(4)
        if (spec.showSpecs && specItems.isNotEmpty()) list.add(Scene.Specs(4.0f))
        list.add(Scene.Outro(4.6f))
        scenes = list
        starts = FloatArray(list.size)
        var acc = 0f
        list.forEachIndexed { i, s -> starts[i] = acc; acc += s.dur - trans }
        duration = acc + trans

        val maxSide = (max(W, H) * 1.2f).toInt()
        images = spec.project.images.map { path ->
            loadScaled(path, maxSide) ?: Bitmap.createBitmap(16, 16, Bitmap.Config.ARGB_8888).apply { eraseColor(Color.GRAY) }
        }
        blurred = images.map { blur(it) }
    }

    private val bufA = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
    private val bufB = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
    private val cA = Canvas(bufA)
    private val cB = Canvas(bufB)
    val frame: Bitmap = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
    private val cF = Canvas(frame)

    fun release() { listOf(bufA, bufB, frame).forEach { it.recycle() }; images.forEach { it.recycle() }; blurred.forEach { it.recycle() } }

    /** Renders the frame at time [t] (seconds) into [frame]. */
    fun render(t: Float): Bitmap {
        var a = -1; var b = -1
        for (i in scenes.indices) {
            if (t >= starts[i] && t < starts[i] + scenes[i].dur) { if (a == -1) a = i else b = i }
        }
        if (a == -1) a = scenes.lastIndex
        drawScene(cA, a, t - starts[a])
        if (b == -1) { cF.drawBitmap(bufA, 0f, 0f, null); return frame }
        drawScene(cB, b, t - starts[b])
        val p = ((t - starts[b]) / trans).coerceIn(0f, 1f)
        composite(p, b)
        return frame
    }

    // ---------- transitions ----------
    private val tp = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

    private fun composite(pRaw: Float, idx: Int) {
        val p = easeInOut(pRaw)
        tp.alpha = 255; tp.shader = null
        when (spec.style) {
            VideoStyle.CINEMATIC -> {
                cF.drawBitmap(bufA, 0f, 0f, null)
                tp.alpha = (p * 255).toInt(); cF.drawBitmap(bufB, 0f, 0f, tp)
            }
            VideoStyle.MODERN -> { // push from the left (RTL reading direction)
                cF.drawBitmap(bufA, W * p, 0f, null)
                cF.drawBitmap(bufB, -W + W * p, 0f, null)
                fill(cF, pal.accent2, RectF(W * p - 14 * u, 0f, W * p, H.toFloat()))
            }
            VideoStyle.BLUEPRINT -> { // scan-line wipe
                cF.drawBitmap(bufA, 0f, 0f, null)
                val x = W * p
                cF.save(); cF.clipRect(W - x, 0f, W.toFloat(), H.toFloat()); cF.drawBitmap(bufB, 0f, 0f, null); cF.restore()
                val glow = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.accent; strokeWidth = 4 * u; maskFilter = BlurMaskFilter(18 * u, BlurMaskFilter.Blur.NORMAL) }
                cF.drawLine(W - x, 0f, W - x, H.toFloat(), glow)
                glow.maskFilter = null; glow.color = Color.WHITE; glow.strokeWidth = 2 * u
                cF.drawLine(W - x, 0f, W - x, H.toFloat(), glow)
            }
            VideoStyle.LUXURY -> { // circle reveal
                cF.drawBitmap(bufA, 0f, 0f, null)
                val r = p * sqrt((W * W + H * H).toFloat()) / 2
                tp.shader = BitmapShader(bufB, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
                cF.drawCircle(W / 2f, H / 2f, r, tp); tp.shader = null
                val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; color = pal.accent; strokeWidth = 3 * u; alpha = ((1 - p) * 255).toInt() }
                cF.drawCircle(W / 2f, H / 2f, r, ring)
            }
            VideoStyle.DYNAMIC -> when (idx % 3) {
                0 -> { // zoom punch
                    cF.save(); val s = 1f + p * 0.4f; cF.scale(s, s, W / 2f, H / 2f); cF.drawBitmap(bufA, 0f, 0f, null); cF.restore()
                    cF.save(); val s2 = 1.3f - 0.3f * p; cF.scale(s2, s2, W / 2f, H / 2f); tp.alpha = (p * 255).toInt(); cF.drawBitmap(bufB, 0f, 0f, tp); cF.restore()
                }
                1 -> { // diagonal wipe
                    cF.drawBitmap(bufA, 0f, 0f, null)
                    val k = (W + H) * 1.1f * p
                    val path = Path().apply { moveTo(0f, 0f); lineTo(k, 0f); lineTo(k - H, H.toFloat()); lineTo(0f, H.toFloat()); close() }
                    tp.shader = BitmapShader(bufB, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP); cF.drawPath(path, tp); tp.shader = null
                    val edge = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.accent; strokeWidth = 22 * u }
                    cF.drawLine(k, 0f, k - H, H.toFloat(), edge)
                }
                else -> { // vertical push
                    cF.drawBitmap(bufA, 0f, -H * p, null)
                    cF.drawBitmap(bufB, 0f, H - H * p, null)
                }
            }
        }
    }

    // ---------- scenes ----------
    private fun drawScene(c: Canvas, i: Int, t: Float) {
        when (val s = scenes[i]) {
            is Scene.Intro -> intro(c, t, s.dur)
            is Scene.Title -> title(c, t)
            is Scene.Img -> image(c, t, s.dur, s.index)
            is Scene.Specs -> specs(c, t)
            is Scene.Outro -> outro(c, t)
        }
    }

    private fun background(c: Canvas, t: Float) {
        c.drawColor(pal.bg)
        when (spec.style) {
            VideoStyle.BLUEPRINT -> grid(c, t)
            VideoStyle.LUXURY -> {
                val g = Paint().apply { shader = RadialGradient(W / 2f, H * 0.42f, max(W, H) * 0.7f, 0xFF2A2318.toInt(), 0xFF050505.toInt(), Shader.TileMode.CLAMP) }
                c.drawRect(0f, 0f, W.toFloat(), H.toFloat(), g)
                sparkles(c, t)
            }
            VideoStyle.CINEMATIC -> {
                val g = Paint().apply { shader = RadialGradient(W * 0.3f, H * 0.3f, max(W, H) * 0.9f, 0xFF1B2A2A.toInt(), 0xFF07090B.toInt(), Shader.TileMode.CLAMP) }
                c.drawRect(0f, 0f, W.toFloat(), H.toFloat(), g)
            }
            VideoStyle.MODERN -> {
                val p = Paint(Paint.ANTI_ALIAS_FLAG)
                p.color = 0x140B6E5F; c.drawCircle(W * 0.9f, H * 0.1f, 420 * u, p)
                p.color = 0x188BD62A; c.drawCircle(W * 0.05f, H * 0.95f, 360 * u, p)
            }
            VideoStyle.DYNAMIC -> {
                val g = Paint().apply { shader = LinearGradient(0f, 0f, W.toFloat(), H.toFloat(), 0xFF0B6E5F.toInt(), 0xFF0A3F5C.toInt(), Shader.TileMode.CLAMP) }
                c.drawRect(0f, 0f, W.toFloat(), H.toFloat(), g)
                val s = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x228BD62A }
                val off = (t * 120 * u) % (160 * u)
                var x = -H.toFloat() + off
                while (x < W) { c.drawPath(Path().apply { moveTo(x, H.toFloat()); lineTo(x + 50 * u, H.toFloat()); lineTo(x + 50 * u + H, 0f); lineTo(x + H, 0f); close() }, s); x += 160 * u }
            }
        }
    }

    private fun grid(c: Canvas, t: Float) {
        val p = Paint().apply { color = 0x22FFFFFF; strokeWidth = 1f }
        val big = Paint().apply { color = 0x40FFFFFF; strokeWidth = 1.5f * u }
        val step = 40 * u
        val drift = (t * 8 * u) % step
        var x = -drift; var i = 0
        while (x < W) { c.drawLine(x, 0f, x, H.toFloat(), if (i % 5 == 0) big else p); x += step; i++ }
        var y = -drift; i = 0
        while (y < H) { c.drawLine(0f, y, W.toFloat(), y, if (i % 5 == 0) big else p); y += step; i++ }
    }

    private fun sparkles(c: Canvas, t: Float) {
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        for (i in 0 until 40) {
            val sx = ((i * 7919) % 1000) / 1000f; val sy = ((i * 104729) % 1000) / 1000f
            val y = ((sy - t * 0.02f * (1 + i % 3)) % 1f + 1f) % 1f
            val a = (0.5f + 0.5f * sin(t * 2 + i)) * 160
            p.color = pal.accent; p.alpha = a.toInt()
            c.drawCircle(sx * W, y * H, (1.5f + i % 3) * u, p)
        }
    }

    private fun intro(c: Canvas, t: Float, dur: Float) {
        background(c, t)
        val cx = W / 2f; val cy = H * (if (wide) 0.4f else 0.42f)
        val logoSize = (if (wide) 330 else 420) * u
        // style-specific opening accents
        when (spec.style) {
            VideoStyle.MODERN -> {
                val k = easeInOut(clamp01(t / 0.9f))
                val colors = intArrayOf(pal.accent2, pal.accent3, pal.accent)
                for (j in 0..2) {
                    val kk = clamp01(k * 1.4f - j * 0.2f)
                    val x = W * (1f - kk) * 1.2f
                    if (kk < 1f) fill(c, colors[j], RectF(x - W, H * j / 3f, x, H * (j + 1) / 3f))
                }
            }
            VideoStyle.DYNAMIC -> {
                val k = clamp01(t / 0.6f)
                val stripe = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.accent }
                val x = -W + k * W * 2.4f
                c.drawPath(Path().apply { moveTo(x, 0f); lineTo(x + 260 * u, 0f); lineTo(x + 260 * u - H * 0.5f, H.toFloat()); lineTo(x - H * 0.5f, H.toFloat()); close() }, stripe)
            }
            VideoStyle.BLUEPRINT -> {
                val k = easeOut(clamp01(t / 1.4f))
                val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; color = pal.accent; strokeWidth = 2 * u }
                val r = logoSize * 0.75f
                c.drawArc(RectF(cx - r, cy - r, cx + r, cy + r), -90f, 360f * k, false, p)
                p.pathEffect = DashPathEffect(floatArrayOf(12 * u, 10 * u), 0f)
                c.drawLine(cx - r * 1.4f * k, cy + r + 30 * u, cx + r * 1.4f * k, cy + r + 30 * u, p)
            }
            VideoStyle.LUXURY -> {
                val k = easeInOut(clamp01(t / 1.6f))
                val m = 50 * u
                strokeRectProgress(c, RectF(m, m, W - m, H - m), k, pal.accent, 2.5f * u)
            }
            VideoStyle.CINEMATIC -> {
                val x = -W * 0.5f + easeInOut(clamp01(t / 2.2f)) * W * 2f
                val g = Paint().apply { shader = LinearGradient(x - 200 * u, 0f, x + 200 * u, 0f, intArrayOf(0x00FFFFFF, 0x33FFFFFF, 0x00FFFFFF), null, Shader.TileMode.CLAMP) }
                c.drawRect(0f, 0f, W.toFloat(), H.toFloat(), g)
            }
        }
        // logo
        val k = clamp01((t - 0.25f) / 0.9f)
        val s = 0.6f + 0.4f * easeOutBack(k)
        val alpha = clamp01(k * 2f)
        if (alpha > 0f) drawLogo(c, cx, cy, logoSize * s, alpha, plate = pal.dark)
        // name / tagline
        val nameTop = cy + logoSize * 0.62f + 30 * u
        val k2 = easeOut(clamp01((t - 0.9f) / 0.7f))
        if (k2 > 0f) text(c, spec.office.name, cx, nameTop + (1 - k2) * 60 * u, 104 * u, pal.fg, tfBlack, W * 0.9f, alpha = k2)
        val k3 = easeOut(clamp01((t - 1.4f) / 0.7f))
        if (k3 > 0f) {
            val ly = nameTop + 140 * u
            val half = 180 * u * k3
            val lp = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.accent; strokeWidth = 4 * u }
            c.drawLine(cx - half, ly, cx + half, ly, lp)
            text(c, spec.office.tagline, cx, ly + 24 * u, 46 * u, pal.fg, tfReg, W * 0.88f, alpha = k3 * 0.9f)
        }
        // fade out tail handled by transition; fade in head
        fadeIn(c, t)
        letterbox(c)
    }

    private fun title(c: Canvas, t: Float) {
        val p = spec.project
        if (images.isNotEmpty() && spec.style != VideoStyle.BLUEPRINT && spec.style != VideoStyle.MODERN) {
            drawCover(c, blurred[0], 1.1f + t * 0.02f, 0f, 0f)
            c.drawColor(if (spec.style == VideoStyle.DYNAMIC) 0x990B3B33.toInt() else 0xAA000000.toInt())
            if (spec.style == VideoStyle.LUXURY) sparkles(c, t)
        } else background(c, t)
        val cx = W / 2f
        var y = H * (if (wide) 0.26f else 0.32f)
        val k1 = easeOut(clamp01(t / 0.6f))
        val label = spec.headline.ifBlank { "تصميم معماري متكامل" }
        val chipW = measure(label, 40 * u, tfBold) + 70 * u
        val chip = RectF(cx - chipW / 2, y, cx + chipW / 2, y + 74 * u)
        val cp = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.accent; alpha = (k1 * 255).toInt() }
        c.save(); c.scale(k1, k1, cx, chip.centerY()); c.drawRoundRect(chip, 37 * u, 37 * u, cp)
        text(c, label, cx, y + 14 * u, 40 * u, if (spec.style == VideoStyle.MODERN || spec.style == VideoStyle.DYNAMIC) Color.WHITE else 0xFF111111.toInt(), tfBold, chipW, alpha = k1)
        c.restore()
        y += 120 * u
        val k2 = easeOut(clamp01((t - 0.3f) / 0.7f))
        val h = text(c, p.name, cx + (1 - k2) * 80 * u, y, (if (wide) 110 else 120) * u, pal.fg, tfBlack, W * 0.88f, alpha = k2)
        y += h + 30 * u
        val k3 = easeOut(clamp01((t - 0.7f) / 0.7f))
        val sub = listOf(p.location, if (p.plotW.isNotBlank() && p.plotL.isNotBlank()) "قطعة ${p.plotW} × ${p.plotL} م" else "")
            .filter { it.isNotBlank() }.joinToString("  •  ")
        if (sub.isNotBlank()) text(c, sub, cx, y + (1 - k3) * 40 * u, 54 * u, pal.fg, tfReg, W * 0.9f, alpha = k3 * 0.85f)
        if (spec.style == VideoStyle.BLUEPRINT && p.plotW.isNotBlank()) {
            val k4 = easeInOut(clamp01((t - 0.8f) / 1.2f))
            val bw = (if (wide) 360 else 420) * u
            val wv = p.plotW.toFloatOrNull() ?: 10f; val lv = p.plotL.toFloatOrNull() ?: 20f
            val bh = min(bw * lv / wv, H * 0.28f)
            val bx = cx - bw / 2; val by = y + 120 * u
            val sp = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; color = Color.WHITE; strokeWidth = 3 * u }
            strokeRectProgress(c, RectF(bx, by, bx + bw, by + bh), k4, Color.WHITE, 3 * u)
            sp.color = pal.accent; sp.strokeWidth = 2 * u
            if (k4 > 0.5f) {
                val a = clamp01((k4 - 0.5f) * 2)
                c.drawLine(bx, by - 30 * u, bx + bw, by - 30 * u, sp)
                text(c, "${p.plotW} م", cx, by - 90 * u, 40 * u, pal.accent, tfBold, bw, alpha = a)
            }
        }
        letterbox(c)
    }

    private fun image(c: Canvas, t: Float, dur: Float, idx: Int) {
        val bmp = images[idx]
        val n = images.size
        val caption = spec.project.captions[spec.project.images[idx]].orEmpty()
        val fa = W.toFloat() / H; val ia = bmp.width.toFloat() / bmp.height
        val cover = abs(ln(ia / fa)) < 0.15f // only near-identical shapes fill the frame; plans are never cropped
        val prog = t / dur
        val dir = if (idx % 2 == 0) 1f else -1f
        when (spec.style) {
            VideoStyle.CINEMATIC, VideoStyle.DYNAMIC -> {
                val punch = if (spec.style == VideoStyle.DYNAMIC) 1f + 0.15f * (1 - easeOut(clamp01(t / 0.35f))) else 1f
                val zoom = (1.02f + 0.08f * prog) * punch
                if (cover) drawCover(c, bmp, zoom, dir * 0.03f * (prog - 0.5f), 0f)
                else {
                    drawCover(c, blurred[idx], 1.15f, 0f, 0f)
                    c.drawColor(0x66000000)
                    val m = 40 * u
                    val box = RectF(m, m + (if (wide) 0f else H * 0.08f), W - m, H - m - (if (wide) 120 * u else H * 0.16f))
                    drawContain(c, bmp, box, zoom * 0.98f, dir * 0.02f * (prog - 0.5f), radius = 18 * u, shadow = true)
                }
                if (spec.style == VideoStyle.DYNAMIC && t < 0.3f) {
                    // tiny camera shake on the cut
                    val sh = (1 - t / 0.3f) * 6 * u
                    c.translate(sin(t * 90) * sh, cos(t * 70) * sh)
                }
                if (caption.isNotBlank()) lowerThird(c, caption, t)
                counter(c, idx, n, t)
            }
            VideoStyle.MODERN -> {
                background(c, t)
                val k = easeOut(clamp01(t / 0.6f))
                // brand block behind the card
                val blk = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = if (idx % 2 == 0) pal.accent else pal.accent3 }
                val bx = W * (0.55f - 0.6f * (1 - k))
                c.drawPath(Path().apply { moveTo(bx, H * 0.12f); lineTo(W.toFloat(), H * 0.08f); lineTo(W.toFloat(), H * 0.72f); lineTo(bx - 120 * u, H * 0.78f); close() }, blk)
                val m = 56 * u
                val top = if (wide) 70 * u else H * 0.14f
                val bottom = if (wide) H - 280 * u else H * 0.72f
                val box = RectF(m, top, W - m, bottom)
                c.save(); c.translate(-(1 - k) * W * 0.6f, 0f)
                if (cover) drawCardCover(c, bmp, box, 1.0f + 0.05f * prog, 30 * u)
                else drawContain(c, bmp, box, 1f + 0.04f * prog, 0f, radius = 30 * u, shadow = true, card = true)
                c.restore()
                // big outlined number
                val num = (idx + 1).toString().padStart(2, '0')
                val np = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { typeface = tfBlack; textSize = 220 * u; style = Paint.Style.STROKE; strokeWidth = 3 * u; color = pal.accent; alpha = 90 }
                c.drawText(num, 50 * u, bottom + (if (wide) 190 else 230) * u, np)
                val k2 = easeOut(clamp01((t - 0.35f) / 0.6f))
                val capY = bottom + (if (wide) 24 else 50) * u
                val capText = caption.ifBlank { spec.project.name }
                val hh = text(c, capText, W / 2f + (1 - k2) * 60 * u, capY, 64 * u, pal.fg, tfBlack, W * 0.84f, alpha = k2)
                val lp = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.accent2; strokeWidth = 10 * u; strokeCap = Paint.Cap.ROUND }
                c.drawLine(W / 2f - 90 * u * k2, capY + hh + 22 * u, W / 2f + 90 * u * k2, capY + hh + 22 * u, lp)
            }
            VideoStyle.BLUEPRINT -> {
                background(c, t)
                val m = 60 * u
                val top = if (wide) 80 * u else H * 0.13f
                val bottom = if (wide) H - 270 * u else H * 0.76f
                val box = fitBox(bmp, RectF(m, top, W - m, bottom))
                val k = easeInOut(clamp01(t / 0.9f))
                // white sheet + reveal
                fill(c, Color.WHITE, RectF(box.left - 10 * u, box.top - 10 * u, box.right + 10 * u, box.bottom + 10 * u).also { it.right = it.left + it.width() * max(k, 0.0001f) })
                c.save(); c.clipRect(box.left, box.top, box.left + box.width() * k, box.bottom)
                drawContain(c, bmp, box, 1f + 0.03f * prog, 0f, radius = 0f, shadow = false)
                c.restore()
                if (k < 1f) {
                    val x = box.left + box.width() * k
                    val glow = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.accent; strokeWidth = 5 * u; maskFilter = BlurMaskFilter(14 * u, BlurMaskFilter.Blur.NORMAL) }
                    c.drawLine(x, box.top - 30 * u, x, box.bottom + 30 * u, glow)
                }
                cropMarks(c, box, 34 * u)
                val dp = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.accent; strokeWidth = 2 * u }
                val k3 = easeOut(clamp01((t - 0.5f) / 0.8f))
                val dy = box.bottom + 40 * u
                c.drawLine(box.centerX() - box.width() / 2 * k3, dy, box.centerX() + box.width() / 2 * k3, dy, dp)
                c.drawLine(box.left, dy - 12 * u, box.left, dy + 12 * u, dp.apply { alpha = (k3 * 255).toInt() })
                c.drawLine(box.right, dy - 12 * u, box.right, dy + 12 * u, dp)
                val label = caption.ifBlank { "لوحة ${idx + 1} من $n" }
                text(c, label, W / 2f, dy + 26 * u, 54 * u, Color.WHITE, tfBold, W * 0.86f, alpha = k3)
            }
            VideoStyle.LUXURY -> {
                background(c, t)
                val m = 80 * u
                val top = if (wide) 90 * u else H * 0.15f
                val bottom = if (wide) H - 330 * u else H * 0.74f
                val box = fitBox(bmp, RectF(m, top, W - m, bottom))
                val k = easeInOut(clamp01(t / 1.0f))
                c.save(); val pa = Paint().apply { alpha = (k * 255).toInt() }
                c.saveLayerAlpha(null, (k * 255).toInt())
                drawContain(c, bmp, box, 1.0f + 0.05f * prog, 0f, radius = 0f, shadow = false)
                c.restore(); c.restore()
                @Suppress("UNUSED_VARIABLE") val unused = pa
                val fr = RectF(box.left - 22 * u, box.top - 22 * u, box.right + 22 * u, box.bottom + 22 * u)
                strokeRectProgress(c, fr, easeInOut(clamp01(t / 1.4f)), pal.accent, 2.5f * u)
                val k2 = easeOut(clamp01((t - 0.6f) / 0.8f))
                val label = caption.ifBlank { spec.project.name }
                text(c, label, W / 2f, fr.bottom + 46 * u, 58 * u, pal.accent2, tfBold, W * 0.84f, alpha = k2)
                text(c, "— ${spec.office.name} —", W / 2f, fr.bottom + 130 * u, 34 * u, pal.accent, tfReg, W * 0.8f, alpha = k2 * 0.8f)
            }
        }
        watermark(c)
        if (spec.phonesBar) phonesBar(c, t)
        letterbox(c)
    }

    private fun specs(c: Canvas, t: Float) {
        if (images.isNotEmpty() && spec.style != VideoStyle.MODERN && spec.style != VideoStyle.BLUEPRINT) {
            drawCover(c, blurred[images.size - 1], 1.15f, 0f, 0f); c.drawColor(0xB3000000.toInt())
        } else background(c, t)
        val k0 = easeOut(clamp01(t / 0.5f))
        text(c, "مواصفات المشروع", W / 2f, H * (if (wide) 0.1f else 0.16f), 84 * u, pal.fg, tfBlack, W * 0.9f, alpha = k0)
        val n = specItems.size
        val cols = if (wide) n else min(2, n)
        val rows = (n + cols - 1) / cols
        val gap = 34 * u
        val cw = (W * 0.86f - gap * (cols - 1)) / cols
        val ch = 300 * u
        val totalH = rows * ch + (rows - 1) * gap
        val top0 = (H - totalH) / 2f + (if (wide) 50 * u else 40 * u)
        specItems.forEachIndexed { i, (v, label) ->
            val r = i / cols; val col = i % cols
            val itemsInRow = min(cols, n - r * cols)
            val rowW = itemsInRow * cw + (itemsInRow - 1) * gap
            val left = (W - rowW) / 2f + (itemsInRow - 1 - col) * (cw + gap) // RTL order
            val top = top0 + r * (ch + gap)
            val k = easeOutBack(clamp01((t - 0.25f - i * 0.18f) / 0.6f))
            if (k <= 0f) return@forEachIndexed
            val rect = RectF(left, top, left + cw, top + ch)
            c.save(); c.scale(k, k, rect.centerX(), rect.centerY())
            val card = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = when (spec.style) { VideoStyle.MODERN -> Color.WHITE; VideoStyle.BLUEPRINT -> 0x22FFFFFF; else -> 0x26FFFFFF }
                setShadowLayer(if (spec.style == VideoStyle.MODERN) 24 * u else 0f, 0f, 8 * u, 0x33000000)
            }
            c.drawRoundRect(rect, 34 * u, 34 * u, card)
            val bp = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 3 * u; color = pal.accent }
            c.drawRoundRect(rect, 34 * u, 34 * u, bp)
            val target = v.toDoubleOrNull()
            val shown = if (target != null) {
                val q = easeOut(clamp01((t - 0.35f - i * 0.18f) / 1.2f))
                val cur = target * q
                if (target % 1.0 == 0.0) cur.toLong().toString() else "%.1f".format(cur)
            } else v
            text(c, shown, rect.centerX(), rect.top + 40 * u, 120 * u, if (spec.style == VideoStyle.MODERN) pal.accent else pal.accent, tfBlack, cw)
            text(c, label, rect.centerX(), rect.top + 190 * u, 44 * u, pal.fg, tfBold, cw - 20 * u)
            c.restore()
        }
        watermark(c)
        letterbox(c)
    }

    private fun outro(c: Canvas, t: Float) {
        background(c, t)
        val cx = W / 2f
        val cy = H * (if (wide) 0.2f else 0.3f)
        val logoSize = (if (wide) 190 else 340) * u
        // pulsing rings
        val rp = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 3 * u }
        for (j in 0..2) {
            val ph = ((t * 0.6f + j / 3f) % 1f)
            rp.color = pal.accent; rp.alpha = ((1 - ph) * 140).toInt()
            c.drawCircle(cx, cy, logoSize * (0.55f + ph * 0.6f), rp)
        }
        val k = easeOutBack(clamp01(t / 0.7f))
        drawLogo(c, cx, cy, logoSize * (0.7f + 0.3f * k), clamp01(t / 0.4f), plate = true)
        var y = cy + logoSize * 0.62f + 30 * u
        val k1 = easeOut(clamp01((t - 0.3f) / 0.6f))
        y += text(c, spec.office.name, cx, y + (1 - k1) * 40 * u, (if (wide) 80 else 96) * u, pal.fg, tfBlack, W * 0.9f, alpha = k1)
        y += 6 * u
        y += text(c, spec.office.tagline, cx, y, 42 * u, pal.fg, tfReg, W * 0.9f, alpha = k1 * 0.85f)
        y += (if (wide) 28 else 50) * u
        val k2 = easeOut(clamp01((t - 0.7f) / 0.6f))
        val cta = "صمّم بيت أحلامك معنا"
        val ctaW = measure(cta, 50 * u, tfBold) + 90 * u
        val ctaR = RectF(cx - ctaW / 2, y, cx + ctaW / 2, y + 100 * u)
        val ctaP = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.accent; alpha = (k2 * 255).toInt() }
        c.save(); val pulse = 1f + 0.03f * sin(t * 6f); c.scale(k2 * pulse, k2 * pulse, cx, ctaR.centerY())
        c.drawRoundRect(ctaR, 50 * u, 50 * u, ctaP)
        text(c, cta, cx, y + 24 * u, 50 * u, if (pal.dark && spec.style != VideoStyle.DYNAMIC) 0xFF111111.toInt() else Color.WHITE, tfBold, ctaW, alpha = k2)
        c.restore()
        y += (if (wide) 125 else 150) * u
        val phones = listOf(spec.office.phone1, spec.office.phone2).filter { it.isNotBlank() }
        val pw = 600 * u
        val rowY = y
        phones.forEachIndexed { i, ph ->
            val kk = easeOut(clamp01((t - 1.0f - i * 0.25f) / 0.5f))
            if (kk <= 0f) return@forEachIndexed
            // side by side on wide frames (right to left), stacked on tall ones
            val pcx = if (wide) cx + (if (phones.size > 1) (if (i == 0) 1 else -1) * (pw / 2 + 20 * u) else 0f) else cx
            if (wide) y = rowY
            val r = RectF(pcx - pw / 2, y, pcx + pw / 2, y + 96 * u)
            val bp = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 3 * u; color = pal.accent; alpha = (kk * 255).toInt() }
            c.save(); c.translate((1 - kk) * (if (i % 2 == 0) 1 else -1) * 120 * u, 0f)
            c.drawRoundRect(r, 48 * u, 48 * u, bp)
            phoneIcon(c, r.right - 64 * u, r.centerY(), 22 * u, pal.accent, kk)
            text(c, ph, pcx - 20 * u, y + 20 * u, 54 * u, pal.fg, tfBold, pw - 140 * u, alpha = kk)
            c.restore()
            y += 120 * u
        }
        if (wide) y = rowY + 120 * u
        val k3 = easeOut(clamp01((t - 1.6f) / 0.6f))
        val extra = listOf(spec.office.social, spec.office.city).filter { it.isNotBlank() }.joinToString("  •  ")
        if (extra.isNotBlank()) text(c, extra, cx, y + 10 * u, 40 * u, pal.fg, tfReg, W * 0.9f, alpha = k3 * 0.8f)
        // fade to black at the end
        val end = clamp01((t - 4.0f) / 0.6f)
        if (end > 0f) c.drawColor(Color.argb((end * 255).toInt(), 0, 0, 0))
        letterbox(c)
    }

    // ---------- pieces ----------
    private fun lowerThird(c: Canvas, caption: String, t: Float) {
        val k = easeOut(clamp01((t - 0.3f) / 0.6f))
        val bottom = H - (if (spec.phonesBar) 150 else 70) * u - (if (wide) 0f else H * 0.06f)
        val h = layout(caption, 60 * u, tfBold, W * 0.8f).height
        val top = bottom - h - 50 * u
        val g = Paint().apply { shader = LinearGradient(0f, top - 120 * u, 0f, H.toFloat(), 0x00000000, 0xCC000000.toInt(), Shader.TileMode.CLAMP) }
        c.drawRect(0f, top - 120 * u, W.toFloat(), H.toFloat(), g)
        val accent = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.accent }
        val barW = 12 * u
        val x = W - 60 * u
        c.drawRect(x, top, x + barW, top + (h + 20 * u) * k, accent)
        text(c, caption, W - 90 * u - (1 - k) * 60 * u, top, 60 * u, Color.WHITE, tfBold, W * 0.8f, align = Layout.Alignment.ALIGN_OPPOSITE, alpha = k, anchorRight = true)
    }

    private fun counter(c: Canvas, idx: Int, n: Int, t: Float) {
        val s = "${(idx + 1).toString().padStart(2, '0')} / ${n.toString().padStart(2, '0')}"
        val p = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { typeface = tfBold; textSize = 34 * u; color = Color.WHITE; alpha = 200 }
        c.drawText(s, 50 * u, (if (wide) 70 else 120) * u + (if (!wide) H * 0.02f else 0f), p)
        val prog = Paint().apply { color = pal.accent }
        c.drawRect(50 * u, (if (wide) 86 else 136) * u + (if (!wide) H * 0.02f else 0f), 50 * u + 150 * u * clamp01(t / spec.slideSec), (if (wide) 90 else 140) * u + (if (!wide) H * 0.02f else 0f), prog)
    }

    private fun watermark(c: Canvas) {
        val size = 86 * u
        val top = (if (wide) 30 else 60) * u + (if (!wide) H * 0.02f else 0f)
        val right = W - 40 * u
        val plate = pal.dark
        drawLogo(c, right - size / 2, top + size / 2, size, 1f, plate = plate)
        val tpaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { typeface = tfBlack; textSize = 40 * u; color = pal.fg; textAlign = Paint.Align.RIGHT; setShadowLayer(if (pal.dark) 8 * u else 0f, 0f, 2 * u, 0x99000000.toInt()) }
        c.drawText(spec.office.name, right - size - 18 * u, top + size / 2 + 14 * u, tpaint)
    }

    private fun phonesBar(c: Canvas, t: Float) {
        val h = 96 * u
        val y = H - h - (if (wide) 20 * u else H * 0.045f)
        val k = easeOut(clamp01(t / 0.5f))
        val r = RectF(40 * u, y + (1 - k) * 40 * u, W - 40 * u, y + h + (1 - k) * 40 * u)
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = if (pal.dark) 0xCC000000.toInt() else 0xEEFFFFFF.toInt(); setShadowLayer(16 * u, 0f, 4 * u, 0x40000000) }
        c.drawRoundRect(r, h / 2, h / 2, p)
        val ap = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pal.accent }
        c.drawCircle(r.right - h / 2, r.centerY(), h / 2 - 8 * u, ap)
        phoneIcon(c, r.right - h / 2, r.centerY(), 20 * u, if (spec.style == VideoStyle.MODERN) Color.WHITE else 0xFF111111.toInt(), 1f)
        val txt = spec.office.phones
        text(c, txt, r.centerX() - h / 3, r.top + 22 * u, 44 * u, pal.fg, tfBold, r.width() - h * 1.4f)
    }

    private fun phoneIcon(c: Canvas, cx: Float, cy: Float, s: Float, color: Int, a: Float) {
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color; alpha = (a * 255).toInt(); style = Paint.Style.STROKE; strokeWidth = s * 0.28f; strokeCap = Paint.Cap.ROUND }
        val path = Path().apply {
            moveTo(cx - s * 0.7f, cy - s * 0.8f)
            cubicTo(cx - s * 1.1f, cy - s * 0.2f, cx - s * 0.2f, cy + s * 1.0f, cx + s * 0.75f, cy + s * 0.75f)
        }
        c.drawPath(path, p)
        p.style = Paint.Style.FILL
        c.drawCircle(cx - s * 0.7f, cy - s * 0.8f, s * 0.3f, p); c.drawCircle(cx + s * 0.75f, cy + s * 0.75f, s * 0.3f, p)
    }

    private fun drawLogo(c: Canvas, cx: Float, cy: Float, size: Float, alpha: Float, plate: Boolean) {
        val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply { this.alpha = (alpha * 255).toInt() }
        if (plate) {
            val pp = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; this.alpha = (alpha * 255).toInt(); setShadowLayer(size * 0.06f, 0f, size * 0.02f, 0x55000000) }
            c.drawCircle(cx, cy, size * 0.56f, pp)
        }
        val s = if (plate) size * 0.72f else size
        c.drawBitmap(logo, null, RectF(cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2), p)
    }

    private fun cropMarks(c: Canvas, r: RectF, l: Float) {
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; strokeWidth = 3 * u }
        val o = 18 * u
        for ((x, y, sx, sy) in listOf(Quad(r.left - o, r.top - o, 1f, 1f), Quad(r.right + o, r.top - o, -1f, 1f), Quad(r.left - o, r.bottom + o, 1f, -1f), Quad(r.right + o, r.bottom + o, -1f, -1f))) {
            c.drawLine(x, y, x + sx * l, y, p); c.drawLine(x, y, x, y + sy * l, p)
        }
    }
    private data class Quad(val a: Float, val b: Float, val c: Float, val d: Float)

    private fun strokeRectProgress(c: Canvas, r: RectF, k: Float, color: Int, w: Float) {
        if (k <= 0f) return
        val path = Path().apply { addRect(r, Path.Direction.CW) }
        val pm = PathMeasure(path, false)
        val dst = Path(); pm.getSegment(0f, pm.length * k, dst, true)
        c.drawPath(dst, Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; this.color = color; strokeWidth = w })
    }

    private fun letterbox(c: Canvas) {
        if (spec.style == VideoStyle.CINEMATIC && wide) {
            val h = H * 0.06f
            fill(c, Color.BLACK, RectF(0f, 0f, W.toFloat(), h)); fill(c, Color.BLACK, RectF(0f, H - h, W.toFloat(), H.toFloat()))
        }
    }

    private fun fadeIn(c: Canvas, t: Float) {
        val a = 1f - clamp01(t / 0.35f)
        if (a > 0f) c.drawColor(Color.argb((a * 255).toInt(), 0, 0, 0))
    }

    // ---------- image helpers ----------
    private val ip = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

    private fun drawCover(c: Canvas, b: Bitmap, zoom: Float, panX: Float, panY: Float) {
        val s = max(W.toFloat() / b.width, H.toFloat() / b.height) * zoom
        val w = b.width * s; val h = b.height * s
        val l = (W - w) / 2 + panX * W; val t = (H - h) / 2 + panY * H
        c.drawBitmap(b, null, RectF(l, t, l + w, t + h), ip)
    }

    private fun fitBox(b: Bitmap, box: RectF): RectF {
        val s = min(box.width() / b.width, box.height() / b.height)
        val w = b.width * s; val h = b.height * s
        return RectF(box.centerX() - w / 2, box.centerY() - h / 2, box.centerX() + w / 2, box.centerY() + h / 2)
    }

    private fun drawContain(c: Canvas, b: Bitmap, box: RectF, zoom: Float, panX: Float, radius: Float, shadow: Boolean, card: Boolean = false) {
        val r = fitBox(b, box)
        if (shadow) {
            val sp = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = if (card) Color.WHITE else 0xFF000000.toInt(); setShadowLayer(30 * u, 0f, 12 * u, 0x66000000) }
            c.drawRoundRect(r, radius, radius, sp)
        }
        // zoom inside the frame: crop the source instead of growing the rect
        val cw = b.width / zoom; val ch = b.height / zoom
        val cx = b.width / 2f + panX * b.width; val cy = b.height / 2f
        val src = RectF(cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2)
        drawRounded(c, b, src, r, radius)
    }

    private fun drawCardCover(c: Canvas, b: Bitmap, box: RectF, zoom: Float, radius: Float) {
        val sp = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; setShadowLayer(30 * u, 0f, 12 * u, 0x55000000) }
        c.drawRoundRect(box, radius, radius, sp)
        val s = max(box.width() / b.width, box.height() / b.height) * zoom
        val cw = box.width() / s; val ch = box.height() / s
        val src = RectF(b.width / 2f - cw / 2, b.height / 2f - ch / 2, b.width / 2f + cw / 2, b.height / 2f + ch / 2)
        drawRounded(c, b, src, box, radius)
    }

    private fun drawRounded(c: Canvas, b: Bitmap, src: RectF, dst: RectF, radius: Float) {
        if (radius <= 0f) { c.drawBitmap(b, Rect(src.left.toInt(), src.top.toInt(), src.right.toInt(), src.bottom.toInt()), dst, ip); return }
        val sh = BitmapShader(b, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
        val m = Matrix(); m.setRectToRect(src, dst, Matrix.ScaleToFit.FILL); sh.setLocalMatrix(m)
        val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply { shader = sh }
        c.drawRoundRect(dst, radius, radius, p)
    }

    private fun loadScaled(path: String, maxSide: Int): Bitmap? {
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(path, o)
        if (o.outWidth <= 0) return null
        var sample = 1
        while (max(o.outWidth, o.outHeight) / (sample * 2) >= maxSide) sample *= 2
        return BitmapFactory.decodeFile(path, BitmapFactory.Options().apply { inSampleSize = sample })
    }

    private fun blur(b: Bitmap): Bitmap {
        val s1 = Bitmap.createScaledBitmap(b, max(1, b.width / 8), max(1, b.height / 8), true)
        val s2 = Bitmap.createScaledBitmap(s1, max(1, b.width / 24), max(1, b.height / 24), true)
        val s3 = Bitmap.createScaledBitmap(s2, max(1, b.width / 6), max(1, b.height / 6), true)
        s1.recycle(); s2.recycle(); return s3
    }

    private fun fill(c: Canvas, color: Int, r: RectF) { c.drawRect(r, Paint().apply { this.color = color }) }

    // ---------- text ----------
    private fun layout(s: String, size: Float, tf: Typeface, maxW: Float, color: Int = Color.WHITE, align: Layout.Alignment = Layout.Alignment.ALIGN_CENTER): StaticLayout {
        val p = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { typeface = tf; textSize = size; this.color = color }
        return StaticLayout.Builder.obtain(s, 0, s.length, p, max(1, maxW.toInt())).setAlignment(align).setLineSpacing(0f, 1.05f).setIncludePad(false).build()
    }

    private fun measure(s: String, size: Float, tf: Typeface): Float = TextPaint().apply { typeface = tf; textSize = size }.measureText(s)

    /** Draws wrapped Arabic text; x is the centre (or the right edge when [anchorRight]). Returns its height. */
    private fun text(
        c: Canvas, s: String, x: Float, top: Float, size: Float, color: Int, tf: Typeface, maxW: Float,
        align: Layout.Alignment = Layout.Alignment.ALIGN_CENTER, alpha: Float = 1f, anchorRight: Boolean = false,
    ): Float {
        if (s.isBlank() || alpha <= 0f) return layout(s.ifBlank { " " }, size, tf, maxW).height.toFloat()
        val l = layout(s, size, tf, maxW, color, align)
        l.paint.alpha = (clamp01(alpha) * Color.alpha(color)).toInt()
        if (pal.dark || spec.style == VideoStyle.DYNAMIC) l.paint.setShadowLayer(6 * u, 0f, 2 * u, 0x80000000.toInt())
        c.save(); c.translate(if (anchorRight) x - maxW else x - maxW / 2, top); l.draw(c); c.restore()
        return l.height.toFloat()
    }

    companion object {
        fun clamp01(v: Float) = v.coerceIn(0f, 1f)
        fun easeOut(t: Float) = 1 - (1 - t) * (1 - t) * (1 - t)
        fun easeInOut(t: Float) = if (t < 0.5f) 4 * t * t * t else 1 - (-2 * t + 2).let { it * it * it } / 2
        fun easeOutBack(t: Float): Float { val c1 = 1.70158f; val c3 = c1 + 1; return 1 + c3 * (t - 1).let { it * it * it } + c1 * (t - 1).let { it * it } }
    }
}
