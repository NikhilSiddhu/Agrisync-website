// Greenhouse story page script. The page reads fully without it: every card, number and source is
// static HTML from build.py. This module formats runtime values (CO2 now, the day/night lows and
// highs, ...) the way the build does, for the simulations (see renderLive). The card interactions
// live in their own modules: stepper.js and predict.js (the c1 guess) load with the page; stripes.js,
// toggle.js and share.js are not needed for the first screen, so this module imports them after the
// load event (their hashed paths are in <body data-later>).
//
// Numbers: formatValue is the JS twin of tools/plain_text._format. It rounds half away from zero on
// the shortest decimal form of the float (what Python's Decimal(str(x)) sees), never with the built-in
// fixed-point method, whose binary rounding turns -0.045 into -0.04. Negative numbers get a true minus;
// a value that rounds to zero prints unsigned. tests/js/story.test.mjs checks it against
// tests/fixtures/format_cases.json.
// Vanilla ES module, no dependencies.

const MINUS = '−';
const MONTHS = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'],
  hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई',
    'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
};
const FIXED = /^(\+?)\.(\d+)f$/;
const NAME = /\{([^{}]+)\}/g;

// |x| as an integer digit string and a power of ten: |x| = digits * 10^exp.
function decimal(x) {
  const [mant, e] = String(Math.abs(x)).split('e');
  const [ip, fp = ''] = mant.split('.');
  return { digits: BigInt(ip + fp), exp: (e ? parseInt(e, 10) : 0) - fp.length };
}

export function formatValue(value, spec, lang) {
  if (spec === 'month') {
    const [year, month] = String(value).split('-');
    return `${MONTHS[lang][parseInt(month, 10) - 1]} ${year}`;
  }
  const m = FIXED.exec(spec || '');
  if (!m) throw new Error(`unsupported format spec ${JSON.stringify(spec)}`);
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`format spec ${spec} on a non-number: ${value}`);
  }
  const places = parseInt(m[2], 10);
  const { digits, exp } = decimal(value);
  const shift = exp + places;
  let scaled;
  if (shift >= 0) {
    scaled = digits * 10n ** BigInt(shift);
  } else {
    const div = 10n ** BigInt(-shift);
    scaled = digits / div;
    if ((digits % div) * 2n >= div) scaled += 1n; // half up, on the magnitude
  }
  let text = scaled.toString().padStart(places + 1, '0');
  if (places) text = `${text.slice(0, -places)}.${text.slice(-places)}`;
  if (scaled === 0n) return text;
  if (value < 0) return MINUS + text;
  return m[1] ? `+${text}` : text;
}

// Fill {name} slots: numbers through formatValue with formats[name], anything else as text.
export function fillTemplate(template, values, formats, lang) {
  return template.replace(NAME, (_, name) => {
    if (!(name in values)) throw new Error(`no value for {${name}}`);
    const v = values[name];
    if (typeof v === 'number') {
      if (!formats[name]) throw new Error(`no format for {${name}}`);
      return formatValue(v, formats[name], lang);
    }
    return String(v);
  });
}

// Update one card for new runtime values: its <span class="num" data-k="name"> numbers and its live
// line (<p class="gh-describe" data-template>). Called by the card simulations.
export function renderLive(section, values, formats, lang) {
  for (const el of section.querySelectorAll('.num[data-k]')) {
    const v = values[el.dataset.k];
    if (typeof v === 'number') el.textContent = formatValue(v, formats[el.dataset.k], lang);
    else if (v !== undefined) el.textContent = String(v);
  }
  const live = section.querySelector('.gh-describe[data-template]');
  if (live) live.textContent = fillTemplate(live.dataset.template, values, formats, lang);
}

// Import the later modules (<body data-later>, paths relative to the page) once the page has loaded.
function loadLater() {
  const later = (document.body.dataset.later || '').split(/\s+/).filter(Boolean);
  for (const href of later) import(new URL(href, location.href).href);
}

if (typeof document !== 'undefined' && document.body) {
  if (document.readyState === 'complete') loadLater();
  else window.addEventListener('load', loadLater, { once: true });
}
