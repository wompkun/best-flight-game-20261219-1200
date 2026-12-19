// SELAT POST — game flow: title → briefing/fuel planner → takeoff → rings →
// divert-or-push → graded landing → debrief → refit → next sortie (or Endless Monsoon).
import { AIRFRAMES, SORTIES, FRONTS, REFITS, stripById } from './config.js';
import { makePlane, stepPlane, effectiveMods, gradeLanding, ringScore, plannedFuelKg, crosswindKt, clamp, deg, rad, wrapAngle } from './physics.js';
import { terrainHeight, routeRings, runwayFrame, hash2 } from './world.js';
import { loadCareer, saveCareer, awardFeat, currentSortie, recordFlight } from './state.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { drawScene } from './render.js';
import { drawTitle, drawBriefing, drawDebrief, drawRefit, drawCareer, drawHelp, drawDivert, drawPause } from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 1280, H = 720;
canvas.width = W; canvas.height = H;
const input = new Input(canvas);
const sound = new Sound();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const game = {
  screen: 'title', paused: false, divertPrompt: false, camera: 'chase', showHud: false,
  career: loadCareer(), buttons: [], mouse: input.mouse, toasts: [], toastQueue: [],
  plane: null, airframe: null, mods: null, sortie: SORTIES[0], rings: [], nextRing: 0,
  dest: stripById('sawah'), weather: null, wind: { kt: 8, fromDeg: 240 }, crossKt: 0,
  objective: '', score: 0, recorder: [], debrief: null, endless: false, endlessCount: 0,
  fuelChoiceKg: 200, plannedKg: 150, routeM: 8000, groundBelow: 0, refitReturn: 'title',
  flightTime: 0, payFactor: 1, pushed: false, diverted: false, eventDone: false,
  touchdown: null, ringArmed: false, stallSeen: false, birdHit: false, recTimer: 0, seedTick: 0,
};
game.airframe = AIRFRAMES.find((a) => a.id === game.career.airframeId) || AIRFRAMES[0];
game.mods = effectiveMods(game.airframe, game.career.ownedRefits.map((id) => REFITS.find((r) => r.id === id)?.tag));

function toast(s) { game.toastQueue.push({ s, until: performance.now() / 1000 + 4.2 }); }
function setAirframe(id) {
  game.career.airframeId = id;
  game.airframe = AIRFRAMES.find((a) => a.id === id);
  game.mods = effectiveMods(game.airframe, game.career.ownedRefits.map((rid) => REFITS.find((r) => r.id === rid)?.tag));
  saveCareer(game.career);
}

function titleScene() {
  game.sortie = SORTIES[1];
  game.rings = routeRings(game.sortie);
  game.nextRing = 1; game.rings[0].hit = true;
  game.dest = stripById('bara');
  game.weather = null; game.wind = { kt: 9, fromDeg: 245 };
  game.plane = makePlane(stripById('sawah'), game.airframe);
  Object.assign(game.plane, {
    x: 7200, z: -5200, alt: 800, heading: rad(52), speedKt: 112, throttle: 0.78,
    airborne: true, onGround: false, gear: false, roll: -0.22, pitch: 0.05, fuelKg: 240,
  });
  game.groundBelow = terrainHeight(game.plane.x, game.plane.z);
  game.camera = 'chase'; game.showHud = false; game.score = 0;
}

function prepareSortie(sortie) {
  game.sortie = sortie;
  const from = stripById(sortie.from), to = stripById(sortie.to);
  game.dest = to;
  game.weather = sortie.weather >= 0 ? FRONTS[sortie.weather] : null;
  game.wind = game.weather
    ? { kt: game.weather.windKt, fromDeg: game.weather.windFromDeg }
    : { kt: 7 + sortie.crossKt * 0.4, fromDeg: (to.headingDeg + 80) % 360 };
  game.crossKt = crosswindKt(game.wind.kt, game.wind.fromDeg, to.headingDeg);
  game.routeM = Math.hypot(to.x - from.x, to.z - from.z);
  game.plannedKg = plannedFuelKg(game.routeM, game.airframe, game.mods);
  game.fuelChoiceKg = clamp(Math.max(game.plannedKg, 90), 40, game.mods.fuelCapKg);
  game.rings = routeRings(sortie);
  game.nextRing = 0; game.score = 0; game.recorder = [];
  game.flightTime = 0; game.payFactor = 1; game.pushed = false; game.diverted = false;
  game.eventDone = !game.weather; game.touchdown = null; game.stallSeen = false; game.birdHit = false;
  game.plane = makePlane(from, game.airframe);
  game.plane.damage = [...game.career.damage];
  game.objective = 'Take off from ' + from.name + ' → thread ' + sortie.rings + ' rings → land ' + to.name;
  game.screen = 'briefing'; game.showHud = false; game.camera = 'chase';
}

