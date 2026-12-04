// The Vess Cluster: Kestrel Station, the star Vess Prime, 12 typed survey
// sites, drifting rocks and a starfield backdrop — all placed from the seed.

import { CFG } from './config.js';
import { makeRng } from './random.js';

// The twelve site types, in the order they are placed. Each has its own
// colour, size and survey flavour (see discoveries.js).
export const SITE_TYPES = [
  { id: 'ocean',   name: 'Ocean World',     color: '#3fa9e0', radius: 150 },
  { id: 'jungle',  name: 'Jungle World',    color: '#4fc46a', radius: 140 },
  { id: 'desert',  name: 'Desert World',    color: '#e0b25a', radius: 135 },
  { id: 'ice',     name: 'Ice World',       color: '#bfe8f5', radius: 130 },
  { id: 'lava',    name: 'Lava World',      color: '#e05a2a', radius: 145 },
  { id: 'giant',   name: 'Gas Giant',       color: '#d9a06a', radius: 260 },
  { id: 'ringed',  name: 'Ringed World',    color: '#c9a8e8', radius: 150 },
  { id: 'barren',  name: 'Barren Rock',     color: '#9a938a', radius: 110 },
  { id: 'derelict',name: 'Derelict Station',color: '#8fa3b8', radius: 120 },
  { id: 'ruins',   name: 'Ancient Ruins',   color: '#7fd4c0', radius: 130 },
  { id: 'comet',   name: 'Comet',           color: '#9fd8ff', radius: 95 },
  { id: 'anomaly', name: 'Void Anomaly',    color: '#b06ae0', radius: 140 },
];

const SITE_NAMES = [
  'AURELIA', 'BELRA', 'CINDRA', 'DRAVO', 'ELMIRA', 'FENRIR',
  'GALLIA', 'HALDOR', 'IRENE', 'JOVAN', 'KELDA', 'LYRA',
];

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const star = { x: 0, y: 0, radius: 320, name: 'VESS PRIME' };
  const stationAngle = rng.angle();
  const station = {
    x: Math.cos(stationAngle) * CFG.stationOrbit,
    y: Math.sin(stationAngle) * CFG.stationOrbit,
    radius: 70,
    name: 'KESTREL STATION',
  };

  // Place the 12 sites on rings 1,050–4,100 out, each at least 860 from
  // every other site and clear of the station and the star.
  const sites = [];
  for (let i = 0; i < SITE_TYPES.length; i++) {
    const type = SITE_TYPES[i];
    let x = 0, y = 0, ok = false, tries = 0;
    while (!ok && tries < 400) {
      tries++;
      const a = rng.angle();
      const r = rng.range(CFG.siteRingMin, CFG.siteRingMax);
      x = Math.cos(a) * r;
      y = Math.sin(a) * r;
      ok = dist(x, y, station.x, station.y) > 700
        && Math.hypot(x, y) > CFG.siteRingMin
        && sites.every(s => dist(x, y, s.x, s.y) >= CFG.siteMinGap);
    }
    sites.push({
      index: i,
      type: type.id,
      name: SITE_NAMES[i],
      color: type.color,
      radius: type.radius,
      x, y,
      charted: false,
      scanned: false,
      scanHint: null,
      finding: null,
    });
  }

  // Drifting rocks — a slow hazard field across the whole cluster.
  const rocks = [];
  for (let i = 0; i < CFG.rockCount; i++) {
    const a = rng.angle();
    const r = rng.range(500, CFG.clusterRadius);
    const dir = rng.angle();
    const sp = rng.range(CFG.rockSpeedMin, CFG.rockSpeedMax);
    rocks.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      vx: Math.cos(dir) * sp,
      vy: Math.sin(dir) * sp,
      radius: rng.range(14, 34),
      rot: rng.angle(),
      spin: rng.range(-0.4, 0.4),
      seed: rng.next(),
    });
  }

  // Backdrop stars, fixed in world space so parallax reads as depth.
  const backdrop = [];
  for (let i = 0; i < 420; i++) {
    const a = rng.angle();
    const r = Math.sqrt(rng.next()) * (CFG.clusterRadius + 800);
    backdrop.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      size: rng.range(0.6, 2.2),
      tw: rng.range(0, Math.PI * 2),
      tint: rng.pick(['#ffffff', '#cfe4ff', '#ffe9c4', '#ffd2d2']),
    });
  }
  // A few distant nebula blobs for colour.
  const nebulae = [];
  for (let i = 0; i < 9; i++) {
    const a = rng.angle();
    const r = rng.range(1200, CFG.clusterRadius);
    nebulae.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      radius: rng.range(500, 1100),
      color: rng.pick(['#1d3a6e', '#4a235a', '#173d33', '#5a2a1d']),
    });
  }

  return { seed, star, station, sites, rocks, backdrop, nebulae };
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function siteByIndex(world, i) {
  return world.sites[i];
}

export function unchartedSites(world) {
  return world.sites.filter(s => !s.charted);
}

export function chartedCount(world) {
  return world.sites.filter(s => s.charted).length;
}
