// Cut a tall full-page screenshot into viewable segments (for reviewing captures).
//   node scripts/segments.mjs <in.png> <outDir> [segmentHeight=1400] [maxWidth=1000]
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { basename, join } from 'node:path';

const [input, outDir, segH = '1400', maxW = '1000'] = process.argv.slice(2);
const { width, height } = await sharp(input).metadata();
await mkdir(outDir, { recursive: true });
const step = Number(segH);
const name = basename(input, '.png');
let i = 0;
for (let top = 0; top < height; top += step, i++) {
  const h = Math.min(step, height - top);
  await sharp(input)
    .extract({ left: 0, top, width, height: h })
    .resize({ width: Math.min(width, Number(maxW)) })
    .png()
    .toFile(join(outDir, `${name}-${i}.png`));
}
console.log(`${name}: ${width}x${height} -> ${i} segments`);
