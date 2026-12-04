// Starfall Survey — everything the player sees.
// One job: draw the world, the HUD and every screen onto the canvas, and
// own the camera that maps the 3200x2000 map onto the window.
var SF = window.SF || (window.SF = {});

SF.camera = { x: 0, y: 0 };
// Buttons drawn this frame, hit-tested by input.js: {x,y,w,h,action,label}.
SF.currentButtons = [];

/** Convert screen pixels (canvas CSS space) to world coordinates. */
SF.screenToWorld = function screenToWorld(sx, sy) {
  const view = SF.view;
  const cam = SF.camera;
  return {
    x: cam.x + (sx - view.offsetX) / view.scale,
    y: cam.y + (sy - view.offsetY) / view.scale,
  };
};

/** Keep the camera centred on the ship, clamped inside the map. */
SF.updateCamera = function updateCamera(world) {
  const view = SF.view;
  const cfg = SF.config;
  const vw = view.w / view.scale;
  const vh = view.h / view.scale;
  let cx = world.ship.x - vw / 2;
  let cy = world.ship.y - vh / 2;
  cx = Math.max(0, Math.min(cfg.WORLD_W - vw, cx));
  cy = Math.max(0, Math.min(cfg.WORLD_H - vh, cy));
  // When the window shows the whole map, centre it instead of clamping.
  if (vw >= cfg.WORLD_W) cx = (cfg.WORLD_W - vw) / 2;
  if (vh >= cfg.WORLD_H) cy = (cfg.WORLD_H - vh) / 2;
  SF.camera.x = cx;
  SF.camera.y = cy;
};

/** Draw one frame. `t` is the running clock in seconds (fixed in shots). */
SF.render = function render(ctx, world, t) {
  const view = SF.view;
  const cfg = SF.config;
  SF.currentButtons = [];
  ctx.clearRect(0, 0, view.w, view.h);
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, view.w, view.h);

  if (world.screen === SF.SCREEN_TITLE) {
    SF._drawTitle(ctx, world, t);
    return;
  }

  SF.updateCamera(world);
  ctx.save();
  ctx.translate(view.offsetX, view.offsetY);
  ctx.scale(view.scale, view.scale);
  ctx.translate(-SF.camera.x, -SF.camera.y);
  SF._drawSpace(ctx, world, t);
  SF._drawStar(ctx, world, t);
  SF._drawStation(ctx, world, t);
  SF._drawPlanets(ctx, world, t);
  SF._drawAsteroids(ctx, world, t);
  SF._drawShip(ctx, world, t);
  ctx.restore();

  SF._drawHud(ctx, world, t);
  SF._drawLog(ctx, world);
  SF._drawPanels(ctx, world, t);
  if (world.screen === 'pause') SF._drawPause(ctx, world);
  if (world.screen === SF.SCREEN_WIN) SF._drawEnd(ctx, world, true);
  if (world.screen === SF.SCREEN_LOSE) SF._drawEnd(ctx, world, false);
};

