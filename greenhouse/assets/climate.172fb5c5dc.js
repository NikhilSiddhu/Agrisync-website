// AR6 forcing, feedback dial and two-box ocean: the page's "thermometer".
//
// JS port of model/climate.py, line for line; tests/js/engine.test.mjs checks
// it against the Python reference. Sources: research/01-physics.md §3.4
// forcing formulas, §4.2 feedbacks, §6.2 B the dial and two-box model.
// Vanilla ES module, no dependencies.

// 1750 baselines (AR6). C in ppm, M (CH4) and N (N2O) in ppb.
export const CO2_1750 = 278.3;
export const CH4_1750 = 729.2;
export const N2O_1750 = 270.1;

// Meinshausen et al. 2020, Table 3 (SARF coefficients).
const A1 = -2.4785e-7, B1 = 7.5906e-4, C1 = -2.1492e-3, D1 = 5.2488;
const A2 = -3.4197e-4, B2 = 2.5455e-4, C2 = -2.4357e-4, D2 = 0.12173;
const A3 = -8.9603e-5, B3 = -1.2462e-4, D3 = 0.045194;

// AR6 SARF -> ERF tropospheric-adjustment factors.
const ADJ_CO2 = 1.05, ADJ_CH4 = 0.86, ADJ_N2O = 1.07;

// The 1750 baselines stand in for Meinshausen's reference concentrations, so
// each ERF is exactly 0 at 1750.
const C_AMAX = CO2_1750 - B1 / (2 * A1); // ~1809 ppm, where alpha' peaks

// Input guard; written as `ok` so NaN fails too.
function check(ok, message) {
  if (!ok) throw new RangeError(message);
}

/** CO2 ERF, W m^-2 relative to 1750. Throws RangeError for cPpm <= 0 or n2oPpb < 0. */
export function erfCo2(cPpm, n2oPpb = 338.9) {
  check(cPpm > 0, 'cPpm must be positive');
  check(n2oPpb >= 0, 'n2oPpb must be 0 or more');
  let alpha;
  if (cPpm < CO2_1750) {
    alpha = D1;
  } else if (cPpm > C_AMAX) {
    alpha = D1 - B1 * B1 / (4 * A1);
  } else {
    const dc = cPpm - CO2_1750;
    alpha = D1 + A1 * dc * dc + B1 * dc;
  }
  return ADJ_CO2 * (alpha + C1 * Math.sqrt(n2oPpb)) * Math.log(cPpm / CO2_1750);
}

/** CH4 ERF, W m^-2 relative to 1750. Throws RangeError for mPpb < 0 or n2oPpb < 0. */
export function erfCh4(mPpb, n2oPpb) {
  check(mPpb >= 0, 'mPpb must be 0 or more');
  check(n2oPpb >= 0, 'n2oPpb must be 0 or more');
  return ADJ_CH4 * (A3 * Math.sqrt(mPpb) + B3 * Math.sqrt(n2oPpb) + D3)
    * (Math.sqrt(mPpb) - Math.sqrt(CH4_1750));
}

/** N2O ERF, W m^-2 relative to 1750. Throws RangeError for nPpb < 0, cPpm <= 0 or mPpb < 0. */
export function erfN2o(nPpb, cPpm, mPpb) {
  check(nPpb >= 0, 'nPpb must be 0 or more');
  check(cPpm > 0, 'cPpm must be positive');
  check(mPpb >= 0, 'mPpb must be 0 or more');
  return ADJ_N2O * (A2 * Math.sqrt(cPpm) + B2 * Math.sqrt(nPpb) + C2 * Math.sqrt(mPpb) + D2)
    * (Math.sqrt(nPpb) - Math.sqrt(N2O_1750));
}

