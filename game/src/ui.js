// Menu / briefing / debrief / refit / career screens. Buttons register into game.buttons each frame.
import { TITLE, SUBTITLE, COUNTS, AIRFRAMES, REFITS, FEATS, DAMAGE_PARTS, stripById } from './config.js';
import { panel, text, rr, drawPlane } from './render.js';
import { clamp } from './physics.js';

export function button(ctx, game, id, x, y, w, h, label, opts = {}) {
  const hover = game.mouse.x >= x && game.mouse.x <= x + w && game.mouse.y >= y && game.mouse.y <= y + h;
  ctx.fillStyle = opts.disabled ? 'rgba(70,80,86,0.85)' : hover ? '#ffb703' : opts.primary ? '#ef476f' : 'rgba(13,52,68,0.92)';
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.8)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 21, hover && !opts.disabled ? '#263238' : '#fff7e6', 'center', 900);
  if (!opts.disabled) game.buttons.push({ id, x, y, w, h });
}

function wrap(ctx, s, x, y, maxW, size, color, lh = size * 1.32) {
  ctx.font = `700 ${size}px "Trebuchet MS", Verdana, sans-serif`;
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { text(ctx, line.trim(), x, yy, size, color); line = ''; yy += lh; }
    line += w + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), x, yy, size, color);
  return yy + lh;
}

export function drawTitle(ctx, W, H, game, t) {
  ctx.fillStyle = 'rgba(4,24,34,0.34)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 36, 34, 560, 652, 'rgba(6,30,42,0.9)');
  text(ctx, '✈ ' + TITLE, 66, 92, 64, '#ffd166', 'left', 900);
  wrap(ctx, SUBTITLE + ' — mail, medicine and one goat, flown through the wet season.', 68, 140, 500, 21, '#cfe8ef');
  const chips = [
    COUNTS.sorties + ' SORTIES', COUNTS.strips + ' ISLAND STRIPS', COUNTS.airframes + ' AIRFRAMES',
    COUNTS.refits + ' REFITS', COUNTS.feats + ' FEATS', COUNTS.fronts + ' STORM FRONTS',
  ];
  chips.forEach((c, i) => {
    const x = 66 + (i % 3) * 172, y = 208 + Math.floor(i / 3) * 48;
    ctx.fillStyle = i % 2 ? '#0e5a6d' : '#8a4b12'; rr(ctx, x, y, 162, 38, 19); ctx.fill();
    text(ctx, c, x + 81, y + 20, 15, '#fff7e6', 'center', 900);
  });
  const c = game.career;
  text(ctx, c.seasonDone ? 'Season complete — fly Endless or replay sorties' :
    `Sortie ${Math.min(c.sortieIndex + 1, 12)} of 12 · $${c.money} · ${c.deliveries} deliveries · ${c.feats.length}/24 feats`,
    68, 318, 19, '#a7f3d0', 'left', 800);
  button(ctx, game, 'fly', 66, 344, 500, 58, c.seasonDone ? '▶  REPLAY SORTIE 12' : `▶  FLY SORTIE ${Math.min(c.sortieIndex + 1, 12)}`, { primary: true, size: 25 });
  button(ctx, game, 'endless', 66, 414, 500, 52, '🌧  ENDLESS MONSOON', { size: 22 });
  button(ctx, game, 'career', 66, 476, 242, 50, '📒 CAREER LOG', { size: 19 });
  button(ctx, game, 'help', 324, 476, 242, 50, '🎛 HOW TO FLY', { size: 19 });
  button(ctx, game, 'refit', 66, 536, 500, 50, `🔧 REFITS  (${c.ownedRefits.length}/18 owned · $${c.money})`, { size: 19 });
  text(ctx, 'WASD steer · Shift/Ctrl throttle · F flaps · G gear · C camera', 68, 622, 16, '#9fd8e8', 'left', 700);
  text(ctx, 'Mouse: drag to steer, click menus. Progress saves locally.', 68, 648, 16, '#9fd8e8', 'left', 700);
  // airframe cards bottom-right
  AIRFRAMES.forEach((a, i) => {
    const x = W - 628 + i * 208, y = H - 196;
    const sel = game.career.airframeId === a.id;
    panel(ctx, x, y, 196, 172, sel ? 'rgba(90,52,8,0.94)' : 'rgba(6,30,42,0.88)');
    drawPlane(ctx, x + 98, y + 52, 0.52, { roll: -0.18, throttle: 0.7, gear: true, damage: [0, 0, 0, 0, 0, 0] }, a, t, false);
    text(ctx, a.name, x + 98, y + 104, 20, sel ? '#ffd166' : '#ffffff', 'center', 900);
    text(ctx, a.role, x + 98, y + 126, 14, '#cfe8ef', 'center', 700);
    text(ctx, a.cruiseKt + ' kt · stall ' + a.stallKt + ' · ' + a.cargoKg + ' kg', x + 98, y + 148, 14, '#a7f3d0', 'center', 800);
    game.buttons.push({ id: 'airframe:' + a.id, x, y, w: 196, h: 172 });
  });
  text(ctx, 'CHOOSE YOUR AIRFRAME', W - 316, H - 216, 16, '#ffd166', 'center', 900);
}

