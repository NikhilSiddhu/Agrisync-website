// The browser only adjusts the assumed pump setting. The block's pumping range
// comes from gw.tubewell, including the same age widening as the printed table.
(function(){
  const root=document.getElementById("calculator");
  if(!root)return;
  const block=root.querySelector("select");
  const bore=document.getElementById("bore");
  const pump=document.getElementById("pump");
  const result=root.querySelector("output");
  const ft=Number(root.dataset.ft);
  const words=JSON.parse(root.dataset.labels);
  function update(){
    const [b,p]=[bore.valueAsNumber,pump.valueAsNumber];
    const hasPump=pump.value!=="";
    if(!Number.isFinite(b) || b<=0 || pump.validity.badInput || hasPump && !(p>0 && p<=b)){
      result.textContent=words.invalid;
      return;
    }
    result.dataset.date=block.selectedOptions[0].dataset.period;
    const range=JSON.parse(block.selectedOptions[0].dataset.pumping);
    if(!range){
      result.textContent=words.unknown;
      return;
    }
    const floor=hasPump?p*ft-Number(root.dataset.cover):b*ft-Number(root.dataset.screen);
    const lo=floor-range[1], hi=floor-range[0];
    function show(v){return v.toFixed(1)+" "+words.metres+" ("+Math.round(v/ft)+" "+words.feet+")";}
    function part(tag,text){
      const node=document.createElement(tag);
      node.textContent=text;
      return node;
    }
    result.replaceChildren(part("small",words.range),part("b",show(lo))," – ",part("b",show(hi)));
    if(lo<=0){
      const warning=part("span",words.warning);
      warning.className="gw-caution";
      result.append(warning);
    }
  }
  root.addEventListener("input",update);
  root.hidden=false;
  update();
})();
