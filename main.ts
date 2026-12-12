// Quicksilver & Porcelain — entrypoint for make.fun's roguelike deckbuilder bounty.
// The playable game lives in game/ as plain static files (no build step, no network).
// This program hands it in: it copies game/ and screenshots/ beside this file into the
// output directory (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and writes
// dossier.json there with the vendored make.fun library, unchanged from the kit.
//
// Run it locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally: open game/index.html in desktop Chrome, or serve game/ statically.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const entryRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored so a local run refuses exactly what the grader refuses:
// at most 4 screenshots of 256 KiB each, a bounded game/ tree, bounded dossier text.
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTreeIntoOutput(name: string): void {
  const source = join(entryRoot, name);
  const target = join(outputDir, name);
  mkdirSync(target, { recursive: true });
  if (existsSync(source)) cpSync(source, target, { recursive: true });
}

function listScreenshotNames(): string[] {
  const dir = join(entryRoot, 'screenshots');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => !name.startsWith('.') && statSync(join(dir, name)).isFile())
    .sort();
}

function gameFileInventory(): string[] {
  const gameDir = join(entryRoot, 'game');
  const found: string[] = [];
  const walk = (dir: string, prefix: string): void => {
    for (const name of readdirSync(dir).sort()) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full, `${prefix}${name}/`);
      else found.push(`${prefix}${name}`);
    }
  };
  if (existsSync(gameDir)) walk(gameDir, 'game/');
  return found;
}

function reportScreenshotProblems(): string[] {
  const problems: string[] = [];
  const names = listScreenshotNames();
  if (names.length < 3 || names.length > 4) {
    problems.push(`screenshots/ holds ${names.length} images; the bounty wants 3 or 4`);
  }
  for (const name of names) {
    const bytes = statSync(join(entryRoot, 'screenshots', name)).size;
    if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes, over the 256 KiB cap`);
    if (!/\.(png|jpe?g)$/i.test(name)) problems.push(`screenshots/${name} is not a PNG or JPEG`);
  }
  return problems;
}

if (!existsSync(join(entryRoot, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing; the game must open from static files');
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });
copyTreeIntoOutput('game');
copyTreeIntoOutput('screenshots');

const problems = reportScreenshotProblems();
if (problems.length > 0) {
  for (const problem of problems) console.error(`main.ts: ${problem}`);
  process.exitCode = 1;
} else {
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, dossierCaps));
    const inventory = gameFileInventory();
    console.log(
      `Quicksilver & Porcelain handed in: ${inventory.length} game files, `
      + `${listScreenshotNames().length} screenshots and dossier.json written.`,
    );
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
