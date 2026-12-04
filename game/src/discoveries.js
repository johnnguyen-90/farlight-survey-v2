// Discoveries: scan hints, survey findings and the station refits.
// Every finding is drawn from the seeded RNG, so the same seed always
// tells the same story.

import { CFG } from './config.js';

// One scan hint per site type: what a survey might find there.
export const SCAN_HINTS = {
  ocean:   'Deep blue seas under thin cloud. Sonar ghosts below — survey may find biomass or wreckage.',
  jungle:  'Canopy in three greens, rivers like veins. Something glints where the river bends.',
  desert:  'Dune seas and a buried grid. Old roads lead to a dark patch — worth a closer look.',
  ice:     'Glaciers over a black ocean. A warm spot under the ice cap, moving slowly.',
  lava:    'Rivers of fire, crust cracking open. Heat will eat your hull — survey fast, then leave.',
  giant:   'Storm bands wider than worlds. Scoop the band for free fuel — mind the winds.',
  ringed:  'Rings of ice and stone, shepherd moons on patrol. Ore glints in the outer ring.',
  barren:  'Grey dust, crater on crater. A metal glint on the far ridge — not natural.',
  derelict:'Silent hull, running lights dead. Docking clamps open — salvage inside, if you dare.',
  ruins:   'Stone arches older than any colony. They hum when the scanner passes over them.',
  comet:   'A dirty snowball with a long tail. Volatiles venting — fuel, if you can catch it.',
  anomaly: 'Space folds wrong here. Instruments disagree. Something is watching back.',
};

