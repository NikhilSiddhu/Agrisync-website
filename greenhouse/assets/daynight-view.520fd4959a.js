// Card 7: one clear December day at the field, as a 24-hour temperature curve under a strip of sun and
// moon. CO2 and haze move the curve; the dashed curve stays at the present air with typical winter
// haze, so the change can be seen. engine/daynight.js solves it live. The sizes are illustrative, and
// the card says so in its description line and on the picture.
// Vanilla ES module, no dependencies.

import { clamp01, lerp, loadData, mix, move, palette, stage } from './stage.ee1405d09e.js';
import { slider } from './slider.684b3ef403.js';
import { GRID_LAT_N, diurnal, sunCosZenith } from './daynight.f1a81a4fee.js';

const CO2_MIN = 280;
const CO2_MAX = 1120;
const DEC_DAY = 350;           // the engine's default day of the year, 16 December
const RANGE_C = [3, 27];       // fixed scale: the curve moves, the axis does not
const TICKS_C = [5, 10, 15, 20, 25];
const GUTTER = 36;            // px at the left for the temperature figures; sim.css insets the hours to match
const HAZE = ['clean', 'typical', 'heavy'];

/** The solver in use. An object, so a test can wrap solve and count the calls. */
export const engine = {
  solve: ({ co2, haze }) => diurnal({ co2Ppm: co2, haze, dayOfYear: DEC_DAY }),
};

