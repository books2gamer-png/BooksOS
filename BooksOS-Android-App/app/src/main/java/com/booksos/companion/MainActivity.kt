package com.booksos.companion

import android.annotation.SuppressLint
import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.StatFs
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView

private const val BOOKSOS_WEB_URL = "https://ais-pre-ic5pr5oiqwqbfojkoh2inw-798975515134.us-west2.run.app"
private const val BOOKSOS_PHONE_VMWARE_URL = "$BOOKSOS_WEB_URL/?module=vmware&view=phone"
private const val VMWARE_PREFS_NAME = "booksos_vmware_phone"

data class DeviceTelemetry(
    val model: String,
    val androidVersion: String,
    val primaryAbi: String,
    val ramUsedMb: Long,
    val ramTotalMb: Long,
    val storageFreeGb: Long,
    val batteryPercent: Int,
    val isCharging: Boolean,
)

data class InstalledAppItem(
    val label: String,
    val packageName: String,
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            BooksOSCompanionRoot()
        }
    }
}

@Composable
fun BooksOSCompanionRoot() {
    val context = LocalContext.current
    var activeTab by remember { mutableStateOf("launcher") }
    var webTargetUrl by remember { mutableStateOf(BOOKSOS_WEB_URL) }
    val telemetry = remember { readDeviceTelemetry(context) }
    val installedApps = remember { loadInstalledApps(context) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF070C18))
            .systemBarsPadding()
    ) {
        // Header Bar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF0C1528))
                .padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "BOOKS OS",
                    color = Color(0xFFEEF3FF),
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "${telemetry.model} · Android ${telemetry.androidVersion}",
                    color = Color(0xFF94A3B8),
                    fontSize = 11.sp
                )
            }

            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                TabChip("Apps", activeTab == "launcher") { activeTab = "launcher" }
                TabChip("VMware", activeTab == "vmware") { activeTab = "vmware" }
                TabChip("Desktop", activeTab == "workspace") {
                    webTargetUrl = BOOKSOS_WEB_URL
                    activeTab = "workspace"
                }
            }
        }

        when (activeTab) {
            "launcher" -> LauncherDashboard(
                telemetry = telemetry,
                apps = installedApps,
                onLaunchApp = { pkg ->
                    context.packageManager.getLaunchIntentForPackage(pkg)?.let { intent ->
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        context.startActivity(intent)
                    }
                }
            )
            "vmware" -> VmwarePhoneControllerScreen(
                telemetry = telemetry,
                apps = installedApps,
                onOpenPhoneVmConsole = {
                    webTargetUrl = BOOKSOS_PHONE_VMWARE_URL
                    activeTab = "workspace"
                },
                onLaunchUri = { uriString ->
                    runCatching {
                        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(uriString)).apply {
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        }
                        context.startActivity(intent)
                    }.isSuccess
                },
                onLaunchApp = { pkg ->
                    context.packageManager.getLaunchIntentForPackage(pkg)?.let { intent ->
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        context.startActivity(intent)
                    }
                }
            )
            else -> BooksOSWebWorkspace(url = webTargetUrl)
        }
    }
}

@Composable
private fun TabChip(label: String, selected: Boolean, onClick: () -> Unit) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = if (selected) Color(0xFF2563EB) else Color(0xFF16213B),
        modifier = Modifier.clickable(onClick = onClick)
    ) {
        Text(
            text = label,
            color = Color.White,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(horizontal = 11.dp, vertical = 8.dp)
        )
    }
}

