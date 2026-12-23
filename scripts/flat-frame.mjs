// Is a canvas drawing anything? Reads the real pixels of a screenshot (counting bytes of the PNG
// file depends on the browser's encoder: newer Chromium passed an empty canvas).
import { inflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** Different colours in an 8-bit RGB / RGBA PNG, counted up to `max`. */
export function pngColours(png, max = 9) {
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20), bpp = png[25] === 6 ? 4 : 3;
  if (png[24] !== 8 || (png[25] !== 6 && png[25] !== 2) || png[28]) throw new Error('unexpected PNG format');
  const idat = [];
  for (let p = 8; p < png.length;) {
    const len = png.readUInt32BE(p);
    if (png.toString('latin1', p + 4, p + 8) === 'IDAT') idat.push(png.subarray(p + 8, p + 8 + len));
    p += len + 12;
  }
  const raw = inflateSync(Buffer.concat(idat)), row = w * bpp, seen = new Set();
  let prev = new Uint8Array(row);
  for (let y = 0; y < h; y++) {
    const at = y * (row + 1), filter = raw[at], cur = new Uint8Array(row);
    for (let i = 0; i < row; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) {
        const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[i] = raw[at + 1 + i] + add;
    }
    for (let i = 0; i < row; i += bpp) {
      seen.add((cur[i] << 16) | (cur[i + 1] << 8) | cur[i + 2]);
      if (seen.size >= max) return seen.size;
    }
    prev = cur;
  }
  return seen.size;
}

/**
 * True when the canvas shows more than a flat colour. A full-screen flash (Skate Street's red one on
 * a bail) is flat for one frame, and a slow machine holds it: only a canvas that stays flat over
 * several looks is blank. The last flat frame is kept in `keep` for the report.
 */
export async function drawsSomething(page, canvas, keep, looks = 6) {
  for (let i = 0; i < looks; i++) {
    if (i) await page.waitForTimeout(500);
    const shot = await canvas.screenshot();
    if (pngColours(shot) > 8) return true;
    if (i === looks - 1) { mkdirSync(dirname(keep), { recursive: true }); writeFileSync(keep, shot); }
  }
  return false;
}
