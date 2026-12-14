package com.afaq.studio.ui

import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.afaq.studio.data.Office
import com.afaq.studio.data.ProjectStore
import com.afaq.studio.video.Composer
import com.afaq.studio.video.MusicStyle
import com.afaq.studio.video.VideoFormat
import com.afaq.studio.video.VideoRenderer
import com.afaq.studio.video.VideoSpec
import com.afaq.studio.video.VideoStyle
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun VideoStudioScreen(id: String, nav: (Route) -> Unit, back: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val project = remember { ProjectStore.get(ctx, id)!! }
    val office = remember { Office.load(ctx) }
    var style by remember { mutableStateOf(VideoStyle.MODERN) }
    var format by remember { mutableStateOf(VideoFormat.REEL) }
    var slide by remember { mutableFloatStateOf(3.5f) }
    var music by remember { mutableStateOf(MusicStyle.CORPORATE) }
    var musicUri by remember { mutableStateOf<Uri?>(null) }
    var phonesBar by remember { mutableStateOf(true) }
    var showSpecs by remember { mutableStateOf(true) }
    var headline by remember { mutableStateOf("تصميم معماري متكامل") }
    var hd by remember { mutableStateOf(true) }

    // live preview
    var composer by remember { mutableStateOf<Composer?>(null) }
    var previewT by remember { mutableFloatStateOf(1.6f) }
    var preview by remember { mutableStateOf<Bitmap?>(null) }
    var playing by remember { mutableStateOf(false) }
    LaunchedEffect(style, format, slide, phonesBar, showSpecs, headline) {
        delay(150)
        val c = withContext(Dispatchers.Default) {
            Composer(ctx, VideoSpec(project, office, style, format, slide, phonesBar, showSpecs, headline, 30, 0.4f))
        }
        composer = c // the old one is left to the GC: a preview may still be drawing with it
        previewT = previewT.coerceAtMost(c.duration - 0.05f)
    }
    LaunchedEffect(composer, previewT) {
        val c = composer ?: return@LaunchedEffect
        preview = withContext(Dispatchers.Default) { c.render(previewT).copy(Bitmap.Config.ARGB_8888, false) }
    }
    LaunchedEffect(playing, composer) {
        val c = composer ?: return@LaunchedEffect
        while (playing) { delay(66); previewT = (previewT + 0.066f).let { if (it >= c.duration) 0f else it } }
    }

    // rendering
    var job by remember { mutableStateOf<Job?>(null) }
    var prog by remember { mutableFloatStateOf(0f) }
    var status by remember { mutableStateOf("") }
    var result by remember { mutableStateOf<Uri?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    val pickAudio = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { u -> if (u != null) { musicUri = u; music = MusicStyle.FILE } }

    Scaffold(topBar = { TopBar("استوديو الفيديو — ${project.name}", back) }, containerColor = Paper,
        bottomBar = {
            Box(Modifier.fillMaxWidth().background(Color.White).padding(12.dp)) {
                Button(onClick = {
                    playing = false; result = null; error = null; prog = 0f
                    job = scope.launch {
                        try {
                            val spec = VideoSpec(project, office, style, format, slide, phonesBar, showSpecs, headline, 30, if (hd) 1f else 0.667f)
                            result = VideoRenderer.render(ctx, spec, music, musicUri) { p, s -> prog = p; status = s }
                        } catch (e: kotlinx.coroutines.CancellationException) { throw e }
                        catch (e: Throwable) { error = e.message ?: e.javaClass.simpleName }
                        finally { job = null }
                    }
                }, Modifier.fillMaxWidth().height(58.dp), shape = RoundedCornerShape(18.dp)) {
                    Icon(Icons.Default.AutoAwesome, null); Spacer(Modifier.width(8.dp)); Text("إنتاج الفيديو وحفظه في المعرض")
                }
            }
        }) { pad ->
        Column(Modifier.padding(pad).verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            // preview
            Card(shape = RoundedCornerShape(22.dp), colors = CardDefaults.cardColors(containerColor = Color(0xFF111111))) {
                Column(Modifier.padding(12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    val ratio = format.w.toFloat() / format.h
                    Box(Modifier.fillMaxWidth().height(if (ratio < 1f) 380.dp else 220.dp), contentAlignment = Alignment.Center) {
                        preview?.let { Image(it.asImageBitmap(), null, Modifier.fillMaxHeight().aspectRatio(ratio).clip(RoundedCornerShape(12.dp))) }
                            ?: CircularProgressIndicator(color = Lime)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = { playing = !playing }) { Icon(if (playing) Icons.Default.Pause else Icons.Default.PlayArrow, null, tint = Color.White) }
                        Slider(previewT, { previewT = it; playing = false }, valueRange = 0f..(composer?.duration ?: 10f), modifier = Modifier.weight(1f),
                            colors = SliderDefaults.colors(thumbColor = Lime, activeTrackColor = Lime))
                        Text("%.0f ث".format(composer?.duration ?: 0f), color = Color.White)
                    }
                    Text("معاينة سريعة بدقة منخفضة — الفيديو النهائي بدقة كاملة", color = Color.White.copy(alpha = .6f), style = MaterialTheme.typography.bodySmall)
                }
            }

            Section("النمط") {
                VideoStyle.entries.forEach { s ->
                    val sel = s == style
                    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(if (sel) Teal.copy(alpha = .1f) else Color.Transparent)
                        .border(if (sel) 2.dp else 1.dp, if (sel) Teal else Color(0x22000000), RoundedCornerShape(14.dp)).clickable { style = s }.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically) {
                        RadioButton(sel, { style = s })
                        Column { Text(s.label, fontWeight = FontWeight.Bold); Text(s.desc, style = MaterialTheme.typography.bodySmall, color = Ink.copy(alpha = .7f)) }
                    }
                    Spacer(Modifier.height(6.dp))
                }
            }
            Section("المقاس والمنصة") {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    VideoFormat.entries.forEach { f -> FilterChip(f == format, { format = f }, label = { Text(f.label) }) }
                }
            }
            Section("المدة") {
                Text("مدة كل لوحة: %.1f ثانية — الطول الكلي ≈ %.0f ثانية".format(slide, composer?.duration ?: 0f))
                Slider(slide, { slide = it }, valueRange = 2f..7f, steps = 9)
            }
            Section("الموسيقى (مولّدة داخل التطبيق وبلا حقوق نشر)") {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    MusicStyle.entries.forEach { m ->
                        FilterChip(m == music, { if (m == MusicStyle.FILE) pickAudio.launch(arrayOf("audio/*")) else music = m }, label = { Text(m.label) })
                    }
                }
                if (music == MusicStyle.FILE && musicUri != null) Text("✓ تم اختيار ملف صوتي", color = Teal)
            }
            Section("النصوص") {
                OutlinedTextField(headline, { headline = it }, Modifier.fillMaxWidth(), label = { Text("العبارة فوق اسم المشروع") }, singleLine = true)
                SwitchRow("شريط أرقام التواصل على كل لوحة", phonesBar) { phonesBar = it }
                SwitchRow("مشهد المواصفات (المساحة، الغرف…)", showSpecs) { showSpecs = it }
                SwitchRow("دقة كاملة 1080p (أبطأ قليلاً)", hd) { hd = it }
            }
            Spacer(Modifier.height(10.dp))
        }
    }

    if (job != null) AlertDialog(onDismissRequest = {}, title = { Text("جاري إنتاج الفيديو") },
        text = { Column { LinearProgressIndicator({ prog }, Modifier.fillMaxWidth()); Spacer(Modifier.height(10.dp)); Text(status) } },
        confirmButton = { TextButton(onClick = { job?.cancel(); job = null }) { Text("إلغاء") } })
    result?.let { uri ->
        AlertDialog(onDismissRequest = { result = null }, icon = { Icon(Icons.Default.CheckCircle, null, tint = Teal) },
            title = { Text("الفيديو جاهز ومحفوظ في المعرض") }, text = { Text("المجلد: Movies/AfaqStudio") },
            confirmButton = {
                TextButton(onClick = {
                    ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("video/mp4").putExtra(Intent.EXTRA_STREAM, uri)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "مشاركة الفيديو"))
                }) { Text("مشاركة") }
            },
            dismissButton = {
                TextButton(onClick = { ctx.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "video/mp4").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)) }) { Text("تشغيل") }
            })
    }
    error?.let { AlertDialog(onDismissRequest = { error = null }, title = { Text("تعذّر إنتاج الفيديو") }, text = { Text(it) }, confirmButton = { TextButton(onClick = { error = null }) { Text("حسناً") } }) }
}

@Composable
private fun Section(title: String, content: @Composable ColumnScope.() -> Unit) {
    Card(shape = RoundedCornerShape(20.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
        Column(Modifier.fillMaxWidth().padding(14.dp)) { Text(title, style = MaterialTheme.typography.titleMedium); Spacer(Modifier.height(8.dp)); content() }
    }
}

@Composable
private fun SwitchRow(label: String, v: Boolean, on: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(label, Modifier.weight(1f)); Switch(v, on)
    }
}
