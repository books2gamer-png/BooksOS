import { DEFAULT_GARUDA_ISO_CONFIG } from "./garudaIsoSpec.ts";
import { sanitizeIsoFilename, sanitizePackageList } from "../lib/validation.ts";
import { buildTarArchive } from "../utils/tarExport.ts";

export interface LinuxWorkstationProfile {
  hostname: string;
  username: string;
  vmMaxMapCount: number;
  vmSwappiness: number;
  inotifyMaxWatches: number;
  zramPercent: number;
  pipewireQuantum: 256 | 512 | 1024;
  enablePodmanDistrobox: boolean;
  enableSshHardened: boolean;
  enableFirewall: boolean;
}

export interface LinuxServiceEntry {
  unit: string;
  category: "Core" | "Gaming & Audio" | "Desktop & Comfort" | "Containers & SSH" | "Hypervisors";
  description: string;
  defaultEnabled: boolean;
}

export const LINUX_SERVICE_CATALOG: LinuxServiceEntry[] = [
  {
    unit: "booksos-engine.service",
    category: "Core",
    description: "BOOKS Engine cgroup CPU slice & thermal floor arbiter",
    defaultEnabled: true,
  },
  {
    unit: "booksos-shell.service",
    category: "Core",
    description: "BOOKS OS Express Gemini proxy & Plasma kiosk session bridge",
    defaultEnabled: true,
  },
  {
    unit: "NetworkManager.service",
    category: "Core",
    description: "Primary Wi-Fi, Ethernet & WireGuard network manager",
    defaultEnabled: true,
  },
  {
    unit: "ufw.service",
    category: "Core",
    description: "Uncomplicated Firewall (default deny incoming, KDE Connect + mDNS allowed)",
    defaultEnabled: true,
  },
  {
    unit: "snapper-timeline.timer",
    category: "Core",
    description: "Automated hourly Btrfs @snapshots timeline checkpoints",
    defaultEnabled: true,
  },
  {
    unit: "grub-btrfsd.service",
    category: "Core",
    description: "Auto-adds Btrfs snapshots as bootable entries in GRUB",
    defaultEnabled: true,
  },
  {
    unit: "gamemoded.service",
    category: "Gaming & Audio",
    description: "Feral GameMode CPU governor, I/O priority & shader optimizations",
    defaultEnabled: true,
  },
  {
    unit: "garuda-play-compute.service",
    category: "Gaming & Audio",
    description: "Idle compute worker yielding immediately on active game/emulator PIDs",
    defaultEnabled: false,
  },
  {
    unit: "pipewire-pulse.service",
    category: "Gaming & Audio",
    description: "Low-latency PipeWire audio graph & PulseAudio compatibility socket",
    defaultEnabled: true,
  },
  {
    unit: "avahi-daemon.service",
    category: "Desktop & Comfort",
    description: "Zero-conf mDNS (.local) discovery for local devices and Phone VMware bridge",
    defaultEnabled: true,
  },
  {
    unit: "bluetooth.service",
    category: "Desktop & Comfort",
    description: "BlueZ wireless stack for controllers, headsets & peripherals",
    defaultEnabled: true,
  },
  {
    unit: "power-profiles-daemon.service",
    category: "Desktop & Comfort",
    description: "KDE taskbar Power Saver / Balanced / Performance profile toggle",
    defaultEnabled: true,
  },
  {
    unit: "ananicy-cpp.service",
    category: "Desktop & Comfort",
    description: "Automatic process niceness scheduler keeping desktop UI smooth under load",
    defaultEnabled: true,
  },
  {
    unit: "cups.service",
    category: "Desktop & Comfort",
    description: "CUPS printer spooler & driverless IPP Everywhere printing",
    defaultEnabled: true,
  },
  {
    unit: "podman.socket",
    category: "Containers & SSH",
    description: "Rootless OCI container socket powering Podman & Distrobox environments",
    defaultEnabled: true,
  },
  {
    unit: "sshd.service",
    category: "Containers & SSH",
    description: "OpenSSH server (opt-in; key-based auth recommended)",
    defaultEnabled: false,
  },
  {
    unit: "vmtoolsd.service",
    category: "Hypervisors",
    description: "VMware Open VM Tools daemon (auto-enabled inside VMware guests)",
    defaultEnabled: false,
  },
  {
    unit: "vboxservice.service",
    category: "Hypervisors",
    description: "VirtualBox Guest Additions daemon (auto-enabled inside VirtualBox)",
    defaultEnabled: false,
  },
  {
    unit: "qemu-guest-agent.service",
    category: "Hypervisors",
    description: "QEMU/KVM guest integration agent (auto-enabled inside KVM guests)",
    defaultEnabled: false,
  },
];

