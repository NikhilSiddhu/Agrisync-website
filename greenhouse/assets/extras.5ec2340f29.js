
import './language.82239e5d08.js';

const lang=document.documentElement.lang;
const tr=(en,hi)=>lang==='hi'?hi:en;
const root=document.getElementById('main');
const folder=new URL('../',new URL(document.body.dataset.data,document.baseURI));
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register(new URL('sw.js',folder),{scope:folder.pathname}).catch(()=>{});
}
function el(tag,txt,parent) {
  const node=document.createElement(tag);
  node.textContent=txt;
  parent.append(node);
  return node;
}
function button(label,parent,action) {
  const b=el('button',label,parent);
  b.type='button'; b.onclick=action;
  return b;
}

// A scrubber over the same complete-week ERA5 ranges used on card 11.
// It is independent of the optional current season and never represents tonight.
function historicalWeeks(rows) {
  const hero=root.querySelector('.gh-weeks');
  if (!hero || !rows.length || rows.some((r,i)=>r.iso_week!==i+1 ||
      !Number.isFinite(r.low) || !Number.isFinite(r.high) || r.low>r.high)) return;
  const title=tr('Hapur nights','हापुड़ की रातें');
  el('small',title+' · ERA5 · 1951–2025 · '+tr('5th–95th percentiles','5–95 प्रतिशतक'),hero);
  const label=el('label','',hero);
  const result=el('output','',hero);
  const plot=el('div','',hero);
  const chart=document.createElementNS('http://www.w3.org/2000/svg','svg');
  chart.setAttribute('viewBox','0 0 400 40');
  chart.setAttribute('aria-hidden','true');
  chart.setAttribute('preserveAspectRatio','none');
  const min=Math.min(...rows.map(r=>r.low)),max=Math.max(...rows.map(r=>r.high));
  const y=n=>38-36*(n-min)/(max-min||1);
  const x=i=>400*i/(rows.length-1||1);
  const curve=(key)=>rows.map((r,i)=>x(i)+','+y(r[key]));
  const band=document.createElementNS(chart.namespaceURI,'polygon');
  band.setAttribute('points',[...curve('high'),...curve('low').reverse()].join(' '));
  band.setAttribute('fill','#f2e4aa88');
  band.setAttribute('stroke','#ffe6b0');
  chart.append(band);plot.append(chart);
  const week=el('input','',plot);
  week.type='range';week.min=1;week.max=rows.length;
  week.value=Math.min(40,rows.length);week.id=label.htmlFor='gh-week';
  week.setAttribute('aria-label',title+' · '+tr('ISO week','आईएसओ हफ़्ता'));
  result.setAttribute('for',week.id);
  function select() {
    const row=rows[Number(week.value)-1];
    label.textContent=tr('Week ','हफ़्ता ')+row.iso_week;
    result.textContent=row.low+'–'+row.high+' °C';
    week.setAttribute('aria-valuetext',label.textContent+' · '+result.textContent);
  }
  // Representative weeks make it possible to explore a season using a single
  // tap. The selected ISO week and its historic range still come from ERA5.
  const jumps=el('nav','',hero);
  jumps.className='gh-month-jumps';
  jumps.setAttribute('aria-label',tr('Jump to a month','महीना चुनें'));
  const names=tr(['Jan','Apr','Jul','Oct','Dec'],['जन','अप्रै','जुल','अक्टू','दिस']);
  [2,15,28,41,51].forEach((n,i)=>{
    if(n>rows.length)return;
    const jump=button(names[i],jumps,()=>{
      week.value=String(n);
      select();
    });
    jump.setAttribute('aria-label',tr('Week ','हफ़्ता ')+n+' · '+names[i]);
  });
  week.addEventListener('input',select);
  select();
}