function launch() {
  game.plane.fuelKg = game.fuelChoiceKg;
  game.screen = 'flight'; game.showHud = true; game.paused = false;
  input.mouse.steer = true;
  if (!game.career.flownAirframes.includes(game.airframe.id)) game.career.flownAirframes.push(game.airframe.id);
  toast('Cleared for takeoff, Selat Post. Wind ' + Math.round(game.wind.kt) + ' kt.');
  sound.ensure();
}

function endlessSortie(fromId) {
  const n = game.endlessCount;
  const ids = ['kuala', 'sawah', 'bara', 'karang', 'hujan', 'tanjung', 'klinik', 'garam', 'ujung'];
  const pick = (salt) => ids[Math.floor(hash2(n * 31 + salt, 99) * ids.length)];
  let to = pick(1); if (to === fromId) to = pick(2);
  let div = pick(3); if (div === to || div === fromId) div = 'kuala' === to ? 'sawah' : 'kuala';
  const cargo = [
    ['Medevac: fever patient', 'Suster Ani', 'The barge lights are on for you.'],
    ['Exam papers, sealed', 'Bu Ratna', 'No peeking; the whole island watches.'],
    ['Fishing-fleet payroll', 'Pak Salim', 'Crew gets paid when you land, not before.'],
    ['Volcano gas samples', 'Dr. Bimo', 'They hiss a little. That is normal. Probably.'],
    ['Wedding flowers & kerosene', 'Nia', 'Romance and fuel, same crate, careful.'],
  ][Math.floor(hash2(n, 7) * 5)];
  return {
    from: fromId, to, divert: div, cargo: cargo[0], person: cargo[1], story: cargo[2],
    weather: hash2(n, 11) > 0.35 ? Math.floor(hash2(n, 13) * 3) : -1,
    rings: 5 + Math.floor(hash2(n, 17) * 4), pay: 300 + Math.floor(hash2(n, 19) * 400),
    crossKt: 8 + Math.floor(hash2(n, 23) * 18),
  };
}

