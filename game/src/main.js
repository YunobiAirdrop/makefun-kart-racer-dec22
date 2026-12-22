// Sambal Sprint GP — an original 8-kart racer on the Pantai Sambal Circuit.
// Race 3 laps against 7 rivals: drift for boost, grab item boxes (chili turbo,
// oil slick, homing cabe rocket, daun shield), hit boost pads, cross first.
import { CENTER, N, ROAD_HALF, START_IDX, ITEM_ROWS, BOOST_PADS, DECOR, sampleAt, headingAt, nearestIdx } from './track.js';
import { draw } from './render.js';
import { initAudio, setEngine, toggleMute, sfx, muted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const LAPS = 3;

const RACER_DEFS = [
  { name: 'YOU', color: '#e8321e', dark: '#8f1d10', helmet: '#ffd94d', skill: 1.0 },
  { name: 'Sinta', color: '#12b5a5', dark: '#0a6e64', helmet: '#ffffff', skill: 0.958 },
  { name: 'Bimo', color: '#2c7be8', dark: '#1a4d94', helmet: '#ffd94d', skill: 0.948 },
  { name: 'Rara', color: '#f25c9e', dark: '#a83268', helmet: '#ffffff', skill: 0.938 },
  { name: 'Dimas', color: '#f5821f', dark: '#a3540d', helmet: '#263238', skill: 0.928 },
  { name: 'Putri', color: '#8b5cf6', dark: '#5b34b8', helmet: '#ffd94d', skill: 0.918 },
  { name: 'Joko', color: '#57b93c', dark: '#357024', helmet: '#ffffff', skill: 0.908 },
  { name: 'Ayu', color: '#f5c81f', dark: '#a8870d', helmet: '#e8321e', skill: 0.898 },
];
export const ITEMS = {
  boost: { label: 'CHILI TURBO', icon: '🌶' },
  rocket: { label: 'CABE ROCKET', icon: '🚀' },
  oil: { label: 'OIL SLICK', icon: '🛢' },
  shield: { label: 'DAUN SHIELD', icon: '🛡' },
};

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const state = {
  mode: 'menu',           // menu | countdown | race | finish
  paused: false,
  time: 0,                // race clock (s)
  countdown: 0,
  message: '', messageT: 0,
  racers: [],
  boxes: [], slicks: [], rockets: [], particles: [], skids: [],
  camera: { x: 1200, y: 1980, zoom: 1 },
  shake: 0,
  standings: [],
  playerBestLap: null,
  shot: shotMode,
  W, H, laps: LAPS,
};
state.centerline = CENTER; // exposed for devtools play-testing / autopilot checks
window.__sambal = state;

function makeKart(def, i) {
  return {
    ...def, id: i, isPlayer: i === 0,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0,
    idx: START_IDX, prog: 0, lap: 1, lapStart: 0, bestLap: null, finishTime: null,
    item: null, boostT: 0, shieldT: 0, spinT: 0, spinDir: 1,
    drift: 0, driftCharge: 0, offroad: false, wrongWay: false,
    lane: (i % 3 - 1) * 42, laneT: 2 + i, itemT: 3 + i * 1.7, padCool: 0,
    wobble: Math.random() * Math.PI * 2, finished: false,
  };
}

function gridPosition(kart, slot) {
  // Two staggered columns behind the start line, pole position front-left.
  const row = Math.floor(slot / 2);
  const back = 56 + row * 98;
  const lateral = slot % 2 === 0 ? -54 : 54;
  const p = sampleAt(START_IDX - Math.round(back / 22), lateral);
  kart.x = p.x; kart.y = p.y;
  kart.angle = headingAt(START_IDX);
  kart.vx = 0; kart.vy = 0; kart.speed = 0;
  kart.idx = ((START_IDX - Math.round(back / 22)) % N + N) % N;
  kart.prog = -back / 22;
  kart.lap = 1; kart.lapStart = 0; kart.bestLap = null; kart.finishTime = null;
  kart.item = null; kart.boostT = 0; kart.shieldT = 0; kart.spinT = 0;
  kart.drift = 0; kart.driftCharge = 0; kart.finished = false;
}

function resetRace(demo = false) {
  state.racers = RACER_DEFS.map(makeKart);
  // Player starts 5th on the grid: places to gain, rivals all around in frame.
  const slots = [4, 0, 1, 2, 3, 5, 6, 7];
  state.racers.forEach((k, i) => gridPosition(k, demo ? i : slots[i]));
  state.boxes = [];
  for (const rowIdx of ITEM_ROWS) {
    for (const lateral of [-56, 0, 56]) {
      const p = sampleAt(rowIdx, lateral);
      state.boxes.push({ x: p.x, y: p.y, idx: rowIdx, lateral, active: true, respawn: 0, bob: Math.random() * 6 });
    }
  }
  state.slicks = []; state.rockets = []; state.particles = []; state.skids = [];
  state.time = 0; state.message = ''; state.messageT = 0;
  state.playerBestLap = null;
  updateStandings();
  snapCamera();
}

function snapCamera() {
  const p = state.racers[0];
  if (p) { state.camera.x = p.x; state.camera.y = p.y; }
}

function startRace() {
  initAudio();
  resetRace(false);
  state.mode = 'countdown';
  state.countdown = 3.6;
  state.paused = false;
  sfx.click();
}

function updateStandings() {
  state.standings = [...state.racers].sort((a, b) => {
    if (a.finishTime != null && b.finishTime != null) return a.finishTime - b.finishTime;
    if (a.finishTime != null) return -1;
    if (b.finishTime != null) return 1;
    return b.prog - a.prog;
  });
  state.standings.forEach((k, i) => { k.position = i + 1; });
}

// ------------------------------------------------------------- input
const keys = {};
let pointer = null; // {x,y,down}
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys[k] = true;
  initAudio();
  if (state.mode === 'menu' && (k === 'enter' || k === ' ')) startRace();
  else if (state.mode === 'finish' && (k === 'r' || k === 'enter')) startRace();
  else if (state.mode === 'race' || state.mode === 'countdown') {
    if (k === ' ' || k === 'e' || k === 'x') useItem(state.racers[0]);
    if (k === 'p' || k === 'escape') state.paused = !state.paused;
    if (k === 'r') startRace();
  }
  if (k === 'm') toggleMute();
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  pointer = { ...canvasPoint(e), down: true, t: performance.now() };
  if (state.mode === 'menu') startRace();
  else if (state.mode === 'finish') startRace();
});
canvas.addEventListener('pointermove', (e) => { if (pointer) Object.assign(pointer, canvasPoint(e)); });
addEventListener('pointerup', () => {
  if (pointer && state.mode === 'race' && performance.now() - pointer.t < 220) useItem(state.racers[0]);
  pointer = null;
});

