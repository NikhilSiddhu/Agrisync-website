/* Live refresh for the potato "Now" section. Progressive enhancement: the page is complete without it.
   Thresholds and every sentence come from data-live (written by Python from present.py and the strings tables);
   nothing here decides a risk word from anything but the probability p. */
(function () {
  var R = document.getElementById("now"), C, S;
  try { C = JSON.parse(R.getAttribute("data-live")); } catch (e) { return; }
  if (!C || !R.getAttribute("data-v1")) return;
  S = C.s;
  var STALE = ["level", "words", "percent", "range", "bar", "dots"];
  var fails = 0, busy = 0, last = -6e4, timer, staleTimer;
  var shown = (R.querySelector("p[data-level]") || {}).dataset;
  shown = shown && shown.level;

  function all(n) { return document.querySelectorAll('[data-field="' + n + '"]'); }
  function put(n, v) { all(n).forEach(function (e) { e.textContent = v; }); }
  function fill(t, v) { return t.replace(/\{(\w+)\}/g, function (_, k) { return v[k]; }); }
  function rnd(x) { var f = Math.floor(x), d = x - f; return d < 0.5 || (d === 0.5 && f % 2 === 0) ? f : f + 1; }   // half to even, like Python
  function unit(x) { return typeof x === "number" && x >= 0 && x <= 1; }

  function level(p) { return p < C.lo ? "low" : p < C.hi ? "moderate" : "high"; }
  function oneIn(p) {
    var t = 1 / p, best, bd;
    C.fr.forEach(function (n) { var d = Math.abs(n - t); if (bd === undefined || d < bd) { best = n; bd = d; } });
    return best;
  }
  function tenths(p) { return Math.min(rnd(p * 10), 9); }
  function ratio(p) {
    return p < C.rare ? S.rr : p > 0.5 ? fill(S.rh, { k: tenths(p) }) : fill(S.ro, { n: oneIn(p) });
  }
  function words(p) {
    return p < C.rare ? S.or : p > 0.5 ? fill(S.oh, { k: tenths(p) }) : fill(S.ol, { n: oneIn(p) });
  }
  function range(lo, hi) {
    var a = ratio(lo), b = ratio(hi);
    return a === b ? fill(S.rs, { a: a }) : fill(S.rb, { a: a, b: b });
  }
  function scaled(p) { return Math.round(Math.min(p / C.sc, 1) * 10000) / 100; }

  function ist(ms) { return new Date(ms + 19800000); }       // IST is UTC+05:30, whatever the visitor's clock says
  function day(ms) { var d = ist(ms); return d.getUTCDate() + " " + C.m[d.getUTCMonth()] + " " + d.getUTCFullYear(); }
  function clock(ms) {
    var d = ist(ms), h = d.getUTCHours(), m = d.getUTCMinutes();
    return fill(S.tm[h < 4 ? 0 : h < 12 ? 1 : h < 16 ? 2 : h < 20 ? 3 : 4], { t: (h % 12 || 12) + (m ? ":" + (m < 10 ? "0" : "") + m : "") });
  }

  function mark(stale, since) {
    var off = stale && fill(S.off, { date: day(since) + ", " + clock(since) });
    STALE.forEach(function (n) { all(n).forEach(function (e) { e.classList.toggle("is-stale", stale); }); });
    if (stale) {
      put("note", "");                                         // an old announcement must not be read out as current
      all("level").forEach(function (e) {                      // the "next 24 h" row has no next 24 h to show; apply() writes it back
        if (!e.hasAttribute("data-level")) { e.textContent = off; e.classList.remove("is-stale"); }
      });
    }
    put("heading", stale ? S.ha : S.hl);
    document.querySelectorAll("[data-cap-heading]").forEach(function(e) {
      e.textContent = stale ? S.ha : S.hl;
    });
    document.querySelectorAll("[data-cap-current]").forEach(function(e) {
      e.textContent = stale ? S.ha : e.dataset.capCurrent;
    });
    R.querySelectorAll(".ag-now-chip .ag-state").forEach(function (e) {
      e.dataset.state = stale ? "offline" : "live";
      e.textContent = stale ? off : S.lv_chip;
    });
  }

  function apply(d) {
    var p = d && d.p, through = Date.parse(d && d.data_through), until = Date.parse(d && d.stale_after);
    if (!unit(p) || !unit(d.lo) || !unit(d.hi) || d.lo > d.hi || isNaN(through) || isNaN(until)) throw new Error("bad odds file");
    var lvl = level(p), label = S.lv[lvl], w = words(p);
    all("level").forEach(function (e) { e.textContent = label; if (e.hasAttribute("data-level")) e.dataset.level = lvl; });
    put("words", w);
    put("percent", fill(S.pc, { v: rnd(p * 100) }));
    put("range", range(d.lo, d.hi));
    all("bar").forEach(function (e) { e.style.setProperty("--lo", scaled(d.lo)); e.style.setProperty("--hi", scaled(d.hi)); });
    var dots = d.dots, ok = Array.isArray(dots) && dots.length === 20 && dots.every(unit);
    all("dots").forEach(function (svg) {
      var c = svg.querySelectorAll("circle");
      ok = ok && c.length === 20;
      c.forEach(function (e, i) {
        if (!ok) return;
        e.setAttribute("cx", Math.round((10 + scaled(dots[i]) * 3.8) * 10) / 10);
        e.dataset.level = level(dots[i]);
      });
      svg.toggleAttribute("hidden", !ok);
    });
    all("dots-note").forEach(function (e) { e.toggleAttribute("hidden", !ok); });
    var age = fill(S.th, { date: day(through), time: clock(through) });
    put("age", age);
    put("through", age);
    R.dataset.through = d.data_through;
    R.dataset.staleAfter = d.stale_after;
    arm();
    var stale = Date.now() > until;
    mark(stale, through);
    if (lvl !== shown) {                                       // one polite sentence, only when the risk level changes
      shown = lvl;
      if (!stale) put("note", label + ". " + w);
    }
  }

  function check() { if (Date.now() > Date.parse(R.dataset.staleAfter)) mark(true, Date.parse(R.dataset.through)); }
  // One timer at stale_after, so a tab left open through an outage still says so when the data runs out. Timers sleep
  // with the laptop, so waking the tab and a failed fetch look at the clock too.
  function arm() {
    clearTimeout(staleTimer);
    var ms = Date.parse(R.dataset.staleAfter) - Date.now();
    if (ms > 0) staleTimer = setTimeout(function () { check(); arm(); }, Math.min(ms + 50, 2147483647));
  }

  function next() {
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(go, 3e5 * Math.pow(2, Math.min(fails, 3)));   // 5 min, doubling after errors up to 40
  }
  function go() {
    if (busy || document.hidden) return;
    busy = 1;
    last = Date.now();
    clearTimeout(timer);
    var ac = new AbortController(), kill = setTimeout(function () { ac.abort(); }, 1e4);
    fetch(C.base + "/seasons/" + R.getAttribute("data-v1"), { signal: ac.signal })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(apply)
      .then(function () { fails = 0; }, function () { fails++; check(); })
      .then(function () { clearTimeout(kill); busy = 0; next(); });
  }

  // A page served from a cache can be hours old: say so before any network answer.
  check();
  arm();
  window.addEventListener("pageshow", check);                  // the back button can bring back an hours-old page
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return clearTimeout(timer);
    check();
    if (Date.now() - last < 6e4) next(); else go();            // at most one tab-switch fetch a minute
  });
  go();
})();
