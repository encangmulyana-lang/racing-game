// Sunset Grand Prix — race simulation: car physics, AI rivals, lap timing,
// positions and the race state machine. Fixed-step, deterministic with a seed.
import { CAR, COLORS, RACE, STEP, TRACK } from './config.js';
import { buildCentreline, nearestSample, pointAt, progressOf } from './track.js';
import { TRACK_POINTS } from './config.js';

// Deterministic RNG (mulberry32) so screenshots are reproducible.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PHASE = { TITLE: 'title', COUNTDOWN: 'countdown', RACING: 'racing', FINISHED: 'finished' };

export function createRace(seed = 1) {
  const line = buildCentreline(TRACK_POINTS);
  const rand = rng(seed);
  const race = {
    seed,
    line,
    phase: PHASE.TITLE,
    time: 0,
    countdown: 0,
    cars: [],
    lapTimes: [], // per car: array of completed lap times
    bestLap: null,
    winner: null,
    results: null,
    particles: [],
    skid: [], // fading skid-mark segments {x1,y1,x2,y2,life}
    message: null,
    messageAt: 0,
    paused: false,
  };

  // Place the cars on the grid behind the start line (sample 0).
  const start = line.points[0];
  const nx = -Math.sin(start.angle);
  const ny = Math.cos(start.angle);
  const tx = Math.cos(start.angle);
  const ty = Math.sin(start.angle);
  for (let i = 0; i < RACE.cars; i += 1) {
    const slot = RACE.grid[i];
    const isPlayer = i === 0;
    race.cars.push({
      id: i,
      isPlayer,
      name: isPlayer ? 'YOU' : ['VEX', 'NOVA', 'ORIN'][i - 1],
      color: isPlayer ? COLORS.player : COLORS.rivals[i - 1],
      dark: isPlayer ? COLORS.playerDark : COLORS.rivalDark[i - 1],
      x: start.x + nx * slot.lateral - tx * slot.behind,
      y: start.y + ny * slot.lateral - ty * slot.behind,
      angle: start.angle,
      speed: 0,
      lap: 1,
      progress: 0,
      sample: 0,
      sector: 0,
      lapStart: 0,
      lapTime: 0,
      lastLap: null,
      best: null,
      finished: false,
      finishTime: null,
      position: i + 1,
      offTrack: false,
      drift: 0,
      // AI personality
      skill: isPlayer ? 0 : 0.94 + rand() * 0.08,
      lateral: isPlayer ? 0 : (rand() - 0.5) * 70,
      wobble: rand() * Math.PI * 2,
    });
  }
  race.cars.forEach((c) => {
    const s = nearestSample(line, c.x, c.y, 0);
    c.sample = s.index;
    c.progress = progressOf(line, s.index);
  });
  return race;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// One physics step for a car under a control object.
function stepCar(race, car, ctrl, dt) {
  const near = nearestSample(race.line, car.x, car.y, car.sample);
  car.sample = near.index;
  const offTrack = Math.abs(near.lateral) > TRACK.halfWidth;
  car.offTrack = offTrack;

  const maxSpeed = offTrack ? CAR.maxSpeedGrass : CAR.maxSpeed;
  if (ctrl.throttle) car.speed += CAR.accel * (offTrack ? 0.55 : 1) * dt;
  if (ctrl.brake) {
    car.speed -= (car.speed > 20 ? CAR.brake : CAR.accel * 0.6) * dt;
    if (car.speed < -CAR.reverseMax) car.speed = -CAR.reverseMax;
  }
  // Drag, heavier on grass.
  const drag = (offTrack ? CAR.grassDrag : CAR.drag) * dt;
  car.speed -= car.speed * drag;
  if (Math.abs(car.speed) < 4 && !ctrl.throttle && !ctrl.brake) car.speed = 0;
  if (car.speed > maxSpeed) car.speed = maxSpeed;

  // Steering: less authority at speed; handbrake adds turn and slide.
  const speedF = 1 / (1 + Math.abs(car.speed) / CAR.turnSpeedRef);
  const turnRate = (CAR.turnLow + (CAR.turnHigh - CAR.turnLow) * (1 - speedF)) * speedF * 2.2;
  const hand = ctrl.handbrake && Math.abs(car.speed) > 60 ? CAR.handbrakeTurn : 0;
  const steer = ctrl.steer * (turnRate + hand) * (car.speed >= 0 ? 1 : -1);
  car.angle += steer * dt * Math.min(1, Math.abs(car.speed) / 90 + 0.25);

  // Drift: a sideways slide while turning hard or handbraking.
  const sliding = Math.abs(ctrl.steer) > 0.6 && Math.abs(car.speed) > 240;
  car.drift = sliding || ctrl.handbrake ? Math.min(1, car.drift + dt * 3) : Math.max(0, car.drift - dt * 2);
  const slide = car.drift * 0.35 * Math.abs(car.speed);

  const vx = Math.cos(car.angle) * car.speed - Math.sin(car.angle) * slide * ctrl.steer;
  const vy = Math.sin(car.angle) * car.speed + Math.cos(car.angle) * slide * ctrl.steer;
  car.x += vx * dt;
  car.y += vy * dt;

  // Barrier: beyond the run-off, push back toward the centreline.
  const after = nearestSample(race.line, car.x, car.y, car.sample);
  if (after.dist > TRACK.halfWidth + TRACK.runoff) {
    const p = after.point;
    const push = after.dist - (TRACK.halfWidth + TRACK.runoff - 4);
    const dx = p.x - car.x;
    const dy = p.y - car.y;
    const d = Math.hypot(dx, dy) || 1;
    car.x += (dx / d) * push;
    car.y += (dy / d) * push;
    car.speed *= 0.55;
    if (Math.abs(car.speed) > 120) race.sparks(car.x, car.y);
  }
  car.sample = after.index;
  car.progress = progressOf(race.line, after.index);

  // Skid marks while drifting hard.
  if (car.drift > 0.55 && Math.abs(car.speed) > 200) {
    race.skid.push({
      x1: car.x - Math.cos(car.angle) * 14, y1: car.y - Math.sin(car.angle) * 14,
      x2: car.x - Math.cos(car.angle) * 22, y2: car.y - Math.sin(car.angle) * 22,
      life: 1,
    });
    if (race.skid.length > 400) race.skid.splice(0, race.skid.length - 400);
  }
  // Dust when off the asphalt.
  if (offTrack && Math.abs(car.speed) > 120 && Math.random() < 0.5) {
    race.particles.push({ x: car.x, y: car.y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, life: 0.6, size: 5 + Math.random() * 7 });
  }
}

// AI driver: chase a lookahead point on the racing line, speed by curvature.
function aiControl(race, car, dt) {
  const ahead = pointAt(race.line, car.progress + 0.012 + Math.abs(car.speed) / 5200);
  const targetX = ahead.x + -Math.sin(ahead.angle) * car.lateral;
  const targetY = ahead.y + Math.cos(ahead.angle) * car.lateral;
  const want = Math.atan2(targetY - car.y, targetX - car.x);
  const diff = angleDiff(want, car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  // Slow for corners: look at the curvature a little ahead.
  const corner = pointAt(race.line, car.progress + 0.03);
  const curve = race.line.points[corner.index].curve;
  let targetSpeed = CAR.maxSpeed * car.skill * (1 - Math.min(0.45, curve * 9));
  // Rubber-band: a rival behind the player gets a little extra pace.
  const player = race.cars[0];
  if (!car.isPlayer && player && !player.finished) {
    const gap = (player.lap - car.lap) * 1 + (player.progress - car.progress);
    if (gap > 0.05) targetSpeed *= 1.07;
    if (gap < -0.12) targetSpeed *= 0.96;
  }
  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 40 ? 1 : 0;
  return { steer, throttle, brake, handbrake: false };
}

function sectorOf(progress) {
  return Math.min(7, Math.floor(progress * 8));
}

function stepRace(race, ctrl, dt) {
  race.time += dt;
  // Particles and skid fade.
  for (let i = race.particles.length - 1; i >= 0; i -= 1) {
    const p = race.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) race.particles.splice(i, 1);
  }
  for (let i = race.skid.length - 1; i >= 0; i -= 1) {
    race.skid[i].life -= dt * 0.25;
    if (race.skid[i].life <= 0) race.skid.splice(i, 1);
  }

  if (race.phase === PHASE.COUNTDOWN) {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = PHASE.RACING;
      race.cars.forEach((c) => { c.lapStart = race.time; });
      race.message = 'GO!';
      race.messageAt = race.time;
    }
    return;
  }
  if (race.phase !== PHASE.RACING) return;

  // Player + AI.
  const player = race.cars[0];
  stepCar(race, player, ctrl, dt);
  for (let i = 1; i < race.cars.length; i += 1) {
    const car = race.cars[i];
    if (!car.finished) stepCar(race, car, aiControl(race, car, dt), dt);
  }

  // Car-to-car collision: simple circle push-apart.
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      const a = race.cars[i];
      const b = race.cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = CAR.radius * 1.7;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg * 0.96;
        b.speed = avg * 0.96;
      }
    }
  }

  // Lap + sector tracking, positions, finish.
  for (const car of race.cars) {
    if (car.finished) continue;
    const sector = sectorOf(car.progress);
    if (car.sector === 7 && sector === 0) {
      // Crossed the line after a full tour.
      const lapTime = race.time - car.lapStart;
      car.lastLap = lapTime;
      if (car.best === null || lapTime < car.best) car.best = lapTime;
      race.lapTimes.push({ car: car.id, lap: car.lap, time: lapTime });
      if (car.isPlayer && (race.bestLap === null || lapTime < race.bestLap)) race.bestLap = lapTime;
      car.lap += 1;
      car.lapStart = race.time;
      car.sector = 0;
      if (car.isPlayer) {
        race.message = car.lap > RACE.laps ? 'FINISH!' : car.lap === RACE.laps ? 'FINAL LAP' : `LAP ${car.lap}`;
        race.messageAt = race.time;
      }
      if (car.lap > RACE.laps) {
        car.finished = true;
        car.finishTime = race.time;
      }
    } else if (sector === (car.sector + 1) % 8) {
      car.sector = sector;
    }
    car.lapTime = race.time - car.lapStart;
  }

  // Positions by (lap, progress); finished cars keep their finish order.
  const order = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    if (a.lap !== b.lap) return b.lap - a.lap;
    return b.progress - a.progress;
  });
  order.forEach((car, i) => { car.position = i + 1; });

  // Race ends when the player finishes, or when everyone finishes.
  if (player.finished || race.cars.every((c) => c.finished)) {
    race.phase = PHASE.FINISHED;
    race.winner = order[0];
    race.results = order.map((car) => ({
      name: car.name,
      isPlayer: car.isPlayer,
      color: car.color,
      position: car.position,
      finished: car.finished,
      lap: car.lap,
      time: car.finishTime ?? race.time,
      best: car.best,
    }));
  }
}

// Sparks helper (barrier scrape): a few bright particles.
export function addSparks(race, x, y) {
  for (let i = 0; i < 6; i += 1) {
    race.particles.push({ x, y, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.5) * 220, life: 0.35, size: 3, spark: true });
  }
}

// Public step: handles the state machine; ctrl is the player's control object.
export function step(race, ctrl, dt) {
  race.sparks = (x, y) => addSparks(race, x, y);
  if (race.phase === PHASE.TITLE) {
    if (ctrl.confirm) {
      race.phase = PHASE.COUNTDOWN;
      race.countdown = RACE.countdownSeconds;
    }
    return;
  }
  if (race.phase === PHASE.FINISHED) {
    if (ctrl.restart) {
      const fresh = createRace(race.seed ?? 1);
      Object.assign(race, fresh);
      race.phase = PHASE.COUNTDOWN;
      race.countdown = RACE.countdownSeconds;
    }
    return;
  }
  stepRace(race, ctrl, dt);
}

export function startCountdown(race) {
  race.phase = PHASE.COUNTDOWN;
  race.countdown = RACE.countdownSeconds;
}
