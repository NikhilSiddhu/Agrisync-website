// Illustrative day/night energy balance for a clear December day at Hapur.
//
// JS port of model/daynight.py, line for line; tests/js/engine.test.mjs
// checks it against the Python reference. Read model/daynight.py for the full
// story; in short:
//   * more CO2 warms NIGHTS more than days; haze cools AFTERNOONS.
//   * The CO2 response alone is the fast local response only (T_DEEP and
//     T_FREE are held at today's climate): sign and night/day asymmetry, not
//     the size of real warming. Pass the two-box or equilibrium warming as
//     backgroundWarmingK to show real warming.
//   * The model "air" is a ~50 m layer; IMD normals are 2 m screen values.
// Location: the public Hapur grid cell, 28.75 N; local solar time.
// Vanilla ES module, no dependencies.
import { erfCo2 } from './climate.172fb5c5dc.js';

const SIGMA = 5.670374419e-8; // Stefan-Boltzmann constant, W m^-2 K^-4
const S0 = 1361.0;            // total solar irradiance, W m^-2
const KELVIN = 273.15;

// Present-day CO2 (ppm): the baseline the constants below are tuned at.
export const CO2_NOW = 427.35;

export const GRID_LAT_N = 28.75; // public 0.25° grid cell, not the field

// Sunlight.
const TRANSMISSIVITY = 0.75; // clear-sky transmissivity, clean air (estimate)
const HAZE_CUT = 0.5;        // full haze (1) halves the transmissivity (estimate)
const ALBEDO = 0.2;          // field soil and crop

// Longwave.
const DEW_POINT_C = 4.0;     // deg C, clear, fog-free December night (estimate)
const SURFACE_RATIO = 0.4;   // surface / TOA CO2 forcing, dry winter air (illustrative)

// Ground slab (tuned to the IMD December range for Meerut and Delhi).
const C_SOIL = 1.0e5;        // J m^-2 K^-1, top ~5 cm of moist soil (tuned)
const K_SOIL = 6.0;          // W m^-2 K^-1, conductance to deeper soil (tuned)
const T_DEEP = 15.0;         // deg C, deeper soil (tuned); fixed boundary, present climate

// Air layer (all tuned).
const C_AIR = 6.0e4;         // J m^-2 K^-1, ~50 m of air near the ground (tuned)
const H_DAY = 12.0;          // W m^-2 K^-1, ground-air exchange, unstable day (tuned)
const H_NIGHT = 4.0;         // W m^-2 K^-1, ground-air exchange, stable night (tuned)
const MIX_DAY = 14.0;        // W m^-2 K^-1, mixing with air aloft by day (tuned)
const MIX_NIGHT = 0.5;       // W m^-2 K^-1, mixing with air aloft at night (tuned)
const T_FREE = 14.0;         // deg C, air above the surface layer (tuned); fixed boundary

// Time stepping.
const DT = 60.0;             // model step, s
const OUT_EVERY = 15;        // model steps per output point (15 min)
const SPIN_UP_DAYS = 3;      // days run before the output day

/** Water vapour pressure (hPa) at a dew point (deg C): Bolton 1980 Magnus form. */
export function vapourPressureHpa(dewPointC) {
  return 6.112 * Math.exp(17.67 * dewPointC / (dewPointC + 243.5));
}

/** Clear-sky emissivity of the sky (Brutsaert 1975): 1.24 (e/T)^(1/7). */
export function brutsaertEmissivity(tAirK, eHpa) {
  return 1.24 * (eHpa / tAirK) ** (1.0 / 7.0);
}

const rad = (deg) => deg * Math.PI / 180;

/** Cosine of the solar zenith angle (0 when the sun is down); Cooper (1969). */
export function sunCosZenith(hour, dayOfYear, lat) {
  const decl = rad(23.44) * Math.sin(2 * Math.PI * (284 + dayOfYear) / 365);
  const hourAngle = rad(15.0 * (hour - 12.0));
  const phi = rad(lat);
  const mu = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(hourAngle);
  return Math.max(mu, 0.0);
}

/** Sunlight reaching the ground (W m^-2) on a clear day with some haze (0-1). */
export function clearSkySw(hour, dayOfYear, lat, haze) {
  const earthSun = 1 + 0.033 * Math.cos(2 * Math.PI * dayOfYear / 365); // Dec: near perihelion
  const tau = TRANSMISSIVITY * (1 - HAZE_CUT * haze);
  return S0 * earthSun * sunCosZenith(hour, dayOfYear, lat) * tau;
}

