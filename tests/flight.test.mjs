// Deterministic unit tests for the pure flight model + world + catalogue counts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AIRFRAMES, SORTIES, STRIPS, REFITS, FEATS, FRONTS, COUNTS } from '../game/src/config.js';
import { makePlane, stepPlane, effectiveMods, gradeLanding, ringScore, plannedFuelKg, crosswindKt, fuelBurnKg } from '../game/src/physics.js';
import { terrainHeight, routeRings, runwayFrame } from '../game/src/world.js';

const kancil = AIRFRAMES[0];
const mods = effectiveMods(kancil, []);
const env = { windKt: 0, windFromDeg: 0, gust: 0, ash: 0, groundElev: 14, time: 0 };

test('catalogue counts match the advertised title numbers', () => {
  assert.equal(SORTIES.length, COUNTS.sorties);
  assert.equal(STRIPS.length, COUNTS.strips);
  assert.equal(AIRFRAMES.length, COUNTS.airframes);
  assert.equal(REFITS.length, COUNTS.refits);
  assert.equal(FEATS.length, COUNTS.feats);
  assert.equal(FRONTS.length, COUNTS.fronts);
  for (const s of SORTIES) {
    assert.ok(STRIPS.some((x) => x.id === s.from) && STRIPS.some((x) => x.id === s.to));
    assert.ok(s.cargo.length > 3 && s.person.length > 3 && s.rings >= 4);
  }
});

test('takeoff: full throttle + rotate lifts off; no throttle stays parked', () => {
  const p = makePlane(STRIPS[0], kancil);
  for (let i = 0; i < 60 * 30 && !p.airborne; i++) {
    stepPlane(p, { pitch: p.speedKt > 55 ? 1 : 0, roll: 0, throttleDelta: 1 }, kancil, mods, env, 1 / 60);
  }
  assert.ok(p.airborne, 'should be airborne');
  assert.ok(p.speedKt > mods.stallKt);
  const q = makePlane(STRIPS[0], kancil);
  for (let i = 0; i < 600; i++) stepPlane(q, { pitch: 1, roll: 0, throttleDelta: 0 }, kancil, mods, env, 1 / 60);
  assert.equal(q.airborne, false);
  assert.equal(q.speedKt, 0);
});

test('banked turn changes heading; stall sinks when slow', () => {
  const p = makePlane(STRIPS[0], kancil);
  Object.assign(p, { airborne: true, onGround: false, alt: 900, speedKt: 110, throttle: 0.8 });
  const h0 = p.heading;
  for (let i = 0; i < 300; i++) stepPlane(p, { pitch: 0.15, roll: 1, throttleDelta: 0 }, kancil, mods, { ...env, groundElev: 0 }, 1 / 60);
  assert.ok(Math.abs(p.heading - h0) > 0.5, 'heading should swing in a bank');
  const s = makePlane(STRIPS[0], kancil);
  Object.assign(s, { airborne: true, onGround: false, alt: 900, speedKt: 30, throttle: 0 });
  for (let i = 0; i < 120; i++) stepPlane(s, { pitch: 0, roll: 0, throttleDelta: 0 }, kancil, mods, { ...env, groundElev: 0 }, 1 / 60);
  assert.ok(s.stalled);
  assert.ok(s.vsFpm < -300, 'stall should sink, got ' + s.vsFpm);
});

test('crosswind drifts the aircraft sideways', () => {
  const mk = () => { const p = makePlane(STRIPS[0], kancil); Object.assign(p, { airborne: true, onGround: false, alt: 800, speedKt: 100, throttle: 0.7, heading: 0 }); return p; };
  const calm = mk(), windy = mk();
  for (let i = 0; i < 600; i++) {
    stepPlane(calm, { pitch: 0.1, roll: 0, throttleDelta: 0 }, kancil, mods, { ...env, groundElev: 0 }, 1 / 60);
    stepPlane(windy, { pitch: 0.1, roll: 0, throttleDelta: 0 }, kancil, mods, { ...env, groundElev: 0, windKt: 30, windFromDeg: 270 }, 1 / 60);
  }
  assert.ok(windy.x - calm.x > 120, 'west wind should push east: ' + (windy.x - calm.x));
  assert.ok(Math.abs(crosswindKt(20, 180, 90) - 20) < 0.01);
  assert.ok(crosswindKt(20, 90, 90) < 0.01);
});

