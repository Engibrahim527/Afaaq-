package com.afaq.studio.ui

import android.content.Context
import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.afaq.studio.R
import com.afaq.studio.data.Office
import com.afaq.studio.data.Project
import com.afaq.studio.data.ProjectStore
import com.afaq.studio.tour.TourActivity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

sealed interface Route {
    data object Home : Route
    data object Projects : Route
    data class ProjectEdit(val id: String) : Route
    data class Video(val id: String) : Route
    data object Office : Route
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TopBar(title: String, back: (() -> Unit)?, actions: @Composable RowScope.() -> Unit = {}) {
    TopAppBar(
        title = { Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
        navigationIcon = { if (back != null) IconButton(onClick = back) { Icon(Icons.AutoMirrored.Filled.ArrowForward, "رجوع") } },
        actions = actions,
        colors = TopAppBarDefaults.topAppBarColors(containerColor = Teal, titleContentColor = Color.White, navigationIconContentColor = Color.White, actionIconContentColor = Color.White),
    )
}

@Composable
fun HomeScreen(nav: (Route) -> Unit) {
    val ctx = LocalContext.current
    val office = remember { Office.load(ctx) }
    var projects by remember { mutableStateOf(listOf<Project>()) }
    LaunchedEffect(Unit) { projects = withContext(Dispatchers.IO) { ProjectStore.list(ctx) } }
    Column(Modifier.fillMaxSize().background(Paper).verticalScroll(rememberScrollState())) {
        Box(
            Modifier.fillMaxWidth().background(Brush.verticalGradient(listOf(TealDark, Teal))).padding(24.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(86.dp).clip(CircleShape).background(Color.White).padding(10.dp)) {
                    Image(painterResource(R.drawable.logo), null, Modifier.fillMaxSize())
                }
                Spacer(Modifier.width(16.dp))
                Column {
                    Text(office.name, color = Color.White, fontSize = 30.sp, fontWeight = FontWeight.ExtraBold)
                    Text(office.tagline, color = Color.White.copy(alpha = .85f), fontSize = 15.sp)
                    Spacer(Modifier.height(4.dp))
                    Text(office.phones, color = Lime, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Text("الاستوديو", style = MaterialTheme.typography.headlineSmall)
            BigCard("لستة التصاميم", "مشاريعك: لوحات PDF وصور الرندر والمواصفات", Icons.Default.FolderSpecial, Teal) { nav(Route.Projects) }
            BigCard("استوديو الفيديو", "فيديوهات ريلز ويوتيوب احترافية بخمسة أنماط وموسيقى", Icons.Default.Movie, Blue) {
                val p = projects.firstOrNull()
                if (p == null) Toast.makeText(ctx, "أنشئ مشروعاً أولاً وأضف له صور التصاميم", Toast.LENGTH_LONG).show().also { nav(Route.Projects) }
                else nav(Route.Projects)
            }
            BigCard("استوديو 3D والجولة", "تجوّل داخل البيت، ارسم مخططك، وسجّل فيديو جولة", Icons.Default.ViewInAr, Color(0xFF3D8B1F)) {
                TourActivity.start(ctx, projects.firstOrNull()?.id)
            }
            BigCard("بيانات المكتب", "الاسم والأرقام وحسابات التواصل على كل فيديو", Icons.Default.Business, Color(0xFF6B5B3E)) { nav(Route.Office) }
            if (projects.isNotEmpty()) {
                Text("آخر المشاريع", style = MaterialTheme.typography.titleLarge)
                projects.take(5).forEach { ProjectRow(it) { nav(Route.ProjectEdit(it.id)) } }
            }
        }
    }
}

@Composable
private fun BigCard(title: String, sub: String, icon: ImageVector, color: Color, onClick: () -> Unit) {
    Card(
        Modifier.fillMaxWidth().clickable(onClick = onClick), shape = RoundedCornerShape(22.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White), elevation = CardDefaults.cardElevation(3.dp)
    ) {
        Row(Modifier.padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(60.dp).clip(RoundedCornerShape(18.dp)).background(color), contentAlignment = Alignment.Center) {
                Icon(icon, null, tint = Color.White, modifier = Modifier.size(32.dp))
            }
            Spacer(Modifier.width(16.dp))
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleLarge)
                Text(sub, style = MaterialTheme.typography.bodyMedium, color = Ink.copy(alpha = .7f))
            }
        }
    }
}

@Composable
private fun ProjectRow(p: Project, onClick: () -> Unit) {
    Card(Modifier.fillMaxWidth().clickable(onClick = onClick), shape = RoundedCornerShape(18.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
        Row(Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(76.dp).clip(RoundedCornerShape(14.dp)).background(Paper)) {
                p.images.firstOrNull()?.let { AsyncImage(File(it), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
                    ?: Icon(Icons.Default.HomeWork, null, Modifier.align(Alignment.Center), tint = Teal)
            }
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(p.name, style = MaterialTheme.typography.titleMedium)
                Text("${p.location} • قطعة ${p.plotW}×${p.plotL} • ${p.images.size} لوحة", style = MaterialTheme.typography.bodySmall, color = Ink.copy(alpha = .65f))
            }
        }
    }
}

@Composable
fun ProjectsScreen(nav: (Route) -> Unit, back: () -> Unit) {
    val ctx = LocalContext.current
    var projects by remember { mutableStateOf(listOf<Project>()) }
    LaunchedEffect(Unit) { projects = withContext(Dispatchers.IO) { ProjectStore.list(ctx) } }
    Scaffold(
        topBar = { TopBar("لستة التصاميم", back) },
        floatingActionButton = {
            ExtendedFloatingActionButton(onClick = {
                val p = Project(); ProjectStore.save(ctx, p); nav(Route.ProjectEdit(p.id))
            }, containerColor = Lime, contentColor = Ink) { Icon(Icons.Default.Add, null); Spacer(Modifier.width(6.dp)); Text("مشروع جديد") }
        },
        containerColor = Paper,
    ) { pad ->
        if (projects.isEmpty()) Box(Modifier.fillMaxSize().padding(pad), contentAlignment = Alignment.Center) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Icon(Icons.Default.FolderOpen, null, Modifier.size(72.dp), tint = Teal)
                Text("لا توجد مشاريع بعد", style = MaterialTheme.typography.titleLarge)
                Text("أنشئ مشروعاً واستورد ملف PDF لسيت التصاميم أو صور الرندر", color = Ink.copy(alpha = .7f))
            }
        } else LazyColumn(Modifier.padding(pad), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(projects, key = { it.id }) { ProjectRow(it) { nav(Route.ProjectEdit(it.id)) } }
            item { Spacer(Modifier.height(80.dp)) }
        }
    }
}

