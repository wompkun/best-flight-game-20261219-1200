// Canvas renderer: pseudo-3D terrain mesh, chase plane, real cockpit gauges, HUD, weather.
import { STRIPS, DAMAGE_PARTS } from './config.js';
import { terrainHeight, terrainColor, runwayEnds, hash2 } from './world.js';
import { clamp, deg, rad } from './physics.js';

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function panel(ctx, x, y, w, h, fill = 'rgba(8,26,34,0.82)') {
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}
export function text(ctx, s, x, y, size = 20, color = '#fff7e6', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText(s, x + 2, y + 2);
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}

export class Camera {
  constructor(W, H, plane, mode) {
    this.W = W; this.H = H; this.focal = H * 1.02;
    const h = plane.heading;
    this.fx = Math.sin(h); this.fz = -Math.cos(h);
    this.rx = Math.cos(h); this.rz = Math.sin(h);
    const back = mode === 'cockpit' ? -3 : 58;
    const up = mode === 'cockpit' ? 2.2 : 15;
    this.x = plane.x - this.fx * back;
    this.z = plane.z - this.fz * back;
    this.alt = plane.alt + up;
    this.horizon = H * 0.46 + plane.pitch * this.focal * 0.5;
    this.roll = plane.roll * (mode === 'cockpit' ? 0.85 : 0.45);
  }
  project(x, z, alt) {
    const dx = x - this.x, dz = z - this.z;
    const dist = dx * this.fx + dz * this.fz;
    if (dist < 4) return null;
    const right = dx * this.rx + dz * this.rz;
    let sx = this.W / 2 + (right / dist) * this.focal;
    let sy = this.horizon - ((alt - this.alt) / dist) * this.focal;
    const cx = this.W / 2, cy = this.H / 2;
    const c = Math.cos(-this.roll), s = Math.sin(-this.roll);
    const ox = sx - cx, oy = sy - cy;
    sx = cx + ox * c - oy * s; sy = cy + ox * s + oy * c;
    return { x: sx, y: sy, dist, scale: this.focal / dist };
  }
}

function drawSky(ctx, W, H, cam, weather, t) {
  const storm = weather ? weather.rain : 0;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (storm > 0.6) { g.addColorStop(0, '#33414e'); g.addColorStop(0.45, '#5d707c'); g.addColorStop(0.62, '#93a5a4'); }
  else if (storm > 0.2) { g.addColorStop(0, '#3a6ea5'); g.addColorStop(0.45, '#8fc1d4'); g.addColorStop(0.62, '#f2d8a7'); }
  else { g.addColorStop(0, '#1d6fb8'); g.addColorStop(0.42, '#7ec8e3'); g.addColorStop(0.6, '#ffe3ae'); }
  g.addColorStop(1, '#0b4f6c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // low equatorial sun, fixed bearing so it swings as you turn
  const sun = cam.project(cam.x + Math.sin(rad(255)) * 30000, cam.z - Math.cos(rad(255)) * 30000, cam.alt + 2600);
  if (sun && storm < 0.8) {
    const r = 54;
    const sg = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, r * 3.2);
    sg.addColorStop(0, 'rgba(255,244,200,0.95)'); sg.addColorStop(0.25, 'rgba(255,209,102,0.55)'); sg.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sun.x, sun.y, r * 3.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sun.x, sun.y, r * 0.62, 0, 7); ctx.fill();
  }
  // cumulus towers on a deterministic world grid
  for (let i = 0; i < 42; i++) {
    const gx = Math.floor(cam.x / 4200) + (i % 7) - 3;
    const gz = Math.floor(cam.z / 4200) + Math.floor(i / 7) - 3;
    const cxw = gx * 4200 + hash2(gx, gz) * 2600;
    const czw = gz * 4200 + hash2(gz, gx * 3) * 2600;
    const p = cam.project(cxw, czw, 1250 + hash2(gx * 7, gz) * 650);
    if (!p || p.dist > 26000) continue;
    const w = clamp(p.scale * 900, 8, 340);
    ctx.fillStyle = storm > 0.5 ? 'rgba(70,84,96,0.88)' : 'rgba(255,252,245,0.9)';
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.ellipse(p.x + (k - 1.5) * w * 0.34, p.y - Math.abs(k - 1.5) * -w * 0.05 - (k % 2) * w * 0.1, w * (0.42 - Math.abs(k - 1.5) * 0.07), w * 0.2, 0, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(90,110,125,0.35)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + w * 0.13, w * 0.72, w * 0.12, 0, 0, 7); ctx.fill();
  }
}