export async function mountDayNight(el, { lang }) {
  const story = await loadData('story');
  const ui = story.ui[lang];
  const c = palette('night', 'on-night', 'div-m3', 'div-m2', 'div-m1', 'div-0', 'paper', 'card', 'sun', 'hot', 'ink', 'ink-2',
    'soil');
  const now = story.steps.find((x) => x.label === 'now').co2;
  const nowPpm = Math.round(now);

  const solve = ({ co2, haze }) => {
    const day = engine.solve({ co2, haze: story.haze[HAZE[haze]] });
    return { values: { co2, haze_label: ui.haze_labels[HAZE[haze]], t_min: day.tMin, t_max: day.tMax },
      hours: day.hours, curve: day.tAirC, haze: story.haze[HAZE[haze]] };
  };
  const input = { co2: now, haze: HAZE.indexOf('typical') };
  const usual = solve(input);
  // how high the sun stands through the day: 0 on the horizon, 1 at noon
  const sun = usual.hours.map((h) => Math.max(0, sunCosZenith(h, DEC_DAY, GRID_LAT_N)));
  const noon = Math.max(...sun);
  const rise = usual.hours[sun.findIndex((x) => x > 0)];
  const set = usual.hours[sun.length - 1 - [...sun].reverse().findIndex((x) => x > 0)];

  const s = stage(el, {
    lang, story, ui, heads: [ui.th_hour, ui.th_air], solve,
    blend: (a, b, t) => ({ ...b, haze: lerp(a.haze, b.haze, t), curve: a.curve.map((x, i) => lerp(x, b.curve[i], t)) }),
    draw, place,
    follows: true,
    table: (add, state) => {
      for (let h = 0; h < 24; h++) add([`${h}:00`, s.num(state.curve[state.hours.indexOf(h)], '.1f')]);
    },
  });

  function layout({ w, h }) {
    const top = 62;                     // the sun and moon strip
    const bottom = h - 6;
    const [lo, hi] = RANGE_C;
    return { w, h, top, bottom, x: (hour) => GUTTER + (hour / 24) * (w - GUTTER),
      y: (deg) => bottom - ((deg - lo) / (hi - lo)) * (bottom - top) };
  }
  function curve(g, L, state) {
    g.beginPath();
    state.hours.forEach((hour, i) => g[i ? 'lineTo' : 'moveTo'](L.x(hour), L.y(state.curve[i])));
  }

  function draw(g, size, state, flow) {
    const L = layout(size);
    // night to day to night, turning over about an hour at each end
    const sky = g.createLinearGradient(0, 0, L.w, 0);
    const day = mix(c.divM1, c.paper, 0.45);
    for (const [hour, colour] of [[0, c.night], [rise - 0.7, c.night], [rise + 0.7, day], [set - 0.7, day],
      [set + 0.7, c.night], [24, c.night]]) sky.addColorStop(L.x(hour) / L.w, colour);
    g.fillStyle = sky;
    g.fillRect(0, 0, L.w, L.h);

    // the sun on its path, dimmed by haze, and the moon on both sides of the night
    const arc = (hour) => 48 - 28 * Math.sin((Math.PI * (hour - rise)) / (set - rise));
    const midday = (rise + set) / 2;
    g.strokeStyle = c.ink2;
    g.globalAlpha = 0.45;
    g.lineWidth = 1;
    g.setLineDash([2, 4]);
    g.beginPath();
    for (let hour = rise; hour <= set; hour += 0.25) g.lineTo(L.x(hour), arc(hour));
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
    const sx = L.x(midday);
    const sy = arc(midday) + 4;
    const beam = 1 - state.haze;
    g.strokeStyle = c.hot;
    g.lineWidth = 2;
    g.globalAlpha = 0.25 + 0.75 * beam;
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6 + (flow ? flow.s * 0.15 * flow.strength : 0);
      g.beginPath();
      g.moveTo(sx + 15 * Math.cos(a), sy + 15 * Math.sin(a));
      g.lineTo(sx + (17 + 6 * beam) * Math.cos(a), sy + (17 + 6 * beam) * Math.sin(a));
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = c.sun;
    g.strokeStyle = c.hot;
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(sx, sy, 11, 0, 2 * Math.PI);
    g.fill();
    g.stroke();
    for (const hour of [rise / 2, (set + 24) / 2]) {
      const mx = L.x(hour);
      g.fillStyle = c.onNight;
      g.beginPath();
      g.arc(mx, 28, 9, 0.35 * Math.PI, 1.65 * Math.PI);
      g.arc(mx + 6, 28, 9.5, 1.4 * Math.PI, 0.6 * Math.PI, true);
      g.fill();
    }

    // haze: a grey-brown veil over the lit hours, thickest near the ground
    if (state.haze > 0) {
      const veil = g.createLinearGradient(0, 0, 0, L.h);
      const grey = mix(c.ink2, c.soil, 0.35);
      veil.addColorStop(0, grey);
      veil.addColorStop(1, grey);
      g.fillStyle = veil;
      g.globalAlpha = 0.42 * state.haze;
      g.fillRect(L.x(rise), 0, L.x(set) - L.x(rise), L.h);
      g.globalAlpha = 1;
    }

    for (const deg of TICKS_C) {
      const y = Math.round(L.y(deg)) + 0.5;
      g.strokeStyle = c.divM2;
      g.globalAlpha = 0.45;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(GUTTER, y);
      g.lineTo(L.w, y);
      g.stroke();
      g.globalAlpha = 1;
    }

    // the usual day (dashed), then this one, each on a pale edge so they read on night and day alike
    g.lineJoin = 'round';
    curve(g, L, usual);
    g.setLineDash([5, 4]);
    g.strokeStyle = c.card;
    g.lineWidth = 4;
    g.stroke();
    g.strokeStyle = c.ink2;
    g.lineWidth = 2;
    g.stroke();
    g.setLineDash([]);
    curve(g, L, state);
    g.strokeStyle = c.card;
    g.lineWidth = 7;
    g.stroke();
    g.strokeStyle = c.hot;
    g.lineWidth = 3.5;
    g.stroke();
    for (const p of ends(L, state)) {
      g.fillStyle = c.card;
      g.strokeStyle = c.hot;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(p.x, p.y, 5.5, 0, 2 * Math.PI);
      g.fill();
      g.stroke();
    }
  }
  // the night low and the afternoon high, on the curve as drawn
  function ends(L, state) {
    return [Math.min, Math.max].map((pick) => {
      const deg = pick(...state.curve);
      return { x: L.x(state.hours[state.curve.indexOf(deg)]), y: L.y(deg) };
    });
  }

  const label = {
    ticks: TICKS_C.map((deg) => s.label('gh-on-dark gh-tnum', `${deg}°`)),
    low: s.label('gh-chip gh-tnum', ''),
    high: s.label('gh-chip gh-tnum', ''),
    tag: s.label('gh-chip gh-quiet', ui.illustrative),
  };
  function place(size, state) {
    const L = layout(size);
    label.ticks.forEach((span, i) => move(span, 8, L.y(TICKS_C[i]) - 9));
    const chip = (span, name, k) => {
      const text = `${name} ${s.num(state.values[k], k)} °C`;
      if (span.textContent !== text) span.textContent = text;
    };
    chip(label.low, ui.low, 't_min');
    chip(label.high, ui.high, 't_max');
    const [low, high] = ends(L, state);
    const within = (span, x) => Math.min(Math.max(x, 6), L.w - span.offsetWidth - 6);
    const tagX = L.w - label.tag.offsetWidth - 6;
    const lowX = Math.max(GUTTER - 6, low.x - label.low.offsetWidth / 2);
    const clash = lowX + label.low.offsetWidth + 4 > tagX;      // narrow phones: the tag moves up a line
    move(label.low, lowX, low.y + 11);
    move(label.high, within(label.high, high.x - label.high.offsetWidth / 2), Math.min(high.y, L.y(usual.values.t_max)) - 37);
    move(label.tag, tagX, L.h - label.tag.offsetHeight - (clash ? 42 : 6));
  }

  const hours = document.createElement('div');
  hours.className = 'gh-sim-hours';
  hours.setAttribute('aria-hidden', 'true');
  for (const text of ui.hours) {
    const span = document.createElement('span');
    span.textContent = text;
    hours.append(span);
  }

  s.keyLine('gh-mark-line', ui.th_air);
  s.keyLine('gh-mark-dash', ui.key_now);

  const ppm = (v) => (v === nowPpm ? now : v);
  slider(s.controls, {
    name: 'co2', label: ui.slider_co2, min: CO2_MIN, max: CO2_MAX, value: nowPpm,
    steps: [...story.steps.filter((x) => x.label !== String(parseInt(x.label, 10))), { co2: CO2_MAX }]
      .map((x) => ({ value: Math.round(x.co2), label: s.num(x.co2, 'co2'), note: ui[x.label] })),
    valueText: (v) => `${v} ppm`, less: ui.less, more: ui.more,
  }).onChange = (v, byButton) => { input.co2 = ppm(v); s.change({ ...input }, byButton); };
  slider(s.controls, {
    name: 'haze', label: ui.slider_haze, min: 0, max: HAZE.length - 1, value: input.haze,
    steps: HAZE.map((k, i) => ({ value: i, label: ui.haze_labels[k] })),
    valueText: (v) => ui.haze_labels[HAZE[v]], less: ui.less, more: ui.more,
  }).onChange = (v, byButton) => { input.haze = v; s.change({ ...input }, byButton); };

  el.dataset.mode = 'engine';
  s.start({ ...input });
  s.pic.after(hours);
}
