// X coordinates represent elapsed hours, not the number of rows.
const dec = x => x.toFixed(2);
const valid = Number.isFinite;
function runs(rows,keys){
  const out=[];
  let segment=[];
  for(const r of rows){
    if(keys.every(k=>valid(r[k]))) segment.push(r);
    else if(segment.length){out.push(segment);segment=[];}
  }
  if(segment.length)out.push(segment);
  return out;
}
export function meteogramModel(fc){
  let elapsed=0;
  const rows=[...fc.hourly,...fc.three_hourly].map((h,i)=>{
    const step=i<fc.hourly.length?1:3;
    elapsed+=step;
    return {...h,step,end:elapsed};
  });
  return {rows,hours:elapsed,lightAfterIdx:rows.findIndex(h=>h.end>90),
          panels:[['t_p50','td_p50'],['rain_mm'],['wind'],['cloud']],
          fanSegments:runs(rows,['t_p10','t_p50','t_p90'])};
}
export function drawPanel(model,k){
  const keys=model.panels[k];
  const numbers=model.rows.flatMap(r=>(k===0?[...keys,'t_p10','t_p90']:keys).map(key=>r[key])).filter(valid);
  if(!numbers.length)return '';
  const low=k===0?Math.floor(Math.min(...numbers)):0;
  const high=k===3?100:Math.max(low+1,Math.ceil(Math.max(...numbers)));
  const x=h=>42+570*h/model.hours;
  const y=v=>142-(v-low)*124/(high-low);
  const pt=(r,key)=>dec(x(r.end))+','+dec(y(r[key]));
  let svg='<svg viewBox="0 0 640 171" aria-hidden="true">';
  for (const value of [low,high]){
    svg+='<text font-size="14" x="5" y="'+dec(y(value)+4)+'">'+value+'</text>';
    svg+='<path stroke="#c8cfc5" d="M42 '+dec(y(value))+'h584"/>';
  }
  const interval=model.hours>96?24:12;
  for(let h=0;h<=model.hours;h+=interval){
    svg+='<path d="M'+dec(x(h))+' 18V142" stroke="#dedfd3" stroke-dasharray="3 5"/>';
    svg+='<text text-anchor="middle" font-size="13" x="'+dec(x(h))+'" y="163">+'+h+'</text>';}
  if(k===0){
    for(const run of model.fanSegments){
      const points=[...run.map(r=>pt(r,'t_p90')),...run.slice().reverse().map(r=>pt(r,'t_p10'))];
      svg+='<polygon fill="#cddec6" points="'+points.join(' ')+'"/>';
    }
  }
  if(k===1){
    for(const r of model.rows)if(valid(r.rain_mm) && r.rain_mm>0){
      svg+='<rect fill="#23577b" data-hours="'+r.step+'" x="'+dec(x(r.end-r.step))+'" y="'+dec(y(r.rain_mm))+
           '" width="'+dec((x(r.step)-x(0))*.92)+'" height="'+dec(142-y(r.rain_mm))+'"/>';
    }
  }else{
    for(const [i,key] of keys.entries()){
      for(const run of runs(model.rows,[key])){
        if(i===0 && k!==0 && run.length>1){
          svg+='<path d="M'+dec(x(run[0].end))+' 142L'+run.map(r=>pt(r,key)).join(' ')+'L'+dec(x(run.at(-1).end))+' 142Z" fill="#7a9058" opacity=".11"/>';
        }
        svg+='<polyline stroke="'+(i?'#94432a':'#2c4a2c')+'" fill="none" stroke-width="2.5" '+
             (i?'stroke-dasharray="4 4" ':'')+'points="'+run.map(r=>pt(r,key)).join(' ')+'"/>';
      }
    }
  }
  if(model.lightAfterIdx>=0)svg+='<rect x="'+dec(x(90))+'" y="12" width="'+dec(x(model.hours)-x(90))+'" height="134" fill="#ffffff" opacity=".32"/>';
  return svg+'<path class="wx-caret" d="M0 10V147" stroke="#965637" stroke-width="2"/></svg>';
}
export function tercileBars(d){
  if(!d || d.signal==='none')return '';
  const values=[d.p_below,d.p_normal,d.p_above];
  if(!values.every(v=>valid(v) && v>=0 && v<=1) || Math.abs(values.reduce((a,b)=>a+b,0)-1)>.02)return '';
  let off=0;
  return '<svg aria-hidden="true" viewBox="0 0 300 16">'+values.map((p,i)=>{
    let x=off;
    off+=p*300;
    return '<rect x="'+dec(x)+'" width="'+dec(p*300)+'" height="16" fill="'+['#245779','#7d866f','#904326'][i]+'"/>';
  }).join('')+'</svg>';
}

// The range can reach every row, including the shorter one-hour intervals.
export function nearestForecast(rows,hour){
  let best=0;
  for(let i=1;i<rows.length;i++){
    if(Math.abs(rows[i].end-hour)<Math.abs(rows[best].end-hour))best=i;
  }
  return best;
}

export function bindTimeline(model){
  const root=document.querySelector('.wx-plots');
  const range=document.getElementById('wx-timeline');
  if(!root||!range||!model.rows.length)return;
  const axes=Array.from(root.querySelectorAll('.wx-panel'));
  const output=range.parentElement.querySelector('output');
  const toLocal=new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata',hour12:false});
  const draw=i=>{
    const r=model.rows[i];
    const date=toLocal.format(new Date(r.valid_utc||r.to_utc));
    const units=['°C','mm','m/s','%'];
    const descriptions=[];
    axes.forEach((fig,k)=>{
      if(fig.hidden)return;
      const line=fig.querySelector('.wx-caret');
      line.setAttribute('transform','translate('+dec(42+570*r.end/model.hours)+' 0)');
      const read=fig.querySelector('output');
      const vals=model.panels[k].map(key=>valid(r[key])?String(r[key]):'—');
      read.textContent=vals.join(' / ')+' '+units[k];
      descriptions.push(read.textContent);
    });
    output.textContent=date+' IST · '+r.step+' h';
    range.setAttribute('aria-valuetext',output.textContent+' · '+descriptions.join(', '));
  };
  for(const fig of axes){
    if(fig.hidden)continue;
    const read=document.createElement('output');
    read.setAttribute('aria-live','off');
    fig.querySelector('figcaption').append(read);
    const svg=fig.querySelector('svg');
    const move=event=>{
      if(event.pointerType==='touch' && event.type==='pointermove' && !event.buttons)return;
      const bounds=svg.getBoundingClientRect();
      const h=((event.clientX-bounds.left)*640/bounds.width-42)*model.hours/570;
      const i=nearestForecast(model.rows,h);
      if(range.valueAsNumber!==i){range.value=i;draw(i);}
    };
    svg.addEventListener('pointerdown',move);
    svg.addEventListener('pointermove',move);
  }
  range.addEventListener('input',()=>draw(range.valueAsNumber));
  range.parentElement.hidden=false;
  draw(0);
  const fallback=document.querySelector('.wx-chart');
  if(fallback&&!axes[0].hidden)fallback.hidden=true;
}
