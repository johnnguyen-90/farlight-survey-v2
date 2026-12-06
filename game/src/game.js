// FARLIGHT SURVEY — the rules: docking, scooping, scan/survey channels,
// hazards, refits, win/lose and the discovery log. Pure simulation; the
// renderer and the browser shell only read this state.

import { CFG } from './config.js';
import { makeRng } from './random.js';
import { chartedCount, dist, unchartedSites } from './world.js';
import { nextFreeRefit, refitById, rollFinding, scanHintFor } from './discoveries.js';
import { addRefit, maxFuel, maxHull, speed, stepShip } from './ship.js';

export const PHASE = { TITLE: 'title', PLAY: 'playing', WON: 'won', LOST: 'lost' };

export function createGame(seed) {
  const rng = makeRng(seed * 7919 + 13);
  return {
    seed,
    rng,
    phase: PHASE.TITLE,
    time: 0,            // seconds of play since launch
    log: [],            // { t, text } discovery log entries
    course: null,       // { x, y, siteIndex } or null
    scan: { site: null, progress: 0 },
    survey: { site: null, progress: 0 },
    effects: [],        // { kind, x, y, r, t0, text, sub } — render-only juice
                        // for scan/survey completions; never feeds the sim
    rockHits: 0,
    streak: 0,          // surveys chained since the last docking
    bestStreak: 0,      // longest chain this run
    refuelled: 0,
    scooped: 0,
    strandedTimer: 0,
    endReason: null,
    stats: null,
    bestChart: null,    // loaded from localStorage by main.js
  };
}

export function logLine(game, text) {
  game.log.push({ t: game.time, text });
  if (game.log.length > 40) game.log.shift();
}

export function launch(game, world, ship) {
  game.phase = PHASE.PLAY;
  game.time = 0;
  logLine(game, 'Farlight away from Kestrel Station. Chart all 12 sites of the Vess Cluster.');
  logLine(game, 'Fly to a site, hold E to scan it, hold F to survey it.');
}

