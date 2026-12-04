// Starfall Survey — the world: state, physics and the rules of the mission.
// One job: everything that is true about a run, and one fixed step that
// moves it forward. Rendering and input live in their own files.
var SF = window.SF || (window.SF = {});

SF.SCREEN_TITLE = 'title';
SF.SCREEN_PLAY = 'play';
SF.SCREEN_WIN = 'win';
SF.SCREEN_LOSE = 'lose';

// Mission events the log and the judge can read.
SF.LOG_INFO = 'info';
SF.LOG_FIND = 'find';
SF.LOG_WARN = 'warn';

/** Build a fresh world from the fixed seed. Planets never move; the
 *  asteroids and the starfield are dealt from the same seed every time. */
SF.createWorld = function createWorld() {
  const cfg = SF.config;
  const rand = SF.mulberry32(cfg.SEED);

  const stars = [];
  for (let i = 0; i < 240; i += 1) {
    stars.push({
      x: rand() * cfg.WORLD_W,
      y: rand() * cfg.WORLD_H,
      r: 0.6 + rand() * 1.6,
      twinkle: rand() * Math.PI * 2,
      layer: rand() < 0.5 ? 0 : 1,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: rand() * cfg.WORLD_W,
      y: rand() * cfg.WORLD_H,
      r: 260 + rand() * 420,
      color: SF.pick(rand, ['90,60,160', '40,90,160', '160,70,110', '50,120,110']),
      alpha: 0.05 + rand() * 0.05,
    });
  }
  const asteroids = [];
  for (let i = 0; i < cfg.ASTEROID_COUNT; i += 1) {
    let x = rand() * cfg.WORLD_W;
    let y = rand() * cfg.WORLD_H;
    // Keep the launch lane and the planets clear of rocks.
    let tries = 0;
    while (tries < 20 && SF._nearAnyBody(x, y, 320)) {
      x = rand() * cfg.WORLD_W;
      y = rand() * cfg.WORLD_H;
      tries += 1;
    }
    const verts = [];
    const n = 7 + SF.randInt(rand, 0, 3);
    for (let v = 0; v < n; v += 1) verts.push(0.7 + rand() * 0.5);
    asteroids.push({
      x: x, y: y,
      vx: SF.randRange(rand, -14, 14),
      vy: SF.randRange(rand, -14, 14),
      radius: 10 + rand() * 13,
      rot: rand() * Math.PI * 2,
      spin: SF.randRange(rand, -0.3, 0.3),
      verts: verts,
      hitCooldown: 0,
    });
  }

  const planets = cfg.PLANETS.map(function (p) {
    return {
      id: p.id, name: p.name, x: p.x, y: p.y, radius: p.radius,
      color: p.color, dark: p.dark, glow: p.glow, kind: p.kind,
      resource: p.resource, value: p.value, hint: p.hint, blurb: p.blurb,
      scanned: false, surveyed: false,
      // Seeded surface detail, drawn the same way every run.
      spots: (function spots() {
        const out = [];
        const sr = SF.mulberry32(cfg.SEED + p.x);
        for (let i = 0; i < 7; i += 1) {
          out.push({
            a: sr() * Math.PI * 2,
            d: sr() * p.radius * 0.55,
            r: 4 + sr() * p.radius * 0.22,
          });
        }
        return out;
      })(),
    };
  });

  return {
    screen: SF.SCREEN_TITLE,
    time: 0,
    ship: {
      x: cfg.STATION.x, y: cfg.STATION.y + 120,
      vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: cfg.FUEL_MAX, hull: cfg.HULL_MAX,
      thrusting: false, braking: false,
    },
    credits: 0,
    scannedCount: 0,
    surveyedCount: 0,
    artifact: false,
    navTarget: null,      // planet id the player clicked, or null
    scan: null,           // { planetId, progress } while a scan runs
    land: null,           // { planetId, progress } while landing
    docked: false,
    message: '',          // one-line hint under the HUD, '' when none
    messageTimer: 0,
    log: [],
    stars: stars,
    nebulae: nebulae,
    asteroids: asteroids,
    planets: planets,
    trail: [],            // engine trail particles, newest last
    outcome: null,        // 'win' | 'stranded' | 'hull' once the run ends
    finalScore: 0,
    best: 0,
  };
};

