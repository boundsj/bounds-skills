#!/usr/bin/env node
// Import reviewed shots into a fresh copy of the template. Never copy manifest notes or paths.
import { execFileSync } from "node:child_process";
import { constants, copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [source, project, flag, ids, ...extra] = process.argv.slice(2);
if (!source || !project || extra.length || (flag !== undefined && (flag !== "--skip" || !ids))) {
  throw new Error("usage: import-footage.mjs <capture-dir> <project-dir> [--skip ID,ID]");
}
const skip = new Set(ids?.split(","));
const { files } = JSON.parse(readFileSync(path.join(source, "manifest.json"), "utf8"));
if (!Array.isArray(files) || !files.length) throw new Error("No shots in manifest");
for (const file of files) {
  if (typeof file.id !== "string" || !file.id.trim()) throw new Error("Missing shot group ID");
  if (file.private || file.email_exposure_timestamps?.length) skip.add(file.id);
}
for (const id of skip) {
  if (!files.some(file => file.id === id)) throw new Error(`Unknown group to skip: ${id}`);
  console.error(`Excluding group ${id}`);
}

const out = path.join(project, "public");
mkdirSync(out, { recursive: true });
const shots = {};
const names = new Set();
for (const file of files) {
  if (skip.has(file.id)) continue;
  const name = path.basename(file.path);
  const ext = path.extname(name);
  if (!/^\.(mp4|mov|webm|png)$/i.test(ext) || /contact-sheet/i.test(name)) {
    throw new Error(`Expected a video or PNG shot: ${name}`);
  }
  const still = ext.toLowerCase() === ".png";
  const key = path.basename(name, ext) + (still ? ".png" : ".mp4");
  if (names.has(key.toLowerCase())) throw new Error(`Duplicate output: ${key}`);
  names.add(key.toLowerCase());
  const input = path.resolve(source, name);
  const output = path.resolve(out, key);
  if (still) {
    copyFileSync(input, output, constants.COPYFILE_EXCL);
  } else {
    execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-xerror", "-n", "-i", input,
      "-map", "0:v:0", "-map_metadata", "-1", "-an", "-vf", "fps=60,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p",
      "-c:v", "libx264", "-crf", "15", "-g", "30", "-movflags", "+faststart", output]);
  }
  const info = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0",
    "-show_entries", "stream=width,height,duration", "-of", "json", output]);
  const [stream] = JSON.parse(info).streams;
  if (!stream || (!still && !(Number(stream.duration) > 0))) throw new Error(`Invalid shot: ${key}`);
  shots[key] = still ? {kind: "image", src: key} : {kind: "video", src: key, duration: Number(stream.duration)};
  console.log(key, stream.width, stream.height, stream.duration ?? "still");
}
if (!names.size) throw new Error("No usable shots");
writeFileSync(path.join(project, "src", "footage.json"), JSON.stringify(shots, null, 2) + "\n");
