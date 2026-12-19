// Pure flight model: no DOM, no canvas. Node tests import this file directly.
export const KT = 0.514444; // knots -> m/s
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const deg = (r) => ((r * 180) / Math.PI + 360) % 360;
export const rad = (d) => (d * Math.PI) / 180;

export function makePlane(strip, airframe) {
  return {
    x: strip.x, z: strip.z, alt: strip.elev, heading: rad(strip.headingDeg),
    speedKt: 0, vsFpm: 0, pitch: 0, roll: 0, throttle: 0, flaps: 0, gear: true,
    fuelKg: airframe.fuelKg * 0.8, airborne: false, stalled: false, onGround: true,
    damage: [0, 0, 0, 0, 0, 0], // engine prop Lwing Rwing tail gear, 0..1
    engineHeat: 0.2, distanceM: 0,
  };
}

// mods: {climb, economy, stallKt, cruiseKt, rough, ashShield, tankKg}
export function effectiveMods(airframe, ownedTags) {
  const has = (t) => ownedTags.includes(t);
  return {
    cruiseKt: airframe.cruiseKt + (has('speed') ? 12 : 0),
    stallKt: airframe.stallKt - (has('flaps') ? 6 : 0),
    climbFpm: airframe.climbFpm * (has('climb') ? 1.18 : 1),
    burnKgH: airframe.burnKgH * (has('economy') ? 0.88 : 1),
    fuelCapKg: airframe.fuelKg + (has('tank') ? 90 : 0),
    rough: clamp(airframe.rough + (has('rough') ? 0.35 : 0), 0, 1),
    ashShield: has('ash') ? 0.85 : 0,
    brakes: has('brakes') ? 1.6 : 1,
  };
}

export function fuelBurnKg(plane, airframe, mods, dt) {
  const load = 0.25 + 0.75 * plane.throttle;
  return (mods.burnKgH * load * dt) / 3600;
}

// input: {pitch:-1..1 (up +), roll:-1..1, throttleDelta, brake}
// env: {windKt, windFromDeg, gust, ash, groundElev, time}
export function stepPlane(p, input, airframe, mods, env, dt) {
  const dmg = p.damage;
  const engineHealth = 1 - dmg[0] * 0.75 - dmg[1] * 0.4;
  const wingHealth = 1 - (dmg[2] + dmg[3]) * 0.22;
  const tailHealth = 1 - dmg[4] * 0.6;
  // controls
  p.roll = lerp(p.roll, clamp(input.roll, -1, 1) * 0.95 * wingHealth + (dmg[2] - dmg[3]) * 0.35, 1 - Math.exp(-dt * 3.2));
  p.pitch = lerp(p.pitch, clamp(input.pitch, -1, 1) * 0.42 * tailHealth, 1 - Math.exp(-dt * 2.6));
  p.throttle = clamp(p.throttle + (input.throttleDelta || 0) * dt, 0, 1);
  if (p.fuelKg <= 0) p.throttle = 0;
  // speed: thrust toward cruise*throttle, drag from pitch/flaps/gear, gravity exchange
  const targetKt = mods.cruiseKt * 1.25 * p.throttle * engineHealth;
  const accel = (targetKt - p.speedKt) * 0.16 - p.pitch * 26 - p.flaps * 3.2 - (p.gear ? 1.6 : 0);
  p.speedKt = clamp(p.speedKt + accel * dt, 0, mods.cruiseKt * 1.45);
  // stall
  const stallKt = mods.stallKt - p.flaps * 5;
  p.stalled = p.airborne && p.speedKt < stallKt;
  // heading: banked turn, slower when slow
  if (p.airborne) {
    const turn = Math.tan(p.roll) * 9.81 / Math.max(18, p.speedKt * KT);
    p.heading = wrapAngle(p.heading + clamp(turn, -airframe.turnRate, airframe.turnRate) * dt);
  } else if (p.speedKt > 4) {
    p.heading = wrapAngle(p.heading + input.roll * 0.22 * dt); // nosewheel steering
  }
  // vertical
  const liftFrac = clamp((p.speedKt - stallKt * 0.72) / (stallKt * 0.55), 0, 1);
  let vs = p.pitch * mods.climbFpm * 2.1 * liftFrac * engineHealth;
  if (p.stalled) vs -= 950;
  if (!p.airborne) vs = 0;
  p.vsFpm = lerp(p.vsFpm, vs, 1 - Math.exp(-dt * 2.2));
  // wind: from-direction -> push vector (x east, z south)
  const wf = rad(env.windFromDeg);
  const gust = 1 + (env.gust || 0) * Math.sin(env.time * 1.7 + p.x * 0.001) * 0.45;
  const windMs = env.windKt * KT * gust;
  const windX = -Math.sin(wf) * windMs, windZ = Math.cos(wf) * windMs;
  const vx = Math.sin(p.heading) * p.speedKt * KT + (p.airborne ? windX : 0);
  const vz = -Math.cos(p.heading) * p.speedKt * KT + (p.airborne ? windZ : 0);
  p.x += vx * dt; p.z += vz * dt;
  p.distanceM += Math.hypot(vx, vz) * dt;
  p.alt += (p.vsFpm / 196.85) * dt; // fpm -> m/s
  // ground interaction
  const ground = env.groundElev;
  if (!p.airborne) {
    p.alt = ground;
    if (input.brake) p.speedKt = Math.max(0, p.speedKt - 14 * mods.brakes * dt);
    p.speedKt = Math.max(0, p.speedKt - (p.throttle < 0.1 ? 2.2 : 0) * dt);
    if (p.speedKt > stallKt * 1.12 && p.pitch > 0.1) { p.airborne = true; p.onGround = false; }
  } else if (p.alt <= ground + 0.5 && p.vsFpm <= 60) {
    p.alt = ground; p.airborne = false; p.onGround = true;
  }
  // fuel + heat + ash wear
  p.fuelKg = Math.max(0, p.fuelKg - fuelBurnKg(p, airframe, mods, dt));
  p.engineHeat = clamp(p.engineHeat + (p.throttle * 0.55 - 0.3) * dt * 0.05 + (env.ash || 0) * dt * 0.004, 0, 1.15);
  if (env.ash > 0.3 && p.airborne) {
    dmg[0] = clamp(dmg[0] + env.ash * (1 - mods.ashShield) * dt * 0.0016, 0, 1);
    dmg[1] = clamp(dmg[1] + env.ash * (1 - mods.ashShield) * dt * 0.0022, 0, 1);
  }
  return p;
}

