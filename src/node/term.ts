/** How the commands look in a terminal: colors, and pixel art drawn with
 *  half blocks (two art pixels per character cell, so pixels come out square).
 *  All of it switches off when the output is not a terminal, so an agent or a
 *  pipe gets plain, short text. */

export const fancy = Boolean(process.env.FORCE_COLOR) || (Boolean(process.stdout.isTTY) && !process.env.NO_COLOR && process.env.TERM !== "dumb");
const truecolor = /truecolor|24bit/i.test(process.env.COLORTERM ?? "");

type RGB = [number, number, number];
const rgb = (hex: string): RGB => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
/** The escape code for a color, as text (38) or as background (48). */
function code(layer: 38 | 48, [r, g, b]: RGB): string {
  if (truecolor) return `${layer};2;${r};${g};${b}`;
  const step = (v: number) => Math.round((v / 255) * 5);
  return `${layer};5;${16 + 36 * step(r) + 6 * step(g) + step(b)}`;
}
const wrap = (codes: string, text: string): string => (fancy ? `\x1b[${codes}m${text}\x1b[0m` : text);

export const CORAL = "#d28d6f";
export const color = (hex: string, text: string): string => wrap(code(38, rgb(hex)), text);
export const coral = (text: string): string => color(CORAL, text);
export const bold = (text: string): string => wrap("1", text);
export const dim = (text: string): string => color("#7d7a75", text);
export const soft = (text: string): string => color("#b5b1aa", text);
export const good = (text: string): string => color("#8fbf7f", text);
export const bad = (text: string): string => color("#e8806a", text);

/** Text without its color codes, to measure it. */
export const bare = (text: string): string => text.replace(/\x1b\[[\d;]*m/g, "");
export const pad = (text: string, width: number): string => text + " ".repeat(Math.max(0, width - bare(text).length));

/** A drawing (rows of palette keys) as lines of half blocks. Empty where
 *  colors are off: art without color is noise. */
export function sprite(rows: string[], palette: Record<string, string>): string[] {
  if (!fancy) return [];
  const lines: string[] = [];
  for (let y = 0; y < rows.length; y += 2) {
    let line = "";
    for (let x = 0; x < rows[y].length; x++) {
      const top = palette[rows[y][x]];
      const bottom = palette[rows[y + 1]?.[x] ?? "."];
      if (top && bottom) line += `\x1b[${code(38, rgb(top))};${code(48, rgb(bottom))}m▀\x1b[0m`;
      else if (top) line += `\x1b[${code(38, rgb(top))}m▀\x1b[0m`;
      else if (bottom) line += `\x1b[${code(38, rgb(bottom))}m▄\x1b[0m`;
      else line += " ";
    }
    lines.push(line);
  }
  return lines;
}

/** Two blocks of lines side by side, resting on the same bottom line. */
export function beside(left: string[], right: string[], gap = 3): string[] {
  const height = Math.max(left.length, right.length);
  const width = Math.max(0, ...left.map((l) => bare(l).length));
  const lift = (block: string[]) => [...Array<string>(height - block.length).fill(""), ...block];
  const [a, b] = [lift(left), lift(right)];
  return a.map((line, i) => (pad(line, width + gap) + b[i]).trimEnd());
}

/** The name, in the pixel letters of scenes/presentacion. */
export const TITLE = [
  "xxx.xxx.x...x.xxx.xxx.x...x",
  ".x..x...xx..x..x..x...xx..x",
  ".x..xx..x.x.x..x..xx..x.x.x",
  ".x..x...x..xx..x..x...x..xx",
  ".x..xxx.x...x..x..xxx.x...x",
];

/** A row of dots, the way the backgrounds are made. */
export const dots = (width: number): string => dim("· ".repeat(Math.floor(width / 2)).trimEnd());
