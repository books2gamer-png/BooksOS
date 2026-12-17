import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { buildBooksOsCompleteManual, computeManualSyncDigest } from "../src/utils/manualExport.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const outPath = path.resolve(__dirname, "..", "BOOKSOS_COMPLETE_MANUAL.md");

const digest = computeManualSyncDigest();
const manual = buildBooksOsCompleteManual({
  revisionDigest: digest,
});

fs.writeFileSync(outPath, manual, "utf8");
console.log(`Synced BOOKSOS_COMPLETE_MANUAL.md (${digest}, ${manual.length} bytes)`);
