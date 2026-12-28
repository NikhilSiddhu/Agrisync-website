// Share a card. Every card gets a Share button. With the Web Share API the phone's own share sheet
// opens with the card's share line, the page title and a link straight to the card
// (https://agrisync.tech/greenhouse/[en/]#c{n}); the card's picture (share/{lang}/c{n}.png) goes with
// it when that file exists and the browser can share files. Without the API the button opens a
// small menu instead: a WhatsApp link (wa.me, no script of theirs on this page) and Copy link.
// Vanilla ES module, no dependencies.

const images = new Map(); // card id -> Promise<File|null>

function lang() {
  return document.documentElement.lang === 'hi' ? 'hi' : 'en';
}

function ui() {
  const main = document.getElementById('main');
  try { return JSON.parse((main && main.dataset.ui) || '{}'); } catch { return {}; }
}

export function shareData(cardId) {
  const card = document.getElementById(cardId);
  const main = document.getElementById('main');
  const base = (main && main.dataset.url) || location.href.split('#')[0];
  return {
    title: document.title,
    text: (card && card.dataset.share) || '',
    url: `${base}#${cardId}`,
  };
}

// The card's share picture, if the build made one: fetched once, null when absent.
function image(cardId) {
  if (!images.has(cardId)) {
    const src = new URL(`${document.body.dataset.data || 'data/'}../share/${lang()}/${cardId}.png`, location.href);
    images.set(cardId, fetch(src, { method: 'HEAD' })
      .then((head) => (head.ok ? fetch(src) : null))
      .then((r) => (r && r.ok ? r.blob() : null))
      .then((blob) => (blob && blob.type.startsWith('image/')
        ? new File([blob], `${cardId}.png`, { type: blob.type }) : null))
      .catch(() => null));
  }
  return images.get(cardId);
}

// Returns 'shared', 'cancelled' or 'fallback' (no share sheet: the caller shows its menu).
export async function share(cardId) {
  if (typeof navigator.share !== 'function') return 'fallback';
  const data = shareData(cardId);
  const file = await image(cardId);
  if (file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    data.files = [file];
  }
  try {
    await navigator.share(data);
    return 'shared';
  } catch (e) {
    return e && e.name === 'AbortError' ? 'cancelled' : 'fallback';
  }
}

function addButton(card, text) {
  const n = card.id;
  const box = document.createElement('div');
  box.className = 'gh-share';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'gh-share-btn';
  button.textContent = text.share || 'Share';
  const h = card.querySelector('h2');
  if (h && h.id) button.setAttribute('aria-describedby', h.id);
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', `${n}-share`);

  const menu = document.createElement('div');
  menu.className = 'gh-share-menu';
  menu.id = `${n}-share`;
  menu.hidden = true;
  const wa = document.createElement('a');
  wa.className = 'gh-wa';
  wa.target = '_blank';
  wa.rel = 'noopener noreferrer';
  wa.textContent = text.whatsapp || 'WhatsApp';
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'gh-copy';
  copy.textContent = text.copy_link || 'Copy link';
  const note = document.createElement('span');
  note.className = 'gh-share-note';
  note.setAttribute('role', 'status');
  menu.append(wa, copy, note);
  box.append(button, menu);
  const source = card.querySelector(':scope > .gh-source:last-of-type');
  if (source) source.before(box); else card.append(box);

  function open(isOpen) {
    menu.hidden = !isOpen;
    button.setAttribute('aria-expanded', String(isOpen));
    if (!isOpen) note.textContent = '';
  }

  // Start fetching the picture as the reader reaches for the button (finger down, or Enter/Space on
  // it), so the share sheet opens within the tap's user activation. image() asks once per card.
  const prefetch = () => { if (typeof navigator.share === 'function') image(n); };
  button.addEventListener('pointerdown', prefetch);
  button.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') prefetch(); });
  button.addEventListener('click', async () => {
    if (!menu.hidden) { open(false); return; }
    if (await share(n) !== 'fallback') return;
    const d = shareData(n);
    wa.href = `https://wa.me/?text=${encodeURIComponent(`${d.text}\n${d.url}`)}`;
    open(true);
  });
  copy.addEventListener('click', async () => {
    const { url } = shareData(n);
    try {
      await navigator.clipboard.writeText(url);
      note.textContent = text.copied || 'Link copied';
    } catch {
      note.textContent = url; // no clipboard access: show the link to copy by hand
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      e.preventDefault();
      open(false);
      button.focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !box.contains(e.target)) open(false);
  });
  return box;
}

export function initShare(root) {
  const text = ui();
  return [...root.querySelectorAll(':scope > .gh-card[data-share]')].map((card) => addButton(card, text));
}

if (typeof document !== 'undefined') {
  const main = document.getElementById('main');
  if (main) initShare(main);
}
