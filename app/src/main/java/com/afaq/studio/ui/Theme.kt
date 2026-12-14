package com.afaq.studio.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.sp
import com.afaq.studio.R

val Teal = Color(0xFF0B6E5F)
val TealDark = Color(0xFF0B4F46)
val Lime = Color(0xFF8BD62A)
val Blue = Color(0xFF1F7FA3)
val Ink = Color(0xFF0E2A26)
val Paper = Color(0xFFF3F6F5)

val Tajawal = FontFamily(
    Font(R.font.tajawal_regular, FontWeight.Normal),
    Font(R.font.tajawal_bold, FontWeight.Bold),
    Font(R.font.tajawal_extrabold, FontWeight.ExtraBold),
)

@Composable
fun AfaqTheme(content: @Composable () -> Unit) {
    val base = Typography()
    fun TextStyle.t() = copy(fontFamily = Tajawal)
    val typo = Typography(
        displayLarge = base.displayLarge.t(), displayMedium = base.displayMedium.t(), displaySmall = base.displaySmall.t(),
        headlineLarge = base.headlineLarge.t().copy(fontWeight = FontWeight.ExtraBold),
        headlineMedium = base.headlineMedium.t().copy(fontWeight = FontWeight.ExtraBold),
        headlineSmall = base.headlineSmall.t().copy(fontWeight = FontWeight.Bold),
        titleLarge = base.titleLarge.t().copy(fontWeight = FontWeight.Bold), titleMedium = base.titleMedium.t().copy(fontWeight = FontWeight.Bold),
        titleSmall = base.titleSmall.t(), bodyLarge = base.bodyLarge.t().copy(fontSize = 17.sp), bodyMedium = base.bodyMedium.t(),
        bodySmall = base.bodySmall.t(), labelLarge = base.labelLarge.t().copy(fontWeight = FontWeight.Bold),
        labelMedium = base.labelMedium.t(), labelSmall = base.labelSmall.t(),
    )
    MaterialTheme(
        colorScheme = lightColorScheme(
            primary = Teal, onPrimary = Color.White, secondary = Lime, onSecondary = Ink, tertiary = Blue,
            background = Paper, surface = Color.White, onBackground = Ink, onSurface = Ink,
            primaryContainer = Color(0xFFD5EEE9), onPrimaryContainer = TealDark, secondaryContainer = Color(0xFFE6F6D2),
        ),
        typography = typo,
    ) {
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) { content() }
    }
}
