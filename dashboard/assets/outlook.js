(() => {
  function attach(panel) {
    if (panel.hasAttribute('data-ao-ready')) return;
    const input = panel.querySelector('.ao-slider');
    const samples = Array.from(panel.querySelectorAll('[data-ao-temp]'));
    const marker = panel.querySelector('.ao-cursor');
    const status = panel.querySelector('[data-ao-old]');
    const deadline = Date.parse(panel.querySelector('.ao-valid time').dateTime);
    const updateStatus = () => {
      const expired = panel.dataset.aoState === 'expired' || !Number.isFinite(deadline) || Date.now() >= deadline;
      panel.dataset.aoState = expired ? 'expired' : 'current';
      status.textContent = expired ? status.dataset.aoOld : status.dataset.aoNow;
    };
    updateStatus();
    let timer;
    panel.addEventListener('ag-retire',()=>{
      window.removeEventListener('pageshow',updateStatus);
      document.removeEventListener('visibilitychange',updateStatus);
      clearTimeout(timer);
    },{once:true});
    window.addEventListener('pageshow', updateStatus);
    document.addEventListener('visibilitychange', updateStatus);
    if (deadline > Date.now()) {
      timer=window.setTimeout(updateStatus, Math.max(0, deadline - Date.now()) + 10);
    }
    panel.setAttribute('data-ao-ready', '');
    if (!input || samples.length !== 24) return;
    const number = panel.querySelector('[data-ao-value]');
    const time = panel.querySelector('[data-ao-slot]');
    const count = panel.querySelector('[data-ao-models]');
    const show = index => {
      const point = samples[index];
      if (!point) return;
      const {aoTemp, aoDate, aoCount} = point.dataset;
      number.textContent = aoTemp;
      time.textContent = aoDate;
      count.textContent = aoCount;
      marker.setAttribute('transform', 'translate(' + point.getAttribute('cx') + ' 0)');
      marker.querySelector('circle').setAttribute('cy', point.getAttribute('cy'));
      panel.setAttribute('data-ao-selected', '');
    };
    const controls = panel.querySelector('.ao-controls');
    const buttons = controls.querySelectorAll('button');
    const select = () => {
      for (const button of buttons) {
        const next = input.valueAsNumber + Number(button.dataset.by);
        button.setAttribute('aria-disabled', String(next < 0 || next >= samples.length));
      }
      show(input.valueAsNumber);
      input.setAttribute('aria-valuetext', time.textContent + ', ' + number.textContent + ' °C, ' + count.textContent);
    };
    input.addEventListener('input', select);
    input.addEventListener('focus', select);
    input.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || event.buttons || input === document.activeElement) return;
      const box = input.getBoundingClientRect();
      const index = Math.round(23 * (event.clientX - box.left) / box.width);
      show(Math.max(0, Math.min(23, index)));
    });
    input.addEventListener('pointerleave', select);
    for (const button of buttons) {
      button.addEventListener('click', () => {
        input.valueAsNumber += Number(button.dataset.by);
        select();
      });
    }
    controls.hidden = false;
    input.hidden = false;
    select();
  }
  function init() { document.querySelectorAll('.ag-outlook').forEach(attach); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
  document.addEventListener('ag-refresh',init);
})();

(() => {
  const panel = document.getElementById('forecast');
  const slider = panel?.querySelector('.ao-slider');
  if (!slider || slider.hidden) return;
  const hourly = document.querySelector('details#hourly');
  const jumps = panel.querySelector('.ao-jumps');
  if (jumps) {
    jumps.addEventListener('click', event => {
      const button = event.target.closest('[data-ao-index]');
      if (!button) return;
      slider.value = button.dataset.aoIndex;
      slider.dispatchEvent(new Event('input'));
    });
    jumps.hidden = false;
  }
  // The potato page shares the chart but links to a separate hourly page.
  const link = panel.querySelector('a[href="#hourly"]');
  if (!hourly || !link) return;
  const rows = [...hourly.querySelectorAll('tbody tr')];
  function reveal() {
    hourly.open = true;
    const selected = rows[slider.valueAsNumber];
    if (selected) {
      const region = hourly.querySelector('[role=region]');
      region.scrollTop += selected.getBoundingClientRect().top - region.getBoundingClientRect().top
                        - (region.clientHeight - selected.offsetHeight) / 2;
    }
  }
  function mark() {
    rows.forEach((row, i) => {
      if (i === slider.valueAsNumber) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
    });
  }
  mark();
  slider.addEventListener('input', mark);
  panel.querySelector('.ao-controls').addEventListener('click', mark);
  link.addEventListener('click', reveal);
  if (location.hash === '#hourly') reveal();
  window.addEventListener('hashchange', () => { if (location.hash === '#hourly') reveal(); });
})();
