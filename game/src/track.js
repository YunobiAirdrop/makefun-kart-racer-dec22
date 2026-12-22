// Pantai Sambal Circuit: a closed Catmull-Rom loop sampled into a centerline.
// Everything (road, kerbs, minimap, AI racing line, lap progress) reads from these samples.

export const ROAD_HALF = 96;          // half the asphalt width, world px
export const WORLD = { w: 3400, h: 2400 };

// Control points of the loop, clockwise from the start straight (bottom edge).
const CONTROL = [
  [900, 1980], [1500, 2020], [2050, 1980], [2520, 1820], [2820, 1480],
  [2760, 1080], [2420, 820], [2520, 520], [2240, 300], [1760, 380],
  [1400, 240], [980, 340], [700, 620], [860, 920], [560, 1180],
  [520, 1560], [640, 1860],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

const PER_SEGMENT = 26;
export const CENTER = [];
for (let i = 0; i < CONTROL.length; i++) {
  const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
  const p1 = CONTROL[i];
  const p2 = CONTROL[(i + 1) % CONTROL.length];
  const p3 = CONTROL[(i + 2) % CONTROL.length];
  for (let j = 0; j < PER_SEGMENT; j++) {
    const [x, y] = catmull(p0, p1, p2, p3, j / PER_SEGMENT);
    CENTER.push({ x, y, tx: 0, ty: 0, nx: 0, ny: 0, curve: 0 });
  }
}
export const N = CENTER.length;
for (let i = 0; i < N; i++) {
  const a = CENTER[(i - 1 + N) % N], b = CENTER[(i + 1) % N], c = CENTER[i];
  let tx = b.x - a.x, ty = b.y - a.y;
  const len = Math.hypot(tx, ty) || 1;
  tx /= len; ty /= len;
  c.tx = tx; c.ty = ty; c.nx = -ty; c.ny = tx;
  const ahead = CENTER[(i + 14) % N];
  c.curve = Math.abs(Math.atan2(ahead.ty, ahead.tx) - Math.atan2(ty, tx));
  if (c.curve > Math.PI) c.curve = Math.PI * 2 - c.curve;
}

// Start/finish sits on the bottom straight, a little past control point 0.
export const START_IDX = 10;

export function sampleAt(idx, lateral = 0) {
  const c = CENTER[((Math.round(idx) % N) + N) % N];
  return { x: c.x + c.nx * lateral, y: c.y + c.ny * lateral, tx: c.tx, ty: c.ty, nx: c.nx, ny: c.ny, curve: c.curve };
}

export function headingAt(idx) {
  const c = CENTER[((idx % N) + N) % N];
  return Math.atan2(c.ty, c.tx);
}

// Nearest centerline sample to (x,y), searching a window around `hint` so karts
// never snap to a parallel straight on the other side of the infield.
export function nearestIdx(x, y, hint, window = 60) {
  let best = hint, bestD = Infinity;
  for (let o = -window; o <= window; o++) {
    const i = (((hint + o) % N) + N) % N;
    const c = CENTER[i];
    const d = (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { idx: best, dist: Math.sqrt(bestD) };
}

export function globalNearestIdx(x, y) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < N; i += 2) {
    const c = CENTER[i];
    const d = (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return nearestIdx(x, y, best, 4).idx;
}

// Item-box rows: four rows of three boxes spread around the lap.
export const ITEM_ROWS = [0.16, 0.42, 0.66, 0.88].map(f => Math.floor(f * N));

// Boost pads on two straights (chevron strips that shove you forward).
export const BOOST_PADS = [0.30, 0.78].map(f => Math.floor(f * N));

// Deterministic decoration scatter (seeded LCG) so every load paints the same circuit.
function lcg(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const DECOR = (() => {
  const rnd = lcg(20261222);
  const trees = [], tents = [], tires = [], cones = [], flowers = [];
  let guard = 0;
  while (trees.length < 150 && guard++ < 4000) {
    const x = 80 + rnd() * (WORLD.w - 160), y = 80 + rnd() * (WORLD.h - 160);
    const near = CENTER[globalNearestIdx(x, y)];
    if (Math.hypot(near.x - x, near.y - y) < ROAD_HALF + 70) continue;
    trees.push({ x, y, r: 26 + rnd() * 30, hue: rnd() });
  }
  for (let i = 0; i < 900; i++) {
    const x = rnd() * WORLD.w, y = rnd() * WORLD.h;
    const near = CENTER[globalNearestIdx(x, y)];
    if (Math.hypot(near.x - x, near.y - y) < ROAD_HALF + 26) continue;
    flowers.push({ x, y, c: ['#ffd94d', '#ff7d9c', '#ffffff', '#c39bff'][i % 4] });
  }
  // Tire stacks guarding the outside of the sharpest corners.
  for (let i = 0; i < N; i += 6) {
    if (CENTER[i].curve < 0.55) continue;
    const side = Math.sign(
      CENTER[(i + 20) % N].x * CENTER[i].ny - CENTER[(i + 20) % N].y * CENTER[i].nx) || 1;
    const p = sampleAt(i, -side * (ROAD_HALF + 34));
    tires.push({ x: p.x, y: p.y });
  }
  // Market tents + bunting poles in the infield near the start straight.
  const tentSpots = [[1150, 1620], [1420, 1640], [1700, 1600], [1250, 760], [2050, 1250], [950, 1250]];
  for (const [x, y] of tentSpots) tents.push({ x, y, c: ['#e8452c', '#f5a623', '#2c9be8', '#7ac74f'][tents.length % 4] });
  for (let i = 0; i < 26; i++) {
    const p = sampleAt(START_IDX - 60 + i * 5, (i % 2 ? 1 : -1) * (ROAD_HALF + 22));
    cones.push({ x: p.x, y: p.y });
  }
  return { trees, tents, tires, cones, flowers };
})();