function sanitizeLinuxToken(raw: string | undefined, fallback: string): string {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .replace(/^[_-]+/, "")
    .slice(0, 48);
  return cleaned || fallback;
}

export function normalizeLinuxWorkstationProfile(
  raw: Partial<LinuxWorkstationProfile> = {}
): LinuxWorkstationProfile {
  const vmMaxMapCountRaw = Number(raw.vmMaxMapCount);
  const vmSwappinessRaw = Number(raw.vmSwappiness);
  const inotifyRaw = Number(raw.inotifyMaxWatches);
  const zramRaw = Number(raw.zramPercent);
  const quantum = raw.pipewireQuantum === 256 || raw.pipewireQuantum === 512 || raw.pipewireQuantum === 1024
    ? raw.pipewireQuantum
    : 512;

  return {
    hostname: sanitizeLinuxToken(raw.hostname, "booksos-station"),
    username: sanitizeLinuxToken(raw.username, "booksuser"),
    vmMaxMapCount: Number.isFinite(vmMaxMapCountRaw)
      ? Math.min(2147483642, Math.max(65530, Math.round(vmMaxMapCountRaw)))
      : 2147483642,
    vmSwappiness: Number.isFinite(vmSwappinessRaw)
      ? Math.min(100, Math.max(1, Math.round(vmSwappinessRaw)))
      : 10,
    inotifyMaxWatches: Number.isFinite(inotifyRaw)
      ? Math.min(1048576, Math.max(65536, Math.round(inotifyRaw)))
      : 524288,
    zramPercent: Number.isFinite(zramRaw)
      ? Math.min(100, Math.max(25, Math.round(zramRaw)))
      : 50,
    pipewireQuantum: quantum,
    enablePodmanDistrobox: raw.enablePodmanDistrobox ?? true,
    enableSshHardened: raw.enableSshHardened ?? false,
    enableFirewall: raw.enableFirewall ?? true,
  };
}

export const DEFAULT_LINUX_WORKSTATION_PROFILE: LinuxWorkstationProfile =
  normalizeLinuxWorkstationProfile({});

export function buildLinuxSysctlConf(raw: Partial<LinuxWorkstationProfile> = {}): string {
  const cfg = normalizeLinuxWorkstationProfile(raw);
  return [
    "# /etc/sysctl.d/99-booksos-linux.conf",
    "# Generated by BOOKS OS — Linux Workstation Tuner",
    "",
    "# High map count required by Steam, Proton & modern AAA/emulator titles",
    `vm.max_map_count = ${cfg.vmMaxMapCount}`,
    "",
    "# Prefer RAM before ZRAM compressed swap for low-latency desktop responsiveness",
    `vm.swappiness = ${cfg.vmSwappiness}`,
    "vm.vfs_cache_pressure = 50",
    "",
    "# Increased file-watcher limit for IDEs, Vite, Android Studio & Rust/Go builds",
    `fs.inotify.max_user_watches = ${cfg.inotifyMaxWatches}`,
    "fs.inotify.max_user_instances = 1024",
    "",
    "# Smooth network & container congestion control",
    "net.core.default_qdisc = cake",
    "net.ipv4.tcp_congestion_control = bbr",
    "",
  ].join("\n");
}

