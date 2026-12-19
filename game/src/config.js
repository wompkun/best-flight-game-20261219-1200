// SELAT POST — static catalogue: airframes, island strips, sorties, refits, feats, storm fronts.
// One source of truth for every countable number the title advertises.
export const TITLE = 'SELAT POST';
export const SUBTITLE = 'Monsoon air-post & medevac across a volcanic strait';
export const COUNTS = { sorties: 12, strips: 9, airframes: 3, refits: 18, feats: 24, fronts: 3 };
export const ENTRY_TITLE =
  'SELAT POST — 12 monsoon sorties, 9 volcanic island strips, 3 airframes, 18 refits, 24 feats, 3 storm fronts';

export const AIRFRAMES = [
  {
    id: 'kancil', name: 'Kancil K-2', role: 'Light mail scout', color: '#ffb703', trim: '#7a3b00',
    cruiseKt: 118, stallKt: 44, climbFpm: 1150, turnRate: 0.62, fuelKg: 210, burnKgH: 38,
    cargoKg: 240, rough: 0.55, blurb: 'Nimble between squalls. Sips fuel, hates a rough strip.',
  },
  {
    id: 'badak', name: 'Badak B-7', role: 'Heavy cargo hauler', color: '#2ec4b6', trim: '#063f3a',
    cruiseKt: 104, stallKt: 52, climbFpm: 820, turnRate: 0.44, fuelKg: 420, burnKgH: 64,
    cargoKg: 780, rough: 0.9, blurb: 'Carries the clinic fridge and the rice. Slow to turn, hard to break.',
  },
  {
    id: 'elang', name: 'Elang E-3', role: 'Fast medevac', color: '#ef476f', trim: '#5c0a24',
    cruiseKt: 146, stallKt: 58, climbFpm: 1480, turnRate: 0.72, fuelKg: 300, burnKgH: 82,
    cargoKg: 320, rough: 0.4, blurb: 'Built for the golden hour. Thirsty, twitchy, beloved by nurses.',
  },
];

// x = metres east, z = metres south. headingDeg: runway direction. elev: metres.
export const STRIPS = [
  { id: 'kuala', name: 'Kuala Rasa', x: 0, z: 0, headingDeg: 20, elev: 14, len: 900, kind: 'harbour town', note: 'Home base. Tower is a water tank with a radio.' },
  { id: 'sawah', name: 'Sawah Lintang', x: 5200, z: -4200, headingDeg: 95, elev: 120, len: 760, kind: 'rice terraces', note: 'Terraced strip; buffalo have right of way.' },
  { id: 'bara', name: 'Bara Api', x: 10800, z: -7600, headingDeg: 160, elev: 420, len: 680, kind: 'volcano flank', note: 'Ash drifts across the threshold on bad days.' },
  { id: 'karang', name: 'Karang Putih', x: 15600, z: -3200, headingDeg: 55, elev: 8, len: 820, kind: 'coral atoll', note: 'White sand, crosswind off the reef all season.' },
  { id: 'hujan', name: 'Hujan Lebat', x: 8200, z: 2600, headingDeg: 300, elev: 260, len: 720, kind: 'rainforest ridge', note: 'It rains here the way other places have weather.' },
  { id: 'tanjung', name: 'Tanjung Layar', x: 16400, z: 4200, headingDeg: 130, elev: 36, len: 860, kind: 'sail cape', note: 'Fishing fleet below; gulls above. Mind both.' },
  { id: 'klinik', name: 'Klinik Apung', x: 4200, z: 7800, headingDeg: 75, elev: 6, len: 640, kind: 'floating clinic', note: 'Pontoon strip beside the hospital barge.' },
  { id: 'garam', name: 'Garam Tua', x: 11800, z: 9800, headingDeg: 190, elev: 22, len: 780, kind: 'salt pans', note: 'Glare off the pans can hide the threshold.' },
  { id: 'ujung', name: 'Ujung Selat', x: 19600, z: -900, headingDeg: 85, elev: 58, len: 940, kind: 'strait mouth', note: 'Last light before open ocean. Lighthouse keeper logs you in.' },
];
export const stripById = (id) => STRIPS.find((s) => s.id === id);

