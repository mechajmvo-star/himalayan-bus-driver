// src/main.ts
import * as THREE5 from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import RAPIER from "@dimforge/rapier3d-compat";

// ../build/shims/platform.js
var HOST_STORAGE_TIMEOUT_MS = 2e3;
var timedOutStorages = /* @__PURE__ */ new WeakSet();
function getPillowfort() {
  return globalThis.pillowfort;
}
function callHostStorage(storage, fn) {
  if (timedOutStorages.has(storage)) {
    return Promise.reject(new Error("Host storage timed out"));
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      timedOutStorages.add(storage);
      console.warn(
        "[web-kit] host storage timed out; falling back to localStorage for this session."
      );
      reject(new Error("Host storage timed out"));
    }, HOST_STORAGE_TIMEOUT_MS);
    Promise.resolve().then(fn).then(
      (value) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          resolve(value);
        }
      },
      (err) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(err);
        }
      }
    );
  });
}
function readLocalStorage(key, defaultValue) {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    if (raw === null || raw === void 0) return defaultValue;
    return JSON.parse(raw);
  } catch {
    return defaultValue;
  }
}
function writeLocalStorage(key, value) {
  try {
    if (value === void 0) {
      globalThis.localStorage?.removeItem(key);
      return;
    }
    const serialized = JSON.stringify(value);
    if (serialized !== void 0) {
      globalThis.localStorage?.setItem(key, serialized);
    }
  } catch {
  }
}
async function loadState2(key, defaultValue) {
  const storage = getPillowfort()?.storage;
  if (storage?.get) {
    try {
      const value = await callHostStorage(
        storage,
        () => storage.get(key, defaultValue)
      );
      return value === null || value === void 0 ? defaultValue : value;
    } catch {
    }
  }
  return readLocalStorage(key, defaultValue);
}
async function saveState2(key, value) {
  const storage = getPillowfort()?.storage;
  if (storage?.set) {
    try {
      return await callHostStorage(storage, () => storage.set(key, value));
    } catch {
    }
  }
  writeLocalStorage(key, value);
  return value;
}
function mirrorAutoSaveToLocalStorage(data, options) {
  if (data === void 0 || data === null) return;
  if (options.key) {
    writeLocalStorage(options.key, data);
  } else if (typeof data === "object" && !Array.isArray(data)) {
    for (const [k, v] of Object.entries(data)) {
      if (v !== void 0) writeLocalStorage(k, v);
    }
  }
}
async function persistAutoSaveResult(data, options) {
  if (data === void 0 || data === null) return;
  if (options.key) {
    await saveState2(options.key, data);
  } else if (typeof data === "object" && !Array.isArray(data)) {
    await Promise.all(
      Object.entries(data).filter(([, v]) => v !== void 0).map(([k, v]) => saveState2(k, v))
    );
  }
}
function registerAutoSave(callback, options = {}) {
  const storage = getPillowfort()?.storage;
  if (storage?.onAutoSave && !timedOutStorages.has(storage)) {
    return storage.onAutoSave(async (reason) => {
      const data = await callback(reason);
      if (timedOutStorages.has(storage)) {
        await persistAutoSaveResult(data, options);
        return void 0;
      }
      mirrorAutoSaveToLocalStorage(data, options);
      return data;
    }, options);
  }
  let disposed = false;
  const run = async (reason) => {
    if (disposed) return;
    try {
      const data = await callback(reason);
      await persistAutoSaveResult(data, options);
    } catch (error) {
      console.error("[web-kit] auto-save:", error);
    }
  };
  const abort = new AbortController();
  const listenerOpts = { signal: abort.signal };
  const doc = globalThis.document;
  const win = globalThis.window;
  doc?.addEventListener(
    "visibilitychange",
    () => {
      if (doc?.visibilityState === "hidden") void run("visibilitychange");
    },
    listenerOpts
  );
  win?.addEventListener("pagehide", () => void run("pagehide"), listenerOpts);
  const rawInterval = options.intervalMs ?? 1e4;
  let timer = null;
  if (Number.isFinite(rawInterval) && rawInterval > 0) {
    const clampedMs = Math.max(1e3, rawInterval);
    timer = setInterval(() => void run("interval"), clampedMs);
  }
  return () => {
    disposed = true;
    abort.abort();
    if (timer !== null) clearInterval(timer);
  };
}

// src/types.ts
var BUS_FLEET = [
  {
    id: "local_bus",
    brand: "Himalaya Motors",
    nameEn: "Local Passenger Bus",
    nameNe: "\u0932\u094B\u0915\u0932 \u092F\u093E\u0924\u094D\u0930\u0941 \u092C\u0938",
    descEn: "Rugged everyday Nepali highway workhorse with rooftop luggage carrier.",
    descNe: "\u0928\u0947\u092A\u093E\u0932\u0915\u094B \u092A\u0939\u093E\u0921\u0940 \u0930\u093E\u091C\u092E\u093E\u0930\u094D\u0917\u0915\u093E \u0932\u093E\u0917\u093F \u092C\u0932\u093F\u092F\u094B \u0926\u0948\u0928\u093F\u0915 \u092F\u093E\u0924\u094D\u0930\u0941 \u092C\u0938\u0964",
    price: 0,
    capacity: 28,
    massKg: 9200,
    maxTorque: 640,
    maxSpeedKmh: 82,
    offroadGrip: 1.02,
    fuelCapacity: 180,
    isElectric: false,
    roofStyle: "rack",
    enginePitch: 1,
    defaultColor: "#c92a24",
    trimColor: "#f0b822",
    scale: [1, 1, 1]
  },
  {
    id: "mini_bus",
    brand: "Gurkha Transit",
    nameEn: "Hill Mini Bus",
    nameNe: "\u092A\u0939\u093E\u0921\u0940 \u092E\u093F\u0928\u0940 \u092C\u0938",
    descEn: "Compact agile wheelbase built for razor-narrow hairpin mountain turns.",
    descNe: "\u0938\u093E\u0901\u0918\u0941\u0930\u093E \u092A\u0939\u093E\u0921\u0940 \u0918\u0941\u092E\u094D\u0924\u0940\u0915\u093E \u0932\u093E\u0917\u093F \u091B\u0930\u093F\u0924\u094B \u092E\u093F\u0928\u0940 \u092C\u0938\u0964",
    price: 4500,
    capacity: 18,
    massKg: 6400,
    maxTorque: 560,
    maxSpeedKmh: 88,
    offroadGrip: 1.16,
    fuelCapacity: 130,
    isElectric: false,
    roofStyle: "rack",
    enginePitch: 1.22,
    defaultColor: "#1d6fa5",
    trimColor: "#f5d042",
    scale: [0.88, 0.92, 0.78]
  },
  {
    id: "workhorse_bus",
    brand: "Sagarmatha Heavy",
    nameEn: "Sagarmatha 1512 Highway Bus",
    nameNe: "\u0938\u0917\u0930\u092E\u093E\u0925\u093E \u0967\u096B\u0967\u0968 \u0939\u093E\u0907\u0935\u0947 \u092C\u0938",
    descEn: "Classic Nepali heavy-chassis mountain bus built for steep uphill loads.",
    descNe: "\u0909\u0915\u093E\u0932\u094B \u092A\u0939\u093E\u0921\u0940 \u092C\u093E\u091F\u094B \u0930 \u092D\u093E\u0930\u0940 \u092F\u093E\u0924\u094D\u0930\u0941\u0915\u093E \u0932\u093E\u0917\u093F \u0915\u094D\u0932\u093E\u0938\u093F\u0915 \u0928\u0947\u092A\u093E\u0932\u0940 \u0939\u093E\u0907\u0935\u0947 \u092C\u0938\u0964",
    price: 7200,
    capacity: 32,
    massKg: 10200,
    maxTorque: 760,
    maxSpeedKmh: 86,
    offroadGrip: 1.12,
    fuelCapacity: 210,
    isElectric: false,
    roofStyle: "rack",
    enginePitch: 0.88,
    defaultColor: "#d97706",
    trimColor: "#fef3c7",
    scale: [1.01, 1.02, 1.03]
  },
  {
    id: "liner_bus",
    brand: "Lumbini Motors",
    nameEn: "Lumbini Mountain Liner",
    nameNe: "\u0932\u0941\u092E\u094D\u092C\u093F\u0928\u0940 \u092E\u093E\u0909\u0928\u094D\u091F\u0947\u0928 \u0932\u093E\u0907\u0928\u0930",
    descEn: "Long-wheelbase heavy-duty hill bus with deep-tone diesel torque.",
    descNe: "\u0932\u093E\u092E\u094B \u091A\u0947\u0938\u093F\u0938 \u0930 \u0936\u0915\u094D\u0924\u093F\u0936\u093E\u0932\u0940 \u0921\u093F\u091C\u0947\u0932 \u0907\u0928\u094D\u091C\u093F\u0928 \u092D\u090F\u0915\u094B \u092A\u0939\u093E\u0921\u0940 \u0932\u093E\u0907\u0928\u0930 \u092C\u0938\u0964",
    price: 8600,
    capacity: 34,
    massKg: 10800,
    maxTorque: 810,
    maxSpeedKmh: 90,
    offroadGrip: 1.08,
    fuelCapacity: 230,
    isElectric: false,
    roofStyle: "rack",
    enginePitch: 0.82,
    defaultColor: "#0f766e",
    trimColor: "#fbbf24",
    scale: [1.02, 1.04, 1.07]
  },
  {
    id: "deluxe_tourist",
    brand: "Annapurna Coach",
    nameEn: "Deluxe Tourist Bus",
    nameNe: "\u0921\u093F\u0932\u0915\u094D\u0938 \u091F\u0941\u0930\u093F\u0938\u094D\u091F \u092C\u0938",
    descEn: "High-comfort Kathmandu\u2013Pokhara AC tourist coach with plush suspension.",
    descNe: "\u0915\u093E\u0920\u092E\u093E\u0921\u094C\u0902\u2013\u092A\u094B\u0916\u0930\u093E \u092F\u093E\u0924\u094D\u0930\u093E\u0915\u093E \u0932\u093E\u0917\u093F \u0906\u0930\u093E\u092E\u0926\u093E\u092F\u0940 \u090F\u0938\u0940 \u0921\u093F\u0932\u0915\u094D\u0938 \u091F\u0941\u0930\u093F\u0938\u094D\u091F \u092C\u0938\u0964",
    price: 9500,
    capacity: 36,
    massKg: 11200,
    maxTorque: 840,
    maxSpeedKmh: 98,
    offroadGrip: 0.96,
    fuelCapacity: 240,
    isElectric: false,
    roofStyle: "ac",
    enginePitch: 0.94,
    defaultColor: "#1c7c54",
    trimColor: "#f4f1de",
    scale: [1.03, 1.05, 1.1]
  },
  {
    id: "night_bus",
    brand: "Annapurna Coach",
    nameEn: "Himalayan Night Express",
    nameNe: "\u0930\u093E\u0924\u094D\u0930\u093F \u090F\u0915\u094D\u0938\u092A\u094D\u0930\u0947\u0938 \u092C\u0938",
    descEn: "Long-haul sleeper coach with high-beam mountain lamps and huge tank.",
    descNe: "\u0932\u093E\u092E\u094B \u0926\u0942\u0930\u0940\u0915\u094B \u0930\u093E\u0924\u094D\u0930\u093F \u092F\u093E\u0924\u094D\u0930\u093E\u0915\u093E \u0932\u093E\u0917\u093F \u0936\u0915\u094D\u0924\u093F\u0936\u093E\u0932\u0940 \u0930\u093E\u0924\u094D\u0930\u093F \u092C\u0938\u0964",
    price: 14e3,
    capacity: 38,
    massKg: 11800,
    maxTorque: 910,
    maxSpeedKmh: 102,
    offroadGrip: 1,
    fuelCapacity: 300,
    isElectric: false,
    roofStyle: "ac",
    enginePitch: 0.86,
    defaultColor: "#1f2d5c",
    trimColor: "#e9a825",
    scale: [1.04, 1.06, 1.12]
  },
  {
    id: "electric_bus",
    brand: "Sagarmatha EV",
    nameEn: "Kathmandu Electric Bus",
    nameNe: "\u0907\u0932\u0947\u0915\u094D\u091F\u094D\u0930\u093F\u0915 \u092C\u0938",
    descEn: "Whisper-quiet instant-torque electric climber with regenerative braking.",
    descNe: "\u0936\u093E\u0928\u094D\u0924 \u0930 \u0924\u0941\u0930\u0941\u0928\u094D\u0924\u0948 \u0936\u0915\u094D\u0924\u093F \u0926\u093F\u0928\u0947 \u0906\u0927\u0941\u0928\u093F\u0915 \u0907\u0932\u0947\u0915\u094D\u091F\u094D\u0930\u093F\u0915 \u092C\u0938\u0964",
    price: 18500,
    capacity: 32,
    massKg: 9800,
    maxTorque: 980,
    maxSpeedKmh: 92,
    offroadGrip: 1.05,
    fuelCapacity: 220,
    isElectric: true,
    roofStyle: "ac",
    enginePitch: 1.1,
    defaultColor: "#1a936f",
    trimColor: "#c6f1e7",
    scale: [1, 0.98, 0.96]
  },
  {
    id: "luxury_coach",
    brand: "Everest Touring",
    nameEn: "Everest Luxury Coach",
    nameNe: "\u0906\u0927\u0941\u0928\u093F\u0915 \u0932\u0915\u094D\u091C\u0930\u0940 \u0915\u094B\u091A",
    descEn: "Flagship panoramic mountain coach with premium air suspension & top comfort.",
    descNe: "\u0909\u0924\u094D\u0915\u0943\u0937\u094D\u091F \u090F\u092F\u0930 \u0938\u0938\u094D\u092A\u0947\u0928\u094D\u0938\u0928 \u0930 \u0909\u091A\u094D\u091A \u092F\u093E\u0924\u094D\u0930\u0941 \u0906\u0930\u093E\u092E \u092D\u090F\u0915\u094B \u0906\u0927\u0941\u0928\u093F\u0915 \u0932\u0915\u094D\u091C\u0930\u0940 \u0915\u094B\u091A\u0964",
    price: 21500,
    capacity: 42,
    massKg: 12200,
    maxTorque: 1040,
    maxSpeedKmh: 106,
    offroadGrip: 1.02,
    fuelCapacity: 320,
    isElectric: false,
    roofStyle: "ac",
    enginePitch: 0.78,
    defaultColor: "#e2e8f0",
    trimColor: "#d97706",
    scale: [1.06, 1.08, 1.15]
  },
  {
    id: "offroad_mountain",
    brand: "Gurkha Transit",
    nameEn: "Mustang 4x4 Mountain Bus",
    nameNe: "\u0905\u092B-\u0930\u094B\u0921 \u092A\u0939\u093E\u0921\u0940 \u092C\u0938",
    descEn: "High-clearance heavy-torque off-road beast for mud, snow, rivers & Mustang cliffs.",
    descNe: "\u0939\u093F\u0932\u094B, \u0939\u093F\u0909\u0901, \u0916\u094B\u0932\u093E \u0930 \u092E\u0941\u0938\u094D\u0924\u093E\u0919\u0915\u094B \u0905\u092A\u094D\u0920\u094D\u092F\u093E\u0930\u094B \u092C\u093E\u091F\u094B\u0915\u093E \u0932\u093E\u0917\u093F \u096Ax\u096A \u092C\u0938\u0964",
    price: 24e3,
    capacity: 26,
    massKg: 10400,
    maxTorque: 1120,
    maxSpeedKmh: 86,
    offroadGrip: 1.44,
    fuelCapacity: 260,
    isElectric: false,
    roofStyle: "rack",
    enginePitch: 0.76,
    defaultColor: "#b84a18",
    trimColor: "#222428",
    scale: [1.02, 1.1, 0.94]
  }
];
var ROUTES = [
  {
    id: "ktm_pokhara",
    nameEn: "Kathmandu \u2013 Pokhara",
    nameNe: "\u0915\u093E\u0920\u092E\u093E\u0921\u094C\u0902 \u2013 \u092A\u094B\u0916\u0930\u093E",
    descEn: "Scenic Prithvi mountain highway with terraced valleys, rivers & bus parks.",
    descNe: "\u0930\u092E\u0923\u0940\u092F \u092A\u0943\u0925\u094D\u0935\u0940 \u0930\u093E\u091C\u092E\u093E\u0930\u094D\u0917, \u0939\u0930\u093F\u092F\u093E\u0932\u0940 \u092A\u0939\u093E\u0921 \u0930 \u0928\u0926\u0940 \u0915\u093F\u0928\u093E\u0930\u0915\u094B \u092F\u093E\u0924\u094D\u0930\u093E\u0964",
    distanceM: 1200,
    difficulty: 1,
    unlockCost: 0,
    baseReward: 2200,
    stops: 4,
    surfaceMix: ["asphalt", "asphalt", "broken", "asphalt"],
    elevationGain: 48,
    hairpins: 5,
    hasLandslides: false,
    hasRiverCrossing: false,
    seed: 101
  },
  {
    id: "mugling_narayanghat",
    nameEn: "Mugling \u2013 Narayanghat",
    nameNe: "\u092E\u0941\u0917\u094D\u0932\u093F\u0928 \u2013 \u0928\u093E\u0930\u093E\u092F\u0923\u0917\u0922",
    descEn: "Cliffside river gorge highway famous for rockfalls, waterfalls & tight bends.",
    descNe: "\u0924\u094D\u0930\u093F\u0936\u0942\u0932\u0940 \u0928\u0926\u0940 \u0915\u093F\u0928\u093E\u0930\u0915\u094B \u0938\u093E\u0901\u0918\u0941\u0930\u094B \u0930 \u092A\u0939\u093F\u0930\u094B \u091C\u094B\u0916\u093F\u092E\u092F\u0941\u0915\u094D\u0924 \u0930\u093E\u091C\u092E\u093E\u0930\u094D\u0917\u0964",
    distanceM: 1350,
    difficulty: 2,
    unlockCost: 0,
    baseReward: 2900,
    stops: 4,
    surfaceMix: ["asphalt", "broken", "gravel", "asphalt"],
    elevationGain: 62,
    hairpins: 7,
    hasLandslides: true,
    hasRiverCrossing: false,
    seed: 204
  },
  {
    id: "ktm_chitwan",
    nameEn: "Kathmandu \u2013 Chitwan",
    nameNe: "\u0915\u093E\u0920\u092E\u093E\u0921\u094C\u0902 \u2013 \u091A\u093F\u0924\u0935\u0928",
    descEn: "Long winding downhill descent from the hills toward lush river valleys.",
    descNe: "\u092A\u0939\u093E\u0921\u092C\u093E\u091F \u0913\u0930\u093E\u0932\u094B \u091D\u0930\u094D\u0926\u0948 \u0939\u0930\u093F\u092F\u093E\u0932\u0940 \u0909\u092A\u0924\u094D\u092F\u0915\u093E\u0924\u0930\u094D\u092B\u0915\u094B \u0932\u093E\u092E\u094B \u092F\u093E\u0924\u094D\u0930\u093E\u0964",
    distanceM: 1450,
    difficulty: 2,
    unlockCost: 1500,
    baseReward: 3400,
    stops: 5,
    surfaceMix: ["asphalt", "asphalt", "gravel", "broken"],
    elevationGain: 75,
    hairpins: 8,
    hasLandslides: true,
    hasRiverCrossing: false,
    seed: 309
  },
  {
    id: "pokhara_baglung",
    nameEn: "Pokhara \u2013 Baglung",
    nameNe: "\u092A\u094B\u0916\u0930\u093E \u2013 \u092C\u093E\u0917\u0932\u0941\u0919",
    descEn: "Steep hill climbs, suspension bridges, and dramatic Annapurna views.",
    descNe: "\u0909\u0915\u093E\u0932\u094B \u092A\u0939\u093E\u0921\u0940 \u092C\u093E\u091F\u094B, \u091D\u094B\u0932\u0941\u0919\u094D\u0917\u0947 \u092A\u0941\u0932 \u0930 \u0939\u093F\u092E\u093E\u0932\u0940 \u0926\u0943\u0936\u094D\u092F\u0939\u0930\u0942\u0964",
    distanceM: 1400,
    difficulty: 3,
    unlockCost: 2500,
    baseReward: 4200,
    stops: 5,
    surfaceMix: ["asphalt", "broken", "gravel", "mud"],
    elevationGain: 92,
    hairpins: 9,
    hasLandslides: true,
    hasRiverCrossing: true,
    seed: 412
  },
  {
    id: "besisahar_mountain",
    nameEn: "Besisahar Mountain Route",
    nameNe: "\u092C\u0947\u0938\u0940\u0936\u0939\u0930 \u092A\u0939\u093E\u0921\u0940 \u092E\u093E\u0930\u094D\u0917",
    descEn: "Narrow cliffside gravel and mud track with river crossings.",
    descNe: "\u0938\u093E\u0901\u0918\u0941\u0930\u094B \u092D\u093F\u0930\u0915\u094B \u092C\u093E\u091F\u094B, \u0939\u093F\u0932\u094B \u0930 \u0916\u094B\u0932\u093E \u0924\u0930\u094D\u0928\u0947 \u0938\u093E\u0939\u0938\u093F\u0915 \u092E\u093E\u0930\u094D\u0917\u0964",
    distanceM: 1500,
    difficulty: 4,
    unlockCost: 4500,
    baseReward: 5600,
    stops: 5,
    surfaceMix: ["gravel", "mud", "broken", "mud"],
    elevationGain: 112,
    hairpins: 10,
    hasLandslides: true,
    hasRiverCrossing: true,
    seed: 518
  },
  {
    id: "himalayan_village",
    nameEn: "Himalayan Village Route",
    nameNe: "\u0939\u093F\u092E\u093E\u0932\u0940 \u0917\u093E\u0909\u0901 \u092E\u093E\u0930\u094D\u0917",
    descEn: "High-altitude stupas, stone trails, steep switchbacks & misty ridges.",
    descNe: "\u0909\u091A\u094D\u091A \u0939\u093F\u092E\u093E\u0932\u0940 \u0917\u0941\u092E\u094D\u092C\u093E, \u0922\u0941\u0919\u094D\u0917\u0947 \u092C\u093E\u091F\u094B \u0930 \u0915\u0941\u0939\u093F\u0930\u094B\u0932\u0947 \u0922\u093E\u0915\u093F\u090F\u0915\u093E \u0921\u093E\u0901\u0921\u093E\u0939\u0930\u0942\u0964",
    distanceM: 1550,
    difficulty: 4,
    unlockCost: 6e3,
    baseReward: 6500,
    stops: 5,
    surfaceMix: ["gravel", "mud", "broken", "snow"],
    elevationGain: 126,
    hairpins: 11,
    hasLandslides: true,
    hasRiverCrossing: true,
    seed: 625
  },
  {
    id: "mustang_offroad",
    nameEn: "Mustang Off-Road Route",
    nameNe: "\u092E\u0941\u0938\u094D\u0924\u093E\u0919 \u0905\u092B-\u0930\u094B\u0921 \u092E\u093E\u0930\u094D\u0917",
    descEn: "Extreme Himalayan cliffside off-road expedition with deep mud & landslides.",
    descNe: "\u092E\u0941\u0938\u094D\u0924\u093E\u0919\u0915\u094B \u0905\u0924\u094D\u092F\u0928\u094D\u0924 \u0915\u0920\u093F\u0928 \u092A\u0939\u093E\u0921\u0940 \u0905\u092B-\u0930\u094B\u0921 \u0930 \u092A\u0939\u093F\u0930\u094B\u092F\u0941\u0915\u094D\u0924 \u092C\u093E\u091F\u094B\u0964",
    distanceM: 1650,
    difficulty: 5,
    unlockCost: 9e3,
    baseReward: 8800,
    stops: 6,
    surfaceMix: ["mud", "broken", "gravel", "mud"],
    elevationGain: 145,
    hairpins: 12,
    hasLandslides: true,
    hasRiverCrossing: true,
    seed: 731
  },
  {
    id: "jomsom_snow_pass",
    nameEn: "Jomsom \u2013 Muktinath Snow Pass",
    nameNe: "\u091C\u094B\u092E\u0938\u094B\u092E \u2013 \u092E\u0941\u0915\u094D\u0924\u093F\u0928\u093E\u0925 \u0939\u093F\u092E\u093E\u0932\u0940 \u092E\u093E\u0930\u094D\u0917",
    descEn: "Icy high-altitude Himalayan snow road with freezing winds and slick hairpins.",
    descNe: "\u0939\u093F\u0909\u0901\u0932\u0947 \u0922\u093E\u0915\u093F\u090F\u0915\u094B \u0909\u091A\u094D\u091A \u0939\u093F\u092E\u093E\u0932\u0940 \u092C\u093E\u091F\u094B, \u091A\u093F\u0938\u094B \u0939\u093E\u0935\u093E \u0930 \u091A\u093F\u092A\u094D\u0932\u094B \u0918\u0941\u092E\u094D\u0924\u0940\u0939\u0930\u0942\u0964",
    distanceM: 1600,
    difficulty: 5,
    unlockCost: 11e3,
    baseReward: 10500,
    stops: 6,
    surfaceMix: ["snow", "gravel", "snow", "snow"],
    elevationGain: 158,
    hairpins: 12,
    hasLandslides: true,
    hasRiverCrossing: false,
    isSnowy: true,
    seed: 845
  }
];
var PAINT_SWATCHES = [
  { name: "Himalayan Crimson", hex: "#c92a24" },
  { name: "Pokhara Blue", hex: "#1d6fa5" },
  { name: "Everest Emerald", hex: "#1c7c54" },
  { name: "Mustang Ochre", hex: "#c86a18" },
  { name: "Night Indigo", hex: "#1f2d5c" },
  { name: "Saffron Gold", hex: "#d49a1a" },
  { name: "Glacier White", hex: "#dde2e6" }
];
var DEFAULT_SETTINGS = {
  lang: "ne",
  graphics: "high",
  fpsCap: 60,
  batterySaver: false,
  transmission: "auto",
  steeringType: "buttons",
  steeringSensitivity: 1,
  cameraSensitivity: 1,
  cameraFov: 64,
  trafficDensity: "medium",
  weather: "clear",
  timeOfDay: 9.5,
  bgmVolume: 0.45,
  sfxVolume: 0.8
};
var DEFAULT_SAVE = {
  schemaVersion: 2,
  money: 3500,
  totalTrips: 0,
  totalEarnings: 0,
  lastDailyClaimDay: "",
  dailyStreak: 0,
  ownedBuses: ["local_bus"],
  selectedBusId: "local_bus",
  unlockedRoutes: ["ktm_pokhara", "mugling_narayanghat"],
  selectedRouteId: "ktm_pokhara",
  selectedModeId: "career",
  upgrades: {
    local_bus: {
      engineLevel: 1,
      suspensionLevel: 1,
      paintColor: "#c92a24",
      trimColor: "#f0b822"
    }
  },
  settings: { ...DEFAULT_SETTINGS }
};

// src/i18n.ts
var STRINGS = {
  en: {
    title: "HIMALAYAN BUS DRIVER",
    subtitle: "NEPAL OPEN-WORLD MOUNTAIN SIMULATOR",
    startGame: "Start Drive",
    selectBus: "Select Bus",
    garage: "Garage & Dealership",
    selectRoute: "Routes & Modes",
    settings: "Settings",
    dailyReward: "Daily Reward +NPR 1,000",
    dailyClaimed: "Daily Reward Claimed",
    startTrip: "Start Journey",
    boardPax: "Board Passengers",
    exitPax: "Drop Passengers",
    fuel: "Fuel",
    map: "Route",
    earnings: "Earnings",
    money: "Money",
    brake: "BRAKE",
    accel: "GAS",
    clutch: "CLUTCH",
    gear: "GEAR",
    handbrake: "PARKING",
    horn: "HORN",
    lights: "LIGHTS",
    wipers: "WIPER",
    door: "DOOR",
    camera: "CAM",
    reverseCam: "REVERSE CAM",
    missionComplete: "JOURNEY COMPLETE!",
    gameOver: "TRIP ENDED",
    resume: "Resume",
    mainMenu: "Main Menu",
    restart: "Restart Trip",
    refuel: "Refuel Bus",
    repair: "Repair Bus",
    buy: "Buy",
    select: "Select",
    selected: "Active",
    owned: "Owned",
    unlock: "Unlock",
    upgradeEngine: "Engine Upgrade",
    upgradeSusp: "Suspension Upgrade",
    paintColor: "Bus Livery Paint",
    passengers: "Passengers",
    satisfaction: "Comfort",
    satBonus: "Comfort Bonus",
    engineTemp: "Engine",
    brakeTemp: "Brake",
    damage: "Damage",
    speed: "KM/H",
    nextStop: "Next Stop",
    stopZonePrompt: "BUS STOP \u2014 Open Door (O) to board/drop passengers",
    fuelZonePrompt: "PETROL PUMP \u2014 Tap Refuel (F) to fill tank",
    headlightsPrompt: "Low visibility! Turn on Headlights (L)!",
    overheatEngine: "ENGINE OVERHEATING! Ease throttle or downshift!",
    overheatBrake: "BRAKES OVERHEATING! Use low gear engine braking!",
    landslideAhead: "CAUTION: Landslide boulders on cliff road ahead!",
    dangerousDriving: "Passengers complaining! Slow down on curves!",
    rolledOverMsg: "Bus rolled over on the mountain pass! Tap Recover.",
    outOfFuelMsg: "Out of fuel!",
    busWreckedMsg: "Bus severely damaged!",
    recoverBus: "Recover to Road",
    mode_career: "Career Mode",
    mode_free: "Free Drive",
    mode_passenger: "Passenger Mission",
    mode_offroad: "Mountain Off-Road",
    mode_night: "Night Driving",
    mode_dangerous: "Dangerous Road",
    cam_third: "Third Person",
    cam_cockpit: "Cockpit",
    cam_bumper: "Front Bumper",
    cam_left: "Left Side",
    cam_right: "Right Side",
    cam_free: "Free Cam",
    surf_asphalt: "ASPHALT",
    surf_gravel: "GRAVEL",
    surf_mud: "MUDDY",
    surf_broken: "BROKEN",
    surf_snow: "SNOWY",
    surf_bridge: "BRIDGE",
    surf_water: "RIVER FORD",
    weather_clear: "Clear",
    weather_cloudy: "Cloudy",
    weather_fog: "Foggy",
    weather_light_rain: "Light Rain",
    weather_heavy_rain: "Heavy Rain",
    weather_snow: "Snowfall",
    graphicsLabel: "Graphics Preset",
    fpsLabel: "Target FPS",
    batteryLabel: "Battery-Saver Mode",
    transLabel: "Transmission",
    steerLabel: "Touch Steering",
    steerSensLabel: "Steering Sensitivity",
    camSensLabel: "Camera Sensitivity",
    camFovLabel: "Camera FOV",
    trafficLabel: "Oncoming Traffic Density",
    traffic_off: "Off",
    traffic_low: "Low",
    traffic_medium: "Medium",
    traffic_high: "High",
    weatherLabel: "Mountain Weather",
    timeLabel: "Time of Day",
    langLabel: "Language / \u092D\u093E\u0937\u093E",
    auto: "Automatic",
    manual: "Manual",
    buttons: "L / R Buttons",
    wheel: "Steering Wheel",
    on: "ON",
    off: "OFF",
    close: "Close",
    fareCollected: "Fare collected!",
    welcomeAnnouncement: "Welcome aboard! Conductor checking tickets.",
    nextStopAnnouncement: "Approaching the next Himalayan bus stop.",
    dangerAnnouncement: "Slow down driver! Steep cliff road ahead!",
    boardingAnnouncement: "All aboard! Seats available, bus departing soon!",
    needClutchMsg: "Hold CLUTCH (Shift) to shift gears in Manual mode!",
    badShiftMsg: "Slow down before shifting into that gear!",
    yieldBridgeMsg: "SINGLE-LANE BRIDGE \u2014 Watch for oncoming traffic!",
    trafficCollisionMsg: "Collision with oncoming traffic! Stay in your lane!",
    speedLimitLabel: "LIMIT",
    capacity: "Seats",
    torque: "Torque",
    offroad: "Off-Road",
    difficulty: "Difficulty",
    stops: "Stops"
  },
  ne: {
    title: "\u0939\u093F\u092E\u093E\u0932\u092F\u0928 \u092C\u0938 \u0921\u094D\u0930\u093E\u0907\u092D\u0930",
    subtitle: "\u0928\u0947\u092A\u093E\u0932 \u0913\u092A\u0928-\u0935\u0930\u094D\u0932\u094D\u0921 \u092A\u0939\u093E\u0921\u0940 \u092C\u0938 \u0938\u093F\u092E\u094D\u092F\u0941\u0932\u0947\u091F\u0930",
    startGame: "\u0916\u0947\u0932 \u0938\u0941\u0930\u0941 \u0917\u0930\u094D\u0928\u0941\u0939\u094B\u0938\u094D",
    selectBus: "\u092C\u0938 \u091B\u093E\u0928\u094D\u0928\u0941\u0939\u094B\u0938\u094D",
    garage: "\u0917\u094D\u092F\u093E\u0930\u0947\u091C \u0930 \u092C\u0938 \u0936\u094B\u0930\u0941\u092E",
    selectRoute: "\u0928\u0915\u094D\u0938\u093E \u0930 \u092E\u093E\u0930\u094D\u0917",
    settings: "\u0938\u0947\u091F\u093F\u0919",
    dailyReward: "\u0926\u0948\u0928\u093F\u0915 \u092C\u094B\u0928\u0938 +NPR \u0967,\u0966\u0966\u0966",
    dailyClaimed: "\u0926\u0948\u0928\u093F\u0915 \u092C\u094B\u0928\u0938 \u0932\u093F\u0907\u092F\u094B",
    startTrip: "\u092F\u093E\u0924\u094D\u0930\u093E \u0938\u0941\u0930\u0941 \u0917\u0930\u094D\u0928\u0941\u0939\u094B\u0938\u094D",
    boardPax: "\u092F\u093E\u0924\u094D\u0930\u0941 \u091A\u0922\u093E\u0909\u0928\u0941\u0939\u094B\u0938\u094D",
    exitPax: "\u092F\u093E\u0924\u094D\u0930\u0941 \u0913\u0930\u093E\u0932\u094D\u0928\u0941\u0939\u094B\u0938\u094D",
    fuel: "\u0907\u0928\u094D\u0927\u0928",
    map: "\u0928\u0915\u094D\u0938\u093E",
    earnings: "\u0915\u092E\u093E\u0907",
    money: "\u092A\u0948\u0938\u093E",
    brake: "\u092C\u094D\u0930\u0947\u0915",
    accel: "\u090F\u0915\u094D\u0938\u093F\u0932\u0947\u091F\u0930",
    clutch: "\u0915\u094D\u0932\u091A",
    gear: "\u0917\u093F\u092F\u0930",
    handbrake: "\u092A\u093E\u0930\u094D\u0915\u093F\u0919",
    horn: "\u0939\u0930\u094D\u0928",
    lights: "\u092C\u0924\u094D\u0924\u0940",
    wipers: "\u0935\u093E\u0907\u092A\u0930",
    door: "\u0922\u094B\u0915\u093E",
    camera: "\u0915\u094D\u092F\u093E\u092E\u0947\u0930\u093E",
    reverseCam: "\u0930\u093F\u092D\u0930\u094D\u0938 \u0915\u094D\u092F\u093E\u092E\u0947\u0930\u093E",
    missionComplete: "\u092F\u093E\u0924\u094D\u0930\u093E \u092A\u0942\u0930\u093E \u092D\u092F\u094B!",
    gameOver: "\u092F\u093E\u0924\u094D\u0930\u093E \u0938\u092E\u093E\u092A\u094D\u0924",
    resume: "\u091C\u093E\u0930\u0940 \u0930\u093E\u0916\u094D\u0928\u0941\u0939\u094B\u0938\u094D",
    mainMenu: "\u092E\u0941\u0916\u094D\u092F \u092E\u0947\u0928\u0941",
    restart: "\u092B\u0947\u0930\u093F \u0938\u0941\u0930\u0941 \u0917\u0930\u094D\u0928\u0941\u0939\u094B\u0938\u094D",
    refuel: "\u0907\u0928\u094D\u0927\u0928 \u092D\u0930\u094D\u0928\u0941\u0939\u094B\u0938\u094D",
    repair: "\u092E\u0930\u094D\u092E\u0924 \u0917\u0930\u094D\u0928\u0941\u0939\u094B\u0938\u094D",
    buy: "\u0915\u093F\u0928\u094D\u0928\u0941\u0939\u094B\u0938\u094D",
    select: "\u091B\u093E\u0928\u094D\u0928\u0941\u0939\u094B\u0938\u094D",
    selected: "\u091B\u093E\u0928\u093F\u090F\u0915\u094B",
    owned: "\u0906\u092B\u094D\u0928\u094B \u092C\u0938",
    unlock: "\u0916\u094B\u0932\u094D\u0928\u0941\u0939\u094B\u0938\u094D",
    upgradeEngine: "\u0907\u0928\u094D\u091C\u093F\u0928 \u0905\u092A\u0917\u094D\u0930\u0947\u0921",
    upgradeSusp: "\u0938\u0938\u094D\u092A\u0947\u0928\u094D\u0938\u0928 \u0905\u092A\u0917\u094D\u0930\u0947\u0921",
    paintColor: "\u092C\u0938\u0915\u094B \u0930\u0919",
    passengers: "\u092F\u093E\u0924\u094D\u0930\u0941\u0939\u0930\u0942",
    satisfaction: "\u0938\u0928\u094D\u0924\u0941\u0937\u094D\u091F\u093F",
    satBonus: "\u0938\u0928\u094D\u0924\u0941\u0937\u094D\u091F\u093F \u092C\u094B\u0928\u0938",
    engineTemp: "\u0907\u0928\u094D\u091C\u093F\u0928",
    brakeTemp: "\u092C\u094D\u0930\u0947\u0915",
    damage: "\u0915\u094D\u0937\u0924\u093F",
    speed: "\u0915\u093F.\u092E\u093F/\u0918",
    nextStop: "\u0905\u0930\u094D\u0915\u094B \u0938\u094D\u091F\u092A",
    stopZonePrompt: "\u092C\u0938 \u0938\u094D\u091F\u092A \u2014 \u092F\u093E\u0924\u094D\u0930\u0941 \u091A\u0922\u093E\u0909\u0928/\u0913\u0930\u093E\u0932\u094D\u0928 \u0922\u094B\u0915\u093E (O) \u0916\u094B\u0932\u094D\u0928\u0941\u0939\u094B\u0938\u094D",
    fuelZonePrompt: "\u092A\u0947\u091F\u094D\u0930\u094B\u0932 \u092A\u092E\u094D\u092A \u2014 \u0907\u0928\u094D\u0927\u0928 \u092D\u0930\u094D\u0928 (F) \u0925\u093F\u091A\u094D\u0928\u0941\u0939\u094B\u0938\u094D",
    headlightsPrompt: "\u0905\u0901\u0927\u094D\u092F\u093E\u0930\u094B \u0935\u093E \u0915\u0941\u0939\u093F\u0930\u094B \u091B! \u0915\u0943\u092A\u092F\u093E \u092C\u0924\u094D\u0924\u0940 (L) \u092C\u093E\u0932\u094D\u0928\u0941\u0939\u094B\u0938\u094D!",
    overheatEngine: "\u0907\u0928\u094D\u091C\u093F\u0928 \u0924\u093E\u0924\u094D\u092F\u094B! \u090F\u0915\u094D\u0938\u093F\u0932\u0947\u091F\u0930 \u0915\u092E \u0917\u0930\u094D\u0928\u0941\u0939\u094B\u0938\u094D!",
    overheatBrake: "\u092C\u094D\u0930\u0947\u0915 \u0924\u093E\u0924\u094D\u092F\u094B! \u0924\u0932\u094D\u0932\u094B \u0917\u093F\u092F\u0930 \u092A\u094D\u0930\u092F\u094B\u0917 \u0917\u0930\u094D\u0928\u0941\u0939\u094B\u0938\u094D!",
    landslideAhead: "\u0938\u093E\u0935\u0927\u093E\u0928: \u0905\u0917\u093E\u0921\u093F \u092C\u093E\u091F\u094B\u092E\u093E \u092A\u0939\u093F\u0930\u094B\u0915\u093E \u0922\u0941\u0919\u094D\u0917\u093E \u091B\u0928\u094D!",
    dangerousDriving: "\u0926\u093E\u0907, \u092C\u093F\u0938\u094D\u0924\u093E\u0930\u0948 \u091A\u0932\u093E\u0909\u0928\u0941\u0939\u094B\u0938\u094D! \u092F\u093E\u0924\u094D\u0930\u0941 \u0921\u0930\u093E\u090F!",
    rolledOverMsg: "\u092C\u0938 \u092A\u0939\u093E\u0921\u092E\u093E \u092A\u0932\u094D\u091F\u093F\u092F\u094B! \u0938\u0921\u0915\u092E\u093E \u092B\u0930\u094D\u0915\u093E\u0909\u0928\u0941\u0939\u094B\u0938\u094D\u0964",
    outOfFuelMsg: "\u0907\u0928\u094D\u0927\u0928 \u0938\u0915\u093F\u092F\u094B!",
    busWreckedMsg: "\u092C\u0938\u092E\u093E \u0917\u092E\u094D\u092D\u0940\u0930 \u0915\u094D\u0937\u0924\u093F \u092A\u0941\u0917\u094D\u092F\u094B!",
    recoverBus: "\u0938\u0921\u0915\u092E\u093E \u092B\u0930\u094D\u0915\u093E\u0909\u0928\u0941\u0939\u094B\u0938\u094D",
    mode_career: "\u0915\u0930\u093F\u092F\u0930 \u092E\u094B\u0921",
    mode_free: "\u092B\u094D\u0930\u0940 \u0921\u094D\u0930\u093E\u0907\u092D",
    mode_passenger: "\u092F\u093E\u0924\u094D\u0930\u0941 \u092E\u093F\u0936\u0928",
    mode_offroad: "\u092A\u0939\u093E\u0921\u0940 \u0905\u092B-\u0930\u094B\u0921",
    mode_night: "\u0930\u093E\u0924\u094D\u0930\u093F \u092F\u093E\u0924\u094D\u0930\u093E",
    mode_dangerous: "\u0916\u0924\u0930\u0928\u093E\u0915 \u092C\u093E\u091F\u094B",
    cam_third: "\u092C\u093E\u0939\u093F\u0930\u0940",
    cam_cockpit: "\u0915\u0915\u092A\u093F\u091F",
    cam_bumper: "\u092C\u092E\u094D\u092A\u0930",
    cam_left: "\u092C\u093E\u092F\u093E\u0901 \u0938\u093E\u0907\u0921",
    cam_right: "\u0926\u093E\u092F\u093E\u0901 \u0938\u093E\u0907\u0921",
    cam_free: "\u092B\u094D\u0930\u0940 \u0915\u094D\u092F\u093E\u092E\u0947\u0930\u093E",
    surf_asphalt: "\u092A\u093F\u091A \u0938\u0921\u0915",
    surf_gravel: "\u0917\u094D\u0930\u093E\u092D\u0947\u0932",
    surf_mud: "\u0939\u093F\u0932\u094B \u092C\u093E\u091F\u094B",
    surf_broken: "\u092C\u093F\u0917\u094D\u0930\u0947\u0915\u094B \u092C\u093E\u091F\u094B",
    surf_snow: "\u0939\u093F\u0909\u0901 \u0938\u0921\u0915",
    surf_bridge: "\u092A\u0939\u093E\u0921\u0940 \u092A\u0941\u0932",
    surf_water: "\u0916\u094B\u0932\u093E \u0924\u0930\u094D\u0928\u0947",
    weather_clear: "\u0938\u092B\u093E \u092E\u094C\u0938\u092E",
    weather_cloudy: "\u092C\u093E\u0926\u0932",
    weather_fog: "\u0915\u0941\u0939\u093F\u0930\u094B",
    weather_light_rain: "\u0939\u0932\u094D\u0915\u093E \u0935\u0930\u094D\u0937\u093E",
    weather_heavy_rain: "\u092D\u093E\u0930\u0940 \u0935\u0930\u094D\u0937\u093E",
    weather_snow: "\u0939\u093F\u092E\u092A\u093E\u0924",
    graphicsLabel: "\u0917\u094D\u0930\u093E\u092B\u093F\u0915\u094D\u0938 \u0938\u094D\u0924\u0930",
    fpsLabel: "\u0932\u0915\u094D\u0937\u094D\u092F FPS",
    batteryLabel: "\u092C\u094D\u092F\u093E\u091F\u094D\u0930\u0940 \u092C\u091A\u0924 \u092E\u094B\u0921",
    transLabel: "\u0917\u093F\u092F\u0930 \u092A\u094D\u0930\u0923\u093E\u0932\u0940",
    steerLabel: "\u0938\u094D\u091F\u093F\u092F\u0930\u093F\u0919 \u092A\u094D\u0930\u0915\u093E\u0930",
    steerSensLabel: "\u0938\u094D\u091F\u093F\u092F\u0930\u093F\u0919 \u0938\u0902\u0935\u0947\u0926\u0928\u0936\u0940\u0932\u0924\u093E",
    camSensLabel: "\u0915\u094D\u092F\u093E\u092E\u0947\u0930\u093E \u0938\u0902\u0935\u0947\u0926\u0928\u0936\u0940\u0932\u0924\u093E",
    camFovLabel: "\u0915\u094D\u092F\u093E\u092E\u0947\u0930\u093E \u0926\u0943\u0937\u094D\u091F\u093F (FOV)",
    trafficLabel: "\u0935\u093F\u092A\u0930\u0940\u0924 \u091F\u094D\u0930\u093E\u092B\u093F\u0915 \u0918\u0928\u0924\u094D\u0935",
    traffic_off: "\u092C\u0928\u094D\u0926",
    traffic_low: "\u0915\u092E",
    traffic_medium: "\u092E\u0927\u094D\u092F\u092E",
    traffic_high: "\u0909\u091A\u094D\u091A",
    weatherLabel: "\u092A\u0939\u093E\u0921\u0940 \u092E\u094C\u0938\u092E",
    timeLabel: "\u0938\u092E\u092F",
    langLabel: "\u092D\u093E\u0937\u093E / Language",
    auto: "\u0905\u091F\u094B\u092E\u0947\u091F\u093F\u0915",
    manual: "\u092E\u094D\u092F\u093E\u0928\u0941\u0905\u0932",
    buttons: "\u0926\u093E\u092F\u093E\u0901 / \u092C\u093E\u092F\u093E\u0901 \u092C\u091F\u0928",
    wheel: "\u0938\u094D\u091F\u093F\u092F\u0930\u093F\u0919 \u0939\u094D\u0935\u093F\u0932",
    on: "\u0916\u0941\u0932\u093E",
    off: "\u092C\u0928\u094D\u0926",
    close: "\u092C\u0928\u094D\u0926 \u0917\u0930\u094D\u0928\u0941\u0939\u094B\u0938\u094D",
    fareCollected: "\u092D\u093E\u0921\u093E \u0909\u0920\u094D\u092F\u094B!",
    welcomeAnnouncement: "\u0928\u092E\u0938\u094D\u0915\u093E\u0930 \u092F\u093E\u0924\u094D\u0930\u0941 \u092E\u0939\u093E\u0928\u0941\u092D\u093E\u0935\u0939\u0930\u0942, \u0915\u0943\u092A\u092F\u093E \u0938\u093F\u091F \u092C\u0947\u0932\u094D\u091F \u092C\u093E\u0901\u0927\u094D\u0928\u0941\u0939\u094B\u0938\u094D\u0964",
    nextStopAnnouncement: "\u0905\u0930\u094D\u0915\u094B \u0938\u094D\u091F\u092A \u0928\u091C\u093F\u0915\u0948 \u0906\u090F\u0915\u094B \u091B\u0964 \u0915\u0943\u092A\u092F\u093E \u0924\u092F\u093E\u0930 \u0939\u0941\u0928\u0941\u0939\u094B\u0938\u094D\u0964",
    dangerAnnouncement: "\u092C\u093F\u0938\u094D\u0924\u093E\u0930\u0948 \u091A\u0932\u093E\u0909\u0928\u0941\u0939\u094B\u0938\u094D \u0926\u093E\u0907, \u092C\u093E\u091F\u094B \u0905\u092A\u094D\u0920\u094D\u092F\u093E\u0930\u094B \u091B!",
    boardingAnnouncement: "\u0906\u0909\u0928\u0941\u0939\u094B\u0938\u094D \u0906\u0909\u0928\u0941\u0939\u094B\u0938\u094D! \u0938\u093F\u091F \u0916\u093E\u0932\u0940 \u091B, \u091B\u093F\u091F\u094B \u091A\u0922\u094D\u0928\u0941\u0939\u094B\u0938\u094D!",
    needClutchMsg: "\u092E\u094D\u092F\u093E\u0928\u0941\u0905\u0932 \u0917\u093F\u092F\u0930 \u092C\u0926\u0932\u094D\u0928 \u0915\u094D\u0932\u091A (Shift) \u0925\u093F\u091A\u094D\u0928\u0941\u0939\u094B\u0938\u094D!",
    badShiftMsg: "\u092F\u094B \u0917\u093F\u092F\u0930 \u0932\u0917\u093E\u0909\u0928 \u0917\u0924\u093F \u0915\u092E \u0917\u0930\u094D\u0928\u0941\u0939\u094B\u0938\u094D!",
    yieldBridgeMsg: "\u090F\u0915\u0924\u0930\u094D\u092B\u0940 \u0938\u093E\u0901\u0918\u0941\u0930\u094B \u092A\u0941\u0932 \u2014 \u0935\u093F\u092A\u0930\u0940\u0924 \u0917\u093E\u0921\u0940\u0932\u093E\u0908 \u092C\u093E\u091F\u094B \u0926\u093F\u0928\u0941\u0939\u094B\u0938\u094D!",
    trafficCollisionMsg: "\u0935\u093F\u092A\u0930\u0940\u0924 \u0917\u093E\u0921\u0940\u0938\u0901\u0917 \u0920\u0915\u094D\u0915\u0930! \u0906\u092B\u094D\u0928\u094B \u0932\u0947\u0928\u092E\u093E \u091A\u0932\u093E\u0909\u0928\u0941\u0939\u094B\u0938\u094D!",
    speedLimitLabel: "\u0938\u0940\u092E\u093E",
    capacity: "\u0938\u093F\u091F",
    torque: "\u0936\u0915\u094D\u0924\u093F",
    offroad: "\u0905\u092B-\u0930\u094B\u0921",
    difficulty: "\u0915\u0920\u093F\u0928\u093E\u0907",
    stops: "\u0938\u094D\u091F\u092A"
  }
};
function t(lang, key) {
  return STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
}

// ../build/shims/audio.js
function clamp01(v) {
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
}
async function readSavedMute(key) {
  const val = await loadState(key, null);
  return typeof val === "boolean" ? val : null;
}
function writeSavedMute(key, muted) {
  void saveState(key, muted);
}
function createAudio(options = {}) {
  let bgmVolume = clamp01(options.bgmVolume ?? 0.5);
  let sfxVolume = clamp01(options.sfxVolume ?? 0.8);
  let muted = Boolean(options.muted ?? false);
  const muteStorageKey = options.muteStorageKey;
  const defaultSfxMinGapMs = Math.max(0, options.defaultSfxMinGapMs ?? 40);
  const now = options.now ?? (() => performance.now());
  let ctx = null;
  let masterGain = null;
  let bgmGain = null;
  let sfxGain = null;
  let disposed = false;
  let muteExplicitlySet = false;
  const rawBytes = /* @__PURE__ */ new Map();
  const decoded = /* @__PURE__ */ new Map();
  const pendingLoads = /* @__PURE__ */ new Map();
  const registeredKeys = /* @__PURE__ */ new Set();
  const pendingDecodes = /* @__PURE__ */ new Map();
  const lastSfxAt = /* @__PURE__ */ new Map();
  let currentBgm = null;
  let pendingBgm = null;
  let loadingBgmKey = null;
  let bgmGeneration = 0;
  if (muteStorageKey) {
    void readSavedMute(muteStorageKey).then((saved) => {
      if (!disposed && !muteExplicitlySet && saved !== null) {
        muted = saved;
        syncGains();
      }
    });
  }
  function syncGains() {
    if (masterGain) masterGain.gain.value = muted ? 0 : 1;
    if (bgmGain) bgmGain.gain.value = bgmVolume;
    if (sfxGain) sfxGain.gain.value = sfxVolume;
  }
  function ensureContext() {
    if (disposed) return null;
    if (ctx) return ctx;
    const ctor = options.createContext ?? (() => {
      const AudioCtx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AudioCtx) throw new Error("AudioContext unavailable");
      return new AudioCtx();
    });
    try {
      ctx = ctor();
      masterGain = ctx.createGain();
      bgmGain = ctx.createGain();
      sfxGain = ctx.createGain();
      bgmGain.connect(masterGain);
      sfxGain.connect(masterGain);
      masterGain.connect(ctx.destination);
      syncGains();
      return ctx;
    } catch {
      ctx = null;
      return null;
    }
  }
  async function fetchBytes(url) {
    try {
      const res = await fetch(String(url));
      if (!res.ok) return null;
      return await res.arrayBuffer();
    } catch {
      return null;
    }
  }
  async function resolveBuffer(keyOrUrl) {
    if (disposed) return null;
    const cached = decoded.get(keyOrUrl);
    if (cached) return cached;
    const inflight = pendingDecodes.get(keyOrUrl);
    if (inflight) return inflight;
    const task = (async () => {
      try {
        const pendingLoad = pendingLoads.get(keyOrUrl);
        if (pendingLoad) {
          await pendingLoad;
          if (disposed) return null;
          const afterLoad = decoded.get(keyOrUrl);
          if (afterLoad) return afterLoad;
        }
        const audioCtx = ensureContext();
        if (!audioCtx) return null;
        let bytes = rawBytes.get(keyOrUrl);
        if (!bytes) {
          if (registeredKeys.has(keyOrUrl)) return null;
          const fetched = await fetchBytes(keyOrUrl);
          if (!fetched || disposed) return null;
          bytes = fetched;
        }
        const buf = await audioCtx.decodeAudioData(bytes.slice(0));
        if (disposed) return null;
        rawBytes.delete(keyOrUrl);
        decoded.set(keyOrUrl, buf);
        return buf;
      } catch {
        rawBytes.delete(keyOrUrl);
        return null;
      } finally {
        pendingDecodes.delete(keyOrUrl);
      }
    })();
    pendingDecodes.set(keyOrUrl, task);
    return task;
  }
  function stopBgm(fadeMs = 0) {
    bgmGeneration++;
    pendingBgm = null;
    loadingBgmKey = null;
    if (!currentBgm) return;
    const active = currentBgm;
    currentBgm = null;
    try {
      if (fadeMs > 0 && ctx && active.gain.gain.linearRampToValueAtTime) {
        const t2 = ctx.currentTime;
        active.gain.gain.cancelScheduledValues?.(t2);
        active.gain.gain.setValueAtTime?.(active.gain.gain.value, t2);
        active.gain.gain.linearRampToValueAtTime(0, t2 + fadeMs / 1e3);
        active.source.stop(t2 + fadeMs / 1e3);
      } else {
        active.source.stop();
      }
    } catch {
    }
  }
  function startBgmNow(key, opts, gen) {
    loadingBgmKey = key;
    void resolveBuffer(key).then((buffer) => {
      if (gen === bgmGeneration && loadingBgmKey === key) {
        loadingBgmKey = null;
      }
      if (disposed || gen !== bgmGeneration || !buffer || !ctx || !bgmGain) {
        return;
      }
      if (ctx.state === "suspended") {
        pendingBgm = { key, opts };
        return;
      }
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      const targetVol = clamp01(opts.volume ?? 1);
      source.buffer = buffer;
      source.loop = opts.loop ?? true;
      source.connect(gain);
      gain.connect(bgmGain);
      const fadeMs = Math.max(0, opts.fadeMs ?? 0);
      if (fadeMs > 0 && gain.gain.linearRampToValueAtTime) {
        const t2 = ctx.currentTime;
        gain.gain.setValueAtTime?.(0, t2);
        gain.gain.linearRampToValueAtTime(targetVol, t2 + fadeMs / 1e3);
      } else {
        gain.gain.value = targetVol;
      }
      source.onended = () => {
        if (currentBgm?.source === source) {
          currentBgm = null;
        }
      };
      source.start();
      currentBgm = { key, source, gain };
    });
  }
  function playBgm(keyOrUrl, opts = {}) {
    if (disposed) return;
    if (currentBgm?.key === keyOrUrl || loadingBgmKey === keyOrUrl) return;
    stopBgm(opts.fadeMs ?? 0);
    const gen = ++bgmGeneration;
    const audioCtx = ensureContext();
    if (!audioCtx || audioCtx.state === "suspended") {
      pendingBgm = { key: keyOrUrl, opts };
      return;
    }
    startBgmNow(keyOrUrl, opts, gen);
  }
  async function unlock() {
    if (disposed) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") {
      try {
        await audioCtx.resume();
      } catch {
        return;
      }
    }
    if (audioCtx.state === "running") {
      abort.abort();
      if (pendingBgm && !disposed) {
        const { key, opts } = pendingBgm;
        pendingBgm = null;
        startBgmNow(key, opts, bgmGeneration);
      }
    }
  }
  const abort = new AbortController();
  const win = globalThis.window;
  if (win?.addEventListener) {
    const onGesture = () => {
      void unlock();
    };
    win.addEventListener("pointerdown", onGesture, { signal: abort.signal });
    win.addEventListener("keydown", onGesture, { signal: abort.signal });
  }
  return {
    get context() {
      return ctx;
    },
    get bgmGain() {
      return bgmGain;
    },
    get sfxGain() {
      return sfxGain;
    },
    unlock,
    async load(tracks) {
      if (disposed) return { loaded: [], failed: Object.keys(tracks) };
      const loaded = [];
      const failed = [];
      await Promise.all(
        Object.entries(tracks).map(([key, url]) => {
          registeredKeys.add(key);
          const task = (async () => {
            const bytes = await fetchBytes(url);
            if (!bytes || disposed) {
              failed.push(key);
              return;
            }
            if (ctx) {
              try {
                const buf = await ctx.decodeAudioData(bytes.slice(0));
                if (disposed) {
                  failed.push(key);
                  return;
                }
                decoded.set(key, buf);
                loaded.push(key);
                return;
              } catch {
                failed.push(key);
                return;
              }
            }
            rawBytes.set(key, bytes);
            loaded.push(key);
          })();
          const tracked = task.finally(() => {
            if (pendingLoads.get(key) === tracked) {
              pendingLoads.delete(key);
            }
          });
          pendingLoads.set(key, tracked);
          return tracked;
        })
      );
      return { loaded, failed };
    },
    playBgm,
    stopBgm,
    playSfx(keyOrUrl, opts = {}) {
      if (disposed || muted) return;
      const audioCtx = ensureContext();
      if (!audioCtx || audioCtx.state === "suspended" || !sfxGain) return;
      const minGap = opts.minGapMs ?? defaultSfxMinGapMs;
      const t2 = now();
      const prev = lastSfxAt.get(keyOrUrl);
      if (minGap > 0 && prev !== void 0 && t2 - prev < minGap) return;
      lastSfxAt.set(keyOrUrl, t2);
      void resolveBuffer(keyOrUrl).then((buffer) => {
        if (disposed || muted || !buffer || !ctx || !sfxGain) return;
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        const baseRate = opts.rate ?? 1;
        const jitter = opts.jitter ?? 0;
        if (source.playbackRate) {
          source.playbackRate.value = jitter > 0 ? Math.max(0.25, baseRate + (Math.random() * 2 - 1) * jitter) : baseRate;
        }
        gain.gain.value = clamp01(opts.volume ?? 1);
        source.connect(gain);
        gain.connect(sfxGain);
        source.start();
      });
    },
    setMuted(next) {
      muteExplicitlySet = true;
      muted = Boolean(next);
      syncGains();
      if (muteStorageKey) writeSavedMute(muteStorageKey, muted);
    },
    toggleMute() {
      muteExplicitlySet = true;
      muted = !muted;
      syncGains();
      if (muteStorageKey) writeSavedMute(muteStorageKey, muted);
      return muted;
    },
    isMuted: () => muted,
    setBgmVolume(volume) {
      bgmVolume = clamp01(volume);
      syncGains();
    },
    setSfxVolume(volume) {
      sfxVolume = clamp01(volume);
      syncGains();
    },
    dispose() {
      disposed = true;
      stopBgm();
      abort.abort();
      const toClose = ctx;
      ctx = null;
      masterGain = null;
      bgmGain = null;
      sfxGain = null;
      void toClose?.close?.().catch(() => {
      });
    }
  };
}

// src/audio.ts
var BusAudioSystem = class {
  audio;
  loaded = false;
  engineStarted = false;
  engineOsc1 = null;
  engineOsc2 = null;
  engineGain = null;
  engineFilter = null;
  rainGain = null;
  rainFilter = null;
  windGain = null;
  lastVoiceTime = 0;
  constructor(bgmVol = 0.45, sfxVol = 0.8) {
    this.audio = createAudio({
      bgmVolume: bgmVol,
      sfxVolume: sfxVol,
      muteStorageKey: "himalayan_bus_mute",
      defaultSfxMinGapMs: 80
    });
  }
  async init() {
    if (this.loaded) return;
    this.loaded = true;
    await this.audio.load({
      bgm: "assets/audio/himalayan_bgm.mp3",
      horn: "assets/audio/sfx_horn.wav",
      gear: "assets/audio/sfx_gear.wav",
      door: "assets/audio/sfx_door.wav",
      crash: "assets/audio/sfx_crash.wav",
      cash: "assets/audio/sfx_cash.wav",
      click: "assets/audio/sfx_click.wav",
      brake: "assets/audio/sfx_brake.wav",
      vo_welcome: "assets/audio/vo_welcome.mp3",
      vo_next_stop: "assets/audio/vo_next_stop.mp3",
      vo_fare: "assets/audio/vo_fare.mp3",
      vo_danger: "assets/audio/vo_danger.mp3",
      vo_boarding: "assets/audio/vo_boarding.mp3",
      vo_headlights: "assets/audio/vo_headlights.mp3"
    });
  }
  unlockAndStart() {
    this.audio.unlock();
    this.audio.playBgm("bgm", { loop: true, volume: 0.72, fadeMs: 600 });
    this.startEngineSynth();
  }
  startEngineSynth() {
    if (this.engineStarted) return;
    const ctx = this.audio.context;
    const sfxBus = this.audio.sfxGain;
    if (!ctx || !sfxBus) return;
    this.engineStarted = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 180;
    filter.Q.value = 2.4;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const osc1 = ctx.createOscillator();
    osc1.type = "sawtooth";
    osc1.frequency.value = 40;
    const osc2 = ctx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.value = 80;
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(sfxBus);
    osc1.start();
    osc2.start();
    this.engineOsc1 = osc1;
    this.engineOsc2 = osc2;
    this.engineFilter = filter;
    this.engineGain = gain;
    const bufLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = "bandpass";
    rainFilter.frequency.value = 950;
    rainFilter.Q.value = 0.65;
    const rGain = ctx.createGain();
    rGain.gain.value = 0;
    noiseSrc.connect(rainFilter);
    rainFilter.connect(rGain);
    rGain.connect(sfxBus);
    noiseSrc.start();
    this.rainFilter = rainFilter;
    this.rainGain = rGain;
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "lowpass";
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.2;
    const wGain = ctx.createGain();
    wGain.gain.value = 0;
    windSrc.connect(windFilter);
    windFilter.connect(wGain);
    wGain.connect(sfxBus);
    windSrc.start();
    this.windGain = wGain;
  }
  updateEngine(rpm, throttle, speedKmh, isElectric, enginePitch, weather, nearRiver, active) {
    const ctx = this.audio.context;
    if (!ctx || !this.engineOsc1 || !this.engineOsc2 || !this.engineGain || !this.engineFilter) return;
    const now = ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.12);
      if (this.rainGain) this.rainGain.gain.setTargetAtTime(0, now, 0.15);
      if (this.windGain) this.windGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }
    const rpmNorm = Math.max(0, Math.min(1, (rpm - 650) / 2600));
    const baseFreq = (isElectric ? 115 + rpmNorm * 340 : 32 + rpmNorm * 94) * enginePitch;
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * (isElectric ? 1.5 : 2.02), now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(
      isElectric ? 380 + rpmNorm * 650 : 115 + rpmNorm * 430 + throttle * 190,
      now,
      0.08
    );
    const targetGain = isElectric ? 0.04 + rpmNorm * 0.055 : 0.075 + throttle * 0.085 + rpmNorm * 0.06;
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);
    if (this.rainGain && this.rainFilter) {
      const isHeavy = weather === "heavy_rain";
      const isLight = weather === "light_rain";
      const rainAmt = isHeavy ? 0.11 : isLight ? 0.055 : weather === "snow" ? 0.028 : 0;
      const roadNoise = Math.min(0.085, speedKmh / 95 * 0.055);
      this.rainFilter.frequency.setTargetAtTime(isHeavy ? 1250 : 880, now, 0.2);
      this.rainGain.gain.setTargetAtTime(roadNoise + rainAmt, now, 0.2);
    }
    if (this.windGain) {
      const windBase = 0.022 + speedKmh / 110 * 0.032 + (nearRiver ? 0.065 : 0) + (weather === "snow" ? 0.03 : 0);
      this.windGain.gain.setTargetAtTime(windBase, now, 0.25);
    }
  }
  playHorn(rate = 1) {
    this.audio.playSfx("horn", { volume: 0.9, rate, minGapMs: 380 });
  }
  playGear() {
    this.audio.playSfx("gear", { volume: 0.65, jitter: 0.06, minGapMs: 120 });
  }
  playBrakeHiss() {
    this.audio.playSfx("brake", { volume: 0.55, jitter: 0.08, minGapMs: 650 });
  }
  playDoor() {
    this.audio.playSfx("door", { volume: 0.75, minGapMs: 300 });
  }
  playCrash(intensity = 1) {
    this.audio.playSfx("crash", { volume: Math.min(1, 0.45 + intensity * 0.55), jitter: 0.08, minGapMs: 280 });
  }
  playCash() {
    this.audio.playSfx("cash", { volume: 0.85, minGapMs: 250 });
  }
  playClick() {
    this.audio.playSfx("click", { volume: 0.5, minGapMs: 60 });
  }
  playVoice(key) {
    const now = performance.now();
    if (now - this.lastVoiceTime < 3500) return;
    this.lastVoiceTime = now;
    this.audio.playSfx(key, { volume: 0.95, minGapMs: 2e3 });
  }
  setVolumes(bgm, sfx) {
    this.audio.setBgmVolume(bgm);
    this.audio.setSfxVolume(sfx);
  }
  toggleMute() {
    return this.audio.toggleMute();
  }
  isMuted() {
    return this.audio.isMuted();
  }
  suspend() {
    this.audio.context?.suspend().catch(() => {
    });
  }
  resume() {
    this.audio.context?.resume().catch(() => {
    });
  }
};

// src/world.ts
import * as THREE from "three";

// src/npc.ts
var STRIDE_M = 1.4;
var LEG_SWING_RAD = 0.42;
var ARM_SWING_RAD = 0.3;
var BOB_M = 0.035;
function pingPong(distance, range) {
  if (!(range > 0)) return { offset: 0, dir: 1 };
  const period = 4 * range;
  const d = (distance % period + period) % period;
  if (d < 2 * range) return { offset: -range + d, dir: 1 };
  return { offset: range - (d - 2 * range), dir: -1 };
}
function walkPose(distance) {
  const phase = distance / STRIDE_M * 2 * Math.PI;
  const s = Math.sin(phase);
  return {
    legSwing: s * LEG_SWING_RAD,
    armSwing: -s * ARM_SWING_RAD,
    bob: Math.abs(s) * BOB_M
  };
}

// src/world.ts
var VILLAGER_VIEW_DIST_M = 160;
var EXHAUST_IDLE_COLOR = new THREE.Color("#a5abb3");
var EXHAUST_LOAD_COLOR = new THREE.Color("#4b4f56");
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t2 = Math.imul(a ^ a >>> 15, 1 | a);
    t2 = t2 + Math.imul(t2 ^ t2 >>> 7, 61 | t2) ^ t2;
    return ((t2 ^ t2 >>> 14) >>> 0) / 4294967296;
  };
}
function ridgeNoise(x, z, seed) {
  const n1 = 1 - Math.abs(Math.sin(x * 85e-4 + seed) * Math.cos(z * 75e-4 - seed * 0.7));
  const n2 = 1 - Math.abs(Math.sin(x * 0.021 - z * 0.017 + seed * 1.9));
  const n3 = Math.sin(x * 0.048 + z * 0.041) * 0.5 + 0.5;
  return n1 * n1 * 0.58 + n2 * n2 * 0.3 + n3 * 0.12;
}
var NepalWorld = class {
  group = new THREE.Group();
  route;
  curve;
  totalLength;
  samples = [];
  busStops = [];
  petrolPumps = [];
  landslides = [];
  bridges = [];
  potholesS = [];
  bridgeMidPoint = null;
  roadHalfWidth;
  asphaltMat;
  gravelMat;
  brokenMat;
  snowMat;
  terrainMat;
  sharedMaterials = [];
  waterUniforms = { uTime: { value: 0 } };
  windUniforms = { uTime: { value: 0 } };
  skyUniforms = {
    uZenith: { value: new THREE.Color("#20508c") },
    uHorizon: { value: new THREE.Color("#b6d4ec") },
    uGround: { value: new THREE.Color("#2c3c36") },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.5).normalize() },
    uSunColor: { value: new THREE.Color("#fff4d8") },
    uNightFactor: { value: 0 }
  };
  skyDome;
  cloudGroup = new THREE.Group();
  rainPoints = null;
  rainPositions = null;
  snowPoints = null;
  snowPositions = null;
  dustPoints = null;
  dustPositions = null;
  dustVelocities = null;
  dustLife = null;
  dustCursor = 0;
  exhaustPoints = null;
  exhaustPositions = null;
  exhaustVelocities = null;
  exhaustLife = null;
  exhaustCursor = 0;
  exhaustAcc = 0;
  exhaustMat = null;
  villagers = [];
  colliders = [];
  bodies = [];
  rapierWorld;
  RAPIER;
  sunLight;
  fillLight;
  hemiLight;
  fog;
  constructor(scene, RAPIER2, rapierWorld, route, textures, propsGltf, lights) {
    this.RAPIER = RAPIER2;
    this.rapierWorld = rapierWorld;
    this.route = route;
    this.sunLight = lights.sun;
    this.fillLight = lights.fill;
    this.hemiLight = lights.hemi;
    this.fog = lights.fog;
    this.roadHalfWidth = route.difficulty >= 4 ? 4.55 : 5.4;
    this.asphaltMat = new THREE.MeshStandardMaterial({
      map: textures.asphalt,
      normalMap: textures.asphaltNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: textures.asphaltRough,
      roughness: 0.72,
      metalness: 0.06
    });
    this.gravelMat = new THREE.MeshStandardMaterial({
      map: textures.gravel,
      normalMap: textures.gravelNormal,
      normalScale: new THREE.Vector2(1, 1),
      roughnessMap: textures.gravelRough,
      roughness: 0.92,
      metalness: 0.02
    });
    this.brokenMat = new THREE.MeshStandardMaterial({
      map: textures.broken,
      normalMap: textures.gravelNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.88,
      metalness: 0.03
    });
    this.snowMat = new THREE.MeshStandardMaterial({
      map: textures.snow,
      normalMap: textures.gravelNormal,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.65,
      metalness: 0.08
    });
    this.terrainMat = new THREE.MeshStandardMaterial({
      map: textures.terrain,
      normalMap: textures.terrainNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.terrainRough,
      vertexColors: true,
      roughness: 0.93,
      metalness: 0,
      side: THREE.DoubleSide
    });
    this.sharedMaterials.push(this.asphaltMat, this.gravelMat, this.brokenMat, this.snowMat, this.terrainMat);
    const rng = mulberry32(route.seed);
    const controlPts = [];
    const numCtrl = 30;
    const stepLen = route.distanceM / (numCtrl - 1);
    let cx = 0;
    let cy = 14;
    let cz = 0;
    let heading = 0;
    for (let i = 0; i < numCtrl; i++) {
      controlPts.push(new THREE.Vector3(cx, cy, cz));
      const prog = i / (numCtrl - 1);
      if (i >= 2) {
        const turnScale = 0.24 + route.hairpins / 12 * 0.48;
        const wave = Math.sin(prog * Math.PI * (2.6 + route.hairpins * 0.48) + route.seed * 0.1);
        heading += wave * turnScale + (rng() - 0.5) * 0.2;
        heading = Math.max(-1.12, Math.min(1.12, heading));
      }
      let dy = 0;
      if (i === 0 || i === 1) {
        dy = 0.35;
      } else if (prog >= 0.41 && prog <= 0.52) {
        dy = -0.35 * Math.sin((prog - 0.41) / 0.11 * Math.PI);
      } else if (prog >= 0.26 && prog <= 0.34) {
        dy = 0.2;
      } else if (prog >= 0.7 && prog <= 0.77) {
        dy = -0.25;
      } else if (prog < 0.41) {
        dy = route.elevationGain / (numCtrl * 0.34) * (0.75 + rng() * 0.55);
      } else if (prog < 0.7) {
        dy = route.elevationGain / (numCtrl * 0.38) * (0.65 + rng() * 0.65);
      } else {
        dy = -(route.elevationGain / (numCtrl * 0.3)) * (0.85 + rng() * 0.45);
      }
      cx += Math.sin(heading) * stepLen;
      cz += Math.cos(heading) * stepLen;
      cy = Math.max(8, cy + dy);
    }
    this.curve = new THREE.CatmullRomCurve3(controlPts, false, "catmullrom", 0.45);
    this.totalLength = this.curve.getLength();
    const bridgeDefs = [
      {
        startT: 0.27,
        endT: 0.32,
        type: route.difficulty <= 2 ? "concrete" : "steel",
        halfWidth: route.difficulty <= 2 ? 4.6 : 4.1,
        isSingleLane: false
      },
      {
        startT: 0.43,
        endT: 0.5,
        type: "suspension",
        halfWidth: 3.85,
        isSingleLane: false
      }
    ];
    if (route.difficulty >= 2) {
      bridgeDefs.push({
        startT: 0.71,
        endT: 0.76,
        type: "single_lane",
        halfWidth: 2.85,
        isSingleLane: true
      });
    }
    const sampleCount = Math.floor(this.totalLength / 4);
    for (let i = 0; i <= sampleCount; i++) {
      const t2 = i / sampleCount;
      const point = this.curve.getPointAt(t2);
      const tangent = this.curve.getTangentAt(t2).normalize();
      const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), tangent).normalize();
      const gradeDeg = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(tangent.y, -0.5, 0.5)));
      let surface;
      let bridgeType = null;
      let isSingleLaneBridge = false;
      let sampleHalfW = this.roadHalfWidth;
      const activeBridge = bridgeDefs.find((b) => t2 >= b.startT && t2 <= b.endT);
      if (activeBridge) {
        surface = "bridge";
        bridgeType = activeBridge.type;
        isSingleLaneBridge = activeBridge.isSingleLane;
        sampleHalfW = activeBridge.halfWidth;
      } else if (route.hasRiverCrossing && t2 >= 0.62 && t2 <= 0.65) {
        surface = "water";
      } else {
        const mixIdx = Math.min(route.surfaceMix.length - 1, Math.floor(t2 * route.surfaceMix.length));
        surface = route.surfaceMix[mixIdx];
        if (route.difficulty >= 3 && t2 > 0.14 && t2 < 0.9) {
          const narrowWave = Math.sin(t2 * Math.PI * 6) * 0.55;
          sampleHalfW = Math.max(3.65, this.roadHalfWidth - 0.45 + narrowWave);
        }
      }
      for (const b of bridgeDefs) {
        if (b.isSingleLane) {
          const margin = 0.015;
          if (t2 >= b.startT - margin && t2 < b.startT) {
            const k = (t2 - (b.startT - margin)) / margin;
            sampleHalfW = THREE.MathUtils.lerp(sampleHalfW, b.halfWidth, k);
          } else if (t2 > b.endT && t2 <= b.endT + margin) {
            const k = 1 - (t2 - b.endT) / margin;
            sampleHalfW = THREE.MathUtils.lerp(sampleHalfW, b.halfWidth, k);
          }
        }
      }
      let speedLimitKmh = 60;
      if (isSingleLaneBridge) speedLimitKmh = 20;
      else if (surface === "bridge") speedLimitKmh = 30;
      else if (surface === "mud" || surface === "snow" || surface === "water") speedLimitKmh = 25;
      else if (surface === "gravel" || surface === "broken") speedLimitKmh = 40;
      else if (Math.abs(gradeDeg) > 6.5 || sampleHalfW < 4.2) speedLimitKmh = 35;
      else if (route.difficulty === 1) speedLimitKmh = 70;
      this.samples.push({
        s: t2 * this.totalLength,
        t: t2,
        point,
        tangent,
        right,
        surface,
        gradeDeg,
        roadHalfWidth: sampleHalfW,
        speedLimitKmh,
        bridgeType,
        isSingleLaneBridge
      });
    }
    for (const b of bridgeDefs) {
      const midIdx = Math.floor((b.startT + b.endT) * 0.5 * (this.samples.length - 1));
      const midSmp = this.samples[midIdx];
      this.bridges.push({
        type: b.type,
        startS: b.startT * this.totalLength,
        endS: b.endT * this.totalLength,
        startT: b.startT,
        endT: b.endT,
        halfWidth: b.halfWidth,
        isSingleLane: b.isSingleLane,
        midPoint: midSmp.point.clone(),
        warned: false
      });
    }
    for (let i = 10; i < this.samples.length - 10; i += 6) {
      const smp = this.samples[i];
      if ((smp.surface === "gravel" || smp.surface === "mud" || smp.surface === "broken") && rng() < 0.48) {
        this.potholesS.push(smp.s);
      }
    }
    this.buildSkyAndClouds(rng);
    this.buildRoadAndTerrain();
    this.buildHimalayanRange(rng);
    this.buildRiverBridgeAndWaterfall();
    this.buildPropsAndZones(propsGltf, rng);
    this.buildParticleSystems();
    scene.add(this.group);
  }
  buildSkyAndClouds(rng) {
    const skyGeo = new THREE.SphereGeometry(1350, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uNightFactor;
        varying vec3 vDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -1.0, 1.0);
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(max(h, 1e-4), 0.52))
            : mix(uHorizon, uGround, pow(max(-h, 1e-4), 0.45));

          // Sun disc & warm atmospheric halo
          float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunAmt, 14.0) * 0.28 * (1.0 - uNightFactor);
          col += uSunColor * smoothstep(0.996, 0.9992, sunAmt) * 1.4 * (1.0 - uNightFactor);

          // Subtle stars at night
          if (uNightFactor > 0.1 && h > 0.08) {
            vec2 starUv = floor(d.xz / max(h, 0.15) * 95.0);
            float st = step(0.993, hash(starUv));
            col += vec3(0.85, 0.92, 1.0) * st * uNightFactor * smoothstep(0.08, 0.35, h);
          }

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.group.add(this.skyDome);
    const cloudGeo = new THREE.SphereGeometry(1, 9, 6);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: "#f5f8fc",
      roughness: 0.96,
      metalness: 0,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    const center = this.samples[Math.floor(this.samples.length * 0.5)].point;
    for (let i = 0; i < 16; i++) {
      const cluster = new THREE.Group();
      const ang = rng() * Math.PI * 2;
      const dist = 160 + rng() * 680;
      cluster.position.set(
        center.x + Math.cos(ang) * dist,
        center.y + 145 + rng() * 95,
        center.z + Math.sin(ang) * dist
      );
      const puffs = 3 + Math.floor(rng() * 2);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(cloudGeo, cloudMat);
        const sx = 28 + rng() * 38;
        const sy = 12 + rng() * 14;
        const sz = 22 + rng() * 30;
        puff.scale.set(sx, sy, sz);
        puff.position.set((p - 1.2) * 26 + (rng() - 0.5) * 14, (rng() - 0.5) * 8, (rng() - 0.5) * 18);
        cluster.add(puff);
      }
      this.cloudGroup.add(cluster);
    }
    this.group.add(this.cloudGroup);
  }
  buildRoadAndTerrain() {
    const N = this.samples.length;
    const hw = this.roadHalfWidth;
    const isSnowyRoute = Boolean(this.route.isSnowy);
    const bucketPos = {
      asphalt: [],
      gravel: [],
      broken: [],
      snow: []
    };
    const bucketUv = {
      asphalt: [],
      gravel: [],
      broken: [],
      snow: []
    };
    const colVerts = [];
    const colIndices = [];
    const terrVerts = [];
    const terrUvs = [];
    const terrCols = [];
    const terrIndices = [];
    const profileOffsets = [-82, -38, -13, -hw - 0.85, hw + 0.85, 13, 40, 86];
    const profileCols = profileOffsets.length;
    for (let i = 0; i < N; i++) {
      const smp = this.samples[i];
      const p = smp.point;
      const r = smp.right;
      const shw = smp.roadHalfWidth;
      const vCoord = smp.s * 0.12;
      const cOffs = [
        { d: -shw - 2.2, dy: 0.85 },
        { d: -shw, dy: 0 },
        { d: shw, dy: 0 },
        { d: shw + 2.2, dy: 1.75 }
      ];
      for (const co of cOffs) {
        colVerts.push(p.x + r.x * co.d, p.y + co.dy, p.z + r.z * co.d);
      }
      const rowProfileOffsets = [-82, -38, -13, -shw - 0.85, shw + 0.85, 13, 40, 86];
      for (let j = 0; j < profileCols; j++) {
        const d = rowProfileOffsets[j];
        let dy = -0.18;
        const col2 = new THREE.Color("#3b6d34");
        const wave = Math.sin(smp.s * 0.032 + j * 1.4) * 3.8 + Math.cos(smp.s * 0.075 - j) * 1.4;
        if (j === 0) {
          dy = -38 + wave;
          col2.set(isSnowyRoute ? "#596b6e" : "#26492a");
        } else if (j === 1) {
          dy = -18 + Math.floor(wave * 0.4) * 1.6;
          col2.set(isSnowyRoute ? "#7d8c92" : "#3d6e35");
        } else if (j === 2) {
          dy = -4.2 + wave * 0.25;
          col2.set(isSnowyRoute ? "#a9b7bf" : "#586644");
        } else if (j === 3 || j === 4) {
          dy = -0.22;
          col2.set(isSnowyRoute ? "#bfc8cf" : "#5a554a");
        } else if (j === 5) {
          dy = 5.2 + Math.abs(wave) * 0.65;
          col2.set(isSnowyRoute ? "#8e989f" : "#656056");
        } else if (j === 6) {
          dy = 22 + Math.floor(Math.sin(smp.s * 0.048) * 2.5) * 2.1;
          col2.set(isSnowyRoute ? "#cfd9e0" : "#3d6c35");
        } else {
          dy = 50 + wave * 2.6;
          col2.set(isSnowyRoute ? "#e8f0f6" : "#526549");
        }
        if (smp.surface === "bridge" && (j === 3 || j === 4)) {
          dy = -9.5;
        }
        terrVerts.push(p.x + r.x * d, p.y + dy, p.z + r.z * d);
        terrUvs.push((d + 90) * 0.045, smp.s * 0.045);
        terrCols.push(col2.r, col2.g, col2.b);
      }
      if (i < N - 1) {
        const next = this.samples[i + 1];
        const p1 = next.point;
        const r1 = next.right;
        const shw1 = next.roadHalfWidth;
        const vCoord1 = next.s * 0.12;
        const l0x = p.x - r.x * shw, l0y = p.y, l0z = p.z - r.z * shw;
        const r0x = p.x + r.x * shw, r0y = p.y, r0z = p.z + r.z * shw;
        const l1x = p1.x - r1.x * shw1, l1y = p1.y, l1z = p1.z - r1.z * shw1;
        const r1x = p1.x + r1.x * shw1, r1y = p1.y, r1z = p1.z + r1.z * shw1;
        let bucket = "gravel";
        if (smp.surface === "asphalt" || smp.surface === "bridge" && smp.bridgeType !== "single_lane") bucket = "asphalt";
        else if (smp.surface === "broken" || smp.bridgeType === "single_lane") bucket = "broken";
        else if (smp.surface === "snow") bucket = "snow";
        bucketPos[bucket].push(l0x, l0y, l0z, l1x, l1y, l1z, r0x, r0y, r0z);
        bucketUv[bucket].push(0, vCoord, 0, vCoord1, 1, vCoord);
        bucketPos[bucket].push(r0x, r0y, r0z, l1x, l1y, l1z, r1x, r1y, r1z);
        bucketUv[bucket].push(1, vCoord, 0, vCoord1, 1, vCoord1);
        const baseC = i * 4;
        const nextC = (i + 1) * 4;
        for (let k = 0; k < 3; k++) {
          colIndices.push(baseC + k, nextC + k, baseC + k + 1);
          colIndices.push(baseC + k + 1, nextC + k, nextC + k + 1);
        }
        const baseT = i * profileCols;
        const nextT = (i + 1) * profileCols;
        for (let k = 0; k < profileCols - 1; k++) {
          terrIndices.push(baseT + k, nextT + k, baseT + k + 1);
          terrIndices.push(baseT + k + 1, nextT + k, nextT + k + 1);
        }
      }
    }
    const matMap = {
      asphalt: this.asphaltMat,
      gravel: this.gravelMat,
      broken: this.brokenMat,
      snow: this.snowMat
    };
    for (const key of ["asphalt", "gravel", "broken", "snow"]) {
      if (bucketPos[key].length > 0) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(bucketPos[key], 3));
        geo.setAttribute("uv", new THREE.Float32BufferAttribute(bucketUv[key], 2));
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, matMap[key]);
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    }
    const tGeo = new THREE.BufferGeometry();
    tGeo.setAttribute("position", new THREE.Float32BufferAttribute(terrVerts, 3));
    tGeo.setAttribute("uv", new THREE.Float32BufferAttribute(terrUvs, 2));
    tGeo.setAttribute("color", new THREE.Float32BufferAttribute(terrCols, 3));
    tGeo.setIndex(terrIndices);
    tGeo.computeVertexNormals();
    const tMesh = new THREE.Mesh(tGeo, this.terrainMat);
    tMesh.receiveShadow = true;
    this.group.add(tMesh);
    const centerSmp = this.samples[Math.floor(this.samples.length * 0.5)].point;
    const valleyGeo = new THREE.PlaneGeometry(2600, 2600);
    valleyGeo.rotateX(-Math.PI / 2);
    const valleyMat = new THREE.MeshStandardMaterial({
      color: isSnowyRoute ? "#495a63" : "#26442f",
      roughness: 0.96
    });
    const valleyFloor = new THREE.Mesh(valleyGeo, valleyMat);
    valleyFloor.position.set(centerSmp.x, -30, centerSmp.z);
    this.group.add(valleyFloor);
    const postGeo = new THREE.BoxGeometry(0.26, 0.94, 0.26);
    const postMat = new THREE.MeshStandardMaterial({ color: "#e6e3da", roughness: 0.65 });
    const hazardPostMat = new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.48 });
    const railGeo = new THREE.BoxGeometry(0.12, 0.32, 4.3);
    const railMat = new THREE.MeshStandardMaterial({ color: "#b4bcc6", roughness: 0.42, metalness: 0.68 });
    const postMats = [];
    const hazardMats = [];
    const railMats = [];
    const dummy = new THREE.Object3D();
    for (let i = 2; i < N - 2; i += 2) {
      const smp = this.samples[i];
      if (smp.surface === "bridge") continue;
      const shw = smp.roadHalfWidth;
      const gx = smp.point.x - smp.right.x * (shw + 0.38);
      const gy = smp.point.y + 0.44;
      const gz = smp.point.z - smp.right.z * (shw + 0.38);
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(0, Math.atan2(smp.tangent.x, smp.tangent.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      const exposedCliff = this.route.difficulty >= 3 && (i % 14 >= 8 && i % 14 <= 12) || smp.surface === "mud" && i % 8 >= 4;
      if (exposedCliff) {
        if (i % 4 === 0) hazardMats.push(dummy.matrix.clone());
      } else {
        postMats.push(dummy.matrix.clone());
        if (i % 2 === 0 && i < N - 3) {
          dummy.position.set(gx, gy + 0.16, gz);
          dummy.updateMatrix();
          railMats.push(dummy.matrix.clone());
        }
      }
    }
    if (postMats.length > 0) {
      const postInst = new THREE.InstancedMesh(postGeo, postMat, postMats.length);
      postMats.forEach((m, idx) => postInst.setMatrixAt(idx, m));
      postInst.instanceMatrix.needsUpdate = true;
      this.group.add(postInst);
    }
    if (hazardMats.length > 0) {
      const hazInst = new THREE.InstancedMesh(postGeo, hazardPostMat, hazardMats.length);
      hazardMats.forEach((m, idx) => hazInst.setMatrixAt(idx, m));
      hazInst.instanceMatrix.needsUpdate = true;
      this.group.add(hazInst);
    }
    if (railMats.length > 0) {
      const railInst = new THREE.InstancedMesh(railGeo, railMat, railMats.length);
      railMats.forEach((m, idx) => railInst.setMatrixAt(idx, m));
      railInst.instanceMatrix.needsUpdate = true;
      this.group.add(railInst);
    }
    const rb = this.rapierWorld.createRigidBody(this.RAPIER.RigidBodyDesc.fixed());
    const colDesc = this.RAPIER.ColliderDesc.trimesh(new Float32Array(colVerts), new Uint32Array(colIndices)).setFriction(0).setRestitution(0.05);
    const col = this.rapierWorld.createCollider(colDesc, rb);
    this.bodies.push(rb);
    this.colliders.push(col);
  }
  buildHimalayanRange(rng) {
    const center = this.samples[Math.floor(this.samples.length * 0.5)].point;
    const rangeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02
    });
    const rings = [
      { innerR: 290, outerR: 620, maxH: 210, baseY: -35, snowLine: 0.68, segA: 128, segR: 16 },
      { innerR: 540, outerR: 1120, maxH: 430, baseY: -45, snowLine: 0.52, segA: 144, segR: 20 }
    ];
    for (let ringIdx = 0; ringIdx < rings.length; ringIdx++) {
      const cfg = rings[ringIdx];
      const verts = [];
      const cols = [];
      const indices = [];
      const cSnow = new THREE.Color("#eef5fc");
      const cRock = new THREE.Color("#5a626e");
      const cMid = new THREE.Color("#3e5746");
      const cFoot = new THREE.Color("#2a4538");
      const tmp = new THREE.Color();
      for (let r = 0; r <= cfg.segR; r++) {
        const rn = r / cfg.segR;
        const radius = THREE.MathUtils.lerp(cfg.innerR, cfg.outerR, rn);
        const envelope = Math.sin(rn * Math.PI);
        for (let a = 0; a <= cfg.segA; a++) {
          const ang = a / cfg.segA * Math.PI * 2;
          const wx = center.x + Math.cos(ang) * radius;
          const wz = center.z + Math.sin(ang) * radius;
          const n = ridgeNoise(wx, wz, this.route.seed * 0.13 + ringIdx * 7.3);
          const peakMod = 0.65 + 0.35 * Math.sin(ang * (5 + ringIdx * 3) + rng() * 0.02);
          const elev = envelope * n * peakMod * cfg.maxH;
          const wy = cfg.baseY + elev;
          verts.push(wx, wy, wz);
          const hNorm = elev / cfg.maxH;
          if (hNorm > cfg.snowLine) {
            const sBlend = Math.min(1, (hNorm - cfg.snowLine) / 0.18);
            tmp.copy(cRock).lerp(cSnow, sBlend);
          } else if (hNorm > cfg.snowLine * 0.55) {
            const rBlend = (hNorm - cfg.snowLine * 0.55) / (cfg.snowLine * 0.45);
            tmp.copy(cMid).lerp(cRock, rBlend);
          } else {
            const fBlend = hNorm / Math.max(0.01, cfg.snowLine * 0.55);
            tmp.copy(cFoot).lerp(cMid, fBlend);
          }
          cols.push(tmp.r, tmp.g, tmp.b);
        }
      }
      const stride = cfg.segA + 1;
      for (let r = 0; r < cfg.segR; r++) {
        for (let a = 0; a < cfg.segA; a++) {
          const i0 = r * stride + a;
          const i1 = i0 + 1;
          const i2 = i0 + stride;
          const i3 = i2 + 1;
          indices.push(i0, i2, i1);
          indices.push(i1, i2, i3);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, rangeMat);
      this.group.add(mesh);
    }
  }
  buildRiverBridgeAndWaterfall() {
    if (this.bridges.length === 0) return;
    const waterMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.waterUniforms.uTime,
        uDeep: { value: new THREE.Color("#105a6d") },
        uFoam: { value: new THREE.Color("#bde7f2") }
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.y += sin(p.x * 0.25 + uTime * 2.4) * 0.16 + cos(p.z * 0.22 + uTime * 1.9) * 0.14;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uDeep;
        uniform vec3 uFoam;
        varying vec2 vUv;
        void main() {
          float ripple = sin(vUv.x * 52.0 + uTime * 3.8) * cos(vUv.y * 30.0 - uTime * 2.6);
          float foam = smoothstep(0.58, 0.90, ripple);
          vec3 col = mix(uDeep, uFoam, foam * 0.58);
          gl_FragColor = vec4(col, 0.92);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true
    });
    const towerMat = new THREE.MeshStandardMaterial({ color: "#c43e2b", roughness: 0.46, metalness: 0.48 });
    const steelMat = new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.48, metalness: 0.68 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: "#9ca3af", roughness: 0.88, metalness: 0.04 });
    const timberMat = new THREE.MeshStandardMaterial({ color: "#6b4c35", roughness: 0.9, metalness: 0.02 });
    const cableMat = new THREE.MeshStandardMaterial({ color: "#2b3038", roughness: 0.55, metalness: 0.72 });
    const hazardMat = new THREE.MeshStandardMaterial({ color: "#f59e0b", roughness: 0.45 });
    const riverGeo = new THREE.PlaneGeometry(340, 82, 20, 10);
    riverGeo.rotateX(-Math.PI / 2);
    for (const bz of this.bridges) {
      const bSamples = this.samples.filter((s) => s.t >= bz.startT && s.t <= bz.endT);
      if (bSamples.length < 3) continue;
      const start = bSamples[0];
      const mid = bSamples[Math.floor(bSamples.length / 2)];
      const end = bSamples[bSamples.length - 1];
      const hw = bz.halfWidth + 0.35;
      const river = new THREE.Mesh(riverGeo, waterMat);
      river.position.set(mid.point.x, mid.point.y - 9.8, mid.point.z);
      river.rotation.y = Math.atan2(mid.tangent.x, mid.tangent.z);
      this.group.add(river);
      if (bz.type === "suspension") {
        this.bridgeMidPoint = mid.point.clone();
        const wfMat = new THREE.ShaderMaterial({
          uniforms: { uTime: this.waterUniforms.uTime },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uTime;
            varying vec2 vUv;
            void main() {
              float stream = sin(vUv.x * 26.0) * 0.5 + 0.5;
              float fall = sin(vUv.y * 28.0 + uTime * 9.5) * 0.5 + 0.5;
              float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
              float foam = mix(0.55, 1.0, stream * fall);
              vec3 col = mix(vec3(0.55, 0.82, 0.92), vec3(0.95, 0.98, 1.0), foam);
              gl_FragColor = vec4(col, edge * 0.84);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `
        });
        const wfGeo = new THREE.PlaneGeometry(8.5, 42, 4, 8);
        const waterfall = new THREE.Mesh(wfGeo, wfMat);
        waterfall.position.set(
          mid.point.x + mid.right.x * 46,
          mid.point.y + 11,
          mid.point.z + mid.right.z * 46
        );
        waterfall.lookAt(mid.point.x, mid.point.y + 4, mid.point.z);
        this.group.add(waterfall);
        for (const anchor of [start, end]) {
          for (const side of [-1, 1]) {
            const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.68, 14.5, 0.68), towerMat);
            pylon.position.set(
              anchor.point.x + anchor.right.x * hw * side,
              anchor.point.y + 6.7,
              anchor.point.z + anchor.right.z * hw * side
            );
            pylon.castShadow = true;
            this.group.add(pylon);
          }
          const bar = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.85, 0.62, 0.62), towerMat);
          bar.position.set(anchor.point.x, anchor.point.y + 13, anchor.point.z);
          bar.rotation.y = Math.atan2(anchor.tangent.x, anchor.tangent.z);
          this.group.add(bar);
        }
        for (let i = 0; i < bSamples.length - 1; i++) {
          const a = bSamples[i];
          const b = bSamples[i + 1];
          const len = a.point.distanceTo(b.point);
          const yaw = Math.atan2(a.tangent.x, a.tangent.z);
          const u = i / Math.max(1, bSamples.length - 1);
          const cableH = 3.2 + Math.pow((u - 0.5) * 2, 2) * 9.5;
          for (const side of [-1, 1]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.12, len + 0.12), cableMat);
            rail.position.set(
              (a.point.x + b.point.x) * 0.5 + a.right.x * hw * side,
              (a.point.y + b.point.y) * 0.5 + 0.65,
              (a.point.z + b.point.z) * 0.5 + a.right.z * hw * side
            );
            rail.rotation.y = yaw;
            this.group.add(rail);
            if (i % 2 === 0) {
              const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, cableH, 6), cableMat);
              hanger.position.set(
                a.point.x + a.right.x * hw * side,
                a.point.y + cableH * 0.5 + 0.6,
                a.point.z + a.right.z * hw * side
              );
              this.group.add(hanger);
            }
          }
        }
      } else if (bz.type === "steel") {
        for (let i = 0; i < bSamples.length - 1; i++) {
          const a = bSamples[i];
          const b = bSamples[i + 1];
          const len = a.point.distanceTo(b.point);
          const yaw = Math.atan2(a.tangent.x, a.tangent.z);
          for (const side of [-1, 1]) {
            const lowBeam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.45, len + 0.14), steelMat);
            lowBeam.position.set(
              (a.point.x + b.point.x) * 0.5 + a.right.x * hw * side,
              (a.point.y + b.point.y) * 0.5 + 0.35,
              (a.point.z + b.point.z) * 0.5 + a.right.z * hw * side
            );
            lowBeam.rotation.y = yaw;
            this.group.add(lowBeam);
            const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.35, len + 0.14), steelMat);
            topBeam.position.set(
              (a.point.x + b.point.x) * 0.5 + a.right.x * hw * side,
              (a.point.y + b.point.y) * 0.5 + 4.8,
              (a.point.z + b.point.z) * 0.5 + a.right.z * hw * side
            );
            topBeam.rotation.y = yaw;
            this.group.add(topBeam);
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.9, 0.28), steelMat);
            post.position.set(a.point.x + a.right.x * hw * side, a.point.y + 2.45, a.point.z + a.right.z * hw * side);
            post.rotation.y = yaw;
            this.group.add(post);
          }
          if (i % 2 === 0) {
            const cross = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.4, 0.28, 0.28), steelMat);
            cross.position.set(a.point.x, a.point.y + 4.85, a.point.z);
            cross.rotation.y = yaw;
            this.group.add(cross);
          }
        }
      } else if (bz.type === "concrete") {
        for (let i = 0; i < bSamples.length - 1; i++) {
          const a = bSamples[i];
          const b = bSamples[i + 1];
          const len = a.point.distanceTo(b.point);
          const yaw = Math.atan2(a.tangent.x, a.tangent.z);
          for (const side of [-1, 1]) {
            const wall = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.05, len + 0.12), concreteMat);
            wall.position.set(
              (a.point.x + b.point.x) * 0.5 + a.right.x * hw * side,
              (a.point.y + b.point.y) * 0.5 + 0.52,
              (a.point.z + b.point.z) * 0.5 + a.right.z * hw * side
            );
            wall.rotation.y = yaw;
            this.group.add(wall);
          }
          if (i === Math.floor(bSamples.length * 0.3) || i === Math.floor(bSamples.length * 0.7)) {
            const pier = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.6, 12, 1.6), concreteMat);
            pier.position.set(a.point.x, a.point.y - 6, a.point.z);
            pier.rotation.y = yaw;
            this.group.add(pier);
          }
        }
      } else if (bz.type === "single_lane") {
        for (let i = 0; i < bSamples.length - 1; i++) {
          const a = bSamples[i];
          const b = bSamples[i + 1];
          const len = a.point.distanceTo(b.point);
          const yaw = Math.atan2(a.tangent.x, a.tangent.z);
          for (const side of [-1, 1]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, len + 0.1), timberMat);
            rail.position.set(
              (a.point.x + b.point.x) * 0.5 + a.right.x * hw * side,
              (a.point.y + b.point.y) * 0.5 + 0.44,
              (a.point.z + b.point.z) * 0.5 + a.right.z * hw * side
            );
            rail.rotation.y = yaw;
            this.group.add(rail);
          }
        }
        for (const endSmp of [start, end]) {
          for (const side of [-1, 1]) {
            const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.5, 0.32), hazardMat);
            bollard.position.set(
              endSmp.point.x + endSmp.right.x * hw * side,
              endSmp.point.y + 0.75,
              endSmp.point.z + endSmp.right.z * hw * side
            );
            this.group.add(bollard);
          }
        }
      }
    }
  }
  buildPropsAndZones(propsGltf, rng) {
    const findProto = (name) => {
      let found = null;
      propsGltf.traverse((o) => {
        if (o.name === name) found = o;
      });
      return found;
    };
    const villagerVariants = ["NepaliVillagerA", "NepaliVillagerB", "NepaliVillagerC"].map((name) => ({ name, proto: findProto(name) })).filter((v) => v.proto !== null);
    const houseProtos = ["NepaliHouse", "NepaliHouseTin", "NepaliHouseFlat"].map((name) => findProto(name)).filter((p) => p !== null);
    const shopProto = findProto("NepaliShop");
    const stupaProto = findProto("StupaTemple");
    const treeProto = findProto("PineTree");
    const pumpProto = findProto("PetrolPump");
    const paxProto = findProto("Passenger");
    const signProto = findProto("TrafficSign");
    const kmProto = findProto("KmStone");
    const hw = this.roadHalfWidth;
    const stopList = [
      { en: "Kalanki Bus Park", ne: "\u0915\u0932\u0902\u0915\u0940 \u092C\u0938\u092A\u093E\u0930\u094D\u0915" },
      { en: "Thankot Pass", ne: "\u0925\u093E\u0928\u0915\u094B\u091F \u092D\u0928\u094D\u091C\u094D\u092F\u093E\u0919" },
      { en: "Naubise Bazaar", ne: "\u0928\u094C\u092C\u093F\u0938\u0947 \u092C\u091C\u093E\u0930" },
      { en: "Mugling Junction", ne: "\u092E\u0941\u0917\u094D\u0932\u093F\u0928 \u091A\u094B\u0915" },
      { en: "Dumre Village", ne: "\u0921\u0941\u092E\u094D\u0930\u0947 \u0917\u093E\u0909\u0901" },
      { en: "Himalayan Terminus", ne: "\u0939\u093F\u092E\u093E\u0932\u092F\u0928 \u092C\u0938\u092A\u093E\u0930\u094D\u0915" }
    ];
    for (let sIdx = 0; sIdx < this.route.stops; sIdx++) {
      const t2 = (sIdx + 1) / this.route.stops;
      const clampedT = Math.min(0.96, t2 * 0.96);
      const sampleIdx = Math.min(this.samples.length - 1, Math.floor(clampedT * (this.samples.length - 1)));
      const smp = this.samples[sampleIdx];
      const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);
      const ringGeo = new THREE.RingGeometry(2.6, 3.35, 28);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: "#22e58b",
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.set(smp.point.x, smp.point.y + 0.08, smp.point.z);
      this.group.add(ringMesh);
      const shelter = new THREE.Group();
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.2, 5.4),
        new THREE.MeshStandardMaterial({ color: "#c93424", roughness: 0.58 })
      );
      roof.position.set(0, 2.8, 0);
      shelter.add(roof);
      const postMat = new THREE.MeshStandardMaterial({ color: "#2b3038", roughness: 0.7 });
      for (const pz of [-2.2, 2.2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 0.18), postMat);
        post.position.set(0.9, 1.4, pz);
        shelter.add(post);
      }
      shelter.position.set(
        smp.point.x + smp.right.x * (hw + 2.2),
        smp.point.y,
        smp.point.z + smp.right.z * (hw + 2.2)
      );
      shelter.rotation.y = yaw;
      this.group.add(shelter);
      const waitingCount = sIdx === this.route.stops - 1 ? 0 : 4 + Math.floor(rng() * 5);
      const paxMeshes = [];
      const paxHomePos = [];
      if (paxProto) {
        for (let pIdx = 0; pIdx < Math.min(waitingCount, 5); pIdx++) {
          const pax = paxProto.clone(true);
          const along = (pIdx - 2) * 0.92;
          const pPos = new THREE.Vector3(
            smp.point.x + smp.right.x * (hw + 1.15) + smp.tangent.x * along,
            smp.point.y,
            smp.point.z + smp.right.z * (hw + 1.15) + smp.tangent.z * along
          );
          pax.position.copy(pPos);
          pax.rotation.y = yaw - Math.PI / 2;
          this.group.add(pax);
          paxMeshes.push(pax);
          paxHomePos.push(pPos);
        }
      }
      if (houseProtos.length > 0) {
        for (let h = 0; h < 2; h++) {
          const house = houseProtos[(sIdx * 2 + h) % houseProtos.length].clone(true);
          const offsetAlong = h === 0 ? -10 : 11;
          house.position.set(
            smp.point.x + smp.right.x * (hw + 6.8) + smp.tangent.x * offsetAlong,
            smp.point.y + 0.35,
            smp.point.z + smp.right.z * (hw + 6.8) + smp.tangent.z * offsetAlong
          );
          house.rotation.y = yaw - Math.PI / 2;
          this.group.add(house);
        }
      }
      if (villagerVariants.length > 0 && sIdx % 2 === 1) {
        const count = 1 + Math.floor(rng() * 2);
        for (let k = 0; k < count; k++) {
          const variant = villagerVariants[Math.floor(rng() * villagerVariants.length)];
          const root = variant.proto.clone(true);
          const hipL = root.getObjectByName(`${variant.name}_HipL`);
          const hipR = root.getObjectByName(`${variant.name}_HipR`);
          const shL = root.getObjectByName(`${variant.name}_ShoulderL`);
          const shR = root.getObjectByName(`${variant.name}_ShoulderR`);
          if (!hipL || !hipR || !shL || !shR) continue;
          root.visible = false;
          this.group.add(root);
          this.villagers.push({
            root,
            hipL,
            hipR,
            shL,
            shR,
            point: smp.point.clone(),
            tangent: smp.tangent.clone(),
            right: smp.right.clone(),
            lateral: hw + 2.2 + rng() * 1.6,
            speed: rng() < 0.3 ? 0 : 0.9 + rng() * 0.5,
            range: 3 + rng() * 4,
            distance: rng() * 40
          });
        }
      }
      if (shopProto) {
        const shop = shopProto.clone(true);
        shop.position.set(
          smp.point.x + smp.right.x * (hw + 5.2) + smp.tangent.x * -4.2,
          smp.point.y + 0.15,
          smp.point.z + smp.right.z * (hw + 5.2) + smp.tangent.z * -4.2
        );
        shop.rotation.y = yaw - Math.PI / 2;
        this.group.add(shop);
      }
      if (stupaProto && sIdx % 2 === 0) {
        const stupa = stupaProto.clone(true);
        stupa.position.set(
          smp.point.x + smp.right.x * (hw + 9) + smp.tangent.x * 17,
          smp.point.y + 0.75,
          smp.point.z + smp.right.z * (hw + 9) + smp.tangent.z * 17
        );
        this.group.add(stupa);
      }
      const st = stopList[sIdx % stopList.length];
      this.busStops.push({
        index: sIdx,
        name: st.en,
        nameNe: st.ne,
        s: smp.s,
        position: smp.point.clone(),
        tangent: smp.tangent.clone(),
        waitingCount,
        served: false,
        boardingAnim: 0,
        paxMeshes,
        paxHomePos,
        ringMesh
      });
    }
    if (pumpProto) {
      for (const ft of [0.33, 0.68]) {
        const idx = Math.floor(ft * (this.samples.length - 1));
        const smp = this.samples[idx];
        const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);
        const pump = pumpProto.clone(true);
        pump.position.set(
          smp.point.x + smp.right.x * (hw + 4.3),
          smp.point.y,
          smp.point.z + smp.right.z * (hw + 4.3)
        );
        pump.rotation.y = yaw;
        this.group.add(pump);
        const ringGeo = new THREE.RingGeometry(2.4, 3.05, 24);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMesh = new THREE.Mesh(
          ringGeo,
          new THREE.MeshBasicMaterial({ color: "#f59e0b", side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
        );
        ringMesh.position.set(smp.point.x, smp.point.y + 0.09, smp.point.z);
        this.group.add(ringMesh);
        this.petrolPumps.push({ s: smp.s, position: smp.point.clone(), ringMesh });
      }
    }
    for (let i = 6; i < this.samples.length - 6; i += 16) {
      const smp = this.samples[i];
      if (smp.surface === "bridge") continue;
      const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);
      if (kmProto && i % 32 === 6) {
        const km = kmProto.clone(true);
        km.position.set(
          smp.point.x + smp.right.x * (hw + 1.05),
          smp.point.y,
          smp.point.z + smp.right.z * (hw + 1.05)
        );
        km.rotation.y = yaw;
        this.group.add(km);
      } else if (signProto && (Math.abs(smp.gradeDeg) > 3.5 || i % 32 === 22)) {
        const sign = signProto.clone(true);
        sign.position.set(
          smp.point.x + smp.right.x * (hw + 1.15),
          smp.point.y,
          smp.point.z + smp.right.z * (hw + 1.15)
        );
        sign.rotation.y = yaw;
        this.group.add(sign);
      }
    }
    if (this.route.hasLandslides) {
      const rockMat = new THREE.MeshStandardMaterial({ color: "#6b655c", roughness: 0.94, flatShading: true });
      const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
      const slideTs = [0.26, 0.57, 0.81];
      for (const st of slideTs) {
        const idx = Math.floor(st * (this.samples.length - 1));
        const smp = this.samples[idx];
        for (let b = 0; b < 3; b++) {
          const rock = new THREE.Mesh(rockGeo, rockMat);
          const rScale = 0.75 + rng() * 0.65;
          rock.scale.set(rScale, rScale * 0.75, rScale);
          const rx = smp.point.x + smp.right.x * (hw - 1.4 - b * 0.45) + smp.tangent.x * (b - 1) * 1.9;
          const ry = smp.point.y + 0.65 * rScale;
          const rz = smp.point.z + smp.right.z * (hw - 1.4 - b * 0.45) + smp.tangent.z * (b - 1) * 1.9;
          rock.position.set(rx, ry, rz);
          rock.castShadow = true;
          this.group.add(rock);
          const rb = this.rapierWorld.createRigidBody(this.RAPIER.RigidBodyDesc.fixed().setTranslation(rx, ry, rz));
          const col = this.rapierWorld.createCollider(this.RAPIER.ColliderDesc.ball(0.88 * rScale), rb);
          this.bodies.push(rb);
          this.colliders.push(col);
        }
        this.landslides.push({ s: smp.s, position: smp.point.clone(), warned: false });
      }
    }
    this.buildInstancedForest(treeProto, hw, rng);
  }
  buildInstancedForest(treeProto, hw, rng) {
    const matrices = [];
    const dummy = new THREE.Object3D();
    for (let i = 3; i < this.samples.length - 3; i += 2) {
      const smp = this.samples[i];
      if (smp.surface === "bridge") continue;
      if (rng() < 0.76) {
        const dist = hw + 8.5 + rng() * 26;
        const dy = 2.6 + (dist - hw) * 0.44;
        const sc = 0.78 + rng() * 0.68;
        dummy.position.set(smp.point.x + smp.right.x * dist, smp.point.y + dy, smp.point.z + smp.right.z * dist);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());
      }
      if (rng() < 0.58) {
        const dist = -(hw + 8.5 + rng() * 24);
        const dy = -4.6 + (dist + hw) * 0.42;
        const sc = 0.8 + rng() * 0.72;
        dummy.position.set(smp.point.x + smp.right.x * dist, smp.point.y + dy, smp.point.z + smp.right.z * dist);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());
      }
    }
    if (matrices.length === 0) return;
    if (treeProto) {
      const partMeshes = [];
      treeProto.traverse((o) => {
        if (o instanceof THREE.Mesh) partMeshes.push(o);
      });
      const localMat = new THREE.Matrix4();
      const finalMat = new THREE.Matrix4();
      const windUniforms = this.windUniforms;
      for (const pm of partMeshes) {
        const isFoliage = pm.name !== "Tree_Trunk";
        const mat = pm.material.clone();
        if (isFoliage) {
          mat.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = windUniforms.uTime;
            shader.vertexShader = shader.vertexShader.replace(
              "#include <common>",
              `#include <common>
uniform float uTime;`
            );
            shader.vertexShader = shader.vertexShader.replace(
              "#include <begin_vertex>",
              `#include <begin_vertex>
              float sway = sin(uTime * 1.6 + instanceMatrix[3][0] * 0.15 + instanceMatrix[3][2] * 0.15) * 0.14;
              transformed.x += sway * max(0.0, (position.y + 1.2) * 0.35);`
            );
          };
          mat.customProgramCacheKey = () => "nepal_pine_wind_v1";
        }
        const inst = new THREE.InstancedMesh(pm.geometry, mat, matrices.length);
        pm.updateMatrix();
        localMat.copy(pm.matrix);
        for (let idx = 0; idx < matrices.length; idx++) {
          finalMat.multiplyMatrices(matrices[idx], localMat);
          inst.setMatrixAt(idx, finalMat);
        }
        inst.instanceMatrix.needsUpdate = true;
        this.group.add(inst);
      }
    }
  }
  buildParticleSystems() {
    const rainCount = 950;
    const rPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rPos[i * 3] = (Math.random() - 0.5) * 70;
      rPos[i * 3 + 1] = Math.random() * 32;
      rPos[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute("position", new THREE.BufferAttribute(rPos, 3));
    const rMat = new THREE.PointsMaterial({
      color: "#d4e6f7",
      size: 0.24,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.rainPoints = new THREE.Points(rGeo, rMat);
    this.rainPoints.frustumCulled = false;
    this.rainPositions = rPos;
    this.group.add(this.rainPoints);
    const snowCount = 750;
    const sPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      sPos[i * 3] = (Math.random() - 0.5) * 75;
      sPos[i * 3 + 1] = Math.random() * 34;
      sPos[i * 3 + 2] = (Math.random() - 0.5) * 75;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
    const sMat = new THREE.PointsMaterial({
      color: "#ffffff",
      size: 0.32,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.snowPoints = new THREE.Points(sGeo, sMat);
    this.snowPoints.frustumCulled = false;
    this.snowPositions = sPos;
    this.group.add(this.snowPoints);
    const dustCount = 120;
    const dPos = new Float32Array(dustCount * 3);
    const dVel = new Float32Array(dustCount * 3);
    const dLife = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      dPos[i * 3 + 1] = -9999;
      dLife[i] = 0;
    }
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
    const dMat = new THREE.PointsMaterial({
      color: "#9c8668",
      size: 0.65,
      transparent: true,
      opacity: 0.52,
      depthWrite: false
    });
    this.dustPoints = new THREE.Points(dGeo, dMat);
    this.dustPoints.frustumCulled = false;
    this.dustPositions = dPos;
    this.dustVelocities = dVel;
    this.dustLife = dLife;
    this.group.add(this.dustPoints);
    const exCount = 96;
    const exPos = new Float32Array(exCount * 3);
    const exVel = new Float32Array(exCount * 3);
    const exLife = new Float32Array(exCount);
    for (let i = 0; i < exCount; i++) exPos[i * 3 + 1] = -9999;
    const exGeo = new THREE.BufferGeometry();
    exGeo.setAttribute("position", new THREE.BufferAttribute(exPos, 3));
    const puffCanvas = document.createElement("canvas");
    puffCanvas.width = 64;
    puffCanvas.height = 64;
    const pctx = puffCanvas.getContext("2d");
    if (pctx) {
      const grad = pctx.createRadialGradient(32, 32, 2, 32, 32, 31);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.45, "rgba(255,255,255,0.6)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      pctx.fillStyle = grad;
      pctx.fillRect(0, 0, 64, 64);
    }
    this.exhaustMat = new THREE.PointsMaterial({
      color: EXHAUST_IDLE_COLOR,
      map: new THREE.CanvasTexture(puffCanvas),
      size: 1.6,
      transparent: true,
      opacity: 0.5,
      depthWrite: false
    });
    this.exhaustPoints = new THREE.Points(exGeo, this.exhaustMat);
    this.exhaustPoints.frustumCulled = false;
    this.exhaustPositions = exPos;
    this.exhaustVelocities = exVel;
    this.exhaustLife = exLife;
    this.group.add(this.exhaustPoints);
  }
  /** Diesel exhaust: grey puffs from the rear roof pipe. Denser under throttle and at speed. */
  emitExhaust(pos, forward, right, up, throttle, speedKmh, dt, enabled) {
    if (!enabled || !this.exhaustPoints || !this.exhaustPositions || !this.exhaustVelocities || !this.exhaustLife) {
      this.exhaustAcc = 0;
      return;
    }
    const load = THREE.MathUtils.clamp(throttle, 0, 1);
    const rate = 0.6 + load * 5.2 + THREE.MathUtils.clamp(speedKmh / 60, 0, 1) * 0.5;
    this.exhaustAcc += dt * rate;
    if (this.exhaustMat) this.exhaustMat.color.copy(EXHAUST_IDLE_COLOR).lerp(EXHAUST_LOAD_COLOR, load);
    while (this.exhaustAcc >= 1) {
      this.exhaustAcc -= 1;
      const i = this.exhaustCursor;
      this.exhaustCursor = (i + 1) % this.exhaustLife.length;
      this.exhaustPositions[i * 3] = pos.x - forward.x * 4.3 + right.x * 0.9 + up.x * 2.6;
      this.exhaustPositions[i * 3 + 1] = pos.y - forward.y * 4.3 + right.y * 0.9 + up.y * 2.6;
      this.exhaustPositions[i * 3 + 2] = pos.z - forward.z * 4.3 + right.z * 0.9 + up.z * 2.6;
      this.exhaustVelocities[i * 3] = -forward.x * 0.35 + (Math.random() - 0.5) * 0.5;
      this.exhaustVelocities[i * 3 + 1] = 0.9 + Math.random() * 0.6;
      this.exhaustVelocities[i * 3 + 2] = -forward.z * 0.35 + (Math.random() - 0.5) * 0.5;
      this.exhaustLife[i] = 1.8 + Math.random() * 1.2;
    }
  }
  updateExhaust(dt) {
    if (!this.exhaustPoints || !this.exhaustPositions || !this.exhaustVelocities || !this.exhaustLife) return;
    const drag = Math.exp(-0.7 * dt);
    let dirty = false;
    for (let i = 0; i < this.exhaustLife.length; i++) {
      if (this.exhaustLife[i] <= 0) continue;
      this.exhaustLife[i] -= dt;
      dirty = true;
      if (this.exhaustLife[i] <= 0) {
        this.exhaustPositions[i * 3 + 1] = -9999;
        continue;
      }
      const vx = this.exhaustVelocities[i * 3] * drag;
      const vy = this.exhaustVelocities[i * 3 + 1] * drag + 0.3 * dt;
      const vz = this.exhaustVelocities[i * 3 + 2] * drag;
      this.exhaustVelocities[i * 3] = vx;
      this.exhaustVelocities[i * 3 + 1] = vy;
      this.exhaustVelocities[i * 3 + 2] = vz;
      this.exhaustPositions[i * 3] += vx * dt;
      this.exhaustPositions[i * 3 + 1] += vy * dt;
      this.exhaustPositions[i * 3 + 2] += vz * dt;
    }
    if (dirty) this.exhaustPoints.geometry.getAttribute("position").needsUpdate = true;
  }
  /** Walk the villagers along the shoulder with their walk cycle. Only those near the bus are shown. */
  updateVillagers(dt, busPos) {
    for (const v of this.villagers) {
      const dx = v.point.x - busPos.x;
      const dz = v.point.z - busPos.z;
      const near = dx * dx + dz * dz < VILLAGER_VIEW_DIST_M * VILLAGER_VIEW_DIST_M;
      v.root.visible = near;
      if (!near) continue;
      v.distance += dt * v.speed;
      const pace = pingPong(v.distance, v.range);
      v.root.position.set(
        v.point.x + v.right.x * v.lateral + v.tangent.x * pace.offset,
        v.point.y + v.tangent.y * pace.offset + 0.02,
        v.point.z + v.right.z * v.lateral + v.tangent.z * pace.offset
      );
      v.root.rotation.y = Math.atan2(v.tangent.x * pace.dir, v.tangent.z * pace.dir);
      const pose = v.speed > 0 ? walkPose(v.distance) : { legSwing: 0, armSwing: 0, bob: 0 };
      v.root.position.y += pose.bob;
      v.hipL.rotation.x = pose.legSwing;
      v.hipR.rotation.x = -pose.legSwing;
      v.shL.rotation.x = pose.armSwing;
      v.shR.rotation.x = -pose.armSwing;
    }
  }
  emitTireDust(pos, forward, right, surface, speedKmh) {
    if (!this.dustPositions || !this.dustVelocities || !this.dustLife || !this.dustPoints) return;
    if (speedKmh < 10) return;
    if (surface === "asphalt" || surface === "bridge") return;
    const mat = this.dustPoints.material;
    if (surface === "snow") mat.color.set("#e8f1f8");
    else if (surface === "water") mat.color.set("#b8dce8");
    else if (surface === "mud") mat.color.set("#6e5338");
    else mat.color.set("#a89476");
    for (const side of [-1.1, 1.1]) {
      const idx = this.dustCursor;
      this.dustCursor = (this.dustCursor + 1) % this.dustLife.length;
      const wx = pos.x - forward.x * 2.5 + right.x * side + (Math.random() - 0.5) * 0.4;
      const wy = pos.y - 0.85;
      const wz = pos.z - forward.z * 2.5 + right.z * side + (Math.random() - 0.5) * 0.4;
      this.dustPositions[idx * 3] = wx;
      this.dustPositions[idx * 3 + 1] = wy;
      this.dustPositions[idx * 3 + 2] = wz;
      this.dustVelocities[idx * 3] = -forward.x * 1.5 + (Math.random() - 0.5) * 1.2;
      this.dustVelocities[idx * 3 + 1] = 1.2 + Math.random() * 1.4;
      this.dustVelocities[idx * 3 + 2] = -forward.z * 1.5 + (Math.random() - 0.5) * 1.2;
      this.dustLife[idx] = 0.75 + Math.random() * 0.45;
    }
  }
  applyEnvironment(timeOfDay, weather, graphics, busPos) {
    const hourNorm = (timeOfDay % 24 + 24) % 24;
    const sunAngle = (hourNorm - 6) / 12 * Math.PI;
    const isDay = hourNorm >= 5.5 && hourNorm <= 18.8;
    const sunElev = Math.max(0.05, Math.sin(sunAngle));
    const isGolden = isDay && (hourNorm < 7.6 || hourNorm > 16.8);
    const sunDir = new THREE.Vector3(Math.cos(sunAngle) * 48, isDay ? 18 + sunElev * 52 : 30, 26);
    this.sunLight.position.copy(busPos).add(sunDir);
    this.sunLight.target.position.copy(busPos);
    this.sunLight.target.updateMatrixWorld();
    this.skyUniforms.uSunDir.value.copy(sunDir).normalize();
    this.skyUniforms.uNightFactor.value = isDay ? 0 : 1;
    const isRain = weather === "light_rain" || weather === "heavy_rain";
    const weatherDim = weather === "heavy_rain" ? 0.58 : weather === "light_rain" ? 0.72 : weather === "fog" ? 0.74 : weather === "snow" ? 0.78 : weather === "cloudy" ? 0.84 : 1;
    if (isDay) {
      this.sunLight.color.set(isGolden ? "#ffb469" : "#fff5e0");
      this.sunLight.intensity = (1.65 + sunElev * 1.45) * weatherDim;
      this.hemiLight.color.set(isRain || weather === "fog" ? "#8ea0b2" : isGolden ? "#f3b78b" : "#9ec8f0");
      this.hemiLight.groundColor.set("#3d4a3a");
      this.hemiLight.intensity = 1.25 * weatherDim;
      this.fillLight.intensity = 0.58 * weatherDim;
      if (isGolden) {
        this.skyUniforms.uZenith.value.set("#283c6b");
        this.skyUniforms.uHorizon.value.set("#e5955d");
        this.skyUniforms.uSunColor.value.set("#ffbe78");
      } else if (isRain || weather === "fog") {
        this.skyUniforms.uZenith.value.set("#5a6b7c");
        this.skyUniforms.uHorizon.value.set("#96a7b6");
        this.skyUniforms.uSunColor.value.set("#d8e2ec");
      } else if (weather === "snow") {
        this.skyUniforms.uZenith.value.set("#7a92a8");
        this.skyUniforms.uHorizon.value.set("#cbd8e3");
        this.skyUniforms.uSunColor.value.set("#eef6ff");
      } else {
        this.skyUniforms.uZenith.value.set("#1e5292");
        this.skyUniforms.uHorizon.value.set("#c4d9e2");
        this.skyUniforms.uSunColor.value.set("#fff5dc");
      }
    } else {
      this.sunLight.color.set("#9ab8e8");
      this.sunLight.intensity = 0.96;
      this.hemiLight.color.set("#587096");
      this.hemiLight.groundColor.set("#222a34");
      this.hemiLight.intensity = 0.96;
      this.fillLight.intensity = 0.44;
      this.skyUniforms.uZenith.value.set("#071022");
      this.skyUniforms.uHorizon.value.set("#1a2a44");
    }
    const fogColor = !isDay ? "#182438" : weather === "fog" ? "#b4c2ce" : weather === "heavy_rain" ? "#708294" : weather === "light_rain" ? "#889aab" : weather === "snow" ? "#c9d7e3" : isGolden ? "#d9a47e" : weather === "cloudy" ? "#a5b7c7" : "#c2d3d8";
    this.fog.color.set(fogColor);
    this.fog.density = weather === "fog" ? 0.0115 : weather === "heavy_rain" ? 76e-4 : weather === "snow" ? 68e-4 : weather === "light_rain" ? 52e-4 : weather === "cloudy" ? 38e-4 : 19e-4;
    this.asphaltMat.roughness = weather === "heavy_rain" ? 0.16 : weather === "light_rain" ? 0.3 : 0.78;
    this.asphaltMat.metalness = weather === "heavy_rain" ? 0.42 : weather === "light_rain" ? 0.24 : 0.06;
    this.gravelMat.roughness = isRain ? 0.42 : 0.92;
    this.brokenMat.roughness = isRain ? 0.38 : 0.88;
    if (this.rainPoints) {
      const mat = this.rainPoints.material;
      mat.opacity = weather === "heavy_rain" ? 0.72 : weather === "light_rain" ? 0.42 : 0;
    }
    if (this.snowPoints) {
      const mat = this.snowPoints.material;
      mat.opacity = weather === "snow" ? 0.82 : 0;
    }
    this.skyDome.position.copy(busPos);
    const shadowHalf = graphics === "low" ? 18 : graphics === "medium" ? 28 : 42;
    const cam = this.sunLight.shadow.camera;
    if (cam.right !== shadowHalf) {
      cam.left = -shadowHalf;
      cam.right = shadowHalf;
      cam.top = shadowHalf;
      cam.bottom = -shadowHalf;
      cam.updateProjectionMatrix();
    }
  }
  update(dt, busPos, weather) {
    this.updateVillagers(dt, busPos);
    this.updateExhaust(dt);
    this.waterUniforms.uTime.value += dt;
    this.windUniforms.uTime.value += dt;
    this.cloudGroup.rotation.y += dt * 35e-4;
    for (const stop of this.busStops) {
      if (stop.served && stop.boardingAnim < 1 && stop.paxMeshes.length > 0) {
        stop.boardingAnim = Math.min(1, stop.boardingAnim + dt * 0.85);
        for (let i = 0; i < stop.paxMeshes.length; i++) {
          const m = stop.paxMeshes[i];
          const home = stop.paxHomePos[i];
          m.position.lerpVectors(home, busPos, stop.boardingAnim);
          m.position.y = home.y + Math.abs(Math.sin(stop.boardingAnim * Math.PI * 6)) * 0.16;
          if (stop.boardingAnim >= 0.96) m.visible = false;
        }
      }
    }
    if (this.rainPoints && this.rainPositions && (weather === "light_rain" || weather === "heavy_rain")) {
      const arr = this.rainPositions;
      const count = arr.length / 3;
      const speed = weather === "heavy_rain" ? 34 : 22;
      for (let i = 0; i < count; i++) {
        arr[i * 3 + 1] -= dt * speed;
        if (arr[i * 3 + 1] < -2) {
          arr[i * 3] = (Math.random() - 0.5) * 66;
          arr[i * 3 + 1] = 24 + Math.random() * 10;
          arr[i * 3 + 2] = (Math.random() - 0.5) * 66;
        }
      }
      this.rainPoints.position.set(busPos.x, busPos.y, busPos.z);
      this.rainPoints.geometry.attributes.position.needsUpdate = true;
    }
    if (this.snowPoints && this.snowPositions && weather === "snow") {
      const arr = this.snowPositions;
      const count = arr.length / 3;
      const t2 = this.windUniforms.uTime.value;
      for (let i = 0; i < count; i++) {
        arr[i * 3] += Math.sin(t2 + i) * dt * 1.6;
        arr[i * 3 + 1] -= dt * 4.2;
        if (arr[i * 3 + 1] < -2) {
          arr[i * 3] = (Math.random() - 0.5) * 72;
          arr[i * 3 + 1] = 26 + Math.random() * 10;
          arr[i * 3 + 2] = (Math.random() - 0.5) * 72;
        }
      }
      this.snowPoints.position.set(busPos.x, busPos.y, busPos.z);
      this.snowPoints.geometry.attributes.position.needsUpdate = true;
    }
    if (this.dustPoints && this.dustPositions && this.dustVelocities && this.dustLife) {
      let dirty = false;
      for (let i = 0; i < this.dustLife.length; i++) {
        if (this.dustLife[i] > 0) {
          this.dustLife[i] -= dt;
          if (this.dustLife[i] <= 0) {
            this.dustPositions[i * 3 + 1] = -9999;
          } else {
            this.dustPositions[i * 3] += this.dustVelocities[i * 3] * dt;
            this.dustPositions[i * 3 + 1] += this.dustVelocities[i * 3 + 1] * dt;
            this.dustPositions[i * 3 + 2] += this.dustVelocities[i * 3 + 2] * dt;
            this.dustVelocities[i * 3 + 1] -= dt * 2.2;
          }
          dirty = true;
        }
      }
      if (dirty) {
        this.dustPoints.geometry.attributes.position.needsUpdate = true;
      }
    }
  }
  sampleRoute(worldPos) {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < this.samples.length; i++) {
      const p = this.samples[i].point;
      const dx = worldPos.x - p.x;
      const dz = worldPos.z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    const smp = this.samples[bestIdx];
    const diff = new THREE.Vector3().subVectors(worldPos, smp.point);
    const lateralOffset = diff.dot(smp.right);
    const inPothole = this.potholesS.some((ps) => Math.abs(ps - smp.s) < 2.2);
    return {
      s: smp.s,
      t: smp.t,
      point: smp.point,
      tangent: smp.tangent,
      right: smp.right,
      lateralOffset,
      gradeDeg: smp.gradeDeg,
      surface: smp.surface,
      roadHalfWidth: smp.roadHalfWidth,
      speedLimitKmh: smp.speedLimitKmh,
      isSingleLaneBridge: smp.isSingleLaneBridge,
      inPothole
    };
  }
  sampleAtS(s) {
    const clamped = THREE.MathUtils.clamp(s, 0, this.totalLength);
    const maxIdx = this.samples.length - 1;
    const fIdx = clamped / Math.max(1, this.totalLength) * maxIdx;
    const i0 = Math.min(maxIdx, Math.max(0, Math.floor(fIdx)));
    const i1 = Math.min(maxIdx, i0 + 1);
    const frac = fIdx - i0;
    const a = this.samples[i0];
    const b = this.samples[i1];
    return {
      s: clamped,
      t: THREE.MathUtils.lerp(a.t, b.t, frac),
      point: new THREE.Vector3().lerpVectors(a.point, b.point, frac),
      tangent: new THREE.Vector3().lerpVectors(a.tangent, b.tangent, frac).normalize(),
      right: new THREE.Vector3().lerpVectors(a.right, b.right, frac).normalize(),
      surface: a.surface,
      gradeDeg: THREE.MathUtils.lerp(a.gradeDeg, b.gradeDeg, frac),
      roadHalfWidth: THREE.MathUtils.lerp(a.roadHalfWidth, b.roadHalfWidth, frac),
      speedLimitKmh: a.speedLimitKmh,
      isSingleLaneBridge: a.isSingleLaneBridge
    };
  }
  getSpawnTransform() {
    const smp = this.samples[2];
    const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);
    return {
      position: new THREE.Vector3(smp.point.x, smp.point.y + 0.35, smp.point.z),
      yaw
    };
  }
  dispose(scene) {
    scene.remove(this.group);
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else if (!this.sharedMaterials.includes(obj.material)) {
          obj.material.dispose();
        }
      }
    });
    this.sharedMaterials.forEach((m) => m.dispose());
    for (const c of this.colliders) {
      this.rapierWorld.removeCollider(c, false);
    }
    for (const b of this.bodies) {
      this.rapierWorld.removeRigidBody(b);
    }
    this.colliders = [];
    this.bodies = [];
  }
};

// src/busPhysics.ts
import * as THREE2 from "three";

// src/vehicleDynamics.ts
var GRAVITY = 9.81;
var WHEELBASE_M = 5.2;
var MAX_WHEEL_ANGLE_RAD = 0.52;
var UNDERSTEER_K = 2e-3;
var DRY_TYRE_MU = 0.8;
var ROLLOVER_LAT_G = 0.42;
var DRY_SERVICE_DECEL = 5.2;
var PASSENGER_MASS_KG = 70;
var ROOF_LUGGAGE_KG = 90;
var DRIVE_FORCE_SCALE = 11.5;
var AERO_DRAG_K = 45e-5;
var ENGINE_BRAKE_BY_GEAR = [0, 5.2, 3.4, 2.2, 1.5, 1.1, 0.8];
var DIESEL_TORQUE_CURVE = [
  [600, 0.42],
  [800, 0.62],
  [1e3, 0.8],
  [1200, 0.92],
  [1500, 1],
  [1800, 0.98],
  [2100, 0.93],
  [2400, 0.84],
  [2700, 0.72],
  [3e3, 0.56],
  [3300, 0.36]
];
var DIESEL_PEAK_FACTOR = 1.12;
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function dieselTorqueFactor(rpm) {
  const c = DIESEL_TORQUE_CURVE;
  if (rpm <= c[0][0]) return c[0][1] * DIESEL_PEAK_FACTOR;
  for (let i = 1; i < c.length; i++) {
    if (rpm <= c[i][0]) {
      const [r0, f0] = c[i - 1];
      const [r1, f1] = c[i];
      const k = (rpm - r0) / (r1 - r0);
      return (f0 + (f1 - f0) * k) * DIESEL_PEAK_FACTOR;
    }
  }
  return c[c.length - 1][1] * DIESEL_PEAK_FACTOR;
}
function loadedMassKg(baseMassKg, passengers) {
  return baseMassKg + Math.max(0, passengers) * PASSENGER_MASS_KG + ROOF_LUGGAGE_KG;
}
function tyreLateralLimit(totalGrip) {
  return DRY_TYRE_MU * GRAVITY * clamp(totalGrip, 0.2, 1.28);
}
function rolloverLateralLimit() {
  return ROLLOVER_LAT_G * GRAVITY;
}
function bicycleYawRate(forwardSpeed, wheelAngle, understeerK = UNDERSTEER_K) {
  const v = forwardSpeed;
  return v * Math.tan(wheelAngle) / (WHEELBASE_M + understeerK * v * v);
}
function limitYawToLateralAccel(yawRate, speed, maxLateralAccel) {
  const aLat = Math.abs(speed * yawRate);
  if (aLat <= maxLateralAccel || Math.abs(speed) < 0.5) return { yawRate, limited: false };
  return { yawRate: yawRate * (maxLateralAccel / aLat), limited: true };
}
function serviceBrakeDecel(brakeInput, totalGrip, brakeEff, massRatio) {
  const pedal = Math.pow(clamp(brakeInput, 0, 1), 1.2);
  const grip = clamp(totalGrip, 0.2, 1);
  return DRY_SERVICE_DECEL * pedal * grip * brakeEff * Math.pow(clamp(massRatio, 0.5, 1.2), 0.35);
}
function engineBrakeDecel(gear, rpm, isElectric) {
  const g = Math.min(6, Math.max(0, Math.round(gear)));
  if (g === 0) return 0;
  const rpmFactor = clamp((rpm - 700) / 1300, 0.35, 1.25);
  return ENGINE_BRAKE_BY_GEAR[g] * rpmFactor * (isElectric ? 1.2 : 1);
}
function driveAccelMagnitude(p) {
  const effectiveRatio = Math.pow(Math.abs(p.gearRatio), 0.72);
  return p.maxTorque * p.engineUpgradeMult * p.torqueFactor * p.engineEff * p.uphillPenalty * p.clutchEngage * effectiveRatio * DRIVE_FORCE_SCALE / Math.max(1, p.loadedMass);
}
function gradeAccel(gradeDeg) {
  return -GRAVITY * Math.sin(gradeDeg * Math.PI / 180);
}
function aeroDragAccel(forwardSpeed) {
  return -Math.sign(forwardSpeed) * forwardSpeed * forwardSpeed * AERO_DRAG_K;
}

// src/suspension.ts
var SUSPENSION_TUNING = {
  heaveHz: 1.6,
  pitchHz: 1.25,
  rollHz: 1.1,
  heaveZeta: 0.28,
  pitchZeta: 0.34,
  rollZeta: 0.42
};
var MAX_SUBSTEP_S = 1 / 120;
var MAX_FRAME_S = 0.1;
function stepSpring(s, target, hz, zeta, dt, targetVel = 0) {
  if (!(dt > 0)) return;
  const w = 2 * Math.PI * hz;
  const w2 = w * w;
  const c = 2 * zeta * w;
  let remaining = Math.min(dt, MAX_FRAME_S);
  while (remaining > 1e-9) {
    const h = Math.min(MAX_SUBSTEP_S, remaining);
    const a = w2 * (target - s.x) + c * (targetVel - s.v);
    s.v += a * h;
    s.x += s.v * h;
    remaining -= h;
  }
}
var ROAD_ROUGHNESS_M = {
  asphalt: 35e-4,
  bridge: 25e-4,
  gravel: 0.011,
  broken: 0.018,
  mud: 0.014,
  snow: 8e-3,
  water: 0.012
};
var FULL_INPUT_SPEED_MS = 2.5;
function roadInput(s, surface, inPothole, speedMs) {
  const base = ROAD_ROUGHNESS_M[surface] ?? 0.01;
  const amp = base * (inPothole ? 2.6 : 1);
  const k = Math.min(1, Math.max(0, speedMs / FULL_INPUT_SPEED_MS));
  const a1 = 0.55, f1 = 0.91, p1 = 0;
  const a2 = 0.3, f2 = 2.37, p2 = 1.3;
  const a3 = 0.15, f3 = 5.93, p3 = 0.4;
  const z = amp * (a1 * Math.sin(s * f1 + p1) + a2 * Math.sin(s * f2 + p2) + a3 * Math.sin(s * f3 + p3));
  const dzds = amp * (a1 * f1 * Math.cos(s * f1 + p1) + a2 * f2 * Math.cos(s * f2 + p2) + a3 * f3 * Math.cos(s * f3 + p3));
  return { z: z * k, dz: dzds * speedMs * k };
}
function createBodyMotion() {
  return { heave: { x: 0, v: 0 }, pitch: { x: 0, v: 0 }, roll: { x: 0, v: 0 } };
}
function stepBodyMotion(m, t2, stiffness, dt, tuning = SUSPENSION_TUNING) {
  const st = Math.sqrt(Math.max(0.5, stiffness));
  stepSpring(m.heave, t2.heave, tuning.heaveHz * st, tuning.heaveZeta, dt, t2.heaveVel);
  stepSpring(m.pitch, t2.pitch, tuning.pitchHz * st, tuning.pitchZeta, dt);
  stepSpring(m.roll, t2.roll, tuning.rollHz * st, tuning.rollZeta, dt);
}

// src/busPhysics.ts
var GEAR_RATIOS = {
  [-1]: -3.6,
  0: 0,
  1: 4.5,
  2: 2.85,
  3: 1.92,
  4: 1.38,
  5: 1.04,
  6: 0.82
};
var GEAR_MAX_FRAC = {
  [-1]: 0.24,
  0: 0,
  1: 0.22,
  2: 0.38,
  3: 0.56,
  4: 0.74,
  5: 0.89,
  6: 1.04
};
var BusController = class {
  meshRoot = new THREE2.Group();
  body;
  collider;
  spec;
  upgrades;
  rapierWorld;
  RAPIER;
  // Articulated GLB parts
  wheelSpinPivots = [];
  frontWheelSteerPivots = [];
  steeringWheelSpin = null;
  gearStickPivot = null;
  doorPivot = null;
  wiperL = null;
  wiperR = null;
  seatedPax = [];
  headlightMeshes = [];
  brakeLightMeshes = [];
  reverseLightMeshes = [];
  indicatorLeftMeshes = [];
  indicatorRightMeshes = [];
  paintMaterials = [];
  trimMaterials = [];
  // Live 3D Cockpit Instrument Cluster CanvasTexture
  dashCanvas;
  dashCtx;
  dashTexture;
  dashTimer = 0;
  // Headlight SpotLights (always visible=true, intensity toggled -> zero shader recompiles!)
  headSpotL;
  headSpotR;
  // Dynamic simulation state
  gear = 1;
  rpm = 750;
  fuel = 100;
  engineTemp = 78;
  brakeTemp = 45;
  damage = 0;
  handbrake = false;
  doorOpen = false;
  headlights = false;
  wipersManual = false;
  indicatorLeft = false;
  indicatorRight = false;
  passengers = 8;
  satisfaction = 92;
  tripFareEarned = 0;
  stopsCompleted = 0;
  distanceTraveledM = 0;
  wheelSpin = 0;
  doorAngle = 0;
  wiperPhase = 0;
  smoothSteer = 0;
  wheelAngleRad = 0;
  // road-wheel angle from the steering model (drives visuals)
  lastLateralAccel = 0;
  // m/s², used for body lean
  gearStickX = 0;
  gearStickZ = 0;
  blinkTimer = 0;
  prevSpeedKmh = 0;
  prevForwardSpeed = 0;
  prevBrakeHeld = false;
  lastPos = new THREE2.Vector3();
  complaintCooldown = 0;
  engineVibTime = 0;
  engineVibrationY = 0;
  cockpitPitchOffset = 0;
  // spring-damped accel squat / braking dive (camera offset units)
  cockpitRollOffset = 0;
  // spring-damped turning head lean (camera up-vector tilt)
  cockpitHeaveOffset = 0;
  // spring-damped bounce over bumps (metres)
  bodyMotion = createBodyMotion();
  lastRouteS = 0;
  lastLateralOffset = 0;
  constructor(scene, RAPIER2, rapierWorld, busGltfScene, spec, upgrades, spawnPos, spawnYaw) {
    this.RAPIER = RAPIER2;
    this.rapierWorld = rapierWorld;
    this.spec = spec;
    this.upgrades = upgrades;
    this.dashCanvas = document.createElement("canvas");
    this.dashCanvas.width = 512;
    this.dashCanvas.height = 160;
    this.dashCtx = this.dashCanvas.getContext("2d");
    this.dashTexture = new THREE2.CanvasTexture(this.dashCanvas);
    this.dashTexture.colorSpace = THREE2.SRGBColorSpace;
    const model = busGltfScene.clone(true);
    model.scale.set(spec.scale[0], spec.scale[1], spec.scale[2]);
    model.position.y = -1.15;
    model.traverse((obj) => {
      if (obj instanceof THREE2.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material instanceof THREE2.MeshStandardMaterial) {
          obj.material = obj.material.clone();
          const mName = obj.material.name;
          if (mName === "BusPaint") this.paintMaterials.push(obj.material);
          if (mName === "BusTrim") this.trimMaterials.push(obj.material);
          if (obj.name === "DashScreen") {
            obj.material.map = this.dashTexture;
            obj.material.emissiveMap = this.dashTexture;
            obj.material.emissive.set("#ffffff");
            obj.material.emissiveIntensity = 0.95;
            obj.material.roughness = 0.2;
            obj.material.needsUpdate = true;
          }
        }
      }
      if (obj.name === "RoofRackGroup") obj.visible = spec.roofStyle === "rack";
      if (obj.name === "ACUnitGroup") obj.visible = spec.roofStyle === "ac";
      if (obj.name.endsWith("_Spin")) {
        this.wheelSpinPivots.push(obj);
      }
      if (obj.name === "Wheel_FL" || obj.name === "Wheel_FR") {
        this.frontWheelSteerPivots.push(obj);
      }
      if (obj.name === "SteeringWheelSpin") this.steeringWheelSpin = obj;
      if (obj.name === "GearStickPivot") this.gearStickPivot = obj;
      if (obj.name === "DoorFront") this.doorPivot = obj;
      if (obj.name === "Wiper_L") this.wiperL = obj;
      if (obj.name === "Wiper_R") this.wiperR = obj;
      if (obj.name.startsWith("SeatedPax_")) this.seatedPax.push(obj);
      if (obj.name.startsWith("Headlight_") && obj instanceof THREE2.Mesh) this.headlightMeshes.push(obj);
      if (obj.name.startsWith("BrakeLight_") && obj instanceof THREE2.Mesh) this.brakeLightMeshes.push(obj);
      if (obj.name.startsWith("ReverseLight_") && obj instanceof THREE2.Mesh) this.reverseLightMeshes.push(obj);
      if ((obj.name === "Indicator_FL" || obj.name === "Indicator_RL") && obj instanceof THREE2.Mesh) {
        this.indicatorLeftMeshes.push(obj);
      }
      if ((obj.name === "Indicator_FR" || obj.name === "Indicator_RR") && obj instanceof THREE2.Mesh) {
        this.indicatorRightMeshes.push(obj);
      }
    });
    this.meshRoot.add(model);
    const blobGeo = new THREE2.PlaneGeometry(3.4, 9.2);
    blobGeo.rotateX(-Math.PI / 2);
    const blobMat = new THREE2.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      uniforms: { uOpacity: { value: 0.45 } },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          vec2 d = (vUv - 0.5) * 2.0;
          float a = (1.0 - smoothstep(0.2, 1.0, length(d))) * uOpacity;
          gl_FragColor = vec4(0.02, 0.03, 0.06, a);
        }
      `
    });
    const blob = new THREE2.Mesh(blobGeo, blobMat);
    blob.position.y = -1.1;
    this.meshRoot.add(blob);
    this.headSpotL = new THREE2.SpotLight("#fff5d6", 0, 76, Math.PI / 4.8, 0.45, 1.15);
    this.headSpotL.position.set(0.85, 0.05, 4.1);
    const targetL = new THREE2.Object3D();
    targetL.position.set(0.6, -1.2, 24);
    this.meshRoot.add(targetL);
    this.headSpotL.target = targetL;
    this.meshRoot.add(this.headSpotL);
    this.headSpotR = new THREE2.SpotLight("#fff5d6", 0, 76, Math.PI / 4.8, 0.45, 1.15);
    this.headSpotR.position.set(-0.85, 0.05, 4.1);
    const targetR = new THREE2.Object3D();
    targetR.position.set(-0.6, -1.2, 24);
    this.meshRoot.add(targetR);
    this.headSpotR.target = targetR;
    this.meshRoot.add(this.headSpotR);
    this.applyAppearance(upgrades);
    this.drawDashboard(0, 750, 1, 100, 78);
    scene.add(this.meshRoot);
    const q = new THREE2.Quaternion().setFromAxisAngle(new THREE2.Vector3(0, 1, 0), spawnYaw);
    const rbDesc = RAPIER2.RigidBodyDesc.dynamic().setTranslation(spawnPos.x, spawnPos.y + 1.25, spawnPos.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setLinearDamping(0.28).setAngularDamping(2.6);
    this.body = rapierWorld.createRigidBody(rbDesc);
    const colDesc = RAPIER2.ColliderDesc.cuboid(
      1.18 * spec.scale[0],
      1.12 * spec.scale[1],
      4.05 * spec.scale[2]
    ).setDensity(1.4).setFriction(0).setRestitution(0.05);
    this.collider = rapierWorld.createCollider(colDesc, this.body);
    this.lastPos.copy(spawnPos);
    this.syncVisuals(0, false);
  }
  drawDashboard(speedKmh, rpm, gear, fuel, engTemp) {
    const ctx = this.dashCtx;
    ctx.fillStyle = "#09111b";
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = "#253952";
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 152);
    const drawDial = (cx, cy, r, valNorm, label, valText, color) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI * 0.78, Math.PI * 2.22);
      ctx.strokeStyle = "#1e2f44";
      ctx.lineWidth = 10;
      ctx.stroke();
      const endAng = Math.PI * 0.78 + Math.min(1, Math.max(0, valNorm)) * Math.PI * 1.44;
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI * 0.78, endAng);
      ctx.strokeStyle = color;
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(endAng) * (r - 12), cy + Math.sin(endAng) * (r - 12));
      ctx.strokeStyle = "#f87171";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 26px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(valText, cx, cy + 12);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "bold 12px sans-serif";
      ctx.fillText(label, cx, cy + 32);
    };
    drawDial(104, 84, 58, speedKmh / 120, "KM/H", String(Math.round(speedKmh)), "#38bdf8");
    drawDial(408, 84, 58, (rpm - 600) / 2600, "RPM", (rpm / 1e3).toFixed(1), rpm > 2600 ? "#ef4444" : "#22c55e");
    ctx.fillStyle = "#162436";
    ctx.fillRect(194, 18, 124, 58);
    ctx.strokeStyle = "#e8a427";
    ctx.lineWidth = 2;
    ctx.strokeRect(194, 18, 124, 58);
    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 40px sans-serif";
    ctx.textAlign = "center";
    const gTxt = gear === -1 ? "R" : gear === 0 ? "N" : String(gear);
    ctx.fillText(gTxt, 256, 61);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("FUEL", 194, 98);
    ctx.fillStyle = "#1e2f44";
    ctx.fillRect(194, 104, 124, 10);
    ctx.fillStyle = fuel < 20 ? "#ef4444" : "#22c55e";
    ctx.fillRect(194, 104, Math.max(0, Math.min(124, fuel / 100 * 124)), 10);
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(`TEMP ${Math.round(engTemp)}\xB0C`, 194, 132);
    ctx.fillStyle = "#1e2f44";
    ctx.fillRect(194, 138, 124, 10);
    const tNorm = Math.max(0, Math.min(1, (engTemp - 70) / 60));
    ctx.fillStyle = engTemp > 106 ? "#ef4444" : "#f59e0b";
    ctx.fillRect(194, 138, tNorm * 124, 10);
    const blinkOn = Math.floor(this.blinkTimer * 2.6) % 2 === 0;
    if (this.indicatorLeft && blinkOn) {
      ctx.fillStyle = "#22c55e";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText("\u25C0", 164, 48);
    }
    if (this.indicatorRight && blinkOn) {
      ctx.fillStyle = "#22c55e";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText("\u25B6", 330, 48);
    }
    this.dashTexture.needsUpdate = true;
  }
  applyAppearance(upgrades) {
    this.upgrades = upgrades;
    for (const m of this.paintMaterials) {
      m.color.set(upgrades.paintColor || this.spec.defaultColor);
    }
    for (const m of this.trimMaterials) {
      m.color.set(upgrades.trimColor || this.spec.trimColor);
    }
  }
  canShiftTo(targetGear, transmission, clutchHeld) {
    if (targetGear < -1 || targetGear > 6) return "limit";
    const speedKmh = Math.abs(this.prevForwardSpeed) * 3.6;
    if (targetGear === -1 && this.prevForwardSpeed > 1.2) return "badShift";
    if (targetGear >= 1 && this.prevForwardSpeed < -1.2) return "badShift";
    if (transmission === "manual") {
      if (targetGear !== 0 && speedKmh > 6.5 && !clutchHeld) {
        return "needClutch";
      }
      if (targetGear >= 1 && targetGear < this.gear) {
        const nextMaxKmh = this.spec.maxSpeedKmh * (GEAR_MAX_FRAC[targetGear] ?? 1) * 1.18;
        if (speedKmh > nextMaxKmh) return "badShift";
      }
    }
    return "ok";
  }
  shiftUp(transmission = "manual", clutchHeld = true) {
    const res = this.canShiftTo(this.gear + 1, transmission, clutchHeld);
    if (res === "ok") this.gear++;
    return res;
  }
  shiftDown(transmission = "manual", clutchHeld = true) {
    const res = this.canShiftTo(this.gear - 1, transmission, clutchHeld);
    if (res === "ok") this.gear--;
    return res;
  }
  applyTrafficImpact(pushDir, impactSpeedKmh) {
    const lv = this.body.linvel();
    const pushStrength = Math.min(8, Math.max(2.5, impactSpeedKmh * 0.14));
    this.body.setLinvel(
      {
        x: lv.x * 0.35 + pushDir.x * pushStrength,
        y: lv.y,
        z: lv.z * 0.35 + pushDir.z * pushStrength
      },
      true
    );
    const dmg = Math.min(22, Math.max(4, impactSpeedKmh * 0.25));
    this.damage = Math.min(100, this.damage + dmg);
    this.satisfaction = Math.max(0, this.satisfaction - dmg * 0.85);
  }
  resetToRoute(world, targetS) {
    const pos = this.getPosition();
    const smp = targetS !== void 0 ? world.samples[Math.min(
      world.samples.length - 1,
      Math.max(0, Math.floor(targetS / world.totalLength * (world.samples.length - 1)))
    )] : world.sampleRoute(pos);
    const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);
    const q = new THREE2.Quaternion().setFromAxisAngle(new THREE2.Vector3(0, 1, 0), yaw);
    this.body.setTranslation({ x: smp.point.x, y: smp.point.y + 1.45, z: smp.point.z }, true);
    this.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.syncVisuals(0, false, 1 / 60);
  }
  getPosition() {
    const t2 = this.body.translation();
    return new THREE2.Vector3(t2.x, t2.y, t2.z);
  }
  getQuaternion() {
    const r = this.body.rotation();
    return new THREE2.Quaternion(r.x, r.y, r.z, r.w);
  }
  step(dt, input, world, transmission, weather, timeOfDay, steeringSensitivity, callbacks) {
    const pos = this.getPosition();
    const quat = this.getQuaternion();
    const forward = new THREE2.Vector3(0, 0, 1).applyQuaternion(quat).normalize();
    const right = new THREE2.Vector3(1, 0, 0).applyQuaternion(quat).normalize();
    const up = new THREE2.Vector3(0, 1, 0).applyQuaternion(quat).normalize();
    const lv = this.body.linvel();
    const vel = new THREE2.Vector3(lv.x, lv.y, lv.z);
    const forwardSpeed = vel.dot(forward);
    const lateralSpeed = vel.dot(right);
    const speedKmh = Math.abs(forwardSpeed) * 3.6;
    const routeSample = world.sampleRoute(pos);
    this.lastRouteS = routeSample.s;
    this.lastLateralOffset = routeSample.lateralOffset;
    const rolledOver = up.y < 0.52;
    let surfaceGrip = 1;
    if (routeSample.surface === "gravel") surfaceGrip = 0.72;
    else if (routeSample.surface === "broken") surfaceGrip = 0.68;
    else if (routeSample.surface === "mud") surfaceGrip = 0.46;
    else if (routeSample.surface === "snow") surfaceGrip = 0.42;
    else if (routeSample.surface === "water") surfaceGrip = 0.54;
    else if (routeSample.surface === "bridge") surfaceGrip = 0.94;
    if (weather === "heavy_rain") surfaceGrip *= 0.74;
    else if (weather === "light_rain") surfaceGrip *= 0.85;
    else if (weather === "snow") surfaceGrip *= 0.68;
    const suspBonus = 1 + (this.upgrades.suspensionLevel - 1) * 0.1;
    const totalGrip = Math.min(1.28, surfaceGrip * this.spec.offroadGrip * suspBonus);
    if (this.prevBrakeHeld && input.brake < 0.1 && speedKmh > 12) {
      callbacks.onBrakeHiss();
    }
    this.prevBrakeHeld = input.brake > 0.45;
    if (transmission === "auto") {
      if (input.brake > 0.35 && forwardSpeed < 0.35 && input.throttle < 0.1) {
        if (this.gear !== -1) {
          this.gear = -1;
          callbacks.onGearShift();
        }
      } else if (input.throttle > 0.12 && this.gear <= 0) {
        this.gear = 1;
        callbacks.onGearShift();
      } else if (this.gear >= 1) {
        const gearTopKmh = this.spec.maxSpeedKmh * (GEAR_MAX_FRAC[this.gear] ?? 1);
        const upshiftRpm = routeSample.gradeDeg > 4.5 ? 2750 : 2420;
        const downshiftRpm = routeSample.gradeDeg > 4 ? 1480 : 1180;
        if ((this.rpm > upshiftRpm || speedKmh > gearTopKmh * 0.92) && this.gear < 6 && routeSample.gradeDeg < 7.5) {
          this.gear++;
          callbacks.onGearShift();
        } else if ((this.rpm < downshiftRpm || routeSample.gradeDeg > 5.5 && speedKmh < gearTopKmh * 0.48) && this.gear > 1) {
          this.gear--;
          callbacks.onGearShift();
        }
      }
    }
    const gearRatio = GEAR_RATIOS[this.gear] ?? 0;
    const clutchEngage = transmission === "manual" ? Math.max(0, 1 - input.clutch) : 1;
    const gearTopMs = this.spec.maxSpeedKmh / 3.6 * (GEAR_MAX_FRAC[this.gear] ?? 1) * (1 + (this.upgrades.engineLevel - 1) * 0.06);
    const speedRatioInGear = gearTopMs > 0.5 ? Math.abs(forwardSpeed) / gearTopMs : 0;
    const loadRpmBoost = Math.max(0, routeSample.gradeDeg) * input.throttle * 42;
    const coupledRpm = 780 + speedRatioInGear * 2280 + input.throttle * 260 + loadRpmBoost;
    const freeRevRpm = 750 + input.throttle * 2350;
    const targetRpm = this.gear === 0 ? freeRevRpm : THREE2.MathUtils.clamp(THREE2.MathUtils.lerp(freeRevRpm, coupledRpm, clutchEngage), 720, 3250);
    this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * 8.5);
    this.engineVibTime += dt * (18 + this.rpm / 3200 * 34);
    this.engineVibrationY = (this.spec.isElectric ? 8e-4 : 32e-4 + input.throttle * 28e-4) * Math.sin(this.engineVibTime);
    const engineLoad = input.throttle * (1 + Math.max(0, routeSample.gradeDeg) * 0.16);
    const engineHeatRate = engineLoad > 0.58 && this.rpm > 2150 ? 6.4 * engineLoad : -5.4;
    this.engineTemp = THREE2.MathUtils.clamp(this.engineTemp + engineHeatRate * dt, 75, 130);
    const massBrakeFactor = this.spec.massKg / 9200;
    const brakeLoad = input.brake * (speedKmh / 34) * massBrakeFactor * (1 + Math.max(0, -routeSample.gradeDeg) * 0.22);
    const brakeHeatRate = brakeLoad > 0.22 ? 12.6 * brakeLoad : -6.8;
    this.brakeTemp = THREE2.MathUtils.clamp(this.brakeTemp + brakeHeatRate * dt, 40, 140);
    const engineEff = this.engineTemp > 110 ? 0.54 : 1;
    const brakeEff = this.brakeTemp > 108 ? 0.44 : 1;
    if (this.fuel > 0 && (input.throttle > 0.05 || speedKmh > 1)) {
      const burn = (0.042 + input.throttle * 0.15 + Math.max(0, routeSample.gradeDeg) * 0.014) * dt;
      this.fuel = Math.max(0, this.fuel - burn);
    }
    const distFromRoadY = Math.abs(pos.y - (routeSample.point.y + 1.25));
    const grounded = !rolledOver && distFromRoadY < 2.25;
    const sens = THREE2.MathUtils.clamp(steeringSensitivity, 0.5, 2);
    this.smoothSteer += (input.steer - this.smoothSteer) * Math.min(1, dt * (5.5 + sens * 4.5));
    if (grounded) {
      const engineUpgradeMult = 1 + (this.upgrades.engineLevel - 1) * 0.16;
      const canDrive = this.fuel > 0.01 && !this.handbrake && !this.doorOpen && this.damage < 99;
      const maxSpeedMs = this.spec.maxSpeedKmh / 3.6 * (1 + (this.upgrades.engineLevel - 1) * 0.06);
      const slopeGravityAccel = gradeAccel(routeSample.gradeDeg);
      const uphillHighGearPenalty = routeSample.gradeDeg > 3.2 && this.gear >= 3 ? Math.max(0.32, 1 - (routeSample.gradeDeg - 3.2) * 0.072 * (this.gear - 2)) : 1;
      const loadedMass = loadedMassKg(this.spec.massKg, this.passengers);
      const torqueFactor = this.spec.isElectric ? 1.16 : dieselTorqueFactor(this.rpm);
      let driveAccel = 0;
      if (canDrive && input.throttle > 0.02 && gearRatio !== 0) {
        const gearSpeedCap = Math.min(maxSpeedMs, gearTopMs > 1 ? gearTopMs * 1.05 : maxSpeedMs);
        const dirSign = Math.sign(gearRatio);
        const revTaper = Math.sign(forwardSpeed) === dirSign && Math.abs(forwardSpeed) > gearSpeedCap * 0.88 ? THREE2.MathUtils.clamp((gearSpeedCap - Math.abs(forwardSpeed)) / (gearSpeedCap * 0.14), 0, 1) : 1;
        const rawForce = driveAccelMagnitude({
          maxTorque: this.spec.maxTorque,
          engineUpgradeMult,
          torqueFactor,
          engineEff,
          uphillPenalty: uphillHighGearPenalty,
          clutchEngage,
          gearRatio,
          loadedMass
        });
        driveAccel = dirSign * input.throttle * rawForce * revTaper * Math.min(1.08, totalGrip * 1.08);
      }
      if (canDrive && transmission === "auto" && this.gear === -1 && input.brake > 0.15 && forwardSpeed <= 0.25) {
        if (Math.abs(forwardSpeed) < 6.8) {
          driveAccel = -input.brake * 6.2 * totalGrip;
        }
      }
      let brakeDecel = 0;
      if (input.brake > 0.02 && !(transmission === "auto" && this.gear === -1 && forwardSpeed <= 0.15)) {
        if (Math.abs(forwardSpeed) > 0.08) {
          const massRatio = this.spec.massKg / loadedMass;
          brakeDecel = -Math.sign(forwardSpeed) * serviceBrakeDecel(input.brake, totalGrip, brakeEff, massRatio);
        } else {
          brakeDecel = -forwardSpeed * 6 * input.brake;
        }
      }
      if (this.handbrake || this.doorOpen) {
        brakeDecel = -Math.sign(forwardSpeed) * Math.min(Math.abs(forwardSpeed) * 9, 19);
      }
      if (input.throttle < 0.05 && clutchEngage > 0.5 && this.gear >= 1 && forwardSpeed > 3) {
        brakeDecel -= engineBrakeDecel(this.gear, this.rpm, this.spec.isElectric);
      }
      const rollCoeff = routeSample.surface === "mud" ? 0.48 : routeSample.surface === "water" ? 0.62 : routeSample.surface === "snow" ? 0.28 : routeSample.surface === "gravel" || routeSample.surface === "broken" ? 0.18 : 0.075;
      const aeroDrag = aeroDragAccel(forwardSpeed);
      const rollingDrag = -Math.sign(forwardSpeed) * Math.min(Math.abs(forwardSpeed) * 1.5, 1) * rollCoeff;
      const totalLongAccel = driveAccel + brakeDecel + slopeGravityAccel + aeroDrag + rollingDrag;
      const nextForward = forwardSpeed + totalLongAccel * dt;
      const lateralDamp = Math.exp(-totalGrip * 7.8 * dt);
      const nextLateral = lateralSpeed * lateralDamp;
      const newVel = new THREE2.Vector3().addScaledVector(forward, nextForward).addScaledVector(right, nextLateral);
      newVel.y = lv.y;
      if ((routeSample.inPothole || routeSample.surface === "broken") && speedKmh > 16) {
        if (routeSample.inPothole || Math.random() < 0.12) {
          newVel.y += (Math.random() - 0.35) * (routeSample.inPothole ? 1.35 : 0.7);
        }
      }
      this.body.setLinvel({ x: newVel.x, y: newVel.y, z: newVel.z }, true);
      this.wheelAngleRad = THREE2.MathUtils.clamp(
        this.smoothSteer * MAX_WHEEL_ANGLE_RAD * (0.75 + sens * 0.25),
        -MAX_WHEEL_ANGLE_RAD,
        MAX_WHEEL_ANGLE_RAD
      );
      const idealYaw = bicycleYawRate(forwardSpeed, this.wheelAngleRad);
      const latLimit = Math.min(tyreLateralLimit(totalGrip), rolloverLateralLimit());
      const yawRate = limitYawToLateralAccel(idealYaw, forwardSpeed, latLimit).yawRate;
      this.lastLateralAccel = forwardSpeed * yawRate;
      const av = this.body.angvel();
      const rollPush = -this.smoothSteer * Math.max(0, speedKmh - 28) * 0.014;
      this.body.setAngvel({ x: av.x * 0.85, y: yawRate, z: av.z * 0.82 + rollPush * dt * 8 }, true);
      const euler = new THREE2.Euler().setFromQuaternion(quat, "YXZ");
      if (Math.abs(euler.z) < 0.45 && speedKmh < 62) {
        const righting = -euler.z * 3.8 * suspBonus;
        this.body.applyTorqueImpulse({ x: forward.x * righting * dt * 80, y: 0, z: forward.z * righting * dt * 80 }, true);
      }
      const longAccelClamped = THREE2.MathUtils.clamp((nextForward - forwardSpeed) / Math.max(1e-3, dt), -10, 8);
      const targetPitch = -longAccelClamped * 35e-4;
      const targetRoll = THREE2.MathUtils.clamp(this.lastLateralAccel / GRAVITY, -0.5, 0.5) * 0.07;
      const road = roadInput(routeSample.s, routeSample.surface, routeSample.inPothole, Math.abs(forwardSpeed));
      stepBodyMotion(
        this.bodyMotion,
        { pitch: targetPitch, roll: targetRoll, heave: road.z, heaveVel: road.dz },
        1 + (this.upgrades.suspensionLevel - 1) * 0.1,
        dt
      );
      this.cockpitPitchOffset = this.bodyMotion.pitch.x;
      this.cockpitRollOffset = this.bodyMotion.roll.x;
      this.cockpitHeaveOffset = this.bodyMotion.heave.x;
      world.emitTireDust(pos, forward, right, routeSample.surface, speedKmh);
    }
    this.prevForwardSpeed = forwardSpeed;
    world.emitExhaust(pos, forward, right, up, input.throttle, speedKmh, dt, !this.spec.isElectric && this.fuel > 0.01);
    const decelSpike = this.prevSpeedKmh - speedKmh;
    if (decelSpike > 18) {
      const dmgAdd = Math.min(28, (decelSpike - 16) * 0.85);
      this.damage = Math.min(100, this.damage + dmgAdd);
      this.satisfaction = Math.max(0, this.satisfaction - dmgAdd * 0.9);
      callbacks.onCrash(Math.min(1, dmgAdd / 20));
    }
    this.prevSpeedKmh = speedKmh;
    this.complaintCooldown = Math.max(0, this.complaintCooldown - dt);
    if (this.passengers > 0 && this.complaintCooldown <= 0 && (Math.abs(lateralSpeed) > 4 && speedKmh > 25 || speedKmh > routeSample.speedLimitKmh + 22 || (routeSample.surface === "mud" || routeSample.surface === "snow") && speedKmh > 44 || Math.abs(routeSample.lateralOffset) > routeSample.roadHalfWidth + 0.4)) {
      this.satisfaction = Math.max(0, this.satisfaction - 4.5);
      this.complaintCooldown = 6;
      callbacks.onDangerComplaint();
    }
    const stepDist = pos.distanceTo(this.lastPos);
    if (stepDist < 12) this.distanceTraveledM += stepDist;
    this.lastPos.copy(pos);
    const wipersActive = this.wipersManual || weather === "light_rain" || weather === "heavy_rain" || weather === "snow";
    const wiperSpeed = weather === "heavy_rain" ? 5.6 : 3.4;
    if (wipersActive) {
      this.wiperPhase += dt * wiperSpeed;
    } else {
      this.wiperPhase *= Math.max(0, 1 - dt * 5);
    }
    this.wheelSpin += forwardSpeed / 0.52 * dt;
    const targetDoor = this.doorOpen ? -Math.PI * 0.46 : 0;
    this.doorAngle += (targetDoor - this.doorAngle) * Math.min(1, dt * 6);
    this.blinkTimer += dt;
    this.syncVisuals(input.brake, wipersActive, dt);
    this.dashTimer += dt;
    if (this.dashTimer >= 0.066) {
      this.dashTimer = 0;
      this.drawDashboard(speedKmh, this.rpm, this.gear, this.fuel, this.engineTemp);
    }
    let atBusStop = false;
    let nextStopDistM = Math.max(0, world.totalLength - routeSample.s);
    for (const stop of world.busStops) {
      if (!stop.served && stop.s >= routeSample.s - 18) {
        const d = stop.position.distanceTo(pos);
        nextStopDistM = Math.max(0, stop.s - routeSample.s);
        if (d < 11.5) atBusStop = true;
        break;
      }
    }
    const atPetrolPump = world.petrolPumps.some((p) => p.position.distanceTo(pos) < 11);
    const hourNorm = (timeOfDay % 24 + 24) % 24;
    const isNight = hourNorm < 5.6 || hourNorm > 18.6;
    const headlightsNeeded = (isNight || weather === "fog" || weather === "heavy_rain") && !this.headlights;
    return {
      speedKmh,
      speedLimitKmh: routeSample.speedLimitKmh,
      rpm: this.rpm,
      gear: this.gear,
      throttle: input.throttle,
      brake: input.brake,
      clutch: input.clutch,
      steer: this.smoothSteer,
      handbrake: this.handbrake,
      doorOpen: this.doorOpen,
      headlights: this.headlights,
      headlightsNeeded,
      wipersOn: wipersActive,
      isReversing: this.gear === -1,
      indicatorLeft: this.indicatorLeft,
      indicatorRight: this.indicatorRight,
      fuel: this.fuel,
      engineTemp: this.engineTemp,
      brakeTemp: this.brakeTemp,
      damage: this.damage,
      surface: routeSample.surface,
      gradeDeg: routeSample.gradeDeg,
      onSingleLaneBridge: routeSample.isSingleLaneBridge,
      rolledOver,
      passengers: this.passengers,
      maxPassengers: this.spec.capacity,
      satisfaction: this.satisfaction,
      routeProgress: routeSample.t,
      distanceTraveledM: this.distanceTraveledM,
      totalDistanceM: world.totalLength,
      nextStopDistM,
      atBusStop,
      atPetrolPump,
      stopsCompleted: this.stopsCompleted,
      totalStops: world.busStops.length,
      tripFareEarned: this.tripFareEarned
    };
  }
  syncVisuals(brakeInput, wipersActive, dt = 1 / 60) {
    const t2 = this.body.translation();
    const r = this.body.rotation();
    this.meshRoot.position.set(t2.x, t2.y, t2.z);
    this.meshRoot.quaternion.set(r.x, r.y, r.z, r.w);
    if (this.cockpitHeaveOffset !== 0) {
      const up = new THREE2.Vector3(0, 1, 0).applyQuaternion(this.meshRoot.quaternion);
      this.meshRoot.position.addScaledVector(up, this.cockpitHeaveOffset);
    }
    for (const w of this.wheelSpinPivots) {
      w.rotation.x = this.wheelSpin;
    }
    for (const fw of this.frontWheelSteerPivots) {
      fw.rotation.y = this.wheelAngleRad;
    }
    if (this.steeringWheelSpin) {
      this.steeringWheelSpin.rotation.y = -this.smoothSteer * 2.5;
    }
    if (this.gearStickPivot) {
      const targetGX = this.gear === 0 ? 0 : this.gear === -1 || this.gear % 2 === 1 ? 0.22 : -0.22;
      const targetGZ = this.gear === -1 ? -0.24 : this.gear === 0 ? 0 : this.gear <= 2 ? -0.14 : this.gear <= 4 ? 0 : 0.16;
      this.gearStickX += (targetGX - this.gearStickX) * Math.min(1, dt * 14);
      this.gearStickZ += (targetGZ - this.gearStickZ) * Math.min(1, dt * 14);
      this.gearStickPivot.rotation.set(this.gearStickX, 0, this.gearStickZ);
    }
    if (this.doorPivot) {
      this.doorPivot.rotation.y = this.doorAngle;
    }
    const wiperAng = wipersActive ? Math.sin(this.wiperPhase) * 0.68 : -0.58;
    if (this.wiperL) this.wiperL.rotation.z = wiperAng;
    if (this.wiperR) this.wiperR.rotation.z = wiperAng;
    const visibleSlots = Math.min(this.seatedPax.length, Math.ceil(this.passengers / Math.max(1, this.spec.capacity) * this.seatedPax.length));
    for (let i = 0; i < this.seatedPax.length; i++) {
      this.seatedPax[i].visible = i < visibleSlots;
    }
    const hlIntensity = this.headlights ? 135 : 0;
    this.headSpotL.intensity = hlIntensity;
    this.headSpotR.intensity = hlIntensity;
    for (const m of this.headlightMeshes) {
      m.material.emissiveIntensity = this.headlights ? 3.2 : 0.3;
    }
    const braking = brakeInput > 0.1 || this.handbrake;
    for (const m of this.brakeLightMeshes) {
      m.material.emissiveIntensity = braking ? 3.4 : this.headlights ? 1.1 : 0.35;
    }
    for (const m of this.reverseLightMeshes) {
      m.material.emissiveIntensity = this.gear === -1 ? 3 : 0.08;
    }
    const blinkOn = Math.floor(this.blinkTimer * 2.6) % 2 === 0;
    for (const m of this.indicatorLeftMeshes) {
      m.material.emissiveIntensity = this.indicatorLeft && blinkOn ? 3 : 0.1;
    }
    for (const m of this.indicatorRightMeshes) {
      m.material.emissiveIntensity = this.indicatorRight && blinkOn ? 3 : 0.1;
    }
  }
  dispose(scene) {
    scene.remove(this.meshRoot);
    this.dashTexture.dispose();
    this.rapierWorld.removeCollider(this.collider, false);
    this.rapierWorld.removeRigidBody(this.body);
  }
};

// src/traffic.ts
import * as THREE3 from "three";
var VEHICLE_SPECS = {
  bus: {
    protoName: "TrafficBus",
    cruiseKmh: [30, 42],
    halfW: 1.2,
    halfL: 3.9,
    colors: ["#1e5f99", "#1c7c54", "#c96a18", "#b83227"]
  },
  car: {
    protoName: "TrafficCar",
    cruiseKmh: [40, 54],
    halfW: 0.9,
    halfL: 2.1,
    colors: ["#e2e8f0", "#334155", "#b91c1c", "#1d4ed8", "#eab308"]
  },
  jeep: {
    protoName: "TrafficJeep",
    cruiseKmh: [36, 48],
    halfW: 0.96,
    halfL: 2.25,
    colors: ["#1f5f3b", "#e5e7eb", "#7c2d12", "#1e3a5f"]
  },
  truck: {
    protoName: "TrafficTruck",
    cruiseKmh: [26, 36],
    halfW: 1.15,
    halfL: 3.4,
    colors: ["#d95f18", "#0f766e", "#b45309", "#991b1b"]
  },
  moto: {
    protoName: "TrafficMoto",
    cruiseKmh: [42, 58],
    halfW: 0.42,
    halfL: 0.95,
    colors: ["#dc2626", "#2563eb", "#111827", "#f59e0b"]
  }
};
var DENSITY_COUNT = {
  off: 0,
  low: 4,
  medium: 8,
  high: 14
};
var KIND_POOL = ["car", "jeep", "moto", "bus", "truck", "car", "jeep", "moto"];
var TrafficManager = class {
  group = new THREE3.Group();
  vehicles = [];
  prototypes = /* @__PURE__ */ new Map();
  world;
  density = "medium";
  collisionCooldown = 0;
  constructor(scene, world, trafficGltf, density) {
    this.world = world;
    this.density = density;
    for (const [kind, spec] of Object.entries(VEHICLE_SPECS)) {
      let found = null;
      trafficGltf.traverse((o) => {
        if (o.name === spec.protoName) found = o;
      });
      if (found) this.prototypes.set(kind, found);
    }
    scene.add(this.group);
    this.rebuild(density, 0);
  }
  get activeCount() {
    return this.vehicles.length;
  }
  setDensity(density, playerS) {
    if (this.density === density && this.vehicles.length === DENSITY_COUNT[density]) return;
    this.density = density;
    this.rebuild(density, playerS);
  }
  clearVehicles() {
    for (const v of this.vehicles) {
      this.group.remove(v.mesh);
      v.mesh.traverse((o) => {
        if (o instanceof THREE3.Mesh && o.material instanceof THREE3.Material) {
          o.material.dispose();
        }
      });
    }
    this.vehicles = [];
  }
  rebuild(density, playerS) {
    this.clearVehicles();
    const count = DENSITY_COUNT[density];
    if (count <= 0) return;
    const totalLen = this.world.totalLength;
    const spacing = Math.max(58, (totalLen - 90) / count);
    for (let i = 0; i < count; i++) {
      const kind = KIND_POOL[i % KIND_POOL.length];
      const proto = this.prototypes.get(kind);
      if (!proto) continue;
      const mesh = proto.clone(true);
      mesh.position.set(0, 0, 0);
      const spec = VEHICLE_SPECS[kind];
      const paintHex = spec.colors ? spec.colors[i % spec.colors.length] : null;
      const headlightMats = [];
      const taillightMats = [];
      mesh.traverse((obj) => {
        if (obj instanceof THREE3.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.material instanceof THREE3.MeshStandardMaterial) {
            obj.material = obj.material.clone();
            const mName = obj.material.name;
            if (mName === "TrafficHeadlight") {
              headlightMats.push(obj.material);
            } else if (mName === "TrafficTaillight") {
              taillightMats.push(obj.material);
            } else if (paintHex && (mName === "TrafficBusPaint" || mName === "TrafficCarPaint" || mName === "TrafficJeepPaint" || mName === "TrafficTruckCab" || mName === "TrafficMotoPaint")) {
              obj.material.color.set(paintHex);
            }
          }
        }
      });
      this.group.add(mesh);
      let spawnS = playerS + 75 + i * spacing;
      if (spawnS > totalLen - 25) {
        spawnS = 65 + (spawnS - 65) % Math.max(120, totalLen - 90);
      }
      const smp = this.world.sampleAtS(spawnS);
      const laneOffset = -Math.max(1.4, smp.roadHalfWidth * 0.48);
      const [minKmh, maxKmh] = spec.cruiseKmh;
      const cruiseMs = (minKmh + i * 37 % 100 / 100 * (maxKmh - minKmh)) / 3.6;
      this.vehicles.push({
        kind,
        mesh,
        s: spawnS,
        speedMs: cruiseMs,
        cruiseSpeedMs: cruiseMs,
        lateralOffset: laneOffset,
        targetLateralOffset: laneOffset,
        halfWidth: spec.halfW,
        halfLength: spec.halfL,
        headlightMats,
        taillightMats,
        hornCooldown: 1 + i % 4,
        braking: false
      });
    }
  }
  step(dt, playerPos, playerS, playerLateral, playerSpeedKmh, timeOfDay, weather, callbacks) {
    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    const hourNorm = (timeOfDay % 24 + 24) % 24;
    const lightsOn = hourNorm < 6 || hourNorm > 18.2 || weather === "fog" || weather === "heavy_rain";
    const totalLen = this.world.totalLength;
    let oncomingOnSingleLaneBridge = false;
    const playerOnSingleBridge = this.world.bridges.find(
      (b) => b.isSingleLane && playerS >= b.startS - 14 && playerS <= b.endS + 6
    );
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      v.hornCooldown = Math.max(0, v.hornCooldown - dt);
      const smp = this.world.sampleAtS(v.s);
      const normalLane = -Math.max(1.35, smp.roadHalfWidth * 0.46);
      v.targetLateralOffset = smp.isSingleLaneBridge ? 0 : normalLane;
      if (smp.isSingleLaneBridge && v.s > playerS && v.s - playerS < 85) {
        oncomingOnSingleLaneBridge = true;
      }
      let desiredSpeed = v.cruiseSpeedMs;
      if (smp.surface === "mud" || smp.surface === "snow" || smp.surface === "water") {
        desiredSpeed *= 0.62;
      } else if (smp.surface === "gravel" || smp.surface === "broken") {
        desiredSpeed *= 0.78;
      }
      if (smp.isSingleLaneBridge) {
        desiredSpeed = Math.min(desiredSpeed, 22 / 3.6);
      }
      if (playerOnSingleBridge && v.s > playerOnSingleBridge.endS && v.s < playerOnSingleBridge.endS + 26) {
        desiredSpeed = 0;
      }
      for (let j = 0; j < this.vehicles.length; j++) {
        if (i === j) continue;
        const other = this.vehicles[j];
        const gap = v.s - other.s;
        if (gap > 0 && gap < v.halfLength + other.halfLength + 12) {
          desiredSpeed = Math.min(desiredSpeed, other.speedMs * 0.85);
          if (gap < v.halfLength + other.halfLength + 5) desiredSpeed = 0;
        }
      }
      const dsPlayer = v.s - playerS;
      const latGap = Math.abs(v.lateralOffset - playerLateral);
      if (dsPlayer > 0 && dsPlayer < 46) {
        const isNarrowOrCurve = smp.roadHalfWidth < 4.7 || Math.abs(smp.gradeDeg) > 4.5 || latGap < 2.6;
        if (isNarrowOrCurve && dsPlayer < 34 && dsPlayer > 10 && v.hornCooldown <= 0) {
          v.hornCooldown = 7.5;
          const pitch2 = v.kind === "moto" ? 1.55 : v.kind === "car" ? 1.28 : v.kind === "jeep" ? 1.12 : 0.82;
          callbacks.onTrafficHorn(pitch2);
        }
        const minSafeLat = v.halfWidth + 1.35;
        if (latGap < minSafeLat) {
          if (dsPlayer < 18) {
            desiredSpeed = 0;
          } else {
            desiredSpeed = Math.min(desiredSpeed, 14 / 3.6);
          }
          v.targetLateralOffset = Math.max(-smp.roadHalfWidth + v.halfWidth + 0.25, normalLane - 0.55);
        }
      }
      const accelRate = desiredSpeed < v.speedMs ? 9.5 : 3.2;
      v.braking = desiredSpeed < v.speedMs - 1.2 || desiredSpeed === 0;
      v.speedMs += (desiredSpeed - v.speedMs) * Math.min(1, dt * accelRate);
      if (v.speedMs < 0.05 && desiredSpeed === 0) v.speedMs = 0;
      v.s -= v.speedMs * dt;
      if (v.s < 18 || v.s < playerS - 85) {
        const respawnS = Math.min(totalLen - 18, Math.max(playerS + 145 + i % 5 * 32, totalLen * 0.25));
        if (respawnS > playerS + 65 && respawnS < totalLen - 12) {
          v.s = respawnS;
          const rsmp = this.world.sampleAtS(v.s);
          v.lateralOffset = -Math.max(1.35, rsmp.roadHalfWidth * 0.46);
          v.speedMs = v.cruiseSpeedMs;
        } else {
          v.s = totalLen - 16 - i % 4 * 20;
          v.speedMs = v.cruiseSpeedMs;
        }
      }
      v.lateralOffset += (v.targetLateralOffset - v.lateralOffset) * Math.min(1, dt * 3.5);
      const cur = this.world.sampleAtS(v.s);
      const wx = cur.point.x + cur.right.x * v.lateralOffset;
      const wy = cur.point.y + 0.03;
      const wz = cur.point.z + cur.right.z * v.lateralOffset;
      v.mesh.position.set(wx, wy, wz);
      const fwdX = -cur.tangent.x;
      const fwdY = -cur.tangent.y;
      const fwdZ = -cur.tangent.z;
      const yaw = Math.atan2(fwdX, fwdZ);
      const pitch = -Math.asin(THREE3.MathUtils.clamp(fwdY, -0.45, 0.45));
      v.mesh.rotation.order = "YXZ";
      v.mesh.rotation.set(pitch, yaw, 0);
      for (const hm of v.headlightMats) {
        hm.emissiveIntensity = lightsOn ? 3.8 : 0.35;
      }
      for (const tm of v.taillightMats) {
        tm.emissiveIntensity = v.braking ? 3.2 : lightsOn ? 1.1 : 0.25;
      }
      if (this.collisionCooldown <= 0) {
        const dx = playerPos.x - wx;
        const dz = playerPos.z - wz;
        const dy = Math.abs(playerPos.y - (wy + 1.1));
        const distSq = dx * dx + dz * dz;
        const hitRadius = v.halfWidth + 1.45;
        if (dy < 2.4 && distSq < hitRadius * hitRadius) {
          this.collisionCooldown = 1.25;
          const pushDir = new THREE3.Vector3(dx, 0, dz).normalize();
          if (pushDir.lengthSq() < 0.01) pushDir.copy(cur.right);
          const relSpeed = playerSpeedKmh + v.speedMs * 3.6;
          v.speedMs = 0;
          callbacks.onCollision(pushDir, relSpeed);
        }
      }
    }
    return { oncomingOnSingleLaneBridge };
  }
  dispose(scene) {
    this.clearVehicles();
    scene.remove(this.group);
  }
};

// src/ui.ts
var MODES = ["career", "free", "passenger", "offroad", "night", "dangerous"];
var WEATHERS = ["clear", "cloudy", "fog", "light_rain", "heavy_rain", "snow"];
var TRAFFIC_LEVELS = ["off", "low", "medium", "high"];
var GameUI = class {
  cb;
  save;
  titleOverlay;
  hudOverlay;
  modalOverlay;
  modalTitle;
  modalBody;
  resultOverlay;
  toastBanner;
  startBtn;
  activeModal = "none";
  toastTimer = 0;
  steerLeftHeld = false;
  steerRightHeld = false;
  wheelDragging = false;
  wheelAngle = 0;
  constructor(save, cb) {
    this.save = save;
    this.cb = cb;
    this.titleOverlay = document.getElementById("title-overlay");
    this.hudOverlay = document.getElementById("hud-overlay");
    this.modalOverlay = document.getElementById("modal-overlay");
    this.modalTitle = document.getElementById("modal-title");
    this.modalBody = document.getElementById("modal-body");
    this.resultOverlay = document.getElementById("result-overlay");
    this.toastBanner = document.getElementById("hud-toast");
    this.startBtn = document.getElementById("btn-start-drive");
    this.bindStaticEvents();
    this.refreshLocalization();
  }
  setReady() {
    this.startBtn.disabled = false;
    this.startBtn.setAttribute("data-gate", "ready");
    const loadingNote = document.getElementById("loading-status");
    if (loadingNote) loadingNote.style.display = "none";
  }
  syncSave(save) {
    this.save = save;
    this.refreshLocalization();
    if (this.activeModal !== "none") {
      this.openModal(this.activeModal);
    }
  }
  bindStaticEvents() {
    this.startBtn.addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onStartDrive();
    });
    document.getElementById("btn-daily-reward").addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onClaimDaily();
    });
    document.getElementById("btn-open-garage").addEventListener("click", () => {
      this.cb.onClickSound();
      this.openModal("garage");
    });
    document.getElementById("btn-open-routes").addEventListener("click", () => {
      this.cb.onClickSound();
      this.openModal("routes");
    });
    document.getElementById("btn-open-settings").addEventListener("click", () => {
      this.cb.onClickSound();
      this.openModal("settings");
    });
    document.getElementById("btn-title-lang").addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onChangeLang(this.save.settings.lang === "en" ? "ne" : "en");
    });
    document.getElementById("btn-modal-close").addEventListener("click", () => {
      this.cb.onClickSound();
      this.closeModal();
    });
    document.getElementById("btn-hud-cam").addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onCycleCamera();
    });
    document.getElementById("btn-hud-lang").addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onChangeLang(this.save.settings.lang === "en" ? "ne" : "en");
    });
    document.getElementById("btn-hud-mute").addEventListener("click", () => {
      this.cb.onToggleMute();
    });
    document.getElementById("btn-hud-pause").addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onPauseToggle();
    });
    document.getElementById("btn-horn").addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.cb.onHorn();
    });
    document.getElementById("btn-lights").addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onToggleLights();
    });
    document.getElementById("btn-wipers").addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onToggleWipers();
    });
    document.getElementById("btn-ind-l").addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onToggleIndicator("left");
    });
    document.getElementById("btn-ind-r").addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onToggleIndicator("right");
    });
    document.getElementById("btn-door").addEventListener("click", () => {
      this.cb.onToggleDoor();
    });
    document.getElementById("btn-handbrake").addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onToggleHandbrake();
    });
    document.getElementById("btn-gear-up").addEventListener("click", () => {
      this.cb.onShiftUp();
    });
    document.getElementById("btn-gear-down").addEventListener("click", () => {
      this.cb.onShiftDown();
    });
    document.getElementById("btn-hud-refuel").addEventListener("click", () => {
      this.cb.onRefuelBus();
    });
    document.getElementById("btn-hud-recover").addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onRecover();
    });
    this.bindHoldButton("btn-gas", (down) => this.cb.onTouchInputChange({ throttle: down ? 1 : 0 }));
    this.bindHoldButton("btn-brake", (down) => this.cb.onTouchInputChange({ brake: down ? 1 : 0 }));
    this.bindHoldButton("btn-clutch", (down) => this.cb.onTouchInputChange({ clutch: down ? 1 : 0 }));
    this.bindHoldButton("btn-steer-l", (down) => {
      this.steerLeftHeld = down;
      this.emitButtonSteer();
    });
    this.bindHoldButton("btn-steer-r", (down) => {
      this.steerRightHeld = down;
      this.emitButtonSteer();
    });
    const wheelEl = document.getElementById("touch-steering-wheel");
    const updateWheelFromEvent = (e) => {
      const rect = wheelEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const sens = this.save.settings.steeringSensitivity || 1;
      const dx = (e.clientX - cx) / (rect.width * 0.48) * sens;
      const clamped = Math.max(-1, Math.min(1, dx));
      this.wheelAngle = clamped * 115;
      wheelEl.style.transform = `rotate(${this.wheelAngle}deg)`;
      this.cb.onTouchInputChange({ steer: -clamped });
    };
    wheelEl.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.wheelDragging = true;
      try {
        wheelEl.setPointerCapture(e.pointerId);
      } catch {
      }
      updateWheelFromEvent(e);
    });
    wheelEl.addEventListener("pointermove", (e) => {
      if (!this.wheelDragging) return;
      updateWheelFromEvent(e);
    });
    const endWheel = () => {
      this.wheelDragging = false;
      this.wheelAngle = 0;
      wheelEl.style.transform = "rotate(0deg)";
      this.cb.onTouchInputChange({ steer: 0 });
    };
    wheelEl.addEventListener("pointerup", endWheel);
    wheelEl.addEventListener("pointercancel", endWheel);
    wheelEl.addEventListener("lostpointercapture", endWheel);
    document.getElementById("btn-result-restart").addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onRestart();
    });
    document.getElementById("btn-result-menu").addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onMainMenu();
    });
  }
  bindHoldButton(id, onChange) {
    const el = document.getElementById(id);
    let activePointerId = null;
    const setDown = (down) => {
      el.classList.toggle("pressed", down);
      onChange(down);
    };
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      activePointerId = e.pointerId;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
      }
      setDown(true);
    });
    const release = (e) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      activePointerId = null;
      setDown(false);
    };
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("lostpointercapture", () => {
      if (activePointerId !== null) {
        activePointerId = null;
        setDown(false);
      }
    });
  }
  emitButtonSteer() {
    const steer = (this.steerLeftHeld ? 1 : 0) - (this.steerRightHeld ? 1 : 0);
    this.cb.onTouchInputChange({ steer });
  }
  showScreen(screen) {
    this.titleOverlay.style.display = screen === "title" ? "flex" : "none";
    this.hudOverlay.style.display = screen === "playing" ? "block" : "none";
    this.resultOverlay.style.display = screen === "gameover" ? "flex" : "none";
    if (screen === "playing") {
      this.closeModal();
    }
  }
  showResult(won, reasonKey, earned, satisfaction, satBonus = 0) {
    const lang = this.save.settings.lang;
    this.showScreen("gameover");
    document.getElementById("result-title").textContent = t(lang, won ? "missionComplete" : "gameOver");
    document.getElementById("result-reason").textContent = t(lang, reasonKey);
    const bonusTxt = satBonus > 0 ? ` (+${t(lang, "satBonus")} NPR ${satBonus.toLocaleString()})` : "";
    document.getElementById("result-earned").textContent = `${t(lang, "earnings")}: NPR ${Math.round(earned).toLocaleString()}${bonusTxt}`;
    document.getElementById("result-sat").textContent = `${t(lang, "satisfaction")}: ${Math.round(satisfaction)}%`;
  }
  showToast(text, duration = 3.2, isWarning = false) {
    this.toastBanner.textContent = text;
    this.toastBanner.className = isWarning ? "hud-toast warn" : "hud-toast";
    this.toastBanner.style.opacity = "1";
    this.toastTimer = duration;
  }
  tickToast(dt) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastBanner.style.opacity = "0";
      }
    }
  }
  openModal(kind) {
    this.activeModal = kind;
    this.modalOverlay.style.display = "flex";
    const lang = this.save.settings.lang;
    if (kind === "garage") {
      this.modalTitle.textContent = `${t(lang, "garage")} \u2014 NPR ${Math.round(this.save.money).toLocaleString()}`;
      this.renderGarageBody();
    } else if (kind === "routes") {
      this.modalTitle.textContent = `${t(lang, "selectRoute")} \u2014 NPR ${Math.round(this.save.money).toLocaleString()}`;
      this.renderRoutesBody();
    } else if (kind === "settings") {
      this.modalTitle.textContent = t(lang, "settings");
      this.renderSettingsBody();
    } else if (kind === "pause") {
      this.modalTitle.textContent = t(lang, "title");
      this.renderPauseBody();
    }
  }
  closeModal() {
    this.activeModal = "none";
    this.modalOverlay.style.display = "none";
  }
  isModalOpen() {
    return this.activeModal !== "none";
  }
  renderGarageBody() {
    const lang = this.save.settings.lang;
    const activeBus = BUS_FLEET.find((b) => b.id === this.save.selectedBusId) ?? BUS_FLEET[0];
    const upg = this.save.upgrades[activeBus.id] ?? {
      engineLevel: 1,
      suspensionLevel: 1,
      paintColor: activeBus.defaultColor,
      trimColor: activeBus.trimColor
    };
    const engCost = upg.engineLevel * 1200;
    const suspCost = upg.suspensionLevel * 1e3;
    this.modalBody.innerHTML = `
      <div class="garage-grid">
        ${BUS_FLEET.map((b) => {
      const owned = this.save.ownedBuses.includes(b.id);
      const selected = this.save.selectedBusId === b.id;
      return `
            <div class="card ${selected ? "active" : ""}">
              <div class="card-brand">${b.brand}</div>
              <div class="card-title">${lang === "ne" ? b.nameNe : b.nameEn}</div>
              <div class="card-desc">${lang === "ne" ? b.descNe : b.descEn}</div>
              <div class="card-stats">
                <span>${t(lang, "capacity")}: ${b.capacity}</span>
                <span>${t(lang, "torque")}: ${b.maxTorque}</span>
                <span>${t(lang, "offroad")}: ${Math.round(b.offroadGrip * 100)}%</span>
              </div>
              <button class="btn-small ${selected ? "btn-active" : owned ? "btn-secondary" : "btn-primary"}" data-bus-act="${owned ? "select" : "buy"}" data-bus-id="${b.id}">
                ${selected ? t(lang, "selected") : owned ? t(lang, "select") : `${t(lang, "buy")} (NPR ${b.price.toLocaleString()})`}
              </button>
            </div>
          `;
    }).join("")}
      </div>
      <div class="upgrade-bar">
        <div class="upgrade-col">
          <div class="upgrade-label">${t(lang, "paintColor")}</div>
          <div class="swatch-row">
            ${PAINT_SWATCHES.map(
      (s) => `<button class="swatch ${upg.paintColor === s.hex ? "active" : ""}" style="background:${s.hex}" title="${s.name}" data-paint="${s.hex}"></button>`
    ).join("")}
          </div>
        </div>
        <div class="upgrade-col actions">
          <button class="btn-small btn-secondary" id="btn-upg-eng" ${upg.engineLevel >= 4 ? "disabled" : ""}>
            ${t(lang, "upgradeEngine")} Lv.${upg.engineLevel}/4 ${upg.engineLevel < 4 ? `(NPR ${engCost})` : "MAX"}
          </button>
          <button class="btn-small btn-secondary" id="btn-upg-susp" ${upg.suspensionLevel >= 4 ? "disabled" : ""}>
            ${t(lang, "upgradeSusp")} Lv.${upg.suspensionLevel}/4 ${upg.suspensionLevel < 4 ? `(NPR ${suspCost})` : "MAX"}
          </button>
          <button class="btn-small btn-secondary" id="btn-garage-repair">${t(lang, "repair")} (NPR 300)</button>
          <button class="btn-small btn-secondary" id="btn-garage-refuel">${t(lang, "refuel")} (NPR 200)</button>
        </div>
      </div>
    `;
    this.modalBody.querySelectorAll("[data-bus-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.cb.onClickSound();
        const id = btn.dataset.busId;
        if (btn.dataset.busAct === "buy") this.cb.onBuyBus(id);
        else this.cb.onSelectBus(id);
      });
    });
    this.modalBody.querySelectorAll("[data-paint]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.cb.onClickSound();
        this.cb.onPaintBus(btn.dataset.paint);
      });
    });
    document.getElementById("btn-upg-eng")?.addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onUpgradeEngine();
    });
    document.getElementById("btn-upg-susp")?.addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onUpgradeSusp();
    });
    document.getElementById("btn-garage-repair")?.addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onRepairBus();
    });
    document.getElementById("btn-garage-refuel")?.addEventListener("click", () => {
      this.cb.onClickSound();
      this.cb.onRefuelBus();
    });
  }
  renderRoutesBody() {
    const lang = this.save.settings.lang;
    this.modalBody.innerHTML = `
      <div class="mode-pills">
        ${MODES.map(
      (m) => `
          <button class="pill-btn ${this.save.selectedModeId === m ? "active" : ""}" data-mode="${m}">
            ${t(lang, `mode_${m}`)}
          </button>
        `
    ).join("")}
      </div>
      <div class="garage-grid">
        ${ROUTES.map((r) => {
      const unlocked = this.save.unlockedRoutes.includes(r.id);
      const selected = this.save.selectedRouteId === r.id;
      const stars = "\u2605".repeat(r.difficulty) + "\u2606".repeat(5 - r.difficulty);
      return `
            <div class="card ${selected ? "active" : ""}">
              <div class="card-brand">${stars} \xB7 ${(r.distanceM / 1e3).toFixed(1)} KM</div>
              <div class="card-title">${lang === "ne" ? r.nameNe : r.nameEn}</div>
              <div class="card-desc">${lang === "ne" ? r.descNe : r.descEn}</div>
              <div class="card-stats">
                <span>${t(lang, "stops")}: ${r.stops}</span>
                <span>NPR ${r.baseReward.toLocaleString()}</span>
              </div>
              <button class="btn-small ${selected ? "btn-active" : unlocked ? "btn-secondary" : "btn-primary"}" data-route-act="${unlocked ? "select" : "unlock"}" data-route-id="${r.id}">
                ${selected ? t(lang, "selected") : unlocked ? t(lang, "select") : `${t(lang, "unlock")} (NPR ${r.unlockCost.toLocaleString()})`}
              </button>
            </div>
          `;
    }).join("")}
      </div>
    `;
    this.modalBody.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.cb.onClickSound();
        this.cb.onSelectMode(btn.dataset.mode);
      });
    });
    this.modalBody.querySelectorAll("[data-route-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.cb.onClickSound();
        const id = btn.dataset.routeId;
        if (btn.dataset.routeAct === "unlock") this.cb.onUnlockRoute(id);
        else this.cb.onSelectRoute(id);
      });
    });
  }
  renderSettingsBody() {
    const s = this.save.settings;
    const lang = s.lang;
    this.modalBody.innerHTML = `
      <div class="settings-list">
        <div class="setting-row">
          <span>${t(lang, "langLabel")}</span>
          <div class="btn-group">
            <button class="pill-btn ${s.lang === "ne" ? "active" : ""}" data-set-lang="ne">\u0928\u0947\u092A\u093E\u0932\u0940</button>
            <button class="pill-btn ${s.lang === "en" ? "active" : ""}" data-set-lang="en">English</button>
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, "graphicsLabel")}</span>
          <div class="btn-group">
            ${["low", "medium", "high", "ultra"].map(
      (g) => `<button class="pill-btn ${s.graphics === g ? "active" : ""}" data-set-gfx="${g}">${g.toUpperCase()}</button>`
    ).join("")}
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, "fpsLabel")}</span>
          <div class="btn-group">
            <button class="pill-btn ${s.fpsCap === 30 ? "active" : ""}" data-set-fps="30">30 FPS</button>
            <button class="pill-btn ${s.fpsCap === 60 ? "active" : ""}" data-set-fps="60">60 FPS</button>
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, "batteryLabel")}</span>
          <div class="btn-group">
            <button class="pill-btn ${s.batterySaver ? "active" : ""}" data-set-batt="1">${t(lang, "on")}</button>
            <button class="pill-btn ${!s.batterySaver ? "active" : ""}" data-set-batt="0">${t(lang, "off")}</button>
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, "transLabel")}</span>
          <div class="btn-group">
            <button class="pill-btn ${s.transmission === "auto" ? "active" : ""}" data-set-trans="auto">${t(lang, "auto")}</button>
            <button class="pill-btn ${s.transmission === "manual" ? "active" : ""}" data-set-trans="manual">${t(lang, "manual")}</button>
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, "steerLabel")}</span>
          <div class="btn-group">
            <button class="pill-btn ${s.steeringType === "buttons" ? "active" : ""}" data-set-steer="buttons">${t(lang, "buttons")}</button>
            <button class="pill-btn ${s.steeringType === "wheel" ? "active" : ""}" data-set-steer="wheel">${t(lang, "wheel")}</button>
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, "steerSensLabel")}: <strong id="lbl-steer-sens">${s.steeringSensitivity.toFixed(1)}x</strong></span>
          <input type="range" id="rng-steer-sens" min="0.5" max="2.0" step="0.1" value="${s.steeringSensitivity.toFixed(1)}" />
        </div>
        <div class="setting-row">
          <span>${t(lang, "camSensLabel")}: <strong id="lbl-cam-sens">${s.cameraSensitivity.toFixed(1)}x</strong></span>
          <input type="range" id="rng-cam-sens" min="0.5" max="2.0" step="0.1" value="${s.cameraSensitivity.toFixed(1)}" />
        </div>
        <div class="setting-row">
          <span>${t(lang, "camFovLabel")}: <strong id="lbl-cam-fov">${Math.round(s.cameraFov)}\xB0</strong></span>
          <input type="range" id="rng-cam-fov" min="50" max="85" step="1" value="${Math.round(s.cameraFov)}" />
        </div>
        <div class="setting-row">
          <span>${t(lang, "trafficLabel")}</span>
          <div class="btn-group">
            ${TRAFFIC_LEVELS.map(
      (d) => `<button class="pill-btn ${s.trafficDensity === d ? "active" : ""}" data-set-traffic="${d}">${t(lang, `traffic_${d}`)}</button>`
    ).join("")}
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, "weatherLabel")}</span>
          <div class="btn-group">
            ${WEATHERS.map(
      (w) => `<button class="pill-btn ${s.weather === w ? "active" : ""}" data-set-weather="${w}">${t(lang, `weather_${w}`)}</button>`
    ).join("")}
          </div>
        </div>
        <div class="setting-row">
          <span>${t(lang, "timeLabel")}: <strong id="lbl-time-val">${Math.floor(s.timeOfDay)}:00</strong></span>
          <input type="range" id="rng-time" min="0" max="23" step="1" value="${Math.floor(s.timeOfDay)}" />
        </div>
      </div>
    `;
    this.modalBody.querySelectorAll("[data-set-lang]").forEach(
      (b) => b.addEventListener("click", () => this.cb.onChangeLang(b.dataset.setLang))
    );
    this.modalBody.querySelectorAll("[data-set-gfx]").forEach(
      (b) => b.addEventListener("click", () => this.cb.onChangeGraphics(b.dataset.setGfx))
    );
    this.modalBody.querySelectorAll("[data-set-fps]").forEach(
      (b) => b.addEventListener("click", () => this.cb.onChangeFps(Number(b.dataset.setFps)))
    );
    this.modalBody.querySelectorAll("[data-set-batt]").forEach(
      (b) => b.addEventListener("click", () => this.cb.onChangeBatterySaver(b.dataset.setBatt === "1"))
    );
    this.modalBody.querySelectorAll("[data-set-trans]").forEach(
      (b) => b.addEventListener("click", () => this.cb.onChangeTransmission(b.dataset.setTrans))
    );
    this.modalBody.querySelectorAll("[data-set-steer]").forEach(
      (b) => b.addEventListener("click", () => this.cb.onChangeSteeringType(b.dataset.setSteer))
    );
    this.modalBody.querySelectorAll("[data-set-traffic]").forEach(
      (b) => b.addEventListener("click", () => this.cb.onChangeTrafficDensity(b.dataset.setTraffic))
    );
    this.modalBody.querySelectorAll("[data-set-weather]").forEach(
      (b) => b.addEventListener("click", () => this.cb.onChangeWeather(b.dataset.setWeather))
    );
    const rngSteer = document.getElementById("rng-steer-sens");
    rngSteer?.addEventListener("input", () => {
      const v = Number(rngSteer.value);
      const lbl = document.getElementById("lbl-steer-sens");
      if (lbl) lbl.textContent = `${v.toFixed(1)}x`;
      this.cb.onChangeSteeringSens(v);
    });
    const rngCam = document.getElementById("rng-cam-sens");
    rngCam?.addEventListener("input", () => {
      const v = Number(rngCam.value);
      const lbl = document.getElementById("lbl-cam-sens");
      if (lbl) lbl.textContent = `${v.toFixed(1)}x`;
      this.cb.onChangeCameraSens(v);
    });
    const rngFov = document.getElementById("rng-cam-fov");
    rngFov?.addEventListener("input", () => {
      const v = Number(rngFov.value);
      const lbl = document.getElementById("lbl-cam-fov");
      if (lbl) lbl.textContent = `${Math.round(v)}\xB0`;
      this.cb.onChangeCameraFov(v);
    });
    const rng = document.getElementById("rng-time");
    rng?.addEventListener("input", () => {
      const h = Number(rng.value);
      const lbl = document.getElementById("lbl-time-val");
      if (lbl) lbl.textContent = `${h}:00`;
      this.cb.onChangeTime(h);
    });
  }
  renderPauseBody() {
    const lang = this.save.settings.lang;
    this.modalBody.innerHTML = `
      <div class="pause-actions">
        <button class="btn-primary" id="btn-pause-resume">${t(lang, "resume")}</button>
        <button class="btn-secondary" id="btn-pause-settings">${t(lang, "settings")}</button>
        <button class="btn-secondary" id="btn-pause-restart">${t(lang, "restart")}</button>
        <button class="btn-secondary" id="btn-pause-menu">${t(lang, "mainMenu")}</button>
      </div>
    `;
    document.getElementById("btn-pause-resume").addEventListener("click", () => {
      this.cb.onClickSound();
      this.closeModal();
      this.cb.onResume();
    });
    document.getElementById("btn-pause-settings").addEventListener("click", () => {
      this.cb.onClickSound();
      this.openModal("settings");
    });
    document.getElementById("btn-pause-restart").addEventListener("click", () => {
      this.cb.onClickSound();
      this.closeModal();
      this.cb.onRestart();
    });
    document.getElementById("btn-pause-menu").addEventListener("click", () => {
      this.cb.onClickSound();
      this.closeModal();
      this.cb.onMainMenu();
    });
  }
  refreshLocalization() {
    const lang = this.save.settings.lang;
    const set = (id, key) => {
      const el = document.getElementById(id);
      if (el) el.textContent = t(lang, key);
    };
    set("title-main", "title");
    set("title-sub", "subtitle");
    set("btn-start-drive", "startGame");
    set("btn-open-garage", "garage");
    set("btn-open-routes", "selectRoute");
    set("btn-open-settings", "settings");
    set("btn-gas", "accel");
    set("btn-brake", "brake");
    set("btn-clutch", "clutch");
    set("btn-handbrake", "handbrake");
    set("btn-horn", "horn");
    set("btn-lights", "lights");
    set("btn-wipers", "wipers");
    set("btn-door", "door");
    set("btn-hud-refuel", "refuel");
    set("btn-hud-recover", "recoverBus");
    set("btn-result-restart", "restart");
    set("btn-result-menu", "mainMenu");
    set("hud-reverse-badge", "reverseCam");
    set("lbl-dash-gear", "gear");
    set("lbl-dash-fuel", "fuel");
    set("lbl-dash-eng", "engineTemp");
    set("lbl-dash-brk", "brakeTemp");
    set("lbl-dash-dmg", "damage");
    const todayKey = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const dailyBtn = document.getElementById("btn-daily-reward");
    if (dailyBtn) {
      const claimed = this.save.lastDailyClaimDay === todayKey;
      dailyBtn.disabled = claimed;
      dailyBtn.textContent = claimed ? t(lang, "dailyClaimed") : t(lang, "dailyReward");
    }
    const langBtn = document.getElementById("btn-title-lang");
    if (langBtn) langBtn.textContent = lang === "en" ? "\u0928\u0947\u092A\u093E\u0932\u0940" : "English";
    const hudLang = document.getElementById("btn-hud-lang");
    if (hudLang) hudLang.textContent = lang === "en" ? "\u0928\u0947" : "EN";
    const bus = BUS_FLEET.find((b) => b.id === this.save.selectedBusId) ?? BUS_FLEET[0];
    const route = ROUTES.find((r) => r.id === this.save.selectedRouteId) ?? ROUTES[0];
    const summaryEl = document.getElementById("title-selection-badge");
    if (summaryEl) {
      summaryEl.textContent = `${lang === "ne" ? bus.nameNe : bus.nameEn}  \u2022  ${lang === "ne" ? route.nameNe : route.nameEn}  \u2022  ${t(lang, `mode_${this.save.selectedModeId}`)}  \u2022  ${t(lang, "money")}: NPR ${Math.round(this.save.money).toLocaleString()}`;
    }
    const steerBtns = document.getElementById("steer-buttons-group");
    const steerWheel = document.getElementById("touch-steering-wheel");
    steerBtns.style.display = this.save.settings.steeringType === "buttons" ? "flex" : "none";
    steerWheel.style.display = this.save.settings.steeringType === "wheel" ? "flex" : "none";
    const isManual = this.save.settings.transmission === "manual";
    const manualBox = document.getElementById("manual-gear-box");
    manualBox.style.display = isManual ? "flex" : "none";
    const clutchBtn = document.getElementById("btn-clutch");
    clutchBtn.style.display = isManual ? "flex" : "none";
  }
  updateHUD(tel, camMode, isMuted) {
    const lang = this.save.settings.lang;
    document.getElementById("hud-speed-val").textContent = String(Math.round(tel.speedKmh));
    document.getElementById("hud-speed-unit").textContent = t(lang, "speed");
    const limitEl = document.getElementById("hud-speed-limit");
    if (limitEl) {
      limitEl.textContent = `${t(lang, "speedLimitLabel")} ${tel.speedLimitKmh}`;
      limitEl.classList.toggle("over-limit", tel.speedKmh > tel.speedLimitKmh + 5);
    }
    document.getElementById("hud-gear-val").textContent = tel.gear === -1 ? "R" : tel.gear === 0 ? "N" : String(tel.gear);
    const rpmPct = Math.min(100, Math.max(0, (tel.rpm - 600) / 2600 * 100));
    const rpmFill = document.getElementById("hud-rpm-fill");
    rpmFill.style.width = `${rpmPct}%`;
    rpmFill.style.background = rpmPct > 82 ? "#ef4444" : rpmPct > 60 ? "#f59e0b" : "#22c55e";
    document.getElementById("hud-fuel-val").textContent = `${Math.round(tel.fuel)}%`;
    document.getElementById("hud-eng-val").textContent = `${Math.round(tel.engineTemp)}\xB0`;
    document.getElementById("hud-brk-val").textContent = `${Math.round(tel.brakeTemp)}\xB0`;
    document.getElementById("hud-dmg-val").textContent = `${Math.round(tel.damage)}%`;
    document.getElementById("hud-eng-val").classList.toggle("danger", tel.engineTemp > 106);
    document.getElementById("hud-brk-val").classList.toggle("danger", tel.brakeTemp > 104);
    document.getElementById("hud-fuel-val").classList.toggle("danger", tel.fuel < 15);
    document.getElementById("hud-pax-val").textContent = `${tel.passengers}/${tel.maxPassengers}`;
    document.getElementById("hud-sat-val").textContent = `${Math.round(tel.satisfaction)}%`;
    document.getElementById("hud-money-val").textContent = `${t(lang, "money")}: NPR ${Math.round(this.save.money).toLocaleString()}`;
    document.getElementById("hud-surface-badge").textContent = `${t(lang, `surf_${tel.surface}`)} \xB7 ${tel.gradeDeg >= 0 ? "+" : ""}${Math.round(tel.gradeDeg)}\xB0`;
    document.getElementById("hud-next-stop").textContent = `${t(lang, "nextStop")}: ${Math.round(tel.nextStopDistM)}m (${tel.stopsCompleted}/${tel.totalStops})`;
    document.getElementById("hud-route-fill").style.width = `${Math.min(100, Math.round(tel.routeProgress * 100))}%`;
    document.getElementById("btn-hud-cam").textContent = `${t(lang, "camera")}: ${t(lang, `cam_${camMode}`)}`;
    document.getElementById("btn-hud-mute").textContent = isMuted ? "\u{1F507}" : "\u{1F50A}";
    const lightsBtn = document.getElementById("btn-lights");
    lightsBtn.classList.toggle("active-toggle", tel.headlights);
    lightsBtn.classList.toggle("alert-pulse", tel.headlightsNeeded);
    document.getElementById("btn-wipers").classList.toggle("active-toggle", tel.wipersOn);
    document.getElementById("btn-ind-l").classList.toggle("active-toggle", tel.indicatorLeft);
    document.getElementById("btn-ind-r").classList.toggle("active-toggle", tel.indicatorRight);
    document.getElementById("btn-door").classList.toggle("active-toggle", tel.doorOpen);
    document.getElementById("btn-handbrake").classList.toggle("active-toggle", tel.handbrake);
    document.getElementById("hud-reverse-badge").style.display = tel.isReversing ? "block" : "none";
    document.getElementById("btn-hud-refuel").style.display = tel.atPetrolPump ? "inline-flex" : "none";
    document.getElementById("btn-hud-recover").style.display = tel.rolledOver ? "inline-flex" : "none";
  }
};

// src/shaderWarmup.ts
import * as THREE4 from "three";
async function warmupShaders(renderer, scene, camera, textures = []) {
  const saved = [];
  const liveLights = /* @__PURE__ */ new Set();
  scene.traverseVisible((obj) => {
    if (obj instanceof THREE4.Light) liveLights.add(obj);
  });
  try {
    scene.traverse((obj) => {
      if (obj instanceof THREE4.Light) {
        if (obj.visible && !liveLights.has(obj)) {
          saved.push({ obj, visible: obj.visible, frustumCulled: obj.frustumCulled });
          obj.visible = false;
        }
        return;
      }
      if (obj instanceof THREE4.Camera) return;
      if (!obj.visible || obj.frustumCulled) {
        saved.push({ obj, visible: obj.visible, frustumCulled: obj.frustumCulled });
        obj.visible = true;
        obj.frustumCulled = false;
      }
    });
    for (const tex of textures) {
      renderer.initTexture(tex);
    }
    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera);
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
  } finally {
    for (const entry of saved) {
      entry.obj.visible = entry.visible;
      entry.obj.frustumCulled = entry.frustumCulled;
    }
  }
}

// src/main.ts
var CAMERA_ORDER = ["third", "cockpit", "bumper", "left", "right", "free"];
var HimalayanBusGame = class {
  canvas;
  renderer;
  scene;
  camera;
  timer = new THREE5.Timer();
  rapierWorld;
  world;
  bus;
  traffic;
  audio;
  ui;
  save = structuredClone(DEFAULT_SAVE);
  busGltfScene;
  propsGltfScene;
  trafficGltfScene;
  textures;
  sunLight;
  fillLight;
  hemiLight;
  fog;
  screen = "title";
  paused = false;
  cameraMode = "third";
  titleOrbitAngle = 0.55;
  freeCamYaw = 0.6;
  freeCamPitch = 0.25;
  freeCamDragging = false;
  freeCamLastX = 0;
  freeCamLastY = 0;
  camPosSmooth = new THREE5.Vector3();
  camLookSmooth = new THREE5.Vector3();
  bridgeWarnCooldown = 0;
  accumulator = 0;
  lastRenderMs = 0;
  lastTelemetry;
  nextStopAnnouncedIdx = -1;
  overheatWarnCooldown = 0;
  headlightWarnCooldown = 0;
  keys = /* @__PURE__ */ new Set();
  touchInput = { throttle: 0, brake: 0, steer: 0, clutch: 0, handbrake: false };
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.renderer = new THREE5.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE5.SRGBColorSpace;
    this.renderer.toneMapping = THREE5.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE5.PCFSoftShadowMap;
    this.scene = new THREE5.Scene();
    this.fog = new THREE5.FogExp2("#b6d2e8", 19e-4);
    this.scene.fog = this.fog;
    this.camera = new THREE5.PerspectiveCamera(60, window.innerWidth / Math.max(1, window.innerHeight), 0.18, 1700);
    this.handleResize();
    this.hemiLight = new THREE5.HemisphereLight("#9ec8f0", "#3d4a3a", 1.25);
    this.scene.add(this.hemiLight);
    this.sunLight = new THREE5.DirectionalLight("#fff5e0", 2.6);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1536, 1536);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 180;
    this.sunLight.shadow.bias = -5e-4;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    this.fillLight = new THREE5.DirectionalLight("#8bb4df", 0.58);
    this.fillLight.position.set(-40, 28, -30);
    this.scene.add(this.fillLight);
    window.addEventListener("resize", () => this.handleResize());
    this.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.paused = true;
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.audio?.suspend();
      } else {
        this.audio?.resume();
      }
    });
    this.canvas.addEventListener("pointerdown", (e) => {
      if (this.screen === "playing" && this.cameraMode === "free") {
        this.freeCamDragging = true;
        this.freeCamLastX = e.clientX;
        this.freeCamLastY = e.clientY;
      }
    });
    window.addEventListener("pointermove", (e) => {
      if (!this.freeCamDragging) return;
      const dx = e.clientX - this.freeCamLastX;
      const dy = e.clientY - this.freeCamLastY;
      this.freeCamLastX = e.clientX;
      this.freeCamLastY = e.clientY;
      const camSens = this.save.settings.cameraSensitivity || 1;
      this.freeCamYaw -= dx * 7e-3 * camSens;
      this.freeCamPitch = THREE5.MathUtils.clamp(this.freeCamPitch + dy * 5e-3 * camSens, 0.06, 0.95);
    });
    window.addEventListener("pointerup", () => {
      this.freeCamDragging = false;
    });
    this.bindKeyboard();
  }
  async boot() {
    const loaded = await loadState2("save_slot_1", DEFAULT_SAVE);
    this.save = this.hydrateSave(loaded);
    this.camera.fov = this.save.settings.cameraFov;
    this.camera.updateProjectionMatrix();
    this.audio = new BusAudioSystem(this.save.settings.bgmVolume, this.save.settings.sfxVolume);
    this.ui = new GameUI(this.save, {
      onStartDrive: () => this.startDrive(),
      onClaimDaily: () => this.claimDailyReward(),
      onResume: () => {
        this.paused = false;
      },
      onRestart: () => this.startDrive(),
      onMainMenu: () => this.returnToTitle(),
      onSelectBus: (id) => this.selectBus(id),
      onBuyBus: (id) => this.buyBus(id),
      onPaintBus: (hex) => this.paintBus(hex),
      onUpgradeEngine: () => this.upgradeBus("engine"),
      onUpgradeSusp: () => this.upgradeBus("suspension"),
      onRepairBus: () => this.repairBus(),
      onRefuelBus: () => this.refuelBus(),
      onSelectRoute: (id) => this.selectRoute(id),
      onUnlockRoute: (id) => this.unlockRoute(id),
      onSelectMode: (id) => this.selectMode(id),
      onChangeLang: (lang) => this.setLang(lang),
      onChangeGraphics: (g) => this.setGraphics(g),
      onChangeFps: (fps) => this.setFpsCap(fps),
      onChangeBatterySaver: (enabled) => this.setBatterySaver(enabled),
      onChangeTransmission: (tr) => this.setTransmission(tr),
      onChangeSteeringType: (st) => this.setSteeringType(st),
      onChangeSteeringSens: (val) => this.setSteeringSensitivity(val),
      onChangeCameraSens: (val) => this.setCameraSensitivity(val),
      onChangeCameraFov: (fov) => this.setCameraFov(fov),
      onChangeTrafficDensity: (d) => this.setTrafficDensity(d),
      onChangeWeather: (w) => this.setWeather(w),
      onChangeTime: (h) => this.setTimeOfDay(h),
      onToggleMute: () => this.audio.toggleMute(),
      onToggleDoor: () => this.toggleDoor(),
      onToggleLights: () => this.toggleLights(),
      onToggleWipers: () => this.toggleWipers(),
      onToggleIndicator: (side) => this.toggleIndicator(side),
      onToggleHandbrake: () => this.toggleHandbrake(),
      onHorn: () => {
        this.audio.unlockAndStart();
        const pitch = this.bus?.spec.enginePitch ?? 1;
        this.audio.playHorn(0.88 + pitch * 0.14);
      },
      onCycleCamera: () => this.cycleCamera(),
      onShiftUp: () => this.handleManualShift("up"),
      onShiftDown: () => this.handleManualShift("down"),
      onRecover: () => this.recoverBus(),
      onPauseToggle: () => this.togglePause(),
      onTouchInputChange: (patch) => {
        if (patch.throttle !== void 0) this.touchInput.throttle = patch.throttle;
        if (patch.brake !== void 0) this.touchInput.brake = patch.brake;
        if (patch.clutch !== void 0) this.touchInput.clutch = patch.clutch;
        if (patch.steer !== void 0) this.touchInput.steer = patch.steer;
      },
      onClickSound: () => this.audio.playClick()
    });
    const texLoader = new THREE5.TextureLoader();
    const gltfLoader = new GLTFLoader();
    const loadTex = (url, repeatX, repeatY, isColor, isEquirect = false) => new Promise((resolve, reject) => {
      texLoader.load(
        url,
        (tex) => {
          if (isColor) tex.colorSpace = THREE5.SRGBColorSpace;
          if (isEquirect) {
            tex.mapping = THREE5.EquirectangularReflectionMapping;
          } else {
            tex.wrapS = THREE5.RepeatWrapping;
            tex.wrapT = THREE5.RepeatWrapping;
            tex.repeat.set(repeatX, repeatY);
            tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
          }
          resolve(tex);
        },
        void 0,
        reject
      );
    });
    const [
      ,
      asphalt,
      asphaltNormal,
      asphaltRough,
      gravel,
      gravelNormal,
      gravelRough,
      broken,
      snow,
      terrain,
      terrainNormal,
      terrainRough,
      sky,
      busGltf,
      propsGltf,
      trafficGltf
    ] = await Promise.all([
      RAPIER.init(),
      loadTex("assets/textures/asphalt_road.png", 1, 1, true),
      loadTex("assets/textures/asphalt_road_normal.data.png", 1, 1, false),
      loadTex("assets/textures/asphalt_road_roughness.data.png", 1, 1, false),
      loadTex("assets/textures/gravel_mud.png", 1, 1, true),
      loadTex("assets/textures/gravel_mud_normal.data.png", 1, 1, false),
      loadTex("assets/textures/gravel_mud_roughness.data.png", 1, 1, false),
      loadTex("assets/textures/broken_road.png", 1, 1, true),
      loadTex("assets/textures/snow_road.png", 1, 1, true),
      loadTex("assets/textures/mountain_terrain.png", 2, 2, true),
      loadTex("assets/textures/mountain_terrain_normal.data.png", 2, 2, false),
      loadTex("assets/textures/mountain_terrain_roughness.data.png", 2, 2, false),
      loadTex("assets/textures/sky_himalaya.png", 1, 1, true, true),
      gltfLoader.loadAsync("assets/models/nepal_bus.glb"),
      gltfLoader.loadAsync("assets/models/nepal_props.glb"),
      gltfLoader.loadAsync("assets/models/nepal_traffic.glb"),
      this.audio.init()
    ]);
    this.textures = {
      asphalt,
      asphaltNormal,
      asphaltRough,
      gravel,
      gravelNormal,
      gravelRough,
      broken,
      snow,
      terrain,
      terrainNormal,
      terrainRough,
      sky
    };
    this.busGltfScene = busGltf.scene;
    this.propsGltfScene = propsGltf.scene;
    this.trafficGltfScene = trafficGltf.scene;
    const pmrem = new THREE5.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromEquirectangular(sky).texture;
    this.scene.environmentIntensity = 0.82;
    pmrem.dispose();
    this.rapierWorld = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.applyGraphicsPreset(this.save.settings.graphics);
    this.rebuildWorldAndBus();
    await warmupShaders(this.renderer, this.scene, this.camera, [
      asphalt,
      asphaltNormal,
      gravel,
      broken,
      snow,
      terrain,
      sky
    ]);
    this.ui.setReady();
    this.registerWindowHandle();
    registerAutoSave(() => ({ save_slot_1: this.save }), { intervalMs: 12e3 });
    requestAnimationFrame((now) => this.loop(now));
  }
  hydrateSave(raw) {
    if (!raw || typeof raw !== "object") return structuredClone(DEFAULT_SAVE);
    const rawSettings = raw.settings ?? {};
    const migratedWeather = rawSettings.weather === "rain" ? "heavy_rain" : rawSettings.weather ?? DEFAULT_SETTINGS.weather;
    const lang = (raw.schemaVersion ?? 1) < 2 ? "ne" : rawSettings.lang === "en" || rawSettings.lang === "ne" ? rawSettings.lang : "ne";
    const settings = {
      ...DEFAULT_SETTINGS,
      ...rawSettings,
      lang,
      weather: migratedWeather
    };
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...raw,
      schemaVersion: 2,
      money: Number.isFinite(raw.money) ? raw.money : DEFAULT_SAVE.money,
      ownedBuses: Array.isArray(raw.ownedBuses) && raw.ownedBuses.length ? raw.ownedBuses : [...DEFAULT_SAVE.ownedBuses],
      unlockedRoutes: Array.isArray(raw.unlockedRoutes) && raw.unlockedRoutes.length ? raw.unlockedRoutes : [...DEFAULT_SAVE.unlockedRoutes],
      upgrades: { ...DEFAULT_SAVE.upgrades, ...raw.upgrades ?? {} },
      settings
    };
  }
  persistSave() {
    saveState2("save_slot_1", this.save).catch(() => {
    });
  }
  claimDailyReward() {
    const todayKey = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    if (this.save.lastDailyClaimDay === todayKey) return;
    this.save.lastDailyClaimDay = todayKey;
    this.save.dailyStreak = (this.save.dailyStreak || 0) + 1;
    const bonus = 1e3 + Math.min(4, this.save.dailyStreak - 1) * 250;
    this.save.money += bonus;
    this.audio.unlockAndStart();
    this.audio.playCash();
    this.persistSave();
    this.ui.syncSave(this.save);
  }
  rebuildWorldAndBus() {
    if (this.traffic) this.traffic.dispose(this.scene);
    if (this.bus) this.bus.dispose(this.scene);
    if (this.world) this.world.dispose(this.scene);
    const route = ROUTES.find((r) => r.id === this.save.selectedRouteId) ?? ROUTES[0];
    const busSpec = BUS_FLEET.find((b) => b.id === this.save.selectedBusId) ?? BUS_FLEET[0];
    const upgrades = this.save.upgrades[busSpec.id] ?? {
      engineLevel: 1,
      suspensionLevel: 1,
      paintColor: busSpec.defaultColor,
      trimColor: busSpec.trimColor
    };
    this.world = new NepalWorld(
      this.scene,
      RAPIER,
      this.rapierWorld,
      route,
      this.textures,
      this.propsGltfScene,
      {
        sun: this.sunLight,
        fill: this.fillLight,
        hemi: this.hemiLight,
        fog: this.fog
      }
    );
    const spawn = this.world.getSpawnTransform();
    this.bus = new BusController(
      this.scene,
      RAPIER,
      this.rapierWorld,
      this.busGltfScene,
      busSpec,
      upgrades,
      spawn.position,
      spawn.yaw
    );
    this.traffic = new TrafficManager(
      this.scene,
      this.world,
      this.trafficGltfScene,
      this.save.settings.trafficDensity
    );
    if (this.save.selectedModeId === "night") {
      this.save.settings.timeOfDay = 21.5;
      this.bus.headlights = true;
    } else if (this.save.selectedModeId === "dangerous") {
      this.save.settings.weather = "heavy_rain";
      this.bus.headlights = true;
    } else if (route.isSnowy && this.save.settings.weather === "clear") {
      this.save.settings.weather = "snow";
    }
    this.nextStopAnnouncedIdx = -1;
    this.world.applyEnvironment(
      this.save.settings.timeOfDay,
      this.save.settings.weather,
      this.save.settings.graphics,
      spawn.position
    );
    const forward = new THREE5.Vector3(0, 0, 1).applyQuaternion(this.bus.getQuaternion());
    this.camPosSmooth.copy(spawn.position).addScaledVector(forward, -12.5).add(new THREE5.Vector3(0, 5.2, 0));
    this.camLookSmooth.copy(spawn.position).addScaledVector(forward, 10);
    this.lastTelemetry = this.bus.step(
      1 / 60,
      { throttle: 0, brake: 0, steer: 0, clutch: 0, handbrake: false },
      this.world,
      this.save.settings.transmission,
      this.save.settings.weather,
      this.save.settings.timeOfDay,
      this.save.settings.steeringSensitivity,
      { onGearShift: () => {
      }, onBrakeHiss: () => {
      }, onCrash: () => {
      }, onDangerComplaint: () => {
      } }
    );
  }
  startDrive() {
    this.audio.unlockAndStart();
    this.rebuildWorldAndBus();
    this.screen = "playing";
    this.paused = false;
    this.ui.showScreen("playing");
    this.ui.showToast(t(this.save.settings.lang, "welcomeAnnouncement"), 4.5, false);
    this.audio.playVoice("vo_welcome");
    this.syncWindowHandle();
  }
  returnToTitle() {
    this.screen = "title";
    this.paused = false;
    this.ui.showScreen("title");
    this.ui.syncSave(this.save);
    this.audio.updateEngine(750, 0, 0, false, 1, "clear", false, false);
    this.syncWindowHandle();
  }
  togglePause() {
    if (this.screen !== "playing") return;
    if (this.ui.isModalOpen()) {
      this.ui.closeModal();
      this.paused = false;
    } else {
      this.paused = true;
      this.ui.openModal("pause");
    }
  }
  selectBus(id) {
    if (!this.save.ownedBuses.includes(id)) return;
    this.save.selectedBusId = id;
    if (!this.save.upgrades[id]) {
      const spec = BUS_FLEET.find((b) => b.id === id);
      this.save.upgrades[id] = {
        engineLevel: 1,
        suspensionLevel: 1,
        paintColor: spec.defaultColor,
        trimColor: spec.trimColor
      };
    }
    this.persistSave();
    this.rebuildWorldAndBus();
    this.ui.syncSave(this.save);
  }
  buyBus(id) {
    const spec = BUS_FLEET.find((b) => b.id === id);
    if (!spec || this.save.ownedBuses.includes(id)) return;
    if (this.save.money < spec.price) return;
    this.save.money -= spec.price;
    this.save.ownedBuses.push(id);
    this.audio.playCash();
    this.selectBus(id);
  }
  paintBus(hex) {
    const id = this.save.selectedBusId;
    const spec = BUS_FLEET.find((b) => b.id === id) ?? BUS_FLEET[0];
    if (!this.save.upgrades[id]) {
      this.save.upgrades[id] = { engineLevel: 1, suspensionLevel: 1, paintColor: hex, trimColor: spec.trimColor };
    } else {
      this.save.upgrades[id].paintColor = hex;
    }
    this.bus.applyAppearance(this.save.upgrades[id]);
    this.persistSave();
    this.ui.syncSave(this.save);
  }
  upgradeBus(part) {
    const id = this.save.selectedBusId;
    const spec = BUS_FLEET.find((b) => b.id === id) ?? BUS_FLEET[0];
    const upg = this.save.upgrades[id] ??= {
      engineLevel: 1,
      suspensionLevel: 1,
      paintColor: spec.defaultColor,
      trimColor: spec.trimColor
    };
    const lvl = part === "engine" ? upg.engineLevel : upg.suspensionLevel;
    if (lvl >= 4) return;
    const cost = lvl * (part === "engine" ? 1200 : 1e3);
    if (this.save.money < cost) return;
    this.save.money -= cost;
    if (part === "engine") upg.engineLevel++;
    else upg.suspensionLevel++;
    this.audio.playCash();
    this.persistSave();
    this.ui.syncSave(this.save);
  }
  repairBus() {
    if (this.save.money < 300 && this.bus.damage <= 0) return;
    if (this.save.money >= 300) this.save.money -= 300;
    this.bus.damage = 0;
    this.audio.playCash();
    this.persistSave();
    this.ui.syncSave(this.save);
  }
  refuelBus() {
    if (this.save.money >= 200) this.save.money -= 200;
    this.bus.fuel = 100;
    this.audio.playCash();
    this.ui.showToast(`${t(this.save.settings.lang, "refuel")} \u2014 100%`, 2.2, false);
    this.persistSave();
    this.ui.syncSave(this.save);
  }
  selectRoute(id) {
    if (!this.save.unlockedRoutes.includes(id)) return;
    this.save.selectedRouteId = id;
    this.persistSave();
    this.rebuildWorldAndBus();
    this.ui.syncSave(this.save);
  }
  unlockRoute(id) {
    const r = ROUTES.find((x) => x.id === id);
    if (!r || this.save.unlockedRoutes.includes(id)) return;
    if (this.save.money < r.unlockCost) return;
    this.save.money -= r.unlockCost;
    this.save.unlockedRoutes.push(id);
    this.audio.playCash();
    this.selectRoute(id);
  }
  selectMode(mode) {
    this.save.selectedModeId = mode;
    this.persistSave();
    this.ui.syncSave(this.save);
  }
  setLang(lang) {
    this.save.settings.lang = lang;
    this.persistSave();
    this.ui.syncSave(this.save);
  }
  setGraphics(preset) {
    this.save.settings.graphics = preset;
    this.applyGraphicsPreset(preset);
    this.persistSave();
    this.ui.syncSave(this.save);
  }
  setBatterySaver(enabled) {
    this.save.settings.batterySaver = enabled;
    if (enabled) this.save.settings.fpsCap = 30;
    this.applyGraphicsPreset(this.save.settings.graphics);
    this.persistSave();
    this.ui.syncSave(this.save);
  }
  applyGraphicsPreset(preset) {
    const baseDpr = preset === "low" ? 1 : preset === "medium" ? 1.25 : preset === "high" ? 1.5 : 2;
    const maxDpr = this.save.settings.batterySaver ? Math.min(1, baseDpr) : baseDpr;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = preset !== "low" && !this.save.settings.batterySaver;
    if (this.world && this.bus) {
      this.world.applyEnvironment(
        this.save.settings.timeOfDay,
        this.save.settings.weather,
        preset,
        this.bus.getPosition()
      );
    }
  }
  setFpsCap(fps) {
    this.save.settings.fpsCap = fps;
    this.persistSave();
    this.ui.syncSave(this.save);
  }
  setTransmission(mode) {
    this.save.settings.transmission = mode;
    this.persistSave();
    this.ui.syncSave(this.save);
  }
  setSteeringType(type) {
    this.save.settings.steeringType = type;
    this.persistSave();
    this.ui.syncSave(this.save);
  }
  setSteeringSensitivity(val) {
    this.save.settings.steeringSensitivity = THREE5.MathUtils.clamp(val, 0.5, 2);
    this.persistSave();
  }
  setCameraSensitivity(val) {
    this.save.settings.cameraSensitivity = THREE5.MathUtils.clamp(val, 0.5, 2);
    this.persistSave();
  }
  setCameraFov(fov) {
    this.save.settings.cameraFov = THREE5.MathUtils.clamp(fov, 50, 85);
    this.camera.fov = this.save.settings.cameraFov;
    this.camera.updateProjectionMatrix();
    this.persistSave();
  }
  setTrafficDensity(density) {
    this.save.settings.trafficDensity = density;
    if (this.traffic && this.bus) {
      this.traffic.setDensity(density, this.bus.lastRouteS);
    }
    this.persistSave();
    this.ui.syncSave(this.save);
  }
  handleManualShift(dir) {
    if (!this.bus) return;
    const clutchHeld = this.touchInput.clutch > 0.35 || this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.keys.has("shift");
    const res = dir === "up" ? this.bus.shiftUp(this.save.settings.transmission, clutchHeld) : this.bus.shiftDown(this.save.settings.transmission, clutchHeld);
    if (res === "ok") {
      this.audio.playGear();
    } else if (res === "needClutch") {
      this.ui.showToast(t(this.save.settings.lang, "needClutchMsg"), 2, true);
    } else if (res === "badShift") {
      this.ui.showToast(t(this.save.settings.lang, "badShiftMsg"), 2, true);
    }
  }
  setWeather(w) {
    this.save.settings.weather = w;
    this.persistSave();
    this.ui.syncSave(this.save);
  }
  setTimeOfDay(hour) {
    this.save.settings.timeOfDay = hour;
    this.persistSave();
  }
  toggleDoor() {
    if (!this.bus || this.screen !== "playing") return;
    if (this.lastTelemetry.speedKmh > 6 && !this.bus.doorOpen) return;
    this.bus.doorOpen = !this.bus.doorOpen;
    this.audio.playDoor();
    if (this.bus.doorOpen) {
      const pos = this.bus.getPosition();
      const lang = this.save.settings.lang;
      for (const stop of this.world.busStops) {
        if (!stop.served && stop.position.distanceTo(pos) < 12.5) {
          stop.served = true;
          this.bus.stopsCompleted++;
          const isFinal = stop.index === this.world.busStops.length - 1;
          const fareRate = Math.round(125 * (0.6 + this.bus.satisfaction / 100 * 0.6));
          const stopTitle = lang === "ne" ? stop.nameNe : stop.name;
          if (isFinal) {
            const satBonus = this.bus.satisfaction >= 75 ? Math.round((this.bus.satisfaction - 60) * 20) : 0;
            const totalBonus = this.world.route.baseReward + this.bus.passengers * fareRate + satBonus;
            this.bus.passengers = 0;
            this.bus.tripFareEarned += totalBonus;
            this.save.money += totalBonus;
            this.save.totalTrips++;
            this.save.totalEarnings += totalBonus;
            this.audio.playCash();
            this.audio.playVoice("vo_fare");
            this.persistSave();
            this.completeRoute(satBonus);
          } else {
            const dropped = Math.min(this.bus.passengers, 2 + Math.floor(Math.random() * 4));
            const boarded = Math.min(
              this.lastTelemetry.maxPassengers - (this.bus.passengers - dropped),
              stop.waitingCount
            );
            this.bus.passengers = Math.max(0, this.bus.passengers - dropped + boarded);
            const fare = (dropped + boarded) * fareRate;
            this.bus.tripFareEarned += fare;
            this.save.money += fare;
            stop.ringMesh.material.color.set("#64748b");
            this.audio.playCash();
            this.audio.playVoice("vo_boarding");
            this.ui.showToast(
              `${stopTitle}: +${boarded} / -${dropped} \xB7 ${t(lang, "fareCollected")} +NPR ${fare}`,
              3.6,
              false
            );
            this.persistSave();
          }
          break;
        }
      }
    }
  }
  toggleLights() {
    if (!this.bus) return;
    this.bus.headlights = !this.bus.headlights;
  }
  toggleWipers() {
    if (!this.bus) return;
    this.bus.wipersManual = !this.bus.wipersManual;
  }
  toggleIndicator(side) {
    if (!this.bus) return;
    if (side === "left") {
      this.bus.indicatorLeft = !this.bus.indicatorLeft;
      if (this.bus.indicatorLeft) this.bus.indicatorRight = false;
    } else {
      this.bus.indicatorRight = !this.bus.indicatorRight;
      if (this.bus.indicatorRight) this.bus.indicatorLeft = false;
    }
  }
  toggleHandbrake() {
    if (!this.bus) return;
    this.bus.handbrake = !this.bus.handbrake;
    this.audio.playBrakeHiss();
  }
  cycleCamera() {
    const idx = CAMERA_ORDER.indexOf(this.cameraMode);
    this.cameraMode = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
    this.ui.showToast(t(this.save.settings.lang, `cam_${this.cameraMode}`), 1.8, false);
  }
  recoverBus() {
    if (!this.bus || !this.world) return;
    this.bus.resetToRoute(this.world);
    this.bus.damage = Math.min(95, this.bus.damage + 8);
  }
  completeRoute(satBonus = 0) {
    this.screen = "gameover";
    this.paused = true;
    this.audio.updateEngine(750, 0, 0, false, 1, "clear", false, false);
    this.ui.showResult(true, "missionComplete", this.bus.tripFareEarned, this.bus.satisfaction, satBonus);
    this.syncWindowHandle();
  }
  failTrip(reasonKey) {
    this.screen = "gameover";
    this.paused = true;
    this.audio.updateEngine(750, 0, 0, false, 1, "clear", false, false);
    this.ui.showResult(false, reasonKey, this.bus.tripFareEarned, this.bus.satisfaction, 0);
    this.syncWindowHandle();
  }
  bindKeyboard() {
    window.addEventListener("keydown", (e) => {
      if (e.code) this.keys.add(e.code);
      if (e.key) this.keys.add(e.key.toLowerCase());
      if (this.screen !== "playing") return;
      if (e.code === "Escape" || e.key === "Escape") this.togglePause();
      if (this.paused) return;
      if (e.code === "KeyC" || e.key.toLowerCase() === "c") this.cycleCamera();
      if (e.code === "KeyO" || e.key.toLowerCase() === "o") this.toggleDoor();
      if (e.code === "KeyL" || e.key.toLowerCase() === "l") this.toggleLights();
      if (e.code === "KeyV" || e.key.toLowerCase() === "v") this.toggleWipers();
      if (e.code === "KeyH" || e.key.toLowerCase() === "h") {
        this.audio.unlockAndStart();
        const pitch = this.bus?.spec.enginePitch ?? 1;
        this.audio.playHorn(0.88 + pitch * 0.14);
      }
      if (e.code === "Space" || e.key === " ") {
        e.preventDefault();
        this.toggleHandbrake();
      }
      if (e.code === "KeyZ" || e.key.toLowerCase() === "z") this.toggleIndicator("left");
      if (e.code === "KeyX" || e.key.toLowerCase() === "x") this.toggleIndicator("right");
      if (e.code === "KeyE" || e.key.toLowerCase() === "e") {
        this.handleManualShift("up");
      }
      if (e.code === "KeyQ" || e.key.toLowerCase() === "q") {
        this.handleManualShift("down");
      }
      if ((e.code === "KeyF" || e.key.toLowerCase() === "f") && this.lastTelemetry.atPetrolPump) this.refuelBus();
      if (e.code === "KeyR" || e.key.toLowerCase() === "r") this.recoverBus();
    });
    window.addEventListener("keyup", (e) => {
      if (e.code) this.keys.delete(e.code);
      if (e.key) this.keys.delete(e.key.toLowerCase());
    });
  }
  sampleInputs() {
    let throttle = this.touchInput.throttle;
    let brake = this.touchInput.brake;
    let steer = this.touchInput.steer;
    let clutch = this.touchInput.clutch;
    if (this.keys.has("KeyW") || this.keys.has("w") || this.keys.has("ArrowUp") || this.keys.has("arrowup")) throttle = 1;
    if (this.keys.has("KeyS") || this.keys.has("s") || this.keys.has("ArrowDown") || this.keys.has("arrowdown")) brake = 1;
    if (this.keys.has("KeyA") || this.keys.has("a") || this.keys.has("ArrowLeft") || this.keys.has("arrowleft")) steer = 1;
    if (this.keys.has("KeyD") || this.keys.has("d") || this.keys.has("ArrowRight") || this.keys.has("arrowright")) steer = -1;
    if (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.keys.has("shift")) clutch = 1;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      if (Math.abs(gp.axes[0]) > 0.14) steer = -gp.axes[0];
      if (gp.buttons[7]?.value > 0.1) throttle = Math.max(throttle, gp.buttons[7].value);
      if (gp.buttons[6]?.value > 0.1) brake = Math.max(brake, gp.buttons[6].value);
      break;
    }
    return {
      throttle,
      brake,
      steer,
      clutch,
      handbrake: this.bus?.handbrake ?? false
    };
  }
  stepSimulation(dt) {
    if (!this.world || !this.bus) return;
    if (this.screen === "playing" && !this.paused) {
      this.save.settings.timeOfDay = (this.save.settings.timeOfDay + dt * 0.045) % 24;
    }
    const input = this.screen === "playing" && !this.paused ? this.sampleInputs() : { throttle: 0, brake: 0, steer: 0, clutch: 0, handbrake: true };
    this.rapierWorld.timestep = dt;
    this.rapierWorld.step();
    const lang = this.save.settings.lang;
    const tel = this.bus.step(
      dt,
      input,
      this.world,
      this.save.settings.transmission,
      this.save.settings.weather,
      this.save.settings.timeOfDay,
      this.save.settings.steeringSensitivity,
      {
        onGearShift: () => this.audio.playGear(),
        onBrakeHiss: () => this.audio.playBrakeHiss(),
        onCrash: (intensity) => {
          this.audio.playCrash(intensity);
          this.ui.showToast(t(lang, "dangerousDriving"), 2.8, true);
          this.audio.playVoice("vo_danger");
        },
        onDangerComplaint: () => {
          this.ui.showToast(t(lang, "dangerAnnouncement"), 3.2, true);
          this.audio.playVoice("vo_danger");
        }
      }
    );
    this.lastTelemetry = tel;
    const busPos = this.bus.getPosition();
    let oncomingBridgeWarn = false;
    if (this.traffic) {
      const trRes = this.traffic.step(
        dt,
        busPos,
        this.bus.lastRouteS,
        this.bus.lastLateralOffset,
        tel.speedKmh,
        this.save.settings.timeOfDay,
        this.save.settings.weather,
        {
          onTrafficHorn: (pitch) => {
            if (this.screen === "playing" && !this.paused) {
              this.audio.playHorn(pitch);
            }
          },
          onCollision: (pushDir, impactSpeedKmh) => {
            this.bus.applyTrafficImpact(pushDir, impactSpeedKmh);
            this.audio.playCrash(Math.min(1, impactSpeedKmh / 40));
            this.ui.showToast(t(lang, "trafficCollisionMsg"), 3, true);
            this.audio.playVoice("vo_danger");
          }
        }
      );
      oncomingBridgeWarn = trRes.oncomingOnSingleLaneBridge;
    }
    this.world.update(dt, busPos, this.save.settings.weather);
    this.world.applyEnvironment(
      this.save.settings.timeOfDay,
      this.save.settings.weather,
      this.save.settings.graphics,
      busPos
    );
    if (this.screen === "playing" && !this.paused) {
      const spec = this.bus.spec;
      const nearRiver = this.world.bridgeMidPoint ? busPos.distanceTo(this.world.bridgeMidPoint) < 75 : false;
      this.audio.updateEngine(
        tel.rpm,
        tel.throttle,
        tel.speedKmh,
        spec.isElectric,
        spec.enginePitch,
        this.save.settings.weather,
        nearRiver,
        true
      );
      this.overheatWarnCooldown = Math.max(0, this.overheatWarnCooldown - dt);
      if (this.overheatWarnCooldown <= 0) {
        if (tel.engineTemp > 110) {
          this.ui.showToast(t(lang, "overheatEngine"), 3, true);
          this.overheatWarnCooldown = 6;
        } else if (tel.brakeTemp > 108) {
          this.ui.showToast(t(lang, "overheatBrake"), 3, true);
          this.overheatWarnCooldown = 6;
        } else if (tel.atBusStop && !tel.doorOpen) {
          this.ui.showToast(t(lang, "stopZonePrompt"), 2.5, false);
          this.overheatWarnCooldown = 4;
        } else if (tel.atPetrolPump) {
          this.ui.showToast(t(lang, "fuelZonePrompt"), 2.5, false);
          this.overheatWarnCooldown = 4;
        }
      }
      this.bridgeWarnCooldown = Math.max(0, this.bridgeWarnCooldown - dt);
      for (const bz of this.world.bridges) {
        if (bz.isSingleLane && !bz.warned && this.bus.lastRouteS > bz.startS - 60 && this.bus.lastRouteS < bz.startS) {
          bz.warned = true;
          this.ui.showToast(t(lang, "yieldBridgeMsg"), 3.5, true);
          this.bridgeWarnCooldown = 8;
        }
      }
      if (oncomingBridgeWarn && this.bridgeWarnCooldown <= 0) {
        this.ui.showToast(t(lang, "yieldBridgeMsg"), 3, true);
        this.bridgeWarnCooldown = 8;
      }
      this.headlightWarnCooldown = Math.max(0, this.headlightWarnCooldown - dt);
      if (tel.headlightsNeeded && tel.speedKmh > 6 && this.headlightWarnCooldown <= 0) {
        this.ui.showToast(t(lang, "headlightsPrompt"), 3.4, true);
        this.audio.playVoice("vo_headlights");
        this.headlightWarnCooldown = 14;
      }
      for (const stop of this.world.busStops) {
        if (!stop.served && stop.index > this.nextStopAnnouncedIdx && stop.position.distanceTo(busPos) < 55) {
          this.nextStopAnnouncedIdx = stop.index;
          this.audio.playVoice("vo_next_stop");
          const sTitle = lang === "ne" ? stop.nameNe : stop.name;
          this.ui.showToast(`${sTitle} \u2014 ${t(lang, "nextStopAnnouncement")}`, 3.2, false);
        }
      }
      for (const ls of this.world.landslides) {
        if (!ls.warned && ls.position.distanceTo(busPos) < 50) {
          ls.warned = true;
          this.ui.showToast(t(lang, "landslideAhead"), 3.5, true);
        }
      }
      if (this.save.selectedModeId !== "free") {
        if (tel.fuel <= 0.05 && tel.speedKmh < 1) {
          this.failTrip("outOfFuelMsg");
        } else if (tel.damage >= 99) {
          this.failTrip("busWreckedMsg");
        }
      }
    }
    this.ui.tickToast(dt);
    this.syncWindowHandle();
  }
  updateCamera(dt) {
    const pos = this.bus.getPosition();
    const quat = this.bus.getQuaternion();
    const forward = new THREE5.Vector3(0, 0, 1).applyQuaternion(quat).normalize();
    const right = new THREE5.Vector3(1, 0, 0).applyQuaternion(quat).normalize();
    const up = new THREE5.Vector3(0, 1, 0).applyQuaternion(quat).normalize();
    const camSens = THREE5.MathUtils.clamp(this.save.settings.cameraSensitivity || 1, 0.5, 2);
    const followRate = 5.5 + camSens * 2.5;
    if (this.screen === "title") {
      this.titleOrbitAngle += dt * 0.22;
      const dist = 13.5;
      this.camera.position.set(
        pos.x + Math.sin(this.titleOrbitAngle) * dist,
        pos.y + 4.4,
        pos.z + Math.cos(this.titleOrbitAngle) * dist
      );
      this.camera.lookAt(pos.x, pos.y + 1.1, pos.z);
      return;
    }
    if (this.lastTelemetry?.isReversing && this.cameraMode !== "free") {
      const eye = pos.clone().addScaledVector(forward, -4.45 * this.bus.spec.scale[2]).addScaledVector(up, 1.38);
      const look = eye.clone().addScaledVector(forward, -16).addScaledVector(up, -3.4);
      this.camera.position.copy(eye);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(look);
      return;
    }
    const isInterior = this.cameraMode === "cockpit" || this.cameraMode === "bumper";
    if (this.cameraMode === "third") {
      const steerLook = this.lastTelemetry ? this.lastTelemetry.steer * 2.2 : 0;
      const targetPos = pos.clone().addScaledVector(forward, -12.6).add(new THREE5.Vector3(0, 5, 0));
      const targetLook = pos.clone().addScaledVector(forward, 13).addScaledVector(right, steerLook).add(new THREE5.Vector3(0, 1.4, 0));
      if (this.camPosSmooth.distanceTo(pos) < 5) {
        this.camPosSmooth.copy(targetPos);
        this.camLookSmooth.copy(targetLook);
      } else {
        this.camPosSmooth.lerp(targetPos, Math.min(1, dt * followRate));
        this.camLookSmooth.lerp(targetLook, Math.min(1, dt * (followRate + 2)));
      }
      this.camera.up.set(0, 1, 0);
      this.camera.position.copy(this.camPosSmooth);
      this.camera.lookAt(this.camLookSmooth);
    } else if (this.cameraMode === "cockpit") {
      const vib = this.bus.engineVibrationY;
      const sx = this.bus.spec.scale[0];
      const sy = this.bus.spec.scale[1];
      const sz = this.bus.spec.scale[2];
      const eye = pos.clone().addScaledVector(right, -0.6 * sx).addScaledVector(up, 1.15 * sy + vib + this.bus.cockpitHeaveOffset).addScaledVector(forward, 2.72 * sz);
      const steerYawOffset = this.lastTelemetry ? this.lastTelemetry.steer * 1.85 : 0;
      const look = eye.clone().addScaledVector(forward, 26).addScaledVector(up, -2.55 + this.bus.cockpitPitchOffset * 24).addScaledVector(right, steerYawOffset);
      const camUp = up.clone().addScaledVector(right, this.bus.cockpitRollOffset).normalize();
      this.camera.up.copy(camUp);
      this.camera.position.copy(eye);
      this.camera.lookAt(look);
      this.camPosSmooth.copy(eye);
      this.camLookSmooth.copy(look);
    } else if (this.cameraMode === "bumper") {
      const eye = pos.clone().addScaledVector(forward, 4.48 * this.bus.spec.scale[2]).addScaledVector(up, 0.3);
      const look = eye.clone().addScaledVector(forward, 32).addScaledVector(up, -1.2);
      this.camera.up.set(0, 1, 0);
      this.camera.position.copy(eye);
      this.camera.lookAt(look);
      this.camPosSmooth.copy(eye);
      this.camLookSmooth.copy(look);
    } else if (this.cameraMode === "left") {
      const targetPos = pos.clone().addScaledVector(right, 6.8).addScaledVector(forward, -2.8).add(new THREE5.Vector3(0, 2.5, 0));
      const targetLook = pos.clone().addScaledVector(forward, 6.5).add(new THREE5.Vector3(0, 0.9, 0));
      if (this.camPosSmooth.distanceTo(pos) < 5) {
        this.camPosSmooth.copy(targetPos);
        this.camLookSmooth.copy(targetLook);
      } else {
        this.camPosSmooth.lerp(targetPos, Math.min(1, dt * followRate));
        this.camLookSmooth.lerp(targetLook, Math.min(1, dt * (followRate + 1.5)));
      }
      this.camera.up.set(0, 1, 0);
      this.camera.position.copy(this.camPosSmooth);
      this.camera.lookAt(this.camLookSmooth);
    } else if (this.cameraMode === "right") {
      const targetPos = pos.clone().addScaledVector(right, -6.8).addScaledVector(forward, -2.8).add(new THREE5.Vector3(0, 2.5, 0));
      const targetLook = pos.clone().addScaledVector(forward, 6.5).add(new THREE5.Vector3(0, 0.9, 0));
      if (this.camPosSmooth.distanceTo(pos) < 5) {
        this.camPosSmooth.copy(targetPos);
        this.camLookSmooth.copy(targetLook);
      } else {
        this.camPosSmooth.lerp(targetPos, Math.min(1, dt * followRate));
        this.camLookSmooth.lerp(targetLook, Math.min(1, dt * (followRate + 1.5)));
      }
      this.camera.up.set(0, 1, 0);
      this.camera.position.copy(this.camPosSmooth);
      this.camera.lookAt(this.camLookSmooth);
    } else if (this.cameraMode === "free") {
      const dist = 14.2;
      const horiz = Math.cos(this.freeCamPitch) * dist;
      const targetPos = pos.clone().add(new THREE5.Vector3(Math.sin(this.freeCamYaw) * horiz, Math.sin(this.freeCamPitch) * dist + 1.5, Math.cos(this.freeCamYaw) * horiz));
      if (!isInterior && this.camPosSmooth.distanceTo(pos) < 5) {
        this.camPosSmooth.copy(targetPos);
      } else {
        this.camPosSmooth.lerp(targetPos, Math.min(1, dt * (followRate + 1)));
      }
      this.camera.up.set(0, 1, 0);
      this.camera.position.copy(this.camPosSmooth);
      this.camera.lookAt(pos.x, pos.y + 1.2, pos.z);
    }
  }
  loop(nowMs) {
    requestAnimationFrame((t2) => this.loop(t2));
    const effectiveFps = this.save.settings.batterySaver ? 30 : this.save.settings.fpsCap;
    const minFrameMs = effectiveFps === 30 ? 31 : 0;
    if (minFrameMs > 0 && nowMs - this.lastRenderMs < minFrameMs) return;
    this.lastRenderMs = nowMs;
    this.timer.update(nowMs);
    const dt = Math.min(0.05, this.timer.getDelta());
    this.accumulator += dt;
    const fixedStep = 1 / 60;
    while (this.accumulator >= fixedStep) {
      this.stepSimulation(fixedStep);
      this.accumulator -= fixedStep;
    }
    this.updateCamera(dt);
    if (this.screen === "playing" && this.lastTelemetry) {
      this.ui.updateHUD(this.lastTelemetry, this.cameraMode, this.audio.isMuted());
    }
    this.renderer.render(this.scene, this.camera);
  }
  handleResize() {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }
  registerWindowHandle() {
    window.game = {
      state: {
        screen: this.screen,
        score: Math.round(this.save.money),
        lives: 3,
        player: {
          x: 0,
          y: 0,
          z: 0,
          speedKmh: 0,
          gear: 1,
          rpm: 750,
          fuel: 100,
          damage: 0,
          passengers: 8,
          satisfaction: 92,
          routeProgress: 0,
          surface: "asphalt",
          camera: this.cameraMode,
          trafficCount: this.traffic?.activeCount ?? 0
        },
        routeId: this.save.selectedRouteId,
        busId: this.save.selectedBusId,
        modeId: this.save.selectedModeId,
        money: this.save.money,
        lang: this.save.settings.lang
      },
      sim: (seconds) => {
        const steps = Math.max(1, Math.round(seconds * 60));
        for (let i = 0; i < steps; i++) {
          this.stepSimulation(1 / 60);
        }
        this.updateCamera(1 / 60);
      },
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
      },
      startDrive: () => this.startDrive(),
      setCamera: (mode) => {
        this.cameraMode = mode;
        this.updateCamera(1 / 60);
        this.syncWindowHandle();
      },
      teleportToStop: (stopIndex = 0) => {
        const stop = this.world.busStops[Math.min(stopIndex, this.world.busStops.length - 1)];
        if (stop) this.bus.resetToRoute(this.world, stop.s);
      },
      completeRoute: () => this.completeRoute()
    };
    this.syncWindowHandle();
  }
  syncWindowHandle() {
    if (!window.game || !this.bus || !this.lastTelemetry) return;
    const pos = this.bus.getPosition();
    window.game.state = {
      screen: this.screen,
      score: Math.round(this.save.money),
      lives: Math.max(0, Math.ceil((100 - this.lastTelemetry.damage) / 34)),
      player: {
        x: Math.round(pos.x * 100) / 100,
        y: Math.round(pos.y * 100) / 100,
        z: Math.round(pos.z * 100) / 100,
        speedKmh: Math.round(this.lastTelemetry.speedKmh * 10) / 10,
        gear: this.lastTelemetry.gear,
        rpm: Math.round(this.lastTelemetry.rpm),
        fuel: Math.round(this.lastTelemetry.fuel),
        damage: Math.round(this.lastTelemetry.damage),
        passengers: this.lastTelemetry.passengers,
        satisfaction: Math.round(this.lastTelemetry.satisfaction),
        routeProgress: Math.round(this.lastTelemetry.routeProgress * 1e3) / 1e3,
        surface: this.lastTelemetry.surface,
        camera: this.cameraMode,
        trafficCount: this.traffic?.activeCount ?? 0
      },
      routeId: this.save.selectedRouteId,
      busId: this.save.selectedBusId,
      modeId: this.save.selectedModeId,
      money: Math.round(this.save.money),
      lang: this.save.settings.lang
    };
  }
};
var game = new HimalayanBusGame();
game.boot().catch((err) => {
  console.error("Himalayan Bus Driver boot failed:", err);
});
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vLi4vYnVpbGQvc2hpbXMvcGxhdGZvcm0uanMiLCAiLi4vc3JjL3R5cGVzLnRzIiwgIi4uL3NyYy9pMThuLnRzIiwgIi4uLy4uL2J1aWxkL3NoaW1zL2F1ZGlvLmpzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvd29ybGQudHMiLCAiLi4vc3JjL25wYy50cyIsICIuLi9zcmMvYnVzUGh5c2ljcy50cyIsICIuLi9zcmMvdmVoaWNsZUR5bmFtaWNzLnRzIiwgIi4uL3NyYy9zdXNwZW5zaW9uLnRzIiwgIi4uL3NyYy90cmFmZmljLnRzIiwgIi4uL3NyYy91aS50cyIsICIuLi9zcmMvc2hhZGVyV2FybXVwLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyJpbXBvcnQgKiBhcyBUSFJFRSBmcm9tICd0aHJlZSc7XG5pbXBvcnQgeyBHTFRGTG9hZGVyIH0gZnJvbSAndGhyZWUvYWRkb25zL2xvYWRlcnMvR0xURkxvYWRlci5qcyc7XG5pbXBvcnQgUkFQSUVSIGZyb20gJ0BkaW1mb3JnZS9yYXBpZXIzZC1jb21wYXQnO1xuaW1wb3J0IHsgbG9hZFN0YXRlLCBzYXZlU3RhdGUsIHJlZ2lzdGVyQXV0b1NhdmUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB7XG4gIEJVU19GTEVFVCxcbiAgREVGQVVMVF9TQVZFLFxuICBERUZBVUxUX1NFVFRJTkdTLFxuICBST1VURVMsXG4gIHR5cGUgQnVzVGVsZW1ldHJ5LFxuICB0eXBlIENhbWVyYU1vZGUsXG4gIHR5cGUgR2FtZU1vZGVJZCxcbiAgdHlwZSBHcmFwaGljc1ByZXNldCxcbiAgdHlwZSBMYW5nQ29kZSxcbiAgdHlwZSBTYXZlRGF0YSxcbiAgdHlwZSBUcmFmZmljRGVuc2l0eSxcbiAgdHlwZSBXZWF0aGVyVHlwZSxcbn0gZnJvbSAnLi90eXBlcyc7XG5pbXBvcnQgeyB0IH0gZnJvbSAnLi9pMThuJztcbmltcG9ydCB7IEJ1c0F1ZGlvU3lzdGVtIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBOZXBhbFdvcmxkLCB0eXBlIFdvcmxkVGV4dHVyZXMgfSBmcm9tICcuL3dvcmxkJztcbmltcG9ydCB7IEJ1c0NvbnRyb2xsZXIsIHR5cGUgQnVzSW5wdXRTdGF0ZSB9IGZyb20gJy4vYnVzUGh5c2ljcyc7XG5pbXBvcnQgeyBUcmFmZmljTWFuYWdlciB9IGZyb20gJy4vdHJhZmZpYyc7XG5pbXBvcnQgeyBHYW1lVUkgfSBmcm9tICcuL3VpJztcbmltcG9ydCB7IHdhcm11cFNoYWRlcnMgfSBmcm9tICcuL3NoYWRlcldhcm11cCc7XG5cbmNvbnN0IENBTUVSQV9PUkRFUjogQ2FtZXJhTW9kZVtdID0gWyd0aGlyZCcsICdjb2NrcGl0JywgJ2J1bXBlcicsICdsZWZ0JywgJ3JpZ2h0JywgJ2ZyZWUnXTtcblxuY2xhc3MgSGltYWxheWFuQnVzR2FtZSB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSByZW5kZXJlcjogVEhSRUUuV2ViR0xSZW5kZXJlcjtcbiAgcHJpdmF0ZSBzY2VuZTogVEhSRUUuU2NlbmU7XG4gIHByaXZhdGUgY2FtZXJhOiBUSFJFRS5QZXJzcGVjdGl2ZUNhbWVyYTtcbiAgcHJpdmF0ZSB0aW1lciA9IG5ldyBUSFJFRS5UaW1lcigpO1xuXG4gIHByaXZhdGUgcmFwaWVyV29ybGQhOiBSQVBJRVIuV29ybGQ7XG4gIHByaXZhdGUgd29ybGQhOiBOZXBhbFdvcmxkO1xuICBwcml2YXRlIGJ1cyE6IEJ1c0NvbnRyb2xsZXI7XG4gIHByaXZhdGUgdHJhZmZpYyE6IFRyYWZmaWNNYW5hZ2VyO1xuICBwcml2YXRlIGF1ZGlvITogQnVzQXVkaW9TeXN0ZW07XG4gIHByaXZhdGUgdWkhOiBHYW1lVUk7XG4gIHByaXZhdGUgc2F2ZTogU2F2ZURhdGEgPSBzdHJ1Y3R1cmVkQ2xvbmUoREVGQVVMVF9TQVZFKTtcblxuICBwcml2YXRlIGJ1c0dsdGZTY2VuZSE6IFRIUkVFLkdyb3VwO1xuICBwcml2YXRlIHByb3BzR2x0ZlNjZW5lITogVEhSRUUuR3JvdXA7XG4gIHByaXZhdGUgdHJhZmZpY0dsdGZTY2VuZSE6IFRIUkVFLkdyb3VwO1xuICBwcml2YXRlIHRleHR1cmVzITogV29ybGRUZXh0dXJlcyAmIHsgc2t5OiBUSFJFRS5UZXh0dXJlIH07XG5cbiAgcHJpdmF0ZSBzdW5MaWdodCE6IFRIUkVFLkRpcmVjdGlvbmFsTGlnaHQ7XG4gIHByaXZhdGUgZmlsbExpZ2h0ITogVEhSRUUuRGlyZWN0aW9uYWxMaWdodDtcbiAgcHJpdmF0ZSBoZW1pTGlnaHQhOiBUSFJFRS5IZW1pc3BoZXJlTGlnaHQ7XG4gIHByaXZhdGUgZm9nITogVEhSRUUuRm9nRXhwMjtcblxuICBwcml2YXRlIHNjcmVlbjogJ3RpdGxlJyB8ICdwbGF5aW5nJyB8ICdnYW1lb3ZlcicgPSAndGl0bGUnO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIGNhbWVyYU1vZGU6IENhbWVyYU1vZGUgPSAndGhpcmQnO1xuICBwcml2YXRlIHRpdGxlT3JiaXRBbmdsZSA9IDAuNTU7XG4gIHByaXZhdGUgZnJlZUNhbVlhdyA9IDAuNjtcbiAgcHJpdmF0ZSBmcmVlQ2FtUGl0Y2ggPSAwLjI1O1xuICBwcml2YXRlIGZyZWVDYW1EcmFnZ2luZyA9IGZhbHNlO1xuICBwcml2YXRlIGZyZWVDYW1MYXN0WCA9IDA7XG4gIHByaXZhdGUgZnJlZUNhbUxhc3RZID0gMDtcbiAgcHJpdmF0ZSBjYW1Qb3NTbW9vdGggPSBuZXcgVEhSRUUuVmVjdG9yMygpO1xuICBwcml2YXRlIGNhbUxvb2tTbW9vdGggPSBuZXcgVEhSRUUuVmVjdG9yMygpO1xuICBwcml2YXRlIGJyaWRnZVdhcm5Db29sZG93biA9IDA7XG4gIHByaXZhdGUgYWNjdW11bGF0b3IgPSAwO1xuICBwcml2YXRlIGxhc3RSZW5kZXJNcyA9IDA7XG4gIHByaXZhdGUgbGFzdFRlbGVtZXRyeSE6IEJ1c1RlbGVtZXRyeTtcbiAgcHJpdmF0ZSBuZXh0U3RvcEFubm91bmNlZElkeCA9IC0xO1xuICBwcml2YXRlIG92ZXJoZWF0V2FybkNvb2xkb3duID0gMDtcbiAgcHJpdmF0ZSBoZWFkbGlnaHRXYXJuQ29vbGRvd24gPSAwO1xuXG4gIHByaXZhdGUga2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBwcml2YXRlIHRvdWNoSW5wdXQ6IEJ1c0lucHV0U3RhdGUgPSB7IHRocm90dGxlOiAwLCBicmFrZTogMCwgc3RlZXI6IDAsIGNsdXRjaDogMCwgaGFuZGJyYWtlOiBmYWxzZSB9O1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMuY2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhbWUtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gICAgdGhpcy5yZW5kZXJlciA9IG5ldyBUSFJFRS5XZWJHTFJlbmRlcmVyKHsgY2FudmFzOiB0aGlzLmNhbnZhcywgYW50aWFsaWFzOiB0cnVlLCBwb3dlclByZWZlcmVuY2U6ICdoaWdoLXBlcmZvcm1hbmNlJyB9KTtcbiAgICB0aGlzLnJlbmRlcmVyLm91dHB1dENvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgICB0aGlzLnJlbmRlcmVyLnRvbmVNYXBwaW5nID0gVEhSRUUuQWdYVG9uZU1hcHBpbmc7XG4gICAgdGhpcy5yZW5kZXJlci50b25lTWFwcGluZ0V4cG9zdXJlID0gMS4wNjtcbiAgICB0aGlzLnJlbmRlcmVyLnNoYWRvd01hcC5lbmFibGVkID0gdHJ1ZTtcbiAgICB0aGlzLnJlbmRlcmVyLnNoYWRvd01hcC50eXBlID0gVEhSRUUuUENGU2hhZG93TWFwO1xuXG4gICAgdGhpcy5zY2VuZSA9IG5ldyBUSFJFRS5TY2VuZSgpO1xuICAgIHRoaXMuZm9nID0gbmV3IFRIUkVFLkZvZ0V4cDIoJyNiNmQyZTgnLCAwLjAwMTkpO1xuICAgIHRoaXMuc2NlbmUuZm9nID0gdGhpcy5mb2c7XG5cbiAgICB0aGlzLmNhbWVyYSA9IG5ldyBUSFJFRS5QZXJzcGVjdGl2ZUNhbWVyYSg2MCwgd2luZG93LmlubmVyV2lkdGggLyBNYXRoLm1heCgxLCB3aW5kb3cuaW5uZXJIZWlnaHQpLCAwLjE4LCAxNzAwKTtcbiAgICB0aGlzLmhhbmRsZVJlc2l6ZSgpO1xuXG4gICAgdGhpcy5oZW1pTGlnaHQgPSBuZXcgVEhSRUUuSGVtaXNwaGVyZUxpZ2h0KCcjOWVjOGYwJywgJyMzZDRhM2EnLCAxLjI1KTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLmhlbWlMaWdodCk7XG5cbiAgICB0aGlzLnN1bkxpZ2h0ID0gbmV3IFRIUkVFLkRpcmVjdGlvbmFsTGlnaHQoJyNmZmY1ZTAnLCAyLjYpO1xuICAgIHRoaXMuc3VuTGlnaHQuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgdGhpcy5zdW5MaWdodC5zaGFkb3cubWFwU2l6ZS5zZXQoMTAyNCwgMTAyNCk7XG4gICAgdGhpcy5zdW5MaWdodC5zaGFkb3cuY2FtZXJhLm5lYXIgPSAyO1xuICAgIHRoaXMuc3VuTGlnaHQuc2hhZG93LmNhbWVyYS5mYXIgPSAxODA7XG4gICAgdGhpcy5zdW5MaWdodC5zaGFkb3cuYmlhcyA9IC0wLjAwMDU7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5zdW5MaWdodCk7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5zdW5MaWdodC50YXJnZXQpO1xuXG4gICAgdGhpcy5maWxsTGlnaHQgPSBuZXcgVEhSRUUuRGlyZWN0aW9uYWxMaWdodCgnIzhiYjRkZicsIDAuNTgpO1xuICAgIHRoaXMuZmlsbExpZ2h0LnBvc2l0aW9uLnNldCgtNDAsIDI4LCAtMzApO1xuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMuZmlsbExpZ2h0KTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCAoKSA9PiB0aGlzLmhhbmRsZVJlc2l6ZSgpKTtcbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCd3ZWJnbGNvbnRleHRsb3N0JywgKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHRoaXMucGF1c2VkID0gdHJ1ZTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCd2aXNpYmlsaXR5Y2hhbmdlJywgKCkgPT4ge1xuICAgICAgaWYgKGRvY3VtZW50LmhpZGRlbikge1xuICAgICAgICB0aGlzLmF1ZGlvPy5zdXNwZW5kKCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLmF1ZGlvPy5yZXN1bWUoKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIC8vIEZyZWUgY2FtZXJhIGRyYWcgc3VwcG9ydCBvbiBjYW52YXNcbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiB0aGlzLmNhbWVyYU1vZGUgPT09ICdmcmVlJykge1xuICAgICAgICB0aGlzLmZyZWVDYW1EcmFnZ2luZyA9IHRydWU7XG4gICAgICAgIHRoaXMuZnJlZUNhbUxhc3RYID0gZS5jbGllbnRYO1xuICAgICAgICB0aGlzLmZyZWVDYW1MYXN0WSA9IGUuY2xpZW50WTtcbiAgICAgIH1cbiAgICB9KTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCAoZSkgPT4ge1xuICAgICAgaWYgKCF0aGlzLmZyZWVDYW1EcmFnZ2luZykgcmV0dXJuO1xuICAgICAgY29uc3QgZHggPSBlLmNsaWVudFggLSB0aGlzLmZyZWVDYW1MYXN0WDtcbiAgICAgIGNvbnN0IGR5ID0gZS5jbGllbnRZIC0gdGhpcy5mcmVlQ2FtTGFzdFk7XG4gICAgICB0aGlzLmZyZWVDYW1MYXN0WCA9IGUuY2xpZW50WDtcbiAgICAgIHRoaXMuZnJlZUNhbUxhc3RZID0gZS5jbGllbnRZO1xuICAgICAgY29uc3QgY2FtU2VucyA9IHRoaXMuc2F2ZS5zZXR0aW5ncy5jYW1lcmFTZW5zaXRpdml0eSB8fCAxLjA7XG4gICAgICB0aGlzLmZyZWVDYW1ZYXcgLT0gZHggKiAwLjAwNyAqIGNhbVNlbnM7XG4gICAgICB0aGlzLmZyZWVDYW1QaXRjaCA9IFRIUkVFLk1hdGhVdGlscy5jbGFtcCh0aGlzLmZyZWVDYW1QaXRjaCArIGR5ICogMC4wMDUgKiBjYW1TZW5zLCAwLjA2LCAwLjk1KTtcbiAgICB9KTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgKCkgPT4ge1xuICAgICAgdGhpcy5mcmVlQ2FtRHJhZ2dpbmcgPSBmYWxzZTtcbiAgICB9KTtcblxuICAgIHRoaXMuYmluZEtleWJvYXJkKCk7XG4gIH1cblxuICBhc3luYyBib290KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGxvYWRlZCA9IGF3YWl0IGxvYWRTdGF0ZTxQYXJ0aWFsPFNhdmVEYXRhPj4oJ3NhdmVfc2xvdF8xJywgREVGQVVMVF9TQVZFKTtcbiAgICB0aGlzLnNhdmUgPSB0aGlzLmh5ZHJhdGVTYXZlKGxvYWRlZCk7XG4gICAgdGhpcy5jYW1lcmEuZm92ID0gdGhpcy5zYXZlLnNldHRpbmdzLmNhbWVyYUZvdjtcbiAgICB0aGlzLmNhbWVyYS51cGRhdGVQcm9qZWN0aW9uTWF0cml4KCk7XG5cbiAgICB0aGlzLmF1ZGlvID0gbmV3IEJ1c0F1ZGlvU3lzdGVtKHRoaXMuc2F2ZS5zZXR0aW5ncy5iZ21Wb2x1bWUsIHRoaXMuc2F2ZS5zZXR0aW5ncy5zZnhWb2x1bWUpO1xuICAgIHRoaXMudWkgPSBuZXcgR2FtZVVJKHRoaXMuc2F2ZSwge1xuICAgICAgb25TdGFydERyaXZlOiAoKSA9PiB0aGlzLnN0YXJ0RHJpdmUoKSxcbiAgICAgIG9uQ2xhaW1EYWlseTogKCkgPT4gdGhpcy5jbGFpbURhaWx5UmV3YXJkKCksXG4gICAgICBvblJlc3VtZTogKCkgPT4ge1xuICAgICAgICB0aGlzLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgfSxcbiAgICAgIG9uUmVzdGFydDogKCkgPT4gdGhpcy5zdGFydERyaXZlKCksXG4gICAgICBvbk1haW5NZW51OiAoKSA9PiB0aGlzLnJldHVyblRvVGl0bGUoKSxcbiAgICAgIG9uU2VsZWN0QnVzOiAoaWQpID0+IHRoaXMuc2VsZWN0QnVzKGlkKSxcbiAgICAgIG9uQnV5QnVzOiAoaWQpID0+IHRoaXMuYnV5QnVzKGlkKSxcbiAgICAgIG9uUGFpbnRCdXM6IChoZXgpID0+IHRoaXMucGFpbnRCdXMoaGV4KSxcbiAgICAgIG9uVXBncmFkZUVuZ2luZTogKCkgPT4gdGhpcy51cGdyYWRlQnVzKCdlbmdpbmUnKSxcbiAgICAgIG9uVXBncmFkZVN1c3A6ICgpID0+IHRoaXMudXBncmFkZUJ1cygnc3VzcGVuc2lvbicpLFxuICAgICAgb25SZXBhaXJCdXM6ICgpID0+IHRoaXMucmVwYWlyQnVzKCksXG4gICAgICBvblJlZnVlbEJ1czogKCkgPT4gdGhpcy5yZWZ1ZWxCdXMoKSxcbiAgICAgIG9uU2VsZWN0Um91dGU6IChpZCkgPT4gdGhpcy5zZWxlY3RSb3V0ZShpZCksXG4gICAgICBvblVubG9ja1JvdXRlOiAoaWQpID0+IHRoaXMudW5sb2NrUm91dGUoaWQpLFxuICAgICAgb25TZWxlY3RNb2RlOiAoaWQpID0+IHRoaXMuc2VsZWN0TW9kZShpZCksXG4gICAgICBvbkNoYW5nZUxhbmc6IChsYW5nKSA9PiB0aGlzLnNldExhbmcobGFuZyksXG4gICAgICBvbkNoYW5nZUdyYXBoaWNzOiAoZykgPT4gdGhpcy5zZXRHcmFwaGljcyhnKSxcbiAgICAgIG9uQ2hhbmdlRnBzOiAoZnBzKSA9PiB0aGlzLnNldEZwc0NhcChmcHMpLFxuICAgICAgb25DaGFuZ2VCYXR0ZXJ5U2F2ZXI6IChlbmFibGVkKSA9PiB0aGlzLnNldEJhdHRlcnlTYXZlcihlbmFibGVkKSxcbiAgICAgIG9uQ2hhbmdlVHJhbnNtaXNzaW9uOiAodHIpID0+IHRoaXMuc2V0VHJhbnNtaXNzaW9uKHRyKSxcbiAgICAgIG9uQ2hhbmdlU3RlZXJpbmdUeXBlOiAoc3QpID0+IHRoaXMuc2V0U3RlZXJpbmdUeXBlKHN0KSxcbiAgICAgIG9uQ2hhbmdlU3RlZXJpbmdTZW5zOiAodmFsKSA9PiB0aGlzLnNldFN0ZWVyaW5nU2Vuc2l0aXZpdHkodmFsKSxcbiAgICAgIG9uQ2hhbmdlQ2FtZXJhU2VuczogKHZhbCkgPT4gdGhpcy5zZXRDYW1lcmFTZW5zaXRpdml0eSh2YWwpLFxuICAgICAgb25DaGFuZ2VDYW1lcmFGb3Y6IChmb3YpID0+IHRoaXMuc2V0Q2FtZXJhRm92KGZvdiksXG4gICAgICBvbkNoYW5nZVRyYWZmaWNEZW5zaXR5OiAoZCkgPT4gdGhpcy5zZXRUcmFmZmljRGVuc2l0eShkKSxcbiAgICAgIG9uQ2hhbmdlV2VhdGhlcjogKHcpID0+IHRoaXMuc2V0V2VhdGhlcih3KSxcbiAgICAgIG9uQ2hhbmdlVGltZTogKGgpID0+IHRoaXMuc2V0VGltZU9mRGF5KGgpLFxuICAgICAgb25Ub2dnbGVNdXRlOiAoKSA9PiB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKSxcbiAgICAgIG9uVG9nZ2xlRG9vcjogKCkgPT4gdGhpcy50b2dnbGVEb29yKCksXG4gICAgICBvblRvZ2dsZUxpZ2h0czogKCkgPT4gdGhpcy50b2dnbGVMaWdodHMoKSxcbiAgICAgIG9uVG9nZ2xlV2lwZXJzOiAoKSA9PiB0aGlzLnRvZ2dsZVdpcGVycygpLFxuICAgICAgb25Ub2dnbGVJbmRpY2F0b3I6IChzaWRlKSA9PiB0aGlzLnRvZ2dsZUluZGljYXRvcihzaWRlKSxcbiAgICAgIG9uVG9nZ2xlSGFuZGJyYWtlOiAoKSA9PiB0aGlzLnRvZ2dsZUhhbmRicmFrZSgpLFxuICAgICAgb25Ib3JuOiAoKSA9PiB7XG4gICAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgICAgY29uc3QgcGl0Y2ggPSB0aGlzLmJ1cz8uc3BlYy5lbmdpbmVQaXRjaCA/PyAxLjA7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUhvcm4oMC44OCArIHBpdGNoICogMC4xNCk7XG4gICAgICB9LFxuICAgICAgb25DeWNsZUNhbWVyYTogKCkgPT4gdGhpcy5jeWNsZUNhbWVyYSgpLFxuICAgICAgb25TaGlmdFVwOiAoKSA9PiB0aGlzLmhhbmRsZU1hbnVhbFNoaWZ0KCd1cCcpLFxuICAgICAgb25TaGlmdERvd246ICgpID0+IHRoaXMuaGFuZGxlTWFudWFsU2hpZnQoJ2Rvd24nKSxcbiAgICAgIG9uUmVjb3ZlcjogKCkgPT4gdGhpcy5yZWNvdmVyQnVzKCksXG4gICAgICBvblBhdXNlVG9nZ2xlOiAoKSA9PiB0aGlzLnRvZ2dsZVBhdXNlKCksXG4gICAgICBvblRvdWNoSW5wdXRDaGFuZ2U6IChwYXRjaCkgPT4ge1xuICAgICAgICBpZiAocGF0Y2gudGhyb3R0bGUgIT09IHVuZGVmaW5lZCkgdGhpcy50b3VjaElucHV0LnRocm90dGxlID0gcGF0Y2gudGhyb3R0bGU7XG4gICAgICAgIGlmIChwYXRjaC5icmFrZSAhPT0gdW5kZWZpbmVkKSB0aGlzLnRvdWNoSW5wdXQuYnJha2UgPSBwYXRjaC5icmFrZTtcbiAgICAgICAgaWYgKHBhdGNoLmNsdXRjaCAhPT0gdW5kZWZpbmVkKSB0aGlzLnRvdWNoSW5wdXQuY2x1dGNoID0gcGF0Y2guY2x1dGNoO1xuICAgICAgICBpZiAocGF0Y2guc3RlZXIgIT09IHVuZGVmaW5lZCkgdGhpcy50b3VjaElucHV0LnN0ZWVyID0gcGF0Y2guc3RlZXI7XG4gICAgICB9LFxuICAgICAgb25DbGlja1NvdW5kOiAoKSA9PiB0aGlzLmF1ZGlvLnBsYXlDbGljaygpLFxuICAgIH0pO1xuXG4gICAgY29uc3QgdGV4TG9hZGVyID0gbmV3IFRIUkVFLlRleHR1cmVMb2FkZXIoKTtcbiAgICBjb25zdCBnbHRmTG9hZGVyID0gbmV3IEdMVEZMb2FkZXIoKTtcblxuICAgIGNvbnN0IGxvYWRUZXggPSAodXJsOiBzdHJpbmcsIHJlcGVhdFg6IG51bWJlciwgcmVwZWF0WTogbnVtYmVyLCBpc0NvbG9yOiBib29sZWFuLCBpc0VxdWlyZWN0ID0gZmFsc2UpID0+XG4gICAgICBuZXcgUHJvbWlzZTxUSFJFRS5UZXh0dXJlPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgICAgIHRleExvYWRlci5sb2FkKFxuICAgICAgICAgIHVybCxcbiAgICAgICAgICAodGV4KSA9PiB7XG4gICAgICAgICAgICBpZiAoaXNDb2xvcikgdGV4LmNvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgICAgICAgICAgIGlmIChpc0VxdWlyZWN0KSB7XG4gICAgICAgICAgICAgIHRleC5tYXBwaW5nID0gVEhSRUUuRXF1aXJlY3Rhbmd1bGFyUmVmbGVjdGlvbk1hcHBpbmc7XG4gICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICB0ZXgud3JhcFMgPSBUSFJFRS5SZXBlYXRXcmFwcGluZztcbiAgICAgICAgICAgICAgdGV4LndyYXBUID0gVEhSRUUuUmVwZWF0V3JhcHBpbmc7XG4gICAgICAgICAgICAgIHRleC5yZXBlYXQuc2V0KHJlcGVhdFgsIHJlcGVhdFkpO1xuICAgICAgICAgICAgICB0ZXguYW5pc290cm9weSA9IDQ7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXNvbHZlKHRleCk7XG4gICAgICAgICAgfSxcbiAgICAgICAgICB1bmRlZmluZWQsXG4gICAgICAgICAgcmVqZWN0XG4gICAgICAgICk7XG4gICAgICB9KTtcblxuICAgIGNvbnN0IFtcbiAgICAgICxcbiAgICAgIGFzcGhhbHQsXG4gICAgICBhc3BoYWx0Tm9ybWFsLFxuICAgICAgYXNwaGFsdFJvdWdoLFxuICAgICAgZ3JhdmVsLFxuICAgICAgZ3JhdmVsTm9ybWFsLFxuICAgICAgZ3JhdmVsUm91Z2gsXG4gICAgICBicm9rZW4sXG4gICAgICBzbm93LFxuICAgICAgdGVycmFpbixcbiAgICAgIHRlcnJhaW5Ob3JtYWwsXG4gICAgICB0ZXJyYWluUm91Z2gsXG4gICAgICBza3ksXG4gICAgICBidXNHbHRmLFxuICAgICAgcHJvcHNHbHRmLFxuICAgICAgdHJhZmZpY0dsdGYsXG4gICAgXSA9IGF3YWl0IFByb21pc2UuYWxsKFtcbiAgICAgIFJBUElFUi5pbml0KCksXG4gICAgICBsb2FkVGV4KCdhc3NldHMvdGV4dHVyZXMvYXNwaGFsdF9yb2FkLnBuZycsIDEsIDEsIHRydWUpLFxuICAgICAgbG9hZFRleCgnYXNzZXRzL3RleHR1cmVzL2FzcGhhbHRfcm9hZF9ub3JtYWwuZGF0YS5wbmcnLCAxLCAxLCBmYWxzZSksXG4gICAgICBsb2FkVGV4KCdhc3NldHMvdGV4dHVyZXMvYXNwaGFsdF9yb2FkX3JvdWdobmVzcy5kYXRhLnBuZycsIDEsIDEsIGZhbHNlKSxcbiAgICAgIGxvYWRUZXgoJ2Fzc2V0cy90ZXh0dXJlcy9ncmF2ZWxfbXVkLnBuZycsIDEsIDEsIHRydWUpLFxuICAgICAgbG9hZFRleCgnYXNzZXRzL3RleHR1cmVzL2dyYXZlbF9tdWRfbm9ybWFsLmRhdGEucG5nJywgMSwgMSwgZmFsc2UpLFxuICAgICAgbG9hZFRleCgnYXNzZXRzL3RleHR1cmVzL2dyYXZlbF9tdWRfcm91Z2huZXNzLmRhdGEucG5nJywgMSwgMSwgZmFsc2UpLFxuICAgICAgbG9hZFRleCgnYXNzZXRzL3RleHR1cmVzL2Jyb2tlbl9yb2FkLnBuZycsIDEsIDEsIHRydWUpLFxuICAgICAgbG9hZFRleCgnYXNzZXRzL3RleHR1cmVzL3Nub3dfcm9hZC5wbmcnLCAxLCAxLCB0cnVlKSxcbiAgICAgIGxvYWRUZXgoJ2Fzc2V0cy90ZXh0dXJlcy9tb3VudGFpbl90ZXJyYWluLnBuZycsIDIsIDIsIHRydWUpLFxuICAgICAgbG9hZFRleCgnYXNzZXRzL3RleHR1cmVzL21vdW50YWluX3RlcnJhaW5fbm9ybWFsLmRhdGEucG5nJywgMiwgMiwgZmFsc2UpLFxuICAgICAgbG9hZFRleCgnYXNzZXRzL3RleHR1cmVzL21vdW50YWluX3RlcnJhaW5fcm91Z2huZXNzLmRhdGEucG5nJywgMiwgMiwgZmFsc2UpLFxuICAgICAgbG9hZFRleCgnYXNzZXRzL3RleHR1cmVzL3NreV9oaW1hbGF5YS5wbmcnLCAxLCAxLCB0cnVlLCB0cnVlKSxcbiAgICAgIGdsdGZMb2FkZXIubG9hZEFzeW5jKCdhc3NldHMvbW9kZWxzL25lcGFsX2J1cy5nbGInKSxcbiAgICAgIGdsdGZMb2FkZXIubG9hZEFzeW5jKCdhc3NldHMvbW9kZWxzL25lcGFsX3Byb3BzLmdsYicpLFxuICAgICAgZ2x0ZkxvYWRlci5sb2FkQXN5bmMoJ2Fzc2V0cy9tb2RlbHMvbmVwYWxfdHJhZmZpYy5nbGInKSxcbiAgICAgIHRoaXMuYXVkaW8uaW5pdCgpLFxuICAgIF0pO1xuXG4gICAgdGhpcy50ZXh0dXJlcyA9IHtcbiAgICAgIGFzcGhhbHQsXG4gICAgICBhc3BoYWx0Tm9ybWFsLFxuICAgICAgYXNwaGFsdFJvdWdoLFxuICAgICAgZ3JhdmVsLFxuICAgICAgZ3JhdmVsTm9ybWFsLFxuICAgICAgZ3JhdmVsUm91Z2gsXG4gICAgICBicm9rZW4sXG4gICAgICBzbm93LFxuICAgICAgdGVycmFpbixcbiAgICAgIHRlcnJhaW5Ob3JtYWwsXG4gICAgICB0ZXJyYWluUm91Z2gsXG4gICAgICBza3ksXG4gICAgfTtcbiAgICB0aGlzLmJ1c0dsdGZTY2VuZSA9IGJ1c0dsdGYuc2NlbmU7XG4gICAgdGhpcy5wcm9wc0dsdGZTY2VuZSA9IHByb3BzR2x0Zi5zY2VuZTtcbiAgICB0aGlzLnRyYWZmaWNHbHRmU2NlbmUgPSB0cmFmZmljR2x0Zi5zY2VuZTtcblxuICAgIC8vIEJha2UgUE1SRU0gcmVmbGVjdGlvbnMgZnJvbSBlcXVpcmVjdGFuZ3VsYXIgSGltYWxheWFuIHNreVxuICAgIGNvbnN0IHBtcmVtID0gbmV3IFRIUkVFLlBNUkVNR2VuZXJhdG9yKHRoaXMucmVuZGVyZXIpO1xuICAgIHRoaXMuc2NlbmUuZW52aXJvbm1lbnQgPSBwbXJlbS5mcm9tRXF1aXJlY3Rhbmd1bGFyKHNreSkudGV4dHVyZTtcbiAgICB0aGlzLnNjZW5lLmVudmlyb25tZW50SW50ZW5zaXR5ID0gMC42O1xuICAgIHBtcmVtLmRpc3Bvc2UoKTtcblxuICAgIHRoaXMucmFwaWVyV29ybGQgPSBuZXcgUkFQSUVSLldvcmxkKHsgeDogMCwgeTogLTkuODEsIHo6IDAgfSk7XG5cbiAgICB0aGlzLmFwcGx5R3JhcGhpY3NQcmVzZXQodGhpcy5zYXZlLnNldHRpbmdzLmdyYXBoaWNzKTtcbiAgICB0aGlzLnJlYnVpbGRXb3JsZEFuZEJ1cygpO1xuXG4gICAgYXdhaXQgd2FybXVwU2hhZGVycyh0aGlzLnJlbmRlcmVyLCB0aGlzLnNjZW5lLCB0aGlzLmNhbWVyYSwgW1xuICAgICAgYXNwaGFsdCxcbiAgICAgIGFzcGhhbHROb3JtYWwsXG4gICAgICBncmF2ZWwsXG4gICAgICBicm9rZW4sXG4gICAgICBzbm93LFxuICAgICAgdGVycmFpbixcbiAgICAgIHNreSxcbiAgICBdKTtcblxuICAgIHRoaXMudWkuc2V0UmVhZHkoKTtcbiAgICB0aGlzLnJlZ2lzdGVyV2luZG93SGFuZGxlKCk7XG4gICAgcmVnaXN0ZXJBdXRvU2F2ZSgoKSA9PiAoeyBzYXZlX3Nsb3RfMTogdGhpcy5zYXZlIH0pLCB7IGludGVydmFsTXM6IDEyMDAwIH0pO1xuXG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKChub3cpID0+IHRoaXMubG9vcChub3cpKTtcbiAgfVxuXG4gIHByaXZhdGUgaHlkcmF0ZVNhdmUocmF3OiBQYXJ0aWFsPFNhdmVEYXRhPiB8IG51bGwpOiBTYXZlRGF0YSB7XG4gICAgaWYgKCFyYXcgfHwgdHlwZW9mIHJhdyAhPT0gJ29iamVjdCcpIHJldHVybiBzdHJ1Y3R1cmVkQ2xvbmUoREVGQVVMVF9TQVZFKTtcbiAgICBjb25zdCByYXdTZXR0aW5nczogYW55ID0gcmF3LnNldHRpbmdzID8/IHt9O1xuICAgIC8vIE1pZ3JhdGUgbGVnYWN5ICdyYWluJyB3ZWF0aGVyIHN0cmluZyB0byAnaGVhdnlfcmFpbidcbiAgICBjb25zdCBtaWdyYXRlZFdlYXRoZXI6IFdlYXRoZXJUeXBlID1cbiAgICAgIHJhd1NldHRpbmdzLndlYXRoZXIgPT09ICdyYWluJyA/ICdoZWF2eV9yYWluJyA6IChyYXdTZXR0aW5ncy53ZWF0aGVyID8/IERFRkFVTFRfU0VUVElOR1Mud2VhdGhlcik7XG4gICAgLy8gTWlncmF0ZSBsZWdhY3kgdjEgZGVmYXVsdCAnZW4nIC0+ICduZScgb24gc2NoZW1hIHVwZ3JhZGUgd2hpbGUgcHJlc2VydmluZyB1c2VyJ3MgZnV0dXJlIGNob2ljZVxuICAgIGNvbnN0IGxhbmc6IExhbmdDb2RlID1cbiAgICAgIChyYXcuc2NoZW1hVmVyc2lvbiA/PyAxKSA8IDIgPyAnbmUnIDogcmF3U2V0dGluZ3MubGFuZyA9PT0gJ2VuJyB8fCByYXdTZXR0aW5ncy5sYW5nID09PSAnbmUnID8gcmF3U2V0dGluZ3MubGFuZyA6ICduZSc7XG5cbiAgICBjb25zdCBzZXR0aW5ncyA9IHtcbiAgICAgIC4uLkRFRkFVTFRfU0VUVElOR1MsXG4gICAgICAuLi5yYXdTZXR0aW5ncyxcbiAgICAgIGxhbmcsXG4gICAgICB3ZWF0aGVyOiBtaWdyYXRlZFdlYXRoZXIsXG4gICAgfTtcblxuICAgIHJldHVybiB7XG4gICAgICAuLi5zdHJ1Y3R1cmVkQ2xvbmUoREVGQVVMVF9TQVZFKSxcbiAgICAgIC4uLnJhdyxcbiAgICAgIHNjaGVtYVZlcnNpb246IDIsXG4gICAgICBtb25leTogTnVtYmVyLmlzRmluaXRlKHJhdy5tb25leSkgPyByYXcubW9uZXkhIDogREVGQVVMVF9TQVZFLm1vbmV5LFxuICAgICAgb3duZWRCdXNlczogQXJyYXkuaXNBcnJheShyYXcub3duZWRCdXNlcykgJiYgcmF3Lm93bmVkQnVzZXMubGVuZ3RoID8gcmF3Lm93bmVkQnVzZXMgOiBbLi4uREVGQVVMVF9TQVZFLm93bmVkQnVzZXNdLFxuICAgICAgdW5sb2NrZWRSb3V0ZXM6XG4gICAgICAgIEFycmF5LmlzQXJyYXkocmF3LnVubG9ja2VkUm91dGVzKSAmJiByYXcudW5sb2NrZWRSb3V0ZXMubGVuZ3RoXG4gICAgICAgICAgPyByYXcudW5sb2NrZWRSb3V0ZXNcbiAgICAgICAgICA6IFsuLi5ERUZBVUxUX1NBVkUudW5sb2NrZWRSb3V0ZXNdLFxuICAgICAgdXBncmFkZXM6IHsgLi4uREVGQVVMVF9TQVZFLnVwZ3JhZGVzLCAuLi4ocmF3LnVwZ3JhZGVzID8/IHt9KSB9LFxuICAgICAgc2V0dGluZ3MsXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgcGVyc2lzdFNhdmUoKTogdm9pZCB7XG4gICAgc2F2ZVN0YXRlKCdzYXZlX3Nsb3RfMScsIHRoaXMuc2F2ZSkuY2F0Y2goKCkgPT4ge30pO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGFpbURhaWx5UmV3YXJkKCk6IHZvaWQge1xuICAgIGNvbnN0IHRvZGF5S2V5ID0gbmV3IERhdGUoKS50b0lTT1N0cmluZygpLnNsaWNlKDAsIDEwKTtcbiAgICBpZiAodGhpcy5zYXZlLmxhc3REYWlseUNsYWltRGF5ID09PSB0b2RheUtleSkgcmV0dXJuO1xuICAgIHRoaXMuc2F2ZS5sYXN0RGFpbHlDbGFpbURheSA9IHRvZGF5S2V5O1xuICAgIHRoaXMuc2F2ZS5kYWlseVN0cmVhayA9ICh0aGlzLnNhdmUuZGFpbHlTdHJlYWsgfHwgMCkgKyAxO1xuICAgIGNvbnN0IGJvbnVzID0gMTAwMCArIE1hdGgubWluKDQsIHRoaXMuc2F2ZS5kYWlseVN0cmVhayAtIDEpICogMjUwO1xuICAgIHRoaXMuc2F2ZS5tb25leSArPSBib251cztcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgdGhpcy5hdWRpby5wbGF5Q2FzaCgpO1xuICAgIHRoaXMucGVyc2lzdFNhdmUoKTtcbiAgICB0aGlzLnVpLnN5bmNTYXZlKHRoaXMuc2F2ZSk7XG4gIH1cblxuICBwcml2YXRlIHJlYnVpbGRXb3JsZEFuZEJ1cygpOiB2b2lkIHtcbiAgICBpZiAodGhpcy50cmFmZmljKSB0aGlzLnRyYWZmaWMuZGlzcG9zZSh0aGlzLnNjZW5lKTtcbiAgICBpZiAodGhpcy5idXMpIHRoaXMuYnVzLmRpc3Bvc2UodGhpcy5zY2VuZSk7XG4gICAgaWYgKHRoaXMud29ybGQpIHRoaXMud29ybGQuZGlzcG9zZSh0aGlzLnNjZW5lKTtcblxuICAgIGNvbnN0IHJvdXRlID0gUk9VVEVTLmZpbmQoKHIpID0+IHIuaWQgPT09IHRoaXMuc2F2ZS5zZWxlY3RlZFJvdXRlSWQpID8/IFJPVVRFU1swXTtcbiAgICBjb25zdCBidXNTcGVjID0gQlVTX0ZMRUVULmZpbmQoKGIpID0+IGIuaWQgPT09IHRoaXMuc2F2ZS5zZWxlY3RlZEJ1c0lkKSA/PyBCVVNfRkxFRVRbMF07XG4gICAgY29uc3QgdXBncmFkZXMgPSB0aGlzLnNhdmUudXBncmFkZXNbYnVzU3BlYy5pZF0gPz8ge1xuICAgICAgZW5naW5lTGV2ZWw6IDEsXG4gICAgICBzdXNwZW5zaW9uTGV2ZWw6IDEsXG4gICAgICBwYWludENvbG9yOiBidXNTcGVjLmRlZmF1bHRDb2xvcixcbiAgICAgIHRyaW1Db2xvcjogYnVzU3BlYy50cmltQ29sb3IsXG4gICAgfTtcblxuICAgIHRoaXMud29ybGQgPSBuZXcgTmVwYWxXb3JsZChcbiAgICAgIHRoaXMuc2NlbmUsXG4gICAgICBSQVBJRVIsXG4gICAgICB0aGlzLnJhcGllcldvcmxkLFxuICAgICAgcm91dGUsXG4gICAgICB0aGlzLnRleHR1cmVzLFxuICAgICAgdGhpcy5wcm9wc0dsdGZTY2VuZSxcbiAgICAgIHtcbiAgICAgICAgc3VuOiB0aGlzLnN1bkxpZ2h0LFxuICAgICAgICBmaWxsOiB0aGlzLmZpbGxMaWdodCxcbiAgICAgICAgaGVtaTogdGhpcy5oZW1pTGlnaHQsXG4gICAgICAgIGZvZzogdGhpcy5mb2csXG4gICAgICB9XG4gICAgKTtcblxuICAgIGNvbnN0IHNwYXduID0gdGhpcy53b3JsZC5nZXRTcGF3blRyYW5zZm9ybSgpO1xuICAgIHRoaXMuYnVzID0gbmV3IEJ1c0NvbnRyb2xsZXIoXG4gICAgICB0aGlzLnNjZW5lLFxuICAgICAgUkFQSUVSLFxuICAgICAgdGhpcy5yYXBpZXJXb3JsZCxcbiAgICAgIHRoaXMuYnVzR2x0ZlNjZW5lLFxuICAgICAgYnVzU3BlYyxcbiAgICAgIHVwZ3JhZGVzLFxuICAgICAgc3Bhd24ucG9zaXRpb24sXG4gICAgICBzcGF3bi55YXdcbiAgICApO1xuXG4gICAgdGhpcy50cmFmZmljID0gbmV3IFRyYWZmaWNNYW5hZ2VyKFxuICAgICAgdGhpcy5zY2VuZSxcbiAgICAgIHRoaXMud29ybGQsXG4gICAgICB0aGlzLnRyYWZmaWNHbHRmU2NlbmUsXG4gICAgICB0aGlzLnNhdmUuc2V0dGluZ3MudHJhZmZpY0RlbnNpdHlcbiAgICApO1xuXG4gICAgaWYgKHRoaXMuc2F2ZS5zZWxlY3RlZE1vZGVJZCA9PT0gJ25pZ2h0Jykge1xuICAgICAgdGhpcy5zYXZlLnNldHRpbmdzLnRpbWVPZkRheSA9IDIxLjU7XG4gICAgICB0aGlzLmJ1cy5oZWFkbGlnaHRzID0gdHJ1ZTtcbiAgICB9IGVsc2UgaWYgKHRoaXMuc2F2ZS5zZWxlY3RlZE1vZGVJZCA9PT0gJ2Rhbmdlcm91cycpIHtcbiAgICAgIHRoaXMuc2F2ZS5zZXR0aW5ncy53ZWF0aGVyID0gJ2hlYXZ5X3JhaW4nO1xuICAgICAgdGhpcy5idXMuaGVhZGxpZ2h0cyA9IHRydWU7XG4gICAgfSBlbHNlIGlmIChyb3V0ZS5pc1Nub3d5ICYmIHRoaXMuc2F2ZS5zZXR0aW5ncy53ZWF0aGVyID09PSAnY2xlYXInKSB7XG4gICAgICB0aGlzLnNhdmUuc2V0dGluZ3Mud2VhdGhlciA9ICdzbm93JztcbiAgICB9XG5cbiAgICB0aGlzLm5leHRTdG9wQW5ub3VuY2VkSWR4ID0gLTE7XG4gICAgdGhpcy53b3JsZC5hcHBseUVudmlyb25tZW50KFxuICAgICAgdGhpcy5zYXZlLnNldHRpbmdzLnRpbWVPZkRheSxcbiAgICAgIHRoaXMuc2F2ZS5zZXR0aW5ncy53ZWF0aGVyLFxuICAgICAgdGhpcy5zYXZlLnNldHRpbmdzLmdyYXBoaWNzLFxuICAgICAgc3Bhd24ucG9zaXRpb25cbiAgICApO1xuXG4gICAgY29uc3QgZm9yd2FyZCA9IG5ldyBUSFJFRS5WZWN0b3IzKDAsIDAsIDEpLmFwcGx5UXVhdGVybmlvbih0aGlzLmJ1cy5nZXRRdWF0ZXJuaW9uKCkpO1xuICAgIHRoaXMuY2FtUG9zU21vb3RoLmNvcHkoc3Bhd24ucG9zaXRpb24pLmFkZFNjYWxlZFZlY3Rvcihmb3J3YXJkLCAtMTIuNSkuYWRkKG5ldyBUSFJFRS5WZWN0b3IzKDAsIDUuMiwgMCkpO1xuICAgIHRoaXMuY2FtTG9va1Ntb290aC5jb3B5KHNwYXduLnBvc2l0aW9uKS5hZGRTY2FsZWRWZWN0b3IoZm9yd2FyZCwgMTApO1xuXG4gICAgdGhpcy5sYXN0VGVsZW1ldHJ5ID0gdGhpcy5idXMuc3RlcChcbiAgICAgIDEgLyA2MCxcbiAgICAgIHsgdGhyb3R0bGU6IDAsIGJyYWtlOiAwLCBzdGVlcjogMCwgY2x1dGNoOiAwLCBoYW5kYnJha2U6IGZhbHNlIH0sXG4gICAgICB0aGlzLndvcmxkLFxuICAgICAgdGhpcy5zYXZlLnNldHRpbmdzLnRyYW5zbWlzc2lvbixcbiAgICAgIHRoaXMuc2F2ZS5zZXR0aW5ncy53ZWF0aGVyLFxuICAgICAgdGhpcy5zYXZlLnNldHRpbmdzLnRpbWVPZkRheSxcbiAgICAgIHRoaXMuc2F2ZS5zZXR0aW5ncy5zdGVlcmluZ1NlbnNpdGl2aXR5LFxuICAgICAgeyBvbkdlYXJTaGlmdDogKCkgPT4ge30sIG9uQnJha2VIaXNzOiAoKSA9PiB7fSwgb25DcmFzaDogKCkgPT4ge30sIG9uRGFuZ2VyQ29tcGxhaW50OiAoKSA9PiB7fSB9XG4gICAgKTtcbiAgfVxuXG4gIHByaXZhdGUgc3RhcnREcml2ZSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgdGhpcy5yZWJ1aWxkV29ybGRBbmRCdXMoKTtcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB0aGlzLnBhdXNlZCA9IGZhbHNlO1xuICAgIHRoaXMudWkuc2hvd1NjcmVlbigncGxheWluZycpO1xuICAgIHRoaXMudWkuc2hvd1RvYXN0KHQodGhpcy5zYXZlLnNldHRpbmdzLmxhbmcsICd3ZWxjb21lQW5ub3VuY2VtZW50JyksIDQuNSwgZmFsc2UpO1xuICAgIHRoaXMuYXVkaW8ucGxheVZvaWNlKCd2b193ZWxjb21lJyk7XG4gICAgdGhpcy5zeW5jV2luZG93SGFuZGxlKCk7XG4gIH1cblxuICBwcml2YXRlIHJldHVyblRvVGl0bGUoKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAndGl0bGUnO1xuICAgIHRoaXMucGF1c2VkID0gZmFsc2U7XG4gICAgdGhpcy51aS5zaG93U2NyZWVuKCd0aXRsZScpO1xuICAgIHRoaXMudWkuc3luY1NhdmUodGhpcy5zYXZlKTtcbiAgICB0aGlzLmF1ZGlvLnVwZGF0ZUVuZ2luZSg3NTAsIDAsIDAsIGZhbHNlLCAxLCAnY2xlYXInLCBmYWxzZSwgZmFsc2UpO1xuICAgIHRoaXMuc3luY1dpbmRvd0hhbmRsZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSB0b2dnbGVQYXVzZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGlmICh0aGlzLnVpLmlzTW9kYWxPcGVuKCkpIHtcbiAgICAgIHRoaXMudWkuY2xvc2VNb2RhbCgpO1xuICAgICAgdGhpcy5wYXVzZWQgPSBmYWxzZTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5wYXVzZWQgPSB0cnVlO1xuICAgICAgdGhpcy51aS5vcGVuTW9kYWwoJ3BhdXNlJyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzZWxlY3RCdXMoaWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGlmICghdGhpcy5zYXZlLm93bmVkQnVzZXMuaW5jbHVkZXMoaWQpKSByZXR1cm47XG4gICAgdGhpcy5zYXZlLnNlbGVjdGVkQnVzSWQgPSBpZDtcbiAgICBpZiAoIXRoaXMuc2F2ZS51cGdyYWRlc1tpZF0pIHtcbiAgICAgIGNvbnN0IHNwZWMgPSBCVVNfRkxFRVQuZmluZCgoYikgPT4gYi5pZCA9PT0gaWQpITtcbiAgICAgIHRoaXMuc2F2ZS51cGdyYWRlc1tpZF0gPSB7XG4gICAgICAgIGVuZ2luZUxldmVsOiAxLFxuICAgICAgICBzdXNwZW5zaW9uTGV2ZWw6IDEsXG4gICAgICAgIHBhaW50Q29sb3I6IHNwZWMuZGVmYXVsdENvbG9yLFxuICAgICAgICB0cmltQ29sb3I6IHNwZWMudHJpbUNvbG9yLFxuICAgICAgfTtcbiAgICB9XG4gICAgdGhpcy5wZXJzaXN0U2F2ZSgpO1xuICAgIHRoaXMucmVidWlsZFdvcmxkQW5kQnVzKCk7XG4gICAgdGhpcy51aS5zeW5jU2F2ZSh0aGlzLnNhdmUpO1xuICB9XG5cbiAgcHJpdmF0ZSBidXlCdXMoaWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IHNwZWMgPSBCVVNfRkxFRVQuZmluZCgoYikgPT4gYi5pZCA9PT0gaWQpO1xuICAgIGlmICghc3BlYyB8fCB0aGlzLnNhdmUub3duZWRCdXNlcy5pbmNsdWRlcyhpZCkpIHJldHVybjtcbiAgICBpZiAodGhpcy5zYXZlLm1vbmV5IDwgc3BlYy5wcmljZSkgcmV0dXJuO1xuICAgIHRoaXMuc2F2ZS5tb25leSAtPSBzcGVjLnByaWNlO1xuICAgIHRoaXMuc2F2ZS5vd25lZEJ1c2VzLnB1c2goaWQpO1xuICAgIHRoaXMuYXVkaW8ucGxheUNhc2goKTtcbiAgICB0aGlzLnNlbGVjdEJ1cyhpZCk7XG4gIH1cblxuICBwcml2YXRlIHBhaW50QnVzKGhleDogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgaWQgPSB0aGlzLnNhdmUuc2VsZWN0ZWRCdXNJZDtcbiAgICBjb25zdCBzcGVjID0gQlVTX0ZMRUVULmZpbmQoKGIpID0+IGIuaWQgPT09IGlkKSA/PyBCVVNfRkxFRVRbMF07XG4gICAgaWYgKCF0aGlzLnNhdmUudXBncmFkZXNbaWRdKSB7XG4gICAgICB0aGlzLnNhdmUudXBncmFkZXNbaWRdID0geyBlbmdpbmVMZXZlbDogMSwgc3VzcGVuc2lvbkxldmVsOiAxLCBwYWludENvbG9yOiBoZXgsIHRyaW1Db2xvcjogc3BlYy50cmltQ29sb3IgfTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zYXZlLnVwZ3JhZGVzW2lkXS5wYWludENvbG9yID0gaGV4O1xuICAgIH1cbiAgICB0aGlzLmJ1cy5hcHBseUFwcGVhcmFuY2UodGhpcy5zYXZlLnVwZ3JhZGVzW2lkXSk7XG4gICAgdGhpcy5wZXJzaXN0U2F2ZSgpO1xuICAgIHRoaXMudWkuc3luY1NhdmUodGhpcy5zYXZlKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBncmFkZUJ1cyhwYXJ0OiAnZW5naW5lJyB8ICdzdXNwZW5zaW9uJyk6IHZvaWQge1xuICAgIGNvbnN0IGlkID0gdGhpcy5zYXZlLnNlbGVjdGVkQnVzSWQ7XG4gICAgY29uc3Qgc3BlYyA9IEJVU19GTEVFVC5maW5kKChiKSA9PiBiLmlkID09PSBpZCkgPz8gQlVTX0ZMRUVUWzBdO1xuICAgIGNvbnN0IHVwZyA9ICh0aGlzLnNhdmUudXBncmFkZXNbaWRdID8/PSB7XG4gICAgICBlbmdpbmVMZXZlbDogMSxcbiAgICAgIHN1c3BlbnNpb25MZXZlbDogMSxcbiAgICAgIHBhaW50Q29sb3I6IHNwZWMuZGVmYXVsdENvbG9yLFxuICAgICAgdHJpbUNvbG9yOiBzcGVjLnRyaW1Db2xvcixcbiAgICB9KTtcbiAgICBjb25zdCBsdmwgPSBwYXJ0ID09PSAnZW5naW5lJyA/IHVwZy5lbmdpbmVMZXZlbCA6IHVwZy5zdXNwZW5zaW9uTGV2ZWw7XG4gICAgaWYgKGx2bCA+PSA0KSByZXR1cm47XG4gICAgY29uc3QgY29zdCA9IGx2bCAqIChwYXJ0ID09PSAnZW5naW5lJyA/IDEyMDAgOiAxMDAwKTtcbiAgICBpZiAodGhpcy5zYXZlLm1vbmV5IDwgY29zdCkgcmV0dXJuO1xuICAgIHRoaXMuc2F2ZS5tb25leSAtPSBjb3N0O1xuICAgIGlmIChwYXJ0ID09PSAnZW5naW5lJykgdXBnLmVuZ2luZUxldmVsKys7XG4gICAgZWxzZSB1cGcuc3VzcGVuc2lvbkxldmVsKys7XG4gICAgdGhpcy5hdWRpby5wbGF5Q2FzaCgpO1xuICAgIHRoaXMucGVyc2lzdFNhdmUoKTtcbiAgICB0aGlzLnVpLnN5bmNTYXZlKHRoaXMuc2F2ZSk7XG4gIH1cblxuICBwcml2YXRlIHJlcGFpckJ1cygpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zYXZlLm1vbmV5IDwgMzAwICYmIHRoaXMuYnVzLmRhbWFnZSA8PSAwKSByZXR1cm47XG4gICAgaWYgKHRoaXMuc2F2ZS5tb25leSA+PSAzMDApIHRoaXMuc2F2ZS5tb25leSAtPSAzMDA7XG4gICAgdGhpcy5idXMuZGFtYWdlID0gMDtcbiAgICB0aGlzLmF1ZGlvLnBsYXlDYXNoKCk7XG4gICAgdGhpcy5wZXJzaXN0U2F2ZSgpO1xuICAgIHRoaXMudWkuc3luY1NhdmUodGhpcy5zYXZlKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVmdWVsQnVzKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNhdmUubW9uZXkgPj0gMjAwKSB0aGlzLnNhdmUubW9uZXkgLT0gMjAwO1xuICAgIHRoaXMuYnVzLmZ1ZWwgPSAxMDA7XG4gICAgdGhpcy5hdWRpby5wbGF5Q2FzaCgpO1xuICAgIHRoaXMudWkuc2hvd1RvYXN0KGAke3QodGhpcy5zYXZlLnNldHRpbmdzLmxhbmcsICdyZWZ1ZWwnKX0gXHUyMDE0IDEwMCVgLCAyLjIsIGZhbHNlKTtcbiAgICB0aGlzLnBlcnNpc3RTYXZlKCk7XG4gICAgdGhpcy51aS5zeW5jU2F2ZSh0aGlzLnNhdmUpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZWxlY3RSb3V0ZShpZDogc3RyaW5nKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnNhdmUudW5sb2NrZWRSb3V0ZXMuaW5jbHVkZXMoaWQpKSByZXR1cm47XG4gICAgdGhpcy5zYXZlLnNlbGVjdGVkUm91dGVJZCA9IGlkO1xuICAgIHRoaXMucGVyc2lzdFNhdmUoKTtcbiAgICB0aGlzLnJlYnVpbGRXb3JsZEFuZEJ1cygpO1xuICAgIHRoaXMudWkuc3luY1NhdmUodGhpcy5zYXZlKTtcbiAgfVxuXG4gIHByaXZhdGUgdW5sb2NrUm91dGUoaWQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IHIgPSBST1VURVMuZmluZCgoeCkgPT4geC5pZCA9PT0gaWQpO1xuICAgIGlmICghciB8fCB0aGlzLnNhdmUudW5sb2NrZWRSb3V0ZXMuaW5jbHVkZXMoaWQpKSByZXR1cm47XG4gICAgaWYgKHRoaXMuc2F2ZS5tb25leSA8IHIudW5sb2NrQ29zdCkgcmV0dXJuO1xuICAgIHRoaXMuc2F2ZS5tb25leSAtPSByLnVubG9ja0Nvc3Q7XG4gICAgdGhpcy5zYXZlLnVubG9ja2VkUm91dGVzLnB1c2goaWQpO1xuICAgIHRoaXMuYXVkaW8ucGxheUNhc2goKTtcbiAgICB0aGlzLnNlbGVjdFJvdXRlKGlkKTtcbiAgfVxuXG4gIHByaXZhdGUgc2VsZWN0TW9kZShtb2RlOiBHYW1lTW9kZUlkKTogdm9pZCB7XG4gICAgdGhpcy5zYXZlLnNlbGVjdGVkTW9kZUlkID0gbW9kZTtcbiAgICB0aGlzLnBlcnNpc3RTYXZlKCk7XG4gICAgdGhpcy51aS5zeW5jU2F2ZSh0aGlzLnNhdmUpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRMYW5nKGxhbmc6IExhbmdDb2RlKTogdm9pZCB7XG4gICAgdGhpcy5zYXZlLnNldHRpbmdzLmxhbmcgPSBsYW5nO1xuICAgIHRoaXMucGVyc2lzdFNhdmUoKTtcbiAgICB0aGlzLnVpLnN5bmNTYXZlKHRoaXMuc2F2ZSk7XG4gIH1cblxuICBwcml2YXRlIHNldEdyYXBoaWNzKHByZXNldDogR3JhcGhpY3NQcmVzZXQpOiB2b2lkIHtcbiAgICB0aGlzLnNhdmUuc2V0dGluZ3MuZ3JhcGhpY3MgPSBwcmVzZXQ7XG4gICAgdGhpcy5hcHBseUdyYXBoaWNzUHJlc2V0KHByZXNldCk7XG4gICAgdGhpcy5wZXJzaXN0U2F2ZSgpO1xuICAgIHRoaXMudWkuc3luY1NhdmUodGhpcy5zYXZlKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0QmF0dGVyeVNhdmVyKGVuYWJsZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLnNhdmUuc2V0dGluZ3MuYmF0dGVyeVNhdmVyID0gZW5hYmxlZDtcbiAgICBpZiAoZW5hYmxlZCkgdGhpcy5zYXZlLnNldHRpbmdzLmZwc0NhcCA9IDMwO1xuICAgIHRoaXMuYXBwbHlHcmFwaGljc1ByZXNldCh0aGlzLnNhdmUuc2V0dGluZ3MuZ3JhcGhpY3MpO1xuICAgIHRoaXMucGVyc2lzdFNhdmUoKTtcbiAgICB0aGlzLnVpLnN5bmNTYXZlKHRoaXMuc2F2ZSk7XG4gIH1cblxuICBwcml2YXRlIGFwcGx5R3JhcGhpY3NQcmVzZXQocHJlc2V0OiBHcmFwaGljc1ByZXNldCk6IHZvaWQge1xuICAgIGNvbnN0IGJhc2VEcHIgPSBwcmVzZXQgPT09ICdsb3cnID8gMSA6IHByZXNldCA9PT0gJ21lZGl1bScgPyAxLjI1IDogcHJlc2V0ID09PSAnaGlnaCcgPyAxLjUgOiAyO1xuICAgIGNvbnN0IG1heERwciA9IHRoaXMuc2F2ZS5zZXR0aW5ncy5iYXR0ZXJ5U2F2ZXIgPyBNYXRoLm1pbigxLCBiYXNlRHByKSA6IGJhc2VEcHI7XG4gICAgdGhpcy5yZW5kZXJlci5zZXRQaXhlbFJhdGlvKE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIG1heERwcikpO1xuICAgIHRoaXMucmVuZGVyZXIuc2hhZG93TWFwLmVuYWJsZWQgPSBwcmVzZXQgIT09ICdsb3cnICYmICF0aGlzLnNhdmUuc2V0dGluZ3MuYmF0dGVyeVNhdmVyO1xuICAgIGlmICh0aGlzLndvcmxkICYmIHRoaXMuYnVzKSB7XG4gICAgICB0aGlzLndvcmxkLmFwcGx5RW52aXJvbm1lbnQoXG4gICAgICAgIHRoaXMuc2F2ZS5zZXR0aW5ncy50aW1lT2ZEYXksXG4gICAgICAgIHRoaXMuc2F2ZS5zZXR0aW5ncy53ZWF0aGVyLFxuICAgICAgICBwcmVzZXQsXG4gICAgICAgIHRoaXMuYnVzLmdldFBvc2l0aW9uKClcbiAgICAgICk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzZXRGcHNDYXAoZnBzOiAzMCB8IDYwKTogdm9pZCB7XG4gICAgdGhpcy5zYXZlLnNldHRpbmdzLmZwc0NhcCA9IGZwcztcbiAgICB0aGlzLnBlcnNpc3RTYXZlKCk7XG4gICAgdGhpcy51aS5zeW5jU2F2ZSh0aGlzLnNhdmUpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRUcmFuc21pc3Npb24obW9kZTogJ2F1dG8nIHwgJ21hbnVhbCcpOiB2b2lkIHtcbiAgICB0aGlzLnNhdmUuc2V0dGluZ3MudHJhbnNtaXNzaW9uID0gbW9kZTtcbiAgICB0aGlzLnBlcnNpc3RTYXZlKCk7XG4gICAgdGhpcy51aS5zeW5jU2F2ZSh0aGlzLnNhdmUpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRTdGVlcmluZ1R5cGUodHlwZTogJ2J1dHRvbnMnIHwgJ3doZWVsJyk6IHZvaWQge1xuICAgIHRoaXMuc2F2ZS5zZXR0aW5ncy5zdGVlcmluZ1R5cGUgPSB0eXBlO1xuICAgIHRoaXMucGVyc2lzdFNhdmUoKTtcbiAgICB0aGlzLnVpLnN5bmNTYXZlKHRoaXMuc2F2ZSk7XG4gIH1cblxuICBwcml2YXRlIHNldFN0ZWVyaW5nU2Vuc2l0aXZpdHkodmFsOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnNhdmUuc2V0dGluZ3Muc3RlZXJpbmdTZW5zaXRpdml0eSA9IFRIUkVFLk1hdGhVdGlscy5jbGFtcCh2YWwsIDAuNSwgMi4wKTtcbiAgICB0aGlzLnBlcnNpc3RTYXZlKCk7XG4gIH1cblxuICBwcml2YXRlIHNldENhbWVyYVNlbnNpdGl2aXR5KHZhbDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5zYXZlLnNldHRpbmdzLmNhbWVyYVNlbnNpdGl2aXR5ID0gVEhSRUUuTWF0aFV0aWxzLmNsYW1wKHZhbCwgMC41LCAyLjApO1xuICAgIHRoaXMucGVyc2lzdFNhdmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0Q2FtZXJhRm92KGZvdjogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5zYXZlLnNldHRpbmdzLmNhbWVyYUZvdiA9IFRIUkVFLk1hdGhVdGlscy5jbGFtcChmb3YsIDUwLCA4NSk7XG4gICAgdGhpcy5jYW1lcmEuZm92ID0gdGhpcy5zYXZlLnNldHRpbmdzLmNhbWVyYUZvdjtcbiAgICB0aGlzLmNhbWVyYS51cGRhdGVQcm9qZWN0aW9uTWF0cml4KCk7XG4gICAgdGhpcy5wZXJzaXN0U2F2ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRUcmFmZmljRGVuc2l0eShkZW5zaXR5OiBUcmFmZmljRGVuc2l0eSk6IHZvaWQge1xuICAgIHRoaXMuc2F2ZS5zZXR0aW5ncy50cmFmZmljRGVuc2l0eSA9IGRlbnNpdHk7XG4gICAgaWYgKHRoaXMudHJhZmZpYyAmJiB0aGlzLmJ1cykge1xuICAgICAgdGhpcy50cmFmZmljLnNldERlbnNpdHkoZGVuc2l0eSwgdGhpcy5idXMubGFzdFJvdXRlUyk7XG4gICAgfVxuICAgIHRoaXMucGVyc2lzdFNhdmUoKTtcbiAgICB0aGlzLnVpLnN5bmNTYXZlKHRoaXMuc2F2ZSk7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZU1hbnVhbFNoaWZ0KGRpcjogJ3VwJyB8ICdkb3duJyk6IHZvaWQge1xuICAgIGlmICghdGhpcy5idXMpIHJldHVybjtcbiAgICBjb25zdCBjbHV0Y2hIZWxkID1cbiAgICAgIHRoaXMudG91Y2hJbnB1dC5jbHV0Y2ggPiAwLjM1IHx8XG4gICAgICB0aGlzLmtleXMuaGFzKCdTaGlmdExlZnQnKSB8fFxuICAgICAgdGhpcy5rZXlzLmhhcygnU2hpZnRSaWdodCcpIHx8XG4gICAgICB0aGlzLmtleXMuaGFzKCdzaGlmdCcpO1xuICAgIGNvbnN0IHJlcyA9XG4gICAgICBkaXIgPT09ICd1cCdcbiAgICAgICAgPyB0aGlzLmJ1cy5zaGlmdFVwKHRoaXMuc2F2ZS5zZXR0aW5ncy50cmFuc21pc3Npb24sIGNsdXRjaEhlbGQpXG4gICAgICAgIDogdGhpcy5idXMuc2hpZnREb3duKHRoaXMuc2F2ZS5zZXR0aW5ncy50cmFuc21pc3Npb24sIGNsdXRjaEhlbGQpO1xuICAgIGlmIChyZXMgPT09ICdvaycpIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUdlYXIoKTtcbiAgICB9IGVsc2UgaWYgKHJlcyA9PT0gJ25lZWRDbHV0Y2gnKSB7XG4gICAgICB0aGlzLnVpLnNob3dUb2FzdCh0KHRoaXMuc2F2ZS5zZXR0aW5ncy5sYW5nLCAnbmVlZENsdXRjaE1zZycpLCAyLjAsIHRydWUpO1xuICAgIH0gZWxzZSBpZiAocmVzID09PSAnYmFkU2hpZnQnKSB7XG4gICAgICB0aGlzLnVpLnNob3dUb2FzdCh0KHRoaXMuc2F2ZS5zZXR0aW5ncy5sYW5nLCAnYmFkU2hpZnRNc2cnKSwgMi4wLCB0cnVlKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNldFdlYXRoZXIodzogV2VhdGhlclR5cGUpOiB2b2lkIHtcbiAgICB0aGlzLnNhdmUuc2V0dGluZ3Mud2VhdGhlciA9IHc7XG4gICAgdGhpcy5wZXJzaXN0U2F2ZSgpO1xuICAgIHRoaXMudWkuc3luY1NhdmUodGhpcy5zYXZlKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0VGltZU9mRGF5KGhvdXI6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuc2F2ZS5zZXR0aW5ncy50aW1lT2ZEYXkgPSBob3VyO1xuICAgIHRoaXMucGVyc2lzdFNhdmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgdG9nZ2xlRG9vcigpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuYnVzIHx8IHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICBpZiAodGhpcy5sYXN0VGVsZW1ldHJ5LnNwZWVkS21oID4gNiAmJiAhdGhpcy5idXMuZG9vck9wZW4pIHJldHVybjtcbiAgICB0aGlzLmJ1cy5kb29yT3BlbiA9ICF0aGlzLmJ1cy5kb29yT3BlbjtcbiAgICB0aGlzLmF1ZGlvLnBsYXlEb29yKCk7XG5cbiAgICBpZiAodGhpcy5idXMuZG9vck9wZW4pIHtcbiAgICAgIGNvbnN0IHBvcyA9IHRoaXMuYnVzLmdldFBvc2l0aW9uKCk7XG4gICAgICBjb25zdCBsYW5nID0gdGhpcy5zYXZlLnNldHRpbmdzLmxhbmc7XG4gICAgICBmb3IgKGNvbnN0IHN0b3Agb2YgdGhpcy53b3JsZC5idXNTdG9wcykge1xuICAgICAgICBpZiAoIXN0b3Auc2VydmVkICYmIHN0b3AucG9zaXRpb24uZGlzdGFuY2VUbyhwb3MpIDwgMTIuNSkge1xuICAgICAgICAgIHN0b3Auc2VydmVkID0gdHJ1ZTtcbiAgICAgICAgICB0aGlzLmJ1cy5zdG9wc0NvbXBsZXRlZCsrO1xuICAgICAgICAgIGNvbnN0IGlzRmluYWwgPSBzdG9wLmluZGV4ID09PSB0aGlzLndvcmxkLmJ1c1N0b3BzLmxlbmd0aCAtIDE7XG4gICAgICAgICAgY29uc3QgZmFyZVJhdGUgPSBNYXRoLnJvdW5kKDEyNSAqICgwLjYgKyAodGhpcy5idXMuc2F0aXNmYWN0aW9uIC8gMTAwKSAqIDAuNikpO1xuICAgICAgICAgIGNvbnN0IHN0b3BUaXRsZSA9IGxhbmcgPT09ICduZScgPyBzdG9wLm5hbWVOZSA6IHN0b3AubmFtZTtcblxuICAgICAgICAgIGlmIChpc0ZpbmFsKSB7XG4gICAgICAgICAgICBjb25zdCBzYXRCb251cyA9IHRoaXMuYnVzLnNhdGlzZmFjdGlvbiA+PSA3NSA/IE1hdGgucm91bmQoKHRoaXMuYnVzLnNhdGlzZmFjdGlvbiAtIDYwKSAqIDIwKSA6IDA7XG4gICAgICAgICAgICBjb25zdCB0b3RhbEJvbnVzID0gdGhpcy53b3JsZC5yb3V0ZS5iYXNlUmV3YXJkICsgdGhpcy5idXMucGFzc2VuZ2VycyAqIGZhcmVSYXRlICsgc2F0Qm9udXM7XG4gICAgICAgICAgICB0aGlzLmJ1cy5wYXNzZW5nZXJzID0gMDtcbiAgICAgICAgICAgIHRoaXMuYnVzLnRyaXBGYXJlRWFybmVkICs9IHRvdGFsQm9udXM7XG4gICAgICAgICAgICB0aGlzLnNhdmUubW9uZXkgKz0gdG90YWxCb251cztcbiAgICAgICAgICAgIHRoaXMuc2F2ZS50b3RhbFRyaXBzKys7XG4gICAgICAgICAgICB0aGlzLnNhdmUudG90YWxFYXJuaW5ncyArPSB0b3RhbEJvbnVzO1xuICAgICAgICAgICAgdGhpcy5hdWRpby5wbGF5Q2FzaCgpO1xuICAgICAgICAgICAgdGhpcy5hdWRpby5wbGF5Vm9pY2UoJ3ZvX2ZhcmUnKTtcbiAgICAgICAgICAgIHRoaXMucGVyc2lzdFNhdmUoKTtcbiAgICAgICAgICAgIHRoaXMuY29tcGxldGVSb3V0ZShzYXRCb251cyk7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNvbnN0IGRyb3BwZWQgPSBNYXRoLm1pbih0aGlzLmJ1cy5wYXNzZW5nZXJzLCAyICsgTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogNCkpO1xuICAgICAgICAgICAgY29uc3QgYm9hcmRlZCA9IE1hdGgubWluKFxuICAgICAgICAgICAgICB0aGlzLmxhc3RUZWxlbWV0cnkubWF4UGFzc2VuZ2VycyAtICh0aGlzLmJ1cy5wYXNzZW5nZXJzIC0gZHJvcHBlZCksXG4gICAgICAgICAgICAgIHN0b3Aud2FpdGluZ0NvdW50XG4gICAgICAgICAgICApO1xuICAgICAgICAgICAgdGhpcy5idXMucGFzc2VuZ2VycyA9IE1hdGgubWF4KDAsIHRoaXMuYnVzLnBhc3NlbmdlcnMgLSBkcm9wcGVkICsgYm9hcmRlZCk7XG4gICAgICAgICAgICBjb25zdCBmYXJlID0gKGRyb3BwZWQgKyBib2FyZGVkKSAqIGZhcmVSYXRlO1xuICAgICAgICAgICAgdGhpcy5idXMudHJpcEZhcmVFYXJuZWQgKz0gZmFyZTtcbiAgICAgICAgICAgIHRoaXMuc2F2ZS5tb25leSArPSBmYXJlO1xuICAgICAgICAgICAgKHN0b3AucmluZ01lc2gubWF0ZXJpYWwgYXMgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwpLmNvbG9yLnNldCgnIzY0NzQ4YicpO1xuICAgICAgICAgICAgdGhpcy5hdWRpby5wbGF5Q2FzaCgpO1xuICAgICAgICAgICAgdGhpcy5hdWRpby5wbGF5Vm9pY2UoJ3ZvX2JvYXJkaW5nJyk7XG4gICAgICAgICAgICB0aGlzLnVpLnNob3dUb2FzdChcbiAgICAgICAgICAgICAgYCR7c3RvcFRpdGxlfTogKyR7Ym9hcmRlZH0gLyAtJHtkcm9wcGVkfSBcdTAwQjcgJHt0KGxhbmcsICdmYXJlQ29sbGVjdGVkJyl9ICtOUFIgJHtmYXJlfWAsXG4gICAgICAgICAgICAgIDMuNixcbiAgICAgICAgICAgICAgZmFsc2VcbiAgICAgICAgICAgICk7XG4gICAgICAgICAgICB0aGlzLnBlcnNpc3RTYXZlKCk7XG4gICAgICAgICAgfVxuICAgICAgICAgIGJyZWFrO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB0b2dnbGVMaWdodHMoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmJ1cykgcmV0dXJuO1xuICAgIHRoaXMuYnVzLmhlYWRsaWdodHMgPSAhdGhpcy5idXMuaGVhZGxpZ2h0cztcbiAgfVxuXG4gIHByaXZhdGUgdG9nZ2xlV2lwZXJzKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5idXMpIHJldHVybjtcbiAgICB0aGlzLmJ1cy53aXBlcnNNYW51YWwgPSAhdGhpcy5idXMud2lwZXJzTWFudWFsO1xuICB9XG5cbiAgcHJpdmF0ZSB0b2dnbGVJbmRpY2F0b3Ioc2lkZTogJ2xlZnQnIHwgJ3JpZ2h0Jyk6IHZvaWQge1xuICAgIGlmICghdGhpcy5idXMpIHJldHVybjtcbiAgICBpZiAoc2lkZSA9PT0gJ2xlZnQnKSB7XG4gICAgICB0aGlzLmJ1cy5pbmRpY2F0b3JMZWZ0ID0gIXRoaXMuYnVzLmluZGljYXRvckxlZnQ7XG4gICAgICBpZiAodGhpcy5idXMuaW5kaWNhdG9yTGVmdCkgdGhpcy5idXMuaW5kaWNhdG9yUmlnaHQgPSBmYWxzZTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5idXMuaW5kaWNhdG9yUmlnaHQgPSAhdGhpcy5idXMuaW5kaWNhdG9yUmlnaHQ7XG4gICAgICBpZiAodGhpcy5idXMuaW5kaWNhdG9yUmlnaHQpIHRoaXMuYnVzLmluZGljYXRvckxlZnQgPSBmYWxzZTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHRvZ2dsZUhhbmRicmFrZSgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuYnVzKSByZXR1cm47XG4gICAgdGhpcy5idXMuaGFuZGJyYWtlID0gIXRoaXMuYnVzLmhhbmRicmFrZTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlCcmFrZUhpc3MoKTtcbiAgfVxuXG4gIHByaXZhdGUgY3ljbGVDYW1lcmEoKTogdm9pZCB7XG4gICAgY29uc3QgaWR4ID0gQ0FNRVJBX09SREVSLmluZGV4T2YodGhpcy5jYW1lcmFNb2RlKTtcbiAgICB0aGlzLmNhbWVyYU1vZGUgPSBDQU1FUkFfT1JERVJbKGlkeCArIDEpICUgQ0FNRVJBX09SREVSLmxlbmd0aF07XG4gICAgdGhpcy51aS5zaG93VG9hc3QodCh0aGlzLnNhdmUuc2V0dGluZ3MubGFuZywgYGNhbV8ke3RoaXMuY2FtZXJhTW9kZX1gIGFzIGFueSksIDEuOCwgZmFsc2UpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWNvdmVyQnVzKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5idXMgfHwgIXRoaXMud29ybGQpIHJldHVybjtcbiAgICB0aGlzLmJ1cy5yZXNldFRvUm91dGUodGhpcy53b3JsZCk7XG4gICAgdGhpcy5idXMuZGFtYWdlID0gTWF0aC5taW4oOTUsIHRoaXMuYnVzLmRhbWFnZSArIDgpO1xuICB9XG5cbiAgcHJpdmF0ZSBjb21wbGV0ZVJvdXRlKHNhdEJvbnVzID0gMCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICB0aGlzLnBhdXNlZCA9IHRydWU7XG4gICAgdGhpcy5hdWRpby51cGRhdGVFbmdpbmUoNzUwLCAwLCAwLCBmYWxzZSwgMSwgJ2NsZWFyJywgZmFsc2UsIGZhbHNlKTtcbiAgICB0aGlzLnVpLnNob3dSZXN1bHQodHJ1ZSwgJ21pc3Npb25Db21wbGV0ZScsIHRoaXMuYnVzLnRyaXBGYXJlRWFybmVkLCB0aGlzLmJ1cy5zYXRpc2ZhY3Rpb24sIHNhdEJvbnVzKTtcbiAgICB0aGlzLnN5bmNXaW5kb3dIYW5kbGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZmFpbFRyaXAocmVhc29uS2V5OiAnb3V0T2ZGdWVsTXNnJyB8ICdidXNXcmVja2VkTXNnJyk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICB0aGlzLnBhdXNlZCA9IHRydWU7XG4gICAgdGhpcy5hdWRpby51cGRhdGVFbmdpbmUoNzUwLCAwLCAwLCBmYWxzZSwgMSwgJ2NsZWFyJywgZmFsc2UsIGZhbHNlKTtcbiAgICB0aGlzLnVpLnNob3dSZXN1bHQoZmFsc2UsIHJlYXNvbktleSwgdGhpcy5idXMudHJpcEZhcmVFYXJuZWQsIHRoaXMuYnVzLnNhdGlzZmFjdGlvbiwgMCk7XG4gICAgdGhpcy5zeW5jV2luZG93SGFuZGxlKCk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRLZXlib2FyZCgpOiB2b2lkIHtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAoZS5jb2RlKSB0aGlzLmtleXMuYWRkKGUuY29kZSk7XG4gICAgICBpZiAoZS5rZXkpIHRoaXMua2V5cy5hZGQoZS5rZXkudG9Mb3dlckNhc2UoKSk7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgICAgaWYgKGUuY29kZSA9PT0gJ0VzY2FwZScgfHwgZS5rZXkgPT09ICdFc2NhcGUnKSB0aGlzLnRvZ2dsZVBhdXNlKCk7XG4gICAgICBpZiAodGhpcy5wYXVzZWQpIHJldHVybjtcbiAgICAgIGlmIChlLmNvZGUgPT09ICdLZXlDJyB8fCBlLmtleS50b0xvd2VyQ2FzZSgpID09PSAnYycpIHRoaXMuY3ljbGVDYW1lcmEoKTtcbiAgICAgIGlmIChlLmNvZGUgPT09ICdLZXlPJyB8fCBlLmtleS50b0xvd2VyQ2FzZSgpID09PSAnbycpIHRoaXMudG9nZ2xlRG9vcigpO1xuICAgICAgaWYgKGUuY29kZSA9PT0gJ0tleUwnIHx8IGUua2V5LnRvTG93ZXJDYXNlKCkgPT09ICdsJykgdGhpcy50b2dnbGVMaWdodHMoKTtcbiAgICAgIGlmIChlLmNvZGUgPT09ICdLZXlWJyB8fCBlLmtleS50b0xvd2VyQ2FzZSgpID09PSAndicpIHRoaXMudG9nZ2xlV2lwZXJzKCk7XG4gICAgICBpZiAoZS5jb2RlID09PSAnS2V5SCcgfHwgZS5rZXkudG9Mb3dlckNhc2UoKSA9PT0gJ2gnKSB7XG4gICAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgICAgY29uc3QgcGl0Y2ggPSB0aGlzLmJ1cz8uc3BlYy5lbmdpbmVQaXRjaCA/PyAxLjA7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUhvcm4oMC44OCArIHBpdGNoICogMC4xNCk7XG4gICAgICB9XG4gICAgICBpZiAoZS5jb2RlID09PSAnU3BhY2UnIHx8IGUua2V5ID09PSAnICcpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLnRvZ2dsZUhhbmRicmFrZSgpO1xuICAgICAgfVxuICAgICAgaWYgKGUuY29kZSA9PT0gJ0tleVonIHx8IGUua2V5LnRvTG93ZXJDYXNlKCkgPT09ICd6JykgdGhpcy50b2dnbGVJbmRpY2F0b3IoJ2xlZnQnKTtcbiAgICAgIGlmIChlLmNvZGUgPT09ICdLZXlYJyB8fCBlLmtleS50b0xvd2VyQ2FzZSgpID09PSAneCcpIHRoaXMudG9nZ2xlSW5kaWNhdG9yKCdyaWdodCcpO1xuICAgICAgaWYgKGUuY29kZSA9PT0gJ0tleUUnIHx8IGUua2V5LnRvTG93ZXJDYXNlKCkgPT09ICdlJykge1xuICAgICAgICB0aGlzLmhhbmRsZU1hbnVhbFNoaWZ0KCd1cCcpO1xuICAgICAgfVxuICAgICAgaWYgKGUuY29kZSA9PT0gJ0tleVEnIHx8IGUua2V5LnRvTG93ZXJDYXNlKCkgPT09ICdxJykge1xuICAgICAgICB0aGlzLmhhbmRsZU1hbnVhbFNoaWZ0KCdkb3duJyk7XG4gICAgICB9XG4gICAgICBpZiAoKGUuY29kZSA9PT0gJ0tleUYnIHx8IGUua2V5LnRvTG93ZXJDYXNlKCkgPT09ICdmJykgJiYgdGhpcy5sYXN0VGVsZW1ldHJ5LmF0UGV0cm9sUHVtcCkgdGhpcy5yZWZ1ZWxCdXMoKTtcbiAgICAgIGlmIChlLmNvZGUgPT09ICdLZXlSJyB8fCBlLmtleS50b0xvd2VyQ2FzZSgpID09PSAncicpIHRoaXMucmVjb3ZlckJ1cygpO1xuICAgIH0pO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXl1cCcsIChlKSA9PiB7XG4gICAgICBpZiAoZS5jb2RlKSB0aGlzLmtleXMuZGVsZXRlKGUuY29kZSk7XG4gICAgICBpZiAoZS5rZXkpIHRoaXMua2V5cy5kZWxldGUoZS5rZXkudG9Mb3dlckNhc2UoKSk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHNhbXBsZUlucHV0cygpOiBCdXNJbnB1dFN0YXRlIHtcbiAgICBsZXQgdGhyb3R0bGUgPSB0aGlzLnRvdWNoSW5wdXQudGhyb3R0bGU7XG4gICAgbGV0IGJyYWtlID0gdGhpcy50b3VjaElucHV0LmJyYWtlO1xuICAgIGxldCBzdGVlciA9IHRoaXMudG91Y2hJbnB1dC5zdGVlcjtcbiAgICBsZXQgY2x1dGNoID0gdGhpcy50b3VjaElucHV0LmNsdXRjaDtcblxuICAgIGlmICh0aGlzLmtleXMuaGFzKCdLZXlXJykgfHwgdGhpcy5rZXlzLmhhcygndycpIHx8IHRoaXMua2V5cy5oYXMoJ0Fycm93VXAnKSB8fCB0aGlzLmtleXMuaGFzKCdhcnJvd3VwJykpIHRocm90dGxlID0gMTtcbiAgICBpZiAodGhpcy5rZXlzLmhhcygnS2V5UycpIHx8IHRoaXMua2V5cy5oYXMoJ3MnKSB8fCB0aGlzLmtleXMuaGFzKCdBcnJvd0Rvd24nKSB8fCB0aGlzLmtleXMuaGFzKCdhcnJvd2Rvd24nKSkgYnJha2UgPSAxO1xuICAgIGlmICh0aGlzLmtleXMuaGFzKCdLZXlBJykgfHwgdGhpcy5rZXlzLmhhcygnYScpIHx8IHRoaXMua2V5cy5oYXMoJ0Fycm93TGVmdCcpIHx8IHRoaXMua2V5cy5oYXMoJ2Fycm93bGVmdCcpKSBzdGVlciA9IDE7XG4gICAgaWYgKHRoaXMua2V5cy5oYXMoJ0tleUQnKSB8fCB0aGlzLmtleXMuaGFzKCdkJykgfHwgdGhpcy5rZXlzLmhhcygnQXJyb3dSaWdodCcpIHx8IHRoaXMua2V5cy5oYXMoJ2Fycm93cmlnaHQnKSkgc3RlZXIgPSAtMTtcbiAgICBpZiAodGhpcy5rZXlzLmhhcygnU2hpZnRMZWZ0JykgfHwgdGhpcy5rZXlzLmhhcygnU2hpZnRSaWdodCcpIHx8IHRoaXMua2V5cy5oYXMoJ3NoaWZ0JykpIGNsdXRjaCA9IDE7XG5cbiAgICBjb25zdCBwYWRzID0gbmF2aWdhdG9yLmdldEdhbWVwYWRzID8gbmF2aWdhdG9yLmdldEdhbWVwYWRzKCkgOiBbXTtcbiAgICBmb3IgKGNvbnN0IGdwIG9mIHBhZHMpIHtcbiAgICAgIGlmICghZ3ApIGNvbnRpbnVlO1xuICAgICAgaWYgKE1hdGguYWJzKGdwLmF4ZXNbMF0pID4gMC4xNCkgc3RlZXIgPSAtZ3AuYXhlc1swXTtcbiAgICAgIGlmIChncC5idXR0b25zWzddPy52YWx1ZSA+IDAuMSkgdGhyb3R0bGUgPSBNYXRoLm1heCh0aHJvdHRsZSwgZ3AuYnV0dG9uc1s3XS52YWx1ZSk7XG4gICAgICBpZiAoZ3AuYnV0dG9uc1s2XT8udmFsdWUgPiAwLjEpIGJyYWtlID0gTWF0aC5tYXgoYnJha2UsIGdwLmJ1dHRvbnNbNl0udmFsdWUpO1xuICAgICAgYnJlYWs7XG4gICAgfVxuXG4gICAgcmV0dXJuIHtcbiAgICAgIHRocm90dGxlLFxuICAgICAgYnJha2UsXG4gICAgICBzdGVlcixcbiAgICAgIGNsdXRjaCxcbiAgICAgIGhhbmRicmFrZTogdGhpcy5idXM/LmhhbmRicmFrZSA/PyBmYWxzZSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBzdGVwU2ltdWxhdGlvbihkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLndvcmxkIHx8ICF0aGlzLmJ1cykgcmV0dXJuO1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycgJiYgIXRoaXMucGF1c2VkKSB7XG4gICAgICB0aGlzLnNhdmUuc2V0dGluZ3MudGltZU9mRGF5ID0gKHRoaXMuc2F2ZS5zZXR0aW5ncy50aW1lT2ZEYXkgKyBkdCAqIDAuMDQ1KSAlIDI0O1xuICAgIH1cblxuICAgIGNvbnN0IGlucHV0ID1cbiAgICAgIHRoaXMuc2NyZWVuID09PSAncGxheWluZycgJiYgIXRoaXMucGF1c2VkXG4gICAgICAgID8gdGhpcy5zYW1wbGVJbnB1dHMoKVxuICAgICAgICA6IHsgdGhyb3R0bGU6IDAsIGJyYWtlOiAwLCBzdGVlcjogMCwgY2x1dGNoOiAwLCBoYW5kYnJha2U6IHRydWUgfTtcblxuICAgIHRoaXMucmFwaWVyV29ybGQudGltZXN0ZXAgPSBkdDtcbiAgICB0aGlzLnJhcGllcldvcmxkLnN0ZXAoKTtcblxuICAgIGNvbnN0IGxhbmcgPSB0aGlzLnNhdmUuc2V0dGluZ3MubGFuZztcbiAgICBjb25zdCB0ZWwgPSB0aGlzLmJ1cy5zdGVwKFxuICAgICAgZHQsXG4gICAgICBpbnB1dCxcbiAgICAgIHRoaXMud29ybGQsXG4gICAgICB0aGlzLnNhdmUuc2V0dGluZ3MudHJhbnNtaXNzaW9uLFxuICAgICAgdGhpcy5zYXZlLnNldHRpbmdzLndlYXRoZXIsXG4gICAgICB0aGlzLnNhdmUuc2V0dGluZ3MudGltZU9mRGF5LFxuICAgICAgdGhpcy5zYXZlLnNldHRpbmdzLnN0ZWVyaW5nU2Vuc2l0aXZpdHksXG4gICAgICB7XG4gICAgICAgIG9uR2VhclNoaWZ0OiAoKSA9PiB0aGlzLmF1ZGlvLnBsYXlHZWFyKCksXG4gICAgICAgIG9uQnJha2VIaXNzOiAoKSA9PiB0aGlzLmF1ZGlvLnBsYXlCcmFrZUhpc3MoKSxcbiAgICAgICAgb25DcmFzaDogKGludGVuc2l0eSkgPT4ge1xuICAgICAgICAgIHRoaXMuYXVkaW8ucGxheUNyYXNoKGludGVuc2l0eSk7XG4gICAgICAgICAgdGhpcy51aS5zaG93VG9hc3QodChsYW5nLCAnZGFuZ2Vyb3VzRHJpdmluZycpLCAyLjgsIHRydWUpO1xuICAgICAgICAgIHRoaXMuYXVkaW8ucGxheVZvaWNlKCd2b19kYW5nZXInKTtcbiAgICAgICAgfSxcbiAgICAgICAgb25EYW5nZXJDb21wbGFpbnQ6ICgpID0+IHtcbiAgICAgICAgICB0aGlzLnVpLnNob3dUb2FzdCh0KGxhbmcsICdkYW5nZXJBbm5vdW5jZW1lbnQnKSwgMy4yLCB0cnVlKTtcbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXlWb2ljZSgndm9fZGFuZ2VyJyk7XG4gICAgICAgIH0sXG4gICAgICB9XG4gICAgKTtcbiAgICB0aGlzLmxhc3RUZWxlbWV0cnkgPSB0ZWw7XG5cbiAgICBjb25zdCBidXNQb3MgPSB0aGlzLmJ1cy5nZXRQb3NpdGlvbigpO1xuXG4gICAgLy8gU3RlcCB0d28td2F5IG9uY29taW5nIEFJIHRyYWZmaWMgc3lzdGVtXG4gICAgbGV0IG9uY29taW5nQnJpZGdlV2FybiA9IGZhbHNlO1xuICAgIGlmICh0aGlzLnRyYWZmaWMpIHtcbiAgICAgIGNvbnN0IHRyUmVzID0gdGhpcy50cmFmZmljLnN0ZXAoXG4gICAgICAgIGR0LFxuICAgICAgICBidXNQb3MsXG4gICAgICAgIHRoaXMuYnVzLmxhc3RSb3V0ZVMsXG4gICAgICAgIHRoaXMuYnVzLmxhc3RMYXRlcmFsT2Zmc2V0LFxuICAgICAgICB0ZWwuc3BlZWRLbWgsXG4gICAgICAgIHRoaXMuc2F2ZS5zZXR0aW5ncy50aW1lT2ZEYXksXG4gICAgICAgIHRoaXMuc2F2ZS5zZXR0aW5ncy53ZWF0aGVyLFxuICAgICAgICB7XG4gICAgICAgICAgb25UcmFmZmljSG9ybjogKHBpdGNoKSA9PiB7XG4gICAgICAgICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiAhdGhpcy5wYXVzZWQpIHtcbiAgICAgICAgICAgICAgdGhpcy5hdWRpby5wbGF5SG9ybihwaXRjaCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSxcbiAgICAgICAgICBvbkNvbGxpc2lvbjogKHB1c2hEaXIsIGltcGFjdFNwZWVkS21oKSA9PiB7XG4gICAgICAgICAgICB0aGlzLmJ1cy5hcHBseVRyYWZmaWNJbXBhY3QocHVzaERpciwgaW1wYWN0U3BlZWRLbWgpO1xuICAgICAgICAgICAgdGhpcy5hdWRpby5wbGF5Q3Jhc2goTWF0aC5taW4oMSwgaW1wYWN0U3BlZWRLbWggLyA0MCkpO1xuICAgICAgICAgICAgdGhpcy51aS5zaG93VG9hc3QodChsYW5nLCAndHJhZmZpY0NvbGxpc2lvbk1zZycpLCAzLjAsIHRydWUpO1xuICAgICAgICAgICAgdGhpcy5hdWRpby5wbGF5Vm9pY2UoJ3ZvX2RhbmdlcicpO1xuICAgICAgICAgIH0sXG4gICAgICAgIH1cbiAgICAgICk7XG4gICAgICBvbmNvbWluZ0JyaWRnZVdhcm4gPSB0clJlcy5vbmNvbWluZ09uU2luZ2xlTGFuZUJyaWRnZTtcbiAgICB9XG5cbiAgICB0aGlzLndvcmxkLnVwZGF0ZShkdCwgYnVzUG9zLCB0aGlzLnNhdmUuc2V0dGluZ3Mud2VhdGhlcik7XG4gICAgdGhpcy53b3JsZC5hcHBseUVudmlyb25tZW50KFxuICAgICAgdGhpcy5zYXZlLnNldHRpbmdzLnRpbWVPZkRheSxcbiAgICAgIHRoaXMuc2F2ZS5zZXR0aW5ncy53ZWF0aGVyLFxuICAgICAgdGhpcy5zYXZlLnNldHRpbmdzLmdyYXBoaWNzLFxuICAgICAgYnVzUG9zXG4gICAgKTtcblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmICF0aGlzLnBhdXNlZCkge1xuICAgICAgY29uc3Qgc3BlYyA9IHRoaXMuYnVzLnNwZWM7XG4gICAgICBjb25zdCBuZWFyUml2ZXIgPSB0aGlzLndvcmxkLmJyaWRnZU1pZFBvaW50ID8gYnVzUG9zLmRpc3RhbmNlVG8odGhpcy53b3JsZC5icmlkZ2VNaWRQb2ludCkgPCA3NSA6IGZhbHNlO1xuICAgICAgdGhpcy5hdWRpby51cGRhdGVFbmdpbmUoXG4gICAgICAgIHRlbC5ycG0sXG4gICAgICAgIHRlbC50aHJvdHRsZSxcbiAgICAgICAgdGVsLnNwZWVkS21oLFxuICAgICAgICBzcGVjLmlzRWxlY3RyaWMsXG4gICAgICAgIHNwZWMuZW5naW5lUGl0Y2gsXG4gICAgICAgIHRoaXMuc2F2ZS5zZXR0aW5ncy53ZWF0aGVyLFxuICAgICAgICBuZWFyUml2ZXIsXG4gICAgICAgIHRydWVcbiAgICAgICk7XG5cbiAgICAgIHRoaXMub3ZlcmhlYXRXYXJuQ29vbGRvd24gPSBNYXRoLm1heCgwLCB0aGlzLm92ZXJoZWF0V2FybkNvb2xkb3duIC0gZHQpO1xuICAgICAgaWYgKHRoaXMub3ZlcmhlYXRXYXJuQ29vbGRvd24gPD0gMCkge1xuICAgICAgICBpZiAodGVsLmVuZ2luZVRlbXAgPiAxMTApIHtcbiAgICAgICAgICB0aGlzLnVpLnNob3dUb2FzdCh0KGxhbmcsICdvdmVyaGVhdEVuZ2luZScpLCAzLjAsIHRydWUpO1xuICAgICAgICAgIHRoaXMub3ZlcmhlYXRXYXJuQ29vbGRvd24gPSA2O1xuICAgICAgICB9IGVsc2UgaWYgKHRlbC5icmFrZVRlbXAgPiAxMDgpIHtcbiAgICAgICAgICB0aGlzLnVpLnNob3dUb2FzdCh0KGxhbmcsICdvdmVyaGVhdEJyYWtlJyksIDMuMCwgdHJ1ZSk7XG4gICAgICAgICAgdGhpcy5vdmVyaGVhdFdhcm5Db29sZG93biA9IDY7XG4gICAgICAgIH0gZWxzZSBpZiAodGVsLmF0QnVzU3RvcCAmJiAhdGVsLmRvb3JPcGVuKSB7XG4gICAgICAgICAgdGhpcy51aS5zaG93VG9hc3QodChsYW5nLCAnc3RvcFpvbmVQcm9tcHQnKSwgMi41LCBmYWxzZSk7XG4gICAgICAgICAgdGhpcy5vdmVyaGVhdFdhcm5Db29sZG93biA9IDQ7XG4gICAgICAgIH0gZWxzZSBpZiAodGVsLmF0UGV0cm9sUHVtcCkge1xuICAgICAgICAgIHRoaXMudWkuc2hvd1RvYXN0KHQobGFuZywgJ2Z1ZWxab25lUHJvbXB0JyksIDIuNSwgZmFsc2UpO1xuICAgICAgICAgIHRoaXMub3ZlcmhlYXRXYXJuQ29vbGRvd24gPSA0O1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIFNpbmdsZS1sYW5lIGJyaWRnZSB5aWVsZCB3YXJuaW5nXG4gICAgICB0aGlzLmJyaWRnZVdhcm5Db29sZG93biA9IE1hdGgubWF4KDAsIHRoaXMuYnJpZGdlV2FybkNvb2xkb3duIC0gZHQpO1xuICAgICAgZm9yIChjb25zdCBieiBvZiB0aGlzLndvcmxkLmJyaWRnZXMpIHtcbiAgICAgICAgaWYgKGJ6LmlzU2luZ2xlTGFuZSAmJiAhYnoud2FybmVkICYmIHRoaXMuYnVzLmxhc3RSb3V0ZVMgPiBiei5zdGFydFMgLSA2MCAmJiB0aGlzLmJ1cy5sYXN0Um91dGVTIDwgYnouc3RhcnRTKSB7XG4gICAgICAgICAgYnoud2FybmVkID0gdHJ1ZTtcbiAgICAgICAgICB0aGlzLnVpLnNob3dUb2FzdCh0KGxhbmcsICd5aWVsZEJyaWRnZU1zZycpLCAzLjUsIHRydWUpO1xuICAgICAgICAgIHRoaXMuYnJpZGdlV2FybkNvb2xkb3duID0gODtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgaWYgKG9uY29taW5nQnJpZGdlV2FybiAmJiB0aGlzLmJyaWRnZVdhcm5Db29sZG93biA8PSAwKSB7XG4gICAgICAgIHRoaXMudWkuc2hvd1RvYXN0KHQobGFuZywgJ3lpZWxkQnJpZGdlTXNnJyksIDMuMCwgdHJ1ZSk7XG4gICAgICAgIHRoaXMuYnJpZGdlV2FybkNvb2xkb3duID0gODtcbiAgICAgIH1cblxuICAgICAgLy8gSGVhZGxpZ2h0cyByZXF1aXJlZCB3YXJuaW5nIGR1cmluZyBuaWdodCBvciBkZW5zZSBmb2dcbiAgICAgIHRoaXMuaGVhZGxpZ2h0V2FybkNvb2xkb3duID0gTWF0aC5tYXgoMCwgdGhpcy5oZWFkbGlnaHRXYXJuQ29vbGRvd24gLSBkdCk7XG4gICAgICBpZiAodGVsLmhlYWRsaWdodHNOZWVkZWQgJiYgdGVsLnNwZWVkS21oID4gNiAmJiB0aGlzLmhlYWRsaWdodFdhcm5Db29sZG93biA8PSAwKSB7XG4gICAgICAgIHRoaXMudWkuc2hvd1RvYXN0KHQobGFuZywgJ2hlYWRsaWdodHNQcm9tcHQnKSwgMy40LCB0cnVlKTtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5Vm9pY2UoJ3ZvX2hlYWRsaWdodHMnKTtcbiAgICAgICAgdGhpcy5oZWFkbGlnaHRXYXJuQ29vbGRvd24gPSAxNDtcbiAgICAgIH1cblxuICAgICAgZm9yIChjb25zdCBzdG9wIG9mIHRoaXMud29ybGQuYnVzU3RvcHMpIHtcbiAgICAgICAgaWYgKCFzdG9wLnNlcnZlZCAmJiBzdG9wLmluZGV4ID4gdGhpcy5uZXh0U3RvcEFubm91bmNlZElkeCAmJiBzdG9wLnBvc2l0aW9uLmRpc3RhbmNlVG8oYnVzUG9zKSA8IDU1KSB7XG4gICAgICAgICAgdGhpcy5uZXh0U3RvcEFubm91bmNlZElkeCA9IHN0b3AuaW5kZXg7XG4gICAgICAgICAgdGhpcy5hdWRpby5wbGF5Vm9pY2UoJ3ZvX25leHRfc3RvcCcpO1xuICAgICAgICAgIGNvbnN0IHNUaXRsZSA9IGxhbmcgPT09ICduZScgPyBzdG9wLm5hbWVOZSA6IHN0b3AubmFtZTtcbiAgICAgICAgICB0aGlzLnVpLnNob3dUb2FzdChgJHtzVGl0bGV9IFx1MjAxNCAke3QobGFuZywgJ25leHRTdG9wQW5ub3VuY2VtZW50Jyl9YCwgMy4yLCBmYWxzZSk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgZm9yIChjb25zdCBscyBvZiB0aGlzLndvcmxkLmxhbmRzbGlkZXMpIHtcbiAgICAgICAgaWYgKCFscy53YXJuZWQgJiYgbHMucG9zaXRpb24uZGlzdGFuY2VUbyhidXNQb3MpIDwgNTApIHtcbiAgICAgICAgICBscy53YXJuZWQgPSB0cnVlO1xuICAgICAgICAgIHRoaXMudWkuc2hvd1RvYXN0KHQobGFuZywgJ2xhbmRzbGlkZUFoZWFkJyksIDMuNSwgdHJ1ZSk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgaWYgKHRoaXMuc2F2ZS5zZWxlY3RlZE1vZGVJZCAhPT0gJ2ZyZWUnKSB7XG4gICAgICAgIGlmICh0ZWwuZnVlbCA8PSAwLjA1ICYmIHRlbC5zcGVlZEttaCA8IDEpIHtcbiAgICAgICAgICB0aGlzLmZhaWxUcmlwKCdvdXRPZkZ1ZWxNc2cnKTtcbiAgICAgICAgfSBlbHNlIGlmICh0ZWwuZGFtYWdlID49IDk5KSB7XG4gICAgICAgICAgdGhpcy5mYWlsVHJpcCgnYnVzV3JlY2tlZE1zZycpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy51aS50aWNrVG9hc3QoZHQpO1xuICAgIHRoaXMuc3luY1dpbmRvd0hhbmRsZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVDYW1lcmEoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHBvcyA9IHRoaXMuYnVzLmdldFBvc2l0aW9uKCk7XG4gICAgY29uc3QgcXVhdCA9IHRoaXMuYnVzLmdldFF1YXRlcm5pb24oKTtcbiAgICBjb25zdCBmb3J3YXJkID0gbmV3IFRIUkVFLlZlY3RvcjMoMCwgMCwgMSkuYXBwbHlRdWF0ZXJuaW9uKHF1YXQpLm5vcm1hbGl6ZSgpO1xuICAgIGNvbnN0IHJpZ2h0ID0gbmV3IFRIUkVFLlZlY3RvcjMoMSwgMCwgMCkuYXBwbHlRdWF0ZXJuaW9uKHF1YXQpLm5vcm1hbGl6ZSgpO1xuICAgIGNvbnN0IHVwID0gbmV3IFRIUkVFLlZlY3RvcjMoMCwgMSwgMCkuYXBwbHlRdWF0ZXJuaW9uKHF1YXQpLm5vcm1hbGl6ZSgpO1xuICAgIGNvbnN0IGNhbVNlbnMgPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAodGhpcy5zYXZlLnNldHRpbmdzLmNhbWVyYVNlbnNpdGl2aXR5IHx8IDEuMCwgMC41LCAyLjApO1xuICAgIGNvbnN0IGZvbGxvd1JhdGUgPSA1LjUgKyBjYW1TZW5zICogMi41O1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICB0aGlzLnRpdGxlT3JiaXRBbmdsZSArPSBkdCAqIDAuMjI7XG4gICAgICBjb25zdCBkaXN0ID0gMTMuNTtcbiAgICAgIHRoaXMuY2FtZXJhLnBvc2l0aW9uLnNldChcbiAgICAgICAgcG9zLnggKyBNYXRoLnNpbih0aGlzLnRpdGxlT3JiaXRBbmdsZSkgKiBkaXN0LFxuICAgICAgICBwb3MueSArIDQuNCxcbiAgICAgICAgcG9zLnogKyBNYXRoLmNvcyh0aGlzLnRpdGxlT3JiaXRBbmdsZSkgKiBkaXN0XG4gICAgICApO1xuICAgICAgdGhpcy5jYW1lcmEubG9va0F0KHBvcy54LCBwb3MueSArIDEuMSwgcG9zLnopO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIEF1dG9tYXRpYyBSZXZlcnNlIENhbWVyYSB3aGVuIGluIFJldmVyc2UgZ2VhciAodW5sZXNzIHVzaW5nIEZyZWUgY2FtZXJhKVxuICAgIGlmICh0aGlzLmxhc3RUZWxlbWV0cnk/LmlzUmV2ZXJzaW5nICYmIHRoaXMuY2FtZXJhTW9kZSAhPT0gJ2ZyZWUnKSB7XG4gICAgICBjb25zdCBleWUgPSBwb3MuY2xvbmUoKS5hZGRTY2FsZWRWZWN0b3IoZm9yd2FyZCwgLTQuNDUgKiB0aGlzLmJ1cy5zcGVjLnNjYWxlWzJdKS5hZGRTY2FsZWRWZWN0b3IodXAsIDEuMzgpO1xuICAgICAgY29uc3QgbG9vayA9IGV5ZS5jbG9uZSgpLmFkZFNjYWxlZFZlY3Rvcihmb3J3YXJkLCAtMTYpLmFkZFNjYWxlZFZlY3Rvcih1cCwgLTMuNCk7XG4gICAgICB0aGlzLmNhbWVyYS5wb3NpdGlvbi5jb3B5KGV5ZSk7XG4gICAgICB0aGlzLmNhbWVyYS51cC5zZXQoMCwgMSwgMCk7XG4gICAgICB0aGlzLmNhbWVyYS5sb29rQXQobG9vayk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgaXNJbnRlcmlvciA9IHRoaXMuY2FtZXJhTW9kZSA9PT0gJ2NvY2twaXQnIHx8IHRoaXMuY2FtZXJhTW9kZSA9PT0gJ2J1bXBlcic7XG4gICAgaWYgKHRoaXMuY2FtZXJhTW9kZSA9PT0gJ3RoaXJkJykge1xuICAgICAgY29uc3Qgc3RlZXJMb29rID0gdGhpcy5sYXN0VGVsZW1ldHJ5ID8gdGhpcy5sYXN0VGVsZW1ldHJ5LnN0ZWVyICogMi4yIDogMDtcbiAgICAgIGNvbnN0IHRhcmdldFBvcyA9IHBvcy5jbG9uZSgpLmFkZFNjYWxlZFZlY3Rvcihmb3J3YXJkLCAtMTIuNikuYWRkKG5ldyBUSFJFRS5WZWN0b3IzKDAsIDUuMCwgMCkpO1xuICAgICAgY29uc3QgdGFyZ2V0TG9vayA9IHBvc1xuICAgICAgICAuY2xvbmUoKVxuICAgICAgICAuYWRkU2NhbGVkVmVjdG9yKGZvcndhcmQsIDEzLjApXG4gICAgICAgIC5hZGRTY2FsZWRWZWN0b3IocmlnaHQsIHN0ZWVyTG9vaylcbiAgICAgICAgLmFkZChuZXcgVEhSRUUuVmVjdG9yMygwLCAxLjQsIDApKTtcbiAgICAgIGlmICh0aGlzLmNhbVBvc1Ntb290aC5kaXN0YW5jZVRvKHBvcykgPCA1LjApIHtcbiAgICAgICAgdGhpcy5jYW1Qb3NTbW9vdGguY29weSh0YXJnZXRQb3MpO1xuICAgICAgICB0aGlzLmNhbUxvb2tTbW9vdGguY29weSh0YXJnZXRMb29rKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuY2FtUG9zU21vb3RoLmxlcnAodGFyZ2V0UG9zLCBNYXRoLm1pbigxLCBkdCAqIGZvbGxvd1JhdGUpKTtcbiAgICAgICAgdGhpcy5jYW1Mb29rU21vb3RoLmxlcnAodGFyZ2V0TG9vaywgTWF0aC5taW4oMSwgZHQgKiAoZm9sbG93UmF0ZSArIDIuMCkpKTtcbiAgICAgIH1cbiAgICAgIHRoaXMuY2FtZXJhLnVwLnNldCgwLCAxLCAwKTtcbiAgICAgIHRoaXMuY2FtZXJhLnBvc2l0aW9uLmNvcHkodGhpcy5jYW1Qb3NTbW9vdGgpO1xuICAgICAgdGhpcy5jYW1lcmEubG9va0F0KHRoaXMuY2FtTG9va1Ntb290aCk7XG4gICAgfSBlbHNlIGlmICh0aGlzLmNhbWVyYU1vZGUgPT09ICdjb2NrcGl0Jykge1xuICAgICAgLy8gUmVhbGlzdGljIGRyaXZlciBleWUtbGV2ZWwgY2FtZXJhIGluIGZyb250IG9mIHNlYXRiYWNrLCBmcmFtaW5nIHN0ZWVyaW5nIHdoZWVsLCBsaXZlIDNEIGdhdWdlcywgc2lkZSBtaXJyb3JzICYgcm9hZCBhaGVhZFxuICAgICAgY29uc3QgdmliID0gdGhpcy5idXMuZW5naW5lVmlicmF0aW9uWTtcbiAgICAgIGNvbnN0IHN4ID0gdGhpcy5idXMuc3BlYy5zY2FsZVswXTtcbiAgICAgIGNvbnN0IHN5ID0gdGhpcy5idXMuc3BlYy5zY2FsZVsxXTtcbiAgICAgIGNvbnN0IHN6ID0gdGhpcy5idXMuc3BlYy5zY2FsZVsyXTtcbiAgICAgIGNvbnN0IGV5ZSA9IHBvc1xuICAgICAgICAuY2xvbmUoKVxuICAgICAgICAuYWRkU2NhbGVkVmVjdG9yKHJpZ2h0LCAtMC42MCAqIHN4KVxuICAgICAgICAuYWRkU2NhbGVkVmVjdG9yKHVwLCAxLjE1ICogc3kgKyB2aWIgKyB0aGlzLmJ1cy5jb2NrcGl0SGVhdmVPZmZzZXQpXG4gICAgICAgIC5hZGRTY2FsZWRWZWN0b3IoZm9yd2FyZCwgMi43MiAqIHN6KTtcbiAgICAgIGNvbnN0IHN0ZWVyWWF3T2Zmc2V0ID0gdGhpcy5sYXN0VGVsZW1ldHJ5ID8gdGhpcy5sYXN0VGVsZW1ldHJ5LnN0ZWVyICogMS44NSA6IDA7XG4gICAgICBjb25zdCBsb29rID0gZXllXG4gICAgICAgIC5jbG9uZSgpXG4gICAgICAgIC5hZGRTY2FsZWRWZWN0b3IoZm9yd2FyZCwgMjYpXG4gICAgICAgIC5hZGRTY2FsZWRWZWN0b3IodXAsIC0yLjU1ICsgdGhpcy5idXMuY29ja3BpdFBpdGNoT2Zmc2V0ICogMjQpXG4gICAgICAgIC5hZGRTY2FsZWRWZWN0b3IocmlnaHQsIHN0ZWVyWWF3T2Zmc2V0KTtcbiAgICAgIC8vIFN1YnRsZSBoZWFkIHJvbGwgaW50byBtb3VudGFpbiB0dXJuc1xuICAgICAgY29uc3QgY2FtVXAgPSB1cC5jbG9uZSgpLmFkZFNjYWxlZFZlY3RvcihyaWdodCwgdGhpcy5idXMuY29ja3BpdFJvbGxPZmZzZXQpLm5vcm1hbGl6ZSgpO1xuICAgICAgdGhpcy5jYW1lcmEudXAuY29weShjYW1VcCk7XG4gICAgICB0aGlzLmNhbWVyYS5wb3NpdGlvbi5jb3B5KGV5ZSk7XG4gICAgICB0aGlzLmNhbWVyYS5sb29rQXQobG9vayk7XG4gICAgICB0aGlzLmNhbVBvc1Ntb290aC5jb3B5KGV5ZSk7XG4gICAgICB0aGlzLmNhbUxvb2tTbW9vdGguY29weShsb29rKTtcbiAgICB9IGVsc2UgaWYgKHRoaXMuY2FtZXJhTW9kZSA9PT0gJ2J1bXBlcicpIHtcbiAgICAgIGNvbnN0IGV5ZSA9IHBvcy5jbG9uZSgpLmFkZFNjYWxlZFZlY3Rvcihmb3J3YXJkLCA0LjQ4ICogdGhpcy5idXMuc3BlYy5zY2FsZVsyXSkuYWRkU2NhbGVkVmVjdG9yKHVwLCAwLjMwKTtcbiAgICAgIGNvbnN0IGxvb2sgPSBleWUuY2xvbmUoKS5hZGRTY2FsZWRWZWN0b3IoZm9yd2FyZCwgMzIpLmFkZFNjYWxlZFZlY3Rvcih1cCwgLTEuMik7XG4gICAgICB0aGlzLmNhbWVyYS51cC5zZXQoMCwgMSwgMCk7XG4gICAgICB0aGlzLmNhbWVyYS5wb3NpdGlvbi5jb3B5KGV5ZSk7XG4gICAgICB0aGlzLmNhbWVyYS5sb29rQXQobG9vayk7XG4gICAgICB0aGlzLmNhbVBvc1Ntb290aC5jb3B5KGV5ZSk7XG4gICAgICB0aGlzLmNhbUxvb2tTbW9vdGguY29weShsb29rKTtcbiAgICB9IGVsc2UgaWYgKHRoaXMuY2FtZXJhTW9kZSA9PT0gJ2xlZnQnKSB7XG4gICAgICAvLyBMZWZ0LXNpZGUgY2FtZXJhICgrWCBpbiBidXMgbG9jYWwgc3BhY2UgPSBib2FyZGluZyBkb29yIC8gbGVmdCByb2FkIHNob3VsZGVyIHNpZGUpXG4gICAgICBjb25zdCB0YXJnZXRQb3MgPSBwb3NcbiAgICAgICAgLmNsb25lKClcbiAgICAgICAgLmFkZFNjYWxlZFZlY3RvcihyaWdodCwgNi44KVxuICAgICAgICAuYWRkU2NhbGVkVmVjdG9yKGZvcndhcmQsIC0yLjgpXG4gICAgICAgIC5hZGQobmV3IFRIUkVFLlZlY3RvcjMoMCwgMi41LCAwKSk7XG4gICAgICBjb25zdCB0YXJnZXRMb29rID0gcG9zLmNsb25lKCkuYWRkU2NhbGVkVmVjdG9yKGZvcndhcmQsIDYuNSkuYWRkKG5ldyBUSFJFRS5WZWN0b3IzKDAsIDAuOSwgMCkpO1xuICAgICAgaWYgKHRoaXMuY2FtUG9zU21vb3RoLmRpc3RhbmNlVG8ocG9zKSA8IDUuMCkge1xuICAgICAgICB0aGlzLmNhbVBvc1Ntb290aC5jb3B5KHRhcmdldFBvcyk7XG4gICAgICAgIHRoaXMuY2FtTG9va1Ntb290aC5jb3B5KHRhcmdldExvb2spO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5jYW1Qb3NTbW9vdGgubGVycCh0YXJnZXRQb3MsIE1hdGgubWluKDEsIGR0ICogZm9sbG93UmF0ZSkpO1xuICAgICAgICB0aGlzLmNhbUxvb2tTbW9vdGgubGVycCh0YXJnZXRMb29rLCBNYXRoLm1pbigxLCBkdCAqIChmb2xsb3dSYXRlICsgMS41KSkpO1xuICAgICAgfVxuICAgICAgdGhpcy5jYW1lcmEudXAuc2V0KDAsIDEsIDApO1xuICAgICAgdGhpcy5jYW1lcmEucG9zaXRpb24uY29weSh0aGlzLmNhbVBvc1Ntb290aCk7XG4gICAgICB0aGlzLmNhbWVyYS5sb29rQXQodGhpcy5jYW1Mb29rU21vb3RoKTtcbiAgICB9IGVsc2UgaWYgKHRoaXMuY2FtZXJhTW9kZSA9PT0gJ3JpZ2h0Jykge1xuICAgICAgLy8gUmlnaHQtc2lkZSBjYW1lcmEgKC1YIGluIGJ1cyBsb2NhbCBzcGFjZSA9IGRyaXZlciAvIGNsaWZmICYgb25jb21pbmcgbGFuZSBzaWRlKVxuICAgICAgY29uc3QgdGFyZ2V0UG9zID0gcG9zXG4gICAgICAgIC5jbG9uZSgpXG4gICAgICAgIC5hZGRTY2FsZWRWZWN0b3IocmlnaHQsIC02LjgpXG4gICAgICAgIC5hZGRTY2FsZWRWZWN0b3IoZm9yd2FyZCwgLTIuOClcbiAgICAgICAgLmFkZChuZXcgVEhSRUUuVmVjdG9yMygwLCAyLjUsIDApKTtcbiAgICAgIGNvbnN0IHRhcmdldExvb2sgPSBwb3MuY2xvbmUoKS5hZGRTY2FsZWRWZWN0b3IoZm9yd2FyZCwgNi41KS5hZGQobmV3IFRIUkVFLlZlY3RvcjMoMCwgMC45LCAwKSk7XG4gICAgICBpZiAodGhpcy5jYW1Qb3NTbW9vdGguZGlzdGFuY2VUbyhwb3MpIDwgNS4wKSB7XG4gICAgICAgIHRoaXMuY2FtUG9zU21vb3RoLmNvcHkodGFyZ2V0UG9zKTtcbiAgICAgICAgdGhpcy5jYW1Mb29rU21vb3RoLmNvcHkodGFyZ2V0TG9vayk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLmNhbVBvc1Ntb290aC5sZXJwKHRhcmdldFBvcywgTWF0aC5taW4oMSwgZHQgKiBmb2xsb3dSYXRlKSk7XG4gICAgICAgIHRoaXMuY2FtTG9va1Ntb290aC5sZXJwKHRhcmdldExvb2ssIE1hdGgubWluKDEsIGR0ICogKGZvbGxvd1JhdGUgKyAxLjUpKSk7XG4gICAgICB9XG4gICAgICB0aGlzLmNhbWVyYS51cC5zZXQoMCwgMSwgMCk7XG4gICAgICB0aGlzLmNhbWVyYS5wb3NpdGlvbi5jb3B5KHRoaXMuY2FtUG9zU21vb3RoKTtcbiAgICAgIHRoaXMuY2FtZXJhLmxvb2tBdCh0aGlzLmNhbUxvb2tTbW9vdGgpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5jYW1lcmFNb2RlID09PSAnZnJlZScpIHtcbiAgICAgIC8vIEZyZWUgb3JiaXQgY2FtZXJhIGFyb3VuZCBidXMgKGRyYWcgdG8gbG9vayBhcm91bmQpXG4gICAgICBjb25zdCBkaXN0ID0gMTQuMjtcbiAgICAgIGNvbnN0IGhvcml6ID0gTWF0aC5jb3ModGhpcy5mcmVlQ2FtUGl0Y2gpICogZGlzdDtcbiAgICAgIGNvbnN0IHRhcmdldFBvcyA9IHBvc1xuICAgICAgICAuY2xvbmUoKVxuICAgICAgICAuYWRkKG5ldyBUSFJFRS5WZWN0b3IzKE1hdGguc2luKHRoaXMuZnJlZUNhbVlhdykgKiBob3JpeiwgTWF0aC5zaW4odGhpcy5mcmVlQ2FtUGl0Y2gpICogZGlzdCArIDEuNSwgTWF0aC5jb3ModGhpcy5mcmVlQ2FtWWF3KSAqIGhvcml6KSk7XG4gICAgICBpZiAoIWlzSW50ZXJpb3IgJiYgdGhpcy5jYW1Qb3NTbW9vdGguZGlzdGFuY2VUbyhwb3MpIDwgNS4wKSB7XG4gICAgICAgIHRoaXMuY2FtUG9zU21vb3RoLmNvcHkodGFyZ2V0UG9zKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuY2FtUG9zU21vb3RoLmxlcnAodGFyZ2V0UG9zLCBNYXRoLm1pbigxLCBkdCAqIChmb2xsb3dSYXRlICsgMS4wKSkpO1xuICAgICAgfVxuICAgICAgdGhpcy5jYW1lcmEudXAuc2V0KDAsIDEsIDApO1xuICAgICAgdGhpcy5jYW1lcmEucG9zaXRpb24uY29weSh0aGlzLmNhbVBvc1Ntb290aCk7XG4gICAgICB0aGlzLmNhbWVyYS5sb29rQXQocG9zLngsIHBvcy55ICsgMS4yLCBwb3Mueik7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBsb29wKG5vd01zOiBudW1iZXIpOiB2b2lkIHtcbiAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKHQpID0+IHRoaXMubG9vcCh0KSk7XG5cbiAgICBjb25zdCBlZmZlY3RpdmVGcHMgPSB0aGlzLnNhdmUuc2V0dGluZ3MuYmF0dGVyeVNhdmVyID8gMzAgOiB0aGlzLnNhdmUuc2V0dGluZ3MuZnBzQ2FwO1xuICAgIGNvbnN0IG1pbkZyYW1lTXMgPSBlZmZlY3RpdmVGcHMgPT09IDMwID8gMzEgOiAwO1xuICAgIGlmIChtaW5GcmFtZU1zID4gMCAmJiBub3dNcyAtIHRoaXMubGFzdFJlbmRlck1zIDwgbWluRnJhbWVNcykgcmV0dXJuO1xuICAgIHRoaXMubGFzdFJlbmRlck1zID0gbm93TXM7XG5cbiAgICB0aGlzLnRpbWVyLnVwZGF0ZShub3dNcyk7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbigwLjA1LCB0aGlzLnRpbWVyLmdldERlbHRhKCkpO1xuXG4gICAgdGhpcy5hY2N1bXVsYXRvciArPSBkdDtcbiAgICBjb25zdCBmaXhlZFN0ZXAgPSAxIC8gNjA7XG4gICAgd2hpbGUgKHRoaXMuYWNjdW11bGF0b3IgPj0gZml4ZWRTdGVwKSB7XG4gICAgICB0aGlzLnN0ZXBTaW11bGF0aW9uKGZpeGVkU3RlcCk7XG4gICAgICB0aGlzLmFjY3VtdWxhdG9yIC09IGZpeGVkU3RlcDtcbiAgICB9XG5cbiAgICB0aGlzLnVwZGF0ZUNhbWVyYShkdCk7XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycgJiYgdGhpcy5sYXN0VGVsZW1ldHJ5KSB7XG4gICAgICB0aGlzLnVpLnVwZGF0ZUhVRCh0aGlzLmxhc3RUZWxlbWV0cnksIHRoaXMuY2FtZXJhTW9kZSwgdGhpcy5hdWRpby5pc011dGVkKCkpO1xuICAgIH1cblxuICAgIHRoaXMucmVuZGVyZXIucmVuZGVyKHRoaXMuc2NlbmUsIHRoaXMuY2FtZXJhKTtcbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlUmVzaXplKCk6IHZvaWQge1xuICAgIGNvbnN0IHcgPSB3aW5kb3cuaW5uZXJXaWR0aDtcbiAgICBjb25zdCBoID0gTWF0aC5tYXgoMSwgd2luZG93LmlubmVySGVpZ2h0KTtcbiAgICB0aGlzLmNhbWVyYS5hc3BlY3QgPSB3IC8gaDtcbiAgICB0aGlzLmNhbWVyYS51cGRhdGVQcm9qZWN0aW9uTWF0cml4KCk7XG4gICAgdGhpcy5yZW5kZXJlci5zZXRTaXplKHcsIGgsIGZhbHNlKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVnaXN0ZXJXaW5kb3dIYW5kbGUoKTogdm9pZCB7XG4gICAgd2luZG93LmdhbWUgPSB7XG4gICAgICBzdGF0ZToge1xuICAgICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgICBzY29yZTogTWF0aC5yb3VuZCh0aGlzLnNhdmUubW9uZXkpLFxuICAgICAgICBsaXZlczogMyxcbiAgICAgICAgcGxheWVyOiB7XG4gICAgICAgICAgeDogMCxcbiAgICAgICAgICB5OiAwLFxuICAgICAgICAgIHo6IDAsXG4gICAgICAgICAgc3BlZWRLbWg6IDAsXG4gICAgICAgICAgZ2VhcjogMSxcbiAgICAgICAgICBycG06IDc1MCxcbiAgICAgICAgICBmdWVsOiAxMDAsXG4gICAgICAgICAgZGFtYWdlOiAwLFxuICAgICAgICAgIHBhc3NlbmdlcnM6IDgsXG4gICAgICAgICAgc2F0aXNmYWN0aW9uOiA5MixcbiAgICAgICAgICByb3V0ZVByb2dyZXNzOiAwLFxuICAgICAgICAgIHN1cmZhY2U6ICdhc3BoYWx0JyxcbiAgICAgICAgICBjYW1lcmE6IHRoaXMuY2FtZXJhTW9kZSxcbiAgICAgICAgICB0cmFmZmljQ291bnQ6IHRoaXMudHJhZmZpYz8uYWN0aXZlQ291bnQgPz8gMCxcbiAgICAgICAgfSxcbiAgICAgICAgcm91dGVJZDogdGhpcy5zYXZlLnNlbGVjdGVkUm91dGVJZCxcbiAgICAgICAgYnVzSWQ6IHRoaXMuc2F2ZS5zZWxlY3RlZEJ1c0lkLFxuICAgICAgICBtb2RlSWQ6IHRoaXMuc2F2ZS5zZWxlY3RlZE1vZGVJZCxcbiAgICAgICAgbW9uZXk6IHRoaXMuc2F2ZS5tb25leSxcbiAgICAgICAgbGFuZzogdGhpcy5zYXZlLnNldHRpbmdzLmxhbmcsXG4gICAgICB9LFxuICAgICAgc2ltOiAoc2Vjb25kczogbnVtYmVyKSA9PiB7XG4gICAgICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5yb3VuZChzZWNvbmRzICogNjApKTtcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgICAgdGhpcy5zdGVwU2ltdWxhdGlvbigxIC8gNjApO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMudXBkYXRlQ2FtZXJhKDEgLyA2MCk7XG4gICAgICB9LFxuICAgICAgcGF1c2U6ICgpID0+IHtcbiAgICAgICAgdGhpcy5wYXVzZWQgPSB0cnVlO1xuICAgICAgfSxcbiAgICAgIHJlc3VtZTogKCkgPT4ge1xuICAgICAgICB0aGlzLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgfSxcbiAgICAgIHN0YXJ0RHJpdmU6ICgpID0+IHRoaXMuc3RhcnREcml2ZSgpLFxuICAgICAgc2V0Q2FtZXJhOiAobW9kZTogQ2FtZXJhTW9kZSkgPT4ge1xuICAgICAgICB0aGlzLmNhbWVyYU1vZGUgPSBtb2RlO1xuICAgICAgICB0aGlzLnVwZGF0ZUNhbWVyYSgxIC8gNjApO1xuICAgICAgICB0aGlzLnN5bmNXaW5kb3dIYW5kbGUoKTtcbiAgICAgIH0sXG4gICAgICB0ZWxlcG9ydFRvU3RvcDogKHN0b3BJbmRleCA9IDApID0+IHtcbiAgICAgICAgY29uc3Qgc3RvcCA9IHRoaXMud29ybGQuYnVzU3RvcHNbTWF0aC5taW4oc3RvcEluZGV4LCB0aGlzLndvcmxkLmJ1c1N0b3BzLmxlbmd0aCAtIDEpXTtcbiAgICAgICAgaWYgKHN0b3ApIHRoaXMuYnVzLnJlc2V0VG9Sb3V0ZSh0aGlzLndvcmxkLCBzdG9wLnMpO1xuICAgICAgfSxcbiAgICAgIGNvbXBsZXRlUm91dGU6ICgpID0+IHRoaXMuY29tcGxldGVSb3V0ZSgpLFxuICAgIH07XG4gICAgdGhpcy5zeW5jV2luZG93SGFuZGxlKCk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNXaW5kb3dIYW5kbGUoKTogdm9pZCB7XG4gICAgaWYgKCF3aW5kb3cuZ2FtZSB8fCAhdGhpcy5idXMgfHwgIXRoaXMubGFzdFRlbGVtZXRyeSkgcmV0dXJuO1xuICAgIGNvbnN0IHBvcyA9IHRoaXMuYnVzLmdldFBvc2l0aW9uKCk7XG4gICAgd2luZG93LmdhbWUuc3RhdGUgPSB7XG4gICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgc2NvcmU6IE1hdGgucm91bmQodGhpcy5zYXZlLm1vbmV5KSxcbiAgICAgIGxpdmVzOiBNYXRoLm1heCgwLCBNYXRoLmNlaWwoKDEwMCAtIHRoaXMubGFzdFRlbGVtZXRyeS5kYW1hZ2UpIC8gMzQpKSxcbiAgICAgIHBsYXllcjoge1xuICAgICAgICB4OiBNYXRoLnJvdW5kKHBvcy54ICogMTAwKSAvIDEwMCxcbiAgICAgICAgeTogTWF0aC5yb3VuZChwb3MueSAqIDEwMCkgLyAxMDAsXG4gICAgICAgIHo6IE1hdGgucm91bmQocG9zLnogKiAxMDApIC8gMTAwLFxuICAgICAgICBzcGVlZEttaDogTWF0aC5yb3VuZCh0aGlzLmxhc3RUZWxlbWV0cnkuc3BlZWRLbWggKiAxMCkgLyAxMCxcbiAgICAgICAgZ2VhcjogdGhpcy5sYXN0VGVsZW1ldHJ5LmdlYXIsXG4gICAgICAgIHJwbTogTWF0aC5yb3VuZCh0aGlzLmxhc3RUZWxlbWV0cnkucnBtKSxcbiAgICAgICAgZnVlbDogTWF0aC5yb3VuZCh0aGlzLmxhc3RUZWxlbWV0cnkuZnVlbCksXG4gICAgICAgIGRhbWFnZTogTWF0aC5yb3VuZCh0aGlzLmxhc3RUZWxlbWV0cnkuZGFtYWdlKSxcbiAgICAgICAgcGFzc2VuZ2VyczogdGhpcy5sYXN0VGVsZW1ldHJ5LnBhc3NlbmdlcnMsXG4gICAgICAgIHNhdGlzZmFjdGlvbjogTWF0aC5yb3VuZCh0aGlzLmxhc3RUZWxlbWV0cnkuc2F0aXNmYWN0aW9uKSxcbiAgICAgICAgcm91dGVQcm9ncmVzczogTWF0aC5yb3VuZCh0aGlzLmxhc3RUZWxlbWV0cnkucm91dGVQcm9ncmVzcyAqIDEwMDApIC8gMTAwMCxcbiAgICAgICAgc3VyZmFjZTogdGhpcy5sYXN0VGVsZW1ldHJ5LnN1cmZhY2UsXG4gICAgICAgIGNhbWVyYTogdGhpcy5jYW1lcmFNb2RlLFxuICAgICAgICB0cmFmZmljQ291bnQ6IHRoaXMudHJhZmZpYz8uYWN0aXZlQ291bnQgPz8gMCxcbiAgICAgIH0sXG4gICAgICByb3V0ZUlkOiB0aGlzLnNhdmUuc2VsZWN0ZWRSb3V0ZUlkLFxuICAgICAgYnVzSWQ6IHRoaXMuc2F2ZS5zZWxlY3RlZEJ1c0lkLFxuICAgICAgbW9kZUlkOiB0aGlzLnNhdmUuc2VsZWN0ZWRNb2RlSWQsXG4gICAgICBtb25leTogTWF0aC5yb3VuZCh0aGlzLnNhdmUubW9uZXkpLFxuICAgICAgbGFuZzogdGhpcy5zYXZlLnNldHRpbmdzLmxhbmcsXG4gICAgfTtcbiAgfVxufVxuXG5jb25zdCBnYW1lID0gbmV3IEhpbWFsYXlhbkJ1c0dhbWUoKTtcbmdhbWUuYm9vdCgpLmNhdGNoKChlcnIpID0+IHtcbiAgY29uc29sZS5lcnJvcignSGltYWxheWFuIEJ1cyBEcml2ZXIgYm9vdCBmYWlsZWQ6JywgZXJyKTtcbn0pO1xuIiwgIi8vIFNoaW0gZXh0cmFjdGVkIGZyb20gc2hpcHBlZCBidW5kbGUgKHBpbGxvd2ZvcnQgd2ViLWtpdCBwbGF0Zm9ybSlcbnZhciBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDJlMztcbnZhciB0aW1lZE91dFN0b3JhZ2VzID0gLyogQF9fUFVSRV9fICovIG5ldyBXZWFrU2V0KCk7XG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCkge1xuICByZXR1cm4gZ2xvYmFsVGhpcy5waWxsb3dmb3J0O1xufVxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsIGZuKSB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoXCJIb3N0IHN0b3JhZ2UgdGltZWQgb3V0XCIpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICBcIlt3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uXCJcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKFwiSG9zdCBzdG9yYWdlIHRpbWVkIG91dFwiKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuICAgIFByb21pc2UucmVzb2x2ZSgpLnRoZW4oZm4pLnRoZW4oXG4gICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgIH1cbiAgICAgIH0sXG4gICAgICAoZXJyKSA9PiB7XG4gICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgKTtcbiAgfSk7XG59XG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKSB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdm9pZCAwKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdyk7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHZvaWQgMCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdm9pZCAwKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gIH1cbn1cbmFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZShrZXksIGRlZmF1bHRWYWx1ZSkge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKFxuICAgICAgICBzdG9yYWdlLFxuICAgICAgICAoKSA9PiBzdG9yYWdlLmdldChrZXksIGRlZmF1bHRWYWx1ZSlcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHZvaWQgMCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5hc3luYyBmdW5jdGlvbiBzYXZlU3RhdGUoa2V5LCB2YWx1ZSkge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKSB7XG4gIGlmIChkYXRhID09PSB2b2lkIDAgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09IFwib2JqZWN0XCIgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhKSkge1xuICAgICAgaWYgKHYgIT09IHZvaWQgMCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucykge1xuICBpZiAoZGF0YSA9PT0gdm9pZCAwIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gXCJvYmplY3RcIiAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSkuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdm9pZCAwKS5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKVxuICAgICk7XG4gIH1cbn1cbmZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoY2FsbGJhY2ssIG9wdGlvbnMgPSB7fSkge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHZvaWQgMDtcbiAgICAgIH1cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcihcIlt3ZWIta2l0XSBhdXRvLXNhdmU6XCIsIGVycm9yKTtcbiAgICB9XG4gIH07XG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7IHNpZ25hbDogYWJvcnQuc2lnbmFsIH07XG4gIGNvbnN0IGRvYyA9IGdsb2JhbFRoaXMuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IGdsb2JhbFRoaXMud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgXCJ2aXNpYmlsaXR5Y2hhbmdlXCIsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSBcImhpZGRlblwiKSB2b2lkIHJ1bihcInZpc2liaWxpdHljaGFuZ2VcIik7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHNcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKFwicGFnZWhpZGVcIiwgKCkgPT4gdm9pZCBydW4oXCJwYWdlaGlkZVwiKSwgbGlzdGVuZXJPcHRzKTtcbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMWU0O1xuICBsZXQgdGltZXIgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxZTMsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKFwiaW50ZXJ2YWxcIiksIGNsYW1wZWRNcyk7XG4gIH1cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG5leHBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSwgcmVnaXN0ZXJBdXRvU2F2ZSB9O1xuIiwgImV4cG9ydCB0eXBlIExhbmdDb2RlID0gJ2VuJyB8ICduZSc7XG5leHBvcnQgdHlwZSBHcmFwaGljc1ByZXNldCA9ICdsb3cnIHwgJ21lZGl1bScgfCAnaGlnaCcgfCAndWx0cmEnO1xuZXhwb3J0IHR5cGUgV2VhdGhlclR5cGUgPSAnY2xlYXInIHwgJ2Nsb3VkeScgfCAnZm9nJyB8ICdsaWdodF9yYWluJyB8ICdoZWF2eV9yYWluJyB8ICdzbm93JztcbmV4cG9ydCB0eXBlIFRyYW5zbWlzc2lvbk1vZGUgPSAnYXV0bycgfCAnbWFudWFsJztcbmV4cG9ydCB0eXBlIFN0ZWVyaW5nQ29udHJvbFR5cGUgPSAnYnV0dG9ucycgfCAnd2hlZWwnO1xuZXhwb3J0IHR5cGUgQ2FtZXJhTW9kZSA9ICd0aGlyZCcgfCAnY29ja3BpdCcgfCAnYnVtcGVyJyB8ICdsZWZ0JyB8ICdyaWdodCcgfCAnZnJlZSc7XG5leHBvcnQgdHlwZSBUcmFmZmljRGVuc2l0eSA9ICdvZmYnIHwgJ2xvdycgfCAnbWVkaXVtJyB8ICdoaWdoJztcbmV4cG9ydCB0eXBlIEJyaWRnZVR5cGUgPSAnc3VzcGVuc2lvbicgfCAnc3RlZWwnIHwgJ2NvbmNyZXRlJyB8ICdzaW5nbGVfbGFuZSc7XG5leHBvcnQgdHlwZSBHYW1lTW9kZUlkID0gJ2NhcmVlcicgfCAnZnJlZScgfCAncGFzc2VuZ2VyJyB8ICdvZmZyb2FkJyB8ICduaWdodCcgfCAnZGFuZ2Vyb3VzJztcbmV4cG9ydCB0eXBlIFN1cmZhY2VUeXBlID0gJ2FzcGhhbHQnIHwgJ2dyYXZlbCcgfCAnbXVkJyB8ICdicm9rZW4nIHwgJ3Nub3cnIHwgJ2JyaWRnZScgfCAnd2F0ZXInO1xuXG5leHBvcnQgaW50ZXJmYWNlIEJ1c1NwZWMge1xuICBpZDogc3RyaW5nO1xuICBicmFuZDogc3RyaW5nO1xuICBuYW1lRW46IHN0cmluZztcbiAgbmFtZU5lOiBzdHJpbmc7XG4gIGRlc2NFbjogc3RyaW5nO1xuICBkZXNjTmU6IHN0cmluZztcbiAgcHJpY2U6IG51bWJlcjtcbiAgY2FwYWNpdHk6IG51bWJlcjtcbiAgbWFzc0tnOiBudW1iZXI7XG4gIG1heFRvcnF1ZTogbnVtYmVyO1xuICBtYXhTcGVlZEttaDogbnVtYmVyO1xuICBvZmZyb2FkR3JpcDogbnVtYmVyO1xuICBmdWVsQ2FwYWNpdHk6IG51bWJlcjtcbiAgaXNFbGVjdHJpYzogYm9vbGVhbjtcbiAgcm9vZlN0eWxlOiAncmFjaycgfCAnYWMnO1xuICBlbmdpbmVQaXRjaDogbnVtYmVyOyAvLyAwLjc1Li4xLjM1IGRpc3RpbmN0IGRpZXNlbC9FViBjaGFyYWN0ZXJcbiAgZGVmYXVsdENvbG9yOiBzdHJpbmc7XG4gIHRyaW1Db2xvcjogc3RyaW5nO1xuICBzY2FsZTogW251bWJlciwgbnVtYmVyLCBudW1iZXJdO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJvdXRlU3BlYyB7XG4gIGlkOiBzdHJpbmc7XG4gIG5hbWVFbjogc3RyaW5nO1xuICBuYW1lTmU6IHN0cmluZztcbiAgZGVzY0VuOiBzdHJpbmc7XG4gIGRlc2NOZTogc3RyaW5nO1xuICBkaXN0YW5jZU06IG51bWJlcjtcbiAgZGlmZmljdWx0eTogMSB8IDIgfCAzIHwgNCB8IDU7XG4gIHVubG9ja0Nvc3Q6IG51bWJlcjtcbiAgYmFzZVJld2FyZDogbnVtYmVyO1xuICBzdG9wczogbnVtYmVyO1xuICBzdXJmYWNlTWl4OiBTdXJmYWNlVHlwZVtdO1xuICBlbGV2YXRpb25HYWluOiBudW1iZXI7XG4gIGhhaXJwaW5zOiBudW1iZXI7XG4gIGhhc0xhbmRzbGlkZXM6IGJvb2xlYW47XG4gIGhhc1JpdmVyQ3Jvc3Npbmc6IGJvb2xlYW47XG4gIGlzU25vd3k/OiBib29sZWFuO1xuICBzZWVkOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZVNldHRpbmdzIHtcbiAgbGFuZzogTGFuZ0NvZGU7XG4gIGdyYXBoaWNzOiBHcmFwaGljc1ByZXNldDtcbiAgZnBzQ2FwOiAzMCB8IDYwO1xuICBiYXR0ZXJ5U2F2ZXI6IGJvb2xlYW47XG4gIHRyYW5zbWlzc2lvbjogVHJhbnNtaXNzaW9uTW9kZTtcbiAgc3RlZXJpbmdUeXBlOiBTdGVlcmluZ0NvbnRyb2xUeXBlO1xuICBzdGVlcmluZ1NlbnNpdGl2aXR5OiBudW1iZXI7IC8vIDAuNS4uMi4wXG4gIGNhbWVyYVNlbnNpdGl2aXR5OiBudW1iZXI7IC8vIDAuNS4uMi4wXG4gIGNhbWVyYUZvdjogbnVtYmVyOyAvLyA1MC4uODVcbiAgdHJhZmZpY0RlbnNpdHk6IFRyYWZmaWNEZW5zaXR5O1xuICB3ZWF0aGVyOiBXZWF0aGVyVHlwZTtcbiAgdGltZU9mRGF5OiBudW1iZXI7IC8vIDAuLjI0IGhvdXJzXG4gIGJnbVZvbHVtZTogbnVtYmVyO1xuICBzZnhWb2x1bWU6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBCdXNVcGdyYWRlU3RhdGUge1xuICBlbmdpbmVMZXZlbDogbnVtYmVyOyAvLyAxLi40XG4gIHN1c3BlbnNpb25MZXZlbDogbnVtYmVyOyAvLyAxLi40XG4gIHBhaW50Q29sb3I6IHN0cmluZztcbiAgdHJpbUNvbG9yOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2F2ZURhdGEge1xuICBzY2hlbWFWZXJzaW9uOiBudW1iZXI7XG4gIG1vbmV5OiBudW1iZXI7XG4gIHRvdGFsVHJpcHM6IG51bWJlcjtcbiAgdG90YWxFYXJuaW5nczogbnVtYmVyO1xuICBsYXN0RGFpbHlDbGFpbURheTogc3RyaW5nOyAvLyBZWVlZLU1NLUREXG4gIGRhaWx5U3RyZWFrOiBudW1iZXI7XG4gIG93bmVkQnVzZXM6IHN0cmluZ1tdO1xuICBzZWxlY3RlZEJ1c0lkOiBzdHJpbmc7XG4gIHVubG9ja2VkUm91dGVzOiBzdHJpbmdbXTtcbiAgc2VsZWN0ZWRSb3V0ZUlkOiBzdHJpbmc7XG4gIHNlbGVjdGVkTW9kZUlkOiBHYW1lTW9kZUlkO1xuICB1cGdyYWRlczogUmVjb3JkPHN0cmluZywgQnVzVXBncmFkZVN0YXRlPjtcbiAgc2V0dGluZ3M6IEdhbWVTZXR0aW5ncztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBCdXNUZWxlbWV0cnkge1xuICBzcGVlZEttaDogbnVtYmVyO1xuICBzcGVlZExpbWl0S21oOiBudW1iZXI7XG4gIHJwbTogbnVtYmVyO1xuICBnZWFyOiBudW1iZXI7IC8vIC0xID0gUiwgMCA9IE4sIDEuLjZcbiAgdGhyb3R0bGU6IG51bWJlcjtcbiAgYnJha2U6IG51bWJlcjtcbiAgY2x1dGNoOiBudW1iZXI7XG4gIHN0ZWVyOiBudW1iZXI7XG4gIGhhbmRicmFrZTogYm9vbGVhbjtcbiAgZG9vck9wZW46IGJvb2xlYW47XG4gIGhlYWRsaWdodHM6IGJvb2xlYW47XG4gIGhlYWRsaWdodHNOZWVkZWQ6IGJvb2xlYW47XG4gIHdpcGVyc09uOiBib29sZWFuO1xuICBpc1JldmVyc2luZzogYm9vbGVhbjtcbiAgaW5kaWNhdG9yTGVmdDogYm9vbGVhbjtcbiAgaW5kaWNhdG9yUmlnaHQ6IGJvb2xlYW47XG4gIGZ1ZWw6IG51bWJlcjsgLy8gMC4uMTAwICVcbiAgZW5naW5lVGVtcDogbnVtYmVyOyAvLyA3MC4uMTMwIENcbiAgYnJha2VUZW1wOiBudW1iZXI7IC8vIDQwLi4xNDAgQ1xuICBkYW1hZ2U6IG51bWJlcjsgLy8gMC4uMTAwICVcbiAgc3VyZmFjZTogU3VyZmFjZVR5cGU7XG4gIGdyYWRlRGVnOiBudW1iZXI7XG4gIG9uU2luZ2xlTGFuZUJyaWRnZTogYm9vbGVhbjtcbiAgcm9sbGVkT3ZlcjogYm9vbGVhbjtcbiAgcGFzc2VuZ2VyczogbnVtYmVyO1xuICBtYXhQYXNzZW5nZXJzOiBudW1iZXI7XG4gIHNhdGlzZmFjdGlvbjogbnVtYmVyOyAvLyAwLi4xMDBcbiAgcm91dGVQcm9ncmVzczogbnVtYmVyOyAvLyAwLi4xXG4gIGRpc3RhbmNlVHJhdmVsZWRNOiBudW1iZXI7XG4gIHRvdGFsRGlzdGFuY2VNOiBudW1iZXI7XG4gIG5leHRTdG9wRGlzdE06IG51bWJlcjtcbiAgYXRCdXNTdG9wOiBib29sZWFuO1xuICBhdFBldHJvbFB1bXA6IGJvb2xlYW47XG4gIHN0b3BzQ29tcGxldGVkOiBudW1iZXI7XG4gIHRvdGFsU3RvcHM6IG51bWJlcjtcbiAgdHJpcEZhcmVFYXJuZWQ6IG51bWJlcjtcbn1cblxuZXhwb3J0IGNvbnN0IEJVU19GTEVFVDogQnVzU3BlY1tdID0gW1xuICB7XG4gICAgaWQ6ICdsb2NhbF9idXMnLFxuICAgIGJyYW5kOiAnSGltYWxheWEgTW90b3JzJyxcbiAgICBuYW1lRW46ICdMb2NhbCBQYXNzZW5nZXIgQnVzJyxcbiAgICBuYW1lTmU6ICdcdTA5MzJcdTA5NEJcdTA5MTVcdTA5MzIgXHUwOTJGXHUwOTNFXHUwOTI0XHUwOTREXHUwOTMwXHUwOTQxIFx1MDkyQ1x1MDkzOCcsXG4gICAgZGVzY0VuOiAnUnVnZ2VkIGV2ZXJ5ZGF5IE5lcGFsaSBoaWdod2F5IHdvcmtob3JzZSB3aXRoIHJvb2Z0b3AgbHVnZ2FnZSBjYXJyaWVyLicsXG4gICAgZGVzY05lOiAnXHUwOTI4XHUwOTQ3XHUwOTJBXHUwOTNFXHUwOTMyXHUwOTE1XHUwOTRCIFx1MDkyQVx1MDkzOVx1MDkzRVx1MDkyMVx1MDk0MCBcdTA5MzBcdTA5M0VcdTA5MUNcdTA5MkVcdTA5M0VcdTA5MzBcdTA5NERcdTA5MTdcdTA5MTVcdTA5M0UgXHUwOTMyXHUwOTNFXHUwOTE3XHUwOTNGIFx1MDkyQ1x1MDkzMlx1MDkzRlx1MDkyRlx1MDk0QiBcdTA5MjZcdTA5NDhcdTA5MjhcdTA5M0ZcdTA5MTUgXHUwOTJGXHUwOTNFXHUwOTI0XHUwOTREXHUwOTMwXHUwOTQxIFx1MDkyQ1x1MDkzOFx1MDk2NCcsXG4gICAgcHJpY2U6IDAsXG4gICAgY2FwYWNpdHk6IDI4LFxuICAgIG1hc3NLZzogOTIwMCxcbiAgICBtYXhUb3JxdWU6IDY0MCxcbiAgICBtYXhTcGVlZEttaDogODIsXG4gICAgb2Zmcm9hZEdyaXA6IDEuMDIsXG4gICAgZnVlbENhcGFjaXR5OiAxODAsXG4gICAgaXNFbGVjdHJpYzogZmFsc2UsXG4gICAgcm9vZlN0eWxlOiAncmFjaycsXG4gICAgZW5naW5lUGl0Y2g6IDEuMCxcbiAgICBkZWZhdWx0Q29sb3I6ICcjYzkyYTI0JyxcbiAgICB0cmltQ29sb3I6ICcjZjBiODIyJyxcbiAgICBzY2FsZTogWzEsIDEsIDFdLFxuICB9LFxuICB7XG4gICAgaWQ6ICdtaW5pX2J1cycsXG4gICAgYnJhbmQ6ICdHdXJraGEgVHJhbnNpdCcsXG4gICAgbmFtZUVuOiAnSGlsbCBNaW5pIEJ1cycsXG4gICAgbmFtZU5lOiAnXHUwOTJBXHUwOTM5XHUwOTNFXHUwOTIxXHUwOTQwIFx1MDkyRVx1MDkzRlx1MDkyOFx1MDk0MCBcdTA5MkNcdTA5MzgnLFxuICAgIGRlc2NFbjogJ0NvbXBhY3QgYWdpbGUgd2hlZWxiYXNlIGJ1aWx0IGZvciByYXpvci1uYXJyb3cgaGFpcnBpbiBtb3VudGFpbiB0dXJucy4nLFxuICAgIGRlc2NOZTogJ1x1MDkzOFx1MDkzRVx1MDkwMVx1MDkxOFx1MDk0MVx1MDkzMFx1MDkzRSBcdTA5MkFcdTA5MzlcdTA5M0VcdTA5MjFcdTA5NDAgXHUwOTE4XHUwOTQxXHUwOTJFXHUwOTREXHUwOTI0XHUwOTQwXHUwOTE1XHUwOTNFIFx1MDkzMlx1MDkzRVx1MDkxN1x1MDkzRiBcdTA5MUJcdTA5MzBcdTA5M0ZcdTA5MjRcdTA5NEIgXHUwOTJFXHUwOTNGXHUwOTI4XHUwOTQwIFx1MDkyQ1x1MDkzOFx1MDk2NCcsXG4gICAgcHJpY2U6IDQ1MDAsXG4gICAgY2FwYWNpdHk6IDE4LFxuICAgIG1hc3NLZzogNjQwMCxcbiAgICBtYXhUb3JxdWU6IDU2MCxcbiAgICBtYXhTcGVlZEttaDogODgsXG4gICAgb2Zmcm9hZEdyaXA6IDEuMTYsXG4gICAgZnVlbENhcGFjaXR5OiAxMzAsXG4gICAgaXNFbGVjdHJpYzogZmFsc2UsXG4gICAgcm9vZlN0eWxlOiAncmFjaycsXG4gICAgZW5naW5lUGl0Y2g6IDEuMjIsXG4gICAgZGVmYXVsdENvbG9yOiAnIzFkNmZhNScsXG4gICAgdHJpbUNvbG9yOiAnI2Y1ZDA0MicsXG4gICAgc2NhbGU6IFswLjg4LCAwLjkyLCAwLjc4XSxcbiAgfSxcbiAge1xuICAgIGlkOiAnd29ya2hvcnNlX2J1cycsXG4gICAgYnJhbmQ6ICdTYWdhcm1hdGhhIEhlYXZ5JyxcbiAgICBuYW1lRW46ICdTYWdhcm1hdGhhIDE1MTIgSGlnaHdheSBCdXMnLFxuICAgIG5hbWVOZTogJ1x1MDkzOFx1MDkxN1x1MDkzMFx1MDkyRVx1MDkzRVx1MDkyNVx1MDkzRSBcdTA5NjdcdTA5NkJcdTA5NjdcdTA5NjggXHUwOTM5XHUwOTNFXHUwOTA3XHUwOTM1XHUwOTQ3IFx1MDkyQ1x1MDkzOCcsXG4gICAgZGVzY0VuOiAnQ2xhc3NpYyBOZXBhbGkgaGVhdnktY2hhc3NpcyBtb3VudGFpbiBidXMgYnVpbHQgZm9yIHN0ZWVwIHVwaGlsbCBsb2Fkcy4nLFxuICAgIGRlc2NOZTogJ1x1MDkwOVx1MDkxNVx1MDkzRVx1MDkzMlx1MDk0QiBcdTA5MkFcdTA5MzlcdTA5M0VcdTA5MjFcdTA5NDAgXHUwOTJDXHUwOTNFXHUwOTFGXHUwOTRCIFx1MDkzMCBcdTA5MkRcdTA5M0VcdTA5MzBcdTA5NDAgXHUwOTJGXHUwOTNFXHUwOTI0XHUwOTREXHUwOTMwXHUwOTQxXHUwOTE1XHUwOTNFIFx1MDkzMlx1MDkzRVx1MDkxN1x1MDkzRiBcdTA5MTVcdTA5NERcdTA5MzJcdTA5M0VcdTA5MzhcdTA5M0ZcdTA5MTUgXHUwOTI4XHUwOTQ3XHUwOTJBXHUwOTNFXHUwOTMyXHUwOTQwIFx1MDkzOVx1MDkzRVx1MDkwN1x1MDkzNVx1MDk0NyBcdTA5MkNcdTA5MzhcdTA5NjQnLFxuICAgIHByaWNlOiA3MjAwLFxuICAgIGNhcGFjaXR5OiAzMixcbiAgICBtYXNzS2c6IDEwMjAwLFxuICAgIG1heFRvcnF1ZTogNzYwLFxuICAgIG1heFNwZWVkS21oOiA4NixcbiAgICBvZmZyb2FkR3JpcDogMS4xMixcbiAgICBmdWVsQ2FwYWNpdHk6IDIxMCxcbiAgICBpc0VsZWN0cmljOiBmYWxzZSxcbiAgICByb29mU3R5bGU6ICdyYWNrJyxcbiAgICBlbmdpbmVQaXRjaDogMC44OCxcbiAgICBkZWZhdWx0Q29sb3I6ICcjZDk3NzA2JyxcbiAgICB0cmltQ29sb3I6ICcjZmVmM2M3JyxcbiAgICBzY2FsZTogWzEuMDEsIDEuMDIsIDEuMDNdLFxuICB9LFxuICB7XG4gICAgaWQ6ICdsaW5lcl9idXMnLFxuICAgIGJyYW5kOiAnTHVtYmluaSBNb3RvcnMnLFxuICAgIG5hbWVFbjogJ0x1bWJpbmkgTW91bnRhaW4gTGluZXInLFxuICAgIG5hbWVOZTogJ1x1MDkzMlx1MDk0MVx1MDkyRVx1MDk0RFx1MDkyQ1x1MDkzRlx1MDkyOFx1MDk0MCBcdTA5MkVcdTA5M0VcdTA5MDlcdTA5MjhcdTA5NERcdTA5MUZcdTA5NDdcdTA5MjggXHUwOTMyXHUwOTNFXHUwOTA3XHUwOTI4XHUwOTMwJyxcbiAgICBkZXNjRW46ICdMb25nLXdoZWVsYmFzZSBoZWF2eS1kdXR5IGhpbGwgYnVzIHdpdGggZGVlcC10b25lIGRpZXNlbCB0b3JxdWUuJyxcbiAgICBkZXNjTmU6ICdcdTA5MzJcdTA5M0VcdTA5MkVcdTA5NEIgXHUwOTFBXHUwOTQ3XHUwOTM4XHUwOTNGXHUwOTM4IFx1MDkzMCBcdTA5MzZcdTA5MTVcdTA5NERcdTA5MjRcdTA5M0ZcdTA5MzZcdTA5M0VcdTA5MzJcdTA5NDAgXHUwOTIxXHUwOTNGXHUwOTFDXHUwOTQ3XHUwOTMyIFx1MDkwN1x1MDkyOFx1MDk0RFx1MDkxQ1x1MDkzRlx1MDkyOCBcdTA5MkRcdTA5MEZcdTA5MTVcdTA5NEIgXHUwOTJBXHUwOTM5XHUwOTNFXHUwOTIxXHUwOTQwIFx1MDkzMlx1MDkzRVx1MDkwN1x1MDkyOFx1MDkzMCBcdTA5MkNcdTA5MzhcdTA5NjQnLFxuICAgIHByaWNlOiA4NjAwLFxuICAgIGNhcGFjaXR5OiAzNCxcbiAgICBtYXNzS2c6IDEwODAwLFxuICAgIG1heFRvcnF1ZTogODEwLFxuICAgIG1heFNwZWVkS21oOiA5MCxcbiAgICBvZmZyb2FkR3JpcDogMS4wOCxcbiAgICBmdWVsQ2FwYWNpdHk6IDIzMCxcbiAgICBpc0VsZWN0cmljOiBmYWxzZSxcbiAgICByb29mU3R5bGU6ICdyYWNrJyxcbiAgICBlbmdpbmVQaXRjaDogMC44MixcbiAgICBkZWZhdWx0Q29sb3I6ICcjMGY3NjZlJyxcbiAgICB0cmltQ29sb3I6ICcjZmJiZjI0JyxcbiAgICBzY2FsZTogWzEuMDIsIDEuMDQsIDEuMDddLFxuICB9LFxuICB7XG4gICAgaWQ6ICdkZWx1eGVfdG91cmlzdCcsXG4gICAgYnJhbmQ6ICdBbm5hcHVybmEgQ29hY2gnLFxuICAgIG5hbWVFbjogJ0RlbHV4ZSBUb3VyaXN0IEJ1cycsXG4gICAgbmFtZU5lOiAnXHUwOTIxXHUwOTNGXHUwOTMyXHUwOTE1XHUwOTREXHUwOTM4IFx1MDkxRlx1MDk0MVx1MDkzMFx1MDkzRlx1MDkzOFx1MDk0RFx1MDkxRiBcdTA5MkNcdTA5MzgnLFxuICAgIGRlc2NFbjogJ0hpZ2gtY29tZm9ydCBLYXRobWFuZHVcdTIwMTNQb2toYXJhIEFDIHRvdXJpc3QgY29hY2ggd2l0aCBwbHVzaCBzdXNwZW5zaW9uLicsXG4gICAgZGVzY05lOiAnXHUwOTE1XHUwOTNFXHUwOTIwXHUwOTJFXHUwOTNFXHUwOTIxXHUwOTRDXHUwOTAyXHUyMDEzXHUwOTJBXHUwOTRCXHUwOTE2XHUwOTMwXHUwOTNFIFx1MDkyRlx1MDkzRVx1MDkyNFx1MDk0RFx1MDkzMFx1MDkzRVx1MDkxNVx1MDkzRSBcdTA5MzJcdTA5M0VcdTA5MTdcdTA5M0YgXHUwOTA2XHUwOTMwXHUwOTNFXHUwOTJFXHUwOTI2XHUwOTNFXHUwOTJGXHUwOTQwIFx1MDkwRlx1MDkzOFx1MDk0MCBcdTA5MjFcdTA5M0ZcdTA5MzJcdTA5MTVcdTA5NERcdTA5MzggXHUwOTFGXHUwOTQxXHUwOTMwXHUwOTNGXHUwOTM4XHUwOTREXHUwOTFGIFx1MDkyQ1x1MDkzOFx1MDk2NCcsXG4gICAgcHJpY2U6IDk1MDAsXG4gICAgY2FwYWNpdHk6IDM2LFxuICAgIG1hc3NLZzogMTEyMDAsXG4gICAgbWF4VG9ycXVlOiA4NDAsXG4gICAgbWF4U3BlZWRLbWg6IDk4LFxuICAgIG9mZnJvYWRHcmlwOiAwLjk2LFxuICAgIGZ1ZWxDYXBhY2l0eTogMjQwLFxuICAgIGlzRWxlY3RyaWM6IGZhbHNlLFxuICAgIHJvb2ZTdHlsZTogJ2FjJyxcbiAgICBlbmdpbmVQaXRjaDogMC45NCxcbiAgICBkZWZhdWx0Q29sb3I6ICcjMWM3YzU0JyxcbiAgICB0cmltQ29sb3I6ICcjZjRmMWRlJyxcbiAgICBzY2FsZTogWzEuMDMsIDEuMDUsIDEuMV0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ25pZ2h0X2J1cycsXG4gICAgYnJhbmQ6ICdBbm5hcHVybmEgQ29hY2gnLFxuICAgIG5hbWVFbjogJ0hpbWFsYXlhbiBOaWdodCBFeHByZXNzJyxcbiAgICBuYW1lTmU6ICdcdTA5MzBcdTA5M0VcdTA5MjRcdTA5NERcdTA5MzBcdTA5M0YgXHUwOTBGXHUwOTE1XHUwOTREXHUwOTM4XHUwOTJBXHUwOTREXHUwOTMwXHUwOTQ3XHUwOTM4IFx1MDkyQ1x1MDkzOCcsXG4gICAgZGVzY0VuOiAnTG9uZy1oYXVsIHNsZWVwZXIgY29hY2ggd2l0aCBoaWdoLWJlYW0gbW91bnRhaW4gbGFtcHMgYW5kIGh1Z2UgdGFuay4nLFxuICAgIGRlc2NOZTogJ1x1MDkzMlx1MDkzRVx1MDkyRVx1MDk0QiBcdTA5MjZcdTA5NDJcdTA5MzBcdTA5NDBcdTA5MTVcdTA5NEIgXHUwOTMwXHUwOTNFXHUwOTI0XHUwOTREXHUwOTMwXHUwOTNGIFx1MDkyRlx1MDkzRVx1MDkyNFx1MDk0RFx1MDkzMFx1MDkzRVx1MDkxNVx1MDkzRSBcdTA5MzJcdTA5M0VcdTA5MTdcdTA5M0YgXHUwOTM2XHUwOTE1XHUwOTREXHUwOTI0XHUwOTNGXHUwOTM2XHUwOTNFXHUwOTMyXHUwOTQwIFx1MDkzMFx1MDkzRVx1MDkyNFx1MDk0RFx1MDkzMFx1MDkzRiBcdTA5MkNcdTA5MzhcdTA5NjQnLFxuICAgIHByaWNlOiAxNDAwMCxcbiAgICBjYXBhY2l0eTogMzgsXG4gICAgbWFzc0tnOiAxMTgwMCxcbiAgICBtYXhUb3JxdWU6IDkxMCxcbiAgICBtYXhTcGVlZEttaDogMTAyLFxuICAgIG9mZnJvYWRHcmlwOiAxLjAsXG4gICAgZnVlbENhcGFjaXR5OiAzMDAsXG4gICAgaXNFbGVjdHJpYzogZmFsc2UsXG4gICAgcm9vZlN0eWxlOiAnYWMnLFxuICAgIGVuZ2luZVBpdGNoOiAwLjg2LFxuICAgIGRlZmF1bHRDb2xvcjogJyMxZjJkNWMnLFxuICAgIHRyaW1Db2xvcjogJyNlOWE4MjUnLFxuICAgIHNjYWxlOiBbMS4wNCwgMS4wNiwgMS4xMl0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ2VsZWN0cmljX2J1cycsXG4gICAgYnJhbmQ6ICdTYWdhcm1hdGhhIEVWJyxcbiAgICBuYW1lRW46ICdLYXRobWFuZHUgRWxlY3RyaWMgQnVzJyxcbiAgICBuYW1lTmU6ICdcdTA5MDdcdTA5MzJcdTA5NDdcdTA5MTVcdTA5NERcdTA5MUZcdTA5NERcdTA5MzBcdTA5M0ZcdTA5MTUgXHUwOTJDXHUwOTM4JyxcbiAgICBkZXNjRW46ICdXaGlzcGVyLXF1aWV0IGluc3RhbnQtdG9ycXVlIGVsZWN0cmljIGNsaW1iZXIgd2l0aCByZWdlbmVyYXRpdmUgYnJha2luZy4nLFxuICAgIGRlc2NOZTogJ1x1MDkzNlx1MDkzRVx1MDkyOFx1MDk0RFx1MDkyNCBcdTA5MzAgXHUwOTI0XHUwOTQxXHUwOTMwXHUwOTQxXHUwOTI4XHUwOTREXHUwOTI0XHUwOTQ4IFx1MDkzNlx1MDkxNVx1MDk0RFx1MDkyNFx1MDkzRiBcdTA5MjZcdTA5M0ZcdTA5MjhcdTA5NDcgXHUwOTA2XHUwOTI3XHUwOTQxXHUwOTI4XHUwOTNGXHUwOTE1IFx1MDkwN1x1MDkzMlx1MDk0N1x1MDkxNVx1MDk0RFx1MDkxRlx1MDk0RFx1MDkzMFx1MDkzRlx1MDkxNSBcdTA5MkNcdTA5MzhcdTA5NjQnLFxuICAgIHByaWNlOiAxODUwMCxcbiAgICBjYXBhY2l0eTogMzIsXG4gICAgbWFzc0tnOiA5ODAwLFxuICAgIG1heFRvcnF1ZTogOTgwLFxuICAgIG1heFNwZWVkS21oOiA5MixcbiAgICBvZmZyb2FkR3JpcDogMS4wNSxcbiAgICBmdWVsQ2FwYWNpdHk6IDIyMCxcbiAgICBpc0VsZWN0cmljOiB0cnVlLFxuICAgIHJvb2ZTdHlsZTogJ2FjJyxcbiAgICBlbmdpbmVQaXRjaDogMS4xLFxuICAgIGRlZmF1bHRDb2xvcjogJyMxYTkzNmYnLFxuICAgIHRyaW1Db2xvcjogJyNjNmYxZTcnLFxuICAgIHNjYWxlOiBbMS4wLCAwLjk4LCAwLjk2XSxcbiAgfSxcbiAge1xuICAgIGlkOiAnbHV4dXJ5X2NvYWNoJyxcbiAgICBicmFuZDogJ0V2ZXJlc3QgVG91cmluZycsXG4gICAgbmFtZUVuOiAnRXZlcmVzdCBMdXh1cnkgQ29hY2gnLFxuICAgIG5hbWVOZTogJ1x1MDkwNlx1MDkyN1x1MDk0MVx1MDkyOFx1MDkzRlx1MDkxNSBcdTA5MzJcdTA5MTVcdTA5NERcdTA5MUNcdTA5MzBcdTA5NDAgXHUwOTE1XHUwOTRCXHUwOTFBJyxcbiAgICBkZXNjRW46ICdGbGFnc2hpcCBwYW5vcmFtaWMgbW91bnRhaW4gY29hY2ggd2l0aCBwcmVtaXVtIGFpciBzdXNwZW5zaW9uICYgdG9wIGNvbWZvcnQuJyxcbiAgICBkZXNjTmU6ICdcdTA5MDlcdTA5MjRcdTA5NERcdTA5MTVcdTA5NDNcdTA5MzdcdTA5NERcdTA5MUYgXHUwOTBGXHUwOTJGXHUwOTMwIFx1MDkzOFx1MDkzOFx1MDk0RFx1MDkyQVx1MDk0N1x1MDkyOFx1MDk0RFx1MDkzOFx1MDkyOCBcdTA5MzAgXHUwOTA5XHUwOTFBXHUwOTREXHUwOTFBIFx1MDkyRlx1MDkzRVx1MDkyNFx1MDk0RFx1MDkzMFx1MDk0MSBcdTA5MDZcdTA5MzBcdTA5M0VcdTA5MkUgXHUwOTJEXHUwOTBGXHUwOTE1XHUwOTRCIFx1MDkwNlx1MDkyN1x1MDk0MVx1MDkyOFx1MDkzRlx1MDkxNSBcdTA5MzJcdTA5MTVcdTA5NERcdTA5MUNcdTA5MzBcdTA5NDAgXHUwOTE1XHUwOTRCXHUwOTFBXHUwOTY0JyxcbiAgICBwcmljZTogMjE1MDAsXG4gICAgY2FwYWNpdHk6IDQyLFxuICAgIG1hc3NLZzogMTIyMDAsXG4gICAgbWF4VG9ycXVlOiAxMDQwLFxuICAgIG1heFNwZWVkS21oOiAxMDYsXG4gICAgb2Zmcm9hZEdyaXA6IDEuMDIsXG4gICAgZnVlbENhcGFjaXR5OiAzMjAsXG4gICAgaXNFbGVjdHJpYzogZmFsc2UsXG4gICAgcm9vZlN0eWxlOiAnYWMnLFxuICAgIGVuZ2luZVBpdGNoOiAwLjc4LFxuICAgIGRlZmF1bHRDb2xvcjogJyNlMmU4ZjAnLFxuICAgIHRyaW1Db2xvcjogJyNkOTc3MDYnLFxuICAgIHNjYWxlOiBbMS4wNiwgMS4wOCwgMS4xNV0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ29mZnJvYWRfbW91bnRhaW4nLFxuICAgIGJyYW5kOiAnR3Vya2hhIFRyYW5zaXQnLFxuICAgIG5hbWVFbjogJ011c3RhbmcgNHg0IE1vdW50YWluIEJ1cycsXG4gICAgbmFtZU5lOiAnXHUwOTA1XHUwOTJCLVx1MDkzMFx1MDk0Qlx1MDkyMSBcdTA5MkFcdTA5MzlcdTA5M0VcdTA5MjFcdTA5NDAgXHUwOTJDXHUwOTM4JyxcbiAgICBkZXNjRW46ICdIaWdoLWNsZWFyYW5jZSBoZWF2eS10b3JxdWUgb2ZmLXJvYWQgYmVhc3QgZm9yIG11ZCwgc25vdywgcml2ZXJzICYgTXVzdGFuZyBjbGlmZnMuJyxcbiAgICBkZXNjTmU6ICdcdTA5MzlcdTA5M0ZcdTA5MzJcdTA5NEIsIFx1MDkzOVx1MDkzRlx1MDkwOVx1MDkwMSwgXHUwOTE2XHUwOTRCXHUwOTMyXHUwOTNFIFx1MDkzMCBcdTA5MkVcdTA5NDFcdTA5MzhcdTA5NERcdTA5MjRcdTA5M0VcdTA5MTlcdTA5MTVcdTA5NEIgXHUwOTA1XHUwOTJBXHUwOTREXHUwOTIwXHUwOTREXHUwOTJGXHUwOTNFXHUwOTMwXHUwOTRCIFx1MDkyQ1x1MDkzRVx1MDkxRlx1MDk0Qlx1MDkxNVx1MDkzRSBcdTA5MzJcdTA5M0VcdTA5MTdcdTA5M0YgXHUwOTZBeFx1MDk2QSBcdTA5MkNcdTA5MzhcdTA5NjQnLFxuICAgIHByaWNlOiAyNDAwMCxcbiAgICBjYXBhY2l0eTogMjYsXG4gICAgbWFzc0tnOiAxMDQwMCxcbiAgICBtYXhUb3JxdWU6IDExMjAsXG4gICAgbWF4U3BlZWRLbWg6IDg2LFxuICAgIG9mZnJvYWRHcmlwOiAxLjQ0LFxuICAgIGZ1ZWxDYXBhY2l0eTogMjYwLFxuICAgIGlzRWxlY3RyaWM6IGZhbHNlLFxuICAgIHJvb2ZTdHlsZTogJ3JhY2snLFxuICAgIGVuZ2luZVBpdGNoOiAwLjc2LFxuICAgIGRlZmF1bHRDb2xvcjogJyNiODRhMTgnLFxuICAgIHRyaW1Db2xvcjogJyMyMjI0MjgnLFxuICAgIHNjYWxlOiBbMS4wMiwgMS4xLCAwLjk0XSxcbiAgfSxcbl07XG5cbmV4cG9ydCBjb25zdCBST1VURVM6IFJvdXRlU3BlY1tdID0gW1xuICB7XG4gICAgaWQ6ICdrdG1fcG9raGFyYScsXG4gICAgbmFtZUVuOiAnS2F0aG1hbmR1IFx1MjAxMyBQb2toYXJhJyxcbiAgICBuYW1lTmU6ICdcdTA5MTVcdTA5M0VcdTA5MjBcdTA5MkVcdTA5M0VcdTA5MjFcdTA5NENcdTA5MDIgXHUyMDEzIFx1MDkyQVx1MDk0Qlx1MDkxNlx1MDkzMFx1MDkzRScsXG4gICAgZGVzY0VuOiAnU2NlbmljIFByaXRodmkgbW91bnRhaW4gaGlnaHdheSB3aXRoIHRlcnJhY2VkIHZhbGxleXMsIHJpdmVycyAmIGJ1cyBwYXJrcy4nLFxuICAgIGRlc2NOZTogJ1x1MDkzMFx1MDkyRVx1MDkyM1x1MDk0MFx1MDkyRiBcdTA5MkFcdTA5NDNcdTA5MjVcdTA5NERcdTA5MzVcdTA5NDAgXHUwOTMwXHUwOTNFXHUwOTFDXHUwOTJFXHUwOTNFXHUwOTMwXHUwOTREXHUwOTE3LCBcdTA5MzlcdTA5MzBcdTA5M0ZcdTA5MkZcdTA5M0VcdTA5MzJcdTA5NDAgXHUwOTJBXHUwOTM5XHUwOTNFXHUwOTIxIFx1MDkzMCBcdTA5MjhcdTA5MjZcdTA5NDAgXHUwOTE1XHUwOTNGXHUwOTI4XHUwOTNFXHUwOTMwXHUwOTE1XHUwOTRCIFx1MDkyRlx1MDkzRVx1MDkyNFx1MDk0RFx1MDkzMFx1MDkzRVx1MDk2NCcsXG4gICAgZGlzdGFuY2VNOiAxMjAwLFxuICAgIGRpZmZpY3VsdHk6IDEsXG4gICAgdW5sb2NrQ29zdDogMCxcbiAgICBiYXNlUmV3YXJkOiAyMjAwLFxuICAgIHN0b3BzOiA0LFxuICAgIHN1cmZhY2VNaXg6IFsnYXNwaGFsdCcsICdhc3BoYWx0JywgJ2Jyb2tlbicsICdhc3BoYWx0J10sXG4gICAgZWxldmF0aW9uR2FpbjogNDgsXG4gICAgaGFpcnBpbnM6IDUsXG4gICAgaGFzTGFuZHNsaWRlczogZmFsc2UsXG4gICAgaGFzUml2ZXJDcm9zc2luZzogZmFsc2UsXG4gICAgc2VlZDogMTAxLFxuICB9LFxuICB7XG4gICAgaWQ6ICdtdWdsaW5nX25hcmF5YW5naGF0JyxcbiAgICBuYW1lRW46ICdNdWdsaW5nIFx1MjAxMyBOYXJheWFuZ2hhdCcsXG4gICAgbmFtZU5lOiAnXHUwOTJFXHUwOTQxXHUwOTE3XHUwOTREXHUwOTMyXHUwOTNGXHUwOTI4IFx1MjAxMyBcdTA5MjhcdTA5M0VcdTA5MzBcdTA5M0VcdTA5MkZcdTA5MjNcdTA5MTdcdTA5MjInLFxuICAgIGRlc2NFbjogJ0NsaWZmc2lkZSByaXZlciBnb3JnZSBoaWdod2F5IGZhbW91cyBmb3Igcm9ja2ZhbGxzLCB3YXRlcmZhbGxzICYgdGlnaHQgYmVuZHMuJyxcbiAgICBkZXNjTmU6ICdcdTA5MjRcdTA5NERcdTA5MzBcdTA5M0ZcdTA5MzZcdTA5NDJcdTA5MzJcdTA5NDAgXHUwOTI4XHUwOTI2XHUwOTQwIFx1MDkxNVx1MDkzRlx1MDkyOFx1MDkzRVx1MDkzMFx1MDkxNVx1MDk0QiBcdTA5MzhcdTA5M0VcdTA5MDFcdTA5MThcdTA5NDFcdTA5MzBcdTA5NEIgXHUwOTMwIFx1MDkyQVx1MDkzOVx1MDkzRlx1MDkzMFx1MDk0QiBcdTA5MUNcdTA5NEJcdTA5MTZcdTA5M0ZcdTA5MkVcdTA5MkZcdTA5NDFcdTA5MTVcdTA5NERcdTA5MjQgXHUwOTMwXHUwOTNFXHUwOTFDXHUwOTJFXHUwOTNFXHUwOTMwXHUwOTREXHUwOTE3XHUwOTY0JyxcbiAgICBkaXN0YW5jZU06IDEzNTAsXG4gICAgZGlmZmljdWx0eTogMixcbiAgICB1bmxvY2tDb3N0OiAwLFxuICAgIGJhc2VSZXdhcmQ6IDI5MDAsXG4gICAgc3RvcHM6IDQsXG4gICAgc3VyZmFjZU1peDogWydhc3BoYWx0JywgJ2Jyb2tlbicsICdncmF2ZWwnLCAnYXNwaGFsdCddLFxuICAgIGVsZXZhdGlvbkdhaW46IDYyLFxuICAgIGhhaXJwaW5zOiA3LFxuICAgIGhhc0xhbmRzbGlkZXM6IHRydWUsXG4gICAgaGFzUml2ZXJDcm9zc2luZzogZmFsc2UsXG4gICAgc2VlZDogMjA0LFxuICB9LFxuICB7XG4gICAgaWQ6ICdrdG1fY2hpdHdhbicsXG4gICAgbmFtZUVuOiAnS2F0aG1hbmR1IFx1MjAxMyBDaGl0d2FuJyxcbiAgICBuYW1lTmU6ICdcdTA5MTVcdTA5M0VcdTA5MjBcdTA5MkVcdTA5M0VcdTA5MjFcdTA5NENcdTA5MDIgXHUyMDEzIFx1MDkxQVx1MDkzRlx1MDkyNFx1MDkzNVx1MDkyOCcsXG4gICAgZGVzY0VuOiAnTG9uZyB3aW5kaW5nIGRvd25oaWxsIGRlc2NlbnQgZnJvbSB0aGUgaGlsbHMgdG93YXJkIGx1c2ggcml2ZXIgdmFsbGV5cy4nLFxuICAgIGRlc2NOZTogJ1x1MDkyQVx1MDkzOVx1MDkzRVx1MDkyMVx1MDkyQ1x1MDkzRVx1MDkxRiBcdTA5MTNcdTA5MzBcdTA5M0VcdTA5MzJcdTA5NEIgXHUwOTFEXHUwOTMwXHUwOTREXHUwOTI2XHUwOTQ4IFx1MDkzOVx1MDkzMFx1MDkzRlx1MDkyRlx1MDkzRVx1MDkzMlx1MDk0MCBcdTA5MDlcdTA5MkFcdTA5MjRcdTA5NERcdTA5MkZcdTA5MTVcdTA5M0VcdTA5MjRcdTA5MzBcdTA5NERcdTA5MkJcdTA5MTVcdTA5NEIgXHUwOTMyXHUwOTNFXHUwOTJFXHUwOTRCIFx1MDkyRlx1MDkzRVx1MDkyNFx1MDk0RFx1MDkzMFx1MDkzRVx1MDk2NCcsXG4gICAgZGlzdGFuY2VNOiAxNDUwLFxuICAgIGRpZmZpY3VsdHk6IDIsXG4gICAgdW5sb2NrQ29zdDogMTUwMCxcbiAgICBiYXNlUmV3YXJkOiAzNDAwLFxuICAgIHN0b3BzOiA1LFxuICAgIHN1cmZhY2VNaXg6IFsnYXNwaGFsdCcsICdhc3BoYWx0JywgJ2dyYXZlbCcsICdicm9rZW4nXSxcbiAgICBlbGV2YXRpb25HYWluOiA3NSxcbiAgICBoYWlycGluczogOCxcbiAgICBoYXNMYW5kc2xpZGVzOiB0cnVlLFxuICAgIGhhc1JpdmVyQ3Jvc3Npbmc6IGZhbHNlLFxuICAgIHNlZWQ6IDMwOSxcbiAgfSxcbiAge1xuICAgIGlkOiAncG9raGFyYV9iYWdsdW5nJyxcbiAgICBuYW1lRW46ICdQb2toYXJhIFx1MjAxMyBCYWdsdW5nJyxcbiAgICBuYW1lTmU6ICdcdTA5MkFcdTA5NEJcdTA5MTZcdTA5MzBcdTA5M0UgXHUyMDEzIFx1MDkyQ1x1MDkzRVx1MDkxN1x1MDkzMlx1MDk0MVx1MDkxOScsXG4gICAgZGVzY0VuOiAnU3RlZXAgaGlsbCBjbGltYnMsIHN1c3BlbnNpb24gYnJpZGdlcywgYW5kIGRyYW1hdGljIEFubmFwdXJuYSB2aWV3cy4nLFxuICAgIGRlc2NOZTogJ1x1MDkwOVx1MDkxNVx1MDkzRVx1MDkzMlx1MDk0QiBcdTA5MkFcdTA5MzlcdTA5M0VcdTA5MjFcdTA5NDAgXHUwOTJDXHUwOTNFXHUwOTFGXHUwOTRCLCBcdTA5MURcdTA5NEJcdTA5MzJcdTA5NDFcdTA5MTlcdTA5NERcdTA5MTdcdTA5NDcgXHUwOTJBXHUwOTQxXHUwOTMyIFx1MDkzMCBcdTA5MzlcdTA5M0ZcdTA5MkVcdTA5M0VcdTA5MzJcdTA5NDAgXHUwOTI2XHUwOTQzXHUwOTM2XHUwOTREXHUwOTJGXHUwOTM5XHUwOTMwXHUwOTQyXHUwOTY0JyxcbiAgICBkaXN0YW5jZU06IDE0MDAsXG4gICAgZGlmZmljdWx0eTogMyxcbiAgICB1bmxvY2tDb3N0OiAyNTAwLFxuICAgIGJhc2VSZXdhcmQ6IDQyMDAsXG4gICAgc3RvcHM6IDUsXG4gICAgc3VyZmFjZU1peDogWydhc3BoYWx0JywgJ2Jyb2tlbicsICdncmF2ZWwnLCAnbXVkJ10sXG4gICAgZWxldmF0aW9uR2FpbjogOTIsXG4gICAgaGFpcnBpbnM6IDksXG4gICAgaGFzTGFuZHNsaWRlczogdHJ1ZSxcbiAgICBoYXNSaXZlckNyb3NzaW5nOiB0cnVlLFxuICAgIHNlZWQ6IDQxMixcbiAgfSxcbiAge1xuICAgIGlkOiAnYmVzaXNhaGFyX21vdW50YWluJyxcbiAgICBuYW1lRW46ICdCZXNpc2FoYXIgTW91bnRhaW4gUm91dGUnLFxuICAgIG5hbWVOZTogJ1x1MDkyQ1x1MDk0N1x1MDkzOFx1MDk0MFx1MDkzNlx1MDkzOVx1MDkzMCBcdTA5MkFcdTA5MzlcdTA5M0VcdTA5MjFcdTA5NDAgXHUwOTJFXHUwOTNFXHUwOTMwXHUwOTREXHUwOTE3JyxcbiAgICBkZXNjRW46ICdOYXJyb3cgY2xpZmZzaWRlIGdyYXZlbCBhbmQgbXVkIHRyYWNrIHdpdGggcml2ZXIgY3Jvc3NpbmdzLicsXG4gICAgZGVzY05lOiAnXHUwOTM4XHUwOTNFXHUwOTAxXHUwOTE4XHUwOTQxXHUwOTMwXHUwOTRCIFx1MDkyRFx1MDkzRlx1MDkzMFx1MDkxNVx1MDk0QiBcdTA5MkNcdTA5M0VcdTA5MUZcdTA5NEIsIFx1MDkzOVx1MDkzRlx1MDkzMlx1MDk0QiBcdTA5MzAgXHUwOTE2XHUwOTRCXHUwOTMyXHUwOTNFIFx1MDkyNFx1MDkzMFx1MDk0RFx1MDkyOFx1MDk0NyBcdTA5MzhcdTA5M0VcdTA5MzlcdTA5MzhcdTA5M0ZcdTA5MTUgXHUwOTJFXHUwOTNFXHUwOTMwXHUwOTREXHUwOTE3XHUwOTY0JyxcbiAgICBkaXN0YW5jZU06IDE1MDAsXG4gICAgZGlmZmljdWx0eTogNCxcbiAgICB1bmxvY2tDb3N0OiA0NTAwLFxuICAgIGJhc2VSZXdhcmQ6IDU2MDAsXG4gICAgc3RvcHM6IDUsXG4gICAgc3VyZmFjZU1peDogWydncmF2ZWwnLCAnbXVkJywgJ2Jyb2tlbicsICdtdWQnXSxcbiAgICBlbGV2YXRpb25HYWluOiAxMTIsXG4gICAgaGFpcnBpbnM6IDEwLFxuICAgIGhhc0xhbmRzbGlkZXM6IHRydWUsXG4gICAgaGFzUml2ZXJDcm9zc2luZzogdHJ1ZSxcbiAgICBzZWVkOiA1MTgsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2hpbWFsYXlhbl92aWxsYWdlJyxcbiAgICBuYW1lRW46ICdIaW1hbGF5YW4gVmlsbGFnZSBSb3V0ZScsXG4gICAgbmFtZU5lOiAnXHUwOTM5XHUwOTNGXHUwOTJFXHUwOTNFXHUwOTMyXHUwOTQwIFx1MDkxN1x1MDkzRVx1MDkwOVx1MDkwMSBcdTA5MkVcdTA5M0VcdTA5MzBcdTA5NERcdTA5MTcnLFxuICAgIGRlc2NFbjogJ0hpZ2gtYWx0aXR1ZGUgc3R1cGFzLCBzdG9uZSB0cmFpbHMsIHN0ZWVwIHN3aXRjaGJhY2tzICYgbWlzdHkgcmlkZ2VzLicsXG4gICAgZGVzY05lOiAnXHUwOTA5XHUwOTFBXHUwOTREXHUwOTFBIFx1MDkzOVx1MDkzRlx1MDkyRVx1MDkzRVx1MDkzMlx1MDk0MCBcdTA5MTdcdTA5NDFcdTA5MkVcdTA5NERcdTA5MkNcdTA5M0UsIFx1MDkyMlx1MDk0MVx1MDkxOVx1MDk0RFx1MDkxN1x1MDk0NyBcdTA5MkNcdTA5M0VcdTA5MUZcdTA5NEIgXHUwOTMwIFx1MDkxNVx1MDk0MVx1MDkzOVx1MDkzRlx1MDkzMFx1MDk0Qlx1MDkzMlx1MDk0NyBcdTA5MjJcdTA5M0VcdTA5MTVcdTA5M0ZcdTA5MEZcdTA5MTVcdTA5M0UgXHUwOTIxXHUwOTNFXHUwOTAxXHUwOTIxXHUwOTNFXHUwOTM5XHUwOTMwXHUwOTQyXHUwOTY0JyxcbiAgICBkaXN0YW5jZU06IDE1NTAsXG4gICAgZGlmZmljdWx0eTogNCxcbiAgICB1bmxvY2tDb3N0OiA2MDAwLFxuICAgIGJhc2VSZXdhcmQ6IDY1MDAsXG4gICAgc3RvcHM6IDUsXG4gICAgc3VyZmFjZU1peDogWydncmF2ZWwnLCAnbXVkJywgJ2Jyb2tlbicsICdzbm93J10sXG4gICAgZWxldmF0aW9uR2FpbjogMTI2LFxuICAgIGhhaXJwaW5zOiAxMSxcbiAgICBoYXNMYW5kc2xpZGVzOiB0cnVlLFxuICAgIGhhc1JpdmVyQ3Jvc3Npbmc6IHRydWUsXG4gICAgc2VlZDogNjI1LFxuICB9LFxuICB7XG4gICAgaWQ6ICdtdXN0YW5nX29mZnJvYWQnLFxuICAgIG5hbWVFbjogJ011c3RhbmcgT2ZmLVJvYWQgUm91dGUnLFxuICAgIG5hbWVOZTogJ1x1MDkyRVx1MDk0MVx1MDkzOFx1MDk0RFx1MDkyNFx1MDkzRVx1MDkxOSBcdTA5MDVcdTA5MkItXHUwOTMwXHUwOTRCXHUwOTIxIFx1MDkyRVx1MDkzRVx1MDkzMFx1MDk0RFx1MDkxNycsXG4gICAgZGVzY0VuOiAnRXh0cmVtZSBIaW1hbGF5YW4gY2xpZmZzaWRlIG9mZi1yb2FkIGV4cGVkaXRpb24gd2l0aCBkZWVwIG11ZCAmIGxhbmRzbGlkZXMuJyxcbiAgICBkZXNjTmU6ICdcdTA5MkVcdTA5NDFcdTA5MzhcdTA5NERcdTA5MjRcdTA5M0VcdTA5MTlcdTA5MTVcdTA5NEIgXHUwOTA1XHUwOTI0XHUwOTREXHUwOTJGXHUwOTI4XHUwOTREXHUwOTI0IFx1MDkxNVx1MDkyMFx1MDkzRlx1MDkyOCBcdTA5MkFcdTA5MzlcdTA5M0VcdTA5MjFcdTA5NDAgXHUwOTA1XHUwOTJCLVx1MDkzMFx1MDk0Qlx1MDkyMSBcdTA5MzAgXHUwOTJBXHUwOTM5XHUwOTNGXHUwOTMwXHUwOTRCXHUwOTJGXHUwOTQxXHUwOTE1XHUwOTREXHUwOTI0IFx1MDkyQ1x1MDkzRVx1MDkxRlx1MDk0Qlx1MDk2NCcsXG4gICAgZGlzdGFuY2VNOiAxNjUwLFxuICAgIGRpZmZpY3VsdHk6IDUsXG4gICAgdW5sb2NrQ29zdDogOTAwMCxcbiAgICBiYXNlUmV3YXJkOiA4ODAwLFxuICAgIHN0b3BzOiA2LFxuICAgIHN1cmZhY2VNaXg6IFsnbXVkJywgJ2Jyb2tlbicsICdncmF2ZWwnLCAnbXVkJ10sXG4gICAgZWxldmF0aW9uR2FpbjogMTQ1LFxuICAgIGhhaXJwaW5zOiAxMixcbiAgICBoYXNMYW5kc2xpZGVzOiB0cnVlLFxuICAgIGhhc1JpdmVyQ3Jvc3Npbmc6IHRydWUsXG4gICAgc2VlZDogNzMxLFxuICB9LFxuICB7XG4gICAgaWQ6ICdqb21zb21fc25vd19wYXNzJyxcbiAgICBuYW1lRW46ICdKb21zb20gXHUyMDEzIE11a3RpbmF0aCBTbm93IFBhc3MnLFxuICAgIG5hbWVOZTogJ1x1MDkxQ1x1MDk0Qlx1MDkyRVx1MDkzOFx1MDk0Qlx1MDkyRSBcdTIwMTMgXHUwOTJFXHUwOTQxXHUwOTE1XHUwOTREXHUwOTI0XHUwOTNGXHUwOTI4XHUwOTNFXHUwOTI1IFx1MDkzOVx1MDkzRlx1MDkyRVx1MDkzRVx1MDkzMlx1MDk0MCBcdTA5MkVcdTA5M0VcdTA5MzBcdTA5NERcdTA5MTcnLFxuICAgIGRlc2NFbjogJ0ljeSBoaWdoLWFsdGl0dWRlIEhpbWFsYXlhbiBzbm93IHJvYWQgd2l0aCBmcmVlemluZyB3aW5kcyBhbmQgc2xpY2sgaGFpcnBpbnMuJyxcbiAgICBkZXNjTmU6ICdcdTA5MzlcdTA5M0ZcdTA5MDlcdTA5MDFcdTA5MzJcdTA5NDcgXHUwOTIyXHUwOTNFXHUwOTE1XHUwOTNGXHUwOTBGXHUwOTE1XHUwOTRCIFx1MDkwOVx1MDkxQVx1MDk0RFx1MDkxQSBcdTA5MzlcdTA5M0ZcdTA5MkVcdTA5M0VcdTA5MzJcdTA5NDAgXHUwOTJDXHUwOTNFXHUwOTFGXHUwOTRCLCBcdTA5MUFcdTA5M0ZcdTA5MzhcdTA5NEIgXHUwOTM5XHUwOTNFXHUwOTM1XHUwOTNFIFx1MDkzMCBcdTA5MUFcdTA5M0ZcdTA5MkFcdTA5NERcdTA5MzJcdTA5NEIgXHUwOTE4XHUwOTQxXHUwOTJFXHUwOTREXHUwOTI0XHUwOTQwXHUwOTM5XHUwOTMwXHUwOTQyXHUwOTY0JyxcbiAgICBkaXN0YW5jZU06IDE2MDAsXG4gICAgZGlmZmljdWx0eTogNSxcbiAgICB1bmxvY2tDb3N0OiAxMTAwMCxcbiAgICBiYXNlUmV3YXJkOiAxMDUwMCxcbiAgICBzdG9wczogNixcbiAgICBzdXJmYWNlTWl4OiBbJ3Nub3cnLCAnZ3JhdmVsJywgJ3Nub3cnLCAnc25vdyddLFxuICAgIGVsZXZhdGlvbkdhaW46IDE1OCxcbiAgICBoYWlycGluczogMTIsXG4gICAgaGFzTGFuZHNsaWRlczogdHJ1ZSxcbiAgICBoYXNSaXZlckNyb3NzaW5nOiBmYWxzZSxcbiAgICBpc1Nub3d5OiB0cnVlLFxuICAgIHNlZWQ6IDg0NSxcbiAgfSxcbl07XG5cbmV4cG9ydCBjb25zdCBQQUlOVF9TV0FUQ0hFUyA9IFtcbiAgeyBuYW1lOiAnSGltYWxheWFuIENyaW1zb24nLCBoZXg6ICcjYzkyYTI0JyB9LFxuICB7IG5hbWU6ICdQb2toYXJhIEJsdWUnLCBoZXg6ICcjMWQ2ZmE1JyB9LFxuICB7IG5hbWU6ICdFdmVyZXN0IEVtZXJhbGQnLCBoZXg6ICcjMWM3YzU0JyB9LFxuICB7IG5hbWU6ICdNdXN0YW5nIE9jaHJlJywgaGV4OiAnI2M4NmExOCcgfSxcbiAgeyBuYW1lOiAnTmlnaHQgSW5kaWdvJywgaGV4OiAnIzFmMmQ1YycgfSxcbiAgeyBuYW1lOiAnU2FmZnJvbiBHb2xkJywgaGV4OiAnI2Q0OWExYScgfSxcbiAgeyBuYW1lOiAnR2xhY2llciBXaGl0ZScsIGhleDogJyNkZGUyZTYnIH0sXG5dO1xuXG5leHBvcnQgY29uc3QgREVGQVVMVF9TRVRUSU5HUzogR2FtZVNldHRpbmdzID0ge1xuICBsYW5nOiAnbmUnLFxuICBncmFwaGljczogJ2hpZ2gnLFxuICBmcHNDYXA6IDYwLFxuICBiYXR0ZXJ5U2F2ZXI6IGZhbHNlLFxuICB0cmFuc21pc3Npb246ICdhdXRvJyxcbiAgc3RlZXJpbmdUeXBlOiAnYnV0dG9ucycsXG4gIHN0ZWVyaW5nU2Vuc2l0aXZpdHk6IDEuMCxcbiAgY2FtZXJhU2Vuc2l0aXZpdHk6IDEuMCxcbiAgY2FtZXJhRm92OiA2NCxcbiAgdHJhZmZpY0RlbnNpdHk6ICdtZWRpdW0nLFxuICB3ZWF0aGVyOiAnY2xlYXInLFxuICB0aW1lT2ZEYXk6IDkuNSxcbiAgYmdtVm9sdW1lOiAwLjQ1LFxuICBzZnhWb2x1bWU6IDAuOCxcbn07XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX1NBVkU6IFNhdmVEYXRhID0ge1xuICBzY2hlbWFWZXJzaW9uOiAyLFxuICBtb25leTogMzUwMCxcbiAgdG90YWxUcmlwczogMCxcbiAgdG90YWxFYXJuaW5nczogMCxcbiAgbGFzdERhaWx5Q2xhaW1EYXk6ICcnLFxuICBkYWlseVN0cmVhazogMCxcbiAgb3duZWRCdXNlczogWydsb2NhbF9idXMnXSxcbiAgc2VsZWN0ZWRCdXNJZDogJ2xvY2FsX2J1cycsXG4gIHVubG9ja2VkUm91dGVzOiBbJ2t0bV9wb2toYXJhJywgJ211Z2xpbmdfbmFyYXlhbmdoYXQnXSxcbiAgc2VsZWN0ZWRSb3V0ZUlkOiAna3RtX3Bva2hhcmEnLFxuICBzZWxlY3RlZE1vZGVJZDogJ2NhcmVlcicsXG4gIHVwZ3JhZGVzOiB7XG4gICAgbG9jYWxfYnVzOiB7XG4gICAgICBlbmdpbmVMZXZlbDogMSxcbiAgICAgIHN1c3BlbnNpb25MZXZlbDogMSxcbiAgICAgIHBhaW50Q29sb3I6ICcjYzkyYTI0JyxcbiAgICAgIHRyaW1Db2xvcjogJyNmMGI4MjInLFxuICAgIH0sXG4gIH0sXG4gIHNldHRpbmdzOiB7IC4uLkRFRkFVTFRfU0VUVElOR1MgfSxcbn07XG5cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZUhhbmRsZSB7XG4gIHN0YXRlOiB7XG4gICAgc2NyZWVuOiAndGl0bGUnIHwgJ3BsYXlpbmcnIHwgJ2dhbWVvdmVyJztcbiAgICBzY29yZTogbnVtYmVyO1xuICAgIGxpdmVzOiBudW1iZXI7XG4gICAgcGxheWVyOiB7XG4gICAgICB4OiBudW1iZXI7XG4gICAgICB5OiBudW1iZXI7XG4gICAgICB6OiBudW1iZXI7XG4gICAgICBzcGVlZEttaDogbnVtYmVyO1xuICAgICAgZ2VhcjogbnVtYmVyO1xuICAgICAgcnBtOiBudW1iZXI7XG4gICAgICBmdWVsOiBudW1iZXI7XG4gICAgICBkYW1hZ2U6IG51bWJlcjtcbiAgICAgIHBhc3NlbmdlcnM6IG51bWJlcjtcbiAgICAgIHNhdGlzZmFjdGlvbjogbnVtYmVyO1xuICAgICAgcm91dGVQcm9ncmVzczogbnVtYmVyO1xuICAgICAgc3VyZmFjZTogU3VyZmFjZVR5cGU7XG4gICAgICBjYW1lcmE6IENhbWVyYU1vZGU7XG4gICAgICB0cmFmZmljQ291bnQ6IG51bWJlcjtcbiAgICB9O1xuICAgIHJvdXRlSWQ6IHN0cmluZztcbiAgICBidXNJZDogc3RyaW5nO1xuICAgIG1vZGVJZDogR2FtZU1vZGVJZDtcbiAgICBtb25leTogbnVtYmVyO1xuICAgIGxhbmc6IExhbmdDb2RlO1xuICB9O1xuICBzaW0oc2Vjb25kczogbnVtYmVyKTogdm9pZDtcbiAgcGF1c2UoKTogdm9pZDtcbiAgcmVzdW1lKCk6IHZvaWQ7XG4gIHN0YXJ0RHJpdmUoKTogdm9pZDtcbiAgc2V0Q2FtZXJhKG1vZGU6IENhbWVyYU1vZGUpOiB2b2lkO1xuICB0ZWxlcG9ydFRvU3RvcChzdG9wSW5kZXg/OiBudW1iZXIpOiB2b2lkO1xuICBjb21wbGV0ZVJvdXRlKCk6IHZvaWQ7XG59XG5cbmRlY2xhcmUgZ2xvYmFsIHtcbiAgaW50ZXJmYWNlIFdpbmRvdyB7XG4gICAgZ2FtZT86IEdhbWVIYW5kbGU7XG4gIH1cbn1cbiIsICJpbXBvcnQgdHlwZSB7IExhbmdDb2RlIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCB0eXBlIEkxOG5LZXkgPVxuICB8ICd0aXRsZSdcbiAgfCAnc3VidGl0bGUnXG4gIHwgJ3N0YXJ0R2FtZSdcbiAgfCAnc2VsZWN0QnVzJ1xuICB8ICdnYXJhZ2UnXG4gIHwgJ3NlbGVjdFJvdXRlJ1xuICB8ICdzZXR0aW5ncydcbiAgfCAnZGFpbHlSZXdhcmQnXG4gIHwgJ2RhaWx5Q2xhaW1lZCdcbiAgfCAnc3RhcnRUcmlwJ1xuICB8ICdib2FyZFBheCdcbiAgfCAnZXhpdFBheCdcbiAgfCAnZnVlbCdcbiAgfCAnbWFwJ1xuICB8ICdlYXJuaW5ncydcbiAgfCAnbW9uZXknXG4gIHwgJ2JyYWtlJ1xuICB8ICdhY2NlbCdcbiAgfCAnY2x1dGNoJ1xuICB8ICdnZWFyJ1xuICB8ICdoYW5kYnJha2UnXG4gIHwgJ2hvcm4nXG4gIHwgJ2xpZ2h0cydcbiAgfCAnd2lwZXJzJ1xuICB8ICdkb29yJ1xuICB8ICdjYW1lcmEnXG4gIHwgJ3JldmVyc2VDYW0nXG4gIHwgJ21pc3Npb25Db21wbGV0ZSdcbiAgfCAnZ2FtZU92ZXInXG4gIHwgJ3Jlc3VtZSdcbiAgfCAnbWFpbk1lbnUnXG4gIHwgJ3Jlc3RhcnQnXG4gIHwgJ3JlZnVlbCdcbiAgfCAncmVwYWlyJ1xuICB8ICdidXknXG4gIHwgJ3NlbGVjdCdcbiAgfCAnc2VsZWN0ZWQnXG4gIHwgJ293bmVkJ1xuICB8ICd1bmxvY2snXG4gIHwgJ3VwZ3JhZGVFbmdpbmUnXG4gIHwgJ3VwZ3JhZGVTdXNwJ1xuICB8ICdwYWludENvbG9yJ1xuICB8ICdwYXNzZW5nZXJzJ1xuICB8ICdzYXRpc2ZhY3Rpb24nXG4gIHwgJ3NhdEJvbnVzJ1xuICB8ICdlbmdpbmVUZW1wJ1xuICB8ICdicmFrZVRlbXAnXG4gIHwgJ2RhbWFnZSdcbiAgfCAnc3BlZWQnXG4gIHwgJ25leHRTdG9wJ1xuICB8ICdzdG9wWm9uZVByb21wdCdcbiAgfCAnZnVlbFpvbmVQcm9tcHQnXG4gIHwgJ2hlYWRsaWdodHNQcm9tcHQnXG4gIHwgJ292ZXJoZWF0RW5naW5lJ1xuICB8ICdvdmVyaGVhdEJyYWtlJ1xuICB8ICdsYW5kc2xpZGVBaGVhZCdcbiAgfCAnZGFuZ2Vyb3VzRHJpdmluZydcbiAgfCAncm9sbGVkT3Zlck1zZydcbiAgfCAnb3V0T2ZGdWVsTXNnJ1xuICB8ICdidXNXcmVja2VkTXNnJ1xuICB8ICdyZWNvdmVyQnVzJ1xuICB8ICdtb2RlX2NhcmVlcidcbiAgfCAnbW9kZV9mcmVlJ1xuICB8ICdtb2RlX3Bhc3NlbmdlcidcbiAgfCAnbW9kZV9vZmZyb2FkJ1xuICB8ICdtb2RlX25pZ2h0J1xuICB8ICdtb2RlX2Rhbmdlcm91cydcbiAgfCAnY2FtX3RoaXJkJ1xuICB8ICdjYW1fY29ja3BpdCdcbiAgfCAnY2FtX2J1bXBlcidcbiAgfCAnY2FtX2xlZnQnXG4gIHwgJ2NhbV9yaWdodCdcbiAgfCAnY2FtX2ZyZWUnXG4gIHwgJ3N1cmZfYXNwaGFsdCdcbiAgfCAnc3VyZl9ncmF2ZWwnXG4gIHwgJ3N1cmZfbXVkJ1xuICB8ICdzdXJmX2Jyb2tlbidcbiAgfCAnc3VyZl9zbm93J1xuICB8ICdzdXJmX2JyaWRnZSdcbiAgfCAnc3VyZl93YXRlcidcbiAgfCAnd2VhdGhlcl9jbGVhcidcbiAgfCAnd2VhdGhlcl9jbG91ZHknXG4gIHwgJ3dlYXRoZXJfZm9nJ1xuICB8ICd3ZWF0aGVyX2xpZ2h0X3JhaW4nXG4gIHwgJ3dlYXRoZXJfaGVhdnlfcmFpbidcbiAgfCAnd2VhdGhlcl9zbm93J1xuICB8ICdncmFwaGljc0xhYmVsJ1xuICB8ICdmcHNMYWJlbCdcbiAgfCAnYmF0dGVyeUxhYmVsJ1xuICB8ICd0cmFuc0xhYmVsJ1xuICB8ICdzdGVlckxhYmVsJ1xuICB8ICdzdGVlclNlbnNMYWJlbCdcbiAgfCAnY2FtU2Vuc0xhYmVsJ1xuICB8ICdjYW1Gb3ZMYWJlbCdcbiAgfCAndHJhZmZpY0xhYmVsJ1xuICB8ICd0cmFmZmljX29mZidcbiAgfCAndHJhZmZpY19sb3cnXG4gIHwgJ3RyYWZmaWNfbWVkaXVtJ1xuICB8ICd0cmFmZmljX2hpZ2gnXG4gIHwgJ3dlYXRoZXJMYWJlbCdcbiAgfCAndGltZUxhYmVsJ1xuICB8ICdsYW5nTGFiZWwnXG4gIHwgJ2F1dG8nXG4gIHwgJ21hbnVhbCdcbiAgfCAnYnV0dG9ucydcbiAgfCAnd2hlZWwnXG4gIHwgJ29uJ1xuICB8ICdvZmYnXG4gIHwgJ2Nsb3NlJ1xuICB8ICdmYXJlQ29sbGVjdGVkJ1xuICB8ICd3ZWxjb21lQW5ub3VuY2VtZW50J1xuICB8ICduZXh0U3RvcEFubm91bmNlbWVudCdcbiAgfCAnZGFuZ2VyQW5ub3VuY2VtZW50J1xuICB8ICdib2FyZGluZ0Fubm91bmNlbWVudCdcbiAgfCAnbmVlZENsdXRjaE1zZydcbiAgfCAnYmFkU2hpZnRNc2cnXG4gIHwgJ3lpZWxkQnJpZGdlTXNnJ1xuICB8ICd0cmFmZmljQ29sbGlzaW9uTXNnJ1xuICB8ICdzcGVlZExpbWl0TGFiZWwnXG4gIHwgJ2NhcGFjaXR5J1xuICB8ICd0b3JxdWUnXG4gIHwgJ29mZnJvYWQnXG4gIHwgJ2RpZmZpY3VsdHknXG4gIHwgJ3N0b3BzJztcblxuY29uc3QgU1RSSU5HUzogUmVjb3JkPExhbmdDb2RlLCBSZWNvcmQ8STE4bktleSwgc3RyaW5nPj4gPSB7XG4gIGVuOiB7XG4gICAgdGl0bGU6ICdISU1BTEFZQU4gQlVTIERSSVZFUicsXG4gICAgc3VidGl0bGU6ICdORVBBTCBPUEVOLVdPUkxEIE1PVU5UQUlOIFNJTVVMQVRPUicsXG4gICAgc3RhcnRHYW1lOiAnU3RhcnQgRHJpdmUnLFxuICAgIHNlbGVjdEJ1czogJ1NlbGVjdCBCdXMnLFxuICAgIGdhcmFnZTogJ0dhcmFnZSAmIERlYWxlcnNoaXAnLFxuICAgIHNlbGVjdFJvdXRlOiAnUm91dGVzICYgTW9kZXMnLFxuICAgIHNldHRpbmdzOiAnU2V0dGluZ3MnLFxuICAgIGRhaWx5UmV3YXJkOiAnRGFpbHkgUmV3YXJkICtOUFIgMSwwMDAnLFxuICAgIGRhaWx5Q2xhaW1lZDogJ0RhaWx5IFJld2FyZCBDbGFpbWVkJyxcbiAgICBzdGFydFRyaXA6ICdTdGFydCBKb3VybmV5JyxcbiAgICBib2FyZFBheDogJ0JvYXJkIFBhc3NlbmdlcnMnLFxuICAgIGV4aXRQYXg6ICdEcm9wIFBhc3NlbmdlcnMnLFxuICAgIGZ1ZWw6ICdGdWVsJyxcbiAgICBtYXA6ICdSb3V0ZScsXG4gICAgZWFybmluZ3M6ICdFYXJuaW5ncycsXG4gICAgbW9uZXk6ICdNb25leScsXG4gICAgYnJha2U6ICdCUkFLRScsXG4gICAgYWNjZWw6ICdHQVMnLFxuICAgIGNsdXRjaDogJ0NMVVRDSCcsXG4gICAgZ2VhcjogJ0dFQVInLFxuICAgIGhhbmRicmFrZTogJ1BBUktJTkcnLFxuICAgIGhvcm46ICdIT1JOJyxcbiAgICBsaWdodHM6ICdMSUdIVFMnLFxuICAgIHdpcGVyczogJ1dJUEVSJyxcbiAgICBkb29yOiAnRE9PUicsXG4gICAgY2FtZXJhOiAnQ0FNJyxcbiAgICByZXZlcnNlQ2FtOiAnUkVWRVJTRSBDQU0nLFxuICAgIG1pc3Npb25Db21wbGV0ZTogJ0pPVVJORVkgQ09NUExFVEUhJyxcbiAgICBnYW1lT3ZlcjogJ1RSSVAgRU5ERUQnLFxuICAgIHJlc3VtZTogJ1Jlc3VtZScsXG4gICAgbWFpbk1lbnU6ICdNYWluIE1lbnUnLFxuICAgIHJlc3RhcnQ6ICdSZXN0YXJ0IFRyaXAnLFxuICAgIHJlZnVlbDogJ1JlZnVlbCBCdXMnLFxuICAgIHJlcGFpcjogJ1JlcGFpciBCdXMnLFxuICAgIGJ1eTogJ0J1eScsXG4gICAgc2VsZWN0OiAnU2VsZWN0JyxcbiAgICBzZWxlY3RlZDogJ0FjdGl2ZScsXG4gICAgb3duZWQ6ICdPd25lZCcsXG4gICAgdW5sb2NrOiAnVW5sb2NrJyxcbiAgICB1cGdyYWRlRW5naW5lOiAnRW5naW5lIFVwZ3JhZGUnLFxuICAgIHVwZ3JhZGVTdXNwOiAnU3VzcGVuc2lvbiBVcGdyYWRlJyxcbiAgICBwYWludENvbG9yOiAnQnVzIExpdmVyeSBQYWludCcsXG4gICAgcGFzc2VuZ2VyczogJ1Bhc3NlbmdlcnMnLFxuICAgIHNhdGlzZmFjdGlvbjogJ0NvbWZvcnQnLFxuICAgIHNhdEJvbnVzOiAnQ29tZm9ydCBCb251cycsXG4gICAgZW5naW5lVGVtcDogJ0VuZ2luZScsXG4gICAgYnJha2VUZW1wOiAnQnJha2UnLFxuICAgIGRhbWFnZTogJ0RhbWFnZScsXG4gICAgc3BlZWQ6ICdLTS9IJyxcbiAgICBuZXh0U3RvcDogJ05leHQgU3RvcCcsXG4gICAgc3RvcFpvbmVQcm9tcHQ6ICdCVVMgU1RPUCBcdTIwMTQgT3BlbiBEb29yIChPKSB0byBib2FyZC9kcm9wIHBhc3NlbmdlcnMnLFxuICAgIGZ1ZWxab25lUHJvbXB0OiAnUEVUUk9MIFBVTVAgXHUyMDE0IFRhcCBSZWZ1ZWwgKEYpIHRvIGZpbGwgdGFuaycsXG4gICAgaGVhZGxpZ2h0c1Byb21wdDogJ0xvdyB2aXNpYmlsaXR5ISBUdXJuIG9uIEhlYWRsaWdodHMgKEwpIScsXG4gICAgb3ZlcmhlYXRFbmdpbmU6ICdFTkdJTkUgT1ZFUkhFQVRJTkchIEVhc2UgdGhyb3R0bGUgb3IgZG93bnNoaWZ0IScsXG4gICAgb3ZlcmhlYXRCcmFrZTogJ0JSQUtFUyBPVkVSSEVBVElORyEgVXNlIGxvdyBnZWFyIGVuZ2luZSBicmFraW5nIScsXG4gICAgbGFuZHNsaWRlQWhlYWQ6ICdDQVVUSU9OOiBMYW5kc2xpZGUgYm91bGRlcnMgb24gY2xpZmYgcm9hZCBhaGVhZCEnLFxuICAgIGRhbmdlcm91c0RyaXZpbmc6ICdQYXNzZW5nZXJzIGNvbXBsYWluaW5nISBTbG93IGRvd24gb24gY3VydmVzIScsXG4gICAgcm9sbGVkT3Zlck1zZzogJ0J1cyByb2xsZWQgb3ZlciBvbiB0aGUgbW91bnRhaW4gcGFzcyEgVGFwIFJlY292ZXIuJyxcbiAgICBvdXRPZkZ1ZWxNc2c6ICdPdXQgb2YgZnVlbCEnLFxuICAgIGJ1c1dyZWNrZWRNc2c6ICdCdXMgc2V2ZXJlbHkgZGFtYWdlZCEnLFxuICAgIHJlY292ZXJCdXM6ICdSZWNvdmVyIHRvIFJvYWQnLFxuICAgIG1vZGVfY2FyZWVyOiAnQ2FyZWVyIE1vZGUnLFxuICAgIG1vZGVfZnJlZTogJ0ZyZWUgRHJpdmUnLFxuICAgIG1vZGVfcGFzc2VuZ2VyOiAnUGFzc2VuZ2VyIE1pc3Npb24nLFxuICAgIG1vZGVfb2Zmcm9hZDogJ01vdW50YWluIE9mZi1Sb2FkJyxcbiAgICBtb2RlX25pZ2h0OiAnTmlnaHQgRHJpdmluZycsXG4gICAgbW9kZV9kYW5nZXJvdXM6ICdEYW5nZXJvdXMgUm9hZCcsXG4gICAgY2FtX3RoaXJkOiAnVGhpcmQgUGVyc29uJyxcbiAgICBjYW1fY29ja3BpdDogJ0NvY2twaXQnLFxuICAgIGNhbV9idW1wZXI6ICdGcm9udCBCdW1wZXInLFxuICAgIGNhbV9sZWZ0OiAnTGVmdCBTaWRlJyxcbiAgICBjYW1fcmlnaHQ6ICdSaWdodCBTaWRlJyxcbiAgICBjYW1fZnJlZTogJ0ZyZWUgQ2FtJyxcbiAgICBzdXJmX2FzcGhhbHQ6ICdBU1BIQUxUJyxcbiAgICBzdXJmX2dyYXZlbDogJ0dSQVZFTCcsXG4gICAgc3VyZl9tdWQ6ICdNVUREWScsXG4gICAgc3VyZl9icm9rZW46ICdCUk9LRU4nLFxuICAgIHN1cmZfc25vdzogJ1NOT1dZJyxcbiAgICBzdXJmX2JyaWRnZTogJ0JSSURHRScsXG4gICAgc3VyZl93YXRlcjogJ1JJVkVSIEZPUkQnLFxuICAgIHdlYXRoZXJfY2xlYXI6ICdDbGVhcicsXG4gICAgd2VhdGhlcl9jbG91ZHk6ICdDbG91ZHknLFxuICAgIHdlYXRoZXJfZm9nOiAnRm9nZ3knLFxuICAgIHdlYXRoZXJfbGlnaHRfcmFpbjogJ0xpZ2h0IFJhaW4nLFxuICAgIHdlYXRoZXJfaGVhdnlfcmFpbjogJ0hlYXZ5IFJhaW4nLFxuICAgIHdlYXRoZXJfc25vdzogJ1Nub3dmYWxsJyxcbiAgICBncmFwaGljc0xhYmVsOiAnR3JhcGhpY3MgUHJlc2V0JyxcbiAgICBmcHNMYWJlbDogJ1RhcmdldCBGUFMnLFxuICAgIGJhdHRlcnlMYWJlbDogJ0JhdHRlcnktU2F2ZXIgTW9kZScsXG4gICAgdHJhbnNMYWJlbDogJ1RyYW5zbWlzc2lvbicsXG4gICAgc3RlZXJMYWJlbDogJ1RvdWNoIFN0ZWVyaW5nJyxcbiAgICBzdGVlclNlbnNMYWJlbDogJ1N0ZWVyaW5nIFNlbnNpdGl2aXR5JyxcbiAgICBjYW1TZW5zTGFiZWw6ICdDYW1lcmEgU2Vuc2l0aXZpdHknLFxuICAgIGNhbUZvdkxhYmVsOiAnQ2FtZXJhIEZPVicsXG4gICAgdHJhZmZpY0xhYmVsOiAnT25jb21pbmcgVHJhZmZpYyBEZW5zaXR5JyxcbiAgICB0cmFmZmljX29mZjogJ09mZicsXG4gICAgdHJhZmZpY19sb3c6ICdMb3cnLFxuICAgIHRyYWZmaWNfbWVkaXVtOiAnTWVkaXVtJyxcbiAgICB0cmFmZmljX2hpZ2g6ICdIaWdoJyxcbiAgICB3ZWF0aGVyTGFiZWw6ICdNb3VudGFpbiBXZWF0aGVyJyxcbiAgICB0aW1lTGFiZWw6ICdUaW1lIG9mIERheScsXG4gICAgbGFuZ0xhYmVsOiAnTGFuZ3VhZ2UgLyBcdTA5MkRcdTA5M0VcdTA5MzdcdTA5M0UnLFxuICAgIGF1dG86ICdBdXRvbWF0aWMnLFxuICAgIG1hbnVhbDogJ01hbnVhbCcsXG4gICAgYnV0dG9uczogJ0wgLyBSIEJ1dHRvbnMnLFxuICAgIHdoZWVsOiAnU3RlZXJpbmcgV2hlZWwnLFxuICAgIG9uOiAnT04nLFxuICAgIG9mZjogJ09GRicsXG4gICAgY2xvc2U6ICdDbG9zZScsXG4gICAgZmFyZUNvbGxlY3RlZDogJ0ZhcmUgY29sbGVjdGVkIScsXG4gICAgd2VsY29tZUFubm91bmNlbWVudDogJ1dlbGNvbWUgYWJvYXJkISBDb25kdWN0b3IgY2hlY2tpbmcgdGlja2V0cy4nLFxuICAgIG5leHRTdG9wQW5ub3VuY2VtZW50OiAnQXBwcm9hY2hpbmcgdGhlIG5leHQgSGltYWxheWFuIGJ1cyBzdG9wLicsXG4gICAgZGFuZ2VyQW5ub3VuY2VtZW50OiAnU2xvdyBkb3duIGRyaXZlciEgU3RlZXAgY2xpZmYgcm9hZCBhaGVhZCEnLFxuICAgIGJvYXJkaW5nQW5ub3VuY2VtZW50OiAnQWxsIGFib2FyZCEgU2VhdHMgYXZhaWxhYmxlLCBidXMgZGVwYXJ0aW5nIHNvb24hJyxcbiAgICBuZWVkQ2x1dGNoTXNnOiAnSG9sZCBDTFVUQ0ggKFNoaWZ0KSB0byBzaGlmdCBnZWFycyBpbiBNYW51YWwgbW9kZSEnLFxuICAgIGJhZFNoaWZ0TXNnOiAnU2xvdyBkb3duIGJlZm9yZSBzaGlmdGluZyBpbnRvIHRoYXQgZ2VhciEnLFxuICAgIHlpZWxkQnJpZGdlTXNnOiAnU0lOR0xFLUxBTkUgQlJJREdFIFx1MjAxNCBXYXRjaCBmb3Igb25jb21pbmcgdHJhZmZpYyEnLFxuICAgIHRyYWZmaWNDb2xsaXNpb25Nc2c6ICdDb2xsaXNpb24gd2l0aCBvbmNvbWluZyB0cmFmZmljISBTdGF5IGluIHlvdXIgbGFuZSEnLFxuICAgIHNwZWVkTGltaXRMYWJlbDogJ0xJTUlUJyxcbiAgICBjYXBhY2l0eTogJ1NlYXRzJyxcbiAgICB0b3JxdWU6ICdUb3JxdWUnLFxuICAgIG9mZnJvYWQ6ICdPZmYtUm9hZCcsXG4gICAgZGlmZmljdWx0eTogJ0RpZmZpY3VsdHknLFxuICAgIHN0b3BzOiAnU3RvcHMnLFxuICB9LFxuICBuZToge1xuICAgIHRpdGxlOiAnXHUwOTM5XHUwOTNGXHUwOTJFXHUwOTNFXHUwOTMyXHUwOTJGXHUwOTI4IFx1MDkyQ1x1MDkzOCBcdTA5MjFcdTA5NERcdTA5MzBcdTA5M0VcdTA5MDdcdTA5MkRcdTA5MzAnLFxuICAgIHN1YnRpdGxlOiAnXHUwOTI4XHUwOTQ3XHUwOTJBXHUwOTNFXHUwOTMyIFx1MDkxM1x1MDkyQVx1MDkyOC1cdTA5MzVcdTA5MzBcdTA5NERcdTA5MzJcdTA5NERcdTA5MjEgXHUwOTJBXHUwOTM5XHUwOTNFXHUwOTIxXHUwOTQwIFx1MDkyQ1x1MDkzOCBcdTA5MzhcdTA5M0ZcdTA5MkVcdTA5NERcdTA5MkZcdTA5NDFcdTA5MzJcdTA5NDdcdTA5MUZcdTA5MzAnLFxuICAgIHN0YXJ0R2FtZTogJ1x1MDkxNlx1MDk0N1x1MDkzMiBcdTA5MzhcdTA5NDFcdTA5MzBcdTA5NDEgXHUwOTE3XHUwOTMwXHUwOTREXHUwOTI4XHUwOTQxXHUwOTM5XHUwOTRCXHUwOTM4XHUwOTREJyxcbiAgICBzZWxlY3RCdXM6ICdcdTA5MkNcdTA5MzggXHUwOTFCXHUwOTNFXHUwOTI4XHUwOTREXHUwOTI4XHUwOTQxXHUwOTM5XHUwOTRCXHUwOTM4XHUwOTREJyxcbiAgICBnYXJhZ2U6ICdcdTA5MTdcdTA5NERcdTA5MkZcdTA5M0VcdTA5MzBcdTA5NDdcdTA5MUMgXHUwOTMwIFx1MDkyQ1x1MDkzOCBcdTA5MzZcdTA5NEJcdTA5MzBcdTA5NDFcdTA5MkUnLFxuICAgIHNlbGVjdFJvdXRlOiAnXHUwOTI4XHUwOTE1XHUwOTREXHUwOTM4XHUwOTNFIFx1MDkzMCBcdTA5MkVcdTA5M0VcdTA5MzBcdTA5NERcdTA5MTcnLFxuICAgIHNldHRpbmdzOiAnXHUwOTM4XHUwOTQ3XHUwOTFGXHUwOTNGXHUwOTE5JyxcbiAgICBkYWlseVJld2FyZDogJ1x1MDkyNlx1MDk0OFx1MDkyOFx1MDkzRlx1MDkxNSBcdTA5MkNcdTA5NEJcdTA5MjhcdTA5MzggK05QUiBcdTA5NjcsXHUwOTY2XHUwOTY2XHUwOTY2JyxcbiAgICBkYWlseUNsYWltZWQ6ICdcdTA5MjZcdTA5NDhcdTA5MjhcdTA5M0ZcdTA5MTUgXHUwOTJDXHUwOTRCXHUwOTI4XHUwOTM4IFx1MDkzMlx1MDkzRlx1MDkwN1x1MDkyRlx1MDk0QicsXG4gICAgc3RhcnRUcmlwOiAnXHUwOTJGXHUwOTNFXHUwOTI0XHUwOTREXHUwOTMwXHUwOTNFIFx1MDkzOFx1MDk0MVx1MDkzMFx1MDk0MSBcdTA5MTdcdTA5MzBcdTA5NERcdTA5MjhcdTA5NDFcdTA5MzlcdTA5NEJcdTA5MzhcdTA5NEQnLFxuICAgIGJvYXJkUGF4OiAnXHUwOTJGXHUwOTNFXHUwOTI0XHUwOTREXHUwOTMwXHUwOTQxIFx1MDkxQVx1MDkyMlx1MDkzRVx1MDkwOVx1MDkyOFx1MDk0MVx1MDkzOVx1MDk0Qlx1MDkzOFx1MDk0RCcsXG4gICAgZXhpdFBheDogJ1x1MDkyRlx1MDkzRVx1MDkyNFx1MDk0RFx1MDkzMFx1MDk0MSBcdTA5MTNcdTA5MzBcdTA5M0VcdTA5MzJcdTA5NERcdTA5MjhcdTA5NDFcdTA5MzlcdTA5NEJcdTA5MzhcdTA5NEQnLFxuICAgIGZ1ZWw6ICdcdTA5MDdcdTA5MjhcdTA5NERcdTA5MjdcdTA5MjgnLFxuICAgIG1hcDogJ1x1MDkyOFx1MDkxNVx1MDk0RFx1MDkzOFx1MDkzRScsXG4gICAgZWFybmluZ3M6ICdcdTA5MTVcdTA5MkVcdTA5M0VcdTA5MDcnLFxuICAgIG1vbmV5OiAnXHUwOTJBXHUwOTQ4XHUwOTM4XHUwOTNFJyxcbiAgICBicmFrZTogJ1x1MDkyQ1x1MDk0RFx1MDkzMFx1MDk0N1x1MDkxNScsXG4gICAgYWNjZWw6ICdcdTA5MEZcdTA5MTVcdTA5NERcdTA5MzhcdTA5M0ZcdTA5MzJcdTA5NDdcdTA5MUZcdTA5MzAnLFxuICAgIGNsdXRjaDogJ1x1MDkxNVx1MDk0RFx1MDkzMlx1MDkxQScsXG4gICAgZ2VhcjogJ1x1MDkxN1x1MDkzRlx1MDkyRlx1MDkzMCcsXG4gICAgaGFuZGJyYWtlOiAnXHUwOTJBXHUwOTNFXHUwOTMwXHUwOTREXHUwOTE1XHUwOTNGXHUwOTE5JyxcbiAgICBob3JuOiAnXHUwOTM5XHUwOTMwXHUwOTREXHUwOTI4JyxcbiAgICBsaWdodHM6ICdcdTA5MkNcdTA5MjRcdTA5NERcdTA5MjRcdTA5NDAnLFxuICAgIHdpcGVyczogJ1x1MDkzNVx1MDkzRVx1MDkwN1x1MDkyQVx1MDkzMCcsXG4gICAgZG9vcjogJ1x1MDkyMlx1MDk0Qlx1MDkxNVx1MDkzRScsXG4gICAgY2FtZXJhOiAnXHUwOTE1XHUwOTREXHUwOTJGXHUwOTNFXHUwOTJFXHUwOTQ3XHUwOTMwXHUwOTNFJyxcbiAgICByZXZlcnNlQ2FtOiAnXHUwOTMwXHUwOTNGXHUwOTJEXHUwOTMwXHUwOTREXHUwOTM4IFx1MDkxNVx1MDk0RFx1MDkyRlx1MDkzRVx1MDkyRVx1MDk0N1x1MDkzMFx1MDkzRScsXG4gICAgbWlzc2lvbkNvbXBsZXRlOiAnXHUwOTJGXHUwOTNFXHUwOTI0XHUwOTREXHUwOTMwXHUwOTNFIFx1MDkyQVx1MDk0Mlx1MDkzMFx1MDkzRSBcdTA5MkRcdTA5MkZcdTA5NEIhJyxcbiAgICBnYW1lT3ZlcjogJ1x1MDkyRlx1MDkzRVx1MDkyNFx1MDk0RFx1MDkzMFx1MDkzRSBcdTA5MzhcdTA5MkVcdTA5M0VcdTA5MkFcdTA5NERcdTA5MjQnLFxuICAgIHJlc3VtZTogJ1x1MDkxQ1x1MDkzRVx1MDkzMFx1MDk0MCBcdTA5MzBcdTA5M0VcdTA5MTZcdTA5NERcdTA5MjhcdTA5NDFcdTA5MzlcdTA5NEJcdTA5MzhcdTA5NEQnLFxuICAgIG1haW5NZW51OiAnXHUwOTJFXHUwOTQxXHUwOTE2XHUwOTREXHUwOTJGIFx1MDkyRVx1MDk0N1x1MDkyOFx1MDk0MScsXG4gICAgcmVzdGFydDogJ1x1MDkyQlx1MDk0N1x1MDkzMFx1MDkzRiBcdTA5MzhcdTA5NDFcdTA5MzBcdTA5NDEgXHUwOTE3XHUwOTMwXHUwOTREXHUwOTI4XHUwOTQxXHUwOTM5XHUwOTRCXHUwOTM4XHUwOTREJyxcbiAgICByZWZ1ZWw6ICdcdTA5MDdcdTA5MjhcdTA5NERcdTA5MjdcdTA5MjggXHUwOTJEXHUwOTMwXHUwOTREXHUwOTI4XHUwOTQxXHUwOTM5XHUwOTRCXHUwOTM4XHUwOTREJyxcbiAgICByZXBhaXI6ICdcdTA5MkVcdTA5MzBcdTA5NERcdTA5MkVcdTA5MjQgXHUwOTE3XHUwOTMwXHUwOTREXHUwOTI4XHUwOTQxXHUwOTM5XHUwOTRCXHUwOTM4XHUwOTREJyxcbiAgICBidXk6ICdcdTA5MTVcdTA5M0ZcdTA5MjhcdTA5NERcdTA5MjhcdTA5NDFcdTA5MzlcdTA5NEJcdTA5MzhcdTA5NEQnLFxuICAgIHNlbGVjdDogJ1x1MDkxQlx1MDkzRVx1MDkyOFx1MDk0RFx1MDkyOFx1MDk0MVx1MDkzOVx1MDk0Qlx1MDkzOFx1MDk0RCcsXG4gICAgc2VsZWN0ZWQ6ICdcdTA5MUJcdTA5M0VcdTA5MjhcdTA5M0ZcdTA5MEZcdTA5MTVcdTA5NEInLFxuICAgIG93bmVkOiAnXHUwOTA2XHUwOTJCXHUwOTREXHUwOTI4XHUwOTRCIFx1MDkyQ1x1MDkzOCcsXG4gICAgdW5sb2NrOiAnXHUwOTE2XHUwOTRCXHUwOTMyXHUwOTREXHUwOTI4XHUwOTQxXHUwOTM5XHUwOTRCXHUwOTM4XHUwOTREJyxcbiAgICB1cGdyYWRlRW5naW5lOiAnXHUwOTA3XHUwOTI4XHUwOTREXHUwOTFDXHUwOTNGXHUwOTI4IFx1MDkwNVx1MDkyQVx1MDkxN1x1MDk0RFx1MDkzMFx1MDk0N1x1MDkyMScsXG4gICAgdXBncmFkZVN1c3A6ICdcdTA5MzhcdTA5MzhcdTA5NERcdTA5MkFcdTA5NDdcdTA5MjhcdTA5NERcdTA5MzhcdTA5MjggXHUwOTA1XHUwOTJBXHUwOTE3XHUwOTREXHUwOTMwXHUwOTQ3XHUwOTIxJyxcbiAgICBwYWludENvbG9yOiAnXHUwOTJDXHUwOTM4XHUwOTE1XHUwOTRCIFx1MDkzMFx1MDkxOScsXG4gICAgcGFzc2VuZ2VyczogJ1x1MDkyRlx1MDkzRVx1MDkyNFx1MDk0RFx1MDkzMFx1MDk0MVx1MDkzOVx1MDkzMFx1MDk0MicsXG4gICAgc2F0aXNmYWN0aW9uOiAnXHUwOTM4XHUwOTI4XHUwOTREXHUwOTI0XHUwOTQxXHUwOTM3XHUwOTREXHUwOTFGXHUwOTNGJyxcbiAgICBzYXRCb251czogJ1x1MDkzOFx1MDkyOFx1MDk0RFx1MDkyNFx1MDk0MVx1MDkzN1x1MDk0RFx1MDkxRlx1MDkzRiBcdTA5MkNcdTA5NEJcdTA5MjhcdTA5MzgnLFxuICAgIGVuZ2luZVRlbXA6ICdcdTA5MDdcdTA5MjhcdTA5NERcdTA5MUNcdTA5M0ZcdTA5MjgnLFxuICAgIGJyYWtlVGVtcDogJ1x1MDkyQ1x1MDk0RFx1MDkzMFx1MDk0N1x1MDkxNScsXG4gICAgZGFtYWdlOiAnXHUwOTE1XHUwOTREXHUwOTM3XHUwOTI0XHUwOTNGJyxcbiAgICBzcGVlZDogJ1x1MDkxNVx1MDkzRi5cdTA5MkVcdTA5M0YvXHUwOTE4JyxcbiAgICBuZXh0U3RvcDogJ1x1MDkwNVx1MDkzMFx1MDk0RFx1MDkxNVx1MDk0QiBcdTA5MzhcdTA5NERcdTA5MUZcdTA5MkEnLFxuICAgIHN0b3Bab25lUHJvbXB0OiAnXHUwOTJDXHUwOTM4IFx1MDkzOFx1MDk0RFx1MDkxRlx1MDkyQSBcdTIwMTQgXHUwOTJGXHUwOTNFXHUwOTI0XHUwOTREXHUwOTMwXHUwOTQxIFx1MDkxQVx1MDkyMlx1MDkzRVx1MDkwOVx1MDkyOC9cdTA5MTNcdTA5MzBcdTA5M0VcdTA5MzJcdTA5NERcdTA5MjggXHUwOTIyXHUwOTRCXHUwOTE1XHUwOTNFIChPKSBcdTA5MTZcdTA5NEJcdTA5MzJcdTA5NERcdTA5MjhcdTA5NDFcdTA5MzlcdTA5NEJcdTA5MzhcdTA5NEQnLFxuICAgIGZ1ZWxab25lUHJvbXB0OiAnXHUwOTJBXHUwOTQ3XHUwOTFGXHUwOTREXHUwOTMwXHUwOTRCXHUwOTMyIFx1MDkyQVx1MDkyRVx1MDk0RFx1MDkyQSBcdTIwMTQgXHUwOTA3XHUwOTI4XHUwOTREXHUwOTI3XHUwOTI4IFx1MDkyRFx1MDkzMFx1MDk0RFx1MDkyOCAoRikgXHUwOTI1XHUwOTNGXHUwOTFBXHUwOTREXHUwOTI4XHUwOTQxXHUwOTM5XHUwOTRCXHUwOTM4XHUwOTREJyxcbiAgICBoZWFkbGlnaHRzUHJvbXB0OiAnXHUwOTA1XHUwOTAxXHUwOTI3XHUwOTREXHUwOTJGXHUwOTNFXHUwOTMwXHUwOTRCIFx1MDkzNVx1MDkzRSBcdTA5MTVcdTA5NDFcdTA5MzlcdTA5M0ZcdTA5MzBcdTA5NEIgXHUwOTFCISBcdTA5MTVcdTA5NDNcdTA5MkFcdTA5MkZcdTA5M0UgXHUwOTJDXHUwOTI0XHUwOTREXHUwOTI0XHUwOTQwIChMKSBcdTA5MkNcdTA5M0VcdTA5MzJcdTA5NERcdTA5MjhcdTA5NDFcdTA5MzlcdTA5NEJcdTA5MzhcdTA5NEQhJyxcbiAgICBvdmVyaGVhdEVuZ2luZTogJ1x1MDkwN1x1MDkyOFx1MDk0RFx1MDkxQ1x1MDkzRlx1MDkyOCBcdTA5MjRcdTA5M0VcdTA5MjRcdTA5NERcdTA5MkZcdTA5NEIhIFx1MDkwRlx1MDkxNVx1MDk0RFx1MDkzOFx1MDkzRlx1MDkzMlx1MDk0N1x1MDkxRlx1MDkzMCBcdTA5MTVcdTA5MkUgXHUwOTE3XHUwOTMwXHUwOTREXHUwOTI4XHUwOTQxXHUwOTM5XHUwOTRCXHUwOTM4XHUwOTREIScsXG4gICAgb3ZlcmhlYXRCcmFrZTogJ1x1MDkyQ1x1MDk0RFx1MDkzMFx1MDk0N1x1MDkxNSBcdTA5MjRcdTA5M0VcdTA5MjRcdTA5NERcdTA5MkZcdTA5NEIhIFx1MDkyNFx1MDkzMlx1MDk0RFx1MDkzMlx1MDk0QiBcdTA5MTdcdTA5M0ZcdTA5MkZcdTA5MzAgXHUwOTJBXHUwOTREXHUwOTMwXHUwOTJGXHUwOTRCXHUwOTE3IFx1MDkxN1x1MDkzMFx1MDk0RFx1MDkyOFx1MDk0MVx1MDkzOVx1MDk0Qlx1MDkzOFx1MDk0RCEnLFxuICAgIGxhbmRzbGlkZUFoZWFkOiAnXHUwOTM4XHUwOTNFXHUwOTM1XHUwOTI3XHUwOTNFXHUwOTI4OiBcdTA5MDVcdTA5MTdcdTA5M0VcdTA5MjFcdTA5M0YgXHUwOTJDXHUwOTNFXHUwOTFGXHUwOTRCXHUwOTJFXHUwOTNFIFx1MDkyQVx1MDkzOVx1MDkzRlx1MDkzMFx1MDk0Qlx1MDkxNVx1MDkzRSBcdTA5MjJcdTA5NDFcdTA5MTlcdTA5NERcdTA5MTdcdTA5M0UgXHUwOTFCXHUwOTI4XHUwOTREIScsXG4gICAgZGFuZ2Vyb3VzRHJpdmluZzogJ1x1MDkyNlx1MDkzRVx1MDkwNywgXHUwOTJDXHUwOTNGXHUwOTM4XHUwOTREXHUwOTI0XHUwOTNFXHUwOTMwXHUwOTQ4IFx1MDkxQVx1MDkzMlx1MDkzRVx1MDkwOVx1MDkyOFx1MDk0MVx1MDkzOVx1MDk0Qlx1MDkzOFx1MDk0RCEgXHUwOTJGXHUwOTNFXHUwOTI0XHUwOTREXHUwOTMwXHUwOTQxIFx1MDkyMVx1MDkzMFx1MDkzRVx1MDkwRiEnLFxuICAgIHJvbGxlZE92ZXJNc2c6ICdcdTA5MkNcdTA5MzggXHUwOTJBXHUwOTM5XHUwOTNFXHUwOTIxXHUwOTJFXHUwOTNFIFx1MDkyQVx1MDkzMlx1MDk0RFx1MDkxRlx1MDkzRlx1MDkyRlx1MDk0QiEgXHUwOTM4XHUwOTIxXHUwOTE1XHUwOTJFXHUwOTNFIFx1MDkyQlx1MDkzMFx1MDk0RFx1MDkxNVx1MDkzRVx1MDkwOVx1MDkyOFx1MDk0MVx1MDkzOVx1MDk0Qlx1MDkzOFx1MDk0RFx1MDk2NCcsXG4gICAgb3V0T2ZGdWVsTXNnOiAnXHUwOTA3XHUwOTI4XHUwOTREXHUwOTI3XHUwOTI4IFx1MDkzOFx1MDkxNVx1MDkzRlx1MDkyRlx1MDk0QiEnLFxuICAgIGJ1c1dyZWNrZWRNc2c6ICdcdTA5MkNcdTA5MzhcdTA5MkVcdTA5M0UgXHUwOTE3XHUwOTJFXHUwOTREXHUwOTJEXHUwOTQwXHUwOTMwIFx1MDkxNVx1MDk0RFx1MDkzN1x1MDkyNFx1MDkzRiBcdTA5MkFcdTA5NDFcdTA5MTdcdTA5NERcdTA5MkZcdTA5NEIhJyxcbiAgICByZWNvdmVyQnVzOiAnXHUwOTM4XHUwOTIxXHUwOTE1XHUwOTJFXHUwOTNFIFx1MDkyQlx1MDkzMFx1MDk0RFx1MDkxNVx1MDkzRVx1MDkwOVx1MDkyOFx1MDk0MVx1MDkzOVx1MDk0Qlx1MDkzOFx1MDk0RCcsXG4gICAgbW9kZV9jYXJlZXI6ICdcdTA5MTVcdTA5MzBcdTA5M0ZcdTA5MkZcdTA5MzAgXHUwOTJFXHUwOTRCXHUwOTIxJyxcbiAgICBtb2RlX2ZyZWU6ICdcdTA5MkJcdTA5NERcdTA5MzBcdTA5NDAgXHUwOTIxXHUwOTREXHUwOTMwXHUwOTNFXHUwOTA3XHUwOTJEJyxcbiAgICBtb2RlX3Bhc3NlbmdlcjogJ1x1MDkyRlx1MDkzRVx1MDkyNFx1MDk0RFx1MDkzMFx1MDk0MSBcdTA5MkVcdTA5M0ZcdTA5MzZcdTA5MjgnLFxuICAgIG1vZGVfb2Zmcm9hZDogJ1x1MDkyQVx1MDkzOVx1MDkzRVx1MDkyMVx1MDk0MCBcdTA5MDVcdTA5MkItXHUwOTMwXHUwOTRCXHUwOTIxJyxcbiAgICBtb2RlX25pZ2h0OiAnXHUwOTMwXHUwOTNFXHUwOTI0XHUwOTREXHUwOTMwXHUwOTNGIFx1MDkyRlx1MDkzRVx1MDkyNFx1MDk0RFx1MDkzMFx1MDkzRScsXG4gICAgbW9kZV9kYW5nZXJvdXM6ICdcdTA5MTZcdTA5MjRcdTA5MzBcdTA5MjhcdTA5M0VcdTA5MTUgXHUwOTJDXHUwOTNFXHUwOTFGXHUwOTRCJyxcbiAgICBjYW1fdGhpcmQ6ICdcdTA5MkNcdTA5M0VcdTA5MzlcdTA5M0ZcdTA5MzBcdTA5NDAnLFxuICAgIGNhbV9jb2NrcGl0OiAnXHUwOTE1XHUwOTE1XHUwOTJBXHUwOTNGXHUwOTFGJyxcbiAgICBjYW1fYnVtcGVyOiAnXHUwOTJDXHUwOTJFXHUwOTREXHUwOTJBXHUwOTMwJyxcbiAgICBjYW1fbGVmdDogJ1x1MDkyQ1x1MDkzRVx1MDkyRlx1MDkzRVx1MDkwMSBcdTA5MzhcdTA5M0VcdTA5MDdcdTA5MjEnLFxuICAgIGNhbV9yaWdodDogJ1x1MDkyNlx1MDkzRVx1MDkyRlx1MDkzRVx1MDkwMSBcdTA5MzhcdTA5M0VcdTA5MDdcdTA5MjEnLFxuICAgIGNhbV9mcmVlOiAnXHUwOTJCXHUwOTREXHUwOTMwXHUwOTQwIFx1MDkxNVx1MDk0RFx1MDkyRlx1MDkzRVx1MDkyRVx1MDk0N1x1MDkzMFx1MDkzRScsXG4gICAgc3VyZl9hc3BoYWx0OiAnXHUwOTJBXHUwOTNGXHUwOTFBIFx1MDkzOFx1MDkyMVx1MDkxNScsXG4gICAgc3VyZl9ncmF2ZWw6ICdcdTA5MTdcdTA5NERcdTA5MzBcdTA5M0VcdTA5MkRcdTA5NDdcdTA5MzInLFxuICAgIHN1cmZfbXVkOiAnXHUwOTM5XHUwOTNGXHUwOTMyXHUwOTRCIFx1MDkyQ1x1MDkzRVx1MDkxRlx1MDk0QicsXG4gICAgc3VyZl9icm9rZW46ICdcdTA5MkNcdTA5M0ZcdTA5MTdcdTA5NERcdTA5MzBcdTA5NDdcdTA5MTVcdTA5NEIgXHUwOTJDXHUwOTNFXHUwOTFGXHUwOTRCJyxcbiAgICBzdXJmX3Nub3c6ICdcdTA5MzlcdTA5M0ZcdTA5MDlcdTA5MDEgXHUwOTM4XHUwOTIxXHUwOTE1JyxcbiAgICBzdXJmX2JyaWRnZTogJ1x1MDkyQVx1MDkzOVx1MDkzRVx1MDkyMVx1MDk0MCBcdTA5MkFcdTA5NDFcdTA5MzInLFxuICAgIHN1cmZfd2F0ZXI6ICdcdTA5MTZcdTA5NEJcdTA5MzJcdTA5M0UgXHUwOTI0XHUwOTMwXHUwOTREXHUwOTI4XHUwOTQ3JyxcbiAgICB3ZWF0aGVyX2NsZWFyOiAnXHUwOTM4XHUwOTJCXHUwOTNFIFx1MDkyRVx1MDk0Q1x1MDkzOFx1MDkyRScsXG4gICAgd2VhdGhlcl9jbG91ZHk6ICdcdTA5MkNcdTA5M0VcdTA5MjZcdTA5MzInLFxuICAgIHdlYXRoZXJfZm9nOiAnXHUwOTE1XHUwOTQxXHUwOTM5XHUwOTNGXHUwOTMwXHUwOTRCJyxcbiAgICB3ZWF0aGVyX2xpZ2h0X3JhaW46ICdcdTA5MzlcdTA5MzJcdTA5NERcdTA5MTVcdTA5M0UgXHUwOTM1XHUwOTMwXHUwOTREXHUwOTM3XHUwOTNFJyxcbiAgICB3ZWF0aGVyX2hlYXZ5X3JhaW46ICdcdTA5MkRcdTA5M0VcdTA5MzBcdTA5NDAgXHUwOTM1XHUwOTMwXHUwOTREXHUwOTM3XHUwOTNFJyxcbiAgICB3ZWF0aGVyX3Nub3c6ICdcdTA5MzlcdTA5M0ZcdTA5MkVcdTA5MkFcdTA5M0VcdTA5MjQnLFxuICAgIGdyYXBoaWNzTGFiZWw6ICdcdTA5MTdcdTA5NERcdTA5MzBcdTA5M0VcdTA5MkJcdTA5M0ZcdTA5MTVcdTA5NERcdTA5MzggXHUwOTM4XHUwOTREXHUwOTI0XHUwOTMwJyxcbiAgICBmcHNMYWJlbDogJ1x1MDkzMlx1MDkxNVx1MDk0RFx1MDkzN1x1MDk0RFx1MDkyRiBGUFMnLFxuICAgIGJhdHRlcnlMYWJlbDogJ1x1MDkyQ1x1MDk0RFx1MDkyRlx1MDkzRVx1MDkxRlx1MDk0RFx1MDkzMFx1MDk0MCBcdTA5MkNcdTA5MUFcdTA5MjQgXHUwOTJFXHUwOTRCXHUwOTIxJyxcbiAgICB0cmFuc0xhYmVsOiAnXHUwOTE3XHUwOTNGXHUwOTJGXHUwOTMwIFx1MDkyQVx1MDk0RFx1MDkzMFx1MDkyM1x1MDkzRVx1MDkzMlx1MDk0MCcsXG4gICAgc3RlZXJMYWJlbDogJ1x1MDkzOFx1MDk0RFx1MDkxRlx1MDkzRlx1MDkyRlx1MDkzMFx1MDkzRlx1MDkxOSBcdTA5MkFcdTA5NERcdTA5MzBcdTA5MTVcdTA5M0VcdTA5MzAnLFxuICAgIHN0ZWVyU2Vuc0xhYmVsOiAnXHUwOTM4XHUwOTREXHUwOTFGXHUwOTNGXHUwOTJGXHUwOTMwXHUwOTNGXHUwOTE5IFx1MDkzOFx1MDkwMlx1MDkzNVx1MDk0N1x1MDkyNlx1MDkyOFx1MDkzNlx1MDk0MFx1MDkzMlx1MDkyNFx1MDkzRScsXG4gICAgY2FtU2Vuc0xhYmVsOiAnXHUwOTE1XHUwOTREXHUwOTJGXHUwOTNFXHUwOTJFXHUwOTQ3XHUwOTMwXHUwOTNFIFx1MDkzOFx1MDkwMlx1MDkzNVx1MDk0N1x1MDkyNlx1MDkyOFx1MDkzNlx1MDk0MFx1MDkzMlx1MDkyNFx1MDkzRScsXG4gICAgY2FtRm92TGFiZWw6ICdcdTA5MTVcdTA5NERcdTA5MkZcdTA5M0VcdTA5MkVcdTA5NDdcdTA5MzBcdTA5M0UgXHUwOTI2XHUwOTQzXHUwOTM3XHUwOTREXHUwOTFGXHUwOTNGIChGT1YpJyxcbiAgICB0cmFmZmljTGFiZWw6ICdcdTA5MzVcdTA5M0ZcdTA5MkFcdTA5MzBcdTA5NDBcdTA5MjQgXHUwOTFGXHUwOTREXHUwOTMwXHUwOTNFXHUwOTJCXHUwOTNGXHUwOTE1IFx1MDkxOFx1MDkyOFx1MDkyNFx1MDk0RFx1MDkzNScsXG4gICAgdHJhZmZpY19vZmY6ICdcdTA5MkNcdTA5MjhcdTA5NERcdTA5MjYnLFxuICAgIHRyYWZmaWNfbG93OiAnXHUwOTE1XHUwOTJFJyxcbiAgICB0cmFmZmljX21lZGl1bTogJ1x1MDkyRVx1MDkyN1x1MDk0RFx1MDkyRlx1MDkyRScsXG4gICAgdHJhZmZpY19oaWdoOiAnXHUwOTA5XHUwOTFBXHUwOTREXHUwOTFBJyxcbiAgICB3ZWF0aGVyTGFiZWw6ICdcdTA5MkFcdTA5MzlcdTA5M0VcdTA5MjFcdTA5NDAgXHUwOTJFXHUwOTRDXHUwOTM4XHUwOTJFJyxcbiAgICB0aW1lTGFiZWw6ICdcdTA5MzhcdTA5MkVcdTA5MkYnLFxuICAgIGxhbmdMYWJlbDogJ1x1MDkyRFx1MDkzRVx1MDkzN1x1MDkzRSAvIExhbmd1YWdlJyxcbiAgICBhdXRvOiAnXHUwOTA1XHUwOTFGXHUwOTRCXHUwOTJFXHUwOTQ3XHUwOTFGXHUwOTNGXHUwOTE1JyxcbiAgICBtYW51YWw6ICdcdTA5MkVcdTA5NERcdTA5MkZcdTA5M0VcdTA5MjhcdTA5NDFcdTA5MDVcdTA5MzInLFxuICAgIGJ1dHRvbnM6ICdcdTA5MjZcdTA5M0VcdTA5MkZcdTA5M0VcdTA5MDEgLyBcdTA5MkNcdTA5M0VcdTA5MkZcdTA5M0VcdTA5MDEgXHUwOTJDXHUwOTFGXHUwOTI4JyxcbiAgICB3aGVlbDogJ1x1MDkzOFx1MDk0RFx1MDkxRlx1MDkzRlx1MDkyRlx1MDkzMFx1MDkzRlx1MDkxOSBcdTA5MzlcdTA5NERcdTA5MzVcdTA5M0ZcdTA5MzInLFxuICAgIG9uOiAnXHUwOTE2XHUwOTQxXHUwOTMyXHUwOTNFJyxcbiAgICBvZmY6ICdcdTA5MkNcdTA5MjhcdTA5NERcdTA5MjYnLFxuICAgIGNsb3NlOiAnXHUwOTJDXHUwOTI4XHUwOTREXHUwOTI2IFx1MDkxN1x1MDkzMFx1MDk0RFx1MDkyOFx1MDk0MVx1MDkzOVx1MDk0Qlx1MDkzOFx1MDk0RCcsXG4gICAgZmFyZUNvbGxlY3RlZDogJ1x1MDkyRFx1MDkzRVx1MDkyMVx1MDkzRSBcdTA5MDlcdTA5MjBcdTA5NERcdTA5MkZcdTA5NEIhJyxcbiAgICB3ZWxjb21lQW5ub3VuY2VtZW50OiAnXHUwOTI4XHUwOTJFXHUwOTM4XHUwOTREXHUwOTE1XHUwOTNFXHUwOTMwIFx1MDkyRlx1MDkzRVx1MDkyNFx1MDk0RFx1MDkzMFx1MDk0MSBcdTA5MkVcdTA5MzlcdTA5M0VcdTA5MjhcdTA5NDFcdTA5MkRcdTA5M0VcdTA5MzVcdTA5MzlcdTA5MzBcdTA5NDIsIFx1MDkxNVx1MDk0M1x1MDkyQVx1MDkyRlx1MDkzRSBcdTA5MzhcdTA5M0ZcdTA5MUYgXHUwOTJDXHUwOTQ3XHUwOTMyXHUwOTREXHUwOTFGIFx1MDkyQ1x1MDkzRVx1MDkwMVx1MDkyN1x1MDk0RFx1MDkyOFx1MDk0MVx1MDkzOVx1MDk0Qlx1MDkzOFx1MDk0RFx1MDk2NCcsXG4gICAgbmV4dFN0b3BBbm5vdW5jZW1lbnQ6ICdcdTA5MDVcdTA5MzBcdTA5NERcdTA5MTVcdTA5NEIgXHUwOTM4XHUwOTREXHUwOTFGXHUwOTJBIFx1MDkyOFx1MDkxQ1x1MDkzRlx1MDkxNVx1MDk0OCBcdTA5MDZcdTA5MEZcdTA5MTVcdTA5NEIgXHUwOTFCXHUwOTY0IFx1MDkxNVx1MDk0M1x1MDkyQVx1MDkyRlx1MDkzRSBcdTA5MjRcdTA5MkZcdTA5M0VcdTA5MzAgXHUwOTM5XHUwOTQxXHUwOTI4XHUwOTQxXHUwOTM5XHUwOTRCXHUwOTM4XHUwOTREXHUwOTY0JyxcbiAgICBkYW5nZXJBbm5vdW5jZW1lbnQ6ICdcdTA5MkNcdTA5M0ZcdTA5MzhcdTA5NERcdTA5MjRcdTA5M0VcdTA5MzBcdTA5NDggXHUwOTFBXHUwOTMyXHUwOTNFXHUwOTA5XHUwOTI4XHUwOTQxXHUwOTM5XHUwOTRCXHUwOTM4XHUwOTREIFx1MDkyNlx1MDkzRVx1MDkwNywgXHUwOTJDXHUwOTNFXHUwOTFGXHUwOTRCIFx1MDkwNVx1MDkyQVx1MDk0RFx1MDkyMFx1MDk0RFx1MDkyRlx1MDkzRVx1MDkzMFx1MDk0QiBcdTA5MUIhJyxcbiAgICBib2FyZGluZ0Fubm91bmNlbWVudDogJ1x1MDkwNlx1MDkwOVx1MDkyOFx1MDk0MVx1MDkzOVx1MDk0Qlx1MDkzOFx1MDk0RCBcdTA5MDZcdTA5MDlcdTA5MjhcdTA5NDFcdTA5MzlcdTA5NEJcdTA5MzhcdTA5NEQhIFx1MDkzOFx1MDkzRlx1MDkxRiBcdTA5MTZcdTA5M0VcdTA5MzJcdTA5NDAgXHUwOTFCLCBcdTA5MUJcdTA5M0ZcdTA5MUZcdTA5NEIgXHUwOTFBXHUwOTIyXHUwOTREXHUwOTI4XHUwOTQxXHUwOTM5XHUwOTRCXHUwOTM4XHUwOTREIScsXG4gICAgbmVlZENsdXRjaE1zZzogJ1x1MDkyRVx1MDk0RFx1MDkyRlx1MDkzRVx1MDkyOFx1MDk0MVx1MDkwNVx1MDkzMiBcdTA5MTdcdTA5M0ZcdTA5MkZcdTA5MzAgXHUwOTJDXHUwOTI2XHUwOTMyXHUwOTREXHUwOTI4IFx1MDkxNVx1MDk0RFx1MDkzMlx1MDkxQSAoU2hpZnQpIFx1MDkyNVx1MDkzRlx1MDkxQVx1MDk0RFx1MDkyOFx1MDk0MVx1MDkzOVx1MDk0Qlx1MDkzOFx1MDk0RCEnLFxuICAgIGJhZFNoaWZ0TXNnOiAnXHUwOTJGXHUwOTRCIFx1MDkxN1x1MDkzRlx1MDkyRlx1MDkzMCBcdTA5MzJcdTA5MTdcdTA5M0VcdTA5MDlcdTA5MjggXHUwOTE3XHUwOTI0XHUwOTNGIFx1MDkxNVx1MDkyRSBcdTA5MTdcdTA5MzBcdTA5NERcdTA5MjhcdTA5NDFcdTA5MzlcdTA5NEJcdTA5MzhcdTA5NEQhJyxcbiAgICB5aWVsZEJyaWRnZU1zZzogJ1x1MDkwRlx1MDkxNVx1MDkyNFx1MDkzMFx1MDk0RFx1MDkyQlx1MDk0MCBcdTA5MzhcdTA5M0VcdTA5MDFcdTA5MThcdTA5NDFcdTA5MzBcdTA5NEIgXHUwOTJBXHUwOTQxXHUwOTMyIFx1MjAxNCBcdTA5MzVcdTA5M0ZcdTA5MkFcdTA5MzBcdTA5NDBcdTA5MjQgXHUwOTE3XHUwOTNFXHUwOTIxXHUwOTQwXHUwOTMyXHUwOTNFXHUwOTA4IFx1MDkyQ1x1MDkzRVx1MDkxRlx1MDk0QiBcdTA5MjZcdTA5M0ZcdTA5MjhcdTA5NDFcdTA5MzlcdTA5NEJcdTA5MzhcdTA5NEQhJyxcbiAgICB0cmFmZmljQ29sbGlzaW9uTXNnOiAnXHUwOTM1XHUwOTNGXHUwOTJBXHUwOTMwXHUwOTQwXHUwOTI0IFx1MDkxN1x1MDkzRVx1MDkyMVx1MDk0MFx1MDkzOFx1MDkwMVx1MDkxNyBcdTA5MjBcdTA5MTVcdTA5NERcdTA5MTVcdTA5MzAhIFx1MDkwNlx1MDkyQlx1MDk0RFx1MDkyOFx1MDk0QiBcdTA5MzJcdTA5NDdcdTA5MjhcdTA5MkVcdTA5M0UgXHUwOTFBXHUwOTMyXHUwOTNFXHUwOTA5XHUwOTI4XHUwOTQxXHUwOTM5XHUwOTRCXHUwOTM4XHUwOTREIScsXG4gICAgc3BlZWRMaW1pdExhYmVsOiAnXHUwOTM4XHUwOTQwXHUwOTJFXHUwOTNFJyxcbiAgICBjYXBhY2l0eTogJ1x1MDkzOFx1MDkzRlx1MDkxRicsXG4gICAgdG9ycXVlOiAnXHUwOTM2XHUwOTE1XHUwOTREXHUwOTI0XHUwOTNGJyxcbiAgICBvZmZyb2FkOiAnXHUwOTA1XHUwOTJCLVx1MDkzMFx1MDk0Qlx1MDkyMScsXG4gICAgZGlmZmljdWx0eTogJ1x1MDkxNVx1MDkyMFx1MDkzRlx1MDkyOFx1MDkzRVx1MDkwNycsXG4gICAgc3RvcHM6ICdcdTA5MzhcdTA5NERcdTA5MUZcdTA5MkEnLFxuICB9LFxufTtcblxuZXhwb3J0IGZ1bmN0aW9uIHQobGFuZzogTGFuZ0NvZGUsIGtleTogSTE4bktleSk6IHN0cmluZyB7XG4gIHJldHVybiBTVFJJTkdTW2xhbmddW2tleV0gPz8gU1RSSU5HUy5lbltrZXldID8/IGtleTtcbn1cbiIsICIvLyBTaGltIGV4dHJhY3RlZCBmcm9tIHNoaXBwZWQgYnVuZGxlIChwaWxsb3dmb3J0IHdlYi1raXQgYXVkaW8pXG5mdW5jdGlvbiBjbGFtcDAxKHYpIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleSkge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGUoa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09IFwiYm9vbGVhblwiID8gdmFsIDogbnVsbDtcbn1cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleSwgbXV0ZWQpIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5mdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zID0ge30pIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG4gIGxldCBjdHggPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbiA9IG51bGw7XG4gIGxldCBiZ21HYWluID0gbnVsbDtcbiAgbGV0IHNmeEdhaW4gPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG4gIGNvbnN0IHJhd0J5dGVzID0gLyogQF9fUFVSRV9fICovIG5ldyBNYXAoKTtcbiAgY29uc3QgZGVjb2RlZCA9IC8qIEBfX1BVUkVfXyAqLyBuZXcgTWFwKCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IC8qIEBfX1BVUkVfXyAqLyBuZXcgTWFwKCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gLyogQF9fUFVSRV9fICovIG5ldyBTZXQoKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSAvKiBAX19QVVJFX18gKi8gbmV3IE1hcCgpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSAvKiBAX19QVVJFX18gKi8gbmV3IE1hcCgpO1xuICBsZXQgY3VycmVudEJnbSA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9IG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/PyAoKCkgPT4ge1xuICAgICAgY29uc3QgQXVkaW9DdHggPSBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/PyBnbG9iYWxUaGlzLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcihcIkF1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZVwiKTtcbiAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsKSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsKSB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdDIgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odDIpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdDIpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQyICsgZmFkZU1zIC8gMWUzKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQyICsgZmFkZU1zIC8gMWUzKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgIH1cbiAgfVxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGdlbikge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09IFwic3VzcGVuZGVkXCIpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHsga2V5LCBvcHRzIH07XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0MiA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdDIpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0MiArIGZhZGVNcyAvIDFlMyk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7IGtleSwgc291cmNlLCBnYWluIH07XG4gICAgfSk7XG4gIH1cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSBcInN1c3BlbmRlZFwiKSB7XG4gICAgICBwZW5kaW5nQmdtID0geyBrZXk6IGtleU9yVXJsLCBvcHRzIH07XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSBcInN1c3BlbmRlZFwiKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gXCJydW5uaW5nXCIpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3QgeyBrZXksIG9wdHMgfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gZ2xvYmFsVGhpcy53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoXCJwb2ludGVyZG93blwiLCBvbkdlc3R1cmUsIHsgc2lnbmFsOiBhYm9ydC5zaWduYWwgfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoXCJrZXlkb3duXCIsIG9uR2VzdHVyZSwgeyBzaWduYWw6IGFib3J0LnNpZ25hbCB9KTtcbiAgfVxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7IGxvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKSB9O1xuICAgICAgY29uc3QgbG9hZGVkID0gW107XG4gICAgICBjb25zdCBmYWlsZWQgPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSlcbiAgICAgICk7XG4gICAgICByZXR1cm4geyBsb2FkZWQsIGZhaWxlZCB9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09IFwic3VzcGVuZGVkXCIgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdDIgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHZvaWQgMCAmJiB0MiAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQyKTtcbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID0gaml0dGVyID4gMCA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHtcbiAgICAgIH0pO1xuICAgIH1cbiAgfTtcbn1cblxuZXhwb3J0IHsgY3JlYXRlQXVkaW8gfTtcbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbywgdHlwZSBBdWRpb01hbmFnZXIgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcbmltcG9ydCB0eXBlIHsgV2VhdGhlclR5cGUgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNsYXNzIEJ1c0F1ZGlvU3lzdGVtIHtcbiAgcHJpdmF0ZSBhdWRpbzogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGxvYWRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGVuZ2luZVN0YXJ0ZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBlbmdpbmVPc2MxOiBPc2NpbGxhdG9yTm9kZSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGVuZ2luZU9zYzI6IE9zY2lsbGF0b3JOb2RlIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZW5naW5lR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBlbmdpbmVGaWx0ZXI6IEJpcXVhZEZpbHRlck5vZGUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSByYWluR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSByYWluRmlsdGVyOiBCaXF1YWRGaWx0ZXJOb2RlIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgd2luZEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbGFzdFZvaWNlVGltZSA9IDA7XG5cbiAgY29uc3RydWN0b3IoYmdtVm9sID0gMC40NSwgc2Z4Vm9sID0gMC44KSB7XG4gICAgdGhpcy5hdWRpbyA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogYmdtVm9sLFxuICAgICAgc2Z4Vm9sdW1lOiBzZnhWb2wsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ2hpbWFsYXlhbl9idXNfbXV0ZScsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDgwLFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgaW5pdCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmxvYWRlZCA9IHRydWU7XG4gICAgYXdhaXQgdGhpcy5hdWRpby5sb2FkKHtcbiAgICAgIGJnbTogJ2Fzc2V0cy9hdWRpby9oaW1hbGF5YW5fYmdtLm1wMycsXG4gICAgICBob3JuOiAnYXNzZXRzL2F1ZGlvL3NmeF9ob3JuLndhdicsXG4gICAgICBnZWFyOiAnYXNzZXRzL2F1ZGlvL3NmeF9nZWFyLndhdicsXG4gICAgICBkb29yOiAnYXNzZXRzL2F1ZGlvL3NmeF9kb29yLndhdicsXG4gICAgICBjcmFzaDogJ2Fzc2V0cy9hdWRpby9zZnhfY3Jhc2gud2F2JyxcbiAgICAgIGNhc2g6ICdhc3NldHMvYXVkaW8vc2Z4X2Nhc2gud2F2JyxcbiAgICAgIGNsaWNrOiAnYXNzZXRzL2F1ZGlvL3NmeF9jbGljay53YXYnLFxuICAgICAgYnJha2U6ICdhc3NldHMvYXVkaW8vc2Z4X2JyYWtlLndhdicsXG4gICAgICB2b193ZWxjb21lOiAnYXNzZXRzL2F1ZGlvL3ZvX3dlbGNvbWUubXAzJyxcbiAgICAgIHZvX25leHRfc3RvcDogJ2Fzc2V0cy9hdWRpby92b19uZXh0X3N0b3AubXAzJyxcbiAgICAgIHZvX2ZhcmU6ICdhc3NldHMvYXVkaW8vdm9fZmFyZS5tcDMnLFxuICAgICAgdm9fZGFuZ2VyOiAnYXNzZXRzL2F1ZGlvL3ZvX2Rhbmdlci5tcDMnLFxuICAgICAgdm9fYm9hcmRpbmc6ICdhc3NldHMvYXVkaW8vdm9fYm9hcmRpbmcubXAzJyxcbiAgICAgIHZvX2hlYWRsaWdodHM6ICdhc3NldHMvYXVkaW8vdm9faGVhZGxpZ2h0cy5tcDMnLFxuICAgIH0pO1xuICB9XG5cbiAgdW5sb2NrQW5kU3RhcnQoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjcyLCBmYWRlTXM6IDYwMCB9KTtcbiAgICB0aGlzLnN0YXJ0RW5naW5lU3ludGgoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3RhcnRFbmdpbmVTeW50aCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5lbmdpbmVTdGFydGVkKSByZXR1cm47XG4gICAgY29uc3QgY3R4ID0gdGhpcy5hdWRpby5jb250ZXh0O1xuICAgIGNvbnN0IHNmeEJ1cyA9IHRoaXMuYXVkaW8uc2Z4R2FpbjtcbiAgICBpZiAoIWN0eCB8fCAhc2Z4QnVzKSByZXR1cm47XG4gICAgdGhpcy5lbmdpbmVTdGFydGVkID0gdHJ1ZTtcblxuICAgIGNvbnN0IGZpbHRlciA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICBmaWx0ZXIudHlwZSA9ICdsb3dwYXNzJztcbiAgICBmaWx0ZXIuZnJlcXVlbmN5LnZhbHVlID0gMTgwO1xuICAgIGZpbHRlci5RLnZhbHVlID0gMi40O1xuXG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgZ2Fpbi5nYWluLnZhbHVlID0gMC4wO1xuXG4gICAgY29uc3Qgb3NjMSA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgb3NjMS50eXBlID0gJ3Nhd3Rvb3RoJztcbiAgICBvc2MxLmZyZXF1ZW5jeS52YWx1ZSA9IDQwO1xuXG4gICAgY29uc3Qgb3NjMiA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgb3NjMi50eXBlID0gJ3RyaWFuZ2xlJztcbiAgICBvc2MyLmZyZXF1ZW5jeS52YWx1ZSA9IDgwO1xuXG4gICAgb3NjMS5jb25uZWN0KGZpbHRlcik7XG4gICAgb3NjMi5jb25uZWN0KGZpbHRlcik7XG4gICAgZmlsdGVyLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KHNmeEJ1cyk7XG4gICAgb3NjMS5zdGFydCgpO1xuICAgIG9zYzIuc3RhcnQoKTtcblxuICAgIHRoaXMuZW5naW5lT3NjMSA9IG9zYzE7XG4gICAgdGhpcy5lbmdpbmVPc2MyID0gb3NjMjtcbiAgICB0aGlzLmVuZ2luZUZpbHRlciA9IGZpbHRlcjtcbiAgICB0aGlzLmVuZ2luZUdhaW4gPSBnYWluO1xuXG4gICAgLy8gU2hhcmVkIG5vaXNlIGJ1ZmZlciBmb3IgcmFpbiwgdGlyZSBmcmljdGlvbiAmIEhpbWFsYXlhbiBtb3VudGFpbiB3aW5kL3JpdmVyIGFtYmllbmNlXG4gICAgY29uc3QgYnVmTGVuID0gY3R4LnNhbXBsZVJhdGUgKiAyO1xuICAgIGNvbnN0IG5vaXNlQnVmID0gY3R4LmNyZWF0ZUJ1ZmZlcigxLCBidWZMZW4sIGN0eC5zYW1wbGVSYXRlKTtcbiAgICBjb25zdCBkYXRhID0gbm9pc2VCdWYuZ2V0Q2hhbm5lbERhdGEoMCk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBidWZMZW47IGkrKykge1xuICAgICAgZGF0YVtpXSA9IE1hdGgucmFuZG9tKCkgKiAyIC0gMTtcbiAgICB9XG5cbiAgICAvLyBSYWluIC8gdGlyZSBzdXJmYWNlIGZyaWN0aW9uIGJlZFxuICAgIGNvbnN0IG5vaXNlU3JjID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgIG5vaXNlU3JjLmJ1ZmZlciA9IG5vaXNlQnVmO1xuICAgIG5vaXNlU3JjLmxvb3AgPSB0cnVlO1xuXG4gICAgY29uc3QgcmFpbkZpbHRlciA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICByYWluRmlsdGVyLnR5cGUgPSAnYmFuZHBhc3MnO1xuICAgIHJhaW5GaWx0ZXIuZnJlcXVlbmN5LnZhbHVlID0gOTUwO1xuICAgIHJhaW5GaWx0ZXIuUS52YWx1ZSA9IDAuNjU7XG5cbiAgICBjb25zdCByR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgckdhaW4uZ2Fpbi52YWx1ZSA9IDAuMDtcblxuICAgIG5vaXNlU3JjLmNvbm5lY3QocmFpbkZpbHRlcik7XG4gICAgcmFpbkZpbHRlci5jb25uZWN0KHJHYWluKTtcbiAgICByR2Fpbi5jb25uZWN0KHNmeEJ1cyk7XG4gICAgbm9pc2VTcmMuc3RhcnQoKTtcbiAgICB0aGlzLnJhaW5GaWx0ZXIgPSByYWluRmlsdGVyO1xuICAgIHRoaXMucmFpbkdhaW4gPSByR2FpbjtcblxuICAgIC8vIE1vdW50YWluIHdpbmQgJiByaXZlciBydXNoaW5nIGFtYmllbmNlXG4gICAgY29uc3Qgd2luZFNyYyA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICB3aW5kU3JjLmJ1ZmZlciA9IG5vaXNlQnVmO1xuICAgIHdpbmRTcmMubG9vcCA9IHRydWU7XG5cbiAgICBjb25zdCB3aW5kRmlsdGVyID0gY3R4LmNyZWF0ZUJpcXVhZEZpbHRlcigpO1xuICAgIHdpbmRGaWx0ZXIudHlwZSA9ICdsb3dwYXNzJztcbiAgICB3aW5kRmlsdGVyLmZyZXF1ZW5jeS52YWx1ZSA9IDM0MDtcbiAgICB3aW5kRmlsdGVyLlEudmFsdWUgPSAxLjI7XG5cbiAgICBjb25zdCB3R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgd0dhaW4uZ2Fpbi52YWx1ZSA9IDAuMDtcblxuICAgIHdpbmRTcmMuY29ubmVjdCh3aW5kRmlsdGVyKTtcbiAgICB3aW5kRmlsdGVyLmNvbm5lY3Qod0dhaW4pO1xuICAgIHdHYWluLmNvbm5lY3Qoc2Z4QnVzKTtcbiAgICB3aW5kU3JjLnN0YXJ0KCk7XG4gICAgdGhpcy53aW5kR2FpbiA9IHdHYWluO1xuICB9XG5cbiAgdXBkYXRlRW5naW5lKFxuICAgIHJwbTogbnVtYmVyLFxuICAgIHRocm90dGxlOiBudW1iZXIsXG4gICAgc3BlZWRLbWg6IG51bWJlcixcbiAgICBpc0VsZWN0cmljOiBib29sZWFuLFxuICAgIGVuZ2luZVBpdGNoOiBudW1iZXIsXG4gICAgd2VhdGhlcjogV2VhdGhlclR5cGUsXG4gICAgbmVhclJpdmVyOiBib29sZWFuLFxuICAgIGFjdGl2ZTogYm9vbGVhblxuICApOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmF1ZGlvLmNvbnRleHQ7XG4gICAgaWYgKCFjdHggfHwgIXRoaXMuZW5naW5lT3NjMSB8fCAhdGhpcy5lbmdpbmVPc2MyIHx8ICF0aGlzLmVuZ2luZUdhaW4gfHwgIXRoaXMuZW5naW5lRmlsdGVyKSByZXR1cm47XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGlmICghYWN0aXZlKSB7XG4gICAgICB0aGlzLmVuZ2luZUdhaW4uZ2Fpbi5zZXRUYXJnZXRBdFRpbWUoMCwgbm93LCAwLjEyKTtcbiAgICAgIGlmICh0aGlzLnJhaW5HYWluKSB0aGlzLnJhaW5HYWluLmdhaW4uc2V0VGFyZ2V0QXRUaW1lKDAsIG5vdywgMC4xNSk7XG4gICAgICBpZiAodGhpcy53aW5kR2FpbikgdGhpcy53aW5kR2Fpbi5nYWluLnNldFRhcmdldEF0VGltZSgwLCBub3csIDAuMTUpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IHJwbU5vcm0gPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCAocnBtIC0gNjUwKSAvIDI2MDApKTtcbiAgICBjb25zdCBiYXNlRnJlcSA9IChpc0VsZWN0cmljID8gMTE1ICsgcnBtTm9ybSAqIDM0MCA6IDMyICsgcnBtTm9ybSAqIDk0KSAqIGVuZ2luZVBpdGNoO1xuICAgIHRoaXMuZW5naW5lT3NjMS5mcmVxdWVuY3kuc2V0VGFyZ2V0QXRUaW1lKGJhc2VGcmVxLCBub3csIDAuMDYpO1xuICAgIHRoaXMuZW5naW5lT3NjMi5mcmVxdWVuY3kuc2V0VGFyZ2V0QXRUaW1lKGJhc2VGcmVxICogKGlzRWxlY3RyaWMgPyAxLjUgOiAyLjAyKSwgbm93LCAwLjA2KTtcbiAgICB0aGlzLmVuZ2luZUZpbHRlci5mcmVxdWVuY3kuc2V0VGFyZ2V0QXRUaW1lKFxuICAgICAgaXNFbGVjdHJpYyA/IDM4MCArIHJwbU5vcm0gKiA2NTAgOiAxMTUgKyBycG1Ob3JtICogNDMwICsgdGhyb3R0bGUgKiAxOTAsXG4gICAgICBub3csXG4gICAgICAwLjA4XG4gICAgKTtcbiAgICBjb25zdCB0YXJnZXRHYWluID0gaXNFbGVjdHJpYyA/IDAuMDQgKyBycG1Ob3JtICogMC4wNTUgOiAwLjA3NSArIHRocm90dGxlICogMC4wODUgKyBycG1Ob3JtICogMC4wNjtcbiAgICB0aGlzLmVuZ2luZUdhaW4uZ2Fpbi5zZXRUYXJnZXRBdFRpbWUodGFyZ2V0R2Fpbiwgbm93LCAwLjA4KTtcblxuICAgIGlmICh0aGlzLnJhaW5HYWluICYmIHRoaXMucmFpbkZpbHRlcikge1xuICAgICAgY29uc3QgaXNIZWF2eSA9IHdlYXRoZXIgPT09ICdoZWF2eV9yYWluJztcbiAgICAgIGNvbnN0IGlzTGlnaHQgPSB3ZWF0aGVyID09PSAnbGlnaHRfcmFpbic7XG4gICAgICBjb25zdCByYWluQW10ID0gaXNIZWF2eSA/IDAuMTEgOiBpc0xpZ2h0ID8gMC4wNTUgOiB3ZWF0aGVyID09PSAnc25vdycgPyAwLjAyOCA6IDA7XG4gICAgICBjb25zdCByb2FkTm9pc2UgPSBNYXRoLm1pbigwLjA4NSwgKHNwZWVkS21oIC8gOTUpICogMC4wNTUpO1xuICAgICAgdGhpcy5yYWluRmlsdGVyLmZyZXF1ZW5jeS5zZXRUYXJnZXRBdFRpbWUoaXNIZWF2eSA/IDEyNTAgOiA4ODAsIG5vdywgMC4yKTtcbiAgICAgIHRoaXMucmFpbkdhaW4uZ2Fpbi5zZXRUYXJnZXRBdFRpbWUocm9hZE5vaXNlICsgcmFpbkFtdCwgbm93LCAwLjIpO1xuICAgIH1cblxuICAgIGlmICh0aGlzLndpbmRHYWluKSB7XG4gICAgICBjb25zdCB3aW5kQmFzZSA9IDAuMDIyICsgKHNwZWVkS21oIC8gMTEwKSAqIDAuMDMyICsgKG5lYXJSaXZlciA/IDAuMDY1IDogMCkgKyAod2VhdGhlciA9PT0gJ3Nub3cnID8gMC4wMyA6IDApO1xuICAgICAgdGhpcy53aW5kR2Fpbi5nYWluLnNldFRhcmdldEF0VGltZSh3aW5kQmFzZSwgbm93LCAwLjI1KTtcbiAgICB9XG4gIH1cblxuICBwbGF5SG9ybihyYXRlID0gMS4wKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdob3JuJywgeyB2b2x1bWU6IDAuOSwgcmF0ZSwgbWluR2FwTXM6IDM4MCB9KTtcbiAgfVxuXG4gIHBsYXlHZWFyKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnZ2VhcicsIHsgdm9sdW1lOiAwLjY1LCBqaXR0ZXI6IDAuMDYsIG1pbkdhcE1zOiAxMjAgfSk7XG4gIH1cblxuICBwbGF5QnJha2VIaXNzKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnYnJha2UnLCB7IHZvbHVtZTogMC41NSwgaml0dGVyOiAwLjA4LCBtaW5HYXBNczogNjUwIH0pO1xuICB9XG5cbiAgcGxheURvb3IoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdkb29yJywgeyB2b2x1bWU6IDAuNzUsIG1pbkdhcE1zOiAzMDAgfSk7XG4gIH1cblxuICBwbGF5Q3Jhc2goaW50ZW5zaXR5ID0gMSk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnY3Jhc2gnLCB7IHZvbHVtZTogTWF0aC5taW4oMSwgMC40NSArIGludGVuc2l0eSAqIDAuNTUpLCBqaXR0ZXI6IDAuMDgsIG1pbkdhcE1zOiAyODAgfSk7XG4gIH1cblxuICBwbGF5Q2FzaCgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2Nhc2gnLCB7IHZvbHVtZTogMC44NSwgbWluR2FwTXM6IDI1MCB9KTtcbiAgfVxuXG4gIHBsYXlDbGljaygpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2NsaWNrJywgeyB2b2x1bWU6IDAuNSwgbWluR2FwTXM6IDYwIH0pO1xuICB9XG5cbiAgcGxheVZvaWNlKFxuICAgIGtleTogJ3ZvX3dlbGNvbWUnIHwgJ3ZvX25leHRfc3RvcCcgfCAndm9fZmFyZScgfCAndm9fZGFuZ2VyJyB8ICd2b19ib2FyZGluZycgfCAndm9faGVhZGxpZ2h0cydcbiAgKTogdm9pZCB7XG4gICAgY29uc3Qgbm93ID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgaWYgKG5vdyAtIHRoaXMubGFzdFZvaWNlVGltZSA8IDM1MDApIHJldHVybjtcbiAgICB0aGlzLmxhc3RWb2ljZVRpbWUgPSBub3c7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KGtleSwgeyB2b2x1bWU6IDAuOTUsIG1pbkdhcE1zOiAyMDAwIH0pO1xuICB9XG5cbiAgc2V0Vm9sdW1lcyhiZ206IG51bWJlciwgc2Z4OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnNldEJnbVZvbHVtZShiZ20pO1xuICAgIHRoaXMuYXVkaW8uc2V0U2Z4Vm9sdW1lKHNmeCk7XG4gIH1cblxuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgfVxuXG4gIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuYXVkaW8uaXNNdXRlZCgpO1xuICB9XG5cbiAgc3VzcGVuZCgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLmNvbnRleHQ/LnN1c3BlbmQoKS5jYXRjaCgoKSA9PiB7fSk7XG4gIH1cblxuICByZXN1bWUoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5jb250ZXh0Py5yZXN1bWUoKS5jYXRjaCgoKSA9PiB7fSk7XG4gIH1cbn1cbiIsICJpbXBvcnQgKiBhcyBUSFJFRSBmcm9tICd0aHJlZSc7XG5pbXBvcnQgdHlwZSBSQVBJRVJfTlMgZnJvbSAnQGRpbWZvcmdlL3JhcGllcjNkLWNvbXBhdCc7XG5pbXBvcnQgdHlwZSB7IEJyaWRnZVR5cGUsIEdyYXBoaWNzUHJlc2V0LCBSb3V0ZVNwZWMsIFN1cmZhY2VUeXBlLCBXZWF0aGVyVHlwZSB9IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHsgcGluZ1BvbmcsIHdhbGtQb3NlIH0gZnJvbSAnLi9ucGMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJvdXRlU2FtcGxlIHtcbiAgczogbnVtYmVyO1xuICB0OiBudW1iZXI7XG4gIHBvaW50OiBUSFJFRS5WZWN0b3IzO1xuICB0YW5nZW50OiBUSFJFRS5WZWN0b3IzO1xuICByaWdodDogVEhSRUUuVmVjdG9yMztcbiAgbGF0ZXJhbE9mZnNldDogbnVtYmVyO1xuICBncmFkZURlZzogbnVtYmVyO1xuICBzdXJmYWNlOiBTdXJmYWNlVHlwZTtcbiAgcm9hZEhhbGZXaWR0aDogbnVtYmVyO1xuICBzcGVlZExpbWl0S21oOiBudW1iZXI7XG4gIGlzU2luZ2xlTGFuZUJyaWRnZTogYm9vbGVhbjtcbiAgaW5Qb3Rob2xlOiBib29sZWFuO1xufVxuXG4vKiogQSByb2Fkc2lkZSB2aWxsYWdlcjogYSBjbG9uZWQgZmlndXJlIHdpdGggcGl2b3RzIGZvciBpdHMgbGVncyBhbmQgYXJtcywgcGFjaW5nIGFsb25nIHRoZSBzaG91bGRlci4gKi9cbmludGVyZmFjZSBWaWxsYWdlciB7XG4gIHJvb3Q6IFRIUkVFLk9iamVjdDNEO1xuICBoaXBMOiBUSFJFRS5PYmplY3QzRDtcbiAgaGlwUjogVEhSRUUuT2JqZWN0M0Q7XG4gIHNoTDogVEhSRUUuT2JqZWN0M0Q7XG4gIHNoUjogVEhSRUUuT2JqZWN0M0Q7XG4gIHBvaW50OiBUSFJFRS5WZWN0b3IzO1xuICB0YW5nZW50OiBUSFJFRS5WZWN0b3IzO1xuICByaWdodDogVEhSRUUuVmVjdG9yMztcbiAgbGF0ZXJhbDogbnVtYmVyO1xuICBzcGVlZDogbnVtYmVyO1xuICByYW5nZTogbnVtYmVyO1xuICBkaXN0YW5jZTogbnVtYmVyO1xufVxuXG4vKiogVmlsbGFnZXJzIGFyZSBhbmltYXRlZCBhbmQgc2hvd24gb25seSB3aXRoaW4gdGhpcyBkaXN0YW5jZSBvZiB0aGUgYnVzIChtZXRyZXMpLiAqL1xuY29uc3QgVklMTEFHRVJfVklFV19ESVNUX00gPSAxNjA7XG5jb25zdCBFWEhBVVNUX0lETEVfQ09MT1IgPSBuZXcgVEhSRUUuQ29sb3IoJyNhNWFiYjMnKTtcbmNvbnN0IEVYSEFVU1RfTE9BRF9DT0xPUiA9IG5ldyBUSFJFRS5Db2xvcignIzRiNGY1NicpO1xuXG5leHBvcnQgaW50ZXJmYWNlIEJyaWRnZVpvbmUge1xuICB0eXBlOiBCcmlkZ2VUeXBlO1xuICBzdGFydFM6IG51bWJlcjtcbiAgZW5kUzogbnVtYmVyO1xuICBzdGFydFQ6IG51bWJlcjtcbiAgZW5kVDogbnVtYmVyO1xuICBoYWxmV2lkdGg6IG51bWJlcjtcbiAgaXNTaW5nbGVMYW5lOiBib29sZWFuO1xuICBtaWRQb2ludDogVEhSRUUuVmVjdG9yMztcbiAgd2FybmVkOiBib29sZWFuO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEJ1c1N0b3Bab25lIHtcbiAgaW5kZXg6IG51bWJlcjtcbiAgbmFtZTogc3RyaW5nO1xuICBuYW1lTmU6IHN0cmluZztcbiAgczogbnVtYmVyO1xuICBwb3NpdGlvbjogVEhSRUUuVmVjdG9yMztcbiAgdGFuZ2VudDogVEhSRUUuVmVjdG9yMztcbiAgd2FpdGluZ0NvdW50OiBudW1iZXI7XG4gIHNlcnZlZDogYm9vbGVhbjtcbiAgYm9hcmRpbmdBbmltOiBudW1iZXI7IC8vIDAuLjEgd2hpbGUgcGFzc2VuZ2VycyB3YWxrIHRvd2FyZCBkb29yXG4gIHBheE1lc2hlczogVEhSRUUuT2JqZWN0M0RbXTtcbiAgcGF4SG9tZVBvczogVEhSRUUuVmVjdG9yM1tdO1xuICByaW5nTWVzaDogVEhSRUUuTWVzaDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQZXRyb2xQdW1wWm9uZSB7XG4gIHM6IG51bWJlcjtcbiAgcG9zaXRpb246IFRIUkVFLlZlY3RvcjM7XG4gIHJpbmdNZXNoOiBUSFJFRS5NZXNoO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIExhbmRzbGlkZVpvbmUge1xuICBzOiBudW1iZXI7XG4gIHBvc2l0aW9uOiBUSFJFRS5WZWN0b3IzO1xuICB3YXJuZWQ6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgV29ybGRUZXh0dXJlcyB7XG4gIGFzcGhhbHQ6IFRIUkVFLlRleHR1cmU7XG4gIGFzcGhhbHROb3JtYWw6IFRIUkVFLlRleHR1cmU7XG4gIGFzcGhhbHRSb3VnaDogVEhSRUUuVGV4dHVyZTtcbiAgZ3JhdmVsOiBUSFJFRS5UZXh0dXJlO1xuICBncmF2ZWxOb3JtYWw6IFRIUkVFLlRleHR1cmU7XG4gIGdyYXZlbFJvdWdoOiBUSFJFRS5UZXh0dXJlO1xuICBicm9rZW46IFRIUkVFLlRleHR1cmU7XG4gIHNub3c6IFRIUkVFLlRleHR1cmU7XG4gIHRlcnJhaW46IFRIUkVFLlRleHR1cmU7XG4gIHRlcnJhaW5Ob3JtYWw6IFRIUkVFLlRleHR1cmU7XG4gIHRlcnJhaW5Sb3VnaDogVEhSRUUuVGV4dHVyZTtcbn1cblxuZnVuY3Rpb24gbXVsYmVycnkzMihzZWVkOiBudW1iZXIpOiAoKSA9PiBudW1iZXIge1xuICBsZXQgYSA9IHNlZWQgPj4+IDA7XG4gIHJldHVybiAoKSA9PiB7XG4gICAgYSB8PSAwO1xuICAgIGEgPSAoYSArIDB4NmQyYjc5ZjUpIHwgMDtcbiAgICBsZXQgdCA9IE1hdGguaW11bChhIF4gKGEgPj4+IDE1KSwgMSB8IGEpO1xuICAgIHQgPSAodCArIE1hdGguaW11bCh0IF4gKHQgPj4+IDcpLCA2MSB8IHQpKSBeIHQ7XG4gICAgcmV0dXJuICgodCBeICh0ID4+PiAxNCkpID4+PiAwKSAvIDQyOTQ5NjcyOTY7XG4gIH07XG59XG5cbmZ1bmN0aW9uIHJpZGdlTm9pc2UoeDogbnVtYmVyLCB6OiBudW1iZXIsIHNlZWQ6IG51bWJlcik6IG51bWJlciB7XG4gIGNvbnN0IG4xID0gMSAtIE1hdGguYWJzKE1hdGguc2luKHggKiAwLjAwODUgKyBzZWVkKSAqIE1hdGguY29zKHogKiAwLjAwNzUgLSBzZWVkICogMC43KSk7XG4gIGNvbnN0IG4yID0gMSAtIE1hdGguYWJzKE1hdGguc2luKHggKiAwLjAyMSAtIHogKiAwLjAxNyArIHNlZWQgKiAxLjkpKTtcbiAgY29uc3QgbjMgPSBNYXRoLnNpbih4ICogMC4wNDggKyB6ICogMC4wNDEpICogMC41ICsgMC41O1xuICByZXR1cm4gbjEgKiBuMSAqIDAuNTggKyBuMiAqIG4yICogMC4zMCArIG4zICogMC4xMjtcbn1cblxuZXhwb3J0IGNsYXNzIE5lcGFsV29ybGQge1xuICByZWFkb25seSBncm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICByZWFkb25seSByb3V0ZTogUm91dGVTcGVjO1xuICByZWFkb25seSBjdXJ2ZTogVEhSRUUuQ2F0bXVsbFJvbUN1cnZlMztcbiAgcmVhZG9ubHkgdG90YWxMZW5ndGg6IG51bWJlcjtcbiAgcmVhZG9ubHkgc2FtcGxlczoge1xuICAgIHM6IG51bWJlcjtcbiAgICB0OiBudW1iZXI7XG4gICAgcG9pbnQ6IFRIUkVFLlZlY3RvcjM7XG4gICAgdGFuZ2VudDogVEhSRUUuVmVjdG9yMztcbiAgICByaWdodDogVEhSRUUuVmVjdG9yMztcbiAgICBzdXJmYWNlOiBTdXJmYWNlVHlwZTtcbiAgICBncmFkZURlZzogbnVtYmVyO1xuICAgIHJvYWRIYWxmV2lkdGg6IG51bWJlcjtcbiAgICBzcGVlZExpbWl0S21oOiBudW1iZXI7XG4gICAgYnJpZGdlVHlwZTogQnJpZGdlVHlwZSB8IG51bGw7XG4gICAgaXNTaW5nbGVMYW5lQnJpZGdlOiBib29sZWFuO1xuICB9W10gPSBbXTtcblxuICByZWFkb25seSBidXNTdG9wczogQnVzU3RvcFpvbmVbXSA9IFtdO1xuICByZWFkb25seSBwZXRyb2xQdW1wczogUGV0cm9sUHVtcFpvbmVbXSA9IFtdO1xuICByZWFkb25seSBsYW5kc2xpZGVzOiBMYW5kc2xpZGVab25lW10gPSBbXTtcbiAgcmVhZG9ubHkgYnJpZGdlczogQnJpZGdlWm9uZVtdID0gW107XG4gIHJlYWRvbmx5IHBvdGhvbGVzUzogbnVtYmVyW10gPSBbXTtcbiAgYnJpZGdlTWlkUG9pbnQ6IFRIUkVFLlZlY3RvcjMgfCBudWxsID0gbnVsbDtcblxuICBwcml2YXRlIHJvYWRIYWxmV2lkdGg6IG51bWJlcjtcbiAgcHJpdmF0ZSBhc3BoYWx0TWF0OiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgcHJpdmF0ZSBncmF2ZWxNYXQ6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsO1xuICBwcml2YXRlIGJyb2tlbk1hdDogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWw7XG4gIHByaXZhdGUgc25vd01hdDogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWw7XG4gIHByaXZhdGUgdGVycmFpbk1hdDogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWw7XG4gIHByaXZhdGUgc2hhcmVkTWF0ZXJpYWxzOiBUSFJFRS5NYXRlcmlhbFtdID0gW107XG5cbiAgcHJpdmF0ZSB3YXRlclVuaWZvcm1zID0geyB1VGltZTogeyB2YWx1ZTogMCB9IH07XG4gIHByaXZhdGUgd2luZFVuaWZvcm1zID0geyB1VGltZTogeyB2YWx1ZTogMCB9IH07XG4gIHByaXZhdGUgc2t5VW5pZm9ybXMgPSB7XG4gICAgdVplbml0aDogeyB2YWx1ZTogbmV3IFRIUkVFLkNvbG9yKCcjMjA1MDhjJykgfSxcbiAgICB1SG9yaXpvbjogeyB2YWx1ZTogbmV3IFRIUkVFLkNvbG9yKCcjYjZkNGVjJykgfSxcbiAgICB1R3JvdW5kOiB7IHZhbHVlOiBuZXcgVEhSRUUuQ29sb3IoJyMyYzNjMzYnKSB9LFxuICAgIHVTdW5EaXI6IHsgdmFsdWU6IG5ldyBUSFJFRS5WZWN0b3IzKDAuNCwgMC43LCAwLjUpLm5vcm1hbGl6ZSgpIH0sXG4gICAgdVN1bkNvbG9yOiB7IHZhbHVlOiBuZXcgVEhSRUUuQ29sb3IoJyNmZmY0ZDgnKSB9LFxuICAgIHVOaWdodEZhY3RvcjogeyB2YWx1ZTogMC4wIH0sXG4gIH07XG4gIHByaXZhdGUgc2t5RG9tZSE6IFRIUkVFLk1lc2g7XG4gIHByaXZhdGUgY2xvdWRHcm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuXG4gIHByaXZhdGUgcmFpblBvaW50czogVEhSRUUuUG9pbnRzIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcmFpblBvc2l0aW9uczogRmxvYXQzMkFycmF5IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc25vd1BvaW50czogVEhSRUUuUG9pbnRzIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc25vd1Bvc2l0aW9uczogRmxvYXQzMkFycmF5IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHVzdFBvaW50czogVEhSRUUuUG9pbnRzIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHVzdFBvc2l0aW9uczogRmxvYXQzMkFycmF5IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHVzdFZlbG9jaXRpZXM6IEZsb2F0MzJBcnJheSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGR1c3RMaWZlOiBGbG9hdDMyQXJyYXkgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBkdXN0Q3Vyc29yID0gMDtcbiAgcHJpdmF0ZSBleGhhdXN0UG9pbnRzOiBUSFJFRS5Qb2ludHMgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBleGhhdXN0UG9zaXRpb25zOiBGbG9hdDMyQXJyYXkgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBleGhhdXN0VmVsb2NpdGllczogRmxvYXQzMkFycmF5IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZXhoYXVzdExpZmU6IEZsb2F0MzJBcnJheSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGV4aGF1c3RDdXJzb3IgPSAwO1xuICBwcml2YXRlIGV4aGF1c3RBY2MgPSAwO1xuICBwcml2YXRlIGV4aGF1c3RNYXQ6IFRIUkVFLlBvaW50c01hdGVyaWFsIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgdmlsbGFnZXJzOiBWaWxsYWdlcltdID0gW107XG5cbiAgcHJpdmF0ZSBjb2xsaWRlcnM6IFJBUElFUl9OUy5Db2xsaWRlcltdID0gW107XG4gIHByaXZhdGUgYm9kaWVzOiBSQVBJRVJfTlMuUmlnaWRCb2R5W10gPSBbXTtcbiAgcHJpdmF0ZSByYXBpZXJXb3JsZDogUkFQSUVSX05TLldvcmxkO1xuICBwcml2YXRlIFJBUElFUjogdHlwZW9mIFJBUElFUl9OUztcblxuICByZWFkb25seSBzdW5MaWdodDogVEhSRUUuRGlyZWN0aW9uYWxMaWdodDtcbiAgcmVhZG9ubHkgZmlsbExpZ2h0OiBUSFJFRS5EaXJlY3Rpb25hbExpZ2h0O1xuICByZWFkb25seSBoZW1pTGlnaHQ6IFRIUkVFLkhlbWlzcGhlcmVMaWdodDtcbiAgcHJpdmF0ZSBmb2c6IFRIUkVFLkZvZ0V4cDI7XG5cbiAgY29uc3RydWN0b3IoXG4gICAgc2NlbmU6IFRIUkVFLlNjZW5lLFxuICAgIFJBUElFUjogdHlwZW9mIFJBUElFUl9OUyxcbiAgICByYXBpZXJXb3JsZDogUkFQSUVSX05TLldvcmxkLFxuICAgIHJvdXRlOiBSb3V0ZVNwZWMsXG4gICAgdGV4dHVyZXM6IFdvcmxkVGV4dHVyZXMsXG4gICAgcHJvcHNHbHRmOiBUSFJFRS5Hcm91cCxcbiAgICBsaWdodHM6IHtcbiAgICAgIHN1bjogVEhSRUUuRGlyZWN0aW9uYWxMaWdodDtcbiAgICAgIGZpbGw6IFRIUkVFLkRpcmVjdGlvbmFsTGlnaHQ7XG4gICAgICBoZW1pOiBUSFJFRS5IZW1pc3BoZXJlTGlnaHQ7XG4gICAgICBmb2c6IFRIUkVFLkZvZ0V4cDI7XG4gICAgfVxuICApIHtcbiAgICB0aGlzLlJBUElFUiA9IFJBUElFUjtcbiAgICB0aGlzLnJhcGllcldvcmxkID0gcmFwaWVyV29ybGQ7XG4gICAgdGhpcy5yb3V0ZSA9IHJvdXRlO1xuICAgIHRoaXMuc3VuTGlnaHQgPSBsaWdodHMuc3VuO1xuICAgIHRoaXMuZmlsbExpZ2h0ID0gbGlnaHRzLmZpbGw7XG4gICAgdGhpcy5oZW1pTGlnaHQgPSBsaWdodHMuaGVtaTtcbiAgICB0aGlzLmZvZyA9IGxpZ2h0cy5mb2c7XG4gICAgdGhpcy5yb2FkSGFsZldpZHRoID0gcm91dGUuZGlmZmljdWx0eSA+PSA0ID8gNC41NSA6IDUuNDtcblxuICAgIHRoaXMuYXNwaGFsdE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBtYXA6IHRleHR1cmVzLmFzcGhhbHQsXG4gICAgICBub3JtYWxNYXA6IHRleHR1cmVzLmFzcGhhbHROb3JtYWwsXG4gICAgICBub3JtYWxTY2FsZTogbmV3IFRIUkVFLlZlY3RvcjIoMC44LCAwLjgpLFxuICAgICAgcm91Z2huZXNzTWFwOiB0ZXh0dXJlcy5hc3BoYWx0Um91Z2gsXG4gICAgICByb3VnaG5lc3M6IDAuNzgsXG4gICAgICBtZXRhbG5lc3M6IDAuMDYsXG4gICAgfSk7XG4gICAgdGhpcy5ncmF2ZWxNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgbWFwOiB0ZXh0dXJlcy5ncmF2ZWwsXG4gICAgICBub3JtYWxNYXA6IHRleHR1cmVzLmdyYXZlbE5vcm1hbCxcbiAgICAgIG5vcm1hbFNjYWxlOiBuZXcgVEhSRUUuVmVjdG9yMigxLjAsIDEuMCksXG4gICAgICByb3VnaG5lc3NNYXA6IHRleHR1cmVzLmdyYXZlbFJvdWdoLFxuICAgICAgcm91Z2huZXNzOiAwLjkyLFxuICAgICAgbWV0YWxuZXNzOiAwLjAyLFxuICAgIH0pO1xuICAgIHRoaXMuYnJva2VuTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIG1hcDogdGV4dHVyZXMuYnJva2VuLFxuICAgICAgbm9ybWFsTWFwOiB0ZXh0dXJlcy5ncmF2ZWxOb3JtYWwsXG4gICAgICBub3JtYWxTY2FsZTogbmV3IFRIUkVFLlZlY3RvcjIoMS4xLCAxLjEpLFxuICAgICAgcm91Z2huZXNzOiAwLjg4LFxuICAgICAgbWV0YWxuZXNzOiAwLjAzLFxuICAgIH0pO1xuICAgIHRoaXMuc25vd01hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBtYXA6IHRleHR1cmVzLnNub3csXG4gICAgICBub3JtYWxNYXA6IHRleHR1cmVzLmdyYXZlbE5vcm1hbCxcbiAgICAgIG5vcm1hbFNjYWxlOiBuZXcgVEhSRUUuVmVjdG9yMigwLjYsIDAuNiksXG4gICAgICByb3VnaG5lc3M6IDAuNjUsXG4gICAgICBtZXRhbG5lc3M6IDAuMDgsXG4gICAgfSk7XG4gICAgdGhpcy50ZXJyYWluTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIG1hcDogdGV4dHVyZXMudGVycmFpbixcbiAgICAgIG5vcm1hbE1hcDogdGV4dHVyZXMudGVycmFpbk5vcm1hbCxcbiAgICAgIG5vcm1hbFNjYWxlOiBuZXcgVEhSRUUuVmVjdG9yMigwLjk1LCAwLjk1KSxcbiAgICAgIHJvdWdobmVzc01hcDogdGV4dHVyZXMudGVycmFpblJvdWdoLFxuICAgICAgdmVydGV4Q29sb3JzOiB0cnVlLFxuICAgICAgcm91Z2huZXNzOiAwLjkzLFxuICAgICAgbWV0YWxuZXNzOiAwLjAsXG4gICAgICBzaWRlOiBUSFJFRS5Eb3VibGVTaWRlLFxuICAgIH0pO1xuICAgIHRoaXMuc2hhcmVkTWF0ZXJpYWxzLnB1c2godGhpcy5hc3BoYWx0TWF0LCB0aGlzLmdyYXZlbE1hdCwgdGhpcy5icm9rZW5NYXQsIHRoaXMuc25vd01hdCwgdGhpcy50ZXJyYWluTWF0KTtcblxuICAgIC8vIDEuIEJ1aWxkIDNEIEhpbWFsYXlhbiBtb3VudGFpbiBzcGxpbmUgd2l0aCBzdGVlcCBjbGltYnMsIGRlc2NlbnRzICYgaGFpcnBpbiBzd2l0Y2hiYWNrc1xuICAgIGNvbnN0IHJuZyA9IG11bGJlcnJ5MzIocm91dGUuc2VlZCk7XG4gICAgY29uc3QgY29udHJvbFB0czogVEhSRUUuVmVjdG9yM1tdID0gW107XG4gICAgY29uc3QgbnVtQ3RybCA9IDMwO1xuICAgIGNvbnN0IHN0ZXBMZW4gPSByb3V0ZS5kaXN0YW5jZU0gLyAobnVtQ3RybCAtIDEpO1xuICAgIGxldCBjeCA9IDA7XG4gICAgbGV0IGN5ID0gMTQ7XG4gICAgbGV0IGN6ID0gMDtcbiAgICBsZXQgaGVhZGluZyA9IDA7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IG51bUN0cmw7IGkrKykge1xuICAgICAgY29udHJvbFB0cy5wdXNoKG5ldyBUSFJFRS5WZWN0b3IzKGN4LCBjeSwgY3opKTtcbiAgICAgIGNvbnN0IHByb2cgPSBpIC8gKG51bUN0cmwgLSAxKTtcblxuICAgICAgaWYgKGkgPj0gMikge1xuICAgICAgICBjb25zdCB0dXJuU2NhbGUgPSAwLjI0ICsgKHJvdXRlLmhhaXJwaW5zIC8gMTIpICogMC40ODtcbiAgICAgICAgY29uc3Qgd2F2ZSA9IE1hdGguc2luKHByb2cgKiBNYXRoLlBJICogKDIuNiArIHJvdXRlLmhhaXJwaW5zICogMC40OCkgKyByb3V0ZS5zZWVkICogMC4xKTtcbiAgICAgICAgaGVhZGluZyArPSB3YXZlICogdHVyblNjYWxlICsgKHJuZygpIC0gMC41KSAqIDAuMjtcbiAgICAgICAgaGVhZGluZyA9IE1hdGgubWF4KC0xLjEyLCBNYXRoLm1pbigxLjEyLCBoZWFkaW5nKSk7XG4gICAgICB9XG5cbiAgICAgIC8vIFZhcmllZCBtb3VudGFpbiBwcm9maWxlOiBzdGVlcCB1cGhpbGwgY2xpbWJzICgrNi4uMTEgZGVnKSwgZmxhdCBicmlkZ2UgY3Jvc3NpbmdzLCBhbmQgc3RlZXAgZG93bmhpbGwgZGVzY2VudHMgKC02Li4xMSBkZWcpXG4gICAgICBsZXQgZHkgPSAwO1xuICAgICAgaWYgKGkgPT09IDAgfHwgaSA9PT0gMSkge1xuICAgICAgICBkeSA9IDAuMzU7XG4gICAgICB9IGVsc2UgaWYgKHByb2cgPj0gMC40MSAmJiBwcm9nIDw9IDAuNTIpIHtcbiAgICAgICAgLy8gTGV2ZWwgc3VzcGVuc2lvbiBicmlkZ2UgdmFsbGV5IGNyb3NzaW5nXG4gICAgICAgIGR5ID0gLTAuMzUgKiBNYXRoLnNpbigoKHByb2cgLSAwLjQxKSAvIDAuMTEpICogTWF0aC5QSSk7XG4gICAgICB9IGVsc2UgaWYgKHByb2cgPj0gMC4yNiAmJiBwcm9nIDw9IDAuMzQpIHtcbiAgICAgICAgLy8gRmlyc3QgYnJpZGdlIGFwcHJvYWNoXG4gICAgICAgIGR5ID0gMC4yO1xuICAgICAgfSBlbHNlIGlmIChwcm9nID49IDAuNzAgJiYgcHJvZyA8PSAwLjc3KSB7XG4gICAgICAgIC8vIFJ1cmFsIHNpbmdsZS1sYW5lIGJyaWRnZSBnb3JnZSBjcm9zc2luZ1xuICAgICAgICBkeSA9IC0wLjI1O1xuICAgICAgfSBlbHNlIGlmIChwcm9nIDwgMC40MSkge1xuICAgICAgICAvLyBTdGVlcCB1cGhpbGwgY2xpbWIhXG4gICAgICAgIGR5ID0gKHJvdXRlLmVsZXZhdGlvbkdhaW4gLyAobnVtQ3RybCAqIDAuMzQpKSAqICgwLjc1ICsgcm5nKCkgKiAwLjU1KTtcbiAgICAgIH0gZWxzZSBpZiAocHJvZyA8IDAuNzApIHtcbiAgICAgICAgLy8gSGlnaCBtb3VudGFpbiByaWRnZSBjbGltYlxuICAgICAgICBkeSA9IChyb3V0ZS5lbGV2YXRpb25HYWluIC8gKG51bUN0cmwgKiAwLjM4KSkgKiAoMC42NSArIHJuZygpICogMC42NSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICAvLyBEcmFtYXRpYyBzdGVlcCBkb3duaGlsbCBkZXNjZW50IVxuICAgICAgICBkeSA9IC0ocm91dGUuZWxldmF0aW9uR2FpbiAvIChudW1DdHJsICogMC4zMCkpICogKDAuODUgKyBybmcoKSAqIDAuNDUpO1xuICAgICAgfVxuXG4gICAgICBjeCArPSBNYXRoLnNpbihoZWFkaW5nKSAqIHN0ZXBMZW47XG4gICAgICBjeiArPSBNYXRoLmNvcyhoZWFkaW5nKSAqIHN0ZXBMZW47XG4gICAgICBjeSA9IE1hdGgubWF4KDgsIGN5ICsgZHkpO1xuICAgIH1cblxuICAgIHRoaXMuY3VydmUgPSBuZXcgVEhSRUUuQ2F0bXVsbFJvbUN1cnZlMyhjb250cm9sUHRzLCBmYWxzZSwgJ2NhdG11bGxyb20nLCAwLjQ1KTtcbiAgICB0aGlzLnRvdGFsTGVuZ3RoID0gdGhpcy5jdXJ2ZS5nZXRMZW5ndGgoKTtcblxuICAgIC8vIERlZmluZSB2YXJpZWQgYnJpZGdlIHpvbmVzIGFsb25nIHRoaXMgcm91dGVcbiAgICBjb25zdCBicmlkZ2VEZWZzOiB7IHN0YXJ0VDogbnVtYmVyOyBlbmRUOiBudW1iZXI7IHR5cGU6IEJyaWRnZVR5cGU7IGhhbGZXaWR0aDogbnVtYmVyOyBpc1NpbmdsZUxhbmU6IGJvb2xlYW4gfVtdID0gW1xuICAgICAge1xuICAgICAgICBzdGFydFQ6IDAuMjcsXG4gICAgICAgIGVuZFQ6IDAuMzIsXG4gICAgICAgIHR5cGU6IHJvdXRlLmRpZmZpY3VsdHkgPD0gMiA/ICdjb25jcmV0ZScgOiAnc3RlZWwnLFxuICAgICAgICBoYWxmV2lkdGg6IHJvdXRlLmRpZmZpY3VsdHkgPD0gMiA/IDQuNiA6IDQuMSxcbiAgICAgICAgaXNTaW5nbGVMYW5lOiBmYWxzZSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIHN0YXJ0VDogMC40MyxcbiAgICAgICAgZW5kVDogMC41MCxcbiAgICAgICAgdHlwZTogJ3N1c3BlbnNpb24nLFxuICAgICAgICBoYWxmV2lkdGg6IDMuODUsXG4gICAgICAgIGlzU2luZ2xlTGFuZTogZmFsc2UsXG4gICAgICB9LFxuICAgIF07XG4gICAgaWYgKHJvdXRlLmRpZmZpY3VsdHkgPj0gMikge1xuICAgICAgYnJpZGdlRGVmcy5wdXNoKHtcbiAgICAgICAgc3RhcnRUOiAwLjcxLFxuICAgICAgICBlbmRUOiAwLjc2LFxuICAgICAgICB0eXBlOiAnc2luZ2xlX2xhbmUnLFxuICAgICAgICBoYWxmV2lkdGg6IDIuODUsXG4gICAgICAgIGlzU2luZ2xlTGFuZTogdHJ1ZSxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIGNvbnN0IHNhbXBsZUNvdW50ID0gTWF0aC5mbG9vcih0aGlzLnRvdGFsTGVuZ3RoIC8gNC4wKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8PSBzYW1wbGVDb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCB0ID0gaSAvIHNhbXBsZUNvdW50O1xuICAgICAgY29uc3QgcG9pbnQgPSB0aGlzLmN1cnZlLmdldFBvaW50QXQodCk7XG4gICAgICBjb25zdCB0YW5nZW50ID0gdGhpcy5jdXJ2ZS5nZXRUYW5nZW50QXQodCkubm9ybWFsaXplKCk7XG4gICAgICBjb25zdCByaWdodCA9IG5ldyBUSFJFRS5WZWN0b3IzKCkuY3Jvc3NWZWN0b3JzKG5ldyBUSFJFRS5WZWN0b3IzKDAsIDEsIDApLCB0YW5nZW50KS5ub3JtYWxpemUoKTtcbiAgICAgIGNvbnN0IGdyYWRlRGVnID0gVEhSRUUuTWF0aFV0aWxzLnJhZFRvRGVnKE1hdGguYXNpbihUSFJFRS5NYXRoVXRpbHMuY2xhbXAodGFuZ2VudC55LCAtMC41LCAwLjUpKSk7XG5cbiAgICAgIGxldCBzdXJmYWNlOiBTdXJmYWNlVHlwZTtcbiAgICAgIGxldCBicmlkZ2VUeXBlOiBCcmlkZ2VUeXBlIHwgbnVsbCA9IG51bGw7XG4gICAgICBsZXQgaXNTaW5nbGVMYW5lQnJpZGdlID0gZmFsc2U7XG4gICAgICBsZXQgc2FtcGxlSGFsZlcgPSB0aGlzLnJvYWRIYWxmV2lkdGg7XG5cbiAgICAgIGNvbnN0IGFjdGl2ZUJyaWRnZSA9IGJyaWRnZURlZnMuZmluZCgoYikgPT4gdCA+PSBiLnN0YXJ0VCAmJiB0IDw9IGIuZW5kVCk7XG4gICAgICBpZiAoYWN0aXZlQnJpZGdlKSB7XG4gICAgICAgIHN1cmZhY2UgPSAnYnJpZGdlJztcbiAgICAgICAgYnJpZGdlVHlwZSA9IGFjdGl2ZUJyaWRnZS50eXBlO1xuICAgICAgICBpc1NpbmdsZUxhbmVCcmlkZ2UgPSBhY3RpdmVCcmlkZ2UuaXNTaW5nbGVMYW5lO1xuICAgICAgICBzYW1wbGVIYWxmVyA9IGFjdGl2ZUJyaWRnZS5oYWxmV2lkdGg7XG4gICAgICB9IGVsc2UgaWYgKHJvdXRlLmhhc1JpdmVyQ3Jvc3NpbmcgJiYgdCA+PSAwLjYyICYmIHQgPD0gMC42NSkge1xuICAgICAgICBzdXJmYWNlID0gJ3dhdGVyJztcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IG1peElkeCA9IE1hdGgubWluKHJvdXRlLnN1cmZhY2VNaXgubGVuZ3RoIC0gMSwgTWF0aC5mbG9vcih0ICogcm91dGUuc3VyZmFjZU1peC5sZW5ndGgpKTtcbiAgICAgICAgc3VyZmFjZSA9IHJvdXRlLnN1cmZhY2VNaXhbbWl4SWR4XTtcbiAgICAgICAgLy8gTmFycm93IGNsaWZmc2lkZSBzdHJldGNoZXMgb24gaGFyZGVyIG1vdW50YWluIHJvdXRlc1xuICAgICAgICBpZiAocm91dGUuZGlmZmljdWx0eSA+PSAzICYmIHQgPiAwLjE0ICYmIHQgPCAwLjkwKSB7XG4gICAgICAgICAgY29uc3QgbmFycm93V2F2ZSA9IE1hdGguc2luKHQgKiBNYXRoLlBJICogNi4wKSAqIDAuNTU7XG4gICAgICAgICAgc2FtcGxlSGFsZlcgPSBNYXRoLm1heCgzLjY1LCB0aGlzLnJvYWRIYWxmV2lkdGggLSAwLjQ1ICsgbmFycm93V2F2ZSk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgLy8gU21vb3RoIHdpZHRoIHRyYW5zaXRpb24gcmlnaHQgYmVmb3JlL2FmdGVyIHNpbmdsZS1sYW5lIGJyaWRnZXNcbiAgICAgIGZvciAoY29uc3QgYiBvZiBicmlkZ2VEZWZzKSB7XG4gICAgICAgIGlmIChiLmlzU2luZ2xlTGFuZSkge1xuICAgICAgICAgIGNvbnN0IG1hcmdpbiA9IDAuMDE1O1xuICAgICAgICAgIGlmICh0ID49IGIuc3RhcnRUIC0gbWFyZ2luICYmIHQgPCBiLnN0YXJ0VCkge1xuICAgICAgICAgICAgY29uc3QgayA9ICh0IC0gKGIuc3RhcnRUIC0gbWFyZ2luKSkgLyBtYXJnaW47XG4gICAgICAgICAgICBzYW1wbGVIYWxmVyA9IFRIUkVFLk1hdGhVdGlscy5sZXJwKHNhbXBsZUhhbGZXLCBiLmhhbGZXaWR0aCwgayk7XG4gICAgICAgICAgfSBlbHNlIGlmICh0ID4gYi5lbmRUICYmIHQgPD0gYi5lbmRUICsgbWFyZ2luKSB7XG4gICAgICAgICAgICBjb25zdCBrID0gMSAtICh0IC0gYi5lbmRUKSAvIG1hcmdpbjtcbiAgICAgICAgICAgIHNhbXBsZUhhbGZXID0gVEhSRUUuTWF0aFV0aWxzLmxlcnAoc2FtcGxlSGFsZlcsIGIuaGFsZldpZHRoLCBrKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgLy8gUmVhbGlzdGljIHNwZWVkIGxpbWl0IHBlciByb2FkIHR5cGUgJiBzbG9wZVxuICAgICAgbGV0IHNwZWVkTGltaXRLbWggPSA2MDtcbiAgICAgIGlmIChpc1NpbmdsZUxhbmVCcmlkZ2UpIHNwZWVkTGltaXRLbWggPSAyMDtcbiAgICAgIGVsc2UgaWYgKHN1cmZhY2UgPT09ICdicmlkZ2UnKSBzcGVlZExpbWl0S21oID0gMzA7XG4gICAgICBlbHNlIGlmIChzdXJmYWNlID09PSAnbXVkJyB8fCBzdXJmYWNlID09PSAnc25vdycgfHwgc3VyZmFjZSA9PT0gJ3dhdGVyJykgc3BlZWRMaW1pdEttaCA9IDI1O1xuICAgICAgZWxzZSBpZiAoc3VyZmFjZSA9PT0gJ2dyYXZlbCcgfHwgc3VyZmFjZSA9PT0gJ2Jyb2tlbicpIHNwZWVkTGltaXRLbWggPSA0MDtcbiAgICAgIGVsc2UgaWYgKE1hdGguYWJzKGdyYWRlRGVnKSA+IDYuNSB8fCBzYW1wbGVIYWxmVyA8IDQuMikgc3BlZWRMaW1pdEttaCA9IDM1O1xuICAgICAgZWxzZSBpZiAocm91dGUuZGlmZmljdWx0eSA9PT0gMSkgc3BlZWRMaW1pdEttaCA9IDcwO1xuXG4gICAgICB0aGlzLnNhbXBsZXMucHVzaCh7XG4gICAgICAgIHM6IHQgKiB0aGlzLnRvdGFsTGVuZ3RoLFxuICAgICAgICB0LFxuICAgICAgICBwb2ludCxcbiAgICAgICAgdGFuZ2VudCxcbiAgICAgICAgcmlnaHQsXG4gICAgICAgIHN1cmZhY2UsXG4gICAgICAgIGdyYWRlRGVnLFxuICAgICAgICByb2FkSGFsZldpZHRoOiBzYW1wbGVIYWxmVyxcbiAgICAgICAgc3BlZWRMaW1pdEttaCxcbiAgICAgICAgYnJpZGdlVHlwZSxcbiAgICAgICAgaXNTaW5nbGVMYW5lQnJpZGdlLFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgZm9yIChjb25zdCBiIG9mIGJyaWRnZURlZnMpIHtcbiAgICAgIGNvbnN0IG1pZElkeCA9IE1hdGguZmxvb3IoKChiLnN0YXJ0VCArIGIuZW5kVCkgKiAwLjUpICogKHRoaXMuc2FtcGxlcy5sZW5ndGggLSAxKSk7XG4gICAgICBjb25zdCBtaWRTbXAgPSB0aGlzLnNhbXBsZXNbbWlkSWR4XTtcbiAgICAgIHRoaXMuYnJpZGdlcy5wdXNoKHtcbiAgICAgICAgdHlwZTogYi50eXBlLFxuICAgICAgICBzdGFydFM6IGIuc3RhcnRUICogdGhpcy50b3RhbExlbmd0aCxcbiAgICAgICAgZW5kUzogYi5lbmRUICogdGhpcy50b3RhbExlbmd0aCxcbiAgICAgICAgc3RhcnRUOiBiLnN0YXJ0VCxcbiAgICAgICAgZW5kVDogYi5lbmRULFxuICAgICAgICBoYWxmV2lkdGg6IGIuaGFsZldpZHRoLFxuICAgICAgICBpc1NpbmdsZUxhbmU6IGIuaXNTaW5nbGVMYW5lLFxuICAgICAgICBtaWRQb2ludDogbWlkU21wLnBvaW50LmNsb25lKCksXG4gICAgICAgIHdhcm5lZDogZmFsc2UsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gMTA7IGkgPCB0aGlzLnNhbXBsZXMubGVuZ3RoIC0gMTA7IGkgKz0gNikge1xuICAgICAgY29uc3Qgc21wID0gdGhpcy5zYW1wbGVzW2ldO1xuICAgICAgaWYgKChzbXAuc3VyZmFjZSA9PT0gJ2dyYXZlbCcgfHwgc21wLnN1cmZhY2UgPT09ICdtdWQnIHx8IHNtcC5zdXJmYWNlID09PSAnYnJva2VuJykgJiYgcm5nKCkgPCAwLjQ4KSB7XG4gICAgICAgIHRoaXMucG90aG9sZXNTLnB1c2goc21wLnMpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDIuIER5bmFtaWMgQXRtb3NwaGVyaWMgU2t5IERvbWUgJiBEcmlmdGluZyBDbG91ZHNcbiAgICB0aGlzLmJ1aWxkU2t5QW5kQ2xvdWRzKHJuZyk7XG5cbiAgICAvLyAzLiBSb2FkIE1lc2ggKyBUZXJyYWNlZCBNb3VudGFpbiBUZXJyYWluICsgU3RlZWwgR3VhcmRyYWlscyArIFJhcGllciBDb2xsaWRlclxuICAgIHRoaXMuYnVpbGRSb2FkQW5kVGVycmFpbigpO1xuXG4gICAgLy8gNC4gU2N1bHB0ZWQgTXVsdGktUmlkZ2UgSGltYWxheWFuIE1vdW50YWluIFJhbmdlIChubyBsb3ctcG9seSBjb25lcyEpXG4gICAgdGhpcy5idWlsZEhpbWFsYXlhblJhbmdlKHJuZyk7XG5cbiAgICAvLyA1LiBBbmltYXRlZCBSaXZlciwgU3VzcGVuc2lvbiBCcmlkZ2UgJiBDbGlmZnNpZGUgV2F0ZXJmYWxsXG4gICAgdGhpcy5idWlsZFJpdmVyQnJpZGdlQW5kV2F0ZXJmYWxsKCk7XG5cbiAgICAvLyA2LiBOZXBhbGkgVmlsbGFnZXMsIFRlYSBTaG9wcywgU3R1cGFzLCBUcmFmZmljIFNpZ25zLCBLTSBTdG9uZXMsIEluc3RhbmNlZCBTd2F5aW5nIEZvcmVzdCAmIExhbmRzbGlkZXNcbiAgICB0aGlzLmJ1aWxkUHJvcHNBbmRab25lcyhwcm9wc0dsdGYsIHJuZyk7XG5cbiAgICAvLyA3LiBXZWF0aGVyICYgVGlyZSBTcHJheSBQYXJ0aWNsZSBTeXN0ZW1zIChSYWluLCBTbm93LCBNdWQvRHVzdClcbiAgICB0aGlzLmJ1aWxkUGFydGljbGVTeXN0ZW1zKCk7XG5cbiAgICBzY2VuZS5hZGQodGhpcy5ncm91cCk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkU2t5QW5kQ2xvdWRzKHJuZzogKCkgPT4gbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgc2t5R2VvID0gbmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDEzNTAsIDMyLCAyMCk7XG4gICAgY29uc3Qgc2t5TWF0ID0gbmV3IFRIUkVFLlNoYWRlck1hdGVyaWFsKHtcbiAgICAgIHNpZGU6IFRIUkVFLkJhY2tTaWRlLFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgICBmb2c6IGZhbHNlLFxuICAgICAgdW5pZm9ybXM6IHRoaXMuc2t5VW5pZm9ybXMsXG4gICAgICB2ZXJ0ZXhTaGFkZXI6IGBcbiAgICAgICAgdmFyeWluZyB2ZWMzIHZEaXI7XG4gICAgICAgIHZvaWQgbWFpbigpIHtcbiAgICAgICAgICB2RGlyID0gbm9ybWFsaXplKHBvc2l0aW9uKTtcbiAgICAgICAgICBnbF9Qb3NpdGlvbiA9IHByb2plY3Rpb25NYXRyaXggKiBtb2RlbFZpZXdNYXRyaXggKiB2ZWM0KHBvc2l0aW9uLCAxLjApO1xuICAgICAgICB9XG4gICAgICBgLFxuICAgICAgZnJhZ21lbnRTaGFkZXI6IGBcbiAgICAgICAgdW5pZm9ybSB2ZWMzIHVaZW5pdGg7XG4gICAgICAgIHVuaWZvcm0gdmVjMyB1SG9yaXpvbjtcbiAgICAgICAgdW5pZm9ybSB2ZWMzIHVHcm91bmQ7XG4gICAgICAgIHVuaWZvcm0gdmVjMyB1U3VuRGlyO1xuICAgICAgICB1bmlmb3JtIHZlYzMgdVN1bkNvbG9yO1xuICAgICAgICB1bmlmb3JtIGZsb2F0IHVOaWdodEZhY3RvcjtcbiAgICAgICAgdmFyeWluZyB2ZWMzIHZEaXI7XG5cbiAgICAgICAgZmxvYXQgaGFzaCh2ZWMyIHApIHtcbiAgICAgICAgICByZXR1cm4gZnJhY3Qoc2luKGRvdChwLCB2ZWMyKDEyNy4xLCAzMTEuNykpKSAqIDQzNzU4LjU0NTMpO1xuICAgICAgICB9XG5cbiAgICAgICAgdm9pZCBtYWluKCkge1xuICAgICAgICAgIHZlYzMgZCA9IG5vcm1hbGl6ZSh2RGlyKTtcbiAgICAgICAgICBmbG9hdCBoID0gY2xhbXAoZC55LCAtMS4wLCAxLjApO1xuICAgICAgICAgIHZlYzMgY29sID0gaCA+PSAwLjBcbiAgICAgICAgICAgID8gbWl4KHVIb3Jpem9uLCB1WmVuaXRoLCBwb3cobWF4KGgsIDFlLTQpLCAwLjUyKSlcbiAgICAgICAgICAgIDogbWl4KHVIb3Jpem9uLCB1R3JvdW5kLCBwb3cobWF4KC1oLCAxZS00KSwgMC40NSkpO1xuXG4gICAgICAgICAgLy8gU3VuIGRpc2MgJiB3YXJtIGF0bW9zcGhlcmljIGhhbG9cbiAgICAgICAgICBmbG9hdCBzdW5BbXQgPSBtYXgoZG90KGQsIG5vcm1hbGl6ZSh1U3VuRGlyKSksIDAuMCk7XG4gICAgICAgICAgY29sICs9IHVTdW5Db2xvciAqIHBvdyhzdW5BbXQsIDE0LjApICogMC4yOCAqICgxLjAgLSB1TmlnaHRGYWN0b3IpO1xuICAgICAgICAgIGNvbCArPSB1U3VuQ29sb3IgKiBzbW9vdGhzdGVwKDAuOTk2LCAwLjk5OTIsIHN1bkFtdCkgKiAxLjQgKiAoMS4wIC0gdU5pZ2h0RmFjdG9yKTtcblxuICAgICAgICAgIC8vIFN1YnRsZSBzdGFycyBhdCBuaWdodFxuICAgICAgICAgIGlmICh1TmlnaHRGYWN0b3IgPiAwLjEgJiYgaCA+IDAuMDgpIHtcbiAgICAgICAgICAgIHZlYzIgc3RhclV2ID0gZmxvb3IoZC54eiAvIG1heChoLCAwLjE1KSAqIDk1LjApO1xuICAgICAgICAgICAgZmxvYXQgc3QgPSBzdGVwKDAuOTkzLCBoYXNoKHN0YXJVdikpO1xuICAgICAgICAgICAgY29sICs9IHZlYzMoMC44NSwgMC45MiwgMS4wKSAqIHN0ICogdU5pZ2h0RmFjdG9yICogc21vb3Roc3RlcCgwLjA4LCAwLjM1LCBoKTtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICBnbF9GcmFnQ29sb3IgPSB2ZWM0KGNvbCwgMS4wKTtcbiAgICAgICAgICAjaW5jbHVkZSA8dG9uZW1hcHBpbmdfZnJhZ21lbnQ+XG4gICAgICAgICAgI2luY2x1ZGUgPGNvbG9yc3BhY2VfZnJhZ21lbnQ+XG4gICAgICAgIH1cbiAgICAgIGAsXG4gICAgfSk7XG4gICAgdGhpcy5za3lEb21lID0gbmV3IFRIUkVFLk1lc2goc2t5R2VvLCBza3lNYXQpO1xuICAgIHRoaXMuZ3JvdXAuYWRkKHRoaXMuc2t5RG9tZSk7XG5cbiAgICAvLyBEcmlmdGluZyBIaW1hbGF5YW4gdm9sdW1ldHJpYyBjbG91ZCBjbHVzdGVycyAoMy00IG92ZXJsYXBwaW5nIHB1ZmZzIHBlciBjbG91ZClcbiAgICBjb25zdCBjbG91ZEdlbyA9IG5ldyBUSFJFRS5TcGhlcmVHZW9tZXRyeSgxLCA5LCA2KTtcbiAgICBjb25zdCBjbG91ZE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogJyNmNWY4ZmMnLFxuICAgICAgcm91Z2huZXNzOiAwLjk2LFxuICAgICAgbWV0YWxuZXNzOiAwLjAsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIG9wYWNpdHk6IDAuNzIsXG4gICAgICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgICB9KTtcbiAgICBjb25zdCBjZW50ZXIgPSB0aGlzLnNhbXBsZXNbTWF0aC5mbG9vcih0aGlzLnNhbXBsZXMubGVuZ3RoICogMC41KV0ucG9pbnQ7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAxNjsgaSsrKSB7XG4gICAgICBjb25zdCBjbHVzdGVyID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgICBjb25zdCBhbmcgPSBybmcoKSAqIE1hdGguUEkgKiAyO1xuICAgICAgY29uc3QgZGlzdCA9IDE2MCArIHJuZygpICogNjgwO1xuICAgICAgY2x1c3Rlci5wb3NpdGlvbi5zZXQoXG4gICAgICAgIGNlbnRlci54ICsgTWF0aC5jb3MoYW5nKSAqIGRpc3QsXG4gICAgICAgIGNlbnRlci55ICsgMTQ1ICsgcm5nKCkgKiA5NSxcbiAgICAgICAgY2VudGVyLnogKyBNYXRoLnNpbihhbmcpICogZGlzdFxuICAgICAgKTtcbiAgICAgIGNvbnN0IHB1ZmZzID0gMyArIE1hdGguZmxvb3Iocm5nKCkgKiAyKTtcbiAgICAgIGZvciAobGV0IHAgPSAwOyBwIDwgcHVmZnM7IHArKykge1xuICAgICAgICBjb25zdCBwdWZmID0gbmV3IFRIUkVFLk1lc2goY2xvdWRHZW8sIGNsb3VkTWF0KTtcbiAgICAgICAgY29uc3Qgc3ggPSAyOCArIHJuZygpICogMzg7XG4gICAgICAgIGNvbnN0IHN5ID0gMTIgKyBybmcoKSAqIDE0O1xuICAgICAgICBjb25zdCBzeiA9IDIyICsgcm5nKCkgKiAzMDtcbiAgICAgICAgcHVmZi5zY2FsZS5zZXQoc3gsIHN5LCBzeik7XG4gICAgICAgIHB1ZmYucG9zaXRpb24uc2V0KChwIC0gMS4yKSAqIDI2ICsgKHJuZygpIC0gMC41KSAqIDE0LCAocm5nKCkgLSAwLjUpICogOCwgKHJuZygpIC0gMC41KSAqIDE4KTtcbiAgICAgICAgY2x1c3Rlci5hZGQocHVmZik7XG4gICAgICB9XG4gICAgICB0aGlzLmNsb3VkR3JvdXAuYWRkKGNsdXN0ZXIpO1xuICAgIH1cbiAgICB0aGlzLmdyb3VwLmFkZCh0aGlzLmNsb3VkR3JvdXApO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZFJvYWRBbmRUZXJyYWluKCk6IHZvaWQge1xuICAgIGNvbnN0IE4gPSB0aGlzLnNhbXBsZXMubGVuZ3RoO1xuICAgIGNvbnN0IGh3ID0gdGhpcy5yb2FkSGFsZldpZHRoO1xuICAgIGNvbnN0IGlzU25vd3lSb3V0ZSA9IEJvb2xlYW4odGhpcy5yb3V0ZS5pc1Nub3d5KTtcblxuICAgIGNvbnN0IGJ1Y2tldFBvczogUmVjb3JkPCdhc3BoYWx0JyB8ICdncmF2ZWwnIHwgJ2Jyb2tlbicgfCAnc25vdycsIG51bWJlcltdPiA9IHtcbiAgICAgIGFzcGhhbHQ6IFtdLFxuICAgICAgZ3JhdmVsOiBbXSxcbiAgICAgIGJyb2tlbjogW10sXG4gICAgICBzbm93OiBbXSxcbiAgICB9O1xuICAgIGNvbnN0IGJ1Y2tldFV2OiBSZWNvcmQ8J2FzcGhhbHQnIHwgJ2dyYXZlbCcgfCAnYnJva2VuJyB8ICdzbm93JywgbnVtYmVyW10+ID0ge1xuICAgICAgYXNwaGFsdDogW10sXG4gICAgICBncmF2ZWw6IFtdLFxuICAgICAgYnJva2VuOiBbXSxcbiAgICAgIHNub3c6IFtdLFxuICAgIH07XG5cbiAgICBjb25zdCBjb2xWZXJ0czogbnVtYmVyW10gPSBbXTtcbiAgICBjb25zdCBjb2xJbmRpY2VzOiBudW1iZXJbXSA9IFtdO1xuXG4gICAgY29uc3QgdGVyclZlcnRzOiBudW1iZXJbXSA9IFtdO1xuICAgIGNvbnN0IHRlcnJVdnM6IG51bWJlcltdID0gW107XG4gICAgY29uc3QgdGVyckNvbHM6IG51bWJlcltdID0gW107XG4gICAgY29uc3QgdGVyckluZGljZXM6IG51bWJlcltdID0gW107XG5cbiAgICBjb25zdCBwcm9maWxlT2Zmc2V0cyA9IFstODIsIC0zOCwgLTEzLCAtaHcgLSAwLjg1LCBodyArIDAuODUsIDEzLCA0MCwgODZdO1xuICAgIGNvbnN0IHByb2ZpbGVDb2xzID0gcHJvZmlsZU9mZnNldHMubGVuZ3RoO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBOOyBpKyspIHtcbiAgICAgIGNvbnN0IHNtcCA9IHRoaXMuc2FtcGxlc1tpXTtcbiAgICAgIGNvbnN0IHAgPSBzbXAucG9pbnQ7XG4gICAgICBjb25zdCByID0gc21wLnJpZ2h0O1xuICAgICAgY29uc3Qgc2h3ID0gc21wLnJvYWRIYWxmV2lkdGg7XG4gICAgICBjb25zdCB2Q29vcmQgPSBzbXAucyAqIDAuMTI7XG5cbiAgICAgIGNvbnN0IGNPZmZzID0gW1xuICAgICAgICB7IGQ6IC1zaHcgLSAyLjIsIGR5OiAwLjg1IH0sXG4gICAgICAgIHsgZDogLXNodywgZHk6IDAuMCB9LFxuICAgICAgICB7IGQ6IHNodywgZHk6IDAuMCB9LFxuICAgICAgICB7IGQ6IHNodyArIDIuMiwgZHk6IDEuNzUgfSxcbiAgICAgIF07XG4gICAgICBmb3IgKGNvbnN0IGNvIG9mIGNPZmZzKSB7XG4gICAgICAgIGNvbFZlcnRzLnB1c2gocC54ICsgci54ICogY28uZCwgcC55ICsgY28uZHksIHAueiArIHIueiAqIGNvLmQpO1xuICAgICAgfVxuXG4gICAgICBjb25zdCByb3dQcm9maWxlT2Zmc2V0cyA9IFstODIsIC0zOCwgLTEzLCAtc2h3IC0gMC44NSwgc2h3ICsgMC44NSwgMTMsIDQwLCA4Nl07XG4gICAgICBmb3IgKGxldCBqID0gMDsgaiA8IHByb2ZpbGVDb2xzOyBqKyspIHtcbiAgICAgICAgY29uc3QgZCA9IHJvd1Byb2ZpbGVPZmZzZXRzW2pdO1xuICAgICAgICBsZXQgZHkgPSAtMC4xODtcbiAgICAgICAgY29uc3QgY29sID0gbmV3IFRIUkVFLkNvbG9yKCcjM2I2ZDM0Jyk7XG4gICAgICAgIGNvbnN0IHdhdmUgPSBNYXRoLnNpbihzbXAucyAqIDAuMDMyICsgaiAqIDEuNCkgKiAzLjggKyBNYXRoLmNvcyhzbXAucyAqIDAuMDc1IC0gaikgKiAxLjQ7XG5cbiAgICAgICAgaWYgKGogPT09IDApIHtcbiAgICAgICAgICBkeSA9IC0zOCArIHdhdmU7XG4gICAgICAgICAgY29sLnNldChpc1Nub3d5Um91dGUgPyAnIzU5NmI2ZScgOiAnIzI2NDkyYScpO1xuICAgICAgICB9IGVsc2UgaWYgKGogPT09IDEpIHtcbiAgICAgICAgICBkeSA9IC0xOCArIE1hdGguZmxvb3Iod2F2ZSAqIDAuNCkgKiAxLjY7XG4gICAgICAgICAgY29sLnNldChpc1Nub3d5Um91dGUgPyAnIzdkOGM5MicgOiAnIzNkNmUzNScpO1xuICAgICAgICB9IGVsc2UgaWYgKGogPT09IDIpIHtcbiAgICAgICAgICBkeSA9IC00LjIgKyB3YXZlICogMC4yNTtcbiAgICAgICAgICBjb2wuc2V0KGlzU25vd3lSb3V0ZSA/ICcjYTliN2JmJyA6ICcjNTg2NjQ0Jyk7XG4gICAgICAgIH0gZWxzZSBpZiAoaiA9PT0gMyB8fCBqID09PSA0KSB7XG4gICAgICAgICAgZHkgPSAtMC4yMjtcbiAgICAgICAgICBjb2wuc2V0KGlzU25vd3lSb3V0ZSA/ICcjYmZjOGNmJyA6ICcjNWE1NTRhJyk7XG4gICAgICAgIH0gZWxzZSBpZiAoaiA9PT0gNSkge1xuICAgICAgICAgIGR5ID0gNS4yICsgTWF0aC5hYnMod2F2ZSkgKiAwLjY1O1xuICAgICAgICAgIGNvbC5zZXQoaXNTbm93eVJvdXRlID8gJyM4ZTk4OWYnIDogJyM2NTYwNTYnKTtcbiAgICAgICAgfSBlbHNlIGlmIChqID09PSA2KSB7XG4gICAgICAgICAgZHkgPSAyMiArIE1hdGguZmxvb3IoTWF0aC5zaW4oc21wLnMgKiAwLjA0OCkgKiAyLjUpICogMi4xO1xuICAgICAgICAgIGNvbC5zZXQoaXNTbm93eVJvdXRlID8gJyNjZmQ5ZTAnIDogJyMzZDZjMzUnKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBkeSA9IDUwICsgd2F2ZSAqIDIuNjtcbiAgICAgICAgICBjb2wuc2V0KGlzU25vd3lSb3V0ZSA/ICcjZThmMGY2JyA6ICcjNTI2NTQ5Jyk7XG4gICAgICAgIH1cblxuICAgICAgICBpZiAoc21wLnN1cmZhY2UgPT09ICdicmlkZ2UnICYmIChqID09PSAzIHx8IGogPT09IDQpKSB7XG4gICAgICAgICAgZHkgPSAtOS41O1xuICAgICAgICB9XG5cbiAgICAgICAgdGVyclZlcnRzLnB1c2gocC54ICsgci54ICogZCwgcC55ICsgZHksIHAueiArIHIueiAqIGQpO1xuICAgICAgICB0ZXJyVXZzLnB1c2goKGQgKyA5MCkgKiAwLjA0NSwgc21wLnMgKiAwLjA0NSk7XG4gICAgICAgIHRlcnJDb2xzLnB1c2goY29sLnIsIGNvbC5nLCBjb2wuYik7XG4gICAgICB9XG5cbiAgICAgIGlmIChpIDwgTiAtIDEpIHtcbiAgICAgICAgY29uc3QgbmV4dCA9IHRoaXMuc2FtcGxlc1tpICsgMV07XG4gICAgICAgIGNvbnN0IHAxID0gbmV4dC5wb2ludDtcbiAgICAgICAgY29uc3QgcjEgPSBuZXh0LnJpZ2h0O1xuICAgICAgICBjb25zdCBzaHcxID0gbmV4dC5yb2FkSGFsZldpZHRoO1xuICAgICAgICBjb25zdCB2Q29vcmQxID0gbmV4dC5zICogMC4xMjtcblxuICAgICAgICBjb25zdCBsMHggPSBwLnggLSByLnggKiBzaHcsIGwweSA9IHAueSwgbDB6ID0gcC56IC0gci56ICogc2h3O1xuICAgICAgICBjb25zdCByMHggPSBwLnggKyByLnggKiBzaHcsIHIweSA9IHAueSwgcjB6ID0gcC56ICsgci56ICogc2h3O1xuICAgICAgICBjb25zdCBsMXggPSBwMS54IC0gcjEueCAqIHNodzEsIGwxeSA9IHAxLnksIGwxeiA9IHAxLnogLSByMS56ICogc2h3MTtcbiAgICAgICAgY29uc3QgcjF4ID0gcDEueCArIHIxLnggKiBzaHcxLCByMXkgPSBwMS55LCByMXogPSBwMS56ICsgcjEueiAqIHNodzE7XG5cbiAgICAgICAgbGV0IGJ1Y2tldDogJ2FzcGhhbHQnIHwgJ2dyYXZlbCcgfCAnYnJva2VuJyB8ICdzbm93JyA9ICdncmF2ZWwnO1xuICAgICAgICBpZiAoc21wLnN1cmZhY2UgPT09ICdhc3BoYWx0JyB8fCAoc21wLnN1cmZhY2UgPT09ICdicmlkZ2UnICYmIHNtcC5icmlkZ2VUeXBlICE9PSAnc2luZ2xlX2xhbmUnKSkgYnVja2V0ID0gJ2FzcGhhbHQnO1xuICAgICAgICBlbHNlIGlmIChzbXAuc3VyZmFjZSA9PT0gJ2Jyb2tlbicgfHwgc21wLmJyaWRnZVR5cGUgPT09ICdzaW5nbGVfbGFuZScpIGJ1Y2tldCA9ICdicm9rZW4nO1xuICAgICAgICBlbHNlIGlmIChzbXAuc3VyZmFjZSA9PT0gJ3Nub3cnKSBidWNrZXQgPSAnc25vdyc7XG5cbiAgICAgICAgYnVja2V0UG9zW2J1Y2tldF0ucHVzaChsMHgsIGwweSwgbDB6LCBsMXgsIGwxeSwgbDF6LCByMHgsIHIweSwgcjB6KTtcbiAgICAgICAgYnVja2V0VXZbYnVja2V0XS5wdXNoKDAsIHZDb29yZCwgMCwgdkNvb3JkMSwgMSwgdkNvb3JkKTtcbiAgICAgICAgYnVja2V0UG9zW2J1Y2tldF0ucHVzaChyMHgsIHIweSwgcjB6LCBsMXgsIGwxeSwgbDF6LCByMXgsIHIxeSwgcjF6KTtcbiAgICAgICAgYnVja2V0VXZbYnVja2V0XS5wdXNoKDEsIHZDb29yZCwgMCwgdkNvb3JkMSwgMSwgdkNvb3JkMSk7XG5cbiAgICAgICAgY29uc3QgYmFzZUMgPSBpICogNDtcbiAgICAgICAgY29uc3QgbmV4dEMgPSAoaSArIDEpICogNDtcbiAgICAgICAgZm9yIChsZXQgayA9IDA7IGsgPCAzOyBrKyspIHtcbiAgICAgICAgICBjb2xJbmRpY2VzLnB1c2goYmFzZUMgKyBrLCBuZXh0QyArIGssIGJhc2VDICsgayArIDEpO1xuICAgICAgICAgIGNvbEluZGljZXMucHVzaChiYXNlQyArIGsgKyAxLCBuZXh0QyArIGssIG5leHRDICsgayArIDEpO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc3QgYmFzZVQgPSBpICogcHJvZmlsZUNvbHM7XG4gICAgICAgIGNvbnN0IG5leHRUID0gKGkgKyAxKSAqIHByb2ZpbGVDb2xzO1xuICAgICAgICBmb3IgKGxldCBrID0gMDsgayA8IHByb2ZpbGVDb2xzIC0gMTsgaysrKSB7XG4gICAgICAgICAgdGVyckluZGljZXMucHVzaChiYXNlVCArIGssIG5leHRUICsgaywgYmFzZVQgKyBrICsgMSk7XG4gICAgICAgICAgdGVyckluZGljZXMucHVzaChiYXNlVCArIGsgKyAxLCBuZXh0VCArIGssIG5leHRUICsgayArIDEpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgbWF0TWFwID0ge1xuICAgICAgYXNwaGFsdDogdGhpcy5hc3BoYWx0TWF0LFxuICAgICAgZ3JhdmVsOiB0aGlzLmdyYXZlbE1hdCxcbiAgICAgIGJyb2tlbjogdGhpcy5icm9rZW5NYXQsXG4gICAgICBzbm93OiB0aGlzLnNub3dNYXQsXG4gICAgfTtcbiAgICBmb3IgKGNvbnN0IGtleSBvZiBbJ2FzcGhhbHQnLCAnZ3JhdmVsJywgJ2Jyb2tlbicsICdzbm93J10gYXMgY29uc3QpIHtcbiAgICAgIGlmIChidWNrZXRQb3Nba2V5XS5sZW5ndGggPiAwKSB7XG4gICAgICAgIGNvbnN0IGdlbyA9IG5ldyBUSFJFRS5CdWZmZXJHZW9tZXRyeSgpO1xuICAgICAgICBnZW8uc2V0QXR0cmlidXRlKCdwb3NpdGlvbicsIG5ldyBUSFJFRS5GbG9hdDMyQnVmZmVyQXR0cmlidXRlKGJ1Y2tldFBvc1trZXldLCAzKSk7XG4gICAgICAgIGdlby5zZXRBdHRyaWJ1dGUoJ3V2JywgbmV3IFRIUkVFLkZsb2F0MzJCdWZmZXJBdHRyaWJ1dGUoYnVja2V0VXZba2V5XSwgMikpO1xuICAgICAgICBnZW8uY29tcHV0ZVZlcnRleE5vcm1hbHMoKTtcbiAgICAgICAgY29uc3QgbWVzaCA9IG5ldyBUSFJFRS5NZXNoKGdlbywgbWF0TWFwW2tleV0pO1xuICAgICAgICBtZXNoLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgICAgICB0aGlzLmdyb3VwLmFkZChtZXNoKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCB0R2VvID0gbmV3IFRIUkVFLkJ1ZmZlckdlb21ldHJ5KCk7XG4gICAgdEdlby5zZXRBdHRyaWJ1dGUoJ3Bvc2l0aW9uJywgbmV3IFRIUkVFLkZsb2F0MzJCdWZmZXJBdHRyaWJ1dGUodGVyclZlcnRzLCAzKSk7XG4gICAgdEdlby5zZXRBdHRyaWJ1dGUoJ3V2JywgbmV3IFRIUkVFLkZsb2F0MzJCdWZmZXJBdHRyaWJ1dGUodGVyclV2cywgMikpO1xuICAgIHRHZW8uc2V0QXR0cmlidXRlKCdjb2xvcicsIG5ldyBUSFJFRS5GbG9hdDMyQnVmZmVyQXR0cmlidXRlKHRlcnJDb2xzLCAzKSk7XG4gICAgdEdlby5zZXRJbmRleCh0ZXJySW5kaWNlcyk7XG4gICAgdEdlby5jb21wdXRlVmVydGV4Tm9ybWFscygpO1xuICAgIGNvbnN0IHRNZXNoID0gbmV3IFRIUkVFLk1lc2godEdlbywgdGhpcy50ZXJyYWluTWF0KTtcbiAgICB0TWVzaC5yZWNlaXZlU2hhZG93ID0gdHJ1ZTtcbiAgICB0aGlzLmdyb3VwLmFkZCh0TWVzaCk7XG5cbiAgICBjb25zdCBjZW50ZXJTbXAgPSB0aGlzLnNhbXBsZXNbTWF0aC5mbG9vcih0aGlzLnNhbXBsZXMubGVuZ3RoICogMC41KV0ucG9pbnQ7XG4gICAgY29uc3QgdmFsbGV5R2VvID0gbmV3IFRIUkVFLlBsYW5lR2VvbWV0cnkoMjYwMCwgMjYwMCk7XG4gICAgdmFsbGV5R2VvLnJvdGF0ZVgoLU1hdGguUEkgLyAyKTtcbiAgICBjb25zdCB2YWxsZXlNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IGlzU25vd3lSb3V0ZSA/ICcjNDk1YTYzJyA6ICcjMjY0NDJmJyxcbiAgICAgIHJvdWdobmVzczogMC45NixcbiAgICB9KTtcbiAgICBjb25zdCB2YWxsZXlGbG9vciA9IG5ldyBUSFJFRS5NZXNoKHZhbGxleUdlbywgdmFsbGV5TWF0KTtcbiAgICB2YWxsZXlGbG9vci5wb3NpdGlvbi5zZXQoY2VudGVyU21wLngsIC0zMCwgY2VudGVyU21wLnopO1xuICAgIHRoaXMuZ3JvdXAuYWRkKHZhbGxleUZsb29yKTtcblxuICAgIC8vIENsaWZmc2lkZSBIaWdod2F5IEd1YXJkIFBvc3RzICsgU3RlZWwgVy1CZWFtIEd1YXJkcmFpbHMgKHdpdGggcmVhbGlzdGljIHVucHJvdGVjdGVkIGNsaWZmIGdhcHMgb24gZGFuZ2Vyb3VzIG1vdW50YWluIHNlY3Rpb25zISlcbiAgICBjb25zdCBwb3N0R2VvID0gbmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMjYsIDAuOTQsIDAuMjYpO1xuICAgIGNvbnN0IHBvc3RNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoeyBjb2xvcjogJyNlNmUzZGEnLCByb3VnaG5lc3M6IDAuNjUgfSk7XG4gICAgY29uc3QgaGF6YXJkUG9zdE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiAnI2RjMjYyNicsIHJvdWdobmVzczogMC40OCB9KTtcbiAgICBjb25zdCByYWlsR2VvID0gbmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMTIsIDAuMzIsIDQuMyk7XG4gICAgY29uc3QgcmFpbE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiAnI2I0YmNjNicsIHJvdWdobmVzczogMC40MiwgbWV0YWxuZXNzOiAwLjY4IH0pO1xuXG4gICAgY29uc3QgcG9zdE1hdHM6IFRIUkVFLk1hdHJpeDRbXSA9IFtdO1xuICAgIGNvbnN0IGhhemFyZE1hdHM6IFRIUkVFLk1hdHJpeDRbXSA9IFtdO1xuICAgIGNvbnN0IHJhaWxNYXRzOiBUSFJFRS5NYXRyaXg0W10gPSBbXTtcbiAgICBjb25zdCBkdW1teSA9IG5ldyBUSFJFRS5PYmplY3QzRCgpO1xuXG4gICAgZm9yIChsZXQgaSA9IDI7IGkgPCBOIC0gMjsgaSArPSAyKSB7XG4gICAgICBjb25zdCBzbXAgPSB0aGlzLnNhbXBsZXNbaV07XG4gICAgICBpZiAoc21wLnN1cmZhY2UgPT09ICdicmlkZ2UnKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHNodyA9IHNtcC5yb2FkSGFsZldpZHRoO1xuICAgICAgY29uc3QgZ3ggPSBzbXAucG9pbnQueCAtIHNtcC5yaWdodC54ICogKHNodyArIDAuMzgpO1xuICAgICAgY29uc3QgZ3kgPSBzbXAucG9pbnQueSArIDAuNDQ7XG4gICAgICBjb25zdCBneiA9IHNtcC5wb2ludC56IC0gc21wLnJpZ2h0LnogKiAoc2h3ICsgMC4zOCk7XG4gICAgICBkdW1teS5wb3NpdGlvbi5zZXQoZ3gsIGd5LCBneik7XG4gICAgICBkdW1teS5yb3RhdGlvbi5zZXQoMCwgTWF0aC5hdGFuMihzbXAudGFuZ2VudC54LCBzbXAudGFuZ2VudC56KSwgMCk7XG4gICAgICBkdW1teS5zY2FsZS5zZXQoMSwgMSwgMSk7XG4gICAgICBkdW1teS51cGRhdGVNYXRyaXgoKTtcblxuICAgICAgLy8gTGVhdmUgcmVhbGlzdGljIGJhcnJpZXIgZ2FwcyBvbiBleHBvc2VkIHJvY2t5L211ZC9ncmF2ZWwgbW91bnRhaW4gY2xpZmYgc3RyZXRjaGVzXG4gICAgICBjb25zdCBleHBvc2VkQ2xpZmYgPVxuICAgICAgICAodGhpcy5yb3V0ZS5kaWZmaWN1bHR5ID49IDMgJiYgKGkgJSAxNCA+PSA4ICYmIGkgJSAxNCA8PSAxMikpIHx8XG4gICAgICAgIChzbXAuc3VyZmFjZSA9PT0gJ211ZCcgJiYgaSAlIDggPj0gNCk7XG5cbiAgICAgIGlmIChleHBvc2VkQ2xpZmYpIHtcbiAgICAgICAgaWYgKGkgJSA0ID09PSAwKSBoYXphcmRNYXRzLnB1c2goZHVtbXkubWF0cml4LmNsb25lKCkpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgcG9zdE1hdHMucHVzaChkdW1teS5tYXRyaXguY2xvbmUoKSk7XG4gICAgICAgIGlmIChpICUgMiA9PT0gMCAmJiBpIDwgTiAtIDMpIHtcbiAgICAgICAgICBkdW1teS5wb3NpdGlvbi5zZXQoZ3gsIGd5ICsgMC4xNiwgZ3opO1xuICAgICAgICAgIGR1bW15LnVwZGF0ZU1hdHJpeCgpO1xuICAgICAgICAgIHJhaWxNYXRzLnB1c2goZHVtbXkubWF0cml4LmNsb25lKCkpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKHBvc3RNYXRzLmxlbmd0aCA+IDApIHtcbiAgICAgIGNvbnN0IHBvc3RJbnN0ID0gbmV3IFRIUkVFLkluc3RhbmNlZE1lc2gocG9zdEdlbywgcG9zdE1hdCwgcG9zdE1hdHMubGVuZ3RoKTtcbiAgICAgIHBvc3RNYXRzLmZvckVhY2goKG0sIGlkeCkgPT4gcG9zdEluc3Quc2V0TWF0cml4QXQoaWR4LCBtKSk7XG4gICAgICBwb3N0SW5zdC5pbnN0YW5jZU1hdHJpeC5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gICAgICB0aGlzLmdyb3VwLmFkZChwb3N0SW5zdCk7XG4gICAgfVxuICAgIGlmIChoYXphcmRNYXRzLmxlbmd0aCA+IDApIHtcbiAgICAgIGNvbnN0IGhhekluc3QgPSBuZXcgVEhSRUUuSW5zdGFuY2VkTWVzaChwb3N0R2VvLCBoYXphcmRQb3N0TWF0LCBoYXphcmRNYXRzLmxlbmd0aCk7XG4gICAgICBoYXphcmRNYXRzLmZvckVhY2goKG0sIGlkeCkgPT4gaGF6SW5zdC5zZXRNYXRyaXhBdChpZHgsIG0pKTtcbiAgICAgIGhhekluc3QuaW5zdGFuY2VNYXRyaXgubmVlZHNVcGRhdGUgPSB0cnVlO1xuICAgICAgdGhpcy5ncm91cC5hZGQoaGF6SW5zdCk7XG4gICAgfVxuICAgIGlmIChyYWlsTWF0cy5sZW5ndGggPiAwKSB7XG4gICAgICBjb25zdCByYWlsSW5zdCA9IG5ldyBUSFJFRS5JbnN0YW5jZWRNZXNoKHJhaWxHZW8sIHJhaWxNYXQsIHJhaWxNYXRzLmxlbmd0aCk7XG4gICAgICByYWlsTWF0cy5mb3JFYWNoKChtLCBpZHgpID0+IHJhaWxJbnN0LnNldE1hdHJpeEF0KGlkeCwgbSkpO1xuICAgICAgcmFpbEluc3QuaW5zdGFuY2VNYXRyaXgubmVlZHNVcGRhdGUgPSB0cnVlO1xuICAgICAgdGhpcy5ncm91cC5hZGQocmFpbEluc3QpO1xuICAgIH1cblxuICAgIC8vIFJhcGllciBzdGF0aWMgdHJpbWVzaCBjb2xsaWRlciBmb3Igcm9hZCAmIGN1cmJzXG4gICAgY29uc3QgcmIgPSB0aGlzLnJhcGllcldvcmxkLmNyZWF0ZVJpZ2lkQm9keSh0aGlzLlJBUElFUi5SaWdpZEJvZHlEZXNjLmZpeGVkKCkpO1xuICAgIGNvbnN0IGNvbERlc2MgPSB0aGlzLlJBUElFUi5Db2xsaWRlckRlc2MudHJpbWVzaChuZXcgRmxvYXQzMkFycmF5KGNvbFZlcnRzKSwgbmV3IFVpbnQzMkFycmF5KGNvbEluZGljZXMpKVxuICAgICAgLnNldEZyaWN0aW9uKDAuMClcbiAgICAgIC5zZXRSZXN0aXR1dGlvbigwLjA1KTtcbiAgICBjb25zdCBjb2wgPSB0aGlzLnJhcGllcldvcmxkLmNyZWF0ZUNvbGxpZGVyKGNvbERlc2MsIHJiKTtcbiAgICB0aGlzLmJvZGllcy5wdXNoKHJiKTtcbiAgICB0aGlzLmNvbGxpZGVycy5wdXNoKGNvbCk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkSGltYWxheWFuUmFuZ2Uocm5nOiAoKSA9PiBudW1iZXIpOiB2b2lkIHtcbiAgICAvLyBSZWFsaXN0aWMgc2N1bHB0ZWQgMzYwLWRlZ3JlZSBtdWx0aS1sYXllcmVkIEhpbWFsYXlhbiBtb3VudGFpbiByYW5nZSAoaGlnaC1kZXRhaWwgbm9pc2UgcmlkZ2VzISlcbiAgICBjb25zdCBjZW50ZXIgPSB0aGlzLnNhbXBsZXNbTWF0aC5mbG9vcih0aGlzLnNhbXBsZXMubGVuZ3RoICogMC41KV0ucG9pbnQ7XG4gICAgY29uc3QgcmFuZ2VNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgdmVydGV4Q29sb3JzOiB0cnVlLFxuICAgICAgcm91Z2huZXNzOiAwLjkwLFxuICAgICAgbWV0YWxuZXNzOiAwLjAyLFxuICAgIH0pO1xuXG4gICAgY29uc3QgcmluZ3MgPSBbXG4gICAgICB7IGlubmVyUjogMjkwLCBvdXRlclI6IDYyMCwgbWF4SDogMjEwLCBiYXNlWTogLTM1LCBzbm93TGluZTogMC42OCwgc2VnQTogOTYsIHNlZ1I6IDEyIH0sXG4gICAgICB7IGlubmVyUjogNTQwLCBvdXRlclI6IDExMjAsIG1heEg6IDQzMCwgYmFzZVk6IC00NSwgc25vd0xpbmU6IDAuNTIsIHNlZ0E6IDEyMCwgc2VnUjogMTYgfSxcbiAgICBdO1xuXG4gICAgZm9yIChsZXQgcmluZ0lkeCA9IDA7IHJpbmdJZHggPCByaW5ncy5sZW5ndGg7IHJpbmdJZHgrKykge1xuICAgICAgY29uc3QgY2ZnID0gcmluZ3NbcmluZ0lkeF07XG4gICAgICBjb25zdCB2ZXJ0czogbnVtYmVyW10gPSBbXTtcbiAgICAgIGNvbnN0IGNvbHM6IG51bWJlcltdID0gW107XG4gICAgICBjb25zdCBpbmRpY2VzOiBudW1iZXJbXSA9IFtdO1xuICAgICAgY29uc3QgY1Nub3cgPSBuZXcgVEhSRUUuQ29sb3IoJyNlZWY1ZmMnKTtcbiAgICAgIGNvbnN0IGNSb2NrID0gbmV3IFRIUkVFLkNvbG9yKCcjNWE2MjZlJyk7XG4gICAgICBjb25zdCBjTWlkID0gbmV3IFRIUkVFLkNvbG9yKCcjM2U1NzQ2Jyk7XG4gICAgICBjb25zdCBjRm9vdCA9IG5ldyBUSFJFRS5Db2xvcignIzJhNDUzOCcpO1xuICAgICAgY29uc3QgdG1wID0gbmV3IFRIUkVFLkNvbG9yKCk7XG5cbiAgICAgIGZvciAobGV0IHIgPSAwOyByIDw9IGNmZy5zZWdSOyByKyspIHtcbiAgICAgICAgY29uc3Qgcm4gPSByIC8gY2ZnLnNlZ1I7XG4gICAgICAgIGNvbnN0IHJhZGl1cyA9IFRIUkVFLk1hdGhVdGlscy5sZXJwKGNmZy5pbm5lclIsIGNmZy5vdXRlclIsIHJuKTtcbiAgICAgICAgLy8gQmVsbC1jdXJ2ZSByaWRnZSBlbnZlbG9wZSBzbyBwZWFrcyByaXNlIGRyYW1hdGljYWxseSBpbiB0aGUgbWlkZGxlIG9mIHRoZSByaW5nXG4gICAgICAgIGNvbnN0IGVudmVsb3BlID0gTWF0aC5zaW4ocm4gKiBNYXRoLlBJKTtcbiAgICAgICAgZm9yIChsZXQgYSA9IDA7IGEgPD0gY2ZnLnNlZ0E7IGErKykge1xuICAgICAgICAgIGNvbnN0IGFuZyA9IChhIC8gY2ZnLnNlZ0EpICogTWF0aC5QSSAqIDI7XG4gICAgICAgICAgY29uc3Qgd3ggPSBjZW50ZXIueCArIE1hdGguY29zKGFuZykgKiByYWRpdXM7XG4gICAgICAgICAgY29uc3Qgd3ogPSBjZW50ZXIueiArIE1hdGguc2luKGFuZykgKiByYWRpdXM7XG4gICAgICAgICAgY29uc3QgbiA9IHJpZGdlTm9pc2Uod3gsIHd6LCB0aGlzLnJvdXRlLnNlZWQgKiAwLjEzICsgcmluZ0lkeCAqIDcuMyk7XG4gICAgICAgICAgY29uc3QgcGVha01vZCA9IDAuNjUgKyAwLjM1ICogTWF0aC5zaW4oYW5nICogKDUgKyByaW5nSWR4ICogMykgKyBybmcoKSAqIDAuMDIpO1xuICAgICAgICAgIGNvbnN0IGVsZXYgPSBlbnZlbG9wZSAqIG4gKiBwZWFrTW9kICogY2ZnLm1heEg7XG4gICAgICAgICAgY29uc3Qgd3kgPSBjZmcuYmFzZVkgKyBlbGV2O1xuXG4gICAgICAgICAgdmVydHMucHVzaCh3eCwgd3ksIHd6KTtcblxuICAgICAgICAgIGNvbnN0IGhOb3JtID0gZWxldiAvIGNmZy5tYXhIO1xuICAgICAgICAgIGlmIChoTm9ybSA+IGNmZy5zbm93TGluZSkge1xuICAgICAgICAgICAgY29uc3Qgc0JsZW5kID0gTWF0aC5taW4oMSwgKGhOb3JtIC0gY2ZnLnNub3dMaW5lKSAvIDAuMTgpO1xuICAgICAgICAgICAgdG1wLmNvcHkoY1JvY2spLmxlcnAoY1Nub3csIHNCbGVuZCk7XG4gICAgICAgICAgfSBlbHNlIGlmIChoTm9ybSA+IGNmZy5zbm93TGluZSAqIDAuNTUpIHtcbiAgICAgICAgICAgIGNvbnN0IHJCbGVuZCA9IChoTm9ybSAtIGNmZy5zbm93TGluZSAqIDAuNTUpIC8gKGNmZy5zbm93TGluZSAqIDAuNDUpO1xuICAgICAgICAgICAgdG1wLmNvcHkoY01pZCkubGVycChjUm9jaywgckJsZW5kKTtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY29uc3QgZkJsZW5kID0gaE5vcm0gLyBNYXRoLm1heCgwLjAxLCBjZmcuc25vd0xpbmUgKiAwLjU1KTtcbiAgICAgICAgICAgIHRtcC5jb3B5KGNGb290KS5sZXJwKGNNaWQsIGZCbGVuZCk7XG4gICAgICAgICAgfVxuICAgICAgICAgIGNvbHMucHVzaCh0bXAuciwgdG1wLmcsIHRtcC5iKTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICBjb25zdCBzdHJpZGUgPSBjZmcuc2VnQSArIDE7XG4gICAgICBmb3IgKGxldCByID0gMDsgciA8IGNmZy5zZWdSOyByKyspIHtcbiAgICAgICAgZm9yIChsZXQgYSA9IDA7IGEgPCBjZmcuc2VnQTsgYSsrKSB7XG4gICAgICAgICAgY29uc3QgaTAgPSByICogc3RyaWRlICsgYTtcbiAgICAgICAgICBjb25zdCBpMSA9IGkwICsgMTtcbiAgICAgICAgICBjb25zdCBpMiA9IGkwICsgc3RyaWRlO1xuICAgICAgICAgIGNvbnN0IGkzID0gaTIgKyAxO1xuICAgICAgICAgIGluZGljZXMucHVzaChpMCwgaTIsIGkxKTtcbiAgICAgICAgICBpbmRpY2VzLnB1c2goaTEsIGkyLCBpMyk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgY29uc3QgZ2VvID0gbmV3IFRIUkVFLkJ1ZmZlckdlb21ldHJ5KCk7XG4gICAgICBnZW8uc2V0QXR0cmlidXRlKCdwb3NpdGlvbicsIG5ldyBUSFJFRS5GbG9hdDMyQnVmZmVyQXR0cmlidXRlKHZlcnRzLCAzKSk7XG4gICAgICBnZW8uc2V0QXR0cmlidXRlKCdjb2xvcicsIG5ldyBUSFJFRS5GbG9hdDMyQnVmZmVyQXR0cmlidXRlKGNvbHMsIDMpKTtcbiAgICAgIGdlby5zZXRJbmRleChpbmRpY2VzKTtcbiAgICAgIGdlby5jb21wdXRlVmVydGV4Tm9ybWFscygpO1xuXG4gICAgICBjb25zdCBtZXNoID0gbmV3IFRIUkVFLk1lc2goZ2VvLCByYW5nZU1hdCk7XG4gICAgICB0aGlzLmdyb3VwLmFkZChtZXNoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkUml2ZXJCcmlkZ2VBbmRXYXRlcmZhbGwoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuYnJpZGdlcy5sZW5ndGggPT09IDApIHJldHVybjtcblxuICAgIGNvbnN0IHdhdGVyTWF0ID0gbmV3IFRIUkVFLlNoYWRlck1hdGVyaWFsKHtcbiAgICAgIHVuaWZvcm1zOiB7XG4gICAgICAgIHVUaW1lOiB0aGlzLndhdGVyVW5pZm9ybXMudVRpbWUsXG4gICAgICAgIHVEZWVwOiB7IHZhbHVlOiBuZXcgVEhSRUUuQ29sb3IoJyMxMDVhNmQnKSB9LFxuICAgICAgICB1Rm9hbTogeyB2YWx1ZTogbmV3IFRIUkVFLkNvbG9yKCcjYmRlN2YyJykgfSxcbiAgICAgIH0sXG4gICAgICB2ZXJ0ZXhTaGFkZXI6IGBcbiAgICAgICAgdW5pZm9ybSBmbG9hdCB1VGltZTtcbiAgICAgICAgdmFyeWluZyB2ZWMyIHZVdjtcbiAgICAgICAgdm9pZCBtYWluKCkge1xuICAgICAgICAgIHZVdiA9IHV2O1xuICAgICAgICAgIHZlYzMgcCA9IHBvc2l0aW9uO1xuICAgICAgICAgIHAueSArPSBzaW4ocC54ICogMC4yNSArIHVUaW1lICogMi40KSAqIDAuMTYgKyBjb3MocC56ICogMC4yMiArIHVUaW1lICogMS45KSAqIDAuMTQ7XG4gICAgICAgICAgZ2xfUG9zaXRpb24gPSBwcm9qZWN0aW9uTWF0cml4ICogbW9kZWxWaWV3TWF0cml4ICogdmVjNChwLCAxLjApO1xuICAgICAgICB9XG4gICAgICBgLFxuICAgICAgZnJhZ21lbnRTaGFkZXI6IGBcbiAgICAgICAgdW5pZm9ybSBmbG9hdCB1VGltZTtcbiAgICAgICAgdW5pZm9ybSB2ZWMzIHVEZWVwO1xuICAgICAgICB1bmlmb3JtIHZlYzMgdUZvYW07XG4gICAgICAgIHZhcnlpbmcgdmVjMiB2VXY7XG4gICAgICAgIHZvaWQgbWFpbigpIHtcbiAgICAgICAgICBmbG9hdCByaXBwbGUgPSBzaW4odlV2LnggKiA1Mi4wICsgdVRpbWUgKiAzLjgpICogY29zKHZVdi55ICogMzAuMCAtIHVUaW1lICogMi42KTtcbiAgICAgICAgICBmbG9hdCBmb2FtID0gc21vb3Roc3RlcCgwLjU4LCAwLjkwLCByaXBwbGUpO1xuICAgICAgICAgIHZlYzMgY29sID0gbWl4KHVEZWVwLCB1Rm9hbSwgZm9hbSAqIDAuNTgpO1xuICAgICAgICAgIGdsX0ZyYWdDb2xvciA9IHZlYzQoY29sLCAwLjkyKTtcbiAgICAgICAgICAjaW5jbHVkZSA8dG9uZW1hcHBpbmdfZnJhZ21lbnQ+XG4gICAgICAgICAgI2luY2x1ZGUgPGNvbG9yc3BhY2VfZnJhZ21lbnQ+XG4gICAgICAgIH1cbiAgICAgIGAsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICB9KTtcblxuICAgIGNvbnN0IHRvd2VyTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHsgY29sb3I6ICcjYzQzZTJiJywgcm91Z2huZXNzOiAwLjQ2LCBtZXRhbG5lc3M6IDAuNDggfSk7XG4gICAgY29uc3Qgc3RlZWxNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoeyBjb2xvcjogJyM0NzU1NjknLCByb3VnaG5lc3M6IDAuNDgsIG1ldGFsbmVzczogMC42OCB9KTtcbiAgICBjb25zdCBjb25jcmV0ZU1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiAnIzljYTNhZicsIHJvdWdobmVzczogMC44OCwgbWV0YWxuZXNzOiAwLjA0IH0pO1xuICAgIGNvbnN0IHRpbWJlck1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiAnIzZiNGMzNScsIHJvdWdobmVzczogMC45LCBtZXRhbG5lc3M6IDAuMDIgfSk7XG4gICAgY29uc3QgY2FibGVNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoeyBjb2xvcjogJyMyYjMwMzgnLCByb3VnaG5lc3M6IDAuNTUsIG1ldGFsbmVzczogMC43MiB9KTtcbiAgICBjb25zdCBoYXphcmRNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoeyBjb2xvcjogJyNmNTllMGInLCByb3VnaG5lc3M6IDAuNDUgfSk7XG4gICAgY29uc3Qgcml2ZXJHZW8gPSBuZXcgVEhSRUUuUGxhbmVHZW9tZXRyeSgzNDAsIDgyLCAyMCwgMTApO1xuICAgIHJpdmVyR2VvLnJvdGF0ZVgoLU1hdGguUEkgLyAyKTtcblxuICAgIGZvciAoY29uc3QgYnogb2YgdGhpcy5icmlkZ2VzKSB7XG4gICAgICBjb25zdCBiU2FtcGxlcyA9IHRoaXMuc2FtcGxlcy5maWx0ZXIoKHMpID0+IHMudCA+PSBiei5zdGFydFQgJiYgcy50IDw9IGJ6LmVuZFQpO1xuICAgICAgaWYgKGJTYW1wbGVzLmxlbmd0aCA8IDMpIGNvbnRpbnVlO1xuXG4gICAgICBjb25zdCBzdGFydCA9IGJTYW1wbGVzWzBdO1xuICAgICAgY29uc3QgbWlkID0gYlNhbXBsZXNbTWF0aC5mbG9vcihiU2FtcGxlcy5sZW5ndGggLyAyKV07XG4gICAgICBjb25zdCBlbmQgPSBiU2FtcGxlc1tiU2FtcGxlcy5sZW5ndGggLSAxXTtcbiAgICAgIGNvbnN0IGh3ID0gYnouaGFsZldpZHRoICsgMC4zNTtcblxuICAgICAgLy8gRmxvd2luZyBIaW1hbGF5YW4gcml2ZXIgYmVuZWF0aCBldmVyeSBicmlkZ2VcbiAgICAgIGNvbnN0IHJpdmVyID0gbmV3IFRIUkVFLk1lc2gocml2ZXJHZW8sIHdhdGVyTWF0KTtcbiAgICAgIHJpdmVyLnBvc2l0aW9uLnNldChtaWQucG9pbnQueCwgbWlkLnBvaW50LnkgLSA5LjgsIG1pZC5wb2ludC56KTtcbiAgICAgIHJpdmVyLnJvdGF0aW9uLnkgPSBNYXRoLmF0YW4yKG1pZC50YW5nZW50LngsIG1pZC50YW5nZW50LnopO1xuICAgICAgdGhpcy5ncm91cC5hZGQocml2ZXIpO1xuXG4gICAgICBpZiAoYnoudHlwZSA9PT0gJ3N1c3BlbnNpb24nKSB7XG4gICAgICAgIHRoaXMuYnJpZGdlTWlkUG9pbnQgPSBtaWQucG9pbnQuY2xvbmUoKTtcblxuICAgICAgICAvLyBDYXNjYWRpbmcgSGltYWxheWFuIFdhdGVyZmFsbCBvdmVybG9va2luZyB0aGUgbWFpbiBzdXNwZW5zaW9uIGJyaWRnZSFcbiAgICAgICAgY29uc3Qgd2ZNYXQgPSBuZXcgVEhSRUUuU2hhZGVyTWF0ZXJpYWwoe1xuICAgICAgICAgIHVuaWZvcm1zOiB7IHVUaW1lOiB0aGlzLndhdGVyVW5pZm9ybXMudVRpbWUgfSxcbiAgICAgICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgICAgICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgICAgICAgICBzaWRlOiBUSFJFRS5Eb3VibGVTaWRlLFxuICAgICAgICAgIHZlcnRleFNoYWRlcjogYFxuICAgICAgICAgICAgdmFyeWluZyB2ZWMyIHZVdjtcbiAgICAgICAgICAgIHZvaWQgbWFpbigpIHtcbiAgICAgICAgICAgICAgdlV2ID0gdXY7XG4gICAgICAgICAgICAgIGdsX1Bvc2l0aW9uID0gcHJvamVjdGlvbk1hdHJpeCAqIG1vZGVsVmlld01hdHJpeCAqIHZlYzQocG9zaXRpb24sIDEuMCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgYCxcbiAgICAgICAgICBmcmFnbWVudFNoYWRlcjogYFxuICAgICAgICAgICAgdW5pZm9ybSBmbG9hdCB1VGltZTtcbiAgICAgICAgICAgIHZhcnlpbmcgdmVjMiB2VXY7XG4gICAgICAgICAgICB2b2lkIG1haW4oKSB7XG4gICAgICAgICAgICAgIGZsb2F0IHN0cmVhbSA9IHNpbih2VXYueCAqIDI2LjApICogMC41ICsgMC41O1xuICAgICAgICAgICAgICBmbG9hdCBmYWxsID0gc2luKHZVdi55ICogMjguMCArIHVUaW1lICogOS41KSAqIDAuNSArIDAuNTtcbiAgICAgICAgICAgICAgZmxvYXQgZWRnZSA9IHNtb290aHN0ZXAoMC4wLCAwLjE4LCB2VXYueCkgKiBzbW9vdGhzdGVwKDEuMCwgMC44MiwgdlV2LngpO1xuICAgICAgICAgICAgICBmbG9hdCBmb2FtID0gbWl4KDAuNTUsIDEuMCwgc3RyZWFtICogZmFsbCk7XG4gICAgICAgICAgICAgIHZlYzMgY29sID0gbWl4KHZlYzMoMC41NSwgMC44MiwgMC45MiksIHZlYzMoMC45NSwgMC45OCwgMS4wKSwgZm9hbSk7XG4gICAgICAgICAgICAgIGdsX0ZyYWdDb2xvciA9IHZlYzQoY29sLCBlZGdlICogMC44NCk7XG4gICAgICAgICAgICAgICNpbmNsdWRlIDx0b25lbWFwcGluZ19mcmFnbWVudD5cbiAgICAgICAgICAgICAgI2luY2x1ZGUgPGNvbG9yc3BhY2VfZnJhZ21lbnQ+XG4gICAgICAgICAgICB9XG4gICAgICAgICAgYCxcbiAgICAgICAgfSk7XG4gICAgICAgIGNvbnN0IHdmR2VvID0gbmV3IFRIUkVFLlBsYW5lR2VvbWV0cnkoOC41LCA0MiwgNCwgOCk7XG4gICAgICAgIGNvbnN0IHdhdGVyZmFsbCA9IG5ldyBUSFJFRS5NZXNoKHdmR2VvLCB3Zk1hdCk7XG4gICAgICAgIHdhdGVyZmFsbC5wb3NpdGlvbi5zZXQoXG4gICAgICAgICAgbWlkLnBvaW50LnggKyBtaWQucmlnaHQueCAqIDQ2LFxuICAgICAgICAgIG1pZC5wb2ludC55ICsgMTEsXG4gICAgICAgICAgbWlkLnBvaW50LnogKyBtaWQucmlnaHQueiAqIDQ2XG4gICAgICAgICk7XG4gICAgICAgIHdhdGVyZmFsbC5sb29rQXQobWlkLnBvaW50LngsIG1pZC5wb2ludC55ICsgNCwgbWlkLnBvaW50LnopO1xuICAgICAgICB0aGlzLmdyb3VwLmFkZCh3YXRlcmZhbGwpO1xuXG4gICAgICAgIC8vIFJlZCBTdXNwZW5zaW9uIFRvd2Vyc1xuICAgICAgICBmb3IgKGNvbnN0IGFuY2hvciBvZiBbc3RhcnQsIGVuZF0pIHtcbiAgICAgICAgICBmb3IgKGNvbnN0IHNpZGUgb2YgWy0xLCAxXSkge1xuICAgICAgICAgICAgY29uc3QgcHlsb24gPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC42OCwgMTQuNSwgMC42OCksIHRvd2VyTWF0KTtcbiAgICAgICAgICAgIHB5bG9uLnBvc2l0aW9uLnNldChcbiAgICAgICAgICAgICAgYW5jaG9yLnBvaW50LnggKyBhbmNob3IucmlnaHQueCAqIGh3ICogc2lkZSxcbiAgICAgICAgICAgICAgYW5jaG9yLnBvaW50LnkgKyA2LjcsXG4gICAgICAgICAgICAgIGFuY2hvci5wb2ludC56ICsgYW5jaG9yLnJpZ2h0LnogKiBodyAqIHNpZGVcbiAgICAgICAgICAgICk7XG4gICAgICAgICAgICBweWxvbi5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgICAgICAgIHRoaXMuZ3JvdXAuYWRkKHB5bG9uKTtcbiAgICAgICAgICB9XG4gICAgICAgICAgY29uc3QgYmFyID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KGh3ICogMiArIDAuODUsIDAuNjIsIDAuNjIpLCB0b3dlck1hdCk7XG4gICAgICAgICAgYmFyLnBvc2l0aW9uLnNldChhbmNob3IucG9pbnQueCwgYW5jaG9yLnBvaW50LnkgKyAxMy4wLCBhbmNob3IucG9pbnQueik7XG4gICAgICAgICAgYmFyLnJvdGF0aW9uLnkgPSBNYXRoLmF0YW4yKGFuY2hvci50YW5nZW50LngsIGFuY2hvci50YW5nZW50LnopO1xuICAgICAgICAgIHRoaXMuZ3JvdXAuYWRkKGJhcik7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBTaWRlIGd1YXJkcmFpbHMgKyB2ZXJ0aWNhbCBzdXNwZW5kZXIgY2FibGVzXG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgYlNhbXBsZXMubGVuZ3RoIC0gMTsgaSsrKSB7XG4gICAgICAgICAgY29uc3QgYSA9IGJTYW1wbGVzW2ldO1xuICAgICAgICAgIGNvbnN0IGIgPSBiU2FtcGxlc1tpICsgMV07XG4gICAgICAgICAgY29uc3QgbGVuID0gYS5wb2ludC5kaXN0YW5jZVRvKGIucG9pbnQpO1xuICAgICAgICAgIGNvbnN0IHlhdyA9IE1hdGguYXRhbjIoYS50YW5nZW50LngsIGEudGFuZ2VudC56KTtcbiAgICAgICAgICBjb25zdCB1ID0gaSAvIE1hdGgubWF4KDEsIGJTYW1wbGVzLmxlbmd0aCAtIDEpO1xuICAgICAgICAgIGNvbnN0IGNhYmxlSCA9IDMuMiArIE1hdGgucG93KCh1IC0gMC41KSAqIDIsIDIpICogOS41O1xuICAgICAgICAgIGZvciAoY29uc3Qgc2lkZSBvZiBbLTEsIDFdKSB7XG4gICAgICAgICAgICBjb25zdCByYWlsID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMTgsIDEuMTIsIGxlbiArIDAuMTIpLCBjYWJsZU1hdCk7XG4gICAgICAgICAgICByYWlsLnBvc2l0aW9uLnNldChcbiAgICAgICAgICAgICAgKGEucG9pbnQueCArIGIucG9pbnQueCkgKiAwLjUgKyBhLnJpZ2h0LnggKiBodyAqIHNpZGUsXG4gICAgICAgICAgICAgIChhLnBvaW50LnkgKyBiLnBvaW50LnkpICogMC41ICsgMC42NSxcbiAgICAgICAgICAgICAgKGEucG9pbnQueiArIGIucG9pbnQueikgKiAwLjUgKyBhLnJpZ2h0LnogKiBodyAqIHNpZGVcbiAgICAgICAgICAgICk7XG4gICAgICAgICAgICByYWlsLnJvdGF0aW9uLnkgPSB5YXc7XG4gICAgICAgICAgICB0aGlzLmdyb3VwLmFkZChyYWlsKTtcblxuICAgICAgICAgICAgaWYgKGkgJSAyID09PSAwKSB7XG4gICAgICAgICAgICAgIGNvbnN0IGhhbmdlciA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuMDQsIDAuMDQsIGNhYmxlSCwgNiksIGNhYmxlTWF0KTtcbiAgICAgICAgICAgICAgaGFuZ2VyLnBvc2l0aW9uLnNldChcbiAgICAgICAgICAgICAgICBhLnBvaW50LnggKyBhLnJpZ2h0LnggKiBodyAqIHNpZGUsXG4gICAgICAgICAgICAgICAgYS5wb2ludC55ICsgY2FibGVIICogMC41ICsgMC42LFxuICAgICAgICAgICAgICAgIGEucG9pbnQueiArIGEucmlnaHQueiAqIGh3ICogc2lkZVxuICAgICAgICAgICAgICApO1xuICAgICAgICAgICAgICB0aGlzLmdyb3VwLmFkZChoYW5nZXIpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChiei50eXBlID09PSAnc3RlZWwnKSB7XG4gICAgICAgIC8vIFN0ZWVsIFRydXNzIE1vdW50YWluIEJyaWRnZSAoaGVhdnkgZ3JleSBzdGVlbCBzaWRlIHRydXNzZXMgKyBvdmVyaGVhZCBjcm9zcy1icmFjZXMpXG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgYlNhbXBsZXMubGVuZ3RoIC0gMTsgaSsrKSB7XG4gICAgICAgICAgY29uc3QgYSA9IGJTYW1wbGVzW2ldO1xuICAgICAgICAgIGNvbnN0IGIgPSBiU2FtcGxlc1tpICsgMV07XG4gICAgICAgICAgY29uc3QgbGVuID0gYS5wb2ludC5kaXN0YW5jZVRvKGIucG9pbnQpO1xuICAgICAgICAgIGNvbnN0IHlhdyA9IE1hdGguYXRhbjIoYS50YW5nZW50LngsIGEudGFuZ2VudC56KTtcbiAgICAgICAgICBmb3IgKGNvbnN0IHNpZGUgb2YgWy0xLCAxXSkge1xuICAgICAgICAgICAgY29uc3QgbG93QmVhbSA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjI2LCAwLjQ1LCBsZW4gKyAwLjE0KSwgc3RlZWxNYXQpO1xuICAgICAgICAgICAgbG93QmVhbS5wb3NpdGlvbi5zZXQoXG4gICAgICAgICAgICAgIChhLnBvaW50LnggKyBiLnBvaW50LngpICogMC41ICsgYS5yaWdodC54ICogaHcgKiBzaWRlLFxuICAgICAgICAgICAgICAoYS5wb2ludC55ICsgYi5wb2ludC55KSAqIDAuNSArIDAuMzUsXG4gICAgICAgICAgICAgIChhLnBvaW50LnogKyBiLnBvaW50LnopICogMC41ICsgYS5yaWdodC56ICogaHcgKiBzaWRlXG4gICAgICAgICAgICApO1xuICAgICAgICAgICAgbG93QmVhbS5yb3RhdGlvbi55ID0geWF3O1xuICAgICAgICAgICAgdGhpcy5ncm91cC5hZGQobG93QmVhbSk7XG5cbiAgICAgICAgICAgIGNvbnN0IHRvcEJlYW0gPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4yNiwgMC4zNSwgbGVuICsgMC4xNCksIHN0ZWVsTWF0KTtcbiAgICAgICAgICAgIHRvcEJlYW0ucG9zaXRpb24uc2V0KFxuICAgICAgICAgICAgICAoYS5wb2ludC54ICsgYi5wb2ludC54KSAqIDAuNSArIGEucmlnaHQueCAqIGh3ICogc2lkZSxcbiAgICAgICAgICAgICAgKGEucG9pbnQueSArIGIucG9pbnQueSkgKiAwLjUgKyA0LjgsXG4gICAgICAgICAgICAgIChhLnBvaW50LnogKyBiLnBvaW50LnopICogMC41ICsgYS5yaWdodC56ICogaHcgKiBzaWRlXG4gICAgICAgICAgICApO1xuICAgICAgICAgICAgdG9wQmVhbS5yb3RhdGlvbi55ID0geWF3O1xuICAgICAgICAgICAgdGhpcy5ncm91cC5hZGQodG9wQmVhbSk7XG5cbiAgICAgICAgICAgIGNvbnN0IHBvc3QgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4yOCwgNC45LCAwLjI4KSwgc3RlZWxNYXQpO1xuICAgICAgICAgICAgcG9zdC5wb3NpdGlvbi5zZXQoYS5wb2ludC54ICsgYS5yaWdodC54ICogaHcgKiBzaWRlLCBhLnBvaW50LnkgKyAyLjQ1LCBhLnBvaW50LnogKyBhLnJpZ2h0LnogKiBodyAqIHNpZGUpO1xuICAgICAgICAgICAgcG9zdC5yb3RhdGlvbi55ID0geWF3O1xuICAgICAgICAgICAgdGhpcy5ncm91cC5hZGQocG9zdCk7XG4gICAgICAgICAgfVxuICAgICAgICAgIGlmIChpICUgMiA9PT0gMCkge1xuICAgICAgICAgICAgY29uc3QgY3Jvc3MgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoaHcgKiAyICsgMC40LCAwLjI4LCAwLjI4KSwgc3RlZWxNYXQpO1xuICAgICAgICAgICAgY3Jvc3MucG9zaXRpb24uc2V0KGEucG9pbnQueCwgYS5wb2ludC55ICsgNC44NSwgYS5wb2ludC56KTtcbiAgICAgICAgICAgIGNyb3NzLnJvdGF0aW9uLnkgPSB5YXc7XG4gICAgICAgICAgICB0aGlzLmdyb3VwLmFkZChjcm9zcyk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGJ6LnR5cGUgPT09ICdjb25jcmV0ZScpIHtcbiAgICAgICAgLy8gQ29uY3JldGUgSGlnaHdheSBCcmlkZ2UgKHRhbGwgY29uY3JldGUgZ29yZ2UgcGllcnMgKyBzb2xpZCBjb25jcmV0ZSBzaWRlIHBhcmFwZXRzKVxuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGJTYW1wbGVzLmxlbmd0aCAtIDE7IGkrKykge1xuICAgICAgICAgIGNvbnN0IGEgPSBiU2FtcGxlc1tpXTtcbiAgICAgICAgICBjb25zdCBiID0gYlNhbXBsZXNbaSArIDFdO1xuICAgICAgICAgIGNvbnN0IGxlbiA9IGEucG9pbnQuZGlzdGFuY2VUbyhiLnBvaW50KTtcbiAgICAgICAgICBjb25zdCB5YXcgPSBNYXRoLmF0YW4yKGEudGFuZ2VudC54LCBhLnRhbmdlbnQueik7XG4gICAgICAgICAgZm9yIChjb25zdCBzaWRlIG9mIFstMSwgMV0pIHtcbiAgICAgICAgICAgIGNvbnN0IHdhbGwgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4zOCwgMS4wNSwgbGVuICsgMC4xMiksIGNvbmNyZXRlTWF0KTtcbiAgICAgICAgICAgIHdhbGwucG9zaXRpb24uc2V0KFxuICAgICAgICAgICAgICAoYS5wb2ludC54ICsgYi5wb2ludC54KSAqIDAuNSArIGEucmlnaHQueCAqIGh3ICogc2lkZSxcbiAgICAgICAgICAgICAgKGEucG9pbnQueSArIGIucG9pbnQueSkgKiAwLjUgKyAwLjUyLFxuICAgICAgICAgICAgICAoYS5wb2ludC56ICsgYi5wb2ludC56KSAqIDAuNSArIGEucmlnaHQueiAqIGh3ICogc2lkZVxuICAgICAgICAgICAgKTtcbiAgICAgICAgICAgIHdhbGwucm90YXRpb24ueSA9IHlhdztcbiAgICAgICAgICAgIHRoaXMuZ3JvdXAuYWRkKHdhbGwpO1xuICAgICAgICAgIH1cbiAgICAgICAgICBpZiAoaSA9PT0gTWF0aC5mbG9vcihiU2FtcGxlcy5sZW5ndGggKiAwLjMpIHx8IGkgPT09IE1hdGguZmxvb3IoYlNhbXBsZXMubGVuZ3RoICogMC43KSkge1xuICAgICAgICAgICAgY29uc3QgcGllciA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeShodyAqIDEuNiwgMTIuMCwgMS42KSwgY29uY3JldGVNYXQpO1xuICAgICAgICAgICAgcGllci5wb3NpdGlvbi5zZXQoYS5wb2ludC54LCBhLnBvaW50LnkgLSA2LjAsIGEucG9pbnQueik7XG4gICAgICAgICAgICBwaWVyLnJvdGF0aW9uLnkgPSB5YXc7XG4gICAgICAgICAgICB0aGlzLmdyb3VwLmFkZChwaWVyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAoYnoudHlwZSA9PT0gJ3NpbmdsZV9sYW5lJykge1xuICAgICAgICAvLyBOYXJyb3cgU2luZ2xlLUxhbmUgT2xkIFJ1cmFsIE1vdW50YWluIEJyaWRnZSAod2VhdGhlcmVkIHRpbWJlciByYWlscyArIGhhemFyZCBhcHByb2FjaCBtYXJrZXJzKVxuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGJTYW1wbGVzLmxlbmd0aCAtIDE7IGkrKykge1xuICAgICAgICAgIGNvbnN0IGEgPSBiU2FtcGxlc1tpXTtcbiAgICAgICAgICBjb25zdCBiID0gYlNhbXBsZXNbaSArIDFdO1xuICAgICAgICAgIGNvbnN0IGxlbiA9IGEucG9pbnQuZGlzdGFuY2VUbyhiLnBvaW50KTtcbiAgICAgICAgICBjb25zdCB5YXcgPSBNYXRoLmF0YW4yKGEudGFuZ2VudC54LCBhLnRhbmdlbnQueik7XG4gICAgICAgICAgZm9yIChjb25zdCBzaWRlIG9mIFstMSwgMV0pIHtcbiAgICAgICAgICAgIGNvbnN0IHJhaWwgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4yMiwgMC44NSwgbGVuICsgMC4xMCksIHRpbWJlck1hdCk7XG4gICAgICAgICAgICByYWlsLnBvc2l0aW9uLnNldChcbiAgICAgICAgICAgICAgKGEucG9pbnQueCArIGIucG9pbnQueCkgKiAwLjUgKyBhLnJpZ2h0LnggKiBodyAqIHNpZGUsXG4gICAgICAgICAgICAgIChhLnBvaW50LnkgKyBiLnBvaW50LnkpICogMC41ICsgMC40NCxcbiAgICAgICAgICAgICAgKGEucG9pbnQueiArIGIucG9pbnQueikgKiAwLjUgKyBhLnJpZ2h0LnogKiBodyAqIHNpZGVcbiAgICAgICAgICAgICk7XG4gICAgICAgICAgICByYWlsLnJvdGF0aW9uLnkgPSB5YXc7XG4gICAgICAgICAgICB0aGlzLmdyb3VwLmFkZChyYWlsKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgLy8gQnJpZ2h0IHllbGxvdy1ibGFjayBoYXphcmQgZW50cnkgYm9sbGFyZHMgYXQgYm90aCBlbmRzIG9mIHNpbmdsZS1sYW5lIGJyaWRnZVxuICAgICAgICBmb3IgKGNvbnN0IGVuZFNtcCBvZiBbc3RhcnQsIGVuZF0pIHtcbiAgICAgICAgICBmb3IgKGNvbnN0IHNpZGUgb2YgWy0xLCAxXSkge1xuICAgICAgICAgICAgY29uc3QgYm9sbGFyZCA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjMyLCAxLjUsIDAuMzIpLCBoYXphcmRNYXQpO1xuICAgICAgICAgICAgYm9sbGFyZC5wb3NpdGlvbi5zZXQoXG4gICAgICAgICAgICAgIGVuZFNtcC5wb2ludC54ICsgZW5kU21wLnJpZ2h0LnggKiBodyAqIHNpZGUsXG4gICAgICAgICAgICAgIGVuZFNtcC5wb2ludC55ICsgMC43NSxcbiAgICAgICAgICAgICAgZW5kU21wLnBvaW50LnogKyBlbmRTbXAucmlnaHQueiAqIGh3ICogc2lkZVxuICAgICAgICAgICAgKTtcbiAgICAgICAgICAgIHRoaXMuZ3JvdXAuYWRkKGJvbGxhcmQpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRQcm9wc0FuZFpvbmVzKHByb3BzR2x0ZjogVEhSRUUuR3JvdXAsIHJuZzogKCkgPT4gbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZmluZFByb3RvID0gKG5hbWU6IHN0cmluZyk6IFRIUkVFLk9iamVjdDNEIHwgbnVsbCA9PiB7XG4gICAgICBsZXQgZm91bmQ6IFRIUkVFLk9iamVjdDNEIHwgbnVsbCA9IG51bGw7XG4gICAgICBwcm9wc0dsdGYudHJhdmVyc2UoKG8pID0+IHtcbiAgICAgICAgaWYgKG8ubmFtZSA9PT0gbmFtZSkgZm91bmQgPSBvO1xuICAgICAgfSk7XG4gICAgICByZXR1cm4gZm91bmQ7XG4gICAgfTtcblxuICAgIC8vIFRocmVlIHZpbGxhZ2UgaG91c2Ugc3R5bGVzICh0aWxlIHJvb2YsIHRpbiByb29mLCBjb25jcmV0ZSB3aXRoIHJvb2YgdGVycmFjZSksIHZhcmllZCBhbG9uZyB0aGUgcm9hZFxuICAgIC8vIFdhbGtpbmcgdmlsbGFnZXJzOiB0aHJlZSBjbG90aGluZyB2YXJpYW50cyBidWlsdCBpbiBzY3JpcHRzL2J1aWxkX21vZGVscy5weVxuICAgIGNvbnN0IHZpbGxhZ2VyVmFyaWFudHMgPSBbJ05lcGFsaVZpbGxhZ2VyQScsICdOZXBhbGlWaWxsYWdlckInLCAnTmVwYWxpVmlsbGFnZXJDJ11cbiAgICAgIC5tYXAoKG5hbWUpID0+ICh7IG5hbWUsIHByb3RvOiBmaW5kUHJvdG8obmFtZSkgfSkpXG4gICAgICAuZmlsdGVyKCh2KTogdiBpcyB7IG5hbWU6IHN0cmluZzsgcHJvdG86IFRIUkVFLk9iamVjdDNEIH0gPT4gdi5wcm90byAhPT0gbnVsbCk7XG4gICAgY29uc3QgaG91c2VQcm90b3MgPSBbJ05lcGFsaUhvdXNlJywgJ05lcGFsaUhvdXNlVGluJywgJ05lcGFsaUhvdXNlRmxhdCddXG4gICAgICAubWFwKChuYW1lKSA9PiBmaW5kUHJvdG8obmFtZSkpXG4gICAgICAuZmlsdGVyKChwKTogcCBpcyBUSFJFRS5PYmplY3QzRCA9PiBwICE9PSBudWxsKTtcbiAgICBjb25zdCBzaG9wUHJvdG8gPSBmaW5kUHJvdG8oJ05lcGFsaVNob3AnKTtcbiAgICBjb25zdCBzdHVwYVByb3RvID0gZmluZFByb3RvKCdTdHVwYVRlbXBsZScpO1xuICAgIGNvbnN0IHRyZWVQcm90byA9IGZpbmRQcm90bygnUGluZVRyZWUnKTtcbiAgICBjb25zdCBwdW1wUHJvdG8gPSBmaW5kUHJvdG8oJ1BldHJvbFB1bXAnKTtcbiAgICBjb25zdCBwYXhQcm90byA9IGZpbmRQcm90bygnUGFzc2VuZ2VyJyk7XG4gICAgY29uc3Qgc2lnblByb3RvID0gZmluZFByb3RvKCdUcmFmZmljU2lnbicpO1xuICAgIGNvbnN0IGttUHJvdG8gPSBmaW5kUHJvdG8oJ0ttU3RvbmUnKTtcblxuICAgIGNvbnN0IGh3ID0gdGhpcy5yb2FkSGFsZldpZHRoO1xuXG4gICAgY29uc3Qgc3RvcExpc3QgPSBbXG4gICAgICB7IGVuOiAnS2FsYW5raSBCdXMgUGFyaycsIG5lOiAnXHUwOTE1XHUwOTMyXHUwOTAyXHUwOTE1XHUwOTQwIFx1MDkyQ1x1MDkzOFx1MDkyQVx1MDkzRVx1MDkzMFx1MDk0RFx1MDkxNScgfSxcbiAgICAgIHsgZW46ICdUaGFua290IFBhc3MnLCBuZTogJ1x1MDkyNVx1MDkzRVx1MDkyOFx1MDkxNVx1MDk0Qlx1MDkxRiBcdTA5MkRcdTA5MjhcdTA5NERcdTA5MUNcdTA5NERcdTA5MkZcdTA5M0VcdTA5MTknIH0sXG4gICAgICB7IGVuOiAnTmF1YmlzZSBCYXphYXInLCBuZTogJ1x1MDkyOFx1MDk0Q1x1MDkyQ1x1MDkzRlx1MDkzOFx1MDk0NyBcdTA5MkNcdTA5MUNcdTA5M0VcdTA5MzAnIH0sXG4gICAgICB7IGVuOiAnTXVnbGluZyBKdW5jdGlvbicsIG5lOiAnXHUwOTJFXHUwOTQxXHUwOTE3XHUwOTREXHUwOTMyXHUwOTNGXHUwOTI4IFx1MDkxQVx1MDk0Qlx1MDkxNScgfSxcbiAgICAgIHsgZW46ICdEdW1yZSBWaWxsYWdlJywgbmU6ICdcdTA5MjFcdTA5NDFcdTA5MkVcdTA5NERcdTA5MzBcdTA5NDcgXHUwOTE3XHUwOTNFXHUwOTA5XHUwOTAxJyB9LFxuICAgICAgeyBlbjogJ0hpbWFsYXlhbiBUZXJtaW51cycsIG5lOiAnXHUwOTM5XHUwOTNGXHUwOTJFXHUwOTNFXHUwOTMyXHUwOTJGXHUwOTI4IFx1MDkyQ1x1MDkzOFx1MDkyQVx1MDkzRVx1MDkzMFx1MDk0RFx1MDkxNScgfSxcbiAgICBdO1xuXG4gICAgZm9yIChsZXQgc0lkeCA9IDA7IHNJZHggPCB0aGlzLnJvdXRlLnN0b3BzOyBzSWR4KyspIHtcbiAgICAgIGNvbnN0IHQgPSAoc0lkeCArIDEpIC8gdGhpcy5yb3V0ZS5zdG9wcztcbiAgICAgIGNvbnN0IGNsYW1wZWRUID0gTWF0aC5taW4oMC45NiwgdCAqIDAuOTYpO1xuICAgICAgY29uc3Qgc2FtcGxlSWR4ID0gTWF0aC5taW4odGhpcy5zYW1wbGVzLmxlbmd0aCAtIDEsIE1hdGguZmxvb3IoY2xhbXBlZFQgKiAodGhpcy5zYW1wbGVzLmxlbmd0aCAtIDEpKSk7XG4gICAgICBjb25zdCBzbXAgPSB0aGlzLnNhbXBsZXNbc2FtcGxlSWR4XTtcbiAgICAgIGNvbnN0IHlhdyA9IE1hdGguYXRhbjIoc21wLnRhbmdlbnQueCwgc21wLnRhbmdlbnQueik7XG5cbiAgICAgIGNvbnN0IHJpbmdHZW8gPSBuZXcgVEhSRUUuUmluZ0dlb21ldHJ5KDIuNiwgMy4zNSwgMjgpO1xuICAgICAgcmluZ0dlby5yb3RhdGVYKC1NYXRoLlBJIC8gMik7XG4gICAgICBjb25zdCByaW5nTWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICAgICAgY29sb3I6ICcjMjJlNThiJyxcbiAgICAgICAgc2lkZTogVEhSRUUuRG91YmxlU2lkZSxcbiAgICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICAgIG9wYWNpdHk6IDAuNzgsXG4gICAgICB9KTtcbiAgICAgIGNvbnN0IHJpbmdNZXNoID0gbmV3IFRIUkVFLk1lc2gocmluZ0dlbywgcmluZ01hdCk7XG4gICAgICByaW5nTWVzaC5wb3NpdGlvbi5zZXQoc21wLnBvaW50LngsIHNtcC5wb2ludC55ICsgMC4wOCwgc21wLnBvaW50LnopO1xuICAgICAgdGhpcy5ncm91cC5hZGQocmluZ01lc2gpO1xuXG4gICAgICBjb25zdCBzaGVsdGVyID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgICBjb25zdCByb29mID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgyLjYsIDAuMiwgNS40KSxcbiAgICAgICAgbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHsgY29sb3I6ICcjYzkzNDI0Jywgcm91Z2huZXNzOiAwLjU4IH0pXG4gICAgICApO1xuICAgICAgcm9vZi5wb3NpdGlvbi5zZXQoMCwgMi44LCAwKTtcbiAgICAgIHNoZWx0ZXIuYWRkKHJvb2YpO1xuICAgICAgY29uc3QgcG9zdE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiAnIzJiMzAzOCcsIHJvdWdobmVzczogMC43IH0pO1xuICAgICAgZm9yIChjb25zdCBweiBvZiBbLTIuMiwgMi4yXSkge1xuICAgICAgICBjb25zdCBwb3N0ID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMTgsIDIuOCwgMC4xOCksIHBvc3RNYXQpO1xuICAgICAgICBwb3N0LnBvc2l0aW9uLnNldCgwLjksIDEuNCwgcHopO1xuICAgICAgICBzaGVsdGVyLmFkZChwb3N0KTtcbiAgICAgIH1cbiAgICAgIHNoZWx0ZXIucG9zaXRpb24uc2V0KFxuICAgICAgICBzbXAucG9pbnQueCArIHNtcC5yaWdodC54ICogKGh3ICsgMi4yKSxcbiAgICAgICAgc21wLnBvaW50LnksXG4gICAgICAgIHNtcC5wb2ludC56ICsgc21wLnJpZ2h0LnogKiAoaHcgKyAyLjIpXG4gICAgICApO1xuICAgICAgc2hlbHRlci5yb3RhdGlvbi55ID0geWF3O1xuICAgICAgdGhpcy5ncm91cC5hZGQoc2hlbHRlcik7XG5cbiAgICAgIGNvbnN0IHdhaXRpbmdDb3VudCA9IHNJZHggPT09IHRoaXMucm91dGUuc3RvcHMgLSAxID8gMCA6IDQgKyBNYXRoLmZsb29yKHJuZygpICogNSk7XG4gICAgICBjb25zdCBwYXhNZXNoZXM6IFRIUkVFLk9iamVjdDNEW10gPSBbXTtcbiAgICAgIGNvbnN0IHBheEhvbWVQb3M6IFRIUkVFLlZlY3RvcjNbXSA9IFtdO1xuICAgICAgaWYgKHBheFByb3RvKSB7XG4gICAgICAgIGZvciAobGV0IHBJZHggPSAwOyBwSWR4IDwgTWF0aC5taW4od2FpdGluZ0NvdW50LCA1KTsgcElkeCsrKSB7XG4gICAgICAgICAgY29uc3QgcGF4ID0gcGF4UHJvdG8uY2xvbmUodHJ1ZSk7XG4gICAgICAgICAgY29uc3QgYWxvbmcgPSAocElkeCAtIDIpICogMC45MjtcbiAgICAgICAgICBjb25zdCBwUG9zID0gbmV3IFRIUkVFLlZlY3RvcjMoXG4gICAgICAgICAgICBzbXAucG9pbnQueCArIHNtcC5yaWdodC54ICogKGh3ICsgMS4xNSkgKyBzbXAudGFuZ2VudC54ICogYWxvbmcsXG4gICAgICAgICAgICBzbXAucG9pbnQueSxcbiAgICAgICAgICAgIHNtcC5wb2ludC56ICsgc21wLnJpZ2h0LnogKiAoaHcgKyAxLjE1KSArIHNtcC50YW5nZW50LnogKiBhbG9uZ1xuICAgICAgICAgICk7XG4gICAgICAgICAgcGF4LnBvc2l0aW9uLmNvcHkocFBvcyk7XG4gICAgICAgICAgcGF4LnJvdGF0aW9uLnkgPSB5YXcgLSBNYXRoLlBJIC8gMjtcbiAgICAgICAgICB0aGlzLmdyb3VwLmFkZChwYXgpO1xuICAgICAgICAgIHBheE1lc2hlcy5wdXNoKHBheCk7XG4gICAgICAgICAgcGF4SG9tZVBvcy5wdXNoKHBQb3MpO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIE5lcGFsaSBWaWxsYWdlIGNsdXN0ZXI6IGhvdXNlcyAoc3R5bGVzIGFsdGVybmF0ZSBhbG9uZyB0aGUgcm9hZCkgKyByb2Fkc2lkZSB0ZWEgc2hvcCArIHN0dXBhXG4gICAgICBpZiAoaG91c2VQcm90b3MubGVuZ3RoID4gMCkge1xuICAgICAgICBmb3IgKGxldCBoID0gMDsgaCA8IDI7IGgrKykge1xuICAgICAgICAgIGNvbnN0IGhvdXNlID0gaG91c2VQcm90b3NbKHNJZHggKiAyICsgaCkgJSBob3VzZVByb3Rvcy5sZW5ndGhdLmNsb25lKHRydWUpO1xuICAgICAgICAgIGNvbnN0IG9mZnNldEFsb25nID0gaCA9PT0gMCA/IC0xMCA6IDExO1xuICAgICAgICAgIGhvdXNlLnBvc2l0aW9uLnNldChcbiAgICAgICAgICAgIHNtcC5wb2ludC54ICsgc21wLnJpZ2h0LnggKiAoaHcgKyA2LjgpICsgc21wLnRhbmdlbnQueCAqIG9mZnNldEFsb25nLFxuICAgICAgICAgICAgc21wLnBvaW50LnkgKyAwLjM1LFxuICAgICAgICAgICAgc21wLnBvaW50LnogKyBzbXAucmlnaHQueiAqIChodyArIDYuOCkgKyBzbXAudGFuZ2VudC56ICogb2Zmc2V0QWxvbmdcbiAgICAgICAgICApO1xuICAgICAgICAgIGhvdXNlLnJvdGF0aW9uLnkgPSB5YXcgLSBNYXRoLlBJIC8gMjtcbiAgICAgICAgICB0aGlzLmdyb3VwLmFkZChob3VzZSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIC8vIFdhbGtpbmcgdmlsbGFnZXJzIG9uIHRoZSByb2FkIHNob3VsZGVyOiBldmVyeSBvdGhlciB2aWxsYWdlIHN0b3AsIG9uZSBvciB0d28gZWFjaCwgc29tZSBzdGFuZGluZyBzdGlsbFxuICAgICAgaWYgKHZpbGxhZ2VyVmFyaWFudHMubGVuZ3RoID4gMCAmJiBzSWR4ICUgMiA9PT0gMSkge1xuICAgICAgICBjb25zdCBjb3VudCA9IDEgKyBNYXRoLmZsb29yKHJuZygpICogMik7XG4gICAgICAgIGZvciAobGV0IGsgPSAwOyBrIDwgY291bnQ7IGsrKykge1xuICAgICAgICAgIGNvbnN0IHZhcmlhbnQgPSB2aWxsYWdlclZhcmlhbnRzW01hdGguZmxvb3Iocm5nKCkgKiB2aWxsYWdlclZhcmlhbnRzLmxlbmd0aCldO1xuICAgICAgICAgIGNvbnN0IHJvb3QgPSB2YXJpYW50LnByb3RvLmNsb25lKHRydWUpO1xuICAgICAgICAgIGNvbnN0IGhpcEwgPSByb290LmdldE9iamVjdEJ5TmFtZShgJHt2YXJpYW50Lm5hbWV9X0hpcExgKTtcbiAgICAgICAgICBjb25zdCBoaXBSID0gcm9vdC5nZXRPYmplY3RCeU5hbWUoYCR7dmFyaWFudC5uYW1lfV9IaXBSYCk7XG4gICAgICAgICAgY29uc3Qgc2hMID0gcm9vdC5nZXRPYmplY3RCeU5hbWUoYCR7dmFyaWFudC5uYW1lfV9TaG91bGRlckxgKTtcbiAgICAgICAgICBjb25zdCBzaFIgPSByb290LmdldE9iamVjdEJ5TmFtZShgJHt2YXJpYW50Lm5hbWV9X1Nob3VsZGVyUmApO1xuICAgICAgICAgIGlmICghaGlwTCB8fCAhaGlwUiB8fCAhc2hMIHx8ICFzaFIpIGNvbnRpbnVlO1xuICAgICAgICAgIHJvb3QudmlzaWJsZSA9IGZhbHNlO1xuICAgICAgICAgIHRoaXMuZ3JvdXAuYWRkKHJvb3QpO1xuICAgICAgICAgIHRoaXMudmlsbGFnZXJzLnB1c2goe1xuICAgICAgICAgICAgcm9vdCxcbiAgICAgICAgICAgIGhpcEwsXG4gICAgICAgICAgICBoaXBSLFxuICAgICAgICAgICAgc2hMLFxuICAgICAgICAgICAgc2hSLFxuICAgICAgICAgICAgcG9pbnQ6IHNtcC5wb2ludC5jbG9uZSgpLFxuICAgICAgICAgICAgdGFuZ2VudDogc21wLnRhbmdlbnQuY2xvbmUoKSxcbiAgICAgICAgICAgIHJpZ2h0OiBzbXAucmlnaHQuY2xvbmUoKSxcbiAgICAgICAgICAgIGxhdGVyYWw6IGh3ICsgMi4yICsgcm5nKCkgKiAxLjYsXG4gICAgICAgICAgICBzcGVlZDogcm5nKCkgPCAwLjMgPyAwIDogMC45ICsgcm5nKCkgKiAwLjUsXG4gICAgICAgICAgICByYW5nZTogMyArIHJuZygpICogNCxcbiAgICAgICAgICAgIGRpc3RhbmNlOiBybmcoKSAqIDQwLFxuICAgICAgICAgIH0pO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAoc2hvcFByb3RvKSB7XG4gICAgICAgIGNvbnN0IHNob3AgPSBzaG9wUHJvdG8uY2xvbmUodHJ1ZSk7XG4gICAgICAgIHNob3AucG9zaXRpb24uc2V0KFxuICAgICAgICAgIHNtcC5wb2ludC54ICsgc21wLnJpZ2h0LnggKiAoaHcgKyA1LjIpICsgc21wLnRhbmdlbnQueCAqIC00LjIsXG4gICAgICAgICAgc21wLnBvaW50LnkgKyAwLjE1LFxuICAgICAgICAgIHNtcC5wb2ludC56ICsgc21wLnJpZ2h0LnogKiAoaHcgKyA1LjIpICsgc21wLnRhbmdlbnQueiAqIC00LjJcbiAgICAgICAgKTtcbiAgICAgICAgc2hvcC5yb3RhdGlvbi55ID0geWF3IC0gTWF0aC5QSSAvIDI7XG4gICAgICAgIHRoaXMuZ3JvdXAuYWRkKHNob3ApO1xuICAgICAgfVxuICAgICAgaWYgKHN0dXBhUHJvdG8gJiYgc0lkeCAlIDIgPT09IDApIHtcbiAgICAgICAgY29uc3Qgc3R1cGEgPSBzdHVwYVByb3RvLmNsb25lKHRydWUpO1xuICAgICAgICBzdHVwYS5wb3NpdGlvbi5zZXQoXG4gICAgICAgICAgc21wLnBvaW50LnggKyBzbXAucmlnaHQueCAqIChodyArIDkuMCkgKyBzbXAudGFuZ2VudC54ICogMTcsXG4gICAgICAgICAgc21wLnBvaW50LnkgKyAwLjc1LFxuICAgICAgICAgIHNtcC5wb2ludC56ICsgc21wLnJpZ2h0LnogKiAoaHcgKyA5LjApICsgc21wLnRhbmdlbnQueiAqIDE3XG4gICAgICAgICk7XG4gICAgICAgIHRoaXMuZ3JvdXAuYWRkKHN0dXBhKTtcbiAgICAgIH1cblxuICAgICAgY29uc3Qgc3QgPSBzdG9wTGlzdFtzSWR4ICUgc3RvcExpc3QubGVuZ3RoXTtcbiAgICAgIHRoaXMuYnVzU3RvcHMucHVzaCh7XG4gICAgICAgIGluZGV4OiBzSWR4LFxuICAgICAgICBuYW1lOiBzdC5lbixcbiAgICAgICAgbmFtZU5lOiBzdC5uZSxcbiAgICAgICAgczogc21wLnMsXG4gICAgICAgIHBvc2l0aW9uOiBzbXAucG9pbnQuY2xvbmUoKSxcbiAgICAgICAgdGFuZ2VudDogc21wLnRhbmdlbnQuY2xvbmUoKSxcbiAgICAgICAgd2FpdGluZ0NvdW50LFxuICAgICAgICBzZXJ2ZWQ6IGZhbHNlLFxuICAgICAgICBib2FyZGluZ0FuaW06IDAsXG4gICAgICAgIHBheE1lc2hlcyxcbiAgICAgICAgcGF4SG9tZVBvcyxcbiAgICAgICAgcmluZ01lc2gsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBQZXRyb2wgUHVtcHNcbiAgICBpZiAocHVtcFByb3RvKSB7XG4gICAgICBmb3IgKGNvbnN0IGZ0IG9mIFswLjMzLCAwLjY4XSkge1xuICAgICAgICBjb25zdCBpZHggPSBNYXRoLmZsb29yKGZ0ICogKHRoaXMuc2FtcGxlcy5sZW5ndGggLSAxKSk7XG4gICAgICAgIGNvbnN0IHNtcCA9IHRoaXMuc2FtcGxlc1tpZHhdO1xuICAgICAgICBjb25zdCB5YXcgPSBNYXRoLmF0YW4yKHNtcC50YW5nZW50LngsIHNtcC50YW5nZW50LnopO1xuXG4gICAgICAgIGNvbnN0IHB1bXAgPSBwdW1wUHJvdG8uY2xvbmUodHJ1ZSk7XG4gICAgICAgIHB1bXAucG9zaXRpb24uc2V0KFxuICAgICAgICAgIHNtcC5wb2ludC54ICsgc21wLnJpZ2h0LnggKiAoaHcgKyA0LjMpLFxuICAgICAgICAgIHNtcC5wb2ludC55LFxuICAgICAgICAgIHNtcC5wb2ludC56ICsgc21wLnJpZ2h0LnogKiAoaHcgKyA0LjMpXG4gICAgICAgICk7XG4gICAgICAgIHB1bXAucm90YXRpb24ueSA9IHlhdztcbiAgICAgICAgdGhpcy5ncm91cC5hZGQocHVtcCk7XG5cbiAgICAgICAgY29uc3QgcmluZ0dlbyA9IG5ldyBUSFJFRS5SaW5nR2VvbWV0cnkoMi40LCAzLjA1LCAyNCk7XG4gICAgICAgIHJpbmdHZW8ucm90YXRlWCgtTWF0aC5QSSAvIDIpO1xuICAgICAgICBjb25zdCByaW5nTWVzaCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgICAgIHJpbmdHZW8sXG4gICAgICAgICAgbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHsgY29sb3I6ICcjZjU5ZTBiJywgc2lkZTogVEhSRUUuRG91YmxlU2lkZSwgdHJhbnNwYXJlbnQ6IHRydWUsIG9wYWNpdHk6IDAuNzIgfSlcbiAgICAgICAgKTtcbiAgICAgICAgcmluZ01lc2gucG9zaXRpb24uc2V0KHNtcC5wb2ludC54LCBzbXAucG9pbnQueSArIDAuMDksIHNtcC5wb2ludC56KTtcbiAgICAgICAgdGhpcy5ncm91cC5hZGQocmluZ01lc2gpO1xuXG4gICAgICAgIHRoaXMucGV0cm9sUHVtcHMucHVzaCh7IHM6IHNtcC5zLCBwb3NpdGlvbjogc21wLnBvaW50LmNsb25lKCksIHJpbmdNZXNoIH0pO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIE5lcGFsaSBUcmFmZmljIFNpZ25zICYgS2lsb21ldGVyIE1pbGVzdG9uZSBTdG9uZXMgYWxvbmcgdGhlIGhpZ2h3YXlcbiAgICBmb3IgKGxldCBpID0gNjsgaSA8IHRoaXMuc2FtcGxlcy5sZW5ndGggLSA2OyBpICs9IDE2KSB7XG4gICAgICBjb25zdCBzbXAgPSB0aGlzLnNhbXBsZXNbaV07XG4gICAgICBpZiAoc21wLnN1cmZhY2UgPT09ICdicmlkZ2UnKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHlhdyA9IE1hdGguYXRhbjIoc21wLnRhbmdlbnQueCwgc21wLnRhbmdlbnQueik7XG4gICAgICBpZiAoa21Qcm90byAmJiBpICUgMzIgPT09IDYpIHtcbiAgICAgICAgY29uc3Qga20gPSBrbVByb3RvLmNsb25lKHRydWUpO1xuICAgICAgICBrbS5wb3NpdGlvbi5zZXQoXG4gICAgICAgICAgc21wLnBvaW50LnggKyBzbXAucmlnaHQueCAqIChodyArIDEuMDUpLFxuICAgICAgICAgIHNtcC5wb2ludC55LFxuICAgICAgICAgIHNtcC5wb2ludC56ICsgc21wLnJpZ2h0LnogKiAoaHcgKyAxLjA1KVxuICAgICAgICApO1xuICAgICAgICBrbS5yb3RhdGlvbi55ID0geWF3O1xuICAgICAgICB0aGlzLmdyb3VwLmFkZChrbSk7XG4gICAgICB9IGVsc2UgaWYgKHNpZ25Qcm90byAmJiAoTWF0aC5hYnMoc21wLmdyYWRlRGVnKSA+IDMuNSB8fCBpICUgMzIgPT09IDIyKSkge1xuICAgICAgICBjb25zdCBzaWduID0gc2lnblByb3RvLmNsb25lKHRydWUpO1xuICAgICAgICBzaWduLnBvc2l0aW9uLnNldChcbiAgICAgICAgICBzbXAucG9pbnQueCArIHNtcC5yaWdodC54ICogKGh3ICsgMS4xNSksXG4gICAgICAgICAgc21wLnBvaW50LnksXG4gICAgICAgICAgc21wLnBvaW50LnogKyBzbXAucmlnaHQueiAqIChodyArIDEuMTUpXG4gICAgICAgICk7XG4gICAgICAgIHNpZ24ucm90YXRpb24ueSA9IHlhdztcbiAgICAgICAgdGhpcy5ncm91cC5hZGQoc2lnbik7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gTGFuZHNsaWRlIEJvdWxkZXIgT2JzdGFjbGVzXG4gICAgaWYgKHRoaXMucm91dGUuaGFzTGFuZHNsaWRlcykge1xuICAgICAgY29uc3Qgcm9ja01hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiAnIzZiNjU1YycsIHJvdWdobmVzczogMC45NCwgZmxhdFNoYWRpbmc6IHRydWUgfSk7XG4gICAgICBjb25zdCByb2NrR2VvID0gbmV3IFRIUkVFLkRvZGVjYWhlZHJvbkdlb21ldHJ5KDEuMTUsIDApO1xuICAgICAgY29uc3Qgc2xpZGVUcyA9IFswLjI2LCAwLjU3LCAwLjgxXTtcbiAgICAgIGZvciAoY29uc3Qgc3Qgb2Ygc2xpZGVUcykge1xuICAgICAgICBjb25zdCBpZHggPSBNYXRoLmZsb29yKHN0ICogKHRoaXMuc2FtcGxlcy5sZW5ndGggLSAxKSk7XG4gICAgICAgIGNvbnN0IHNtcCA9IHRoaXMuc2FtcGxlc1tpZHhdO1xuICAgICAgICBmb3IgKGxldCBiID0gMDsgYiA8IDM7IGIrKykge1xuICAgICAgICAgIGNvbnN0IHJvY2sgPSBuZXcgVEhSRUUuTWVzaChyb2NrR2VvLCByb2NrTWF0KTtcbiAgICAgICAgICBjb25zdCByU2NhbGUgPSAwLjc1ICsgcm5nKCkgKiAwLjY1O1xuICAgICAgICAgIHJvY2suc2NhbGUuc2V0KHJTY2FsZSwgclNjYWxlICogMC43NSwgclNjYWxlKTtcbiAgICAgICAgICBjb25zdCByeCA9IHNtcC5wb2ludC54ICsgc21wLnJpZ2h0LnggKiAoaHcgLSAxLjQgLSBiICogMC40NSkgKyBzbXAudGFuZ2VudC54ICogKGIgLSAxKSAqIDEuOTtcbiAgICAgICAgICBjb25zdCByeSA9IHNtcC5wb2ludC55ICsgMC42NSAqIHJTY2FsZTtcbiAgICAgICAgICBjb25zdCByeiA9IHNtcC5wb2ludC56ICsgc21wLnJpZ2h0LnogKiAoaHcgLSAxLjQgLSBiICogMC40NSkgKyBzbXAudGFuZ2VudC56ICogKGIgLSAxKSAqIDEuOTtcbiAgICAgICAgICByb2NrLnBvc2l0aW9uLnNldChyeCwgcnksIHJ6KTtcbiAgICAgICAgICByb2NrLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgICAgIHRoaXMuZ3JvdXAuYWRkKHJvY2spO1xuXG4gICAgICAgICAgY29uc3QgcmIgPSB0aGlzLnJhcGllcldvcmxkLmNyZWF0ZVJpZ2lkQm9keSh0aGlzLlJBUElFUi5SaWdpZEJvZHlEZXNjLmZpeGVkKCkuc2V0VHJhbnNsYXRpb24ocngsIHJ5LCByeikpO1xuICAgICAgICAgIGNvbnN0IGNvbCA9IHRoaXMucmFwaWVyV29ybGQuY3JlYXRlQ29sbGlkZXIodGhpcy5SQVBJRVIuQ29sbGlkZXJEZXNjLmJhbGwoMC44OCAqIHJTY2FsZSksIHJiKTtcbiAgICAgICAgICB0aGlzLmJvZGllcy5wdXNoKHJiKTtcbiAgICAgICAgICB0aGlzLmNvbGxpZGVycy5wdXNoKGNvbCk7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5sYW5kc2xpZGVzLnB1c2goeyBzOiBzbXAucywgcG9zaXRpb246IHNtcC5wb2ludC5jbG9uZSgpLCB3YXJuZWQ6IGZhbHNlIH0pO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIE9QVElNSVpFRCBJTlNUQU5DRUQgSElNQUxBWUFOIFBJTkUgRk9SRVNUIFdJVEggR1BVIFdJTkQgU1dBWSFcbiAgICB0aGlzLmJ1aWxkSW5zdGFuY2VkRm9yZXN0KHRyZWVQcm90bywgaHcsIHJuZyk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkSW5zdGFuY2VkRm9yZXN0KHRyZWVQcm90bzogVEhSRUUuT2JqZWN0M0QgfCBudWxsLCBodzogbnVtYmVyLCBybmc6ICgpID0+IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IG1hdHJpY2VzOiBUSFJFRS5NYXRyaXg0W10gPSBbXTtcbiAgICBjb25zdCBkdW1teSA9IG5ldyBUSFJFRS5PYmplY3QzRCgpO1xuXG4gICAgZm9yIChsZXQgaSA9IDM7IGkgPCB0aGlzLnNhbXBsZXMubGVuZ3RoIC0gMzsgaSArPSAyKSB7XG4gICAgICBjb25zdCBzbXAgPSB0aGlzLnNhbXBsZXNbaV07XG4gICAgICBpZiAoc21wLnN1cmZhY2UgPT09ICdicmlkZ2UnKSBjb250aW51ZTtcbiAgICAgIGlmIChybmcoKSA8IDAuNzYpIHtcbiAgICAgICAgY29uc3QgZGlzdCA9IGh3ICsgOC41ICsgcm5nKCkgKiAyNjtcbiAgICAgICAgY29uc3QgZHkgPSAyLjYgKyAoZGlzdCAtIGh3KSAqIDAuNDQ7XG4gICAgICAgIGNvbnN0IHNjID0gMC43OCArIHJuZygpICogMC42ODtcbiAgICAgICAgZHVtbXkucG9zaXRpb24uc2V0KHNtcC5wb2ludC54ICsgc21wLnJpZ2h0LnggKiBkaXN0LCBzbXAucG9pbnQueSArIGR5LCBzbXAucG9pbnQueiArIHNtcC5yaWdodC56ICogZGlzdCk7XG4gICAgICAgIGR1bW15LnJvdGF0aW9uLnNldCgwLCBybmcoKSAqIE1hdGguUEkgKiAyLCAwKTtcbiAgICAgICAgZHVtbXkuc2NhbGUuc2V0U2NhbGFyKHNjKTtcbiAgICAgICAgZHVtbXkudXBkYXRlTWF0cml4KCk7XG4gICAgICAgIG1hdHJpY2VzLnB1c2goZHVtbXkubWF0cml4LmNsb25lKCkpO1xuICAgICAgfVxuICAgICAgaWYgKHJuZygpIDwgMC41OCkge1xuICAgICAgICBjb25zdCBkaXN0ID0gLShodyArIDguNSArIHJuZygpICogMjQpO1xuICAgICAgICBjb25zdCBkeSA9IC00LjYgKyAoZGlzdCArIGh3KSAqIDAuNDI7XG4gICAgICAgIGNvbnN0IHNjID0gMC44ICsgcm5nKCkgKiAwLjcyO1xuICAgICAgICBkdW1teS5wb3NpdGlvbi5zZXQoc21wLnBvaW50LnggKyBzbXAucmlnaHQueCAqIGRpc3QsIHNtcC5wb2ludC55ICsgZHksIHNtcC5wb2ludC56ICsgc21wLnJpZ2h0LnogKiBkaXN0KTtcbiAgICAgICAgZHVtbXkucm90YXRpb24uc2V0KDAsIHJuZygpICogTWF0aC5QSSAqIDIsIDApO1xuICAgICAgICBkdW1teS5zY2FsZS5zZXRTY2FsYXIoc2MpO1xuICAgICAgICBkdW1teS51cGRhdGVNYXRyaXgoKTtcbiAgICAgICAgbWF0cmljZXMucHVzaChkdW1teS5tYXRyaXguY2xvbmUoKSk7XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChtYXRyaWNlcy5sZW5ndGggPT09IDApIHJldHVybjtcblxuICAgIC8vIEV4dHJhY3QgY2hpbGQgbWVzaGVzIGZyb20gUGluZVRyZWUgcHJvdG8gYW5kIGluc3RhbmNlIGVhY2ggcGFydCBjbGVhbmx5IChvbmx5IDYgZHJhdyBjYWxscyBmb3IgMzAwKyB0cmVlcyEpXG4gICAgaWYgKHRyZWVQcm90bykge1xuICAgICAgY29uc3QgcGFydE1lc2hlczogVEhSRUUuTWVzaFtdID0gW107XG4gICAgICB0cmVlUHJvdG8udHJhdmVyc2UoKG8pID0+IHtcbiAgICAgICAgaWYgKG8gaW5zdGFuY2VvZiBUSFJFRS5NZXNoKSBwYXJ0TWVzaGVzLnB1c2gobyk7XG4gICAgICB9KTtcbiAgICAgIGNvbnN0IGxvY2FsTWF0ID0gbmV3IFRIUkVFLk1hdHJpeDQoKTtcbiAgICAgIGNvbnN0IGZpbmFsTWF0ID0gbmV3IFRIUkVFLk1hdHJpeDQoKTtcbiAgICAgIGNvbnN0IHdpbmRVbmlmb3JtcyA9IHRoaXMud2luZFVuaWZvcm1zO1xuXG4gICAgICBmb3IgKGNvbnN0IHBtIG9mIHBhcnRNZXNoZXMpIHtcbiAgICAgICAgY29uc3QgaXNGb2xpYWdlID0gcG0ubmFtZSAhPT0gJ1RyZWVfVHJ1bmsnO1xuICAgICAgICBjb25zdCBtYXQgPSAocG0ubWF0ZXJpYWwgYXMgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwpLmNsb25lKCk7XG4gICAgICAgIGlmIChpc0ZvbGlhZ2UpIHtcbiAgICAgICAgICBtYXQub25CZWZvcmVDb21waWxlID0gKHNoYWRlcikgPT4ge1xuICAgICAgICAgICAgc2hhZGVyLnVuaWZvcm1zLnVUaW1lID0gd2luZFVuaWZvcm1zLnVUaW1lO1xuICAgICAgICAgICAgc2hhZGVyLnZlcnRleFNoYWRlciA9IHNoYWRlci52ZXJ0ZXhTaGFkZXIucmVwbGFjZShcbiAgICAgICAgICAgICAgJyNpbmNsdWRlIDxjb21tb24+JyxcbiAgICAgICAgICAgICAgYCNpbmNsdWRlIDxjb21tb24+XFxudW5pZm9ybSBmbG9hdCB1VGltZTtgXG4gICAgICAgICAgICApO1xuICAgICAgICAgICAgc2hhZGVyLnZlcnRleFNoYWRlciA9IHNoYWRlci52ZXJ0ZXhTaGFkZXIucmVwbGFjZShcbiAgICAgICAgICAgICAgJyNpbmNsdWRlIDxiZWdpbl92ZXJ0ZXg+JyxcbiAgICAgICAgICAgICAgYCNpbmNsdWRlIDxiZWdpbl92ZXJ0ZXg+XG4gICAgICAgICAgICAgIGZsb2F0IHN3YXkgPSBzaW4odVRpbWUgKiAxLjYgKyBpbnN0YW5jZU1hdHJpeFszXVswXSAqIDAuMTUgKyBpbnN0YW5jZU1hdHJpeFszXVsyXSAqIDAuMTUpICogMC4xNDtcbiAgICAgICAgICAgICAgdHJhbnNmb3JtZWQueCArPSBzd2F5ICogbWF4KDAuMCwgKHBvc2l0aW9uLnkgKyAxLjIpICogMC4zNSk7YFxuICAgICAgICAgICAgKTtcbiAgICAgICAgICB9O1xuICAgICAgICAgIG1hdC5jdXN0b21Qcm9ncmFtQ2FjaGVLZXkgPSAoKSA9PiAnbmVwYWxfcGluZV93aW5kX3YxJztcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBpbnN0ID0gbmV3IFRIUkVFLkluc3RhbmNlZE1lc2gocG0uZ2VvbWV0cnksIG1hdCwgbWF0cmljZXMubGVuZ3RoKTtcbiAgICAgICAgcG0udXBkYXRlTWF0cml4KCk7XG4gICAgICAgIGxvY2FsTWF0LmNvcHkocG0ubWF0cml4KTtcbiAgICAgICAgZm9yIChsZXQgaWR4ID0gMDsgaWR4IDwgbWF0cmljZXMubGVuZ3RoOyBpZHgrKykge1xuICAgICAgICAgIGZpbmFsTWF0Lm11bHRpcGx5TWF0cmljZXMobWF0cmljZXNbaWR4XSwgbG9jYWxNYXQpO1xuICAgICAgICAgIGluc3Quc2V0TWF0cml4QXQoaWR4LCBmaW5hbE1hdCk7XG4gICAgICAgIH1cbiAgICAgICAgaW5zdC5pbnN0YW5jZU1hdHJpeC5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gICAgICAgIHRoaXMuZ3JvdXAuYWRkKGluc3QpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRQYXJ0aWNsZVN5c3RlbXMoKTogdm9pZCB7XG4gICAgLy8gMS4gUmFpbiBzdHJlYWtzXG4gICAgY29uc3QgcmFpbkNvdW50ID0gOTUwO1xuICAgIGNvbnN0IHJQb3MgPSBuZXcgRmxvYXQzMkFycmF5KHJhaW5Db3VudCAqIDMpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgcmFpbkNvdW50OyBpKyspIHtcbiAgICAgIHJQb3NbaSAqIDNdID0gKE1hdGgucmFuZG9tKCkgLSAwLjUpICogNzA7XG4gICAgICByUG9zW2kgKiAzICsgMV0gPSBNYXRoLnJhbmRvbSgpICogMzI7XG4gICAgICByUG9zW2kgKiAzICsgMl0gPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiA3MDtcbiAgICB9XG4gICAgY29uc3QgckdlbyA9IG5ldyBUSFJFRS5CdWZmZXJHZW9tZXRyeSgpO1xuICAgIHJHZW8uc2V0QXR0cmlidXRlKCdwb3NpdGlvbicsIG5ldyBUSFJFRS5CdWZmZXJBdHRyaWJ1dGUoclBvcywgMykpO1xuICAgIGNvbnN0IHJNYXQgPSBuZXcgVEhSRUUuUG9pbnRzTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6ICcjZDRlNmY3JyxcbiAgICAgIHNpemU6IDAuMjQsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIG9wYWNpdHk6IDAuMCxcbiAgICAgIGRlcHRoV3JpdGU6IGZhbHNlLFxuICAgIH0pO1xuICAgIHRoaXMucmFpblBvaW50cyA9IG5ldyBUSFJFRS5Qb2ludHMockdlbywgck1hdCk7XG4gICAgdGhpcy5yYWluUG9pbnRzLmZydXN0dW1DdWxsZWQgPSBmYWxzZTtcbiAgICB0aGlzLnJhaW5Qb3NpdGlvbnMgPSByUG9zO1xuICAgIHRoaXMuZ3JvdXAuYWRkKHRoaXMucmFpblBvaW50cyk7XG5cbiAgICAvLyAyLiBIaW1hbGF5YW4gU25vd2ZhbGxcbiAgICBjb25zdCBzbm93Q291bnQgPSA3NTA7XG4gICAgY29uc3Qgc1BvcyA9IG5ldyBGbG9hdDMyQXJyYXkoc25vd0NvdW50ICogMyk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzbm93Q291bnQ7IGkrKykge1xuICAgICAgc1Bvc1tpICogM10gPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiA3NTtcbiAgICAgIHNQb3NbaSAqIDMgKyAxXSA9IE1hdGgucmFuZG9tKCkgKiAzNDtcbiAgICAgIHNQb3NbaSAqIDMgKyAyXSA9IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDc1O1xuICAgIH1cbiAgICBjb25zdCBzR2VvID0gbmV3IFRIUkVFLkJ1ZmZlckdlb21ldHJ5KCk7XG4gICAgc0dlby5zZXRBdHRyaWJ1dGUoJ3Bvc2l0aW9uJywgbmV3IFRIUkVFLkJ1ZmZlckF0dHJpYnV0ZShzUG9zLCAzKSk7XG4gICAgY29uc3Qgc01hdCA9IG5ldyBUSFJFRS5Qb2ludHNNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogJyNmZmZmZmYnLFxuICAgICAgc2l6ZTogMC4zMixcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgb3BhY2l0eTogMC4wLFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgfSk7XG4gICAgdGhpcy5zbm93UG9pbnRzID0gbmV3IFRIUkVFLlBvaW50cyhzR2VvLCBzTWF0KTtcbiAgICB0aGlzLnNub3dQb2ludHMuZnJ1c3R1bUN1bGxlZCA9IGZhbHNlO1xuICAgIHRoaXMuc25vd1Bvc2l0aW9ucyA9IHNQb3M7XG4gICAgdGhpcy5ncm91cC5hZGQodGhpcy5zbm93UG9pbnRzKTtcblxuICAgIC8vIDMuIFRpcmUgTXVkIC8gRHVzdCBTcHJheSBQYXJ0aWNsZXNcbiAgICBjb25zdCBkdXN0Q291bnQgPSAxMjA7XG4gICAgY29uc3QgZFBvcyA9IG5ldyBGbG9hdDMyQXJyYXkoZHVzdENvdW50ICogMyk7XG4gICAgY29uc3QgZFZlbCA9IG5ldyBGbG9hdDMyQXJyYXkoZHVzdENvdW50ICogMyk7XG4gICAgY29uc3QgZExpZmUgPSBuZXcgRmxvYXQzMkFycmF5KGR1c3RDb3VudCk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBkdXN0Q291bnQ7IGkrKykge1xuICAgICAgZFBvc1tpICogMyArIDFdID0gLTk5OTk7XG4gICAgICBkTGlmZVtpXSA9IDA7XG4gICAgfVxuICAgIGNvbnN0IGRHZW8gPSBuZXcgVEhSRUUuQnVmZmVyR2VvbWV0cnkoKTtcbiAgICBkR2VvLnNldEF0dHJpYnV0ZSgncG9zaXRpb24nLCBuZXcgVEhSRUUuQnVmZmVyQXR0cmlidXRlKGRQb3MsIDMpKTtcbiAgICBjb25zdCBkTWF0ID0gbmV3IFRIUkVFLlBvaW50c01hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAnIzljODY2OCcsXG4gICAgICBzaXplOiAwLjY1LFxuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBvcGFjaXR5OiAwLjUyLFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgfSk7XG4gICAgdGhpcy5kdXN0UG9pbnRzID0gbmV3IFRIUkVFLlBvaW50cyhkR2VvLCBkTWF0KTtcbiAgICB0aGlzLmR1c3RQb2ludHMuZnJ1c3R1bUN1bGxlZCA9IGZhbHNlO1xuICAgIHRoaXMuZHVzdFBvc2l0aW9ucyA9IGRQb3M7XG4gICAgdGhpcy5kdXN0VmVsb2NpdGllcyA9IGRWZWw7XG4gICAgdGhpcy5kdXN0TGlmZSA9IGRMaWZlO1xuICAgIHRoaXMuZ3JvdXAuYWRkKHRoaXMuZHVzdFBvaW50cyk7XG5cbiAgICAvLyA0LiBEaWVzZWwgZXhoYXVzdCBwdWZmcyAoc29mdCByb3VuZCBzcHJpdGVzLCBub3Qgc3F1YXJlcylcbiAgICBjb25zdCBleENvdW50ID0gOTY7XG4gICAgY29uc3QgZXhQb3MgPSBuZXcgRmxvYXQzMkFycmF5KGV4Q291bnQgKiAzKTtcbiAgICBjb25zdCBleFZlbCA9IG5ldyBGbG9hdDMyQXJyYXkoZXhDb3VudCAqIDMpO1xuICAgIGNvbnN0IGV4TGlmZSA9IG5ldyBGbG9hdDMyQXJyYXkoZXhDb3VudCk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBleENvdW50OyBpKyspIGV4UG9zW2kgKiAzICsgMV0gPSAtOTk5OTtcbiAgICBjb25zdCBleEdlbyA9IG5ldyBUSFJFRS5CdWZmZXJHZW9tZXRyeSgpO1xuICAgIGV4R2VvLnNldEF0dHJpYnV0ZSgncG9zaXRpb24nLCBuZXcgVEhSRUUuQnVmZmVyQXR0cmlidXRlKGV4UG9zLCAzKSk7XG4gICAgY29uc3QgcHVmZkNhbnZhcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2NhbnZhcycpO1xuICAgIHB1ZmZDYW52YXMud2lkdGggPSA2NDtcbiAgICBwdWZmQ2FudmFzLmhlaWdodCA9IDY0O1xuICAgIGNvbnN0IHBjdHggPSBwdWZmQ2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKHBjdHgpIHtcbiAgICAgIGNvbnN0IGdyYWQgPSBwY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KDMyLCAzMiwgMiwgMzIsIDMyLCAzMSk7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgyNTUsMjU1LDI1NSwxKScpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMC40NSwgJ3JnYmEoMjU1LDI1NSwyNTUsMC42KScpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMjU1LDI1NSwyNTUsMCknKTtcbiAgICAgIHBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICAgIHBjdHguZmlsbFJlY3QoMCwgMCwgNjQsIDY0KTtcbiAgICB9XG4gICAgdGhpcy5leGhhdXN0TWF0ID0gbmV3IFRIUkVFLlBvaW50c01hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiBFWEhBVVNUX0lETEVfQ09MT1IsXG4gICAgICBtYXA6IG5ldyBUSFJFRS5DYW52YXNUZXh0dXJlKHB1ZmZDYW52YXMpLFxuICAgICAgc2l6ZTogMS42LFxuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBvcGFjaXR5OiAwLjUsXG4gICAgICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgICB9KTtcbiAgICB0aGlzLmV4aGF1c3RQb2ludHMgPSBuZXcgVEhSRUUuUG9pbnRzKGV4R2VvLCB0aGlzLmV4aGF1c3RNYXQpO1xuICAgIHRoaXMuZXhoYXVzdFBvaW50cy5mcnVzdHVtQ3VsbGVkID0gZmFsc2U7XG4gICAgdGhpcy5leGhhdXN0UG9zaXRpb25zID0gZXhQb3M7XG4gICAgdGhpcy5leGhhdXN0VmVsb2NpdGllcyA9IGV4VmVsO1xuICAgIHRoaXMuZXhoYXVzdExpZmUgPSBleExpZmU7XG4gICAgdGhpcy5ncm91cC5hZGQodGhpcy5leGhhdXN0UG9pbnRzKTtcbiAgfVxuXG4gIC8qKiBEaWVzZWwgZXhoYXVzdDogZ3JleSBwdWZmcyBmcm9tIHRoZSByZWFyIHJvb2YgcGlwZS4gRGVuc2VyIHVuZGVyIHRocm90dGxlIGFuZCBhdCBzcGVlZC4gKi9cbiAgZW1pdEV4aGF1c3QoXG4gICAgcG9zOiBUSFJFRS5WZWN0b3IzLFxuICAgIGZvcndhcmQ6IFRIUkVFLlZlY3RvcjMsXG4gICAgcmlnaHQ6IFRIUkVFLlZlY3RvcjMsXG4gICAgdXA6IFRIUkVFLlZlY3RvcjMsXG4gICAgdGhyb3R0bGU6IG51bWJlcixcbiAgICBzcGVlZEttaDogbnVtYmVyLFxuICAgIGR0OiBudW1iZXIsXG4gICAgZW5hYmxlZDogYm9vbGVhblxuICApOiB2b2lkIHtcbiAgICBpZiAoIWVuYWJsZWQgfHwgIXRoaXMuZXhoYXVzdFBvaW50cyB8fCAhdGhpcy5leGhhdXN0UG9zaXRpb25zIHx8ICF0aGlzLmV4aGF1c3RWZWxvY2l0aWVzIHx8ICF0aGlzLmV4aGF1c3RMaWZlKSB7XG4gICAgICB0aGlzLmV4aGF1c3RBY2MgPSAwO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBsb2FkID0gVEhSRUUuTWF0aFV0aWxzLmNsYW1wKHRocm90dGxlLCAwLCAxKTtcbiAgICAvLyBQdWZmcyBwZXIgc2Vjb25kOiBhIHN0ZWFkeSB0cmlja2xlIGF0IGlkbGUsIGEgdGhpY2sgcGx1bWUgd2hlbiB3b3JraW5nIGhhcmRcbiAgICBjb25zdCByYXRlID0gMC42ICsgbG9hZCAqIDUuMiArIFRIUkVFLk1hdGhVdGlscy5jbGFtcChzcGVlZEttaCAvIDYwLCAwLCAxKSAqIDAuNTtcbiAgICB0aGlzLmV4aGF1c3RBY2MgKz0gZHQgKiByYXRlO1xuICAgIC8vIExpZ2h0IGdyZXkgYXQgaWRsZSwgZGFya2VyIHVuZGVyIGxvYWRcbiAgICBpZiAodGhpcy5leGhhdXN0TWF0KSB0aGlzLmV4aGF1c3RNYXQuY29sb3IuY29weShFWEhBVVNUX0lETEVfQ09MT1IpLmxlcnAoRVhIQVVTVF9MT0FEX0NPTE9SLCBsb2FkKTtcbiAgICB3aGlsZSAodGhpcy5leGhhdXN0QWNjID49IDEpIHtcbiAgICAgIHRoaXMuZXhoYXVzdEFjYyAtPSAxO1xuICAgICAgY29uc3QgaSA9IHRoaXMuZXhoYXVzdEN1cnNvcjtcbiAgICAgIHRoaXMuZXhoYXVzdEN1cnNvciA9IChpICsgMSkgJSB0aGlzLmV4aGF1c3RMaWZlLmxlbmd0aDtcbiAgICAgIC8vIFRhaWwgcGlwZTogcmVhciwgcmlnaHQgc2lkZSwgcm9vZiBoZWlnaHRcbiAgICAgIHRoaXMuZXhoYXVzdFBvc2l0aW9uc1tpICogM10gPSBwb3MueCAtIGZvcndhcmQueCAqIDQuMyArIHJpZ2h0LnggKiAwLjkgKyB1cC54ICogMi42O1xuICAgICAgdGhpcy5leGhhdXN0UG9zaXRpb25zW2kgKiAzICsgMV0gPSBwb3MueSAtIGZvcndhcmQueSAqIDQuMyArIHJpZ2h0LnkgKiAwLjkgKyB1cC55ICogMi42O1xuICAgICAgdGhpcy5leGhhdXN0UG9zaXRpb25zW2kgKiAzICsgMl0gPSBwb3MueiAtIGZvcndhcmQueiAqIDQuMyArIHJpZ2h0LnogKiAwLjkgKyB1cC56ICogMi42O1xuICAgICAgLy8gUHVmZnMgZHJpZnQgc2xpZ2h0bHkgYmFja3dhcmRzIGFuZCByaXNlXG4gICAgICB0aGlzLmV4aGF1c3RWZWxvY2l0aWVzW2kgKiAzXSA9IC1mb3J3YXJkLnggKiAwLjM1ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMC41O1xuICAgICAgdGhpcy5leGhhdXN0VmVsb2NpdGllc1tpICogMyArIDFdID0gMC45ICsgTWF0aC5yYW5kb20oKSAqIDAuNjtcbiAgICAgIHRoaXMuZXhoYXVzdFZlbG9jaXRpZXNbaSAqIDMgKyAyXSA9IC1mb3J3YXJkLnogKiAwLjM1ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMC41O1xuICAgICAgdGhpcy5leGhhdXN0TGlmZVtpXSA9IDEuOCArIE1hdGgucmFuZG9tKCkgKiAxLjI7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVFeGhhdXN0KGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuZXhoYXVzdFBvaW50cyB8fCAhdGhpcy5leGhhdXN0UG9zaXRpb25zIHx8ICF0aGlzLmV4aGF1c3RWZWxvY2l0aWVzIHx8ICF0aGlzLmV4aGF1c3RMaWZlKSByZXR1cm47XG4gICAgY29uc3QgZHJhZyA9IE1hdGguZXhwKC0wLjcgKiBkdCk7XG4gICAgbGV0IGRpcnR5ID0gZmFsc2U7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0aGlzLmV4aGF1c3RMaWZlLmxlbmd0aDsgaSsrKSB7XG4gICAgICBpZiAodGhpcy5leGhhdXN0TGlmZVtpXSA8PSAwKSBjb250aW51ZTtcbiAgICAgIHRoaXMuZXhoYXVzdExpZmVbaV0gLT0gZHQ7XG4gICAgICBkaXJ0eSA9IHRydWU7XG4gICAgICBpZiAodGhpcy5leGhhdXN0TGlmZVtpXSA8PSAwKSB7XG4gICAgICAgIHRoaXMuZXhoYXVzdFBvc2l0aW9uc1tpICogMyArIDFdID0gLTk5OTk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgY29uc3QgdnggPSB0aGlzLmV4aGF1c3RWZWxvY2l0aWVzW2kgKiAzXSAqIGRyYWc7XG4gICAgICBjb25zdCB2eSA9IHRoaXMuZXhoYXVzdFZlbG9jaXRpZXNbaSAqIDMgKyAxXSAqIGRyYWcgKyAwLjMgKiBkdDsgLy8gc2xpZ2h0IGJ1b3lhbmN5XG4gICAgICBjb25zdCB2eiA9IHRoaXMuZXhoYXVzdFZlbG9jaXRpZXNbaSAqIDMgKyAyXSAqIGRyYWc7XG4gICAgICB0aGlzLmV4aGF1c3RWZWxvY2l0aWVzW2kgKiAzXSA9IHZ4O1xuICAgICAgdGhpcy5leGhhdXN0VmVsb2NpdGllc1tpICogMyArIDFdID0gdnk7XG4gICAgICB0aGlzLmV4aGF1c3RWZWxvY2l0aWVzW2kgKiAzICsgMl0gPSB2ejtcbiAgICAgIHRoaXMuZXhoYXVzdFBvc2l0aW9uc1tpICogM10gKz0gdnggKiBkdDtcbiAgICAgIHRoaXMuZXhoYXVzdFBvc2l0aW9uc1tpICogMyArIDFdICs9IHZ5ICogZHQ7XG4gICAgICB0aGlzLmV4aGF1c3RQb3NpdGlvbnNbaSAqIDMgKyAyXSArPSB2eiAqIGR0O1xuICAgIH1cbiAgICBpZiAoZGlydHkpICh0aGlzLmV4aGF1c3RQb2ludHMuZ2VvbWV0cnkuZ2V0QXR0cmlidXRlKCdwb3NpdGlvbicpIGFzIFRIUkVFLkJ1ZmZlckF0dHJpYnV0ZSkubmVlZHNVcGRhdGUgPSB0cnVlO1xuICB9XG5cbiAgLyoqIFdhbGsgdGhlIHZpbGxhZ2VycyBhbG9uZyB0aGUgc2hvdWxkZXIgd2l0aCB0aGVpciB3YWxrIGN5Y2xlLiBPbmx5IHRob3NlIG5lYXIgdGhlIGJ1cyBhcmUgc2hvd24uICovXG4gIHByaXZhdGUgdXBkYXRlVmlsbGFnZXJzKGR0OiBudW1iZXIsIGJ1c1BvczogVEhSRUUuVmVjdG9yMyk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgdiBvZiB0aGlzLnZpbGxhZ2Vycykge1xuICAgICAgY29uc3QgZHggPSB2LnBvaW50LnggLSBidXNQb3MueDtcbiAgICAgIGNvbnN0IGR6ID0gdi5wb2ludC56IC0gYnVzUG9zLno7XG4gICAgICBjb25zdCBuZWFyID0gZHggKiBkeCArIGR6ICogZHogPCBWSUxMQUdFUl9WSUVXX0RJU1RfTSAqIFZJTExBR0VSX1ZJRVdfRElTVF9NO1xuICAgICAgdi5yb290LnZpc2libGUgPSBuZWFyO1xuICAgICAgaWYgKCFuZWFyKSBjb250aW51ZTtcbiAgICAgIHYuZGlzdGFuY2UgKz0gZHQgKiB2LnNwZWVkO1xuICAgICAgY29uc3QgcGFjZSA9IHBpbmdQb25nKHYuZGlzdGFuY2UsIHYucmFuZ2UpO1xuICAgICAgdi5yb290LnBvc2l0aW9uLnNldChcbiAgICAgICAgdi5wb2ludC54ICsgdi5yaWdodC54ICogdi5sYXRlcmFsICsgdi50YW5nZW50LnggKiBwYWNlLm9mZnNldCxcbiAgICAgICAgdi5wb2ludC55ICsgdi50YW5nZW50LnkgKiBwYWNlLm9mZnNldCArIDAuMDIsXG4gICAgICAgIHYucG9pbnQueiArIHYucmlnaHQueiAqIHYubGF0ZXJhbCArIHYudGFuZ2VudC56ICogcGFjZS5vZmZzZXRcbiAgICAgICk7XG4gICAgICAvLyBUaGUgZmlndXJlIGZhY2VzIGl0cyB3YWxraW5nIGRpcmVjdGlvbiAoaXRzIGZyb250IGlzICtaIGluIHRoZSBleHBvcnRlZCBtb2RlbClcbiAgICAgIHYucm9vdC5yb3RhdGlvbi55ID0gTWF0aC5hdGFuMih2LnRhbmdlbnQueCAqIHBhY2UuZGlyLCB2LnRhbmdlbnQueiAqIHBhY2UuZGlyKTtcbiAgICAgIGNvbnN0IHBvc2UgPSB2LnNwZWVkID4gMCA/IHdhbGtQb3NlKHYuZGlzdGFuY2UpIDogeyBsZWdTd2luZzogMCwgYXJtU3dpbmc6IDAsIGJvYjogMCB9O1xuICAgICAgdi5yb290LnBvc2l0aW9uLnkgKz0gcG9zZS5ib2I7XG4gICAgICB2LmhpcEwucm90YXRpb24ueCA9IHBvc2UubGVnU3dpbmc7XG4gICAgICB2LmhpcFIucm90YXRpb24ueCA9IC1wb3NlLmxlZ1N3aW5nO1xuICAgICAgdi5zaEwucm90YXRpb24ueCA9IHBvc2UuYXJtU3dpbmc7XG4gICAgICB2LnNoUi5yb3RhdGlvbi54ID0gLXBvc2UuYXJtU3dpbmc7XG4gICAgfVxuICB9XG5cbiAgZW1pdFRpcmVEdXN0KHBvczogVEhSRUUuVmVjdG9yMywgZm9yd2FyZDogVEhSRUUuVmVjdG9yMywgcmlnaHQ6IFRIUkVFLlZlY3RvcjMsIHN1cmZhY2U6IFN1cmZhY2VUeXBlLCBzcGVlZEttaDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmR1c3RQb3NpdGlvbnMgfHwgIXRoaXMuZHVzdFZlbG9jaXRpZXMgfHwgIXRoaXMuZHVzdExpZmUgfHwgIXRoaXMuZHVzdFBvaW50cykgcmV0dXJuO1xuICAgIGlmIChzcGVlZEttaCA8IDEwKSByZXR1cm47XG4gICAgaWYgKHN1cmZhY2UgPT09ICdhc3BoYWx0JyB8fCBzdXJmYWNlID09PSAnYnJpZGdlJykgcmV0dXJuO1xuXG4gICAgY29uc3QgbWF0ID0gdGhpcy5kdXN0UG9pbnRzLm1hdGVyaWFsIGFzIFRIUkVFLlBvaW50c01hdGVyaWFsO1xuICAgIGlmIChzdXJmYWNlID09PSAnc25vdycpIG1hdC5jb2xvci5zZXQoJyNlOGYxZjgnKTtcbiAgICBlbHNlIGlmIChzdXJmYWNlID09PSAnd2F0ZXInKSBtYXQuY29sb3Iuc2V0KCcjYjhkY2U4Jyk7XG4gICAgZWxzZSBpZiAoc3VyZmFjZSA9PT0gJ211ZCcpIG1hdC5jb2xvci5zZXQoJyM2ZTUzMzgnKTtcbiAgICBlbHNlIG1hdC5jb2xvci5zZXQoJyNhODk0NzYnKTtcblxuICAgIGZvciAoY29uc3Qgc2lkZSBvZiBbLTEuMSwgMS4xXSkge1xuICAgICAgY29uc3QgaWR4ID0gdGhpcy5kdXN0Q3Vyc29yO1xuICAgICAgdGhpcy5kdXN0Q3Vyc29yID0gKHRoaXMuZHVzdEN1cnNvciArIDEpICUgdGhpcy5kdXN0TGlmZS5sZW5ndGg7XG4gICAgICBjb25zdCB3eCA9IHBvcy54IC0gZm9yd2FyZC54ICogMi41ICsgcmlnaHQueCAqIHNpZGUgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAwLjQ7XG4gICAgICBjb25zdCB3eSA9IHBvcy55IC0gMC44NTtcbiAgICAgIGNvbnN0IHd6ID0gcG9zLnogLSBmb3J3YXJkLnogKiAyLjUgKyByaWdodC56ICogc2lkZSArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDAuNDtcbiAgICAgIHRoaXMuZHVzdFBvc2l0aW9uc1tpZHggKiAzXSA9IHd4O1xuICAgICAgdGhpcy5kdXN0UG9zaXRpb25zW2lkeCAqIDMgKyAxXSA9IHd5O1xuICAgICAgdGhpcy5kdXN0UG9zaXRpb25zW2lkeCAqIDMgKyAyXSA9IHd6O1xuICAgICAgdGhpcy5kdXN0VmVsb2NpdGllc1tpZHggKiAzXSA9IC1mb3J3YXJkLnggKiAxLjUgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAxLjI7XG4gICAgICB0aGlzLmR1c3RWZWxvY2l0aWVzW2lkeCAqIDMgKyAxXSA9IDEuMiArIE1hdGgucmFuZG9tKCkgKiAxLjQ7XG4gICAgICB0aGlzLmR1c3RWZWxvY2l0aWVzW2lkeCAqIDMgKyAyXSA9IC1mb3J3YXJkLnogKiAxLjUgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAxLjI7XG4gICAgICB0aGlzLmR1c3RMaWZlW2lkeF0gPSAwLjc1ICsgTWF0aC5yYW5kb20oKSAqIDAuNDU7XG4gICAgfVxuICB9XG5cbiAgYXBwbHlFbnZpcm9ubWVudCh0aW1lT2ZEYXk6IG51bWJlciwgd2VhdGhlcjogV2VhdGhlclR5cGUsIGdyYXBoaWNzOiBHcmFwaGljc1ByZXNldCwgYnVzUG9zOiBUSFJFRS5WZWN0b3IzKTogdm9pZCB7XG4gICAgY29uc3QgaG91ck5vcm0gPSAoKHRpbWVPZkRheSAlIDI0KSArIDI0KSAlIDI0O1xuICAgIGNvbnN0IHN1bkFuZ2xlID0gKChob3VyTm9ybSAtIDYpIC8gMTIpICogTWF0aC5QSTtcbiAgICBjb25zdCBpc0RheSA9IGhvdXJOb3JtID49IDUuNSAmJiBob3VyTm9ybSA8PSAxOC44O1xuICAgIGNvbnN0IHN1bkVsZXYgPSBNYXRoLm1heCgwLjA1LCBNYXRoLnNpbihzdW5BbmdsZSkpO1xuICAgIGNvbnN0IGlzR29sZGVuID0gaXNEYXkgJiYgKGhvdXJOb3JtIDwgNy42IHx8IGhvdXJOb3JtID4gMTYuOCk7XG5cbiAgICBjb25zdCBzdW5EaXIgPSBuZXcgVEhSRUUuVmVjdG9yMyhNYXRoLmNvcyhzdW5BbmdsZSkgKiA0OCwgaXNEYXkgPyAxOCArIHN1bkVsZXYgKiA1MiA6IDMwLCAyNik7XG4gICAgdGhpcy5zdW5MaWdodC5wb3NpdGlvbi5jb3B5KGJ1c1BvcykuYWRkKHN1bkRpcik7XG4gICAgdGhpcy5zdW5MaWdodC50YXJnZXQucG9zaXRpb24uY29weShidXNQb3MpO1xuICAgIHRoaXMuc3VuTGlnaHQudGFyZ2V0LnVwZGF0ZU1hdHJpeFdvcmxkKCk7XG5cbiAgICB0aGlzLnNreVVuaWZvcm1zLnVTdW5EaXIudmFsdWUuY29weShzdW5EaXIpLm5vcm1hbGl6ZSgpO1xuICAgIHRoaXMuc2t5VW5pZm9ybXMudU5pZ2h0RmFjdG9yLnZhbHVlID0gaXNEYXkgPyAwLjAgOiAxLjA7XG5cbiAgICBjb25zdCBpc1JhaW4gPSB3ZWF0aGVyID09PSAnbGlnaHRfcmFpbicgfHwgd2VhdGhlciA9PT0gJ2hlYXZ5X3JhaW4nO1xuICAgIGNvbnN0IHdlYXRoZXJEaW0gPVxuICAgICAgd2VhdGhlciA9PT0gJ2hlYXZ5X3JhaW4nXG4gICAgICAgID8gMC41OFxuICAgICAgICA6IHdlYXRoZXIgPT09ICdsaWdodF9yYWluJ1xuICAgICAgICAgID8gMC43MlxuICAgICAgICAgIDogd2VhdGhlciA9PT0gJ2ZvZydcbiAgICAgICAgICAgID8gMC43NFxuICAgICAgICAgICAgOiB3ZWF0aGVyID09PSAnc25vdydcbiAgICAgICAgICAgICAgPyAwLjc4XG4gICAgICAgICAgICAgIDogd2VhdGhlciA9PT0gJ2Nsb3VkeSdcbiAgICAgICAgICAgICAgICA/IDAuODRcbiAgICAgICAgICAgICAgICA6IDEuMDtcblxuICAgIGlmIChpc0RheSkge1xuICAgICAgdGhpcy5zdW5MaWdodC5jb2xvci5zZXQoaXNHb2xkZW4gPyAnI2ZmYjQ2OScgOiAnI2ZmZjVlMCcpO1xuICAgICAgdGhpcy5zdW5MaWdodC5pbnRlbnNpdHkgPSAoMS42NSArIHN1bkVsZXYgKiAxLjQ1KSAqIHdlYXRoZXJEaW07XG4gICAgICB0aGlzLmhlbWlMaWdodC5jb2xvci5zZXQoaXNSYWluIHx8IHdlYXRoZXIgPT09ICdmb2cnID8gJyM4ZWEwYjInIDogaXNHb2xkZW4gPyAnI2YzYjc4YicgOiAnIzllYzhmMCcpO1xuICAgICAgdGhpcy5oZW1pTGlnaHQuZ3JvdW5kQ29sb3Iuc2V0KCcjM2Q0YTNhJyk7XG4gICAgICB0aGlzLmhlbWlMaWdodC5pbnRlbnNpdHkgPSAxLjI1ICogd2VhdGhlckRpbTtcbiAgICAgIHRoaXMuZmlsbExpZ2h0LmludGVuc2l0eSA9IDAuNTggKiB3ZWF0aGVyRGltO1xuXG4gICAgICBpZiAoaXNHb2xkZW4pIHtcbiAgICAgICAgdGhpcy5za3lVbmlmb3Jtcy51WmVuaXRoLnZhbHVlLnNldCgnIzI4M2M2YicpO1xuICAgICAgICB0aGlzLnNreVVuaWZvcm1zLnVIb3Jpem9uLnZhbHVlLnNldCgnI2U1OTU1ZCcpO1xuICAgICAgICB0aGlzLnNreVVuaWZvcm1zLnVTdW5Db2xvci52YWx1ZS5zZXQoJyNmZmJlNzgnKTtcbiAgICAgIH0gZWxzZSBpZiAoaXNSYWluIHx8IHdlYXRoZXIgPT09ICdmb2cnKSB7XG4gICAgICAgIHRoaXMuc2t5VW5pZm9ybXMudVplbml0aC52YWx1ZS5zZXQoJyM1YTZiN2MnKTtcbiAgICAgICAgdGhpcy5za3lVbmlmb3Jtcy51SG9yaXpvbi52YWx1ZS5zZXQoJyM5NmE3YjYnKTtcbiAgICAgICAgdGhpcy5za3lVbmlmb3Jtcy51U3VuQ29sb3IudmFsdWUuc2V0KCcjZDhlMmVjJyk7XG4gICAgICB9IGVsc2UgaWYgKHdlYXRoZXIgPT09ICdzbm93Jykge1xuICAgICAgICB0aGlzLnNreVVuaWZvcm1zLnVaZW5pdGgudmFsdWUuc2V0KCcjN2E5MmE4Jyk7XG4gICAgICAgIHRoaXMuc2t5VW5pZm9ybXMudUhvcml6b24udmFsdWUuc2V0KCcjY2JkOGUzJyk7XG4gICAgICAgIHRoaXMuc2t5VW5pZm9ybXMudVN1bkNvbG9yLnZhbHVlLnNldCgnI2VlZjZmZicpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5za3lVbmlmb3Jtcy51WmVuaXRoLnZhbHVlLnNldCgnIzFlNTI5MicpO1xuICAgICAgICB0aGlzLnNreVVuaWZvcm1zLnVIb3Jpem9uLnZhbHVlLnNldCgnI2M0ZDllMicpOyAvLyBoYXppZXIgaG9yaXpvbiwgbGlrZSB0aGUgbWlzdHkgdmFsbGV5cyBpbiB0aGUgcmVmZXJlbmNlIHBob3Rvc1xuICAgICAgICB0aGlzLnNreVVuaWZvcm1zLnVTdW5Db2xvci52YWx1ZS5zZXQoJyNmZmY1ZGMnKTtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgLy8gTW91bnRhaW4gbW9vbmxpdCBuaWdodCAoa2VlcCBhbWJpZW50ID49IDAuOTAgc28gY2xpZmYgZWRnZXMgcmVtYWluIHJlYWRhYmxlISlcbiAgICAgIHRoaXMuc3VuTGlnaHQuY29sb3Iuc2V0KCcjOWFiOGU4Jyk7XG4gICAgICB0aGlzLnN1bkxpZ2h0LmludGVuc2l0eSA9IDAuOTY7XG4gICAgICB0aGlzLmhlbWlMaWdodC5jb2xvci5zZXQoJyM1ODcwOTYnKTtcbiAgICAgIHRoaXMuaGVtaUxpZ2h0Lmdyb3VuZENvbG9yLnNldCgnIzIyMmEzNCcpO1xuICAgICAgdGhpcy5oZW1pTGlnaHQuaW50ZW5zaXR5ID0gMC45NjtcbiAgICAgIHRoaXMuZmlsbExpZ2h0LmludGVuc2l0eSA9IDAuNDQ7XG4gICAgICB0aGlzLnNreVVuaWZvcm1zLnVaZW5pdGgudmFsdWUuc2V0KCcjMDcxMDIyJyk7XG4gICAgICB0aGlzLnNreVVuaWZvcm1zLnVIb3Jpem9uLnZhbHVlLnNldCgnIzFhMmE0NCcpO1xuICAgIH1cblxuICAgIGNvbnN0IGZvZ0NvbG9yID0gIWlzRGF5XG4gICAgICA/ICcjMTgyNDM4J1xuICAgICAgOiB3ZWF0aGVyID09PSAnZm9nJ1xuICAgICAgICA/ICcjYjRjMmNlJ1xuICAgICAgICA6IHdlYXRoZXIgPT09ICdoZWF2eV9yYWluJ1xuICAgICAgICAgID8gJyM3MDgyOTQnXG4gICAgICAgICAgOiB3ZWF0aGVyID09PSAnbGlnaHRfcmFpbidcbiAgICAgICAgICAgID8gJyM4ODlhYWInXG4gICAgICAgICAgICA6IHdlYXRoZXIgPT09ICdzbm93J1xuICAgICAgICAgICAgICA/ICcjYzlkN2UzJ1xuICAgICAgICAgICAgICA6IGlzR29sZGVuXG4gICAgICAgICAgICAgICAgPyAnI2Q5YTQ3ZSdcbiAgICAgICAgICAgICAgICA6IHdlYXRoZXIgPT09ICdjbG91ZHknXG4gICAgICAgICAgICAgICAgICA/ICcjYTViN2M3J1xuICAgICAgICAgICAgICAgICAgOiAnI2MyZDNkOCc7XG4gICAgdGhpcy5mb2cuY29sb3Iuc2V0KGZvZ0NvbG9yKTtcbiAgICB0aGlzLmZvZy5kZW5zaXR5ID1cbiAgICAgIHdlYXRoZXIgPT09ICdmb2cnXG4gICAgICAgID8gMC4wMTE1XG4gICAgICAgIDogd2VhdGhlciA9PT0gJ2hlYXZ5X3JhaW4nXG4gICAgICAgICAgPyAwLjAwNzZcbiAgICAgICAgICA6IHdlYXRoZXIgPT09ICdzbm93J1xuICAgICAgICAgICAgPyAwLjAwNjhcbiAgICAgICAgICAgIDogd2VhdGhlciA9PT0gJ2xpZ2h0X3JhaW4nXG4gICAgICAgICAgICAgID8gMC4wMDUyXG4gICAgICAgICAgICAgIDogd2VhdGhlciA9PT0gJ2Nsb3VkeSdcbiAgICAgICAgICAgICAgICA/IDAuMDAzOFxuICAgICAgICAgICAgICAgIDogMC4wMDE5O1xuXG4gICAgLy8gV2V0LXJvYWQgc3BlY3VsYXIgcmVmbGVjdGlvbnMgZHVyaW5nIHJhaW4hXG4gICAgdGhpcy5hc3BoYWx0TWF0LnJvdWdobmVzcyA9IHdlYXRoZXIgPT09ICdoZWF2eV9yYWluJyA/IDAuMTYgOiB3ZWF0aGVyID09PSAnbGlnaHRfcmFpbicgPyAwLjMwIDogMC43ODtcbiAgICB0aGlzLmFzcGhhbHRNYXQubWV0YWxuZXNzID0gd2VhdGhlciA9PT0gJ2hlYXZ5X3JhaW4nID8gMC40MiA6IHdlYXRoZXIgPT09ICdsaWdodF9yYWluJyA/IDAuMjQgOiAwLjA2O1xuICAgIHRoaXMuZ3JhdmVsTWF0LnJvdWdobmVzcyA9IGlzUmFpbiA/IDAuNDIgOiAwLjkyO1xuICAgIHRoaXMuYnJva2VuTWF0LnJvdWdobmVzcyA9IGlzUmFpbiA/IDAuMzggOiAwLjg4O1xuXG4gICAgaWYgKHRoaXMucmFpblBvaW50cykge1xuICAgICAgY29uc3QgbWF0ID0gdGhpcy5yYWluUG9pbnRzLm1hdGVyaWFsIGFzIFRIUkVFLlBvaW50c01hdGVyaWFsO1xuICAgICAgbWF0Lm9wYWNpdHkgPSB3ZWF0aGVyID09PSAnaGVhdnlfcmFpbicgPyAwLjcyIDogd2VhdGhlciA9PT0gJ2xpZ2h0X3JhaW4nID8gMC40MiA6IDAuMDtcbiAgICB9XG4gICAgaWYgKHRoaXMuc25vd1BvaW50cykge1xuICAgICAgY29uc3QgbWF0ID0gdGhpcy5zbm93UG9pbnRzLm1hdGVyaWFsIGFzIFRIUkVFLlBvaW50c01hdGVyaWFsO1xuICAgICAgbWF0Lm9wYWNpdHkgPSB3ZWF0aGVyID09PSAnc25vdycgPyAwLjgyIDogMC4wO1xuICAgIH1cblxuICAgIHRoaXMuc2t5RG9tZS5wb3NpdGlvbi5jb3B5KGJ1c1Bvcyk7XG5cbiAgICBjb25zdCBzaGFkb3dIYWxmID0gZ3JhcGhpY3MgPT09ICdsb3cnID8gMTggOiBncmFwaGljcyA9PT0gJ21lZGl1bScgPyAyOCA6IDQyO1xuICAgIGNvbnN0IGNhbSA9IHRoaXMuc3VuTGlnaHQuc2hhZG93LmNhbWVyYTtcbiAgICBpZiAoY2FtLnJpZ2h0ICE9PSBzaGFkb3dIYWxmKSB7XG4gICAgICBjYW0ubGVmdCA9IC1zaGFkb3dIYWxmO1xuICAgICAgY2FtLnJpZ2h0ID0gc2hhZG93SGFsZjtcbiAgICAgIGNhbS50b3AgPSBzaGFkb3dIYWxmO1xuICAgICAgY2FtLmJvdHRvbSA9IC1zaGFkb3dIYWxmO1xuICAgICAgY2FtLnVwZGF0ZVByb2plY3Rpb25NYXRyaXgoKTtcbiAgICB9XG4gIH1cblxuICB1cGRhdGUoZHQ6IG51bWJlciwgYnVzUG9zOiBUSFJFRS5WZWN0b3IzLCB3ZWF0aGVyOiBXZWF0aGVyVHlwZSk6IHZvaWQge1xuICAgIHRoaXMudXBkYXRlVmlsbGFnZXJzKGR0LCBidXNQb3MpO1xuICAgIHRoaXMudXBkYXRlRXhoYXVzdChkdCk7XG4gICAgdGhpcy53YXRlclVuaWZvcm1zLnVUaW1lLnZhbHVlICs9IGR0O1xuICAgIHRoaXMud2luZFVuaWZvcm1zLnVUaW1lLnZhbHVlICs9IGR0O1xuICAgIHRoaXMuY2xvdWRHcm91cC5yb3RhdGlvbi55ICs9IGR0ICogMC4wMDM1O1xuXG4gICAgLy8gQW5pbWF0ZSBib2FyZGluZyBwYXNzZW5nZXJzIHdhbGtpbmcgaW50byB0aGUgYnVzIVxuICAgIGZvciAoY29uc3Qgc3RvcCBvZiB0aGlzLmJ1c1N0b3BzKSB7XG4gICAgICBpZiAoc3RvcC5zZXJ2ZWQgJiYgc3RvcC5ib2FyZGluZ0FuaW0gPCAxICYmIHN0b3AucGF4TWVzaGVzLmxlbmd0aCA+IDApIHtcbiAgICAgICAgc3RvcC5ib2FyZGluZ0FuaW0gPSBNYXRoLm1pbigxLCBzdG9wLmJvYXJkaW5nQW5pbSArIGR0ICogMC44NSk7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RvcC5wYXhNZXNoZXMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgICBjb25zdCBtID0gc3RvcC5wYXhNZXNoZXNbaV07XG4gICAgICAgICAgY29uc3QgaG9tZSA9IHN0b3AucGF4SG9tZVBvc1tpXTtcbiAgICAgICAgICBtLnBvc2l0aW9uLmxlcnBWZWN0b3JzKGhvbWUsIGJ1c1Bvcywgc3RvcC5ib2FyZGluZ0FuaW0pO1xuICAgICAgICAgIG0ucG9zaXRpb24ueSA9IGhvbWUueSArIE1hdGguYWJzKE1hdGguc2luKHN0b3AuYm9hcmRpbmdBbmltICogTWF0aC5QSSAqIDYpKSAqIDAuMTY7XG4gICAgICAgICAgaWYgKHN0b3AuYm9hcmRpbmdBbmltID49IDAuOTYpIG0udmlzaWJsZSA9IGZhbHNlO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKHRoaXMucmFpblBvaW50cyAmJiB0aGlzLnJhaW5Qb3NpdGlvbnMgJiYgKHdlYXRoZXIgPT09ICdsaWdodF9yYWluJyB8fCB3ZWF0aGVyID09PSAnaGVhdnlfcmFpbicpKSB7XG4gICAgICBjb25zdCBhcnIgPSB0aGlzLnJhaW5Qb3NpdGlvbnM7XG4gICAgICBjb25zdCBjb3VudCA9IGFyci5sZW5ndGggLyAzO1xuICAgICAgY29uc3Qgc3BlZWQgPSB3ZWF0aGVyID09PSAnaGVhdnlfcmFpbicgPyAzNCA6IDIyO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICAgIGFycltpICogMyArIDFdIC09IGR0ICogc3BlZWQ7XG4gICAgICAgIGlmIChhcnJbaSAqIDMgKyAxXSA8IC0yKSB7XG4gICAgICAgICAgYXJyW2kgKiAzXSA9IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDY2O1xuICAgICAgICAgIGFycltpICogMyArIDFdID0gMjQgKyBNYXRoLnJhbmRvbSgpICogMTA7XG4gICAgICAgICAgYXJyW2kgKiAzICsgMl0gPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiA2NjtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgdGhpcy5yYWluUG9pbnRzLnBvc2l0aW9uLnNldChidXNQb3MueCwgYnVzUG9zLnksIGJ1c1Bvcy56KTtcbiAgICAgICh0aGlzLnJhaW5Qb2ludHMuZ2VvbWV0cnkuYXR0cmlidXRlcy5wb3NpdGlvbiBhcyBUSFJFRS5CdWZmZXJBdHRyaWJ1dGUpLm5lZWRzVXBkYXRlID0gdHJ1ZTtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zbm93UG9pbnRzICYmIHRoaXMuc25vd1Bvc2l0aW9ucyAmJiB3ZWF0aGVyID09PSAnc25vdycpIHtcbiAgICAgIGNvbnN0IGFyciA9IHRoaXMuc25vd1Bvc2l0aW9ucztcbiAgICAgIGNvbnN0IGNvdW50ID0gYXJyLmxlbmd0aCAvIDM7XG4gICAgICBjb25zdCB0ID0gdGhpcy53aW5kVW5pZm9ybXMudVRpbWUudmFsdWU7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgICAgYXJyW2kgKiAzXSArPSBNYXRoLnNpbih0ICsgaSkgKiBkdCAqIDEuNjtcbiAgICAgICAgYXJyW2kgKiAzICsgMV0gLT0gZHQgKiA0LjI7XG4gICAgICAgIGlmIChhcnJbaSAqIDMgKyAxXSA8IC0yKSB7XG4gICAgICAgICAgYXJyW2kgKiAzXSA9IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDcyO1xuICAgICAgICAgIGFycltpICogMyArIDFdID0gMjYgKyBNYXRoLnJhbmRvbSgpICogMTA7XG4gICAgICAgICAgYXJyW2kgKiAzICsgMl0gPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiA3MjtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgdGhpcy5zbm93UG9pbnRzLnBvc2l0aW9uLnNldChidXNQb3MueCwgYnVzUG9zLnksIGJ1c1Bvcy56KTtcbiAgICAgICh0aGlzLnNub3dQb2ludHMuZ2VvbWV0cnkuYXR0cmlidXRlcy5wb3NpdGlvbiBhcyBUSFJFRS5CdWZmZXJBdHRyaWJ1dGUpLm5lZWRzVXBkYXRlID0gdHJ1ZTtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5kdXN0UG9pbnRzICYmIHRoaXMuZHVzdFBvc2l0aW9ucyAmJiB0aGlzLmR1c3RWZWxvY2l0aWVzICYmIHRoaXMuZHVzdExpZmUpIHtcbiAgICAgIGxldCBkaXJ0eSA9IGZhbHNlO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0aGlzLmR1c3RMaWZlLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGlmICh0aGlzLmR1c3RMaWZlW2ldID4gMCkge1xuICAgICAgICAgIHRoaXMuZHVzdExpZmVbaV0gLT0gZHQ7XG4gICAgICAgICAgaWYgKHRoaXMuZHVzdExpZmVbaV0gPD0gMCkge1xuICAgICAgICAgICAgdGhpcy5kdXN0UG9zaXRpb25zW2kgKiAzICsgMV0gPSAtOTk5OTtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgdGhpcy5kdXN0UG9zaXRpb25zW2kgKiAzXSArPSB0aGlzLmR1c3RWZWxvY2l0aWVzW2kgKiAzXSAqIGR0O1xuICAgICAgICAgICAgdGhpcy5kdXN0UG9zaXRpb25zW2kgKiAzICsgMV0gKz0gdGhpcy5kdXN0VmVsb2NpdGllc1tpICogMyArIDFdICogZHQ7XG4gICAgICAgICAgICB0aGlzLmR1c3RQb3NpdGlvbnNbaSAqIDMgKyAyXSArPSB0aGlzLmR1c3RWZWxvY2l0aWVzW2kgKiAzICsgMl0gKiBkdDtcbiAgICAgICAgICAgIHRoaXMuZHVzdFZlbG9jaXRpZXNbaSAqIDMgKyAxXSAtPSBkdCAqIDIuMjtcbiAgICAgICAgICB9XG4gICAgICAgICAgZGlydHkgPSB0cnVlO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAoZGlydHkpIHtcbiAgICAgICAgKHRoaXMuZHVzdFBvaW50cy5nZW9tZXRyeS5hdHRyaWJ1dGVzLnBvc2l0aW9uIGFzIFRIUkVFLkJ1ZmZlckF0dHJpYnV0ZSkubmVlZHNVcGRhdGUgPSB0cnVlO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHNhbXBsZVJvdXRlKHdvcmxkUG9zOiBUSFJFRS5WZWN0b3IzKTogUm91dGVTYW1wbGUge1xuICAgIGxldCBiZXN0SWR4ID0gMDtcbiAgICBsZXQgYmVzdERpc3RTcSA9IEluZmluaXR5O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGhpcy5zYW1wbGVzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5zYW1wbGVzW2ldLnBvaW50O1xuICAgICAgY29uc3QgZHggPSB3b3JsZFBvcy54IC0gcC54O1xuICAgICAgY29uc3QgZHogPSB3b3JsZFBvcy56IC0gcC56O1xuICAgICAgY29uc3QgZFNxID0gZHggKiBkeCArIGR6ICogZHo7XG4gICAgICBpZiAoZFNxIDwgYmVzdERpc3RTcSkge1xuICAgICAgICBiZXN0RGlzdFNxID0gZFNxO1xuICAgICAgICBiZXN0SWR4ID0gaTtcbiAgICAgIH1cbiAgICB9XG4gICAgY29uc3Qgc21wID0gdGhpcy5zYW1wbGVzW2Jlc3RJZHhdO1xuICAgIGNvbnN0IGRpZmYgPSBuZXcgVEhSRUUuVmVjdG9yMygpLnN1YlZlY3RvcnMod29ybGRQb3MsIHNtcC5wb2ludCk7XG4gICAgY29uc3QgbGF0ZXJhbE9mZnNldCA9IGRpZmYuZG90KHNtcC5yaWdodCk7XG4gICAgY29uc3QgaW5Qb3Rob2xlID0gdGhpcy5wb3Rob2xlc1Muc29tZSgocHMpID0+IE1hdGguYWJzKHBzIC0gc21wLnMpIDwgMi4yKTtcblxuICAgIHJldHVybiB7XG4gICAgICBzOiBzbXAucyxcbiAgICAgIHQ6IHNtcC50LFxuICAgICAgcG9pbnQ6IHNtcC5wb2ludCxcbiAgICAgIHRhbmdlbnQ6IHNtcC50YW5nZW50LFxuICAgICAgcmlnaHQ6IHNtcC5yaWdodCxcbiAgICAgIGxhdGVyYWxPZmZzZXQsXG4gICAgICBncmFkZURlZzogc21wLmdyYWRlRGVnLFxuICAgICAgc3VyZmFjZTogc21wLnN1cmZhY2UsXG4gICAgICByb2FkSGFsZldpZHRoOiBzbXAucm9hZEhhbGZXaWR0aCxcbiAgICAgIHNwZWVkTGltaXRLbWg6IHNtcC5zcGVlZExpbWl0S21oLFxuICAgICAgaXNTaW5nbGVMYW5lQnJpZGdlOiBzbXAuaXNTaW5nbGVMYW5lQnJpZGdlLFxuICAgICAgaW5Qb3Rob2xlLFxuICAgIH07XG4gIH1cblxuICBzYW1wbGVBdFMoczogbnVtYmVyKToge1xuICAgIHM6IG51bWJlcjtcbiAgICB0OiBudW1iZXI7XG4gICAgcG9pbnQ6IFRIUkVFLlZlY3RvcjM7XG4gICAgdGFuZ2VudDogVEhSRUUuVmVjdG9yMztcbiAgICByaWdodDogVEhSRUUuVmVjdG9yMztcbiAgICBzdXJmYWNlOiBTdXJmYWNlVHlwZTtcbiAgICBncmFkZURlZzogbnVtYmVyO1xuICAgIHJvYWRIYWxmV2lkdGg6IG51bWJlcjtcbiAgICBzcGVlZExpbWl0S21oOiBudW1iZXI7XG4gICAgaXNTaW5nbGVMYW5lQnJpZGdlOiBib29sZWFuO1xuICB9IHtcbiAgICBjb25zdCBjbGFtcGVkID0gVEhSRUUuTWF0aFV0aWxzLmNsYW1wKHMsIDAsIHRoaXMudG90YWxMZW5ndGgpO1xuICAgIGNvbnN0IG1heElkeCA9IHRoaXMuc2FtcGxlcy5sZW5ndGggLSAxO1xuICAgIGNvbnN0IGZJZHggPSAoY2xhbXBlZCAvIE1hdGgubWF4KDEsIHRoaXMudG90YWxMZW5ndGgpKSAqIG1heElkeDtcbiAgICBjb25zdCBpMCA9IE1hdGgubWluKG1heElkeCwgTWF0aC5tYXgoMCwgTWF0aC5mbG9vcihmSWR4KSkpO1xuICAgIGNvbnN0IGkxID0gTWF0aC5taW4obWF4SWR4LCBpMCArIDEpO1xuICAgIGNvbnN0IGZyYWMgPSBmSWR4IC0gaTA7XG4gICAgY29uc3QgYSA9IHRoaXMuc2FtcGxlc1tpMF07XG4gICAgY29uc3QgYiA9IHRoaXMuc2FtcGxlc1tpMV07XG4gICAgcmV0dXJuIHtcbiAgICAgIHM6IGNsYW1wZWQsXG4gICAgICB0OiBUSFJFRS5NYXRoVXRpbHMubGVycChhLnQsIGIudCwgZnJhYyksXG4gICAgICBwb2ludDogbmV3IFRIUkVFLlZlY3RvcjMoKS5sZXJwVmVjdG9ycyhhLnBvaW50LCBiLnBvaW50LCBmcmFjKSxcbiAgICAgIHRhbmdlbnQ6IG5ldyBUSFJFRS5WZWN0b3IzKCkubGVycFZlY3RvcnMoYS50YW5nZW50LCBiLnRhbmdlbnQsIGZyYWMpLm5vcm1hbGl6ZSgpLFxuICAgICAgcmlnaHQ6IG5ldyBUSFJFRS5WZWN0b3IzKCkubGVycFZlY3RvcnMoYS5yaWdodCwgYi5yaWdodCwgZnJhYykubm9ybWFsaXplKCksXG4gICAgICBzdXJmYWNlOiBhLnN1cmZhY2UsXG4gICAgICBncmFkZURlZzogVEhSRUUuTWF0aFV0aWxzLmxlcnAoYS5ncmFkZURlZywgYi5ncmFkZURlZywgZnJhYyksXG4gICAgICByb2FkSGFsZldpZHRoOiBUSFJFRS5NYXRoVXRpbHMubGVycChhLnJvYWRIYWxmV2lkdGgsIGIucm9hZEhhbGZXaWR0aCwgZnJhYyksXG4gICAgICBzcGVlZExpbWl0S21oOiBhLnNwZWVkTGltaXRLbWgsXG4gICAgICBpc1NpbmdsZUxhbmVCcmlkZ2U6IGEuaXNTaW5nbGVMYW5lQnJpZGdlLFxuICAgIH07XG4gIH1cblxuICBnZXRTcGF3blRyYW5zZm9ybSgpOiB7IHBvc2l0aW9uOiBUSFJFRS5WZWN0b3IzOyB5YXc6IG51bWJlciB9IHtcbiAgICBjb25zdCBzbXAgPSB0aGlzLnNhbXBsZXNbMl07XG4gICAgY29uc3QgeWF3ID0gTWF0aC5hdGFuMihzbXAudGFuZ2VudC54LCBzbXAudGFuZ2VudC56KTtcbiAgICByZXR1cm4ge1xuICAgICAgcG9zaXRpb246IG5ldyBUSFJFRS5WZWN0b3IzKHNtcC5wb2ludC54LCBzbXAucG9pbnQueSArIDAuMzUsIHNtcC5wb2ludC56KSxcbiAgICAgIHlhdyxcbiAgICB9O1xuICB9XG5cbiAgZGlzcG9zZShzY2VuZTogVEhSRUUuU2NlbmUpOiB2b2lkIHtcbiAgICBzY2VuZS5yZW1vdmUodGhpcy5ncm91cCk7XG4gICAgdGhpcy5ncm91cC50cmF2ZXJzZSgob2JqKSA9PiB7XG4gICAgICBpZiAob2JqIGluc3RhbmNlb2YgVEhSRUUuTWVzaCB8fCBvYmogaW5zdGFuY2VvZiBUSFJFRS5Qb2ludHMpIHtcbiAgICAgICAgb2JqLmdlb21ldHJ5LmRpc3Bvc2UoKTtcbiAgICAgICAgaWYgKEFycmF5LmlzQXJyYXkob2JqLm1hdGVyaWFsKSkge1xuICAgICAgICAgIG9iai5tYXRlcmlhbC5mb3JFYWNoKChtKSA9PiBtLmRpc3Bvc2UoKSk7XG4gICAgICAgIH0gZWxzZSBpZiAoIXRoaXMuc2hhcmVkTWF0ZXJpYWxzLmluY2x1ZGVzKG9iai5tYXRlcmlhbCkpIHtcbiAgICAgICAgICBvYmoubWF0ZXJpYWwuZGlzcG9zZSgpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSk7XG4gICAgdGhpcy5zaGFyZWRNYXRlcmlhbHMuZm9yRWFjaCgobSkgPT4gbS5kaXNwb3NlKCkpO1xuXG4gICAgZm9yIChjb25zdCBjIG9mIHRoaXMuY29sbGlkZXJzKSB7XG4gICAgICB0aGlzLnJhcGllcldvcmxkLnJlbW92ZUNvbGxpZGVyKGMsIGZhbHNlKTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBiIG9mIHRoaXMuYm9kaWVzKSB7XG4gICAgICB0aGlzLnJhcGllcldvcmxkLnJlbW92ZVJpZ2lkQm9keShiKTtcbiAgICB9XG4gICAgdGhpcy5jb2xsaWRlcnMgPSBbXTtcbiAgICB0aGlzLmJvZGllcyA9IFtdO1xuICB9XG59XG4iLCAiLyoqXG4gKiBSb2Fkc2lkZSB2aWxsYWdlciBtb3Rpb246IHBhY2luZyBiYWNrIGFuZCBmb3J0aCBhbG9uZyB0aGUgcm9hZCBzaG91bGRlciB3aXRoIGEgc2ltcGxlIHdhbGsgY3ljbGUuXG4gKiBQdXJlIG1hdGgsIHdpdGggbm8gdGhyZWUuanMgaW1wb3J0cywgc28gaXQgY2FuIGJlIHVuaXQtdGVzdGVkIGluIE5vZGUuXG4gKi9cblxuLyoqIERpc3RhbmNlIGNvdmVyZWQgYnkgb25lIGZ1bGwgc3RyaWRlIGN5Y2xlICh0d28gc3RlcHMpLCBtZXRyZXMuICovXG5leHBvcnQgY29uc3QgU1RSSURFX00gPSAxLjQ7XG4vKiogSGlwIGFuZCBzaG91bGRlciBzd2luZyBhbXBsaXR1ZGVzIGF0IGZ1bGwgd2FsaywgcmFkaWFucy4gKi9cbmV4cG9ydCBjb25zdCBMRUdfU1dJTkdfUkFEID0gMC40MjtcbmV4cG9ydCBjb25zdCBBUk1fU1dJTkdfUkFEID0gMC4zO1xuLyoqIFZlcnRpY2FsIGJvYiBvZiB0aGUgYm9keSBhdCBlYWNoIHN0ZXAsIG1ldHJlcy4gKi9cbmV4cG9ydCBjb25zdCBCT0JfTSA9IDAuMDM1O1xuXG4vKipcbiAqIFBvc2l0aW9uIGFsb25nIGEgc2VnbWVudCBvZiBoYWxmLWxlbmd0aCBgcmFuZ2VgIGFmdGVyIHdhbGtpbmcgYGRpc3RhbmNlYCBtZXRyZXMuXG4gKiBXYWxrcyBmcm9tIC1yYW5nZSB0byArcmFuZ2UsIHR1cm5zLCB3YWxrcyBiYWNrLCBhbmQgcmVwZWF0cy4gYGRpcmAgaXMgdGhlIHdhbGtpbmcgZGlyZWN0aW9uLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcGluZ1BvbmcoZGlzdGFuY2U6IG51bWJlciwgcmFuZ2U6IG51bWJlcik6IHsgb2Zmc2V0OiBudW1iZXI7IGRpcjogMSB8IC0xIH0ge1xuICBpZiAoIShyYW5nZSA+IDApKSByZXR1cm4geyBvZmZzZXQ6IDAsIGRpcjogMSB9O1xuICBjb25zdCBwZXJpb2QgPSA0ICogcmFuZ2U7XG4gIGNvbnN0IGQgPSAoKGRpc3RhbmNlICUgcGVyaW9kKSArIHBlcmlvZCkgJSBwZXJpb2Q7XG4gIGlmIChkIDwgMiAqIHJhbmdlKSByZXR1cm4geyBvZmZzZXQ6IC1yYW5nZSArIGQsIGRpcjogMSB9O1xuICByZXR1cm4geyBvZmZzZXQ6IHJhbmdlIC0gKGQgLSAyICogcmFuZ2UpLCBkaXI6IC0xIH07XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgV2Fsa1Bvc2Uge1xuICAvKiogTGVmdCBoaXAgc3dpbmcsIHJhZGlhbnMuIFRoZSByaWdodCBsZWcgc3dpbmdzIHRoZSBvcHBvc2l0ZSB3YXkuICovXG4gIGxlZ1N3aW5nOiBudW1iZXI7XG4gIC8qKiBMZWZ0IHNob3VsZGVyIHN3aW5nLCByYWRpYW5zLiBBcm1zIHN3aW5nIG9wcG9zaXRlIHRvIHRoZSBsZWdzIG9uIHRoZSBzYW1lIHNpZGUuICovXG4gIGFybVN3aW5nOiBudW1iZXI7XG4gIC8qKiBCb2R5IGhlaWdodCBvZmZzZXQsIG1ldHJlcyAobm9uLW5lZ2F0aXZlLCB0d28gYm9icyBwZXIgc3RyaWRlKS4gKi9cbiAgYm9iOiBudW1iZXI7XG59XG5cbi8qKiBXYWxrLWN5Y2xlIHBvc2UgZm9yIGEgZGlzdGFuY2Ugd2Fsa2VkIChtZXRyZXMpLiBTdGFuZGluZyBzdGlsbCBnaXZlcyBhIHplcm8gcG9zZS4gKi9cbmV4cG9ydCBmdW5jdGlvbiB3YWxrUG9zZShkaXN0YW5jZTogbnVtYmVyKTogV2Fsa1Bvc2Uge1xuICBjb25zdCBwaGFzZSA9IChkaXN0YW5jZSAvIFNUUklERV9NKSAqIDIgKiBNYXRoLlBJO1xuICBjb25zdCBzID0gTWF0aC5zaW4ocGhhc2UpO1xuICByZXR1cm4ge1xuICAgIGxlZ1N3aW5nOiBzICogTEVHX1NXSU5HX1JBRCxcbiAgICBhcm1Td2luZzogLXMgKiBBUk1fU1dJTkdfUkFELFxuICAgIGJvYjogTWF0aC5hYnMocykgKiBCT0JfTSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgKiBhcyBUSFJFRSBmcm9tICd0aHJlZSc7XG5pbXBvcnQgdHlwZSBSQVBJRVJfTlMgZnJvbSAnQGRpbWZvcmdlL3JhcGllcjNkLWNvbXBhdCc7XG5pbXBvcnQgdHlwZSB7IEJ1c1NwZWMsIEJ1c1RlbGVtZXRyeSwgQnVzVXBncmFkZVN0YXRlLCBUcmFuc21pc3Npb25Nb2RlLCBXZWF0aGVyVHlwZSB9IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHR5cGUgeyBOZXBhbFdvcmxkIH0gZnJvbSAnLi93b3JsZCc7XG5pbXBvcnQge1xuICBNQVhfV0hFRUxfQU5HTEVfUkFELFxuICBHUkFWSVRZLFxuICBhZXJvRHJhZ0FjY2VsLFxuICBiaWN5Y2xlWWF3UmF0ZSxcbiAgZGllc2VsVG9ycXVlRmFjdG9yLFxuICBkcml2ZUFjY2VsTWFnbml0dWRlLFxuICBlbmdpbmVCcmFrZURlY2VsLFxuICBncmFkZUFjY2VsLFxuICBsaW1pdFlhd1RvTGF0ZXJhbEFjY2VsLFxuICBsb2FkZWRNYXNzS2csXG4gIHJvbGxvdmVyTGF0ZXJhbExpbWl0LFxuICBzZXJ2aWNlQnJha2VEZWNlbCxcbiAgdHlyZUxhdGVyYWxMaW1pdCxcbn0gZnJvbSAnLi92ZWhpY2xlRHluYW1pY3MnO1xuaW1wb3J0IHsgY3JlYXRlQm9keU1vdGlvbiwgcm9hZElucHV0LCBzdGVwQm9keU1vdGlvbiwgdHlwZSBCb2R5TW90aW9uIH0gZnJvbSAnLi9zdXNwZW5zaW9uJztcblxuZXhwb3J0IGludGVyZmFjZSBCdXNJbnB1dFN0YXRlIHtcbiAgdGhyb3R0bGU6IG51bWJlcjsgLy8gMC4uMVxuICBicmFrZTogbnVtYmVyOyAvLyAwLi4xXG4gIHN0ZWVyOiBudW1iZXI7IC8vIC0xLi4xIChyaWdodCA9IC0xLCBsZWZ0ID0gKzEgaW4gVGhyZWUuanMgeWF3KVxuICBjbHV0Y2g6IG51bWJlcjsgLy8gMC4uMVxuICBoYW5kYnJha2U6IGJvb2xlYW47XG59XG5cbmNvbnN0IEdFQVJfUkFUSU9TOiBSZWNvcmQ8bnVtYmVyLCBudW1iZXI+ID0ge1xuICBbLTFdOiAtMy42LFxuICAwOiAwLFxuICAxOiA0LjUsXG4gIDI6IDIuODUsXG4gIDM6IDEuOTIsXG4gIDQ6IDEuMzgsXG4gIDU6IDEuMDQsXG4gIDY6IDAuODIsXG59O1xuXG4vLyBSZWFsaXN0aWMgc3BlZWQgY2VpbGluZyBwZXIgZ2VhciAoZnJhY3Rpb24gb2YgYnVzIHRvcCBzcGVlZClcbmNvbnN0IEdFQVJfTUFYX0ZSQUM6IFJlY29yZDxudW1iZXIsIG51bWJlcj4gPSB7XG4gIFstMV06IDAuMjQsXG4gIDA6IDAsXG4gIDE6IDAuMjIsXG4gIDI6IDAuMzgsXG4gIDM6IDAuNTYsXG4gIDQ6IDAuNzQsXG4gIDU6IDAuODksXG4gIDY6IDEuMDQsXG59O1xuXG5leHBvcnQgdHlwZSBTaGlmdFJlc3VsdCA9ICdvaycgfCAnbmVlZENsdXRjaCcgfCAnYmFkU2hpZnQnIHwgJ2xpbWl0JztcblxuZXhwb3J0IGNsYXNzIEJ1c0NvbnRyb2xsZXIge1xuICByZWFkb25seSBtZXNoUm9vdCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICByZWFkb25seSBib2R5OiBSQVBJRVJfTlMuUmlnaWRCb2R5O1xuICByZWFkb25seSBjb2xsaWRlcjogUkFQSUVSX05TLkNvbGxpZGVyO1xuXG4gIHJlYWRvbmx5IHNwZWM6IEJ1c1NwZWM7XG4gIHByaXZhdGUgdXBncmFkZXM6IEJ1c1VwZ3JhZGVTdGF0ZTtcbiAgcHJpdmF0ZSByYXBpZXJXb3JsZDogUkFQSUVSX05TLldvcmxkO1xuICBwcml2YXRlIFJBUElFUjogdHlwZW9mIFJBUElFUl9OUztcblxuICAvLyBBcnRpY3VsYXRlZCBHTEIgcGFydHNcbiAgcHJpdmF0ZSB3aGVlbFNwaW5QaXZvdHM6IFRIUkVFLk9iamVjdDNEW10gPSBbXTtcbiAgcHJpdmF0ZSBmcm9udFdoZWVsU3RlZXJQaXZvdHM6IFRIUkVFLk9iamVjdDNEW10gPSBbXTtcbiAgcHJpdmF0ZSBzdGVlcmluZ1doZWVsU3BpbjogVEhSRUUuT2JqZWN0M0QgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBnZWFyU3RpY2tQaXZvdDogVEhSRUUuT2JqZWN0M0QgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBkb29yUGl2b3Q6IFRIUkVFLk9iamVjdDNEIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgd2lwZXJMOiBUSFJFRS5PYmplY3QzRCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHdpcGVyUjogVEhSRUUuT2JqZWN0M0QgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzZWF0ZWRQYXg6IFRIUkVFLk9iamVjdDNEW10gPSBbXTtcbiAgcHJpdmF0ZSBoZWFkbGlnaHRNZXNoZXM6IFRIUkVFLk1lc2hbXSA9IFtdO1xuICBwcml2YXRlIGJyYWtlTGlnaHRNZXNoZXM6IFRIUkVFLk1lc2hbXSA9IFtdO1xuICBwcml2YXRlIHJldmVyc2VMaWdodE1lc2hlczogVEhSRUUuTWVzaFtdID0gW107XG4gIHByaXZhdGUgaW5kaWNhdG9yTGVmdE1lc2hlczogVEhSRUUuTWVzaFtdID0gW107XG4gIHByaXZhdGUgaW5kaWNhdG9yUmlnaHRNZXNoZXM6IFRIUkVFLk1lc2hbXSA9IFtdO1xuICBwcml2YXRlIHBhaW50TWF0ZXJpYWxzOiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbFtdID0gW107XG4gIHByaXZhdGUgdHJpbU1hdGVyaWFsczogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWxbXSA9IFtdO1xuXG4gIC8vIExpdmUgM0QgQ29ja3BpdCBJbnN0cnVtZW50IENsdXN0ZXIgQ2FudmFzVGV4dHVyZVxuICBwcml2YXRlIGRhc2hDYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGRhc2hDdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSBkYXNoVGV4dHVyZTogVEhSRUUuQ2FudmFzVGV4dHVyZTtcbiAgcHJpdmF0ZSBkYXNoVGltZXIgPSAwO1xuXG4gIC8vIEhlYWRsaWdodCBTcG90TGlnaHRzIChhbHdheXMgdmlzaWJsZT10cnVlLCBpbnRlbnNpdHkgdG9nZ2xlZCAtPiB6ZXJvIHNoYWRlciByZWNvbXBpbGVzISlcbiAgcHJpdmF0ZSBoZWFkU3BvdEw6IFRIUkVFLlNwb3RMaWdodDtcbiAgcHJpdmF0ZSBoZWFkU3BvdFI6IFRIUkVFLlNwb3RMaWdodDtcblxuICAvLyBEeW5hbWljIHNpbXVsYXRpb24gc3RhdGVcbiAgZ2VhciA9IDE7XG4gIHJwbSA9IDc1MDtcbiAgZnVlbCA9IDEwMDtcbiAgZW5naW5lVGVtcCA9IDc4O1xuICBicmFrZVRlbXAgPSA0NTtcbiAgZGFtYWdlID0gMDtcbiAgaGFuZGJyYWtlID0gZmFsc2U7XG4gIGRvb3JPcGVuID0gZmFsc2U7XG4gIGhlYWRsaWdodHMgPSBmYWxzZTtcbiAgd2lwZXJzTWFudWFsID0gZmFsc2U7XG4gIGluZGljYXRvckxlZnQgPSBmYWxzZTtcbiAgaW5kaWNhdG9yUmlnaHQgPSBmYWxzZTtcbiAgcGFzc2VuZ2VycyA9IDg7XG4gIHNhdGlzZmFjdGlvbiA9IDkyO1xuICB0cmlwRmFyZUVhcm5lZCA9IDA7XG4gIHN0b3BzQ29tcGxldGVkID0gMDtcbiAgZGlzdGFuY2VUcmF2ZWxlZE0gPSAwO1xuXG4gIHByaXZhdGUgd2hlZWxTcGluID0gMDtcbiAgcHJpdmF0ZSBkb29yQW5nbGUgPSAwO1xuICBwcml2YXRlIHdpcGVyUGhhc2UgPSAwO1xuICBwcml2YXRlIHNtb290aFN0ZWVyID0gMDtcbiAgcHJpdmF0ZSB3aGVlbEFuZ2xlUmFkID0gMDsgLy8gcm9hZC13aGVlbCBhbmdsZSBmcm9tIHRoZSBzdGVlcmluZyBtb2RlbCAoZHJpdmVzIHZpc3VhbHMpXG4gIHByaXZhdGUgbGFzdExhdGVyYWxBY2NlbCA9IDA7IC8vIG0vc1x1MDBCMiwgdXNlZCBmb3IgYm9keSBsZWFuXG4gIHByaXZhdGUgZ2VhclN0aWNrWCA9IDA7XG4gIHByaXZhdGUgZ2VhclN0aWNrWiA9IDA7XG4gIHByaXZhdGUgYmxpbmtUaW1lciA9IDA7XG4gIHByaXZhdGUgcHJldlNwZWVkS21oID0gMDtcbiAgcHJpdmF0ZSBwcmV2Rm9yd2FyZFNwZWVkID0gMDtcbiAgcHJpdmF0ZSBwcmV2QnJha2VIZWxkID0gZmFsc2U7XG4gIHByaXZhdGUgbGFzdFBvcyA9IG5ldyBUSFJFRS5WZWN0b3IzKCk7XG4gIHByaXZhdGUgY29tcGxhaW50Q29vbGRvd24gPSAwO1xuICBwcml2YXRlIGVuZ2luZVZpYlRpbWUgPSAwO1xuICBlbmdpbmVWaWJyYXRpb25ZID0gMDtcbiAgY29ja3BpdFBpdGNoT2Zmc2V0ID0gMDsgLy8gc3ByaW5nLWRhbXBlZCBhY2NlbCBzcXVhdCAvIGJyYWtpbmcgZGl2ZSAoY2FtZXJhIG9mZnNldCB1bml0cylcbiAgY29ja3BpdFJvbGxPZmZzZXQgPSAwOyAvLyBzcHJpbmctZGFtcGVkIHR1cm5pbmcgaGVhZCBsZWFuIChjYW1lcmEgdXAtdmVjdG9yIHRpbHQpXG4gIGNvY2twaXRIZWF2ZU9mZnNldCA9IDA7IC8vIHNwcmluZy1kYW1wZWQgYm91bmNlIG92ZXIgYnVtcHMgKG1ldHJlcylcbiAgcHJpdmF0ZSBib2R5TW90aW9uOiBCb2R5TW90aW9uID0gY3JlYXRlQm9keU1vdGlvbigpO1xuICBsYXN0Um91dGVTID0gMDtcbiAgbGFzdExhdGVyYWxPZmZzZXQgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKFxuICAgIHNjZW5lOiBUSFJFRS5TY2VuZSxcbiAgICBSQVBJRVI6IHR5cGVvZiBSQVBJRVJfTlMsXG4gICAgcmFwaWVyV29ybGQ6IFJBUElFUl9OUy5Xb3JsZCxcbiAgICBidXNHbHRmU2NlbmU6IFRIUkVFLkdyb3VwLFxuICAgIHNwZWM6IEJ1c1NwZWMsXG4gICAgdXBncmFkZXM6IEJ1c1VwZ3JhZGVTdGF0ZSxcbiAgICBzcGF3blBvczogVEhSRUUuVmVjdG9yMyxcbiAgICBzcGF3bllhdzogbnVtYmVyXG4gICkge1xuICAgIHRoaXMuUkFQSUVSID0gUkFQSUVSO1xuICAgIHRoaXMucmFwaWVyV29ybGQgPSByYXBpZXJXb3JsZDtcbiAgICB0aGlzLnNwZWMgPSBzcGVjO1xuICAgIHRoaXMudXBncmFkZXMgPSB1cGdyYWRlcztcblxuICAgIC8vIExpdmUgM0QgQ29ja3BpdCBEYXNoYm9hcmQgQ2FudmFzXG4gICAgdGhpcy5kYXNoQ2FudmFzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7XG4gICAgdGhpcy5kYXNoQ2FudmFzLndpZHRoID0gNTEyO1xuICAgIHRoaXMuZGFzaENhbnZhcy5oZWlnaHQgPSAxNjA7XG4gICAgdGhpcy5kYXNoQ3R4ID0gdGhpcy5kYXNoQ2FudmFzLmdldENvbnRleHQoJzJkJykhO1xuICAgIHRoaXMuZGFzaFRleHR1cmUgPSBuZXcgVEhSRUUuQ2FudmFzVGV4dHVyZSh0aGlzLmRhc2hDYW52YXMpO1xuICAgIHRoaXMuZGFzaFRleHR1cmUuY29sb3JTcGFjZSA9IFRIUkVFLlNSR0JDb2xvclNwYWNlO1xuXG4gICAgY29uc3QgbW9kZWwgPSBidXNHbHRmU2NlbmUuY2xvbmUodHJ1ZSk7XG4gICAgbW9kZWwuc2NhbGUuc2V0KHNwZWMuc2NhbGVbMF0sIHNwZWMuc2NhbGVbMV0sIHNwZWMuc2NhbGVbMl0pO1xuICAgIG1vZGVsLnBvc2l0aW9uLnkgPSAtMS4xNTtcblxuICAgIG1vZGVsLnRyYXZlcnNlKChvYmopID0+IHtcbiAgICAgIGlmIChvYmogaW5zdGFuY2VvZiBUSFJFRS5NZXNoKSB7XG4gICAgICAgIG9iai5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgICAgb2JqLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgICAgICBpZiAob2JqLm1hdGVyaWFsIGluc3RhbmNlb2YgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwpIHtcbiAgICAgICAgICBvYmoubWF0ZXJpYWwgPSBvYmoubWF0ZXJpYWwuY2xvbmUoKTtcbiAgICAgICAgICBjb25zdCBtTmFtZSA9IG9iai5tYXRlcmlhbC5uYW1lO1xuICAgICAgICAgIGlmIChtTmFtZSA9PT0gJ0J1c1BhaW50JykgdGhpcy5wYWludE1hdGVyaWFscy5wdXNoKG9iai5tYXRlcmlhbCk7XG4gICAgICAgICAgaWYgKG1OYW1lID09PSAnQnVzVHJpbScpIHRoaXMudHJpbU1hdGVyaWFscy5wdXNoKG9iai5tYXRlcmlhbCk7XG4gICAgICAgICAgaWYgKG9iai5uYW1lID09PSAnRGFzaFNjcmVlbicpIHtcbiAgICAgICAgICAgIG9iai5tYXRlcmlhbC5tYXAgPSB0aGlzLmRhc2hUZXh0dXJlO1xuICAgICAgICAgICAgb2JqLm1hdGVyaWFsLmVtaXNzaXZlTWFwID0gdGhpcy5kYXNoVGV4dHVyZTtcbiAgICAgICAgICAgIG9iai5tYXRlcmlhbC5lbWlzc2l2ZS5zZXQoJyNmZmZmZmYnKTtcbiAgICAgICAgICAgIG9iai5tYXRlcmlhbC5lbWlzc2l2ZUludGVuc2l0eSA9IDAuOTU7XG4gICAgICAgICAgICBvYmoubWF0ZXJpYWwucm91Z2huZXNzID0gMC4yO1xuICAgICAgICAgICAgb2JqLm1hdGVyaWFsLm5lZWRzVXBkYXRlID0gdHJ1ZTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGlmIChvYmoubmFtZSA9PT0gJ1Jvb2ZSYWNrR3JvdXAnKSBvYmoudmlzaWJsZSA9IHNwZWMucm9vZlN0eWxlID09PSAncmFjayc7XG4gICAgICBpZiAob2JqLm5hbWUgPT09ICdBQ1VuaXRHcm91cCcpIG9iai52aXNpYmxlID0gc3BlYy5yb29mU3R5bGUgPT09ICdhYyc7XG5cbiAgICAgIGlmIChvYmoubmFtZS5lbmRzV2l0aCgnX1NwaW4nKSkge1xuICAgICAgICB0aGlzLndoZWVsU3BpblBpdm90cy5wdXNoKG9iaik7XG4gICAgICB9XG4gICAgICBpZiAob2JqLm5hbWUgPT09ICdXaGVlbF9GTCcgfHwgb2JqLm5hbWUgPT09ICdXaGVlbF9GUicpIHtcbiAgICAgICAgdGhpcy5mcm9udFdoZWVsU3RlZXJQaXZvdHMucHVzaChvYmopO1xuICAgICAgfVxuICAgICAgaWYgKG9iai5uYW1lID09PSAnU3RlZXJpbmdXaGVlbFNwaW4nKSB0aGlzLnN0ZWVyaW5nV2hlZWxTcGluID0gb2JqO1xuICAgICAgaWYgKG9iai5uYW1lID09PSAnR2VhclN0aWNrUGl2b3QnKSB0aGlzLmdlYXJTdGlja1Bpdm90ID0gb2JqO1xuICAgICAgaWYgKG9iai5uYW1lID09PSAnRG9vckZyb250JykgdGhpcy5kb29yUGl2b3QgPSBvYmo7XG4gICAgICBpZiAob2JqLm5hbWUgPT09ICdXaXBlcl9MJykgdGhpcy53aXBlckwgPSBvYmo7XG4gICAgICBpZiAob2JqLm5hbWUgPT09ICdXaXBlcl9SJykgdGhpcy53aXBlclIgPSBvYmo7XG4gICAgICBpZiAob2JqLm5hbWUuc3RhcnRzV2l0aCgnU2VhdGVkUGF4XycpKSB0aGlzLnNlYXRlZFBheC5wdXNoKG9iaik7XG5cbiAgICAgIGlmIChvYmoubmFtZS5zdGFydHNXaXRoKCdIZWFkbGlnaHRfJykgJiYgb2JqIGluc3RhbmNlb2YgVEhSRUUuTWVzaCkgdGhpcy5oZWFkbGlnaHRNZXNoZXMucHVzaChvYmopO1xuICAgICAgaWYgKG9iai5uYW1lLnN0YXJ0c1dpdGgoJ0JyYWtlTGlnaHRfJykgJiYgb2JqIGluc3RhbmNlb2YgVEhSRUUuTWVzaCkgdGhpcy5icmFrZUxpZ2h0TWVzaGVzLnB1c2gob2JqKTtcbiAgICAgIGlmIChvYmoubmFtZS5zdGFydHNXaXRoKCdSZXZlcnNlTGlnaHRfJykgJiYgb2JqIGluc3RhbmNlb2YgVEhSRUUuTWVzaCkgdGhpcy5yZXZlcnNlTGlnaHRNZXNoZXMucHVzaChvYmopO1xuICAgICAgaWYgKChvYmoubmFtZSA9PT0gJ0luZGljYXRvcl9GTCcgfHwgb2JqLm5hbWUgPT09ICdJbmRpY2F0b3JfUkwnKSAmJiBvYmogaW5zdGFuY2VvZiBUSFJFRS5NZXNoKSB7XG4gICAgICAgIHRoaXMuaW5kaWNhdG9yTGVmdE1lc2hlcy5wdXNoKG9iaik7XG4gICAgICB9XG4gICAgICBpZiAoKG9iai5uYW1lID09PSAnSW5kaWNhdG9yX0ZSJyB8fCBvYmoubmFtZSA9PT0gJ0luZGljYXRvcl9SUicpICYmIG9iaiBpbnN0YW5jZW9mIFRIUkVFLk1lc2gpIHtcbiAgICAgICAgdGhpcy5pbmRpY2F0b3JSaWdodE1lc2hlcy5wdXNoKG9iaik7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLm1lc2hSb290LmFkZChtb2RlbCk7XG5cbiAgICAvLyBHcm91bmRlZCBDb250YWN0IFNoYWRvdyBCbG9iIGJlbmVhdGggYnVzXG4gICAgY29uc3QgYmxvYkdlbyA9IG5ldyBUSFJFRS5QbGFuZUdlb21ldHJ5KDMuNCwgOS4yKTtcbiAgICBibG9iR2VvLnJvdGF0ZVgoLU1hdGguUEkgLyAyKTtcbiAgICBjb25zdCBibG9iTWF0ID0gbmV3IFRIUkVFLlNoYWRlck1hdGVyaWFsKHtcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgICBwb2x5Z29uT2Zmc2V0OiB0cnVlLFxuICAgICAgcG9seWdvbk9mZnNldEZhY3RvcjogLTEsXG4gICAgICB1bmlmb3JtczogeyB1T3BhY2l0eTogeyB2YWx1ZTogMC40NSB9IH0sXG4gICAgICB2ZXJ0ZXhTaGFkZXI6IGBcbiAgICAgICAgdmFyeWluZyB2ZWMyIHZVdjtcbiAgICAgICAgdm9pZCBtYWluKCkgeyB2VXYgPSB1djsgZ2xfUG9zaXRpb24gPSBwcm9qZWN0aW9uTWF0cml4ICogbW9kZWxWaWV3TWF0cml4ICogdmVjNChwb3NpdGlvbiwgMS4wKTsgfVxuICAgICAgYCxcbiAgICAgIGZyYWdtZW50U2hhZGVyOiBgXG4gICAgICAgIHVuaWZvcm0gZmxvYXQgdU9wYWNpdHk7XG4gICAgICAgIHZhcnlpbmcgdmVjMiB2VXY7XG4gICAgICAgIHZvaWQgbWFpbigpIHtcbiAgICAgICAgICB2ZWMyIGQgPSAodlV2IC0gMC41KSAqIDIuMDtcbiAgICAgICAgICBmbG9hdCBhID0gKDEuMCAtIHNtb290aHN0ZXAoMC4yLCAxLjAsIGxlbmd0aChkKSkpICogdU9wYWNpdHk7XG4gICAgICAgICAgZ2xfRnJhZ0NvbG9yID0gdmVjNCgwLjAyLCAwLjAzLCAwLjA2LCBhKTtcbiAgICAgICAgfVxuICAgICAgYCxcbiAgICB9KTtcbiAgICBjb25zdCBibG9iID0gbmV3IFRIUkVFLk1lc2goYmxvYkdlbywgYmxvYk1hdCk7XG4gICAgYmxvYi5wb3NpdGlvbi55ID0gLTEuMTtcbiAgICB0aGlzLm1lc2hSb290LmFkZChibG9iKTtcblxuICAgIC8vIFBhaXIgb2YgSGVhZGxpZ2h0IFNwb3RMaWdodHNcbiAgICB0aGlzLmhlYWRTcG90TCA9IG5ldyBUSFJFRS5TcG90TGlnaHQoJyNmZmY1ZDYnLCAwLCA3NiwgTWF0aC5QSSAvIDQuOCwgMC40NSwgMS4xNSk7XG4gICAgdGhpcy5oZWFkU3BvdEwucG9zaXRpb24uc2V0KDAuODUsIDAuMDUsIDQuMSk7XG4gICAgY29uc3QgdGFyZ2V0TCA9IG5ldyBUSFJFRS5PYmplY3QzRCgpO1xuICAgIHRhcmdldEwucG9zaXRpb24uc2V0KDAuNiwgLTEuMiwgMjQpO1xuICAgIHRoaXMubWVzaFJvb3QuYWRkKHRhcmdldEwpO1xuICAgIHRoaXMuaGVhZFNwb3RMLnRhcmdldCA9IHRhcmdldEw7XG4gICAgdGhpcy5tZXNoUm9vdC5hZGQodGhpcy5oZWFkU3BvdEwpO1xuXG4gICAgdGhpcy5oZWFkU3BvdFIgPSBuZXcgVEhSRUUuU3BvdExpZ2h0KCcjZmZmNWQ2JywgMCwgNzYsIE1hdGguUEkgLyA0LjgsIDAuNDUsIDEuMTUpO1xuICAgIHRoaXMuaGVhZFNwb3RSLnBvc2l0aW9uLnNldCgtMC44NSwgMC4wNSwgNC4xKTtcbiAgICBjb25zdCB0YXJnZXRSID0gbmV3IFRIUkVFLk9iamVjdDNEKCk7XG4gICAgdGFyZ2V0Ui5wb3NpdGlvbi5zZXQoLTAuNiwgLTEuMiwgMjQpO1xuICAgIHRoaXMubWVzaFJvb3QuYWRkKHRhcmdldFIpO1xuICAgIHRoaXMuaGVhZFNwb3RSLnRhcmdldCA9IHRhcmdldFI7XG4gICAgdGhpcy5tZXNoUm9vdC5hZGQodGhpcy5oZWFkU3BvdFIpO1xuXG4gICAgdGhpcy5hcHBseUFwcGVhcmFuY2UodXBncmFkZXMpO1xuICAgIHRoaXMuZHJhd0Rhc2hib2FyZCgwLCA3NTAsIDEsIDEwMCwgNzgpO1xuICAgIHNjZW5lLmFkZCh0aGlzLm1lc2hSb290KTtcblxuICAgIGNvbnN0IHEgPSBuZXcgVEhSRUUuUXVhdGVybmlvbigpLnNldEZyb21BeGlzQW5nbGUobmV3IFRIUkVFLlZlY3RvcjMoMCwgMSwgMCksIHNwYXduWWF3KTtcbiAgICBjb25zdCByYkRlc2MgPSBSQVBJRVIuUmlnaWRCb2R5RGVzYy5keW5hbWljKClcbiAgICAgIC5zZXRUcmFuc2xhdGlvbihzcGF3blBvcy54LCBzcGF3blBvcy55ICsgMS4yNSwgc3Bhd25Qb3MueilcbiAgICAgIC5zZXRSb3RhdGlvbih7IHg6IHEueCwgeTogcS55LCB6OiBxLnosIHc6IHEudyB9KVxuICAgICAgLnNldExpbmVhckRhbXBpbmcoMC4yOClcbiAgICAgIC5zZXRBbmd1bGFyRGFtcGluZygyLjYpO1xuICAgIHRoaXMuYm9keSA9IHJhcGllcldvcmxkLmNyZWF0ZVJpZ2lkQm9keShyYkRlc2MpO1xuXG4gICAgY29uc3QgY29sRGVzYyA9IFJBUElFUi5Db2xsaWRlckRlc2MuY3Vib2lkKFxuICAgICAgMS4xOCAqIHNwZWMuc2NhbGVbMF0sXG4gICAgICAxLjEyICogc3BlYy5zY2FsZVsxXSxcbiAgICAgIDQuMDUgKiBzcGVjLnNjYWxlWzJdXG4gICAgKVxuICAgICAgLnNldERlbnNpdHkoMS40KVxuICAgICAgLnNldEZyaWN0aW9uKDAuMClcbiAgICAgIC5zZXRSZXN0aXR1dGlvbigwLjA1KTtcbiAgICB0aGlzLmNvbGxpZGVyID0gcmFwaWVyV29ybGQuY3JlYXRlQ29sbGlkZXIoY29sRGVzYywgdGhpcy5ib2R5KTtcbiAgICB0aGlzLmxhc3RQb3MuY29weShzcGF3blBvcyk7XG4gICAgdGhpcy5zeW5jVmlzdWFscygwLCBmYWxzZSk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdEYXNoYm9hcmQoc3BlZWRLbWg6IG51bWJlciwgcnBtOiBudW1iZXIsIGdlYXI6IG51bWJlciwgZnVlbDogbnVtYmVyLCBlbmdUZW1wOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmRhc2hDdHg7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMDkxMTFiJztcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgNTEyLCAxNjApO1xuXG4gICAgLy8gU3VidGxlIGJlemVsIGJvcmRlclxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMjUzOTUyJztcbiAgICBjdHgubGluZVdpZHRoID0gNDtcbiAgICBjdHguc3Ryb2tlUmVjdCg0LCA0LCA1MDQsIDE1Mik7XG5cbiAgICBjb25zdCBkcmF3RGlhbCA9IChjeDogbnVtYmVyLCBjeTogbnVtYmVyLCByOiBudW1iZXIsIHZhbE5vcm06IG51bWJlciwgbGFiZWw6IHN0cmluZywgdmFsVGV4dDogc3RyaW5nLCBjb2xvcjogc3RyaW5nKSA9PiB7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGN4LCBjeSwgciwgTWF0aC5QSSAqIDAuNzgsIE1hdGguUEkgKiAyLjIyKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMWUyZjQ0JztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxMDtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY29uc3QgZW5kQW5nID0gTWF0aC5QSSAqIDAuNzggKyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2YWxOb3JtKSkgKiBNYXRoLlBJICogMS40NDtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoY3gsIGN5LCByLCBNYXRoLlBJICogMC43OCwgZW5kQW5nKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGNvbG9yO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEwO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBOZWVkbGVcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oY3gsIGN5KTtcbiAgICAgIGN0eC5saW5lVG8oY3ggKyBNYXRoLmNvcyhlbmRBbmcpICogKHIgLSAxMiksIGN5ICsgTWF0aC5zaW4oZW5kQW5nKSAqIChyIC0gMTIpKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZjg3MTcxJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSA0O1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNmOGZhZmMnO1xuICAgICAgY3R4LmZvbnQgPSAnYm9sZCAyNnB4IHNhbnMtc2VyaWYnO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LmZpbGxUZXh0KHZhbFRleHQsIGN4LCBjeSArIDEyKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzk0YTNiOCc7XG4gICAgICBjdHguZm9udCA9ICdib2xkIDEycHggc2Fucy1zZXJpZic7XG4gICAgICBjdHguZmlsbFRleHQobGFiZWwsIGN4LCBjeSArIDMyKTtcbiAgICB9O1xuXG4gICAgZHJhd0RpYWwoMTA0LCA4NCwgNTgsIHNwZWVkS21oIC8gMTIwLCAnS00vSCcsIFN0cmluZyhNYXRoLnJvdW5kKHNwZWVkS21oKSksICcjMzhiZGY4Jyk7XG4gICAgZHJhd0RpYWwoNDA4LCA4NCwgNTgsIChycG0gLSA2MDApIC8gMjYwMCwgJ1JQTScsIChycG0gLyAxMDAwKS50b0ZpeGVkKDEpLCBycG0gPiAyNjAwID8gJyNlZjQ0NDQnIDogJyMyMmM1NWUnKTtcblxuICAgIC8vIENlbnRlciBHZWFyICYgRnVlbCAvIFRlbXAgYmFyc1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzE2MjQzNic7XG4gICAgY3R4LmZpbGxSZWN0KDE5NCwgMTgsIDEyNCwgNTgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZThhNDI3JztcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguc3Ryb2tlUmVjdCgxOTQsIDE4LCAxMjQsIDU4KTtcblxuICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZkZTY4YSc7XG4gICAgY3R4LmZvbnQgPSAnYm9sZCA0MHB4IHNhbnMtc2VyaWYnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjb25zdCBnVHh0ID0gZ2VhciA9PT0gLTEgPyAnUicgOiBnZWFyID09PSAwID8gJ04nIDogU3RyaW5nKGdlYXIpO1xuICAgIGN0eC5maWxsVGV4dChnVHh0LCAyNTYsIDYxKTtcblxuICAgIC8vIEZ1ZWwgYmFyXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjOTRhM2I4JztcbiAgICBjdHguZm9udCA9ICdib2xkIDEycHggc2Fucy1zZXJpZic7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdsZWZ0JztcbiAgICBjdHguZmlsbFRleHQoJ0ZVRUwnLCAxOTQsIDk4KTtcbiAgICBjdHguZmlsbFN0eWxlID0gJyMxZTJmNDQnO1xuICAgIGN0eC5maWxsUmVjdCgxOTQsIDEwNCwgMTI0LCAxMCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGZ1ZWwgPCAyMCA/ICcjZWY0NDQ0JyA6ICcjMjJjNTVlJztcbiAgICBjdHguZmlsbFJlY3QoMTk0LCAxMDQsIE1hdGgubWF4KDAsIE1hdGgubWluKDEyNCwgKGZ1ZWwgLyAxMDApICogMTI0KSksIDEwKTtcblxuICAgIC8vIEVuZ2luZSBUZW1wIGJhclxuICAgIGN0eC5maWxsU3R5bGUgPSAnIzk0YTNiOCc7XG4gICAgY3R4LmZpbGxUZXh0KGBURU1QICR7TWF0aC5yb3VuZChlbmdUZW1wKX1cdTAwQjBDYCwgMTk0LCAxMzIpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzFlMmY0NCc7XG4gICAgY3R4LmZpbGxSZWN0KDE5NCwgMTM4LCAxMjQsIDEwKTtcbiAgICBjb25zdCB0Tm9ybSA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsIChlbmdUZW1wIC0gNzApIC8gNjApKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZW5nVGVtcCA+IDEwNiA/ICcjZWY0NDQ0JyA6ICcjZjU5ZTBiJztcbiAgICBjdHguZmlsbFJlY3QoMTk0LCAxMzgsIHROb3JtICogMTI0LCAxMCk7XG5cbiAgICAvLyBCbGlua2luZyBpbmRpY2F0b3IgYXJyb3dzXG4gICAgY29uc3QgYmxpbmtPbiA9IE1hdGguZmxvb3IodGhpcy5ibGlua1RpbWVyICogMi42KSAlIDIgPT09IDA7XG4gICAgaWYgKHRoaXMuaW5kaWNhdG9yTGVmdCAmJiBibGlua09uKSB7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyMyMmM1NWUnO1xuICAgICAgY3R4LmZvbnQgPSAnYm9sZCAyNHB4IHNhbnMtc2VyaWYnO1xuICAgICAgY3R4LmZpbGxUZXh0KCdcdTI1QzAnLCAxNjQsIDQ4KTtcbiAgICB9XG4gICAgaWYgKHRoaXMuaW5kaWNhdG9yUmlnaHQgJiYgYmxpbmtPbikge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMjJjNTVlJztcbiAgICAgIGN0eC5mb250ID0gJ2JvbGQgMjRweCBzYW5zLXNlcmlmJztcbiAgICAgIGN0eC5maWxsVGV4dCgnXHUyNUI2JywgMzMwLCA0OCk7XG4gICAgfVxuXG4gICAgdGhpcy5kYXNoVGV4dHVyZS5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gIH1cblxuICBhcHBseUFwcGVhcmFuY2UodXBncmFkZXM6IEJ1c1VwZ3JhZGVTdGF0ZSk6IHZvaWQge1xuICAgIHRoaXMudXBncmFkZXMgPSB1cGdyYWRlcztcbiAgICBmb3IgKGNvbnN0IG0gb2YgdGhpcy5wYWludE1hdGVyaWFscykge1xuICAgICAgbS5jb2xvci5zZXQodXBncmFkZXMucGFpbnRDb2xvciB8fCB0aGlzLnNwZWMuZGVmYXVsdENvbG9yKTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBtIG9mIHRoaXMudHJpbU1hdGVyaWFscykge1xuICAgICAgbS5jb2xvci5zZXQodXBncmFkZXMudHJpbUNvbG9yIHx8IHRoaXMuc3BlYy50cmltQ29sb3IpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY2FuU2hpZnRUbyh0YXJnZXRHZWFyOiBudW1iZXIsIHRyYW5zbWlzc2lvbjogVHJhbnNtaXNzaW9uTW9kZSwgY2x1dGNoSGVsZDogYm9vbGVhbik6IFNoaWZ0UmVzdWx0IHtcbiAgICBpZiAodGFyZ2V0R2VhciA8IC0xIHx8IHRhcmdldEdlYXIgPiA2KSByZXR1cm4gJ2xpbWl0JztcbiAgICBjb25zdCBzcGVlZEttaCA9IE1hdGguYWJzKHRoaXMucHJldkZvcndhcmRTcGVlZCkgKiAzLjY7XG5cbiAgICAvLyBQcmV2ZW50IHVucmVhbGlzdGljIGRpcmVjdGlvbiBqdW1wcyB3aGlsZSBtb3ZpbmdcbiAgICBpZiAodGFyZ2V0R2VhciA9PT0gLTEgJiYgdGhpcy5wcmV2Rm9yd2FyZFNwZWVkID4gMS4yKSByZXR1cm4gJ2JhZFNoaWZ0JztcbiAgICBpZiAodGFyZ2V0R2VhciA+PSAxICYmIHRoaXMucHJldkZvcndhcmRTcGVlZCA8IC0xLjIpIHJldHVybiAnYmFkU2hpZnQnO1xuXG4gICAgaWYgKHRyYW5zbWlzc2lvbiA9PT0gJ21hbnVhbCcpIHtcbiAgICAgIC8vIFJlcXVpcmUgY2x1dGNoIHdoZW4gc2hpZnRpbmcgZ2VhcnMgd2hpbGUgcm9sbGluZyAoZXhjZXB0IGRyb3BwaW5nIGludG8gTmV1dHJhbClcbiAgICAgIGlmICh0YXJnZXRHZWFyICE9PSAwICYmIHNwZWVkS21oID4gNi41ICYmICFjbHV0Y2hIZWxkKSB7XG4gICAgICAgIHJldHVybiAnbmVlZENsdXRjaCc7XG4gICAgICB9XG4gICAgICAvLyBQcmV2ZW50IGV4dHJlbWUgb3Zlci1yZXYgZG93bnNoaWZ0cyAoZS5nLiwgNXRoIC0+IDFzdCBhdCBoaWdod2F5IHNwZWVkKVxuICAgICAgaWYgKHRhcmdldEdlYXIgPj0gMSAmJiB0YXJnZXRHZWFyIDwgdGhpcy5nZWFyKSB7XG4gICAgICAgIGNvbnN0IG5leHRNYXhLbWggPSB0aGlzLnNwZWMubWF4U3BlZWRLbWggKiAoR0VBUl9NQVhfRlJBQ1t0YXJnZXRHZWFyXSA/PyAxKSAqIDEuMTg7XG4gICAgICAgIGlmIChzcGVlZEttaCA+IG5leHRNYXhLbWgpIHJldHVybiAnYmFkU2hpZnQnO1xuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gJ29rJztcbiAgfVxuXG4gIHNoaWZ0VXAodHJhbnNtaXNzaW9uOiBUcmFuc21pc3Npb25Nb2RlID0gJ21hbnVhbCcsIGNsdXRjaEhlbGQgPSB0cnVlKTogU2hpZnRSZXN1bHQge1xuICAgIGNvbnN0IHJlcyA9IHRoaXMuY2FuU2hpZnRUbyh0aGlzLmdlYXIgKyAxLCB0cmFuc21pc3Npb24sIGNsdXRjaEhlbGQpO1xuICAgIGlmIChyZXMgPT09ICdvaycpIHRoaXMuZ2VhcisrO1xuICAgIHJldHVybiByZXM7XG4gIH1cblxuICBzaGlmdERvd24odHJhbnNtaXNzaW9uOiBUcmFuc21pc3Npb25Nb2RlID0gJ21hbnVhbCcsIGNsdXRjaEhlbGQgPSB0cnVlKTogU2hpZnRSZXN1bHQge1xuICAgIGNvbnN0IHJlcyA9IHRoaXMuY2FuU2hpZnRUbyh0aGlzLmdlYXIgLSAxLCB0cmFuc21pc3Npb24sIGNsdXRjaEhlbGQpO1xuICAgIGlmIChyZXMgPT09ICdvaycpIHRoaXMuZ2Vhci0tO1xuICAgIHJldHVybiByZXM7XG4gIH1cblxuICBhcHBseVRyYWZmaWNJbXBhY3QocHVzaERpcjogVEhSRUUuVmVjdG9yMywgaW1wYWN0U3BlZWRLbWg6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGx2ID0gdGhpcy5ib2R5LmxpbnZlbCgpO1xuICAgIGNvbnN0IHB1c2hTdHJlbmd0aCA9IE1hdGgubWluKDgsIE1hdGgubWF4KDIuNSwgaW1wYWN0U3BlZWRLbWggKiAwLjE0KSk7XG4gICAgdGhpcy5ib2R5LnNldExpbnZlbChcbiAgICAgIHtcbiAgICAgICAgeDogbHYueCAqIDAuMzUgKyBwdXNoRGlyLnggKiBwdXNoU3RyZW5ndGgsXG4gICAgICAgIHk6IGx2LnksXG4gICAgICAgIHo6IGx2LnogKiAwLjM1ICsgcHVzaERpci56ICogcHVzaFN0cmVuZ3RoLFxuICAgICAgfSxcbiAgICAgIHRydWVcbiAgICApO1xuICAgIGNvbnN0IGRtZyA9IE1hdGgubWluKDIyLCBNYXRoLm1heCg0LCBpbXBhY3RTcGVlZEttaCAqIDAuMjUpKTtcbiAgICB0aGlzLmRhbWFnZSA9IE1hdGgubWluKDEwMCwgdGhpcy5kYW1hZ2UgKyBkbWcpO1xuICAgIHRoaXMuc2F0aXNmYWN0aW9uID0gTWF0aC5tYXgoMCwgdGhpcy5zYXRpc2ZhY3Rpb24gLSBkbWcgKiAwLjg1KTtcbiAgfVxuXG4gIHJlc2V0VG9Sb3V0ZSh3b3JsZDogTmVwYWxXb3JsZCwgdGFyZ2V0Uz86IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHBvcyA9IHRoaXMuZ2V0UG9zaXRpb24oKTtcbiAgICBjb25zdCBzbXAgPVxuICAgICAgdGFyZ2V0UyAhPT0gdW5kZWZpbmVkXG4gICAgICAgID8gd29ybGQuc2FtcGxlc1tcbiAgICAgICAgICAgIE1hdGgubWluKFxuICAgICAgICAgICAgICB3b3JsZC5zYW1wbGVzLmxlbmd0aCAtIDEsXG4gICAgICAgICAgICAgIE1hdGgubWF4KDAsIE1hdGguZmxvb3IoKHRhcmdldFMgLyB3b3JsZC50b3RhbExlbmd0aCkgKiAod29ybGQuc2FtcGxlcy5sZW5ndGggLSAxKSkpXG4gICAgICAgICAgICApXG4gICAgICAgICAgXVxuICAgICAgICA6IHdvcmxkLnNhbXBsZVJvdXRlKHBvcyk7XG4gICAgY29uc3QgeWF3ID0gTWF0aC5hdGFuMihzbXAudGFuZ2VudC54LCBzbXAudGFuZ2VudC56KTtcbiAgICBjb25zdCBxID0gbmV3IFRIUkVFLlF1YXRlcm5pb24oKS5zZXRGcm9tQXhpc0FuZ2xlKG5ldyBUSFJFRS5WZWN0b3IzKDAsIDEsIDApLCB5YXcpO1xuICAgIHRoaXMuYm9keS5zZXRUcmFuc2xhdGlvbih7IHg6IHNtcC5wb2ludC54LCB5OiBzbXAucG9pbnQueSArIDEuNDUsIHo6IHNtcC5wb2ludC56IH0sIHRydWUpO1xuICAgIHRoaXMuYm9keS5zZXRSb3RhdGlvbih7IHg6IHEueCwgeTogcS55LCB6OiBxLnosIHc6IHEudyB9LCB0cnVlKTtcbiAgICB0aGlzLmJvZHkuc2V0TGludmVsKHsgeDogMCwgeTogMCwgejogMCB9LCB0cnVlKTtcbiAgICB0aGlzLmJvZHkuc2V0QW5ndmVsKHsgeDogMCwgeTogMCwgejogMCB9LCB0cnVlKTtcbiAgICB0aGlzLnN5bmNWaXN1YWxzKDAsIGZhbHNlLCAxIC8gNjApO1xuICB9XG5cbiAgZ2V0UG9zaXRpb24oKTogVEhSRUUuVmVjdG9yMyB7XG4gICAgY29uc3QgdCA9IHRoaXMuYm9keS50cmFuc2xhdGlvbigpO1xuICAgIHJldHVybiBuZXcgVEhSRUUuVmVjdG9yMyh0LngsIHQueSwgdC56KTtcbiAgfVxuXG4gIGdldFF1YXRlcm5pb24oKTogVEhSRUUuUXVhdGVybmlvbiB7XG4gICAgY29uc3QgciA9IHRoaXMuYm9keS5yb3RhdGlvbigpO1xuICAgIHJldHVybiBuZXcgVEhSRUUuUXVhdGVybmlvbihyLngsIHIueSwgci56LCByLncpO1xuICB9XG5cbiAgc3RlcChcbiAgICBkdDogbnVtYmVyLFxuICAgIGlucHV0OiBCdXNJbnB1dFN0YXRlLFxuICAgIHdvcmxkOiBOZXBhbFdvcmxkLFxuICAgIHRyYW5zbWlzc2lvbjogVHJhbnNtaXNzaW9uTW9kZSxcbiAgICB3ZWF0aGVyOiBXZWF0aGVyVHlwZSxcbiAgICB0aW1lT2ZEYXk6IG51bWJlcixcbiAgICBzdGVlcmluZ1NlbnNpdGl2aXR5OiBudW1iZXIsXG4gICAgY2FsbGJhY2tzOiB7XG4gICAgICBvbkdlYXJTaGlmdDogKCkgPT4gdm9pZDtcbiAgICAgIG9uQnJha2VIaXNzOiAoKSA9PiB2b2lkO1xuICAgICAgb25DcmFzaDogKGludGVuc2l0eTogbnVtYmVyKSA9PiB2b2lkO1xuICAgICAgb25EYW5nZXJDb21wbGFpbnQ6ICgpID0+IHZvaWQ7XG4gICAgfVxuICApOiBCdXNUZWxlbWV0cnkge1xuICAgIGNvbnN0IHBvcyA9IHRoaXMuZ2V0UG9zaXRpb24oKTtcbiAgICBjb25zdCBxdWF0ID0gdGhpcy5nZXRRdWF0ZXJuaW9uKCk7XG4gICAgY29uc3QgZm9yd2FyZCA9IG5ldyBUSFJFRS5WZWN0b3IzKDAsIDAsIDEpLmFwcGx5UXVhdGVybmlvbihxdWF0KS5ub3JtYWxpemUoKTtcbiAgICBjb25zdCByaWdodCA9IG5ldyBUSFJFRS5WZWN0b3IzKDEsIDAsIDApLmFwcGx5UXVhdGVybmlvbihxdWF0KS5ub3JtYWxpemUoKTtcbiAgICBjb25zdCB1cCA9IG5ldyBUSFJFRS5WZWN0b3IzKDAsIDEsIDApLmFwcGx5UXVhdGVybmlvbihxdWF0KS5ub3JtYWxpemUoKTtcblxuICAgIGNvbnN0IGx2ID0gdGhpcy5ib2R5LmxpbnZlbCgpO1xuICAgIGNvbnN0IHZlbCA9IG5ldyBUSFJFRS5WZWN0b3IzKGx2LngsIGx2LnksIGx2LnopO1xuICAgIGNvbnN0IGZvcndhcmRTcGVlZCA9IHZlbC5kb3QoZm9yd2FyZCk7XG4gICAgY29uc3QgbGF0ZXJhbFNwZWVkID0gdmVsLmRvdChyaWdodCk7XG4gICAgY29uc3Qgc3BlZWRLbWggPSBNYXRoLmFicyhmb3J3YXJkU3BlZWQpICogMy42O1xuXG4gICAgY29uc3Qgcm91dGVTYW1wbGUgPSB3b3JsZC5zYW1wbGVSb3V0ZShwb3MpO1xuICAgIHRoaXMubGFzdFJvdXRlUyA9IHJvdXRlU2FtcGxlLnM7XG4gICAgdGhpcy5sYXN0TGF0ZXJhbE9mZnNldCA9IHJvdXRlU2FtcGxlLmxhdGVyYWxPZmZzZXQ7XG4gICAgY29uc3Qgcm9sbGVkT3ZlciA9IHVwLnkgPCAwLjUyO1xuXG4gICAgLy8gU3VyZmFjZSArIFdlYXRoZXIgdHJhY3Rpb24gcGh5c2ljc1xuICAgIGxldCBzdXJmYWNlR3JpcCA9IDEuMDtcbiAgICBpZiAocm91dGVTYW1wbGUuc3VyZmFjZSA9PT0gJ2dyYXZlbCcpIHN1cmZhY2VHcmlwID0gMC43MjtcbiAgICBlbHNlIGlmIChyb3V0ZVNhbXBsZS5zdXJmYWNlID09PSAnYnJva2VuJykgc3VyZmFjZUdyaXAgPSAwLjY4O1xuICAgIGVsc2UgaWYgKHJvdXRlU2FtcGxlLnN1cmZhY2UgPT09ICdtdWQnKSBzdXJmYWNlR3JpcCA9IDAuNDY7XG4gICAgZWxzZSBpZiAocm91dGVTYW1wbGUuc3VyZmFjZSA9PT0gJ3Nub3cnKSBzdXJmYWNlR3JpcCA9IDAuNDI7XG4gICAgZWxzZSBpZiAocm91dGVTYW1wbGUuc3VyZmFjZSA9PT0gJ3dhdGVyJykgc3VyZmFjZUdyaXAgPSAwLjU0O1xuICAgIGVsc2UgaWYgKHJvdXRlU2FtcGxlLnN1cmZhY2UgPT09ICdicmlkZ2UnKSBzdXJmYWNlR3JpcCA9IDAuOTQ7XG5cbiAgICBpZiAod2VhdGhlciA9PT0gJ2hlYXZ5X3JhaW4nKSBzdXJmYWNlR3JpcCAqPSAwLjc0O1xuICAgIGVsc2UgaWYgKHdlYXRoZXIgPT09ICdsaWdodF9yYWluJykgc3VyZmFjZUdyaXAgKj0gMC44NTtcbiAgICBlbHNlIGlmICh3ZWF0aGVyID09PSAnc25vdycpIHN1cmZhY2VHcmlwICo9IDAuNjg7XG5cbiAgICBjb25zdCBzdXNwQm9udXMgPSAxICsgKHRoaXMudXBncmFkZXMuc3VzcGVuc2lvbkxldmVsIC0gMSkgKiAwLjE7XG4gICAgY29uc3QgdG90YWxHcmlwID0gTWF0aC5taW4oMS4yOCwgc3VyZmFjZUdyaXAgKiB0aGlzLnNwZWMub2Zmcm9hZEdyaXAgKiBzdXNwQm9udXMpO1xuXG4gICAgLy8gQnJha2UgYWlyIGhpc3Mgc291bmQgb24gaGFyZCBicmFraW5nIHJlbGVhc2VcbiAgICBpZiAodGhpcy5wcmV2QnJha2VIZWxkICYmIGlucHV0LmJyYWtlIDwgMC4xICYmIHNwZWVkS21oID4gMTIpIHtcbiAgICAgIGNhbGxiYWNrcy5vbkJyYWtlSGlzcygpO1xuICAgIH1cbiAgICB0aGlzLnByZXZCcmFrZUhlbGQgPSBpbnB1dC5icmFrZSA+IDAuNDU7XG5cbiAgICAvLyBBdXRvbWF0aWMgNi1TcGVlZCBUcmFuc21pc3Npb24gd2l0aCBncmFkZS1hd2FyZSBoaWxsIGhvbGRpbmdcbiAgICBpZiAodHJhbnNtaXNzaW9uID09PSAnYXV0bycpIHtcbiAgICAgIGlmIChpbnB1dC5icmFrZSA+IDAuMzUgJiYgZm9yd2FyZFNwZWVkIDwgMC4zNSAmJiBpbnB1dC50aHJvdHRsZSA8IDAuMSkge1xuICAgICAgICBpZiAodGhpcy5nZWFyICE9PSAtMSkge1xuICAgICAgICAgIHRoaXMuZ2VhciA9IC0xO1xuICAgICAgICAgIGNhbGxiYWNrcy5vbkdlYXJTaGlmdCgpO1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGlucHV0LnRocm90dGxlID4gMC4xMiAmJiB0aGlzLmdlYXIgPD0gMCkge1xuICAgICAgICB0aGlzLmdlYXIgPSAxO1xuICAgICAgICBjYWxsYmFja3Mub25HZWFyU2hpZnQoKTtcbiAgICAgIH0gZWxzZSBpZiAodGhpcy5nZWFyID49IDEpIHtcbiAgICAgICAgY29uc3QgZ2VhclRvcEttaCA9IHRoaXMuc3BlYy5tYXhTcGVlZEttaCAqIChHRUFSX01BWF9GUkFDW3RoaXMuZ2Vhcl0gPz8gMSk7XG4gICAgICAgIGNvbnN0IHVwc2hpZnRScG0gPSByb3V0ZVNhbXBsZS5ncmFkZURlZyA+IDQuNSA/IDI3NTAgOiAyNDIwO1xuICAgICAgICBjb25zdCBkb3duc2hpZnRScG0gPSByb3V0ZVNhbXBsZS5ncmFkZURlZyA+IDQuMCA/IDE0ODAgOiAxMTgwO1xuICAgICAgICBpZiAoKHRoaXMucnBtID4gdXBzaGlmdFJwbSB8fCBzcGVlZEttaCA+IGdlYXJUb3BLbWggKiAwLjkyKSAmJiB0aGlzLmdlYXIgPCA2ICYmIHJvdXRlU2FtcGxlLmdyYWRlRGVnIDwgNy41KSB7XG4gICAgICAgICAgdGhpcy5nZWFyKys7XG4gICAgICAgICAgY2FsbGJhY2tzLm9uR2VhclNoaWZ0KCk7XG4gICAgICAgIH0gZWxzZSBpZiAoKHRoaXMucnBtIDwgZG93bnNoaWZ0UnBtIHx8IChyb3V0ZVNhbXBsZS5ncmFkZURlZyA+IDUuNSAmJiBzcGVlZEttaCA8IGdlYXJUb3BLbWggKiAwLjQ4KSkgJiYgdGhpcy5nZWFyID4gMSkge1xuICAgICAgICAgIHRoaXMuZ2Vhci0tO1xuICAgICAgICAgIGNhbGxiYWNrcy5vbkdlYXJTaGlmdCgpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gUlBNICYgRW5naW5lIFRvcnF1ZSBDdXJ2ZSAoY2x1dGNoIGRpc2Nvbm5lY3RzIGVuZ2luZSBmcm9tIGRyaXZldHJhaW4gaW4gbWFudWFsIG1vZGUhKVxuICAgIGNvbnN0IGdlYXJSYXRpbyA9IEdFQVJfUkFUSU9TW3RoaXMuZ2Vhcl0gPz8gMDtcbiAgICBjb25zdCBjbHV0Y2hFbmdhZ2UgPSB0cmFuc21pc3Npb24gPT09ICdtYW51YWwnID8gTWF0aC5tYXgoMCwgMSAtIGlucHV0LmNsdXRjaCkgOiAxO1xuICAgIGNvbnN0IGdlYXJUb3BNcyA9ICgodGhpcy5zcGVjLm1heFNwZWVkS21oIC8gMy42KSAqIChHRUFSX01BWF9GUkFDW3RoaXMuZ2Vhcl0gPz8gMSkpICogKDEgKyAodGhpcy51cGdyYWRlcy5lbmdpbmVMZXZlbCAtIDEpICogMC4wNik7XG4gICAgY29uc3Qgc3BlZWRSYXRpb0luR2VhciA9IGdlYXJUb3BNcyA+IDAuNSA/IE1hdGguYWJzKGZvcndhcmRTcGVlZCkgLyBnZWFyVG9wTXMgOiAwO1xuICAgIGNvbnN0IGxvYWRScG1Cb29zdCA9IE1hdGgubWF4KDAsIHJvdXRlU2FtcGxlLmdyYWRlRGVnKSAqIGlucHV0LnRocm90dGxlICogNDI7XG4gICAgY29uc3QgY291cGxlZFJwbSA9IDc4MCArIHNwZWVkUmF0aW9JbkdlYXIgKiAyMjgwICsgaW5wdXQudGhyb3R0bGUgKiAyNjAgKyBsb2FkUnBtQm9vc3Q7XG4gICAgY29uc3QgZnJlZVJldlJwbSA9IDc1MCArIGlucHV0LnRocm90dGxlICogMjM1MDtcbiAgICBjb25zdCB0YXJnZXRScG0gPVxuICAgICAgdGhpcy5nZWFyID09PSAwXG4gICAgICAgID8gZnJlZVJldlJwbVxuICAgICAgICA6IFRIUkVFLk1hdGhVdGlscy5jbGFtcChUSFJFRS5NYXRoVXRpbHMubGVycChmcmVlUmV2UnBtLCBjb3VwbGVkUnBtLCBjbHV0Y2hFbmdhZ2UpLCA3MjAsIDMyNTApO1xuICAgIHRoaXMucnBtICs9ICh0YXJnZXRScG0gLSB0aGlzLnJwbSkgKiBNYXRoLm1pbigxLCBkdCAqIDguNSk7XG5cbiAgICAvLyBDb2NrcGl0IGVuZ2luZSB2aWJyYXRpb25cbiAgICB0aGlzLmVuZ2luZVZpYlRpbWUgKz0gZHQgKiAoMTggKyAodGhpcy5ycG0gLyAzMjAwKSAqIDM0KTtcbiAgICB0aGlzLmVuZ2luZVZpYnJhdGlvblkgPVxuICAgICAgKHRoaXMuc3BlYy5pc0VsZWN0cmljID8gMC4wMDA4IDogMC4wMDMyICsgaW5wdXQudGhyb3R0bGUgKiAwLjAwMjgpICogTWF0aC5zaW4odGhpcy5lbmdpbmVWaWJUaW1lKTtcblxuICAgIC8vIEVuZ2luZSAmIEJyYWtlIHRoZXJtYWwgc2ltdWxhdGlvbiAodXBoaWxsIGNsaW1iaW5nIGhlYXRzIGVuZ2luZTsgcHJvbG9uZ2VkIGRvd25oaWxsIGJyYWtpbmcgaGVhdHMgYnJha2VzKVxuICAgIGNvbnN0IGVuZ2luZUxvYWQgPSBpbnB1dC50aHJvdHRsZSAqICgxICsgTWF0aC5tYXgoMCwgcm91dGVTYW1wbGUuZ3JhZGVEZWcpICogMC4xNik7XG4gICAgY29uc3QgZW5naW5lSGVhdFJhdGUgPSBlbmdpbmVMb2FkID4gMC41OCAmJiB0aGlzLnJwbSA+IDIxNTAgPyA2LjQgKiBlbmdpbmVMb2FkIDogLTUuNDtcbiAgICB0aGlzLmVuZ2luZVRlbXAgPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAodGhpcy5lbmdpbmVUZW1wICsgZW5naW5lSGVhdFJhdGUgKiBkdCwgNzUsIDEzMCk7XG5cbiAgICBjb25zdCBtYXNzQnJha2VGYWN0b3IgPSB0aGlzLnNwZWMubWFzc0tnIC8gOTIwMDtcbiAgICBjb25zdCBicmFrZUxvYWQgPSBpbnB1dC5icmFrZSAqIChzcGVlZEttaCAvIDM0KSAqIG1hc3NCcmFrZUZhY3RvciAqICgxICsgTWF0aC5tYXgoMCwgLXJvdXRlU2FtcGxlLmdyYWRlRGVnKSAqIDAuMjIpO1xuICAgIGNvbnN0IGJyYWtlSGVhdFJhdGUgPSBicmFrZUxvYWQgPiAwLjIyID8gMTIuNiAqIGJyYWtlTG9hZCA6IC02Ljg7XG4gICAgdGhpcy5icmFrZVRlbXAgPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAodGhpcy5icmFrZVRlbXAgKyBicmFrZUhlYXRSYXRlICogZHQsIDQwLCAxNDApO1xuXG4gICAgY29uc3QgZW5naW5lRWZmID0gdGhpcy5lbmdpbmVUZW1wID4gMTEwID8gMC41NCA6IDEuMDtcbiAgICBjb25zdCBicmFrZUVmZiA9IHRoaXMuYnJha2VUZW1wID4gMTA4ID8gMC40NCA6IDEuMDtcblxuICAgIGlmICh0aGlzLmZ1ZWwgPiAwICYmIChpbnB1dC50aHJvdHRsZSA+IDAuMDUgfHwgc3BlZWRLbWggPiAxKSkge1xuICAgICAgY29uc3QgYnVybiA9ICgwLjA0MiArIGlucHV0LnRocm90dGxlICogMC4xNSArIE1hdGgubWF4KDAsIHJvdXRlU2FtcGxlLmdyYWRlRGVnKSAqIDAuMDE0KSAqIGR0O1xuICAgICAgdGhpcy5mdWVsID0gTWF0aC5tYXgoMCwgdGhpcy5mdWVsIC0gYnVybik7XG4gICAgfVxuXG4gICAgY29uc3QgZGlzdEZyb21Sb2FkWSA9IE1hdGguYWJzKHBvcy55IC0gKHJvdXRlU2FtcGxlLnBvaW50LnkgKyAxLjI1KSk7XG4gICAgY29uc3QgZ3JvdW5kZWQgPSAhcm9sbGVkT3ZlciAmJiBkaXN0RnJvbVJvYWRZIDwgMi4yNTtcblxuICAgIGNvbnN0IHNlbnMgPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAoc3RlZXJpbmdTZW5zaXRpdml0eSwgMC41LCAyLjApO1xuICAgIHRoaXMuc21vb3RoU3RlZXIgKz0gKGlucHV0LnN0ZWVyIC0gdGhpcy5zbW9vdGhTdGVlcikgKiBNYXRoLm1pbigxLCBkdCAqICg1LjUgKyBzZW5zICogNC41KSk7XG5cbiAgICBpZiAoZ3JvdW5kZWQpIHtcbiAgICAgIGNvbnN0IGVuZ2luZVVwZ3JhZGVNdWx0ID0gMSArICh0aGlzLnVwZ3JhZGVzLmVuZ2luZUxldmVsIC0gMSkgKiAwLjE2O1xuICAgICAgY29uc3QgY2FuRHJpdmUgPSB0aGlzLmZ1ZWwgPiAwLjAxICYmICF0aGlzLmhhbmRicmFrZSAmJiAhdGhpcy5kb29yT3BlbiAmJiB0aGlzLmRhbWFnZSA8IDk5O1xuICAgICAgY29uc3QgbWF4U3BlZWRNcyA9ICh0aGlzLnNwZWMubWF4U3BlZWRLbWggLyAzLjYpICogKDEgKyAodGhpcy51cGdyYWRlcy5lbmdpbmVMZXZlbCAtIDEpICogMC4wNik7XG5cbiAgICAgIC8vIEdyYXZpdHkgYWxvbmcgdGhlIHJvYWQgZ3JhZGUgKGdcdTAwQjdzaW5cdTAzQjgpLiBQb3NpdGl2ZSBncmFkZURlZyA9IHVwaGlsbCAocHVsbHMgYmFja3dhcmQpLlxuICAgICAgY29uc3Qgc2xvcGVHcmF2aXR5QWNjZWwgPSBncmFkZUFjY2VsKHJvdXRlU2FtcGxlLmdyYWRlRGVnKTtcblxuICAgICAgLy8gU3RlZXAgaGlsbCB0b3JxdWUgbG9zcyBpbiBoaWdoIGdlYXJzIChmb3JjZXMgcmVhbGlzdGljIGRvd25zaGlmdGluZyB0byAxc3QvMm5kLzNyZCBvbiBjbGltYnMhKVxuICAgICAgY29uc3QgdXBoaWxsSGlnaEdlYXJQZW5hbHR5ID1cbiAgICAgICAgcm91dGVTYW1wbGUuZ3JhZGVEZWcgPiAzLjIgJiYgdGhpcy5nZWFyID49IDNcbiAgICAgICAgICA/IE1hdGgubWF4KDAuMzIsIDEgLSAocm91dGVTYW1wbGUuZ3JhZGVEZWcgLSAzLjIpICogMC4wNzIgKiAodGhpcy5nZWFyIC0gMikpXG4gICAgICAgICAgOiAxLjA7XG5cbiAgICAgIC8vIExvYWQ6IHBhc3NlbmdlcnMgYW5kIHJvb2YgbHVnZ2FnZSBhZGQgbWFzcyB0aGUgZW5naW5lIGhhcyB0byBwdXNoIHVwIGhpbGxzIGFuZCBzdG9wLlxuICAgICAgY29uc3QgbG9hZGVkTWFzcyA9IGxvYWRlZE1hc3NLZyh0aGlzLnNwZWMubWFzc0tnLCB0aGlzLnBhc3NlbmdlcnMpO1xuICAgICAgLy8gRGllc2VsIHRvcnF1ZSBjdXJ2ZSAoZmxhdCBmb3IgZWxlY3RyaWMpLiBQZWFrcyBtaWQtcmFuZ2UsIGZhbGxzIG9mZiBuZWFyIHRoZSByZXYgbGltaXQuXG4gICAgICBjb25zdCB0b3JxdWVGYWN0b3IgPSB0aGlzLnNwZWMuaXNFbGVjdHJpYyA/IDEuMTYgOiBkaWVzZWxUb3JxdWVGYWN0b3IodGhpcy5ycG0pO1xuXG4gICAgICBsZXQgZHJpdmVBY2NlbCA9IDA7XG4gICAgICBpZiAoY2FuRHJpdmUgJiYgaW5wdXQudGhyb3R0bGUgPiAwLjAyICYmIGdlYXJSYXRpbyAhPT0gMCkge1xuICAgICAgICBjb25zdCBnZWFyU3BlZWRDYXAgPSBNYXRoLm1pbihtYXhTcGVlZE1zLCBnZWFyVG9wTXMgPiAxID8gZ2VhclRvcE1zICogMS4wNSA6IG1heFNwZWVkTXMpO1xuICAgICAgICBjb25zdCBkaXJTaWduID0gTWF0aC5zaWduKGdlYXJSYXRpbyk7XG4gICAgICAgIC8vIFNtb290aCBnb3Zlcm5vciB0YXBlciBuZWFyIGdlYXIgcmV2IGxpbWl0XG4gICAgICAgIGNvbnN0IHJldlRhcGVyID1cbiAgICAgICAgICBNYXRoLnNpZ24oZm9yd2FyZFNwZWVkKSA9PT0gZGlyU2lnbiAmJiBNYXRoLmFicyhmb3J3YXJkU3BlZWQpID4gZ2VhclNwZWVkQ2FwICogMC44OFxuICAgICAgICAgICAgPyBUSFJFRS5NYXRoVXRpbHMuY2xhbXAoKGdlYXJTcGVlZENhcCAtIE1hdGguYWJzKGZvcndhcmRTcGVlZCkpIC8gKGdlYXJTcGVlZENhcCAqIDAuMTQpLCAwLCAxKVxuICAgICAgICAgICAgOiAxLjA7XG4gICAgICAgIGNvbnN0IHJhd0ZvcmNlID0gZHJpdmVBY2NlbE1hZ25pdHVkZSh7XG4gICAgICAgICAgbWF4VG9ycXVlOiB0aGlzLnNwZWMubWF4VG9ycXVlLFxuICAgICAgICAgIGVuZ2luZVVwZ3JhZGVNdWx0LFxuICAgICAgICAgIHRvcnF1ZUZhY3RvcixcbiAgICAgICAgICBlbmdpbmVFZmYsXG4gICAgICAgICAgdXBoaWxsUGVuYWx0eTogdXBoaWxsSGlnaEdlYXJQZW5hbHR5LFxuICAgICAgICAgIGNsdXRjaEVuZ2FnZSxcbiAgICAgICAgICBnZWFyUmF0aW8sXG4gICAgICAgICAgbG9hZGVkTWFzcyxcbiAgICAgICAgfSk7XG4gICAgICAgIGRyaXZlQWNjZWwgPSBkaXJTaWduICogaW5wdXQudGhyb3R0bGUgKiByYXdGb3JjZSAqIHJldlRhcGVyICogTWF0aC5taW4oMS4wOCwgdG90YWxHcmlwICogMS4wOCk7XG4gICAgICB9XG5cbiAgICAgIC8vIFJldmVyc2UgbW92ZW1lbnQgaW4gYXV0byBtb2RlIHdoZW4gaG9sZGluZyBicmFrZSB3aGlsZSBzdG9wcGVkXG4gICAgICBpZiAoY2FuRHJpdmUgJiYgdHJhbnNtaXNzaW9uID09PSAnYXV0bycgJiYgdGhpcy5nZWFyID09PSAtMSAmJiBpbnB1dC5icmFrZSA+IDAuMTUgJiYgZm9yd2FyZFNwZWVkIDw9IDAuMjUpIHtcbiAgICAgICAgaWYgKE1hdGguYWJzKGZvcndhcmRTcGVlZCkgPCA2LjgpIHtcbiAgICAgICAgICBkcml2ZUFjY2VsID0gLWlucHV0LmJyYWtlICogNi4yICogdG90YWxHcmlwO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIFNlcnZpY2UgYnJha2VzOiBwcm9ncmVzc2l2ZSBwZWRhbCwgZ3JpcC1saW1pdGVkLCB3ZWFrZXIgd2hlbiB0aGUgYnVzIGlzIGxvYWRlZCBvciB0aGUgZHJ1bXMgYXJlIGhvdFxuICAgICAgbGV0IGJyYWtlRGVjZWwgPSAwO1xuICAgICAgaWYgKGlucHV0LmJyYWtlID4gMC4wMiAmJiAhKHRyYW5zbWlzc2lvbiA9PT0gJ2F1dG8nICYmIHRoaXMuZ2VhciA9PT0gLTEgJiYgZm9yd2FyZFNwZWVkIDw9IDAuMTUpKSB7XG4gICAgICAgIGlmIChNYXRoLmFicyhmb3J3YXJkU3BlZWQpID4gMC4wOCkge1xuICAgICAgICAgIGNvbnN0IG1hc3NSYXRpbyA9IHRoaXMuc3BlYy5tYXNzS2cgLyBsb2FkZWRNYXNzO1xuICAgICAgICAgIGJyYWtlRGVjZWwgPSAtTWF0aC5zaWduKGZvcndhcmRTcGVlZCkgKiBzZXJ2aWNlQnJha2VEZWNlbChpbnB1dC5icmFrZSwgdG90YWxHcmlwLCBicmFrZUVmZiwgbWFzc1JhdGlvKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAvLyBCcmFrZSBoZWxkIGF0IHdhbGtpbmcgcGFjZTogYnJpbmcgdGhlIGJ1cyB0byBhIGRlYWQgc3RvcCBpbnN0ZWFkIG9mIGNyZWVwaW5nXG4gICAgICAgICAgYnJha2VEZWNlbCA9IC1mb3J3YXJkU3BlZWQgKiA2ICogaW5wdXQuYnJha2U7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLmhhbmRicmFrZSB8fCB0aGlzLmRvb3JPcGVuKSB7XG4gICAgICAgIGJyYWtlRGVjZWwgPSAtTWF0aC5zaWduKGZvcndhcmRTcGVlZCkgKiBNYXRoLm1pbihNYXRoLmFicyhmb3J3YXJkU3BlZWQpICogOSwgMTkuMCk7XG4gICAgICB9XG5cbiAgICAgIC8vIEVuZ2luZSBicmFraW5nIG9uIGRlc2NlbnRzOiBzdHJvbmdlc3QgaW4gMXN0LCBmYWRpbmcgdGhyb3VnaCB0aGUgdG9wIGdlYXJzLCBzY2FsZWQgYnkgcnBtXG4gICAgICBpZiAoaW5wdXQudGhyb3R0bGUgPCAwLjA1ICYmIGNsdXRjaEVuZ2FnZSA+IDAuNSAmJiB0aGlzLmdlYXIgPj0gMSAmJiBmb3J3YXJkU3BlZWQgPiAzLjApIHtcbiAgICAgICAgYnJha2VEZWNlbCAtPSBlbmdpbmVCcmFrZURlY2VsKHRoaXMuZ2VhciwgdGhpcy5ycG0sIHRoaXMuc3BlYy5pc0VsZWN0cmljKTtcbiAgICAgIH1cblxuICAgICAgLy8gUmVhbGlzdGljIGFlcm9keW5hbWljIGRyYWcgKHZeMikgKyBzdXJmYWNlIHJvbGxpbmcgcmVzaXN0YW5jZVxuICAgICAgY29uc3Qgcm9sbENvZWZmID1cbiAgICAgICAgcm91dGVTYW1wbGUuc3VyZmFjZSA9PT0gJ211ZCdcbiAgICAgICAgICA/IDAuNDhcbiAgICAgICAgICA6IHJvdXRlU2FtcGxlLnN1cmZhY2UgPT09ICd3YXRlcidcbiAgICAgICAgICAgID8gMC42MlxuICAgICAgICAgICAgOiByb3V0ZVNhbXBsZS5zdXJmYWNlID09PSAnc25vdydcbiAgICAgICAgICAgICAgPyAwLjI4XG4gICAgICAgICAgICAgIDogcm91dGVTYW1wbGUuc3VyZmFjZSA9PT0gJ2dyYXZlbCcgfHwgcm91dGVTYW1wbGUuc3VyZmFjZSA9PT0gJ2Jyb2tlbidcbiAgICAgICAgICAgICAgICA/IDAuMThcbiAgICAgICAgICAgICAgICA6IDAuMDc1O1xuICAgICAgY29uc3QgYWVyb0RyYWcgPSBhZXJvRHJhZ0FjY2VsKGZvcndhcmRTcGVlZCk7XG4gICAgICBjb25zdCByb2xsaW5nRHJhZyA9IC1NYXRoLnNpZ24oZm9yd2FyZFNwZWVkKSAqIE1hdGgubWluKE1hdGguYWJzKGZvcndhcmRTcGVlZCkgKiAxLjUsIDEuMCkgKiByb2xsQ29lZmY7XG5cbiAgICAgIGNvbnN0IHRvdGFsTG9uZ0FjY2VsID0gZHJpdmVBY2NlbCArIGJyYWtlRGVjZWwgKyBzbG9wZUdyYXZpdHlBY2NlbCArIGFlcm9EcmFnICsgcm9sbGluZ0RyYWc7XG4gICAgICBjb25zdCBuZXh0Rm9yd2FyZCA9IGZvcndhcmRTcGVlZCArIHRvdGFsTG9uZ0FjY2VsICogZHQ7XG4gICAgICBjb25zdCBsYXRlcmFsRGFtcCA9IE1hdGguZXhwKC10b3RhbEdyaXAgKiA3LjggKiBkdCk7XG4gICAgICBjb25zdCBuZXh0TGF0ZXJhbCA9IGxhdGVyYWxTcGVlZCAqIGxhdGVyYWxEYW1wO1xuXG4gICAgICBjb25zdCBuZXdWZWwgPSBuZXcgVEhSRUUuVmVjdG9yMygpLmFkZFNjYWxlZFZlY3Rvcihmb3J3YXJkLCBuZXh0Rm9yd2FyZCkuYWRkU2NhbGVkVmVjdG9yKHJpZ2h0LCBuZXh0TGF0ZXJhbCk7XG4gICAgICBuZXdWZWwueSA9IGx2Lnk7XG5cbiAgICAgIC8vIFN1c3BlbnNpb24gam9sdCBvbiBwb3Rob2xlcyAmIGJyb2tlbiBtb3VudGFpbiByb2Fkc1xuICAgICAgaWYgKChyb3V0ZVNhbXBsZS5pblBvdGhvbGUgfHwgcm91dGVTYW1wbGUuc3VyZmFjZSA9PT0gJ2Jyb2tlbicpICYmIHNwZWVkS21oID4gMTYpIHtcbiAgICAgICAgaWYgKHJvdXRlU2FtcGxlLmluUG90aG9sZSB8fCBNYXRoLnJhbmRvbSgpIDwgMC4xMikge1xuICAgICAgICAgIG5ld1ZlbC55ICs9IChNYXRoLnJhbmRvbSgpIC0gMC4zNSkgKiAocm91dGVTYW1wbGUuaW5Qb3Rob2xlID8gMS4zNSA6IDAuNyk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgdGhpcy5ib2R5LnNldExpbnZlbCh7IHg6IG5ld1ZlbC54LCB5OiBuZXdWZWwueSwgejogbmV3VmVsLnogfSwgdHJ1ZSk7XG5cbiAgICAgIC8vIFN0ZWVyaW5nOiB0aGUgZnJvbnQgd2hlZWxzIHNldCB0aGUgdHVybiByYWRpdXMgKGJpY3ljbGUgbW9kZWwgd2l0aCB1bmRlcnN0ZWVyKS4gVHlyZSBncmlwIGFuZCB0aGVcbiAgICAgIC8vIHJvbGxvdmVyIGxpbWl0IGNhcCB0aGUgbGF0ZXJhbCBhY2NlbGVyYXRpb24sIHNvIGEgZmFzdCBidXMgcnVucyB3aWRlIG9uIGhhaXJwaW5zIGluc3RlYWQgb2YgdHVybmluZyBvbiBhIGRpbWUuXG4gICAgICB0aGlzLndoZWVsQW5nbGVSYWQgPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAoXG4gICAgICAgIHRoaXMuc21vb3RoU3RlZXIgKiBNQVhfV0hFRUxfQU5HTEVfUkFEICogKDAuNzUgKyBzZW5zICogMC4yNSksXG4gICAgICAgIC1NQVhfV0hFRUxfQU5HTEVfUkFELFxuICAgICAgICBNQVhfV0hFRUxfQU5HTEVfUkFEXG4gICAgICApO1xuICAgICAgY29uc3QgaWRlYWxZYXcgPSBiaWN5Y2xlWWF3UmF0ZShmb3J3YXJkU3BlZWQsIHRoaXMud2hlZWxBbmdsZVJhZCk7XG4gICAgICBjb25zdCBsYXRMaW1pdCA9IE1hdGgubWluKHR5cmVMYXRlcmFsTGltaXQodG90YWxHcmlwKSwgcm9sbG92ZXJMYXRlcmFsTGltaXQoKSk7XG4gICAgICBjb25zdCB5YXdSYXRlID0gbGltaXRZYXdUb0xhdGVyYWxBY2NlbChpZGVhbFlhdywgZm9yd2FyZFNwZWVkLCBsYXRMaW1pdCkueWF3UmF0ZTtcbiAgICAgIHRoaXMubGFzdExhdGVyYWxBY2NlbCA9IGZvcndhcmRTcGVlZCAqIHlhd1JhdGU7XG5cbiAgICAgIC8vIEJvZHkgbGVhbiBmb2xsb3dzIGxhdGVyYWwgYWNjZWxlcmF0aW9uLCBwbHVzIGEgc21hbGwgcm9sbG92ZXIgcHVsbCBhdCBzcGVlZCBvbiBoYWlycGluc1xuICAgICAgY29uc3QgYXYgPSB0aGlzLmJvZHkuYW5ndmVsKCk7XG4gICAgICBjb25zdCByb2xsUHVzaCA9IC10aGlzLnNtb290aFN0ZWVyICogTWF0aC5tYXgoMCwgc3BlZWRLbWggLSAyOCkgKiAwLjAxNDtcbiAgICAgIHRoaXMuYm9keS5zZXRBbmd2ZWwoeyB4OiBhdi54ICogMC44NSwgeTogeWF3UmF0ZSwgejogYXYueiAqIDAuODIgKyByb2xsUHVzaCAqIGR0ICogOCB9LCB0cnVlKTtcblxuICAgICAgY29uc3QgZXVsZXIgPSBuZXcgVEhSRUUuRXVsZXIoKS5zZXRGcm9tUXVhdGVybmlvbihxdWF0LCAnWVhaJyk7XG4gICAgICBpZiAoTWF0aC5hYnMoZXVsZXIueikgPCAwLjQ1ICYmIHNwZWVkS21oIDwgNjIpIHtcbiAgICAgICAgY29uc3QgcmlnaHRpbmcgPSAtZXVsZXIueiAqIDMuOCAqIHN1c3BCb251cztcbiAgICAgICAgdGhpcy5ib2R5LmFwcGx5VG9ycXVlSW1wdWxzZSh7IHg6IGZvcndhcmQueCAqIHJpZ2h0aW5nICogZHQgKiA4MCwgeTogMCwgejogZm9yd2FyZC56ICogcmlnaHRpbmcgKiBkdCAqIDgwIH0sIHRydWUpO1xuICAgICAgfVxuXG4gICAgICAvLyBCb2R5IHN1c3BlbnNpb246IGRhbXBlZCBzcHJpbmdzIGZvciBwaXRjaCAoYWNjZWwvYnJha2UpLCByb2xsIChjb3JuZXJpbmcpIGFuZCBoZWF2ZSAocm9hZCBidW1wcylcbiAgICAgIGNvbnN0IGxvbmdBY2NlbENsYW1wZWQgPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAoKG5leHRGb3J3YXJkIC0gZm9yd2FyZFNwZWVkKSAvIE1hdGgubWF4KDAuMDAxLCBkdCksIC0xMCwgOCk7XG4gICAgICBjb25zdCB0YXJnZXRQaXRjaCA9IC1sb25nQWNjZWxDbGFtcGVkICogMC4wMDM1O1xuICAgICAgY29uc3QgdGFyZ2V0Um9sbCA9IFRIUkVFLk1hdGhVdGlscy5jbGFtcCh0aGlzLmxhc3RMYXRlcmFsQWNjZWwgLyBHUkFWSVRZLCAtMC41LCAwLjUpICogMC4wNztcbiAgICAgIGNvbnN0IHJvYWQgPSByb2FkSW5wdXQocm91dGVTYW1wbGUucywgcm91dGVTYW1wbGUuc3VyZmFjZSwgcm91dGVTYW1wbGUuaW5Qb3Rob2xlLCBNYXRoLmFicyhmb3J3YXJkU3BlZWQpKTtcbiAgICAgIHN0ZXBCb2R5TW90aW9uKFxuICAgICAgICB0aGlzLmJvZHlNb3Rpb24sXG4gICAgICAgIHsgcGl0Y2g6IHRhcmdldFBpdGNoLCByb2xsOiB0YXJnZXRSb2xsLCBoZWF2ZTogcm9hZC56LCBoZWF2ZVZlbDogcm9hZC5keiB9LFxuICAgICAgICAxICsgKHRoaXMudXBncmFkZXMuc3VzcGVuc2lvbkxldmVsIC0gMSkgKiAwLjEsXG4gICAgICAgIGR0XG4gICAgICApO1xuICAgICAgdGhpcy5jb2NrcGl0UGl0Y2hPZmZzZXQgPSB0aGlzLmJvZHlNb3Rpb24ucGl0Y2gueDtcbiAgICAgIHRoaXMuY29ja3BpdFJvbGxPZmZzZXQgPSB0aGlzLmJvZHlNb3Rpb24ucm9sbC54O1xuICAgICAgdGhpcy5jb2NrcGl0SGVhdmVPZmZzZXQgPSB0aGlzLmJvZHlNb3Rpb24uaGVhdmUueDtcblxuICAgICAgLy8gRW1pdCB0aXJlIGR1c3QgLyBtdWQgLyBzbm93IHNwcmF5IHBhcnRpY2xlc1xuXG4gICAgICAvLyBFbWl0IHRpcmUgZHVzdCAvIG11ZCAvIHNub3cgc3ByYXkgcGFydGljbGVzXG4gICAgICB3b3JsZC5lbWl0VGlyZUR1c3QocG9zLCBmb3J3YXJkLCByaWdodCwgcm91dGVTYW1wbGUuc3VyZmFjZSwgc3BlZWRLbWgpO1xuICAgIH1cblxuICAgIHRoaXMucHJldkZvcndhcmRTcGVlZCA9IGZvcndhcmRTcGVlZDtcblxuICAgIC8vIEV4aGF1c3Q6IGRpZXNlbCBidXNlcyBzbW9rZSBoYXJkZXIgdW5kZXIgdGhyb3R0bGUgYW5kIGxvYWQ7IGVsZWN0cmljIGJ1c2VzIGVtaXQgbm90aGluZ1xuICAgIHdvcmxkLmVtaXRFeGhhdXN0KHBvcywgZm9yd2FyZCwgcmlnaHQsIHVwLCBpbnB1dC50aHJvdHRsZSwgc3BlZWRLbWgsIGR0LCAhdGhpcy5zcGVjLmlzRWxlY3RyaWMgJiYgdGhpcy5mdWVsID4gMC4wMSk7XG5cbiAgICAvLyBJbXBhY3QgZGV0ZWN0aW9uXG4gICAgY29uc3QgZGVjZWxTcGlrZSA9IHRoaXMucHJldlNwZWVkS21oIC0gc3BlZWRLbWg7XG4gICAgaWYgKGRlY2VsU3Bpa2UgPiAxOCkge1xuICAgICAgY29uc3QgZG1nQWRkID0gTWF0aC5taW4oMjgsIChkZWNlbFNwaWtlIC0gMTYpICogMC44NSk7XG4gICAgICB0aGlzLmRhbWFnZSA9IE1hdGgubWluKDEwMCwgdGhpcy5kYW1hZ2UgKyBkbWdBZGQpO1xuICAgICAgdGhpcy5zYXRpc2ZhY3Rpb24gPSBNYXRoLm1heCgwLCB0aGlzLnNhdGlzZmFjdGlvbiAtIGRtZ0FkZCAqIDAuOSk7XG4gICAgICBjYWxsYmFja3Mub25DcmFzaChNYXRoLm1pbigxLCBkbWdBZGQgLyAyMCkpO1xuICAgIH1cbiAgICB0aGlzLnByZXZTcGVlZEttaCA9IHNwZWVkS21oO1xuXG4gICAgLy8gRGFuZ2Vyb3VzIGRyaXZpbmcgY29tcGxhaW50cyAoYWxzbyB0cmlnZ2VyZWQgaWYgc3BlZWRpbmcgd2F5IG92ZXIgZGFuZ2Vyb3VzIG1vdW50YWluIHJvYWQgbGltaXQpXG4gICAgdGhpcy5jb21wbGFpbnRDb29sZG93biA9IE1hdGgubWF4KDAsIHRoaXMuY29tcGxhaW50Q29vbGRvd24gLSBkdCk7XG4gICAgaWYgKFxuICAgICAgdGhpcy5wYXNzZW5nZXJzID4gMCAmJlxuICAgICAgdGhpcy5jb21wbGFpbnRDb29sZG93biA8PSAwICYmXG4gICAgICAoKE1hdGguYWJzKGxhdGVyYWxTcGVlZCkgPiA0LjAgJiYgc3BlZWRLbWggPiAyNSkgfHxcbiAgICAgICAgc3BlZWRLbWggPiByb3V0ZVNhbXBsZS5zcGVlZExpbWl0S21oICsgMjIgfHxcbiAgICAgICAgKChyb3V0ZVNhbXBsZS5zdXJmYWNlID09PSAnbXVkJyB8fCByb3V0ZVNhbXBsZS5zdXJmYWNlID09PSAnc25vdycpICYmIHNwZWVkS21oID4gNDQpIHx8XG4gICAgICAgIE1hdGguYWJzKHJvdXRlU2FtcGxlLmxhdGVyYWxPZmZzZXQpID4gcm91dGVTYW1wbGUucm9hZEhhbGZXaWR0aCArIDAuNClcbiAgICApIHtcbiAgICAgIHRoaXMuc2F0aXNmYWN0aW9uID0gTWF0aC5tYXgoMCwgdGhpcy5zYXRpc2ZhY3Rpb24gLSA0LjUpO1xuICAgICAgdGhpcy5jb21wbGFpbnRDb29sZG93biA9IDYuMDtcbiAgICAgIGNhbGxiYWNrcy5vbkRhbmdlckNvbXBsYWludCgpO1xuICAgIH1cblxuICAgIGNvbnN0IHN0ZXBEaXN0ID0gcG9zLmRpc3RhbmNlVG8odGhpcy5sYXN0UG9zKTtcbiAgICBpZiAoc3RlcERpc3QgPCAxMikgdGhpcy5kaXN0YW5jZVRyYXZlbGVkTSArPSBzdGVwRGlzdDtcbiAgICB0aGlzLmxhc3RQb3MuY29weShwb3MpO1xuXG4gICAgLy8gV2lwZXJzIGFuaW1hdGUgYXV0b21hdGljYWxseSBkdXJpbmcgcmFpbi9zbm93IG9yIHdoZW4gdG9nZ2xlZCBtYW51YWxseVxuICAgIGNvbnN0IHdpcGVyc0FjdGl2ZSA9IHRoaXMud2lwZXJzTWFudWFsIHx8IHdlYXRoZXIgPT09ICdsaWdodF9yYWluJyB8fCB3ZWF0aGVyID09PSAnaGVhdnlfcmFpbicgfHwgd2VhdGhlciA9PT0gJ3Nub3cnO1xuICAgIGNvbnN0IHdpcGVyU3BlZWQgPSB3ZWF0aGVyID09PSAnaGVhdnlfcmFpbicgPyA1LjYgOiAzLjQ7XG4gICAgaWYgKHdpcGVyc0FjdGl2ZSkge1xuICAgICAgdGhpcy53aXBlclBoYXNlICs9IGR0ICogd2lwZXJTcGVlZDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy53aXBlclBoYXNlICo9IE1hdGgubWF4KDAsIDEgLSBkdCAqIDUpO1xuICAgIH1cblxuICAgIC8vIEFydGljdWxhdGVkIHZpc3VhbHNcbiAgICB0aGlzLndoZWVsU3BpbiArPSAoZm9yd2FyZFNwZWVkIC8gMC41MikgKiBkdDtcbiAgICBjb25zdCB0YXJnZXREb29yID0gdGhpcy5kb29yT3BlbiA/IC1NYXRoLlBJICogMC40NiA6IDA7XG4gICAgdGhpcy5kb29yQW5nbGUgKz0gKHRhcmdldERvb3IgLSB0aGlzLmRvb3JBbmdsZSkgKiBNYXRoLm1pbigxLCBkdCAqIDYpO1xuICAgIHRoaXMuYmxpbmtUaW1lciArPSBkdDtcbiAgICB0aGlzLnN5bmNWaXN1YWxzKGlucHV0LmJyYWtlLCB3aXBlcnNBY3RpdmUsIGR0KTtcblxuICAgIC8vIFJlZnJlc2ggM0QgY29ja3BpdCBkYXNoYm9hcmQgdGV4dHVyZSBhdCB+MTUgSHpcbiAgICB0aGlzLmRhc2hUaW1lciArPSBkdDtcbiAgICBpZiAodGhpcy5kYXNoVGltZXIgPj0gMC4wNjYpIHtcbiAgICAgIHRoaXMuZGFzaFRpbWVyID0gMDtcbiAgICAgIHRoaXMuZHJhd0Rhc2hib2FyZChzcGVlZEttaCwgdGhpcy5ycG0sIHRoaXMuZ2VhciwgdGhpcy5mdWVsLCB0aGlzLmVuZ2luZVRlbXApO1xuICAgIH1cblxuICAgIGxldCBhdEJ1c1N0b3AgPSBmYWxzZTtcbiAgICBsZXQgbmV4dFN0b3BEaXN0TSA9IE1hdGgubWF4KDAsIHdvcmxkLnRvdGFsTGVuZ3RoIC0gcm91dGVTYW1wbGUucyk7XG4gICAgZm9yIChjb25zdCBzdG9wIG9mIHdvcmxkLmJ1c1N0b3BzKSB7XG4gICAgICBpZiAoIXN0b3Auc2VydmVkICYmIHN0b3AucyA+PSByb3V0ZVNhbXBsZS5zIC0gMTgpIHtcbiAgICAgICAgY29uc3QgZCA9IHN0b3AucG9zaXRpb24uZGlzdGFuY2VUbyhwb3MpO1xuICAgICAgICBuZXh0U3RvcERpc3RNID0gTWF0aC5tYXgoMCwgc3RvcC5zIC0gcm91dGVTYW1wbGUucyk7XG4gICAgICAgIGlmIChkIDwgMTEuNSkgYXRCdXNTdG9wID0gdHJ1ZTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgYXRQZXRyb2xQdW1wID0gd29ybGQucGV0cm9sUHVtcHMuc29tZSgocCkgPT4gcC5wb3NpdGlvbi5kaXN0YW5jZVRvKHBvcykgPCAxMS4wKTtcbiAgICBjb25zdCBob3VyTm9ybSA9ICgodGltZU9mRGF5ICUgMjQpICsgMjQpICUgMjQ7XG4gICAgY29uc3QgaXNOaWdodCA9IGhvdXJOb3JtIDwgNS42IHx8IGhvdXJOb3JtID4gMTguNjtcbiAgICBjb25zdCBoZWFkbGlnaHRzTmVlZGVkID0gKGlzTmlnaHQgfHwgd2VhdGhlciA9PT0gJ2ZvZycgfHwgd2VhdGhlciA9PT0gJ2hlYXZ5X3JhaW4nKSAmJiAhdGhpcy5oZWFkbGlnaHRzO1xuXG4gICAgcmV0dXJuIHtcbiAgICAgIHNwZWVkS21oLFxuICAgICAgc3BlZWRMaW1pdEttaDogcm91dGVTYW1wbGUuc3BlZWRMaW1pdEttaCxcbiAgICAgIHJwbTogdGhpcy5ycG0sXG4gICAgICBnZWFyOiB0aGlzLmdlYXIsXG4gICAgICB0aHJvdHRsZTogaW5wdXQudGhyb3R0bGUsXG4gICAgICBicmFrZTogaW5wdXQuYnJha2UsXG4gICAgICBjbHV0Y2g6IGlucHV0LmNsdXRjaCxcbiAgICAgIHN0ZWVyOiB0aGlzLnNtb290aFN0ZWVyLFxuICAgICAgaGFuZGJyYWtlOiB0aGlzLmhhbmRicmFrZSxcbiAgICAgIGRvb3JPcGVuOiB0aGlzLmRvb3JPcGVuLFxuICAgICAgaGVhZGxpZ2h0czogdGhpcy5oZWFkbGlnaHRzLFxuICAgICAgaGVhZGxpZ2h0c05lZWRlZCxcbiAgICAgIHdpcGVyc09uOiB3aXBlcnNBY3RpdmUsXG4gICAgICBpc1JldmVyc2luZzogdGhpcy5nZWFyID09PSAtMSxcbiAgICAgIGluZGljYXRvckxlZnQ6IHRoaXMuaW5kaWNhdG9yTGVmdCxcbiAgICAgIGluZGljYXRvclJpZ2h0OiB0aGlzLmluZGljYXRvclJpZ2h0LFxuICAgICAgZnVlbDogdGhpcy5mdWVsLFxuICAgICAgZW5naW5lVGVtcDogdGhpcy5lbmdpbmVUZW1wLFxuICAgICAgYnJha2VUZW1wOiB0aGlzLmJyYWtlVGVtcCxcbiAgICAgIGRhbWFnZTogdGhpcy5kYW1hZ2UsXG4gICAgICBzdXJmYWNlOiByb3V0ZVNhbXBsZS5zdXJmYWNlLFxuICAgICAgZ3JhZGVEZWc6IHJvdXRlU2FtcGxlLmdyYWRlRGVnLFxuICAgICAgb25TaW5nbGVMYW5lQnJpZGdlOiByb3V0ZVNhbXBsZS5pc1NpbmdsZUxhbmVCcmlkZ2UsXG4gICAgICByb2xsZWRPdmVyLFxuICAgICAgcGFzc2VuZ2VyczogdGhpcy5wYXNzZW5nZXJzLFxuICAgICAgbWF4UGFzc2VuZ2VyczogdGhpcy5zcGVjLmNhcGFjaXR5LFxuICAgICAgc2F0aXNmYWN0aW9uOiB0aGlzLnNhdGlzZmFjdGlvbixcbiAgICAgIHJvdXRlUHJvZ3Jlc3M6IHJvdXRlU2FtcGxlLnQsXG4gICAgICBkaXN0YW5jZVRyYXZlbGVkTTogdGhpcy5kaXN0YW5jZVRyYXZlbGVkTSxcbiAgICAgIHRvdGFsRGlzdGFuY2VNOiB3b3JsZC50b3RhbExlbmd0aCxcbiAgICAgIG5leHRTdG9wRGlzdE0sXG4gICAgICBhdEJ1c1N0b3AsXG4gICAgICBhdFBldHJvbFB1bXAsXG4gICAgICBzdG9wc0NvbXBsZXRlZDogdGhpcy5zdG9wc0NvbXBsZXRlZCxcbiAgICAgIHRvdGFsU3RvcHM6IHdvcmxkLmJ1c1N0b3BzLmxlbmd0aCxcbiAgICAgIHRyaXBGYXJlRWFybmVkOiB0aGlzLnRyaXBGYXJlRWFybmVkLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIHN5bmNWaXN1YWxzKGJyYWtlSW5wdXQ6IG51bWJlciwgd2lwZXJzQWN0aXZlOiBib29sZWFuLCBkdCA9IDEgLyA2MCk6IHZvaWQge1xuICAgIGNvbnN0IHQgPSB0aGlzLmJvZHkudHJhbnNsYXRpb24oKTtcbiAgICBjb25zdCByID0gdGhpcy5ib2R5LnJvdGF0aW9uKCk7XG4gICAgdGhpcy5tZXNoUm9vdC5wb3NpdGlvbi5zZXQodC54LCB0LnksIHQueik7XG4gICAgdGhpcy5tZXNoUm9vdC5xdWF0ZXJuaW9uLnNldChyLngsIHIueSwgci56LCByLncpO1xuICAgIC8vIEJvZHkgYm91bmNlOiB0aGUgYnVzIG1vZGVsIHJpc2VzIGFuZCBmYWxscyBvbiBpdHMgc3ByaW5ncyBvdmVyIGJ1bXBzIChhIGZldyBjZW50aW1ldHJlcylcbiAgICBpZiAodGhpcy5jb2NrcGl0SGVhdmVPZmZzZXQgIT09IDApIHtcbiAgICAgIGNvbnN0IHVwID0gbmV3IFRIUkVFLlZlY3RvcjMoMCwgMSwgMCkuYXBwbHlRdWF0ZXJuaW9uKHRoaXMubWVzaFJvb3QucXVhdGVybmlvbik7XG4gICAgICB0aGlzLm1lc2hSb290LnBvc2l0aW9uLmFkZFNjYWxlZFZlY3Rvcih1cCwgdGhpcy5jb2NrcGl0SGVhdmVPZmZzZXQpO1xuICAgIH1cblxuICAgIGZvciAoY29uc3QgdyBvZiB0aGlzLndoZWVsU3BpblBpdm90cykge1xuICAgICAgdy5yb3RhdGlvbi54ID0gdGhpcy53aGVlbFNwaW47XG4gICAgfVxuICAgIGZvciAoY29uc3QgZncgb2YgdGhpcy5mcm9udFdoZWVsU3RlZXJQaXZvdHMpIHtcbiAgICAgIGZ3LnJvdGF0aW9uLnkgPSB0aGlzLndoZWVsQW5nbGVSYWQ7XG4gICAgfVxuICAgIC8vIFByb3Blcmx5IHBpdm90ZWQgU3RlZXJpbmdXaGVlbFNwaW4gcm90YXRlcyBjbGVhbmx5IGluIGl0cyB0aWx0ZWQgcGxhbmUhXG4gICAgaWYgKHRoaXMuc3RlZXJpbmdXaGVlbFNwaW4pIHtcbiAgICAgIHRoaXMuc3RlZXJpbmdXaGVlbFNwaW4ucm90YXRpb24ueSA9IC10aGlzLnNtb290aFN0ZWVyICogMi41O1xuICAgIH1cbiAgICAvLyBTbW9vdGggNi1zcGVlZCArIFIgSC1wYXR0ZXJuIGdlYXIgc3RpY2sgYW5pbWF0aW9uXG4gICAgaWYgKHRoaXMuZ2VhclN0aWNrUGl2b3QpIHtcbiAgICAgIGNvbnN0IHRhcmdldEdYID0gdGhpcy5nZWFyID09PSAwID8gMCA6IHRoaXMuZ2VhciA9PT0gLTEgfHwgdGhpcy5nZWFyICUgMiA9PT0gMSA/IDAuMjIgOiAtMC4yMjtcbiAgICAgIGNvbnN0IHRhcmdldEdaID1cbiAgICAgICAgdGhpcy5nZWFyID09PSAtMSA/IC0wLjI0IDogdGhpcy5nZWFyID09PSAwID8gMCA6IHRoaXMuZ2VhciA8PSAyID8gLTAuMTQgOiB0aGlzLmdlYXIgPD0gNCA/IDAgOiAwLjE2O1xuICAgICAgdGhpcy5nZWFyU3RpY2tYICs9ICh0YXJnZXRHWCAtIHRoaXMuZ2VhclN0aWNrWCkgKiBNYXRoLm1pbigxLCBkdCAqIDE0KTtcbiAgICAgIHRoaXMuZ2VhclN0aWNrWiArPSAodGFyZ2V0R1ogLSB0aGlzLmdlYXJTdGlja1opICogTWF0aC5taW4oMSwgZHQgKiAxNCk7XG4gICAgICB0aGlzLmdlYXJTdGlja1Bpdm90LnJvdGF0aW9uLnNldCh0aGlzLmdlYXJTdGlja1gsIDAsIHRoaXMuZ2VhclN0aWNrWik7XG4gICAgfVxuICAgIGlmICh0aGlzLmRvb3JQaXZvdCkge1xuICAgICAgdGhpcy5kb29yUGl2b3Qucm90YXRpb24ueSA9IHRoaXMuZG9vckFuZ2xlO1xuICAgIH1cblxuICAgIC8vIEFuaW1hdGVkIHdpbmRzaGllbGQgd2lwZXJzXG4gICAgY29uc3Qgd2lwZXJBbmcgPSB3aXBlcnNBY3RpdmUgPyBNYXRoLnNpbih0aGlzLndpcGVyUGhhc2UpICogMC42OCA6IC0wLjU4O1xuICAgIGlmICh0aGlzLndpcGVyTCkgdGhpcy53aXBlckwucm90YXRpb24ueiA9IHdpcGVyQW5nO1xuICAgIGlmICh0aGlzLndpcGVyUikgdGhpcy53aXBlclIucm90YXRpb24ueiA9IHdpcGVyQW5nO1xuXG4gICAgLy8gU2hvdyBzZWF0ZWQgcGFzc2VuZ2VycyBpbnNpZGUgY2FiaW4gbWF0Y2hpbmcgY3VycmVudCBwYXNzZW5nZXIgY291bnRcbiAgICBjb25zdCB2aXNpYmxlU2xvdHMgPSBNYXRoLm1pbih0aGlzLnNlYXRlZFBheC5sZW5ndGgsIE1hdGguY2VpbCgodGhpcy5wYXNzZW5nZXJzIC8gTWF0aC5tYXgoMSwgdGhpcy5zcGVjLmNhcGFjaXR5KSkgKiB0aGlzLnNlYXRlZFBheC5sZW5ndGgpKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRoaXMuc2VhdGVkUGF4Lmxlbmd0aDsgaSsrKSB7XG4gICAgICB0aGlzLnNlYXRlZFBheFtpXS52aXNpYmxlID0gaSA8IHZpc2libGVTbG90cztcbiAgICB9XG5cbiAgICAvLyBIZWFkbGlnaHRzXG4gICAgY29uc3QgaGxJbnRlbnNpdHkgPSB0aGlzLmhlYWRsaWdodHMgPyAxMzUgOiAwO1xuICAgIHRoaXMuaGVhZFNwb3RMLmludGVuc2l0eSA9IGhsSW50ZW5zaXR5O1xuICAgIHRoaXMuaGVhZFNwb3RSLmludGVuc2l0eSA9IGhsSW50ZW5zaXR5O1xuICAgIGZvciAoY29uc3QgbSBvZiB0aGlzLmhlYWRsaWdodE1lc2hlcykge1xuICAgICAgKG0ubWF0ZXJpYWwgYXMgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwpLmVtaXNzaXZlSW50ZW5zaXR5ID0gdGhpcy5oZWFkbGlnaHRzID8gMy4yIDogMC4zO1xuICAgIH1cblxuICAgIC8vIEJyYWtlICYgUmV2ZXJzZSBsaWdodHNcbiAgICBjb25zdCBicmFraW5nID0gYnJha2VJbnB1dCA+IDAuMSB8fCB0aGlzLmhhbmRicmFrZTtcbiAgICBmb3IgKGNvbnN0IG0gb2YgdGhpcy5icmFrZUxpZ2h0TWVzaGVzKSB7XG4gICAgICAobS5tYXRlcmlhbCBhcyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCkuZW1pc3NpdmVJbnRlbnNpdHkgPSBicmFraW5nID8gMy40IDogdGhpcy5oZWFkbGlnaHRzID8gMS4xIDogMC4zNTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBtIG9mIHRoaXMucmV2ZXJzZUxpZ2h0TWVzaGVzKSB7XG4gICAgICAobS5tYXRlcmlhbCBhcyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCkuZW1pc3NpdmVJbnRlbnNpdHkgPSB0aGlzLmdlYXIgPT09IC0xID8gMy4wIDogMC4wODtcbiAgICB9XG5cbiAgICAvLyBCbGlua2luZyBpbmRpY2F0b3JzXG4gICAgY29uc3QgYmxpbmtPbiA9IE1hdGguZmxvb3IodGhpcy5ibGlua1RpbWVyICogMi42KSAlIDIgPT09IDA7XG4gICAgZm9yIChjb25zdCBtIG9mIHRoaXMuaW5kaWNhdG9yTGVmdE1lc2hlcykge1xuICAgICAgKG0ubWF0ZXJpYWwgYXMgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwpLmVtaXNzaXZlSW50ZW5zaXR5ID0gdGhpcy5pbmRpY2F0b3JMZWZ0ICYmIGJsaW5rT24gPyAzLjAgOiAwLjE7XG4gICAgfVxuICAgIGZvciAoY29uc3QgbSBvZiB0aGlzLmluZGljYXRvclJpZ2h0TWVzaGVzKSB7XG4gICAgICAobS5tYXRlcmlhbCBhcyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCkuZW1pc3NpdmVJbnRlbnNpdHkgPSB0aGlzLmluZGljYXRvclJpZ2h0ICYmIGJsaW5rT24gPyAzLjAgOiAwLjE7XG4gICAgfVxuICB9XG5cbiAgZGlzcG9zZShzY2VuZTogVEhSRUUuU2NlbmUpOiB2b2lkIHtcbiAgICBzY2VuZS5yZW1vdmUodGhpcy5tZXNoUm9vdCk7XG4gICAgdGhpcy5kYXNoVGV4dHVyZS5kaXNwb3NlKCk7XG4gICAgdGhpcy5yYXBpZXJXb3JsZC5yZW1vdmVDb2xsaWRlcih0aGlzLmNvbGxpZGVyLCBmYWxzZSk7XG4gICAgdGhpcy5yYXBpZXJXb3JsZC5yZW1vdmVSaWdpZEJvZHkodGhpcy5ib2R5KTtcbiAgfVxufVxuIiwgIi8qKlxuICogUHVyZSB2ZWhpY2xlLWR5bmFtaWNzIGhlbHBlcnMgZm9yIHRoZSBIaW1hbGF5YW4gYnVzIG1vZGVsLlxuICpcbiAqIEV2ZXJ5dGhpbmcgaW4gdGhpcyBmaWxlIGlzIHBsYWluIG1hdGggKG5vIHRocmVlLmpzLCBubyBSYXBpZXIpLCBzbyB0aGVcbiAqIG51bWJlcnMgY2FuIGJlIGNoZWNrZWQgaW4gTm9kZSB3aXRob3V0IGEgYnJvd3Nlci4gYnVzUGh5c2ljcy50cyBjYWxscyB0aGVzZVxuICogaGVscGVycyBldmVyeSBzaW11bGF0aW9uIHN0ZXAuXG4gKlxuICogVW5pdHMgYXJlIFNJIHRocm91Z2hvdXQ6IG1ldHJlcywgc2Vjb25kcywga2lsb2dyYW1zLCBtL3MgYW5kIG0vc1x1MDBCMi5cbiAqL1xuXG5leHBvcnQgY29uc3QgR1JBVklUWSA9IDkuODE7XG5cbi8qKiBGcm9udC10by1yZWFyIGF4bGUgZGlzdGFuY2Ugb2YgYSBmdWxsLXNpemUgTmVwYWxpIGhpZ2h3YXkgYnVzIChtKS4gKi9cbmV4cG9ydCBjb25zdCBXSEVFTEJBU0VfTSA9IDUuMjtcblxuLyoqIE1heGltdW0gcm9hZC13aGVlbCBzdGVlcmluZyBhbmdsZSAocmFkLCBhYm91dCAzMFx1MDBCMCkuIEdpdmVzIGEgdHVybmluZyByYWRpdXMgbmVhciA5IG0uICovXG5leHBvcnQgY29uc3QgTUFYX1dIRUVMX0FOR0xFX1JBRCA9IDAuNTI7XG5cbi8qKlxuICogVW5kZXJzdGVlciBncmFkaWVudCBLIGluIHRoZSBzdGVhZHktc3RhdGUgdHVybiBlcXVhdGlvbiByID0gdlx1MDBCN1x1MDNCNCAvIChMICsgS1x1MDBCN3ZcdTAwQjIpIChzXHUwMEIyL20pLlxuICogQSBoZWF2eSwgaGlnaC1jZW50cmUtb2YtZ3Jhdml0eSBidXMgdW5kZXJzdGVlcnMgbW9yZSBhcyBzcGVlZCByaXNlcy5cbiAqL1xuZXhwb3J0IGNvbnN0IFVOREVSU1RFRVJfSyA9IDAuMDAyO1xuXG4vKiogUGVhayB0eXJlIGZyaWN0aW9uIG9uIGRyeSBhc3BoYWx0IChcdTAzQkMpLiAqL1xuZXhwb3J0IGNvbnN0IERSWV9UWVJFX01VID0gMC44O1xuXG4vKipcbiAqIFJvbGxvdmVyIHRocmVzaG9sZCBmb3IgYSBoaWdoLCBsb2FkZWQgYnVzLCBpbiBnLiBBIGJ1cyB0aXBzIHdlbGwgYmVmb3JlIGl0c1xuICogdHlyZXMgc3RhcnQgdG8gc2xpZGUsIHNvIHRoaXMgbGltaXQgaXMgdGhlIG9uZSB0aGF0IG1hdHRlcnMgb24gaGFpcnBpbnMuXG4gKi9cbmV4cG9ydCBjb25zdCBST0xMT1ZFUl9MQVRfRyA9IDAuNDI7XG5cbi8qKiBQZWFrIHNlcnZpY2UtYnJha2UgZGVjZWxlcmF0aW9uIG9uIGRyeSBhc3BoYWx0IChtL3NcdTAwQjIpLiBBaXItYnJha2VkIGJ1c2VzIG1hbmFnZSBhYm91dCA1LiAqL1xuZXhwb3J0IGNvbnN0IERSWV9TRVJWSUNFX0RFQ0VMID0gNS4yO1xuXG4vKiogQXZlcmFnZSBwYXNzZW5nZXIgbWFzcyBpbmNsdWRpbmcgYSBiYWcgKGtnKS4gKi9cbmV4cG9ydCBjb25zdCBQQVNTRU5HRVJfTUFTU19LRyA9IDcwO1xuXG4vKiogTHVnZ2FnZSBjYXJyaWVkIG9uIHRoZSByb29mIHJhY2sgKGtnKS4gKi9cbmV4cG9ydCBjb25zdCBST09GX0xVR0dBR0VfS0cgPSA5MDtcblxuLyoqXG4gKiBEcml2ZS1mb3JjZSBzY2FsZS4gTG9uZ2l0dWRpbmFsIGFjY2VsZXJhdGlvbiA9IHRvcnF1ZSBcdTAwRDcgZ2VhciBmYWN0b3IgXHUwMEQ3IHRvcnF1ZVxuICogZmFjdG9yIFx1MDBENyB0aGlzIHNjYWxlIFx1MDBGNyBsb2FkZWQgbWFzcy4gQ2FsaWJyYXRlZCBzbyBhIGxvYWRlZCA5LjIgdCBidXMgcmVhY2hlc1xuICogcm91Z2hseSAyLjcgbS9zXHUwMEIyIGluIDFzdCBnZWFyLCBhYm91dCBoYWxmIG9mIHRoZSBwcmV2aW91cyBhcmNhZGUgdmFsdWUuXG4gKi9cbmV4cG9ydCBjb25zdCBEUklWRV9GT1JDRV9TQ0FMRSA9IDExLjU7XG5cbi8qKlxuICogQWVyb2R5bmFtaWMgZHJhZyBwZXIgdW5pdCBtYXNzIChtXHUyMDdCXHUwMEI5KTogZGVjZWwgPSBBRVJPX0RSQUdfSyBcdTAwQjcgdlx1MDBCMi5cbiAqIERlcml2ZWQgZnJvbSBcdTAwQkRcdTAwQjdcdTAzQzFcdTAwQjdDZFx1MDBCN0EgXHUwMEY3IG0gZm9yIGEgYnVzIChDZFx1MDBCN0EgXHUyMjQ4IDUuMiBtXHUwMEIyLCBtIFx1MjI0OCA5LjIgdCkuXG4gKi9cbmV4cG9ydCBjb25zdCBBRVJPX0RSQUdfSyA9IDAuMDAwNDU7XG5cbi8qKiBFbmdpbmUtYnJha2luZyBkZWNlbCBwZXIgZ2VhciAoaW5kZXggPSBnZWFyLCBtL3NcdTAwQjIpIGF0IHJlZmVyZW5jZSBycG0uIEdlYXIgMSBpcyBzdHJvbmdlc3QuICovXG5jb25zdCBFTkdJTkVfQlJBS0VfQllfR0VBUiA9IFswLCA1LjIsIDMuNCwgMi4yLCAxLjUsIDEuMSwgMC44XTtcblxuLyoqXG4gKiBOb3JtYWxpc2VkIGRpZXNlbCB0b3JxdWUgY3VydmUsIHBlYWsgPSAxLjAgYXQgYWJvdXQgMSw1MDAgcnBtLiBTaGFwZSBvZiBhXG4gKiBidXMtc3BlYyBkaWVzZWw6IGEgYnJvYWQgcGxhdGVhdSBmcm9tIDEsMjAwIHRvIDEsODAwIHJwbSB0aGF0IGZhbGxzIGF3YXlcbiAqIHRvd2FyZCB0aGUgMywyNTAgcnBtIGxpbWl0LlxuICovXG5jb25zdCBESUVTRUxfVE9SUVVFX0NVUlZFOiBSZWFkb25seUFycmF5PHJlYWRvbmx5IFtudW1iZXIsIG51bWJlcl0+ID0gW1xuICBbNjAwLCAwLjQyXSxcbiAgWzgwMCwgMC42Ml0sXG4gIFsxMDAwLCAwLjhdLFxuICBbMTIwMCwgMC45Ml0sXG4gIFsxNTAwLCAxLjBdLFxuICBbMTgwMCwgMC45OF0sXG4gIFsyMTAwLCAwLjkzXSxcbiAgWzI0MDAsIDAuODRdLFxuICBbMjcwMCwgMC43Ml0sXG4gIFszMDAwLCAwLjU2XSxcbiAgWzMzMDAsIDAuMzZdLFxuXTtcblxuLyoqIFNjYWxlcyB0aGUgbm9ybWFsaXNlZCBjdXJ2ZSBzbyBhdmVyYWdlIG91dHB1dCBtYXRjaGVzIHRoZSBlYXJsaWVyIHR1bmluZy4gKi9cbmNvbnN0IERJRVNFTF9QRUFLX0ZBQ1RPUiA9IDEuMTI7XG5cbmZ1bmN0aW9uIGNsYW1wKHY6IG51bWJlciwgbG86IG51bWJlciwgaGk6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiB2IDwgbG8gPyBsbyA6IHYgPiBoaSA/IGhpIDogdjtcbn1cblxuLyoqIFRvcnF1ZSBtdWx0aXBsaWVyIGZvciBhIGRpZXNlbCBlbmdpbmUgYXQgdGhlIGdpdmVuIGNyYW5rc2hhZnQgcnBtLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRpZXNlbFRvcnF1ZUZhY3RvcihycG06IG51bWJlcik6IG51bWJlciB7XG4gIGNvbnN0IGMgPSBESUVTRUxfVE9SUVVFX0NVUlZFO1xuICBpZiAocnBtIDw9IGNbMF1bMF0pIHJldHVybiBjWzBdWzFdICogRElFU0VMX1BFQUtfRkFDVE9SO1xuICBmb3IgKGxldCBpID0gMTsgaSA8IGMubGVuZ3RoOyBpKyspIHtcbiAgICBpZiAocnBtIDw9IGNbaV1bMF0pIHtcbiAgICAgIGNvbnN0IFtyMCwgZjBdID0gY1tpIC0gMV07XG4gICAgICBjb25zdCBbcjEsIGYxXSA9IGNbaV07XG4gICAgICBjb25zdCBrID0gKHJwbSAtIHIwKSAvIChyMSAtIHIwKTtcbiAgICAgIHJldHVybiAoZjAgKyAoZjEgLSBmMCkgKiBrKSAqIERJRVNFTF9QRUFLX0ZBQ1RPUjtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGNbYy5sZW5ndGggLSAxXVsxXSAqIERJRVNFTF9QRUFLX0ZBQ1RPUjtcbn1cblxuLyoqIFRvdGFsIG1hc3Mgd2l0aCB0aGUgY3VycmVudCBwYXNzZW5nZXJzIGFuZCByb29mIGx1Z2dhZ2UgKGtnKS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBsb2FkZWRNYXNzS2coYmFzZU1hc3NLZzogbnVtYmVyLCBwYXNzZW5nZXJzOiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gYmFzZU1hc3NLZyArIE1hdGgubWF4KDAsIHBhc3NlbmdlcnMpICogUEFTU0VOR0VSX01BU1NfS0cgKyBST09GX0xVR0dBR0VfS0c7XG59XG5cbi8qKiBQZWFrIGxhdGVyYWwgYWNjZWxlcmF0aW9uIHRoZSB0eXJlcyBjYW4gaG9sZCBiZWZvcmUgc2xpZGluZyAobS9zXHUwMEIyKS4gKi9cbmV4cG9ydCBmdW5jdGlvbiB0eXJlTGF0ZXJhbExpbWl0KHRvdGFsR3JpcDogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIERSWV9UWVJFX01VICogR1JBVklUWSAqIGNsYW1wKHRvdGFsR3JpcCwgMC4yLCAxLjI4KTtcbn1cblxuLyoqIExhdGVyYWwgYWNjZWxlcmF0aW9uIGF0IHdoaWNoIGEgbG9hZGVkIGJ1cyBzdGFydHMgdG8gcm9sbCBvdmVyIChtL3NcdTAwQjIpLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJvbGxvdmVyTGF0ZXJhbExpbWl0KCk6IG51bWJlciB7XG4gIHJldHVybiBST0xMT1ZFUl9MQVRfRyAqIEdSQVZJVFk7XG59XG5cbi8qKlxuICogU3RlYWR5LXN0YXRlIHlhdyByYXRlIChyYWQvcykgZm9yIGEgcm9hZC13aGVlbCBhbmdsZSBhdCBhIHNpZ25lZCBmb3J3YXJkXG4gKiBzcGVlZC4gVXNlcyB0aGUgdW5kZXJzdGVlciBmb3JtIHIgPSB2XHUwMEI3dGFuKFx1MDNCNCkgLyAoTCArIEtcdTAwQjd2XHUwMEIyKSwgc28geWF3IHJhdGUgaXNcbiAqIHByb3BvcnRpb25hbCB0byBzcGVlZCBhdCBsb3cgc3BlZWQgYW5kIGZsYXR0ZW5zIG91dCBhdCBzcGVlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGJpY3ljbGVZYXdSYXRlKGZvcndhcmRTcGVlZDogbnVtYmVyLCB3aGVlbEFuZ2xlOiBudW1iZXIsIHVuZGVyc3RlZXJLID0gVU5ERVJTVEVFUl9LKTogbnVtYmVyIHtcbiAgY29uc3QgdiA9IGZvcndhcmRTcGVlZDtcbiAgcmV0dXJuICh2ICogTWF0aC50YW4od2hlZWxBbmdsZSkpIC8gKFdIRUVMQkFTRV9NICsgdW5kZXJzdGVlcksgKiB2ICogdik7XG59XG5cbi8qKlxuICogQ2FwcyB5YXcgc28gdGhlIGxhdGVyYWwgYWNjZWxlcmF0aW9uIHN0YXlzIHVuZGVyIG1heExhdGVyYWxBY2NlbC4gQWJvdmUgdGhlXG4gKiBjYXAgdGhlIGJ1cyBjYW5ub3QgdHVybiBhcyBzaGFycGx5IGFzIHRoZSB3aGVlbHMgYXNrLCBzbyBpdCBydW5zIHdpZGUuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBsaW1pdFlhd1RvTGF0ZXJhbEFjY2VsKFxuICB5YXdSYXRlOiBudW1iZXIsXG4gIHNwZWVkOiBudW1iZXIsXG4gIG1heExhdGVyYWxBY2NlbDogbnVtYmVyXG4pOiB7IHlhd1JhdGU6IG51bWJlcjsgbGltaXRlZDogYm9vbGVhbiB9IHtcbiAgY29uc3QgYUxhdCA9IE1hdGguYWJzKHNwZWVkICogeWF3UmF0ZSk7XG4gIGlmIChhTGF0IDw9IG1heExhdGVyYWxBY2NlbCB8fCBNYXRoLmFicyhzcGVlZCkgPCAwLjUpIHJldHVybiB7IHlhd1JhdGUsIGxpbWl0ZWQ6IGZhbHNlIH07XG4gIHJldHVybiB7IHlhd1JhdGU6IHlhd1JhdGUgKiAobWF4TGF0ZXJhbEFjY2VsIC8gYUxhdCksIGxpbWl0ZWQ6IHRydWUgfTtcbn1cblxuLyoqXG4gKiBTZXJ2aWNlLWJyYWtlIGRlY2VsIG1hZ25pdHVkZSAobS9zXHUwMEIyKS4gVGhlIHBlZGFsIGlzIHByb2dyZXNzaXZlLCBzbyB0aGUgZmlyc3RcbiAqIHBhcnQgb2YgdHJhdmVsIGlzIGdlbnRsZS4gSGVhdmllciBsb2FkcyBicmFrZSBhIGxpdHRsZSBsZXNzIHdlbGwgKGFpciBicmFrZXNcbiAqIGFyZSBsb2FkLXNlbnNlZCwgc28gdGhlIGVmZmVjdCBpcyBzbWFsbCkuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXJ2aWNlQnJha2VEZWNlbChicmFrZUlucHV0OiBudW1iZXIsIHRvdGFsR3JpcDogbnVtYmVyLCBicmFrZUVmZjogbnVtYmVyLCBtYXNzUmF0aW86IG51bWJlcik6IG51bWJlciB7XG4gIGNvbnN0IHBlZGFsID0gTWF0aC5wb3coY2xhbXAoYnJha2VJbnB1dCwgMCwgMSksIDEuMik7XG4gIGNvbnN0IGdyaXAgPSBjbGFtcCh0b3RhbEdyaXAsIDAuMiwgMS4wKTtcbiAgcmV0dXJuIERSWV9TRVJWSUNFX0RFQ0VMICogcGVkYWwgKiBncmlwICogYnJha2VFZmYgKiBNYXRoLnBvdyhjbGFtcChtYXNzUmF0aW8sIDAuNSwgMS4yKSwgMC4zNSk7XG59XG5cbi8qKiBFbmdpbmUtYnJha2luZyBkZWNlbCBtYWduaXR1ZGUgKG0vc1x1MDBCMikgd2hlbiB0aGUgdGhyb3R0bGUgaXMgY2xvc2VkIGluIGdlYXIuICovXG5leHBvcnQgZnVuY3Rpb24gZW5naW5lQnJha2VEZWNlbChnZWFyOiBudW1iZXIsIHJwbTogbnVtYmVyLCBpc0VsZWN0cmljOiBib29sZWFuKTogbnVtYmVyIHtcbiAgY29uc3QgZyA9IE1hdGgubWluKDYsIE1hdGgubWF4KDAsIE1hdGgucm91bmQoZ2VhcikpKTtcbiAgaWYgKGcgPT09IDApIHJldHVybiAwO1xuICBjb25zdCBycG1GYWN0b3IgPSBjbGFtcCgocnBtIC0gNzAwKSAvIDEzMDAsIDAuMzUsIDEuMjUpO1xuICByZXR1cm4gRU5HSU5FX0JSQUtFX0JZX0dFQVJbZ10gKiBycG1GYWN0b3IgKiAoaXNFbGVjdHJpYyA/IDEuMiA6IDEuMCk7XG59XG5cbi8qKiBEcml2ZSBhY2NlbGVyYXRpb24gbWFnbml0dWRlIChtL3NcdTAwQjIpIGZyb20gZW5naW5lIHRvcnF1ZSB0aHJvdWdoIHRoZSBnZWFyIHJhdGlvLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRyaXZlQWNjZWxNYWduaXR1ZGUocDoge1xuICBtYXhUb3JxdWU6IG51bWJlcjtcbiAgZW5naW5lVXBncmFkZU11bHQ6IG51bWJlcjtcbiAgdG9ycXVlRmFjdG9yOiBudW1iZXI7XG4gIGVuZ2luZUVmZjogbnVtYmVyO1xuICB1cGhpbGxQZW5hbHR5OiBudW1iZXI7XG4gIGNsdXRjaEVuZ2FnZTogbnVtYmVyO1xuICBnZWFyUmF0aW86IG51bWJlcjtcbiAgbG9hZGVkTWFzczogbnVtYmVyO1xufSk6IG51bWJlciB7XG4gIGNvbnN0IGVmZmVjdGl2ZVJhdGlvID0gTWF0aC5wb3coTWF0aC5hYnMocC5nZWFyUmF0aW8pLCAwLjcyKTtcbiAgcmV0dXJuIChcbiAgICAocC5tYXhUb3JxdWUgKiBwLmVuZ2luZVVwZ3JhZGVNdWx0ICogcC50b3JxdWVGYWN0b3IgKiBwLmVuZ2luZUVmZiAqIHAudXBoaWxsUGVuYWx0eSAqIHAuY2x1dGNoRW5nYWdlICogZWZmZWN0aXZlUmF0aW8gKiBEUklWRV9GT1JDRV9TQ0FMRSkgL1xuICAgIE1hdGgubWF4KDEsIHAubG9hZGVkTWFzcylcbiAgKTtcbn1cblxuLyoqIEdyYXZpdHkgY29tcG9uZW50IGFsb25nIHRoZSByb2FkIChtL3NcdTAwQjIpLiBQb3NpdGl2ZSBncmFkZSBpcyB1cGhpbGwsIHNvIHRoZSByZXN1bHQgaXMgbmVnYXRpdmUuICovXG5leHBvcnQgZnVuY3Rpb24gZ3JhZGVBY2NlbChncmFkZURlZzogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIC1HUkFWSVRZICogTWF0aC5zaW4oKGdyYWRlRGVnICogTWF0aC5QSSkgLyAxODApO1xufVxuXG4vKiogQWVyb2R5bmFtaWMgZHJhZyBkZWNlbCBvcHBvc2luZyBmb3J3YXJkIG1vdGlvbiAobS9zXHUwMEIyKS4gKi9cbmV4cG9ydCBmdW5jdGlvbiBhZXJvRHJhZ0FjY2VsKGZvcndhcmRTcGVlZDogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIC1NYXRoLnNpZ24oZm9yd2FyZFNwZWVkKSAqIGZvcndhcmRTcGVlZCAqIGZvcndhcmRTcGVlZCAqIEFFUk9fRFJBR19LO1xufVxuIiwgIi8qKlxuICogQnVzIGJvZHkgc3VzcGVuc2lvbjogZGFtcGVkIHNwcmluZ3MgZm9yIGhlYXZlIChib3VuY2Ugb3ZlciBidW1wcyksIHBpdGNoIChzcXVhdCBhbmQgZGl2ZSlcbiAqIGFuZCByb2xsIChsZWFuIGluIGNvcm5lcnMpLiBWaXN1YWwgcmVzcG9uc2Ugb25seTsgdGhlIFJhcGllciBjaGFzc2lzIGlzIHVuY2hhbmdlZC5cbiAqXG4gKiBQdXJlIG1hdGgsIHdpdGggbm8gdGhyZWUuanMgb3IgUmFwaWVyIGltcG9ydHMsIHNvIGl0IGNhbiBiZSB1bml0LXRlc3RlZCBpbiBOb2RlLlxuICpcbiAqIEVhY2ggYXhpcyBpcyBhIGRhbXBlZCBzZWNvbmQtb3JkZXIgc3lzdGVtIHB1bGxlZCB0b3dhcmQgYSB0YXJnZXQ6XG4gKiAgIHgnJyA9IHdeMiAodGFyZ2V0IC0geCkgKyAyIHogdyAodGFyZ2V0VmVsIC0geCcpXG4gKiB3aXRoIHcgPSAyKnBpKmh6IGFuZCB6IHRoZSBkYW1waW5nIHJhdGlvLiBJdCBpcyBpbnRlZ3JhdGVkIGluIHNtYWxsIHN1Yi1zdGVwcywgc28gaXQgc3RheXNcbiAqIHN0YWJsZSBhdCBhbnkgZnJhbWUgcmF0ZS5cbiAqL1xuXG5leHBvcnQgaW50ZXJmYWNlIFNwcmluZ0F4aXMge1xuICB4OiBudW1iZXI7XG4gIHY6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTdXNwZW5zaW9uVHVuaW5nIHtcbiAgaGVhdmVIejogbnVtYmVyO1xuICBwaXRjaEh6OiBudW1iZXI7XG4gIHJvbGxIejogbnVtYmVyO1xuICBoZWF2ZVpldGE6IG51bWJlcjtcbiAgcGl0Y2haZXRhOiBudW1iZXI7XG4gIHJvbGxaZXRhOiBudW1iZXI7XG59XG5cbi8qKiBMaWdodCwgc29mdCBjb2FjaCBzcHJpbmdzOiBhIGJ1cyByb2NrcyBzbG93bHkgYW5kIHNldHRsZXMgd2l0aG91dCByaW5naW5nLiAqL1xuZXhwb3J0IGNvbnN0IFNVU1BFTlNJT05fVFVOSU5HOiBTdXNwZW5zaW9uVHVuaW5nID0ge1xuICBoZWF2ZUh6OiAxLjYsXG4gIHBpdGNoSHo6IDEuMjUsXG4gIHJvbGxIejogMS4xLFxuICBoZWF2ZVpldGE6IDAuMjgsXG4gIHBpdGNoWmV0YTogMC4zNCxcbiAgcm9sbFpldGE6IDAuNDIsXG59O1xuXG5jb25zdCBNQVhfU1VCU1RFUF9TID0gMSAvIDEyMDsgLy8ga2VlcHMgdypoIHdlbGwgYmVsb3cgdGhlIHN0YWJpbGl0eSBsaW1pdCBmb3IgaHogdXAgdG8gfjZcbmNvbnN0IE1BWF9GUkFNRV9TID0gMC4xOyAvLyBuZXZlciBpbnRlZ3JhdGUgbW9yZSB0aGFuIDEwMCBtcyBpbiBvbmUgY2FsbCAodGFiIHN3aXRjaGVzLCBoaXRjaGVzKVxuXG4vKiogQWR2YW5jZSBvbmUgZGFtcGVkIGF4aXMgdG93YXJkIGB0YXJnZXRgICh3aXRoIG9wdGlvbmFsIHRhcmdldCB2ZWxvY2l0eSkgYnkgZHQgc2Vjb25kcy4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzdGVwU3ByaW5nKFxuICBzOiBTcHJpbmdBeGlzLFxuICB0YXJnZXQ6IG51bWJlcixcbiAgaHo6IG51bWJlcixcbiAgemV0YTogbnVtYmVyLFxuICBkdDogbnVtYmVyLFxuICB0YXJnZXRWZWwgPSAwXG4pOiB2b2lkIHtcbiAgaWYgKCEoZHQgPiAwKSkgcmV0dXJuO1xuICBjb25zdCB3ID0gMiAqIE1hdGguUEkgKiBoejtcbiAgY29uc3QgdzIgPSB3ICogdztcbiAgY29uc3QgYyA9IDIgKiB6ZXRhICogdztcbiAgbGV0IHJlbWFpbmluZyA9IE1hdGgubWluKGR0LCBNQVhfRlJBTUVfUyk7XG4gIHdoaWxlIChyZW1haW5pbmcgPiAxZS05KSB7XG4gICAgY29uc3QgaCA9IE1hdGgubWluKE1BWF9TVUJTVEVQX1MsIHJlbWFpbmluZyk7XG4gICAgY29uc3QgYSA9IHcyICogKHRhcmdldCAtIHMueCkgKyBjICogKHRhcmdldFZlbCAtIHMudik7XG4gICAgcy52ICs9IGEgKiBoOyAvLyBzZW1pLWltcGxpY2l0IEV1bGVyOiB2ZWxvY2l0eSBmaXJzdCwgdGhlbiBwb3NpdGlvblxuICAgIHMueCArPSBzLnYgKiBoO1xuICAgIHJlbWFpbmluZyAtPSBoO1xuICB9XG59XG5cbi8qKiBTdXJmYWNlIHJvdWdobmVzcyBpbiBtZXRyZXMgb2YgYnVtcCBhbXBsaXR1ZGUgKHR5cGljYWwgMS1zaWdtYSkuIFVua25vd24gc3VyZmFjZXMgZ2V0IGEgbWlsZCB2YWx1ZS4gKi9cbmV4cG9ydCBjb25zdCBST0FEX1JPVUdITkVTU19NOiBSZWNvcmQ8c3RyaW5nLCBudW1iZXI+ID0ge1xuICBhc3BoYWx0OiAwLjAwMzUsXG4gIGJyaWRnZTogMC4wMDI1LFxuICBncmF2ZWw6IDAuMDExLFxuICBicm9rZW46IDAuMDE4LFxuICBtdWQ6IDAuMDE0LFxuICBzbm93OiAwLjAwOCxcbiAgd2F0ZXI6IDAuMDEyLFxufTtcblxuLyoqIFNwZWVkIGF0IHdoaWNoIHRoZSByb2FkIGlucHV0IHJlYWNoZXMgZnVsbCBzdHJlbmd0aCAoYmVsb3cgdGhpcyB0aGUgYnVzIGlzIG5lYXJseSBzdGF0aW9uYXJ5KS4gKi9cbmNvbnN0IEZVTExfSU5QVVRfU1BFRURfTVMgPSAyLjU7XG5cbi8qKlxuICogRGV0ZXJtaW5pc3RpYyByb2FkIGhlaWdodCBwcm9maWxlIGF0IHJvdXRlIGRpc3RhbmNlIHMgKG1ldHJlcykuXG4gKiBUaHJlZSBpbmNvbW1lbnN1cmF0ZSBzaW5lIHdhdmVzIGdpdmUgYnVtcHMgdGhhdCBkbyBub3QgcmVwZWF0IGluIGEgdmlzaWJsZSBwYXR0ZXJuLlxuICogUmV0dXJucyB0aGUgcm9hZCBoZWlnaHQgYW5kIGl0cyByYXRlIG9mIGNoYW5nZSBmb3IgdGhlIGRhbXBlciAoYWxyZWFkeSBzY2FsZWQgYnkgc3BlZWQpLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcm9hZElucHV0KFxuICBzOiBudW1iZXIsXG4gIHN1cmZhY2U6IHN0cmluZyxcbiAgaW5Qb3Rob2xlOiBib29sZWFuLFxuICBzcGVlZE1zOiBudW1iZXJcbik6IHsgejogbnVtYmVyOyBkejogbnVtYmVyIH0ge1xuICBjb25zdCBiYXNlID0gUk9BRF9ST1VHSE5FU1NfTVtzdXJmYWNlXSA/PyAwLjAxO1xuICBjb25zdCBhbXAgPSBiYXNlICogKGluUG90aG9sZSA/IDIuNiA6IDEpO1xuICBjb25zdCBrID0gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgc3BlZWRNcyAvIEZVTExfSU5QVVRfU1BFRURfTVMpKTtcbiAgY29uc3QgYTEgPSAwLjU1LCBmMSA9IDAuOTEsIHAxID0gMC4wO1xuICBjb25zdCBhMiA9IDAuMywgZjIgPSAyLjM3LCBwMiA9IDEuMztcbiAgY29uc3QgYTMgPSAwLjE1LCBmMyA9IDUuOTMsIHAzID0gMC40O1xuICBjb25zdCB6ID0gYW1wICogKGExICogTWF0aC5zaW4ocyAqIGYxICsgcDEpICsgYTIgKiBNYXRoLnNpbihzICogZjIgKyBwMikgKyBhMyAqIE1hdGguc2luKHMgKiBmMyArIHAzKSk7XG4gIC8vIGQvZHMgb2YgdGhlIHByb2ZpbGUsIHRpbWVzIHRoZSBzcGVlZCB0aGUgYnVzIG1vdmVzIGFsb25nIHNcbiAgY29uc3QgZHpkcyA9IGFtcCAqIChhMSAqIGYxICogTWF0aC5jb3MocyAqIGYxICsgcDEpICsgYTIgKiBmMiAqIE1hdGguY29zKHMgKiBmMiArIHAyKSArIGEzICogZjMgKiBNYXRoLmNvcyhzICogZjMgKyBwMykpO1xuICByZXR1cm4geyB6OiB6ICogaywgZHo6IGR6ZHMgKiBzcGVlZE1zICogayB9O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEJvZHlNb3Rpb24ge1xuICBoZWF2ZTogU3ByaW5nQXhpcztcbiAgcGl0Y2g6IFNwcmluZ0F4aXM7XG4gIHJvbGw6IFNwcmluZ0F4aXM7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVCb2R5TW90aW9uKCk6IEJvZHlNb3Rpb24ge1xuICByZXR1cm4geyBoZWF2ZTogeyB4OiAwLCB2OiAwIH0sIHBpdGNoOiB7IHg6IDAsIHY6IDAgfSwgcm9sbDogeyB4OiAwLCB2OiAwIH0gfTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBCb2R5TW90aW9uVGFyZ2V0cyB7XG4gIHBpdGNoOiBudW1iZXI7XG4gIHJvbGw6IG51bWJlcjtcbiAgaGVhdmU6IG51bWJlcjtcbiAgaGVhdmVWZWw6IG51bWJlcjtcbn1cblxuLyoqXG4gKiBTdGVwIGFsbCB0aHJlZSBib2R5IHNwcmluZ3MuIGBzdGlmZm5lc3NgICg+PSAxKSBjb21lcyBmcm9tIHRoZSBzdXNwZW5zaW9uIHVwZ3JhZGUgbGV2ZWw6XG4gKiBoaWdoZXIgbGV2ZWxzIGFyZSBhIGxpdHRsZSBzdGlmZmVyLCBzbyB0aGUgYm9keSBtb3ZlcyBsZXNzIGZvciB0aGUgc2FtZSBidW1wLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc3RlcEJvZHlNb3Rpb24oXG4gIG06IEJvZHlNb3Rpb24sXG4gIHQ6IEJvZHlNb3Rpb25UYXJnZXRzLFxuICBzdGlmZm5lc3M6IG51bWJlcixcbiAgZHQ6IG51bWJlcixcbiAgdHVuaW5nOiBTdXNwZW5zaW9uVHVuaW5nID0gU1VTUEVOU0lPTl9UVU5JTkdcbik6IHZvaWQge1xuICBjb25zdCBzdCA9IE1hdGguc3FydChNYXRoLm1heCgwLjUsIHN0aWZmbmVzcykpO1xuICBzdGVwU3ByaW5nKG0uaGVhdmUsIHQuaGVhdmUsIHR1bmluZy5oZWF2ZUh6ICogc3QsIHR1bmluZy5oZWF2ZVpldGEsIGR0LCB0LmhlYXZlVmVsKTtcbiAgc3RlcFNwcmluZyhtLnBpdGNoLCB0LnBpdGNoLCB0dW5pbmcucGl0Y2hIeiAqIHN0LCB0dW5pbmcucGl0Y2haZXRhLCBkdCk7XG4gIHN0ZXBTcHJpbmcobS5yb2xsLCB0LnJvbGwsIHR1bmluZy5yb2xsSHogKiBzdCwgdHVuaW5nLnJvbGxaZXRhLCBkdCk7XG59XG4iLCAiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuaW1wb3J0IHR5cGUgeyBUcmFmZmljRGVuc2l0eSwgV2VhdGhlclR5cGUgfSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB0eXBlIHsgTmVwYWxXb3JsZCB9IGZyb20gJy4vd29ybGQnO1xuXG50eXBlIFRyYWZmaWNLaW5kID0gJ2J1cycgfCAnY2FyJyB8ICdqZWVwJyB8ICd0cnVjaycgfCAnbW90byc7XG5cbmludGVyZmFjZSBUcmFmZmljVmVoaWNsZSB7XG4gIGtpbmQ6IFRyYWZmaWNLaW5kO1xuICBtZXNoOiBUSFJFRS5PYmplY3QzRDtcbiAgczogbnVtYmVyOyAvLyBkaXN0YW5jZSBhbG9uZyBzcGxpbmUgKG1vdmVzIGZyb20gaGlnaCBzIC0+IDAgZm9yIG9uY29taW5nKVxuICBzcGVlZE1zOiBudW1iZXI7XG4gIGNydWlzZVNwZWVkTXM6IG51bWJlcjtcbiAgbGF0ZXJhbE9mZnNldDogbnVtYmVyO1xuICB0YXJnZXRMYXRlcmFsT2Zmc2V0OiBudW1iZXI7XG4gIGhhbGZXaWR0aDogbnVtYmVyO1xuICBoYWxmTGVuZ3RoOiBudW1iZXI7XG4gIGhlYWRsaWdodE1hdHM6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsW107XG4gIHRhaWxsaWdodE1hdHM6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsW107XG4gIGhvcm5Db29sZG93bjogbnVtYmVyO1xuICBicmFraW5nOiBib29sZWFuO1xufVxuXG5jb25zdCBWRUhJQ0xFX1NQRUNTOiBSZWNvcmQ8XG4gIFRyYWZmaWNLaW5kLFxuICB7IHByb3RvTmFtZTogc3RyaW5nOyBjcnVpc2VLbWg6IFtudW1iZXIsIG51bWJlcl07IGhhbGZXOiBudW1iZXI7IGhhbGZMOiBudW1iZXI7IGNvbG9ycz86IHN0cmluZ1tdIH1cbj4gPSB7XG4gIGJ1czoge1xuICAgIHByb3RvTmFtZTogJ1RyYWZmaWNCdXMnLFxuICAgIGNydWlzZUttaDogWzMwLCA0Ml0sXG4gICAgaGFsZlc6IDEuMixcbiAgICBoYWxmTDogMy45LFxuICAgIGNvbG9yczogWycjMWU1Zjk5JywgJyMxYzdjNTQnLCAnI2M5NmExOCcsICcjYjgzMjI3J10sXG4gIH0sXG4gIGNhcjoge1xuICAgIHByb3RvTmFtZTogJ1RyYWZmaWNDYXInLFxuICAgIGNydWlzZUttaDogWzQwLCA1NF0sXG4gICAgaGFsZlc6IDAuOSxcbiAgICBoYWxmTDogMi4xLFxuICAgIGNvbG9yczogWycjZTJlOGYwJywgJyMzMzQxNTUnLCAnI2I5MWMxYycsICcjMWQ0ZWQ4JywgJyNlYWIzMDgnXSxcbiAgfSxcbiAgamVlcDoge1xuICAgIHByb3RvTmFtZTogJ1RyYWZmaWNKZWVwJyxcbiAgICBjcnVpc2VLbWg6IFszNiwgNDhdLFxuICAgIGhhbGZXOiAwLjk2LFxuICAgIGhhbGZMOiAyLjI1LFxuICAgIGNvbG9yczogWycjMWY1ZjNiJywgJyNlNWU3ZWInLCAnIzdjMmQxMicsICcjMWUzYTVmJ10sXG4gIH0sXG4gIHRydWNrOiB7XG4gICAgcHJvdG9OYW1lOiAnVHJhZmZpY1RydWNrJyxcbiAgICBjcnVpc2VLbWg6IFsyNiwgMzZdLFxuICAgIGhhbGZXOiAxLjE1LFxuICAgIGhhbGZMOiAzLjQsXG4gICAgY29sb3JzOiBbJyNkOTVmMTgnLCAnIzBmNzY2ZScsICcjYjQ1MzA5JywgJyM5OTFiMWInXSxcbiAgfSxcbiAgbW90bzoge1xuICAgIHByb3RvTmFtZTogJ1RyYWZmaWNNb3RvJyxcbiAgICBjcnVpc2VLbWg6IFs0MiwgNThdLFxuICAgIGhhbGZXOiAwLjQyLFxuICAgIGhhbGZMOiAwLjk1LFxuICAgIGNvbG9yczogWycjZGMyNjI2JywgJyMyNTYzZWInLCAnIzExMTgyNycsICcjZjU5ZTBiJ10sXG4gIH0sXG59O1xuXG5jb25zdCBERU5TSVRZX0NPVU5UOiBSZWNvcmQ8VHJhZmZpY0RlbnNpdHksIG51bWJlcj4gPSB7XG4gIG9mZjogMCxcbiAgbG93OiA0LFxuICBtZWRpdW06IDgsXG4gIGhpZ2g6IDE0LFxufTtcblxuY29uc3QgS0lORF9QT09MOiBUcmFmZmljS2luZFtdID0gWydjYXInLCAnamVlcCcsICdtb3RvJywgJ2J1cycsICd0cnVjaycsICdjYXInLCAnamVlcCcsICdtb3RvJ107XG5cbmV4cG9ydCBpbnRlcmZhY2UgVHJhZmZpY1N0ZXBDYWxsYmFja3Mge1xuICBvblRyYWZmaWNIb3JuOiAocGl0Y2g6IG51bWJlcikgPT4gdm9pZDtcbiAgb25Db2xsaXNpb246IChwdXNoRGlyOiBUSFJFRS5WZWN0b3IzLCBpbXBhY3RTcGVlZEttaDogbnVtYmVyKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgVHJhZmZpY01hbmFnZXIge1xuICByZWFkb25seSBncm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICBwcml2YXRlIHZlaGljbGVzOiBUcmFmZmljVmVoaWNsZVtdID0gW107XG4gIHByaXZhdGUgcHJvdG90eXBlcyA9IG5ldyBNYXA8VHJhZmZpY0tpbmQsIFRIUkVFLk9iamVjdDNEPigpO1xuICBwcml2YXRlIHdvcmxkOiBOZXBhbFdvcmxkO1xuICBwcml2YXRlIGRlbnNpdHk6IFRyYWZmaWNEZW5zaXR5ID0gJ21lZGl1bSc7XG4gIHByaXZhdGUgY29sbGlzaW9uQ29vbGRvd24gPSAwO1xuXG4gIGNvbnN0cnVjdG9yKHNjZW5lOiBUSFJFRS5TY2VuZSwgd29ybGQ6IE5lcGFsV29ybGQsIHRyYWZmaWNHbHRmOiBUSFJFRS5Hcm91cCwgZGVuc2l0eTogVHJhZmZpY0RlbnNpdHkpIHtcbiAgICB0aGlzLndvcmxkID0gd29ybGQ7XG4gICAgdGhpcy5kZW5zaXR5ID0gZGVuc2l0eTtcblxuICAgIGZvciAoY29uc3QgW2tpbmQsIHNwZWNdIG9mIE9iamVjdC5lbnRyaWVzKFZFSElDTEVfU1BFQ1MpIGFzIFtUcmFmZmljS2luZCwgKHR5cGVvZiBWRUhJQ0xFX1NQRUNTKVtUcmFmZmljS2luZF1dW10pIHtcbiAgICAgIGxldCBmb3VuZDogVEhSRUUuT2JqZWN0M0QgfCBudWxsID0gbnVsbDtcbiAgICAgIHRyYWZmaWNHbHRmLnRyYXZlcnNlKChvKSA9PiB7XG4gICAgICAgIGlmIChvLm5hbWUgPT09IHNwZWMucHJvdG9OYW1lKSBmb3VuZCA9IG87XG4gICAgICB9KTtcbiAgICAgIGlmIChmb3VuZCkgdGhpcy5wcm90b3R5cGVzLnNldChraW5kLCBmb3VuZCk7XG4gICAgfVxuXG4gICAgc2NlbmUuYWRkKHRoaXMuZ3JvdXApO1xuICAgIHRoaXMucmVidWlsZChkZW5zaXR5LCAwKTtcbiAgfVxuXG4gIGdldCBhY3RpdmVDb3VudCgpOiBudW1iZXIge1xuICAgIHJldHVybiB0aGlzLnZlaGljbGVzLmxlbmd0aDtcbiAgfVxuXG4gIHNldERlbnNpdHkoZGVuc2l0eTogVHJhZmZpY0RlbnNpdHksIHBsYXllclM6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLmRlbnNpdHkgPT09IGRlbnNpdHkgJiYgdGhpcy52ZWhpY2xlcy5sZW5ndGggPT09IERFTlNJVFlfQ09VTlRbZGVuc2l0eV0pIHJldHVybjtcbiAgICB0aGlzLmRlbnNpdHkgPSBkZW5zaXR5O1xuICAgIHRoaXMucmVidWlsZChkZW5zaXR5LCBwbGF5ZXJTKTtcbiAgfVxuXG4gIHByaXZhdGUgY2xlYXJWZWhpY2xlcygpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IHYgb2YgdGhpcy52ZWhpY2xlcykge1xuICAgICAgdGhpcy5ncm91cC5yZW1vdmUodi5tZXNoKTtcbiAgICAgIHYubWVzaC50cmF2ZXJzZSgobykgPT4ge1xuICAgICAgICBpZiAobyBpbnN0YW5jZW9mIFRIUkVFLk1lc2ggJiYgby5tYXRlcmlhbCBpbnN0YW5jZW9mIFRIUkVFLk1hdGVyaWFsKSB7XG4gICAgICAgICAgby5tYXRlcmlhbC5kaXNwb3NlKCk7XG4gICAgICAgIH1cbiAgICAgIH0pO1xuICAgIH1cbiAgICB0aGlzLnZlaGljbGVzID0gW107XG4gIH1cblxuICBwcml2YXRlIHJlYnVpbGQoZGVuc2l0eTogVHJhZmZpY0RlbnNpdHksIHBsYXllclM6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuY2xlYXJWZWhpY2xlcygpO1xuICAgIGNvbnN0IGNvdW50ID0gREVOU0lUWV9DT1VOVFtkZW5zaXR5XTtcbiAgICBpZiAoY291bnQgPD0gMCkgcmV0dXJuO1xuXG4gICAgY29uc3QgdG90YWxMZW4gPSB0aGlzLndvcmxkLnRvdGFsTGVuZ3RoO1xuICAgIGNvbnN0IHNwYWNpbmcgPSBNYXRoLm1heCg1OCwgKHRvdGFsTGVuIC0gOTApIC8gY291bnQpO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCBraW5kID0gS0lORF9QT09MW2kgJSBLSU5EX1BPT0wubGVuZ3RoXTtcbiAgICAgIGNvbnN0IHByb3RvID0gdGhpcy5wcm90b3R5cGVzLmdldChraW5kKTtcbiAgICAgIGlmICghcHJvdG8pIGNvbnRpbnVlO1xuXG4gICAgICBjb25zdCBtZXNoID0gcHJvdG8uY2xvbmUodHJ1ZSk7XG4gICAgICBtZXNoLnBvc2l0aW9uLnNldCgwLCAwLCAwKTtcbiAgICAgIGNvbnN0IHNwZWMgPSBWRUhJQ0xFX1NQRUNTW2tpbmRdO1xuICAgICAgY29uc3QgcGFpbnRIZXggPSBzcGVjLmNvbG9ycyA/IHNwZWMuY29sb3JzW2kgJSBzcGVjLmNvbG9ycy5sZW5ndGhdIDogbnVsbDtcbiAgICAgIGNvbnN0IGhlYWRsaWdodE1hdHM6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsW10gPSBbXTtcbiAgICAgIGNvbnN0IHRhaWxsaWdodE1hdHM6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsW10gPSBbXTtcblxuICAgICAgbWVzaC50cmF2ZXJzZSgob2JqKSA9PiB7XG4gICAgICAgIGlmIChvYmogaW5zdGFuY2VvZiBUSFJFRS5NZXNoKSB7XG4gICAgICAgICAgb2JqLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgICAgIG9iai5yZWNlaXZlU2hhZG93ID0gdHJ1ZTtcbiAgICAgICAgICBpZiAob2JqLm1hdGVyaWFsIGluc3RhbmNlb2YgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwpIHtcbiAgICAgICAgICAgIG9iai5tYXRlcmlhbCA9IG9iai5tYXRlcmlhbC5jbG9uZSgpO1xuICAgICAgICAgICAgY29uc3QgbU5hbWUgPSBvYmoubWF0ZXJpYWwubmFtZTtcbiAgICAgICAgICAgIGlmIChtTmFtZSA9PT0gJ1RyYWZmaWNIZWFkbGlnaHQnKSB7XG4gICAgICAgICAgICAgIGhlYWRsaWdodE1hdHMucHVzaChvYmoubWF0ZXJpYWwpO1xuICAgICAgICAgICAgfSBlbHNlIGlmIChtTmFtZSA9PT0gJ1RyYWZmaWNUYWlsbGlnaHQnKSB7XG4gICAgICAgICAgICAgIHRhaWxsaWdodE1hdHMucHVzaChvYmoubWF0ZXJpYWwpO1xuICAgICAgICAgICAgfSBlbHNlIGlmIChcbiAgICAgICAgICAgICAgcGFpbnRIZXggJiZcbiAgICAgICAgICAgICAgKG1OYW1lID09PSAnVHJhZmZpY0J1c1BhaW50JyB8fFxuICAgICAgICAgICAgICAgIG1OYW1lID09PSAnVHJhZmZpY0NhclBhaW50JyB8fFxuICAgICAgICAgICAgICAgIG1OYW1lID09PSAnVHJhZmZpY0plZXBQYWludCcgfHxcbiAgICAgICAgICAgICAgICBtTmFtZSA9PT0gJ1RyYWZmaWNUcnVja0NhYicgfHxcbiAgICAgICAgICAgICAgICBtTmFtZSA9PT0gJ1RyYWZmaWNNb3RvUGFpbnQnKVxuICAgICAgICAgICAgKSB7XG4gICAgICAgICAgICAgIG9iai5tYXRlcmlhbC5jb2xvci5zZXQocGFpbnRIZXgpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfSk7XG5cbiAgICAgIHRoaXMuZ3JvdXAuYWRkKG1lc2gpO1xuXG4gICAgICAvLyBTcHJlYWQgb25jb21pbmcgdmVoaWNsZXMgYWhlYWQgb2YgcGxheWVyIGFsb25nIHRoZSByb2FkXG4gICAgICBsZXQgc3Bhd25TID0gcGxheWVyUyArIDc1ICsgaSAqIHNwYWNpbmc7XG4gICAgICBpZiAoc3Bhd25TID4gdG90YWxMZW4gLSAyNSkge1xuICAgICAgICBzcGF3blMgPSA2NSArICgoc3Bhd25TIC0gNjUpICUgTWF0aC5tYXgoMTIwLCB0b3RhbExlbiAtIDkwKSk7XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IHNtcCA9IHRoaXMud29ybGQuc2FtcGxlQXRTKHNwYXduUyk7XG4gICAgICBjb25zdCBsYW5lT2Zmc2V0ID0gLU1hdGgubWF4KDEuNCwgc21wLnJvYWRIYWxmV2lkdGggKiAwLjQ4KTtcbiAgICAgIGNvbnN0IFttaW5LbWgsIG1heEttaF0gPSBzcGVjLmNydWlzZUttaDtcbiAgICAgIGNvbnN0IGNydWlzZU1zID0gKG1pbkttaCArICgoaSAqIDM3KSAlIDEwMCkgLyAxMDAgKiAobWF4S21oIC0gbWluS21oKSkgLyAzLjY7XG5cbiAgICAgIHRoaXMudmVoaWNsZXMucHVzaCh7XG4gICAgICAgIGtpbmQsXG4gICAgICAgIG1lc2gsXG4gICAgICAgIHM6IHNwYXduUyxcbiAgICAgICAgc3BlZWRNczogY3J1aXNlTXMsXG4gICAgICAgIGNydWlzZVNwZWVkTXM6IGNydWlzZU1zLFxuICAgICAgICBsYXRlcmFsT2Zmc2V0OiBsYW5lT2Zmc2V0LFxuICAgICAgICB0YXJnZXRMYXRlcmFsT2Zmc2V0OiBsYW5lT2Zmc2V0LFxuICAgICAgICBoYWxmV2lkdGg6IHNwZWMuaGFsZlcsXG4gICAgICAgIGhhbGZMZW5ndGg6IHNwZWMuaGFsZkwsXG4gICAgICAgIGhlYWRsaWdodE1hdHMsXG4gICAgICAgIHRhaWxsaWdodE1hdHMsXG4gICAgICAgIGhvcm5Db29sZG93bjogMSArIChpICUgNCksXG4gICAgICAgIGJyYWtpbmc6IGZhbHNlLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgc3RlcChcbiAgICBkdDogbnVtYmVyLFxuICAgIHBsYXllclBvczogVEhSRUUuVmVjdG9yMyxcbiAgICBwbGF5ZXJTOiBudW1iZXIsXG4gICAgcGxheWVyTGF0ZXJhbDogbnVtYmVyLFxuICAgIHBsYXllclNwZWVkS21oOiBudW1iZXIsXG4gICAgdGltZU9mRGF5OiBudW1iZXIsXG4gICAgd2VhdGhlcjogV2VhdGhlclR5cGUsXG4gICAgY2FsbGJhY2tzOiBUcmFmZmljU3RlcENhbGxiYWNrc1xuICApOiB7IG9uY29taW5nT25TaW5nbGVMYW5lQnJpZGdlOiBib29sZWFuIH0ge1xuICAgIHRoaXMuY29sbGlzaW9uQ29vbGRvd24gPSBNYXRoLm1heCgwLCB0aGlzLmNvbGxpc2lvbkNvb2xkb3duIC0gZHQpO1xuICAgIGNvbnN0IGhvdXJOb3JtID0gKCh0aW1lT2ZEYXkgJSAyNCkgKyAyNCkgJSAyNDtcbiAgICBjb25zdCBsaWdodHNPbiA9IGhvdXJOb3JtIDwgNi4wIHx8IGhvdXJOb3JtID4gMTguMiB8fCB3ZWF0aGVyID09PSAnZm9nJyB8fCB3ZWF0aGVyID09PSAnaGVhdnlfcmFpbic7XG4gICAgY29uc3QgdG90YWxMZW4gPSB0aGlzLndvcmxkLnRvdGFsTGVuZ3RoO1xuICAgIGxldCBvbmNvbWluZ09uU2luZ2xlTGFuZUJyaWRnZSA9IGZhbHNlO1xuXG4gICAgLy8gQ2hlY2sgaWYgcGxheWVyIGlzIGN1cnJlbnRseSBvbiBvciByaWdodCBiZWZvcmUgYSBzaW5nbGUtbGFuZSBicmlkZ2VcbiAgICBjb25zdCBwbGF5ZXJPblNpbmdsZUJyaWRnZSA9IHRoaXMud29ybGQuYnJpZGdlcy5maW5kKFxuICAgICAgKGIpID0+IGIuaXNTaW5nbGVMYW5lICYmIHBsYXllclMgPj0gYi5zdGFydFMgLSAxNCAmJiBwbGF5ZXJTIDw9IGIuZW5kUyArIDZcbiAgICApO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0aGlzLnZlaGljbGVzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCB2ID0gdGhpcy52ZWhpY2xlc1tpXTtcbiAgICAgIHYuaG9ybkNvb2xkb3duID0gTWF0aC5tYXgoMCwgdi5ob3JuQ29vbGRvd24gLSBkdCk7XG5cbiAgICAgIGNvbnN0IHNtcCA9IHRoaXMud29ybGQuc2FtcGxlQXRTKHYucyk7XG5cbiAgICAgIC8vIERlc2lyZWQgbGFuZTogb25jb21pbmcgdHJhdmVscyB0b3dhcmQgcz0wIG9uIHRoZSAtcmlnaHQgc2lkZSAob3Bwb3NpdGUgb2YgcGxheWVyJ3MgK3JpZ2h0IGxlZnQtaGFuZCBsYW5lKVxuICAgICAgY29uc3Qgbm9ybWFsTGFuZSA9IC1NYXRoLm1heCgxLjM1LCBzbXAucm9hZEhhbGZXaWR0aCAqIDAuNDYpO1xuICAgICAgdi50YXJnZXRMYXRlcmFsT2Zmc2V0ID0gc21wLmlzU2luZ2xlTGFuZUJyaWRnZSA/IDAgOiBub3JtYWxMYW5lO1xuXG4gICAgICAvLyBDaGVjayBpZiB0aGlzIHZlaGljbGUgaXMgb24gYSBzaW5nbGUtbGFuZSBicmlkZ2UgYWhlYWQgb2YgcGxheWVyXG4gICAgICBpZiAoc21wLmlzU2luZ2xlTGFuZUJyaWRnZSAmJiB2LnMgPiBwbGF5ZXJTICYmIHYucyAtIHBsYXllclMgPCA4NSkge1xuICAgICAgICBvbmNvbWluZ09uU2luZ2xlTGFuZUJyaWRnZSA9IHRydWU7XG4gICAgICB9XG5cbiAgICAgIC8vIENvbXB1dGUgZGVzaXJlZCBzcGVlZCBiYXNlZCBvbiByb2FkIGN1cnZlcywgc3VyZmFjZSwgYnJpZGdlcywgcGxheWVyICYgb3RoZXIgdHJhZmZpY1xuICAgICAgbGV0IGRlc2lyZWRTcGVlZCA9IHYuY3J1aXNlU3BlZWRNcztcbiAgICAgIGlmIChzbXAuc3VyZmFjZSA9PT0gJ211ZCcgfHwgc21wLnN1cmZhY2UgPT09ICdzbm93JyB8fCBzbXAuc3VyZmFjZSA9PT0gJ3dhdGVyJykge1xuICAgICAgICBkZXNpcmVkU3BlZWQgKj0gMC42MjtcbiAgICAgIH0gZWxzZSBpZiAoc21wLnN1cmZhY2UgPT09ICdncmF2ZWwnIHx8IHNtcC5zdXJmYWNlID09PSAnYnJva2VuJykge1xuICAgICAgICBkZXNpcmVkU3BlZWQgKj0gMC43ODtcbiAgICAgIH1cbiAgICAgIGlmIChzbXAuaXNTaW5nbGVMYW5lQnJpZGdlKSB7XG4gICAgICAgIGRlc2lyZWRTcGVlZCA9IE1hdGgubWluKGRlc2lyZWRTcGVlZCwgMjIgLyAzLjYpO1xuICAgICAgfVxuXG4gICAgICAvLyBZaWVsZCBiZWZvcmUgc2luZ2xlLWxhbmUgYnJpZGdlIGlmIHBsYXllciBpcyBhbHJlYWR5IGNyb3NzaW5nIGl0IVxuICAgICAgaWYgKHBsYXllck9uU2luZ2xlQnJpZGdlICYmIHYucyA+IHBsYXllck9uU2luZ2xlQnJpZGdlLmVuZFMgJiYgdi5zIDwgcGxheWVyT25TaW5nbGVCcmlkZ2UuZW5kUyArIDI2KSB7XG4gICAgICAgIGRlc2lyZWRTcGVlZCA9IDA7XG4gICAgICB9XG5cbiAgICAgIC8vIEF2b2lkIGNvbGxpZGluZyB3aXRoIGFub3RoZXIgb25jb21pbmcgdmVoaWNsZSBkaXJlY3RseSBhaGVhZCAobG93ZXIgcylcbiAgICAgIGZvciAobGV0IGogPSAwOyBqIDwgdGhpcy52ZWhpY2xlcy5sZW5ndGg7IGorKykge1xuICAgICAgICBpZiAoaSA9PT0gaikgY29udGludWU7XG4gICAgICAgIGNvbnN0IG90aGVyID0gdGhpcy52ZWhpY2xlc1tqXTtcbiAgICAgICAgY29uc3QgZ2FwID0gdi5zIC0gb3RoZXIucztcbiAgICAgICAgaWYgKGdhcCA+IDAgJiYgZ2FwIDwgdi5oYWxmTGVuZ3RoICsgb3RoZXIuaGFsZkxlbmd0aCArIDEyKSB7XG4gICAgICAgICAgZGVzaXJlZFNwZWVkID0gTWF0aC5taW4oZGVzaXJlZFNwZWVkLCBvdGhlci5zcGVlZE1zICogMC44NSk7XG4gICAgICAgICAgaWYgKGdhcCA8IHYuaGFsZkxlbmd0aCArIG90aGVyLmhhbGZMZW5ndGggKyA1KSBkZXNpcmVkU3BlZWQgPSAwO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIFJlYWN0IHRvIHBsYXllciBidXMgYWhlYWQgaW4gb25jb21pbmcgdmVoaWNsZSdzIHBhdGhcbiAgICAgIGNvbnN0IGRzUGxheWVyID0gdi5zIC0gcGxheWVyUzsgLy8gcG9zaXRpdmUgd2hlbiBvbmNvbWluZyB2ZWhpY2xlIGlzIGFoZWFkIG9mIHBsYXllclxuICAgICAgY29uc3QgbGF0R2FwID0gTWF0aC5hYnModi5sYXRlcmFsT2Zmc2V0IC0gcGxheWVyTGF0ZXJhbCk7XG4gICAgICBpZiAoZHNQbGF5ZXIgPiAwICYmIGRzUGxheWVyIDwgNDYpIHtcbiAgICAgICAgLy8gSG9uayB3aGVuIGFwcHJvYWNoaW5nIHBsYXllciBvbiBuYXJyb3cgYmVuZHMsIGJyaWRnZXMsIG9yIGlmIHBsYXllciBkcmlmdHMgaW50byBvbmNvbWluZyBsYW5lXG4gICAgICAgIGNvbnN0IGlzTmFycm93T3JDdXJ2ZSA9IHNtcC5yb2FkSGFsZldpZHRoIDwgNC43IHx8IE1hdGguYWJzKHNtcC5ncmFkZURlZykgPiA0LjUgfHwgbGF0R2FwIDwgMi42O1xuICAgICAgICBpZiAoaXNOYXJyb3dPckN1cnZlICYmIGRzUGxheWVyIDwgMzQgJiYgZHNQbGF5ZXIgPiAxMCAmJiB2Lmhvcm5Db29sZG93biA8PSAwKSB7XG4gICAgICAgICAgdi5ob3JuQ29vbGRvd24gPSA3LjU7XG4gICAgICAgICAgY29uc3QgcGl0Y2ggPSB2LmtpbmQgPT09ICdtb3RvJyA/IDEuNTUgOiB2LmtpbmQgPT09ICdjYXInID8gMS4yOCA6IHYua2luZCA9PT0gJ2plZXAnID8gMS4xMiA6IDAuODI7XG4gICAgICAgICAgY2FsbGJhY2tzLm9uVHJhZmZpY0hvcm4ocGl0Y2gpO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gQnJha2UgaWYgcGxheWVyIGlzIGJsb2NraW5nIG9uY29taW5nIGxhbmVcbiAgICAgICAgY29uc3QgbWluU2FmZUxhdCA9IHYuaGFsZldpZHRoICsgMS4zNTtcbiAgICAgICAgaWYgKGxhdEdhcCA8IG1pblNhZmVMYXQpIHtcbiAgICAgICAgICBpZiAoZHNQbGF5ZXIgPCAxOCkge1xuICAgICAgICAgICAgZGVzaXJlZFNwZWVkID0gMDtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgZGVzaXJlZFNwZWVkID0gTWF0aC5taW4oZGVzaXJlZFNwZWVkLCAxNCAvIDMuNik7XG4gICAgICAgICAgfVxuICAgICAgICAgIC8vIFRyeSBlZGdpbmcgc2xpZ2h0bHkgdG93YXJkIG91dGVyIGNsaWZmL3Nob3VsZGVyIHRvIGdpdmUgcm9vbVxuICAgICAgICAgIHYudGFyZ2V0TGF0ZXJhbE9mZnNldCA9IE1hdGgubWF4KC1zbXAucm9hZEhhbGZXaWR0aCArIHYuaGFsZldpZHRoICsgMC4yNSwgbm9ybWFsTGFuZSAtIDAuNTUpO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIFNtb290aCBhY2NlbGVyYXRpb24gLyBicmFraW5nXG4gICAgICBjb25zdCBhY2NlbFJhdGUgPSBkZXNpcmVkU3BlZWQgPCB2LnNwZWVkTXMgPyA5LjUgOiAzLjI7XG4gICAgICB2LmJyYWtpbmcgPSBkZXNpcmVkU3BlZWQgPCB2LnNwZWVkTXMgLSAxLjIgfHwgZGVzaXJlZFNwZWVkID09PSAwO1xuICAgICAgdi5zcGVlZE1zICs9IChkZXNpcmVkU3BlZWQgLSB2LnNwZWVkTXMpICogTWF0aC5taW4oMSwgZHQgKiBhY2NlbFJhdGUpO1xuICAgICAgaWYgKHYuc3BlZWRNcyA8IDAuMDUgJiYgZGVzaXJlZFNwZWVkID09PSAwKSB2LnNwZWVkTXMgPSAwO1xuXG4gICAgICAvLyBBZHZhbmNlIGFsb25nIHNwbGluZSB0b3dhcmQgcyA9IDBcbiAgICAgIHYucyAtPSB2LnNwZWVkTXMgKiBkdDtcblxuICAgICAgLy8gUmVjeWNsZSB2ZWhpY2xlIHNtb290aGx5IGFoZWFkIG9mIHBsYXllciB3aGVuIGl0IHBhc3NlcyBmYXIgYmVoaW5kIG9yIGhpdHMgc3RhcnQgb2Ygcm91dGVcbiAgICAgIGlmICh2LnMgPCAxOCB8fCB2LnMgPCBwbGF5ZXJTIC0gODUpIHtcbiAgICAgICAgY29uc3QgcmVzcGF3blMgPSBNYXRoLm1pbih0b3RhbExlbiAtIDE4LCBNYXRoLm1heChwbGF5ZXJTICsgMTQ1ICsgKGkgJSA1KSAqIDMyLCB0b3RhbExlbiAqIDAuMjUpKTtcbiAgICAgICAgaWYgKHJlc3Bhd25TID4gcGxheWVyUyArIDY1ICYmIHJlc3Bhd25TIDwgdG90YWxMZW4gLSAxMikge1xuICAgICAgICAgIHYucyA9IHJlc3Bhd25TO1xuICAgICAgICAgIGNvbnN0IHJzbXAgPSB0aGlzLndvcmxkLnNhbXBsZUF0Uyh2LnMpO1xuICAgICAgICAgIHYubGF0ZXJhbE9mZnNldCA9IC1NYXRoLm1heCgxLjM1LCByc21wLnJvYWRIYWxmV2lkdGggKiAwLjQ2KTtcbiAgICAgICAgICB2LnNwZWVkTXMgPSB2LmNydWlzZVNwZWVkTXM7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgLy8gUm91dGUgZW5kIHJlYWNoZWQ7IHdyYXAgdG8gZmFyIGVuZFxuICAgICAgICAgIHYucyA9IHRvdGFsTGVuIC0gMTYgLSAoaSAlIDQpICogMjA7XG4gICAgICAgICAgdi5zcGVlZE1zID0gdi5jcnVpc2VTcGVlZE1zO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIFNtb290aCBsYXRlcmFsIGxhbmUgdHJhY2tpbmdcbiAgICAgIHYubGF0ZXJhbE9mZnNldCArPSAodi50YXJnZXRMYXRlcmFsT2Zmc2V0IC0gdi5sYXRlcmFsT2Zmc2V0KSAqIE1hdGgubWluKDEsIGR0ICogMy41KTtcblxuICAgICAgLy8gVXBkYXRlIDNEIHRyYW5zZm9ybSBvbiByb2FkIHN1cmZhY2UgKGZhY2luZyAtdGFuZ2VudCEpXG4gICAgICBjb25zdCBjdXIgPSB0aGlzLndvcmxkLnNhbXBsZUF0Uyh2LnMpO1xuICAgICAgY29uc3Qgd3ggPSBjdXIucG9pbnQueCArIGN1ci5yaWdodC54ICogdi5sYXRlcmFsT2Zmc2V0O1xuICAgICAgY29uc3Qgd3kgPSBjdXIucG9pbnQueSArIDAuMDM7XG4gICAgICBjb25zdCB3eiA9IGN1ci5wb2ludC56ICsgY3VyLnJpZ2h0LnogKiB2LmxhdGVyYWxPZmZzZXQ7XG4gICAgICB2Lm1lc2gucG9zaXRpb24uc2V0KHd4LCB3eSwgd3opO1xuXG4gICAgICAvLyBGYWNlIG9wcG9zaXRlIHRhbmdlbnQgKC1jdXIudGFuZ2VudCkgd2l0aCByb2FkIHNsb3BlIHBpdGNoXG4gICAgICBjb25zdCBmd2RYID0gLWN1ci50YW5nZW50Lng7XG4gICAgICBjb25zdCBmd2RZID0gLWN1ci50YW5nZW50Lnk7XG4gICAgICBjb25zdCBmd2RaID0gLWN1ci50YW5nZW50Lno7XG4gICAgICBjb25zdCB5YXcgPSBNYXRoLmF0YW4yKGZ3ZFgsIGZ3ZFopO1xuICAgICAgY29uc3QgcGl0Y2ggPSAtTWF0aC5hc2luKFRIUkVFLk1hdGhVdGlscy5jbGFtcChmd2RZLCAtMC40NSwgMC40NSkpO1xuICAgICAgdi5tZXNoLnJvdGF0aW9uLm9yZGVyID0gJ1lYWic7XG4gICAgICB2Lm1lc2gucm90YXRpb24uc2V0KHBpdGNoLCB5YXcsIDApO1xuXG4gICAgICAvLyBIZWFkbGlnaHRzICYgYnJha2UgbGlnaHRzXG4gICAgICBmb3IgKGNvbnN0IGhtIG9mIHYuaGVhZGxpZ2h0TWF0cykge1xuICAgICAgICBobS5lbWlzc2l2ZUludGVuc2l0eSA9IGxpZ2h0c09uID8gMy44IDogMC4zNTtcbiAgICAgIH1cbiAgICAgIGZvciAoY29uc3QgdG0gb2Ygdi50YWlsbGlnaHRNYXRzKSB7XG4gICAgICAgIHRtLmVtaXNzaXZlSW50ZW5zaXR5ID0gdi5icmFraW5nID8gMy4yIDogbGlnaHRzT24gPyAxLjEgOiAwLjI1O1xuICAgICAgfVxuXG4gICAgICAvLyBDaGVjayBwcm94aW1pdHkgY29sbGlzaW9uIHdpdGggcGxheWVyIGJ1c1xuICAgICAgaWYgKHRoaXMuY29sbGlzaW9uQ29vbGRvd24gPD0gMCkge1xuICAgICAgICBjb25zdCBkeCA9IHBsYXllclBvcy54IC0gd3g7XG4gICAgICAgIGNvbnN0IGR6ID0gcGxheWVyUG9zLnogLSB3ejtcbiAgICAgICAgY29uc3QgZHkgPSBNYXRoLmFicyhwbGF5ZXJQb3MueSAtICh3eSArIDEuMSkpO1xuICAgICAgICBjb25zdCBkaXN0U3EgPSBkeCAqIGR4ICsgZHogKiBkejtcbiAgICAgICAgY29uc3QgaGl0UmFkaXVzID0gdi5oYWxmV2lkdGggKyAxLjQ1O1xuICAgICAgICBpZiAoZHkgPCAyLjQgJiYgZGlzdFNxIDwgaGl0UmFkaXVzICogaGl0UmFkaXVzKSB7XG4gICAgICAgICAgdGhpcy5jb2xsaXNpb25Db29sZG93biA9IDEuMjU7XG4gICAgICAgICAgY29uc3QgcHVzaERpciA9IG5ldyBUSFJFRS5WZWN0b3IzKGR4LCAwLCBkeikubm9ybWFsaXplKCk7XG4gICAgICAgICAgaWYgKHB1c2hEaXIubGVuZ3RoU3EoKSA8IDAuMDEpIHB1c2hEaXIuY29weShjdXIucmlnaHQpO1xuICAgICAgICAgIGNvbnN0IHJlbFNwZWVkID0gcGxheWVyU3BlZWRLbWggKyB2LnNwZWVkTXMgKiAzLjY7XG4gICAgICAgICAgdi5zcGVlZE1zID0gMDtcbiAgICAgICAgICBjYWxsYmFja3Mub25Db2xsaXNpb24ocHVzaERpciwgcmVsU3BlZWQpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgcmV0dXJuIHsgb25jb21pbmdPblNpbmdsZUxhbmVCcmlkZ2UgfTtcbiAgfVxuXG4gIGRpc3Bvc2Uoc2NlbmU6IFRIUkVFLlNjZW5lKTogdm9pZCB7XG4gICAgdGhpcy5jbGVhclZlaGljbGVzKCk7XG4gICAgc2NlbmUucmVtb3ZlKHRoaXMuZ3JvdXApO1xuICB9XG59XG4iLCAiaW1wb3J0IHtcbiAgQlVTX0ZMRUVULFxuICBQQUlOVF9TV0FUQ0hFUyxcbiAgUk9VVEVTLFxuICB0eXBlIEJ1c1RlbGVtZXRyeSxcbiAgdHlwZSBDYW1lcmFNb2RlLFxuICB0eXBlIEdhbWVNb2RlSWQsXG4gIHR5cGUgR3JhcGhpY3NQcmVzZXQsXG4gIHR5cGUgTGFuZ0NvZGUsXG4gIHR5cGUgU2F2ZURhdGEsXG4gIHR5cGUgVHJhZmZpY0RlbnNpdHksXG4gIHR5cGUgV2VhdGhlclR5cGUsXG59IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHsgdCwgdHlwZSBJMThuS2V5IH0gZnJvbSAnLi9pMThuJztcblxuZXhwb3J0IGludGVyZmFjZSBVSUNhbGxiYWNrcyB7XG4gIG9uU3RhcnREcml2ZTogKCkgPT4gdm9pZDtcbiAgb25DbGFpbURhaWx5OiAoKSA9PiB2b2lkO1xuICBvblJlc3VtZTogKCkgPT4gdm9pZDtcbiAgb25SZXN0YXJ0OiAoKSA9PiB2b2lkO1xuICBvbk1haW5NZW51OiAoKSA9PiB2b2lkO1xuICBvblNlbGVjdEJ1czogKGJ1c0lkOiBzdHJpbmcpID0+IHZvaWQ7XG4gIG9uQnV5QnVzOiAoYnVzSWQ6IHN0cmluZykgPT4gdm9pZDtcbiAgb25QYWludEJ1czogKGhleDogc3RyaW5nKSA9PiB2b2lkO1xuICBvblVwZ3JhZGVFbmdpbmU6ICgpID0+IHZvaWQ7XG4gIG9uVXBncmFkZVN1c3A6ICgpID0+IHZvaWQ7XG4gIG9uUmVwYWlyQnVzOiAoKSA9PiB2b2lkO1xuICBvblJlZnVlbEJ1czogKCkgPT4gdm9pZDtcbiAgb25TZWxlY3RSb3V0ZTogKHJvdXRlSWQ6IHN0cmluZykgPT4gdm9pZDtcbiAgb25VbmxvY2tSb3V0ZTogKHJvdXRlSWQ6IHN0cmluZykgPT4gdm9pZDtcbiAgb25TZWxlY3RNb2RlOiAobW9kZUlkOiBHYW1lTW9kZUlkKSA9PiB2b2lkO1xuICBvbkNoYW5nZUxhbmc6IChsYW5nOiBMYW5nQ29kZSkgPT4gdm9pZDtcbiAgb25DaGFuZ2VHcmFwaGljczogKHByZXNldDogR3JhcGhpY3NQcmVzZXQpID0+IHZvaWQ7XG4gIG9uQ2hhbmdlRnBzOiAoZnBzOiAzMCB8IDYwKSA9PiB2b2lkO1xuICBvbkNoYW5nZUJhdHRlcnlTYXZlcjogKGVuYWJsZWQ6IGJvb2xlYW4pID0+IHZvaWQ7XG4gIG9uQ2hhbmdlVHJhbnNtaXNzaW9uOiAobW9kZTogJ2F1dG8nIHwgJ21hbnVhbCcpID0+IHZvaWQ7XG4gIG9uQ2hhbmdlU3RlZXJpbmdUeXBlOiAodHlwZTogJ2J1dHRvbnMnIHwgJ3doZWVsJykgPT4gdm9pZDtcbiAgb25DaGFuZ2VTdGVlcmluZ1NlbnM6ICh2YWw6IG51bWJlcikgPT4gdm9pZDtcbiAgb25DaGFuZ2VDYW1lcmFTZW5zOiAodmFsOiBudW1iZXIpID0+IHZvaWQ7XG4gIG9uQ2hhbmdlQ2FtZXJhRm92OiAoZm92OiBudW1iZXIpID0+IHZvaWQ7XG4gIG9uQ2hhbmdlVHJhZmZpY0RlbnNpdHk6IChkZW5zaXR5OiBUcmFmZmljRGVuc2l0eSkgPT4gdm9pZDtcbiAgb25DaGFuZ2VXZWF0aGVyOiAodzogV2VhdGhlclR5cGUpID0+IHZvaWQ7XG4gIG9uQ2hhbmdlVGltZTogKGhvdXI6IG51bWJlcikgPT4gdm9pZDtcbiAgb25Ub2dnbGVNdXRlOiAoKSA9PiB2b2lkO1xuICBvblRvZ2dsZURvb3I6ICgpID0+IHZvaWQ7XG4gIG9uVG9nZ2xlTGlnaHRzOiAoKSA9PiB2b2lkO1xuICBvblRvZ2dsZVdpcGVyczogKCkgPT4gdm9pZDtcbiAgb25Ub2dnbGVJbmRpY2F0b3I6IChzaWRlOiAnbGVmdCcgfCAncmlnaHQnKSA9PiB2b2lkO1xuICBvblRvZ2dsZUhhbmRicmFrZTogKCkgPT4gdm9pZDtcbiAgb25Ib3JuOiAoKSA9PiB2b2lkO1xuICBvbkN5Y2xlQ2FtZXJhOiAoKSA9PiB2b2lkO1xuICBvblNoaWZ0VXA6ICgpID0+IHZvaWQ7XG4gIG9uU2hpZnREb3duOiAoKSA9PiB2b2lkO1xuICBvblJlY292ZXI6ICgpID0+IHZvaWQ7XG4gIG9uUGF1c2VUb2dnbGU6ICgpID0+IHZvaWQ7XG4gIG9uVG91Y2hJbnB1dENoYW5nZTogKHBhdGNoOiB7IHRocm90dGxlPzogbnVtYmVyOyBicmFrZT86IG51bWJlcjsgY2x1dGNoPzogbnVtYmVyOyBzdGVlcj86IG51bWJlciB9KSA9PiB2b2lkO1xuICBvbkNsaWNrU291bmQ6ICgpID0+IHZvaWQ7XG59XG5cbmNvbnN0IE1PREVTOiBHYW1lTW9kZUlkW10gPSBbJ2NhcmVlcicsICdmcmVlJywgJ3Bhc3NlbmdlcicsICdvZmZyb2FkJywgJ25pZ2h0JywgJ2Rhbmdlcm91cyddO1xuY29uc3QgV0VBVEhFUlM6IFdlYXRoZXJUeXBlW10gPSBbJ2NsZWFyJywgJ2Nsb3VkeScsICdmb2cnLCAnbGlnaHRfcmFpbicsICdoZWF2eV9yYWluJywgJ3Nub3cnXTtcbmNvbnN0IFRSQUZGSUNfTEVWRUxTOiBUcmFmZmljRGVuc2l0eVtdID0gWydvZmYnLCAnbG93JywgJ21lZGl1bScsICdoaWdoJ107XG5cbmV4cG9ydCBjbGFzcyBHYW1lVUkge1xuICBwcml2YXRlIGNiOiBVSUNhbGxiYWNrcztcbiAgcHJpdmF0ZSBzYXZlOiBTYXZlRGF0YTtcblxuICBwcml2YXRlIHRpdGxlT3ZlcmxheTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkT3ZlcmxheTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbW9kYWxPdmVybGF5OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBtb2RhbFRpdGxlOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBtb2RhbEJvZHk6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc3VsdE92ZXJsYXk6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHRvYXN0QmFubmVyOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzdGFydEJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBhY3RpdmVNb2RhbDogJ25vbmUnIHwgJ2dhcmFnZScgfCAncm91dGVzJyB8ICdzZXR0aW5ncycgfCAncGF1c2UnID0gJ25vbmUnO1xuICBwcml2YXRlIHRvYXN0VGltZXIgPSAwO1xuXG4gIHByaXZhdGUgc3RlZXJMZWZ0SGVsZCA9IGZhbHNlO1xuICBwcml2YXRlIHN0ZWVyUmlnaHRIZWxkID0gZmFsc2U7XG4gIHByaXZhdGUgd2hlZWxEcmFnZ2luZyA9IGZhbHNlO1xuICBwcml2YXRlIHdoZWVsQW5nbGUgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKHNhdmU6IFNhdmVEYXRhLCBjYjogVUlDYWxsYmFja3MpIHtcbiAgICB0aGlzLnNhdmUgPSBzYXZlO1xuICAgIHRoaXMuY2IgPSBjYjtcblxuICAgIHRoaXMudGl0bGVPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLW92ZXJsYXknKSE7XG4gICAgdGhpcy5odWRPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1vdmVybGF5JykhO1xuICAgIHRoaXMubW9kYWxPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21vZGFsLW92ZXJsYXknKSE7XG4gICAgdGhpcy5tb2RhbFRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21vZGFsLXRpdGxlJykhO1xuICAgIHRoaXMubW9kYWxCb2R5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21vZGFsLWJvZHknKSE7XG4gICAgdGhpcy5yZXN1bHRPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VsdC1vdmVybGF5JykhO1xuICAgIHRoaXMudG9hc3RCYW5uZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXRvYXN0JykhO1xuICAgIHRoaXMuc3RhcnRCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0YXJ0LWRyaXZlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgICB0aGlzLmJpbmRTdGF0aWNFdmVudHMoKTtcbiAgICB0aGlzLnJlZnJlc2hMb2NhbGl6YXRpb24oKTtcbiAgfVxuXG4gIHNldFJlYWR5KCk6IHZvaWQge1xuICAgIHRoaXMuc3RhcnRCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICB0aGlzLnN0YXJ0QnRuLnNldEF0dHJpYnV0ZSgnZGF0YS1nYXRlJywgJ3JlYWR5Jyk7XG4gICAgY29uc3QgbG9hZGluZ05vdGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbG9hZGluZy1zdGF0dXMnKTtcbiAgICBpZiAobG9hZGluZ05vdGUpIGxvYWRpbmdOb3RlLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gIH1cblxuICBzeW5jU2F2ZShzYXZlOiBTYXZlRGF0YSk6IHZvaWQge1xuICAgIHRoaXMuc2F2ZSA9IHNhdmU7XG4gICAgdGhpcy5yZWZyZXNoTG9jYWxpemF0aW9uKCk7XG4gICAgaWYgKHRoaXMuYWN0aXZlTW9kYWwgIT09ICdub25lJykge1xuICAgICAgdGhpcy5vcGVuTW9kYWwodGhpcy5hY3RpdmVNb2RhbCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBiaW5kU3RhdGljRXZlbnRzKCk6IHZvaWQge1xuICAgIHRoaXMuc3RhcnRCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgdGhpcy5jYi5vblN0YXJ0RHJpdmUoKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWRhaWx5LXJld2FyZCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2Iub25DbGlja1NvdW5kKCk7XG4gICAgICB0aGlzLmNiLm9uQ2xhaW1EYWlseSgpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tb3Blbi1nYXJhZ2UnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgdGhpcy5vcGVuTW9kYWwoJ2dhcmFnZScpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tb3Blbi1yb3V0ZXMnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgdGhpcy5vcGVuTW9kYWwoJ3JvdXRlcycpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tb3Blbi1zZXR0aW5ncycpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2Iub25DbGlja1NvdW5kKCk7XG4gICAgICB0aGlzLm9wZW5Nb2RhbCgnc2V0dGluZ3MnKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXRpdGxlLWxhbmcnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgdGhpcy5jYi5vbkNoYW5nZUxhbmcodGhpcy5zYXZlLnNldHRpbmdzLmxhbmcgPT09ICdlbicgPyAnbmUnIDogJ2VuJyk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW1vZGFsLWNsb3NlJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vbkNsaWNrU291bmQoKTtcbiAgICAgIHRoaXMuY2xvc2VNb2RhbCgpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1odWQtY2FtJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vbkNsaWNrU291bmQoKTtcbiAgICAgIHRoaXMuY2Iub25DeWNsZUNhbWVyYSgpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taHVkLWxhbmcnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgdGhpcy5jYi5vbkNoYW5nZUxhbmcodGhpcy5zYXZlLnNldHRpbmdzLmxhbmcgPT09ICdlbicgPyAnbmUnIDogJ2VuJyk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1odWQtbXV0ZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2Iub25Ub2dnbGVNdXRlKCk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1odWQtcGF1c2UnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgdGhpcy5jYi5vblBhdXNlVG9nZ2xlKCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWhvcm4nKSEuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgdGhpcy5jYi5vbkhvcm4oKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWxpZ2h0cycpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2Iub25DbGlja1NvdW5kKCk7XG4gICAgICB0aGlzLmNiLm9uVG9nZ2xlTGlnaHRzKCk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi13aXBlcnMnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgdGhpcy5jYi5vblRvZ2dsZVdpcGVycygpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taW5kLWwnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgdGhpcy5jYi5vblRvZ2dsZUluZGljYXRvcignbGVmdCcpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taW5kLXInKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgdGhpcy5jYi5vblRvZ2dsZUluZGljYXRvcigncmlnaHQnKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWRvb3InKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uVG9nZ2xlRG9vcigpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taGFuZGJyYWtlJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vbkNsaWNrU291bmQoKTtcbiAgICAgIHRoaXMuY2Iub25Ub2dnbGVIYW5kYnJha2UoKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWdlYXItdXAnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uU2hpZnRVcCgpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZ2Vhci1kb3duJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vblNoaWZ0RG93bigpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taHVkLXJlZnVlbCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2Iub25SZWZ1ZWxCdXMoKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWh1ZC1yZWNvdmVyJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vbkNsaWNrU291bmQoKTtcbiAgICAgIHRoaXMuY2Iub25SZWNvdmVyKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJpbmRIb2xkQnV0dG9uKCdidG4tZ2FzJywgKGRvd24pID0+IHRoaXMuY2Iub25Ub3VjaElucHV0Q2hhbmdlKHsgdGhyb3R0bGU6IGRvd24gPyAxIDogMCB9KSk7XG4gICAgdGhpcy5iaW5kSG9sZEJ1dHRvbignYnRuLWJyYWtlJywgKGRvd24pID0+IHRoaXMuY2Iub25Ub3VjaElucHV0Q2hhbmdlKHsgYnJha2U6IGRvd24gPyAxIDogMCB9KSk7XG4gICAgdGhpcy5iaW5kSG9sZEJ1dHRvbignYnRuLWNsdXRjaCcsIChkb3duKSA9PiB0aGlzLmNiLm9uVG91Y2hJbnB1dENoYW5nZSh7IGNsdXRjaDogZG93biA/IDEgOiAwIH0pKTtcbiAgICB0aGlzLmJpbmRIb2xkQnV0dG9uKCdidG4tc3RlZXItbCcsIChkb3duKSA9PiB7XG4gICAgICB0aGlzLnN0ZWVyTGVmdEhlbGQgPSBkb3duO1xuICAgICAgdGhpcy5lbWl0QnV0dG9uU3RlZXIoKTtcbiAgICB9KTtcbiAgICB0aGlzLmJpbmRIb2xkQnV0dG9uKCdidG4tc3RlZXItcicsIChkb3duKSA9PiB7XG4gICAgICB0aGlzLnN0ZWVyUmlnaHRIZWxkID0gZG93bjtcbiAgICAgIHRoaXMuZW1pdEJ1dHRvblN0ZWVyKCk7XG4gICAgfSk7XG5cbiAgICBjb25zdCB3aGVlbEVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RvdWNoLXN0ZWVyaW5nLXdoZWVsJykhO1xuICAgIGNvbnN0IHVwZGF0ZVdoZWVsRnJvbUV2ZW50ID0gKGU6IFBvaW50ZXJFdmVudCkgPT4ge1xuICAgICAgY29uc3QgcmVjdCA9IHdoZWVsRWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBjb25zdCBjeCA9IHJlY3QubGVmdCArIHJlY3Qud2lkdGggLyAyO1xuICAgICAgY29uc3Qgc2VucyA9IHRoaXMuc2F2ZS5zZXR0aW5ncy5zdGVlcmluZ1NlbnNpdGl2aXR5IHx8IDEuMDtcbiAgICAgIGNvbnN0IGR4ID0gKChlLmNsaWVudFggLSBjeCkgLyAocmVjdC53aWR0aCAqIDAuNDgpKSAqIHNlbnM7XG4gICAgICBjb25zdCBjbGFtcGVkID0gTWF0aC5tYXgoLTEsIE1hdGgubWluKDEsIGR4KSk7XG4gICAgICB0aGlzLndoZWVsQW5nbGUgPSBjbGFtcGVkICogMTE1O1xuICAgICAgd2hlZWxFbC5zdHlsZS50cmFuc2Zvcm0gPSBgcm90YXRlKCR7dGhpcy53aGVlbEFuZ2xlfWRlZylgO1xuICAgICAgdGhpcy5jYi5vblRvdWNoSW5wdXRDaGFuZ2UoeyBzdGVlcjogLWNsYW1wZWQgfSk7XG4gICAgfTtcbiAgICB3aGVlbEVsLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHRoaXMud2hlZWxEcmFnZ2luZyA9IHRydWU7XG4gICAgICB0cnkge1xuICAgICAgICB3aGVlbEVsLnNldFBvaW50ZXJDYXB0dXJlKGUucG9pbnRlcklkKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICAvKiBpZ25vcmUgc3ludGhldGljIHBvaW50ZXJJZCAqL1xuICAgICAgfVxuICAgICAgdXBkYXRlV2hlZWxGcm9tRXZlbnQoZSk7XG4gICAgfSk7XG4gICAgd2hlZWxFbC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gICAgICBpZiAoIXRoaXMud2hlZWxEcmFnZ2luZykgcmV0dXJuO1xuICAgICAgdXBkYXRlV2hlZWxGcm9tRXZlbnQoZSk7XG4gICAgfSk7XG4gICAgY29uc3QgZW5kV2hlZWwgPSAoKSA9PiB7XG4gICAgICB0aGlzLndoZWVsRHJhZ2dpbmcgPSBmYWxzZTtcbiAgICAgIHRoaXMud2hlZWxBbmdsZSA9IDA7XG4gICAgICB3aGVlbEVsLnN0eWxlLnRyYW5zZm9ybSA9ICdyb3RhdGUoMGRlZyknO1xuICAgICAgdGhpcy5jYi5vblRvdWNoSW5wdXRDaGFuZ2UoeyBzdGVlcjogMCB9KTtcbiAgICB9O1xuICAgIHdoZWVsRWwuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgZW5kV2hlZWwpO1xuICAgIHdoZWVsRWwuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIGVuZFdoZWVsKTtcbiAgICB3aGVlbEVsLmFkZEV2ZW50TGlzdGVuZXIoJ2xvc3Rwb2ludGVyY2FwdHVyZScsIGVuZFdoZWVsKTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmVzdWx0LXJlc3RhcnQnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgdGhpcy5jYi5vblJlc3RhcnQoKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJlc3VsdC1tZW51JykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vbkNsaWNrU291bmQoKTtcbiAgICAgIHRoaXMuY2Iub25NYWluTWVudSgpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kSG9sZEJ1dHRvbihpZDogc3RyaW5nLCBvbkNoYW5nZTogKGRvd246IGJvb2xlYW4pID0+IHZvaWQpOiB2b2lkIHtcbiAgICBjb25zdCBlbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGlkKSE7XG4gICAgbGV0IGFjdGl2ZVBvaW50ZXJJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gICAgY29uc3Qgc2V0RG93biA9IChkb3duOiBib29sZWFuKSA9PiB7XG4gICAgICBlbC5jbGFzc0xpc3QudG9nZ2xlKCdwcmVzc2VkJywgZG93bik7XG4gICAgICBvbkNoYW5nZShkb3duKTtcbiAgICB9O1xuICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGFjdGl2ZVBvaW50ZXJJZCA9IGUucG9pbnRlcklkO1xuICAgICAgdHJ5IHtcbiAgICAgICAgZWwuc2V0UG9pbnRlckNhcHR1cmUoZS5wb2ludGVySWQpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIC8qIGlnbm9yZSBzeW50aGV0aWMgcG9pbnRlcklkICovXG4gICAgICB9XG4gICAgICBzZXREb3duKHRydWUpO1xuICAgIH0pO1xuICAgIGNvbnN0IHJlbGVhc2UgPSAoZTogUG9pbnRlckV2ZW50KSA9PiB7XG4gICAgICBpZiAoYWN0aXZlUG9pbnRlcklkICE9PSBudWxsICYmIGUucG9pbnRlcklkICE9PSBhY3RpdmVQb2ludGVySWQpIHJldHVybjtcbiAgICAgIGFjdGl2ZVBvaW50ZXJJZCA9IG51bGw7XG4gICAgICBzZXREb3duKGZhbHNlKTtcbiAgICB9O1xuICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHJlbGVhc2UpO1xuICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCByZWxlYXNlKTtcbiAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdsb3N0cG9pbnRlcmNhcHR1cmUnLCAoKSA9PiB7XG4gICAgICBpZiAoYWN0aXZlUG9pbnRlcklkICE9PSBudWxsKSB7XG4gICAgICAgIGFjdGl2ZVBvaW50ZXJJZCA9IG51bGw7XG4gICAgICAgIHNldERvd24oZmFsc2UpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBlbWl0QnV0dG9uU3RlZXIoKTogdm9pZCB7XG4gICAgY29uc3Qgc3RlZXIgPSAodGhpcy5zdGVlckxlZnRIZWxkID8gMSA6IDApIC0gKHRoaXMuc3RlZXJSaWdodEhlbGQgPyAxIDogMCk7XG4gICAgdGhpcy5jYi5vblRvdWNoSW5wdXRDaGFuZ2UoeyBzdGVlciB9KTtcbiAgfVxuXG4gIHNob3dTY3JlZW4oc2NyZWVuOiAndGl0bGUnIHwgJ3BsYXlpbmcnIHwgJ2dhbWVvdmVyJyk6IHZvaWQge1xuICAgIHRoaXMudGl0bGVPdmVybGF5LnN0eWxlLmRpc3BsYXkgPSBzY3JlZW4gPT09ICd0aXRsZScgPyAnZmxleCcgOiAnbm9uZSc7XG4gICAgdGhpcy5odWRPdmVybGF5LnN0eWxlLmRpc3BsYXkgPSBzY3JlZW4gPT09ICdwbGF5aW5nJyA/ICdibG9jaycgOiAnbm9uZSc7XG4gICAgdGhpcy5yZXN1bHRPdmVybGF5LnN0eWxlLmRpc3BsYXkgPSBzY3JlZW4gPT09ICdnYW1lb3ZlcicgPyAnZmxleCcgOiAnbm9uZSc7XG4gICAgaWYgKHNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICB0aGlzLmNsb3NlTW9kYWwoKTtcbiAgICB9XG4gIH1cblxuICBzaG93UmVzdWx0KHdvbjogYm9vbGVhbiwgcmVhc29uS2V5OiBJMThuS2V5LCBlYXJuZWQ6IG51bWJlciwgc2F0aXNmYWN0aW9uOiBudW1iZXIsIHNhdEJvbnVzID0gMCk6IHZvaWQge1xuICAgIGNvbnN0IGxhbmcgPSB0aGlzLnNhdmUuc2V0dGluZ3MubGFuZztcbiAgICB0aGlzLnNob3dTY3JlZW4oJ2dhbWVvdmVyJyk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VsdC10aXRsZScpIS50ZXh0Q29udGVudCA9IHQobGFuZywgd29uID8gJ21pc3Npb25Db21wbGV0ZScgOiAnZ2FtZU92ZXInKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzdWx0LXJlYXNvbicpIS50ZXh0Q29udGVudCA9IHQobGFuZywgcmVhc29uS2V5KTtcbiAgICBjb25zdCBib251c1R4dCA9IHNhdEJvbnVzID4gMCA/IGAgKCske3QobGFuZywgJ3NhdEJvbnVzJyl9IE5QUiAke3NhdEJvbnVzLnRvTG9jYWxlU3RyaW5nKCl9KWAgOiAnJztcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzdWx0LWVhcm5lZCcpIS50ZXh0Q29udGVudCA9IGAke3QobGFuZywgJ2Vhcm5pbmdzJyl9OiBOUFIgJHtNYXRoLnJvdW5kKGVhcm5lZCkudG9Mb2NhbGVTdHJpbmcoKX0ke2JvbnVzVHh0fWA7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VsdC1zYXQnKSEudGV4dENvbnRlbnQgPSBgJHt0KGxhbmcsICdzYXRpc2ZhY3Rpb24nKX06ICR7TWF0aC5yb3VuZChzYXRpc2ZhY3Rpb24pfSVgO1xuICB9XG5cbiAgc2hvd1RvYXN0KHRleHQ6IHN0cmluZywgZHVyYXRpb24gPSAzLjIsIGlzV2FybmluZyA9IGZhbHNlKTogdm9pZCB7XG4gICAgdGhpcy50b2FzdEJhbm5lci50ZXh0Q29udGVudCA9IHRleHQ7XG4gICAgdGhpcy50b2FzdEJhbm5lci5jbGFzc05hbWUgPSBpc1dhcm5pbmcgPyAnaHVkLXRvYXN0IHdhcm4nIDogJ2h1ZC10b2FzdCc7XG4gICAgdGhpcy50b2FzdEJhbm5lci5zdHlsZS5vcGFjaXR5ID0gJzEnO1xuICAgIHRoaXMudG9hc3RUaW1lciA9IGR1cmF0aW9uO1xuICB9XG5cbiAgdGlja1RvYXN0KGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy50b2FzdFRpbWVyID4gMCkge1xuICAgICAgdGhpcy50b2FzdFRpbWVyIC09IGR0O1xuICAgICAgaWYgKHRoaXMudG9hc3RUaW1lciA8PSAwKSB7XG4gICAgICAgIHRoaXMudG9hc3RCYW5uZXIuc3R5bGUub3BhY2l0eSA9ICcwJztcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBvcGVuTW9kYWwoa2luZDogJ2dhcmFnZScgfCAncm91dGVzJyB8ICdzZXR0aW5ncycgfCAncGF1c2UnKTogdm9pZCB7XG4gICAgdGhpcy5hY3RpdmVNb2RhbCA9IGtpbmQ7XG4gICAgdGhpcy5tb2RhbE92ZXJsYXkuc3R5bGUuZGlzcGxheSA9ICdmbGV4JztcbiAgICBjb25zdCBsYW5nID0gdGhpcy5zYXZlLnNldHRpbmdzLmxhbmc7XG5cbiAgICBpZiAoa2luZCA9PT0gJ2dhcmFnZScpIHtcbiAgICAgIHRoaXMubW9kYWxUaXRsZS50ZXh0Q29udGVudCA9IGAke3QobGFuZywgJ2dhcmFnZScpfSBcdTIwMTQgTlBSICR7TWF0aC5yb3VuZCh0aGlzLnNhdmUubW9uZXkpLnRvTG9jYWxlU3RyaW5nKCl9YDtcbiAgICAgIHRoaXMucmVuZGVyR2FyYWdlQm9keSgpO1xuICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ3JvdXRlcycpIHtcbiAgICAgIHRoaXMubW9kYWxUaXRsZS50ZXh0Q29udGVudCA9IGAke3QobGFuZywgJ3NlbGVjdFJvdXRlJyl9IFx1MjAxNCBOUFIgJHtNYXRoLnJvdW5kKHRoaXMuc2F2ZS5tb25leSkudG9Mb2NhbGVTdHJpbmcoKX1gO1xuICAgICAgdGhpcy5yZW5kZXJSb3V0ZXNCb2R5KCk7XG4gICAgfSBlbHNlIGlmIChraW5kID09PSAnc2V0dGluZ3MnKSB7XG4gICAgICB0aGlzLm1vZGFsVGl0bGUudGV4dENvbnRlbnQgPSB0KGxhbmcsICdzZXR0aW5ncycpO1xuICAgICAgdGhpcy5yZW5kZXJTZXR0aW5nc0JvZHkoKTtcbiAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdwYXVzZScpIHtcbiAgICAgIHRoaXMubW9kYWxUaXRsZS50ZXh0Q29udGVudCA9IHQobGFuZywgJ3RpdGxlJyk7XG4gICAgICB0aGlzLnJlbmRlclBhdXNlQm9keSgpO1xuICAgIH1cbiAgfVxuXG4gIGNsb3NlTW9kYWwoKTogdm9pZCB7XG4gICAgdGhpcy5hY3RpdmVNb2RhbCA9ICdub25lJztcbiAgICB0aGlzLm1vZGFsT3ZlcmxheS5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xuICB9XG5cbiAgaXNNb2RhbE9wZW4oKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuYWN0aXZlTW9kYWwgIT09ICdub25lJztcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyR2FyYWdlQm9keSgpOiB2b2lkIHtcbiAgICBjb25zdCBsYW5nID0gdGhpcy5zYXZlLnNldHRpbmdzLmxhbmc7XG4gICAgY29uc3QgYWN0aXZlQnVzID0gQlVTX0ZMRUVULmZpbmQoKGIpID0+IGIuaWQgPT09IHRoaXMuc2F2ZS5zZWxlY3RlZEJ1c0lkKSA/PyBCVVNfRkxFRVRbMF07XG4gICAgY29uc3QgdXBnID0gdGhpcy5zYXZlLnVwZ3JhZGVzW2FjdGl2ZUJ1cy5pZF0gPz8ge1xuICAgICAgZW5naW5lTGV2ZWw6IDEsXG4gICAgICBzdXNwZW5zaW9uTGV2ZWw6IDEsXG4gICAgICBwYWludENvbG9yOiBhY3RpdmVCdXMuZGVmYXVsdENvbG9yLFxuICAgICAgdHJpbUNvbG9yOiBhY3RpdmVCdXMudHJpbUNvbG9yLFxuICAgIH07XG5cbiAgICBjb25zdCBlbmdDb3N0ID0gdXBnLmVuZ2luZUxldmVsICogMTIwMDtcbiAgICBjb25zdCBzdXNwQ29zdCA9IHVwZy5zdXNwZW5zaW9uTGV2ZWwgKiAxMDAwO1xuXG4gICAgdGhpcy5tb2RhbEJvZHkuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cImdhcmFnZS1ncmlkXCI+XG4gICAgICAgICR7QlVTX0ZMRUVULm1hcCgoYikgPT4ge1xuICAgICAgICAgIGNvbnN0IG93bmVkID0gdGhpcy5zYXZlLm93bmVkQnVzZXMuaW5jbHVkZXMoYi5pZCk7XG4gICAgICAgICAgY29uc3Qgc2VsZWN0ZWQgPSB0aGlzLnNhdmUuc2VsZWN0ZWRCdXNJZCA9PT0gYi5pZDtcbiAgICAgICAgICByZXR1cm4gYFxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImNhcmQgJHtzZWxlY3RlZCA/ICdhY3RpdmUnIDogJyd9XCI+XG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJjYXJkLWJyYW5kXCI+JHtiLmJyYW5kfTwvZGl2PlxuICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiY2FyZC10aXRsZVwiPiR7bGFuZyA9PT0gJ25lJyA/IGIubmFtZU5lIDogYi5uYW1lRW59PC9kaXY+XG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJjYXJkLWRlc2NcIj4ke2xhbmcgPT09ICduZScgPyBiLmRlc2NOZSA6IGIuZGVzY0VufTwvZGl2PlxuICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiY2FyZC1zdGF0c1wiPlxuICAgICAgICAgICAgICAgIDxzcGFuPiR7dChsYW5nLCAnY2FwYWNpdHknKX06ICR7Yi5jYXBhY2l0eX08L3NwYW4+XG4gICAgICAgICAgICAgICAgPHNwYW4+JHt0KGxhbmcsICd0b3JxdWUnKX06ICR7Yi5tYXhUb3JxdWV9PC9zcGFuPlxuICAgICAgICAgICAgICAgIDxzcGFuPiR7dChsYW5nLCAnb2Zmcm9hZCcpfTogJHtNYXRoLnJvdW5kKGIub2Zmcm9hZEdyaXAgKiAxMDApfSU8L3NwYW4+XG4gICAgICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuLXNtYWxsICR7c2VsZWN0ZWQgPyAnYnRuLWFjdGl2ZScgOiBvd25lZCA/ICdidG4tc2Vjb25kYXJ5JyA6ICdidG4tcHJpbWFyeSd9XCIgZGF0YS1idXMtYWN0PVwiJHtvd25lZCA/ICdzZWxlY3QnIDogJ2J1eSd9XCIgZGF0YS1idXMtaWQ9XCIke2IuaWR9XCI+XG4gICAgICAgICAgICAgICAgJHtzZWxlY3RlZCA/IHQobGFuZywgJ3NlbGVjdGVkJykgOiBvd25lZCA/IHQobGFuZywgJ3NlbGVjdCcpIDogYCR7dChsYW5nLCAnYnV5Jyl9IChOUFIgJHtiLnByaWNlLnRvTG9jYWxlU3RyaW5nKCl9KWB9XG4gICAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgYDtcbiAgICAgICAgfSkuam9pbignJyl9XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJ1cGdyYWRlLWJhclwiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwidXBncmFkZS1jb2xcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwidXBncmFkZS1sYWJlbFwiPiR7dChsYW5nLCAncGFpbnRDb2xvcicpfTwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzd2F0Y2gtcm93XCI+XG4gICAgICAgICAgICAke1BBSU5UX1NXQVRDSEVTLm1hcChcbiAgICAgICAgICAgICAgKHMpID0+XG4gICAgICAgICAgICAgICAgYDxidXR0b24gY2xhc3M9XCJzd2F0Y2ggJHt1cGcucGFpbnRDb2xvciA9PT0gcy5oZXggPyAnYWN0aXZlJyA6ICcnfVwiIHN0eWxlPVwiYmFja2dyb3VuZDoke3MuaGV4fVwiIHRpdGxlPVwiJHtzLm5hbWV9XCIgZGF0YS1wYWludD1cIiR7cy5oZXh9XCI+PC9idXR0b24+YFxuICAgICAgICAgICAgKS5qb2luKCcnKX1cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJ1cGdyYWRlLWNvbCBhY3Rpb25zXCI+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1zbWFsbCBidG4tc2Vjb25kYXJ5XCIgaWQ9XCJidG4tdXBnLWVuZ1wiICR7dXBnLmVuZ2luZUxldmVsID49IDQgPyAnZGlzYWJsZWQnIDogJyd9PlxuICAgICAgICAgICAgJHt0KGxhbmcsICd1cGdyYWRlRW5naW5lJyl9IEx2LiR7dXBnLmVuZ2luZUxldmVsfS80ICR7dXBnLmVuZ2luZUxldmVsIDwgNCA/IGAoTlBSICR7ZW5nQ29zdH0pYCA6ICdNQVgnfVxuICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJidG4tc21hbGwgYnRuLXNlY29uZGFyeVwiIGlkPVwiYnRuLXVwZy1zdXNwXCIgJHt1cGcuc3VzcGVuc2lvbkxldmVsID49IDQgPyAnZGlzYWJsZWQnIDogJyd9PlxuICAgICAgICAgICAgJHt0KGxhbmcsICd1cGdyYWRlU3VzcCcpfSBMdi4ke3VwZy5zdXNwZW5zaW9uTGV2ZWx9LzQgJHt1cGcuc3VzcGVuc2lvbkxldmVsIDwgNCA/IGAoTlBSICR7c3VzcENvc3R9KWAgOiAnTUFYJ31cbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuLXNtYWxsIGJ0bi1zZWNvbmRhcnlcIiBpZD1cImJ0bi1nYXJhZ2UtcmVwYWlyXCI+JHt0KGxhbmcsICdyZXBhaXInKX0gKE5QUiAzMDApPC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1zbWFsbCBidG4tc2Vjb25kYXJ5XCIgaWQ9XCJidG4tZ2FyYWdlLXJlZnVlbFwiPiR7dChsYW5nLCAncmVmdWVsJyl9IChOUFIgMjAwKTwvYnV0dG9uPlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgIGA7XG5cbiAgICB0aGlzLm1vZGFsQm9keS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtYnVzLWlkXScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgICBjb25zdCBpZCA9IGJ0bi5kYXRhc2V0LmJ1c0lkITtcbiAgICAgICAgaWYgKGJ0bi5kYXRhc2V0LmJ1c0FjdCA9PT0gJ2J1eScpIHRoaXMuY2Iub25CdXlCdXMoaWQpO1xuICAgICAgICBlbHNlIHRoaXMuY2Iub25TZWxlY3RCdXMoaWQpO1xuICAgICAgfSk7XG4gICAgfSk7XG4gICAgdGhpcy5tb2RhbEJvZHkucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLXBhaW50XScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgICB0aGlzLmNiLm9uUGFpbnRCdXMoYnRuLmRhdGFzZXQucGFpbnQhKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tdXBnLWVuZycpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2Iub25DbGlja1NvdW5kKCk7XG4gICAgICB0aGlzLmNiLm9uVXBncmFkZUVuZ2luZSgpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tdXBnLXN1c3AnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgdGhpcy5jYi5vblVwZ3JhZGVTdXNwKCk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1nYXJhZ2UtcmVwYWlyJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vbkNsaWNrU291bmQoKTtcbiAgICAgIHRoaXMuY2Iub25SZXBhaXJCdXMoKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWdhcmFnZS1yZWZ1ZWwnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgdGhpcy5jYi5vblJlZnVlbEJ1cygpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJSb3V0ZXNCb2R5KCk6IHZvaWQge1xuICAgIGNvbnN0IGxhbmcgPSB0aGlzLnNhdmUuc2V0dGluZ3MubGFuZztcbiAgICB0aGlzLm1vZGFsQm9keS5pbm5lckhUTUwgPSBgXG4gICAgICA8ZGl2IGNsYXNzPVwibW9kZS1waWxsc1wiPlxuICAgICAgICAke01PREVTLm1hcChcbiAgICAgICAgICAobSkgPT4gYFxuICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJwaWxsLWJ0biAke3RoaXMuc2F2ZS5zZWxlY3RlZE1vZGVJZCA9PT0gbSA/ICdhY3RpdmUnIDogJyd9XCIgZGF0YS1tb2RlPVwiJHttfVwiPlxuICAgICAgICAgICAgJHt0KGxhbmcsIGBtb2RlXyR7bX1gIGFzIEkxOG5LZXkpfVxuICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICBgXG4gICAgICAgICkuam9pbignJyl9XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJnYXJhZ2UtZ3JpZFwiPlxuICAgICAgICAke1JPVVRFUy5tYXAoKHIpID0+IHtcbiAgICAgICAgICBjb25zdCB1bmxvY2tlZCA9IHRoaXMuc2F2ZS51bmxvY2tlZFJvdXRlcy5pbmNsdWRlcyhyLmlkKTtcbiAgICAgICAgICBjb25zdCBzZWxlY3RlZCA9IHRoaXMuc2F2ZS5zZWxlY3RlZFJvdXRlSWQgPT09IHIuaWQ7XG4gICAgICAgICAgY29uc3Qgc3RhcnMgPSAnXHUyNjA1Jy5yZXBlYXQoci5kaWZmaWN1bHR5KSArICdcdTI2MDYnLnJlcGVhdCg1IC0gci5kaWZmaWN1bHR5KTtcbiAgICAgICAgICByZXR1cm4gYFxuICAgICAgICAgICAgPGRpdiBjbGFzcz1cImNhcmQgJHtzZWxlY3RlZCA/ICdhY3RpdmUnIDogJyd9XCI+XG4gICAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJjYXJkLWJyYW5kXCI+JHtzdGFyc30gXHUwMEI3ICR7KHIuZGlzdGFuY2VNIC8gMTAwMCkudG9GaXhlZCgxKX0gS008L2Rpdj5cbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImNhcmQtdGl0bGVcIj4ke2xhbmcgPT09ICduZScgPyByLm5hbWVOZSA6IHIubmFtZUVufTwvZGl2PlxuICAgICAgICAgICAgICA8ZGl2IGNsYXNzPVwiY2FyZC1kZXNjXCI+JHtsYW5nID09PSAnbmUnID8gci5kZXNjTmUgOiByLmRlc2NFbn08L2Rpdj5cbiAgICAgICAgICAgICAgPGRpdiBjbGFzcz1cImNhcmQtc3RhdHNcIj5cbiAgICAgICAgICAgICAgICA8c3Bhbj4ke3QobGFuZywgJ3N0b3BzJyl9OiAke3Iuc3RvcHN9PC9zcGFuPlxuICAgICAgICAgICAgICAgIDxzcGFuPk5QUiAke3IuYmFzZVJld2FyZC50b0xvY2FsZVN0cmluZygpfTwvc3Bhbj5cbiAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJidG4tc21hbGwgJHtzZWxlY3RlZCA/ICdidG4tYWN0aXZlJyA6IHVubG9ja2VkID8gJ2J0bi1zZWNvbmRhcnknIDogJ2J0bi1wcmltYXJ5J31cIiBkYXRhLXJvdXRlLWFjdD1cIiR7dW5sb2NrZWQgPyAnc2VsZWN0JyA6ICd1bmxvY2snfVwiIGRhdGEtcm91dGUtaWQ9XCIke3IuaWR9XCI+XG4gICAgICAgICAgICAgICAgJHtzZWxlY3RlZCA/IHQobGFuZywgJ3NlbGVjdGVkJykgOiB1bmxvY2tlZCA/IHQobGFuZywgJ3NlbGVjdCcpIDogYCR7dChsYW5nLCAndW5sb2NrJyl9IChOUFIgJHtyLnVubG9ja0Nvc3QudG9Mb2NhbGVTdHJpbmcoKX0pYH1cbiAgICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICBgO1xuICAgICAgICB9KS5qb2luKCcnKX1cbiAgICAgIDwvZGl2PlxuICAgIGA7XG5cbiAgICB0aGlzLm1vZGFsQm9keS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtbW9kZV0nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5jYi5vbkNsaWNrU291bmQoKTtcbiAgICAgICAgdGhpcy5jYi5vblNlbGVjdE1vZGUoYnRuLmRhdGFzZXQubW9kZSBhcyBHYW1lTW9kZUlkKTtcbiAgICAgIH0pO1xuICAgIH0pO1xuICAgIHRoaXMubW9kYWxCb2R5LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdbZGF0YS1yb3V0ZS1pZF0nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5jYi5vbkNsaWNrU291bmQoKTtcbiAgICAgICAgY29uc3QgaWQgPSBidG4uZGF0YXNldC5yb3V0ZUlkITtcbiAgICAgICAgaWYgKGJ0bi5kYXRhc2V0LnJvdXRlQWN0ID09PSAndW5sb2NrJykgdGhpcy5jYi5vblVubG9ja1JvdXRlKGlkKTtcbiAgICAgICAgZWxzZSB0aGlzLmNiLm9uU2VsZWN0Um91dGUoaWQpO1xuICAgICAgfSk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclNldHRpbmdzQm9keSgpOiB2b2lkIHtcbiAgICBjb25zdCBzID0gdGhpcy5zYXZlLnNldHRpbmdzO1xuICAgIGNvbnN0IGxhbmcgPSBzLmxhbmc7XG4gICAgdGhpcy5tb2RhbEJvZHkuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cInNldHRpbmdzLWxpc3RcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInNldHRpbmctcm93XCI+XG4gICAgICAgICAgPHNwYW4+JHt0KGxhbmcsICdsYW5nTGFiZWwnKX08L3NwYW4+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ0bi1ncm91cFwiPlxuICAgICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cInBpbGwtYnRuICR7cy5sYW5nID09PSAnbmUnID8gJ2FjdGl2ZScgOiAnJ31cIiBkYXRhLXNldC1sYW5nPVwibmVcIj5cdTA5MjhcdTA5NDdcdTA5MkFcdTA5M0VcdTA5MzJcdTA5NDA8L2J1dHRvbj5cbiAgICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJwaWxsLWJ0biAke3MubGFuZyA9PT0gJ2VuJyA/ICdhY3RpdmUnIDogJyd9XCIgZGF0YS1zZXQtbGFuZz1cImVuXCI+RW5nbGlzaDwvYnV0dG9uPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInNldHRpbmctcm93XCI+XG4gICAgICAgICAgPHNwYW4+JHt0KGxhbmcsICdncmFwaGljc0xhYmVsJyl9PC9zcGFuPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJidG4tZ3JvdXBcIj5cbiAgICAgICAgICAgICR7KFsnbG93JywgJ21lZGl1bScsICdoaWdoJywgJ3VsdHJhJ10gYXMgR3JhcGhpY3NQcmVzZXRbXSlcbiAgICAgICAgICAgICAgLm1hcChcbiAgICAgICAgICAgICAgICAoZykgPT4gYDxidXR0b24gY2xhc3M9XCJwaWxsLWJ0biAke3MuZ3JhcGhpY3MgPT09IGcgPyAnYWN0aXZlJyA6ICcnfVwiIGRhdGEtc2V0LWdmeD1cIiR7Z31cIj4ke2cudG9VcHBlckNhc2UoKX08L2J1dHRvbj5gXG4gICAgICAgICAgICAgIClcbiAgICAgICAgICAgICAgLmpvaW4oJycpfVxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInNldHRpbmctcm93XCI+XG4gICAgICAgICAgPHNwYW4+JHt0KGxhbmcsICdmcHNMYWJlbCcpfTwvc3Bhbj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnRuLWdyb3VwXCI+XG4gICAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwicGlsbC1idG4gJHtzLmZwc0NhcCA9PT0gMzAgPyAnYWN0aXZlJyA6ICcnfVwiIGRhdGEtc2V0LWZwcz1cIjMwXCI+MzAgRlBTPC9idXR0b24+XG4gICAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwicGlsbC1idG4gJHtzLmZwc0NhcCA9PT0gNjAgPyAnYWN0aXZlJyA6ICcnfVwiIGRhdGEtc2V0LWZwcz1cIjYwXCI+NjAgRlBTPC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwic2V0dGluZy1yb3dcIj5cbiAgICAgICAgICA8c3Bhbj4ke3QobGFuZywgJ2JhdHRlcnlMYWJlbCcpfTwvc3Bhbj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnRuLWdyb3VwXCI+XG4gICAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwicGlsbC1idG4gJHtzLmJhdHRlcnlTYXZlciA/ICdhY3RpdmUnIDogJyd9XCIgZGF0YS1zZXQtYmF0dD1cIjFcIj4ke3QobGFuZywgJ29uJyl9PC9idXR0b24+XG4gICAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwicGlsbC1idG4gJHshcy5iYXR0ZXJ5U2F2ZXIgPyAnYWN0aXZlJyA6ICcnfVwiIGRhdGEtc2V0LWJhdHQ9XCIwXCI+JHt0KGxhbmcsICdvZmYnKX08L2J1dHRvbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJzZXR0aW5nLXJvd1wiPlxuICAgICAgICAgIDxzcGFuPiR7dChsYW5nLCAndHJhbnNMYWJlbCcpfTwvc3Bhbj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnRuLWdyb3VwXCI+XG4gICAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwicGlsbC1idG4gJHtzLnRyYW5zbWlzc2lvbiA9PT0gJ2F1dG8nID8gJ2FjdGl2ZScgOiAnJ31cIiBkYXRhLXNldC10cmFucz1cImF1dG9cIj4ke3QobGFuZywgJ2F1dG8nKX08L2J1dHRvbj5cbiAgICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJwaWxsLWJ0biAke3MudHJhbnNtaXNzaW9uID09PSAnbWFudWFsJyA/ICdhY3RpdmUnIDogJyd9XCIgZGF0YS1zZXQtdHJhbnM9XCJtYW51YWxcIj4ke3QobGFuZywgJ21hbnVhbCcpfTwvYnV0dG9uPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInNldHRpbmctcm93XCI+XG4gICAgICAgICAgPHNwYW4+JHt0KGxhbmcsICdzdGVlckxhYmVsJyl9PC9zcGFuPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJidG4tZ3JvdXBcIj5cbiAgICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJwaWxsLWJ0biAke3Muc3RlZXJpbmdUeXBlID09PSAnYnV0dG9ucycgPyAnYWN0aXZlJyA6ICcnfVwiIGRhdGEtc2V0LXN0ZWVyPVwiYnV0dG9uc1wiPiR7dChsYW5nLCAnYnV0dG9ucycpfTwvYnV0dG9uPlxuICAgICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cInBpbGwtYnRuICR7cy5zdGVlcmluZ1R5cGUgPT09ICd3aGVlbCcgPyAnYWN0aXZlJyA6ICcnfVwiIGRhdGEtc2V0LXN0ZWVyPVwid2hlZWxcIj4ke3QobGFuZywgJ3doZWVsJyl9PC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwic2V0dGluZy1yb3dcIj5cbiAgICAgICAgICA8c3Bhbj4ke3QobGFuZywgJ3N0ZWVyU2Vuc0xhYmVsJyl9OiA8c3Ryb25nIGlkPVwibGJsLXN0ZWVyLXNlbnNcIj4ke3Muc3RlZXJpbmdTZW5zaXRpdml0eS50b0ZpeGVkKDEpfXg8L3N0cm9uZz48L3NwYW4+XG4gICAgICAgICAgPGlucHV0IHR5cGU9XCJyYW5nZVwiIGlkPVwicm5nLXN0ZWVyLXNlbnNcIiBtaW49XCIwLjVcIiBtYXg9XCIyLjBcIiBzdGVwPVwiMC4xXCIgdmFsdWU9XCIke3Muc3RlZXJpbmdTZW5zaXRpdml0eS50b0ZpeGVkKDEpfVwiIC8+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwic2V0dGluZy1yb3dcIj5cbiAgICAgICAgICA8c3Bhbj4ke3QobGFuZywgJ2NhbVNlbnNMYWJlbCcpfTogPHN0cm9uZyBpZD1cImxibC1jYW0tc2Vuc1wiPiR7cy5jYW1lcmFTZW5zaXRpdml0eS50b0ZpeGVkKDEpfXg8L3N0cm9uZz48L3NwYW4+XG4gICAgICAgICAgPGlucHV0IHR5cGU9XCJyYW5nZVwiIGlkPVwicm5nLWNhbS1zZW5zXCIgbWluPVwiMC41XCIgbWF4PVwiMi4wXCIgc3RlcD1cIjAuMVwiIHZhbHVlPVwiJHtzLmNhbWVyYVNlbnNpdGl2aXR5LnRvRml4ZWQoMSl9XCIgLz5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJzZXR0aW5nLXJvd1wiPlxuICAgICAgICAgIDxzcGFuPiR7dChsYW5nLCAnY2FtRm92TGFiZWwnKX06IDxzdHJvbmcgaWQ9XCJsYmwtY2FtLWZvdlwiPiR7TWF0aC5yb3VuZChzLmNhbWVyYUZvdil9XHUwMEIwPC9zdHJvbmc+PC9zcGFuPlxuICAgICAgICAgIDxpbnB1dCB0eXBlPVwicmFuZ2VcIiBpZD1cInJuZy1jYW0tZm92XCIgbWluPVwiNTBcIiBtYXg9XCI4NVwiIHN0ZXA9XCIxXCIgdmFsdWU9XCIke01hdGgucm91bmQocy5jYW1lcmFGb3YpfVwiIC8+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwic2V0dGluZy1yb3dcIj5cbiAgICAgICAgICA8c3Bhbj4ke3QobGFuZywgJ3RyYWZmaWNMYWJlbCcpfTwvc3Bhbj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiYnRuLWdyb3VwXCI+XG4gICAgICAgICAgICAke1RSQUZGSUNfTEVWRUxTLm1hcChcbiAgICAgICAgICAgICAgKGQpID0+IGA8YnV0dG9uIGNsYXNzPVwicGlsbC1idG4gJHtzLnRyYWZmaWNEZW5zaXR5ID09PSBkID8gJ2FjdGl2ZScgOiAnJ31cIiBkYXRhLXNldC10cmFmZmljPVwiJHtkfVwiPiR7dChsYW5nLCBgdHJhZmZpY18ke2R9YCBhcyBJMThuS2V5KX08L2J1dHRvbj5gXG4gICAgICAgICAgICApLmpvaW4oJycpfVxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInNldHRpbmctcm93XCI+XG4gICAgICAgICAgPHNwYW4+JHt0KGxhbmcsICd3ZWF0aGVyTGFiZWwnKX08L3NwYW4+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ0bi1ncm91cFwiPlxuICAgICAgICAgICAgJHtXRUFUSEVSUy5tYXAoXG4gICAgICAgICAgICAgICh3KSA9PlxuICAgICAgICAgICAgICAgIGA8YnV0dG9uIGNsYXNzPVwicGlsbC1idG4gJHtzLndlYXRoZXIgPT09IHcgPyAnYWN0aXZlJyA6ICcnfVwiIGRhdGEtc2V0LXdlYXRoZXI9XCIke3d9XCI+JHt0KGxhbmcsIGB3ZWF0aGVyXyR7d31gIGFzIEkxOG5LZXkpfTwvYnV0dG9uPmBcbiAgICAgICAgICAgICkuam9pbignJyl9XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwic2V0dGluZy1yb3dcIj5cbiAgICAgICAgICA8c3Bhbj4ke3QobGFuZywgJ3RpbWVMYWJlbCcpfTogPHN0cm9uZyBpZD1cImxibC10aW1lLXZhbFwiPiR7TWF0aC5mbG9vcihzLnRpbWVPZkRheSl9OjAwPC9zdHJvbmc+PC9zcGFuPlxuICAgICAgICAgIDxpbnB1dCB0eXBlPVwicmFuZ2VcIiBpZD1cInJuZy10aW1lXCIgbWluPVwiMFwiIG1heD1cIjIzXCIgc3RlcD1cIjFcIiB2YWx1ZT1cIiR7TWF0aC5mbG9vcihzLnRpbWVPZkRheSl9XCIgLz5cbiAgICAgICAgPC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICBgO1xuXG4gICAgdGhpcy5tb2RhbEJvZHkucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLXNldC1sYW5nXScpLmZvckVhY2goKGIpID0+XG4gICAgICBiLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5jYi5vbkNoYW5nZUxhbmcoYi5kYXRhc2V0LnNldExhbmcgYXMgTGFuZ0NvZGUpKVxuICAgICk7XG4gICAgdGhpcy5tb2RhbEJvZHkucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLXNldC1nZnhdJykuZm9yRWFjaCgoYikgPT5cbiAgICAgIGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmNiLm9uQ2hhbmdlR3JhcGhpY3MoYi5kYXRhc2V0LnNldEdmeCBhcyBHcmFwaGljc1ByZXNldCkpXG4gICAgKTtcbiAgICB0aGlzLm1vZGFsQm9keS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtc2V0LWZwc10nKS5mb3JFYWNoKChiKSA9PlxuICAgICAgYi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2Iub25DaGFuZ2VGcHMoTnVtYmVyKGIuZGF0YXNldC5zZXRGcHMpIGFzIDMwIHwgNjApKVxuICAgICk7XG4gICAgdGhpcy5tb2RhbEJvZHkucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLXNldC1iYXR0XScpLmZvckVhY2goKGIpID0+XG4gICAgICBiLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5jYi5vbkNoYW5nZUJhdHRlcnlTYXZlcihiLmRhdGFzZXQuc2V0QmF0dCA9PT0gJzEnKSlcbiAgICApO1xuICAgIHRoaXMubW9kYWxCb2R5LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdbZGF0YS1zZXQtdHJhbnNdJykuZm9yRWFjaCgoYikgPT5cbiAgICAgIGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmNiLm9uQ2hhbmdlVHJhbnNtaXNzaW9uKGIuZGF0YXNldC5zZXRUcmFucyBhcyAnYXV0bycgfCAnbWFudWFsJykpXG4gICAgKTtcbiAgICB0aGlzLm1vZGFsQm9keS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtc2V0LXN0ZWVyXScpLmZvckVhY2goKGIpID0+XG4gICAgICBiLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5jYi5vbkNoYW5nZVN0ZWVyaW5nVHlwZShiLmRhdGFzZXQuc2V0U3RlZXIgYXMgJ2J1dHRvbnMnIHwgJ3doZWVsJykpXG4gICAgKTtcbiAgICB0aGlzLm1vZGFsQm9keS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtc2V0LXRyYWZmaWNdJykuZm9yRWFjaCgoYikgPT5cbiAgICAgIGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmNiLm9uQ2hhbmdlVHJhZmZpY0RlbnNpdHkoYi5kYXRhc2V0LnNldFRyYWZmaWMgYXMgVHJhZmZpY0RlbnNpdHkpKVxuICAgICk7XG4gICAgdGhpcy5tb2RhbEJvZHkucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ1tkYXRhLXNldC13ZWF0aGVyXScpLmZvckVhY2goKGIpID0+XG4gICAgICBiLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5jYi5vbkNoYW5nZVdlYXRoZXIoYi5kYXRhc2V0LnNldFdlYXRoZXIgYXMgV2VhdGhlclR5cGUpKVxuICAgICk7XG5cbiAgICBjb25zdCBybmdTdGVlciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdybmctc3RlZXItc2VucycpIGFzIEhUTUxJbnB1dEVsZW1lbnQgfCBudWxsO1xuICAgIHJuZ1N0ZWVyPy5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgIGNvbnN0IHYgPSBOdW1iZXIocm5nU3RlZXIudmFsdWUpO1xuICAgICAgY29uc3QgbGJsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xibC1zdGVlci1zZW5zJyk7XG4gICAgICBpZiAobGJsKSBsYmwudGV4dENvbnRlbnQgPSBgJHt2LnRvRml4ZWQoMSl9eGA7XG4gICAgICB0aGlzLmNiLm9uQ2hhbmdlU3RlZXJpbmdTZW5zKHYpO1xuICAgIH0pO1xuICAgIGNvbnN0IHJuZ0NhbSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdybmctY2FtLXNlbnMnKSBhcyBIVE1MSW5wdXRFbGVtZW50IHwgbnVsbDtcbiAgICBybmdDYW0/LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgY29uc3QgdiA9IE51bWJlcihybmdDYW0udmFsdWUpO1xuICAgICAgY29uc3QgbGJsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xibC1jYW0tc2VucycpO1xuICAgICAgaWYgKGxibCkgbGJsLnRleHRDb250ZW50ID0gYCR7di50b0ZpeGVkKDEpfXhgO1xuICAgICAgdGhpcy5jYi5vbkNoYW5nZUNhbWVyYVNlbnModik7XG4gICAgfSk7XG4gICAgY29uc3Qgcm5nRm92ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JuZy1jYW0tZm92JykgYXMgSFRNTElucHV0RWxlbWVudCB8IG51bGw7XG4gICAgcm5nRm92Py5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgIGNvbnN0IHYgPSBOdW1iZXIocm5nRm92LnZhbHVlKTtcbiAgICAgIGNvbnN0IGxibCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsYmwtY2FtLWZvdicpO1xuICAgICAgaWYgKGxibCkgbGJsLnRleHRDb250ZW50ID0gYCR7TWF0aC5yb3VuZCh2KX1cdTAwQjBgO1xuICAgICAgdGhpcy5jYi5vbkNoYW5nZUNhbWVyYUZvdih2KTtcbiAgICB9KTtcbiAgICBjb25zdCBybmcgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncm5nLXRpbWUnKSBhcyBIVE1MSW5wdXRFbGVtZW50IHwgbnVsbDtcbiAgICBybmc/LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgY29uc3QgaCA9IE51bWJlcihybmcudmFsdWUpO1xuICAgICAgY29uc3QgbGJsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xibC10aW1lLXZhbCcpO1xuICAgICAgaWYgKGxibCkgbGJsLnRleHRDb250ZW50ID0gYCR7aH06MDBgO1xuICAgICAgdGhpcy5jYi5vbkNoYW5nZVRpbWUoaCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclBhdXNlQm9keSgpOiB2b2lkIHtcbiAgICBjb25zdCBsYW5nID0gdGhpcy5zYXZlLnNldHRpbmdzLmxhbmc7XG4gICAgdGhpcy5tb2RhbEJvZHkuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cInBhdXNlLWFjdGlvbnNcIj5cbiAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1wcmltYXJ5XCIgaWQ9XCJidG4tcGF1c2UtcmVzdW1lXCI+JHt0KGxhbmcsICdyZXN1bWUnKX08L2J1dHRvbj5cbiAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1zZWNvbmRhcnlcIiBpZD1cImJ0bi1wYXVzZS1zZXR0aW5nc1wiPiR7dChsYW5nLCAnc2V0dGluZ3MnKX08L2J1dHRvbj5cbiAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1zZWNvbmRhcnlcIiBpZD1cImJ0bi1wYXVzZS1yZXN0YXJ0XCI+JHt0KGxhbmcsICdyZXN0YXJ0Jyl9PC9idXR0b24+XG4gICAgICAgIDxidXR0b24gY2xhc3M9XCJidG4tc2Vjb25kYXJ5XCIgaWQ9XCJidG4tcGF1c2UtbWVudVwiPiR7dChsYW5nLCAnbWFpbk1lbnUnKX08L2J1dHRvbj5cbiAgICAgIDwvZGl2PlxuICAgIGA7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wYXVzZS1yZXN1bWUnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgdGhpcy5jbG9zZU1vZGFsKCk7XG4gICAgICB0aGlzLmNiLm9uUmVzdW1lKCk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wYXVzZS1zZXR0aW5ncycpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2Iub25DbGlja1NvdW5kKCk7XG4gICAgICB0aGlzLm9wZW5Nb2RhbCgnc2V0dGluZ3MnKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBhdXNlLXJlc3RhcnQnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ2xpY2tTb3VuZCgpO1xuICAgICAgdGhpcy5jbG9zZU1vZGFsKCk7XG4gICAgICB0aGlzLmNiLm9uUmVzdGFydCgpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcGF1c2UtbWVudScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2Iub25DbGlja1NvdW5kKCk7XG4gICAgICB0aGlzLmNsb3NlTW9kYWwoKTtcbiAgICAgIHRoaXMuY2Iub25NYWluTWVudSgpO1xuICAgIH0pO1xuICB9XG5cbiAgcmVmcmVzaExvY2FsaXphdGlvbigpOiB2b2lkIHtcbiAgICBjb25zdCBsYW5nID0gdGhpcy5zYXZlLnNldHRpbmdzLmxhbmc7XG4gICAgY29uc3Qgc2V0ID0gKGlkOiBzdHJpbmcsIGtleTogSTE4bktleSkgPT4ge1xuICAgICAgY29uc3QgZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpZCk7XG4gICAgICBpZiAoZWwpIGVsLnRleHRDb250ZW50ID0gdChsYW5nLCBrZXkpO1xuICAgIH07XG4gICAgc2V0KCd0aXRsZS1tYWluJywgJ3RpdGxlJyk7XG4gICAgc2V0KCd0aXRsZS1zdWInLCAnc3VidGl0bGUnKTtcbiAgICBzZXQoJ2J0bi1zdGFydC1kcml2ZScsICdzdGFydEdhbWUnKTtcbiAgICBzZXQoJ2J0bi1vcGVuLWdhcmFnZScsICdnYXJhZ2UnKTtcbiAgICBzZXQoJ2J0bi1vcGVuLXJvdXRlcycsICdzZWxlY3RSb3V0ZScpO1xuICAgIHNldCgnYnRuLW9wZW4tc2V0dGluZ3MnLCAnc2V0dGluZ3MnKTtcbiAgICBzZXQoJ2J0bi1nYXMnLCAnYWNjZWwnKTtcbiAgICBzZXQoJ2J0bi1icmFrZScsICdicmFrZScpO1xuICAgIHNldCgnYnRuLWNsdXRjaCcsICdjbHV0Y2gnKTtcbiAgICBzZXQoJ2J0bi1oYW5kYnJha2UnLCAnaGFuZGJyYWtlJyk7XG4gICAgc2V0KCdidG4taG9ybicsICdob3JuJyk7XG4gICAgc2V0KCdidG4tbGlnaHRzJywgJ2xpZ2h0cycpO1xuICAgIHNldCgnYnRuLXdpcGVycycsICd3aXBlcnMnKTtcbiAgICBzZXQoJ2J0bi1kb29yJywgJ2Rvb3InKTtcbiAgICBzZXQoJ2J0bi1odWQtcmVmdWVsJywgJ3JlZnVlbCcpO1xuICAgIHNldCgnYnRuLWh1ZC1yZWNvdmVyJywgJ3JlY292ZXJCdXMnKTtcbiAgICBzZXQoJ2J0bi1yZXN1bHQtcmVzdGFydCcsICdyZXN0YXJ0Jyk7XG4gICAgc2V0KCdidG4tcmVzdWx0LW1lbnUnLCAnbWFpbk1lbnUnKTtcbiAgICBzZXQoJ2h1ZC1yZXZlcnNlLWJhZGdlJywgJ3JldmVyc2VDYW0nKTtcbiAgICBzZXQoJ2xibC1kYXNoLWdlYXInLCAnZ2VhcicpO1xuICAgIHNldCgnbGJsLWRhc2gtZnVlbCcsICdmdWVsJyk7XG4gICAgc2V0KCdsYmwtZGFzaC1lbmcnLCAnZW5naW5lVGVtcCcpO1xuICAgIHNldCgnbGJsLWRhc2gtYnJrJywgJ2JyYWtlVGVtcCcpO1xuICAgIHNldCgnbGJsLWRhc2gtZG1nJywgJ2RhbWFnZScpO1xuXG4gICAgY29uc3QgdG9kYXlLZXkgPSBuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCkuc2xpY2UoMCwgMTApO1xuICAgIGNvbnN0IGRhaWx5QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1kYWlseS1yZXdhcmQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudCB8IG51bGw7XG4gICAgaWYgKGRhaWx5QnRuKSB7XG4gICAgICBjb25zdCBjbGFpbWVkID0gdGhpcy5zYXZlLmxhc3REYWlseUNsYWltRGF5ID09PSB0b2RheUtleTtcbiAgICAgIGRhaWx5QnRuLmRpc2FibGVkID0gY2xhaW1lZDtcbiAgICAgIGRhaWx5QnRuLnRleHRDb250ZW50ID0gY2xhaW1lZCA/IHQobGFuZywgJ2RhaWx5Q2xhaW1lZCcpIDogdChsYW5nLCAnZGFpbHlSZXdhcmQnKTtcbiAgICB9XG5cbiAgICBjb25zdCBsYW5nQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi10aXRsZS1sYW5nJyk7XG4gICAgaWYgKGxhbmdCdG4pIGxhbmdCdG4udGV4dENvbnRlbnQgPSBsYW5nID09PSAnZW4nID8gJ1x1MDkyOFx1MDk0N1x1MDkyQVx1MDkzRVx1MDkzMlx1MDk0MCcgOiAnRW5nbGlzaCc7XG4gICAgY29uc3QgaHVkTGFuZyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taHVkLWxhbmcnKTtcbiAgICBpZiAoaHVkTGFuZykgaHVkTGFuZy50ZXh0Q29udGVudCA9IGxhbmcgPT09ICdlbicgPyAnXHUwOTI4XHUwOTQ3JyA6ICdFTic7XG5cbiAgICBjb25zdCBidXMgPSBCVVNfRkxFRVQuZmluZCgoYikgPT4gYi5pZCA9PT0gdGhpcy5zYXZlLnNlbGVjdGVkQnVzSWQpID8/IEJVU19GTEVFVFswXTtcbiAgICBjb25zdCByb3V0ZSA9IFJPVVRFUy5maW5kKChyKSA9PiByLmlkID09PSB0aGlzLnNhdmUuc2VsZWN0ZWRSb3V0ZUlkKSA/PyBST1VURVNbMF07XG4gICAgY29uc3Qgc3VtbWFyeUVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLXNlbGVjdGlvbi1iYWRnZScpO1xuICAgIGlmIChzdW1tYXJ5RWwpIHtcbiAgICAgIHN1bW1hcnlFbC50ZXh0Q29udGVudCA9IGAke2xhbmcgPT09ICduZScgPyBidXMubmFtZU5lIDogYnVzLm5hbWVFbn0gIFx1MjAyMiAgJHtsYW5nID09PSAnbmUnID8gcm91dGUubmFtZU5lIDogcm91dGUubmFtZUVufSAgXHUyMDIyICAke3QobGFuZywgYG1vZGVfJHt0aGlzLnNhdmUuc2VsZWN0ZWRNb2RlSWR9YCBhcyBJMThuS2V5KX0gIFx1MjAyMiAgJHt0KGxhbmcsICdtb25leScpfTogTlBSICR7TWF0aC5yb3VuZCh0aGlzLnNhdmUubW9uZXkpLnRvTG9jYWxlU3RyaW5nKCl9YDtcbiAgICB9XG5cbiAgICBjb25zdCBzdGVlckJ0bnMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3RlZXItYnV0dG9ucy1ncm91cCcpITtcbiAgICBjb25zdCBzdGVlcldoZWVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RvdWNoLXN0ZWVyaW5nLXdoZWVsJykhO1xuICAgIHN0ZWVyQnRucy5zdHlsZS5kaXNwbGF5ID0gdGhpcy5zYXZlLnNldHRpbmdzLnN0ZWVyaW5nVHlwZSA9PT0gJ2J1dHRvbnMnID8gJ2ZsZXgnIDogJ25vbmUnO1xuICAgIHN0ZWVyV2hlZWwuc3R5bGUuZGlzcGxheSA9IHRoaXMuc2F2ZS5zZXR0aW5ncy5zdGVlcmluZ1R5cGUgPT09ICd3aGVlbCcgPyAnZmxleCcgOiAnbm9uZSc7XG5cbiAgICBjb25zdCBpc01hbnVhbCA9IHRoaXMuc2F2ZS5zZXR0aW5ncy50cmFuc21pc3Npb24gPT09ICdtYW51YWwnO1xuICAgIGNvbnN0IG1hbnVhbEJveCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtYW51YWwtZ2Vhci1ib3gnKSE7XG4gICAgbWFudWFsQm94LnN0eWxlLmRpc3BsYXkgPSBpc01hbnVhbCA/ICdmbGV4JyA6ICdub25lJztcbiAgICBjb25zdCBjbHV0Y2hCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWNsdXRjaCcpITtcbiAgICBjbHV0Y2hCdG4uc3R5bGUuZGlzcGxheSA9IGlzTWFudWFsID8gJ2ZsZXgnIDogJ25vbmUnO1xuICB9XG5cbiAgdXBkYXRlSFVEKHRlbDogQnVzVGVsZW1ldHJ5LCBjYW1Nb2RlOiBDYW1lcmFNb2RlLCBpc011dGVkOiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgbGFuZyA9IHRoaXMuc2F2ZS5zZXR0aW5ncy5sYW5nO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zcGVlZC12YWwnKSEudGV4dENvbnRlbnQgPSBTdHJpbmcoTWF0aC5yb3VuZCh0ZWwuc3BlZWRLbWgpKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXNwZWVkLXVuaXQnKSEudGV4dENvbnRlbnQgPSB0KGxhbmcsICdzcGVlZCcpO1xuICAgIGNvbnN0IGxpbWl0RWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXNwZWVkLWxpbWl0Jyk7XG4gICAgaWYgKGxpbWl0RWwpIHtcbiAgICAgIGxpbWl0RWwudGV4dENvbnRlbnQgPSBgJHt0KGxhbmcsICdzcGVlZExpbWl0TGFiZWwnKX0gJHt0ZWwuc3BlZWRMaW1pdEttaH1gO1xuICAgICAgbGltaXRFbC5jbGFzc0xpc3QudG9nZ2xlKCdvdmVyLWxpbWl0JywgdGVsLnNwZWVkS21oID4gdGVsLnNwZWVkTGltaXRLbWggKyA1KTtcbiAgICB9XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1nZWFyLXZhbCcpIS50ZXh0Q29udGVudCA9XG4gICAgICB0ZWwuZ2VhciA9PT0gLTEgPyAnUicgOiB0ZWwuZ2VhciA9PT0gMCA/ICdOJyA6IFN0cmluZyh0ZWwuZ2Vhcik7XG5cbiAgICBjb25zdCBycG1QY3QgPSBNYXRoLm1pbigxMDAsIE1hdGgubWF4KDAsICgodGVsLnJwbSAtIDYwMCkgLyAyNjAwKSAqIDEwMCkpO1xuICAgIGNvbnN0IHJwbUZpbGwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXJwbS1maWxsJykhO1xuICAgIHJwbUZpbGwuc3R5bGUud2lkdGggPSBgJHtycG1QY3R9JWA7XG4gICAgcnBtRmlsbC5zdHlsZS5iYWNrZ3JvdW5kID0gcnBtUGN0ID4gODIgPyAnI2VmNDQ0NCcgOiBycG1QY3QgPiA2MCA/ICcjZjU5ZTBiJyA6ICcjMjJjNTVlJztcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtZnVlbC12YWwnKSEudGV4dENvbnRlbnQgPSBgJHtNYXRoLnJvdW5kKHRlbC5mdWVsKX0lYDtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWVuZy12YWwnKSEudGV4dENvbnRlbnQgPSBgJHtNYXRoLnJvdW5kKHRlbC5lbmdpbmVUZW1wKX1cdTAwQjBgO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtYnJrLXZhbCcpIS50ZXh0Q29udGVudCA9IGAke01hdGgucm91bmQodGVsLmJyYWtlVGVtcCl9XHUwMEIwYDtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWRtZy12YWwnKSEudGV4dENvbnRlbnQgPSBgJHtNYXRoLnJvdW5kKHRlbC5kYW1hZ2UpfSVgO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1lbmctdmFsJykhLmNsYXNzTGlzdC50b2dnbGUoJ2RhbmdlcicsIHRlbC5lbmdpbmVUZW1wID4gMTA2KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWJyay12YWwnKSEuY2xhc3NMaXN0LnRvZ2dsZSgnZGFuZ2VyJywgdGVsLmJyYWtlVGVtcCA+IDEwNCk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1mdWVsLXZhbCcpIS5jbGFzc0xpc3QudG9nZ2xlKCdkYW5nZXInLCB0ZWwuZnVlbCA8IDE1KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtcGF4LXZhbCcpIS50ZXh0Q29udGVudCA9IGAke3RlbC5wYXNzZW5nZXJzfS8ke3RlbC5tYXhQYXNzZW5nZXJzfWA7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zYXQtdmFsJykhLnRleHRDb250ZW50ID0gYCR7TWF0aC5yb3VuZCh0ZWwuc2F0aXNmYWN0aW9uKX0lYDtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLW1vbmV5LXZhbCcpIS50ZXh0Q29udGVudCA9IGAke3QobGFuZywgJ21vbmV5Jyl9OiBOUFIgJHtNYXRoLnJvdW5kKHRoaXMuc2F2ZS5tb25leSkudG9Mb2NhbGVTdHJpbmcoKX1gO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc3VyZmFjZS1iYWRnZScpIS50ZXh0Q29udGVudCA9IGAke3QobGFuZywgYHN1cmZfJHt0ZWwuc3VyZmFjZX1gIGFzIEkxOG5LZXkpfSBcdTAwQjcgJHt0ZWwuZ3JhZGVEZWcgPj0gMCA/ICcrJyA6ICcnfSR7TWF0aC5yb3VuZCh0ZWwuZ3JhZGVEZWcpfVx1MDBCMGA7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1uZXh0LXN0b3AnKSEudGV4dENvbnRlbnQgPSBgJHt0KGxhbmcsICduZXh0U3RvcCcpfTogJHtNYXRoLnJvdW5kKHRlbC5uZXh0U3RvcERpc3RNKX1tICgke3RlbC5zdG9wc0NvbXBsZXRlZH0vJHt0ZWwudG90YWxTdG9wc30pYDtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXJvdXRlLWZpbGwnKSEuc3R5bGUud2lkdGggPSBgJHtNYXRoLm1pbigxMDAsIE1hdGgucm91bmQodGVsLnJvdXRlUHJvZ3Jlc3MgKiAxMDApKX0lYDtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taHVkLWNhbScpIS50ZXh0Q29udGVudCA9IGAke3QobGFuZywgJ2NhbWVyYScpfTogJHt0KGxhbmcsIGBjYW1fJHtjYW1Nb2RlfWAgYXMgSTE4bktleSl9YDtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWh1ZC1tdXRlJykhLnRleHRDb250ZW50ID0gaXNNdXRlZCA/ICdcdUQ4M0RcdUREMDcnIDogJ1x1RDgzRFx1REQwQSc7XG5cbiAgICBjb25zdCBsaWdodHNCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWxpZ2h0cycpITtcbiAgICBsaWdodHNCdG4uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlLXRvZ2dsZScsIHRlbC5oZWFkbGlnaHRzKTtcbiAgICBsaWdodHNCdG4uY2xhc3NMaXN0LnRvZ2dsZSgnYWxlcnQtcHVsc2UnLCB0ZWwuaGVhZGxpZ2h0c05lZWRlZCk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXdpcGVycycpIS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUtdG9nZ2xlJywgdGVsLndpcGVyc09uKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWluZC1sJykhLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZS10b2dnbGUnLCB0ZWwuaW5kaWNhdG9yTGVmdCk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1pbmQtcicpIS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUtdG9nZ2xlJywgdGVsLmluZGljYXRvclJpZ2h0KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWRvb3InKSEuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlLXRvZ2dsZScsIHRlbC5kb29yT3Blbik7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1oYW5kYnJha2UnKSEuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlLXRvZ2dsZScsIHRlbC5oYW5kYnJha2UpO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1yZXZlcnNlLWJhZGdlJykhLnN0eWxlLmRpc3BsYXkgPSB0ZWwuaXNSZXZlcnNpbmcgPyAnYmxvY2snIDogJ25vbmUnO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taHVkLXJlZnVlbCcpIS5zdHlsZS5kaXNwbGF5ID0gdGVsLmF0UGV0cm9sUHVtcCA/ICdpbmxpbmUtZmxleCcgOiAnbm9uZSc7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1odWQtcmVjb3ZlcicpIS5zdHlsZS5kaXNwbGF5ID0gdGVsLnJvbGxlZE92ZXIgPyAnaW5saW5lLWZsZXgnIDogJ25vbmUnO1xuICB9XG59XG4iLCAiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gd2FybXVwU2hhZGVycyhcbiAgcmVuZGVyZXI6IFRIUkVFLldlYkdMUmVuZGVyZXIsXG4gIHNjZW5lOiBUSFJFRS5TY2VuZSxcbiAgY2FtZXJhOiBUSFJFRS5DYW1lcmEsXG4gIHRleHR1cmVzOiBUSFJFRS5UZXh0dXJlW10gPSBbXVxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHNhdmVkOiBBcnJheTx7IG9iajogVEhSRUUuT2JqZWN0M0Q7IHZpc2libGU6IGJvb2xlYW47IGZydXN0dW1DdWxsZWQ6IGJvb2xlYW4gfT4gPSBbXTtcbiAgY29uc3QgbGl2ZUxpZ2h0cyA9IG5ldyBTZXQ8VEhSRUUuTGlnaHQ+KCk7XG4gIHNjZW5lLnRyYXZlcnNlVmlzaWJsZSgob2JqKSA9PiB7XG4gICAgaWYgKG9iaiBpbnN0YW5jZW9mIFRIUkVFLkxpZ2h0KSBsaXZlTGlnaHRzLmFkZChvYmopO1xuICB9KTtcblxuICB0cnkge1xuICAgIHNjZW5lLnRyYXZlcnNlKChvYmopID0+IHtcbiAgICAgIGlmIChvYmogaW5zdGFuY2VvZiBUSFJFRS5MaWdodCkge1xuICAgICAgICBpZiAob2JqLnZpc2libGUgJiYgIWxpdmVMaWdodHMuaGFzKG9iaikpIHtcbiAgICAgICAgICBzYXZlZC5wdXNoKHsgb2JqLCB2aXNpYmxlOiBvYmoudmlzaWJsZSwgZnJ1c3R1bUN1bGxlZDogb2JqLmZydXN0dW1DdWxsZWQgfSk7XG4gICAgICAgICAgb2JqLnZpc2libGUgPSBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAob2JqIGluc3RhbmNlb2YgVEhSRUUuQ2FtZXJhKSByZXR1cm47XG4gICAgICBpZiAoIW9iai52aXNpYmxlIHx8IG9iai5mcnVzdHVtQ3VsbGVkKSB7XG4gICAgICAgIHNhdmVkLnB1c2goeyBvYmosIHZpc2libGU6IG9iai52aXNpYmxlLCBmcnVzdHVtQ3VsbGVkOiBvYmouZnJ1c3R1bUN1bGxlZCB9KTtcbiAgICAgICAgb2JqLnZpc2libGUgPSB0cnVlO1xuICAgICAgICBvYmouZnJ1c3R1bUN1bGxlZCA9IGZhbHNlO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgZm9yIChjb25zdCB0ZXggb2YgdGV4dHVyZXMpIHtcbiAgICAgIHJlbmRlcmVyLmluaXRUZXh0dXJlKHRleCk7XG4gICAgfVxuXG4gICAgYXdhaXQgcmVuZGVyZXIuY29tcGlsZUFzeW5jKHNjZW5lLCBjYW1lcmEpO1xuICAgIHJlbmRlcmVyLnJlbmRlcihzY2VuZSwgY2FtZXJhKTtcbiAgICBhd2FpdCBuZXcgUHJvbWlzZTx2b2lkPigocmVzb2x2ZSkgPT4gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IHJlc29sdmUoKSkpO1xuICB9IGZpbmFsbHkge1xuICAgIGZvciAoY29uc3QgZW50cnkgb2Ygc2F2ZWQpIHtcbiAgICAgIGVudHJ5Lm9iai52aXNpYmxlID0gZW50cnkudmlzaWJsZTtcbiAgICAgIGVudHJ5Lm9iai5mcnVzdHVtQ3VsbGVkID0gZW50cnkuZnJ1c3R1bUN1bGxlZDtcbiAgICB9XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7QUFBQSxZQUFZQSxZQUFXO0FBQ3ZCLFNBQVMsa0JBQWtCO0FBQzNCLE9BQU8sWUFBWTs7O0FDRG5CLElBQUksMEJBQTBCO0FBQzlCLElBQUksbUJBQW1DLG9CQUFJLFFBQVE7QUFDbkQsU0FBUyxnQkFBZ0I7QUFDdkIsU0FBTyxXQUFXO0FBQ3BCO0FBQ0EsU0FBUyxnQkFBZ0IsU0FBUyxJQUFJO0FBQ3BDLE1BQUksaUJBQWlCLElBQUksT0FBTyxHQUFHO0FBQ2pDLFdBQU8sUUFBUSxPQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLEVBQzNEO0FBQ0EsU0FBTyxJQUFJLFFBQVEsQ0FBQyxTQUFTLFdBQVc7QUFDdEMsUUFBSSxVQUFVO0FBQ2QsVUFBTSxRQUFRLFdBQVcsTUFBTTtBQUM3QixVQUFJLFFBQVM7QUFDYixnQkFBVTtBQUNWLHVCQUFpQixJQUFJLE9BQU87QUFDNUIsY0FBUTtBQUFBLFFBQ047QUFBQSxNQUNGO0FBQ0EsYUFBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxJQUM1QyxHQUFHLHVCQUF1QjtBQUMxQixZQUFRLFFBQVEsRUFBRSxLQUFLLEVBQUUsRUFBRTtBQUFBLE1BQ3pCLENBQUMsVUFBVTtBQUNULHFCQUFhLEtBQUs7QUFDbEIsWUFBSSxDQUFDLFNBQVM7QUFDWixvQkFBVTtBQUNWLGtCQUFRLEtBQUs7QUFBQSxRQUNmO0FBQUEsTUFDRjtBQUFBLE1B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LElBQ2IsVUFBVTtBQUFBLElBQ1YsYUFBYTtBQUFBLElBQ2IsY0FBYztBQUFBLElBQ2QsV0FBVztBQUFBLElBQ1gsVUFBVTtBQUFBLElBQ1YsU0FBUztBQUFBLElBQ1QsTUFBTTtBQUFBLElBQ04sS0FBSztBQUFBLElBQ0wsVUFBVTtBQUFBLElBQ1YsT0FBTztBQUFBLElBQ1AsT0FBTztBQUFBLElBQ1AsT0FBTztBQUFBLElBQ1AsUUFBUTtBQUFBLElBQ1IsTUFBTTtBQUFBLElBQ04sV0FBVztBQUFBLElBQ1gsTUFBTTtBQUFBLElBQ04sUUFBUTtBQUFBLElBQ1IsUUFBUTtBQUFBLElBQ1IsTUFBTTtBQUFBLElBQ04sUUFBUTtBQUFBLElBQ1IsWUFBWTtBQUFBLElBQ1osaUJBQWlCO0FBQUEsSUFDakIsVUFBVTtBQUFBLElBQ1YsUUFBUTtBQUFBLElBQ1IsVUFBVTtBQUFBLElBQ1YsU0FBUztBQUFBLElBQ1QsUUFBUTtBQUFBLElBQ1IsUUFBUTtBQUFBLElBQ1IsS0FBSztBQUFBLElBQ0wsUUFBUTtBQUFBLElBQ1IsVUFBVTtBQUFBLElBQ1YsT0FBTztBQUFBLElBQ1AsUUFBUTtBQUFBLElBQ1IsZUFBZTtBQUFBLElBQ2YsYUFBYTtBQUFBLElBQ2IsWUFBWTtBQUFBLElBQ1osWUFBWTtBQUFBLElBQ1osY0FBYztBQUFBLElBQ2QsVUFBVTtBQUFBLElBQ1YsWUFBWTtBQUFBLElBQ1osV0FBVztBQUFBLElBQ1gsUUFBUTtBQUFBLElBQ1IsT0FBTztBQUFBLElBQ1AsVUFBVTtBQUFBLElBQ1YsZ0JBQWdCO0FBQUEsSUFDaEIsZ0JBQWdCO0FBQUEsSUFDaEIsa0JBQWtCO0FBQUEsSUFDbEIsZ0JBQWdCO0FBQUEsSUFDaEIsZUFBZTtBQUFBLElBQ2YsZ0JBQWdCO0FBQUEsSUFDaEIsa0JBQWtCO0FBQUEsSUFDbEIsZUFBZTtBQUFBLElBQ2YsY0FBYztBQUFBLElBQ2QsZUFBZTtBQUFBLElBQ2YsWUFBWTtBQUFBLElBQ1osYUFBYTtBQUFBLElBQ2IsV0FBVztBQUFBLElBQ1gsZ0JBQWdCO0FBQUEsSUFDaEIsY0FBYztBQUFBLElBQ2QsWUFBWTtBQUFBLElBQ1osZ0JBQWdCO0FBQUEsSUFDaEIsV0FBVztBQUFBLElBQ1gsYUFBYTtBQUFBLElBQ2IsWUFBWTtBQUFBLElBQ1osVUFBVTtBQUFBLElBQ1YsV0FBVztBQUFBLElBQ1gsVUFBVTtBQUFBLElBQ1YsY0FBYztBQUFBLElBQ2QsYUFBYTtBQUFBLElBQ2IsVUFBVTtBQUFBLElBQ1YsYUFBYTtBQUFBLElBQ2IsV0FBVztBQUFBLElBQ1gsYUFBYTtBQUFBLElBQ2IsWUFBWTtBQUFBLElBQ1osZUFBZTtBQUFBLElBQ2YsZ0JBQWdCO0FBQUEsSUFDaEIsYUFBYTtBQUFBLElBQ2Isb0JBQW9CO0FBQUEsSUFDcEIsb0JBQW9CO0FBQUEsSUFDcEIsY0FBYztBQUFBLElBQ2QsZUFBZTtBQUFBLElBQ2YsVUFBVTtBQUFBLElBQ1YsY0FBYztBQUFBLElBQ2QsWUFBWTtBQUFBLElBQ1osWUFBWTtBQUFBLElBQ1osZ0JBQWdCO0FBQUEsSUFDaEIsY0FBYztBQUFBLElBQ2QsYUFBYTtBQUFBLElBQ2IsY0FBYztBQUFBLElBQ2QsYUFBYTtBQUFBLElBQ2IsYUFBYTtBQUFBLElBQ2IsZ0JBQWdCO0FBQUEsSUFDaEIsY0FBYztBQUFBLElBQ2QsY0FBYztBQUFBLElBQ2QsV0FBVztBQUFBLElBQ1gsV0FBVztBQUFBLElBQ1gsTUFBTTtBQUFBLElBQ04sUUFBUTtBQUFBLElBQ1IsU0FBUztBQUFBLElBQ1QsT0FBTztBQUFBLElBQ1AsSUFBSTtBQUFBLElBQ0osS0FBSztBQUFBLElBQ0wsT0FBTztBQUFBLElBQ1AsZUFBZTtBQUFBLElBQ2YscUJBQXFCO0FBQUEsSUFDckIsc0JBQXNCO0FBQUEsSUFDdEIsb0JBQW9CO0FBQUEsSUFDcEIsc0JBQXNCO0FBQUEsSUFDdEIsZUFBZTtBQUFBLElBQ2YsYUFBYTtBQUFBLElBQ2IsZ0JBQWdCO0FBQUEsSUFDaEIscUJBQXFCO0FBQUEsSUFDckIsaUJBQWlCO0FBQUEsSUFDakIsVUFBVTtBQUFBLElBQ1YsUUFBUTtBQUFBLElBQ1IsU0FBUztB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QWU7QUFBQSxNQUM3QztBQUFBLE1BQ0EsU0FBUyxLQUFLLEtBQUs7QUFBQSxNQUNuQixPQUFPLEtBQUssS0FBSztBQUFBLE1BQ2pCLFFBQVEsS0FBSyxLQUFLO0FBQUEsTUFDbEIsT0FBTyxLQUFLLE1BQU0sS0FBSyxLQUFLLEtBQUs7QUFBQSxNQUNqQyxNQUFNLEtBQUssS0FBSyxTQUFTO0FBQUEsSUFDM0I7QUFBQSxFQUNGO0FBQ0Y7QUFFQSxJQUFNLE9BQU8sSUFBSSxpQkFBaUI7QUFDbEMsS0FBSyxLQUFLLEVBQUUsTUFBTSxDQUFDLFFBQVE7QUFDekIsVUFBUSxNQUFNLHFDQUFxQyxHQUFHO0FBQ3hELENBQUM7IiwKICAibmFtZXMiOiBbIlRIUkVFIiwgImxvYWRTdGF0ZSIsICJzYXZlU3RhdGUiLCAidCIsICJSQVBJRVIiLCAiY29sIiwgIlRIUkVFIiwgInQiLCAiUkFQSUVSIiwgInQiLCAiVEhSRUUiLCAicGl0Y2giLCAiVEhSRUUiLCAibG9hZFN0YXRlIiwgInNhdmVTdGF0ZSIsICJ0Il0KfQo=
