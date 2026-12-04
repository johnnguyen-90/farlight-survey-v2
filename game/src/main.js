// FARLIGHT SURVEY — boot + the one fixed-step loop.
// URL params: ?seed=N (default 1), ?shot=start|play|end (staged scenes
// for the screenshots). Everything else is the live game.

import { CFG } from './config.js';
import { createAudio, engineHum, sfx, toggleMute } from './audio.js';
import { createGame, launch, PHASE, stepGame } from './game.js';
import { bindInput, consumeFlag, createControls } from './input.js';
import { createPilot, pilotStep } from './pilot.js';
import { render } from './render.js';
import { buildShotScene, shotInfo } from './shots.js';
import { createShip, maxFuel, maxHull } from './ship.js';
import { buildWorld, dist } from './world.js';

const BEST_KEY = 'farlight-survey-best-chart';

function parseParams() {
  const q = new URLSearchParams(window.location.search);
  const seed = Math.max(1, parseInt(q.get('seed') || '1', 10) || 1);
  const shot = q.get('shot');
  return { seed, shot: shot === 'start' || shot === 'play' || shot === 'end' ? shot : null };
}

function loadBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function saveBest(game) {
  try {
    const s = game.stats;
    if (!s || !s.won) return;
    const prev = loadBest();
    if (!prev || s.data > prev.data) {
      window.localStorage.setItem(BEST_KEY, JSON.stringify({
        charted: s.charted, data: s.data, time: s.time,
      }));
    }
  } catch (e) { /* storage unavailable — the game still plays */ }
}

function main() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const { seed, shot } = parseParams();

  let game, world, ship;
  if (shot) {
    const scene = buildShotScene(shot, seed);
    game = scene.game; world = scene.world; ship = scene.ship;
    game.bestChart = loadBest();
    // Staged scenes render once and hold still for the screenshot.
    render(ctx, game, world, ship, {});
    window.__farlightShot = shotInfo(game, world, ship);
    document.title = `FARLIGHT SURVEY — shot ${shot}`;
    return;
  }

  world = buildWorld(seed);
  ship = createShip(world);
  game = createGame(seed);
  game.bestChart = loadBest();

  const controls = createControls();
  const audio = createAudio();
  const pilot = createPilot();
  let usePilot = false; // hold P to let the autopilot fly (demo / testing)

  bindInput(canvas, controls, {
    onClick(sx, sy) {
      if (game.phase !== PHASE.PLAY) return;
      // Convert screen px to world coords at the current camera.
      const zoom = (game.scan.site || game.survey.site) ? CFG.camZoomNear : CFG.camZoom;
      const camX = ship.x - CFG.viewW / 2 / zoom;
      const camY = ship.y - CFG.viewH / 2 / zoom;
      const wx = camX + sx / zoom;
      const wy = camY + sy / zoom;
      // Clicking a site targets the site; anywhere else lays a course.
      let target = { x: wx, y: wy };
      for (const site of world.sites) {
        if (dist(wx, wy, site.x, site.y) < site.radius + 60) {
          target = { x: site.x, y: site.y, siteIndex: site.index };
          break;
        }
      }
      game.course = target;
    },
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP') usePilot = !usePilot;
  });

  let last = performance.now();
  let acc = 0;
  let prevPhase = game.phase;
  let prevLogLen = 0;
  let prevDocked = false;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    if (consumeFlag(controls, 'launch') && game.phase === PHASE.TITLE) {
      launch(game, world, ship);
    }
    if (consumeFlag(controls, 'restart') && (game.phase === PHASE.WON || game.phase === PHASE.LOST)) {
      world = buildWorld(seed);
      ship = createShip(world);
      game = createGame(seed);
      game.bestChart = loadBest();
      prevPhase = game.phase;
      prevLogLen = 0;
    }
    if (consumeFlag(controls, 'mute')) toggleMute(audio);

    if (game.phase === PHASE.PLAY) {
      acc += dt;
      while (acc >= CFG.step) {
        acc -= CFG.step;
        if (usePilot) {
          pilotStep(pilot, game, world, ship, controls);
        }
        stepGame(game, world, ship, controls, CFG.step);
        // One-shot buy flags are consumed by stepGame; clear leftovers.
        controls.buy1 = controls.buy2 = controls.buy3 = controls.buy4 = false;
      }
      // Sound cues on state changes.
      if (game.phase !== prevPhase) {
        if (game.phase === PHASE.WON) { sfx(audio, 'fanfare'); saveBest(game); }
        if (game.phase === PHASE.LOST) sfx(audio, 'lose');
      }
      if (game.log.length > prevLogLen) {
        const lastLine = game.log[game.log.length - 1].text;
        if (lastLine.startsWith('SCAN')) sfx(audio, 'scan');
        else if (lastLine.startsWith('SURVEY')) sfx(audio, 'discovery');
        else if (lastLine.includes('Rock impact')) sfx(audio, 'impact');
        else if (lastLine.startsWith('Fitted')) sfx(audio, 'till');
        else if (lastLine.startsWith('Docked')) sfx(audio, 'dock');
        else if (lastLine.includes('Scooping')) sfx(audio, 'scoop');
      }
      prevLogLen = game.log.length;
      prevPhase = game.phase;
      engineHum(audio, ship.thrusting);
    } else {
      // Title screen clock drives the blinking launch prompt.
      game.time += dt;
    }

    render(ctx, game, world, ship, {});
  }
  requestAnimationFrame(frame);
}

main();
