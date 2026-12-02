// Mudline Rally — the hand-in entrypoint (Node 22, standard library only).
//
// The game itself is the static files in game/ (index.html plus its ES modules, the
// vendored three.js under game/vendor/, no network anywhere). This program hands it
// in: it copies game/ and screenshots/ from beside this file into the output
// directory and writes output/dossier.json, the summary the judge reads, using the
// vendored make.fun library. It is deterministic — same inputs, same bytes out —
// because the grader runs it twice and requires byte-identical output.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// The directory this file lives in, and the output directory (default /output).
const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy the game and its screenshots into the output directory.
mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The caps the scorer enforces: at most 4 screenshots of 256 KiB each, game/ at
// most 993 entries and 48 MiB, and the dossier text itself capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log(`mudline-rally: dossier.json written to ${outDir}`);
} catch (error) {
  if (error instanceof DossierError) {
    // buildDossier stops at its first refusal; its message names the file and cap.
    console.error(`mudline-rally: no dossier.json written: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
