package com.afaq.studio

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.remember
import com.afaq.studio.ui.AfaqTheme
import com.afaq.studio.ui.HomeScreen
import com.afaq.studio.ui.OfficeScreen
import com.afaq.studio.ui.ProjectScreen
import com.afaq.studio.ui.ProjectsScreen
import com.afaq.studio.ui.Route
import com.afaq.studio.ui.VideoStudioScreen
import com.afaq.studio.update.UpdateDialog

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Android 8-9 need the storage permission to save videos and pictures to the gallery.
        if (android.os.Build.VERSION.SDK_INT < 29 &&
            checkSelfPermission(android.Manifest.permission.WRITE_EXTERNAL_STORAGE) != android.content.pm.PackageManager.PERMISSION_GRANTED
        ) requestPermissions(arrayOf(android.Manifest.permission.WRITE_EXTERNAL_STORAGE), 1)
        setContent {
            AfaqTheme {
                val stack = remember { mutableStateListOf<Route>(Route.Home) }
                val nav: (Route) -> Unit = { stack.add(it) }
                val back: () -> Unit = { if (stack.size > 1) stack.removeAt(stack.lastIndex) else finish() }
                BackHandler(enabled = stack.size > 1) { back() }
                val top by remember { androidx.compose.runtime.derivedStateOf { stack.last() } }
                when (val r = top) {
                    Route.Home -> HomeScreen(nav)
                    Route.Projects -> ProjectsScreen(nav, back)
                    is Route.ProjectEdit -> ProjectScreen(r.id, nav, back)
                    is Route.Video -> VideoStudioScreen(r.id, nav, back)
                    Route.Office -> OfficeScreen(back)
                }
                UpdateDialog()
            }
        }
    }
}
