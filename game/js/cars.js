// Every car of the game: its files, its size, how it drives, how it sounds. Plain data, so it also loads in Node.
// x forward, y up, metres. The origin of a drivable car is its centre of gravity on the ground, so wheels.front = a and wheels.rear = -b.
//   box    [middle, half length, half width] of the body on the ground, for collisions (the middle is not the origin)
//   hood   [x, y] eye point of the bonnet camera; tail [x, y] middle of the tail lamps; plate front and rear, centre of the number plate
//   wheels.track is the full distance between the left and right wheel centres (trackR at the back, if it differs)
//   paints [Arabic name, colour, metal 0..1]; look changes a material of the car (js/car-view.js)
const files = id => ({ glb: `assets/cars/${id}.glb`, low: `assets/cars/${id}_low.glb`, far: `assets/cars/${id}_far.glb` })
const V8 = [[600, 360], [1200, 520], [1800, 630], [3200, 640], [4200, 560], [4800, 480], [5300, 380], [5600, 0]]
const V6T = [[700, 330], [1500, 560], [2000, 650], [3600, 650], [4800, 600], [5600, 510], [6100, 420], [6400, 0]]
const V8S = [[700, 340], [1800, 540], [3000, 660], [4600, 710], [6000, 670], [7000, 590], [7800, 500], [8200, 0]]
const V6 = [[700, 190], [1800, 290], [3400, 350], [4700, 362], [5800, 335], [6600, 290], [7000, 0]]
export const CARS = [
  {
    id: 'shas', ...files('shas'), ar: 'شاص', en: 'Shas pickup', kind: 'pickup',
    dims: [5.23, 1.87, 1.96], wheels: { front: 1.41, rear: -1.77, track: 1.5, r: 0.4 },
    // tuned V8 (about 320 hp; the real one has 205 to 230), empty bed, all-terrain tyres
    box: [-0.33, 2.615, 0.92], hood: [0.72, 1.62], tail: [-2.95, 1.05], plate: [[2.304, 0.628], [-2.956, 0.765]],
    paints: [['أبيض', 0xd8d5cb, 0], ['بيج', 0xb7a27c, 0], ['رمادي', 0x6b7075, 0.5], ['أحمر عنابي', 0x5e0f16, 0.4], ['أزرق', 0x1d3a5f, 0.4], ['أسود', 0x0c0d10, 0.3]],
    look: { rim: { color: 0xb4b7ba, metalness: 0.7, roughness: 0.4 }, caliper: { color: 0x2a2b2d }, chrome: { roughness: 0.2 } },
    sound: { cyl: 8, idle: 650, redline: 5300, deep: 0.95, turbo: 1, diesel: true },
    phys: {
      m: 2300, Iz: 4900, a: 1.41, b: 1.77, h: 0.78, tw: 1.5, R: 0.4, Iw: 7, muF: 0.92, muR: 0.85, peakF: 0.155, peakR: 0.17, peakK: 0.14,
      gears: [3.83, 2.36, 1.52, 1.14, 0.86], final: 4.1, reverse: 3.9, torque: V8, idle: 650, redline: 5300, limit: 47.5, brakeF: 14500, brakeR: 7600, handbrake: 7000, eb: [10, 420],
      maxSteer: 0.64, drag: 1.02, roll: 320, inRate: 3.5, outRate: 5.8, rack: 4.8, slideSteer: 0.18, follow: [0.6, 0.32],
      power: 1.7, powerV: [5.5, 20], trail: 2.2, lift: 1.8, flick: 0.9, tidy: 0.1, ang: 0.38, angT: 0.3, hold: [3.5, 2.6, 4.8], keep: [0.68, 1.25, 40], floor: [4.8, 12.5],
      sus: [1.15, 0.28], lean: [0.0155, 0.0085], lag: 0.75, lat: 0.1, swing: 0.22,
    },
  },
  {
    id: 'landcruiser', ...files('landcruiser'), ar: 'لاندكروزر', en: 'Land Cruiser', kind: 'suv',
    dims: [4.95, 1.98, 1.93], wheels: { front: 1.34, rear: -1.51, track: 1.667, r: 0.4 },
    box: [-0.23, 2.475, 0.96], hood: [0.8, 1.55], tail: [-2.6, 1.05], plate: [[2.259, 0.6], [-2.714, 0.9]],
    paints: [['أبيض لؤلؤي', 0xe9e8e2, 0.1], ['أسود', 0x0b0c0f, 0.3], ['رمادي', 0x55595e, 0.6], ['برونزي', 0x5b4a3a, 0.6], ['فضي', 0xb4b8bb, 0.7]],
    look: { rim: { color: 0x8b9095, metalness: 0.8, roughness: 0.3 }, caliper: { color: 0x33363a }, stripe: { color: 0xb8892f }, white: { color: 0x8c9296 } },
    sound: { cyl: 6, idle: 650, redline: 6000, deep: 0.7, turbo: 0.6 },
    phys: {
      m: 2620, Iz: 5400, a: 1.34, b: 1.51, h: 0.74, tw: 1.667, R: 0.4, Iw: 7.5, muF: 1.02, muR: 0.96, peakF: 0.135, peakR: 0.15, peakK: 0.12,
      gears: [3.9, 2.45, 1.68, 1.27, 1.0, 0.8, 0.65], final: 3.6, reverse: 3.8, torque: V6T, idle: 650, redline: 6000, limit: 58.5, brakeF: 18500, brakeR: 10500, handbrake: 8200, eb: [10, 420],
      maxSteer: 0.64, drag: 0.82, roll: 330, inRate: 3.6, outRate: 6, rack: 5.4, slideSteer: 0.18, follow: [0.6, 0.34],
      power: 1.15, powerV: [6.5, 21], trail: 1.5, lift: 0, flick: 0.7, tidy: 0.14, ang: 0.29, angT: 0.24, hold: [3.9, 3.2, 5.2], keep: [0.7, 1.25, 42], floor: [4.6, 13],
      sus: [1.35, 0.36], lean: [0.0105, 0.006], lag: 0.6, lat: 0.08, swing: 0.1,
    },
  },
  {
    id: 'sport', ...files('sport'), ar: 'رياضية', en: 'Sports car', kind: 'sport',
    dims: [4.46, 1.9, 1.28], wheels: { front: 1.25, rear: -1.35, track: 1.57, r: 0.345 },
    box: [-0.1, 2.23, 0.93], hood: [0.45, 1.12], tail: [-2.3, 0.78], plate: [[2.131, 0.33], [-2.289, 0.62]],
    paints: [['أصفر', 0xe0a800, 0.2], ['أحمر', 0xa3121a, 0.45], ['أزرق كهربائي', 0x0a49c2, 0.5], ['أبيض', 0xe9e8e2, 0.1], ['أسود', 0x0b0c0f, 0.35], ['أخضر', 0x1c5b3a, 0.5]],
    sound: { cyl: 8, idle: 850, redline: 7800, deep: 0.2, turbo: 0 },
    phys: {
      m: 1560, Iz: 2350, a: 1.25, b: 1.35, h: 0.45, tw: 1.6, R: 0.345, Iw: 3.6, muF: 1.3, muR: 1.2, peakF: 0.105, peakR: 0.115, peakK: 0.095,
      gears: [3.9, 2.5, 1.78, 1.36, 1.06, 0.86, 0.7], final: 3.35, reverse: 3.4, torque: V8S, idle: 850, redline: 7800, brakeF: 14500, brakeR: 8000, bite: 1.05, handbrake: 6000,
      maxSteer: 0.8, drag: 0.6, limit: 80, roll: 190, inRate: 5.6, outRate: 9, rack: 9, slideSteer: 0.22, follow: [0.6, 0.36],
      power: 2.6, powerV: [7.5, 40], trail: 2.6, lift: 2, flick: 1, tidy: 0.12, ang: 0.38, angT: 0.34, hold: [6.8, 3.6, 9.5], keep: [0.84, 1.3, 62], floor: [6.5, 16],
      sus: [2.4, 0.42], lean: [0.0045, 0.0028], lag: 0.35, lat: 0.05, swing: 0.08,
    },
  },
  {
    id: 'sedan', ...files('sedan'), ar: 'سيدان عائلية', en: 'Family saloon', kind: 'sedan',
    dims: [4.885, 1.84, 1.445], wheels: { front: 1.27, rear: -1.555, track: 1.59, r: 0.334 },
    box: [-0.22, 2.44, 0.9], hood: [0.6, 1.3], tail: [-2.62, 0.88], plate: [[2.239, 0.455], [-2.662, 0.855]],
    paints: [['أبيض', 0xe9e8e2, 0.1], ['فضي', 0xb4b8bb, 0.7], ['رمادي', 0x4b4f55, 0.6], ['أسود', 0x0b0c0f, 0.35], ['كحلي', 0x14233f, 0.5]],
    look: { rim: { color: 0x9a9fa4, metalness: 0.75, roughness: 0.32 }, caliper: { color: 0x3a3d40 } },
    sound: { cyl: 6, idle: 720, redline: 6600, deep: 0.35, turbo: 0 },
    phys: {
      m: 1580, Iz: 2700, a: 1.27, b: 1.555, h: 0.53, tw: 1.59, R: 0.334, Iw: 3.4, muF: 1.02, muR: 0.95, peakF: 0.125, peakR: 0.14, peakK: 0.11,
      gears: [4.2, 2.6, 1.75, 1.3, 1.0, 0.8], final: 3.2, reverse: 3.6, torque: V6, idle: 720, redline: 6600, limit: 61, brakeF: 11800, brakeR: 6200, handbrake: 5200,
      maxSteer: 0.68, drag: 0.6, roll: 190, inRate: 4.2, outRate: 7, rack: 6.4, slideSteer: 0.2, follow: [0.6, 0.34],
      power: 1.4, powerV: [6.5, 17], trail: 1.8, lift: 1.2, flick: 0.8, tidy: 0.12, ang: 0.31, angT: 0.26, hold: [4.7, 3.1, 6.2], keep: [0.72, 1.25, 42], floor: [4.8, 13.5],
      sus: [1.6, 0.34], lean: [0.0085, 0.005], lag: 0.5, lat: 0.06, swing: 0.12,
    },
  },
  { id: 'coupe', ...files('coupe'), ar: 'كوبيه', en: 'Coupe', kind: 'coupe', dims: [4.8, 1.92, 1.42], wheels: { front: 1.42, rear: -1.38, track: 1.6, r: 0.338 }, box: [0, 2.4, 0.92], hood: [0.55, 1.2], tail: [-2.4, 0.85], plate: [[2.418, 0.335], [-2.432, 0.665]],
    paints: [['أحمر', 0xa3121a, 0.45], ['أبيض لؤلؤي', 0xe9e8e2, 0.1], ['أسود', 0x0c0d10, 0.45], ['أزرق', 0x0d3f8f, 0.45], ['رملي', 0xb58f58, 0.45]], sound: { cyl: 6, idle: 900, redline: 7400, deep: 0.45, turbo: 0 }, phys: {} },
]
// Cars that only drive in the traffic (low and far models, no driving numbers). The street uses [...CARS, ...TRAFFIC], the menu only CARS.
// The origin of these is the middle between the axles. The new Riyadh taxis are green, the older ones white.
const M = (id, ar, en, kind, dims, wheels, box, tail, paints) => ({ id, ar, en, kind, drive: false, low: `assets/cars/${id}_low.glb`, far: `assets/cars/${id}_far.glb`, dims, wheels, box, tail, paints })
const WHITE = ['أبيض', 0xe9e8e2, 0.1], SILVER = ['فضي', 0xb4b8bb, 0.7], GREY = ['رمادي', 0x55595e, 0.6]
export const TRAFFIC = [
  M('taxi', 'تاكسي', 'Taxi', 'taxi', [4.885, 1.84, 1.56], { front: 1.27, rear: -1.555, track: 1.59, r: 0.334 }, [-0.22, 2.44, 0.9], [-2.62, 0.88], [WHITE, ['أخضر الأجرة', 0x12a37c, 0.2]]),
  M('truck', 'دينّا', 'Delivery truck', 'truck', [5.8, 2.13, 2.87], { front: 1.68, rear: -1.68, track: 1.64, r: 0.38 }, [-0.23, 2.9, 1.06], [-3.12, 0.74], [WHITE, ['أزرق', 0x1c4f8c, 0.1], ['أحمر', 0x9c1f1f, 0.1]]),
  M('bus', 'باص', 'City bus', 'bus', [12, 2.55, 3.15], { front: 2.95, rear: -2.95, track: 2.16, r: 0.48 }, [-0.15, 6, 1.27], [-6.1, 1.1], [WHITE]),
  M('suvold', 'جيب قديم', 'Older wagon', 'suv', [4.89, 1.94, 1.9], { front: 1.425, rear: -1.425, track: 1.6, r: 0.385 }, [-0.03, 2.46, 0.95], [-2.42, 0.95], [WHITE, ['ذهبي', 0xa89468, 0.6], SILVER, ['كحلي', 0x14233f, 0.4]]),
  M('saloon', 'سيدان قديمة', 'Older saloon', 'sedan', [4.8, 1.795, 1.45], { front: 1.36, rear: -1.36, track: 1.54, r: 0.315 }, [-0.05, 2.39, 0.88], [-2.4, 0.87], [WHITE, SILVER, GREY, ['بيج', 0xb7a98a, 0.4], ['عنابي', 0x4f1018, 0.4]]),
  M('family', 'سيدان عائلية', 'Family saloon', 'sedan', [4.825, 1.825, 1.47], { front: 1.3875, rear: -1.3875, track: 1.57, r: 0.332 }, [-0.08, 2.41, 0.9], [-2.45, 0.9], [WHITE, SILVER, WHITE, SILVER, GREY]),
]
// Patrol cars: never in the normal traffic, js/police.js drives them. Sources and guesses: tools/build_cars_police.py. Light bar: materials bar_r (left) and bar_b (right).
export const POLICE = [
  { ...M('patrol', 'المرور', 'Traffic police', 'police', [4.96, 1.84, 1.56], { front: 1.27, rear: -1.555, track: 1.59, r: 0.334 }, [-0.18, 2.48, 0.9], [-2.62, 0.88], [['أسود', 0x0c0e13, 0.3]]), street: 0, traffic: 0 },
  { ...M('patrolsuv', 'الشرطة', 'Road security', 'police', [5.06, 1.98, 2.02], { front: 1.34, rear: -1.51, track: 1.667, r: 0.4 }, [-0.16, 2.53, 1.0], [-2.66, 1.05], [WHITE]), street: 0, traffic: 0 },
  { ...M('secret', 'المرور السري', 'Unmarked patrol', 'police', [4.885, 1.84, 1.445], { front: 1.27, rear: -1.555, track: 1.59, r: 0.334 }, [-0.22, 2.44, 0.9], [-2.62, 0.88], [SILVER, GREY, ['أسود', 0x0b0c0f, 0.35]]), street: 0, traffic: 0, unmarked: true }, // red and blue lamps behind the grille (z 0.45) and the rear window
]
