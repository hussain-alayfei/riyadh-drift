// Who drives in the traffic of Riyadh: a plain table of driver types, their numbers and their short lines. No three.js, no DOM; js/traffic.js reads it.
//
// What is behind it (looked up 24 December 2026)
//   published  Survey of 316 drivers with a Saudi licence (Al-Wathinani and others, Sustainability 2021, 13, 7338): driving very close to or flashing at the car
//              ahead and passing a slow car on the right are among the common habits (index 0.50 and 0.44 of 1; an index, not a share of drivers).
//              Sudden lane changes were the first cause of crashes in the Riyadh region in 2023 (traffic department, in Saudi Gazette, article 649058).
//              Slow cars have to keep right (traffic department, in Sabq, article C9_QhSS). Heavy trucks are kept off King Fahd Road most of the day (Okaz, Sabq).
//              City average on the big roads 48 km/h in 2025, worst at 17:00 (TomTom). KAFD is a known jam: a 20 km road scheme around it (Saudi Gazette, 657746).
//   hint       research/gemini_saudi_driving.md: order of the impatient one's moves, left indicator while already in the left lane, taxis and delivery cars that stop with hazards.
//   guess      every share and every number below: chosen so that it looks right and stays safe. Nobody has counted driver types on this road.
//
// speed   times the limit, slowest to fastest of this type            gap     seconds to the car ahead             stand  metres to it when standing
// pull    how hard they press the pedal, m/s2                          react   seconds until they start again       turn   seconds for one lane change
// lane    -1 loves the left lane .. 1 loves the right one, 0 any       eager   how much better the other lane has to be before they go (small = weaves)
// signal  how many of them use the indicator for a lane change, 0..1   horn    seconds behind a sleeper at a green light before the horn, 0 = never
// yields  seconds of flashing from behind until they make room         stops   seconds between two stops at the side with hazard lights
// share   goal in % of all cars; cars = of 100 cars of that kind (js/traffic.js names the kinds), so many have this driver
export const DRIVERS = {
  normal: { ar: 'سوّاق عادي', share: 38, cars: { sedan: 44, suv: 42, pickup: 30, sport: 40, van: 40 }, speed: [0.8, 1.3], gap: [1.45, 0.7], stand: [2.6, 1.5], pull: [1.5, 2.8], react: [0.75, 0.15], turn: [3.9, 2.4], lane: 0, eager: 0.45, signal: 0.6, horn: 1.4, yields: [2, 7] },
  impatient: { ar: 'المستعجل', share: 7, cars: { sedan: 18 }, speed: [1.24, 1.42], gap: [0.8, 0.6], stand: [2, 1.5], pull: [2.6, 3.2], react: [0.25, 0.08], turn: [2.3, 1.9], lane: -0.9, eager: 0.25, signal: 0.05, horn: 0.5, yields: [2, 4] },
  taxi: { ar: 'تاكسي', share: 8, cars: { taxi: 100 }, speed: [0.88, 1.1], gap: [1.1, 0.75], stand: [2.2, 1.6], pull: [1.8, 2.5], react: [0.5, 0.2], turn: [3.4, 2.5], lane: 0.5, eager: 0.4, signal: 0.35, horn: 0.9, yields: [2, 6], stops: [60, 150] },
  delivery: { ar: 'مندوب التوصيل', share: 7, cars: { sedan: 16, pickup: 10, van: 60 }, speed: [0.95, 1.22], gap: [0.95, 0.65], stand: [2, 1.5], pull: [2, 2.8], react: [0.4, 0.15], turn: [2.9, 2.2], lane: 0.35, eager: 0.25, signal: 0.3, horn: 0.9, yields: [2, 5], stops: [45, 110] },
  tanker: { ar: 'وايت الموية', share: 5, cars: { truck: 100 }, speed: [0.72, 0.9], gap: [1.7, 1.3], stand: [3, 2.4], pull: [0.95, 1.15], react: [1, 0.6], turn: [4.5, 4], lane: 1, eager: 1, signal: 0.8, horn: 0, yields: [5, 9] },
  bus: { ar: 'سوّاق الباص', share: 4, cars: { bus: 100 }, speed: [0.8, 0.95], gap: [1.6, 1.25], stand: [2.9, 2.3], pull: [1, 1.15], react: [0.8, 0.5], turn: [4.5, 4], lane: 1, eager: 1, signal: 1, horn: 0, yields: [5, 9] },
  family: { ar: 'سيارة العائلة', share: 13, cars: { suv: 40, van: 0 }, speed: [0.85, 1.08], gap: [1.6, 1.1], stand: [2.8, 2.1], pull: [1.4, 2], react: [0.8, 0.4], turn: [4.2, 3.4], lane: 0.15, eager: 0.7, signal: 0.85, horn: 2, yields: [1.5, 4] },
  shas: { ar: 'راعي الشاص المحمّل', share: 4, cars: { pickup: 45 }, speed: [0.72, 0.92], gap: [1.6, 1.1], stand: [2.8, 2.1], pull: [1.2, 1.6], react: [0.8, 0.4], turn: [4.2, 3.4], lane: 0.8, eager: 0.8, signal: 0.5, horn: 1.8, yields: [2, 6] },
  calm: { ar: 'الرايق في اليسار', share: 6, cars: { sedan: 8, suv: 8, pickup: 9 }, speed: [0.66, 0.82], gap: [2, 1.5], stand: [3.2, 2.4], pull: [1.1, 1.5], react: [1.9, 1], turn: [4.5, 3.8], lane: -0.8, eager: 1.6, signal: 0.3, horn: 0, yields: [14, 40] },
  lost: { ar: 'اللي بيفوته المخرج', share: 5, cars: { sedan: 8, suv: 7, van: 0 }, speed: [0.85, 1.1], gap: [1.3, 0.95], stand: [2.6, 1.9], pull: [1.6, 2.2], react: [0.8, 0.4], turn: [2.8, 2.2], lane: -0.45, eager: 0.6, signal: 0.4, horn: 1.6, yields: [2, 6] },
  racer: { ar: 'المتسابق', share: 5, cars: { sport: 60, sedan: 6, suv: 3, pickup: 6 }, speed: [1.35, 1.62], gap: [0.8, 0.6], stand: [1.9, 1.5], pull: [3, 3.8], react: [0.15, 0.05], turn: [2.1, 1.7], lane: 0, eager: 0.12, signal: 0.03, horn: 0.8, yields: [1, 3] },
}

