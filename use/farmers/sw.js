var C="ag-farmer-91289724ea",O=location.origin+"/",D="https://data.agrisync.tech/v1/";
function P(c){var s=self.registration.scope;return c.addAll([s,s+"today/"]).then(function(){return c.match(s+"today/")}).then(function(r){return r.text()}).then(function(t){return c.addAll((t.match(/(?:src|href)="\/(?:static|ds)\/[^"]+/g)||[]).map(function(x){return x.slice(x.indexOf('"')+1)}))})}
self.addEventListener("install",function(e){e.waitUntil(caches.open(C).then(P).then(function(){return self.skipWaiting()}))});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(n){return n.startsWith("ag-farmer-")&&n!==C}).map(function(n){return caches.delete(n)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener("fetch",function(e){
var r=e.request,u=r.url,n=r.mode==="navigate";
if(r.method!=="GET"||!(u.indexOf(O)==0||u.indexOf(D)==0))return;
var key=n?u.split("?")[0]:r;
var f=fetch(r);
e.waitUntil(f.then(function(x){
if(x.ok){var k=x.clone();return caches.open(C).then(function(c){return c.put(key,k)})}
}).catch(function(){}));
e.respondWith(Promise.race([f,new Promise(function(_,j){setTimeout(j,5000)})]).catch(function(){
return caches.match(key,{cacheName:C,ignoreSearch:n}).then(function(h){
if(!h)return f.catch(function(){return Response.error()});
if(!n)return h;
return h.text().then(function(t){return new Response(t.replace('data-saved="0"','data-saved="1"'),{status:h.status,statusText:h.statusText,headers:h.headers})})
})}))});
