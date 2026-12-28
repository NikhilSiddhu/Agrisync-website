// Keep the current experiment or card when changing language. The approved
// default for this story is Hindi. Respect a previous explicit family choice.
const link=document.querySelector('.ag-lang');
if(link && location.protocol!=='file:'){
  const lang=document.documentElement.lang;
  const destination=link.getAttribute('hreflang');
  const next=new URL(link.href,location.href);
  if(new URLSearchParams(location.search).get('show')==='1')next.search='?show=1';
  link.addEventListener('click',()=>{
    try{localStorage.setItem('ag-lang',destination);}catch{}
    next.hash=location.hash;
    link.href=next.href;
  });
  let chosen;
  try{chosen=localStorage.getItem('ag-lang');}catch{}
  if(chosen==='en' && lang==='hi' && destination==='en' && next.origin===location.origin){
    next.hash=location.hash;
    location.replace(next);
  }
}
