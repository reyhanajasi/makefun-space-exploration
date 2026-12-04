// Starfall Survey — keyboard and mouse input.
// One job: turn keys and clicks into the control object the world steps
// with, and into the screen actions (launch, restart, scan, land, dock).
var SF = window.SF || (window.SF = {});

/** Wire a canvas + world to input. Returns the live control object and
 *  the helpers main.js needs. `toWorld` converts screen pixels to world
 *  coordinates (the camera lives in render.js). */
SF.createInput = function createInput(canvas, world, toWorld) {
  const keys = {};
  const mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
  let scanPressed = false;
  let landPressed = false;

  function keyName(e) {
    return (e.key || '').toLowerCase();
  }

  window.addEventListener('keydown', function (e) {
    const k = keyName(e);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(k) !== -1) e.preventDefault();
    if (!e.repeat) {
      keys[k] = true;
      if (k === 'e') scanPressed = true;
      if (k === 'l') landPressed = true;
      if (k === 'enter' || k === ' ') SF.inputAction(world, 'confirm');
      if (k === 'r') SF.inputAction(world, 'restart');
      if (k === 'm') SF.audio.toggleMute();
      if (k === 'p') SF.inputAction(world, 'pause');
    }
  });
  window.addEventListener('keyup', function (e) {
    keys[e.key.toLowerCase()] = false;
  });
  window.addEventListener('blur', function () {
    for (const k of Object.keys(keys)) keys[k] = false;
    mouse.down = false;
  });

  function setMouse(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  }
  canvas.addEventListener('mousemove', setMouse);
  canvas.addEventListener('mousedown', function (e) {
    SF.audio.unlock();
    setMouse(e);
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
  });
  window.addEventListener('mouseup', function () { mouse.down = false; });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /** The control object for this frame; edge-triggered flags are consumed. */
  function control() {
    const turn = (keys['a'] || keys['arrowleft'] ? -1 : 0) + (keys['d'] || keys['arrowright'] ? 1 : 0);
    const thrust = !!(keys['w'] || keys['arrowup']);
    const brake = !!(keys['s'] || keys['arrowdown']);
    // Mouse held on open space steers and burns toward the cursor.
    const mousePoint = mouse.down && world.screen === SF.SCREEN_PLAY
      ? toWorld(mouse.x, mouse.y)
      : null;
    const out = {
      turn: turn,
      thrust: thrust,
      brake: brake,
      mouse: mousePoint,
      scan: scanPressed,
      land: landPressed,
    };
    scanPressed = false;
    landPressed = false;
    return out;
  }

  /** Handle one click: buttons on title/win/lose screens, planet selection
   *  and the on-screen Scan / Land buttons while playing. Called once per
   *  frame from main.js when a click landed. */
  function handleClick() {
    if (!mouse.clicked) return;
    mouse.clicked = false;
    const cx = mouse.clickX;
    const cy = mouse.clickY;
    const buttons = SF.currentButtons || [];
    for (let i = 0; i < buttons.length; i += 1) {
      const b = buttons[i];
      if (cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) {
        SF.inputAction(world, b.action);
        return;
      }
    }
    if (world.screen === SF.SCREEN_PLAY) {
      // Click a planet to set it as the nav target (shown on the minimap
      // and as a beacon line); click empty space to clear it.
      const w = toWorld(cx, cy);
      let hit = null;
      for (let i = 0; i < world.planets.length; i += 1) {
        const p = world.planets[i];
        if (SF.distance(w.x, w.y, p.x, p.y) < p.radius + 14) { hit = p; break; }
      }
      if (hit) {
        world.navTarget = hit.id;
        SF.flash(world, 'Nav locked: ' + hit.name + (hit.scanned ? ' — ' + hit.resource : ' — unscanned, press E in range to scan.'));
        SF.audio.click();
      } else if (SF.distance(w.x, w.y, SF.config.STATION.x, SF.config.STATION.y) < 80) {
        world.navTarget = 'station';
        SF.flash(world, 'Nav locked: Beacon Station — dock slow to refuel.');
      } else {
        world.navTarget = null;
      }
    }
  }

  return {
    keys: keys,
    mouse: mouse,
    control: control,
    handleClick: handleClick,
  };
};

/** Screen actions: what Enter, R, P and the on-screen buttons do. */
SF.inputAction = function inputAction(world, action) {
  SF.audio.unlock();
  if (action === 'confirm') {
    if (world.screen === SF.SCREEN_TITLE) {
      SF.resetRun(world);
      SF.audio.click();
    } else if (world.screen === SF.SCREEN_WIN || world.screen === SF.SCREEN_LOSE) {
      SF.resetRun(world);
      SF.audio.click();
    }
    return;
  }
  if (action === 'restart') {
    if (world.screen !== SF.SCREEN_TITLE) {
      SF.resetRun(world);
      SF.audio.click();
    }
    return;
  }
  if (action === 'pause') {
    if (world.screen === SF.SCREEN_PLAY) {
      world.screen = 'pause';
    } else if (world.screen === 'pause') {
      world.screen = SF.SCREEN_PLAY;
    }
    return;
  }
  if (action === 'scan') {
    const target = SF.nearestScannable(world);
    if (target) SF.tryScan(world, target);
    return;
  }
  if (action === 'land') {
    const target = SF.nearestLandable(world);
    if (target) SF.tryLand(world, target);
    return;
  }
  if (action === 'mute') {
    SF.audio.toggleMute();
  }
};