export const FRONTS = [
  { id: 'barat', name: 'Barat Squall Line', windKt: 22, windFromDeg: 250, rain: 0.7, ash: 0.1, gust: 0.5, blurb: 'A marching wall of rain from the west.' },
  { id: 'bara', name: 'Bara Ash Veil', windKt: 16, windFromDeg: 320, rain: 0.25, ash: 0.9, gust: 0.35, blurb: 'Volcanic ash aloft; engines and eyes both suffer.' },
  { id: 'timur', name: 'Timur Monsoon Wall', windKt: 34, windFromDeg: 95, rain: 1, ash: 0.2, gust: 0.9, blurb: 'The full monsoon. Divert-or-push calls earn their pay here.' },
];

// cargo: named load + the person waiting on it. weather index into FRONTS, -1 = fair.
export const SORTIES = [
  { from: 'kuala', to: 'sawah', divert: 'hujan', cargo: 'Seed rice & schoolbooks', person: 'Bu Ratna, head teacher', story: 'Term starts Monday; the ferry is aground.', weather: -1, rings: 4, pay: 180, crossKt: 6 },
  { from: 'sawah', to: 'bara', divert: 'karang', cargo: 'Volcano sensor batteries', person: 'Dr. Bimo, observatory', story: 'The mountain cleared its throat at dawn.', weather: 1, rings: 5, pay: 260, crossKt: 10 },
  { from: 'bara', to: 'karang', divert: 'ujung', cargo: 'Medevac: fisherman, crushed hand', person: 'Pak Salim, boat captain', story: 'His crew is waiting on the reef with a lantern.', weather: -1, rings: 5, pay: 320, crossKt: 14 },
  { from: 'karang', to: 'tanjung', divert: 'garam', cargo: 'Copra & copra oil samples', person: 'Nia, co-op buyer', story: 'Price is set at noon; samples must beat the market boat.', weather: 0, rings: 5, pay: 300, crossKt: 12 },
  { from: 'tanjung', to: 'garam', divert: 'klinik', cargo: 'Salt-pan pump impeller', person: 'Pak Wiryo, pan master', story: 'Without it the harvest floods at spring tide.', weather: -1, rings: 4, pay: 240, crossKt: 8 },
  { from: 'garam', to: 'klinik', divert: 'kuala', cargo: 'Blood plasma, cold box', person: 'Suster Ani, clinic barge', story: 'Two patients, one cold box, ninety minutes of ice.', weather: 0, rings: 6, pay: 420, crossKt: 16 },
  { from: 'klinik', to: 'hujan', divert: 'kuala', cargo: 'Malaria test kits', person: 'Mantri Dedi, ridge post', story: 'The ridge path washed out on Tuesday.', weather: 0, rings: 5, pay: 340, crossKt: 15 },
  { from: 'hujan', to: 'sawah', divert: 'bara', cargo: 'Medevac: mother & newborn', person: 'Bidan Sari', story: 'Both stable, both impatient with the rain.', weather: 2, rings: 6, pay: 520, crossKt: 20 },
  { from: 'sawah', to: 'ujung', divert: 'karang', cargo: 'Lighthouse lamp & logbooks', person: 'Pak Haji Umar, keeper', story: 'Forty years of logs; he signs every page.', weather: 1, rings: 7, pay: 480, crossKt: 18 },
  { from: 'ujung', to: 'bara', divert: 'sawah', cargo: 'Geology team & core samples', person: 'Dr. Bimo, observatory', story: 'The cores are warm. Nobody says why.', weather: 1, rings: 7, pay: 560, crossKt: 19 },
  { from: 'bara', to: 'klinik', divert: 'garam', cargo: 'Medevac: ash-burn patient', person: 'Suster Ani, clinic barge', story: 'Ash took the road; the sky is the ambulance now.', weather: 2, rings: 7, pay: 640, crossKt: 24 },
  { from: 'klinik', to: 'kuala', divert: 'hujan', cargo: 'Season mail, wedding dress, one goat', person: 'Whole harbour town', story: 'Home before the festival drums. The goat has opinions.', weather: 2, rings: 8, pay: 800, crossKt: 26 },
];