function playerInput() {
  const up = keys['w'] || keys['arrowup'];
  const down = keys['s'] || keys['arrowdown'];
  let steer = (keys['a'] || keys['arrowleft'] ? -1 : 0) + (keys['d'] || keys['arrowright'] ? 1 : 0);
  let throttle = up ? 1 : down ? -0.55 : 0;
  if (pointer && state.mode === 'race') {
    // Hold the mouse: steer toward the pointer side, throttle held open.
    steer = Math.max(-1, Math.min(1, (pointer.x - W / 2) / 260));
    throttle = 1;
  }
  return { steer, throttle, drift: !!(keys['shift'] || keys['c'] || keys['z']) };
}

// ------------------------------------------------------------- items
function rollItem(kart) {
  const pos = kart.position || 5;
  const table = pos <= 2
    ? [['oil', 4], ['shield', 3], ['boost', 2], ['rocket', 1]]
    : pos <= 5
      ? [['boost', 4], ['rocket', 3], ['shield', 2], ['oil', 2]]
      : [['boost', 4], ['rocket', 4], ['shield', 2], ['oil', 1]];
  let total = table.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [name, w] of table) { if ((r -= w) <= 0) return name; }
  return 'boost';
}

function useItem(kart) {
  if (!kart || !kart.item || state.mode !== 'race' || kart.spinT > 0) return;
  const item = kart.item;
  kart.item = null;
  if (item === 'boost') {
    kart.boostT = Math.max(kart.boostT, 1.6);
    if (kart.isPlayer) { sfx.boost(); state.shake = Math.max(state.shake, 3); }
    burst(kart.x, kart.y, 18, '#ff7a1a', 160);
  } else if (item === 'shield') {
    kart.shieldT = 9;
    if (kart.isPlayer) sfx.shield();
  } else if (item === 'oil') {
    const bx = kart.x - Math.cos(kart.angle) * 46, by = kart.y - Math.sin(kart.angle) * 46;
    state.slicks.push({ x: bx, y: by, owner: kart.id, age: 0, life: 22 });
    if (kart.isPlayer) sfx.oil();
  } else if (item === 'rocket') {
    // Home on the nearest rival ahead in race order.
    const ahead = state.racers.filter(o => o !== kart && o.prog > kart.prog && !o.finished)
      .sort((a, b) => a.prog - b.prog)[0] || null;
    state.rockets.push({
      x: kart.x + Math.cos(kart.angle) * 40, y: kart.y + Math.sin(kart.angle) * 40,
      angle: kart.angle, speed: 520, owner: kart.id, target: ahead, life: 6,
    });
    if (kart.isPlayer) sfx.rocket();
  }
}

