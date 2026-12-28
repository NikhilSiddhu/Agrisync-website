// Reference spectral column: the page's "picture" (physics you can see).
//
// JS port of model/ssm.py, line for line; tests/js/engine.test.mjs checks it
// against the Python reference. Clear-sky longwave column at fixed
// temperature: 250 bins of 10 cm^-1 (centres 10..2500 cm^-1, binding) x 50
// layers log-spaced in pressure from 1000 to 0.1 hPa; Williams 2025
// absorption for CO2 and H2O plus fitted CH4 and N2O bands; non-scattering
// two-stream with diffusivity D = 1.5. See model/ssm.py for the sources.
//
// Emission height convention: emissionHeightKm is where the VERTICAL optical
// depth counted down from the top reaches 1 (no diffusivity factor), while
// the fluxes use the slant path D * tau. It is a picture of "where the heat
// escapes from", not an input to the fluxes.
//
// Vanilla ES module, no dependencies.

// --- constants --------------------------------------------------------------
const G = 9.81;          // m s^-2
const CP = 1004.0;       // J kg^-1 K^-1
const R_DRY = 287.0;     // J kg^-1 K^-1
const R_VAP = 461.5;     // J kg^-1 K^-1
const L_VAP = 2.5e6;     // J kg^-1, latent heat of vaporisation
const EPS = R_DRY / R_VAP;   // ~0.622, molar mass ratio H2O / dry air
const M_AIR = 28.97;         // g mol^-1
const PS_HPA = 1000.0;       // surface pressure
const D = 1.5;               // two-stream diffusivity factor
export const TS_REF = 288.0; // reference surface temperature
// Planck: pi * B(nu, T) per cm^-1, nu in cm^-1.
const C1 = 1.191042e-8;      // 2 h c^2, W m^-2 sr^-1 (cm^-1)^-4
const C2 = 1.4387770;        // h c / k, cm K

// --- grid -------------------------------------------------------------------
const DNU = 10.0;
const NBIN = 250;
const NU_BINS = Float64Array.from({ length: NBIN }, (_, i) => DNU * (i + 1)); // 10..2500, internal
/** Bin centres in cm^-1, 10..2500. A frozen copy: changing it cannot alter the solver. */
export const NU = Object.freeze(Array.from(NU_BINS));
const N_LAYERS = 50;
// Interfaces, surface (index 0) to top (index 50), log-spaced 1000 -> 0.1 hPa.
const P_EDGE_HPA = Float64Array.from({ length: N_LAYERS + 1 },
  (_, j) => PS_HPA * 10 ** (-4.0 * j / N_LAYERS));
// Layer pressures: geometric mean of the bounding interfaces.
const P_HPA = Float64Array.from({ length: N_LAYERS },
  (_, i) => (P_EDGE_HPA[i] * P_EDGE_HPA[i + 1]) ** 0.5);
const DP_PA = Float64Array.from({ length: N_LAYERS },
  (_, i) => 100.0 * (P_EDGE_HPA[i] - P_EDGE_HPA[i + 1]));

function esat(tK) {
  // Saturation vapour pressure over liquid (Pa), Clausius-Clapeyron.
  return 611.2 * Math.exp(-L_VAP / R_VAP * (1.0 / tK - 1.0 / 273.16));
}

// --- spectroscopy (Williams 2025, Table 1; reference 260 K, 500 hPa) --------
const E_REF = esat(260.0); // 100 % RH at the 260 K reference

function kCo2(nu) {
  return nu >= 500.0 && nu <= 850.0 ? 110.0 * Math.exp(-Math.abs(nu - 667.0) / 12.0) : 0.0;
}

function kH2oLines(nu) {
  let rot;
  if (nu <= 200.0) rot = 37.0;                          // rotational, flat
  else if (nu <= 1000.0) rot = 37.0 * Math.exp(-(nu - 200.0) / 56.0);
  else rot = 0.0;
  let vib;
  if (nu >= 1000.0 && nu < 1450.0) vib = 5.0 * Math.exp(-(1450.0 - nu) / 37.0); // vib-rot
  else if (nu >= 1450.0 && nu <= 1700.0) vib = 5.0;
  else if (nu > 1700.0) vib = 5.0 * Math.exp(-(nu - 1700.0) / 52.0);
  else vib = 0.0;
  return rot + vib;
}

function kH2oContinuum(nu) {
  return nu <= 1700.0 ? 0.004 : 0.0002;
}

// CH4 and N2O: not in Williams 2025. Same exponential band shape as CO2,
// kappa = K0 exp(-|nu - nu0| / l) x (p / 500 hPa). FITTED (tuned) values,
// fitted to AR6 ERF (adjustments included); see model/ssm.py and
// tools/fit_k0.py.
const CH4_NU0 = 1306.0, CH4_K0 = 560.0, CH4_L = 12.0; // m^2/kg, cm^-1 (fitted)
const N2O_NU0 = 1285.0, N2O_K0 = 750.0, N2O_L = 15.0; // m^2/kg, cm^-1 (fitted)

