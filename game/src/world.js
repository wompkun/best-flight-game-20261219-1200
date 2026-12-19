// Deterministic volcanic-archipelago terrain: island heightfield, volcano cones, route rings.
import { STRIPS, stripById } from './config.js';
import { rad } from './physics.js';

export function hash2(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return (
    hash2(xi, zi) * (1 - u) * (1 - v) + hash2(xi + 1, zi) * u * (1 - v) +
    hash2(xi, zi + 1) * (1 - u) * v + hash2(xi + 1, zi + 1) * u * v
  );
}

// Island massifs anchored on the strips, plus two free volcanoes for the skyline.
const ISLANDS = STRIPS.map((s, i) => ({
  x: s.x, z: s.z, r: 3400 + (i % 4) * 700, peak: s.elev + 240 + (i % 5) * 130,
}));
export const VOLCANOES = [
  { x: 12200, z: -9200, r: 3600, peak: 1650, name: 'Gunung Bara' },
  { x: 2600, z: -8600, r: 3000, peak: 1180, name: 'Gunung Kembar' },
  { x: 18800, z: 8600, r: 3200, peak: 980, name: 'Gunung Garam' },
];

export function terrainHeight(x, z) {
  let h = -26; // strait floor
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z) / isl.r;
    if (d < 1.6) h = Math.max(h, isl.peak * Math.exp(-d * d * 2.4) - 18);
  }
  for (const v of VOLCANOES) {
    const d = Math.hypot(x - v.x, z - v.z) / v.r;
    if (d < 1.8) {
      let cone = v.peak * Math.max(0, 1 - d) ** 1.35;
      if (d < 0.14) cone -= (0.14 - d) * v.peak * 2.2; // crater bowl
      h = Math.max(h, cone - 10);
    }
  }
  if (h > 4) h += (noise(x / 650, z / 650) - 0.5) * 46 + (noise(x / 170, z / 170) - 0.5) * 13;
  // flatten a pad around every strip so runways sit on ground, not in it
  for (const s of STRIPS) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < 1600) {
      const t = Math.min(1, Math.max(0, (d - 520) / 1080));
      h = s.elev * (1 - t * t) + h * t * t;
    }
  }
  return h;
}

// Colour language: reef shallows, sand, terrace steps, jungle, ash, crater.
export function terrainColor(x, z, h) {
  if (h < -8) return '#0b4f6c';
  if (h < 0) return '#12809c'; // reef shallows
  if (h < 5) return '#e8d8a8'; // sand
  const ashNear = VOLCANOES.some((v) => Math.hypot(x - v.x, z - v.z) < v.r * 0.62);
  if (h > 900) return '#5b4a42';
  if (h > 620) return ashNear ? '#8a7a6d' : '#6d7a52';
  if (ashNear && h > 300) return '#9b8b7a';
  const terrace = Math.floor(h / 26) % 3;
  if (h > 70 && h < 430) return ['#6a994e', '#8fbc5a', '#b7c96b'][terrace]; // rice terraces
  const n = noise(x / 420, z / 420);
  return n > 0.62 ? '#2d6a4f' : n > 0.38 ? '#40916c' : '#1b4332'; // jungle canopy
}

export function routeRings(sortie) {
  const a = stripById(sortie.from), b = stripById(sortie.to);
  const rings = [];
  for (let i = 1; i <= sortie.rings; i++) {
    const t = i / (sortie.rings + 1);
    const bend = Math.sin(t * Math.PI) * 1400 * (sortie.rings % 2 ? 1 : -1);
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
    const x = a.x + dx * t + (-dz / len) * bend;
    const z = a.z + dz * t + (dx / len) * bend;
    rings.push({
      x, z, alt: Math.max(terrainHeight(x, z), a.elev, b.elev) + 260 + (i % 3) * 90,
      radius: 130, hit: false, missed: false,
    });
  }
  return rings;
}

export function runwayEnds(strip) {
  const h = rad(strip.headingDeg);
  const dx = Math.sin(h) * strip.len / 2, dz = -Math.cos(h) * strip.len / 2;
  return {
    a: { x: strip.x - dx, z: strip.z - dz, alt: strip.elev },
    b: { x: strip.x + dx, z: strip.z + dz, alt: strip.elev },
    heading: h,
  };
}

// Distance from a point to the runway centreline segment (signed lateral + along).
export function runwayFrame(strip, x, z) {
  const h = rad(strip.headingDeg);
  const fx = Math.sin(h), fz = -Math.cos(h); // along-runway unit
  const rx = -fz, rz = fx; // right unit
  const dx = x - strip.x, dz = z - strip.z;
  return { along: dx * fx + dz * fz, lateral: dx * rx + dz * rz, heading: h };
}

export function nearestStrip(x, z) {
  let best = null, bd = Infinity;
  for (const s of STRIPS) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < bd) { bd = d; best = s; }
  }
  return { strip: best, dist: bd };
}
