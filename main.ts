// Prismreef Postcards — make.fun entry packager.
// Copies game/ and screenshots/ into the output directory (MAKEFUN_OUTPUT_DIR
// or /output) and writes dossier.json with the vendored buildDossier, using
// exactly the caps from the bounty gate so a local run fails where the
// scorer would. Running it twice produces byte-identical output.
//
// The game: seven procedurally painted twin postcards (Aurora Express,
// Sunken Bell Tower, Floating Bakery Isles, Crystal Greenhouse, Sky Pirate
// Dock, Volcano Onsen, Library of Tides), 74 differences as data, combo
// chains x2-x5, Fever Rush double-score windows, One Breath sudden-death,
// a Daily seeded postcard, Endless Shuffle, quadrant hints, a synchronised
// 2x magnifier, stars/best scores in localStorage, synthesised Web Audio.
// Controls: click either panel, H hint, Shift/M/right-mouse lens, P pause,
// R restart, N mute, arrows + Enter for keyboard play.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const CATALOG = [
  ['Aurora Express', 11], ['Sunken Bell Tower', 10], ['Floating Bakery Isles', 10],
  ['Crystal Greenhouse', 9], ['Sky Pirate Dock', 11], ['Volcano Onsen', 10],
  ['Library of Tides', 12],
] as const;

function stageEntry(): void {
  mkdirSync(outDir, { recursive: true });
  for (const part of ['game', 'screenshots']) {
    rmSync(join(outDir, part), { recursive: true, force: true });
    cpSync(join(here, part), join(outDir, part), { recursive: true });
  }
}

function writeDossier(): void {
  const dossier = buildDossier(outDir, CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  const total = CATALOG.reduce((n, [, diffs]) => n + diffs, 0);
  console.log(`Prismreef Postcards: ${CATALOG.length} postcards, ${total} differences`);
  for (const [name, diffs] of CATALOG) console.log(`  - ${name}: ${diffs} differences`);
  console.log(`dossier.json written to ${join(outDir, 'dossier.json')} (${Buffer.byteLength(dossier)} bytes)`);
}

stageEntry();
writeDossier();