async function nights() {
  const c=document.getElementById('c11');
  const desc=c.querySelector('.gh-describe');
  const raw=await fetch(new URL('data/nights.json',folder));
  if (!raw.ok) throw Error('unavailable');
  const spread=await raw.json();
  historicalWeeks(spread);
  const found={reason:'unavailable'};
  const weeks=found.data?.weeks||[];
  const ranges = new Map(spread.map(w=>[w.iso_week,w]));
  const rows=weeks.length ? weeks.map(w=>({...w,low:ranges.get(w.iso_week)?.low,high:ranges.get(w.iso_week)?.high})) : spread;
  const fig=el('figure','',c);
  desc.after(fig);
  fig.className='gh-fig';
  const title=tr('Night temperature · °C','रात का तापमान · °C');
  el('figcaption',title,fig);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 600 220');svg.setAttribute('role','img');svg.setAttribute('aria-label',title);
  const values=rows.flatMap(r=>[r.low,r.high,r.night_mean_c]).filter(Number.isFinite);
  const lo=values.length?Math.floor(Math.min(...values))-1:0;
  const hi=values.length?Math.ceil(Math.max(...values))+1:1;
  const y=v=>171-(v-lo)*145/(hi-lo);
  const step=532/rows.length;
  function mark(name,attrs){
    const shape=document.createElementNS(svg.namespaceURI,name);
    for(const [k,v] of Object.entries(attrs))shape.setAttribute(k,v);
    svg.append(shape);
    return shape;
  }
  for(const n of [lo,Math.round((lo+hi)/2),hi]){
    mark('line',{x1:50,x2:594,y1:y(n),y2:y(n),stroke:'#c8ceca'});
    mark('text',{x:42,y:y(n)+7,'text-anchor':'end','font-size':22,fill:'#3c4a40'}).textContent=n;
  }
  const details=el('details','',fig);
  el('summary',tr('Table','तालिका देखें'),details);
  const table=el('table','',details);
  const head=table.createTHead().insertRow();
  for (const h of [tr('Week','हफ़्ता'),tr('Usual · °C','आम सीमा · °C'),tr('Box · °C','बॉक्स · °C')]) el('th',h,head).scope='col';
  const body=table.createTBody();
  rows.forEach((r,i)=>{
    const x=52+step*(i+.5), width=Math.min(50,step);
    const hasRange=Number.isFinite(r.low)&&Number.isFinite(r.high);
    if (hasRange) mark('rect',{x:x-width/2,y:y(r.high),width,height:y(r.low)-y(r.high),fill:'#bac2bc'});
    if (i===0 || i===rows.length-1 || i===Math.floor(rows.length/2)) {
      mark('text',{x,y:204,'text-anchor':'middle','font-size':22,fill:'#3c4a40'}).textContent=r.iso_week;
    }
    if (r.sensor==='ok')mark('circle',{cx:x,cy:y(r.night_mean_c),r:4,fill:'#2f5f86'});
    else if (r.sensor)mark('path',{d:'M'+(x-width/3)+' 24l'+width*.7+' 164',stroke:'#7e3218','stroke-width':2,'stroke-dasharray':'4 4'});
    const row=body.insertRow();
    el('th',r.week_start||r.iso_week,row).scope='row';
    row.insertCell().textContent=hasRange?r.low+' – '+r.high:'—';
    row.insertCell().textContent=r.sensor==='ok'?r.night_mean_c+(r.partial?' *':''):
      (r.sensor==='fault'?tr('Sensor fault','सेंसर में खराबी'):r.sensor==='offline'?tr('Offline','ऑफ़लाइन'):'—');
  });
  fig.insertBefore(svg,details);
  if (weeks.length) {
    const refresh=()=>{
      const old=found.state==='asof'||Date.now()>Date.parse(found.data.stale_after);
      desc.textContent=(old?tr('Older readings from ','पुराने माप · '):tr('As of ','आँकड़े '))+(found.asOf||'—')+
        tr(' · Blue dots show field measurements. * Partial week.',' · नीले बिंदु खेत के माप हैं। * अधूरा हफ़्ता।');
    };
    refresh();
    const delay=Date.parse(found.data.stale_after)-Date.now();
    if(delay>=0 && delay<2147483600)setTimeout(refresh,delay+20);
    document.addEventListener('visibilitychange',refresh);
  } else if (found.reason==='no-season') {
    desc.textContent=tr('No active season. Only the historical range is shown.','अभी कोई सक्रिय सीज़न नहीं है। केवल पिछली सीमा दिखाई गई है।');
  } else if (found.reason!=='no-weeks') {
    desc.textContent=tr('The field feed is unavailable. Only the historical range is shown.','खेत का डेटा उपलब्ध नहीं है। केवल पिछली सीमा दिखाई गई है।');
  } else {
    desc.textContent=tr('Readings start when the box is back in the field.','बॉक्स खेत में वापस लगने पर रीडिंग शुरू होगी।');
  }
}
nights().catch(()=>{});
async function co2() {
  const file=await fetch(new URL('data/global.json',folder));
  const fallback=(await file.json()).co2_latest;
  const result={data:fallback};
  if(result.data) el('p','NOAA · '+result.data.month+' · '+result.data.ppm+' ppm',document.getElementById('c6'));
}
co2().catch(()=>{});

