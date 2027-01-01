// Balance probe: lets the computer play the player's side of each level and reports how it goes.
// Usage: node tools/balance.mjs [levelId ...] [--difficulty=normal] [--runs=3] [--minutes=20]
import { createAI } from '../sim/ai.js';
import { LEVELS, levelById, levelConfig } from '../sim/levels.js';
import { createMatch, step } from '../sim/match.js';
import { evaluate } from '../sim/campaign.js';

const args = process.argv.slice(2);
const option = (name, fallback) => args.find(a => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const ids = args.filter(a => /^\d+$/.test(a)).map(Number);
const difficulty = option('difficulty', 'normal');
const runs = Number(option('runs', 3));
const minutes = Number(option('minutes', 20));

for (const level of ids.length ? ids.map(levelById) : LEVELS) {
  const results = [];
  const started = Date.now();
  for (let run = 0; run < runs; run++) {
    const config = levelConfig(level);
    config.seed += run * 101;
    const match = createMatch(config);
    const ais = match.teams.map((team, i) => createAI({ difficulty: i === 0 ? difficulty : team.difficulty, seed: config.seed + i }));
    let ticks = 0;
    while (!match.result && ticks < 60 * 60 * minutes) {
      step(match, ais[match.turn.team].input(match, 1 / 60));
      ticks++;
    }
    const outcome = evaluate(match, level);
    results.push({ won: outcome.won, stars: outcome.stars, reason: match.result?.reason ?? 'unfinished', round: match.round, turns: match.turn.number });
  }
  const wins = results.filter(r => r.won).length;
  const reasons = [...new Set(results.map(r => r.reason))].join('/');
  console.log(`${String(level.id).padStart(2)} ${level.name.padEnd(16)} ${level.objective.kind.padEnd(9)} wins ${wins}/${runs}  stars ${results.map(r => r.stars).join('')}  rounds ${results.map(r => r.round).join(',')}  ${reasons}  (${((Date.now() - started) / 1000).toFixed(1)}s)`);
}