function spinKart(kart, cause) {
  if (kart.shieldT > 0) {
    kart.shieldT = 0;
    burst(kart.x, kart.y, 16, '#7be382', 180);
    if (kart.isPlayer) { sfx.shield(); flash('SHIELD SAVED YOU!'); }
    return;
  }
  if (kart.spinT > 0) return;
  kart.spinT = 1.15;
  kart.spinDir = Math.random() < 0.5 ? -1 : 1;
  kart.drift = 0; kart.driftCharge = 0;
  burst(kart.x, kart.y, 22, cause === 'rocket' ? '#ffb01a' : '#cfd8dc', 220);
  if (kart.isPlayer) { sfx.spin(); state.shake = Math.max(state.shake, 6); flash(cause === 'rocket' ? 'ROCKETED!' : 'OIL SLICK!'); }
}

function burst(x, y, n, color, power) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = power * (0.3 + Math.random() * 0.9);
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.45 + Math.random() * 0.5, age: 0, color, r: 2.5 + Math.random() * 4.5,
    });
  }
}

function flash(text, dur = 1.8) { state.message = text; state.messageT = dur; }

// ------------------------------------------------------------- driving
function aiInput(kart, dt) {
  kart.laneT -= dt;
  if (kart.laneT <= 0) { kart.laneT = 2.5 + Math.random() * 3; kart.lane = (Math.random() * 2 - 1) * 52; }
  // Swerve away from oil just ahead.
  let lane = kart.lane;
  for (const s of state.slicks) {
    const dx = s.x - kart.x, dy = s.y - kart.y;
    const fwd = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    if (fwd > 0 && fwd < 130 && Math.abs(dx * -Math.sin(kart.angle) + dy * Math.cos(kart.angle)) < 46) {
      lane = Math.max(-64, Math.min(64, lane + (lane >= 0 ? 60 : -60)));
    }
  }
  const look = 9 + Math.floor(Math.abs(kart.speed) / 26);
  const target = sampleAt(kart.idx + look, lane);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  let diff = want - kart.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const curveAhead = CENTER[(kart.idx + 16) % N].curve;
  const throttle = Math.abs(diff) > 1.15 ? 0.25 : curveAhead > 0.75 && kart.speed > 300 ? 0.55 : 1;
  // Item brain: fire rockets at a close rival ahead, drop oil when chased.
  kart.itemT -= dt;
  if (kart.item && kart.itemT <= 0 && state.mode === 'race') {
    const aheadGap = Math.min(...state.racers.filter(o => o !== kart && o.prog > kart.prog).map(o => o.prog - kart.prog), 999);
    const behindGap = Math.min(...state.racers.filter(o => o !== kart && o.prog < kart.prog).map(o => kart.prog - o.prog), 999);
    if (kart.item === 'rocket' && aheadGap < 26) { useItem(kart); kart.itemT = 4; }
    else if (kart.item === 'oil' && behindGap < 16) { useItem(kart); kart.itemT = 4; }
    else if (kart.item === 'boost' && curveAhead < 0.35) { useItem(kart); kart.itemT = 4; }
    else if (kart.item === 'shield') { useItem(kart); kart.itemT = 4; }
    else kart.itemT = 0.6;
  }
  return { steer: Math.max(-1, Math.min(1, diff * 2.4)), throttle, drift: Math.abs(diff) > 0.62 && kart.speed > 300 };
}

