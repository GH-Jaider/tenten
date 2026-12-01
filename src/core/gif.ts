/** GIF89a encoder: one global palette, infinite loop, standard LZW.
 *  Adapted from the experiment's encoder; no dependencies. */
import type { Frame } from "./frame.ts";

function lzw(minCodeSize: number, data: Uint8Array): number[] {
  const CLEAR = 1 << minCodeSize;
  const EOI = CLEAR + 1;
  let codeSize = minCodeSize + 1;
  let next = EOI + 1;
  let dict = new Map<number, number>();
  const bytes: number[] = [];
  let cur = 0;
  let curBits = 0;
  const emit = (code: number) => {
    cur |= code << curBits;
    curBits += codeSize;
    while (curBits >= 8) {
      bytes.push(cur & 0xff);
      cur >>= 8;
      curBits -= 8;
    }
  };
  emit(CLEAR);
  let prefix = data[0];
  for (let i = 1; i < data.length; i++) {
    const k = data[i];
    const key = prefix * 256 + k;
    const hit = dict.get(key);
    if (hit !== undefined) {
      prefix = hit;
      continue;
    }
    emit(prefix);
    if (next === 4096) {
      emit(CLEAR);
      dict = new Map();
      codeSize = minCodeSize + 1;
      next = EOI + 1;
    } else {
      dict.set(key, next);
      if (next === 1 << codeSize && codeSize < 12) codeSize++;
      next++;
    }
    prefix = k;
  }
  emit(prefix);
  emit(EOI);
  if (curBits > 0) bytes.push(cur & 0xff);
  return bytes;
}

/** Frames must share size and palette. `fps` is rounded to GIF's
 *  centiseconds; browsers slow anything faster than 50 fps down to 10. */
export function encodeGif(frames: Frame[], fps: number): Uint8Array {
  const { width, height, palette } = frames[0];
  if (palette.length > 256) throw new Error(`gif: ${palette.length} colors, the format allows 256`);
  let bits = 1;
  while (1 << bits < palette.length) bits++;
  const out: number[] = [];
  const u16 = (v: number) => out.push(v & 0xff, (v >> 8) & 0xff);
  for (const ch of "GIF89a") out.push(ch.charCodeAt(0));
  u16(width);
  u16(height);
  out.push(0x80 | ((bits - 1) << 4) | (bits - 1), 0, 0);
  for (let i = 0; i < 1 << bits; i++) {
    const c = palette[i] ?? { r: 0, g: 0, b: 0 };
    out.push(c.r, c.g, c.b);
  }
  out.push(0x21, 0xff, 0x0b);
  for (const ch of "NETSCAPE2.0") out.push(ch.charCodeAt(0));
  out.push(0x03, 0x01, 0x00, 0x00, 0x00);
  const cs = (i: number) => Math.round((i * 100) / fps);
  const min = Math.max(2, bits);
  frames.forEach((f, i) => {
    out.push(0x21, 0xf9, 0x04, 0x04);
    u16(Math.max(2, cs(i + 1) - cs(i)));
    out.push(0, 0, 0x2c);
    u16(0);
    u16(0);
    u16(width);
    u16(height);
    out.push(0, min);
    const data = lzw(min, f.pixels);
    for (let o = 0; o < data.length; o += 255) {
      const n = Math.min(255, data.length - o);
      out.push(n);
      for (let k = 0; k < n; k++) out.push(data[o + k]);
    }
    out.push(0);
  });
  out.push(0x3b);
  return Uint8Array.from(out);
}
