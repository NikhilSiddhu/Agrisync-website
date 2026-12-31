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

// Jump to the low or high in the plotted 24 hours. Use the chart's existing
// input handling so the headline, readout, metrics and screen reader agree.
function addWeatherJumps(){
  const chart=document.querySelector('.wx-hero .wx-trace');
  const range=chart?.querySelector('.wx-scrub');
  if(!range || range.hidden || chart.querySelector('.ag-wx-jumps'))return;
  const points=Array.from(chart.querySelectorAll('[data-hour]'),p=>p.dataset);
  if(points.length!==24 || points.some(p=>!p.time || !Number.isFinite(Number(p.temp))))return;
  const hi=document.documentElement.lang==='hi';
  const group=document.createElement('div');
  group.className='ag-wx-jumps';
  group.role='group';
  group.setAttribute('aria-label',hi?'24 घंटे का तापमान':'24-hour temperature range');
  for(const [name,sign] of [[hi?'न्यूनतम':'Low',-1],[hi?'अधिकतम':'High',1]]){
    const index=points.reduce((a,p,i)=>sign*(Number(p.temp)-Number(points[a].temp))>0?i:a,0);
    const point=points[index];
    const btn=document.createElement('button');
    btn.type='button';
    btn.setAttribute('aria-label',name+' · '+point.hour);
    btn.append(name+' ');
    const value=document.createElement('strong');
    value.textContent=point.temp+'°';
    const time=document.createElement('span');
    time.textContent=point.time;
    btn.append(value,time);
    btn.addEventListener('click',()=>{
      range.value=String(index);
      range.dispatchEvent(new Event('input',{bubbles:true}));
      const feedback=chart.querySelector('[data-selection]');
      if(feedback)feedback.textContent=point.hour;
    });
    group.append(btn);
  }
  chart.append(group);
}
if(document.readyState==='complete')addWeatherJumps();
else addEventListener('load',addWeatherJumps,{once:true});
