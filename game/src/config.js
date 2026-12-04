// Starfall Survey — configuration: the world, the ship and the rules.
// One job: every number the game tunes lives here, nothing else.
var SF = window.SF || (window.SF = {});

SF.config = {
  // Canvas the game draws into (the page sizes it to the window; this is the
  // logical playfield the camera maps onto).
  VIEW_W: 1280,
  VIEW_H: 720,
  // The star map the ship explores, in world units.
  WORLD_W: 3200,
  WORLD_H: 2000,
  // Ship handling.
  SHIP_RADIUS: 14,
  THRUST: 300,          // px/s^2 while the main engine burns
  RETRO: 200,           // px/s^2 while braking
  TURN: 3.4,            // rad/s
  DRAG: 0.10,           // velocity lost per second, so drift settles
  MAX_SPEED: 430,
  FUEL_MAX: 150,
  FUEL_BURN_THRUST: 4.5,   // fuel per second of main burn
  FUEL_BURN_RETRO: 3.0,
  HULL_MAX: 100,
  // Gravity: planets tug gently, the star tugs hard. Pull is capped so a
  // fly-by stays recoverable.
  GRAVITY_PLANET: 26000,
  GRAVITY_STAR: 240000,
  GRAVITY_CAP: 170,
  // Scan and landing.
  SCAN_RANGE: 300,      // centre-to-centre distance a scan reaches
  SCAN_TIME: 1.6,       // seconds a scan takes
  SCAN_BOUNTY: 40,      // credits paid for fresh survey data
  LAND_RANGE: 46,       // extra distance past a planet's edge to land
  LAND_MAX_SPEED: 70,   // landing needs a slow, controlled approach
  LAND_TIME: 1.8,
  REFUEL_RANGE: 150,    // dock ring around Beacon Station
  REFUEL_RATE: 40,      // fuel per second while docked
  REFUEL_MAX_SPEED: 90,
  // Hazards.
  ASTEROID_COUNT: 26,
  ASTEROID_HIT_DAMAGE: 12,
  ASTEROID_HIT_COOLDOWN: 1.0,
  STAR_BURN_RANGE: 230, // hull drains inside this ring around Helios
  STAR_BURN_DPS: 9,
  STAR_KILL_RANGE: 150,
  // Mission clock: a route that dawdles pays for it in the final score.
  PAR_SECONDS: 600,
  // Fixed seed, so the map, the asteroids and every staged screenshot are
  // the same on every load.
  SEED: 20261204,
};

// The five worlds worth reaching. Order is the order a good route visits
// them: Virelia first, Auralis last — its vault only opens once the other
// four are surveyed, so the map itself tells the player where to go next.
SF.config.PLANETS = [
  {
    id: 'virelia', name: 'Virelia', x: 560, y: 420, radius: 64,
    color: '#58c96b', dark: '#1d5c2e', glow: 'rgba(88,201,107,0.35)',
    kind: 'garden', resource: 'Sporebloom samples', value: 120,
    hint: 'Sporebloom only grows where the canopy breaks — land on the pale clearings.',
    blurb: 'A garden world breathing under a green haze. Something in the soil hums.',
  },
  {
    id: 'kethra', name: 'Kethra', x: 1500, y: 380, radius: 78,
    color: '#e8a34c', dark: '#7a4a16', glow: 'rgba(232,163,76,0.35)',
    kind: 'desert', resource: 'Sunstone ore', value: 180,
    hint: 'Sunstone glints in the dune shadows at dusk. Follow the dark bands.',
    blurb: 'A desert of glass dunes. The ore here drinks sunlight and gives it back.',
  },
  {
    id: 'nimbos', name: 'Nimbos', x: 2350, y: 620, radius: 96,
    color: '#5aa8e8', dark: '#1e4a7a', glow: 'rgba(90,168,232,0.35)',
    kind: 'gas', resource: 'Storm gas', value: 220,
    hint: 'The gas is thickest in the great storm eye — skim the band, do not dive.',
    blurb: 'A gas giant wearing a storm the size of a moon. Its clouds are worth bottling.',
  },
  {
    id: 'ferrum', name: 'Ferrum', x: 2900, y: 1450, radius: 70,
    color: '#b8bcc4', dark: '#4a4e57', glow: 'rgba(184,188,196,0.35)',
    kind: 'metal', resource: 'Ferrite alloy', value: 260,
    hint: 'Alloy veins run under the grey plains — the old impact craters mark them.',
    blurb: 'A stripped metal world, cold and honest. Every crater is a doorway down.',
  },
  {
    id: 'auralis', name: 'Auralis', x: 520, y: 1680, radius: 58,
    color: '#b678e8', dark: '#4a2a72', glow: 'rgba(182,120,232,0.45)',
    kind: 'relic', resource: 'The First Signal', value: 500,
    hint: 'The vault answers only a crew that has mapped every other world first.',
    blurb: 'A violet relic world. Something here has been waiting to be found.',
  },
];

// Beacon Station: home, fuel and the only safe harbour on the map.
SF.config.STATION = { name: 'Beacon Station', x: 400, y: 1000, radius: 34 };
// Helios: the star at the middle of the map — a shortcut's temptation and a
// furnace. Flying close is fast; staying close is fatal.
SF.config.STAR = { name: 'Helios', x: 1600, y: 1000, radius: 118 };
