// Downsample the photographic sky and limit its solar hotspot. The directional
// light supplies direct sunlight and casts the only sun shadow in the scene.
import { readFile, writeFile } from "node:fs/promises";
import { RGBE_ReadHeader, RGBE_ReadPixels } from "@babylonjs/core/Misc/HighDynamicRange/hdr.js";

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("Pass input and output Radiance HDR files.");
const buffer = await readFile(input);
const { height, width, ...rest } = RGBE_ReadHeader(buffer);
const source = RGBE_ReadPixels(buffer, { height, width, ...rest });
const w = width >> 1, h = height >> 1;
const scan = Buffer.alloc(4 * w);
const parts = [Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`)];
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const groundMix = Math.min(.86, Math.max(0, (y / h - .49) * 9));
    const groundColour = [.15, .195, .171];
    const rgb = groundColour.map((ground, c) => {
      const first = ((y * 2) * width + x * 2) * 3 + c;
      const value = (source[first] + source[first + 3] + source[first + width * 3] + source[first + width * 3 + 3]) / 4;
      return (.78 * value) * (1 - groundMix) + ground * groundMix;
    });
    const m = Math.max(...rgb);
    const compression = Math.min(1, 4.5 / m);
    const exponent = Math.floor(Math.log2(m * compression)) + 1;
    for (let c = 0; c < 3; c++) scan[c * w + x] = Math.floor(rgb[c] * compression * 256 / 2 ** exponent);
    scan[3 * w + x] = 128 + exponent;
  }
  parts.push(Buffer.from([2, 2, w >> 8, w & 255]));
  for (let c = 0; c < 4; c++) {
    for (let x = 0; x < w; x += 128) {
      const run = scan.subarray(c * w + x, c * w + Math.min(w, x + 128));
      parts.push(Buffer.from([run.length]), Buffer.from(run));
    }
  }
}
await writeFile(output, Buffer.concat(parts));