function band(nu, nu0, k0, width) {
  return k0 * Math.exp(-Math.abs(nu - nu0) / width);
}

const KCO2 = NU_BINS.map(kCo2);
const KH2O = NU_BINS.map(kH2oLines);
const KCONT = NU_BINS.map(kH2oContinuum);
const KCH4 = NU_BINS.map((n) => band(n, CH4_NU0, CH4_K0, CH4_L));
const KN2O = NU_BINS.map((n) => band(n, N2O_NU0, N2O_K0, N2O_L));

// Mass mixing ratio per unit molar mixing ratio.
const MW_CO2 = 44.01 / M_AIR, MW_CH4 = 16.04 / M_AIR, MW_N2O = 44.01 / M_AIR;

/** pi B(nu, T): W m^-2 per cm^-1. */
export function planckPi(nu, tK) {
  return Math.PI * C1 * nu ** 3 / (Math.exp(C2 * nu / tK) - 1.0);
}

function exponent(lapseKPerKm) {
  // R Gamma / g in T = Ts (p/ps)^(R Gamma/g): 0.190 for 6.5 K/km.
  return R_DRY * lapseKPerKm * 1e-3 / G;
}

function temperatures(tsK, lapseKPerKm, tStratK) {
  const x = exponent(lapseKPerKm);
  return Float64Array.from(P_HPA, (p) => Math.max(tsK * (p / PS_HPA) ** x, tStratK));
}

// Specific humidity (kg/kg) per layer for the profile with surface tsK. Fixed
// RH below the tropopause; above it, constant at the value at the exact
// tropopause pressure, so q (and OLR) vary smoothly with tsK.
function humidity(tsK, lapseKPerKm, tStratK, rh) {
  const x = exponent(lapseKPerKm);
  const pTropHpa = PS_HPA * Math.min(tStratK / tsK, 1.0) ** (1.0 / x);
  const qStrat = EPS * rh * esat(tStratK) / (100.0 * pTropHpa);
  const t = temperatures(tsK, lapseKPerKm, tStratK);
  return Float64Array.from(P_HPA,
    (p, i) => (p > pTropHpa ? EPS * rh * esat(t[i]) / (100.0 * p) : qStrat));
}

function checkNonNegative(value, name) {
  if (!(value >= 0)) throw new RangeError(`${name} must be 0 or more`);
}

/**
 * Solve the clear-sky longwave column at fixed temperature.
 * fixedRh=false holds the water vapour at its amount for Ts = TS_REF (288 K):
 * water vapour feedback off. Throws RangeError for co2Ppm, ch4Ppb or n2oPpb
 * below 0 (0 is valid). Returns plain arrays:
 * {nu, olrSpectrum, olr, emissionHeightKm, pHpa, tK, heatingKPerDay}.
 */
