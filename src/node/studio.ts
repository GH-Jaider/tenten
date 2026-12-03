/** `tenten studio`: edit a scene's cast.json by hand, in the browser. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { body, draftKey, serve, OWN } from "./server.ts";
import { sceneRel } from "./view.ts";

/** cast.json as a human would lay it out: one drawing row, one key, one
 *  point per line. */
export function formatCast(cast: unknown): string {
  return (
    JSON.stringify(cast, null, 1)
      .replace(/\{\n\s+"(?:t|do)": [^{}]*?\}/gs, (m) => m.replace(/\n\s+/g, " "))
      .replace(/\[\n\s+(-?[\d.]+)(,\n\s+-?[\d.]+)*\n\s+\]/g, (m) => m.replace(/\n\s+/g, " ").replace("[ ", "[").replace(" ]", "]")) + "\n"
  );
}

/** Where the page finds the made-up scene of a character file. */
const STAGE = "@character/scene.ts";

export function studio(scenePath: string, port: number): void {
  const rel = sceneRel(scenePath, "studio");
  // a character file has no scene around it: the Studio gets one made up on
  // the spot, a canvas the size of its drawings
  const character = rel.endsWith(".json");
  const castFile = character ? resolve(scenePath) : join(dirname(resolve(scenePath)), "cast.json");
  if (character && !existsSync(castFile)) throw new Error(`studio: ${rel} does not exist. Start one with: tenten character <name>`);
  if (!existsSync(castFile)) {
    throw new Error(`studio: ${dirname(rel)}/cast.json does not exist. The Studio edits a scene's cast.json; move the hand-drawn parts there`);
  }
  const html = readFileSync(join(OWN, "studio/index.html"), "utf8").replace('data-scene="{{scene}}"', `data-scene="${character ? STAGE : rel}" data-cast="${character ? rel : `${dirname(rel)}/cast.json`}"`).replaceAll("{{scene}}", rel);
  serve({
    port,
    html,
    ready: `studio for ${rel} at http://127.0.0.1:${port}  (ctrl+c to stop)`,
    api: async (req, res, path, dev, query) => {
      const mine = draftKey(query.get("c"), castFile);
      const json = (value: unknown) => res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(value));
      if (character && path === `/${STAGE}`) {
        const cast = JSON.parse((dev.overlay.get(mine) ?? readFileSync(castFile)).toString("utf8"));
        const rows = Object.values(cast.parts?.[0]?.frames ?? {})[0] as string[] | undefined;
        const pass = `v=${query.get("v")}&c=${encodeURIComponent(query.get("c") ?? "")}`;
        res.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-store" }).end(
          `import { scene } from "tenten";\nimport cast from "/${rel}?${pass}" with { type: "json" };\n` +
            `export default scene({ width: ${rows?.[0]?.length ?? 16}, height: ${rows?.length ?? 16}, loop: 4, fps: 25, bg: "#1a1919", cast });\n`,
        );
      } else if (path === "/api/cast") {
        json({ text: readFileSync(castFile, "utf8") });
      } else if (path === "/api/draft" && req.method === "POST") {
        dev.overlay.set(mine, await body(req));
        json({ ok: true });
      } else if (path === "/api/save" && req.method === "POST") {
        const text = formatCast(JSON.parse(await body(req)));
        writeFileSync(castFile, text);
        dev.overlay.delete(mine);
        json({ text });
      } else return false;
      return true;
    },
  });
}