function drawTerrain(ctx, W, H, cam, weather) {
  const rows = [];
  for (let i = 0; i <= 37; i++) rows.push(14 * Math.pow(1.23, i));
  const cols = [];
  for (let j = 0; j <= 36; j++) cols.push(-1.35 + (j / 36) * 2.7);
  const grid = rows.map((d) => cols.map((f) => {
    const lat = f * d * 1.12;
    const x = cam.x + cam.fx * d + cam.rx * lat;
    const z = cam.z + cam.fz * d + cam.rz * lat;
    const h = terrainHeight(x, z);
    return { x, z, h, p: cam.project(x, z, Math.max(h, 0)) };
  }));
  const fog = weather && weather.rain > 0.6 ? 'rgba(120,138,146,' : 'rgba(190,220,230,';
  for (let i = rows.length - 2; i >= 0; i--) {
    for (let j = 0; j < cols.length - 1; j++) {
      const a = grid[i][j], b = grid[i][j + 1], c = grid[i + 1][j + 1], d2 = grid[i + 1][j];
      if (!a.p || !b.p || !c.p || !d2.p) continue;
      const hAvg = (a.h + b.h + c.h + d2.h) / 4;
      ctx.fillStyle = terrainColor((a.x + c.x) / 2, (a.z + c.z) / 2, hAvg);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d2.p.x, d2.p.y);
      ctx.closePath(); ctx.fill();
      const jitter = hash2(Math.round((a.x + c.x) / 90), Math.round((a.z + c.z) / 90));
      if (jitter > 0.55) { ctx.fillStyle = `rgba(255,255,240,${(jitter - 0.55) * 0.3})`; ctx.fill(); }
      else if (jitter < 0.3) { ctx.fillStyle = `rgba(0,40,30,${(0.3 - jitter) * 0.55})`; ctx.fill(); }
      const fogA = clamp((rows[i] - 6000) / 21000, 0, weather ? 0.72 : 0.5);
      if (fogA > 0.02) { ctx.fillStyle = fog + fogA + ')'; ctx.fill(); }
    }
  }
}

function poly(ctx, pts, fill) {
  if (pts.some((p) => !p)) return false;
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fill(); return true;
}

