/** `tenten export`: a scene to a file. The extension picks the format. */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { writeFileSync } from "node:fs";
import { extname } from "node:path";
import { encodeGif, frameCount, render, toRGBA, type Frame, type Scene } from "../core/index.ts";
import { encodePng } from "./png.ts";

export interface ExportOpts {
  /** Output pixels per art pixel (default: about 1150 px wide). */
  scale?: number;
  /** PNG only: which second to draw (default 0). */
  at?: number;
  /** MP4 only: how many times to play the loop (default 2). */
  loops?: number;
}

export async function exportScene(s: Scene, out: string, opts: ExportOpts = {}): Promise<string> {
  const ext = extname(out).toLowerCase();
  if (ext === ".png") {
    const f = render(s, opts.at ?? 0, opts.scale ?? Math.max(1, Math.round(1536 / s.width)));
    writeFileSync(out, encodePng(f.width, f.height, toRGBA(f)));
    return `${f.width}×${f.height}, frame at ${opts.at ?? 0}s`;
  }
  const scale = opts.scale ?? Math.max(1, Math.round(1152 / s.width));
  const n = frameCount(s);
  if (ext === ".gif") {
    const frames: Frame[] = [];
    for (let i = 0; i < n; i++) frames.push(render(s, i / s.fps, scale));
    writeFileSync(out, encodeGif(frames, s.fps));
    return `${frames[0].width}×${frames[0].height}, ${n} frames, ${s.loop}s loop`;
  }
  if (ext === ".mp4") {
    // h264 wants even sizes
    const w = s.width * scale;
    const h = s.height * scale;
    const loops = opts.loops ?? 2;
    const ff = spawn(
      "ffmpeg",
      ["-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-r", String(s.fps), "-i", "-",
        "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", "-movflags", "+faststart", out],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    const failed = new Promise<never>((_, reject) =>
      ff.on("error", () => reject(new Error("export: could not run ffmpeg. Install it (brew install ffmpeg) or export a .gif instead"))),
    );
    const write = async () => {
      for (let k = 0; k < loops; k++) {
        for (let i = 0; i < n; i++) {
          if (!ff.stdin.write(toRGBA(render(s, i / s.fps, scale)))) await once(ff.stdin, "drain");
        }
      }
      ff.stdin.end();
      const [code] = await once(ff, "close");
      if (code !== 0) throw new Error(`export: ffmpeg exited with code ${code}`);
    };
    await Promise.race([write(), failed]);
    return `${w}×${h}, ${n * loops} frames, ${s.loop * loops}s`;
  }
  throw new Error(`export: unknown format "${ext || out}". Use a file ending in .gif, .mp4 or .png`);
}
