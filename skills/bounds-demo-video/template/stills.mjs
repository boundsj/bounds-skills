// node stills.mjs <outDir> [seconds...]: one bundle, many stills, at half scale by default.
// With no times, renders the middle of every second (one per view for the Chassis composition).
// COMP=<id> picks another composition (default Tour); SCALE=<n> overrides the half scale.
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const [outDir, ...givenTimes] = process.argv.slice(2);
if (!outDir) {
  throw new Error("usage: node stills.mjs <outDir> [seconds...]");
}
const id = process.env.COMP ?? "Tour";
const scale = Number(process.env.SCALE ?? 0.5);
const chromiumOptions = { gl: "angle" };
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const composition = await selectComposition({ serveUrl, id, chromiumOptions });
const seconds = composition.durationInFrames / composition.fps;
console.log("duration", seconds);
const times = givenTimes.length > 0 ? givenTimes.map(Number) : Array.from({ length: Math.floor(seconds) }, (_, index) => index + 0.5);
for (const t of times) {
  const frame = Math.round(t * composition.fps);
  const output = path.join(outDir, `${id === "Tour" ? "" : `${id}-`}t${t.toFixed(2).padStart(6, "0")}.png`);
  await renderStill({ serveUrl, composition, frame, output, scale, chromiumOptions });
  console.log(output);
}
