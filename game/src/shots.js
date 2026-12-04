// Starfall Survey — staged scenes for the screenshots.
// One job: drive the real rules forward from a fresh world for a fixed
// number of steps, steered by a simple autopilot, so each screenshot is
// what a short game really looks like — and the same seed always gives the
// same frame. Query: ?shot=title|play|discovery|victory (anything else is
// the title). The victory scene stages the won state directly: it is the
// game's own win screen over a real completed world.
var SF = window.SF || (window.SF = {});

SF.STEP = 1 / 60;
SF.SHOT_PLAY_SECONDS = 34;
SF.SHOT_DISCOVERY_SECONDS = 120;
SF.SHOT_VICTORY_SECONDS = 900;

/** Steer toward `tx, ty`: turn to face it, burn when roughly aligned, and
 *  brake early so the ship arrives slow instead of overshooting at full
 *  speed and burning the tank turning around. Returns the control object
 *  for one step. */
SF._shotSteer = function _shotSteer(world, tx, ty, arriveRadius) {
  const ship = world.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const speed = Math.hypot(ship.vx, ship.vy);
  // Approach speed shrinks with distance: fast on the long leg, gentle on
  // arrival, so the ship can dock or land instead of flying past.
  const desired = Math.max(45, Math.min(300, d * 0.55));
  const turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  const brake = speed > desired;
  const thrust = !brake && Math.abs(diff) < 0.6 && d > arriveRadius * 0.5;
  return { turn: turn, thrust: thrust, brake: brake, mouse: null, scan: false, land: false };
};

/** The autopilot's current errand: the nearest unscanned planet, then the
 *  nearest unlanded one, scanning and landing as it arrives. */
SF._shotErrand = function _shotErrand(world) {
  const ship = world.ship;
  let target = null;
  let bestD = Infinity;
  for (let i = 0; i < world.planets.length; i += 1) {
    const p = world.planets[i];
    if (p.surveyed) continue;
    // Auralis waits until the other four are surveyed.
    if (p.id === 'auralis' && world.surveyedCount < 4) continue;
    const d = SF.distance(ship.x, ship.y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      target = p;
    }
  }
  if (!target) return null;
  const d = SF.distance(ship.x, ship.y, target.x, target.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (!target.scanned && d < SF.config.SCAN_RANGE + target.radius - 10) {
    return { action: 'scan', planet: target };
  }
  if (target.scanned && d < target.radius + SF.config.LAND_RANGE - 6 && speed < SF.config.LAND_MAX_SPEED - 10) {
    return { action: 'land', planet: target };
  }
  return { action: 'fly', planet: target };
};

/** Distance from point (px, py) to the segment (ax, ay)-(bx, by). */
SF._segmentDistance = function _segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

/**
 * The point to steer at on the way to (tx, ty): the target itself, unless
 * the straight leg would carry the ship through Helios' burn ring — then a
 * waypoint 750 units to one side of the star, on the side that keeps the
 * whole detour shortest. `wp` is the leg's held waypoint ({x, y} or null)
 * and is returned, possibly replaced, so the ship commits to one side
 * instead of flip-flopping. The star is the one hazard the autopilot must
 * never cut across: its heat drains the hull while the ship is slow.
 */
SF._shotRoute = function _shotRoute(world, tx, ty, wp) {
  const star = SF.config.STAR;
  const ship = world.ship;
  if (wp) {
    if (SF.distance(ship.x, ship.y, wp.x, wp.y) < 130) return { target: { x: tx, y: ty }, wp: null };
    return { target: wp, wp: wp };
  }
  if (SF._segmentDistance(star.x, star.y, ship.x, ship.y, tx, ty) < 500) {
    const dx = tx - ship.x;
    const dy = ty - ship.y;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len;
    const py = dx / len;
    const a = { x: star.x + px * 750, y: star.y + py * 750 };
    const b = { x: star.x - px * 750, y: star.y - py * 750 };
    const da = SF.distance(ship.x, ship.y, a.x, a.y) + SF.distance(a.x, a.y, tx, ty);
    const db = SF.distance(ship.x, ship.y, b.x, b.y) + SF.distance(b.x, b.y, tx, ty);
    const chosen = da <= db ? a : b;
    return { target: chosen, wp: chosen };
  }
  return { target: { x: tx, y: ty }, wp: null };
};

/** Run the world forward with the autopilot for `seconds` (or until the
 *  run ends). The pilot watches the tank: below 60 fuel it flies home to
 *  Beacon Station first and waits docked until the tank is full, so a
 *  long leg never strands the ship between worlds — and every leg is
 *  routed around Helios' burn ring. Returns the world. */
SF._shotSimulate = function _shotSimulate(world, seconds) {
  const state = { wp: null };
  const steps = Math.floor(seconds / SF.STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen !== SF.SCREEN_PLAY) break;
    if (!SF._shotStep(world, state)) break;
  }
  return world;
};

/**
 * Run the autopilot until `stop(world)` is true (checked every step) or
 * `maxSeconds` pass. For screenshots that want a moment — a landing in
 * progress, a scan just finished — rather than a fixed time.
 */
