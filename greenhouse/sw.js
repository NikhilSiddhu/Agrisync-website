const CACHE = 'ag-greenhouse-efa0c997da9c98c9';
const ROOT = self.registration.scope;
const PREVIEW = false;
const SHELL = ["assets/extras.f3c57626e0.js", "assets/language.82239e5d08.js", "assets/nav.1419ff7ff0.js", "assets/night.42573caae8.js", "assets/predict.d3c7dd2a88.js", "assets/print.6937b21f53.css", "assets/share.57e584f3f5.js", "assets/sims.649265479e.js", "assets/stepper.025ab95d5a.js", "assets/story.f53ecbbeda.js", "assets/stripes.a3d8b6554d.js", "assets/toggle.89f7f8f873.js", "data/erf_history.json", "data/global.json", "data/hapur-means.csv", "data/hapur-trends.csv", "data/hapur.json", "data/nights.csv", "data/nights.json", "data/physics_table.json", "data/story.json", "en/index.html", "index.html"];
const KNOWN = new Set([...SHELL, ...["assets/climate.172fb5c5dc.js", "assets/column-view.32771953a7.js", "assets/daynight-view.520fd4959a.js", "assets/daynight.f1a81a4fee.js", "assets/describe.3678764868.js", "assets/fps.a805ddc60a.js", "assets/lab.b7bfc72479.js", "assets/sim.b450135e01.css", "assets/slider.684b3ef403.js", "assets/ssm.548e0f6c77.js", "assets/stage.ee1405d09e.js", "how/en/index.html", "how/index.html", "lab/en/index.html", "lab/index.html"]].map(path=>new URL(path,ROOT).href));
self.addEventListener('install',event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await Promise.all(SHELL.map(async path=>{
      const key=new URL(path,ROOT);
      const clean=key.href.replace(/\/index\.html$/, '/');
      const response=await fetch(clean,{cache:'reload',credentials:'omit',redirect:'error'});
      if (!response.ok || response.type!=='basic' || response.redirected) throw Error('incomplete shell');
      await cache.put(key,response);
    }));
    if(PREVIEW)await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for (const key of await caches.keys()) {
      if (key.startsWith('ag-greenhouse-') && key!==CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
// Media players often request just the first bytes, then seek. Keep one full,
// small clip per requested card and serve each single range from those bytes.
async function recording(key,range){
  const cache=await caches.open(CACHE);
  let response=await cache.match(key);
  if(!response){
    response=await fetch(key,{credentials:'omit',redirect:'error',cache:'reload'});
    if(response.status!==200 || response.type!=='basic' || response.redirected ||
       !/^(audio\/|application\/(?:ogg|octet-stream))/i.test(response.headers.get('Content-Type')||''))return response;
    try{await cache.put(key,response.clone());}catch{}
  }
  const match=/^bytes=(\d*)-(\d*)$/i.exec(range||'');
  if(!match || (!match[1] && !match[2]))return response;
  const bytes=await response.arrayBuffer(), length=bytes.byteLength;
  const start=match[1]?Number(match[1]):Math.max(0,length-Number(match[2]));
  const end=match[1] && match[2]?Math.min(length-1,Number(match[2])):length-1;
  if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+length}});
  return new Response(bytes.slice(start,end+1),{status:206,headers:{
    'Accept-Ranges':'bytes','Content-Type':response.headers.get('Content-Type'),
    'Content-Range':'bytes '+start+'-'+end+'/'+length,'Content-Length':String(end-start+1)
  }});
}
self.addEventListener('fetch',event=>{
  const request = event.request;
  if (request.method!=='GET' || !request.url.startsWith(ROOT)) return;
  const url = new URL(request.url);
  url.search = ''; url.hash = '';
  if (url.pathname.endsWith('/')) url.pathname+='index.html';
  const key = url.href;
  if (!KNOWN.has(key)) return;
  if(key.startsWith(new URL('audio/',ROOT).href)){
    event.respondWith(recording(key,request.headers.get('Range')));
    return;
  }
  if(request.headers.has('Range'))return;
  event.respondWith((async()=>{
    const cache = await caches.open(CACHE);
    if(PREVIEW && request.mode==='navigate'){
      // A restarted local server can have different markup or port numbers
      // while a previous preview is still open. Prefer this run when reachable.
      let fresh;
      try{fresh=await fetch(request,{cache:'no-store'});}catch{}
      if(fresh){
        if(fresh.ok && fresh.type==='basic' && !fresh.redirected){
          try{await cache.put(key,fresh.clone());}catch{}
        }
        return fresh;
      }
    }
    const hit = await cache.match(key);
    if (hit) return hit;
    const response = await fetch(request);
    if (response.ok && response.type==='basic' && !response.redirected) await cache.put(key,response.clone());
    return response;
  })());
});