test('fuel burns with throttle and the planner covers route + reserve', () => {
  const p = makePlane(STRIPS[0], kancil); p.throttle = 1;
  const burn1h = fuelBurnKg(p, kancil, mods, 3600);
  assert.ok(burn1h > 30 && burn1h <= kancil.burnKgH);
  const planned = plannedFuelKg(12000, kancil, mods);
  assert.ok(planned > kancil.burnKgH * 0.5, 'reserve included');
  const eco = effectiveMods(kancil, ['economy', 'tank', 'flaps']);
  assert.ok(eco.burnKgH < mods.burnKgH && eco.fuelCapKg > mods.fuelCapKg && eco.stallKt < mods.stallKt);
});

test('landing grades: feather centreline = S, belly slam = D with damage', () => {
  const good = gradeLanding({ vsFpm: -90, speedKt: 62, stallKt: 44, centerlineM: 1, headingErrDeg: 2, crossKt: 4, gearDown: true, rough: 0.6 });
  assert.equal(good.grade, 'S');
  const bad = gradeLanding({ vsFpm: -900, speedKt: 110, stallKt: 44, centerlineM: 40, headingErrDeg: 25, crossKt: 2, gearDown: false, rough: 0.2 });
  assert.equal(bad.grade, 'D');
  assert.ok(bad.damageAdd[1] > 0.5 && bad.damageAdd[5] > 0.5);
  const xw = gradeLanding({ vsFpm: -150, speedKt: 66, stallKt: 44, centerlineM: 3, headingErrDeg: 3, crossKt: 20, gearDown: true, rough: 0.6 });
  assert.ok(xw.notes.some((n) => n.includes('Crosswind')));
});

test('rings score by centrality; route rings sit above terrain', () => {
  assert.equal(ringScore(200, 130), 0);
  assert.ok(ringScore(0, 130) > ringScore(100, 130));
  for (const s of SORTIES) {
    for (const r of routeRings(s)) assert.ok(r.alt > terrainHeight(r.x, r.z) + 120);
  }
});

test('terrain: strips on land, strait is water, volcano is tall; runway frame sane', () => {
  for (const s of STRIPS) assert.ok(Math.abs(terrainHeight(s.x, s.z) - s.elev) < 2, s.name);
  assert.ok(terrainHeight(-6000, -6000) < 0);
  assert.ok(terrainHeight(12200, -9200) > 900);
  const f = runwayFrame(STRIPS[0], STRIPS[0].x, STRIPS[0].z);
  assert.ok(Math.abs(f.along) < 0.01 && Math.abs(f.lateral) < 0.01);
});

test('ash wears engine/prop unless filtered; damage bends handling', () => {
  const p = makePlane(STRIPS[0], kancil);
  Object.assign(p, { airborne: true, onGround: false, alt: 900, speedKt: 100, throttle: 0.8 });
  for (let i = 0; i < 3600; i++) stepPlane(p, { pitch: 0.1, roll: 0, throttleDelta: 0 }, kancil, mods, { ...env, groundElev: 0, ash: 0.9 }, 1 / 60);
  assert.ok(p.damage[0] > 0.05 && p.damage[1] > 0.05);
  const q = makePlane(STRIPS[0], kancil);
  Object.assign(q, { airborne: true, onGround: false, alt: 900, speedKt: 100, throttle: 0.8 });
  const shielded = effectiveMods(kancil, ['ash']);
  for (let i = 0; i < 3600; i++) stepPlane(q, { pitch: 0.1, roll: 0, throttleDelta: 0 }, kancil, shielded, { ...env, groundElev: 0, ash: 0.9 }, 1 / 60);
  assert.ok(q.damage[0] < p.damage[0] * 0.3);
});