// Three findings per site type. A finding lands when a survey completes:
// data always, plus credits, fuel, hull damage, or a free refit artifact.
export const FINDINGS = {
  ocean: [
    { text: 'Kelp forests the size of cities — xenobiology gold.', data: 55, credits: 18, fuel: 0, hull: 0 },
    { text: 'A drowned colony dome, airlocks intact. Salvage hauled aboard.', data: 40, credits: 42, fuel: 0, hull: 0 },
    { text: 'Leviathan migration mapped in full. The guild pays well for this.', data: 70, credits: 30, fuel: 0, hull: 0 },
  ],
  jungle: [
    { text: 'Canopy cities in the trees — the locals wave, then hide.', data: 58, credits: 22, fuel: 0, hull: 0 },
    { text: 'A river of liquid amber. Fuel-grade organics, carefully siphoned.', data: 38, credits: 15, fuel: 22, hull: 0 },
    { text: 'Spore storm fouls the intakes. Hull scrubbed, samples kept.', data: 48, credits: 12, fuel: 0, hull: -8 },
  ],
  desert: [
    { text: 'Buried starport grid mapped — the old roads still lead somewhere.', data: 52, credits: 26, fuel: 0, hull: 0 },
    { text: 'A sand-buried freighter, cargo holds full of machine parts.', data: 36, credits: 48, fuel: 0, hull: 0 },
    { text: 'Glass desert from an old war. Radiation pings the hull.', data: 44, credits: 20, fuel: 0, hull: -6 },
  ],
  ice: [
    { text: 'Warm ocean under the ice — vents, life, a whole hidden sea.', data: 62, credits: 20, fuel: 0, hull: 0 },
    { text: 'A frozen surveyor ship, crew logs intact. Their charts are yours now.', data: 66, credits: 14, fuel: 0, hull: 0 },
    { text: 'Ice quake cracks the landing zone. A skid costs hull plating.', data: 40, credits: 24, fuel: 0, hull: -9 },
  ],
  lava: [
    { text: 'Obsidian plains, fresh from the forge. Rare metals cool in the flow.', data: 50, credits: 44, fuel: 0, hull: -6 },
    { text: 'A volcano venting pure hydrogen — tanks topped off in the heat.', data: 34, credits: 12, fuel: 30, hull: -8 },
    { text: 'Magma surge clips the survey skiff. Data saved, hull scorched.', data: 46, credits: 18, fuel: 0, hull: -12 },
  ],
  giant: [
    { text: 'Storm eye mapped: winds faster than sound, lightning like roots.', data: 60, credits: 16, fuel: 0, hull: 0 },
    { text: 'Scooped a storm band dry — tanks full, crew cheering.', data: 30, credits: 10, fuel: 45, hull: 0 },
    { text: 'A moonlet in the ring hides a smugglers’ cache. Jackpot.', data: 42, credits: 55, fuel: 0, hull: 0 },
  ],
  ringed: [
    { text: 'Ring shepherds catalogued — the gaps spell an old shipping lane.', data: 54, credits: 24, fuel: 0, hull: 0 },
    { text: 'Ice chunks rich in platinum-group metals. Hold filled.', data: 38, credits: 50, fuel: 0, hull: 0 },
    { text: 'A ring particle storm peppers the hull. Samples worth it.', data: 48, credits: 28, fuel: 0, hull: -7 },
  ],
  barren: [
    { text: 'The metal glint: a probe from the first wave, still beeping.', data: 64, credits: 18, fuel: 0, hull: 0 },
    { text: 'Crater floor hides a nickel-iron motherlode.', data: 36, credits: 46, fuel: 0, hull: 0 },
    { text: 'Dust devils scour the paint off. The core sample is priceless.', data: 56, credits: 16, fuel: 0, hull: -5 },
  ],
  derelict: [
    { text: 'The derelict’s log: a crew that vanished mid-sentence. Chilling, valuable.', data: 72, credits: 22, fuel: 0, hull: 0 },
    { text: 'Salvage bays full of sealed crates. The manifest reads like a wish list.', data: 40, credits: 58, fuel: 0, hull: 0 },
    { text: 'A live reactor, jury-rigged and humming. Fuel siphoned, carefully.', data: 44, credits: 20, fuel: 34, hull: -6 },
  ],
  ruins: [
    { text: 'The arches sing in harmony with the scanner. A star map, older than us.', data: 78, credits: 24, fuel: 0, hull: 0 },
    { text: 'An artifact fits the ship like it was made for it — a free refit.', data: 50, credits: 10, fuel: 0, hull: 0, artifact: true },
    { text: 'Glyphs warn of a sleeping thing below. Recorded, not woken.', data: 60, credits: 30, fuel: 0, hull: 0 },
  ],
  comet: [
    { text: 'Volatiles venting in plumes — tanks drink deep.', data: 42, credits: 14, fuel: 40, hull: 0 },
    { text: 'The nucleus hides a metal core, dense as a secret.', data: 52, credits: 36, fuel: 0, hull: 0 },
    { text: 'Tail dust sands the hull raw. The ice samples are pure.', data: 46, credits: 18, fuel: 12, hull: -6 },
  ],
  anomaly: [
    { text: 'The fold shows a star that is not there yet. Physics takes notes.', data: 80, credits: 26, fuel: 0, hull: 0 },
    { text: 'Time stutters — the clock loses a minute, the log gains a page.', data: 68, credits: 20, fuel: 0, hull: -4 },
    { text: 'An artifact drifts out of the fold and docks itself — a free refit.', data: 54, credits: 12, fuel: 0, hull: 0, artifact: true },
  ],
};

// Roll a finding for a site type. Artifacts only come from ruins/anomaly.
export function rollFinding(rng, siteType) {
  const list = FINDINGS[siteType] || FINDINGS.barren;
  return list[rng.int(0, list.length - 1)];
}

export function scanHintFor(siteType) {
  return SCAN_HINTS[siteType] || SCAN_HINTS.barren;
}

// Refit catalogue, from the config, with a one-line effect description.
export function refitList() {
  return CFG.refits;
}

export function refitById(id) {
  return CFG.refits.find(r => r.id === id) || null;
}

// Pick the cheapest refit the ship does not own yet — what an artifact fits.
export function nextFreeRefit(owned) {
  const missing = CFG.refits.filter(r => !owned.includes(r.id));
  if (missing.length === 0) return null;
  missing.sort((a, b) => a.cost - b.cost);
  return missing[0];
}