function driveKart(kart, input, dt) {
  const player = state.racers[0];
  let maxSpeed = 438 * (kart.isPlayer ? 1 : kart.skill);
  if (!kart.isPlayer && state.mode === 'race') {
    // Gentle rubber-banding keeps the pack (and the fight for 1st) alive.
    const gap = kart.prog - player.prog;
    maxSpeed *= gap > 70 ? 0.938 : gap < -90 ? 1.04 : 1 + (-gap / 90) * 0.018;
  }
  if (kart.offroad) maxSpeed *= 0.46;
  if (kart.boostT > 0) maxSpeed *= 1.38;

  if (kart.spinT > 0) {
    kart.spinT -= dt;
    kart.angle += kart.spinDir * 9 * dt * Math.max(0.25, kart.spinT);
    kart.vx *= Math.pow(0.12, dt); kart.vy *= Math.pow(0.12, dt);
  } else {
    const speedFrac = Math.min(1, Math.abs(kart.speed) / 300);
    const drifting = input.drift && Math.abs(input.steer) > 0.25 && kart.speed > 235;
    if (drifting) {
      if (kart.drift === 0) kart.drift = Math.sign(input.steer);
      kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
      kart.angle += kart.drift * 2.55 * dt * (0.55 + speedFrac * 0.6);
      if (Math.random() < 0.75) {
        state.particles.push({
          x: kart.x - Math.cos(kart.angle) * 26 + (Math.random() - 0.5) * 22,
          y: kart.y - Math.sin(kart.angle) * 26 + (Math.random() - 0.5) * 22,
          vx: -kart.vx * 0.15, vy: -kart.vy * 0.15,
          life: 0.55, age: 0, color: kart.driftCharge > 0.9 ? '#ffb01a' : '#e8eef2', r: 5 + Math.random() * 6,
        });
      }
      state.skids.push({ x: kart.x, y: kart.y, angle: kart.angle, age: 0 });
      if (state.skids.length > 700) state.skids.splice(0, 120);
    } else {
      if (kart.drift !== 0) {
        if (kart.driftCharge > 0.85) {
          kart.boostT = Math.max(kart.boostT, 0.85);
          if (kart.isPlayer) { sfx.driftBoost(); flash('DRIFT BOOST!', 0.9); }
        }
        kart.drift = 0; kart.driftCharge = 0;
      }
      const turn = 2.75 * (0.38 + speedFrac * 0.72) * (kart.speed < -5 ? -1 : 1);
      kart.angle += input.steer * turn * dt;
    }
    const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
    const accel = input.throttle > 0 ? 335 : input.throttle < 0 ? 300 : 0;
    kart.vx += fx * accel * input.throttle * dt;
    kart.vy += fy * accel * input.throttle * dt;
    if (kart.boostT > 0) { kart.vx += fx * 620 * dt; kart.vy += fy * 620 * dt; }
    // Grip: bleed sideways velocity; drifting keeps more slide.
    const fwdV = kart.vx * fx + kart.vy * fy;
    const sideV = kart.vx * -fy + kart.vy * fx;
    const grip = Math.pow(kart.drift ? 0.06 : 0.0006, dt);
    const capped = Math.max(-150, Math.min(maxSpeed, fwdV));
    const drag = input.throttle === 0 ? Math.pow(0.45, dt) : 1;
    kart.vx = (fx * capped + -fy * sideV * grip) * drag;
    kart.vy = (fy * capped + fx * sideV * grip) * drag;
  }
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = kart.vx * Math.cos(kart.angle) + kart.vy * Math.sin(kart.angle);
  kart.boostT = Math.max(0, kart.boostT - dt);
  kart.shieldT = Math.max(0, kart.shieldT - dt);
  kart.padCool = Math.max(0, kart.padCool - dt);
  kart.wobble += dt * (2 + Math.abs(kart.speed) / 60);

  // Track position, lap progress, offroad.
  const near = nearestIdx(kart.x, kart.y, kart.idx, 70);
  let delta = near.idx - kart.idx;
  if (delta > N / 2) delta -= N;
  if (delta < -N / 2) delta += N;
  kart.idx = near.idx;
  if (state.mode === 'race' || state.mode === 'finish') kart.prog += delta;
  kart.offroad = near.dist > ROAD_HALF - 6;
  const c = CENTER[kart.idx];
  kart.wrongWay = kart.speed > 90 && (Math.cos(kart.angle) * c.tx + Math.sin(kart.angle) * c.ty) < -0.55;

  const newLap = Math.max(1, Math.min(LAPS, Math.floor(kart.prog / N) + 1));
  if (newLap > kart.lap && state.mode === 'race') {
    const lapTime = state.time - kart.lapStart;
    if (kart.bestLap == null || lapTime < kart.bestLap) kart.bestLap = lapTime;
    kart.lapStart = state.time;
    if (kart.isPlayer) {
      state.playerBestLap = kart.bestLap;
      if (newLap === LAPS) { flash('FINAL LAP!'); sfx.finalLap(); }
      else { flash(`LAP ${newLap} / ${LAPS}`); sfx.lap(); }
    }
  }
  kart.lap = newLap;
  if (!kart.finished && kart.prog >= LAPS * N && state.mode === 'race') {
    kart.finished = true;
    kart.finishTime = state.time;
    if (kart.isPlayer) finishRace();
    else if (state.racers[0].finished === false) flash(`${kart.name} finished!`, 1.4);
  }

  // Tire stacks are solid.
  for (const t of DECOR.tires) {
    const dx = kart.x - t.x, dy = kart.y - t.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < 52 * 52 && d2 > 0.01) {
      const d = Math.sqrt(d2);
      kart.x = t.x + dx / d * 52; kart.y = t.y + dy / d * 52;
      kart.vx *= 0.55; kart.vy *= 0.55;
      if (kart.isPlayer && Math.abs(kart.speed) > 160) { sfx.bump(); state.shake = Math.max(state.shake, 4); }
    }
  }
  // Boost pads.
  if (kart.padCool <= 0 && state.mode === 'race') {
    for (const padIdx of BOOST_PADS) {
      const p = CENTER[padIdx];
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 78) {
        kart.boostT = Math.max(kart.boostT, 1.0);
        kart.padCool = 2.5;
        if (kart.isPlayer) { sfx.boost(); flash('BOOST PAD!', 0.9); }
        burst(kart.x, kart.y, 12, '#39d5f0', 150);
      }
    }
  }
  // Item boxes.
  if (!kart.item && state.mode === 'race') {
    for (const box of state.boxes) {
      if (!box.active) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 40) {
        box.active = false; box.respawn = 6;
        kart.item = rollItem(kart);
        kart.itemT = 2.5 + Math.random() * 3;
        burst(box.x, box.y, 14, '#ffd94d', 170);
        if (kart.isPlayer) { sfx.pickup(); flash(ITEMS[kart.item].label + ' — SPACE!', 1.3); }
        break;
      }
    }
  }
  // Oil slicks.
  for (const s of state.slicks) {
    if (s.age < 0.8 && s.owner === kart.id) continue;
    if (Math.hypot(kart.x - s.x, kart.y - s.y) < 36 && Math.abs(kart.speed) > 60) {
      s.life = 0;
      spinKart(kart, 'oil');
    }
  }
  // Exhaust flames while boosting.
  if (kart.boostT > 0 && Math.random() < 0.9) {
    state.particles.push({
      x: kart.x - Math.cos(kart.angle) * 34, y: kart.y - Math.sin(kart.angle) * 34,
      vx: -Math.cos(kart.angle) * 240 + (Math.random() - 0.5) * 60,
      vy: -Math.sin(kart.angle) * 240 + (Math.random() - 0.5) * 60,
      life: 0.32, age: 0, color: Math.random() < 0.5 ? '#ff7a1a' : '#ffd94d', r: 6 + Math.random() * 7,
    });
  }
  if (kart.offroad && Math.abs(kart.speed) > 140 && Math.random() < 0.5) {
    state.particles.push({
      x: kart.x + (Math.random() - 0.5) * 30, y: kart.y + (Math.random() - 0.5) * 30,
      vx: -kart.vx * 0.2, vy: -kart.vy * 0.2, life: 0.5, age: 0, color: '#9ccc65', r: 4 + Math.random() * 5,
    });
  }
}

