plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.afaq.studio"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.afaq.studio"
        minSdk = 26
        targetSdk = 35
        // CI passes the run number so every Pages build is a newer version.
        val build = System.getenv("AFAQ_BUILD")?.toIntOrNull() ?: 1
        versionCode = build
        versionName = "1.0.$build"
        buildConfigField("String", "UPDATE_URL", "\"https://engibrahim527.github.io/Afaaq-/update/version.json\"")
    }

    signingConfigs {
        create("release") {
            val ks = System.getenv("AFAQ_KEYSTORE")
            if (ks != null && file(ks).exists()) {
                storeFile = file(ks)
                storePassword = System.getenv("AFAQ_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("AFAQ_KEY_ALIAS")
                keyPassword = System.getenv("AFAQ_KEY_PASSWORD")
            } else {
                // No release key supplied: sign with the debug key so the APK still installs.
                val dbg = signingConfigs.getByName("debug")
                storeFile = dbg.storeFile; storePassword = dbg.storePassword
                keyAlias = dbg.keyAlias; keyPassword = dbg.keyPassword
            }
        }
    }

    buildFeatures { buildConfig = true; compose = true }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    // (buildFeatures declared above)
    androidResources { noCompress += listOf("js", "glb") }
    testOptions {
        unitTests.isIncludeAndroidResources = true
        unitTests.all {
            if (file("/opt/robolectric-jars").exists()) { it.systemProperty("robolectric.offline", "true"); it.systemProperty("robolectric.dependency.dir", "/opt/robolectric-jars") }
            it.maxHeapSize = "3g"
        }
    }
}

dependencies {
    val bom = platform("androidx.compose:compose-bom:2025.02.00")
    implementation(bom)
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-compose:1.10.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("io.coil-kt:coil-compose:2.7.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.1")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.14.1")
}
