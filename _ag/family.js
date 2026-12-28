// Home manages its own film transition. The chapter view can hide the night sky.
(() => {
  const header = document.querySelector('.nav');
  const sky = document.querySelector('.wx-hero.night, .page-home .gw-hero, .gh-main[data-url]>.gh-hero, .lab>.lab-hero');
  if (!header || document.querySelector('.ag-cinema')) return;
  function update(){
    const top = window.scrollY < 42;
    const clear = !!sky && top && sky.getBoundingClientRect().height > 0;
    header.classList.toggle('on-film', clear);
    header.classList.toggle('on-paper', !clear);
    header.classList.toggle('at-top', top);
  }
  update();
  addEventListener('pageshow', update);
  addEventListener('scroll', update, {passive:true});
  if (sky) {
    new ResizeObserver(update).observe(sky);
    new MutationObserver(update).observe(sky.parentNode,{attributes:true,attributeFilter:['class','data-step']});
  }
})();

// Show which chapter is in view in the clear masthead.
(() => {
  const getChapters=()=>[...document.querySelectorAll('.nav .links a[href^="#"]')]
    .map(a=>[a,document.getElementById(a.hash.slice(1))]).filter(([,el])=>el);
  let chapters=getChapters();
  if(!chapters.length)return;
  document.addEventListener("ag-refreshed",()=>{chapters=getChapters();request()});
  let current=null,queued=false;
  function update(){
    queued=false;
    let best=null,nearest=-Infinity;
    for(const [a,el] of chapters){
      const box=el.getBoundingClientRect();
      if(box.height && box.top<=130 && box.bottom>85 && box.top>nearest){best=a;nearest=box.top}
    }
    if(current===best)return;
    if(current)current.removeAttribute('aria-current');
    if(best)best.setAttribute('aria-current','location');
    current=best;
  }
  function request(){if(!queued){queued=true;requestAnimationFrame(update)}}
  addEventListener('pageshow',request);
  addEventListener('resize',request);
  addEventListener('scroll',request,{passive:true});
  request();
})();
