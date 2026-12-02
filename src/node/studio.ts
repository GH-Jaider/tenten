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

export function studio(scenePath: string, port: number): void {
  const rel = sceneRel(scenePath, "studio");
  const castFile = join(dirname(resolve(scenePath)), "cast.json");
  if (!existsSync(castFile)) {
    throw new Error(`studio: ${dirname(rel)}/cast.json does not exist. The Studio edits a scene's cast.json; move the hand-drawn parts there`);
  }
  const html = readFileSync(join(OWN, "studio/index.html"), "utf8").replaceAll("{{scene}}", rel);
  serve({
    port,
    html,
    ready: `studio for ${rel} at http://127.0.0.1:${port}  (ctrl+c to stop)`,
    api: async (req, res, path, dev, query) => {
      const mine = draftKey(query.get("c"), castFile);
      const json = (value: unknown) => res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(value));
      if (path === "/api/cast") {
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
