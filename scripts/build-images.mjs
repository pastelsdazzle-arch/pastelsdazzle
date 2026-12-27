/**
 * Makes the small WebP copies of the photos in public/images that the shop actually serves, plus a JPEG
 * for link previews. Run `npm run images` after adding or replacing a .jpg there, then commit the result.
 * (Photos uploaded in the admin are resized by Cloudinary and don't need this.)
 */
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const SRC = 'public/images';
const OUT = `${SRC}/r`;
const WIDTHS = [256, 480, 828];
/** Already the right size and format. */
const SKIP = new Set(['share.jpg']);

await mkdir(OUT, { recursive: true });
const widths = {};
for (const file of (await readdir(SRC)).filter((f) => f.endsWith('.jpg') && !SKIP.has(f)).sort()) {
  const name = path.basename(file, '.jpg');
  const input = `${SRC}/${file}`;
  const { width } = await sharp(input).metadata();
  widths[name] = [...WIDTHS.filter((w) => w < width), width];
  for (const w of widths[name]) {
    await sharp(input).resize({ width: w }).webp({ quality: 78, effort: 6 }).toFile(`${OUT}/${name}-${w}.webp`);
  }
  await sharp(input)
    .resize({ width: 1200, height: 630, fit: 'contain', background: '#fbf0e9' })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(`${OUT}/${name}-share.jpg`);
}
await writeFile('src/lib/local-images.json', `${JSON.stringify(widths, null, 2)}\n`);
console.log(`${Object.keys(widths).length} photos done`);