export function column(tsK, co2Ppm, {
  ch4Ppb = 1936.0, n2oPpb = 338.9, rh = 0.8, lapseKPerKm = 6.5, tStratK = 215.0,
  fixedRh = true,
} = {}) {
  checkNonNegative(co2Ppm, 'co2Ppm');
  checkNonNegative(ch4Ppb, 'ch4Ppb');
  checkNonNegative(n2oPpb, 'n2oPpb');
  const tK = temperatures(tsK, lapseKPerKm, tStratK);
  const qH2o = humidity(fixedRh ? tsK : TS_REF, lapseKPerKm, tStratK, rh);
  const qCo2 = co2Ppm * 1e-6 * MW_CO2;
  const qCh4 = ch4Ppb * 1e-9 * MW_CH4;
  const qN2o = n2oPpb * 1e-9 * MW_N2O;

  // Optical depth (dtau), transmissivity and emission per layer and bin,
  // flattened as [layer * NBIN + bin].
  const size = N_LAYERS * NBIN;
  const dtau = new Float64Array(size);
  const trans = new Float64Array(size);
  const emit = new Float64Array(size);
  for (let i = 0; i < N_LAYERS; i++) {
    const mass = DP_PA[i] / G;
    const pf = P_HPA[i] / 500.0;
    const t = tK[i];
    const mH2o = qH2o[i] * mass;
    const e = qH2o[i] * 100.0 * P_HPA[i] / EPS;
    const aCo2 = pf * qCo2 * mass, aCh4 = pf * qCh4 * mass, aN2o = pf * qN2o * mass;
    const aH2o = pf * mH2o;
    const aCont = mH2o * (e / E_REF) * Math.exp(0.02 * (260.0 - t));
    const row = i * NBIN;
    for (let k = 0; k < NBIN; k++) {
      const x = aCo2 * KCO2[k] + aH2o * KH2O[k] + aCont * KCONT[k]
        + aCh4 * KCH4[k] + aN2o * KN2O[k];
      dtau[row + k] = x;
      trans[row + k] = Math.exp(-D * x);
      emit[row + k] = planckPi(NU_BINS[k], t);
    }
  }

  // Two-stream fluxes at the interfaces (index 0 = surface).
  const up = new Float64Array((N_LAYERS + 1) * NBIN);
  const dn = new Float64Array((N_LAYERS + 1) * NBIN);
  for (let k = 0; k < NBIN; k++) up[k] = planckPi(NU_BINS[k], tsK); // black surface
  for (let i = 0; i < N_LAYERS; i++) {
    const lo = i * NBIN, hi = lo + NBIN;
    for (let k = 0; k < NBIN; k++) {
      const tr = trans[lo + k];
      up[hi + k] = up[lo + k] * tr + emit[lo + k] * (1.0 - tr);
    }
  }
  for (let i = N_LAYERS - 1; i >= 0; i--) {
    const below = i * NBIN, above = below + NBIN;
    for (let k = 0; k < NBIN; k++) {
      const tr = trans[below + k];
      dn[below + k] = dn[above + k] * tr + emit[below + k] * (1.0 - tr);
    }
  }

  const top = N_LAYERS * NBIN;
  const olrSpectrum = Array.from(up.subarray(top, top + NBIN));
  const net = new Float64Array(N_LAYERS + 1);
  for (let j = 0; j <= N_LAYERS; j++) {
    let sUp = 0.0, sDn = 0.0;
    for (let k = 0; k < NBIN; k++) {
      sUp += up[j * NBIN + k];
      sDn += dn[j * NBIN + k];
    }
    net[j] = DNU * (sUp - sDn);
  }
  const heating = new Array(N_LAYERS);
  for (let i = 0; i < N_LAYERS; i++) {
    heating[i] = G / CP * (net[i] - net[i + 1]) / DP_PA[i] * 86400.0;
  }

  // Interface heights (km), hypsometric with the layer temperature.
  const z = new Float64Array(N_LAYERS + 1);
  for (let i = 0; i < N_LAYERS; i++) {
    z[i + 1] = z[i] + R_DRY * tK[i] / G * Math.log(P_EDGE_HPA[i] / P_EDGE_HPA[i + 1]) / 1000.0;
  }

  const emission = new Array(NBIN);
  for (let k = 0; k < NBIN; k++) {
    let tau = 0.0, height = 0.0; // 0 km if the whole column has tau < 1
    for (let i = N_LAYERS - 1; i >= 0; i--) {
      const d = dtau[i * NBIN + k];
      if (tau + d >= 1.0) {
        const frac = (1.0 - tau) / d; // linear in tau across the layer
        height = z[i + 1] - frac * (z[i + 1] - z[i]);
        break;
      }
      tau += d;
    }
    emission[k] = height;
  }

  let olr = 0.0;
  for (let k = 0; k < NBIN; k++) olr += olrSpectrum[k];
  return {
    nu: Array.from(NU_BINS),
    olrSpectrum,
    olr: DNU * olr,
    emissionHeightKm: emission,
    pHpa: Array.from(P_HPA),
    tK: Array.from(tK),
    heatingKPerDay: heating,
  };
}

/** Instantaneous clear-sky TOA forcing (W m^-2) at fixed temperature. */
export function forcing(co2From, co2To, { tsK = TS_REF, ...opts } = {}) {
  return column(tsK, co2From, opts).olr - column(tsK, co2To, opts).olr;
}

/**
 * Surface warming (K) that brings OLR back to its basePpm value at 288 K.
 * Newton iteration on Ts, absorbed solar held fixed. Throws RangeError for
 * co2Ppm <= 0 or basePpm <= 0, and RangeError("out of range") if it does not
 * converge to 0.01 W m^-2 in 15 iterations.
 */
export function equilibriumWarming(co2Ppm, fixedRh, basePpm = 280.0) {
  if (!(co2Ppm > 0 && basePpm > 0)) throw new RangeError('co2Ppm and basePpm must be positive');
  const opts = { fixedRh };
  const target = column(TS_REF, basePpm, opts).olr;
  let ts = TS_REF;
  const h = 0.01;
  for (let n = 0; n < 15; n++) {
    const f = column(ts, co2Ppm, opts).olr - target;
    if (Math.abs(f) < 0.01) return ts - TS_REF;
    const slope = (column(ts + h, co2Ppm, opts).olr - target - f) / h;
    if (slope <= 0.0) break;
    ts -= f / slope;
    if (!(ts > 150.0 && ts < 400.0)) break;
  }
  throw new RangeError('out of range');
}
