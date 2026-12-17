#!/usr/bin/env bash
# archiso profile definition for BOOKS OS — Garuda Linux Gaming Edition

iso_name="booksos-garuda-gaming"
iso_label="BOOKSOS_GARUDA_1_0"
iso_publisher="BOOKS OS Project"
iso_application="BOOKS OS Linux Gaming Edition Live/Install ISO"
iso_version="1.0"
install_dir="booksos"
buildmodes=('iso')
bootmodes=(
  'bios.syslinux.mbr'
  'bios.syslinux.eltorito'
  'uefi-ia32.grub.esp'
  'uefi-x64.grub.esp'
  'uefi-ia32.grub.cd'
  'uefi-x64.grub.cd'
)
arch="x86_64"
pacman_conf="pacman.conf"
airootfs_image_type="squashfs"
airootfs_image_tool_options=('-comp' 'zstd' '-Xcompression-level' '19' '-b' '1M')
file_permissions=(
  ["/etc/shadow"]="0:0:400"
  ["/usr/local/bin/booksos-rewire.sh"]="0:0:755"
)
