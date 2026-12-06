// Canvas renderer — the whole look of FARLIGHT SURVEY: per-type site art,
// the star and station, the ship (haloed, so it reads at a glance), HUD,
// the objective line and channel banner, scan/survey completion bursts,
// the off-screen objective arrow, discovery log, minimap and the
// title / win / lose screens. Reads game state only; never mutates it.

import { CFG } from './config.js';
import { maxFuel, maxHull } from './ship.js';
import { chartedCount, dist } from './world.js';

const FONT = 'bold 13px "Segoe UI", system-ui, sans-serif';
const FONT_BIG = 'bold 15px "Segoe UI", system-ui, sans-serif';

export function render(ctx, game, world, ship, view) {
  const W = CFG.viewW, H = CFG.viewH;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, W, H);

  // Camera: follow the ship, zoomed in while working a site.
  const zoom = game.phase === 'playing'
    && (game.scan.site || game.survey.site) ? CFG.camZoomNear : CFG.camZoom;
  const camX = ship.x - W / 2 / zoom;
  const camY = ship.y - H / 2 / zoom;
  const toScreen = (x, y) => [(x - camX) * zoom, (y - camY) * zoom];

  drawBackdrop(ctx, world, camX, camY, zoom, game.time);
  drawStar(ctx, world, toScreen, zoom, game.time);
  drawStation(ctx, world, toScreen, zoom, game.time);
  for (const site of world.sites) drawSite(ctx, site, toScreen, zoom, game, game.time);
  for (const rock of world.rocks) drawRock(ctx, rock, toScreen, zoom, game.time);
  if (game.course) drawCourse(ctx, game, ship, toScreen, zoom);
  if (game.phase !== 'title') drawShip(ctx, ship, toScreen, zoom, game.time);
  if (game.phase === 'playing') {
    drawEffects(ctx, game, toScreen, zoom);
    drawTargetArrow(ctx, game, world, ship, toScreen);
  }

  drawHud(ctx, game, world, ship);
  drawLog(ctx, game);
  drawMinimap(ctx, game, world, ship);
  if (game.phase === 'title') drawTitle(ctx, game, world, ship);
  if (game.phase === 'won') drawEnd(ctx, game, true);
  if (game.phase === 'lost') drawEnd(ctx, game, false);
}

// --- backdrop ------------------------------------------------------------

