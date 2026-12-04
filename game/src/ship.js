// The survey ship Farlight: state and thrust–drift physics.
// Pure simulation — no DOM, no canvas — so the headless tests drive it
// through exactly the same step the browser runs.

import { CFG } from './config.js';

export function createShip(world) {
  // Start parked just off Kestrel Station, nose pointing at the cluster.
  const sx = world.station.x + 140;
  const sy = world.station.y + 60;
  return {
    x: sx, y: sy,
    vx: 0, vy: 0,
    angle: Math.atan2(-sy, -sx) + Math.PI, // roughly outward
    fuel: CFG.fuelMax,
    hull: CFG.hullMax,
    data: 0,
    credits: CFG.creditsStart,
    refits: [],
    rockCooldown: 0,
    docked: false,
    scooping: false,
    thrusting: false,
    distance: 0,
  };
}

export function maxFuel(ship) {
  return CFG.fuelMax + (ship.refits.includes('tank') ? CFG.tankBonus : 0);
}

export function maxHull(ship) {
  return CFG.hullMax + (ship.refits.includes('plating') ? CFG.platingBonus : 0);
}

export function thrustPower(ship) {
  return CFG.thrustAccel * (ship.refits.includes('engine') ? CFG.engineThrustMult : 1);
}

export function fuelBurnRate(ship) {
  return CFG.fuelBurnThrust * (ship.refits.includes('engine') ? CFG.engineBurnMult : 1);
}

// One fixed step. `ctrl` is { thrust, left, right, brake } booleans.
export function stepShip(ship, ctrl, dt) {
  ship.thrusting = false;
  if (ctrl.left) ship.angle -= CFG.turnRate * dt;
  if (ctrl.right) ship.angle += CFG.turnRate * dt;

  if (ctrl.thrust && ship.fuel > 0) {
    const a = thrustPower(ship);
    ship.vx += Math.cos(ship.angle) * a * dt;
    ship.vy += Math.sin(ship.angle) * a * dt;
    ship.fuel = Math.max(0, ship.fuel - fuelBurnRate(ship) * dt);
    ship.thrusting = true;
  }
  if (ctrl.brake) {
    const damp = Math.exp(-CFG.brakeRate * dt);
    ship.vx *= damp;
    ship.vy *= damp;
  }
  // Gentle drag so a drift eventually settles.
  const drag = Math.exp(-CFG.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  // Cap speed.
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > CFG.maxSpeed) {
    ship.vx = ship.vx / sp * CFG.maxSpeed;
    ship.vy = ship.vy / sp * CFG.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.distance += sp * dt;

  // Life support sips fuel; the rim of the cluster bounces the ship back.
  ship.fuel = Math.max(0, ship.fuel - CFG.fuelBurnIdle * dt);
  const r = Math.hypot(ship.x, ship.y);
  const rim = CFG.clusterRadius + 400;
  if (r > rim) {
    const nx = ship.x / r, ny = ship.y / r;
    ship.x = nx * rim; ship.y = ny * rim;
    const dot = ship.vx * nx + ship.vy * ny;
    if (dot > 0) { ship.vx -= 2 * dot * nx; ship.vy -= 2 * dot * ny; }
  }

  if (ship.rockCooldown > 0) ship.rockCooldown -= dt;
  return ship;
}

export function speed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

export function hasRefit(ship, id) {
  return ship.refits.includes(id);
}

export function addRefit(ship, id) {
  if (!ship.refits.includes(id)) ship.refits.push(id);
  if (id === 'tank') ship.fuel = Math.min(maxFuel(ship), ship.fuel + CFG.tankBonus);
  if (id === 'plating') ship.hull = Math.min(maxHull(ship), ship.hull + CFG.platingBonus);
}
