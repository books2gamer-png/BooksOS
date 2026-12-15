package com.booksos.launcher

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            BooksOSLauncherHome()
        }
    }
}

@Composable
fun BooksOSLauncherHome() {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF070C18))
            .padding(24.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = "BOOKS OS — AOSP Foundation",
            color = Color(0xFFEEF3FF),
            style = MaterialTheme.typography.headlineSmall
        )
        Text(
            text = "Modular Launcher Shell · Cuttlefish Virtual Target",
            color = Color(0xFF60A5FA),
            style = MaterialTheme.typography.bodyMedium
        )
    }
}