function drawBackdrop(ctx, world, camX, camY, zoom, t) {
  for (const n of world.nebulae) {
    const sx = (n.x - camX) * zoom, sy = (n.y - camY) * zoom;
    const r = n.radius * zoom;
    if (sx < -r || sx > CFG.viewW + r || sy < -r || sy > CFG.viewH + r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(4,6,13,0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const s of world.backdrop) {
    const sx = (s.x - camX) * zoom, sy = (s.y - camY) * zoom;
    if (sx < 0 || sx > CFG.viewW || sy < 0 || sy > CFG.viewH) continue;
    const tw = 0.55 + 0.45 * Math.sin(t * 1.3 + s.tw);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.tint;
    ctx.fillRect(sx, sy, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, world, toScreen, zoom, t) {
  const [sx, sy] = toScreen(world.star.x, world.star.y);
  const r = world.star.radius * zoom;
  const pulse = 1 + 0.03 * Math.sin(t * 2);
  const g = ctx.createRadialGradient(sx, sy, r * 0.2, sx, sy, r * 2.4);
  g.addColorStop(0, 'rgba(255,214,120,0.85)');
  g.addColorStop(0.35, 'rgba(255,150,50,0.28)');
  g.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(sx, sy, r * 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd678';
  ctx.beginPath(); ctx.arc(sx, sy, r * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sx, sy, r * 0.72 * pulse, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'VESS PRIME', sx, sy - r - 14, '#ffcf7a');
}

function drawStation(ctx, world, toScreen, zoom, t) {
  const [sx, sy] = toScreen(world.station.x, world.station.y);
  const r = world.station.radius * zoom;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(t * 0.15);
  ctx.strokeStyle = '#7fb2e0';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#9fc6ee';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#cfe4ff';
  ctx.beginPath(); ctx.arc(sx, sy, r * 0.22, 0, Math.PI * 2); ctx.fill();
  // Docking ring.
  ctx.strokeStyle = 'rgba(127,178,224,0.5)';
  ctx.setLineDash([6, 6]);
  ctx.beginPath(); ctx.arc(sx, sy, CFG.dockRange * zoom, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  label(ctx, 'KESTREL STATION', sx, sy - r - 14, '#9fc6ee');
}

// --- sites ---------------------------------------------------------------

function drawSite(ctx, site, toScreen, zoom, game, t) {
  const [sx, sy] = toScreen(site.x, site.y);
  const r = Math.max(6, site.radius * zoom);
  if (sx < -r - 80 || sx > CFG.viewW + r + 80 || sy < -r - 80 || sy > CFG.viewH + r + 80) {
    // Still draw the label for off-screen charted sites? No — skip entirely.
    return;
  }
  ctx.save();
  ctx.translate(sx, sy);
  switch (site.type) {
    case 'ocean': {
      ctx.fillStyle = '#1c6ea8';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3fa9e0';
      ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.2, r * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.35, r * 0.3, r * 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0.4, 1.6); ctx.stroke();
      break;
    }
    case 'jungle': {
      ctx.fillStyle = '#1e7a38';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4fc46a';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#7fd4ff';
      ctx.lineWidth = Math.max(1, r * 0.08);
      ctx.beginPath(); ctx.moveTo(-r * 0.7, r * 0.4); ctx.quadraticCurveTo(0, 0, r * 0.6, -r * 0.5); ctx.stroke();
      break;
    }
    case 'desert': {
      ctx.fillStyle = '#c98f3d';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e0b25a';
      ctx.lineWidth = Math.max(1, r * 0.1);
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.arc(0, i * r * 0.55, r * 0.75, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      }
      ctx.fillStyle = '#8a5f22';
      ctx.beginPath(); ctx.arc(r * 0.3, -r * 0.3, r * 0.12, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'ice': {
      ctx.fillStyle = '#a8d4e6';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, r * 0.07);
      ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.2); ctx.lineTo(r * 0.2, r * 0.3); ctx.lineTo(r * 0.8, -r * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.3, r * 0.7); ctx.lineTo(r * 0.1, -r * 0.1); ctx.stroke();
      ctx.fillStyle = '#5a8fb0';
      ctx.beginPath(); ctx.arc(-r * 0.2, r * 0.25, r * 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'lava': {
      const glow = 0.7 + 0.3 * Math.sin(t * 3 + site.index);
      ctx.fillStyle = '#2a0f08';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = glow;
      ctx.strokeStyle = '#ff6a1f';
      ctx.lineWidth = Math.max(1.5, r * 0.09);
      ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.3); ctx.lineTo(0, 0); ctx.lineTo(r * 0.6, r * 0.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.2, -r * 0.8); ctx.lineTo(r * 0.5, -r * 0.1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.7); ctx.lineTo(r * 0.1, r * 0.2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#e05a2a';
      ctx.beginPath(); ctx.arc(-r * 0.35, r * 0.1, r * 0.22, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'giant': {
      ctx.fillStyle = '#b07a3e';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      const bands = ['#d9a06a', '#8a5a30', '#e8c08a', '#a06a35', '#d9a06a'];
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(-r, -r + (i * 2 * r) / bands.length, 2 * r, r * 0.28);
      });
      // The great storm eye.
      ctx.fillStyle = '#e8b07a';
      ctx.beginPath(); ctx.ellipse(r * 0.3, r * 0.25, r * 0.32, r * 0.18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a06a35';
      ctx.beginPath(); ctx.ellipse(r * 0.3, r * 0.25, r * 0.18, r * 0.1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // Scoop band.
      ctx.strokeStyle = 'rgba(217,160,106,0.4)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
    case 'ringed': {
      ctx.fillStyle = '#8a6ab0';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9a8e8';
      ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.2, r * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(220,200,255,0.75)';
      ctx.lineWidth = Math.max(2, r * 0.12);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.7, r * 0.45, -0.35, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(220,200,255,0.35)';
      ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.95, r * 0.55, -0.35, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'barren': {
      ctx.fillStyle = '#6e6862';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a453f';
      for (const [cx, cy, cr] of [[-0.3, -0.2, 0.22], [0.35, 0.3, 0.18], [0.1, -0.5, 0.12]]) {
        ctx.beginPath(); ctx.arc(cx * r, cy * r, cr * r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#c8c0b4';
      ctx.beginPath(); ctx.arc(-r * 0.45, r * 0.4, r * 0.1, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'derelict': {
      ctx.save();
      ctx.rotate(0.5 + site.index * 0.3);
      ctx.fillStyle = '#5a6a7a';
      ctx.fillRect(-r * 0.9, -r * 0.28, r * 1.8, r * 0.56);
      ctx.fillStyle = '#8fa3b8';
      ctx.fillRect(-r * 0.5, -r * 0.5, r * 0.5, r * 0.22);
      ctx.fillRect(r * 0.2, -r * 0.18, r * 0.35, r * 0.36);
      ctx.strokeStyle = '#3a4654';
      ctx.lineWidth = 2;
      ctx.strokeRect(-r * 0.9, -r * 0.28, r * 1.8, r * 0.56);
      ctx.fillStyle = 'rgba(255,80,60,0.8)';
      ctx.beginPath(); ctx.arc(-r * 0.7, 0, r * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }
    case 'ruins': {
      ctx.fillStyle = '#3d6a5e';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7fd4c0';
      ctx.lineWidth = Math.max(2, r * 0.1);
      for (const dx of [-0.45, 0, 0.45]) {
        ctx.beginPath(); ctx.arc(dx * r, r * 0.3, r * 0.3, Math.PI, 0); ctx.stroke();
      }
      ctx.fillStyle = '#bfe8dc';
      ctx.beginPath(); ctx.arc(0, -r * 0.35, r * 0.12, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'comet': {
      const g = ctx.createLinearGradient(-r * 3, 0, r, 0);
      g.addColorStop(0, 'rgba(159,216,255,0)');
      g.addColorStop(1, 'rgba(159,216,255,0.7)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-r * 3, -r * 0.5); ctx.lineTo(r, 0); ctx.lineTo(-r * 3, r * 0.5);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d8ecff';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7fb2e0';
      ctx.beginPath(); ctx.arc(-r * 0.15, -r * 0.1, r * 0.25, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'anomaly': {
      const swirl = 0.5 + 0.5 * Math.sin(t * 1.5 + site.index);
      ctx.strokeStyle = `rgba(176,106,224,${0.5 + swirl * 0.4})`;
      ctx.lineWidth = Math.max(2, r * 0.08);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, r * (0.35 + i * 0.25), t * 0.6 + i, t * 0.6 + i + Math.PI * 1.4);
        ctx.stroke();
      }
      ctx.fillStyle = '#1a0a2a';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e0b0ff';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2); ctx.fill();
      break;
    }
    default: break;
  }
  ctx.restore();

  // Outline: dashed gold while uncharted, solid green once charted.
  ctx.strokeStyle = site.charted ? '#5ad08a' : 'rgba(255,214,120,0.85)';
  ctx.lineWidth = site.charted ? 2 : 1.5;
  if (!site.charted) ctx.setLineDash([7, 5]);
  ctx.beginPath(); ctx.arc(sx, sy, r + 5, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);

  // Scan / survey progress ring.
  const active = game.scan.site === site ? game.scan.progress
    : game.survey.site === site ? game.survey.progress : 0;
  if (active > 0) {
    ctx.strokeStyle = game.survey.site === site ? '#5ad08a' : '#7fd4ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 12, -Math.PI / 2, -Math.PI / 2 + active * Math.PI * 2);
    ctx.stroke();
  }

  const status = site.charted ? 'CHARTED ✓' : site.scanned ? 'SCANNED' : 'UNCHARTED';
  const color = site.charted ? '#5ad08a' : site.scanned ? '#7fd4ff' : '#ffcf7a';
  label(ctx, `${site.name} · ${status}`, sx, sy + r + 22, color);
}

function drawRock(ctx, rock, toScreen, zoom, t) {
  const [sx, sy] = toScreen(rock.x, rock.y);
  const r = Math.max(2, rock.radius * zoom);
  if (sx < -r || sx > CFG.viewW + r || sy < -r || sy > CFG.viewH + r) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(rock.rot);
  ctx.fillStyle = '#7a7268';
  ctx.beginPath();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.75 + 0.25 * Math.sin(rock.seed * 20 + i * 2.3));
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a534a';
  ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.1, r * 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawCourse(ctx, game, ship, toScreen, zoom) {
  const [sx, sy] = toScreen(ship.x, ship.y);
  const [tx, ty] = toScreen(game.course.x, game.course.y);
  ctx.strokeStyle = 'rgba(255,214,120,0.8)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 8]);
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffcf7a';
  ctx.beginPath(); ctx.arc(tx, ty, 5, 0, Math.PI * 2); ctx.fill();
  const d = Math.round(dist(ship.x, ship.y, game.course.x, game.course.y));
  label(ctx, `COURSE · ${d}`, (sx + tx) / 2, (sy + ty) / 2 - 10, '#ffcf7a');
}

function drawShip(ctx, ship, toScreen, zoom, t) {
  const [sx, sy] = toScreen(ship.x, ship.y);
  const r = Math.max(7, CFG.shipRadius * zoom);
  // A soft halo + slow pulse ring, so the eye finds the one small ship in
  // a very large cluster at a glance.
  const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3.1);
  halo.addColorStop(0, 'rgba(127,212,255,0.20)');
  halo.addColorStop(1, 'rgba(127,212,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(sx, sy, r * 3.1, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(127,212,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(sx, sy, r * (1.7 + 0.18 * Math.sin(t * 3)), 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const fl = r * (0.9 + 0.5 * Math.sin(t * 30));
    const g = ctx.createLinearGradient(-r, 0, -r - fl, 0);
    g.addColorStop(0, 'rgba(255,200,90,0.95)');
    g.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, -r * 0.28); ctx.lineTo(-r - fl, 0); ctx.lineTo(-r * 0.9, r * 0.28);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = ship.rockCooldown > 0 && Math.floor(t * 12) % 2 === 0 ? '#ff8a7a' : '#e8eef5';
  ctx.beginPath();
  ctx.moveTo(r * 1.4, 0);
  ctx.lineTo(-r * 0.9, -r * 0.85);
  ctx.lineTo(-r * 0.45, 0);
  ctx.lineTo(-r * 0.9, r * 0.85);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3fa9e0';
  ctx.beginPath(); ctx.arc(r * 0.25, 0, r * 0.28, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (ship.scooping) label(ctx, 'SCOOPING…', sx, sy - r - 12, '#d9a06a');
  if (ship.docked) label(ctx, 'DOCKED', sx, sy - r - 12, '#9fc6ee');
}

// --- completion juice ------------------------------------------------------
// A scan or survey finishing is the game's reward beat: an expanding ring
// off the site and the gains floating up. Purely cosmetic — the effect
// records live in game state and are functions of game.time only, so a
// staged scene renders the identical frame on every run.

function drawEffects(ctx, game, toScreen, zoom) {
  for (const e of game.effects) {
    const age = game.time - e.t0;
    if (age < 0 || age > 1.4) continue;
    const p = age / 1.4;
    const [sx, sy] = toScreen(e.x, e.y);
    const color = e.kind === 'survey' ? '90,208,138' : '127,212,255';
    // Two rings: a fast bright one, a slower wider echo (surveys only).
    ctx.strokeStyle = `rgba(${color},${(1 - p) * 0.9})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, (e.r + 12 + p * 95) * zoom, 0, Math.PI * 2);
    ctx.stroke();
    if (e.kind === 'survey') {
      const p2 = Math.max(0, p - 0.18) / 0.82;
      ctx.strokeStyle = `rgba(${color},${(1 - p2) * 0.55})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, (e.r + 12 + p2 * 130) * zoom, 0, Math.PI * 2);
      ctx.stroke();
    }
    // The gains, floating up and fading.
    const ty = sy - e.r * zoom - 20 - p * 30;
    ctx.globalAlpha = Math.min(1, (1 - p) * 1.6);
    ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = e.kind === 'survey' ? '#5ad08a' : '#7fd4ff';
    ctx.fillText(e.text, sx, ty);
    if (e.sub) {
      ctx.font = FONT;
      ctx.fillStyle = e.sub.startsWith('+') ? '#ffcf7a' : '#ff8a7a';
      ctx.fillText(e.sub, sx, ty + 17);
    }
    // A live survey streak gets its own gold line under the gains.
    if (e.streak >= 2) {
      ctx.font = FONT;
      ctx.fillStyle = '#ffcf7a';
      ctx.fillText(`STREAK ×${e.streak}`, sx, ty + (e.sub ? 34 : 17));
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}

// --- off-screen objective arrow --------------------------------------------
// The cluster is wider than the camera: when the objective (the laid-in
// course, else the nearest uncharted site) is off-screen, a gold arrow on
// the screen edge points the way, with the range under it.

function drawTargetArrow(ctx, game, world, ship, toScreen) {
  let tx, ty, name;
  if (game.course) {
    tx = game.course.x; ty = game.course.y;
    const site = game.course.siteIndex >= 0 ? world.sites[game.course.siteIndex] : null;
    name = site ? site.name : 'COURSE';
  } else {
    let best = null, bestD = Infinity;
    for (const s of world.sites) {
      if (s.charted) continue;
      const d = dist(ship.x, ship.y, s.x, s.y);
      if (d < bestD) { best = s; bestD = d; }
    }
    if (!best) return;
    tx = best.x; ty = best.y; name = best.name;
  }
  const [sx, sy] = toScreen(tx, ty);
  const M = 64; // on-screen margin: inside this, no arrow is needed
  if (sx >= M && sx <= CFG.viewW - M && sy >= M && sy <= CFG.viewH - M) return;
  const cx = CFG.viewW / 2, cy = CFG.viewH / 2;
  const ang = Math.atan2(sy - cy, sx - cx);
  const ax = Math.max(44, Math.min(CFG.viewW - 44, sx));
  const ay = Math.max(64, Math.min(CFG.viewH - 44, sy));
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  ctx.fillStyle = '#ffcf7a';
  ctx.beginPath();
  ctx.moveTo(15, 0); ctx.lineTo(-9, -9); ctx.lineTo(-4, 0); ctx.lineTo(-9, 9);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  const d = Math.round(dist(ship.x, ship.y, tx, ty));
  label(ctx, `${name} · ${d}`, ax, ay + 26, '#ffcf7a');
}

// --- HUD / log / minimap -------------------------------------------------

function bar(ctx, x, y, w, labelText, value, max, color) {
  ctx.font = FONT_BIG;
  ctx.fillStyle = '#cfe0f5';
  ctx.textAlign = 'left';
  ctx.fillText(labelText, x, y + 12);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x + 62, y, w, 14);
  const frac = Math.max(0, Math.min(1, value / max));
  ctx.fillStyle = color;
  ctx.fillRect(x + 62, y, w * frac, 14);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(x + 62, y + 0.5, w, 13);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(value)}/${max}`, x + 62 + w + 52, y + 12);
  ctx.textAlign = 'left';
}

function drawHud(ctx, game, world, ship) {
  const W = CFG.viewW;
  ctx.fillStyle = 'rgba(4,8,18,0.72)';
  ctx.fillRect(0, 0, W, 46);
  ctx.strokeStyle = 'rgba(127,178,224,0.35)';
  ctx.beginPath(); ctx.moveTo(0, 46.5); ctx.lineTo(W, 46.5); ctx.stroke();
  const fuelColor = ship.fuel < 25 ? '#ff6a5a' : '#e8a13a';
  const hullColor = ship.hull < 30 ? '#ff6a5a' : '#5ad08a';
  bar(ctx, 16, 16, 150, 'FUEL', ship.fuel, maxFuel(ship), fuelColor);
  bar(ctx, 300, 16, 150, 'HULL', ship.hull, maxHull(ship), hullColor);
  ctx.font = FONT_BIG;
  ctx.fillStyle = '#cfe0f5';
  ctx.fillText(`DATA  ${Math.round(ship.data)}`, 584, 28);
  ctx.fillText(`CREDITS  ${Math.round(ship.credits)}¢`, 700, 28);
  ctx.fillText(`SITES  ${chartedCount(world)}/12`, 850, 28);
  ctx.fillStyle = '#8fa3b8';
  ctx.font = FONT;
  ctx.fillText(`SEED ${game.seed}   ${fmtTime(game.time)}`, 980, 28);
  ctx.fillText('M mute', 1190, 28);

  // Survey streak: a gold pill above the log while a streak is live —
  // the push-your-luck number, and what the next survey would pay.
  // Docking resets it to zero, so the pill only shows while it matters.
  if (game.phase === 'playing' && game.streak >= 2) {
    const nextBonus = Math.min(CFG.streakBonusCap, CFG.streakBonusPer * (game.streak + 1));
    const text = `SURVEY STREAK ×${game.streak}  ·  NEXT SURVEY +${nextBonus} DATA`;
    ctx.font = FONT_BIG;
    const w = ctx.measureText(text).width + 28;
    const px = 10, py = CFG.viewH - 16 - 6 * 19 - 44;
    ctx.fillStyle = 'rgba(4,8,18,0.72)';
    ctx.fillRect(px, py, w, 26);
    ctx.strokeStyle = 'rgba(255,207,122,0.55)';
    ctx.strokeRect(px + 0.5, py + 0.5, w, 26);
    ctx.fillStyle = '#ffcf7a';
    ctx.fillText(text, px + 14, py + 18);
  }

  // Docked shop: refit list.
  if (ship.docked && game.phase === 'playing') {
    ctx.fillStyle = 'rgba(4,8,18,0.85)';
    ctx.fillRect(16, 56, 300, 24 + CFG.refits.length * 22);
    ctx.strokeStyle = 'rgba(127,178,224,0.4)';
    ctx.strokeRect(16.5, 56.5, 300, 24 + CFG.refits.length * 22);
    ctx.font = FONT_BIG;
    ctx.fillStyle = '#ffcf7a';
    ctx.fillText('KESTREL TILL — press 1-4 to buy', 28, 76);
    ctx.font = FONT;
    CFG.refits.forEach((r, i) => {
      const owned = ship.refits.includes(r.id);
      ctx.fillStyle = owned ? '#5ad08a' : ship.credits >= r.cost ? '#cfe0f5' : '#7a8290';
      ctx.fillText(`[${r.key}] ${r.name} — ${r.cost}¢  ${r.desc}${owned ? '  ✓ FITTED' : ''}`, 28, 98 + i * 22);
    });
  }

  // Channel progress (scan / survey) as a centre banner.
  const active = game.scan.site ? { kind: 'SCANNING', p: game.scan.progress, site: game.scan.site }
    : game.survey.site ? { kind: 'SURVEYING', p: game.survey.progress, site: game.survey.site }
    : null;
  if (active) {
    const cx = W / 2;
    ctx.fillStyle = 'rgba(4,8,18,0.75)';
    ctx.fillRect(cx - 190, 60, 380, 34);
    ctx.strokeStyle = 'rgba(127,178,224,0.5)';
    ctx.strokeRect(cx - 190.5, 60.5, 380, 34);
    ctx.font = FONT_BIG;
    ctx.fillStyle = '#ffcf7a';
    ctx.textAlign = 'center';
    ctx.fillText(`${active.kind} ${active.site.name}…`, cx, 74);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(cx - 170, 82, 340, 6);
    ctx.fillStyle = '#7fd4ff';
    ctx.fillRect(cx - 170, 82, 340 * Math.min(1, active.p), 6);
    ctx.textAlign = 'left';
  } else if (game.phase === 'playing') {
    // No channel running: the same slot carries the objective line — the
    // one next step, in plain words, so a first-time pilot is never left
    // wondering what to do. It also keeps the staged play frame honest.
    const guide = guideText(game, world, ship);
    if (guide) {
      const cx = W / 2;
      ctx.font = FONT_BIG;
      const w = Math.min(W - 80, ctx.measureText(guide).width + 44);
      ctx.fillStyle = 'rgba(4,8,18,0.66)';
      ctx.fillRect(cx - w / 2, 58, w, 30);
      ctx.strokeStyle = 'rgba(255,207,122,0.4)';
      ctx.strokeRect(cx - w / 2 + 0.5, 58.5, w, 30);
      ctx.fillStyle = '#ffcf7a';
      ctx.textAlign = 'center';
      ctx.fillText(guide, cx, 79);
      ctx.textAlign = 'left';
    }
  }
}

// The next step, from state: work a site in range first, then a fuel
// warning, then the laid-in course, then how to lay one in.
function guideText(game, world, ship) {
  if (ship.docked) return null;
  for (const s of world.sites) {
    if (!s.scanned && !s.charted && dist(ship.x, ship.y, s.x, s.y) - s.radius < CFG.scanRange) {
      return `HOLD [E] TO SCAN ${s.name}`;
    }
  }
  for (const s of world.sites) {
    if (s.scanned && !s.charted && dist(ship.x, ship.y, s.x, s.y) - s.radius < CFG.surveyRange) {
      return `HOLD [F] TO SURVEY ${s.name}`;
    }
  }
  if (ship.fuel < 30) {
    return 'FUEL LOW — DOCK AT KESTREL STATION, OR SCOOP THE GAS GIANT’S STORM BAND';
  }
  if (game.course) {
    const site = game.course.siteIndex >= 0 ? world.sites[game.course.siteIndex] : null;
    const d = Math.round(dist(ship.x, ship.y, game.course.x, game.course.y));
    return site ? `COURSE SET — ${site.name} · ${d}` : `COURSE SET · ${d} TO GO`;
  }
  let best = null, bestD = Infinity;
  for (const s of world.sites) {
    if (s.charted) continue;
    const d = dist(ship.x, ship.y, s.x, s.y);
    if (d < bestD) { best = s; bestD = d; }
  }
  if (!best) return null;
  if (chartedCount(world) === 0) {
    return 'CLICK A GOLD-RINGED SITE TO LAY IN A COURSE — OR FLY WITH [W] [A] [D]';
  }
  return `NEXT SITE ${best.name} · ${Math.round(bestD)} — CLICK IT TO LAY IN A COURSE`;
}

function drawLog(ctx, game) {
  const entries = game.log.slice(-6);
  if (entries.length === 0) return;
  ctx.font = FONT;
  const x = 16, y0 = CFG.viewH - 16 - entries.length * 19;
  ctx.fillStyle = 'rgba(4,8,18,0.66)';
  const w = 560;
  ctx.fillRect(x - 6, y0 - 16, w, entries.length * 19 + 10);
  entries.forEach((e, i) => {
    ctx.fillStyle = i === entries.length - 1 ? '#ffffff' : '#9fb2c8';
    const line = `${fmtTime(e.t)}  ${e.text}`;
    ctx.fillText(line.length > 92 ? line.slice(0, 89) + '…' : line, x, y0 + i * 19);
  });
}

function drawMinimap(ctx, game, world, ship) {
  const size = 150, x0 = CFG.viewW - size - 16, y0 = CFG.viewH - size - 16;
  const scale = size / (2 * (CFG.clusterRadius + 500));
  const px = (wx) => x0 + size / 2 + wx * scale;
  const py = (wy) => y0 + size / 2 + wy * scale;
  ctx.fillStyle = 'rgba(4,8,18,0.72)';
  ctx.fillRect(x0, y0, size, size);
  ctx.strokeStyle = 'rgba(127,178,224,0.45)';
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, size, size);
  ctx.fillStyle = '#ffd678';
  ctx.beginPath(); ctx.arc(px(0), py(0), 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9fc6ee';
  ctx.fillRect(px(world.station.x) - 2, py(world.station.y) - 2, 4, 4);
  for (const site of world.sites) {
    ctx.fillStyle = site.charted ? '#5ad08a' : '#ffcf7a';
    ctx.beginPath(); ctx.arc(px(site.x), py(site.y), site.charted ? 2.5 : 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px(ship.x), py(ship.y), 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath(); ctx.arc(px(ship.x), py(ship.y), 5.5, 0, Math.PI * 2); ctx.stroke();
  ctx.font = FONT;
  ctx.fillStyle = '#8fa3b8';
  ctx.fillText('VESS CLUSTER', x0, y0 - 6);
}

// --- screens --------------------------------------------------------------

function drawTitle(ctx, game, world, ship) {
  const W = CFG.viewW, H = CFG.viewH;
  ctx.fillStyle = 'rgba(2,4,10,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf7a';
  ctx.font = 'bold 54px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('FARLIGHT SURVEY', W / 2, 118);
  ctx.fillStyle = '#cfe0f5';
  ctx.font = 'bold 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('CHART THE VESS CLUSTER', W / 2, 152);
  ctx.font = FONT_BIG;
  ctx.fillStyle = '#9fb2c8';
  ctx.fillText('Pilot the survey ship Farlight. Twelve sites. One cluster. Bring the chart home.', W / 2, 182);

  const bx = W / 2 - 330, by = 212, bw = 660, bh = 330;
  ctx.fillStyle = 'rgba(4,8,18,0.88)';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = 'rgba(127,178,224,0.5)';
  ctx.strokeRect(bx + 0.5, by + 0.5, bw, bh);
  ctx.textAlign = 'left';
  ctx.font = FONT_BIG;
  const lines = [
    ['FLY', '[W] thrust   [A]/[D] turn   [S] brake   — or click the map to lay in a course'],
    ['SCAN', 'Fly close, hold [E] — the log tells you what a survey might find'],
    ['SURVEY', 'Hold [F] to chart the site: data, salvage, fuel — chain surveys for a streak bonus; docking ends it.'],
    ['FUEL', 'Dock at Kestrel Station to refuel & repair, or scoop a gas giant’s storm band'],
    ['REFITS', 'Spend credits at the station till: tank, thrusters, scanner, hull plating'],
    ['DANGER', 'Rocks dent the hull. The star and lava worlds burn it. Dry tanks strand you.'],
    ['WIN', 'Chart all 12 sites — ocean, jungle, desert, ice, lava, giant, ringed, rock,'],
    ['', 'derelict, ruins, comet and the void anomaly — to complete the chart.'],
  ];
  lines.forEach(([head, text], i) => {
    const y = by + 34 + i * 34;
    ctx.fillStyle = '#ffcf7a';
    ctx.fillText(head, bx + 24, y);
    ctx.fillStyle = '#cfe0f5';
    ctx.fillText(text, bx + 118, y);
  });
  const best = game.bestChart;
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#5ad08a';
  const bestLine = best ? `BEST CHART: ${best.charted}/12  ·  ${best.data} data  ·  ${fmtTime(best.time)}`
    : 'NO CHART YET — THE CLUSTER IS WAITING';
  ctx.fillText(bestLine, W / 2, by + bh + 36);
  ctx.fillStyle = '#ffffff';
  const blink = Math.floor(game.time * 1.6) % 2 === 0;
  if (blink || game.staged) ctx.fillText('PRESS ENTER TO LAUNCH', W / 2, by + bh + 72);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, game, won) {
  const W = CFG.viewW, H = CFG.viewH;
  const s = game.stats || { charted: 0, time: 0, data: 0, credits: 0, rockHits: 0 };
  ctx.fillStyle = won ? 'rgba(6,26,14,0.78)' : 'rgba(26,6,6,0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#5ad08a' : '#ff6a5a';
  ctx.font = 'bold 52px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(won ? 'CHART COMPLETE' : 'MISSION LOST', W / 2, 130);
  ctx.fillStyle = '#cfe0f5';
  ctx.font = 'bold 19px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(game.endReason || '', W / 2, 166);
  const rows = [
    ['Sites charted', `${s.charted}/12`],
    ['Mission time', fmtTime(s.time)],
    ['Data banked', `${s.data}`],
    ['Best survey streak', `×${s.bestStreak || 0}`],
    ['Credits', `${s.credits}¢`],
    ['Rock impacts', `${s.rockHits}`],
    ['Distance flown', `${(s.distance / 1000).toFixed(1)}k units`],
    ['Refits fitted', s.refits && s.refits.length ? s.refits.join(', ') : 'none'],
  ];
  ctx.font = FONT_BIG;
  rows.forEach(([k, v], i) => {
    const y = 220 + i * 32;
    ctx.fillStyle = '#8fa3b8';
    ctx.textAlign = 'right';
    ctx.fillText(k, W / 2 - 20, y);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(v, W / 2 + 20, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf7a';
  ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
  const blink = Math.floor(game.time * 1.6) % 2 === 0;
  if (blink || game.staged) ctx.fillText('PRESS R TO FLY AGAIN', W / 2, 220 + rows.length * 32 + 30);
  ctx.textAlign = 'left';
}

// --- helpers ---------------------------------------------------------------

function label(ctx, text, x, y, color) {
  ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

export function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