export function buildLinuxPackagesInstallScript(packages: string[]): string {
  const { valid } = sanitizePackageList(packages.join(", "));
  const list = valid.length > 0 ? valid : ["fastfetch", "btop", "tmux", "neovim", "podman", "distrobox"];
  return [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    "",
    "# BOOKS OS — Arch / Garuda Package Installer",
    "if [[ \"${EUID:-$(id -u)}\" -ne 0 ]]; then",
    "  echo \"Run with sudo: sudo $0\" >&2",
    "  exit 1",
    "fi",
    "",
    `pacman -Syu --needed --noconfirm ${list.join(" ")}`,
    "echo \"OK: Installed selected BOOKS OS Linux packages.\"",
    "",
  ].join("\n");
}

export function buildFullLinuxWorkstationScript(
  raw: Partial<LinuxWorkstationProfile> = {}
): string {
  const cfg = normalizeLinuxWorkstationProfile(raw);
  return [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    "",
    "# BOOKS OS — Full Garuda / Arch Linux Workstation Setup Script",
    "if [[ \"${EUID:-$(id -u)}\" -ne 0 ]]; then",
    "  echo \"Please run as root: sudo $0\" >&2",
    "  exit 1",
    "fi",
    "",
    `TARGET_USER="\${SUDO_USER:-${cfg.username}}"`,
    `TARGET_HOST="${cfg.hostname}"`,
    "",
    "echo \"==> [1/6] Installing full Linux CLI, container, audio & comfort stack...\"",
    "pacman -Syu --needed --noconfirm \\",
    "  base-devel git tmux neovim btop htop fastfetch curl wget unzip p7zip rsync \\",
    "  podman distrobox wireguard-tools man-db openssh flatpak kdeconnect \\",
    "  avahi nss-mdns zram-generator ananicy-cpp power-profiles-daemon",
    "",
    "echo \"==> [2/6] Writing /etc/sysctl.d/99-booksos-linux.conf...\"",
    "cat <<'EOF' > /etc/sysctl.d/99-booksos-linux.conf",
    buildLinuxSysctlConf(cfg).trimEnd(),
    "EOF",
    "sysctl --system || true",
    "",
    "echo \"==> [3/6] Configuring compressed ZRAM swap...\"",
    "cat <<'EOF' > /etc/systemd/zram-generator.conf",
    "[zram0]",
    `zram-size = ram * ${cfg.zramPercent} / 100`,
    "compression-algorithm = zstd",
    "swap-priority = 100",
    "EOF",
    "",
    "echo \"==> [4/6] Configuring PipeWire low-latency quantum & Flathub...\"",
    "mkdir -p /etc/pipewire/pipewire.conf.d",
    "cat <<'EOF' > /etc/pipewire/pipewire.conf.d/99-booksos-quantum.conf",
    "context.properties = {",
    `  default.clock.rate = 48000`,
    `  default.clock.quantum = ${cfg.pipewireQuantum}`,
    "}",
    "EOF",
    "flatpak remote-add --if-not-exists --system flathub https://dl.flathub.org/repo/flathub.flatpakrepo || true",
    "",
    cfg.enablePodmanDistrobox
      ? [
          "echo \"==> [5/6] Configuring rootless Podman & Distrobox subuid/subgid...\"",
          "if id \"$TARGET_USER\" >/dev/null 2>&1; then",
          "  grep -q \"^${TARGET_USER}:\" /etc/subuid || usermod --add-subuids 100000-165535 \"$TARGET_USER\" || true",
          "  grep -q \"^${TARGET_USER}:\" /etc/subgid || usermod --add-subgids 100000-165535 \"$TARGET_USER\" || true",
          "fi",
          "systemctl enable --now podman.socket || true",
        ].join("\n")
      : "echo \"==> [5/6] Skipping Podman rootless subuid setup (disabled in profile).\"",
    "",
    "echo \"==> [6/6] Applying firewall, mDNS & SSH posture...\"",
    "systemctl enable --now avahi-daemon.service power-profiles-daemon.service ananicy-cpp.service || true",
    cfg.enableFirewall
      ? [
          "if command -v ufw >/dev/null 2>&1; then",
          "  ufw default deny incoming || true",
          "  ufw default allow outgoing || true",
          "  ufw allow 1714:1764/tcp comment 'KDE Connect' || true",
          "  ufw allow 1714:1764/udp comment 'KDE Connect' || true",
          "  ufw allow 5353/udp comment 'Avahi mDNS' || true",
          cfg.enableSshHardened ? "  ufw limit ssh comment 'Rate-limited SSH' || true" : "",
          "  ufw --force enable || true",
          "fi",
        ]
          .filter(Boolean)
          .join("\n")
      : "echo \"Firewall step skipped.\"",
    cfg.enableSshHardened
      ? "systemctl enable --now sshd.service || true"
      : "echo \"SSH daemon left disabled (enable manually with: sudo systemctl enable --now sshd).\"",
    "",
    "hostnamectl set-hostname \"$TARGET_HOST\" 2>/dev/null || true",
    "echo \"OK: BOOKS OS Full Linux Workstation configured cleanly.\"",
    "",
  ].join("\n");
}