function kartCollisions() {
  const ks = state.racers;
  for (let i = 0; i < ks.length; i++) {
    for (let j = i + 1; j < ks.length; j++) {
      const a = ks[i], b = ks[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 58 * 58 || d2 < 0.01) continue;
      const d = Math.sqrt(d2), push = (58 - d) / 2;
      const nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        a.vx += nx * rel * 0.42; a.vy += ny * rel * 0.42;
        b.vx -= nx * rel * 0.42; b.vy -= ny * rel * 0.42;
        if ((a.isPlayer || b.isPlayer) && rel < -90) { sfx.bump(); state.shake = Math.max(state.shake, 3.5); }
      }
    }
  }
}

function finishRace() {
  state.mode = 'finish';
  updateStandings();
  const pos = state.racers[0].position;
  flash(pos === 1 ? 'YOU WIN!' : `FINISHED ${pos}${['st', 'nd', 'rd'][pos - 1] || 'th'}`, 4);
  sfx.fanfare();
  const p = state.racers[0];
  for (let i = 0; i < 90; i++) {
    state.particles.push({
      x: p.x + (Math.random() - 0.5) * 500, y: p.y - 160 + (Math.random() - 0.5) * 120,
      vx: (Math.random() - 0.5) * 90, vy: 60 + Math.random() * 130,
      life: 1.6 + Math.random(), age: 0,
      color: ['#e8321e', '#ffd94d', '#12b5a5', '#f25c9e', '#2c7be8'][i % 5], r: 3.5 + Math.random() * 4,
    });
  }
}

