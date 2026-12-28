/* AgriSync design system 1.1.0 : nav behaviour. No dependency on any other script; works with nav.html.j2.
   Two disclosures: the phone menu (#menu, opened by #menu-open) and the family panel (#ag-family, opened by .ag-site).
   Each opens from its button, and closes on Esc (focus goes back to the button if it was in or on it), on a tap outside,
   on scrolling the page more than 8 px, or when the bar's layout switches. Opening one closes the other.
   The link for the section on screen is marked current (links that start with # only), in the bar and in the menu.
   The footer wordmark is fitted to its column. Other scripts can ask AGNav.isOpen() and hear 'nav:menu' on the document. */
(function () {
  'use strict';
  var doc = document;
  doc.documentElement.classList.add('js');   // nav.html.j2 sets it at once too; this covers a page that did not

  var menu = doc.getElementById('menu'), menuBtn = doc.getElementById('menu-open');
  var fam = doc.getElementById('ag-family'), famBtn = doc.querySelector('.ag-site');
  var explore = doc.getElementById('ag-explore');
  function closeExplore() {
    if (explore && explore.hidePopover && explore.matches(':popover-open')) explore.hidePopover();
  }
  var disclosures = [];
  var y0 = 0;

  function make(panel, btn, onChange) {
    if (!panel || !btn) return null;
    var d = {
      panel: panel, btn: btn,
      isOpen: function () { return panel.classList.contains('open'); },
      set: function (open, opts) {
        if (open === d.isOpen()) return;
        var hadFocus = panel.contains(doc.activeElement) || doc.activeElement === btn;
        if (open) closeExplore();
        if (open) disclosures.forEach(function (o) { if (o !== d && o.isOpen()) o.set(false, { quiet: true }); });
        panel.classList.toggle('open', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) y0 = window.scrollY;
        else if (hadFocus && !(opts && opts.quiet)) btn.focus({ preventScroll: true });
        if (onChange) onChange(open);
      }
    };
    disclosures.push(d);
    return d;
  }

  var menuD = make(menu, menuBtn, function (open) {
    menu.setAttribute('aria-hidden', open ? 'false' : 'true');
    menuBtn.setAttribute('aria-label', menuBtn.getAttribute(open ? 'data-label-close' : 'data-label-open') || '');
    if (open) {
      var first = menu.querySelector('a');
      if (first) first.focus({ preventScroll: true });
    }
    doc.dispatchEvent(new CustomEvent('nav:menu', { detail: { open: open } }));
  });
  var famD = make(fam, famBtn);

  disclosures.forEach(function (d) {
    d.btn.addEventListener('click', function () { d.set(!d.isOpen()); });
    d.panel.addEventListener('click', function (e) { if (e.target.closest('a')) d.set(false, { quiet: true }); });
  });
  if (disclosures.length) {
    doc.addEventListener('click', function (e) {
      disclosures.forEach(function (d) {
        if (d.isOpen() && !d.panel.contains(e.target) && !d.btn.contains(e.target)) d.set(false, { quiet: true });
      });
    }, true);
    doc.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      disclosures.forEach(function (d) { if (d.isOpen()) d.set(false); });
    });
    window.addEventListener('scroll', function () {
      if (Math.abs(window.scrollY - y0) <= 8) return;
      closeExplore();
      disclosures.forEach(function (d) { if (d.isOpen()) d.set(false, { quiet: true }); });
    }, { passive: true });
    // The bar changes layout at 560 px (the site switch appears) and 1100 px (the menu button goes): put away what no longer fits.
    var watch = function (query, d, closeWhenMatches) {
      if (!d || !window.matchMedia) return;
      var mq = window.matchMedia(query);
      var on = function () { if (mq.matches === closeWhenMatches) d.set(false, { quiet: true }); };
      if (mq.addEventListener) mq.addEventListener('change', on); else if (mq.addListener) mq.addListener(on);
    };
    watch('(min-width: 1100px)', menuD, true);
    watch('(min-width: 560px)', famD, false);
  }
  window.AGNav = {
    isOpen: function () { return !!menuD && menuD.isOpen(); },
    close: function () { closeExplore(); disclosures.forEach(function (d) { d.set(false, { quiet: true }); }); }
  };

  if (explore) {
    explore.addEventListener('beforetoggle',function(e){
      if (e.newState === 'open') {
        disclosures.forEach(function(d){ d.set(false,{quiet:true}); });
        y0=window.scrollY;
      }
    });
    explore.addEventListener('click',function(e){ if(e.target.closest('a')) closeExplore(); });
  }
  // The section crossing the middle of the screen marks its link current; a section with no link clears it.
  var links = Array.prototype.slice.call(doc.querySelectorAll('.nav .links a[href^="#"], #menu .sheet-local a[href^="#"], #ag-explore a[href^="#"]'));
  if (links.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (x) {
        if (!x.isIntersecting) return;
        links.forEach(function (a) {
          if (a.getAttribute('href') === '#' + x.target.id) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -54% 0px' });
    Array.prototype.forEach.call(doc.querySelectorAll('main section[id]'), function (s) { io.observe(s); });
  }

  // An explicit choice wins. A bookmarked Hindi URL stays in Hindi.
  var language = doc.querySelector('.ag-lang[data-lang]');
  if (language && location.protocol !== 'file:') {
    language.addEventListener('click',function() {
      try { localStorage.setItem('ag-lang',language.dataset.lang); } catch (e) {}
    });
    var choice;
    try { choice=localStorage.getItem('ag-lang'); } catch(e) {}
    try {
      var zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (language.dataset.lang==='hi' && (choice==='hi' || (!choice && /^Asia\/(Kolkata|Calcutta)$/.test(zone)))) {
        var url = new URL(language.href,location.href);
        if (url.origin===location.origin && url.pathname!==location.pathname) {
          if (!url.search) url.search=location.search;
          url.hash=location.hash;
          location.replace(url);
        }
      }
    } catch (e) {}
  }

  // Footer: the wordmark spans the column exactly, edge to edge, at any width.
  function fitWordmark() {
    var el = doc.querySelector('.ag-wordmark');
    if (!el || !doc.createRange) return;
    el.style.fontSize = '';
    var box = el.parentElement, cs = getComputedStyle(box);
    var avail = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var r = doc.createRange(); r.selectNodeContents(el);
    var w = r.getBoundingClientRect().width, fs = parseFloat(getComputedStyle(el).fontSize);
    if (!w || !avail || !fs) return;
    // Text width grows with the size; the .06em of side padding keeps the last letter's overhang inside the painted box.
    el.style.fontSize = (avail / (w / fs + 0.12) * 0.995).toFixed(1) + 'px';
  }
  fitWordmark();
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(fitWordmark);
  window.addEventListener('resize', function () { clearTimeout(fitWordmark.t); fitWordmark.t = setTimeout(fitWordmark, 150); }, { passive: true });
})();