@Composable
fun ProjectScreen(id: String, nav: (Route) -> Unit, back: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var project by remember { mutableStateOf(ProjectStore.get(ctx, id) ?: Project(id = id)) }
    var version by remember { mutableIntStateOf(0) }
    var busy by remember { mutableStateOf<String?>(null) }
    var confirmDelete by remember { mutableStateOf(false) }
    var editCaption by remember { mutableStateOf<String?>(null) }
    fun save() { ProjectStore.save(ctx, project); version++ }

    val pickImages = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(60)) { uris ->
        if (uris.isEmpty()) return@rememberLauncherForActivityResult
        scope.launch {
            busy = "استيراد الصور…"
            withContext(Dispatchers.IO) { uris.forEach { ProjectStore.importImage(ctx, project, it) }; ProjectStore.save(ctx, project) }
            busy = null; version++
        }
    }
    val pickPdf = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            busy = "تحويل صفحات PDF…"
            val n = withContext(Dispatchers.IO) {
                runCatching { ProjectStore.importPdf(ctx, project, uri) { i, t -> busy = "تحويل الصفحة $i من $t" } }.getOrElse { 0 }
                    .also { ProjectStore.save(ctx, project) }
            }
            busy = null; version++
            Toast.makeText(ctx, if (n > 0) "تمت إضافة $n لوحة" else "تعذّر فتح ملف PDF", Toast.LENGTH_SHORT).show()
        }
    }

    Scaffold(
        topBar = {
            TopBar(project.name, { save(); back() }) {
                IconButton(onClick = { confirmDelete = true }) { Icon(Icons.Default.DeleteOutline, "حذف") }
            }
        },
        containerColor = Paper,
        bottomBar = {
            Row(Modifier.fillMaxWidth().background(Color.White).padding(12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(onClick = {
                    save()
                    if (project.images.isEmpty()) Toast.makeText(ctx, "أضف صوراً أو ملف PDF أولاً", Toast.LENGTH_SHORT).show()
                    else nav(Route.Video(project.id))
                }, Modifier.weight(1f).height(54.dp), shape = RoundedCornerShape(16.dp)) {
                    Icon(Icons.Default.Movie, null); Spacer(Modifier.width(6.dp)); Text("اصنع فيديو")
                }
                Button(onClick = { save(); TourActivity.start(ctx, project.id) }, Modifier.weight(1f).height(54.dp), shape = RoundedCornerShape(16.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Blue)) {
                    Icon(Icons.Default.ViewInAr, null); Spacer(Modifier.width(6.dp)); Text("جولة 3D")
                }
            }
        }
    ) { pad ->
        key(version) {
            LazyColumn(Modifier.padding(pad), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                item {
                    Card(shape = RoundedCornerShape(20.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text("بيانات المشروع", style = MaterialTheme.typography.titleMedium)
                            Field("اسم المشروع", project.name) { project.name = it; ProjectStore.save(ctx, project) }
                            Field("الموقع", project.location) { project.location = it; ProjectStore.save(ctx, project) }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Field("عرض القطعة م", project.plotW, Modifier.weight(1f), num = true) { project.plotW = it; ProjectStore.save(ctx, project) }
                                Field("طول القطعة م", project.plotL, Modifier.weight(1f), num = true) { project.plotL = it; ProjectStore.save(ctx, project) }
                                Field("مساحة البناء م²", project.buildArea, Modifier.weight(1f), num = true) { project.buildArea = it; ProjectStore.save(ctx, project) }
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Field("الطوابق", project.floors, Modifier.weight(1f), num = true) { project.floors = it; ProjectStore.save(ctx, project) }
                                Field("غرف النوم", project.rooms, Modifier.weight(1f), num = true) { project.rooms = it; ProjectStore.save(ctx, project) }
                                Field("الحمامات", project.baths, Modifier.weight(1f), num = true) { project.baths = it; ProjectStore.save(ctx, project) }
                            }
                        }
                    }
                }
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedButton(onClick = { pickPdf.launch(arrayOf("application/pdf")) }, Modifier.weight(1f)) { Icon(Icons.Default.PictureAsPdf, null); Spacer(Modifier.width(4.dp)); Text("استيراد PDF") }
                        OutlinedButton(onClick = { pickImages.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }, Modifier.weight(1f)) { Icon(Icons.Default.AddPhotoAlternate, null); Spacer(Modifier.width(4.dp)); Text("إضافة صور") }
                    }
                }
                item { Text("اللوحات والصور (${project.images.size}) — رتّبها كما تظهر في الفيديو", style = MaterialTheme.typography.titleMedium) }
                items(project.images.toList(), key = { it }) { path ->
                    val i = project.images.indexOf(path)
                    Card(shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                        Row(Modifier.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            AsyncImage(File(path), null, Modifier.size(104.dp, 74.dp).clip(RoundedCornerShape(10.dp)), contentScale = ContentScale.Crop)
                            Spacer(Modifier.width(10.dp))
                            Column(Modifier.weight(1f).clickable { editCaption = path }) {
                                Text("لوحة ${i + 1}", fontWeight = FontWeight.Bold)
                                Text(project.captions[path].orEmpty().ifBlank { "اضغط لكتابة عنوان يظهر في الفيديو" }, style = MaterialTheme.typography.bodySmall, color = Ink.copy(alpha = .7f), maxLines = 2)
                            }
                            Column {
                                IconButton(onClick = { if (i > 0) { project.images.add(i - 1, project.images.removeAt(i)); save() } }, Modifier.size(36.dp)) { Icon(Icons.Default.KeyboardArrowUp, "أعلى") }
                                IconButton(onClick = { if (i < project.images.lastIndex) { project.images.add(i + 1, project.images.removeAt(i)); save() } }, Modifier.size(36.dp)) { Icon(Icons.Default.KeyboardArrowDown, "أسفل") }
                            }
                            IconButton(onClick = { project.images.remove(path); project.captions.remove(path); File(path).delete(); save() }) { Icon(Icons.Default.Close, "حذف", tint = Color(0xFFB3261E)) }
                        }
                    }
                }
                item { Spacer(Modifier.height(20.dp)) }
            }
        }
    }
    busy?.let { msg ->
        AlertDialog(onDismissRequest = {}, confirmButton = {}, title = { Text("لحظة…") },
            text = { Row(verticalAlignment = Alignment.CenterVertically) { CircularProgressIndicator(Modifier.size(28.dp)); Spacer(Modifier.width(14.dp)); Text(msg) } })
    }
    editCaption?.let { path ->
        var txt by remember(path) { mutableStateOf(project.captions[path].orEmpty()) }
        AlertDialog(onDismissRequest = { editCaption = null },
            title = { Text("عنوان اللوحة") },
            text = {
                Column {
                    OutlinedTextField(txt, { txt = it }, placeholder = { Text("مثال: الواجهة الأمامية — لقطة نهارية") })
                    Spacer(Modifier.height(8.dp))
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("الواجهة الأمامية", "مخطط الطابق الأرضي", "مخطط الطابق الأول", "مخطط السطح", "مقطع", "الكهرباء", "الماء والمجاري", "تصميم داخلي").forEach {
                            AssistChip(onClick = { txt = it }, label = { Text(it) })
                        }
                    }
                }
            },
            confirmButton = { TextButton(onClick = { project.captions[path] = txt; editCaption = null; save() }) { Text("حفظ") } },
            dismissButton = { TextButton(onClick = { editCaption = null }) { Text("إلغاء") } })
    }
    if (confirmDelete) AlertDialog(onDismissRequest = { confirmDelete = false },
        title = { Text("حذف المشروع؟") }, text = { Text("ستُحذف صور المشروع من التطبيق. الفيديوهات المحفوظة في المعرض تبقى.") },
        confirmButton = { TextButton(onClick = { ProjectStore.delete(ctx, project.id); confirmDelete = false; back() }) { Text("حذف", color = Color(0xFFB3261E)) } },
        dismissButton = { TextButton(onClick = { confirmDelete = false }) { Text("إلغاء") } })
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun FlowRow(horizontalArrangement: Arrangement.Horizontal, content: @Composable () -> Unit) =
    androidx.compose.foundation.layout.FlowRow(horizontalArrangement = horizontalArrangement) { content() }