// ------------------------------------------------------------- update
function update(dt) {
  if (state.paused) return;
  state.messageT = Math.max(0, state.messageT - dt);
  state.shake = Math.max(0, state.shake - dt * 14);
  for (const box of state.boxes) {
    box.bob += dt * 3;
    if (!box.active) { box.respawn -= dt; if (box.respawn <= 0) box.active = true; }
  }
  for (const s of state.slicks) { s.age += dt; s.life -= dt; }
  state.slicks = state.slicks.filter(s => s.life > 0);
  for (const p of state.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(0.2, dt); p.vy *= Math.pow(0.2, dt); }
  state.particles = state.particles.filter(p => p.age < p.life);
  for (const s of state.skids) s.age += dt;
  state.skids = state.skids.filter(s => s.age < 9);

  // Rockets home in, wobble, and burst on contact.
  for (const r of state.rockets) {
    r.life -= dt;
    if (r.target && !r.target.finished) {
      const want = Math.atan2(r.target.y - r.y, r.target.x - r.x);
      let diff = want - r.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      r.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff * 4 * dt));
    }
    r.speed = Math.min(760, r.speed + 420 * dt);
    r.x += Math.cos(r.angle) * r.speed * dt;
    r.y += Math.sin(r.angle) * r.speed * dt;
    state.particles.push({
      x: r.x - Math.cos(r.angle) * 22, y: r.y - Math.sin(r.angle) * 22,
      vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
      life: 0.4, age: 0, color: '#e8eef2', r: 5 + Math.random() * 5,
    });
    for (const k of state.racers) {
      if (k.id === r.owner || k.finished) continue;
      if (Math.hypot(k.x - r.x, k.y - r.y) < 44) {
        r.life = 0;
        if (k.isPlayer || state.racers[r.owner].isPlayer) sfx.boom();
        spinKart(k, 'rocket');
        break;
      }
    }
  }
  state.rockets = state.rockets.filter(r => r.life > 0);

  if (state.mode === 'menu') {
    // Attract mode: the whole field laps on its own behind the title.
    for (const k of state.racers) driveKart(k, aiInput(k, dt), dt);
    kartCollisions();
    updateStandings();
    const leader = state.standings[0];
    state.camera.x += (leader.x - state.camera.x) * Math.min(1, dt * 2.2);
    state.camera.y += (leader.y - state.camera.y) * Math.min(1, dt * 2.2);
    setEngine(0, false);
    return;
  }
  if (state.mode === 'countdown') {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    if (after !== before && after > 0) sfx.countBeep();
    if (state.countdown <= 0) {
      state.mode = 'race';
      state.time = 0;
      for (const k of state.racers) k.lapStart = 0;
      flash('GO!', 1.0);
      sfx.goBeep();
    }
    // Revving exhaust on the grid.
    for (const k of state.racers) {
      k.wobble += dt * 9;
      if (Math.random() < 0.4) {
        state.particles.push({
          x: k.x - Math.cos(k.angle) * 34, y: k.y - Math.sin(k.angle) * 34,
          vx: -Math.cos(k.angle) * 90, vy: -Math.sin(k.angle) * 90,
          life: 0.4, age: 0, color: '#cfd8dc', r: 4 + Math.random() * 4,
        });
      }
    }
    const p = state.racers[0];
    state.camera.x += (p.x + Math.cos(p.angle) * 90 - state.camera.x) * Math.min(1, dt * 3);
    state.camera.y += (p.y + Math.sin(p.angle) * 90 - state.camera.y) * Math.min(1, dt * 3);
    setEngine(0.25 + Math.sin(performance.now() / 90) * 0.12, true);
    return;
  }
  if (state.mode === 'race' || state.mode === 'finish') {
    if (state.mode === 'race') state.time += dt;
    for (const k of state.racers) {
      const input = k.isPlayer && state.mode === 'race' ? playerInput() : aiInput(k, dt);
      driveKart(k, input, dt);
    }
    kartCollisions();
    updateStandings();
    const p = state.racers[0];
    const lookX = p.x + p.vx * 0.32, lookY = p.y + p.vy * 0.32;
    state.camera.x += (lookX - state.camera.x) * Math.min(1, dt * 4.5);
    state.camera.y += (lookY - state.camera.y) * Math.min(1, dt * 4.5);
    if (p.wrongWay && state.mode === 'race' && Math.random() < dt * 1.4) sfx.wrongWay();
    setEngine(Math.min(1, Math.abs(p.speed) / 560), state.mode === 'race');
  }
}

