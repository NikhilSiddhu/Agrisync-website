// Only the date-stamped, labelled table is the source for this chart.
// Show the rejected passes, and keep Sentinel-1 look directions separate.
function attachSky(){
  const panel = document.getElementById('satellite');
  if (!panel || panel.dataset.ready) return;
  panel.dataset.ready="1";
  const get = s => panel.querySelector(s);
  const hi = document.documentElement.lang === 'hi';
  const buttons = [...panel.querySelectorAll('[data-sky-mode]')];
  const slider = get('.sky-picker input'), track = get('.sky-track select');
  const [prev,next] = panel.querySelectorAll('.sky-picker button');
  const graph = get('.sky-plot');
  const source = key => [...get('[data-sky-series="'+key+'"] tbody').rows].reverse();
  const optical = source('optical'), radar = source('radar');
  const notes = {
    ndvi: get('[data-sky-note]').textContent,
    rvi: hi ? 'RVI रडार से वनस्पति का सूचकांक है। एक कक्षा की गुज़र साथ दिखाई गई हैं।' : 'RVI is the radar vegetation index. Each view uses a single track to keep the viewing angle consistent.',
    vv: hi ? 'VV में रडार लंबवत ध्रुवण में संकेत भेजता और पाता है।' : 'VV measures radar backscatter with vertical transmission and vertical reception, in decibels.',
    vh: hi ? 'VH में रडार लंबवत ध्रुवण में संकेत भेजता है और क्षैतिज ध्रुवण में पाता है।' : 'VH measures radar backscatter with vertical transmission and horizontal reception, in decibels.'
  };
  const empty = hi ? 'मान्य रीडिंग नहीं' : 'No usable reading';
  let mode = 'ndvi', rows, pointer, ring, x, y, chosen;
  function read() {
    const list = mode === 'ndvi' ? optical : radar.filter(r=>r.querySelector('[data-orbit]').dataset.orbit===track.value);
    return list.map(tr=>{
      const time=tr.querySelector('time'), raw=tr.querySelector('[data-'+mode+']').textContent;
      return {time, stamp: Date.parse(time.dateTime), count:tr.cells[1].textContent,
              raw, value:raw==='—' ? null : Number(raw)};
    });
  }
  function choose(index) {
    chosen=Math.max(0,Math.min(rows.length-1,index));
    const row=rows[chosen], valid=row.value!==null;
    get('[data-sky-reading]').textContent=row.raw;
    const date=get('[data-sky-at]');
    date.dateTime=row.time.dateTime;
    date.textContent=row.time.textContent+' IST';
    get('[data-sky-count]').textContent=row.count+' '+(hi?'मान्य पिक्सेल':'usable pixels');
    slider.value=chosen;
    slider.setAttribute('aria-valuetext',date.textContent+', '+mode.toUpperCase()+' '+(valid?row.raw:empty));
    prev.setAttribute('aria-disabled',String(!chosen));
    next.setAttribute('aria-disabled',String(chosen===rows.length-1));
    pointer.setAttribute('d','M'+x(row)+' 6V172');
    ring.setAttribute('cx',x(row));
    ring.setAttribute('cy',y(row.value));
    ring.setAttribute('fill',valid?'#f5dfaa':'#0b211b');
  }
  function draw() {
    const width = Math.max(graph.clientWidth,190), left=40, right=width-10;
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 '+width+' 208');
    function add(tag,attrs) {
      const el=document.createElementNS(svg.namespaceURI,tag);
      for(const key in attrs)el.setAttribute(key,attrs[key]);
      svg.append(el);
      return el;
    }
    const values=rows.map(r=>r.value).filter(v=>v!==null);
    const unit=['vv','vh'].includes(mode)?2:.1;
    const low=Math.floor(Math.min(...values)/unit)*unit;
    const high=Math.max(low+unit,Math.ceil(Math.max(...values)/unit)*unit);
    const first=rows[0].stamp, span=rows[rows.length-1].stamp-first;
    x=r=>span ? left+(right-left)*(r.stamp-first)/span : (left+right)/2;
    y=v=>v===null ? 168 : 12+135*(high-v)/(high-low);
    for(let i=0;i<=4;i++) {
      const level=low+(high-low)*i/4;
      add('path',{d:'M'+left+' '+y(level)+'H'+right,stroke:'var(--grid)','stroke-dasharray':'3 4'});
      if(i%2===0)add('text',{x:left-8,y:y(level)+4,'text-anchor':'end'}).textContent=level.toFixed(unit>1?0:2);
    }
    let month='', labelLeft=-Infinity;
    for(const row of rows){
      const at=x(row), current=row.time.dataset.month;
      if(month!==current && at-labelLeft>47){
        month=current;
        const tx=Math.min(at,width-20);
        add('text',{x:tx,y:201,'text-anchor':'middle'}).textContent=current;
        labelLeft=tx;
      }
      if(row.value!==null){
        add('path',{d:'M'+at+' '+y(row.value)+'V148',stroke:'#bbd79b','stroke-opacity':'.33'});
        add('circle',{cx:at,cy:y(row.value),r:width<450?2.7:4,fill:'var(--accent)'});
      }else add('circle',{cx:at,cy:168,r:width<450?2.5:3.5,stroke:'#becabd',fill:'none'});
    }
    pointer=add('path',{stroke:'#ffdd99','stroke-dasharray':'4 4'});
    ring=add('circle',{r:6,stroke:'#ffdd99','stroke-width':2});
    graph.replaceChildren(svg);
    choose(chosen);
  }
  function change(nextMode) {
    const keep=mode!=='ndvi' && nextMode!=='ndvi' && rows?.[chosen]?.stamp;
    mode=nextMode;
    const isOptical=mode==='ndvi';
    get('.sky-track').hidden=isOptical;
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.skyMode===mode)));
    get('[data-sky-type]').textContent=(isOptical?'Sentinel-2':'Sentinel-1')+' · '+mode.toUpperCase()+(['vv','vh'].includes(mode)?' · dB':'');
    get('[data-sky-note]').textContent=notes[mode];
    rows=read();
    slider.max=rows.length-1;
    chosen=rows.findIndex(row=>row.stamp===keep);
    if(chosen<0)chosen=rows.findLastIndex(row=>row.value!==null);
    draw();
  }
  function locate(event){
    const px=event.clientX-graph.getBoundingClientRect().left;
    const nearest=rows.reduce((best,r,i)=>Math.abs(x(r)-px)<Math.abs(x(rows[best])-px)?i:best,0);
    if(chosen!==nearest)choose(nearest);
  }
  buttons.forEach(b=>b.addEventListener('click',()=>change(b.dataset.skyMode)));
  prev.onclick=()=>choose(chosen-1);
  next.onclick=()=>choose(chosen+1);
  slider.oninput=()=>choose(slider.valueAsNumber);
  track.onchange=()=>change(mode);
  graph.onpointerdown=locate;
  graph.onpointermove=locate;
  get('.sky-tools').hidden=false;
  get('.sky-visual').hidden=false;
  change(mode);
  const observer=new ResizeObserver(draw);
  observer.observe(graph);
  panel.addEventListener("ag-retire",()=>observer.disconnect(),{once:true});
}
attachSky();
document.addEventListener("ag-refresh",attachSky);

