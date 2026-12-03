// main.ts — Mudline Rally hand-in entrypoint (authored in this builder session).
//
// Copy-pattern: the playable game lives in game/ and its screenshots in
// screenshots/. This entrypoint copies both trees into MAKEFUN_OUTPUT_DIR
// (default /output), then asks the vendored dossier builder to describe the
// copied tree. The dossier bytes are written verbatim as dossier.json, so a
// second run over the same inputs produces byte-identical output.
import { buildDossier } from "./vendor/makefun-game.ts";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const TEXT_MAX_BYTES = 160 * 1024;

async function copyTree(srcDir: string, dstDir: string): Promise<void> {
  await mkdir(dstDir, { recursive: true });
  const entries = await readdir(srcDir);
  entries.sort();
  for (const name of entries) {
    const src = join(srcDir, name);
    const dst = join(dstDir, name);
    const info = await stat(src);
    if (info.isDirectory()) {
      await copyTree(src, dst);
    } else if (info.isFile()) {
      await writeFile(dst, await readFile(src));
    }
  }
}

async function main(): Promise<void> {
  const gameDir = join(OUTPUT_DIR, "game");
  const shotsDir = join(OUTPUT_DIR, "screenshots");
  await copyTree(join(HERE, "game"), gameDir);
  await copyTree(join(HERE, "screenshots"), shotsDir);
  const dossier = await buildDossier(OUTPUT_DIR, { text_max_bytes: TEXT_MAX_BYTES });
  await writeFile(join(OUTPUT_DIR, "dossier.json"), dossier);
  const sha = createHash("sha256").update(dossier).digest("hex");
  console.log(`mudline-rally: wrote ${gameDir}, ${shotsDir}, dossier.json (${dossier.length} bytes, sha256 ${sha})`);
}

main().catch((err: unknown) => {
  const reason = err instanceof Error ? err.message : String(err);
  console.error(`mudline-rally: buildDossier refused the entry: ${reason}`);
  process.exit(1);
});
