// Optional refresh of the local demo photography. No network requests in the reader.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
const photos = {
  peaks: "1470770841072-f978cf4d019e",
  forest: "1441974231531-c6227db76b6e",
  cosmos: "1462331940025-496dfbfc7564",
  city: "1519608487953-e999c86e7455",
  moon: "1500530855697-b586d89ba3ee",
  sea: "1518837695005-2083093ee35b",
  fog: "1470071459604-3b5ec3a7fe05",
  shrine: "1493976040374-85c8e12f0c0e",
  dunes: "1509316785289-025f5b846b35",
  night: "1464822759023-fed622ff2c3b",
  train: "1473448912268-2022ce9509d8",
};
await mkdir("public/art", { recursive: true });
await Promise.all(
  Object.entries(photos).map(async ([id, src]) => {
    try {
      const { stdout } = await promisify(execFile)(
        "curl",
        [
          "--max-time",
          "25",
          "-fsSL",
          `https://images.unsplash.com/photo-${src}?w=1400&q=85`,
        ],
        { encoding: "buffer", maxBuffer: 6e6 },
      );
      await sharp(stdout)
        .resize({ width: 1300, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toFile(`public/art/${id}.webp`);
    } catch {
      console.error("Failed:", id);
      process.exitCode = 1;
    }
  }),
);