// One fixed step. `ctrl` carries the shared controls shape from input.js.
export function stepGame(game, world, ship, ctrl, dt) {
  if (game.phase !== PHASE.PLAY) return;

  game.time += dt;

  // Retire spent visual effects (they live 1.4 s of game time).
  if (game.effects.length > 0) {
    game.effects = game.effects.filter(e => game.time - e.t0 < 1.4);
  }

  // --- steering toward a laid-in course ---------------------------------
  // A velocity controller: aim for a speed toward the target that shrinks
  // as the target nears (so the ship arrives slow), thrust while the
  // along-target speed is below it, brake while above it. This redirects
  // a wrong-way drift instead of freezing at a speed cap.
  if (game.course) {
    const dx = game.course.x - ship.x;
    const dy = game.course.y - ship.y;
    const d = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ctrl.left = diff < -0.06;
    ctrl.right = diff > 0.06;
    const speedCap = game.course.slow ? 150 : 260;
    const vWant = Math.min(speedCap, Math.max(45, d * 0.45));
    const vAlong = ship.vx * Math.cos(want) + ship.vy * Math.sin(want);
    const sp = Math.hypot(ship.vx, ship.vy);
    // If the velocity points well away from the target (a drift into orbit
    // around it), brake first — otherwise the ship circles forever.
    const offCourse = sp > 80 && vAlong < sp * 0.5;
    ctrl.thrust = Math.abs(diff) < 0.5 && vAlong < vWant && ship.fuel > 0;
    ctrl.brake = vAlong > vWant + 40 || vAlong < -60 || offCourse;
    if (d < 60) game.course = null;
  }

  stepShip(ship, ctrl, dt);

  // --- docking -----------------------------------------------------------
  const dStation = dist(ship.x, ship.y, world.station.x, world.station.y);
  const wasDocked = ship.docked;
  ship.docked = dStation < CFG.dockRange && speed(ship) < CFG.dockSpeed && ship.fuel >= 0;
  if (ship.docked && !wasDocked) {
    logLine(game, 'Docked at Kestrel Station. Refuelling and repairs underway — press 1-4 for refits.');
    // Docking ends the survey streak: the price of a safe refuel.
    if (game.streak >= 2) logLine(game, `Survey streak ×${game.streak} ends at the dock.`);
    game.streak = 0;
  }
  if (ship.docked) {
    const before = ship.fuel;
    ship.fuel = Math.min(maxFuel(ship), ship.fuel + CFG.refuelRate * dt);
    game.refuelled += ship.fuel - before;
    if (ship.hull < maxHull(ship)) {
      const want = Math.min(maxHull(ship) - ship.hull, CFG.repairRate * dt);
      const cost = want * CFG.repairCost;
      if (ship.credits >= cost) {
        ship.credits -= cost;
        ship.hull += want;
      }
    }
    // Buying refits at the till.
    for (const key of ['1', '2', '3', '4']) {
      if (ctrl['buy' + key]) {
        ctrl['buy' + key] = false;
        buyRefit(game, ship, key);
      }
    }
  }

  // --- gas-giant scooping ------------------------------------------------
  const giant = world.sites.find(s => s.type === 'giant');
  const dGiant = dist(ship.x, ship.y, giant.x, giant.y);
  ship.scooping = !ship.docked && dGiant > CFG.scoopBandMin && dGiant < CFG.scoopBandMax
    && speed(ship) < CFG.scoopMaxSpeed && ship.fuel < maxFuel(ship);
  if (ship.scooping) {
    const before = ship.fuel;
    ship.fuel = Math.min(maxFuel(ship), ship.fuel + CFG.scoopRate * dt);
    game.scooped += ship.fuel - before;
    if (game.scooped > 0 && game.scooped - CFG.scoopRate * dt <= 0) {
      logLine(game, 'Scooping the storm band — free fuel, straight from the giant.');
    }
  }

  // --- rocks -------------------------------------------------------------
  for (const rock of world.rocks) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
    const rr = Math.hypot(rock.x, rock.y);
    if (rr > CFG.clusterRadius + 500) {
      rock.x *= -0.98; rock.y *= -0.98; // wrap back into the field
    }
    if (ship.rockCooldown <= 0 && dist(ship.x, ship.y, rock.x, rock.y) < rock.radius + CFG.shipRadius) {
      ship.hull -= CFG.rockDamage;
      ship.rockCooldown = CFG.rockCooldown;
      game.rockHits++;
      // Shove the ship clear of the rock.
      const nx = (ship.x - rock.x) / (dist(ship.x, ship.y, rock.x, rock.y) || 1);
      const ny = (ship.y - rock.y) / (dist(ship.x, ship.y, rock.x, rock.y) || 1);
      ship.vx += nx * 60; ship.vy += ny * 60;
      logLine(game, `Rock impact! Hull down to ${Math.max(0, Math.round(ship.hull))}.`);
    }
  }

  // --- heat: the star and lava worlds ------------------------------------
  const dStar = dist(ship.x, ship.y, world.star.x, world.star.y);
  if (dStar < CFG.starHeatRange) {
    ship.hull -= CFG.starHeatDps * dt * (1 - (dStar - world.star.radius) / CFG.starHeatRange);
  }
  for (const site of world.sites) {
    if (site.type === 'lava' && dist(ship.x, ship.y, site.x, site.y) < CFG.lavaHeatRange + site.radius) {
      ship.hull -= CFG.lavaHeatDps * dt;
    }
  }

  // --- scan / survey channels -------------------------------------------
  updateChannels(game, world, ship, ctrl, dt);

  // --- win / lose --------------------------------------------------------
  if (chartedCount(world) >= 12) {
    endGame(game, world, ship, true, 'All 12 sites charted.');
    return;
  }
  if (ship.hull <= 0) {
    ship.hull = 0;
    endGame(game, world, ship, false, 'Hull failure — Farlight broke apart.');
    return;
  }
  // Stranded: dry tanks, adrift, nowhere to refuel.
  if (ship.fuel <= 0 && speed(ship) < 12 && !ship.docked && !ship.scooping) {
    game.strandedTimer += dt;
    if (game.strandedTimer > 6) {
      endGame(game, world, ship, false, 'Stranded adrift with dry tanks.');
      return;
    }
  } else {
    game.strandedTimer = 0;
  }
}

function updateChannels(game, world, ship, ctrl, dt) {
  const speedMult = ship.refits.includes('scanner') ? CFG.scannerTimeMult : 1;

  // Scan: hold E near an unscanned site.
  let scanSite = null;
  if (ctrl.scan) {
    let best = null, bestD = CFG.scanRange;
    for (const site of world.sites) {
      if (site.scanned || site.charted) continue;
      const d = dist(ship.x, ship.y, site.x, site.y) - site.radius;
      if (d < bestD) { best = site; bestD = d; }
    }
    scanSite = best;
  }
  if (scanSite && game.scan.site === scanSite) {
    game.scan.progress += dt / (CFG.scanTime * speedMult);
  } else {
    game.scan.site = scanSite;
    game.scan.progress = scanSite ? dt / (CFG.scanTime * speedMult) : 0;
  }
  if (game.scan.site && game.scan.progress >= 1) {
    const site = game.scan.site;
    site.scanned = true;
    site.scanHint = scanHintFor(site.type);
    game.scan.site = null;
    game.scan.progress = 0;
    game.effects.push({
      kind: 'scan', x: site.x, y: site.y, r: site.radius, t0: game.time,
      text: 'SCANNED', sub: '',
    });
    logLine(game, `SCAN ${site.name}: ${site.scanHint}`);
  }

  // Survey: hold F near a scanned, uncharted site.
  let surveySite = null;
  if (ctrl.survey) {
    let best = null, bestD = CFG.surveyRange;
    for (const site of world.sites) {
      if (!site.scanned || site.charted) continue;
      const d = dist(ship.x, ship.y, site.x, site.y) - site.radius;
      if (d < bestD) { best = site; bestD = d; }
    }
    surveySite = best;
  }
  if (surveySite && game.survey.site === surveySite) {
    game.survey.progress += dt / (CFG.surveyTime * speedMult);
  } else {
    game.survey.site = surveySite;
    game.survey.progress = surveySite ? dt / (CFG.surveyTime * speedMult) : 0;
  }
  if (game.survey.site && game.survey.progress >= 1) {
    completeSurvey(game, world, ship, game.survey.site);
    game.survey.site = null;
    game.survey.progress = 0;
  }
}

