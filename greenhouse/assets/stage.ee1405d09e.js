// What the two simulations share: the canvas with its HTML labels, the live line, the note, the table,
// and one frame loop. The loop runs only after a change and stops by itself when the picture has
// settled. Whatever the slider does, there is at most one solve per animation frame. On a phone that
// cannot keep up (fps.js), or for a reader who asks for less motion, a change is one still frame.
// Vanilla ES module, no dependencies.

import { formatValue } from './story.f53ecbbeda.js';
import { describer } from './describe.3678764868.js';
import { FrameMeter } from './fps.a805ddc60a.js';

const TWEEN_MS = 700;   // the picture moves from the old state to the new one
const FLOW_MS = 2600;   // then the heat keeps flowing for a moment, and rests
const DPR_MAX = 2;

export function make(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

export async function loadData(name) {
  const res = await fetch(`${document.body.dataset.data}${name}.json`);
  if (!res.ok) throw new Error(`${name}.json: ${res.status}`);
  return res.json();
}

// The design-system colours the drawing uses, read from the page's --gh-* tokens.
export function palette(...names) {
  const css = getComputedStyle(document.documentElement);
  return Object.fromEntries(names.map((n) => [n.replace(/-(\w)/g, (_, c) => c.toUpperCase()),
    css.getPropertyValue(`--gh-${n}`).trim()]));
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp01 = (x) => Math.min(1, Math.max(0, x));

// Two #rrggbb colours mixed, t = 0 gives a, t = 1 gives b.
export function mix(a, b, t) {
  const part = (hex, i) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  const c = [0, 1, 2].map((i) => Math.round(lerp(part(a, i), part(b, i), clamp01(t))));
  return `rgb(${c.join(' ')})`;
}

/**
 * Build the shell inside a .gh-mount and return its handle.
 *   solve(input) -> state with `values` for the describe line (called once per frame at most)
 *   blend(a, b, t) -> the state between two states, for the tween
 *   draw(g, size, state, flow) -> paint one frame; flow is null for a still picture, else
 *     {s: a running clock in seconds, strength: 1 falling to 0 as the movement comes to rest}
 *   place(size, state) -> put the HTML labels
 *   table(add, state) -> fill the table when it is opened; add(cells) appends a row
 *   follows: the table shows the current state, so it is filled again after a change
 */
export function stage(el, { lang, story, ui, heads, solve, blend, draw, place, table, follows = false }) {
  const { formats } = story;
  const card = el.closest('section');
  const line = card.querySelector('.gh-describe');

  const pic = make('div', 'gh-sim-pic');
  const canvas = make('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', el.dataset.alt);
  pic.append(canvas);
  const key = make('ul', 'gh-sim-key');
  const note = make('p', 'gh-sim-note', ui.simplified);
  note.hidden = true;
  const controls = make('div', 'gh-sim-controls');
  const live = make('p', 'gh-sr gh-sim-live');
  live.setAttribute('aria-live', 'polite');

  const details = make('details', 'ag-table gh-sim-table');
  const summary = make('summary', '', ui.show_table);
  const wrap = make('div', 'ag-table-wrap');
  const tableEl = make('table');
  const thead = make('thead');
  const headRow = make('tr');
  for (const h of heads) {
    const th = make('th', '', h);
    th.scope = 'col';
    headRow.append(th);
  }
  thead.append(headRow);
  const tbody = make('tbody');
  tableEl.append(thead, tbody);
  wrap.append(tableEl);
  details.append(summary, wrap);
  details.addEventListener('toggle', () => {
    summary.textContent = details.open ? ui.hide_table : ui.show_table;
    if (details.open && !tbody.children.length) fillTable();
  });
  function fillTable() {
    tbody.textContent = '';
    table((cells) => {
      const tr = make('tr');
      cells.forEach((c, i) => {
        const cell = make(i ? 'td' : 'th', '', c);
        if (!i) cell.scope = 'row';
        tr.append(cell);
      });
      tbody.append(tr);
    }, to);
  }

  // The visible line stops being a live region: it changes on every frame of a drag.
  line.removeAttribute('aria-live');
  const words = describer(line, live, formats, lang);

  const g = canvas.getContext('2d');
  const size = { w: 0, h: 0 };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const meter = new FrameMeter();
  let simplified = false;     // set once, when the frames were too slow
  let frame = 0;
  let pending = null;         // the newest input not solved yet
  let from = null;
  let to = null;
  let shown = null;
  let since = 0;              // when the running tween began

  const still = () => simplified || reduce.matches;
  const setMotion = () => { el.dataset.motion = still() ? 'static' : 'anim'; };

  function paint(flow) {
    if (!shown || !size.w) return;
    g.setTransform(canvas.width / size.w, 0, 0, canvas.height / size.h, 0, 0);
    g.clearRect(0, 0, size.w, size.h);
    draw(g, size, shown, flow);
    place(size, shown);
  }
  function measure() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;     // a hidden card in the stepper
    const dpr = Math.min(window.devicePixelRatio || 1, DPR_MAX);
    const w = Math.round(box.width * dpr);
    const h = Math.round(box.height * dpr);
    size.w = box.width;
    size.h = box.height;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    paint(null);
  }

  function request() {
    if (!frame) frame = requestAnimationFrame(onFrame);
  }
  function onFrame(now) {
    frame = 0;
    if (pending) {
      const { input, byButton } = pending;
      pending = null;
      from = shown;
      to = solve(input);
      words.show(to.values);
      words.announce(byButton);
      if (follows && details.open) fillTable();
      else if (follows) tbody.textContent = '';
      since = byButton ? now : now - TWEEN_MS;   // under a dragging finger the picture keeps up at once
    }
    if (meter.tick(now) && !still()) {
      simplified = true;
      note.hidden = false;
      setMotion();
    }
    const ms = now - since;
    if (still() || !from || ms >= TWEEN_MS + FLOW_MS) {
      shown = to;
      paint(null);
      return;
    }
    const t = clamp01(ms / TWEEN_MS);
    shown = t < 1 ? blend(from, to, 1 - (1 - t) ** 3) : to;
    paint({ s: now / 1000, strength: clamp01((TWEEN_MS + FLOW_MS - ms) / 600) });
    request();
  }

  return {
    pic, key, controls,
    /** Ask for a new state; the last call before the frame wins. */
    change(input, byButton) {
      if (!frame) meter.reset();
      pending = { input, byButton };
      request();
    },
    /** Put everything on the page with the first state, drawn still. */
    start(input) {
      shown = to = solve(input);
      words.show(to.values);
      el.append(pic, key, controls, note, details, live);
      el.after(line);
      setMotion();
      reduce.addEventListener('change', setMotion);
      measure();
      new ResizeObserver(measure).observe(canvas);
      el.dataset.state = 'ready';
    },
    /** A picture label: HTML over the canvas, so Devanagari is shaped and sized like the page. */
    label(className, text) {
      const span = make('span', `gh-sim-label ${className}`, text);
      span.setAttribute('aria-hidden', 'true');
      pic.append(span);
      return span;
    },
    /** One line of the key under the picture, with its mark. */
    keyLine(mark, text) {
      const li = make('li');
      li.append(make('span', `gh-sim-mark ${mark}`), make('span', '', text));
      key.append(li);
    },
    num: (value, name) => formatValue(value, formats[name] || name, lang),
  };
}

export const move = (span, x, y) => { span.style.transform = `translate(${x}px, ${y}px)`; };