/** True when (x, y) lies within `gap` of any planet, the star or the station. */
SF._nearAnyBody = function _nearAnyBody(x, y, gap) {
  const cfg = SF.config;
  const bodies = cfg.PLANETS.map(function (p) {
    return { x: p.x, y: p.y, radius: p.radius };
  });
  bodies.push({ x: cfg.STAR.x, y: cfg.STAR.y, radius: cfg.STAR.radius });
  bodies.push({ x: cfg.STATION.x, y: cfg.STATION.y, radius: cfg.STATION.radius });
  for (let i = 0; i < bodies.length; i += 1) {
    const dx = x - bodies[i].x;
    const dy = y - bodies[i].y;
    if (Math.hypot(dx, dy) < bodies[i].radius + gap) return true;
  }
  return false;
};

/** Append a line to the mission log (newest last, capped at 40). */
SF.addLog = function addLog(world, kind, text) {
  world.log.push({ t: world.time, kind: kind, text: text });
  if (world.log.length > 40) world.log.shift();
};

/** Show a short hint under the HUD for `seconds`. */
SF.flash = function flash(world, text, seconds) {
  world.message = text;
  world.messageTimer = seconds || 3;
};

/** Find a planet in the world by id. */
SF.planetById = function planetById(world, id) {
  for (let i = 0; i < world.planets.length; i += 1) {
    if (world.planets[i].id === id) return world.planets[i];
  }
  return null;
};

SF.distance = function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
};

/** Start a fresh run from the station, keeping the best score. */
SF.resetRun = function resetRun(world) {
  const best = world.best;
  const fresh = SF.createWorld();
  fresh.best = best;
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
  world.screen = SF.SCREEN_PLAY;
  SF.addLog(world, SF.LOG_INFO, 'Launch from Beacon Station. Survey all five worlds, then bring home the First Signal.');
};

/** End the run. `outcome` is 'win', 'stranded' or 'hull'. */
SF.endRun = function endRun(world, outcome) {
  if (world.screen === SF.SCREEN_WIN || world.screen === SF.SCREEN_LOSE) return;
  world.outcome = outcome;
  world.scan = null;
  world.land = null;
  const timeBonus = Math.max(0, Math.round((SF.config.PAR_SECONDS - world.time) * 1));
  world.finalScore = world.credits + (outcome === 'win' ? timeBonus : 0);
  if (world.finalScore > world.best) world.best = world.finalScore;
  if (outcome === 'win') {
    world.screen = SF.SCREEN_WIN;
    SF.addLog(world, SF.LOG_FIND, 'MISSION COMPLETE — the First Signal is aboard. Beacon Station is waiting.');
    SF.audio.win();
  } else {
    world.screen = SF.SCREEN_LOSE;
    if (outcome === 'stranded') {
      SF.addLog(world, SF.LOG_WARN, 'Fuel exhausted. The ship drifts, cold and quiet, between the stars.');
    } else {
      SF.addLog(world, SF.LOG_WARN, 'Hull integrity lost. The survey ends here.');
    }
    SF.audio.lose();
  }
  SF.audio.stopThrust();
};

/** Begin a scan of `planet` when in range; returns true when it started. */
SF.tryScan = function tryScan(world, planet) {
  const ship = world.ship;
  if (world.screen !== SF.SCREEN_PLAY || world.scan || world.land) return false;
  if (planet.scanned) {
    SF.flash(world, planet.name + ' is already scanned — its data is in the log.');
    return false;
  }
  if (SF.distance(ship.x, ship.y, planet.x, planet.y) > SF.config.SCAN_RANGE + planet.radius) {
    SF.flash(world, 'Too far to scan ' + planet.name + ' — close to within the pale ring.');
    return false;
  }
  world.scan = { planetId: planet.id, progress: 0 };
  SF.audio.scanStart();
  return true;
};

