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

const errors = [];

for (const rel of required) {
  const full = path.join(distDir, rel);
  if (!fs.existsSync(full) || fs.statSync(full).size === 0) {
    errors.push(`Missing or empty required file: dist/${rel}`);
  }
}

// Verify preview.jpg starts with JPEG SOI marker (FF D8 FF).
const previewPath = path.join(distDir, "preview.jpg");
if (fs.existsSync(previewPath)) {
  const buf = fs.readFileSync(previewPath);
  if (buf.length < 3 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) {
    errors.push("dist/preview.jpg is not a valid JPEG image (missing SOI header)");
  }
}

// Validate dist/project.json structure and required Wallpaper Engine keys.
const projectPath = path.join(distDir, "project.json");
if (fs.existsSync(projectPath)) {
  try {
    const manifest = JSON.parse(fs.readFileSync(projectPath, "utf8"));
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
const indexPath = path.join(distDir, "index.html");
if (fs.existsSync(indexPath)) {
  const html = fs.readFileSync(indexPath, "utf8");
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
if (fs.existsSync(assetsDir)) {
  for (const file of fs.readdirSync(assetsDir)) {
    const full = path.join(assetsDir, file);
    const content = fs.readFileSync(full, "utf8");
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
}

// Verify favicon.svg allowlist.
const favPath = path.join(distDir, "favicon.svg");
if (fs.existsSync(favPath)) {
  const svg = fs.readFileSync(favPath, "utf8");
  const urls = svg.match(/https?:\/\/[A-Za-z0-9.-]+/g) ?? [];
  for (const u of urls) {
    if (!allowedOrigins.has(u)) {
      errors.push(`dist/favicon.svg references unapproved external origin: ${u}`);
    }
  }
}

// Verify workshop ZIP integrity (header signature, EOCD signature, required entries).
if (!fs.existsSync(workshopZip) || fs.statSync(workshopZip).size === 0) {
  errors.push("Missing or empty dist-workshop/sr-wallpaper-workshop.zip");
} else {
  const zip = fs.readFileSync(workshopZip);
  if (zip.length < 22 || zip.readUInt32LE(0) !== 0x04034b50) {
    errors.push("Workshop ZIP has invalid local file header signature");
  }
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