export function buildBooksOsTtyBridgeScript(): string {
  return [
    "#!/usr/bin/env node",
    "// BOOKS OS — Local Host PTY/Shell WebSocket Bridge (Zero External Dependencies)",
    "// Binds strictly to 127.0.0.1:7681 with a random per-session Bearer token verified via timingSafeEqual.",
    'import http from "node:http";',
    'import crypto from "node:crypto";',
    'import { spawn } from "node:child_process";',
    "",
    'const HOST = "127.0.0.1";',
    'const PORT = Number(process.env.BOOKSOS_TTY_PORT || 7681);',
    'const TOKEN = process.env.BOOKSOS_TTY_TOKEN || crypto.randomBytes(24).toString("hex");',
    'const SHELL_BIN = process.env.SHELL || "/bin/bash";',
    "",
    "function safeEqual(a, b) {",
    '  const ba = Buffer.from(String(a || ""), "utf8");',
    '  const bb = Buffer.from(String(b || ""), "utf8");',
    "  if (ba.length !== bb.length) return false;",
    "  return crypto.timingSafeEqual(ba, bb);",
    "}",
    "",
    "function encodeWsText(text) {",
    '  const payload = Buffer.from(text, "utf8");',
    "  const len = payload.length;",
    "  if (len < 126) {",
    "    return Buffer.concat([Buffer.from([0x81, len]), payload]);",
    "  } else if (len < 65536) {",
    "    const hdr = Buffer.alloc(4);",
    "    hdr[0] = 0x81;",
    "    hdr[1] = 126;",
    "    hdr.writeUInt16BE(len, 2);",
    "    return Buffer.concat([hdr, payload]);",
    "  }",
    "  const hdr = Buffer.alloc(10);",
    "  hdr[0] = 0x81;",
    "  hdr[1] = 127;",
    "  hdr.writeBigUInt64BE(BigInt(len), 2);",
    "  return Buffer.concat([hdr, payload]);",
    "}",
    "",
    "function decodeWsFrames(buffer, onText, onClose) {",
    "  let offset = 0;",
    "  while (offset + 2 <= buffer.length) {",
    "    const b0 = buffer[offset];",
    "    const b1 = buffer[offset + 1];",
    "    const opcode = b0 & 0x0f;",
    "    const masked = (b1 & 0x80) !== 0;",
    "    let payloadLen = b1 & 0x7f;",
    "    let cursor = offset + 2;",
    "    if (payloadLen === 126) {",
    "      if (cursor + 2 > buffer.length) break;",
    "      payloadLen = buffer.readUInt16BE(cursor);",
    "      cursor += 2;",
    "    } else if (payloadLen === 127) {",
    "      if (cursor + 8 > buffer.length) break;",
    "      payloadLen = Number(buffer.readBigUInt64BE(cursor));",
    "      cursor += 8;",
    "    }",
    "    const maskLen = masked ? 4 : 0;",
    "    if (cursor + maskLen + payloadLen > buffer.length) break;",
    "    const payload = Buffer.alloc(payloadLen);",
    "    if (masked) {",
    "      const mask = buffer.subarray(cursor, cursor + 4);",
    "      const raw = buffer.subarray(cursor + 4, cursor + 4 + payloadLen);",
    "      for (let i = 0; i < payloadLen; i++) payload[i] = raw[i] ^ mask[i % 4];",
    "    } else {",
    "      buffer.copy(payload, 0, cursor, cursor + payloadLen);",
    "    }",
    "    offset = cursor + maskLen + payloadLen;",
    "    if (opcode === 0x8) {",
    "      onClose();",
    "    } else if (opcode === 0x1 || opcode === 0x2) {",
    '      onText(payload.toString("utf8"));',
    "    }",
    "  }",
    "  return buffer.subarray(offset);",
    "}",
    "",
    "const server = http.createServer((req, res) => {",
    '  res.writeHead(200, { "Content-Type": "application/json" });',
    '  res.end(JSON.stringify({ ok: true, service: "booksos-tty-bridge", port: PORT }));',
    "});",
    "",
    'server.on("upgrade", (req, socket) => {',
    '  const url = new URL(req.url || "/", `http://${HOST}:${PORT}`);',
    '  const suppliedToken = url.searchParams.get("token") || "";',
    '  const key = req.headers["sec-websocket-key"];',
    '  if (!key || !safeEqual(suppliedToken, TOKEN)) {',
    '    socket.write("HTTP/1.1 401 Unauthorized\\r\\n\\r\\n");',
    "    socket.destroy();",
    "    return;",
    "  }",
    "  const accept = crypto",
    '    .createHash("sha1")',
    '    .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)',
    '    .digest("base64");',
    "  socket.write(",
    "    [",
    '      "HTTP/1.1 101 Switching Protocols",',
    '      "Upgrade: websocket",',
    '      "Connection: Upgrade",',
    '      `Sec-WebSocket-Accept: ${accept}`,',
    '      "\\r\\n",',
    '    ].join("\\r\\n")',
    "  );",
    "",
    '  const child = spawn(SHELL_BIN, ["-i"], {',
    "    env: { ...process.env, TERM: 'xterm-256color' },",
    '    stdio: ["pipe", "pipe", "pipe"],',
    "  });",
    "",
    "  let remainder = Buffer.alloc(0);",
    "  const send = (str) => {",
    "    if (!socket.destroyed) socket.write(encodeWsText(str));",
    "  };",
    '  send(`Connected to host shell (${SHELL_BIN}) on ${HOST}:${PORT}\\r\\n`);',
    '  child.stdout.on("data", (d) => send(d.toString("utf8")));',
    '  child.stderr.on("data", (d) => send(d.toString("utf8")));',
    '  child.on("exit", (code) => {',
    '    send(`\\r\\n[Process exited with code ${code ?? 0}]\\r\\n`);',
    "    socket.destroy();",
    "  });",
    '  socket.on("data", (chunk) => {',
    "    remainder = decodeWsFrames(",
    "      Buffer.concat([remainder, chunk]),",
    "      (text) => {",
    "        try {",
    "          const msg = JSON.parse(text);",
    '          if (msg && msg.type === "cmd" && typeof msg.data === "string") {',
    '            child.stdin.write(msg.data.endsWith("\\n") ? msg.data : `${msg.data}\\n`);',
    "            return;",
    "          }",
    "        } catch {}",
    "        child.stdin.write(text);",
    "      },",
    "      () => {",
    "        child.kill();",
    "        socket.destroy();",
    "      }",
    "    );",
    "  });",
    '  socket.on("close", () => child.kill());',
    "});",
    "",
    "server.listen(PORT, HOST, () => {",
    '  console.log(`BOOKS OS Local PTY Bridge listening on ws://${HOST}:${PORT}/?token=${TOKEN}`);',
    "});",
    "",
  ].join("\n");
}

