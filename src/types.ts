export type LangCode = 'en' | 'ne';
export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';
export type WeatherType = 'clear' | 'cloudy' | 'fog' | 'light_rain' | 'heavy_rain' | 'snow';
export type TransmissionMode = 'auto' | 'manual';
export type SteeringControlType = 'buttons' | 'wheel';
export type CameraMode = 'third' | 'cockpit' | 'bumper' | 'left' | 'right' | 'free';
export type TrafficDensity = 'off' | 'low' | 'medium' | 'high';
export type BridgeType = 'suspension' | 'steel' | 'concrete' | 'single_lane';
export type GameModeId = 'career' | 'free' | 'passenger' | 'offroad' | 'night' | 'dangerous';
export type SurfaceType = 'asphalt' | 'gravel' | 'mud' | 'broken' | 'snow' | 'bridge' | 'water';

export interface BusSpec {
  id: string;
  brand: string;
  nameEn: string;
  nameNe: string;
  descEn: string;
  descNe: string;
  price: number;
  capacity: number;
  massKg: number;
  maxTorque: number;
  maxSpeedKmh: number;
  offroadGrip: number;
  fuelCapacity: number;
  isElectric: boolean;
  roofStyle: 'rack' | 'ac';
  enginePitch: number; // 0.75..1.35 distinct diesel/EV character
  defaultColor: string;
  trimColor: string;
  scale: [number, number, number];
}

export interface RouteSpec {
  id: string;
  nameEn: string;
  nameNe: string;
  descEn: string;
  descNe: string;
  distanceM: number;
  difficulty: 1 | 2 | 3 | 4 | 5;
  unlockCost: number;
  baseReward: number;
  stops: number;
  surfaceMix: SurfaceType[];
  elevationGain: number;
  hairpins: number;
  hasLandslides: boolean;
  hasRiverCrossing: boolean;
  isSnowy?: boolean;
  seed: number;
}

export interface GameSettings {
  lang: LangCode;
  graphics: GraphicsPreset;
  fpsCap: 30 | 60;
  batterySaver: boolean;
  transmission: TransmissionMode;
  steeringType: SteeringControlType;
  steeringSensitivity: number; // 0.5..2.0
  cameraSensitivity: number; // 0.5..2.0
  cameraFov: number; // 50..85
  trafficDensity: TrafficDensity;
  weather: WeatherType;
  timeOfDay: number; // 0..24 hours
  bgmVolume: number;
  sfxVolume: number;
}

export interface BusUpgradeState {
  engineLevel: number; // 1..4
  suspensionLevel: number; // 1..4
  paintColor: string;
  trimColor: string;
}

export interface SaveData {
  schemaVersion: number;
  money: number;
  totalTrips: number;
  totalEarnings: number;
  lastDailyClaimDay: string; // YYYY-MM-DD
  dailyStreak: number;
  ownedBuses: string[];
  selectedBusId: string;
  unlockedRoutes: string[];
  selectedRouteId: string;
  selectedModeId: GameModeId;
  upgrades: Record<string, BusUpgradeState>;
  settings: GameSettings;
}

export interface BusTelemetry {
  speedKmh: number;
  speedLimitKmh: number;
  rpm: number;
  gear: number; // -1 = R, 0 = N, 1..6
  throttle: number;
  brake: number;
  clutch: number;
  steer: number;
  handbrake: boolean;
  doorOpen: boolean;
  headlights: boolean;
  headlightsNeeded: boolean;
  wipersOn: boolean;
  isReversing: boolean;
  indicatorLeft: boolean;
  indicatorRight: boolean;
  fuel: number; // 0..100 %
  engineTemp: number; // 70..130 C
  brakeTemp: number; // 40..140 C
  damage: number; // 0..100 %
  surface: SurfaceType;
  gradeDeg: number;
  onSingleLaneBridge: boolean;
  rolledOver: boolean;
  passengers: number;
  maxPassengers: number;
  satisfaction: number; // 0..100
  routeProgress: number; // 0..1
  distanceTraveledM: number;
  totalDistanceM: number;
  nextStopDistM: number;
  atBusStop: boolean;
  atPetrolPump: boolean;
  stopsCompleted: number;
  totalStops: number;
  tripFareEarned: number;
}