function completeSurvey(game, world, ship, site) {
  const finding = rollFinding(game.rng, site.type);
  site.charted = true;
  site.finding = finding;
  // Survey streak: each survey chained without docking pays a growing
  // data bonus — the push-your-luck call is whether to fly on low fuel
  // for the next site or dock and reset the streak to zero.
  game.streak += 1;
  game.bestStreak = Math.max(game.bestStreak, game.streak);
  const streakBonus = Math.min(CFG.streakBonusCap, CFG.streakBonusPer * game.streak);
  ship.data += CFG.dataPerSurvey + finding.data + streakBonus;
  ship.credits += finding.credits;
  ship.fuel = Math.min(maxFuel(ship), ship.fuel + finding.fuel);
  ship.hull = Math.max(0, ship.hull + finding.hull);
  let extra = '';
  if (finding.artifact) {
    const refit = nextFreeRefit(ship.refits);
    if (refit) {
      addRefit(ship, refit.id);
      extra = ` The artifact fits a free ${refit.name}!`;
    }
  }
  const n = chartedCount(world);
  // The reward moment gets a visual payoff in the renderer: a burst ring
  // and the gains floating up off the site (+DATA, then credits / hull).
  const dataGain = CFG.dataPerSurvey + finding.data + streakBonus;
  const sub = finding.credits > 0 ? `+${finding.credits}¢ salvage`
    : finding.hull < 0 ? `${finding.hull} hull` : '';
  game.effects.push({
    kind: 'survey', x: site.x, y: site.y, r: site.radius, t0: game.time,
    text: `+${dataGain} DATA`, sub, streak: game.streak,
  });
  logLine(game, `SURVEY ${site.name} (${n}/12): ${finding.text}${extra}`);
}

export function buyRefit(game, ship, key) {
  const refit = CFG.refits.find(r => r.key === key);
  if (!refit) return false;
  if (ship.refits.includes(refit.id)) {
    logLine(game, `${refit.name} already fitted.`);
    return false;
  }
  if (ship.credits < refit.cost) {
    logLine(game, `Not enough credits for ${refit.name} (${refit.cost}¢).`);
    return false;
  }
  ship.credits -= refit.cost;
  addRefit(ship, refit.id);
  logLine(game, `Fitted ${refit.name} (${refit.desc}).`);
  return true;
}

function endGame(game, world, ship, won, reason) {
  game.phase = won ? PHASE.WON : PHASE.LOST;
  game.endReason = reason;
  game.stats = {
    won,
    charted: chartedCount(world),
    time: game.time,
    data: Math.round(ship.data),
    credits: Math.round(ship.credits),
    fuel: Math.round(ship.fuel),
    hull: Math.round(ship.hull),
    distance: Math.round(ship.distance),
    rockHits: game.rockHits,
    streak: game.streak,
    bestStreak: game.bestStreak,
    refuelled: Math.round(game.refuelled),
    scooped: Math.round(game.scooped),
    refits: [...ship.refits],
  };
  logLine(game, won ? `CHART COMPLETE — ${reason}` : `MISSION LOST — ${reason}`);
}

// Deterministic digest of everything that matters, for the replay test.
export function digest(game, world, ship) {
  const parts = [
    game.phase,
    game.time.toFixed(3),
    Math.round(ship.x * 100), Math.round(ship.y * 100),
    Math.round(ship.vx * 100), Math.round(ship.vy * 100),
    Math.round(ship.fuel * 100), Math.round(ship.hull * 100),
    Math.round(ship.data), Math.round(ship.credits),
    chartedCount(world),
    game.log.length,
    game.rockHits,
  ];
  return parts.join('|');
}

export function nearestUncharted(world, ship) {
  let best = null, bestD = Infinity;
  for (const site of unchartedSites(world)) {
    const d = dist(ship.x, ship.y, site.x, site.y);
    if (d < bestD) { best = site; bestD = d; }
  }
  return best;
}
