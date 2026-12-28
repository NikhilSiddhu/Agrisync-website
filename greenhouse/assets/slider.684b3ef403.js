// A slider that never needs dragging: a native range input (arrow keys, Home, End, Page keys), less and
// more buttons that go from one named stop to the next, and a button for each stop. Every target is at
// least 44 px high (sim.css). The value shown beside the label is plain text: the simulation's live
// region does the talking, and the input itself carries aria-valuetext.
// Vanilla ES module, no dependencies.

let count = 0;

function make(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/**
 * slider(el, {name, label, min, max, step, value, steps, valueText, less, more})
 *   steps: [{value, label, note}], the stops with a button each.
 * Returns {value, onChange, set}. Assign onChange = (value, byButton) => …; set(v) moves it silently.
 */
export function slider(el, { name, label, min, max, step = 1, value, steps, valueText, less, more }) {
  const id = `gh-range-${count += 1}`;
  const root = make('div', 'gh-slider');
  root.dataset.k = name;

  const head = make('div', 'gh-slider-head');
  const caption = make('label', 'gh-slider-label', label);
  caption.htmlFor = id;
  caption.id = `${id}-label`;
  const shown = make('span', 'gh-slider-value gh-tnum');
  shown.setAttribute('aria-hidden', 'true');
  head.append(caption, shown);

  const row = make('div', 'gh-slider-row');
  const button = (className, sign, text) => {
    const b = make('button', className, sign);
    b.type = 'button';
    b.setAttribute('aria-label', `${label}: ${text}`);
    return b;
  };
  const dec = button('gh-dec', '−', less);
  const inc = button('gh-inc', '+', more);
  const input = make('input');
  Object.assign(input, { type: 'range', id, min: String(min), max: String(max), step: String(step) });
  row.append(dec, input, inc);

  const group = make('div', 'gh-step-row');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-labelledby', caption.id);
  const buttons = steps.map((s) => {
    const b = make('button', 'gh-step-btn');
    b.type = 'button';
    b.dataset.value = String(s.value);
    b.append(make('span', 'gh-step-name gh-tnum', s.label));
    if (s.note) b.append(' ', make('span', 'gh-step-note', s.note));
    b.addEventListener('click', () => change(s.value, true));
    group.append(b);
    return b;
  });
  root.append(head, row, group);
  el.append(root);

  const stops = [...new Set([min, ...steps.map((s) => s.value), max])].sort((a, b) => a - b);
  const api = { value, onChange: null, set: render };

  function render(v) {
    api.value = v;
    if (input.value !== String(v)) input.value = String(v);
    const text = valueText(v);
    input.setAttribute('aria-valuetext', text);
    input.style.setProperty('--gh-at', String((v - min) / (max - min)));
    shown.textContent = text;
    for (const b of buttons) b.setAttribute('aria-pressed', String(Number(b.dataset.value) === v));
    // aria-disabled, not disabled: the button under a finger or in focus must not lose the focus
    dec.setAttribute('aria-disabled', String(v <= min));
    inc.setAttribute('aria-disabled', String(v >= max));
  }
  function change(v, byButton) {
    if (v === undefined || v === api.value) return;
    render(v);
    if (api.onChange) api.onChange(v, byButton);
  }
  input.addEventListener('input', () => change(Number(input.value), false));
  dec.addEventListener('click', () => change(stops.filter((s) => s < api.value).pop(), true));
  inc.addEventListener('click', () => change(stops.find((s) => s > api.value), true));

  render(value);
  return api;
}
