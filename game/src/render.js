// Canvas 2D painter for Sambal Sprint GP: mown-grass circuit, kerbs, market
// tents, grandstand, detailed top-down karts, particles and a thumbnail-legible HUD.
import { CENTER, N, ROAD_HALF, START_IDX, BOOST_PADS, DECOR, WORLD, sampleAt } from './track.js';

const FONT = '"Trebuchet MS", Verdana, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, alpha = 0.72) {
  rr(ctx, x, y, w, h, 16);
  ctx.fillStyle = `rgba(16,32,26,${alpha})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}
function label(ctx, text, x, y, size, color = '#fff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = 'rgba(10,24,18,0.75)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
export function fmtTime(t) {
  if (t == null) return '--:--.--';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

// Vector item icons (no emoji font needed): chili, rocket, oil drop, leaf shield.
export function drawItemIcon(ctx, type, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 40, s / 40);
  if (type === 'boost') {
    ctx.rotate(-0.6);
    ctx.fillStyle = '#e8321e';
    ctx.beginPath();
    ctx.moveTo(-6, -16);
    ctx.quadraticCurveTo(16, -8, 12, 10);
    ctx.quadraticCurveTo(8, 22, -8, 20);
    ctx.quadraticCurveTo(4, 8, -2, -4);
    ctx.quadraticCurveTo(-6, -12, -6, -16);
    ctx.fill();
    ctx.fillStyle = '#ff7a5c';
    ctx.beginPath(); ctx.ellipse(2, 2, 4, 10, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, -16); ctx.quadraticCurveTo(-12, -24, -4, -26); ctx.stroke();
  } else if (type === 'rocket') {
    ctx.rotate(0.7);
    ctx.fillStyle = '#e8321e';
    ctx.beginPath();
    ctx.moveTo(0, -24); ctx.quadraticCurveTo(11, -8, 9, 12); ctx.lineTo(-9, 12);
    ctx.quadraticCurveTo(-11, -8, 0, -24); ctx.fill();
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath(); ctx.arc(0, -6, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5a623';
    ctx.beginPath(); ctx.moveTo(-9, 8); ctx.lineTo(-19, 20); ctx.lineTo(-8, 20); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, 8); ctx.lineTo(19, 20); ctx.lineTo(8, 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.moveTo(-6, 14); ctx.quadraticCurveTo(0, 30, 6, 14); ctx.closePath(); ctx.fill();
  } else if (type === 'oil') {
    ctx.fillStyle = '#263238';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(15, 2, 14, 10);
    ctx.quadraticCurveTo(13, 22, 0, 22);
    ctx.quadraticCurveTo(-13, 22, -14, 10);
    ctx.quadraticCurveTo(-15, 2, 0, -24);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,200,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-5, 8, 4, 8, 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,150,220,0.55)';
    ctx.beginPath(); ctx.ellipse(6, 14, 5, 3.5, -0.4, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'shield') {
    ctx.fillStyle = '#43a047';
    ctx.beginPath();
    ctx.moveTo(0, -24); ctx.lineTo(17, -16); ctx.quadraticCurveTo(17, 8, 0, 24);
    ctx.quadraticCurveTo(-17, 8, -17, -16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c8e6c9'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#1b5e20'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(2, 0, 0, 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(8, -9, 11, -14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(-8, 1, -11, -4); ctx.stroke();
  }
  ctx.restore();
}

function trackPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(CENTER[0].x, CENTER[0].y);
  for (let i = 1; i < N; i++) ctx.lineTo(CENTER[i].x, CENTER[i].y);
  ctx.closePath();
}

function drawGround(ctx, state, view) {
  ctx.fillStyle = '#6fbb52';
  ctx.fillRect(view.x, view.y, view.w, view.h);
  // Mowing stripes in world space.
  ctx.fillStyle = 'rgba(255,255,255,0.055)';
  const stripe = 170;
  for (let x = Math.floor(view.x / stripe) * stripe; x < view.x + view.w; x += stripe * 2) {
    ctx.fillRect(x, view.y, stripe, view.h);
  }
  // Sandy beach apron along the south edge + a pond in the infield.
  ctx.fillStyle = '#f2d492';
  ctx.beginPath(); ctx.ellipse(1700, 2380, 1500, 190, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#37b6c9';
  ctx.beginPath(); ctx.ellipse(1700, 2420, 1500, 150, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(1700, 2352, 1420, 130, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.fillStyle = '#4db6d6';
  ctx.beginPath(); ctx.ellipse(1660, 1050, 300, 175, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#79d2e8';
  ctx.beginPath(); ctx.ellipse(1600, 1000, 210, 110, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2d492';
  ctx.beginPath(); ctx.ellipse(1660, 1050, 330, 200, -0.25, 0, Math.PI * 2);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // Flowers.
  for (const f of DECOR.flowers) {
    if (f.x < view.x - 10 || f.x > view.x + view.w + 10 || f.y < view.y - 10 || f.y > view.y + view.h + 10) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, 3.2, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTrack(ctx, state) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Kerbs: alternating red/white segments peeking out from under the asphalt.
  for (let i = 0; i < N; i += 3) {
    const a = CENTER[i], b = CENTER[(i + 3) % N];
    ctx.strokeStyle = Math.floor(i / 6) % 2 ? '#f4f6f8' : '#e8321e';
    ctx.lineWidth = ROAD_HALF * 2 + 30;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  trackPath(ctx);
  ctx.strokeStyle = '#3d454e';
  ctx.lineWidth = ROAD_HALF * 2;
  ctx.stroke();
  trackPath(ctx);
  ctx.strokeStyle = '#46505a';
  ctx.lineWidth = ROAD_HALF * 2 - 26;
  ctx.stroke();
  // Edge lines.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const c = CENTER[i % N];
      const x = c.x + c.nx * side * (ROAD_HALF - 12), y = c.y + c.ny * side * (ROAD_HALF - 12);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  // Center dashes.
  ctx.strokeStyle = 'rgba(255,217,77,0.75)';
  ctx.lineWidth = 6;
  ctx.setLineDash([34, 40]);
  trackPath(ctx);
  ctx.stroke();
  ctx.setLineDash([]);
  // Grid slots.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 4;
  for (let slot = 0; slot < 8; slot++) {
    const back = 56 + Math.floor(slot / 2) * 98;
    const p = sampleAt(START_IDX - Math.round(back / 22), slot % 2 === 0 ? -54 : 54);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.ty, p.tx));
    ctx.strokeRect(-34, -27, 68, 54);
    ctx.restore();
  }
  // Checkered start/finish line.
  const s = CENTER[START_IDX];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  const sq = 24;
  for (let r = 0; r < 8; r++) {
    for (let cix = 0; cix < 2; cix++) {
      ctx.fillStyle = (r + cix) % 2 ? '#14202a' : '#ffffff';
      ctx.fillRect(-sq + cix * sq, -ROAD_HALF + r * sq, sq, sq);
    }
  }
  ctx.restore();
  // Boost pads: cyan chevron strips.
  for (const padIdx of BOOST_PADS) {
    const p = CENTER[padIdx];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.ty, p.tx));
    rr(ctx, -52, -72, 104, 144, 14);
    ctx.fillStyle = 'rgba(20,90,120,0.85)'; ctx.fill();
    ctx.strokeStyle = '#39d5f0'; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = '#aef3ff'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    for (const ox of [-30, 2, 34]) {
      ctx.beginPath();
      ctx.moveTo(ox - 16, -44); ctx.lineTo(ox + 14, 0); ctx.lineTo(ox - 16, 44);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawDecor(ctx, view) {
  const inView = (x, y, m = 160) => x > view.x - m && x < view.x + view.w + m && y > view.y - m && y < view.y + view.h + m;
  // Market tents.
  for (const t of DECOR.tents) {
    if (!inView(t.x, t.y)) continue;
    ctx.fillStyle = 'rgba(20,40,25,0.28)';
    ctx.beginPath(); ctx.ellipse(t.x + 14, t.y + 20, 86, 52, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : t.c;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.arc(t.x, t.y, 82, (i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#6d4c2f';
    ctx.beginPath(); ctx.arc(t.x, t.y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = t.c;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y - 9); ctx.lineTo(t.x + 34, t.y - 2); ctx.lineTo(t.x, t.y + 6);
    ctx.closePath(); ctx.fill();
  }
  // Palm-ish trees: layered canopy blobs + trunk.
  for (const t of DECOR.trees) {
    if (!inView(t.x, t.y)) continue;
    ctx.fillStyle = 'rgba(20,40,25,0.30)';
    ctx.beginPath(); ctx.ellipse(t.x + t.r * 0.45, t.y + t.r * 0.55, t.r * 1.05, t.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    const greens = ['#2e7d32', '#388e3c', '#43a047', '#66bb4a'];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + t.hue * 3;
      ctx.fillStyle = greens[(i + Math.floor(t.hue * 4)) % 4];
      ctx.beginPath();
      ctx.arc(t.x + Math.cos(a) * t.r * 0.42, t.y + Math.sin(a) * t.r * 0.42, t.r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7cb95a';
    ctx.beginPath(); ctx.arc(t.x - t.r * 0.2, t.y - t.r * 0.25, t.r * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6d4c2f';
    ctx.beginPath(); ctx.arc(t.x, t.y, 6, 0, Math.PI * 2); ctx.fill();
  }
  // Tire stacks.
  for (const t of DECOR.tires) {
    if (!inView(t.x, t.y, 90)) continue;
    for (const [ox, oy, c] of [[0, 0, '#263238'], [19, 13, '#e8321e'], [-3, 23, '#f4f6f8']]) {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(t.x + ox, t.y + oy, 14.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#10181d';
      ctx.beginPath(); ctx.arc(t.x + ox, t.y + oy, 6.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Cones along the start straight.
  for (const c of DECOR.cones) {
    if (!inView(c.x, c.y, 60)) continue;
    ctx.fillStyle = '#f5821f';
    ctx.beginPath(); ctx.moveTo(c.x, c.y - 13); ctx.lineTo(c.x + 10, c.y + 10); ctx.lineTo(c.x - 10, c.y + 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(c.x - 6, c.y - 1, 12, 5);
  }
  // Grandstand south of the start line, crowd dots + banner.
  const gx = 1180, gy = 2190;
  if (inView(gx + 260, gy + 60, 420)) {
    ctx.fillStyle = 'rgba(20,40,25,0.3)';
    rr(ctx, gx + 12, gy + 16, 540, 128, 14); ctx.fill();
    rr(ctx, gx, gy, 540, 128, 14);
    ctx.fillStyle = '#546e7a'; ctx.fill();
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 44; i++) {
        const hue = ['#e8321e', '#ffd94d', '#2c7be8', '#f25c9e', '#ffffff', '#12b5a5'][(i * 7 + row * 3) % 6];
        ctx.fillStyle = hue;
        ctx.beginPath();
        ctx.arc(gx + 22 + i * 11.8, gy + 34 + row * 22, 5.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    rr(ctx, gx, gy - 34, 540, 40, 10);
    ctx.fillStyle = '#e8321e'; ctx.fill();
    label(ctx, 'PANTAI SAMBAL CIRCUIT', gx + 270, gy - 13, 27, '#ffffff', 'center', 900);
  }
  // Finish arch over the line.
  const s = CENTER[START_IDX];
  const a = { x: s.x + s.nx * (ROAD_HALF + 34), y: s.y + s.ny * (ROAD_HALF + 34) };
  const b = { x: s.x - s.nx * (ROAD_HALF + 34), y: s.y - s.ny * (ROAD_HALF + 34) };
  if (inView(s.x, s.y, 360)) {
    ctx.strokeStyle = '#263238'; ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    for (const p of [a, b]) {
      ctx.fillStyle = '#e8321e';
      ctx.beginPath(); ctx.arc(p.x, p.y, 19, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2); ctx.fill();
    }
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.atan2(s.ty, s.tx) + Math.PI / 2);
    rr(ctx, -118, -27, 236, 54, 12);
    ctx.fillStyle = '#ffd94d'; ctx.fill();
    ctx.strokeStyle = '#263238'; ctx.lineWidth = 4; ctx.stroke();
    label(ctx, '★ FINISH ★', 0, 2, 32, '#263238', 'center', 900);
    ctx.restore();
  }
}

function drawKart(ctx, k, now) {
  ctx.save();
  ctx.translate(k.x, k.y);
  // Soft shadow.
  ctx.fillStyle = 'rgba(15,30,20,0.35)';
  ctx.beginPath(); ctx.ellipse(7, 11, 40, 26, k.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(k.angle);
  const bob = Math.sin(k.wobble) * 1.1;
  ctx.translate(0, bob * 0.3);
  // Wheels.
  ctx.fillStyle = '#161c20';
  for (const [wx, wy] of [[24, -27], [24, 27], [-25, -28], [-25, 28]]) {
    rr(ctx, wx - 13, wy - 8, 26, 16, 6); ctx.fill();
    ctx.fillStyle = '#90a4ae';
    ctx.beginPath(); ctx.arc(wx, wy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#161c20';
  }
  // Rear spoiler.
  ctx.fillStyle = k.dark;
  rr(ctx, -42, -30, 13, 60, 5); ctx.fill();
  ctx.fillStyle = k.color;
  rr(ctx, -42, -30, 6, 60, 3); ctx.fill();
  // Body: nose cone, side pods, cockpit surround.
  ctx.fillStyle = k.color;
  ctx.beginPath();
  ctx.moveTo(44, 0);
  ctx.quadraticCurveTo(40, -19, 18, -22);
  ctx.lineTo(-16, -25);
  ctx.quadraticCurveTo(-34, -24, -34, -12);
  ctx.lineTo(-34, 12);
  ctx.quadraticCurveTo(-34, 24, -16, 25);
  ctx.lineTo(18, 22);
  ctx.quadraticCurveTo(40, 19, 44, 0);
  ctx.fill();
  ctx.strokeStyle = k.dark; ctx.lineWidth = 3; ctx.stroke();
  // Racing stripe down the nose.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.moveTo(43, 0); ctx.quadraticCurveTo(34, -7, 16, -8); ctx.lineTo(6, -8);
  ctx.lineTo(6, 8); ctx.lineTo(16, 8); ctx.quadraticCurveTo(34, 7, 43, 0);
  ctx.fill();
  // Side pods.
  ctx.fillStyle = k.dark;
  rr(ctx, -14, -31, 30, 11, 5); ctx.fill();
  rr(ctx, -14, 20, 30, 11, 5); ctx.fill();
  // Seat + driver torso.
  ctx.fillStyle = '#263238';
  rr(ctx, -26, -15, 26, 30, 8); ctx.fill();
  ctx.fillStyle = k.dark;
  ctx.beginPath(); ctx.ellipse(-9, 0, 13, 14, 0, 0, Math.PI * 2); ctx.fill();
  // Arms to the wheel.
  ctx.strokeStyle = k.dark; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, -11); ctx.lineTo(8, -9); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-6, 11); ctx.lineTo(8, 9); ctx.stroke();
  ctx.strokeStyle = '#161c20'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(11, 0, 9, -1.2, 1.2); ctx.stroke();
  // Helmet with stripe + visor.
  ctx.fillStyle = k.helmet;
  ctx.beginPath(); ctx.arc(-10, 0, 13.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,35,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = k.color;
  ctx.beginPath(); ctx.ellipse(-10, 0, 13.5, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c2b33';
  ctx.beginPath(); ctx.ellipse(-1, 0, 6, 9.5, 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
  ctx.fillStyle = 'rgba(160,225,255,0.85)';
  ctx.beginPath(); ctx.ellipse(1.5, -3.5, 2.6, 4.5, 0.3, 0, Math.PI * 2); ctx.fill();
  // Exhausts.
  ctx.fillStyle = '#78909c';
  rr(ctx, -40, -13, 9, 7, 3); ctx.fill();
  rr(ctx, -40, 6, 9, 7, 3); ctx.fill();
  ctx.restore();

  // Shield bubble.
  if (k.shieldT > 0) {
    const pulse = 1 + Math.sin(now / 160) * 0.05;
    ctx.fillStyle = 'rgba(105,240,174,0.20)';
    ctx.strokeStyle = 'rgba(105,240,174,0.85)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(k.x, k.y, 52 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.arc(k.x, k.y, 52 * pulse, -2.4, -1.5); ctx.stroke();
  }
  // Name tag / player marker.
  if (k.isPlayer) {
    const bounce = Math.sin(now / 220) * 4;
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = '#263238'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(k.x, k.y - 52 + bounce);
    ctx.lineTo(k.x - 13, k.y - 74 + bounce);
    ctx.lineTo(k.x + 13, k.y - 74 + bounce);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    label(ctx, 'YOU', k.x, k.y - 90 + bounce, 19, '#ffd94d', 'center', 900);
  } else {
    label(ctx, k.name, k.x, k.y - 46, 16, '#ffffff', 'center', 800);
  }
}

function drawWorld(ctx, state, now) {
  const cam = state.camera;
  const shakeX = state.shake ? (Math.random() - 0.5) * state.shake * 2 : 0;
  const shakeY = state.shake ? (Math.random() - 0.5) * state.shake * 2 : 0;
  ctx.save();
  ctx.translate(state.W / 2 + shakeX, state.H / 2 + shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  const view = { x: cam.x - state.W / 2 / cam.zoom, y: cam.y - state.H / 2 / cam.zoom, w: state.W / cam.zoom, h: state.H / cam.zoom };

  drawGround(ctx, state, view);
  drawTrack(ctx, state);
  // Skid marks.
  ctx.strokeStyle = 'rgba(20,24,28,0.4)';
  ctx.lineWidth = 9; ctx.lineCap = 'round';
  for (const s of state.skids) {
    ctx.globalAlpha = Math.max(0, 0.55 - s.age * 0.06);
    ctx.beginPath();
    ctx.moveTo(s.x - Math.cos(s.angle) * 8, s.y - Math.sin(s.angle) * 8);
    ctx.lineTo(s.x + Math.cos(s.angle) * 8, s.y + Math.sin(s.angle) * 8);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Oil slicks.
  for (const s of state.slicks) {
    ctx.fillStyle = 'rgba(24,32,38,0.88)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 34, 24, s.age, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(120,200,255,0.35)';
    ctx.beginPath(); ctx.ellipse(s.x - 9, s.y - 6, 15, 8, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,150,220,0.30)';
    ctx.beginPath(); ctx.ellipse(s.x + 11, s.y + 7, 12, 6, 0.5, 0, Math.PI * 2); ctx.fill();
  }
  drawDecor(ctx, view);
  // Item boxes: glowing gold cubes with a ? — the pickup row reads at a glance.
  for (const box of state.boxes) {
    if (!box.active) continue;
    const bobY = Math.sin(box.bob) * 5;
    const glow = ctx.createRadialGradient(box.x, box.y + bobY, 4, box.x, box.y + bobY, 46);
    glow.addColorStop(0, 'rgba(255,217,77,0.55)');
    glow.addColorStop(1, 'rgba(255,217,77,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(box.x, box.y + bobY, 46, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(box.x, box.y + bobY);
    ctx.rotate(Math.sin(box.bob * 0.7) * 0.16);
    const grad = ctx.createLinearGradient(-24, -24, 24, 24);
    grad.addColorStop(0, '#ffe082'); grad.addColorStop(0.55, '#ffb01a'); grad.addColorStop(1, '#f5821f');
    rr(ctx, -25, -25, 50, 50, 11);
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = '#8d5a00'; ctx.lineWidth = 3.5; ctx.stroke();
    rr(ctx, -17, -17, 34, 34, 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.stroke();
    label(ctx, '?', 0, 2, 36, '#ffffff', 'center', 900);
    ctx.restore();
  }
  // Karts, painter-sorted.
  const sorted = [...state.racers].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, now);
  // Rockets.
  for (const r of state.rockets) {
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.angle);
    ctx.scale(1.5, 1.5);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.moveTo(-16, -7); ctx.quadraticCurveTo(-38, 0, -16, 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath(); ctx.moveTo(-16, -4.5); ctx.quadraticCurveTo(-30, 0, -16, 4.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8321e';
    ctx.beginPath();
    ctx.moveTo(30, 0); ctx.quadraticCurveTo(14, -11, -14, -9); ctx.lineTo(-16, 9);
    ctx.quadraticCurveTo(14, 11, 30, 0); ctx.fill();
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath(); ctx.arc(8, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5a623';
    ctx.beginPath(); ctx.moveTo(-12, -8); ctx.lineTo(-24, -19); ctx.lineTo(-20, -6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(-24, 19); ctx.lineTo(-20, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Particles.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life) * 0.9;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawMinimap(ctx, state) {
  const x = state.W - 252, y = 18, w = 234, h = 168;
  panel(ctx, x, y, w, h, 0.66);
  const sx = (w - 24) / WORLD.w, sy = (h - 24) / WORLD.h;
  const px = (wx) => x + 12 + wx * sx, py = (wy) => y + 12 + wy * sy;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  CENTER.forEach((c, i) => { if (i === 0) ctx.moveTo(px(c.x), py(c.y)); else ctx.lineTo(px(c.x), py(c.y)); });
  ctx.closePath();
  ctx.strokeStyle = '#f4f6f8'; ctx.lineWidth = 9; ctx.stroke();
  ctx.strokeStyle = '#46505a'; ctx.lineWidth = 6; ctx.stroke();
  // Start tick.
  const s = CENTER[START_IDX];
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(px(s.x) - 3, py(s.y) - 7, 6, 14);
  for (const k of state.racers) {
    if (k.isPlayer) continue;
    ctx.fillStyle = k.color;
    ctx.strokeStyle = '#10251c'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(px(k.x), py(k.y), 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  const p = state.racers[0];
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#e8321e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(px(p.x), py(p.y), 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

function drawHud(ctx, state, now) {
  const p = state.racers[0];
  if (!p) return;
  // Position + lap, top-left, huge.
  panel(ctx, 18, 18, 248, 118, 0.72);
  const suffix = ['st', 'nd', 'rd'][p.position - 1] || 'th';
  label(ctx, `${p.position}`, 44, 66, 74, '#ffd94d', 'left', 900);
  label(ctx, `${suffix} / 8`, 44 + (p.position > 9 ? 88 : 48), 88, 30, '#ffffff', 'left', 800);
  label(ctx, `LAP ${p.lap}/${state.laps}`, 44, 118, 27, '#aef3ff', 'left', 900);
  // Race clock + best lap under it.
  panel(ctx, 18, 146, 248, 66, 0.6);
  label(ctx, fmtTime(state.time), 36, 168, 30, '#ffffff', 'left', 800);
  label(ctx, `BEST ${fmtTime(state.playerBestLap)}`, 36, 196, 19, '#c8e6c9', 'left', 700);
  drawMinimap(ctx, state);
  // Item slot, bottom-left.
  panel(ctx, 18, state.H - 132, 240, 114, 0.72);
  if (p.item) {
    const pulse = 1 + Math.sin(now / 180) * 0.05;
    drawItemIcon(ctx, p.item, 72, state.H - 76, 74 * pulse);
    const names = { boost: 'CHILI TURBO', rocket: 'CABE ROCKET', oil: 'OIL SLICK', shield: 'DAUN SHIELD' };
    label(ctx, names[p.item], 118, state.H - 92, 18, '#ffd94d', 'left', 900);
    label(ctx, 'SPACE / CLICK', 118, state.H - 62, 16, '#ffffff', 'left', 700);
  } else {
    rr(ctx, 40, state.H - 108, 62, 62, 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]); ctx.stroke(); ctx.setLineDash([]);
    label(ctx, '?', 71, state.H - 75, 36, 'rgba(255,255,255,0.65)', 'center', 900);
    label(ctx, 'GRAB A', 118, state.H - 92, 18, '#ffffff', 'left', 800);
    label(ctx, 'GOLD BOX', 118, state.H - 64, 18, '#ffd94d', 'left', 800);
  }
  if (p.shieldT > 0) label(ctx, `SHIELD ${p.shieldT.toFixed(0)}s`, 116, state.H - 34, 16, '#69f0ae', 'left', 800);
  // Speedometer, bottom-right.
  const kmh = Math.round(Math.abs(p.speed) * 0.34);
  panel(ctx, state.W - 232, state.H - 118, 214, 100, 0.72);
  label(ctx, `${kmh}`, state.W - 196, state.H - 66, 58, p.boostT > 0 ? '#ff9e2c' : '#ffffff', 'left', 900);
  label(ctx, 'km/h', state.W - 196 + String(kmh).length * 34 + 8, state.H - 46, 21, '#aef3ff', 'left', 800);
  // Speed bar.
  rr(ctx, state.W - 208, state.H - 34, 166, 12, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill();
  rr(ctx, state.W - 208, state.H - 34, 166 * Math.min(1, kmh / 205), 12, 6);
  ctx.fillStyle = p.boostT > 0 ? '#ff7a1a' : '#39d5f0'; ctx.fill();
  // Drift charge meter.
  if (p.driftCharge > 0.05) {
    const w = 300, x = state.W / 2 - w / 2, y = state.H - 66;
    panel(ctx, x - 14, y - 30, w + 28, 58, 0.62);
    label(ctx, p.driftCharge > 0.85 ? 'DRIFT BOOST READY!' : 'DRIFTING…', state.W / 2, y - 12, 19,
      p.driftCharge > 0.85 ? '#ffb01a' : '#ffffff', 'center', 900);
    rr(ctx, x, y + 2, w, 14, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill();
    rr(ctx, x, y + 2, w * Math.min(1, p.driftCharge / 0.85), 14, 7);
    ctx.fillStyle = p.driftCharge > 0.85 ? '#ffb01a' : '#39d5f0'; ctx.fill();
  }
  // Center message + wrong way.
  if (state.messageT > 0 && state.message && state.mode !== 'finish') {
    const scale = 1 + Math.max(0, state.messageT - 1.55) * 0.5;
    ctx.save();
    ctx.translate(state.W / 2, 140);
    ctx.scale(scale, scale);
    label(ctx, state.message, 0, 0, 46, '#ffd94d', 'center', 900);
    ctx.restore();
  }
  if (p.wrongWay && state.mode === 'race') {
    if (Math.floor(now / 320) % 2 === 0) label(ctx, '⚠ WRONG WAY!', state.W / 2, 226, 40, '#ff5252', 'center', 900);
  }
  if (p.offroad && state.mode === 'race' && Math.abs(p.speed) > 60) {
    label(ctx, 'OFF-ROAD — SLOW!', state.W / 2, state.H - 116, 21, '#c5e1a5', 'center', 800);
  }
}

function drawMenu(ctx, state, now) {
  const grad = ctx.createLinearGradient(0, 0, 640, 0);
  grad.addColorStop(0, 'rgba(13,34,26,0.93)');
  grad.addColorStop(0.82, 'rgba(13,34,26,0.82)');
  grad.addColorStop(1, 'rgba(13,34,26,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 660, state.H);
  drawItemIcon(ctx, 'boost', 92, 92, 86);
  label(ctx, 'SAMBAL', 150, 74, 72, '#ffffff', 'left', 900);
  label(ctx, 'SPRINT GP', 150, 140, 72, '#ffd94d', 'left', 900);
  label(ctx, '8 karts · 3 laps · Pantai Sambal Circuit', 52, 196, 24, '#aef3ff', 'left', 700);
  const lines = [
    ['rocket', 'Grab gold boxes: chili turbo, cabe rocket,'],
    [null, 'oil slick & daun shield. First across wins!'],
    ['shield', 'Hold SHIFT in corners to drift — release'],
    [null, 'for a boost. Cyan pads launch you too.'],
  ];
  lines.forEach(([icon, text], i) => {
    if (icon) drawItemIcon(ctx, icon, 74, 248 + i * 40, 40);
    label(ctx, text, 108, 248 + i * 40, 23, '#eef6f0', 'left', 600);
  });
  // Rival roster chips.
  state.racers.forEach((k, i) => {
    const x = 52 + (i % 4) * 132, y = 432 + Math.floor(i / 4) * 46;
    rr(ctx, x, y, 122, 36, 18);
    ctx.fillStyle = k.color; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    label(ctx, k.name, x + 61, y + 19, 19, '#ffffff', 'center', 900);
  });
  label(ctx, 'WASD / arrows drive · SPACE item · SHIFT drift', 52, 556, 21, '#c8e6c9', 'left', 700);
  label(ctx, 'Mouse: hold to steer · click = item · M mute · P pause', 52, 586, 21, '#c8e6c9', 'left', 700);
  const pulse = 1 + Math.sin(now / 240) * 0.03;
  ctx.save();
  ctx.translate(52 + 170, 650);
  ctx.scale(pulse, pulse);
  rr(ctx, -170, -34, 340, 68, 34);
  ctx.fillStyle = '#e8321e'; ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; ctx.stroke();
  label(ctx, '▶  START RACE', 0, 3, 32, '#ffffff', 'center', 900);
  ctx.restore();
}

function drawCountdown(ctx, state, now) {
  const n = Math.ceil(state.countdown);
  // Start lights.
  panel(ctx, state.W / 2 - 150, 36, 300, 84, 0.78);
  for (let i = 0; i < 3; i++) {
    const lit = 3 - n >= i;
    ctx.fillStyle = lit ? '#ff2d20' : '#37474f';
    ctx.strokeStyle = '#10251c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(state.W / 2 - 84 + i * 84, 78, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (lit) {
      ctx.fillStyle = 'rgba(255,120,110,0.85)';
      ctx.beginPath(); ctx.arc(state.W / 2 - 94 + i * 84, 66, 10, 0, Math.PI * 2); ctx.fill();
    }
  }
  const frac = state.countdown - Math.floor(state.countdown);
  const scale = 1.55 - frac * 0.55;
  ctx.save();
  ctx.translate(state.W / 2, 258);
  ctx.scale(scale, scale);
  label(ctx, `${Math.max(1, n)}`, 0, 0, 116, '#ffd94d', 'center', 900);
  ctx.restore();
  label(ctx, 'GET READY…', state.W / 2, 388, 32, '#ffffff', 'center', 900);
}

function drawFinish(ctx, state, now) {
  const p = state.racers[0];
  const x = state.W / 2 - 300, y = 74, w = 600, h = 520;
  panel(ctx, x, y, w, h, 0.88);
  const title = p.position === 1 ? '★ YOU WIN! ★' : `FINISHED ${p.position}${['st', 'nd', 'rd'][p.position - 1] || 'th'}`;
  label(ctx, title, state.W / 2, y + 52, 54, p.position === 1 ? '#ffd94d' : '#ffffff', 'center', 900);
  label(ctx, `Your time ${fmtTime(p.finishTime)} · Best lap ${fmtTime(state.playerBestLap)}`,
    state.W / 2, y + 100, 23, '#aef3ff', 'center', 700);
  state.standings.forEach((k, i) => {
    const ry = y + 148 + i * 40;
    if (k.isPlayer) {
      rr(ctx, x + 26, ry - 18, w - 52, 37, 10);
      ctx.fillStyle = 'rgba(255,217,77,0.22)'; ctx.fill();
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2; ctx.stroke();
    }
    label(ctx, `${i + 1}.`, x + 62, ry + 1, 25, i < 3 ? '#ffd94d' : '#ffffff', 'right', 900);
    ctx.fillStyle = k.color;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + 96, ry, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    label(ctx, k.name, x + 124, ry + 1, 25, k.isPlayer ? '#ffd94d' : '#ffffff', 'left', 800);
    const gap = k.finishTime != null && p.finishTime != null
      ? (i === 0 ? fmtTime(k.finishTime) : `+${(k.finishTime - state.standings[0].finishTime).toFixed(2)}`)
      : 'racing…';
    label(ctx, gap, x + w - 44, ry + 1, 24, '#c8e6c9', 'right', 700);
  });
  const pulse = 1 + Math.sin(now / 240) * 0.03;
  ctx.save();
  ctx.translate(state.W / 2, y + h - 44);
  ctx.scale(pulse, pulse);
  rr(ctx, -168, -30, 336, 60, 30);
  ctx.fillStyle = '#e8321e'; ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
  label(ctx, '↻  RACE AGAIN (R)', 0, 2, 28, '#ffffff', 'center', 900);
  ctx.restore();
}

export function draw(ctx, state) {
  const now = performance.now();
  ctx.clearRect(0, 0, state.W, state.H);
  drawWorld(ctx, state, now);
  if (state.mode === 'menu') {
    drawMenu(ctx, state, now);
    drawMinimap(ctx, state);
  } else {
    drawHud(ctx, state, now);
    if (state.mode === 'countdown') drawCountdown(ctx, state, now);
    if (state.mode === 'finish') drawFinish(ctx, state, now);
    if (state.paused) {
      ctx.fillStyle = 'rgba(10,24,18,0.55)';
      ctx.fillRect(0, 0, state.W, state.H);
      label(ctx, 'PAUSED', state.W / 2, state.H / 2 - 30, 72, '#ffffff', 'center', 900);
      label(ctx, 'P to resume · R to restart · M mute', state.W / 2, state.H / 2 + 36, 26, '#c8e6c9', 'center', 700);
    }
  }
}