function finishFlight(landing, atStrip, crashed) {
  const s = game.sortie;
  const ringsHit = game.rings.filter((r) => r.hit).length;
  const ringPay = ringsHit * 25;
  let earned = Math.round((s.pay * game.payFactor + ringPay + landing.score * 0.35) * (crashed ? 0.15 : 1));
  if (game.career.ownedRefits.includes('medevac') && /medevac/i.test(s.cargo)) earned = Math.round(earned * 1.25);
  const totalScore = game.score + landing.score + ringsHit * 100;
  game.career.money += earned;
  game.career.damage = [...game.plane.damage];
  const featsBefore = game.career.feats.length;
  const t = [];
  if (!crashed) {
    awardFeat(game.career, 0, t);
    if (landing.grade === 'S') awardFeat(game.career, 1, t);
    if (ringsHit === game.rings.length && game.rings.length) awardFeat(game.career, 2, t);
    if (game.diverted) awardFeat(game.career, 3, t);
    if (game.pushed) awardFeat(game.career, 4, t);
    if (game.weather && game.weather.id === 'bara') awardFeat(game.career, 5, t);
    if (game.crossKt > 16 && landing.score > 640) awardFeat(game.career, 6, t);
    if (game.plane.fuelKg < 30 && game.fuelChoiceKg >= game.plannedKg * 0.95) awardFeat(game.career, 7, t);
    if (/medevac/i.test(s.cargo) && landing.score > 640) awardFeat(game.career, 8, t);
    if (/goat/i.test(s.cargo)) awardFeat(game.career, 9, t);
    if (game.career.flownAirframes.length >= 3) awardFeat(game.career, 11, t);
    if (Math.max(...game.plane.damage) < 0.05) awardFeat(game.career, 16, t);
    if (game.stallSeen) awardFeat(game.career, 17, t);
    if (game.birdHit) awardFeat(game.career, 18, t);
    if (game.weather && game.weather.rain > 0.9) awardFeat(game.career, 19, t);
    if (atStrip && atStrip.id === 'ujung') awardFeat(game.career, 20, t);
    if (atStrip && atStrip.id === 'sawah') awardFeat(game.career, 21, t);
    if (atStrip && atStrip.id === 'klinik') awardFeat(game.career, 22, t);
  }
  if (game.endless) {
    game.endlessCount += crashed ? 0 : 1;
    game.career.endlessBest = Math.max(game.career.endlessBest, game.endlessCount);
    if (game.endlessCount >= 5) awardFeat(game.career, 14, t);
    if (game.endlessCount >= 10) awardFeat(game.career, 15, t);
  } else if (!crashed && !game.diverted) {
    game.career.sortieIndex = Math.min(12, game.career.sortieIndex + 1);
    if (game.career.sortieIndex >= 6) awardFeat(game.career, 12, t);
    if (game.career.sortieIndex >= 12) { game.career.seasonDone = true; awardFeat(game.career, 13, t); awardFeat(game.career, 23, t); }
  }
  const label = (game.endless ? 'Endless ' : 'Sortie ') + stripById(s.from).name + ' → ' + (atStrip ? atStrip.name : 'the strait') +
    ' · ' + s.cargo.split(':')[0];
  recordFlight(game.career, { label, grade: landing.grade, score: totalScore });
  saveCareer(game.career);
  game.debrief = {
    grade: landing.grade, earned,
    title: crashed ? '💥 DOWN IN THE STRAIT — CREW SAFE' : '🛬 DELIVERED TO ' + (atStrip ? atStrip.name.toUpperCase() : ''),
    lines: [
      '📦 ' + s.cargo + ' — ' + s.person + (crashed ? ' is still waiting.' : ' sends thanks.'),
      '⭕ Rings ' + ringsHit + '/' + game.rings.length + '   ·   Landing ' + landing.score + '/1000 (' + landing.notes.join(' · ') + ')',
      '⛽ Fuel left ' + Math.round(game.plane.fuelKg) + ' kg of ' + game.fuelChoiceKg + ' kg planned' +
        (game.diverted ? '   ·   Diverted (60% pay)' : game.pushed ? '   ·   Pushed through the front' : ''),
      '🏆 Sortie score ' + totalScore + (game.career.feats.length > featsBefore ? '   ·   new feat unlocked!' : ''),
    ],
    feats: t.map((x) => x.replace('FEAT: ', '')),
  };
  game.screen = 'debrief'; game.showHud = false; input.mouse.steer = false;
  sound.cash();
}

