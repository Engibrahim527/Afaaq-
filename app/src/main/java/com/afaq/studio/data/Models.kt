package com.afaq.studio.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.UUID

/** Office identity printed on every video and in the 3D studio. */
data class Office(
    val name: String = "آفاق العمارة",
    val tagline: String = "للتصاميم الهندسية والمقاولات",
    val phone1: String = "07748663966",
    val phone2: String = "07702944026",
    val social: String = "",
    val city: String = "بغداد - العراق",
) {
    companion object {
        fun load(ctx: Context): Office {
            val p = ctx.getSharedPreferences("office", Context.MODE_PRIVATE)
            val d = Office()
            return Office(
                p.getString("name", d.name)!!, p.getString("tagline", d.tagline)!!,
                p.getString("phone1", d.phone1)!!, p.getString("phone2", d.phone2)!!,
                p.getString("social", d.social)!!, p.getString("city", d.city)!!,
            )
        }
    }
    fun save(ctx: Context) {
        ctx.getSharedPreferences("office", Context.MODE_PRIVATE).edit()
            .putString("name", name).putString("tagline", tagline)
            .putString("phone1", phone1).putString("phone2", phone2)
            .putString("social", social).putString("city", city).apply()
    }
    val phones: String get() = listOf(phone1, phone2).filter { it.isNotBlank() }.joinToString("  |  ")
}

/** One design set ("لستة تصاميم"): its sheets/renders plus the specs shown in videos. */
data class Project(
    val id: String = UUID.randomUUID().toString().take(8),
    var name: String = "مشروع جديد",
    var location: String = "بغداد",
    var plotW: String = "10",
    var plotL: String = "20",
    var floors: String = "2",
    var rooms: String = "4",
    var baths: String = "3",
    var buildArea: String = "",
    var notes: String = "",
    val images: MutableList<String> = mutableListOf(),
    val captions: MutableMap<String, String> = mutableMapOf(),
    var tourJson: String = "",
    val createdAt: Long = System.currentTimeMillis(),
) {
    val plotArea: String get() {
        val w = plotW.toDoubleOrNull(); val l = plotL.toDoubleOrNull()
        return if (w != null && l != null) trim(w * l) else ""
    }
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id); put("name", name); put("location", location)
        put("plotW", plotW); put("plotL", plotL); put("floors", floors)
        put("rooms", rooms); put("baths", baths); put("buildArea", buildArea); put("notes", notes)
        put("images", JSONArray(images)); put("captions", JSONObject(captions as Map<*, *>))
        put("tourJson", tourJson); put("createdAt", createdAt)
    }
    companion object {
        fun trim(d: Double) = if (d % 1.0 == 0.0) d.toLong().toString() else "%.2f".format(d)
        fun fromJson(o: JSONObject): Project {
            val imgs = o.optJSONArray("images") ?: JSONArray()
            val caps = o.optJSONObject("captions") ?: JSONObject()
            return Project(
                id = o.getString("id"), name = o.optString("name"), location = o.optString("location"),
                plotW = o.optString("plotW"), plotL = o.optString("plotL"), floors = o.optString("floors"),
                rooms = o.optString("rooms"), baths = o.optString("baths"), buildArea = o.optString("buildArea"),
                notes = o.optString("notes"),
                images = MutableList(imgs.length()) { imgs.getString(it) },
                captions = caps.keys().asSequence().associateWith { caps.getString(it) }.toMutableMap(),
                tourJson = o.optString("tourJson"), createdAt = o.optLong("createdAt"),
            )
        }
    }
}

object ProjectStore {
    private fun root(ctx: Context) = File(ctx.filesDir, "projects").apply { mkdirs() }
    fun dir(ctx: Context, id: String) = File(root(ctx), id).apply { mkdirs() }

    fun list(ctx: Context): List<Project> = root(ctx).listFiles().orEmpty().mapNotNull { d ->
        runCatching { Project.fromJson(JSONObject(File(d, "project.json").readText())) }.getOrNull()
    }.sortedByDescending { it.createdAt }

    fun get(ctx: Context, id: String): Project? =
        runCatching { Project.fromJson(JSONObject(File(dir(ctx, id), "project.json").readText())) }.getOrNull()

    fun save(ctx: Context, p: Project) {
        File(dir(ctx, p.id), "project.json").writeText(p.toJson().toString())
    }

    fun delete(ctx: Context, id: String) { dir(ctx, id).deleteRecursively() }

    /** Copies a picked picture into the project, scaled so the longest side is at most 2400 px. */
    fun importImage(ctx: Context, p: Project, uri: Uri): String? {
        val bmp = decodeScaled(ctx, uri, 2400) ?: return null
        return saveBitmap(ctx, p, bmp)
    }

    /** Renders every page of a design-set PDF into the project as a picture. */
    fun importPdf(ctx: Context, p: Project, uri: Uri, onPage: (Int, Int) -> Unit = { _, _ -> }): Int {
        val pfd: ParcelFileDescriptor = ctx.contentResolver.openFileDescriptor(uri, "r") ?: return 0
        var n = 0
        pfd.use {
            PdfRenderer(it).use { r ->
                for (i in 0 until r.pageCount) {
                    r.openPage(i).use { page ->
                        val longest = 2400f
                        val s = longest / maxOf(page.width, page.height)
                        val bmp = Bitmap.createBitmap((page.width * s).toInt(), (page.height * s).toInt(), Bitmap.Config.ARGB_8888)
                        Canvas(bmp).drawColor(Color.WHITE)
                        page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                        saveBitmap(ctx, p, bmp); bmp.recycle(); n++
                        onPage(i + 1, r.pageCount)
                    }
                }
            }
        }
        return n
    }

    private fun saveBitmap(ctx: Context, p: Project, bmp: Bitmap): String {
        val f = File(dir(ctx, p.id), "img_${System.nanoTime()}.jpg")
        FileOutputStream(f).use { bmp.compress(Bitmap.CompressFormat.JPEG, 92, it) }
        p.images.add(f.absolutePath)
        return f.absolutePath
    }

    fun decodeScaled(ctx: Context, uri: Uri, maxSide: Int): Bitmap? {
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        ctx.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, o) }
        if (o.outWidth <= 0) return null
        var sample = 1
        while (maxOf(o.outWidth, o.outHeight) / (sample * 2) >= maxSide) sample *= 2
        val o2 = BitmapFactory.Options().apply { inSampleSize = sample }
        val b = ctx.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, o2) } ?: return null
        val s = maxSide.toFloat() / maxOf(b.width, b.height)
        return if (s < 1f) Bitmap.createScaledBitmap(b, (b.width * s).toInt(), (b.height * s).toInt(), true) else b
    }
}
