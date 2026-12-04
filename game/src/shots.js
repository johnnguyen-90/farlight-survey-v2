// Staged scenes for the screenshots (?shot=start|play|end, seed fixed).
// Each scene is deterministic: the autopilot flies a fixed amount of game
// time from launch, so the same seed always renders the same frame.

import { CFG } from './config.js';
import { createGame, launch, stepGame } from './game.js';
import { createPilot, pilotStep } from './pilot.js';
import { createShip } from './ship.js';
import { buildWorld, chartedCount } from './world.js';

// How long (game seconds) the autopilot flies before each shot is taken.
export const SHOT_PLAN = {
  start: { seconds: 0, phase: 'title' },
  play: { seconds: 57, phase: 'playing' },
  end: { seconds: 400, phase: 'won' },
};

export function buildShotScene(shot, seed) {
  const world = buildWorld(seed);
  const ship = createShip(world);
  const game = createGame(seed);
  game.staged = true; // staged scene: prompts render steadily, not blinking
  const plan = SHOT_PLAN[shot] || SHOT_PLAN.start;

  if (plan.phase === 'title') {
    // Title over the home system: park the camera on the station area.
    game.phase = 'title';
    game.time = 6; // blink phase for the launch prompt
    return { game, world, ship };
  }

  launch(game, world, ship);
  const pilot = createPilot();
  const steps = Math.floor(plan.seconds / CFG.step);
  for (let i = 0; i < steps; i++) {
    if (game.phase === 'won' || game.phase === 'lost') break;
    const ctrl = {
      thrust: false, left: false, right: false, brake: false,
      scan: false, survey: false,
      buy1: false, buy2: false, buy3: false, buy4: false,
    };
    pilotStep(pilot, game, world, ship, ctrl);
    stepGame(game, world, ship, ctrl, CFG.step);
  }

  if (shot === 'play') {
    // Frame the shot: make sure the ship is mid-flight toward a site with
    // a real log behind it. If the pilot already won early (it should not
    // in 57 s), fall back to the title scene rather than a wrong frame.
    if (game.phase !== 'playing') {
      game.phase = 'title';
      game.time = 6;
    }
  }
  if (shot === 'end' && game.phase !== 'won') {
    // Keep flying until the chart completes (bounded).
    const extra = Math.floor(500 / CFG.step);
    for (let i = 0; i < extra; i++) {
      if (game.phase === 'won' || game.phase === 'lost') break;
      const ctrl = {
        thrust: false, left: false, right: false, brake: false,
        scan: false, survey: false,
        buy1: false, buy2: false, buy3: false, buy4: false,
      };
      pilotStep(pilot, game, world, ship, ctrl);
      stepGame(game, world, ship, ctrl, CFG.step);
    }
  }
  return { game, world, ship };
}

export function shotInfo(game, world, ship) {
  return {
    phase: game.phase,
    charted: chartedCount(world),
    time: game.time,
    logEntries: game.log.length,
    data: Math.round(ship.data),
    credits: Math.round(ship.credits),
    fuel: Math.round(ship.fuel),
    hull: Math.round(ship.hull),
  };
}
