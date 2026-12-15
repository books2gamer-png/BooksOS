import React, { useEffect, useState } from "react";
import { Bluetooth, Gamepad2, Usb, Wifi } from "lucide-react";
import { useBooksOS } from "../../context/BooksOSContext";

export function ConnectivityApp() {
  const { wifiEnabled, setWifiEnabled, bluetoothEnabled, setBluetoothEnabled } = useBooksOS();
  const [online, setOnline] = useState(() => (typeof navigator !== "undefined" ? navigator.onLine : true));
  const [gamepads, setGamepads] = useState<string[]>([]);
  const [usbMessage, setUsbMessage] = useState<string | null>(null);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const refreshGamepads = () => {
      const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
      setGamepads(pads.map((p) => p!.id));
    };
    refreshGamepads();
    window.addEventListener("gamepadconnected", refreshGamepads);
    window.addEventListener("gamepaddisconnected", refreshGamepads);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("gamepadconnected", refreshGamepads);
      window.removeEventListener("gamepaddisconnected", refreshGamepads);
    };
  }, []);

  const requestUsbInspect = async () => {
    const nav = navigator as unknown as { usb?: { requestDevice: (opts: { filters: unknown[] }) => Promise<{ productName?: string }> } };
    if (!nav.usb) {
      setUsbMessage(
        "WebUSB is unavailable in this browser context. Native Linux uses libusb/udev and Android uses UsbManager."
      );
      return;
    }
    try {
      const dev = await nav.usb.requestDevice({ filters: [] });
      setUsbMessage(`Authorized USB device: ${dev.productName || "Generic USB Accessory"}`);
    } catch {
      setUsbMessage("USB selection cancelled or blocked by iframe permissions.");
    }
  };

  return (
    <div className="p-5 md:p-6 space-y-5 max-w-4xl mx-auto">
      <div className="border-b border-slate-400/15 pb-4">
        <h3 className="text-xl font-bold text-white">Connectivity & Peripherals</h3>
        <p className="text-xs text-slate-400 mt-1">
          Live browser hardware detection where permitted, with explicit native Linux/Android API boundaries.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-white">
              <Wifi className="w-4 h-4 text-cyan-400" />
              Network Interface
            </span>
            <button
              type="button"
              onClick={() => setWifiEnabled(!wifiEnabled)}
              className={`px-3 py-1 rounded-lg text-xs font-medium ${
                wifiEnabled ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-400"
              }`}
            >
              {wifiEnabled ? "Enabled" : "Disabled"}
            </button>
          </div>
          <div className="text-xs text-slate-300">
            Browser Network Status: <span className="font-mono text-cyan-300">{online ? "Online" : "Offline"}</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-white">
              <Bluetooth className="w-4 h-4 text-blue-400" />
              Bluetooth Stack
            </span>
            <button
              type="button"
              onClick={() => setBluetoothEnabled(!bluetoothEnabled)}
              className={`px-3 py-1 rounded-lg text-xs font-medium ${
                bluetoothEnabled ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-400"
              }`}
            >
              {bluetoothEnabled ? "Enabled" : "Disabled"}
            </button>
          </div>
          <div className="text-xs text-slate-400">
            Native BlueZ / Android BluetoothAdapter manages HID controllers and audio codecs.
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Gamepad2 className="w-4 h-4 text-violet-400" />
            Connected Gamepads (Live Web API)
          </div>
          {gamepads.length > 0 ? (
            <ul className="text-xs font-mono text-cyan-300 space-y-1">
              {gamepads.map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
          ) : (
            <div className="text-xs text-slate-400">
              No active gamepad detected. Connect a USB-C or Bluetooth controller and press any button.
            </div>
          )}
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/45 space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-white">
              <Usb className="w-4 h-4 text-emerald-400" />
              USB-C & OTG Accessories
            </span>
            <button
              type="button"
              onClick={() => void requestUsbInspect()}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white"
            >
              Probe WebUSB
            </button>
          </div>
          <p className="text-xs text-slate-400">
            {usbMessage ??
              "USB-C DisplayPort Alt Mode and raw OTG block storage require supported phone hardware and native OS permissions."}
          </p>
        </div>
      </div>
    </div>
  );
}
