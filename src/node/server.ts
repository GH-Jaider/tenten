/**
 * The local server behind `view` and `studio`. It hands the browser the
 * project's own .ts files with their types stripped, so the page runs the
 * very same core, and tells it when files change.
 */
import { watch } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { stripTypeScriptTypes } from "node:module";
import { extname, join, resolve, sep } from "node:path";

/** Tenten's own source, served to the page under /@tenten/ wherever the
 *  project lives (the browser always gets the .ts, stripped on the way). */
export const OWN = resolve(import.meta.dirname, "../../src");

const TYPES: Record<string, string> = {
  ".ts": "text/javascript",
  ".js": "text/javascript",
  ".json": "application/json",
  ".css": "text/css",
  ".png": "image/png",
  ".gif": "image/gif",
};

export interface Dev {
  /** Files served from memory instead of disk: the Studio's unsaved draft.
   *  Keyed by `draftKey(client, file)`, so two open tabs never see each
   *  other's draft. */
  overlay: Map<string, string>;
}

export interface ServeOpts {
  port: number;
  html: string;
  ready: string;
  /** Extra routes; return true when the request was handled. */
  api?: (req: IncomingMessage, res: ServerResponse, path: string, dev: Dev, query: URLSearchParams) => Promise<boolean>;
}

export const draftKey = (client: string | null, file: string): string => `${client ?? ""}\n${file}`;

export const body = async (req: IncomingMessage): Promise<string> => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8");
};

export function serve(opts: ServeOpts): Dev {
  const root = process.cwd();
  const dev: Dev = { overlay: new Map() };
  const clients = new Set<ServerResponse>();
  const pending = new Set<string>();
  let timer: NodeJS.Timeout | undefined;
  watch(root, { recursive: true }, (_event, name) => {
    if (!name || /^(node_modules|out|\.git)(\/|$)/.test(name)) return;
    pending.add(name.split(sep).join("/"));
    clearTimeout(timer);
    timer = setTimeout(() => {
      for (const file of pending) for (const c of clients) c.write(`event: change\ndata: ${file}\n\n`);
      pending.clear();
    }, 60);
  });
  createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://x");
    const path = decodeURIComponent(url.pathname);
    const send = (code: number, type: string, text: string | Buffer) =>
      res.writeHead(code, { "content-type": type, "cache-control": "no-store" }).end(text);
    try {
      if (path === "/") return void send(200, "text/html", opts.html);
      if (path === "/events") {
        res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
        res.write("retry: 500\n\n");
        clients.add(res);
        req.on("close", () => clients.delete(res));
        return;
      }
      if (opts.api && (await opts.api(req, res, path, dev, url.searchParams))) return;
      const own = path.startsWith("/@tenten/");
      const base = own ? OWN : root;
      const file = join(base, own ? path.slice(9) : path);
      const type = TYPES[extname(file)];
      if (!file.startsWith(base + sep) || !type) return void send(404, "text/plain", "");
      const client = url.searchParams.get("c");
      const text = dev.overlay.get(draftKey(client, file)) ?? (await readFile(file));
      if (!file.endsWith(".ts")) return void send(200, type, text);
      let js = stripTypeScriptTypes(text.toString("utf8"));
      // a versioned request passes its version on to what it imports, so a
      // re-import really reloads the scene and its cast
      const v = url.searchParams.get("v");
      const pass = `v=${v}${client ? `&c=${encodeURIComponent(client)}` : ""}`;
      if (v) js = js.replace(/(from\s+["'])(\.{1,2}\/[^"']+)(["'])/g, `$1$2?${pass}$3`);
      send(200, type, js);
    } catch (e) {
      // a syntax error mid-edit lands here: let the page show it
      const missing = (e as NodeJS.ErrnoException).code === "ENOENT";
      send(missing ? 404 : 500, "text/javascript", missing ? "" : `throw new Error(${JSON.stringify(`${path}: ${(e as Error).message}`)});`);
    }
  }).listen(opts.port, "127.0.0.1", () => console.log(opts.ready));
  return dev;
}