export function drawBriefing(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(4,24,34,0.45)'; ctx.fillRect(0, 0, W, H);
  const s = game.sortie, from = stripById(s.from), to = stripById(s.to), div = stripById(s.divert);
  panel(ctx, 120, 40, W - 240, H - 80, 'rgba(6,30,42,0.94)');
  text(ctx, game.endless ? 'ENDLESS MONSOON — DELIVERY ' + (game.endlessCount + 1) : 'SORTIE ' + (game.career.sortieIndex + 1) + ' BRIEFING', 160, 84, 34, '#ffd166', 'left', 900);
  text(ctx, from.name + '  ⟶  ' + to.name, 160, 130, 40, '#ffffff', 'left', 900);
  text(ctx, from.kind + ' strip  ·  ' + to.kind + ' strip  ·  divert: ' + div.name, 160, 168, 19, '#9fd8e8', 'left', 700);
  let y = wrap(ctx, '📦 ' + s.cargo + '  —  for ' + s.person + '. ' + s.story, 160, 208, W - 330, 22, '#fff7e6');
  y = wrap(ctx, game.weather
    ? '🌧 ' + game.weather.name + ': ' + game.weather.blurb + ' Wind ' + game.weather.windKt + ' kt from ' + game.weather.windFromDeg + '°, crosswind at ' + to.name + ' ≈ ' + Math.round(game.crossKt) + ' kt.'
    : '☀ Fair trade-wind day. Crosswind at ' + to.name + ' ≈ ' + Math.round(game.crossKt) + ' kt. Enjoy it; the monsoon is patient.',
    160, y + 8, W - 330, 20, game.weather ? '#ffb703' : '#a7f3d0');
  text(ctx, 'Thread ' + s.rings + ' gold rings, then land on the centreline. Pay $' + s.pay + ' + ring & landing bonuses.', 160, y + 14, 20, '#cfe8ef', 'left', 800);
  // fuel planner
  const fy = y + 58;
  panel(ctx, 160, fy, W - 320, 132, 'rgba(10,44,58,0.95)');
  text(ctx, '⛽ FUEL PLANNER', 184, fy + 28, 21, '#ffd166', 'left', 900);
  text(ctx, 'Route ' + (game.routeM / 1000).toFixed(1) + ' km · planned ' + game.plannedKg + ' kg (incl. 30-min reserve) · tank ' + game.mods.fuelCapKg + ' kg',
    184, fy + 58, 18, '#cfe8ef', 'left', 700);
  ctx.fillStyle = '#26343c'; rr(ctx, 184, fy + 76, W - 560, 22, 11); ctx.fill();
  ctx.fillStyle = game.fuelChoiceKg < game.plannedKg * 0.8 ? '#ff9933' : '#2ec4b6';
  rr(ctx, 184, fy + 76, (W - 560) * clamp(game.fuelChoiceKg / game.mods.fuelCapKg, 0, 1), 22, 11); ctx.fill();
  text(ctx, game.fuelChoiceKg + ' kg', 200 + (W - 560), fy + 88, 24, '#ffffff', 'left', 900);
  button(ctx, game, 'fuel-', W - 330, fy + 70, 64, 44, '− 20', { size: 19 });
  button(ctx, game, 'fuel+', W - 254, fy + 70, 64, 44, '+ 20', { size: 19 });
  text(ctx, game.fuelChoiceKg < game.plannedKg * 0.8 ? '⚠ Under-planned: a divert will hurt.' : 'Extra fuel is weight; light is nimble, empty is a glider.',
    184, fy + 118, 15, '#9fd8e8', 'left', 700);
  const a = game.airframe;
  text(ctx, '✈ ' + a.name + ' — ' + a.blurb, 160, fy + 162, 19, '#fff7e6', 'left', 800);
  button(ctx, game, 'launch', 160, H - 128, 420, 60, '🛫  START ENGINE — TAKE OFF', { primary: true, size: 23 });
  button(ctx, game, 'back', 604, H - 128, 200, 60, '← BACK', { size: 20 });
  text(ctx, 'Full throttle (Shift), rotate at ' + Math.round(game.mods.stallKt * 1.15) + ' kt with W. Gear up (G) once climbing.', 160, H - 46, 16, '#9fd8e8', 'left', 700);
}