function drawRunway(ctx, cam, strip, isDest, t, lightsOn) {
  const { a, b, heading } = runwayEnds(strip);
  const rx = Math.cos(heading), rz = Math.sin(heading), half = 17;
  const corner = (e, s) => cam.project(e.x + rx * half * s, e.z + rz * half * s, e.alt + 1);
  if (!poly(ctx, [corner(a, -1), corner(a, 1), corner(b, 1), corner(b, -1)], '#3c4147')) return;
  poly(ctx, [corner(a, -1.12), corner(a, -1), corner(b, -1), corner(b, -1.12)], '#e8d8a8');
  poly(ctx, [corner(a, 1), corner(a, 1.12), corner(b, 1.12), corner(b, 1)], '#e8d8a8');
  // centreline dashes + threshold bars
  ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const t0 = 0.08 + i * 0.1, t1 = t0 + 0.045;
    const p0 = cam.project(a.x + (b.x - a.x) * t0, a.z + (b.z - a.z) * t0, a.alt + 1.5);
    const p1 = cam.project(a.x + (b.x - a.x) * t1, a.z + (b.z - a.z) * t1, a.alt + 1.5);
    if (p0 && p1) { ctx.lineWidth = clamp(p0.scale * 2.2, 1, 9); ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); }
  }
  for (const e of [a, b]) {
    for (let k = -2; k <= 2; k++) {
      const p0 = cam.project(e.x + rx * k * 6, e.z + rz * k * 6, e.alt + 1.5);
      const inw = e === a ? 1 : -1;
      const p1 = cam.project(e.x + rx * k * 6 + Math.sin(heading) * 34 * inw, e.z + rz * k * 6 - Math.cos(heading) * 34 * inw, e.alt + 1.5);
      if (p0 && p1) { ctx.lineWidth = clamp(p0.scale * 2.6, 1, 10); ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); }
    }
  }
  // edge lights + destination beacon
  for (let i = 0; i <= 10; i++) {
    const tt = i / 10;
    for (const s of [-1, 1]) {
      const p = cam.project(a.x + (b.x - a.x) * tt + rx * half * s, a.z + (b.z - a.z) * tt + rz * half * s, a.alt + 2);
      if (p) {
        ctx.fillStyle = lightsOn ? '#ffd166' : '#fff7e6';
        ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 1.6, 1, 6), 0, 7); ctx.fill();
      }
    }
  }
  if (isDest) {
    const mid = cam.project(strip.x, strip.z, strip.elev);
    if (mid && mid.dist < 16000) {
      const pulse = 0.6 + 0.4 * Math.sin(t * 3);
      ctx.strokeStyle = `rgba(255,209,102,${pulse})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(mid.x, mid.y); ctx.lineTo(mid.x, mid.y - clamp(mid.scale * 260, 30, 190)); ctx.stroke();
      text(ctx, '▼ ' + strip.name.toUpperCase(), mid.x, mid.y - clamp(mid.scale * 260, 30, 190) - 16, clamp(mid.scale * 26, 15, 30), '#ffd166', 'center', 900);
    }
  }
}

function drawRings(ctx, cam, rings, nextIdx, t) {
  rings.forEach((ring, i) => {
    const p = cam.project(ring.x, ring.z, ring.alt);
    if (!p) return;
    const r = clamp(ring.radius * p.scale, 4, 460);
    if (ring.hit) { ctx.strokeStyle = 'rgba(80,255,170,0.35)'; ctx.lineWidth = 5; }
    else if (i === nextIdx) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = clamp(r * 0.09, 4, 16); }
    else { ctx.strokeStyle = 'rgba(255,150,80,0.75)'; ctx.lineWidth = clamp(r * 0.06, 3, 10); }
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.94, 0, 0, 7); ctx.stroke();
    if (i === nextIdx && !ring.hit) {
      ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 3;
      const g = cam.project(ring.x, ring.z, Math.max(0, terrainHeight(ring.x, ring.z)));
      if (g) { ctx.beginPath(); ctx.moveTo(p.x, p.y + r); ctx.lineTo(g.x, g.y); ctx.stroke(); }
      text(ctx, 'RING ' + (i + 1) + ' · ' + (p.dist / 1000).toFixed(1) + ' km', p.x, p.y - r - 18, 21, '#ffd166', 'center', 900);
      for (let k = 0; k < 4; k++) {
        const ang = t * 1.6 + k * Math.PI / 2;
        ctx.fillStyle = '#fff3c4';
        ctx.beginPath(); ctx.arc(p.x + Math.cos(ang) * r, p.y + Math.sin(ang) * r * 0.94, clamp(r * 0.05, 2, 8), 0, 7); ctx.fill();
      }
    }
  });
}

function drawSmoke(ctx, cam, t) {
  for (const v of [{ x: 12200, z: -9200, peak: 1650 }, { x: 2600, z: -8600, peak: 1180 }]) {
    for (let i = 0; i < 9; i++) {
      const f = ((t * 0.05 + i / 9) % 1);
      const p = cam.project(v.x + f * 900, v.z - f * 300, v.peak + f * 700);
      if (!p) continue;
      ctx.fillStyle = `rgba(90,84,88,${0.34 * (1 - f)})`;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, clamp(p.scale * (140 + f * 420), 3, 180), clamp(p.scale * (60 + f * 150), 2, 80), 0, 0, 7); ctx.fill();
    }
    const crater = cam.project(v.x, v.z, v.peak - 60);
    if (crater && crater.dist < 20000) {
      ctx.fillStyle = 'rgba(255,90,40,0.85)';
      ctx.beginPath(); ctx.ellipse(crater.x, crater.y, clamp(crater.scale * 130, 2, 60), clamp(crater.scale * 36, 1, 18), 0, 0, 7); ctx.fill();
    }
  }
}

export function drawPlane(ctx, cx, cy, s, plane, airframe, t, festival) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(plane.roll * 0.9);
  const body = festival ? '#ff5c8a' : airframe.color, trim = airframe.trim;
  // shadow-side wing + main wing (rear three-quarter view)
  ctx.fillStyle = trim;
  ctx.beginPath(); ctx.moveTo(-6 * s, 2 * s); ctx.lineTo(-118 * s, 26 * s); ctx.lineTo(-122 * s, 40 * s); ctx.lineTo(-8 * s, 22 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(6 * s, 2 * s); ctx.lineTo(118 * s, 26 * s); ctx.lineTo(122 * s, 40 * s); ctx.lineTo(8 * s, 22 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.moveTo(-6 * s, -2 * s); ctx.lineTo(-116 * s, 20 * s); ctx.lineTo(-120 * s, 33 * s); ctx.lineTo(-8 * s, 16 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(6 * s, -2 * s); ctx.lineTo(116 * s, 20 * s); ctx.lineTo(120 * s, 33 * s); ctx.lineTo(8 * s, 16 * s); ctx.closePath(); ctx.fill();
  // wing stripes + nav lights
  ctx.fillStyle = '#fff7e6';
  ctx.fillRect(-104 * s, 18 * s, 16 * s, 12 * s); ctx.fillRect(88 * s, 18 * s, 16 * s, 12 * s);
  ctx.fillStyle = '#ff3355'; ctx.beginPath(); ctx.arc(-120 * s, 30 * s, 4.5 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#33ff88'; ctx.beginPath(); ctx.arc(120 * s, 30 * s, 4.5 * s, 0, 7); ctx.fill();
  // tailplane + fin
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.moveTo(-4 * s, 34 * s); ctx.lineTo(-46 * s, 48 * s); ctx.lineTo(-44 * s, 56 * s); ctx.lineTo(-3 * s, 46 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(4 * s, 34 * s); ctx.lineTo(46 * s, 48 * s); ctx.lineTo(44 * s, 56 * s); ctx.lineTo(3 * s, 46 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = trim;
  ctx.beginPath(); ctx.moveTo(-5 * s, 40 * s); ctx.lineTo(0, -6 * s); ctx.lineTo(7 * s, 40 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(1 * s, 16 * s, 5 * s, 0, 7); ctx.fill();
  // fuselage
  const fg = ctx.createLinearGradient(-16 * s, 0, 16 * s, 0);
  fg.addColorStop(0, trim); fg.addColorStop(0.35, body); fg.addColorStop(0.62, '#fff7e6'); fg.addColorStop(1, body);
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.ellipse(0, 8 * s, 17 * s, 46 * s, 0, 0, 7); ctx.fill();
  // canopy
  ctx.fillStyle = '#123a4d';
  ctx.beginPath(); ctx.ellipse(0, -12 * s, 11 * s, 19 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(160,225,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-3.5 * s, -18 * s, 4.5 * s, 10 * s, -0.3, 0, 7); ctx.fill();
  // prop blur disc at nose
  if (plane.throttle > 0.03) {
    ctx.fillStyle = 'rgba(240,240,235,0.16)';
    ctx.beginPath(); ctx.ellipse(0, -40 * s, 44 * s, 9 * s, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(60,60,60,0.55)'; ctx.lineWidth = 3 * s;
    const a = t * 40;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * -42 * s, -40 * s + Math.sin(a) * 8 * s);
    ctx.lineTo(Math.cos(a) * 42 * s, -40 * s - Math.sin(a) * 8 * s); ctx.stroke();
  }
  // gear / floats
  if (plane.gear) {
    ctx.strokeStyle = '#222'; ctx.lineWidth = 4 * s;
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sx * 10 * s, 26 * s); ctx.lineTo(sx * 20 * s, 52 * s); ctx.stroke();
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.ellipse(sx * 21 * s, 57 * s, 6 * s, 10 * s, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.arc(sx * 21 * s, 57 * s, 2.6 * s, 0, 7); ctx.fill();
    }
  }
  // damage smoke
  if (plane.damage[0] > 0.3) {
    for (let i = 0; i < 5; i++) {
      const f = ((t * 0.9 + i / 5) % 1);
      ctx.fillStyle = `rgba(50,50,55,${0.5 * (1 - f)})`;
      ctx.beginPath(); ctx.arc(Math.sin(i * 7 + t * 3) * 8 * s, (-34 - f * 70) * s, (6 + f * 20) * s, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

function gauge(ctx, x, y, r, label, value, min, max, unit, danger) {
  ctx.fillStyle = '#10181d'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#c8b280'; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i >= 9 && danger ? '#ff5566' : '#e8e3d3'; ctx.lineWidth = i % 5 === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92); ctx.stroke();
  }
  const f = clamp((value - min) / (max - min), 0, 1);
  const a = Math.PI * 0.75 + f * Math.PI * 1.5;
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
  text(ctx, label, x, y + r * 0.52, Math.max(11, r * 0.3), '#e8e3d3', 'center', 800);
  text(ctx, Math.round(value) + unit, x, y - r * 0.42, Math.max(13, r * 0.36), '#ffffff', 'center', 900);
}

function drawCockpit(ctx, W, H, game, t) {
  const p = game.plane;
  // windshield pillars + glareshield
  ctx.fillStyle = '#1d2a30';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.09, 0); ctx.lineTo(W * 0.2, H * 0.66); ctx.lineTo(0, H * 0.72); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W * 0.91, 0); ctx.lineTo(W * 0.8, H * 0.66); ctx.lineTo(W, H * 0.72); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, H * 0.045);
  ctx.fillStyle = '#24343c';
  ctx.beginPath(); ctx.moveTo(W * 0.06, H); ctx.lineTo(W * 0.16, H * 0.64); ctx.quadraticCurveTo(W / 2, H * 0.56, W * 0.84, H * 0.64);
  ctx.lineTo(W * 0.94, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  // compass strip
  panel(ctx, W / 2 - 190, 14, 380, 46, 'rgba(10,24,32,0.85)');
  const hdg = deg(p.heading);
  for (let d = -40; d <= 40; d += 10) {
    const v = ((Math.round(hdg / 10) * 10 + d) % 360 + 360) % 360;
    const x = W / 2 + (v - hdg + (v - hdg > 180 ? -360 : v - hdg < -180 ? 360 : 0)) * 4.2;
    if (x < W / 2 - 180 || x > W / 2 + 180) continue;
    const lbl = v === 0 ? 'N' : v === 90 ? 'E' : v === 180 ? 'S' : v === 270 ? 'W' : String(v / 10);
    text(ctx, lbl, x, 38, v % 90 === 0 ? 24 : 17, v % 90 === 0 ? '#ffd166' : '#cfe8ef', 'center', 900);
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(W / 2 - 9, 62); ctx.lineTo(W / 2 + 9, 62); ctx.lineTo(W / 2, 50); ctx.closePath(); ctx.fill();
  // seven gauges
  const gy = H * 0.83, r = H * 0.082;
  gauge(ctx, W * 0.235, gy, r, 'AIRSPEED kt', p.speedKt, 0, 200, '', true);
  // attitude ball
  const ax = W * 0.345, ay = gy;
  ctx.save(); ctx.beginPath(); ctx.arc(ax, ay, r, 0, 7); ctx.clip();
  ctx.translate(ax, ay); ctx.rotate(-p.roll);
  ctx.fillStyle = '#3a86c8'; ctx.fillRect(-r, -r + p.pitch * r * 1.4, r * 2, r);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-r, p.pitch * r * 1.4, r * 2, r);
  ctx.restore();
  ctx.strokeStyle = '#c8b280'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ax, ay, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(ax - r * 0.6, ay); ctx.lineTo(ax - r * 0.18, ay); ctx.lineTo(ax, ay + 7); ctx.lineTo(ax + r * 0.18, ay); ctx.lineTo(ax + r * 0.6, ay); ctx.stroke();
  text(ctx, 'ATTITUDE', ax, ay + r * 0.55, 12, '#e8e3d3', 'center', 800);
  gauge(ctx, W * 0.455, gy, r, 'ALTITUDE ft', p.alt * 3.281, 0, 8000, '', false);
  gauge(ctx, W * 0.565, gy, r, 'VERT SPEED', p.vsFpm, -2000, 2000, '', false);
  gauge(ctx, W * 0.675, gy, r, 'RPM x100', p.throttle * 26, 0, 30, '', true);
  gauge(ctx, W * 0.785, gy, r, 'FUEL kg', p.fuelKg, 0, game.mods.fuelCapKg, '', false);
  // yoke + throttle quadrant
  ctx.save(); ctx.translate(W * 0.345, H * 0.965); ctx.rotate(p.roll * 0.8);
  ctx.strokeStyle = '#0e1418'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-64, -26); ctx.quadraticCurveTo(0, 8, 64, -26); ctx.stroke();
  ctx.restore();
  panel(ctx, W * 0.845, H * 0.74, 74, H * 0.2, 'rgba(10,24,32,0.9)');
  text(ctx, 'THR', W * 0.845 + 37, H * 0.74 + 20, 15, '#e8e3d3', 'center', 900);
  const ty = H * 0.74 + 44 + (1 - p.throttle) * (H * 0.2 - 70);
  ctx.fillStyle = '#ffd166'; rr(ctx, W * 0.845 + 14, ty, 46, 20, 8); ctx.fill();
  // annunciators
  const ann = [];
  if (p.stalled) ann.push(['STALL', '#ff3355']);
  if (p.fuelKg < 45) ann.push(['LOW FUEL', '#ff9933']);
  if (p.engineHeat > 0.85) ann.push(['ENG HOT', '#ff9933']);
  if (!p.gear && p.alt - game.groundBelow < 160) ann.push(['GEAR UP', '#ff3355']);
  ann.forEach(([s, c], i) => {
    if (Math.sin(t * 6) > -0.2) {
      panel(ctx, W / 2 - 90, 74 + i * 44, 180, 38, 'rgba(60,8,16,0.88)');
      text(ctx, '⚠ ' + s, W / 2, 93 + i * 44, 22, c, 'center', 900);
    }
  });
}

function drawMinimap(ctx, W, game) {
  const mw = 236, mh = 168, x = W - mw - 16, y = 16;
  panel(ctx, x, y, mw, mh, 'rgba(7,32,44,0.88)');
  const sx = (wx) => x + 14 + ((wx + 2500) / 24500) * (mw - 28);
  const sz = (wz) => y + 12 + ((wz + 11500) / 23500) * (mh - 24);
  ctx.fillStyle = 'rgba(46,140,110,0.85)';
  for (const s of STRIPS) { ctx.beginPath(); ctx.ellipse(sx(s.x), sz(s.z), 17, 12, 0.4, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#6d5a4a';
  for (const v of [{ x: 12200, z: -9200 }, { x: 2600, z: -8600 }]) {
    ctx.beginPath(); ctx.moveTo(sx(v.x) - 11, sz(v.z) + 8); ctx.lineTo(sx(v.x), sz(v.z) - 12); ctx.lineTo(sx(v.x) + 11, sz(v.z) + 8); ctx.closePath(); ctx.fill();
  }
  if (game.weather && game.career.ownedRefits.includes('radar')) {
    ctx.fillStyle = 'rgba(255,80,80,0.35)';
    ctx.beginPath(); ctx.ellipse(sx(game.plane.x + 5000), sz(game.plane.z), 52, 66, 0.3, 0, 7); ctx.fill();
  }
  game.rings.forEach((r, i) => {
    ctx.strokeStyle = r.hit ? '#50ffaa' : i === game.nextRing ? '#ffd166' : '#ff9650'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(sx(r.x), sz(r.z), 5, 0, 7); ctx.stroke();
  });
  for (const s of STRIPS) {
    const isDest = game.dest && s.id === game.dest.id;
    ctx.fillStyle = isDest ? '#ffd166' : '#e8e3d3';
    ctx.fillRect(sx(s.x) - 3, sz(s.z) - 3, 6, 6);
    if (isDest) text(ctx, s.name, clamp(sx(s.x), x + 52, x + mw - 52), sz(s.z) - 13, 13, '#ffd166', 'center', 900);
  }
  const px = sx(game.plane.x), pz = sz(game.plane.z);
  ctx.save(); ctx.translate(px, pz); ctx.rotate(game.plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6, 8); ctx.lineTo(0, 4); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, 'SELAT CHART', x + 12, y + mh - 13, 12, '#9fd8e8', 'left', 900);
}

function drawReticle(ctx, W, H, game, t) {
  const p = game.plane;
  ctx.strokeStyle = 'rgba(255,247,230,0.85)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.46, 15, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 34, H * 0.46); ctx.lineTo(W / 2 - 20, H * 0.46);
  ctx.moveTo(W / 2 + 20, H * 0.46); ctx.lineTo(W / 2 + 34, H * 0.46); ctx.stroke();
  if (p.stalled && Math.sin(t * 8) > 0) text(ctx, '⚠ STALL — NOSE DOWN, POWER UP', W / 2, H * 0.3, 30, '#ff5566', 'center', 900);
  game.toasts.slice(-3).forEach((s, i) => {
    panel(ctx, W / 2 - 260, 150 + i * 44, 520, 38, 'rgba(8,40,34,0.88)');
    text(ctx, s, W / 2, 169 + i * 44, 19, '#a7f3d0', 'center', 900);
  });
}

// Deterministic scatter: jungle trees, village houses near strips, fishing boats.
function drawScatter(ctx, cam, plane) {
  const cell = 210, R = 3000;
  const gx0 = Math.floor((plane.x - R) / cell), gx1 = Math.floor((plane.x + R) / cell);
  const gz0 = Math.floor((plane.z - R) / cell), gz1 = Math.floor((plane.z + R) / cell);
  const items = [];
  for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
    const hsh = hash2(gx * 3, gz * 7);
    if (hsh > 0.42) continue;
    const x = gx * cell + hash2(gx, gz) * cell, z = gz * cell + hash2(gz, gx) * cell;
    const h = terrainHeight(x, z);
    const p = cam.project(x, z, Math.max(h, 0));
    if (p && p.dist < R && p.x > -60 && p.x < cam.W + 60 && p.y > 0 && p.y < cam.H + 40)
      items.push({ x, z, h, p, hsh });
  }
  items.sort((a, b) => b.p.dist - a.p.dist);
  for (const it of items) {
    const s = clamp(it.p.scale, 0.02, 2.4);
    if (it.h < 0) { // fishing boat with wake
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(1, s * 1.6);
      ctx.beginPath(); ctx.moveTo(it.p.x - 16 * s, it.p.y + 4 * s); ctx.lineTo(it.p.x, it.p.y); ctx.stroke();
      ctx.fillStyle = '#8a4b12';
      ctx.beginPath(); ctx.moveTo(it.p.x - 9 * s, it.p.y); ctx.lineTo(it.p.x + 11 * s, it.p.y - 2 * s);
      ctx.lineTo(it.p.x + 6 * s, it.p.y + 4 * s); ctx.lineTo(it.p.x - 5 * s, it.p.y + 4 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff7e6';
      ctx.beginPath(); ctx.moveTo(it.p.x, it.p.y - 2 * s); ctx.lineTo(it.p.x, it.p.y - 17 * s);
      ctx.lineTo(it.p.x + 9 * s, it.p.y - 2 * s); ctx.closePath(); ctx.fill();
    } else if (it.h < 60 && it.hsh < 0.14) { // village house, tin roof
      ctx.fillStyle = '#e8dcc0'; ctx.fillRect(it.p.x - 8 * s, it.p.y - 8 * s, 16 * s, 8 * s);
      ctx.fillStyle = '#b0413e';
      ctx.beginPath(); ctx.moveTo(it.p.x - 10 * s, it.p.y - 8 * s); ctx.lineTo(it.p.x, it.p.y - 15 * s);
      ctx.lineTo(it.p.x + 10 * s, it.p.y - 8 * s); ctx.closePath(); ctx.fill();
    } else if (it.h < 700) { // palm / jungle canopy
      ctx.strokeStyle = '#5a4632'; ctx.lineWidth = Math.max(1, s * 2);
      ctx.beginPath(); ctx.moveTo(it.p.x, it.p.y); ctx.lineTo(it.p.x + 2 * s, it.p.y - 13 * s); ctx.stroke();
      ctx.fillStyle = it.hsh < 0.2 ? '#1b4332' : '#2d6a4f';
      ctx.beginPath(); ctx.ellipse(it.p.x + 2 * s, it.p.y - 16 * s, 11 * s, 6.5 * s, 0, 0, 7); ctx.fill();
    }
  }
}

function drawHUD(ctx, W, H, game, t) {
  const p = game.plane;
  const boxes = [
    ['ALT', Math.round(p.alt * 3.281) + ' ft'],
    ['SPD', Math.round(p.speedKt) + ' kt'],
    ['HDG', String(Math.round(deg(p.heading))).padStart(3, '0') + '°'],
    ['V/S', (p.vsFpm >= 0 ? '+' : '') + Math.round(p.vsFpm)],
  ];
  if (game.camera !== 'cockpit') boxes.forEach(([k, v], i) => {
    const x = 16 + i * 148;
    panel(ctx, x, 16, 138, 66);
    text(ctx, k, x + 14, 34, 15, '#9fd8e8', 'left', 900);
    text(ctx, v, x + 14, 62, 30, '#ffffff', 'left', 900);
  });
  // objective banner
  panel(ctx, W / 2 - 330, 92, 660, 48, 'rgba(8,26,34,0.78)');
  text(ctx, game.objective, W / 2, 117, 20, '#ffd166', 'center', 900);
  drawMinimap(ctx, W, game);
  if (game.camera === 'cockpit') {
    panel(ctx, 16, H - 64, 470, 48);
    text(ctx, 'SCORE ' + game.score + ' · RINGS ' + game.rings.filter((r) => r.hit).length + '/' + game.rings.length + ' · WIND ' + Math.round(game.wind.kt) + ' kt/' + String(Math.round(game.wind.fromDeg)).padStart(3, '0') + '°', 30, H - 39, 18, '#ffd166', 'left', 900);
    drawReticle(ctx, W, H, game, t);
    return;
  }
  // bottom-left: fuel / throttle / damage
  const by = H - 128;
  panel(ctx, 16, by, 300, 112);
  text(ctx, 'FUEL ' + Math.round(p.fuelKg) + ' kg', 30, by + 22, 17, p.fuelKg < 45 ? '#ff9933' : '#e8e3d3', 'left', 900);
  ctx.fillStyle = '#26343c'; rr(ctx, 30, by + 34, 272, 14, 7); ctx.fill();
  ctx.fillStyle = p.fuelKg < 45 ? '#ff9933' : '#2ec4b6';
  rr(ctx, 30, by + 34, 272 * clamp(p.fuelKg / game.mods.fuelCapKg, 0, 1), 14, 7); ctx.fill();
  text(ctx, 'THROTTLE ' + Math.round(p.throttle * 100) + '%   FLAPS ' + p.flaps + '   GEAR ' + (p.gear ? 'DOWN' : 'UP'), 30, by + 66, 16, '#e8e3d3', 'left', 800);
  DAMAGE_PARTS.forEach((name, i) => {
    const x = 30 + i * 46;
    ctx.fillStyle = p.damage[i] > 0.55 ? '#ff3355' : p.damage[i] > 0.2 ? '#ff9933' : '#2ec4b6';
    rr(ctx, x, by + 82, 38, 12, 4); ctx.fill();
    text(ctx, name.slice(0, 4).toUpperCase(), x + 19, by + 103, 10, '#9fd8e8', 'center', 800);
  });
  // bottom-right: wind + score
  panel(ctx, W - 316, by, 300, 112);
  const w = game.wind;
  text(ctx, 'WIND ' + Math.round(w.kt) + ' kt FROM ' + String(Math.round(w.fromDeg)).padStart(3, '0') + '°', W - 302, by + 24, 18, '#e8e3d3', 'left', 900);
  text(ctx, game.weather ? game.weather.name : 'Fair trade-wind day', W - 302, by + 50, 16, game.weather ? '#ffb703' : '#9fd8e8', 'left', 800);
  text(ctx, 'SCORE ' + game.score + '   RINGS ' + game.rings.filter((r) => r.hit).length + '/' + game.rings.length, W - 302, by + 80, 19, '#ffd166', 'left', 900);
  text(ctx, 'C camera · F flaps · G gear · P pause', W - 302, by + 103, 13, '#9fd8e8', 'left', 700);
  drawReticle(ctx, W, H, game, t);
}

function drawWeatherFX(ctx, W, H, game, t) {
  const w = game.weather;
  if (!w) return;
  if (w.rain > 0.15) {
    ctx.strokeStyle = 'rgba(200,228,245,0.5)'; ctx.lineWidth = 1.6;
    const n = Math.floor(130 * w.rain);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = (hash2(i, 7) * W + t * 260) % W;
      const y = (hash2(i, 13) * H + t * 980) % H;
      ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 30);
    }
    ctx.stroke();
  }
  if (w.ash > 0.15) {
    ctx.fillStyle = 'rgba(210,200,190,0.75)';
    for (let i = 0; i < 90 * w.ash; i++) {
      const x = (hash2(i, 21) * W + t * 90) % W;
      const y = (hash2(i, 29) * H + t * 130) % H;
      ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 7); ctx.fill();
    }
  }
  if (w.rain > 0.85 && hash2(Math.floor(t * 0.7), 3) > 0.93) {
    ctx.fillStyle = 'rgba(240,248,255,0.4)'; ctx.fillRect(0, 0, W, H);
  }
}

export function drawScene(ctx, W, H, game, t) {
  const cam = new Camera(W, H, game.plane, game.camera);
  drawSky(ctx, W, H, cam, game.weather, t);
  drawTerrain(ctx, W, H, cam, game.weather);
  drawScatter(ctx, cam, game.plane);
  drawSmoke(ctx, cam, t);
  for (const s of STRIPS) {
    const d = Math.hypot(s.x - game.plane.x, s.z - game.plane.z);
    if (d < 15000) drawRunway(ctx, cam, s, game.dest && s.id === game.dest.id, t, game.career.ownedRefits.includes('lights'));
  }
  drawRings(ctx, cam, game.rings, game.nextRing, t);
  if (game.camera === 'chase') {
    // ground shadow
    const sh = cam.project(game.plane.x, game.plane.z, Math.max(0, game.groundBelow));
    if (sh) {
      ctx.fillStyle = 'rgba(0,30,40,0.35)';
      ctx.beginPath(); ctx.ellipse(sh.x, sh.y, clamp(sh.scale * 26, 6, 120), clamp(sh.scale * 8, 2, 34), 0, 0, 7); ctx.fill();
    }
    drawPlane(ctx, W / 2, H * 0.62 + Math.sin(t * 2.1) * 3, H / 720, game.plane, game.airframe, t, game.career.ownedRefits.includes('paint'));
  }
  drawWeatherFX(ctx, W, H, game, t);
  if (game.camera === 'cockpit') drawCockpit(ctx, W, H, game, t);
  if (game.showHud) drawHUD(ctx, W, H, game, t);
}