// ------------------------------------------------------------- shot staging
// Deterministic frames for the entry screenshots: real game state, posed mid-action.
function placeAt(kart, idxFloat, lateral, prog, speed = 380) {
  const idx = ((Math.round(idxFloat) % N) + N) % N;
  const p = sampleAt(idx, lateral);
  kart.x = p.x; kart.y = p.y; kart.idx = idx; kart.prog = prog;
  kart.angle = headingAt(idx);
  kart.vx = Math.cos(kart.angle) * speed;
  kart.vy = Math.sin(kart.angle) * speed;
  kart.speed = speed;
  kart.lap = Math.max(1, Math.min(LAPS, Math.floor(prog / N) + 1));
}
function stageShot(kind) {
  resetRace(false);
  const [you, sinta, bimo, rara, dimas, putri, joko, ayu] = state.racers;
  if (kind === 'grid') {
    state.mode = 'countdown';
    state.countdown = 2.4;
    const line = sampleAt(START_IDX, 0);
    state.camera.x = line.x - 150; state.camera.y = line.y - 6;
    state.message = ''; state.messageT = 0;
  } else if (kind === 'cover') {
    // Mid-drift through the market hairpin, lap 2, fighting for 3rd, boxes ahead.
    state.mode = 'race'; state.time = 31.46;
    const base = Math.floor(N * 0.40);
    placeAt(sinta, base + 26, -30, N + base + 26, 405);
    placeAt(bimo, base + 15, 38, N + base + 15, 398);
    placeAt(you, base, -8, N + base, 392);
    you.angle += 0.42; you.drift = 1; you.driftCharge = 1.15; you.item = 'rocket';
    placeAt(rara, base - 11, 44, N + base - 11, 388);
    placeAt(dimas, base - 20, -46, N + base - 20, 384);
    dimas.boostT = 1.2;
    placeAt(putri, base - 34, 12, N + base - 34, 376);
    placeAt(joko, base - 52, -30, N + base - 52, 368);
    placeAt(ayu, base - 70, 36, N + base - 70, 360);
    for (let i = 0; i < 26; i++) {
      const back = sampleAt(base - i * 0.8, -8 - i * 1.1);
      state.skids.push({ x: back.x, y: back.y, angle: headingAt(base - i), age: i * 0.12 });
      state.particles.push({
        x: you.x - Math.cos(you.angle) * (30 + i * 3) + (Math.random() - 0.5) * 26,
        y: you.y - Math.sin(you.angle) * (30 + i * 3) + (Math.random() - 0.5) * 26,
        vx: 0, vy: 0, life: 2, age: i * 0.03, color: i < 8 ? '#ffb01a' : '#eef3f6', r: 6 + i * 0.5,
      });
    }
    flash('LAP 2 / 3', 2);
    state.camera.x = you.x + Math.cos(you.angle) * 66;
    state.camera.y = you.y + Math.sin(you.angle) * 66;
  } else if (kind === 'items') {
    // Rocket away, shield up, oil behind, item row dead ahead.
    state.mode = 'race'; state.time = 52.18;
    const base = Math.floor(N * 0.635);
    placeAt(bimo, base + 30, 6, 2 * N + base + 30, 400);
    placeAt(you, base, -18, 2 * N + base, 415);
    you.shieldT = 7; you.item = 'boost';
    placeAt(sinta, base - 14, 48, 2 * N + base - 14, 392);
    sinta.boostT = 1.4;
    placeAt(rara, base - 26, -50, 2 * N + base - 26, 386);
    placeAt(dimas, base - 44, 20, 2 * N + base - 44, 378);
    placeAt(putri, base - 62, -24, 2 * N + base - 62, 370);
    placeAt(joko, base - 84, 40, 2 * N + base - 84, 362);
    placeAt(ayu, base - 105, -8, 2 * N + base - 105, 355);
    const rp = sampleAt(base + 13, -4);
    state.rockets.push({ x: rp.x, y: rp.y, angle: headingAt(base + 13), speed: 700, owner: 0, target: bimo, life: 5 });
    for (let i = 1; i <= 7; i++) {
      const tp = sampleAt(base + 13 - i * 2.2, -4 + Math.sin(i * 1.7) * 7);
      state.particles.push({ x: tp.x, y: tp.y, vx: 0, vy: 0, life: 2, age: i * 0.08, color: '#eef3f6', r: 5 + i * 1.6 });
    }
    const oil = sampleAt(base - 7, 30);
    state.slicks.push({ x: oil.x, y: oil.y, owner: 0, age: 2, life: 20 });
    flash('CABE ROCKET AWAY!', 2);
    state.camera.x = you.x + Math.cos(you.angle) * 88;
    state.camera.y = you.y + Math.sin(you.angle) * 88;
  } else if (kind === 'finish') {
    state.mode = 'finish'; state.time = 64.28;
    const base = START_IDX + 16;
    placeAt(you, base, -10, LAPS * N + 16, 300);
    you.finished = true; you.finishTime = 64.28; you.bestLap = 20.94;
    state.playerBestLap = 20.94;
    const rest = [sinta, bimo, rara, dimas, putri, joko, ayu];
    const gaps = [1.84, 3.62, 5.41, 7.88, 10.37, 13.65, 17.92];
    rest.forEach((k, i) => {
      placeAt(k, base - 12 - i * 11, i % 2 ? 42 : -44, LAPS * N - 8 - i * 11, 330 - i * 8);
      k.finished = true;
      k.finishTime = 64.28 + gaps[i];
      k.bestLap = 21.5 + i * 0.7;
    });
    state.standings = [you, ...rest];
    state.standings.forEach((k, i) => { k.position = i + 1; });
    for (let i = 0; i < 110; i++) {
      state.particles.push({
        x: you.x + (Math.random() - 0.5) * 760, y: you.y - 220 + Math.random() * 330,
        vx: 0, vy: 0, life: 3, age: Math.random(), r: 3.5 + Math.random() * 4,
        color: ['#e8321e', '#ffd94d', '#12b5a5', '#f25c9e', '#2c7be8'][i % 5],
      });
    }
    flash('YOU WIN!', 4);
    state.camera.x = you.x; state.camera.y = you.y - 40;
    return; // keep hand-set standings
  }
  updateStandings();
}

resetRace(true);
if (shotMode) stageShot(shotMode);
else { state.mode = 'menu'; snapCamera(); }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotMode) update(dt);
  draw(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
export { state, muted };
