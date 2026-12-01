/**
 * A scene is two things, and either one is enough:
 *   - cast: the characters, DATA (sprites, parts, motion keys)
 *   - tone: an optional living background, CODE (a function of position and
 *     time). Leave it out and the characters stand on the plain color.
 * Everything is a function of time and the scene loops after `loop` seconds.
 */
import { castPalette, checkCast, drawCast, pose, type Cast } from "./cast.ts";
import { drawDots, type DotStyle, type Tone } from "./dots.ts";
import { INK_LEVELS, inkRamp, parseHex, type Frame } from "./frame.ts";

export interface Scene {
  /** Canvas size in art pixels. */
  width: number;
  height: number;
  /** Seconds until everything repeats exactly. */
  loop: number;
  fps: number;
  cast: Cast;
  /** The background. Optional: without it there are no dots at all. */
  tone?: Tone;
  /** How the tone becomes dots (default TERMINAL; see halftone()). */
  dots?: DotStyle;
  /** Background and dot colors (defaults: near black, soft white). A light
   *  bg with dark ink gives the paper look. */
  bg?: string;
  ink?: string;
  seed?: number;
}

/** Declares a scene and checks it. */
export function scene(s: Scene): Scene {
  if (!(s.width > 0 && s.height > 0)) throw new Error(`scene: size ${s.width}x${s.height} must be positive`);
  const frames = s.loop * s.fps;
  if (Math.abs(frames - Math.round(frames)) > 1e-6) {
    throw new Error(`scene: loop ${s.loop}s at ${s.fps} fps is ${frames} frames. Pick a loop that gives a whole number`);
  }
  checkCast(s.cast, s.loop);
  return s;
}

export const frameCount = (s: Scene): number => Math.round(s.loop * s.fps);

/** One frame at time t. `scale` is output pixels per art pixel. `only`
 *  draws a single layer (tools use it to tell the cast from the background). */
export function render(s: Scene, t: number, scale: number, only?: "tone" | "cast"): Frame {
  const width = s.width * scale;
  const height = s.height * scale;
  const sprites = castPalette(s.cast, INK_LEVELS);
  const frame: Frame = {
    width,
    height,
    pixels: new Uint8Array(width * height),
    palette: [...inkRamp(parseHex(s.bg ?? "#232223"), parseHex(s.ink ?? "#d6d6d6")), ...sprites.colors],
  };
  if (s.tone && only !== "cast") drawDots(frame, s.tone, t, scale, s.dots, s.seed ?? 0);
  if (only !== "tone") drawCast(frame, pose(s.cast, t, s.loop), sprites.index, scale);
  return frame;
}
