// The autopilot: it really plays FARLIGHT SURVEY — flies to sites, scans,
// surveys, docks to refuel and repair, buys refits, and wins. The staged
// screenshots and the headless tests both drive the game through this file,
// so the pilot has to be good enough to chart 12/12 on any seed.

import { CFG } from './config.js';
import { dist } from './world.js';
import { nearestUncharted } from './game.js';
import { maxFuel, maxHull, speed } from './ship.js';

const WORK_STANDOFF = 150;    // hold this far outside a site's edge

export function createPilot() {
  return { mode: 'travel', dockedWait: 0 };
}

// Fill `ctrl` (and game.course) for one tick. Called before stepGame.
export function pilotStep(pilot, game, world, ship, ctrl) {
  ctrl.thrust = false; ctrl.left = false; ctrl.right = false; ctrl.brake = false;
  ctrl.scan = false; ctrl.survey = false;
  ctrl.buy1 = false; ctrl.buy2 = false; ctrl.buy3 = false; ctrl.buy4 = false;

  if (game.phase !== 'playing') return;

  const target = nearestUncharted(world, ship);
  const dStation = dist(ship.x, ship.y, world.station.x, world.station.y);

  // --- refuel / repair: stay parked at the till until topped up ---------
  if (ship.docked) {
    const needFuel = ship.fuel < maxFuel(ship) - 1;
    const needHull = ship.hull < maxHull(ship) - 1;
    if (needFuel || needHull) {
      ctrl.brake = true; // hold still on the dock
      pilot.mode = 'refuel';
      return;
    }
    // Topped up: buy the cheapest refit we can still afford, one at a time.
    const affordable = CFG.refits.find(r => !ship.refits.includes(r.id) && ship.credits >= r.cost);
    if (affordable) {
      ctrl['buy' + affordable.key] = true;
      ctrl.brake = true;
      return;
    }
    pilot.mode = 'travel';
    // fall through: leave the station for the next site
  }

  // --- low fuel or battered hull: go home, stay in dock mode until docked.
  // The fuel trigger grows with distance: a long way home needs a margin.
  const fuelNeed = 55 + dStation / 100;
  if (ship.fuel < fuelNeed || ship.hull < 40 || pilot.mode === 'dock') {
    if (!ship.docked) {
      pilot.mode = 'dock';
      if (dStation > CFG.dockRange) {
        // Course in slowly; the course steering caps approach speed,
        // so the ship arrives slow enough to dock.
        setCourse(game, ship, world.station.x, world.station.y, 60, true);
      } else {
        // Inside dock range but too fast: kill velocity and drift in.
        game.course = null;
        holdStill(ship, ctrl);
      }
      return;
    }
    // Docked: the branch above handles refuel / refits.
  }

  if (!target) { ctrl.brake = true; return; }

  // --- work a site: hold still just outside it, scan, then survey -------
  const dSite = dist(ship.x, ship.y, target.x, target.y) - target.radius;
  if (dSite < WORK_STANDOFF + 40) {
    game.course = null;
    pilot.mode = 'work';
    holdStill(ship, ctrl);
    if (!target.scanned) ctrl.scan = true;
    else if (!target.charted) ctrl.survey = true;
    return;
  }

  // --- travel: course to a standoff point off the site's near edge -------
  pilot.mode = 'travel';
  const nx = (ship.x - target.x) / (dist(ship.x, ship.y, target.x, target.y) || 1);
  const ny = (ship.y - target.y) / (dist(ship.x, ship.y, target.x, target.y) || 1);
  const px = target.x + nx * (target.radius + WORK_STANDOFF);
  const py = target.y + ny * (target.radius + WORK_STANDOFF);
  setCourse(game, ship, px, py, 0);
}

function setCourse(game, ship, x, y, slack, slow) {
  // Re-aim the course only when the target moved meaningfully, so the
  // steering in stepGame sees a stable point.
  if (!game.course || Math.hypot(game.course.x - x, game.course.y - y) > 120) {
    game.course = { x, y, siteIndex: -1, slow: !!slow };
  } else if (slow !== undefined) {
    game.course.slow = !!slow;
  }
}

function holdStill(ship, ctrl) {
  // Kill drift: point the nose against the velocity and burn, else brake.
  const sp = speed(ship);
  if (sp > 25) {
    const want = Math.atan2(-ship.vy, -ship.vx);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ctrl.left = diff < -0.08;
    ctrl.right = diff > 0.08;
    ctrl.thrust = Math.abs(diff) < 0.6 && ship.fuel > 0;
    ctrl.brake = Math.abs(diff) >= 0.6;
  } else {
    ctrl.brake = true;
  }
}
// Run a full headless game with the autopilot — implemented in the test
// harness (work/test.mjs), which owns the game/world constructors so this
// file stays free of an import cycle.
