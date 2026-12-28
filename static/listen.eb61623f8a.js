(function(){
var b=document.querySelector("[data-listen]"),s=window.speechSynthesis;
if(!b||!s||!s.getVoices)return;
var l=(document.documentElement.lang||"en").slice(0,2);
function ok(){try{return s.getVoices().some(function(v){return String(v.lang||"").toLowerCase().replace("_","-").indexOf(l)===0})}catch(e){return false}}
function check(){b.hidden=!ok()}
check();
if(s.addEventListener)s.addEventListener("voiceschanged",check);
b.addEventListener("click",function(){
var t=document.querySelector("[data-say]");
if(!t)return;
var u=new SpeechSynthesisUtterance(t.getAttribute("data-say"));
u.lang=l==="hi"?"hi-IN":"en-IN";
s.cancel();
s.speak(u);
});
})();
