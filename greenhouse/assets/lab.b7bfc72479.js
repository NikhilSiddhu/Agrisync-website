import './language.82239e5d08.js';
import { column, TS_REF } from './ssm.548e0f6c77.js';
import { FEEDBACKS, eqWarming, erfCo2, CO2_1750, twoBox } from './climate.172fb5c5dc.js';

if ('serviceWorker' in navigator) {
  const root = new URL('../',new URL(document.body.dataset.data,document.baseURI));
  navigator.serviceWorker.register(new URL('sw.js',root),{scope:root.pathname}).catch(()=>{});
}
const hi = document.documentElement.lang === 'hi';
const tr = (en, hindi) => hi ? hindi : en;
const get = id => document.getElementById(id);
const co2 = get('co2');
const fmt = n => new Intl.NumberFormat('en-IN', {maximumFractionDigits: 3}).format(n);
const guide = get('guide');
try { guide.hidden = localStorage.getItem('gh-lab-guide') === 'seen'; } catch {}
guide.querySelector('button').onclick = () => {
  guide.hidden = true;
  try { localStorage.setItem('gh-lab-guide', 'seen'); } catch {}
};
const dial = get('feedback');
for (const option of FEEDBACKS) dial.add(new Option(option[hi ? 'hi' : 'en'],option.key));
dial.value = 'clouds';