function updateFlight(dt, t) {
  const p = game.plane;
  game.flightTime += dt;
  const axes = input.axes(canvas);
  const wasAirborne = p.airborne;
  const prevVs = p.vsFpm;
  game.groundBelow = Math.max(terrainHeight(p.x, p.z), 0);
  stepPlane(p, axes, game.airframe, game.mods, {
    windKt: game.wind.kt, windFromDeg: game.wind.fromDeg,
    gust: game.weather ? game.weather.gust : 0.15,
    ash: game.weather ? game.weather.ash : 0,
    groundElev: game.groundBelow, time: t,
  }, dt);
  if (p.stalled && !game.stallSeen) { game.stallSeen = true; sound.alarm(); }
  // rings
  const ring = game.rings[game.nextRing];
  if (ring && p.airborne) {
    const d3 = Math.hypot(p.x - ring.x, p.z - ring.z, p.alt - ring.alt);
    const dH = Math.hypot(p.x - ring.x, p.z - ring.z);
    if (dH < 520) game.ringArmed = true;
    if (d3 < ring.radius) {
      ring.hit = true;
      const pts = ringScore(d3, ring.radius);
      game.score += pts;
      toast('⭕ Ring ' + (game.nextRing + 1) + ' threaded +' + pts);
      sound.ring();
      game.nextRing++; game.ringArmed = false;
      if (game.nextRing >= game.rings.length) {
        game.objective = 'All rings done — land at ' + game.dest.name + ' (gear G, flaps F)';
        toast('Final approach: ' + game.dest.name);
      } else game.objective = 'Ring ' + (game.nextRing + 1) + '/' + game.rings.length + ' → then land ' + game.dest.name;
    } else if (game.ringArmed && dH > 620) {
      ring.missed = true; game.nextRing++; game.ringArmed = false;
      toast('Ring missed — keep flying, the post must go through.');
      if (game.nextRing >= game.rings.length) game.objective = 'Land at ' + game.dest.name + ' (gear G, flaps F)';
    }
  }
  // divert-or-push event halfway through the rings
  if (!game.eventDone && game.weather && game.nextRing >= Math.ceil(game.rings.length / 2) && p.airborne) {
    game.divertPrompt = true;
  }
  // bird strike: low over the coast, deterministic tick
  game.seedTick += dt;
  if (game.seedTick > 1) {
    game.seedTick = 0;
    if (p.airborne && p.alt - game.groundBelow < 220 && hash2(Math.floor(t), 41) > 0.965 && !game.birdHit) {
      game.birdHit = true;
      const shield = game.career.ownedRefits.includes('armor') ? 0.5 : 1;
      p.damage[2] = clamp(p.damage[2] + 0.22 * shield, 0, 1);
      toast('🦅 BIRD STRIKE — left wing dented!');
      sound.thump(true);
    }
    if (game.weather && game.weather.rain > 0.85 && hash2(Math.floor(t), 43) > 0.9) sound.thunder();
  }
  // recorder
  game.recTimer += dt;
  if (game.recTimer > 0.5) {
    game.recTimer = 0;
    game.recorder.push({ alt: p.alt, kt: p.speedKt });
    if (game.recorder.length > 240) game.recorder.shift();
  }
  // touchdown
  if (wasAirborne && !p.airborne && game.flightTime > 8) {
    const from = stripById(game.sortie.from);
    const farFromStart = Math.hypot(p.x - from.x, p.z - from.z) > 1300;
    if (farFromStart || game.flightTime > 75) {
      const frame = runwayFrame(game.dest, p.x, p.z);
      const onStrip = Math.abs(frame.along) < game.dest.len / 2 + 120 && Math.abs(frame.lateral) < 70;
      const headingErr = Math.abs(deg(wrapAngle(p.heading - rad(game.dest.headingDeg))));
      const landing = gradeLanding({
        vsFpm: prevVs, speedKt: p.speedKt, stallKt: game.mods.stallKt,
        centerlineM: onStrip ? frame.lateral : 90, headingErrDeg: Math.min(headingErr, 180 - headingErr),
        crossKt: game.crossKt, gearDown: p.gear, rough: game.mods.rough,
      });
      if (!onStrip) {
        landing.score = Math.min(landing.score, 320);
        landing.grade = landing.score >= 450 ? 'C' : 'D';
        landing.notes.push(game.groundBelow <= 1 ? 'Ditched in the strait' : 'Off-strip arrival');
        landing.damageAdd[5] += 0.3; landing.damageAdd[2] += 0.15; landing.damageAdd[3] += 0.15;
      }
      landing.damageAdd.forEach((d, i) => { p.damage[i] = clamp(p.damage[i] + d, 0, 1); });
      game.touchdown = { landing, atStrip: onStrip ? game.dest : null, crashed: !onStrip && game.groundBelow <= 1, timer: 0 };
      sound.thump(landing.score < 500);
      toast('Touchdown — grade ' + landing.grade + ' (' + landing.score + '/1000). Brake with B.');
    }
  }
  if (game.touchdown) {
    game.touchdown.timer += dt;
    if (p.speedKt < 9 || game.touchdown.timer > 4) {
      const td = game.touchdown; game.touchdown = null;
      finishFlight(td.landing, td.atStrip, td.crashed);
    }
  }
  if (p.fuelKg <= 0 && p.airborne && Math.floor(t * 2) % 4 === 0) toast('⛽ TANKS DRY — glide for the nearest strip!');
  sound.update(p.throttle, p.speedKt, game.weather ? game.weather.rain : 0, true);
}

