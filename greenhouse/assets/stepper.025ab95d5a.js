// Story stepper. Below 720 px the twelve cards read one per screen: Next/Back buttons, arrow keys
// and a horizontal swipe step through them, and #c{n} opens on card n. At 720 px and wider, and with
// no script, the page stays one long scroll. Each step moves focus to the card heading, so keyboard
// and screen-reader users land on the new card; the slide-in is CSS and only plays under
// prefers-reduced-motion: no-preference (gh.css). The hero shows with card 1, the lab link and
// "How we know" with the last card.
// Vanilla ES module, no dependencies.

const NARROW = '(max-width: 719.98px)';
const CARD = /^c(\d+)$/;
// Arrow keys and swipes here belong to the control, not the stepper.
const OWN_KEYS = 'input, textarea, select, [contenteditable], [role="slider"], .gh-mount';
const OWN_SWIPE = 'input, textarea, select, [role="slider"], .gh-stripes, .gh-mount, .ag-table-wrap, .ag-chart-scroll';
// ...as do sideways scrollers
function inScroller(el, root) {
  for (; el && el !== root; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
}

function ui(root) {
  try { return JSON.parse(root.dataset.ui || '{}'); } catch { return {}; }
}

export function initStepper(root, { deepLink = true } = {}) {
  const cards = [...root.querySelectorAll(':scope > .gh-card')];
  if (!cards.length) return null;
  const last = cards.length - 1;
  const text = ui(root);
  const show = new URLSearchParams(location.search).get('show')==='1';
  const title=document.createElement('h1');
  title.className='gh-sr';
  title.textContent=root.querySelector('h1').textContent;
  title.hidden=true;
  root.prepend(title);
  root.classList.toggle('gh-show',show);
  const mq = window.matchMedia(show ? 'all' : NARROW);
  let at = 0;
  let on = false;

  for (const card of cards) {
    const h = card.querySelector('h2');
    if (h) h.tabIndex = -1;
    card.addEventListener('animationend', () => { delete card.dataset.enter; });
  }

  const bar = document.createElement('div');
  bar.className = 'gh-steps';
  bar.hidden = true;
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'gh-back';
  back.textContent = text.back || 'Back';
  const count = document.createElement('span');
  count.className = 'gh-step-count gh-tnum';
  count.setAttribute('aria-hidden', 'true');
  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'gh-next';
  next.textContent = text.next || 'Next';
  bar.append(back, count, next);
  cards[last].after(bar);

  // Index of the card holding #id; -1 for none and for the root (skip link #main). Outside the cards:
  // the last card if after it (lab link, "How we know"), else card 1.
  function indexOf(id) {
    if (!id) return -1;
    const m = CARD.exec(id);
    if (m) return Math.min(Math.max(parseInt(m[1], 10) - 1, 0), last);
    const el = document.getElementById(id);
    if (!el || el === root || !root.contains(el)) return -1;
    const card = el.closest('.gh-card');
    if (card) return cards.indexOf(card);
    return cards[last].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING ? last : 0;
  }

  function hashId() {
    try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; }
  }

  function render() {
    title.hidden=!show && at===0;
    cards.forEach((card, i) => card.classList.toggle('gh-on', i === at));
    root.dataset.step = String(at + 1);
    root.classList.toggle('gh-at-end', at === last);
    back.disabled = at === 0;
    next.disabled = at === last;
    count.textContent = `${at + 1} / ${cards.length}`;
  }

  function reveal(target) {
    if (at === 0 && target === cards[0]) window.scrollTo(0, 0);
    else target.scrollIntoView({ block: 'start' });
  }

  function go(i, { focus = true, dir = null, hash = true } = {}) {
    i = Math.min(Math.max(i, 0), last);
    if (!on) {
      cards[i].scrollIntoView({ block: 'start' });
      return;
    }
    const moved = i !== at;
    at = i;
    render();
    const card = cards[at];
    if (moved && dir) card.dataset.enter = dir;
    if (hash) history.replaceState(history.state, '', `#${card.id}`);
    reveal(card);
    if (focus) {
      const h = card.querySelector('h2');
      if (h) h.focus({ preventScroll: true });
    }
    root.dispatchEvent(new CustomEvent('gh:step', { detail: { id: card.id, index: at } }));
  }

  function step(delta) {
    if (on) go(at + delta, { dir: delta > 0 ? 'next' : 'back' });
  }

  function enable(fromHash) {
    on = true;
    root.classList.add('gh-stepping');
    bar.hidden = false;
    const id = fromHash ? hashId() : '';
    const i = indexOf(id);
    if (i >= 0) at = i;
    render();
    const target = id && document.getElementById(id);
    if (target && !CARD.test(id)) target.scrollIntoView({ block: 'start' });
    else if (i >= 0) reveal(cards[at]);
  }

  function disable() {
    title.hidden=true;
    on = false;
    root.classList.remove('gh-stepping', 'gh-at-end');
    delete root.dataset.step;
    for (const card of cards) {
      card.classList.remove('gh-on');
      delete card.dataset.enter;
    }
    bar.hidden = true;
  }

  back.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));

  document.addEventListener('keydown', (e) => {
    if (!on || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const t = e.target;
    if (t instanceof Element && t.closest(OWN_KEYS)) return;
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
  });

  let touch = null;
  root.addEventListener('touchstart', (e) => {
    const t = e.target;
    touch = (!on || e.touches.length !== 1 || (t instanceof Element && (t.closest(OWN_SWIPE) || inScroller(t, root))))
      ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  root.addEventListener('touchend', (e) => {
    if (!touch || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - touch.x;
    const dy = e.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
  }, { passive: true });

  window.addEventListener('hashchange', () => {
    const id = hashId();
    const i = indexOf(id);
    if (i < 0) return;
    if (!on) return; // the long page: the browser has already scrolled to the target
    go(i, { hash: false, focus: CARD.test(id) });
    const target = document.getElementById(id);
    if (target && !CARD.test(id)) target.scrollIntoView({ block: 'start' });
  });

  mq.addEventListener('change', () => {
    if (mq.matches) {
      // Entering the stepper: start from the card nearest the top of the screen.
      const top = cards.findIndex((c) => c.getBoundingClientRect().bottom > 96);
      at = top < 0 ? last : top;
      enable(false);
      reveal(cards[at]);
    } else if (on) {
      const card = cards[at];
      disable();
      card.scrollIntoView({ block: 'start' });
    }
  });

  if (mq.matches) enable(deepLink);

  return { go: (i) => go(i), get index() { return at; }, get stepping() { return on; } };
}

if (typeof document !== 'undefined') {
  const main = document.getElementById('main');
  if (main) initStepper(main, { deepLink: true });
}
