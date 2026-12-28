// Card 6: where the heat leaves from. Each bar is one kind ("colour") of infrared, from 500 to 850 per
// cm, around the band CO2 takes up. A bar reaches the height from which that infrared leaves for space,
// and the arrow above it is as thick as the heat that gets out. More CO2 lifts the bars into colder
// air and the arrows thin out; the thermometer shows how far the ground then warms. The engine
// (engine/ssm.js) solves all of it live. If the engine cannot load, or window.__GH_FORCE_TABLE is set,
// the numbers come from data/physics_table.json (the same model, solved beforehand) and the picture
// shows the band's average height as one wide bar.
// Vanilla ES module, no dependencies.

import { clamp01, lerp, loadData, mix, move, palette, stage } from './stage.ee1405d09e.js';
import { slider } from './slider.684b3ef403.js';

const CO2_MIN = 280;
const CO2_MAX = 1120;
const VIEW = [500, 850];      // infrared shown, per cm
const PER_BAR = 3;            // engine bins drawn as one bar
const TOP_KM = 27;            // sky shown; the highest bar at 1120 ppm reaches about 25 km
const KM_TICKS = [5, 10, 15, 20];
const WARM_TOP = 5;           // full scale of the thermometer, deg C

/** The solver in use. An object, so a test can wrap solve and count the calls. */
export const engine = { solve: null };

// Surface warming that restores the outgoing heat, by the secant method from the last answer. The same
// column and the same answer as ssm.equilibriumWarming (tests/js/sim.test.mjs), with about half the
// column solves, because a slider moves in small steps and the target never changes.
export function warmingSolver(ssm, fixedRh, basePpm) {
  const olr = (ts, co2) => ssm.column(ts, co2, { fixedRh }).olr;
  const target = olr(ssm.TS_REF, basePpm);
  let slope = 3;
  let warm = 0;
  return (co2) => {
    let t0 = ssm.TS_REF + warm;
    let f0 = olr(t0, co2) - target;
    for (let n = 0; n < 20 && Math.abs(f0) >= 0.002; n++) {
      const t1 = t0 - f0 / slope;
      const f1 = olr(t1, co2) - target;
      const s = (f1 - f0) / (t1 - t0);
      if (s > 0.2) slope = s;
      t0 = t1;
      f0 = f1;
    }
    if (!(Math.abs(f0) < 0.002)) return ssm.equilibriumWarming(co2, fixedRh, basePpm);
    warm = t0 - ssm.TS_REF;
    return warm;
  };
}

function engineSolver(ssm, { base_ppm: basePpm, band }) {
  const base = ssm.column(ssm.TS_REF, basePpm);
  const surface = base.nu.map((nu) => ssm.planckPi(nu, ssm.TS_REF));
  const inBand = base.nu.map((nu) => nu >= band[0] && nu <= band[1]);
  const drawn = base.nu.map((nu, i) => i).filter((i) => base.nu[i] >= VIEW[0] && base.nu[i] <= VIEW[1]);
  const bars = [];
  for (let i = 0; i + PER_BAR <= drawn.length; i += PER_BAR) bars.push(drawn.slice(i, i + PER_BAR));
  const mean = (list, at) => list.reduce((sum, i) => sum + at(i), 0) / list.length;
  const bandKm = (col) => mean(col.nu.map((_, i) => i).filter((i) => inBand[i]), (i) => col.emissionHeightKm[i]);
  const heights = (col) => bars.map((b) => mean(b, (i) => col.emissionHeightKm[i]));
  const baseKm = bandKm(base);
  const ghost = heights(base);
  const fixed = warmingSolver(ssm, false, basePpm);
  const rh = warmingSolver(ssm, true, basePpm);
  return (co2) => {
    const col = ssm.column(ssm.TS_REF, co2);
    return {
      values: { co2, rise_m: (bandKm(col) - baseKm) * 1000, forcing: base.olr - col.olr,
        warm_fixed: fixed(co2), warm_rh: rh(co2) },
      km: heights(col),
      out: bars.map((b) => mean(b, (i) => col.olrSpectrum[i] / surface[i])),
      ghost,
    };
  };
}

// The precomputed rows, interpolated in ln(CO2), which is how the forcing grows.
export function tableSolver(table) {
  const rows = table.rows.filter((r) => r.warming_fixed_rh !== null && r.warming_fixed_wv !== null);
  const base = rows.find((r) => r.co2_ppm === table.base_ppm);
  return (co2) => {
    const hi = Math.max(1, rows.findIndex((r) => r.co2_ppm >= co2));
    const a = rows[hi - 1];
    const b = rows[hi];
    const t = Math.log(co2 / a.co2_ppm) / Math.log(b.co2_ppm / a.co2_ppm);
    const at = (k) => (t === 1 ? b[k] : lerp(a[k], b[k], t));
    return {
      values: { co2, rise_m: (at('emission_height_km') - base.emission_height_km) * 1000,
        forcing: at('forcing'), warm_fixed: at('warming_fixed_wv'), warm_rh: at('warming_fixed_rh') },
      km: [at('emission_height_km')],
      out: [at('olr') / base.olr],
      ghost: [base.emission_height_km],
    };
  };
}

