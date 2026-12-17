import { sanitizeTarEntryName } from "../lib/validation.ts";

export interface TarEntry {
  name: string;
  content: string;
  executable?: boolean;
}

function writeAscii(buf: Uint8Array, offset: number, str: string, maxLen: number) {
  const bytes = new TextEncoder().encode(str);
  const len = Math.min(bytes.length, maxLen);
  for (let i = 0; i < len; i++) {
    buf[offset + i] = bytes[i];
  }
}

function writeOctal(buf: Uint8Array, offset: number, value: number, width: number) {
  const oct = Math.max(0, Math.floor(value)).toString(8).padStart(width - 1, "0");
  writeAscii(buf, offset, oct, width - 1);
  buf[offset + width - 1] = 0;
}

export function buildTarArchive(entries: TarEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const blocks: Uint8Array[] = [];
  const nowSec = Math.floor(Date.now() / 1000);

  for (const entry of entries) {
    const safeName = sanitizeTarEntryName(entry.name);
    const data = encoder.encode(entry.content);
    const header = new Uint8Array(512);

    writeAscii(header, 0, safeName, 99);
    writeAscii(header, 100, entry.executable ? "0000755\0" : "0000644\0", 8);
    writeAscii(header, 108, "0000000\0", 8);
    writeAscii(header, 116, "0000000\0", 8);
    writeOctal(header, 124, data.length, 12);
    writeOctal(header, 136, nowSec, 12);
    for (let i = 148; i < 156; i++) {
      header[i] = 0x20;
    }
    header[156] = 0x30; // '0' regular file
    writeAscii(header, 257, "ustar\0", 6);
    writeAscii(header, 263, "00", 2);

    let checksum = 0;
    for (let i = 0; i < 512; i++) {
      checksum += header[i];
    }
    const chkStr = checksum.toString(8).padStart(6, "0");
    writeAscii(header, 148, chkStr, 6);
    header[154] = 0;
    header[155] = 0x20;

    blocks.push(header);

    const paddedLen = Math.ceil(data.length / 512) * 512;
    if (paddedLen > 0) {
      const dataBlock = new Uint8Array(paddedLen);
      dataBlock.set(data, 0);
      blocks.push(dataBlock);
    }
  }

  // End-of-archive two 512-byte zero blocks
  blocks.push(new Uint8Array(1024));

  const totalSize = blocks.reduce((acc, b) => acc + b.length, 0);
  const out = new Uint8Array(totalSize);
  let cursor = 0;
  for (const b of blocks) {
    out.set(b, cursor);
    cursor += b.length;
  }
  return out;
}
