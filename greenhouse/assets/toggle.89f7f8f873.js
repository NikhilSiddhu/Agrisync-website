// Card 4: a Day / Night switch on the picture. Day is the static drawing (sun rays warm a field).
// Night shows card 5's night drawing (the field giving off infrared), with its own description, so
// the two halves of the story sit side by side. Two toggle buttons with aria-pressed; with no script
// the day picture stands alone and card 5 still carries the night one.
// Vanilla ES module, no dependencies.

export function initToggle(fig, nightSvg, labels) {
  const daySvg = fig.querySelector('svg');
  if (!daySvg || !nightSvg) return null;
  const night = nightSvg.cloneNode(true);
  night.classList.add('gh-night-view', 'gh-off');
  night.removeAttribute('id');
  daySvg.after(night);

  const group = document.createElement('div');
  group.className = 'gh-toggle';
  group.setAttribute('role', 'group');
  const heading = fig.closest('section') && fig.closest('section').querySelector('h2');
  if (heading && heading.id) group.setAttribute('aria-labelledby', heading.id);
  const make = (text, pressed) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.setAttribute('aria-pressed', String(pressed));
    group.appendChild(b);
    return b;
  };
  const day = make(labels.day || 'Day', true);
  const nightBtn = make(labels.night || 'Night', false);
  fig.prepend(group);

  function set(isNight) {
    day.setAttribute('aria-pressed', String(!isNight));
    nightBtn.setAttribute('aria-pressed', String(isNight));
    daySvg.classList.toggle('gh-off', isNight);
    night.classList.toggle('gh-off', !isNight);
  }
  day.addEventListener('click', () => set(false));
  nightBtn.addEventListener('click', () => set(true));
  return { set };
}

if (typeof document !== 'undefined') {
  const fig = document.querySelector('#c4 .gh-pic');
  const nightSvg = document.querySelector('#c5 .gh-pic-night svg');
  const main = document.getElementById('main');
  if (fig && nightSvg && main) {
    let labels = {};
    try { labels = JSON.parse(main.dataset.ui || '{}'); } catch { /* English defaults */ }
    initToggle(fig, nightSvg, labels);
  }
}