function handleButton(id) {
  sound.ensure();
  if (id.startsWith('airframe:')) { setAirframe(id.slice(9)); titleScene(); return; }
  if (id.startsWith('buy:')) {
    const r = REFITS.find((x) => x.id === id.slice(4));
    if (r && game.career.money >= r.cost && !game.career.ownedRefits.includes(r.id)) {
      game.career.money -= r.cost; game.career.ownedRefits.push(r.id);
      setAirframe(game.career.airframeId); saveCareer(game.career); sound.cash();
    }
    return;
  }
  switch (id) {
    case 'fly': game.endless = false; prepareSortie(currentSortie(game.career)); break;
    case 'endless':
      game.endless = true; game.endlessCount = 0;
      prepareSortie(endlessSortie(game.career.sortieIndex >= 12 ? 'kuala' : currentSortie(game.career).from));
      break;
    case 'career': game.screen = 'career'; break;
    case 'help': game.screen = 'help'; break;
    case 'refit': game.refitReturn = 'title'; game.screen = 'refit'; break;
    case 'back': game.screen = 'title'; titleScene(); break;
    case 'fuel-': game.fuelChoiceKg = clamp(game.fuelChoiceKg - 20, 40, game.mods.fuelCapKg); break;
    case 'fuel+': game.fuelChoiceKg = clamp(game.fuelChoiceKg + 20, 40, game.mods.fuelCapKg); break;
    case 'launch': launch(); break;
    case 'divert': {
      game.divertPrompt = false; game.diverted = true; game.eventDone = true; game.payFactor = 0.6;
      game.dest = stripById(game.sortie.divert);
      game.crossKt = crosswindKt(game.wind.kt, game.wind.fromDeg, game.dest.headingDeg);
      game.objective = 'DIVERTED — land at ' + game.dest.name;
      toast('Tower: "Copy divert, ' + game.dest.name + ' is yours."');
      break;
    }
    case 'push':
      game.divertPrompt = false; game.pushed = true; game.eventDone = true; game.score += 200;
      toast('Pushing through the front. +200 nerve bonus.');
      break;
    case 'debrief-refit': game.refitReturn = 'debrief'; game.screen = 'refit'; break;
    case 'debrief-back': game.screen = 'debrief'; break;
    case 'debrief-next':
      if (game.endless) prepareSortie(endlessSortie(game.dest.id));
      else if (game.career.seasonDone) { game.screen = 'title'; titleScene(); }
      else prepareSortie(currentSortie(game.career));
      break;
    case 'repair':
      if (game.career.money >= 90) {
        game.career.money -= 90; game.career.damage = [0, 0, 0, 0, 0, 0];
        if (game.plane) game.plane.damage = [0, 0, 0, 0, 0, 0];
        saveCareer(game.career); sound.cash(); toast('Airframe repaired to pristine.');
      }
      break;
    case 'resume': game.paused = false; break;
    case 'restart-sortie': game.paused = false; prepareSortie(game.sortie); break;
    case 'quit-title': game.paused = false; game.screen = 'title'; titleScene(); break;
  }
}

function handleKeys(keys) {
  for (const k of keys) {
    sound.ensure();
    if (k === 'm') { sound.muted = !sound.muted; if (sound.ctx) sound.ctx.close(), sound.ctx = null; }
    if (game.screen === 'flight') {
      if (k === 'c') game.camera = game.camera === 'chase' ? 'cockpit' : 'chase';
      if (k === 'f') { game.plane.flaps = (game.plane.flaps + 1) % 3; toast('Flaps ' + game.plane.flaps); }
      if (k === 'g' && game.plane.airborne) { game.plane.gear = !game.plane.gear; toast('Gear ' + (game.plane.gear ? 'DOWN' : 'UP')); }
      if (k === 'p' || k === 'escape') game.paused = !game.paused;
      if (game.divertPrompt && k === '1') handleButton('divert');
      if (game.divertPrompt && k === '2') handleButton('push');
    } else if (k === 'escape' || k === 'enter') {
      if (game.screen === 'briefing' && k === 'enter') launch();
      else if (game.screen !== 'title') handleButton('back');
    }
  }
}