export const BUS_FLEET: BusSpec[] = [
  {
    id: 'local_bus',
    brand: 'Himalaya Motors',
    nameEn: 'Local Passenger Bus',
    nameNe: 'लोकल यात्रु बस',
    descEn: 'Rugged everyday Nepali highway workhorse with rooftop luggage carrier.',
    descNe: 'नेपालको पहाडी राजमार्गका लागि बलियो दैनिक यात्रु बस।',
    price: 0,
    capacity: 28,
    massKg: 9200,
    maxTorque: 640,
    maxSpeedKmh: 82,
    offroadGrip: 1.02,
    fuelCapacity: 180,
    isElectric: false,
    roofStyle: 'rack',
    enginePitch: 1.0,
    defaultColor: '#c92a24',
    trimColor: '#f0b822',
    scale: [1, 1, 1],
  },
  {
    id: 'mini_bus',
    brand: 'Gurkha Transit',
    nameEn: 'Hill Mini Bus',
    nameNe: 'पहाडी मिनी बस',
    descEn: 'Compact agile wheelbase built for razor-narrow hairpin mountain turns.',
    descNe: 'साँघुरा पहाडी घुम्तीका लागि छरितो मिनी बस।',
    price: 4500,
    capacity: 18,
    massKg: 6400,
    maxTorque: 560,
    maxSpeedKmh: 88,
    offroadGrip: 1.16,
    fuelCapacity: 130,
    isElectric: false,
    roofStyle: 'rack',
    enginePitch: 1.22,
    defaultColor: '#1d6fa5',
    trimColor: '#f5d042',
    scale: [0.88, 0.92, 0.78],
  },
  {
    id: 'workhorse_bus',
    brand: 'Sagarmatha Heavy',
    nameEn: 'Sagarmatha 1512 Highway Bus',
    nameNe: 'सगरमाथा १५१२ हाइवे बस',
    descEn: 'Classic Nepali heavy-chassis mountain bus built for steep uphill loads.',
    descNe: 'उकालो पहाडी बाटो र भारी यात्रुका लागि क्लासिक नेपाली हाइवे बस।',
    price: 7200,
    capacity: 32,
    massKg: 10200,
    maxTorque: 760,
    maxSpeedKmh: 86,
    offroadGrip: 1.12,
    fuelCapacity: 210,
    isElectric: false,
    roofStyle: 'rack',
    enginePitch: 0.88,
    defaultColor: '#d97706',
    trimColor: '#fef3c7',
    scale: [1.01, 1.02, 1.03],
  },
  {
    id: 'liner_bus',
    brand: 'Lumbini Motors',
    nameEn: 'Lumbini Mountain Liner',
    nameNe: 'लुम्बिनी माउन्टेन लाइनर',
    descEn: 'Long-wheelbase heavy-duty hill bus with deep-tone diesel torque.',
    descNe: 'लामो चेसिस र शक्तिशाली डिजेल इन्जिन भएको पहाडी लाइनर बस।',
    price: 8600,
    capacity: 34,
    massKg: 10800,
    maxTorque: 810,
    maxSpeedKmh: 90,
    offroadGrip: 1.08,
    fuelCapacity: 230,
    isElectric: false,
    roofStyle: 'rack',
    enginePitch: 0.82,
    defaultColor: '#0f766e',
    trimColor: '#fbbf24',
    scale: [1.02, 1.04, 1.07],
  },
  {
    id: 'deluxe_tourist',
    brand: 'Annapurna Coach',
    nameEn: 'Deluxe Tourist Bus',
    nameNe: 'डिलक्स टुरिस्ट बस',
    descEn: 'High-comfort Kathmandu–Pokhara AC tourist coach with plush suspension.',
    descNe: 'काठमाडौं–पोखरा यात्राका लागि आरामदायी एसी डिलक्स टुरिस्ट बस।',
    price: 9500,
    capacity: 36,
    massKg: 11200,
    maxTorque: 840,
    maxSpeedKmh: 98,
    offroadGrip: 0.96,
    fuelCapacity: 240,
    isElectric: false,
    roofStyle: 'ac',
    enginePitch: 0.94,
    defaultColor: '#1c7c54',
    trimColor: '#f4f1de',
    scale: [1.03, 1.05, 1.1],
  },
  {
    id: 'night_bus',
    brand: 'Annapurna Coach',
    nameEn: 'Himalayan Night Express',
    nameNe: 'रात्रि एक्सप्रेस बस',
    descEn: 'Long-haul sleeper coach with high-beam mountain lamps and huge tank.',
    descNe: 'लामो दूरीको रात्रि यात्राका लागि शक्तिशाली रात्रि बस।',
    price: 14000,
    capacity: 38,
    massKg: 11800,
    maxTorque: 910,
    maxSpeedKmh: 102,
    offroadGrip: 1.0,
    fuelCapacity: 300,
    isElectric: false,
    roofStyle: 'ac',
    enginePitch: 0.86,
    defaultColor: '#1f2d5c',
    trimColor: '#e9a825',
    scale: [1.04, 1.06, 1.12],
  },
  {
    id: 'electric_bus',
    brand: 'Sagarmatha EV',
    nameEn: 'Kathmandu Electric Bus',
    nameNe: 'इलेक्ट्रिक बस',
    descEn: 'Whisper-quiet instant-torque electric climber with regenerative braking.',
    descNe: 'शान्त र तुरुन्तै शक्ति दिने आधुनिक इलेक्ट्रिक बस।',
    price: 18500,
    capacity: 32,
    massKg: 9800,
    maxTorque: 980,
    maxSpeedKmh: 92,
    offroadGrip: 1.05,
    fuelCapacity: 220,
    isElectric: true,
    roofStyle: 'ac',
    enginePitch: 1.1,
    defaultColor: '#1a936f',
    trimColor: '#c6f1e7',
    scale: [1.0, 0.98, 0.96],
  },
  {
    id: 'luxury_coach',
    brand: 'Everest Touring',
    nameEn: 'Everest Luxury Coach',
    nameNe: 'आधुनिक लक्जरी कोच',
    descEn: 'Flagship panoramic mountain coach with premium air suspension & top comfort.',
    descNe: 'उत्कृष्ट एयर सस्पेन्सन र उच्च यात्रु आराम भएको आधुनिक लक्जरी कोच।',
    price: 21500,
    capacity: 42,
    massKg: 12200,
    maxTorque: 1040,
    maxSpeedKmh: 106,
    offroadGrip: 1.02,
    fuelCapacity: 320,
    isElectric: false,
    roofStyle: 'ac',
    enginePitch: 0.78,
    defaultColor: '#e2e8f0',
    trimColor: '#d97706',
    scale: [1.06, 1.08, 1.15],
  },
  {
    id: 'offroad_mountain',
    brand: 'Gurkha Transit',
    nameEn: 'Mustang 4x4 Mountain Bus',
    nameNe: 'अफ-रोड पहाडी बस',
    descEn: 'High-clearance heavy-torque off-road beast for mud, snow, rivers & Mustang cliffs.',
    descNe: 'हिलो, हिउँ, खोला र मुस्ताङको अप्ठ्यारो बाटोका लागि ४x४ बस।',
    price: 24000,
    capacity: 26,
    massKg: 10400,
    maxTorque: 1120,
    maxSpeedKmh: 86,
    offroadGrip: 1.44,
    fuelCapacity: 260,
    isElectric: false,
    roofStyle: 'rack',
    enginePitch: 0.76,
    defaultColor: '#b84a18',
    trimColor: '#222428',
    scale: [1.02, 1.1, 0.94],
  },
];

