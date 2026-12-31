(function(){
var f=document.querySelector(".ag-film"),v=f&&f.querySelector("video"),b=f&&f.querySelector(".ag-film-pause");
if(!v||!b)return;
var nav=document.querySelector(".nav");
var stage=f.closest(".ag-stage"),cinema=f.parentElement;
var shrink=matchMedia("(prefers-reduced-motion:no-preference) and (min-height:650px)");
var ticking=false;
function surface(){
 ticking=false;
 var distance=stage.offsetHeight-cinema.offsetHeight;
 var progress=shrink.matches&&distance>0 ? Math.min(1,Math.max(0,-stage.getBoundingClientRect().top/distance)) : 0;
 var on=shrink.matches?progress<.38:window.scrollY<42;
 cinema.style.setProperty("--film-size",1-progress*.08);
 cinema.style.setProperty("--film-radius",(progress*26)+"px");
 cinema.style.setProperty("--cue",Math.max(0,1-5*progress));
 if(nav){
  nav.classList.toggle("on-film",on);
  nav.classList.toggle("on-paper",!on);
 }
}
function next(){if(!ticking){ticking=true;requestAnimationFrame(surface)}}
surface();
window.addEventListener("scroll",next,{passive:true});
window.addEventListener("resize",next,{passive:true});
window.addEventListener("pageshow",next);
if(shrink.addEventListener)shrink.addEventListener("change",next);
var reel=f.querySelector(".ag-reel"),poster=f.querySelector("img"),small=f.querySelector("picture source");
var shots=reel.querySelectorAll("button"),m=matchMedia("(prefers-reduced-motion: reduce)");
var c=navigator.connection||{},light=!!((c.effectiveType&&c.effectiveType!=="4g")||c.saveData||m.matches);
var wantsMotion=!light,visible=true;
var original={poster:poster.getAttribute("src"),small:small.getAttribute("srcset"),alt:poster.alt};
function label(){
 f.toggleAttribute("data-paused",v.paused);
 b.querySelector("span").textContent=b.getAttribute(v.paused?"data-play":"data-pause");
}
function stop(){v.pause();v.hidden=true;b.hidden=true;f.classList.remove("ag-film-on")}
function start(){var r=v.play();if(r&&r.catch)r.catch(label)}
function loadShot(source){
 var frame=source===f?original:source.dataset;
 stop();
 small.srcset=frame.small;
 poster.src=frame.poster;
 poster.alt=frame.alt;
 if(light)return;
 var k=matchMedia("(max-width: 720px)").matches?"sm":"lg";
 v.replaceChildren();
 ["webm","mp4"].forEach(function(t){
  var s=document.createElement("source");
  s.src=source.getAttribute("data-"+t+"-"+k);
  s.type="video/"+t;
  v.appendChild(s);
 });
 v.lastChild.addEventListener("error",function(){if(this.parentElement===v)stop()});
 v.muted=true;v.hidden=false;b.hidden=false;v.load();label();
 if(wantsMotion&&visible)start();
}
shots.forEach(function(shot,i){
 shot.addEventListener("click",function(){
  if(shot.getAttribute("aria-pressed")==="true")return;
  shots.forEach(function(el){el.setAttribute("aria-pressed",String(el===shot))});
  cinema.classList.toggle("is-leaf",i===1);
  loadShot(i===0?f:shot);
 });
});
reel.hidden=false;
if(m.addEventListener)m.addEventListener("change",function(){
 if(m.matches){wantsMotion=false;v.pause()}
});
b.addEventListener("click",function(){wantsMotion=v.paused;if(wantsMotion)start();else v.pause()});
v.addEventListener("pause",label);v.addEventListener("play",label);
v.addEventListener("playing",function(){f.classList.add("ag-film-on")});
if(!light)loadShot(f);
if(!light&&"IntersectionObserver" in window){
 new IntersectionObserver(function(items){
  if(visible===items[0].isIntersecting)return;
  visible=items[0].isIntersecting;
  if(!visible)v.pause();
  else if(wantsMotion&&!v.hidden)start();
 }).observe(f);
}
})();
