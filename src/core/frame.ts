/** An indexed image: every output pixel is a palette index. Indexed on
 *  purpose — no blends can sneak in, and GIF export is a straight copy. */
export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface Frame {
  width: number;
  height: number;
  pixels: Uint8Array;
  palette: RGB[];
}

export function parseHex(hex: string): RGB {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`color "${hex}" is not "#rrggbb"`);
  const n = parseInt(m[1], 16);
  return { r: n >> 16, g: (n >> 8) & 255, b: n & 255 };
}

/** Palette entries 0..INK_LEVELS-1 are the ramp background → dot ink (the
 *  anti-aliased edge of a dot). Sprite colors come after. */
export const INK_LEVELS = 6;

export function inkRamp(bg: RGB, ink: RGB): RGB[] {
  const out: RGB[] = [];
  for (let i = 0; i < INK_LEVELS; i++) {
    const a = i / (INK_LEVELS - 1);
    out.push({
      r: Math.round(bg.r + (ink.r - bg.r) * a),
      g: Math.round(bg.g + (ink.g - bg.g) * a),
      b: Math.round(bg.b + (ink.b - bg.b) * a),
    });
  }
  return out;
}

/** RGBA bytes, ready for a PNG encoder or a canvas ImageData. */
export function toRGBA(frame: Frame): Uint8ClampedArray {
  const out = new Uint8ClampedArray(frame.width * frame.height * 4);
  for (let i = 0; i < frame.pixels.length; i++) {
    const c = frame.palette[frame.pixels[i]];
    out[i * 4] = c.r;
    out[i * 4 + 1] = c.g;
    out[i * 4 + 2] = c.b;
    out[i * 4 + 3] = 255;
  }
  return out;
}
