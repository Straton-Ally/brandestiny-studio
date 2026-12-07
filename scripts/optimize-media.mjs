#!/usr/bin/env node
/**
 * One-off / repeatable media optimiser (requires ffmpeg + ffprobe on PATH).
 *
 *   node scripts/optimize-media.mjs            # optimise everything
 *   node scripts/optimize-media.mjs --dry-run  # report only
 *
 * Videos (.mp4): re-encoded in place with H.264, audio stripped (-an),
 *   longest side capped, +faststart. Only replaced when the result is smaller.
 * Images (.png/.jpg/.jpeg) under "src/case studies": converted to .webp
 *   (longest side capped) and the original removed. Code imports these via
 *   import.meta.glob, which includes .webp.
 * Brand logos/badges: written as small .webp files next to the originals.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dryRun = process.argv.includes("--dry-run");

const kb = (bytes) => `${(bytes / 1024).toFixed(0)} KiB`;

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });

const ffmpeg = (args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });

const longestSide = (max) =>
  `scale=w='if(gte(iw,ih),min(${max},iw),-2)':h='if(gte(iw,ih),-2,min(${max},ih))'`;

let before = 0;
let after = 0;

const encodeVideo = (file, { max = 960, crf = 28 } = {}) => {
  const tmp = `${file}.tmp.mp4`;
  const original = fs.statSync(file).size;
  before += original;
  if (dryRun) {
    after += original;
    return;
  }
  ffmpeg([
    "-i", file,
    "-map", "0:v:0",
    "-an",
    "-vf", `${longestSide(max)},fps=30`,
    "-c:v", "libx264",
    "-preset", "slow",
    "-crf", String(crf),
    "-profile:v", "high",
    "-pix_fmt", "yuv420p",
    "-movflags", "+faststart",
    tmp,
  ]);
  const optimised = fs.statSync(tmp).size;
  if (optimised < original) {
    fs.renameSync(tmp, file);
    after += optimised;
    console.log(`[video] ${path.relative(root, file)}: ${kb(original)} -> ${kb(optimised)}`);
  } else {
    fs.rmSync(tmp);
    after += original;
    console.log(`[video] ${path.relative(root, file)}: kept (${kb(original)})`);
  }
};

const toWebp = (file, out, { max = 1280, quality = 78, square } = {}) => {
  const original = fs.statSync(file).size;
  before += original;
  if (dryRun) {
    after += original;
    return;
  }
  const filter = square ? `scale=${square}:${square}:flags=lanczos` : `${longestSide(max)}:flags=lanczos`;
  ffmpeg(["-i", file, "-vf", filter, "-c:v", "libwebp", "-quality", String(quality), "-frames:v", "1", out]);
  const optimised = fs.statSync(out).size;
  after += optimised;
  console.log(`[image] ${path.relative(root, file)} -> ${path.relative(root, out)}: ${kb(original)} -> ${kb(optimised)}`);
};

// 1. Hero + background videos served from /public
const heroVideo = path.join(root, "public", "Brandestiny.mp4");
if (fs.existsSync(heroVideo)) encodeVideo(heroVideo, { max: 1280, crf: 30 });
const storyVideo = path.join(root, "public", "0318.mp4");
if (fs.existsSync(storyVideo)) encodeVideo(storyVideo, { max: 960, crf: 32 });

// 2. Service videos and case-study videos (rendered in cards / panels)
for (const file of [...walk(path.join(root, "src", "assets")), ...walk(path.join(root, "src", "case studies"))]) {
  if (file.toLowerCase().endsWith(".mp4")) encodeVideo(file, { max: 960, crf: 28 });
}

// 3. Case-study images -> WebP (originals removed)
for (const file of walk(path.join(root, "src", "case studies"))) {
  if (!/\.(png|jpe?g)$/i.test(file)) continue;
  const out = file.replace(/\.(png|jpe?g)$/i, ".webp");
  toWebp(file, out, { max: 1280 });
  if (!dryRun) fs.rmSync(file);
}

// 4. Brand marks and badges -> small WebP siblings
const brandJobs = [
  ["src/assets/brandestiny-footer-logo.png", "src/assets/brandestiny-footer-logo.webp", { square: 256, quality: 85 }],
  ["src/assets/brandestiny.png", "src/assets/brandestiny.webp", { square: 320, quality: 85 }],
  ["src/assets/badges/eed43d03-5964-4024-956a-e4d48930ca49.png", "src/assets/badges/bark-top-ranked.webp", { square: 256, quality: 85 }],
];
for (const [src, out, options] of brandJobs) {
  const full = path.join(root, src);
  if (fs.existsSync(full)) toWebp(full, path.join(root, out), options);
}

console.log(`\nTotal: ${kb(before)} -> ${kb(after)}${dryRun ? " (dry run)" : ""}`);