export function drawDebrief(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(4,24,34,0.5)'; ctx.fillRect(0, 0, W, H);
  const d = game.debrief;
  panel(ctx, 90, 36, W - 180, H - 72, 'rgba(6,30,42,0.95)');
  text(ctx, d.title, 130, 82, 36, '#ffd166', 'left', 900);
  // grade stamp
  ctx.save(); ctx.translate(W - 230, 150); ctx.rotate(-0.14);
  ctx.strokeStyle = d.grade === 'S' || d.grade === 'A' ? '#50ffaa' : d.grade === 'B' ? '#ffd166' : '#ff9933';
  ctx.lineWidth = 6; rr(ctx, -78, -78, 156, 156, 20); ctx.stroke();
  text(ctx, d.grade, 0, -14, 96, ctx.strokeStyle, 'center', 900);
  text(ctx, 'LANDING', 0, 52, 19, ctx.strokeStyle, 'center', 900);
  ctx.restore();
  let y = 128;
  for (const line of d.lines) { text(ctx, line, 130, y, 21, '#fff7e6', 'left', 800); y += 34; }
  // damage bars
  text(ctx, 'AIRFRAME CONDITION', 130, y + 12, 18, '#9fd8e8', 'left', 900); y += 40;
  DAMAGE_PARTS.forEach((name, i) => {
    const x = 130 + i * 158;
    text(ctx, name, x, y, 15, '#cfe8ef', 'left', 800);
    ctx.fillStyle = '#26343c'; rr(ctx, x, y + 14, 142, 16, 8); ctx.fill();
    const hp = 1 - game.plane.damage[i];
    ctx.fillStyle = hp > 0.75 ? '#2ec4b6' : hp > 0.45 ? '#ffb703' : '#ff3355';
    rr(ctx, x, y + 14, 142 * clamp(hp, 0, 1), 16, 8); ctx.fill();
    text(ctx, Math.round(hp * 100) + '%', x + 71, y + 23, 14, '#ffffff', 'center', 900);
  });
  y += 62;
  // flight recorder trace
  panel(ctx, 130, y, 620, 128, 'rgba(10,44,58,0.95)');
  text(ctx, '📈 FLIGHT RECORDER — altitude (gold) · speed (teal)', 150, y + 24, 16, '#ffd166', 'left', 900);
  const rec = game.recorder;
  if (rec.length > 2) {
    const maxAlt = Math.max(...rec.map((r) => r.alt), 100);
    const plot = (get, max, color) => {
      ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath();
      rec.forEach((r, i) => {
        const x = 150 + (i / (rec.length - 1)) * 580;
        const yy = y + 112 - clamp(get(r) / max, 0, 1) * 66;
        i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy);
      });
      ctx.stroke();
    };
    plot((r) => r.alt, maxAlt, '#ffd166');
    plot((r) => r.kt, 180, '#2ec4b6');
  }
  // feats + money
  panel(ctx, 772, y, W - 902, 128, 'rgba(10,44,58,0.95)');
  text(ctx, 'EARNED $' + d.earned + '  ·  WALLET $' + game.career.money, 792, y + 28, 20, '#a7f3d0', 'left', 900);
  wrap(ctx, d.feats.length ? '🏅 ' + d.feats.join(' · ') : 'No new feats this sortie. The strait keeps score anyway.', 792, y + 62, W - 942, 17, '#fff7e6');
  button(ctx, game, 'debrief-refit', 130, H - 118, 330, 56, '🔧 REFIT & REPAIR', { size: 20 });
  button(ctx, game, 'debrief-next', 480, H - 118, 380, 56, game.endless ? '▶ NEXT DELIVERY' : '▶ NEXT SORTIE', { primary: true, size: 21 });
  button(ctx, game, 'back', 880, H - 118, 220, 56, 'TITLE', { size: 20 });
}

