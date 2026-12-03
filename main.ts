// Mudline Rally — Forest Stages (R4) — hand-in entrypoint.
// Written fresh in this session for @desember179. Copy-pattern: the game
// directory and the screenshots are copied into MAKEFUN_OUTPUT_DIR, then
// the dossier is built from that output directory so the grader sees
// exactly what is handed in. All paths resolve from this file's own
// location (fileURLToPath), never from the process working directory:
// the grader runs main.ts from a foreign cwd, and cwd-relative paths
// would fail with ENOENT (that is what broke the first R2 grade).
import { fileURLToPath } from "node:url";
import * as fs from "node:fs";
import * as path from "node:path";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = path.dirname(fileURLToPath(import.meta.url));
const gameDir = path.join(repoRoot, "game");
const screenshotsDir = path.join(repoRoot, "screenshots");
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Copy a directory tree (files only, no symlinks) into a destination.
function copyTree(src: string, dest: string): void {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyTree(from, to);
    else if (entry.isFile()) fs.copyFileSync(from, to);
  }
}

// Empty the OUTPUT directory's CONTENTS, but never remove the directory
// itself: the grader owns that path and may have mounted it.
function clearContents(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    fs.rmSync(path.join(dir, entry.name), { recursive: true, force: true });
  }
}

clearContents(outDir);
// Fail loudly (instead of handing in an empty game) when the repo next to
// this entrypoint is incomplete.
if (!fs.existsSync(path.join(gameDir, "index.html"))) {
  throw new Error(`Mudline Rally R4: game/index.html missing under ${gameDir}`);
}
copyTree(gameDir, path.join(outDir, "game"));
copyTree(screenshotsDir, path.join(outDir, "screenshots"));

const dossier = await buildDossier(outDir, { text_max_bytes: 160 * 1024 });
fs.writeFileSync(path.join(outDir, "dossier.json"), dossier);
console.log(`Mudline Rally R4 handed in: dossier ${dossier.length} bytes -> ${outDir}`);
