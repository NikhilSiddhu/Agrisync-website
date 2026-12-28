// Loader of the two simulations (cards 6 and 7). It comes in after the page's load event (body
// data-later) and does nothing until a card is within one screen of view, becomes the current card of
// the stepper, or is tapped or focused. Only then does it fetch the view, and the view its engine.
// If anything fails the card keeps its text and its static description line; a tap tries again.
// Vanilla ES module, no dependencies.

const VIEWS = {
  c6: () => import('./column-view.32771953a7.js').then((m) => m.mountColumn),
  c7: () => import('./daynight-view.520fd4959a.js').then((m) => m.mountDayNight),
};
const RESERVE_PX = 620; // about one mounted simulation, held open so the text below does not jump

let styles = null;
function loadStyles() {
  if (styles) return styles;
  styles = new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('./sim.b450135e01.css', import.meta.url).href;
    link.onload = resolve;
    link.onerror = () => { link.remove(); styles = null; reject(new Error('sim.css did not load')); };
    document.head.append(link);
  });
  return styles;
}

function arm(mount, main) {
  const card = mount.closest('section');
  const load = VIEWS[mount.dataset.sim];
  if (!card || !load) return;
  let busy = false;
  let done = false;
  let observer = null;

  const reserve = (on) => {
    mount.style.display = on ? 'block' : '';
    mount.style.minHeight = on ? `${RESERVE_PX}px` : '';
  };
  const onStep = (e) => { if (e.detail && e.detail.id === card.id) start(); };
  async function start() {
    if (busy || done) return;
    busy = true;
    if (observer) observer.disconnect();
    try {
      const [view] = await Promise.all([load(), loadStyles()]);
      await view(mount, { lang: document.documentElement.lang });
      done = true;
      card.removeEventListener('click', start);
      card.removeEventListener('focusin', start);
      main.removeEventListener('gh:step', onStep);
    } catch {
      mount.textContent = '';
    }
    reserve(false);
    busy = false;
  }

  card.addEventListener('click', start);
  card.addEventListener('focusin', start);
  main.addEventListener('gh:step', onStep);
  if ('IntersectionObserver' in window) {
    reserve(true);
    observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) start();
    }, { rootMargin: '100% 0px' });
    observer.observe(card);
  }
}

const main = document.getElementById('main');
if (main) for (const mount of document.querySelectorAll('.gh-mount[data-sim]')) arm(mount, main);
