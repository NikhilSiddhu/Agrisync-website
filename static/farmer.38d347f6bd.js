(function(){
var r=document.querySelector("[data-sw]");
if(r&&"serviceWorker" in navigator){try{navigator.serviceWorker.register(r.getAttribute("data-sw")).catch(function(){})}catch(e){}}
document.addEventListener("click",function(e){
var a=e.target.closest&&e.target.closest("a.ag-lang");
if(!a)return;
try{localStorage.setItem("ag-lang",a.getAttribute("hreflang")==="hi"?"hi":"en")}catch(x){}
});
// A card read from the cache after stale_after must not show an old level as current: say the station is offline.
var c=document.querySelector("[data-stale-after]");
if(c){var until=Date.parse(c.getAttribute("data-stale-after")),off=c.getAttribute("data-offline"),done=0;
var check=function(){
if(done||!(Date.now()>until))return;
done=1;
var l=c.querySelector(".ag-level"),w=c.querySelector(".ag-big-words"),s=document.querySelector(".ag-now-chip .ag-state");
if(l){l.textContent=off;l.removeAttribute("data-level")}
if(w)w.hidden=true;
if(s){s.textContent=off;s.setAttribute("data-state","offline")}
c.setAttribute("data-say",off);
var h=document.querySelector(".ag-share a");
if(h)h.href=c.getAttribute("data-share-offline");
};
// The timer looks again if it fires early (the phone's clock was set back). Timers sleep with the phone, so waking checks too.
var arm=function(){check();if(!done&&until>Date.now()-1)setTimeout(arm,Math.min(until-Date.now()+50,2147483647))};
arm();
document.addEventListener("visibilitychange",check);
window.addEventListener("pageshow",check);
}
})();
