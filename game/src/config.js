// Sunset Grand Prix — configuration: the circuit, the cars, the race.
// All numbers are in world units (pixels at zoom 1) and seconds.

export const WORLD = { width: 2600, height: 1800 };

// The circuit: control points of a closed loop, driven clockwise.
// A fast bottom straight, a sweeping right-hander up the east side, a top
// straight, then a tight left-hand complex (the "Corkscrew") back down.
export const TRACK_POINTS = [
  [400, 1300],
  [900, 1420],
  [1400, 1380],
  [1800, 1180],
  [2050, 850],
  [2100, 500],
  [1850, 260],
  [1400, 220],
  [1050, 380],
  [900, 650],
  [700, 900],
  [450, 1050],
];

export const TRACK = {
  halfWidth: 72, // asphalt half-width; the road is 144 wide
  runoff: 120, // grass run-off beyond the asphalt before the barrier
  kerbEvery: 1, // kerb segments drawn per sampled point on corners
};

export const RACE = {
  laps: 3,
  cars: 4, // player + 3 rivals
  countdownSeconds: 3,
  // Grid slots behind the start line: [lateral offset, distance behind line]
  grid: [
    { lateral: -36, behind: 30 },
    { lateral: 36, behind: 30 },
    { lateral: -36, behind: 110 },
    { lateral: 36, behind: 110 },
  ],
};

export const CAR = {
  length: 44,
  width: 22,
  radius: 20, // collision circle
  maxSpeed: 540, // px/s on asphalt (~195 km/h on the HUD scale)
  maxSpeedGrass: 250,
  accel: 430,
  brake: 760,
  reverseMax: 190,
  drag: 0.32, // per second, proportional
  grassDrag: 1.15,
  // Steering: radians per second at full lock, scaled by speed.
  turnLow: 2.9,
  turnHigh: 1.5,
  turnSpeedRef: 620,
  handbrakeTurn: 1.6, // extra turn while drifting
};

export const COLORS = {
  grassA: '#3f7d3a',
  grassB: '#356e31',
  sand: '#c9a86a',
  asphalt: '#3a3f4a',
  asphaltEdge: '#2c303a',
  line: '#e8e6df',
  kerbRed: '#d8443c',
  kerbWhite: '#f2efe6',
  tree: '#2c5a28',
  treeDark: '#234a20',
  pond: '#3f6d8e',
  player: '#ffb400',
  playerDark: '#d18f00',
  rivals: ['#e8452c', '#2f7fe0', '#8e44ad'],
  rivalDark: ['#b32e1c', '#1f5cb0', '#6a2f82'],
};

export const STEP = 1 / 60; // fixed simulation step
export const SEED = 1; // deterministic seed for screenshots
