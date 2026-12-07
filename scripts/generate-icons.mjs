import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

// CRC32 table for PNG chunk checksums
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp(v, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, v));
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const rCorner = size * 0.24;
  const pad = size * 0.05;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size;
      const ny = (y + 0.5) / size;

      // Signed distance to rounded rect
      const cx = Math.abs(x + 0.5 - size / 2) - (size / 2 - pad - rCorner);
      const cy = Math.abs(y + 0.5 - size / 2) - (size / 2 - pad - rCorner);
      const dist =
        Math.hypot(Math.max(cx, 0), Math.max(cy, 0)) +
        Math.min(Math.max(cx, cy), 0) -
        rCorner;

      const alpha = clamp(0.5 - dist, 0, 1);
      if (alpha <= 0) continue;

      // Indigo (#4F46E5) -> Violet (#7C3AED) diagonal gradient
      const t = clamp((nx + ny) * 0.5, 0, 1);
      let r = 79 + (124 - 79) * t;
      let g = 70 + (58 - 70) * t;
      let b = 229 + (237 - 229) * t;

      // Subtle top-left gloss
      const gloss = clamp(1 - Math.hypot(nx - 0.25, ny - 0.2) * 1.4, 0, 1) * 0.16;
      r = r + (255 - r) * gloss;
      g = g + (255 - g) * gloss;
      b = b + (255 - b) * gloss;

      // Form bars (3 rounded white bars on the left)
      const inBar1 = nx >= 0.22 && nx <= 0.56 && ny >= 0.28 && ny <= 0.36;
      const inBar2 = nx >= 0.22 && nx <= 0.68 && ny >= 0.44 && ny <= 0.52;
      const inBar3 = nx >= 0.22 && nx <= 0.50 && ny >= 0.60 && ny <= 0.68;

      let fgAlpha = 0;
      if (inBar1) fgAlpha = Math.max(fgAlpha, 0.95);
      if (inBar2) fgAlpha = Math.max(fgAlpha, 0.8);
      if (inBar3) fgAlpha = Math.max(fgAlpha, 0.65);

      // 4-point AI sparkle at (0.71, 0.62)
      const sx = Math.abs(nx - 0.71) / 0.14;
      const sy = Math.abs(ny - 0.62) / 0.14;
      const sparkle = Math.pow(sx, 0.55) + Math.pow(sy, 0.55);
      if (sparkle < 1) {
        fgAlpha = Math.max(fgAlpha, clamp((1 - sparkle) * 3, 0, 1));
      }

      // Small accent dot at (0.75, 0.31)
      const dotDist = Math.hypot(nx - 0.75, ny - 0.31);
      if (dotDist < 0.045) {
        fgAlpha = Math.max(fgAlpha, 0.85);
      }

      r = r * (1 - fgAlpha) + 255 * fgAlpha;
      g = g * (1 - fgAlpha) + 255 * fgAlpha;
      b = b * (1 - fgAlpha) + 255 * fgAlpha;

      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(r);
      rgba[idx + 1] = Math.round(g);
      rgba[idx + 2] = Math.round(b);
      rgba[idx + 3] = Math.round(alpha * 255);
    }
  }

  return encodePNG(size, size, rgba);
}

for (const size of [16, 32, 48, 128]) {
  const buf = renderIcon(size);
  const filePath = path.join(outDir, `icon${size}.png`);
  fs.writeFileSync(filePath, buf);
  console.log(`Generated ${filePath} (${buf.length} bytes)`);
}