// Feedback dial: AR6 Table 7.10 central values, switched on in order.
// lambda = -(sum of feedbacks so far), W m^-2 K^-1:
//   Planck -3.22; + WV&LR +1.30 -> 1.92; + albedo +0.35 -> 1.57;
//   + clouds +0.42 and biogeophysical -0.01 -> 1.16 (AR6 net).
// Hindi labels are drafts pending the Task 7 native-speaker check.
export const FEEDBACKS = Object.freeze([
  { key: 'planck', en: 'Planck only (a warmer Earth gives off more heat)',
    hi: 'केवल प्लांक (गर्म धरती ज़्यादा गर्मी छोड़ती है)', lambda: 3.22 },
  { key: 'wv_lr', en: '+ water vapour and lapse rate',
    hi: '+ जलवाष्प और लैप्स रेट', lambda: 1.92 },
  { key: 'albedo', en: '+ ice and snow (albedo)',
    hi: '+ बर्फ़ और हिम (एल्बिडो)', lambda: 1.57 },
  { key: 'clouds', en: '+ clouds', hi: '+ बादल', lambda: 1.16 },
].map(Object.freeze));
const LAMBDA_CUM = new Map(FEEDBACKS.map((f) => [f.key, f.lambda]));

/** Equilibrium warming (K) for a forcing with feedbacks on up to uptoKey. */
export function eqWarming(forcing, uptoKey) {
  if (!LAMBDA_CUM.has(uptoKey)) throw new RangeError(`unknown feedback key: ${uptoKey}`);
  return forcing / LAMBDA_CUM.get(uptoKey);
}

// Two-box ocean (Held et al. 2010; Geoffroy et al. 2013):
//   C dT/dt = F - lam*T - gamma*(T - Td);   Cd dTd/dt = gamma*(T - Td)
// lam = 3.93 / 3.0 = 1.31 W m^-2 K^-1 gives ECS = 3.0 K (AR6 best estimate).
export const LAM = 1.31;
export const C_MIX = 7.3;    // mixed layer, W yr m^-2 K^-1
export const C_DEEP = 106.0; // deep ocean, W yr m^-2 K^-1

function run(forcingSeries, dtYr, lam, gamma, c, cd) {
  let t = 0.0, td = 0.0;
  const out = new Array(forcingSeries.length);
  for (let i = 0; i < forcingSeries.length; i++) { // forward Euler; forcing[i] acts during step i
    const f = forcingSeries[i];
    const flux = gamma * (t - td);
    const tNext = t + dtYr * (f - lam * t - flux) / c;
    td += dtYr * flux / cd;
    t = tNext;
    out[i] = t;
  }
  return out;
}

function tcrFor(gamma) {
  // Warming at year 70 of a 1 %/yr CO2 run from 1750 (doubling ~ year 70).
  const f = [];
  for (let yr = 1; yr <= 70; yr++) f.push(erfCo2(CO2_1750 * 1.01 ** yr));
  return run(f, 1.0, LAM, gamma, C_MIX, C_DEEP)[69];
}

function calibrateGamma(target = 1.8) {
  let lo = 0.0, hi = 5.0; // tcrFor falls as gamma rises
  for (let n = 0; n < 60; n++) {
    const mid = (lo + hi) / 2;
    if (tcrFor(mid) > target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// Calibrated at import (bisection) so TCR = 1.8 K: GAMMA = 1.0779...
export const GAMMA = calibrateGamma();

/**
 * Surface warming (K) after each step for a forcing series (W m^-2). Starts
 * from equilibrium (T = Td = 0). gamma = null uses GAMMA (TCR 1.8 K).
 */
export function twoBox(forcingSeries, { dtYr = 1.0, lam = 1.31, gamma = null, c = 7.3, cd = 106.0 } = {}) {
  return run(forcingSeries, dtYr, lam, gamma === null ? GAMMA : gamma, c, cd);
}

/** Equilibrium climate sensitivity (K): 2xCO2 ERF from 1750 over LAM. */
export function ecs() {
  return erfCo2(2 * CO2_1750) / LAM;
}

/** Transient climate response (K): year-70 warming of a 1 %/yr CO2 run. */
export function tcr() {
  return tcrFor(GAMMA);
}