// Local checks are optional. Nothing is sent to the field server.
for (const id of ['c4','c12']) {
  const card=document.getElementById(id);
  const box=document.createElement('details');
  const question=tr('Why does extra CO₂ warm the surface?','ज़्यादा CO₂ से धरती की सतह क्यों गर्म होती है?');
  el('summary',question,box);
  const reply=el('p','',box);
  reply.setAttribute('role','status');
  const choices=[tr('More sunlight arrives','ज़्यादा धूप आती है'),tr('Less heat escapes at first','शुरू में कम गर्मी बाहर जाती है'),
                 tr('The Sun gets hotter','सूरज गर्म होता है'),tr('I am unsure','पता नहीं')];
  choices.forEach((label,i)=>button(label,box,()=>{
    reply.textContent=i===1?tr('Yes. At first less heat escapes.','सही। शुरू में कम गर्मी बाहर जाती है।'):
        tr('At first less heat escapes. See the model on card six.','शुरू में कम गर्मी बाहर जाती है। छठे कार्ड का मॉडल देखें।');
  }));
  button(tr('Skip','छोड़ें'),box,()=>{box.open=false;});
  if(id==='c4')card.querySelector('h2').before(box); else card.append(box);
}

const synth=window.speechSynthesis;
const recordings=new Set((document.body.dataset.recordings||'').split(' '));
let active;
let request=0;
function stop() {
  request++;
  if(active?.card) active.card.querySelector('.gh-listen')?.setAttribute('aria-pressed','false');
  if(active instanceof HTMLAudioElement) active.pause();
  if(window.SpeechSynthesisUtterance && active instanceof SpeechSynthesisUtterance) synth.cancel();
  active=null;
}
for(const card of root.querySelectorAll('.gh-card')){
  const status=el('span','',card);status.setAttribute('role','status');
  const listen=tr('Listen','सुनें');
  const play=button(listen,card,()=>{
    const speaking=active?.card===card;
    stop();
    if(speaking) return;
    const id=request;
    status.textContent='';
    function finish(){ if(id===request) {active=null;play.setAttribute('aria-pressed','false');} }
    function read(wait=true) {
      if (request!==id) return;
      const voice=synth?.getVoices().find(v=>v.lang.toLowerCase().split(/[-_]/)[0]===lang);
      if(!voice && wait && synth?.addEventListener){
        active={card};
        const retry=()=>{clearTimeout(timer);synth.removeEventListener('voiceschanged',retry);read(false);};
        const timer=setTimeout(retry,750);
        synth.addEventListener('voiceschanged',retry);
        return;
      }
      function missing(){if(id===request)status.textContent=tr('Voice unavailable','आवाज़ उपलब्ध नहीं');finish();}
      if(!voice || !window.SpeechSynthesisUtterance) return missing();
      const text=[card.querySelector('h2'),...card.querySelectorAll(':scope > p:not(.gh-k,.gh-source)')].map(n=>n.textContent).join(' ');
      const utterance=new SpeechSynthesisUtterance(text);
      utterance.voice=voice;utterance.lang=voice.lang;utterance.card=card;
      utterance.onend=finish;utterance.onerror=missing;
      active=utterance;synth.speak(utterance);
    }
    play.setAttribute('aria-pressed','true');
    const formats=[['opus','audio/ogg; codecs="opus"'],['m4a','audio/mp4']];
    function recorded(){
      if(request!==id)return;
      while(formats.length){
        const [ext,mime]=formats.shift(), name=card.id+'.'+ext;
        if(!recordings.has(name))continue;
        const clip=new Audio();
        if(!clip.canPlayType(mime))continue;
        clip.card=card;
        active=clip;
        // A failed source can both fire error and reject play(). Advance once.
        const failed=()=>{
          if(active!==clip)return;
          active=null;
          clip.onerror=clip.onended=null;
          recorded();
        };
        clip.onended=finish;
        clip.onerror=failed;
        clip.src=new URL('audio/'+lang+'/'+name,folder);
        clip.play().catch(failed);
        return;
      }
      read();
    }
    recorded();
  });
  play.className='gh-listen';
  play.setAttribute('aria-pressed','false');
  card.querySelector(':scope > .gh-source')?.before(play,status);
}
root.addEventListener('gh:step',stop);
window.addEventListener('pagehide',stop);

// The desktop index follows the reader. Narrow screens use the stepper instead.
const contents=root.querySelector('.gh-map');
if(contents) {
  const links=[...contents.querySelectorAll('a')];
  const parts=links.map(link=>document.getElementById(link.hash.slice(1)));
  let activeLink,frame;
  function update(){
    frame=0;
    if(!contents.offsetWidth)return;
    let i=parts.length-1;
    while(i>0 && parts[i].getBoundingClientRect().top>Math.max(136,innerHeight*.32))i--;
    if(activeLink===links[i])return;
    activeLink?.removeAttribute('aria-current');
    activeLink=links[i];
    activeLink.setAttribute('aria-current','location');
    const y=activeLink.offsetTop, bottom=y+activeLink.offsetHeight;
    if(y<contents.scrollTop)contents.scrollTop=y;
    else if(bottom>contents.scrollTop+contents.clientHeight)contents.scrollTop=bottom-contents.clientHeight;
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(update);}
  addEventListener('resize',schedule);
  addEventListener('scroll',schedule,{passive:true});
  update();
}
