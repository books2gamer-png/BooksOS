#!/usr/bin/env bash
set -euo pipefail

# BOOKS OS — VirtualBox UEFI VM Provisioner
# Creates and boots a VirtualBox VM with EFI, VMSVGA 3D acceleration, USB 3.0, and the Garuda ISO.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VM_NAME="${VM_NAME:-BooksOS-Garuda-VM}"
ISO_PATH="${1:-$SCRIPT_DIR/../out/booksos-garuda-gaming-1.0-x86_64.iso}"
DISK_PATH="${DISK_PATH:-$HOME/VirtualBox VMs/$VM_NAME/$VM_NAME.vdi}"

if ! command -v VBoxManage >/dev/null 2>&1; then
  echo "ERROR: VBoxManage not found. Install VirtualBox first." >&2
  exit 1
fi

if [[ ! -f "$ISO_PATH" ]]; then
  echo "ERROR: ISO not found at $ISO_PATH" >&2
  echo "Build the ISO first with: sudo ./BooksOS-Linux-ISO/build_iso.sh" >&2
  exit 1
fi

mkdir -p "$(dirname "$DISK_PATH")"

if ! VBoxManage showvminfo "$VM_NAME" >/dev/null 2>&1; then
  VBoxManage createvm --name "$VM_NAME" --ostype ArchLinux_64 --register
  VBoxManage modifyvm "$VM_NAME" \
    --firmware efi \
    --cpus 4 \
    --memory 8192 \
    --vram 128 \
    --graphicscontroller vmsvga \
    --accelerate3d on \
    --clipboard-mode bidirectional \
    --draganddrop bidirectional \
    --audio-driver pulse \
    --audio-out on \
    --usbehci on \
    --usbxhci on \
    --nic1 nat \
    --boot1 dvd \
    --boot2 disk

  VBoxManage createmedium disk --filename "$DISK_PATH" --size 65536 --format VDI
  VBoxManage storagectl "$VM_NAME" --name "SATA" --add sata --controller IntelAhci
  VBoxManage storageattach "$VM_NAME" --storagectl "SATA" --port 0 --device 0 --type hdd --medium "$DISK_PATH"
  VBoxManage storageattach "$VM_NAME" --storagectl "SATA" --port 1 --device 0 --type dvddrive --medium "$ISO_PATH"
else
  VBoxManage storageattach "$VM_NAME" --storagectl "SATA" --port 1 --device 0 --type dvddrive --medium "$ISO_PATH"
fi

echo "OK: Starting VirtualBox VM '$VM_NAME' with $ISO_PATH..."
VBoxManage startvm "$VM_NAME"