async function chooseSolver(story) {
  if (!window.__GH_FORCE_TABLE) {
    try {
      return { mode: 'engine', solve: engineSolver(await import('./ssm.548e0f6c77.js'), story) };
    } catch { /* no engine on this phone: the table below */ }
  }
  return { mode: 'table', solve: tableSolver(await loadData('physics_table')) };
}

const blendList = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));

export async function mountColumn(el, { steps, lang }) {
  const story = await loadData('story');
  const ui = story.ui[lang];
  const { mode, solve } = await chooseSolver(story);
  engine.solve = solve;
  const c = palette('night', 'on-night', 'on-night-2', 'div-m3', 'div-m1', 'div-0', 'div-p1', 'sun', 'soil', 'hot', 'ink', 'card');

  const stops = (steps || story.steps).map((x) => ({ ...x, value: Math.round(x.co2), note: ui[x.label] || x.label }));
  // The slider moves in whole ppm; on a named step the exact figure is solved.
  const exact = (v) => (stops.find((x) => x.value === v) || { co2: v }).co2;

  const s = stage(el, {
    lang, story, ui,
    heads: [ui.th_co2, ui.th_rise, ui.th_forcing, ui.th_fixed, ui.th_rh],
    solve: (co2) => engine.solve(co2),
    blend: (a, b, t) => ({ values: b.values, ghost: b.ghost, km: blendList(a.km, b.km, t),
      out: blendList(a.out, b.out, t),
      warm: blendList(warmth(a), warmth(b), t) }),
    draw, place,
    table: (add) => {
      for (const step of stops) {
        const { values: v } = solve(step.co2);
        add(['co2', 'rise_m', 'forcing', 'warm_fixed', 'warm_rh'].map((k) => s.num(v[k], k)));
      }
    },
  });
  const warmth = (state) => state.warm || [state.values.warm_fixed, state.values.warm_rh];

  // ---- geometry: sky with bars on the left, thermometer on the right, ground along the bottom
  function layout({ w, h }) {
    const wide = w > 480;
    const ground = h - 30;
    const top = 52;                       // room for the word "Space" and the arrow heads under it
    const right = w - (wide ? 132 : 78);  // the thermometer's column starts here
    const left = wide ? 56 : 38;
    return { w, h, wide, ground, top, left, right, y: (km) => ground - (km / TOP_KM) * (ground - top) };
  }

  function tube(L) {
    const foot = L.ground - 16;
    const head = L.top + 62;
    return { x: (L.right + L.w) / 2, foot, head, at: (deg) => lerp(foot - 14, head, clamp01(deg / WARM_TOP)) };
  }

  function draw(g, size, state, flow) {
    const L = layout(size);
    const sky = g.createLinearGradient(0, 0, 0, L.ground);
    sky.addColorStop(0, c.night);
    sky.addColorStop(1, c.divM3);
    g.fillStyle = sky;
    g.fillRect(0, 0, L.w, L.ground);
    g.fillStyle = c.soil;
    g.fillRect(0, L.ground, L.w, L.h - L.ground);

    // height lines
    g.strokeStyle = c.onNight;
    g.lineWidth = 1;
    g.globalAlpha = 0.16;
    for (const km of KM_TICKS) {
      g.beginPath();
      g.moveTo(L.left, Math.round(L.y(km)) + 0.5);
      g.lineTo(L.right - 8, Math.round(L.y(km)) + 0.5);
      g.stroke();
    }
    g.globalAlpha = 1;

    // air: warm near the ground, cold from about 11 km up (the engine's profile stops cooling there)
    // Straw to pale to blue: straight from straw to blue would pass through green.
    const air = (km) => (km < 5.5 ? mix(c.sun, c.div0, km / 5.5) : mix(c.div0, c.divM1, (km - 5.5) / 5.5));
    const fill = g.createLinearGradient(0, L.ground, 0, L.y(11));
    fill.addColorStop(0, c.sun);
    fill.addColorStop(0.5, c.div0);
    fill.addColorStop(1, c.divM1);

    const n = state.km.length;
    const slot = (L.right - 8 - L.left) / n;
    const bar = Math.min(slot * 0.72, 150);
    const thick = n === 1 ? 14 : Math.min(slot * 0.46, 13);
    for (let i = 0; i < n; i++) {
      const x = L.left + slot * (i + 0.5);
      const y = L.y(state.km[i]);
      if (L.ground - y > 1) {
        g.fillStyle = fill;
        g.fillRect(x - bar / 2, y, bar, L.ground - y);
      }
      // the heat that leaves from there
      const width = Math.max(1, thick * state.out[i]);
      const head = 7 + width * 0.35;
      const tip = 28;
      g.fillStyle = air(state.km[i]);
      g.globalAlpha = 0.9;
      g.fillRect(x - width / 2, tip + head - 1, width, Math.max(0, y - tip - head));
      g.beginPath();
      g.moveTo(x, tip);
      g.lineTo(x - head * 0.75, tip + head);
      g.lineTo(x + head * 0.75, tip + head);
      g.fill();
      g.globalAlpha = 1;
      if (flow) {
        g.fillStyle = c.onNight;
        g.globalAlpha = flow.strength;
        const span = y - tip - head;
        for (let k = 0; k < 3 && span > 12; k++) {
          const at = (flow.s * 0.55 + k / 3 + i * 0.13) % 1;
          g.beginPath();
          g.arc(x, y - at * span, Math.max(1.4, width * 0.3), 0, 2 * Math.PI);
          g.fill();
        }
        g.globalAlpha = 1;
      }
      // where it left from at 280 ppm
      g.strokeStyle = c.onNight;
      g.lineWidth = 2;
      g.setLineDash([4, 3]);
      g.beginPath();
      g.moveTo(x - slot / 2 + 1, L.y(state.ghost[i]));
      g.lineTo(x + slot / 2 - 1, L.y(state.ghost[i]));
      g.stroke();
      g.setLineDash([]);
    }

    // thermometer: solid up to the warming with water vapour fixed, lighter up to the one with it rising
    const [warmFixed, warmRh] = warmth(state);
    const { x, foot, head, at } = tube(L);
    const r = 7;
    g.lineCap = 'round';
    g.strokeStyle = c.card;
    g.lineWidth = 2 * r + 5;
    g.beginPath();
    g.moveTo(x, foot);
    g.lineTo(x, head);
    g.stroke();
    g.fillStyle = c.card;
    g.beginPath();
    g.arc(x, foot, 15, 0, 2 * Math.PI);
    g.fill();
    g.lineCap = 'butt';
    g.fillStyle = c.divP1;
    g.fillRect(x - r, at(warmRh), 2 * r, at(warmFixed) - at(warmRh));
    g.fillStyle = c.hot;
    g.fillRect(x - r, at(warmFixed), 2 * r, foot - at(warmFixed));
    g.beginPath();
    g.arc(x, foot, 11.5, 0, 2 * Math.PI);
    g.fill();
    g.strokeStyle = c.ink;
    g.lineWidth = 1;
    for (let d = 0; d <= WARM_TOP; d++) {
      g.beginPath();
      g.moveTo(x + r + 2, Math.round(at(d)) + 0.5);
      g.lineTo(x + r - 3, Math.round(at(d)) + 0.5);
      g.stroke();
    }
  }

  const label = {
    space: s.label('gh-on-dark gh-strong', ui.space),
    ground: s.label('gh-on-dark gh-strong', ui.ground),
    km: KM_TICKS.map((km) => s.label('gh-on-dark gh-tnum', String(km))),
    unit: s.label('gh-on-dark', ui.km),
    warm: s.label('gh-on-dark gh-center gh-strong gh-tnum', ''),
    warming: s.label('gh-on-dark gh-center', ui.warming),
    deg: [0, WARM_TOP].map((d) => s.label('gh-on-dark gh-tnum', `${d}°`)),
  };
  function place(size, state) {
    const L = layout(size);
    move(label.space, 8, 6);
    move(label.ground, 8, L.ground + 5);
    label.km.forEach((span, i) => move(span, 8, L.y(KM_TICKS[i]) - 9));
    move(label.unit, 8, L.y(KM_TICKS[KM_TICKS.length - 1]) - 28);
    const { warm_fixed: a, warm_rh: b } = state.values;
    const lo = s.num(a, 'warm_fixed');
    const hi = s.num(b, 'warm_rh');
    const text = lo === hi ? `${lo} °C` : `${lo}-${hi} °C`;
    if (label.warm.textContent !== text) label.warm.textContent = text;
    for (const span of [label.warm, label.warming]) span.style.width = `${L.w - L.right}px`;
    move(label.warming, L.right, 8);
    move(label.warm, L.right, 46);
    const { x, at } = tube(L);
    label.deg.forEach((span, i) => move(span, x + 16, at(i * WARM_TOP) - (i ? 9 : 16)));
  }

  s.keyLine('gh-mark-bar', mode === 'engine' ? ui.key_bars : ui.key_mean);
  s.keyLine('gh-mark-cold', ui.cold_air);
  s.keyLine('gh-mark-warm', ui.warm_air);
  s.keyLine('gh-mark-dash', ui.key_base.replace('{co2}', s.num(story.base_ppm, 'co2')));

  s.keyLine('gh-mark-fixed', ui.key_fixed);
  s.keyLine('gh-mark-rising', ui.key_rising);

  const latest = stops.find((x) => x.label === 'now').value;
  slider(s.controls, {
    name: 'co2', label: ui.slider_co2, min: CO2_MIN, max: CO2_MAX, value: latest,
    steps: stops.map((stop) => ({ value: stop.value, label: s.num(stop.co2, 'co2'), note: stop.note })),
    valueText: (v) => `${v} ppm`, less: ui.less, more: ui.more,
  }).onChange = (v, byButton) => s.change(exact(v), byButton);

  el.dataset.mode = mode;
  s.start(exact(latest));
}
