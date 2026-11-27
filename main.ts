// Turkey Run's hand-in: copy the playable game and its screenshots into /output and write
// the dossier the judge reads, using the kit's own library for the dossier's shape. The
// program is standard library only and runs twice in a bare container; both runs must write
// the same bytes, so nothing here depends on the clock, the network or the machine.
//
// Layout of the repository this file sits in:
//   game/        the game itself: index.html plus src/*.js, static files, no build step
//   screenshots/ 3 or 4 real renders of the game, the first by name the cover
//   vendor/makefun-game.ts   the kit's dossier library, copied unchanged
//   main.ts      this file
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The whole game, exactly as it ships in the repository.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

// Refuse to hand in a game that cannot open: the gate would refuse it anyway, and a loud
// failure here is worth more than a silent empty entry.
if (!existsSync(join(out, 'game', 'index.html'))) {
  throw new Error('Turkey Run: game/index.html is missing from the repository');
}

// The screenshots, exactly as they were taken from the game's own code.
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The dossier: the judge's view of the game, built by the kit's library from what is in
// /output, with the scorer's own caps so the entry is refused here rather than at the gate.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
