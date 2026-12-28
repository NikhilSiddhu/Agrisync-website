// Card 3: the warming stripes, one row for nights and one for days, read year by year. Each row
// becomes a slider over the years: tap or click a stripe, or use the arrow keys (Home/End for the
// ends, Page Up/Down for ten years), or drag along a row to scrub. Both rows follow the same year,
// and the line under them reads that year's values for both. Values come pre-formatted from data/hapur.json (the build's fmt
// strings), so nothing here rounds a number. The colours stay the build's: seven bins of the DS
// diverging scale (--ag-div-m3 ... --ag-div-p3), drawn as static SVG. The table toggle (a <details>)
// also flips its summary between "show" and "hide".
// Vanilla ES module, no dependencies.

const SVGNS = 'http://www.w3.org/2000/svg';

function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m));
}

export function initStripes(fig, hapur, text) {
  const svgs = [...fig.querySelectorAll('svg.gh-stripe-row[data-key]')];
  const rows = svgs.map((svg) => {
    const label = svg.previousElementSibling;
    return { svg, key: svg.dataset.key, label: label ? label.textContent.trim() : svg.dataset.key,
      points: new Map((hapur.stripes[svg.dataset.key] || []).map((p) => [p.year, p])) };
  }).filter((r) => r.points.size);
  if (!rows.length) return null;
  const years = [...rows[0].points.keys()];
  const template = text.stripe_read || '{label}, {year}: {value} °C ({anomaly} °C)';
  let at = years.length - 1;

  const read = document.createElement('p');
  read.className = 'gh-stripe-read gh-tnum';
  const ends = fig.querySelector('.gh-stripe-years');
  (ends || svgs[svgs.length - 1]).after(read);

  function line(row, year) {
    const p = row.points.get(year);
    if (!p) return '';
    return fill(template, { label: row.label, year, value: p.fmt.value, anomaly: p.fmt.anomaly });
  }

  function show(i, announce) {
    at = Math.min(Math.max(i, 0), years.length - 1);
    const year = years[at];
    const lines = [];
    for (const row of rows) {
      const t = line(row, year);
      lines.push(t);
      row.svg.setAttribute('aria-valuenow', String(year));
      row.svg.setAttribute('aria-valuetext', t);
      row.mark.setAttribute('x', String(at));
      if (announce) row.mark.removeAttribute('visibility');
    }
    if (announce) read.textContent = lines.filter(Boolean).join('\n');
  }

  for (const row of rows) {
    const { svg } = row;
    svg.removeAttribute('aria-hidden');
    svg.setAttribute('role', 'slider');
    svg.setAttribute('tabindex', '0');
    svg.setAttribute('aria-label', row.label);
    svg.setAttribute('aria-valuemin', String(years[0]));
    svg.setAttribute('aria-valuemax', String(years[years.length - 1]));
    svg.setAttribute('aria-orientation', 'horizontal');
    const mark = document.createElementNS(SVGNS, 'rect');
    mark.setAttribute('class', 'gh-stripe-mark');
    mark.setAttribute('width', '1');
    mark.setAttribute('height', '1');
    mark.setAttribute('visibility', 'hidden');
    svg.appendChild(mark);
    row.mark = mark;

    // Tap a stripe, or drag along the row to scrub (pointer capture keeps the drag on this row;
    // gh.css sets touch-action: pan-y, so a vertical swipe still scrolls the page).
    const pick = (e) => {
      const box = svg.getBoundingClientRect();
      if (box.width) show(Math.floor(((e.clientX - box.left) / box.width) * years.length), true);
    };
    svg.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      try { svg.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
      pick(e);
    });
    svg.addEventListener('pointermove', (e) => { if (svg.hasPointerCapture(e.pointerId)) pick(e); });
    svg.addEventListener('keydown', (e) => {
      const move = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
      let i;
      if (move !== undefined) i = at + move;
      else if (e.key === 'Home') i = 0;
      else if (e.key === 'End') i = years.length - 1;
      else return;
      e.preventDefault();
      show(i, true);
    });
  }
  show(at, false);

  const details = fig.querySelector('details');
  const summary = details && details.querySelector('summary');
  if (summary && text.hide_table) {
    const showText = summary.textContent;
    details.addEventListener('toggle', () => {
      summary.textContent = details.open ? text.hide_table : showText;
    });
  }
  return { show: (i) => show(i, true) };
}

if (typeof document !== 'undefined') {
  const fig = document.querySelector('.gh-stripes-fig');
  const main = document.getElementById('main');
  if (fig && main) {
    let text = {};
    try { text = JSON.parse(main.dataset.ui || '{}'); } catch { /* keep the defaults */ }
    fetch(`${document.body.dataset.data || 'data/'}hapur.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`hapur.json: ${r.status}`))))
      .then((hapur) => initStripes(fig, hapur, text))
      .catch(() => { /* the static stripes and the table still read without it */ });
  }
}
