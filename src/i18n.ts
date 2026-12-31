import type { LangCode } from './types';

export type I18nKey =
  | 'title'
  | 'subtitle'
  | 'startGame'
  | 'selectBus'
  | 'garage'
  | 'selectRoute'
  | 'settings'
  | 'dailyReward'
  | 'dailyClaimed'
  | 'startTrip'
  | 'boardPax'
  | 'exitPax'
  | 'fuel'
  | 'map'
  | 'earnings'
  | 'money'
  | 'brake'
  | 'accel'
  | 'clutch'
  | 'gear'
  | 'handbrake'
  | 'horn'
  | 'lights'
  | 'wipers'
  | 'door'
  | 'camera'
  | 'reverseCam'
  | 'missionComplete'
  | 'gameOver'
  | 'resume'
  | 'mainMenu'
  | 'restart'
  | 'refuel'
  | 'repair'
  | 'buy'
  | 'select'
  | 'selected'
  | 'owned'
  | 'unlock'
  | 'upgradeEngine'
  | 'upgradeSusp'
  | 'paintColor'
  | 'passengers'
  | 'satisfaction'
  | 'satBonus'
  | 'engineTemp'
  | 'brakeTemp'
  | 'damage'
  | 'speed'
  | 'nextStop'
  | 'stopZonePrompt'
  | 'fuelZonePrompt'
  | 'headlightsPrompt'
  | 'overheatEngine'
  | 'overheatBrake'
  | 'landslideAhead'
  | 'dangerousDriving'
  | 'rolledOverMsg'
  | 'outOfFuelMsg'
  | 'busWreckedMsg'
  | 'recoverBus'
  | 'mode_career'
  | 'mode_free'
  | 'mode_passenger'
  | 'mode_offroad'
  | 'mode_night'
  | 'mode_dangerous'
  | 'cam_third'
  | 'cam_cockpit'
  | 'cam_bumper'
  | 'cam_left'
  | 'cam_right'
  | 'cam_free'
  | 'surf_asphalt'
  | 'surf_gravel'
  | 'surf_mud'
  | 'surf_broken'
  | 'surf_snow'
  | 'surf_bridge'
  | 'surf_water'
  | 'weather_clear'
  | 'weather_cloudy'
  | 'weather_fog'
  | 'weather_light_rain'
  | 'weather_heavy_rain'
  | 'weather_snow'
  | 'graphicsLabel'
  | 'fpsLabel'
  | 'batteryLabel'
  | 'transLabel'
  | 'steerLabel'
  | 'steerSensLabel'
  | 'camSensLabel'
  | 'camFovLabel'
  | 'trafficLabel'
  | 'traffic_off'
  | 'traffic_low'
  | 'traffic_medium'
  | 'traffic_high'
  | 'weatherLabel'
  | 'timeLabel'
  | 'langLabel'
  | 'auto'
  | 'manual'
  | 'buttons'
  | 'wheel'
  | 'on'
  | 'off'
  | 'close'
  | 'fareCollected'
  | 'welcomeAnnouncement'
  | 'nextStopAnnouncement'
  | 'dangerAnnouncement'
  | 'boardingAnnouncement'
  | 'needClutchMsg'
  | 'badShiftMsg'
  | 'yieldBridgeMsg'
  | 'trafficCollisionMsg'
  | 'speedLimitLabel'
  | 'capacity'
  | 'torque'
  | 'offroad'
  | 'difficulty'
  | 'stops';

