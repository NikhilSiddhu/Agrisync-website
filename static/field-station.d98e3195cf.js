/* Each pin is a direct Learn link until its native disclosure button is ready. */
document.querySelectorAll(".ag-field-art").forEach(art => {
  let current = null;
  function close(restoreFocus = false) {
    if (!current) return;
    const { pin, tip } = current;
    current = null;
    delete art.dataset.part;
    tip.hidden = true;
    pin.setAttribute("aria-expanded", "false");
    pin.removeAttribute("aria-describedby");
    if (restoreFocus) pin.focus({ preventScroll: true });
  }

  function place() {
    if (!current) return;
    const { pin, tip } = current;
    const w = art.clientWidth, h = art.clientHeight;
    const x = pin.offsetLeft, y = pin.offsetTop;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    const gap = 25;
    let left = x - tw / 2, top = y - th / 2;
    if (x + gap + tw <= w) left = x + gap;
    else if (x >= gap + tw) left = x - gap - tw;
    else top = y < h / 2 ? y + gap : y - gap - th;
    tip.style.left = Math.max(0, Math.min(left, w - tw)) + "px";
    tip.style.top = Math.max(0, Math.min(top, h - th)) + "px";
  }

  const pins = Array.from(art.querySelectorAll("a.ag-field-pin"), link => {
    const tip = link.nextElementSibling;
    const pin = document.createElement("button");
    pin.type = "button";
    pin.className = link.className;
    pin.dataset.part = link.dataset.part;
    pin.textContent = link.textContent;
    pin.setAttribute("aria-label", link.getAttribute("aria-label"));
    pin.setAttribute("aria-controls", tip.id);
    pin.setAttribute("aria-expanded", "false");
    pin.addEventListener("click", () => {
      const same = current && current.pin === pin;
      close();
      if (same) return;
      current = { pin, tip };
      art.dataset.part = pin.dataset.part;
      tip.hidden = false;
      tip.scrollTop = 0;
      pin.setAttribute("aria-expanded", "true");
      pin.setAttribute("aria-describedby", "station-fact-" + pin.dataset.part);
      place();
    });
    pin.addEventListener("keydown", event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = pins[(pins.indexOf(pin) + step + pins.length) % pins.length];
      const wasOpen = Boolean(current);
      next.focus();
      if (wasOpen) next.click();
    });
    tip.querySelector(".ag-field-dismiss").addEventListener("click", () => close(true));
    link.replaceWith(pin);
    return pin;
  });
  document.addEventListener("keydown", event => {
    if (current && event.key === "Escape") close(true);
  });
  function closeOutside(event) {
    if (current && !current.pin.contains(event.target) && !current.tip.contains(event.target)) close();
  }
  document.addEventListener("click", closeOutside);
  document.addEventListener("focusin", closeOutside);
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(place);
    observer.observe(art);
    art.querySelectorAll(".ag-field-tip").forEach(tip => observer.observe(tip));
  } else window.addEventListener("resize", place);
});