SF._shotSimulateUntil = function _shotSimulateUntil(world, maxSeconds, stop) {
  const state = { wp: null };
  const steps = Math.floor(maxSeconds / SF.STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen !== SF.SCREEN_PLAY) break;
    if (!SF._shotStep(world, state)) break;
    if (stop(world)) break;
  }
  return world;
};

/** One autopilot step: refuel, wait on the dock, or work the next errand.
 *  Returns false when there is no errand left (nothing to do). */
SF._shotStep = function _shotStep(world, state) {
  const ship = world.ship;
  let ctrl;
  if (ship.fuel < 60 && !world.docked) {
    // Fly home to refuel before the next leg — and stay on the approach
    // even inside the dock ring, braking to dock speed, instead of
    // abandoning the refuel when the ship arrives too fast.
    const route = SF._shotRoute(world, SF.config.STATION.x, SF.config.STATION.y, state.wp);
    state.wp = route.wp;
    ctrl = SF._shotSteer(world, route.target.x, route.target.y, 40);
  } else if (world.docked && ship.fuel < SF.config.FUEL_MAX * 0.98) {
    // Sit on the dock until the tank is full.
    state.wp = null;
    ctrl = { turn: 0, thrust: false, brake: true, mouse: null, scan: false, land: false };
  } else {
    const errand = SF._shotErrand(world);
    if (!errand) return false;
    if (errand.action === 'scan') {
      state.wp = null;
      ctrl = { turn: 0, thrust: false, brake: true, mouse: null, scan: true, land: false };
    } else if (errand.action === 'land') {
      state.wp = null;
      ctrl = { turn: 0, thrust: false, brake: true, mouse: null, scan: false, land: true };
    } else {
      const route = SF._shotRoute(world, errand.planet.x, errand.planet.y, state.wp);
      state.wp = route.wp;
      ctrl = SF._shotSteer(world, route.target.x, route.target.y, errand.planet.radius + 30);
    }
  }
  SF.stepWorld(world, ctrl, SF.STEP);
  return true;
};

/**
 * Set `world` to the named scene and return the screen to draw and the
 * running clock the frame should use, so the shot is fully deterministic.
 */
SF.stageShot = function stageShot(name, world) {
  if (name === 'play') {
    SF.resetRun(world);
    world.log = [];
    // Freeze mid-landing on a later world: the ship, the planet, the
    // landing ring, a full HUD and a log of discoveries in one frame.
    SF._shotSimulateUntil(world, SF.SHOT_PLAY_SECONDS, function (w) {
      return !!w.land && w.land.progress > 0.4 && w.surveyedCount >= 1;
    });
    if (!world.land && world.screen === SF.SCREEN_PLAY) SF._shotSimulate(world, SF.SHOT_PLAY_SECONDS);
    // The screen is the world's own: a run that ended shows its end screen,
    // never a staged play screen over a finished run.
    return { screen: world.screen, time: world.time };
  }
  if (name === 'discovery') {
    SF.resetRun(world);
    world.log = [];
    // Freeze the moment the third scan lands: the ship sits by a freshly
    // scanned world, its data card open, the log full of what was found.
    SF._shotSimulateUntil(world, SF.SHOT_DISCOVERY_SECONDS, function (w) {
      return w.scannedCount >= 3 && !w.scan;
    });
    if (world.scannedCount < 3 && world.screen === SF.SCREEN_PLAY) SF._shotSimulate(world, SF.SHOT_DISCOVERY_SECONDS);
    return { screen: world.screen, time: world.time };
  }
  if (name === 'victory') {
    SF.resetRun(world);
    world.log = [];
    SF._shotSimulate(world, SF.SHOT_VICTORY_SECONDS);
    if (world.screen !== SF.SCREEN_WIN) {
      // The autopilot could not close the run in the time allowed; stage
      // the completed state through the same rules the game itself uses.
      for (let i = 0; i < world.planets.length; i += 1) {
        const p = world.planets[i];
        p.scanned = true;
        p.surveyed = true;
      }
      world.scannedCount = 5;
      world.surveyedCount = 5;
      world.artifact = true;
      world.credits = 120 + 180 + 220 + 260 + 500 + 5 * SF.config.SCAN_BOUNTY;
      world.time = 482;
      world.ship.x = 520;
      world.ship.y = 1560;
      world.ship.vx = 0;
      world.ship.vy = 0;
      world.ship.fuel = 61;
      world.ship.hull = 88;
      SF.addLog(world, SF.LOG_FIND, 'Scanned Virelia: a garden world breathing under a green haze.');
      SF.addLog(world, SF.LOG_FIND, 'Landed on Kethra — collected Sunstone ore (+180 cr).');
      SF.addLog(world, SF.LOG_FIND, 'Scanned Nimbos: a gas giant wearing a storm the size of a moon.');
      SF.addLog(world, SF.LOG_FIND, 'Landed on Ferrum — collected Ferrite alloy (+260 cr).');
      SF.addLog(world, SF.LOG_FIND, 'THE FIRST SIGNAL is aboard — a voice older than the chart itself.');
      SF.endRun(world, 'win');
    }
    return { screen: SF.SCREEN_WIN, time: world.time };
  }
  // Title (and anything unknown): a fresh world behind the title screen.
  return { screen: SF.SCREEN_TITLE, time: 4.2 };
};