/** Deep space: nebula wash, then two star layers (far stars drift slower). */
SF._drawSpace = function _drawSpace(ctx, world, t) {
  const cam = SF.camera;
  for (let i = 0; i < world.nebulae.length; i += 1) {
    const n = world.nebulae[i];
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, 'rgba(' + n.color + ',' + n.alpha + ')');
    g.addColorStop(1, 'rgba(' + n.color + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  for (let i = 0; i < world.stars.length; i += 1) {
    const s = world.stars[i];
    const par = s.layer === 0 ? 0.35 : 0.7;
    const x = s.x * par + cam.x * (1 - par);
    const y = s.y * par + cam.y * (1 - par);
    const tw = 0.55 + 0.45 * Math.sin(t * 1.5 + s.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.arc(x, y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

/** Helios: a burning star with a danger ring the player learns to respect. */
SF._drawStar = function _drawStar(ctx, world, t) {
  const s = SF.config.STAR;
  const pulse = 1 + 0.04 * Math.sin(t * 2);
  const g = ctx.createRadialGradient(s.x, s.y, s.radius * 0.2, s.x, s.y, s.radius * 2.1);
  g.addColorStop(0, 'rgba(255,214,120,0.85)');
  g.addColorStop(0.35, 'rgba(255,150,60,0.28)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.radius * 2.1, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(s.x - 20, s.y - 20, 10, s.x, s.y, s.radius * pulse);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.6, '#ffb347');
  body.addColorStop(1, '#e86a17');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.radius * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,120,60,0.5)';
  ctx.setLineDash([8, 10]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(s.x, s.y, SF.config.STAR_BURN_RANGE, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HELIOS — keep clear', s.x, s.y + s.radius + 26);
};

/** Beacon Station: a slow-turning ring, home and fuel. */
SF._drawStation = function _drawStation(ctx, world, t) {
  const st = SF.config.STATION;
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(t * 0.15);
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, st.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#cfe9ff';
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * st.radius, Math.sin(a) * st.radius, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#e8f4ff';
  ctx.beginPath();
  ctx.arc(st.x, st.y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BEACON STATION', st.x, st.y - st.radius - 12);
  if (world.docked) {
    ctx.fillStyle = '#7dff9e';
    ctx.fillText('⛽ DOCKED — REFUELLING', st.x, st.y + st.radius + 26);
  } else {
    ctx.strokeStyle = 'rgba(159,216,255,0.4)';
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(st.x, st.y, SF.config.REFUEL_RANGE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
};

/** The five planets: shaded spheres, surface marks, rings and labels. */
SF._drawPlanets = function _drawPlanets(ctx, world, t) {
  const ship = world.ship;
  for (let i = 0; i < world.planets.length; i += 1) {
    const p = world.planets[i];
    const d = SF.distance(ship.x, ship.y, p.x, p.y);

    // Atmosphere glow.
    const glow = ctx.createRadialGradient(p.x, p.y, p.radius * 0.7, p.x, p.y, p.radius * 1.5);
    glow.addColorStop(0, p.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Body, lit from the star.
    const lx = p.x - SF.config.STAR.x;
    const ly = p.y - SF.config.STAR.y;
    const ll = Math.hypot(lx, ly) || 1;
    const g = ctx.createRadialGradient(
      p.x - (lx / ll) * p.radius * 0.45, p.y - (ly / ll) * p.radius * 0.45, p.radius * 0.15,
      p.x, p.y, p.radius,
    );
    g.addColorStop(0, p.color);
    g.addColorStop(0.75, p.color);
    g.addColorStop(1, p.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();

    // Surface marks.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let s = 0; s < p.spots.length; s += 1) {
      const sp = p.spots[s];
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(sp.a) * sp.d, p.y + Math.sin(sp.a) * sp.d, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Nimbos wears a storm band; Ferrum a crater ring.
    if (p.kind === 'gas') {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.radius * 1.05, p.radius * 0.28, -0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(p.x + p.radius * 0.4, p.y - p.radius * 0.15, 14, 8, -0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.kind === 'relic') {
      ctx.strokeStyle = 'rgba(230,200,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 10 + 3 * Math.sin(t * 2), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Scan ring while in range; landing ring when close enough to land.
    if (d < SF.config.SCAN_RANGE + p.radius && !p.scanned) {
      ctx.strokeStyle = 'rgba(125,255,158,0.55)';
      ctx.setLineDash([4, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, SF.config.SCAN_RANGE + p.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (d < p.radius + SF.config.LAND_RANGE) {
      ctx.strokeStyle = '#7dff9e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 12, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Nav beacon: the line to the player's chosen target.
    if (world.navTarget === p.id) {
      ctx.strokeStyle = 'rgba(255,214,120,0.8)';
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const a = Math.atan2(p.y - ship.y, p.x - ship.x);
      ctx.fillStyle = '#ffd678';
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a + Math.PI) * (p.radius + 34), p.y + Math.sin(a + Math.PI) * (p.radius + 34), 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Label: name always; status and distance when it matters — unless the
    // planet sits under the HUD bar, where the label would collide with it.
    const labelScreenY = (p.y - p.radius - 30 - SF.camera.y) * SF.view.scale + SF.view.offsetY;
    const labelScreenX = (p.x - SF.camera.x) * SF.view.scale + SF.view.offsetX;
    if (labelScreenY > 64 && labelScreenX > 0 && labelScreenX < SF.view.w) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8eefc';
      ctx.font = '700 17px system-ui, sans-serif';
      ctx.fillText(p.name.toUpperCase(), p.x, p.y - p.radius - 30);
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillStyle = p.surveyed ? '#7dff9e' : p.scanned ? '#ffd678' : '#9fb0d0';
      const status = p.surveyed ? '✓ SURVEYED' : p.scanned ? '◉ SCANNED — ' + p.resource : '○ UNSCANNED';
      ctx.fillText(status + '  ·  ' + Math.round(d) + ' u', p.x, p.y - p.radius - 12);
    }

    // Scan / landing progress rings around the planet.
    if (world.scan && world.scan.planetId === p.id) {
      SF._drawProgressRing(ctx, p.x, p.y, p.radius + 22, world.scan.progress, '#7dff9e', 'SCANNING…');
    }
    if (world.land && world.land.planetId === p.id) {
      SF._drawProgressRing(ctx, p.x, p.y, p.radius + 22, world.land.progress, '#ffd678', 'LANDING…');
    }
  }
};

SF._drawProgressRing = function _drawProgressRing(ctx, x, y, r, progress, color, label) {
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r + 26);
};

/** Drifting rocks: seeded polygons, slow spin, soft grey. */
SF._drawAsteroids = function _drawAsteroids(ctx, world) {
  for (let i = 0; i < world.asteroids.length; i += 1) {
    const a = world.asteroids[i];
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = '#8a8f9a';
    ctx.strokeStyle = '#5c606b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let v = 0; v < a.verts.length; v += 1) {
      const ang = (v / a.verts.length) * Math.PI * 2;
      const r = a.radius * a.verts[v];
      if (v === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
};

/** The survey ship: a dart with a flame when it burns, and its trail. */
SF._drawShip = function _drawShip(ctx, world, t) {
  const ship = world.ship;
  // Trail, newest brightest.
  for (let i = 0; i < world.trail.length; i += 1) {
    const p = world.trail[i];
    ctx.globalAlpha = (p.life / 0.5) * 0.5;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 16 + 6 * Math.sin(t * 40);
    const g = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    g.addColorStop(0, 'rgba(255,200,80,0.95)');
    g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#7fa8d8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#57c8ff';
  ctx.beginPath();
  ctx.arc(4, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Soft shield ring when the hull is hurting.
  if (ship.hull <= 30) {
    ctx.strokeStyle = 'rgba(255,90,90,' + (0.4 + 0.3 * Math.sin(t * 6)) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
};

/** Top bar: fuel, hull, credits, survey count, clock. */
SF._drawHud = function _drawHud(ctx, world) {
  const view = SF.view;
  const cfg = SF.config;
  const ship = world.ship;
  ctx.fillStyle = 'rgba(5,8,16,0.72)';
  ctx.fillRect(0, 0, view.w, 54);
  ctx.strokeStyle = 'rgba(140,170,220,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, 54.5);
  ctx.lineTo(view.w, 54.5);
  ctx.stroke();

  function bar(x, label, value, max, color) {
    ctx.fillStyle = '#9fb0d0';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, 26, 150, 12);
    ctx.fillStyle = color;
    ctx.fillRect(x, 26, 150 * Math.max(0, value / max), 12);
    ctx.fillStyle = '#e8eefc';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(Math.round(value) + '', x + 156, 37);
  }
  bar(16, 'FUEL', ship.fuel, cfg.FUEL_MAX, ship.fuel <= 20 ? '#ff5a5a' : '#57c8ff');
  bar(240, 'HULL', ship.hull, cfg.HULL_MAX, ship.hull <= 30 ? '#ff5a5a' : '#7dff9e');

  ctx.fillStyle = '#ffd678';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('◈ ' + world.credits + ' cr', 470, 37);
  ctx.fillStyle = '#e8eefc';
  ctx.fillText('SURVEY ' + world.surveyedCount + '/5', 590, 37);
  if (world.artifact) ctx.fillText('✦ FIRST SIGNAL ABOARD', 720, 37);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fb0d0';
  ctx.fillText(SF._clock(world.time), view.w - 250, 37);

  // Minimap: the whole map in one glance.
  SF._drawMinimap(ctx, world);

  // Hint line under the bar.
  if (world.message) {
    ctx.fillStyle = '#ffd678';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, view.w / 2, 78);
  }
};

SF._clock = function _clock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
};

SF._drawMinimap = function _drawMinimap(ctx, world) {
  const view = SF.view;
  const cfg = SF.config;
  const mw = 210;
  const mh = 132;
  const mx = view.w - mw - 16;
  const my = 64;
  const sx = mw / cfg.WORLD_W;
  const sy = mh / cfg.WORLD_H;
  ctx.fillStyle = 'rgba(5,8,16,0.72)';
  ctx.fillRect(mx - 6, my - 6, mw + 12, mh + 12);
  ctx.strokeStyle = 'rgba(140,170,220,0.4)';
  ctx.strokeRect(mx - 6.5, my - 6.5, mw + 12, mh + 12);
  // Star.
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(mx + cfg.STAR.x * sx, my + cfg.STAR.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Station.
  ctx.fillStyle = '#9fd8ff';
  ctx.fillRect(mx + cfg.STATION.x * sx - 3, my + cfg.STATION.y * sy - 3, 6, 6);
  for (let i = 0; i < world.planets.length; i += 1) {
    const p = world.planets[i];
    ctx.fillStyle = p.surveyed ? '#7dff9e' : p.scanned ? '#ffd678' : p.color;
    ctx.beginPath();
    ctx.arc(mx + p.x * sx, my + p.y * sy, p.id === world.navTarget ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Viewport.
  ctx.strokeStyle = 'rgba(232,238,252,0.6)';
  ctx.strokeRect(mx + SF.camera.x * sx, my + SF.camera.y * sy, (view.w / view.scale) * sx, (view.h / view.scale) * sy);
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + world.ship.x * sx, my + world.ship.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fb0d0';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP — click a planet to set nav', mx - 6, my + mh + 24);
};

/** Mission log, bottom-left: the last five discoveries and warnings.
 *  While playing it sits above the Scan / Land buttons so the lines never
 *  run underneath them. */
SF._drawLog = function _drawLog(ctx, world) {
  const view = SF.view;
  const lines = world.log.slice(-5);
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const bottom = world.screen === SF.SCREEN_PLAY ? view.h - 84 : view.h - 20;
  let y = bottom - (lines.length - 1) * 20;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const color = line.kind === SF.LOG_FIND ? '#7dff9e' : line.kind === SF.LOG_WARN ? '#ff9a7a' : '#c7d2e8';
    ctx.fillStyle = 'rgba(5,8,16,0.6)';
    const w = ctx.measureText(line.text).width + 16;
    ctx.fillRect(12, y - 14, w, 18);
    ctx.fillStyle = color;
    ctx.fillText((line.kind === SF.LOG_FIND ? '✦ ' : line.kind === SF.LOG_WARN ? '⚠ ' : '· ') + line.text, 20, y);
    y += 20;
  }
};

/** Context panels: scan/land buttons, the scanned planet's data card, pause hint. */
SF._drawPanels = function _drawPanels(ctx, world) {
  const view = SF.view;
  if (world.screen !== SF.SCREEN_PLAY) return;
  const scanTarget = SF.nearestScannable(world);
  const landTarget = SF.nearestLandable(world);
  let bx = view.w / 2 - 190;
  const by = view.h - 64;
  function button(label, enabled, action) {
    ctx.fillStyle = enabled ? 'rgba(87,200,255,0.9)' : 'rgba(120,130,150,0.35)';
    ctx.fillRect(bx, by, 180, 40);
    ctx.fillStyle = enabled ? '#06121f' : '#c7d2e8';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, bx + 90, by + 26);
    if (enabled) SF.currentButtons.push({ x: bx, y: by, w: 180, h: 40, action: action, label: label });
    bx += 200;
  }
  button(
    scanTarget ? 'SCAN ' + scanTarget.name.toUpperCase() + '  [E]' : 'SCAN  [E]',
    !!scanTarget && !scanTarget.scanned && !world.scan && !world.land,
    'scan',
  );
  button(
    landTarget ? 'LAND ON ' + landTarget.name.toUpperCase() + '  [L]' : 'LAND  [L]',
    !!landTarget && !landTarget.surveyed && !world.scan && !world.land,
    'land',
  );
  // Data card for the nearest scanned planet.
  const cardPlanet = scanTarget && scanTarget.scanned ? scanTarget : landTarget && landTarget.scanned ? landTarget : null;
  if (cardPlanet) {
    const cw = 330;
    const ch = 108;
    const cx = view.w - cw - 16;
    const cy = view.h - ch - 80;
    ctx.fillStyle = 'rgba(5,8,16,0.82)';
    ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeStyle = cardPlanet.glow;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx, cy, cw, ch);
    ctx.fillStyle = cardPlanet.color;
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(cardPlanet.name.toUpperCase(), cx + 14, cy + 24);
    ctx.fillStyle = '#e8eefc';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Resource: ' + cardPlanet.resource + ' — ' + cardPlanet.value + ' cr', cx + 14, cy + 48);
    ctx.fillStyle = '#9fb0d0';
    ctx.font = '13px system-ui, sans-serif';
    SF._wrapText(ctx, cardPlanet.hint, cx + 14, cy + 70, cw - 28, 17);
  }
  ctx.fillStyle = '#9fb0d0';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('W thrust · A/D steer · S brake · mouse: steer & burn · E scan · L land · P pause · M mute', view.w - 16, view.h - 8);
};

SF._wrapText = function _wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (let i = 0; i < words.length; i += 1) {
    const test = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = words[i];
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
};

/** Title screen: the pitch, the story, the controls, the launch button. */
SF._drawTitle = function _drawTitle(ctx, world, t) {
  const view = SF.view;
  // A slow starfield behind the title, drawn from the same seed.
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, view.w, view.h);
  const rand = SF.mulberry32(SF.config.SEED);
  for (let i = 0; i < 160; i += 1) {
    const x = rand() * view.w;
    const y = rand() * view.h;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.8 + i));
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#dfe8ff';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // A big violet world rising at the right.
  const g = ctx.createRadialGradient(view.w - 180, 250, 20, view.w - 180, 250, 220);
  g.addColorStop(0, '#b678e8');
  g.addColorStop(0.7, '#6a3aa0');
  g.addColorStop(1, '#2c1448');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(view.w - 180, 250, 200, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(230,200,255,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(view.w - 180, 250, 212, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8eefc';
  ctx.font = '700 64px system-ui, sans-serif';
  ctx.fillText('STARFALL', 80, 190);
  ctx.fillStyle = '#b678e8';
  ctx.fillText('SURVEY', 80, 260);
  ctx.fillStyle = '#c7d2e8';
  ctx.font = '18px system-ui, sans-serif';
  SF._wrapText(ctx, 'Five worlds. One small ship. A signal older than the chart itself, waiting on Auralis.', 80, 300, 520, 26);
  SF._wrapText(ctx, 'Scan each world, land for its cargo, mind your fuel — Beacon Station is the only pump in the sector, and Helios burns the careless.', 80, 360, 520, 26);
  ctx.fillStyle = '#9fb0d0';
  ctx.font = '15px system-ui, sans-serif';
  const controls = [
    'W / ↑ — thrust      A D / ← → — steer      S / ↓ — brake',
    'Mouse — hold to steer & burn toward the cursor',
    'E — scan a world in range      L — land when slow & close',
    'Click a planet — set nav      R — restart      P — pause',
  ];
  for (let i = 0; i < controls.length; i += 1) ctx.fillText(controls[i], 80, 440 + i * 26);
  if (world.best > 0) {
    ctx.fillStyle = '#ffd678';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('Best score: ' + world.best + ' cr', 80, 570);
  }
  const bw = 260;
  const bh = 56;
  const bx = 80;
  const by = view.h - 120;
  const pulse = 0.85 + 0.15 * Math.sin(t * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#57c8ff';
  ctx.fillRect(bx, by, bw, bh);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#06121f';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▶  LAUNCH  [ENTER]', bx + bw / 2, by + 36);
  SF.currentButtons.push({ x: bx, y: by, w: bw, h: bh, action: 'confirm', label: 'LAUNCH' });
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5f6f8f';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('An original game — no network, no downloads, just this file.', 80, view.h - 24);
};

/** Pause overlay. */
SF._drawPause = function _drawPause(ctx, world) {
  const view = SF.view;
  ctx.fillStyle = 'rgba(5,8,16,0.7)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.fillStyle = '#e8eefc';
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', view.w / 2, view.h / 2 - 10);
  ctx.fillStyle = '#9fb0d0';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press P to resume · R to restart', view.w / 2, view.h / 2 + 30);
};

/** Win and lose screens: the verdict, the numbers, the way back. */
SF._drawEnd = function _drawEnd(ctx, world, won) {
  const view = SF.view;
  ctx.fillStyle = 'rgba(5,8,16,0.78)';
  ctx.fillRect(0, 0, view.w, view.h);
  const cx = view.w / 2;
  const cy = view.h / 2 - 40;
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7dff9e' : '#ff9a7a';
  ctx.font = '700 52px system-ui, sans-serif';
  ctx.fillText(won ? '✦ MISSION COMPLETE ✦' : world.outcome === 'stranded' ? '☹  STRANDED' : '☹  HULL LOST', cx, cy - 60);
  ctx.fillStyle = '#e8eefc';
  ctx.font = '18px system-ui, sans-serif';
  if (won) {
    ctx.fillText('The First Signal is aboard. Five worlds mapped, one mystery answered.', cx, cy - 16);
  } else if (world.outcome === 'stranded') {
    ctx.fillText('Out of fuel, adrift between the stars. Beacon Station was one burn away.', cx, cy - 16);
  } else {
    ctx.fillText('The hull gave out. The survey ends here — but the map remembers.', cx, cy - 16);
  }
  ctx.fillStyle = '#ffd678';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('SCORE  ' + world.finalScore + ' cr', cx, cy + 30);
  ctx.fillStyle = '#c7d2e8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Cargo & survey data: ' + world.credits + ' cr   ·   Time: ' + SF._clock(world.time) + '   ·   Worlds surveyed: ' + world.surveyedCount + '/5', cx, cy + 62);
  if (won) {
    const bonus = world.finalScore - world.credits;
    ctx.fillText('Time bonus (par ' + SF._clock(SF.config.PAR_SECONDS) + '): +' + bonus + ' cr', cx, cy + 88);
  }
  const bw = 280;
  const bh = 56;
  const bx = cx - bw / 2;
  const by = cy + 120;
  ctx.fillStyle = '#57c8ff';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = '#06121f';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('↻  FLY AGAIN  [R]', cx, by + 36);
  SF.currentButtons.push({ x: bx, y: by, w: bw, h: bh, action: 'restart', label: 'FLY AGAIN' });
};