export function buildLinuxWorkstationKitTar(
  opts: Partial<LinuxWorkstationProfile> & { isoName?: string } = {}
): Uint8Array {
  const cfg = normalizeLinuxWorkstationProfile(opts);
  const safeIso = sanitizeIsoFilename(opts.isoName || DEFAULT_GARUDA_ISO_CONFIG.isoName);

  const readme = [
    "BOOKS OS — Full Linux Workstation Kit",
    "======================================",
    "",
    `Hostname: ${cfg.hostname} | User: ${cfg.username} | Target ISO: ${safeIso}`,
    "",
    "Included Files:",
    "1. setup-full-linux-workstation.sh — One-command Garuda/Arch workstation tuner",
    "2. 99-booksos-linux.conf            — Gaming/Dev sysctl kernel parameters",
    "3. install-linux-packages.sh        — CLI, container & comfort package installer",
    "4. booksos-btrfs-fstab.example      — Reference Btrfs subvolume mount layout",
    "5. booksos-tty-bridge.mjs           — Localhost WebSocket-to-Bash bridge for Konsole Live PTY",
    "",
    "Run on Garuda or Arch Linux:",
    "  chmod +x ./setup-full-linux-workstation.sh ./install-linux-packages.sh ./booksos-tty-bridge.mjs",
    "  sudo ./setup-full-linux-workstation.sh",
    "",
    "Optional Live Host Shell inside BOOKS OS Konsole:",
    "  node ./booksos-tty-bridge.mjs",
    "",
  ].join("\n");

  const fstabExample = [
    "# Reference Btrfs subvolume layout for BOOKS OS Garuda Edition",
    "# Replace UUID=xxxx with `blkid` output of your root Btrfs partition.",
    "UUID=00000000-0000-0000-0000-000000000000  /           btrfs  subvol=/@,defaults,noatime,compress=zstd:1,space_cache=v2  0 0",
    "UUID=00000000-0000-0000-0000-000000000000  /home       btrfs  subvol=/@home,defaults,noatime,compress=zstd:1,space_cache=v2  0 0",
    "UUID=00000000-0000-0000-0000-000000000000  /.snapshots btrfs  subvol=/@snapshots,defaults,noatime,compress=zstd:1,space_cache=v2  0 0",
    "UUID=00000000-0000-0000-0000-000000000000  /var/cache  btrfs  subvol=/@var_cache,defaults,noatime,compress=zstd:1,space_cache=v2  0 0",
    "",
  ].join("\n");

  return buildTarArchive([
    {
      name: "setup-full-linux-workstation.sh",
      content: buildFullLinuxWorkstationScript(cfg),
      executable: true,
    },
    {
      name: "99-booksos-linux.conf",
      content: buildLinuxSysctlConf(cfg),
    },
    {
      name: "install-linux-packages.sh",
      content: buildLinuxPackagesInstallScript([
        "base-devel",
        "podman",
        "distrobox",
        "tmux",
        "neovim",
        "btop",
        "fastfetch",
        "openssh",
        "wireguard-tools",
        "flatpak",
        "kdeconnect",
      ]),
      executable: true,
    },
    {
      name: "booksos-btrfs-fstab.example",
      content: fstabExample,
    },
    {
      name: "booksos-tty-bridge.mjs",
      content: buildBooksOsTtyBridgeScript(),
      executable: true,
    },
    {
      name: "README_LINUX_WORKSTATION.txt",
      content: readme,
    },
  ]);
}