// Crosswind component relative to a runway heading.
export function crosswindKt(windKt, windFromDeg, runwayDeg) {
  return Math.abs(Math.sin(rad(windFromDeg - runwayDeg))) * windKt;
}

// Grade a touchdown. Returns {grade, score 0..1000, notes[], damageAdd[6]}
export function gradeLanding({ vsFpm, speedKt, stallKt, centerlineM, headingErrDeg, crossKt, gearDown, rough }) {
  const notes = [];
  let score = 1000;
  const sink = Math.abs(Math.min(0, vsFpm));
  if (sink > 120) { score -= (sink - 120) * 0.55; notes.push(sink > 450 ? 'Slammed it on' : 'Firm arrival'); }
  else notes.push('Feather touchdown');
  const fast = speedKt - stallKt * 1.3;
  if (fast > 8) { score -= fast * 7; notes.push('Hot over the fence'); }
  if (Math.abs(centerlineM) > 6) { score -= Math.abs(centerlineM) * 9; notes.push('Off the centreline'); }
  else notes.push('On the centreline');
  if (Math.abs(headingErrDeg) > 7) { score -= Math.abs(headingErrDeg) * 11; notes.push('Side-loaded the gear'); }
  if (crossKt > 12) { score += Math.min(120, crossKt * 5); notes.push('Crosswind handled: +' + Math.round(Math.min(120, crossKt * 5))); }
  const dmg = [0, 0, 0, 0, 0, 0];
  const hard = clamp((sink - 320) / 700, 0, 1) * (1 - rough * 0.55);
  dmg[5] = hard * 0.55; dmg[4] = hard * 0.18; dmg[2] = dmg[3] = hard * 0.12;
  if (!gearDown) { score -= 420; notes.push('BELLY LANDING — gear was up'); dmg[0] = 0.3; dmg[1] = 0.65; dmg[5] = 0.8; }
  score = clamp(Math.round(score), 0, 1000);
  const grade = score >= 920 ? 'S' : score >= 800 ? 'A' : score >= 640 ? 'B' : score >= 450 ? 'C' : 'D';
  return { grade, score, notes, damageAdd: dmg };
}

export function ringScore(distM, ringRadiusM) {
  if (distM > ringRadiusM) return 0;
  return Math.round(150 + 150 * (1 - distM / ringRadiusM));
}

export function plannedFuelKg(distanceM, airframe, mods, reserveMin = 30) {
  const hours = distanceM / (mods.cruiseKt * KT) / 3600;
  return Math.ceil(mods.burnKgH * hours * 1.15 + mods.burnKgH * (reserveMin / 60));
}

export function damageSummary(damage) {
  const worst = Math.max(...damage);
  return worst < 0.05 ? 'Pristine' : worst < 0.25 ? 'Scuffed' : worst < 0.5 ? 'Bent' : worst < 0.8 ? 'Badly bent' : 'Write-off risk';
}
