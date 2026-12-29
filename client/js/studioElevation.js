import {doorLayout,finishColor,arcPoint,meetingStrip} from './doorVisual.js';
import {glassLook,swatch} from './glassKind.js';

// Orthographic exterior. Work in product millimetres, mirror exactly once at the frame.
export function drawElevation(canvas,g,photo,dims){
  const W=+g.width,H=+g.height,wide=W>H*1.15;
  const w=1200,h=wide?900:1480;
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d'), k=Math.min((w-222)/W,(h-218)/H);
  const left=(w-W*k)/2,top=(h-H*k)/2+24,bottom=top+H*k;
  const tone=(hex,v=1)=>{
    const rgb=parseInt(/^#[0-9a-f]{6}$/i.test(hex)?hex.slice(1):'d5d8de',16);
    return 'rgb('+[16,8,0].map(b=>Math.round(Math.min(255,((rgb>>b)&255)*v))).join(',')+')';
  };
  function grad(x,y,dx,dy,colors){
    const f=ctx.createLinearGradient(x,y,x+dx,y+dy);
    colors.forEach((v,i)=>f.addColorStop(i/(colors.length-1),v));
    return f;
  }
  function box(x,y,b,t,col,r=0){
    if(!(b>0&&t>0))return;
    ctx.fillStyle=col;
    if(!r){ctx.fillRect(x,y,b,t);return}
    ctx.beginPath();ctx.roundRect(x,y,b,t,r);ctx.fill();
  }
  function line(x,y,X,Y,c,l=2){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=c;ctx.lineWidth=l;ctx.stroke();
  }
  function shadow(blur,x,y,draw){
    ctx.save();ctx.shadowColor='#000b';ctx.shadowBlur=blur;ctx.shadowOffsetX=x;ctx.shadowOffsetY=y;draw();ctx.restore();
  }
  const steel=['#3b3836','#938e87','#fefbf3','#d3d0c9','#a5a29e','#615d58','#8e8982','#f8f0db','#6a6867'];
  const metal=(x,b)=>grad(x,0,b,0,steel);
  const color=g.color_out||g.color_in||'#d4d4d4';
  // Ribbed cladding, wall wash, stone and cast shadow.
  box(0,0,w,h,grad(0,0,w,0,['#1c2024','#454648','#222629','#343639','#15171b']));
  for(let x=w/2-53;x>-110;x-=106)for(const a of [x,w-x]){
    box(a,0,6,h,'#111316');box(a+6,0,2,h,'#606063');
  }
  for(const x of [left-26,w-left+26]){
    const light=ctx.createRadialGradient(x,top+140,0,x,top+140,450);
    light.addColorStop(0,'#ffc58082');light.addColorStop(1,'#f9a84a00');box(0,0,w,h,light);
  }
  if(g.cells.some(c=>c.type?.startsWith('door'))){
    box(0,bottom,w,h-bottom,grad(0,bottom,0,h-bottom,['#39393a','#6e6a68','#928d86']));
    for(let i=-5;i<=5;i++)line(600+i*168,bottom,600+i*235,h,'#35333288');
    line(0,bottom+42,w,bottom+42,'#45413e');
  }
  let seed=35;
  function rnd(){return (seed=seed*16807%2147483647)/2147483647}
  for(let i=0;i<27000;i++)box(rnd()*w,rnd()*h,1+rnd()*3,1,i%2?'#0001':'#fff1');
  shadow(40,0,12,()=>box(left-22,top-20,k*W+44,k*H+26,'#101012'));
  ctx.save();ctx.translate(w-left,top);ctx.scale(-k,k);
  function rail(x,y,b,t,vertical,hex=color){
    const stops=[.44,1.12,.99,.93,.78,.68].map(v=>tone(hex,v));
    box(x,y,b,t,grad(x,y,vertical?b:0,vertical?0:t,stops));
    line(x,y,x+b,y,'#fffbeb55',1.6/k);
    line(x,y,x,y+t,'#0005',1.4/k);
    line(x+b,y,x+b,y+t,'#fff3',1/k);
    line(x,y+t,x+b,y+t,'#0009',1.3/k);
  }
  function frame({x,y,w:b,h:t},a){
    box(x,y,b,t,'#0e1012');
    rail(x+3,y+3,b-6,t-6,false);
    rail(x+3,y+3,a,t-6,true);rail(x+b-a-3,y+3,a,t-6,true);
    rail(x+3,y+3,b-6,a,false);rail(x+3,y+t-a-3,b-6,a,false);
    box(x+a,y+a,b-2*a,t-2*a,tone(color,.85));
  }
  frame({x:0,y:0,w:W,h:H},+g.frame_h||65);
  const rects=[];
  for(const c of g.cells){
    if(c.sash)frame(c.sash,Math.max(28,(+c.sash_h||+g.sash_h||70)*.8));
    if(c.shtulp&&c.sash){const m=meetingStrip(c,true);rail(m.x,m.y,m.width,m.height,true)}
    for(const p of c.parts)rects.push(p);
  }
  for(const m of g.mullions||[]){
    const v=m.dir==='v',a=m.t||g.mullion_h;
    rail(m.x1-(v?a/2:0),m.y1-(v?0:a/2),v?a:m.x2-m.x1,v?m.y2-m.y1:a,v);
  }
  for(const p of rects){
    const {x,y,w:b,h:t}=p.rect,gl=p.glass,look=glassLook(gl);
    box(x-7,y-7,b+14,t+14,'#131719');
    box(x-3,y-3,b+6,t+6,'#767472');
    ctx.save();ctx.beginPath();ctx.rect(x,y,b,t);ctx.clip();
    if(look==='panel')rail(x,y,b,t,false,g.panel_out||color);
    else if(['pattern','frost'].includes(look))box(x,y,b,t,grad(x,y,b,t,['#bbced5','#848889','#dedbd4']));
    else{
      box(x,y,b,t,grad(0,0,0,H,['#78909f','#474338','#312923','#8e806c']));
      if(photo){
        ctx.save();ctx.translate(W,0);ctx.scale(-1,1);
        const a=Math.max(W,H);ctx.drawImage(photo,(W-a)*.68,(H-a)*.5,a,a);
        ctx.restore();
      }
      if(!['clear','lowe','single','triplex'].includes(look)){
        ctx.globalAlpha=.48;box(x,y,b,t,swatch(gl)||'#52626d');ctx.globalAlpha=1;
      }
      box(x,y,b,t,grad(x,y,b*.6,t,['#d0efff35','#c8dcff00','#ffe3b30a','#fafafa14']));
    }
    box(x,y,b,t,grad(x,y,0,42,['#0009','#0000']));
    box(x,y,b,t,grad(x,y,28,0,['#0006','#0000']));
    ctx.restore();
  }
  for(const th of g.thresholds?.length?g.thresholds:g.threshold?[g.threshold]:[]){
    box(th.x,th.y,th.w,th.h,grad(0,th.y,0,th.h,steel));
  }
  for(const c of g.cells){
    const s=c.sash;if(!s||c.no_hw)continue;
    const f=doorLayout(c,g.cells);
    if(!f)continue;
    const out=c.type.startsWith('door_out');
    if(out&&!c.hw_codes?.includes('hidden_hinge'))for(const {x,y} of s.hinges||[]){
      const b=29,hinge=g.acc?.hinge_cover||color;
      shadow(6,3,4,()=>box(x-b/2,y-54,b,108,grad(x-b/2,0,b,0,[.39,1.3,1,.6,.35].map(v=>tone(hinge,v))),6));
      for(const q of [-51,-18,18,51])line(x-b/2,y+q,x+b/2,y+q,'#181616',3);
    }
    if(out&&s.closer&&f.closer){
      const a=f.closer;
      shadow(9,2,6,()=>box(a.cx-a.len/2,a.y-24,a.len,48,grad(0,a.y-24,0,48,['#737374','#25282a','#141617']),4));
      line(a.pivot,a.y-22,a.mount,a.ay,'#16191b',12);line(a.mount,a.ay,a.cx,a.ay,'#555657',12);
    }
    if(!s.doorFit)continue;
    const {x,y,dir,cy}=f,ni=s.doorFit.finish==='nickel',paint=finishColor(c,g.acc,true);
    const coat=(a,b)=>ni?metal(a,b):grad(a,0,b,0,[.55,1.2,1,.7,.42].map(t=>tone(paint,t)));
    shadow(7,4,6,()=>{
      if(f.grip==='bar'&&s.handle&&!c.door_pick?.missing?.handle){
        for(const d of f.posts)box(x+Math.min(0,dir*34)-9,d-11,52,22,coat(x-20,40),6);
        const a=x+dir*34-14;
        box(a,f.top,28,f.height,coat(a,28),5);
        line(a+2,f.top,a+26,f.top,'#ffffffbd',2);
      }else if(f.grip==='arc'&&s.handle&&!c.door_pick?.missing?.handle){
        ctx.beginPath();
        for(let i=0;i<=40;i++){const [u,v]=arcPoint(f,i/40);ctx.lineTo(u,v)}
        ctx.lineCap='round';
        for(const [size,col] of [[28,tone(paint,.45)],[23,paint],[9,ni?'#fff5dd':tone(paint,1.18)]]){
          ctx.lineWidth=size;ctx.strokeStyle=col;ctx.stroke();
        }
      }else if(f.grip==='lever'&&s.handle&&!c.door_pick?.missing?.handle){
        box(x-19,y-72,38,246,coat(x-19,38),7);
        box(x-12+Math.min(dir*115,0),y-12,139,24,grad(0,y-12,0,24,ni?steel:[tone(paint,1.2),paint,tone(paint,.46)]),10);
      }
      if(f.cylinder!=='none'){
        box(x-15,cy-15,30,44,metal(x-15,30),12);box(x-2,cy-6,4,19,'#211e19',2);
      }
    });
  }
  ctx.restore();
  if(!dims)return;
  function dimension(a,b,base,label,vertical=false){
    ctx.save();if(vertical){ctx.translate(base,0);ctx.rotate(-Math.PI/2);[a,b]=[-b,-a];base=0}
    const m=(a+b)/2;
    ctx.font='bold 36px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
    const gap=ctx.measureText(label).width/2+16;
    line(a,base-18,a,base+22,'#fff');line(b,base-18,b,base+22,'#fff');
    for(const [x,sign] of [[a,1],[b,-1]]){
      if((b-a)/2>gap+14){
        line(x,base,m-sign*gap,base,'white',3);
        for(const dy of [-8,8])line(x,base,x+sign*14,base+dy,'#fff',3);
      }
    }
    shadow(6,0,1,()=>{ctx.fillStyle='white';ctx.fillText(label,m,base)});
    ctx.restore();
  }
  dimension(left,w-left,top-62,W+' мм');
  dimension(top,bottom,left-64,H+' мм',true);
  const doors=g.cells.filter(c=>c.type.startsWith('door'));
  if(doors.length>1 && doors.every(c=>c.w*k>192)){
    for(const c of doors){
      const x=w-left-(c.x+c.w/2)*k,y=top+(c.y+c.h*.37)*k;
      ctx.font='bold 34px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
      const label=Math.round(c.w)+' мм',b=ctx.measureText(label).width+30;
      box(x-b/2,y-26,b,52,'#0d0e10be',9);
      ctx.fillStyle='white';ctx.fillText(label,x,y);
    }
  }
}
