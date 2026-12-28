/* Pages that only quote the current season (home, the seasons table): once the data is past stale_after, swap the live
   chip and sentence for the words the build wrote beside them. No fetch, no thresholds, no sentence of its own. */
(function () {
  var timer;
  function check() {
    var wait = Infinity;
    clearTimeout(timer);
    document.querySelectorAll("[data-until]").forEach(function (e) {
      var ms = Date.parse(e.dataset.until) - Date.now();
      if (ms >= 0) { wait = Math.min(wait, ms); return; }
      e.textContent = e.dataset.offline;
      e.removeAttribute("data-until");
      if (e.dataset.state) e.dataset.state = "offline";
    });
    if (wait < Infinity) timer = setTimeout(check, Math.min(wait + 50, 2147483647));
  }
  check();
  document.addEventListener("visibilitychange", check);
  window.addEventListener("pageshow", check);
})();
