// The sentence that says what a simulation shows. The template comes from the content file, so each
// language keeps its own word order. Screen readers hear it from one polite live region, a moment after
// the slider rests (every value on the way would be noise), or at once for a button press.

import { fillTemplate, formatValue } from './story.f53ecbbeda.js';

const REST_MS = 300;

export function describe(template, values, formats, lang) {
  return fillTemplate(template, values, formats, lang);
}

// line: the card's visible <p class="gh-describe"> with its [data-k] numbers. live: the hidden region.
export function describer(line, live, formats, lang) {
  const slots = [...line.querySelectorAll('[data-k]')];
  let timer = 0;
  let last = null;
  const say = () => { live.textContent = describe(line.dataset.template, last, formats, lang); };
  return {
    show(values) {
      for (const el of slots) {
        const v = values[el.dataset.k];
        const text = typeof v === 'number' ? formatValue(v, formats[el.dataset.k], lang) : String(v);
        if (el.textContent !== text) el.textContent = text;
      }
      last = values;
    },
    announce(now) {
      clearTimeout(timer);
      if (now) say();
      else timer = setTimeout(say, REST_MS);
    },
  };
}