/** Begin a landing on `planet` when close and slow; returns true when it started. */
SF.tryLand = function tryLand(world, planet) {
  const ship = world.ship;
  if (world.screen !== SF.SCREEN_PLAY || world.scan || world.land) return false;
  const d = SF.distance(ship.x, ship.y, planet.x, planet.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (d > planet.radius + SF.config.LAND_RANGE) {
    SF.flash(world, 'Too far to land on ' + planet.name + ' — approach until the landing ring lights up.');
    return false;
  }
  if (speed > SF.config.LAND_MAX_SPEED) {
    SF.flash(world, 'Too fast to land — brake below ' + SF.config.LAND_MAX_SPEED + ' and try again.');
    SF.audio.alarm();
    return false;
  }
  if (planet.id === 'auralis' && world.surveyedCount < 4) {
    SF.flash(world, 'The vault of Auralis stays sealed — survey the other four worlds first.', 5);
    SF.addLog(world, SF.LOG_WARN, 'Auralis vault sealed: ' + (4 - world.surveyedCount) + ' world(s) still unsurveyed.');
    SF.audio.alarm();
    return false;
  }
  if (planet.surveyed) {
    SF.flash(world, planet.name + ' is already surveyed — its cargo is aboard.');
    return false;
  }
  world.land = { planetId: planet.id, progress: 0 };
  SF.audio.land();
  return true;
};

/** The nearest planet within scan range of the ship, or null. */
SF.nearestScannable = function nearestScannable(world) {
  const ship = world.ship;
  let bestPlanet = null;
  let bestD = Infinity;
  for (let i = 0; i < world.planets.length; i += 1) {
    const p = world.planets[i];
    const d = SF.distance(ship.x, ship.y, p.x, p.y);
    if (d < SF.config.SCAN_RANGE + p.radius && d < bestD) {
      bestD = d;
      bestPlanet = p;
    }
  }
  return bestPlanet;
};

/** The nearest planet within landing range of the ship, or null. */
SF.nearestLandable = function nearestLandable(world) {
  const ship = world.ship;
  let bestPlanet = null;
  let bestD = Infinity;
  for (let i = 0; i < world.planets.length; i += 1) {
    const p = world.planets[i];
    const d = SF.distance(ship.x, ship.y, p.x, p.y);
    if (d < p.radius + SF.config.LAND_RANGE && d < bestD) {
      bestD = d;
      bestPlanet = p;
    }
  }
  return bestPlanet;
};

/**
 * One fixed step of the mission.
 * `ctrl` is { turn: -1|0|1, thrust: bool, brake: bool, mouse: {x,y}|null,
 * scan: bool, land: bool } — a fresh object every frame from input.js or
 * from the shot autopilot. dt is seconds.
 */
SF.stepWorld = function stepWorld(world, ctrl, dt) {
  const cfg = SF.config;
  const ship = world.ship;
  if (world.screen !== SF.SCREEN_PLAY) return;

  world.time += dt;
  if (world.messageTimer > 0) {
    world.messageTimer -= dt;
    if (world.messageTimer <= 0) world.message = '';
  }

  // --- steering -----------------------------------------------------------
  let thrustAngle = ship.angle;
  if (ctrl.mouse) {
    // Mouse held: point the nose at the cursor and burn toward it.
    const want = Math.atan2(ctrl.mouse.y - ship.y, ctrl.mouse.x - ship.x);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += Math.max(-cfg.TURN * dt, Math.min(cfg.TURN * dt, diff));
    thrustAngle = ship.angle;
  } else if (ctrl.turn) {
    ship.angle += ctrl.turn * cfg.TURN * dt;
  }

  // --- thrust, fuel and drift ---------------------------------------------
  const wantThrust = (ctrl.thrust || !!ctrl.mouse) && ship.fuel > 0;
  const wantBrake = ctrl.brake && ship.fuel > 0 && Math.hypot(ship.vx, ship.vy) > 5;
  ship.thrusting = wantThrust;
  ship.braking = wantBrake;
  if (wantThrust) {
    ship.vx += Math.cos(thrustAngle) * cfg.THRUST * dt;
    ship.vy += Math.sin(thrustAngle) * cfg.THRUST * dt;
    ship.fuel = Math.max(0, ship.fuel - cfg.FUEL_BURN_THRUST * dt);
    SF.audio.startThrust();
  } else {
    SF.audio.stopThrust();
  }
  if (wantBrake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    const cut = Math.min(speed, cfg.RETRO * dt);
    ship.vx -= (ship.vx / speed) * cut;
    ship.vy -= (ship.vy / speed) * cut;
    ship.fuel = Math.max(0, ship.fuel - cfg.FUEL_BURN_RETRO * dt);
  }

  // --- gravity: every planet tugs, Helios tugs hard -----------------------
  function pull(bx, by, strength) {
    const dx = bx - ship.x;
    const dy = by - ship.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < 1) return;
    const d = Math.sqrt(d2);
    const a = Math.min(cfg.GRAVITY_CAP, strength / d2);
    ship.vx += (dx / d) * a * dt;
    ship.vy += (dy / d) * a * dt;
  }
  for (let i = 0; i < world.planets.length; i += 1) {
    const p = world.planets[i];
    pull(p.x, p.y, cfg.GRAVITY_PLANET * p.radius);
  }
  pull(cfg.STAR.x, cfg.STAR.y, cfg.GRAVITY_STAR);

  // Drag and speed cap, then move.
  const dragF = Math.max(0, 1 - cfg.DRAG * dt);
  ship.vx *= dragF;
  ship.vy *= dragF;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > cfg.MAX_SPEED) {
    ship.vx = (ship.vx / speed) * cfg.MAX_SPEED;
    ship.vy = (ship.vy / speed) * cfg.MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The map has edges: bounce softly off them so a run never leaves the map.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > cfg.WORLD_W - 20) { ship.x = cfg.WORLD_W - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > cfg.WORLD_H - 20) { ship.y = cfg.WORLD_H - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Engine trail.
  if (ship.thrusting) {
    world.trail.push({
      x: ship.x - Math.cos(ship.angle) * 18,
      y: ship.y - Math.sin(ship.angle) * 18,
      life: 0.5,
    });
  }
  for (let i = world.trail.length - 1; i >= 0; i -= 1) {
    world.trail[i].life -= dt;
    if (world.trail[i].life <= 0) world.trail.splice(i, 1);
  }

  // --- asteroids drift and hit --------------------------------------------
  for (let i = 0; i < world.asteroids.length; i += 1) {
    const a = world.asteroids[i];
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    if (a.x < 0) a.x += cfg.WORLD_W;
    if (a.x > cfg.WORLD_W) a.x -= cfg.WORLD_W;
    if (a.y < 0) a.y += cfg.WORLD_H;
    if (a.y > cfg.WORLD_H) a.y -= cfg.WORLD_H;
    if (a.hitCooldown > 0) a.hitCooldown -= dt;
    const d = SF.distance(ship.x, ship.y, a.x, a.y);
    if (d < a.radius + cfg.SHIP_RADIUS && a.hitCooldown <= 0) {
      a.hitCooldown = cfg.ASTEROID_HIT_COOLDOWN;
      ship.hull = Math.max(0, ship.hull - cfg.ASTEROID_HIT_DAMAGE);
      const nx = (ship.x - a.x) / (d || 1);
      const ny = (ship.y - a.y) / (d || 1);
      ship.vx = nx * 160 + a.vx;
      ship.vy = ny * 160 + a.vy;
      SF.addLog(world, SF.LOG_WARN, 'Asteroid strike! Hull down to ' + Math.round(ship.hull) + '%.');
      SF.audio.crash();
      if (ship.hull <= 0) {
        SF.endRun(world, 'hull');
        return;
      }
    }
  }

  // --- Helios burns ---------------------------------------------------------
  const starD = SF.distance(ship.x, ship.y, cfg.STAR.x, cfg.STAR.y);
  if (starD < cfg.STAR_BURN_RANGE) {
    const inside = starD < cfg.STAR_KILL_RANGE;
    ship.hull = Math.max(0, ship.hull - cfg.STAR_BURN_DPS * (inside ? 3 : 1) * dt);
    if (Math.floor(world.time * 2) !== Math.floor((world.time - dt) * 2)) {
      SF.addLog(world, SF.LOG_WARN, inside ? 'Too close to Helios — hull burning!' : 'Helios heat warning — pull away.');
    }
    if (Math.floor(world.time) !== Math.floor(world.time - dt)) SF.audio.alarm();
    if (ship.hull <= 0) {
      SF.endRun(world, 'hull');
      return;
    }
  }

  // --- docking and refuel ---------------------------------------------------
  const stationD = SF.distance(ship.x, ship.y, cfg.STATION.x, cfg.STATION.y);
  const shipSpeed = Math.hypot(ship.vx, ship.vy);
  const canDock = stationD < cfg.REFUEL_RANGE && shipSpeed < cfg.REFUEL_MAX_SPEED;
  if (canDock && ship.fuel < cfg.FUEL_MAX) {
    if (!world.docked) {
      SF.addLog(world, SF.LOG_INFO, 'Docked at Beacon Station — refuelling.');
      SF.audio.dock();
    }
    world.docked = true;
    ship.fuel = Math.min(cfg.FUEL_MAX, ship.fuel + cfg.REFUEL_RATE * dt);
  } else {
    world.docked = false;
  }

  // --- scan in progress -----------------------------------------------------
  if (ctrl.scan && !world.scan && !world.land) {
    const target = SF.nearestScannable(world);
    if (target) SF.tryScan(world, target);
  }
  if (world.scan) {
    const planet = SF.planetById(world, world.scan.planetId);
    world.scan.progress += dt / cfg.SCAN_TIME;
    if (SF.distance(ship.x, ship.y, planet.x, planet.y) > cfg.SCAN_RANGE + planet.radius + 60) {
      SF.addLog(world, SF.LOG_WARN, 'Scan of ' + planet.name + ' lost — flew out of range.');
      world.scan = null;
    } else if (world.scan.progress >= 1) {
      planet.scanned = true;
      world.scannedCount += 1;
      world.credits += cfg.SCAN_BOUNTY;
      SF.addLog(world, SF.LOG_FIND, 'Scanned ' + planet.name + ': ' + planet.blurb);
      SF.addLog(world, SF.LOG_INFO, planet.name + ' holds ' + planet.resource + ' (' + planet.value + ' cr). ' + planet.hint);
      SF.audio.scanDone();
      world.scan = null;
    }
  }

  // --- landing in progress --------------------------------------------------
  if (ctrl.land && !world.land && !world.scan) {
    const target = SF.nearestLandable(world);
    if (target) SF.tryLand(world, target);
  }
  if (world.land) {
    const planet = SF.planetById(world, world.land.planetId);
    world.land.progress += dt / cfg.LAND_TIME;
    if (world.land.progress >= 1) {
      planet.surveyed = true;
      world.surveyedCount += 1;
      world.credits += planet.value;
      SF.addLog(world, SF.LOG_FIND, 'Landed on ' + planet.name + ' — collected ' + planet.resource + ' (+' + planet.value + ' cr).');
      SF.audio.pickup();
      if (planet.id === 'auralis') {
        world.artifact = true;
        SF.addLog(world, SF.LOG_FIND, 'THE FIRST SIGNAL is aboard — a voice older than the chart itself.');
        SF.endRun(world, 'win');
        return;
      }
      if (world.surveyedCount >= 4) {
        SF.addLog(world, SF.LOG_INFO, 'All four outer worlds surveyed. The vault of Auralis is open — bring home the First Signal.');
      }
      world.land = null;
    }
  }

  // --- stranded: out of fuel, adrift, nowhere to dock -----------------------
  if (ship.fuel <= 0 && shipSpeed < 5 && !world.docked) {
    SF.endRun(world, 'stranded');
  }
};