// ---- deterministic screenshot states (real game states, frozen clock) ----
function setupShot(n) {
  if (n === 1) { titleScene(); game.screen = 'title'; return 4.2; }
  if (n === 2) {
    game.endless = false;
    prepareSortie(SORTIES[3]); // Karang Putih → Tanjung Layar, squall line
    launch();
    const ring = game.rings[4];
    game.rings.forEach((r, i) => { r.hit = i < 4; }); game.nextRing = 4;
    const prev = game.rings[3];
    const heading = Math.atan2(ring.x - prev.x, -(ring.z - prev.z));
    Object.assign(game.plane, {
      x: ring.x - Math.sin(heading) * 780, z: ring.z + Math.cos(heading) * 780,
      alt: ring.alt + 26, heading, speedKt: 124, throttle: 0.82, airborne: true,
      onGround: false, gear: false, roll: -0.3, pitch: 0.04, fuelKg: 196,
    });
    game.score = 1240; game.objective = 'Ring 5/5 → then land Tanjung Layar';
    game.toastQueue = []; toast('⭕ Ring 4 threaded +268');
    game.groundBelow = terrainHeight(game.plane.x, game.plane.z);
    return 7.7;
  }
  if (n === 3) {
    prepareSortie(SORTIES[2]); // Bara → Karang Putih, crosswind reef strip
    game.weather = FRONTS[0]; game.wind = { kt: 24, fromDeg: 150 };
    game.crossKt = crosswindKt(24, 150, game.dest.headingDeg);
    launch();
    game.rings.forEach((r) => { r.hit = true; }); game.nextRing = game.rings.length;
    const d = game.dest, h = rad(d.headingDeg);
    Object.assign(game.plane, {
      x: d.x - Math.sin(h) * 840 + Math.cos(h) * 26,
      z: d.z + Math.cos(h) * 840 + Math.sin(h) * 26,
      alt: d.elev + 108, heading: h + rad(8), speedKt: 79, throttle: 0.42,
      airborne: true, onGround: false, gear: true, flaps: 2, roll: 0.14, pitch: -0.15, fuelKg: 88,
    });
    game.camera = 'cockpit'; game.score = 1180; game.toastQueue = []; toast('Tower: wind 24 kt across, runway yours.');
    game.objective = 'FINAL — Karang Putih · crosswind ' + Math.round(game.crossKt) + ' kt · crab & flare';
    game.groundBelow = terrainHeight(game.plane.x, game.plane.z);
    return 11.3;
  }
  // 4: debrief / career
  prepareSortie(SORTIES[7]);
  launch();
  game.rings.forEach((r, i) => { r.hit = i < 5; });
  game.plane.damage = [0.12, 0.08, 0.24, 0.1, 0.05, 0.31];
  game.plane.fuelKg = 41;
  game.recorder = Array.from({ length: 90 }, (_, i) => ({
    alt: 140 + Math.sin(i / 90 * Math.PI) * 780 + Math.sin(i / 6) * 40,
    kt: 62 + Math.sin(i / 90 * Math.PI) * 66,
  }));
  game.career.money = 1480; game.career.deliveries = 8; game.career.sortieIndex = 8;
  game.debrief = {
    grade: 'A', earned: 742,
    title: '🛬 DELIVERED TO SAWAH LINTANG',
    lines: [
      '📦 Medevac: mother & newborn — Bidan Sari sends thanks.',
      '⭕ Rings 5/6 · Landing 864/1000 (feather · centreline · crosswind +100)',
      '⛽ Fuel left 41 kg of 210 kg planned   ·   Pushed through the front',
      '🏆 Sortie score 2614   ·   new feat unlocked!',
    ],
    feats: ['Pushed through a front', 'Crosswind crab master'],
  };
  game.screen = 'debrief'; game.showHud = false;
  titleScene(); game.screen = 'debrief';
  game.plane.damage = [0.12, 0.08, 0.24, 0.1, 0.05, 0.31];
  return 3.1;
}

let frozenT = null;
if (shot) frozenT = setupShot(Number(shot));
else titleScene();

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const t = frozenT !== null ? frozenT : now / 1000;
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (frozenT !== null) dt = 0;
  handleKeys(input.takePressed());
  const click = input.takeClick();
  if (click) {
    const b = [...game.buttons].reverse().find((bb) =>
      click.x >= bb.x && click.x <= bb.x + bb.w && click.y >= bb.y && click.y <= bb.y + bb.h);
    if (b) handleButton(b.id);
  }
  game.toasts = game.toastQueue.filter((x) => x.until > now / 1000 || frozenT !== null).map((x) => x.s);
  if (game.screen === 'flight' && !game.paused && !game.divertPrompt && dt > 0) updateFlight(dt, t);
  game.buttons = [];
  drawScene(ctx, W, H, game, t);
  if (game.screen === 'title') drawTitle(ctx, W, H, game, t);
  else if (game.screen === 'briefing') drawBriefing(ctx, W, H, game);
  else if (game.screen === 'debrief') drawDebrief(ctx, W, H, game);
  else if (game.screen === 'refit') drawRefit(ctx, W, H, game);
  else if (game.screen === 'career') drawCareer(ctx, W, H, game);
  else if (game.screen === 'help') drawHelp(ctx, W, H, game);
  if (game.divertPrompt) drawDivert(ctx, W, H, game);
  if (game.paused) drawPause(ctx, W, H, game);
  const status = document.getElementById('status');
  if (status) status.textContent = game.screen + ': ' + game.objective;
}
requestAnimationFrame(frame);
