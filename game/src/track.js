// The circuit geometry: a closed Catmull-Rom spline through TRACK_POINTS,
// sampled into a dense centreline, with helpers to find where a car is on it.
import { TRACK_POINTS, TRACK } from './config.js';

// Sample the closed spline. Returns an array of {x, y, angle, curve} where
// angle is the tangent direction and curve is the local curvature (0 = straight).
export function buildCentreline(points, samplesPerSegment = 24) {
  const n = points.length;
  const pts = [];
  const catmull = (p0, p1, p2, p3, t) => {
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let s = 0; s < samplesPerSegment; s += 1) {
      const t = s / samplesPerSegment;
      pts.push({ x: catmull(p0[0], p1[0], p2[0], p3[0], t), y: catmull(p0[1], p1[1], p2[1], p3[1], t) });
    }
  }
  // Tangent angle + curvature per sample (from neighbours).
  const m = pts.length;
  for (let i = 0; i < m; i += 1) {
    const a = pts[(i - 1 + m) % m];
    const b = pts[(i + 1) % m];
    pts[i].angle = Math.atan2(b.y - a.y, b.x - a.x);
    let d = pts[i].angle - pts[(i - 1 + m) % m].angle;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    pts[i].curve = Math.abs(d);
  }
  // Arc length per sample, and total length.
  let total = 0;
  for (let i = 0; i < m; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % m];
    a.seg = Math.hypot(b.x - a.x, b.y - a.y);
    total += a.seg;
  }
  return { points: pts, length: total };
}

// Nearest centreline sample to (x, y). Searches from a hint index first (the
// car moves a little per step, so the nearest point is almost always near the
// last one) and falls back to a full scan.
export function nearestSample(line, x, y, hint = 0) {
  const pts = line.points;
  const m = pts.length;
  let best = hint % m;
  let bestD = Infinity;
  const scan = (from, count) => {
    for (let k = 0; k < count; k += 1) {
      const i = (from + k) % m;
      const dx = pts[i].x - x;
      const dy = pts[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  };
  scan(hint, 60);
  // If the best is at the edge of the window, the car may have jumped; scan all.
  if (bestD > (TRACK.halfWidth + TRACK.runoff) * (TRACK.halfWidth + TRACK.runoff) * 4) {
    scan(0, m);
  }
  const p = pts[best];
  const dx = x - p.x;
  const dy = y - p.y;
  // Signed lateral offset: positive = left of the direction of travel.
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  const lateral = dx * nx + dy * ny;
  return { index: best, dist: Math.sqrt(bestD), lateral, point: p };
}

// Progress along the lap as a fraction 0..1, from a centreline index.
export function progressOf(line, index) {
  let s = 0;
  for (let i = 0; i < index; i += 1) s += line.points[i].seg;
  return s / line.length;
}

// A point on the centreline at progress f (0..1), for the racing line / AI.
export function pointAt(line, f) {
  const target = ((f % 1) + 1) % 1 * line.length;
  let s = 0;
  const pts = line.points;
  for (let i = 0; i < pts.length; i += 1) {
    if (s + pts[i].seg >= target) {
      const t = (target - s) / pts[i].seg;
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: a.angle, index: i };
    }
    s += pts[i].seg;
  }
  return { x: pts[0].x, y: pts[0].y, angle: pts[0].angle, index: 0 };
}