const STRINGS: Record<LangCode, Record<I18nKey, string>> = {
  en: {
    title: 'HIMALAYAN BUS DRIVER',
    subtitle: 'NEPAL OPEN-WORLD MOUNTAIN SIMULATOR',
    startGame: 'Start Drive',
    selectBus: 'Select Bus',
    garage: 'Garage & Dealership',
    selectRoute: 'Routes & Modes',
    settings: 'Settings',
    dailyReward: 'Daily Reward +NPR 1,000',
    dailyClaimed: 'Daily Reward Claimed',
    startTrip: 'Start Journey',
    boardPax: 'Board Passengers',
    exitPax: 'Drop Passengers',
    fuel: 'Fuel',
    map: 'Route',
    earnings: 'Earnings',
    money: 'Money',
    brake: 'BRAKE',
    accel: 'GAS',
    clutch: 'CLUTCH',
    gear: 'GEAR',
    handbrake: 'PARKING',
    horn: 'HORN',
    lights: 'LIGHTS',
    wipers: 'WIPER',
    door: 'DOOR',
    camera: 'CAM',
    reverseCam: 'REVERSE CAM',
    missionComplete: 'JOURNEY COMPLETE!',
    gameOver: 'TRIP ENDED',
    resume: 'Resume',
    mainMenu: 'Main Menu',
    restart: 'Restart Trip',
    refuel: 'Refuel Bus',
    repair: 'Repair Bus',
    buy: 'Buy',
    select: 'Select',
    selected: 'Active',
    owned: 'Owned',
    unlock: 'Unlock',
    upgradeEngine: 'Engine Upgrade',
    upgradeSusp: 'Suspension Upgrade',
    paintColor: 'Bus Livery Paint',
    passengers: 'Passengers',
    satisfaction: 'Comfort',
    satBonus: 'Comfort Bonus',
    engineTemp: 'Engine',
    brakeTemp: 'Brake',
    damage: 'Damage',
    speed: 'KM/H',
    nextStop: 'Next Stop',
    stopZonePrompt: 'BUS STOP — Open Door (O) to board/drop passengers',
    fuelZonePrompt: 'PETROL PUMP — Tap Refuel (F) to fill tank',
    headlightsPrompt: 'Low visibility! Turn on Headlights (L)!',
    overheatEngine: 'ENGINE OVERHEATING! Ease throttle or downshift!',
    overheatBrake: 'BRAKES OVERHEATING! Use low gear engine braking!',
    landslideAhead: 'CAUTION: Landslide boulders on cliff road ahead!',
    dangerousDriving: 'Passengers complaining! Slow down on curves!',
    rolledOverMsg: 'Bus rolled over on the mountain pass! Tap Recover.',
    outOfFuelMsg: 'Out of fuel!',
    busWreckedMsg: 'Bus severely damaged!',
    recoverBus: 'Recover to Road',
    mode_career: 'Career Mode',
    mode_free: 'Free Drive',
    mode_passenger: 'Passenger Mission',
    mode_offroad: 'Mountain Off-Road',
    mode_night: 'Night Driving',
    mode_dangerous: 'Dangerous Road',
    cam_third: 'Third Person',
    cam_cockpit: 'Cockpit',
    cam_bumper: 'Front Bumper',
    cam_left: 'Left Side',
    cam_right: 'Right Side',
    cam_free: 'Free Cam',
    surf_asphalt: 'ASPHALT',
    surf_gravel: 'GRAVEL',
    surf_mud: 'MUDDY',
    surf_broken: 'BROKEN',
    surf_snow: 'SNOWY',
    surf_bridge: 'BRIDGE',
    surf_water: 'RIVER FORD',
    weather_clear: 'Clear',
    weather_cloudy: 'Cloudy',
    weather_fog: 'Foggy',
    weather_light_rain: 'Light Rain',
    weather_heavy_rain: 'Heavy Rain',
    weather_snow: 'Snowfall',
    graphicsLabel: 'Graphics Preset',
    fpsLabel: 'Target FPS',
    batteryLabel: 'Battery-Saver Mode',
    transLabel: 'Transmission',
    steerLabel: 'Touch Steering',
    steerSensLabel: 'Steering Sensitivity',
    camSensLabel: 'Camera Sensitivity',
    camFovLabel: 'Camera FOV',
    trafficLabel: 'Oncoming Traffic Density',
    traffic_off: 'Off',
    traffic_low: 'Low',
    traffic_medium: 'Medium',
    traffic_high: 'High',
    weatherLabel: 'Mountain Weather',
    timeLabel: 'Time of Day',
    langLabel: 'Language / भाषा',
    auto: 'Automatic',
    manual: 'Manual',
    buttons: 'L / R Buttons',
    wheel: 'Steering Wheel',
    on: 'ON',
    off: 'OFF',
    close: 'Close',
    fareCollected: 'Fare collected!',
    welcomeAnnouncement: 'Welcome aboard! Conductor checking tickets.',
    nextStopAnnouncement: 'Approaching the next Himalayan bus stop.',
    dangerAnnouncement: 'Slow down driver! Steep cliff road ahead!',
    boardingAnnouncement: 'All aboard! Seats available, bus departing soon!',
    needClutchMsg: 'Hold CLUTCH (Shift) to shift gears in Manual mode!',
    badShiftMsg: 'Slow down before shifting into that gear!',
    yieldBridgeMsg: 'SINGLE-LANE BRIDGE — Watch for oncoming traffic!',
    trafficCollisionMsg: 'Collision with oncoming traffic! Stay in your lane!',
    speedLimitLabel: 'LIMIT',
    capacity: 'Seats',
    torque: 'Torque',
    offroad: 'Off-Road',
    difficulty: 'Difficulty',
    stops: 'Stops',
  },
  ne: {
    title: 'हिमालयन बस ड्राइभर',
    subtitle: 'नेपाल ओपन-वर्ल्ड पहाडी बस सिम्युलेटर',
    startGame: 'खेल सुरु गर्नुहोस्',
    selectBus: 'बस छान्नुहोस्',
    garage: 'ग्यारेज र बस शोरुम',
    selectRoute: 'नक्सा र मार्ग',
    settings: 'सेटिङ',
    dailyReward: 'दैनिक बोनस +NPR १,०००',
    dailyClaimed: 'दैनिक बोनस लिइयो',
    startTrip: 'यात्रा सुरु गर्नुहोस्',
    boardPax: 'यात्रु चढाउनुहोस्',
    exitPax: 'यात्रु ओराल्नुहोस्',
    fuel: 'इन्धन',
    map: 'नक्सा',
    earnings: 'कमाइ',
    money: 'पैसा',
    brake: 'ब्रेक',
    accel: 'एक्सिलेटर',
    clutch: 'क्लच',
    gear: 'गियर',
    handbrake: 'पार्किङ',
    horn: 'हर्न',
    lights: 'बत्ती',
    wipers: 'वाइपर',
    door: 'ढोका',
    camera: 'क्यामेरा',
    reverseCam: 'रिभर्स क्यामेरा',
    missionComplete: 'यात्रा पूरा भयो!',
    gameOver: 'यात्रा समाप्त',
    resume: 'जारी राख्नुहोस्',
    mainMenu: 'मुख्य मेनु',
    restart: 'फेरि सुरु गर्नुहोस्',
    refuel: 'इन्धन भर्नुहोस्',
    repair: 'मर्मत गर्नुहोस्',
    buy: 'किन्नुहोस्',
    select: 'छान्नुहोस्',
    selected: 'छानिएको',
    owned: 'आफ्नो बस',
    unlock: 'खोल्नुहोस्',
    upgradeEngine: 'इन्जिन अपग्रेड',
    upgradeSusp: 'सस्पेन्सन अपग्रेड',
    paintColor: 'बसको रङ',
    passengers: 'यात्रुहरू',
    satisfaction: 'सन्तुष्टि',
    satBonus: 'सन्तुष्टि बोनस',
    engineTemp: 'इन्जिन',
    brakeTemp: 'ब्रेक',
    damage: 'क्षति',
    speed: 'कि.मि/घ',
    nextStop: 'अर्को स्टप',
    stopZonePrompt: 'बस स्टप — यात्रु चढाउन/ओराल्न ढोका (O) खोल्नुहोस्',
    fuelZonePrompt: 'पेट्रोल पम्प — इन्धन भर्न (F) थिच्नुहोस्',
    headlightsPrompt: 'अँध्यारो वा कुहिरो छ! कृपया बत्ती (L) बाल्नुहोस्!',
    overheatEngine: 'इन्जिन तात्यो! एक्सिलेटर कम गर्नुहोस्!',
    overheatBrake: 'ब्रेक तात्यो! तल्लो गियर प्रयोग गर्नुहोस्!',
    landslideAhead: 'सावधान: अगाडि बाटोमा पहिरोका ढुङ्गा छन्!',
    dangerousDriving: 'दाइ, बिस्तारै चलाउनुहोस्! यात्रु डराए!',
    rolledOverMsg: 'बस पहाडमा पल्टियो! सडकमा फर्काउनुहोस्।',
    outOfFuelMsg: 'इन्धन सकियो!',
    busWreckedMsg: 'बसमा गम्भीर क्षति पुग्यो!',
    recoverBus: 'सडकमा फर्काउनुहोस्',
    mode_career: 'करियर मोड',
    mode_free: 'फ्री ड्राइभ',
    mode_passenger: 'यात्रु मिशन',
    mode_offroad: 'पहाडी अफ-रोड',
    mode_night: 'रात्रि यात्रा',
    mode_dangerous: 'खतरनाक बाटो',
    cam_third: 'बाहिरी',
    cam_cockpit: 'ककपिट',
    cam_bumper: 'बम्पर',
    cam_left: 'बायाँ साइड',
    cam_right: 'दायाँ साइड',
    cam_free: 'फ्री क्यामेरा',
    surf_asphalt: 'पिच सडक',
    surf_gravel: 'ग्राभेल',
    surf_mud: 'हिलो बाटो',
    surf_broken: 'बिग्रेको बाटो',
    surf_snow: 'हिउँ सडक',
    surf_bridge: 'पहाडी पुल',
    surf_water: 'खोला तर्ने',
    weather_clear: 'सफा मौसम',
    weather_cloudy: 'बादल',
    weather_fog: 'कुहिरो',
    weather_light_rain: 'हल्का वर्षा',
    weather_heavy_rain: 'भारी वर्षा',
    weather_snow: 'हिमपात',
    graphicsLabel: 'ग्राफिक्स स्तर',
    fpsLabel: 'लक्ष्य FPS',
    batteryLabel: 'ब्याट्री बचत मोड',
    transLabel: 'गियर प्रणाली',
    steerLabel: 'स्टियरिङ प्रकार',
    steerSensLabel: 'स्टियरिङ संवेदनशीलता',
    camSensLabel: 'क्यामेरा संवेदनशीलता',
    camFovLabel: 'क्यामेरा दृष्टि (FOV)',
    trafficLabel: 'विपरीत ट्राफिक घनत्व',
    traffic_off: 'बन्द',
    traffic_low: 'कम',
    traffic_medium: 'मध्यम',
    traffic_high: 'उच्च',
    weatherLabel: 'पहाडी मौसम',
    timeLabel: 'समय',
    langLabel: 'भाषा / Language',
    auto: 'अटोमेटिक',
    manual: 'म्यानुअल',
    buttons: 'दायाँ / बायाँ बटन',
    wheel: 'स्टियरिङ ह्विल',
    on: 'खुला',
    off: 'बन्द',
    close: 'बन्द गर्नुहोस्',
    fareCollected: 'भाडा उठ्यो!',
    welcomeAnnouncement: 'नमस्कार यात्रु महानुभावहरू, कृपया सिट बेल्ट बाँध्नुहोस्।',
    nextStopAnnouncement: 'अर्को स्टप नजिकै आएको छ। कृपया तयार हुनुहोस्।',
    dangerAnnouncement: 'बिस्तारै चलाउनुहोस् दाइ, बाटो अप्ठ्यारो छ!',
    boardingAnnouncement: 'आउनुहोस् आउनुहोस्! सिट खाली छ, छिटो चढ्नुहोस्!',
    needClutchMsg: 'म्यानुअल गियर बदल्न क्लच (Shift) थिच्नुहोस्!',
    badShiftMsg: 'यो गियर लगाउन गति कम गर्नुहोस्!',
    yieldBridgeMsg: 'एकतर्फी साँघुरो पुल — विपरीत गाडीलाई बाटो दिनुहोस्!',
    trafficCollisionMsg: 'विपरीत गाडीसँग ठक्कर! आफ्नो लेनमा चलाउनुहोस्!',
    speedLimitLabel: 'सीमा',
    capacity: 'सिट',
    torque: 'शक्ति',
    offroad: 'अफ-रोड',
    difficulty: 'कठिनाइ',
    stops: 'स्टप',
  },
};

export function t(lang: LangCode, key: I18nKey): string {
  return STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
}