@Composable
private fun VmwarePhoneControllerScreen(
    telemetry: DeviceTelemetry,
    apps: List<InstalledAppItem>,
    onOpenPhoneVmConsole: () -> Unit,
    onLaunchUri: (String) -> Boolean,
    onLaunchApp: (String) -> Unit,
) {
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences(VMWARE_PREFS_NAME, Context.MODE_PRIVATE) }
    var hostIp by remember { mutableStateOf(prefs.getString("hostIp", "192.168.1.100") ?: "192.168.1.100") }
    var vncPort by remember { mutableStateOf(prefs.getString("vncPort", "5900") ?: "5900") }
    var novncPort by remember { mutableStateOf(prefs.getString("novncPort", "6080") ?: "6080") }
    var feedback by remember { mutableStateOf<String?>(null) }

    val vmClientPackages = remember(apps) {
        val known = setOf(
            "com.realvnc.viewer.android",
            "com.iiordanov.freebVNC",
            "com.iiordanov.bVNC",
            "com.termux",
            "com.tailscale.ipn",
            "com.omnissa.horizon.android",
            "com.vmware.view.client.android",
            "com.vectras.vm",
        )
        apps.filter { it.packageName in known || it.label.contains("vnc", ignoreCase = true) || it.label.contains("vmware", ignoreCase = true) }
    }

    val savePrefs = {
        prefs.edit()
            .putString("hostIp", hostIp.trim())
            .putString("vncPort", vncPort.trim())
            .putString("novncPort", novncPort.trim())
            .apply()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF0E172E), RoundedCornerShape(16.dp))
                .border(1.dp, Color(0xFF1D4ED8), RoundedCornerShape(16.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text("Phone VMware Host & VMDK Controller", color = Color(0xFF38BDF8), fontSize = 13.sp, fontWeight = FontWeight.Bold)
            Text(
                text = "CPU ABI: ${telemetry.primaryAbi} · RAM: ${telemetry.ramTotalMb} MB · Free Disk: ${telemetry.storageFreeGb} GB",
                color = Color(0xFFE2E8F0),
                fontSize = 12.sp
            )
            Text(
                text = "Stream desktop VMware Workstation / ESXi via VNC/noVNC/VMRC, or run .vmdk disks locally in Termux.",
                color = Color(0xFF94A3B8),
                fontSize = 11.sp
            )
        }

        Button(
            onClick = onOpenPhoneVmConsole,
            modifier = Modifier.fillMaxWidth().height(48.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2563EB))
        ) {
            Text("Open Phone VMware Touch Console", color = Color.White, fontWeight = FontWeight.SemiBold)
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF0E172E), RoundedCornerShape(16.dp))
                .border(1.dp, Color(0xFF1E293B), RoundedCornerShape(16.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text("VMware Host Connection (LAN / Tailscale)", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            OutlinedTextField(
                value = hostIp,
                onValueChange = { hostIp = it },
                label = { Text("Host IP or Tailscale Hostname", color = Color(0xFF94A3B8), fontSize = 12.sp) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = Color.White,
                    unfocusedTextColor = Color.White,
                    focusedBorderColor = Color(0xFF3B82F6),
                    unfocusedBorderColor = Color(0xFF334155)
                )
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                OutlinedTextField(
                    value = vncPort,
                    onValueChange = { vncPort = it },
                    label = { Text("VNC Port", color = Color(0xFF94A3B8), fontSize = 12.sp) },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        focusedBorderColor = Color(0xFF3B82F6),
                        unfocusedBorderColor = Color(0xFF334155)
                    )
                )
                OutlinedTextField(
                    value = novncPort,
                    onValueChange = { novncPort = it },
                    label = { Text("noVNC Port", color = Color(0xFF94A3B8), fontSize = 12.sp) },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        focusedBorderColor = Color(0xFF3B82F6),
                        unfocusedBorderColor = Color(0xFF334155)
                    )
                )
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                Button(
                    onClick = {
                        savePrefs()
                        val target = "vnc://${hostIp.trim()}:${vncPort.trim()}"
                        feedback = if (onLaunchUri(target)) {
                            "Opened $target"
                        } else {
                            "No VNC app registered for vnc://. Install RealVNC/bVNC or use noVNC below."
                        }
                    },
                    modifier = Modifier.weight(1f).height(44.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF059669))
                ) {
                    Text("Connect VNC", fontSize = 12.sp, color = Color.White)
                }
                Button(
                    onClick = {
                        savePrefs()
                        val target = "http://${hostIp.trim()}:${novncPort.trim()}/vnc.html"
                        feedback = if (onLaunchUri(target)) {
                            "Opened noVNC at $target"
                        } else {
                            "Unable to launch browser for $target"
                        }
                    },
                    modifier = Modifier.weight(1f).height(44.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF1E293B))
                ) {
                    Text("Open noVNC", fontSize = 12.sp, color = Color(0xFF38BDF8))
                }
            }

            Button(
                onClick = {
                    savePrefs()
                    val target = "vmrc://${hostIp.trim()}"
                    feedback = if (onLaunchUri(target)) {
                        "Launched $target"
                    } else {
                        "VMRC client not installed on this phone; use VNC or noVNC instead."
                    }
                },
                modifier = Modifier.fillMaxWidth().height(44.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF16213B))
            ) {
                Text("Launch vmrc:// ESXi / vSphere Deep Link", fontSize = 12.sp, color = Color(0xFF93C5FD))
            }

            if (feedback != null) {
                Text(text = feedback!!, color = Color(0xFF67E8F9), fontSize = 11.sp)
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF0E172E), RoundedCornerShape(16.dp))
                .border(1.dp, Color(0xFF1E293B), RoundedCornerShape(16.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text("Detected Phone VM & Remote Apps", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            if (vmClientPackages.isEmpty()) {
                Text(
                    text = "No VNC, Termux, or VMware remote clients found yet. Install RealVNC, bVNC, Termux, or Tailscale to launch directly from here.",
                    color = Color(0xFF94A3B8),
                    fontSize = 12.sp
                )
            } else {
                vmClientPackages.forEach { app ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color(0xFF070C18), RoundedCornerShape(10.dp))
                            .clickable { onLaunchApp(app.packageName) }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(app.label, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                            Text(app.packageName, color = Color(0xFF64748B), fontSize = 11.sp)
                        }
                        Text("Open", color = Color(0xFF60A5FA), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }
    }
}

@Composable
private fun LauncherDashboard(
    telemetry: DeviceTelemetry,
    apps: List<InstalledAppItem>,
    onLaunchApp: (String) -> Unit
) {
    var search by remember { mutableStateOf("") }
    val filtered = remember(search, apps) {
        if (search.isBlank()) apps
        else apps.filter { it.label.contains(search, ignoreCase = true) }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Real Read-Only Android Device Telemetry Card
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF0E172E), RoundedCornerShape(16.dp))
                .border(1.dp, Color(0xFF1E3A8A), RoundedCornerShape(16.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text("Device Telemetry", color = Color(0xFF38BDF8), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            Text(
                text = "RAM: ${telemetry.ramUsedMb} / ${telemetry.ramTotalMb} MB · Free Storage: ${telemetry.storageFreeGb} GB",
                color = Color(0xFFE2E8F0),
                fontSize = 13.sp
            )
            Text(
                text = "Battery: ${telemetry.batteryPercent}% ${if (telemetry.isCharging) "(Charging)" else "(Discharging)"}",
                color = Color(0xFF94A3B8),
                fontSize = 12.sp
            )
        }

        OutlinedTextField(
            value = search,
            onValueChange = { search = it },
            placeholder = { Text("Search installed Android apps...", color = Color(0xFF64748B), fontSize = 13.sp) },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
            colors = OutlinedTextFieldDefaults.colors(
                focusedTextColor = Color.White,
                unfocusedTextColor = Color.White,
                focusedBorderColor = Color(0xFF3B82F6),
                unfocusedBorderColor = Color(0xFF334155)
            )
        )

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            items(filtered, key = { it.packageName }) { app ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFF0E172E), RoundedCornerShape(12.dp))
                        .clickable { onLaunchApp(app.packageName) }
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(app.label, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Medium)
                        Text(app.packageName, color = Color(0xFF64748B), fontSize = 11.sp)
                    }
                    Text("Open", color = Color(0xFF60A5FA), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun BooksOSWebWorkspace(url: String) {
    val context = LocalContext.current
    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF0E172E))
                .padding(horizontal = 14.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "For Google Account sync, open in Chrome",
                color = Color(0xFF94A3B8),
                fontSize = 11.sp
            )
            Text(
                text = "Open in Chrome",
                color = Color(0xFF38BDF8),
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.clickable {
                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                }
            )
        }
        AndroidView(
            modifier = Modifier.weight(1f).fillMaxWidth(),
            update = { view ->
                if (view.url != url) {
                    view.loadUrl(url)
                }
            },
            factory = { ctx ->
                WebView(ctx).apply {
                    webViewClient = WebViewClient()
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    settings.cacheMode = WebSettings.LOAD_DEFAULT
                    loadUrl(url)
                }
            }
        )
    }
}