export function drawRefit(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(4,24,34,0.62)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 44, 30, W - 88, H - 60, 'rgba(6,30,42,0.96)');
  text(ctx, '🔧 TURNAROUND REFITS', 76, 72, 34, '#ffd166', 'left', 900);
  text(ctx, 'Wallet $' + game.career.money + ' · ' + game.career.ownedRefits.length + '/18 fitted · repairs happen here between sorties', W - 76, 72, 19, '#a7f3d0', 'right', 900);
  REFITS.forEach((r, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 76 + col * ((W - 152) / 3), y = 104 + row * 82, w = (W - 152) / 3 - 14;
    const owned = game.career.ownedRefits.includes(r.id);
    const afford = game.career.money >= r.cost;
    panel(ctx, x, y, w, 72, owned ? 'rgba(14,80,60,0.92)' : 'rgba(10,44,58,0.92)');
    text(ctx, (owned ? '✓ ' : '') + r.name, x + 14, y + 22, 18, owned ? '#50ffaa' : '#ffffff', 'left', 900);
    text(ctx, r.blurb, x + 14, y + 48, 14, '#cfe8ef', 'left', 700);
    if (!owned) {
      text(ctx, '$' + r.cost, x + w - 14, y + 22, 18, afford ? '#ffd166' : '#ff9933', 'right', 900);
      if (afford) game.buttons.push({ id: 'buy:' + r.id, x, y, w, h: 72 });
    }
  });
  button(ctx, game, 'repair', 76, H - 96, 360, 52, '🛠 REPAIR AIRFRAME ($90)', { size: 19 });
  button(ctx, game, game.refitReturn === 'debrief' ? 'debrief-back' : 'back', W - 436, H - 96, 360, 52, 'DONE →', { primary: true, size: 20 });
}

export function drawCareer(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(4,24,34,0.62)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 44, 30, W - 88, H - 60, 'rgba(6,30,42,0.96)');
  const c = game.career;
  text(ctx, '📒 SEASON LOG — SELAT POST', 76, 72, 32, '#ffd166', 'left', 900);
  text(ctx, c.deliveries + ' deliveries · score ' + c.totalScore + ' · $' + c.money + ' · endless best ' + c.endlessBest,
    76, 108, 19, '#a7f3d0', 'left', 800);
  if (!c.log.length) text(ctx, 'No flights logged yet. The strait is waiting, pilot.', 76, 160, 20, '#cfe8ef', 'left', 700);
  c.log.slice(0, 9).forEach((e, i) => {
    const y = 148 + i * 40;
    panel(ctx, 76, y - 16, 640, 34, 'rgba(10,44,58,0.9)');
    text(ctx, e.label, 92, y + 1, 16, '#fff7e6', 'left', 800);
    text(ctx, e.grade + ' · ' + e.score, 700, y + 1, 16, '#ffd166', 'right', 900);
  });
  text(ctx, 'FEATS ' + c.feats.length + '/24', 748, 140, 20, '#ffd166', 'left', 900);
  FEATS.forEach((f, i) => {
    const got = c.feats.includes(f.id);
    const x = 748 + (i % 2) * 240, y = 170 + Math.floor(i / 2) * 30;
    text(ctx, (got ? '🏅 ' : '· ') + f.name, x, y, 13.5, got ? '#a7f3d0' : '#6d8a96', 'left', 700);
  });
  button(ctx, game, 'back', 76, H - 96, 260, 52, '← TITLE', { size: 20 });
}