@Composable
fun Field(label: String, value: String, modifier: Modifier = Modifier.fillMaxWidth(), num: Boolean = false, onChange: (String) -> Unit) {
    var v by remember { mutableStateOf(value) }
    OutlinedTextField(
        v, { v = it; onChange(it) }, modifier, label = { Text(label, fontSize = 13.sp) }, singleLine = true,
        keyboardOptions = if (num) KeyboardOptions(keyboardType = KeyboardType.Decimal) else KeyboardOptions.Default,
        shape = RoundedCornerShape(12.dp),
    )
}

@Composable
fun OfficeScreen(back: () -> Unit) {
    val ctx = LocalContext.current
    var o by remember { mutableStateOf(Office.load(ctx)) }
    Scaffold(topBar = { TopBar("بيانات المكتب", { o.save(ctx); back() }) }, containerColor = Paper) { pad ->
        Column(Modifier.padding(pad).padding(16.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(Modifier.size(120.dp).clip(CircleShape).background(Color.White).padding(16.dp).align(Alignment.CenterHorizontally)) {
                Image(painterResource(R.drawable.logo), null, Modifier.fillMaxSize())
            }
            Field("اسم المكتب", o.name) { o = o.copy(name = it) }
            Field("الوصف", o.tagline) { o = o.copy(tagline = it) }
            Field("رقم الهاتف 1", o.phone1, num = true) { o = o.copy(phone1 = it) }
            Field("رقم الهاتف 2", o.phone2, num = true) { o = o.copy(phone2 = it) }
            Field("حساب التواصل (انستغرام / فيسبوك)", o.social) { o = o.copy(social = it) }
            Field("المدينة", o.city) { o = o.copy(city = it) }
            Button(onClick = { o.save(ctx); Toast.makeText(ctx, "تم الحفظ", Toast.LENGTH_SHORT).show(); back() }, Modifier.fillMaxWidth().height(54.dp)) { Text("حفظ") }
            Text("إصدار التطبيق ${com.afaq.studio.BuildConfig.VERSION_NAME}", color = androidx.compose.ui.graphics.Color.Gray, modifier = Modifier.fillMaxWidth())
        }
    }
}

fun Context.toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_SHORT).show()
