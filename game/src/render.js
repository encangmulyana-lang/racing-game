// Sunset Grand Prix — all canvas drawing: terrain, the circuit, the cars,
// particles, the HUD, the minimap and the title / countdown / finish screens.
import { CAR, COLORS, RACE, TRACK, WORLD } from './config.js';
import { PHASE } from './race.js';
import { rng } from './race.js';

// Precomputed decoration, stable per seed: grass tufts, trees, sand patches.
function decorate(line, seed) {
  const rand = rng(seed * 7919 + 13);
  const trees = [];
  const tufts = [];
  const sands = [];
  for (let i = 0; i < 90; i += 1) {
    const x = rand() * WORLD.width;
    const y = rand() * WORLD.height;
    let clear = true;
    for (let s = 0; s < line.points.length; s += 12) {
      const p = line.points[s];
      if (Math.hypot(p.x - x, p.y - y) < TRACK.halfWidth + TRACK.runoff + 60) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    if (rand() < 0.45) trees.push({ x, y, r: 16 + rand() * 22 });
    else tufts.push({ x, y, r: 3 + rand() * 6 });
  }
  // Sand traps outside two fast corners.
  for (const [cx, cy, r] of [[2020, 980, 150], [760, 780, 130]]) sands.push({ x: cx, y: cy, r });
  return { trees, tufts, sands };
}

let decor = null;
function getDecor(line, seed) {
  if (!decor) decor = decorate(line, seed);
  return decor;
}

function fmtTime(t) {
  if (t === null || t === undefined) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

// Draw the circuit: asphalt ribbon, kerbs on corners, centre dashes, start line.
function drawTrack(ctx, line) {
  const pts = line.points;
  const path = (offset) => {
    ctx.beginPath();
    for (let i = 0; i <= pts.length; i += 1) {
      const p = pts[i % pts.length];
      const nx = -Math.sin(p.angle) * offset;
      const ny = Math.cos(p.angle) * offset;
      if (i === 0) ctx.moveTo(p.x + nx, p.y + ny);
      else ctx.lineTo(p.x + nx, p.y + ny);
    }
    ctx.closePath();
  };
  // Outer edge (dark border) then asphalt.
  ctx.fillStyle = COLORS.asphaltEdge;
  path(TRACK.halfWidth + 10);
  ctx.fill();
  ctx.fillStyle = COLORS.asphalt;
  path(TRACK.halfWidth);
  ctx.fill();
  // Kerbs: red/white blocks along both edges where the road curves.
  for (let i = 0; i < pts.length; i += 3) {
    const p = pts[i];
    if (p.curve < 0.004) continue;
    const red = Math.floor(i / 3) % 2 === 0;
    ctx.fillStyle = red ? COLORS.kerbRed : COLORS.kerbWhite;
    for (const side of [-1, 1]) {
      const nx = -Math.sin(p.angle) * side;
      const ny = Math.cos(p.angle) * side;
      ctx.save();
      ctx.translate(p.x + nx * (TRACK.halfWidth + 2), p.y + ny * (TRACK.halfWidth + 2));
      ctx.rotate(p.angle);
      ctx.fillRect(-7, -8, 14, 16);
      ctx.restore();
    }
  }
  // Centre dashed line.
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  for (let i = 0; i <= pts.length; i += 1) {
    const p = pts[i % pts.length];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  // Start / finish: checkered band across the road at sample 0.
  const s = pts[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle + Math.PI / 2);
  const w = TRACK.halfWidth * 2;
  const cell = 12;
  for (let ix = 0; ix < w / cell; ix += 1) {
    for (let iy = 0; iy < 2; iy += 1) {
      ctx.fillStyle = (ix + iy) % 2 === 0 ? '#111111' : '#f5f5f5';
      ctx.fillRect(-w / 2 + ix * cell, -12 + iy * cell, cell, cell);
    }
  }
  ctx.restore();
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.roundRect(-CAR.length / 2 + 3, -CAR.width / 2 + 4, CAR.length, CAR.width, 8);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.dark;
  ctx.beginPath();
  ctx.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 8);
  ctx.fill();
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.roundRect(-CAR.length / 2 + 2, -CAR.width / 2 + 2, CAR.length - 4, CAR.width - 4, 7);
  ctx.fill();
  // Cockpit + spoiler.
  ctx.fillStyle = 'rgba(20,24,34,0.9)';
  ctx.beginPath();
  ctx.roundRect(-4, -7, 14, 14, 5);
  ctx.fill();
  ctx.fillStyle = car.dark;
  ctx.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 - 1, 5, CAR.width + 2);
  // Headlights.
  ctx.fillStyle = '#fff6c8';
  ctx.fillRect(CAR.length / 2 - 3, -CAR.width / 2 + 3, 3, 4);
  ctx.fillRect(CAR.length / 2 - 3, CAR.width / 2 - 7, 3, 4);
  // Number for rivals.
  if (!car.isPlayer) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.id + 1), -10, 0);
  }
  ctx.restore();
  // Player marker: a small chevron above the car.
  if (car.isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y - 34);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-8, -4);
    ctx.lineTo(8, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawMinimap(ctx, race, x, y, w, h) {
  const sx = w / WORLD.width;
  const sy = h / WORLD.height;
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(x - 8, y - 8, w + 16, h + 16, 10);
  ctx.fill();
  ctx.strokeStyle = '#e8e6df';
  ctx.lineWidth = 4;
  ctx.beginPath();
  const pts = race.line.points;
  for (let i = 0; i <= pts.length; i += 8) {
    const p = pts[i % pts.length];
    const px = x + p.x * sx;
    const py = y + p.y * sy;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(x + car.x * sx, y + car.y * sy, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHUD(ctx, race, canvas) {
  const player = race.cars[0];
  const kmh = Math.round(Math.abs(player.speed) * 0.36);
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Top-left: lap + position.
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(16, 14, 210, 86, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 30, 50);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = player.position === 1 ? '#ffd34d' : '#ffffff';
  ctx.fillText(ordinal(player.position), 30, 84);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#cfd6de';
  ctx.fillText(`of ${race.cars.length}`, 92, 84);
  // Top-right: speed + times.
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(canvas.width - 226, 14, 210, 86, 12);
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`${kmh}`, canvas.width - 78, 52);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#cfd6de';
  ctx.fillText('km/h', canvas.width - 30, 52);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`Lap ${fmtTime(player.lapTime)}`, canvas.width - 30, 78);
  ctx.fillStyle = '#cfd6de';
  ctx.fillText(`Best ${fmtTime(race.bestLap)}`, canvas.width - 30, 94);
  // Bottom-centre: race progress bar.
  const bw = 420;
  const bx = (canvas.width - bw) / 2;
  const by = canvas.height - 34;
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(bx - 10, by - 12, bw + 20, 26, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + bw, by);
  ctx.stroke();
  for (const car of race.cars) {
    const f = Math.min(1, ((car.lap - 1) + car.progress) / RACE.laps);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(bx + f * bw, by, car.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  // Minimap bottom-right.
  drawMinimap(ctx, race, canvas.width - 220, canvas.height - 178, 190, 132);
  // Centre message (GO / LAP / FINAL LAP), fades after ~1.6s.
  if (race.message && race.time - race.messageAt < 1.8) {
    const a = Math.min(1, (1.8 - (race.time - race.messageAt)) / 0.5);
    ctx.globalAlpha = a;
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 8;
    ctx.strokeText(race.message, canvas.width / 2, canvas.height / 2 - 60);
    ctx.fillText(race.message, canvas.width / 2, canvas.height / 2 - 60);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function overlay(ctx, canvas, lines, sub) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,16,0.62)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb400';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(lines[0], canvas.width / 2, canvas.height / 2 - 70);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(lines[1], canvas.width / 2, canvas.height / 2 - 18);
  if (lines[2]) {
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#cfd6de';
    ctx.fillText(lines[2], canvas.width / 2, canvas.height / 2 + 22);
  }
  if (sub) {
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#ffd34d';
    ctx.fillText(sub, canvas.width / 2, canvas.height / 2 + 70);
  }
  ctx.restore();
}

// Main draw: camera follows the player; world first, then HUD and screens.
export function draw(ctx, canvas, race) {
  const player = race.cars[0];
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  // Camera: zoom to show the road ahead, centred on the player.
  const zoom = Math.min(W / 1750, H / 1000);
  const cx = player.x;
  const cy = player.y;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
  // Terrain.
  const d = getDecor(race.line, race.seed);
  ctx.fillStyle = COLORS.grassA;
  ctx.fillRect(cx - W / zoom, cy - H / zoom, (W / zoom) * 2, (H / zoom) * 2);
  ctx.fillStyle = COLORS.grassB;
  for (const t of d.tufts) {
    if (Math.abs(t.x - cx) > W / zoom || Math.abs(t.y - cy) > H / zoom) continue;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of d.sands) {
    ctx.fillStyle = COLORS.sand;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.r, s.r * 0.7, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pond, top-left of the circuit.
  ctx.fillStyle = COLORS.pond;
  ctx.beginPath();
  ctx.ellipse(560, 480, 150, 90, 0.3, 0, Math.PI * 2);
  ctx.fill();
  drawTrack(ctx, race.line);
  // Skid marks.
  ctx.strokeStyle = 'rgba(20,20,24,0.4)';
  ctx.lineWidth = 5;
  for (const s of race.skid) {
    ctx.globalAlpha = Math.max(0, s.life) * 0.5;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Trees (canopy + shadow).
  for (const t of d.trees) {
    if (Math.abs(t.x - cx) > W / zoom || Math.abs(t.y - cy) > H / zoom) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(t.x + 6, t.y + 8, t.r, t.r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.tree;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.treeDark;
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  // Particles (dust / sparks).
  for (const p of race.particles) {
    ctx.fillStyle = p.spark ? '#ffd34d' : 'rgba(210,190,150,0.55)';
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.life + 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Cars, rivals first so the player draws on top.
  for (let i = race.cars.length - 1; i >= 0; i -= 1) drawCar(ctx, race.cars[i]);
  ctx.restore();

  // HUD + screens (screen space).
  if (race.phase === PHASE.RACING || race.phase === PHASE.COUNTDOWN) drawHUD(ctx, race, canvas);
  if (race.phase === PHASE.TITLE) {
    overlay(ctx, canvas, ['SUNSET GRAND PRIX', '3 laps · 4 cars · beat the pack', 'Arrows / WASD to drive · Space to drift · P to pause'], 'Press Enter or click to start');
  } else if (race.phase === PHASE.COUNTDOWN) {
    const n = Math.ceil(race.countdown);
    ctx.save();
    ctx.font = 'bold 120px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb400';
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 10;
    const label = n > 0 ? String(n) : 'GO!';
    ctx.strokeText(label, W / 2, H / 2);
    ctx.fillText(label, W / 2, H / 2);
    ctx.restore();
  } else if (race.phase === PHASE.FINISHED && race.results) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,16,0.66)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb400';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText('RACE COMPLETE', W / 2, H / 2 - 150);
    const me = race.results.find((r) => r.isPlayer);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`You finished ${ordinal(me.position)} — ${fmtTime(me.time)}`, W / 2, H / 2 - 100);
    ctx.font = '22px sans-serif';
    race.results.forEach((r, i) => {
      const y = H / 2 - 52 + i * 34;
      const when = r.finished ? fmtTime(r.time) : `Lap ${Math.min(r.lap, RACE.laps)}/${RACE.laps}`;
      ctx.fillStyle = r.color;
      ctx.fillText(`${ordinal(r.position)}  ${r.name}  ${when}  ·  best ${fmtTime(r.best)}`, W / 2, y);
    });
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Press R to race again', W / 2, H / 2 + 110);
    ctx.restore();
  }
  if (race.paused) {
    overlay(ctx, canvas, ['PAUSED', '', ''], 'Press P to resume');
  }
}