export function drawHelp(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(4,24,34,0.66)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 190, 44, W - 380, H - 88, 'rgba(6,30,42,0.97)');
  text(ctx, '🎛 HOW TO FLY THE STRAIT', 230, 92, 32, '#ffd166', 'left', 900);
  const lines = [
    'W / S or ↑ / ↓ — pitch (climb / descend)      A / D or ← / → — bank & turn',
    'Shift / E — throttle up      Ctrl / Q — throttle down      B or Space — brakes',
    'F — flaps (slower stall, more drag)      G — landing gear      C — cockpit / chase camera',
    'P — pause      M — mute      Mouse drag — steer      Click — menus',
    '',
    'Take off: full throttle, rotate (W) past ' + 'the white arc, gear up when climbing.',
    'Thread the gold rings in order — centre hits pay double. Then land at the marked strip:',
    'slow, flaps down, gear down, crab into the crosswind and kick straight at the flare.',
    'Sink rate, speed, centreline and heading grade your landing S–D. Hard arrivals bend parts;',
    'bent parts change how she flies until the turnaround crew fixes them.',
    'When a storm front blocks the route you get one call: DIVERT to the alternate strip',
    '(safe, smaller pay) or PUSH through (full pay, ash/rain/gusts, maybe a bird strike).',
    'Watch fuel: the planner includes a 30-minute reserve. Gliding a loaded Badak is a story',
    'you tell once. Finish 12 sorties for the season, then Endless Monsoon keeps dealing weather.',
  ];
  lines.forEach((l, i) => text(ctx, l, 230, 140 + i * 34, 19, '#fff7e6', 'left', 700));
  button(ctx, game, 'back', W / 2 - 130, H - 124, 260, 54, 'GOT IT', { primary: true, size: 20 });
}

export function drawDivert(ctx, W, H, game) {
  const s = game.sortie;
  panel(ctx, W / 2 - 430, H * 0.24, 860, 300, 'rgba(40,16,8,0.95)');
  text(ctx, '🌧 STORM FRONT ON THE ROUTE', W / 2, H * 0.24 + 48, 32, '#ffb703', 'center', 900);
  wrap(ctx, (game.weather ? game.weather.name + ' is sitting over ' + stripById(s.to).name + '. ' : '') +
    'Tower: "Selat Post, your call — divert to ' + stripById(s.divert).name + ' or push through?"',
    W / 2 - 390, H * 0.24 + 96, 780, 20, '#fff7e6');
  button(ctx, game, 'divert', W / 2 - 390, H * 0.24 + 196, 370, 64, '↩ DIVERT — SAFE, 60% PAY', { size: 19 });
  button(ctx, game, 'push', W / 2 + 20, H * 0.24 + 196, 370, 64, '⚡ PUSH THROUGH — FULL PAY', { primary: true, size: 19 });
  text(ctx, 'Keys 1 / 2 also answer. Fuel and damage make this call real.', W / 2, H * 0.24 + 282, 15, '#9fd8e8', 'center', 700);
}

export function drawPause(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(4,24,34,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 240, H / 2 - 170, 480, 340, 'rgba(6,30,42,0.96)');
  text(ctx, '⏸ PAUSED', W / 2, H / 2 - 112, 40, '#ffd166', 'center', 900);
  button(ctx, game, 'resume', W / 2 - 180, H / 2 - 64, 360, 54, '▶ RESUME', { primary: true, size: 21 });
  button(ctx, game, 'restart-sortie', W / 2 - 180, H / 2 + 4, 360, 54, '↺ RESTART SORTIE', { size: 20 });
  button(ctx, game, 'quit-title', W / 2 - 180, H / 2 + 72, 360, 54, 'TITLE (progress saved)', { size: 20 });
}
