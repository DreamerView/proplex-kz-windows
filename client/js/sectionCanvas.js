// Orthographic software rendering for devices without a WebGL context.
// Sweep the same even-odd section across its projected extrusion axis.
export function sectionCanvas(host,item,insert,rubber){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 const unit=Math.max(item.w,item.h);
 function profile(item){
 const path=new Path2D();
 for(const poly of item.polys)for(const ring of poly){
  for(let i=0;i<ring.length;i+=2){
   const x=(ring[i]-item.w/2)/unit,y=(ring[i+1]-item.h/2)/unit;
   if(i)path.lineTo(x,y);else path.moveTo(x,y);
  }
  path.closePath();
 }
 return path;
 }
 const path=profile(item),metal=insert&&profile(insert),seal=rubber&&profile(rubber);
 host.append(canvas);
 let yaw,pitch,zoom,frame;
 const pointers=new Map();
 function paint(){
  frame=0;
  const w=canvas.width,h=canvas.height,s=Math.min(w,h)*.49*zoom;
  ctx.resetTransform();ctx.clearRect(0,0,w,h);
  const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
  const dx=s*1.15*b*Math.sign(a||1),dy=-s*1.15*a*d*Math.sign(a||1);
  const steps=Math.min(700,Math.ceil(Math.hypot(dx,dy))+1);
  // At a grazing angle the individual slices have zero projected area.
  if(Math.abs(a)<.015){
   const length=s*item.h/unit;
   ctx.fillStyle='#9fb6cd';ctx.fillRect((w-Math.abs(dx))/2,(h-length*c)/2,Math.abs(dx),length*c);
   return;
  }
  for(let i=0;i<=steps;i++){
   const z=i/steps-.5;
   ctx.setTransform(s*a,s*b*d,0,s*c,w/2+dx*z,h/2+dy*z);
   if(metal){ctx.fillStyle=i===steps?'#cb661d':'#c18b5f';ctx.fill(metal,'evenodd');}
   ctx.fillStyle=i===steps?'#285885':'hsl(209,29%,'+(66+i/steps*16)+'%)';
   ctx.fill(path,'evenodd');
   if(seal){ctx.fillStyle=i===steps?'#131b22':'#30363c';ctx.fill(seal,'evenodd');}
  }
 }
 function draw(){if(!frame)frame=requestAnimationFrame(paint);}
 function reset(){yaw=-.56;pitch=-.35;zoom=1;draw();}
 const observer=new ResizeObserver(()=>{
  const ratio=Math.min(1.5,devicePixelRatio);
  canvas.width=Math.round(host.clientWidth*ratio);canvas.height=Math.round(host.clientHeight*ratio);draw();
 });
 observer.observe(host);
 const scale=f=>{zoom=Math.min(5,Math.max(.4,zoom*f));draw();};
 const distance=()=>{const [a,b]=pointers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1;};
 canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.003));};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);};
 canvas.onpointermove=e=>{
  const old=pointers.get(e.pointerId);if(!old)return;
  const before=pointers.size>1?distance():0;
  pointers.set(e.pointerId,e);
  if(before)return scale(distance()/before);
  yaw+=(e.clientX-old.clientX)*.012;
  pitch=Math.min(1.52,Math.max(-1.52,pitch-(e.clientY-old.clientY)*.012));draw();
 };
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>pointers.delete(e.pointerId);
 reset();
 return {reset,dispose(){observer.disconnect();cancelAnimationFrame(frame);canvas.remove();}};
}