private fun readDeviceTelemetry(context: Context): DeviceTelemetry {
    val am = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
    val memInfo = ActivityManager.MemoryInfo()
    am.getMemoryInfo(memInfo)
    val totalMb = memInfo.totalMem / (1024L * 1024L)
    val availMb = memInfo.availMem / (1024L * 1024L)

    val stat = StatFs(Environment.getDataDirectory().path)
    val freeGb = (stat.availableBlocksLong * stat.blockSizeLong) / (1024L * 1024L * 1024L)

    val batteryIntent = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
    val level = batteryIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
    val scale = batteryIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
    val pct = if (level >= 0 && scale > 0) (level * 100) / scale else 0
    val status = batteryIntent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
    val charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL

    return DeviceTelemetry(
        model = "${Build.MANUFACTURER} ${Build.MODEL}".trim(),
        androidVersion = Build.VERSION.RELEASE ?: "15",
        primaryAbi = Build.SUPPORTED_ABIS.firstOrNull() ?: "arm64-v8a",
        ramUsedMb = (totalMb - availMb).coerceAtLeast(0L),
        ramTotalMb = totalMb,
        storageFreeGb = freeGb,
        batteryPercent = pct,
        isCharging = charging
    )
}

private fun loadInstalledApps(context: Context): List<InstalledAppItem> {
    val pm = context.packageManager
    val intent = Intent(Intent.ACTION_MAIN).apply {
        addCategory(Intent.CATEGORY_LAUNCHER)
    }
    return pm.queryIntentActivities(intent, 0)
        .map { info ->
            InstalledAppItem(
                label = info.loadLabel(pm).toString(),
                packageName = info.activityInfo.packageName
            )
        }
        .filter { it.packageName != context.packageName }
        .distinctBy { it.packageName }
        .sortedBy { it.label.lowercase() }
}
