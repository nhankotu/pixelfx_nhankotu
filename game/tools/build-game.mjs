#!/usr/bin/env node
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const ROOT = resolve(HERE, "..", "..");
const DIST = join(ROOT, "dist");

function rewriteTsSpecifiers(jsCode) {
  return jsCode.replace(/(from\s+["'][^"']+)\.ts(["'])/g, "$1.js$2");
}

async function compileTsTree(srcDir, outDir) {
  const entries = await readdir(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = join(srcDir, entry.name);
    if (entry.isDirectory()) {
      await compileTsTree(srcPath, join(outDir, entry.name));
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      const raw = await readFile(srcPath, "utf8");
      const stripped = stripTypeScriptTypes(raw, { mode: "strip" });
      const jsCode = rewriteTsSpecifiers(stripped);
      const outPath = join(outDir, entry.name.replace(/\.ts$/, ".js"));
      await mkdir(dirname(outPath), { recursive: true });
      await writeFile(outPath, jsCode, "utf8");
    }
  }
}

async function main() {
  await rm(DIST, { recursive: true, force: true });
  await mkdir(join(DIST, "game"), { recursive: true });

  await cp(join(ROOT, "src"), join(DIST, "src"), { recursive: true });
  await compileTsTree(join(ROOT, "game", "src"), join(DIST, "game", "src"));
  await cp(join(ROOT, "game", "assets"), join(DIST, "game", "assets"), { recursive: true });

  const html = await readFile(join(ROOT, "game", "index.html"), "utf8");
  await writeFile(
    join(DIST, "game", "index.html"),
    html.replace("./src/main.ts", "./src/main.js"),
    "utf8",
  );
  await cp(join(ROOT, "game", "style.css"), join(DIST, "game", "style.css"));
  await writeFile(
    join(DIST, "index.html"),
    '<!doctype html><meta http-equiv="refresh" content="0; url=./game/index.html" />',
    "utf8",
  );

  console.log(`Built static game bundle to ${DIST}`);
}

main();
