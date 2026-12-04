// Starfall Survey — the entry point: the loop, the sizing and the wiring.
// One job: own the animation frame, hand each frame's control to the world,
// and draw the result. Everything else lives in its own file.
var SF = window.SF || (window.SF = {});

(function main() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');

  // The view: the window's pixels, and the scale that maps the 1280x720
  // logical playfield onto them, letterboxed.
  SF.view = { w: 1280, h: 720, scale: 1, offsetX: 0, offsetY: 0 };
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    SF.view.w = w;
    SF.view.h = h;
    const scale = Math.min(w / SF.config.VIEW_W, h / SF.config.VIEW_H);
    SF.view.scale = scale;
    SF.view.offsetX = (w - SF.config.VIEW_W * scale) / 2;
    SF.view.offsetY = (h - SF.config.VIEW_H * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  const world = SF.createWorld();
  const input = SF.createInput(canvas, world, SF.screenToWorld);

  // A staged screenshot scene freezes the world into one deterministic
  // frame; a normal load starts at the title screen.
  let shot = null;
  if (shotName) {
    shot = SF.stageShot(shotName, world);
    world.screen = shot.screen;
  }

  let last = performance.now();
  let clock = shot ? shot.time : 0;
  // Exposed for play-testing from the console and from headless Chrome:
  // the live world, and the small debug helpers the tests use. Nothing
  // here changes the game for a player.
  window.__starfall = {
    world: world,
    input: input,
    version: 'starfall-survey-1.0',
    debug: {
      setFuel: function (v) { world.ship.fuel = v; },
      setHull: function (v) { world.ship.hull = v; },
      setShip: function (x, y, vx, vy) {
        world.ship.x = x;
        world.ship.y = y;
        world.ship.vx = vx || 0;
        world.ship.vy = vy || 0;
      },
      surveyAllButAuralis: function () {
        for (let i = 0; i < world.planets.length; i += 1) {
          const p = world.planets[i];
          if (p.id === 'auralis') continue;
          p.scanned = true;
          p.surveyed = true;
        }
        world.scannedCount = 4;
        world.surveyedCount = 4;
      },
    },
  };

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!shot) {
      clock += dt;
      input.handleClick();
      if (world.screen === SF.SCREEN_PLAY) {
        SF.stepWorld(world, input.control(), dt);
      }
      SF.render(ctx, world, clock);
    } else {
      // A staged frame never advances: the screenshot is the same every run.
      SF.render(ctx, world, shot.time);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
