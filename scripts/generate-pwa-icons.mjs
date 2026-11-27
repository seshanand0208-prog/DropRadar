// scripts/generate-pwa-icons.mjs
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ crcTable[(c ^ buf[i]) & 0xff];
  }
  return (c ^ -1) >>> 0;
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function drawRadarIcon(size, maskablePaddingRatio = 0.08) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const scale = size * (1 - maskablePaddingRatio * 2);
  const rOuter = scale * 0.36;
  const rMid = scale * 0.24;
  const rInner = scale * 0.12;
  const stroke = Math.max(2, size * 0.032);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Midnight navy base #0B1020
      let r = 11;
      let g = 16;
      let b = 32;
      const a = 255;

      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);

      if (Math.abs(dist - rOuter) < stroke * 0.5) {
        r = 37; g = 49; b = 82;
      } else if (Math.abs(dist - rMid) < stroke * 0.5) {
        r = 54; g = 70; b = 115;
      } else if (Math.abs(dist - rInner) < stroke * 0.55) {
        // Electric lime #C6FF3D
        r = 198; g = 255; b = 61;
      } else if (dist < size * 0.038) {
        r = 198; g = 255; b = 61;
      }

      // Sweep diagonal line from center up-right
      if (dx >= 0 && dy <= 0 && dist <= rOuter * 0.88) {
        const lineDist = Math.abs(dx + dy) / Math.SQRT2;
        if (lineDist < stroke * 0.45) {
          r = 198; g = 255; b = 61;
        }
      }

      // Coral price drop dot #FF6B5E at upper-right ring intersection
      const dotX = cx + rMid * 0.707;
      const dotY = cy - rMid * 0.707;
      if (Math.hypot(x - dotX, y - dotY) <= size * 0.045) {
        r = 255; g = 107; b = 94;
      }

      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = a;
    }
  }

  return encodePng(size, size, buf);
}

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), drawRadarIcon(192, 0.06));
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), drawRadarIcon(512, 0.06));
fs.writeFileSync(path.join(outDir, 'pwa-maskable-512x512.png'), drawRadarIcon(512, 0.16));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), drawRadarIcon(180, 0.06));
console.log('Generated PWA PNG icons in public/');
