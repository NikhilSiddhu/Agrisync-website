// Public village positions only. The field is approximate and never gets a pin.
const radians = Math.PI / 180;
const kmDegree = Math.PI * 6371 / 180;
const dec = x => x.toFixed(2);
function point(coords){
  return Array.isArray(coords) && coords.length===2 && coords.every(Number.isFinite);
}
export function projectEquirect([west,south,east,north],width,height){
  const scaledLon = Math.cos((north+south)/2*radians);
  const scale = Math.min(width/((east-west)*scaledLon),height/(north-south));
  if(!Number.isFinite(scale) || !(scale>0)) throw Error('Invalid map extent');
  const project = ([lon,lat]) => [
    width/2 + (lon-(west+east)/2)*scale*scaledLon,
    height/2 - (lat-(north+south)/2)*scale
  ];
  project.pixelsPerKm = scale/kmDegree;
  return project;
}

export function renderMap(geo,values,mode,field){
  if(!['p_frost','p_rain24','tmin_2m_c','rain24_mm'].includes(mode)) throw Error('Unknown map layer');
  const features=geo.features.filter(f=>f.geometry?.type==='Point' && point(f.geometry.coordinates));
  if(!features.length) return '';
  const coords=features.map(f=>f.geometry.coordinates);
  const xs=coords.map(c=>c[0]), ys=coords.map(c=>c[1]);
  const fn=projectEquirect([Math.min(...xs)-.05,Math.min(...ys)-.05,Math.max(...xs)+.05,Math.max(...ys)+.05],620,390);
  const estimates=new Map(values.map(v=>[v.id,v[mode]]));
  let svg='<svg viewBox="0 0 620 390" aria-hidden="true">';
  // A graticule and a measured scale supply context without inferring district borders.
  svg+='<g stroke="#486443" opacity=".18" stroke-width=".8" stroke-dasharray="2 4">';
  for(let lon=Math.ceil(Math.min(...xs)*10);lon<=Math.max(...xs)*10;lon++){
    svg+='<path d="M'+dec(fn([lon/10,ys[0]])[0])+' 0v390"/>';
  }
  for(let lat=Math.ceil(Math.min(...ys)*10);lat<=Math.max(...ys)*10;lat++){
    svg+='<path d="M0 '+dec(fn([xs[0],lat/10])[1])+'h620"/>';
  }
  svg+='</g><g fill="#355134" font-size="14"><path d="M585 21L594 49L585 43L576 49Z"/>'+
       '<text x="585" y="67" text-anchor="middle">N</text></g>';
  const scale=fn.pixelsPerKm*5;
  if(scale<200){
    svg+='<path stroke="#27452d" stroke-width="1.6" d="M23 367v7m0-4h'+dec(scale)+'m0-3v7"/>'+
         '<text x="23" y="359" fill="#31482e" font-size="14">5 km</text>';
  }
  if(field && Number.isFinite(field.lon) && Number.isFinite(field.lat)){
    const [x,y]=fn([Math.round(field.lon*10)/10,Math.round(field.lat*10)/10]);
    svg+='<defs><radialGradient id="area"><stop stop-color="#506947" stop-opacity=".28"/><stop offset="1" stop-color="#506947" stop-opacity=".06"/></radialGradient></defs>';
    svg+='<circle data-radius-km="5" cx="'+dec(x)+'" cy="'+dec(y)+'" r="'+dec(fn.pixelsPerKm*5)+'" fill="url(#area)" stroke="#506947" stroke-dasharray="3 5"/>';
  }
  for(const [i,f] of features.entries()){
    const [x,y]=fn(f.geometry.coordinates);
    const value=estimates.get(f.properties.id);
    const temp=mode==='tmin_2m_c', rain=mode==='rain24_mm';
    const known=Number.isFinite(value) && (temp || (value>=0 && (rain || value<=1)));
    const colour=temp ? (value<10?'#185a79':'#94432a') : mode==='p_frost'?'#7c3640':'#185a79';
    const radius=temp?4:3+Math.sqrt(rain?Math.min(1,value/30):value)*6;
    svg+='<circle data-village="'+i+'" cx="'+dec(x)+'" cy="'+dec(y)+'" r="'+(known?dec(radius):2.9)+'" fill="'+(known?colour:'#989d93')+'"/>';
  }
  return svg+'</svg>';
}