export const ROUTES: RouteSpec[] = [
  {
    id: 'ktm_pokhara',
    nameEn: 'Kathmandu – Pokhara',
    nameNe: 'काठमाडौं – पोखरा',
    descEn: 'Scenic Prithvi mountain highway with terraced valleys, rivers & bus parks.',
    descNe: 'रमणीय पृथ्वी राजमार्ग, हरियाली पहाड र नदी किनारको यात्रा।',
    distanceM: 1200,
    difficulty: 1,
    unlockCost: 0,
    baseReward: 2200,
    stops: 4,
    surfaceMix: ['asphalt', 'asphalt', 'broken', 'asphalt'],
    elevationGain: 48,
    hairpins: 5,
    hasLandslides: false,
    hasRiverCrossing: false,
    seed: 101,
  },
  {
    id: 'mugling_narayanghat',
    nameEn: 'Mugling – Narayanghat',
    nameNe: 'मुग्लिन – नारायणगढ',
    descEn: 'Cliffside river gorge highway famous for rockfalls, waterfalls & tight bends.',
    descNe: 'त्रिशूली नदी किनारको साँघुरो र पहिरो जोखिमयुक्त राजमार्ग।',
    distanceM: 1350,
    difficulty: 2,
    unlockCost: 0,
    baseReward: 2900,
    stops: 4,
    surfaceMix: ['asphalt', 'broken', 'gravel', 'asphalt'],
    elevationGain: 62,
    hairpins: 7,
    hasLandslides: true,
    hasRiverCrossing: false,
    seed: 204,
  },
  {
    id: 'ktm_chitwan',
    nameEn: 'Kathmandu – Chitwan',
    nameNe: 'काठमाडौं – चितवन',
    descEn: 'Long winding downhill descent from the hills toward lush river valleys.',
    descNe: 'पहाडबाट ओरालो झर्दै हरियाली उपत्यकातर्फको लामो यात्रा।',
    distanceM: 1450,
    difficulty: 2,
    unlockCost: 1500,
    baseReward: 3400,
    stops: 5,
    surfaceMix: ['asphalt', 'asphalt', 'gravel', 'broken'],
    elevationGain: 75,
    hairpins: 8,
    hasLandslides: true,
    hasRiverCrossing: false,
    seed: 309,
  },
  {
    id: 'pokhara_baglung',
    nameEn: 'Pokhara – Baglung',
    nameNe: 'पोखरा – बागलुङ',
    descEn: 'Steep hill climbs, suspension bridges, and dramatic Annapurna views.',
    descNe: 'उकालो पहाडी बाटो, झोलुङ्गे पुल र हिमाली दृश्यहरू।',
    distanceM: 1400,
    difficulty: 3,
    unlockCost: 2500,
    baseReward: 4200,
    stops: 5,
    surfaceMix: ['asphalt', 'broken', 'gravel', 'mud'],
    elevationGain: 92,
    hairpins: 9,
    hasLandslides: true,
    hasRiverCrossing: true,
    seed: 412,
  },
  {
    id: 'besisahar_mountain',
    nameEn: 'Besisahar Mountain Route',
    nameNe: 'बेसीशहर पहाडी मार्ग',
    descEn: 'Narrow cliffside gravel and mud track with river crossings.',
    descNe: 'साँघुरो भिरको बाटो, हिलो र खोला तर्ने साहसिक मार्ग।',
    distanceM: 1500,
    difficulty: 4,
    unlockCost: 4500,
    baseReward: 5600,
    stops: 5,
    surfaceMix: ['gravel', 'mud', 'broken', 'mud'],
    elevationGain: 112,
    hairpins: 10,
    hasLandslides: true,
    hasRiverCrossing: true,
    seed: 518,
  },
  {
    id: 'himalayan_village',
    nameEn: 'Himalayan Village Route',
    nameNe: 'हिमाली गाउँ मार्ग',
    descEn: 'High-altitude stupas, stone trails, steep switchbacks & misty ridges.',
    descNe: 'उच्च हिमाली गुम्बा, ढुङ्गे बाटो र कुहिरोले ढाकिएका डाँडाहरू।',
    distanceM: 1550,
    difficulty: 4,
    unlockCost: 6000,
    baseReward: 6500,
    stops: 5,
    surfaceMix: ['gravel', 'mud', 'broken', 'snow'],
    elevationGain: 126,
    hairpins: 11,
    hasLandslides: true,
    hasRiverCrossing: true,
    seed: 625,
  },
  {
    id: 'mustang_offroad',
    nameEn: 'Mustang Off-Road Route',
    nameNe: 'मुस्ताङ अफ-रोड मार्ग',
    descEn: 'Extreme Himalayan cliffside off-road expedition with deep mud & landslides.',
    descNe: 'मुस्ताङको अत्यन्त कठिन पहाडी अफ-रोड र पहिरोयुक्त बाटो।',
    distanceM: 1650,
    difficulty: 5,
    unlockCost: 9000,
    baseReward: 8800,
    stops: 6,
    surfaceMix: ['mud', 'broken', 'gravel', 'mud'],
    elevationGain: 145,
    hairpins: 12,
    hasLandslides: true,
    hasRiverCrossing: true,
    seed: 731,
  },
  {
    id: 'jomsom_snow_pass',
    nameEn: 'Jomsom – Muktinath Snow Pass',
    nameNe: 'जोमसोम – मुक्तिनाथ हिमाली मार्ग',
    descEn: 'Icy high-altitude Himalayan snow road with freezing winds and slick hairpins.',
    descNe: 'हिउँले ढाकिएको उच्च हिमाली बाटो, चिसो हावा र चिप्लो घुम्तीहरू।',
    distanceM: 1600,
    difficulty: 5,
    unlockCost: 11000,
    baseReward: 10500,
    stops: 6,
    surfaceMix: ['snow', 'gravel', 'snow', 'snow'],
    elevationGain: 158,
    hairpins: 12,
    hasLandslides: true,
    hasRiverCrossing: false,
    isSnowy: true,
    seed: 845,
  },
];

