// FARLIGHT SURVEY — all tuning constants in one place.
// One fixed step of 1/60 s drives the whole simulation, so a run is
// deterministic for a given seed.

export const CFG = {
  step: 1 / 60,
  viewW: 1280,
  viewH: 720,

  // Cluster layout (world units).
  clusterRadius: 4600,
  stationOrbit: 620,      // Kestrel Station distance from the star
  siteRingMin: 1050,
  siteRingMax: 4100,
  siteMinGap: 860,

  // Ship.
  thrustAccel: 95,        // units / s^2 while W is held
  turnRate: 2.7,          // rad / s
  brakeRate: 2.2,         // velocity damping / s while S is held
  drag: 0.02,             // gentle space drag / s
  maxSpeed: 520,
  shipRadius: 16,

  // Resources.
  fuelMax: 140,
  fuelBurnThrust: 1.4,    // per second of thrust
  fuelBurnIdle: 0.12,     // per second, life support
  hullMax: 100,
  dataPerSurvey: 42,      // base data banked per surveyed site
  creditsStart: 25,

  // Survey streak (v3): each survey chained without docking pays a
  // growing data bonus — the push-your-luck call is whether to fly on
  // with low fuel for the next site or dock and reset the streak.
  streakBonusPer: 5,    // extra data per streak level on a survey
  streakBonusCap: 30,   // streak bonus caps here (streak 6+)

  // Scan / survey channels.
  scanRange: 260,
  scanTime: 2.0,
  surveyRange: 190,
  surveyTime: 3.0,

  // Docking at Kestrel Station.
  dockRange: 170,
  dockSpeed: 55,
  refuelRate: 26,         // fuel / s while docked
  repairRate: 14,         // hull / s while docked
  repairCost: 0.35,       // credits per hull point repaired

  // Gas-giant scooping.
  scoopBandMin: 300,      // from the giant's centre
  scoopBandMax: 460,
  scoopRate: 18,          // fuel / s while slow inside the band
  scoopMaxSpeed: 90,

  // Hazards.
  rockCount: 26,
  rockSpeedMin: 8,
  rockSpeedMax: 34,
  rockDamage: 7,
  rockCooldown: 0.8,      // s of invulnerability after a hit
  starHeatRange: 560,     // hull soak inside this range of Vess Prime
  starHeatDps: 2.2,
  lavaHeatRange: 240,
  lavaHeatDps: 2.0,

  // Refits sold at the station till (keys 1-4 while docked).
  refits: [
    { id: 'tank',    name: 'Extended Tank', key: '1', cost: 40, desc: '+60 max fuel' },
    { id: 'engine',  name: 'Ion Thrusters', key: '2', cost: 50, desc: '+35% thrust, -20% burn' },
    { id: 'scanner', name: 'Deep Scanner',  key: '3', cost: 45, desc: 'scan & survey 40% faster' },
    { id: 'plating', name: 'Hull Plating',  key: '4', cost: 55, desc: '+40 max hull' },
  ],
  tankBonus: 60,
  engineThrustMult: 1.35,
  engineBurnMult: 0.8,
  scannerTimeMult: 0.6,
  platingBonus: 40,

  // Camera.
  camZoom: 0.16,
  camZoomNear: 0.24,      // zoomed in while scanning / surveying
};
