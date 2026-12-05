#!/usr/bin/env node
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const ROOT = resolve(HERE, "..", "..");
const PORT = Number(process.argv[2] ?? 8090);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".md": "text/plain; charset=utf-8",
};

createServer(async (req, res) => {
  const reqPath = decodeURIComponent(new URL(req.url ?? "/", "http://127.0.0.1").pathname);
  if (reqPath === "/") {
    res.writeHead(302, { location: "/game/" }).end();
    return;
  }
  const cleanPath = reqPath.endsWith("/") ? `${reqPath}index.html` : reqPath;
  const relPath = cleanPath.replace(/^\/+/, "");
  const filePath = normalize(join(ROOT, relPath));
  if (!filePath.startsWith(ROOT + sep)) {
    res.writeHead(403).end("Forbidden");
    return;
  }

  try {
    const ext = extname(filePath);
    if (ext === ".ts") {
      const tsSource = await readFile(filePath, "utf8");
      const jsSource = stripTypeScriptTypes(tsSource, { mode: "strip" });
      res
        .writeHead(200, {
          "content-type": "text/javascript; charset=utf-8",
          "cache-control": "no-store",
        })
        .end(jsSource);
      return;
    }

    const body = await readFile(filePath);
    res
      .writeHead(200, {
        "content-type": MIME_TYPES[ext] ?? "application/octet-stream",
        "cache-control": "no-store",
      })
      .end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
}).listen(PORT, "127.0.0.1", () => {
  console.log(`game-dev: http://127.0.0.1:${PORT}/game/`);
});
