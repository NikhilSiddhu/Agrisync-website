export function pickLang(tz, query, stored) {
  for (const value of [new URLSearchParams(query).get('lang'),stored]) {
    if (value === 'hi' || value === 'en') return value;
  }
  return ['Asia/Kolkata','Asia/Calcutta'].includes(tz) ? 'hi' : 'en';
}

const norm=name=>name.trim().toLocaleLowerCase().normalize('NFC');
function near(a,b) {
  if(a.length<4 || Math.abs(a.length-b.length)>1)return false;
  let i=0,j=0,changes=0;
  while(i<a.length && j<b.length){
    if(a[i]===b[j]){i++;j++;continue;}
    if(++changes>1)return false;
    if(a.length>=b.length)i++;
    if(b.length>=a.length)j++;
  }
  return changes+(a.length-i)+(b.length-j)<=1;
}

export function searchVillage(query, villages) {
  const q = norm(query);
  const names=v=>[v.name_en,v.name_hi].filter(Boolean).map(norm);
  const exact=villages.filter(v=>names(v).some(n=>n.includes(q)));
  return exact.length ? exact : villages.filter(v=>names(v).some(n=>near(q,n)));
}

if (typeof document !== 'undefined') {
  const lang = document.documentElement.lang;
  const requested = new URLSearchParams(location.search).get('lang');
  let stored;
  try { stored = localStorage.getItem('ag-lang'); } catch {}
  const choice = requested || (location.pathname.startsWith('/weather/hi/') ? 'hi' : null);
  const target = pickLang(Intl.DateTimeFormat().resolvedOptions().timeZone,
                          choice ? '?lang='+choice : '',stored);
  if (requested === 'hi' || requested === 'en') {
    try { localStorage.setItem('ag-lang', target); } catch {}
  }
  if (target !== lang) {
    const prefix = target === 'hi' ? '/weather/hi/' : '/weather/';
    location.replace(prefix + document.body.dataset.file + '?lang=' + target + location.hash);
  }
  const search = document.getElementById('find');
  if (search) search.addEventListener('input', () => {
    const rows=Array.from(document.querySelectorAll('[data-names]'),row=>({
      row,name_en:row.dataset.names,name_hi:row.dataset.hindi
    }));
    const match=new Set(searchVillage(search.value,rows));
    for(const item of rows) item.row.hidden=!match.has(item);
    const status=document.getElementById('wx-results');
    if(status){
      status.hidden=!search.value.trim();
      status.textContent=status.dataset.label+' · '+match.size;
    }
    const selected=document.querySelector('.wx-map-readout');
    if(selected)selected.hidden=true;
    for(const dot of document.querySelectorAll('[data-village]')){
      const hit=match.has(rows[Number(dot.dataset.village)]);
      dot.classList.remove('wx-picked');
      dot.style.opacity=hit?'1':'.12';
      dot.classList.toggle('wx-match',Boolean(search.value.trim()) && hit);
      dot.style.pointerEvents=hit?'auto':'none';
    }
  });
  function update() {
    for (const warning of document.querySelectorAll('[data-expiry]')) {
      const deadline = Date.parse(warning.dataset.expiry);
      warning.hidden = Number.isFinite(deadline) && Date.now() < deadline;
    }
    for (const message of document.querySelectorAll('[data-valid-until]')) {
      const deadline = Date.parse(message.dataset.validUntil);
      message.hidden = !Number.isFinite(deadline) || Date.now() >= deadline;
    }
  }
  update();
  setInterval(update,60000);
  document.addEventListener('visibilitychange',update);
}

if(typeof document!=='undefined'){
  const payload=id=>JSON.parse(document.getElementById(id).textContent);
  if(document.getElementById('locations')){
    import('./map.mjs').then(({renderMap})=>{
      const {geo,values,field}=payload('locations');
      const figure=document.getElementById('district-map');
      const layer=document.getElementById('layer');
      function draw(){
        figure.querySelector('div').innerHTML=renderMap(geo,values,layer.value,field);
        // Place labels at actual catalogue coordinates. Never draw a synthetic boundary.
        const svg=figure.querySelector('svg');
        const labels={'Hapur':[0,-19],'Pilkhua':[-8,-20],'Garhmukteshwar':[0,-18],
                      'Dhaulana':[-2,22],'Bahadurgarh':[0,24]};
        if(svg)for(const [i,row] of rows.entries()){
          const name=row.dataset.names;
          if(!Object.hasOwn(labels,name))continue;
          const point=svg.querySelector('[data-village="'+i+'"]');
          if(!point)continue;
          const [dx,dy]=labels[name];
          const x=Number(point.getAttribute('cx')),y=Number(point.getAttribute('cy'));
          const label=document.createElementNS('http://www.w3.org/2000/svg','text');
          label.setAttribute('class','wx-place-label');
          label.setAttribute('text-anchor','middle');
          label.setAttribute('x',Math.min(543,Math.max(66,x+dx)));
          label.setAttribute('y',y+dy);
          label.textContent=document.documentElement.lang==='hi'&&row.dataset.hindi?row.dataset.hindi:name;
          svg.append(label);
        }
        figure.hidden=false;
        document.getElementById('find').dispatchEvent(new Event('input'));
      }
      const read=figure.querySelector('.wx-map-readout');
      const rows=Array.from(document.querySelectorAll('[data-names]'));
      const highlight=event=>{
        const point=event.target.closest('[data-village]');
        if(!point)return;
        const row=rows[Number(point.dataset.village)];
        if(!row||row.hidden)return;
        for(const prev of figure.querySelectorAll('.wx-picked'))prev.classList.remove('wx-picked');
        point.classList.add('wx-picked');
        const column=layer.selectedIndex+1;
        read.textContent=row.children[0].textContent+' · '+layer.selectedOptions[0].textContent+' · '+row.children[column].textContent;
        read.hidden=false;
      };
      figure.addEventListener('pointerover',highlight);
      figure.addEventListener('click',highlight);
      layer.addEventListener('change',draw);draw();
    }).catch(()=>{}); // The village table is always present.
  }
  if(document.getElementById('meteogram') || document.querySelector('.tercile')){
    import('./meteogram.mjs').then(({drawPanel,meteogramModel,tercileBars,bindTimeline})=>{
      if(document.getElementById('meteogram')){
        const model=meteogramModel(payload('meteogram'));
        document.querySelectorAll('.wx-panel').forEach((panel,i)=>{
          const svg=drawPanel(model,i);
          if(svg){panel.querySelector('div').innerHTML=svg;panel.hidden=false;}
        });
        bindTimeline(model);
      }
      document.querySelectorAll('.tercile').forEach(el=>{el.innerHTML=tercileBars(JSON.parse(el.dataset.odds));});
    }).catch(()=>{}); // All numbers remain available as text.
  }
}

