// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// race forward from a fresh start for a fixed number of steps, steered by an
// autopilot that chases the racing line, so the frame is what a real race
// looks like — and the same seed always gives the same frame.
import { STEP } from './config.js';
import { PHASE, createRace, startCountdown, step } from './race.js';
import { pointAt } from './track.js';

const START_STEPS = 30; // title screen, cars on the grid
const PLAY_SECONDS = 10;
const END_LIMIT_SECONDS = 300;
const SAMPLE = STEP;

// Autopilot: full throttle, steer toward a lookahead point on the racing line.
function autopilot(race, car) {
  const ahead = pointAt(race.line, car.progress + 0.014 + Math.abs(car.speed) / 5200);
  const want = Math.atan2(ahead.y - car.y, ahead.x - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  const curve = race.line.points[ahead.index].curve;
  const targetSpeed = 540 * (1 - Math.min(0.45, curve * 9));
  return {
    steer,
    throttle: car.speed < targetSpeed ? 1 : 0,
    brake: car.speed > targetSpeed + 40 ? 1 : 0,
    handbrake: false,
    confirm: false,
    restart: false,
    pause: false,
    pointer: { x: 0, y: 0, down: false, clicked: false },
  };
}

/**
 * Set `race` to the named scene (start, play or end; any other name is start).
 * Returns the race, staged and ready to draw.
 */
export function stageShot(name, seed = 1) {
  const race = createRace(seed);
  if (name !== 'play' && name !== 'end') {
    // Title screen: cars on the grid, a breath of idling.
    for (let i = 0; i < START_STEPS; i += 1) step(race, autopilot(race, race.cars[0]), SAMPLE);
    race.phase = PHASE.TITLE;
    return race;
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  startCountdown(race);
  const steps = Math.floor(limit / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    step(race, autopilot(race, race.cars[0]), SAMPLE);
    if (race.phase === PHASE.FINISHED) break;
  }
  return race;
}
