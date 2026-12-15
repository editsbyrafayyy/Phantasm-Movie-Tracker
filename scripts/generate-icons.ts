/**
 * Regenerates every app icon from the mark's geometry in lib/visitor.ts.
 *
 *   npx tsx scripts/generate-icons.ts
 *
 * Output (public/ unless noted):
 *   icon.svg, favicon-16/32, favicon.ico (+ app/)
 *                               small cut, keyhole filled void so it reads on light tab bars too
 *   apple-touch-icon.png        180, opaque void square (iOS rounds the corners itself); small cut,
 *                               because a home-screen icon is seen at ~60px
 *   android-chrome-192 / -512   purpose "any": the plate alone, transparent (desktop installs, splash)
 *   maskable-192 / -512         purpose "maskable": void full-bleed, plate inside the 80% safe circle
 *
 * Uses sharp, which ships with Next.js.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { visitorSvg, MARK_VOID } from '../lib/visitor';

const root = join(__dirname, '..');
const pub = (f: string) => join(root, 'public', f);

async function png(svg: string, size: number): Promise<Buffer> {
  return sharp(Buffer.from(svg), { density: 72 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
}

/** ICO container holding PNG images (supported everywhere that matters). */
function ico(images: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const o = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, o);
    header.writeUInt8(size >= 256 ? 0 : size, o + 1);
    header.writeUInt8(0, o + 2);
    header.writeUInt8(0, o + 3);
    header.writeUInt16LE(1, o + 4);
    header.writeUInt16LE(32, o + 6);
    header.writeUInt32LE(data.length, o + 8);
    header.writeUInt32LE(offset, o + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map(i => i.data)]);
}

async function main() {
  const small = (size: number) => visitorSvg({ cut: 'small', size, hole: MARK_VOID });

  writeFileSync(pub('icon.svg'), small(32));

  writeFileSync(pub('favicon-16x16.png'), await png(small(16), 16));
  writeFileSync(pub('favicon-32x32.png'), await png(small(32), 32));

  const icoBuf = ico(await Promise.all([16, 32, 48].map(async size => ({ size, data: await png(small(size), size) }))));
  writeFileSync(pub('favicon.ico'), icoBuf);
  writeFileSync(join(root, 'app', 'favicon.ico'), icoBuf);

  writeFileSync(pub('apple-touch-icon.png'), await png(visitorSvg({ cut: 'small', size: 180, bg: MARK_VOID, scale: .78 }), 180));

  for (const size of [192, 512]) {
    writeFileSync(pub(`android-chrome-${size}x${size}.png`), await png(visitorSvg({ size, scale: 1.1 }), size));
    writeFileSync(pub(`maskable-${size}x${size}.png`), await png(visitorSvg({ cut: 'small', size, bg: MARK_VOID, scale: .7 }), size));
  }
  console.log('Icons written.');
}

main().catch(err => { console.error(err); process.exit(1); });