export const REFITS = [
  { id: 'tundra', name: 'Tundra tyres', cost: 220, blurb: 'Rough-strip damage halved.', tag: 'rough' },
  { id: 'filter', name: 'Ash intake filter', cost: 260, blurb: 'Ash barely touches the engine.', tag: 'ash' },
  { id: 'tank', name: 'Long-range tank', cost: 300, blurb: '+90 kg fuel capacity.', tag: 'tank' },
  { id: 'prop', name: 'Climb prop', cost: 280, blurb: '+18% climb rate.', tag: 'climb' },
  { id: 'winglets', name: 'Winglets', cost: 240, blurb: '−12% fuel burn.', tag: 'economy' },
  { id: 'radar', name: 'Weather radar', cost: 340, blurb: 'Storm fronts drawn on the map.', tag: 'radar' },
  { id: 'skids', name: 'Cargo skids', cost: 180, blurb: 'Hard landings hurt cargo less.', tag: 'cargo' },
  { id: 'deice', name: 'Rain-proof pitot', cost: 160, blurb: 'Airspeed stays true in rain.', tag: 'pitot' },
  { id: 'flaps2', name: 'Double-slotted flaps', cost: 320, blurb: 'Stall speed −6 kt.', tag: 'flaps' },
  { id: 'brakes', name: 'Carbon brakes', cost: 200, blurb: 'Shorter landing roll.', tag: 'brakes' },
  { id: 'lights', name: 'Strip floodlights', cost: 190, blurb: 'Threshold glow in murk.', tag: 'lights' },
  { id: 'seat', name: 'Medevac stretcher', cost: 230, blurb: 'Medevac pay +25%.', tag: 'medevac' },
  { id: 'gps', name: 'Strait GPS', cost: 360, blurb: 'Rings get a guidance needle.', tag: 'gps' },
  { id: 'armor', name: 'Belly armour', cost: 270, blurb: 'Bird strikes do half damage.', tag: 'armor' },
  { id: 'turbo', name: 'Turbo-normaliser', cost: 420, blurb: '+12 kt cruise.', tag: 'speed' },
  { id: 'quiet', name: 'Quiet exhaust', cost: 150, blurb: 'Villages wave instead of ducking. +feats.', tag: 'quiet' },
  { id: 'winch', name: 'Rescue winch', cost: 380, blurb: 'Unlocks winch pickups in Endless.', tag: 'winch' },
  { id: 'paint', name: 'Festival paint', cost: 120, blurb: 'Impossibly visible. Morale +.', tag: 'paint' },
];

export const FEATS = [
  'First post delivered', 'Butter landing (grade S)', 'Threaded every ring', 'Diverted and lived',
  'Pushed through a front', 'Ash veil survivor', 'Crosswind crab master', 'Fuel planner: landed on fumes, planned',
  'Medevac golden hour', 'Goat delivered calm', 'Night strip found', 'Three airframes flown',
  'Season half done', 'Full season flown', 'Endless: 5 deliveries', 'Endless: 10 deliveries',
  'No damage, whole sortie', 'Stall recovered low', 'Bird strike shrugged off', 'Rain gauge full',
  'Lighthouse logged', 'Terrace strip regular', 'Clinic barge regular', 'Selat Post legend',
].map((name, i) => ({ id: 'feat' + i, name }));

export const DAMAGE_PARTS = ['Engine', 'Prop', 'Left wing', 'Right wing', 'Tail', 'Gear'];
export const GRADES = ['S', 'A', 'B', 'C', 'D'];
