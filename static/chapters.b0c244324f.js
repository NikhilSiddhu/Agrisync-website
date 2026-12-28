// Tab from the condensed header into the visible chapter. Otherwise the
// browser jumps back to the off-screen crop switcher and changes bars.
(() => {
  const last = document.querySelector('.ag-capsule .ag-cap-pill');
  if (!last) return;
  last.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || event.shiftKey || event.metaKey || event.altKey || event.ctrlKey) return;
    const top = last.parentElement.getBoundingClientRect().bottom;
    const crops = document.querySelector('.ag-inset nav');
    if (!crops || crops.getBoundingClientRect().bottom > top) return;
    const chapter = Array.from(document.querySelectorAll('main section[id], main .ag-outlook, main .ag-archive'))
      .find(el => {
        const box = el.getBoundingClientRect();
        return box.bottom > top && box.top < innerHeight;
      });
    if (!chapter) return;
    chapter.tabIndex = -1;
    chapter.focus({preventScroll:true});
    if (document.activeElement === chapter) event.preventDefault();
  });
})();
