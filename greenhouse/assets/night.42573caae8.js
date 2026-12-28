// One still engraving per viewport. A repeatable seed keeps the sky, village and
// planted rows in place on the return trip. This is an illustration, never a feed.
for (const canvas of document.querySelectorAll('.gh-plate canvas')) {
  const c=canvas.getContext('2d');
  if (!c) continue;
  let width, height, timer;
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h||w===width&&h===height)return;
    width=w;height=h;
    const d=Math.min(devicePixelRatio,2,2200/w);
    canvas.width=w*d;canvas.height=h*d;c.scale(d,d);
    const slim=w<760,lab=canvas.closest('.lab');
    const x=w*(slim?.74:.734),y=h*(slim?(lab?.61:.585):lab?.44:.39),r=Math.min(w*(slim?.092:.06),h*.119);
    const ground=h*(slim?.75:.7),unit=Math.min(w/(slim?815:1120),h/700);
    let seed=727;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    function circle(a,b,size,color){
      c.fillStyle=color;c.beginPath();c.arc(a,b,size,0,Math.PI*2);c.fill();
    }
    function line(a,b,u,v,color,n=1){
      c.strokeStyle=color;c.lineWidth=n;c.beginPath();c.moveTo(a,b);c.lineTo(u,v);c.stroke();
    }
    function glow(a,b,size,color){
      const g=c.createRadialGradient(a,b,0,a,b,size);
      g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');circle(a,b,size,g);
    }
    const sky=c.createLinearGradient(0,0,0,ground);
    ['#051b20','#0b2f35','#275859','#aeb192'].forEach((s,i)=>sky.addColorStop(i/3,s));
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    glow(x,ground,w*.46,'#f8c385cc');
    glow(x,y,r*3.8,'#fada984c');
    // Horizontal engraved strokes, stars and the moon's fine concentric halo.
    for(let i=0;i<w*6;i++){
      c.fillStyle=i%2?'#051d231f':'#fbf7ce12';
      c.fillRect(rand()*w,rand()*ground,rand()*w*.16,.55);
    }
    for(let i=0;i<w*.58;i++){
      const a=rand()*w,b=rand()*ground,s=rand()**4;
      circle(a,b,s+.26,'#fff2cbab');
      if(s>.89){
        glow(a,b,8,'#fff6be53');line(a-3,b,a+3,b,'#fff6be96',.75);
        line(a,b-5,a,b+5,'#fff6be96',.7);
      }
    }
    for(let i=0;i<21;i++){
      c.beginPath();c.arc(x,y,r*(1.04+i*.042+i*i*.0018),0,Math.PI*2);
      c.strokeStyle='rgba(255,233,172,'+(.29-i*.013)+')';c.lineWidth=.65;c.stroke();
    }
    glow(x,y,r*1.58,'#fff1bded');
    circle(x,y,r,'#fff1c5');
    c.save();c.clip();
    for(let i=0;i<3700;i++){
      const a=(rand()*2-1)*r,b=(rand()*2-1)*r;
      c.fillStyle=a+b>r*.45?'#c5834436':'#e0a95724';
      c.fillRect(x+a,y+b,rand()*r*.17,.7);
    }
    for(let i=0;i<120;i++)circle(x+(rand()*2-1)*r,y+(rand()*2-1)*r,rand()*r*.2,'#bd753509');
    c.restore();
    // Wisps cross in front of the moon, above three layers of distant trees.
    for(let i=0;i<14;i++){
      const a=rand()*w,b=y+r*.72+rand()*(ground-y-r);
      for(let j=0;j<130;j++){
        c.fillStyle=j%3?'#f9d4a025':'#112e3019';
        c.fillRect(a+(rand()-.5)*w*.25,b+rand()**2*h*.029,rand()*w*.095,.78);
      }
    }
    for(let i=0;i<3;i++){
      const shade=['#56706388','#254d45b8','#103532'][i];
      for(let a=0;a<w+4;a+=2){
        let b=ground-(2-i)*h*.026+h*.008*Math.sin(a*.026+i*4)+6*rand();
        c.fillStyle=shade;c.fillRect(a,b,2,h-b);
        circle(a,b,rand()*7,shade);
      }
    }
    // Flat roofs, parapets, pump-house lamps and the wire to the village.
    const ink='#0a2524';
    for(let j=0;j<11;j++){
      let a=x+(rand()-.5)*w*.25,b=ground-r*(.12+rand()*.24);
      c.fillStyle=ink;c.fillRect(a,b,r*.36,r*.6);c.fillRect(a-2,b,r*.36+4,2);
      circle(a+4,b+5,1.2,'#ffdf89');glow(a+4,b+5,7,'#ffbd5573');
    }
    for(let i=-2;i<2;i++){
      const a=x+w*(.09+i*.28),b=ground-r*.69;
      line(a,ground,a,b,ink,2);line(a-6,b+2,a+6,b+2,ink);
      c.beginPath();c.moveTo(a,b+2);c.quadraticCurveTo(a+w*.14,b+r*.48,a+w*.28,b+2);c.stroke();
    }
    // Branch by branch, with flecks of light on the moon-facing leaves.
    function tree(a,b,s){
      line(a,b,a-s*.025,b-s*.65,ink,s*.04);
      for(let i=0;i<44;i++){
        const t=rand()*6.28,l=Math.sqrt(rand()),u=a+Math.cos(t)*l*s*.285,v=b-s*(.73+Math.sin(t)*l*.235);
        line(a,b-s*.38,u,v,ink,s*.011);
        for(let j=0;j<115;j++){
          const e=rand()*6.28,f=Math.sqrt(rand())*s*.09;
          const m=u+Math.cos(e)*f,n=v+Math.sin(e)*f;
          circle(m,n,s*(.003+rand()*.016),ink);
          if(j%4===0)line(m,n,m+s*.018,n-s*.01,m<u?'#98a379a6':'#516e554a',.7);
        }
      }
    }
    tree(w*.54,ground,unit*105);
    tree(w*.94,ground,unit*168);
    tree(w*1.02,ground+7,unit*245);
    tree(w*.04,ground,unit*189);
    // Furrows narrow into a single vanishing point. Highlights are broken
    // across individual stems so the near leaves resolve into cross-hatching.
    const rows=h-ground;
    c.fillStyle='#051f1d';c.fillRect(0,ground,w,rows);
    for(let i=-48;i<28;i++){
      const z=(i-.5)*w*.084;
      for(let j=0;j<Math.min(790,9800/(Math.abs(i)+.5));j++){
        const f=rand()*Math.min(1,12/(Math.abs(i)+1)),size=2+f*unit*17;
        const a=x+(z+(rand()-.5)*w*.055)*(.05+f),b=ground+rows*f;
        if(a < -size || a>w+size)continue;
        line(a,b,a+size*(rand()-.5),b-size*rand(),['#27483a','#11332a','#456047','#1d4031'][j%4],size*.18);
        line(a,b-size*.6,a+size*.48,b-size*.9,j%5?'#7792639c':'#dbbb7ca3',.78);
      }
    }
    canvas.previousElementSibling?.remove();
  }
  draw();
  if('ResizeObserver'in window)new ResizeObserver(()=>{
    clearTimeout(timer);timer=setTimeout(draw,100);
  }).observe(canvas);
}
