// Sunset Grand Prix — bootstrap and game loop. ?shot=start|play|end renders a
// deterministic screenshot scene; otherwise the game plays live.
import { STEP } from './config.js';
import { createInput } from './input.js';
import { PHASE, createRace, step } from './race.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fit() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
fit();
window.addEventListener('resize', fit);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

let race;
let input = null;
let announceAt = 0;

if (shot) {
  // Screenshot mode: stage the scene once and draw it (plus a slow idle
  // re-render so the frame is settled when the screenshot is taken).
  race = stageShot(shot, seed);
  draw(ctx, canvas, race);
  window.addEventListener('resize', () => draw(ctx, canvas, race));
  document.title = `Sunset Grand Prix — ${shot}`;
} else {
  race = createRace(seed);
  input = createInput(canvas);
  let last = performance.now();
  let acc = 0;
  const announce = (text) => {
    const now = performance.now();
    if (now - announceAt > 900) {
      status.textContent = text;
      announceAt = now;
    }
  };
  const frame = (now) => {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    while (acc >= STEP) {
      const ctrl = input.poll();
      if (ctrl.pause && (race.phase === PHASE.RACING || race.paused)) race.paused = !race.paused;
      if (!race.paused) step(race, ctrl, STEP);
      acc -= STEP;
    }
    draw(ctx, canvas, race);
    const player = race.cars[0];
    if (race.phase === PHASE.RACING) {
      announce(`Lap ${Math.min(player.lap, 3)} of 3, ${player.position === 1 ? '1st' : player.position === 2 ? '2nd' : player.position === 3 ? '3rd' : player.position + 'th'}, ${Math.round(Math.abs(player.speed) * 0.36)} kilometres per hour.`);
    } else if (race.phase === PHASE.FINISHED) {
      announce('Race complete. Press R to race again.');
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