// The impatient one, the star. He comes from behind in the left lane, sits close, flashes in bursts, waits, sounds the horn once, goes past on the right and cuts back in.
export const PRESS = {
  car: 'family',       // the white family saloon of js/cars.js; until it is there: 'sedan', then any saloon
  see: 75,             // metres: from here on he takes the car ahead for his business (first flash)
  close: 8,            // nearer than this he counts as sitting behind it. The distance itself: 3 m in town to 6 m at 100 km/h, more above that (js/traffic.js, press)
  burst: [3, 5],       // flashes in one burst when he is close, two when he is still far
  on: 0.12, off: 0.12, // seconds
  rest: [1.5, 2.8],    // seconds between two bursts
  wait: [4.5, 8.5],    // seconds close behind before he looks for a way past on the right
  horn: [3, 6],        // seconds close behind before the one horn
  gives: [20, 30],     // seconds until he gives up and keeps a normal distance
  most: 45,            // seconds for the whole business, the way up to the bumper included
  again: [25, 45],     // then he leaves everybody alone for so long
  thanks: 2.1,         // seconds of hazard lights after somebody made room (three blinks)
  near: 2,             // so many of them are busy within 150 m of the player at most, and only one with the player
  first: [8, 16],      // seconds the player drives in the left lane before the first one comes
  next: [18, 40],      // pause after one has gone, before the next sets out; with his way to the player about one visit in 1 to 1.5 minutes
}

// Short lines above the car, white dialect, friendly, no insults. entry.say is the key; pick any of the lines.
export const LINES = {
  flash: ['وسّع يا الغالي!', 'يمينك الله يحفظك', 'مستعجل يا طيّب، يمينك!', 'الخط اليسار للتجاوز يا الحبيب', 'أنوار بس، ما هو تصوير', 'الدوام بدأ وأنا هنا!'],
  horn: ['يا الله يا الله، تحرّك!', 'يا حبيبي وسّع لنا', 'توكّل على الله وامش!'],
  pass: ['خلاص، أنا أتصرف', 'من اليمين وما عليك أمر', 'أشوفك عند الإشارة!'],
  thanks: ['تسلم يا الغالي!', 'ما قصّرت!', 'الله يعطيك العافية!', 'كفو!'],
  gives: ['خلاص، خذ راحتك', 'طيب، ما وراي شي', 'صرنا جيران من كثر ما أنا وراك'],
  yields: ['تفضّل يا طيّب', 'طيب طيب، الطريق لك', 'لا تكبّس، هذاني يمين'],
  exit: ['المخرج! المخرج!', 'لحظة، هذا مخرجي!', 'الخريطة توها تتكلم!'],
  made: ['الحمد لله، لحقته', 'على آخر لحظة!'],
  missed: ['راح المخرج، نلفّ من قدّام', 'خيرة، المخرج اللي بعده'],
  stop: ['دقيقة وأجيك، الطلب وصل', 'ثواني بس!', 'أنا تحت، انزل استلم'],
  green: ['خضراء يا الحبيب!', 'الإشارة فتحت!', 'صحّ النوم!'],
  siren: ['وسّعوا للدورية', 'يمين يمين، وراكم دورية'],
}
