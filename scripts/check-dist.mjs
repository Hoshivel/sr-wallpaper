// Static audit verifying Wallpaper Engine manifest, relative paths, zero forbidden calls, and workshop ZIP integrity.
import fs from "node:fs";
import path from "node:path";

const distDir = path.resolve("dist");
const workshopZip = path.resolve("dist-workshop/sr-wallpaper-workshop.zip");
const required = ["index.html", "project.json", "preview.jpg", "favicon.svg"];
const allowedOrigins = new Set([
  "https://demo.sr.hoshivel.com",
  "https://sr.hoshivel.com",
  "https://github.com",
  "http://www.w3.org",
  "https://www.w3.org",
]);

function readFileOrNull(filePath) {
  try {
    return fs.readFileSync(filePath);
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "EISDIR")) {
      return null;
    }
    throw err;
  }
}

function readDirOrEmpty(dirPath) {
  try {
    return fs.readdirSync(dirPath);
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "ENOTDIR")) {
      return [];
    }
    throw err;
  }
}

const errors = [];
const requiredBuffers = new Map();

for (const rel of required) {
  const buf = readFileOrNull(path.join(distDir, rel));
  if (!buf || buf.length === 0) {
    errors.push(`Missing or empty required file: dist/${rel}`);
  } else {
    requiredBuffers.set(rel, buf);
  }
}

// Verify preview.jpg starts with JPEG SOI marker (FF D8 FF).
const previewBuf = requiredBuffers.get("preview.jpg");
if (previewBuf && (previewBuf.length < 3 || previewBuf[0] !== 0xff || previewBuf[1] !== 0xd8 || previewBuf[2] !== 0xff)) {
  errors.push("dist/preview.jpg is not a valid JPEG image (missing SOI header)");
}

// Validate dist/project.json structure and required Wallpaper Engine keys.
const projectBuf = requiredBuffers.get("project.json");
if (projectBuf) {
  try {
    const manifest = JSON.parse(projectBuf.toString("utf8"));
    if (manifest.type !== "web") errors.push(`project.json type must be "web", got "${manifest.type}"`);
    if (manifest.file !== "index.html") errors.push(`project.json file must be "index.html"`);
    if (manifest.preview !== "preview.jpg") errors.push(`project.json preview must be "preview.jpg"`);
    if (!manifest.title || typeof manifest.title !== "string") {
      errors.push("project.json is missing title");
    }
    const props = manifest?.general?.properties;
    const expectedProps = [
      "locale",
      "mode",
      "theme",
      "fpsLimit",
      "idleThrottle",
      "showClock",
      "showHud",
      "particles",
      "sound",
      "schemecolor",
    ];
    for (const k of expectedProps) {
      if (!props || !(k in props)) {
        errors.push(`project.json general.properties missing key: ${k}`);
      }
    }
  } catch (err) {
    errors.push(`Invalid dist/project.json: ${err.message}`);
  }
}

// Verify every src / href in dist/index.html is strictly relative (no leading / or external scheme).
const indexBuf = requiredBuffers.get("index.html");
if (indexBuf) {
  const html = indexBuf.toString("utf8");
  const attrRegex = /\b(?:src|href)\s*=\s*["']([^"']+)["']/gi;
  for (const match of html.matchAll(attrRegex)) {
    const val = match[1];
    if (val.startsWith("/") || val.startsWith("//") || /^[a-z]+:/i.test(val)) {
      errors.push(`dist/index.html contains non-relative src/href: ${val}`);
    }
  }
  const urls = html.match(/https?:\/\/[A-Za-z0-9.-]+/g) ?? [];
  for (const u of urls) {
    if (!allowedOrigins.has(u)) {
      errors.push(`dist/index.html contains unapproved external URL: ${u}`);
    }
  }
}

// Check built JS/CSS bundles for forbidden network calls or unapproved external URLs.
const assetsDir = path.join(distDir, "assets");
for (const file of readDirOrEmpty(assetsDir)) {
  const buf = readFileOrNull(path.join(assetsDir, file));
  if (!buf) continue;
  const content = buf.toString("utf8");
  if (file.endsWith(".css")) {
    if (/\burl\(\s*['"]?(?:https?:)?\/\//i.test(content) || /wss?:\/\//i.test(content)) {
      errors.push(`dist/assets/${file} contains forbidden external or protocol-relative url()`);
    }
    const urls = content.match(/https?:\/\/[A-Za-z0-9.-]+/g) ?? [];
    for (const u of urls) {
      if (!allowedOrigins.has(u)) {
        errors.push(`dist/assets/${file} references unapproved external origin: ${u}`);
      }
    }
    continue;
  }
  if (!file.endsWith(".js")) continue;
  if (
    /\bfetch\s*\(/.test(content) ||
    /\bWebSocket\s*\(/.test(content) ||
    /\bEventSource\s*\(/.test(content) ||
    /\bXMLHttpRequest\b/.test(content) ||
    /\bsendBeacon\s*\(/.test(content) ||
    /wss?:\/\//i.test(content)
  ) {
    errors.push(`dist/assets/${file} contains forbidden network API call`);
  }
  const urls = content.match(/https?:\/\/[A-Za-z0-9.-]+/g) ?? [];
  for (const u of urls) {
    if (!allowedOrigins.has(u)) {
      errors.push(`dist/assets/${file} references unapproved external origin: ${u}`);
    }
  }
}

// Verify favicon.svg allowlist.
const favBuf = requiredBuffers.get("favicon.svg");
if (favBuf) {
  const svg = favBuf.toString("utf8");
  const urls = svg.match(/https?:\/\/[A-Za-z0-9.-]+/g) ?? [];
  for (const u of urls) {
    if (!allowedOrigins.has(u)) {
      errors.push(`dist/favicon.svg references unapproved external origin: ${u}`);
    }
  }
}

// Verify workshop ZIP integrity (header signature, EOCD signature, required entries).
const zip = readFileOrNull(workshopZip);
if (!zip || zip.length === 0) {
  errors.push("Missing or empty dist-workshop/sr-wallpaper-workshop.zip");
} else if (zip.length < 22 || zip.readUInt32LE(0) !== 0x04034b50) {
  errors.push("Workshop ZIP has invalid local file header signature");
} else {
  const eocdOffset = zip.length - 22;
  if (zip.readUInt32LE(eocdOffset) !== 0x06054b50) {
    errors.push("Workshop ZIP has invalid EOCD signature");
  } else {
    const entryCount = zip.readUInt16LE(eocdOffset + 10);
    const cdOffset = zip.readUInt32LE(eocdOffset + 16);
    const names = new Set();
    let ptr = cdOffset;
    for (let i = 0; i < entryCount && ptr + 46 <= eocdOffset; i++) {
      if (zip.readUInt32LE(ptr) !== 0x02014b50) {
        errors.push(`Workshop ZIP central directory entry ${i} signature mismatch`);
        break;
      }
      const nameLen = zip.readUInt16LE(ptr + 28);
      const extraLen = zip.readUInt16LE(ptr + 30);
      const commentLen = zip.readUInt16LE(ptr + 32);
      names.add(zip.subarray(ptr + 46, ptr + 46 + nameLen).toString("utf8"));
      ptr += 46 + nameLen + extraLen + commentLen;
    }
    for (const rel of required) {
      if (!names.has(rel)) {
        errors.push(`Workshop ZIP is missing required entry: ${rel}`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error("dist audit failed:");
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  "dist audit passed: relative paths, valid project.json, zero forbidden calls, and workshop ZIP verified.",
);