const scales = {
  1:[0,0.4,'W/m²/cm⁻¹',tr('Wavenumber · cm⁻¹','तरंग संख्या · cm⁻¹')],
  2:[0,26,'km',tr('Wavenumber · cm⁻¹','तरंग संख्या · cm⁻¹')],
  3:[0,4,'K',tr('Feedback stage','प्रतिक्रिया चरण')],
  4:[-1,2,'K',tr('Year','वर्ष')],
  5:[-1.2,0.4,tr('K/day','K/दिन'),tr('Pressure · hPa','दाब · hPa')]
};
const tick = n => fmt(Math.round(n*100)/100);
function panel(id, headings, rows, summary, annotation) {
  const root = get('p'+id);
  root.querySelector('.summary').textContent = summary;
  if (!rows.length || rows.some(r=>r.slice(1).some(v=>!Number.isFinite(v)))) {
    root.querySelector('.summary').textContent = tr('Chart unavailable','चित्र उपलब्ध नहीं');
    root.querySelector('.graph').replaceChildren();
    root.querySelector('.values').replaceChildren();
    return;
  }
  const graph = root.querySelector('.graph');
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  const width = Math.min(850,Math.max(288,graph.clientWidth));
  const height = width<500 ? 219 : 306;
  const left=44,right=width-21,bottom=height-32;
  const [lo,hi,unit,axisTitle]=scales[id];
  svg.setAttribute('viewBox','0 0 '+width+' '+height);
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',root.querySelector('h2').textContent+' · '+summary);
  const linear = id!==3;
  const x = i => linear
    ? left+(right-left)*(rows[i][0]-rows[0][0])/(rows.at(-1)[0]-rows[0][0]||1)
    : left+(right-left)*(i+0.5)/rows.length;
  const y = v => bottom-(bottom-15)*(v-lo)/(hi-lo);
  const mark=(name,attrs,text)=>{
    const el=document.createElementNS(svg.namespaceURI,name);
    for (const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
    if (text!==undefined)el.textContent=text;
    svg.append(el);
  };
  const tickLabel=(x,y,text,align='middle')=>mark('text',{x,y,fill:'#3c4a40','text-anchor':align,'font-size':13},text);
  // The likely range applies to a doubling with all feedbacks. Its location stays
  // fixed as the reader selects earlier stages of the calculation.
  if(id===3){
    mark('path',{'data-likely-band':'',d:`M${left} ${y(4)}H${right}V${y(2.5)}H${left}Z`,fill:'#d9e8f3'});
  }
  const ticks=id===4 ? [-1,0,1,2] : Array.from({length:5},(_,i)=>lo+(hi-lo)*i/4);
  for(const n of ticks){
    mark('line',{x1:left,y1:y(n),x2:right,y2:y(n),stroke:Math.abs(n)<1e-8?'#647268':'#d6dad5'});
    tickLabel(left-7,y(n)+4,tick(n),'end');
  }
  if(linear){
    for(const i of [0,Math.floor(rows.length/2),rows.length-1]){
      tickLabel(x(i),bottom+21,id===4?rows[i][0]:Math.round(rows[i][0]));
    }
    for(let k=1;k<headings.length;k++){
      mark('polyline',{fill:'none',stroke:k===1?'#2f5f86':'#953918','stroke-width':2.15,
        'stroke-dasharray':k===2?'5 4':'none',points:rows.map((r,i)=>x(i)+','+y(r[k])).join(' ')});
    }
  }else{
    for(const value of [4,2.5]){
      mark('line',{x1:left,x2:right,y1:y(value),y2:y(value),stroke:'#365f7c','stroke-dasharray':'5 3'});
    }
    tickLabel(left-7,y(2.5)+4,'2.5','end');
    const barWidth=(right-left)*.48/rows.length;
    rows.forEach((row,i)=>{
      const chosen=FEEDBACKS[i].key===dial.value;
      mark('rect',{x:x(i)-barWidth/2,y:y(row[1]),width:barWidth,height:bottom-y(row[1]),
            fill:chosen?'#3f5e39':'#bac4bd',rx:3,'data-selected':String(chosen)});
      tickLabel(x(i),bottom+21,(chosen?'✓ ':'')+(i+1));
      tickLabel(x(i),y(row[1])-6,tick(row[1]));
    });
  }
  const axis=document.createElement('div');
  axis.className='axis';
  for(const text of [unit,axisTitle]){
    const item=document.createElement('span');item.textContent=text;axis.append(item);
  }
  graph.replaceChildren(axis,svg);
  if (annotation) {
    const note=document.createElement('div');
    note.className='lab-delta';
    note.textContent=annotation;
    graph.prepend(note);
    svg.setAttribute('aria-label',svg.getAttribute('aria-label')+' · '+annotation);
  }
  const table = document.createElement('table');
  const header = table.createTHead().insertRow();
  for (const h of headings) {
    const th = document.createElement('th');
    th.scope='col';
    th.textContent = h;
    header.append(th);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    row.forEach((value,i)=>{
      const cell=document.createElement(i?'td':'th');
      if(!i)cell.scope='row';
      cell.textContent=typeof value==='number' && !(id===4 && i===0)?fmt(value):value;
      tr.append(cell);
    });
  }
  root.querySelector('.values').replaceChildren(table);
}

const base = column(TS_REF,280);
const presets = document.querySelectorAll('[data-ppm]');
let historyRows;
function render() {
  const ppm = Number(co2.value), model = column(TS_REF,ppm);
  get('ppm').textContent = ppm+' ppm';
  co2.setAttribute('aria-valuetext',ppm+' ppm');
  for(const preset of presets)preset.setAttribute('aria-pressed',String(Number(preset.dataset.ppm)===ppm));
  const compare = tr('Blue shows 280 ppm. The dashed line shows ','नीली रेखा 280 ppm की है। टूटी रेखा ') + ppm + ' ppm.';
  const pair = (x,a,b) => x.map((v,i)=>[v,a[i],b[i]]);
  const labels = unit => ['cm⁻¹','280 ppm · '+unit,ppm+' ppm · '+unit];
  const delta=model.olr-base.olr;
  const rounded=new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(delta).replace('-', '−');
  const insight=ppm===280
    ? tr('At 280 ppm the two lines overlap. The same amount of heat escapes.',
         '280 ppm पर दोनों रेखाएँ एक साथ हैं। उतनी ही गर्मी बाहर जाती है।')
    : tr('At the same temperature, more CO₂ lets less heat escape to space.',
         'तापमान एक जैसा रहे तो ज़्यादा CO₂ होने पर कम गर्मी अंतरिक्ष में जाती है।');
  panel(1,labels('W/m²/cm⁻¹'),pair(base.nu,base.olrSpectrum,model.olrSpectrum),
        insight+' '+compare,
        tr('Change from 280 ppm','280 ppm से बदलाव')+' · ΔOLR = '+rounded+' W/m²');
  panel(2,labels('km'),pair(base.nu,base.emissionHeightKm,model.emissionHeightKm),compare);
  const forcing = erfCo2(CO2_1750*2);
  panel(3,[tr('Feedback','प्रतिक्रिया'),'K'],FEEDBACKS.map((f,i)=>[(i+1)+'. '+f[hi?'hi':'en'],eqWarming(forcing,f.key)]),
        tr('Doubling CO₂ · selected feedback ','CO₂ दोगुनी होने पर · चुनी गई प्रतिक्रिया ') +
        String(dial.selectedIndex+1)+' · '+fmt(eqWarming(forcing,dial.value))+' K. '+
        tr('Shaded band shows the likely range with all feedbacks','छायांकित पट्टी सभी प्रतिक्रियाओं के साथ संभावित सीमा दिखाती है')+' (2.5–4 K).');
  const layers = base.pHpa.map((p,i)=>[p,model.heatingKPerDay[i]-base.heatingKPerDay[i]]).filter(([p])=>p>=10 && p<=60);
  panel(5,['hPa','Δ K/day'],layers,tr('Change in heating at fixed temperature, 10–60 hPa','स्थिर तापमान पर गर्म होने की दर में बदलाव, 10–60 hPa'));
}
for (const preset of presets) preset.onclick=()=>{co2.value=preset.dataset.ppm;render();};
let frame;
function redraw(){
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(render);
}
co2.addEventListener('input',redraw);
co2.addEventListener('change',()=>{cancelAnimationFrame(frame);render();});
dial.addEventListener('change',render);
render();

async function historyPanel() {
  async function load(name) {
    const r = await fetch(document.body.dataset.data+name+'.json',{credentials:'omit'});
    if (!r.ok) throw Error('unavailable');
    return r.json();
  }
  const [hist,global] = await Promise.all([load('erf_history'),load('global')]);
  const total = hist.years.map((_,i)=>Object.values(hist.erf).reduce((s,v)=>s+v[i],0));
  const temperatures = twoBox(total);
  const model = new Map(hist.years.map((y,i)=>[y,temperatures[i]]));
  const obs = new Map(global.temp_obs.values);
  const baseline = series => Array.from({length:51},(_,i)=>series.get(1850+i)).reduce((a,b)=>a+b)/51;
  const a=baseline(obs), b=baseline(model);
  const rows = [...obs].filter(([year])=>model.has(year)).map(([year,t])=>[year,t-a,model.get(year)-b]);
  historyRows=rows;
  drawHistory();
}
function drawHistory(){
  panel(4,[tr('Year','वर्ष'),tr('Measured · K','माप · K'),tr('Model · K','मॉडल · K')],historyRows,
        tr('Measured HadCRUT5 in blue, two-box model dashed. Change from 1850–1900.','नीली रेखा HadCRUT5 का माप है। टूटी रेखा मॉडल का अनुमान है। बदलाव 1850–1900 से।'));
}
historyPanel().catch(()=>{get('p4').querySelector('.summary').textContent=tr('History unavailable','इतिहास उपलब्ध नहीं');});
let resizeTimer;
window.addEventListener('resize',()=>{
  clearTimeout(resizeTimer);
  resizeTimer=setTimeout(()=>{render();if(historyRows)drawHistory();},150);
});