// The accessible range follows the same dated samples as the static graphic.
// Pointer previews do not alter the value selected by keyboard or touch.
if(typeof document!=='undefined'){
  const figure=document.querySelector('.wx-trace');
  if(figure){
    const range=figure.querySelector('.wx-scrub');
    const points=Array.from(figure.querySelectorAll('[data-hour]'));
    const cursor=figure.querySelector('.wx-cursor');
    const caption=figure.querySelector('[data-caption]');
    const tip=figure.querySelector('.wx-tip');
    const motion=figure.querySelector('.wx-move');
    const main=document.querySelector('[data-wx-temp]');
    const moment=document.querySelector('[data-wx-time]');
    const buttons=Array.from(motion.querySelectorAll('button'));
    const weather=document.getElementById('meteogram');
    const rows=weather?JSON.parse(weather.textContent).hourly:[];
    const metrics=Array.from(document.querySelectorAll('[data-metric]'));
    const metricTitle=document.querySelector('[data-metric-time]');
    const announce=figure.querySelector('[data-selection]');
    const draw=(i,exploring=true)=>{
      const sample=points[i];
      const x=Number(sample.getAttribute('cx'));
      const y=Number(sample.getAttribute('cy'));
      cursor.setAttribute('transform','translate('+x+' 0)');
      for(const dot of cursor.querySelectorAll('circle'))dot.setAttribute('cy',y);
      caption.textContent=sample.dataset.temp+' °C';
      main.textContent=sample.dataset.temp;
      moment.textContent=sample.dataset.moment;
      if(rows[i] && metricTitle){
        metricTitle.textContent=sample.dataset.metricTitle;
        for(const label of metrics){
          const n=rows[i][label.dataset.metric];
          label.textContent=Number.isFinite(n)?Number(n.toFixed(1)).toString():'—';
          if(Number.isFinite(n)){
            const unit=document.createElement('small');
            unit.textContent=' '+label.dataset.unit;
            label.append(unit);
          }
        }
      }
      tip.querySelector('[data-tip-time]').textContent=sample.dataset.time;
      tip.style.left='clamp(42px,'+(100*x/680)+'%,calc(100% - 42px))';
      tip.style.top=100*y/262+'%';
      tip.classList.toggle('wx-tip-below',y<92);
      tip.hidden=!exploring;
      figure.classList.toggle('wx-exploring',exploring);
    };
    const select=()=>{
      range.setAttribute('aria-valuetext',points[range.valueAsNumber].dataset.hour);
      draw(range.valueAsNumber);
      for(const button of buttons){
        button.setAttribute('aria-disabled',String(range.valueAsNumber+Number(button.dataset.step)<0||
                range.valueAsNumber+Number(button.dataset.step)>=points.length));
      }
    };
    if(points.length===Number(range.max)+1){
      for(const button of buttons){
        button.addEventListener('click',()=>{
          if(button.getAttribute('aria-disabled')==='true')return;
          range.value=range.valueAsNumber+Number(button.dataset.step);
          select();
          announce.textContent=points[range.valueAsNumber].dataset.hour;
        });
      }
      range.addEventListener('focus',select);
      range.addEventListener('input',select);
      range.addEventListener('pointermove',e=>{
        if(e.pointerType!=='mouse'||e.buttons)return;
        const b=range.getBoundingClientRect();
        draw(Math.max(0,Math.min(points.length-1,Math.round((e.clientX-b.left)/b.width*(points.length-1)))));
      });
      const restore=()=>draw(range.valueAsNumber,figure.contains(document.activeElement));
      range.addEventListener('pointerleave',restore);
      figure.addEventListener('focusout',()=>requestAnimationFrame(restore));
      range.hidden=false;
      motion.hidden=false;
      select();
      draw(range.valueAsNumber,false);
    }
  }
}