export const PAINT_SWATCHES = [
  { name: 'Himalayan Crimson', hex: '#c92a24' },
  { name: 'Pokhara Blue', hex: '#1d6fa5' },
  { name: 'Everest Emerald', hex: '#1c7c54' },
  { name: 'Mustang Ochre', hex: '#c86a18' },
  { name: 'Night Indigo', hex: '#1f2d5c' },
  { name: 'Saffron Gold', hex: '#d49a1a' },
  { name: 'Glacier White', hex: '#dde2e6' },
];

export const DEFAULT_SETTINGS: GameSettings = {
  lang: 'ne',
  graphics: 'high',
  fpsCap: 60,
  batterySaver: false,
  transmission: 'auto',
  steeringType: 'buttons',
  steeringSensitivity: 1.0,
  cameraSensitivity: 1.0,
  cameraFov: 64,
  trafficDensity: 'medium',
  weather: 'clear',
  timeOfDay: 9.5,
  bgmVolume: 0.45,
  sfxVolume: 0.8,
};

export const DEFAULT_SAVE: SaveData = {
  schemaVersion: 2,
  money: 3500,
  totalTrips: 0,
  totalEarnings: 0,
  lastDailyClaimDay: '',
  dailyStreak: 0,
  ownedBuses: ['local_bus'],
  selectedBusId: 'local_bus',
  unlockedRoutes: ['ktm_pokhara', 'mugling_narayanghat'],
  selectedRouteId: 'ktm_pokhara',
  selectedModeId: 'career',
  upgrades: {
    local_bus: {
      engineLevel: 1,
      suspensionLevel: 1,
      paintColor: '#c92a24',
      trimColor: '#f0b822',
    },
  },
  settings: { ...DEFAULT_SETTINGS },
};

export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    score: number;
    lives: number;
    player: {
      x: number;
      y: number;
      z: number;
      speedKmh: number;
      gear: number;
      rpm: number;
      fuel: number;
      damage: number;
      passengers: number;
      satisfaction: number;
      routeProgress: number;
      surface: SurfaceType;
      camera: CameraMode;
      trafficCount: number;
    };
    routeId: string;
    busId: string;
    modeId: GameModeId;
    money: number;
    lang: LangCode;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startDrive(): void;
  setCamera(mode: CameraMode): void;
  teleportToStop(stopIndex?: number): void;
  completeRoute(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