/** Extra downward longwave at the ground (W m^-2) vs today's CO2. */
export function surfaceCo2Forcing(co2Ppm) {
  return SURFACE_RATIO * (erfCo2(co2Ppm) - erfCo2(CO2_NOW));
}

/** Downward longwave at the ground (W m^-2): Brutsaert plus exactly dF_s from CO2. */
export function longwaveDown(tAirK, eHpa, extraForcing) {
  const sky = SIGMA * tAirK ** 4;
  const eps = brutsaertEmissivity(tAirK, eHpa) + extraForcing / sky;
  return eps * sky;
}

/**
 * Air temperature over a clear day, after SPIN_UP_DAYS days of spin-up.
 * co2Ppm > 0; haze 0 (clean) to 1 (thick); dayOfYear 1-366; lat degrees N;
 * backgroundWarmingK (K) is added to both fixed boundaries, T_DEEP and
 * T_FREE. Returns {hours, tAirC, tMin, tMax} with 97 points, 0:00 to 24:00.
 * Throws RangeError for haze outside [0, 1], co2Ppm <= 0, dayOfYear
 * outside 1-366, lat not finite or outside [-90, 90], or backgroundWarmingK
 * not finite or outside [-5, 10].
 */
export function diurnal({
  co2Ppm = CO2_NOW, haze = 0.0, dayOfYear = 350, lat = GRID_LAT_N, backgroundWarmingK = 0.0,
} = {}) {
  if (!(haze >= 0.0 && haze <= 1.0)) throw new RangeError('haze must be between 0 and 1');
  if (co2Ppm <= 0) throw new RangeError('co2Ppm must be positive');
  if (!(dayOfYear >= 1 && dayOfYear <= 366)) throw new RangeError('dayOfYear must be 1 to 366');
  if (!(Number.isFinite(lat) && lat >= -90 && lat <= 90)) {
    throw new RangeError('lat must be between -90 and 90');
  }
  if (!(Number.isFinite(backgroundWarmingK) && backgroundWarmingK >= -5 && backgroundWarmingK <= 10)) {
    throw new RangeError('backgroundWarmingK must be between -5 and 10');
  }
  const eHpa = vapourPressureHpa(DEW_POINT_C);
  const extra = surfaceCo2Forcing(co2Ppm);
  const tDeepK = T_DEEP + backgroundWarmingK + KELVIN;
  const tFreeK = T_FREE + backgroundWarmingK + KELVIN;
  let ts = tDeepK; // ground, K
  let ta = tFreeK; // air, K
  const stepsPerDay = Math.round(86400 / DT);
  const hours = [];
  const tAirC = [];
  for (let day = 0; day <= SPIN_UP_DAYS; day++) {
    for (let step = 0; step < stepsPerDay; step++) {
      const hour = step * DT / 3600;
      if (day === SPIN_UP_DAYS && step % OUT_EVERY === 0) {
        hours.push(hour);
        tAirC.push(ta - KELVIN);
      }
      const sw = clearSkySw(hour, dayOfYear, lat, haze);
      // Whole-column sky parameterisation: LW_down depends on the air
      // temperature, but its energy is not taken from the air layer.
      const lwDown = longwaveDown(ta, eHpa, extra);
      const lwUp = SIGMA * ts ** 4;
      const unstable = ts > ta; // ground warmer: well mixed; colder: stable, calm
      const hExch = unstable ? H_DAY : H_NIGHT;
      const mix = unstable ? MIX_DAY : MIX_NIGHT;
      const sensible = hExch * (ts - ta);
      const groundFlux = K_SOIL * (ts - tDeepK);
      const netGround = (1 - ALBEDO) * sw + lwDown - lwUp - sensible - groundFlux;
      const netAir = sensible - mix * (ta - tFreeK);
      ts += DT * netGround / C_SOIL;
      ta += DT * netAir / C_AIR;
    }
  }
  hours.push(24.0);
  tAirC.push(ta - KELVIN);
  return { hours, tAirC, tMin: Math.min(...tAirC), tMax: Math.max(...tAirC) };
}
