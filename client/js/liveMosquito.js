// Millimetres in the fixed frame, independent of the handle and hinge pivots.
export function meshLayout(c) {
  if (!c.mosquito || !c.light || c.void) return null;
  const a=c.light, m=c.mesh_geo || {}, insert=m.place==='in';
  const count=(n,base)=>Number.isFinite(n)?Math.min(16,Math.max(0,Math.floor(n))):base;
  const add=Number.isFinite(m.add)?m.add:0;
  const w=+m.w>0 ? +m.w : a.w+2*add, h=+m.h>0 ? +m.h : a.h+2*add;
  if (!(w>20 && h>20 && w<=60000 && h<=60000)) return null;
  const f=Math.min(Math.max(6,+m.frame_w||25),w*.4,h*.4);
  return {w,h,f,x:a.x+(a.w-w)/2,y:a.y+(a.h-h)/2,insert,
    color:/^#[0-9a-f]{6}$/i.test(m.hex)?m.hex:'#eceeec',
    mounts:count(m.mounts,4),handles:count(m.handles,2),cross:!!m.cross};
}

// One filtered texture per scene. At a distance the threads average out
// instead of aliasing, and a close-up resolves the warp and weft.
function weave(T,keep) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  for(let i=0;i<8;i++){
    const a=16*i+6;
    ctx.fillStyle='#21292b';
    ctx.fillRect(a,0,3,128);ctx.fillRect(0,a,128,3);
    ctx.fillStyle='#606a69';
    ctx.fillRect(a,0,1,128);ctx.fillRect(0,a,128,1);
    for(let j=0;j<8;j++){
      ctx.fillStyle='#343e40';
      if((i+j)%2)ctx.fillRect(a,16*j+5,3,5);
      else ctx.fillRect(16*j+5,a,5,3);
    }
  }
  // Stronger strands give the fabric a subtle pattern at room scale.
  ctx.fillStyle='rgba(29,39,41,.44)';
  ctx.fillRect(4,0,5,128);ctx.fillRect(0,4,128,5);
  const tex=keep(new T.CanvasTexture(canvas));
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.anisotropy=2;
  const mat=keep(new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,transparent:true,
    opacity:.64,depthWrite:false,toneMapped:false}));
  mat.forceSinglePass=true;
  return mat;
}

export function installScreens(T,keep,root,g,X,Y,D) {
  let cloth;
  const mats=new Map();
  function paint(color){
    if(!mats.has(color))mats.set(color,keep(new T.MeshStandardMaterial({color,roughness:.56,metalness:.12})));
    return mats.get(color);
  }
  for(const c of g.cells||[]){
    const m=meshLayout(c);
    if(!m)continue;
    const {x,y,w,h,f,insert,cross,handles,mounts}=m;
    const frame=paint(m.color),cord=paint('#454f50');
    const depth=insert?8:11;
    const z=-D/2-(insert?5:11);
    const group=new T.Group();
    group.position.set(X(x+w/2),Y(y+h/2),z);
    root.add(group);
    const part=(a,b,width,height,z0,d,mat=frame)=>{
      const o=new T.Mesh(keep(new T.BoxGeometry(width,height,d)),mat);
      o.position.set(a,b,z0);o.receiveShadow=true;group.add(o);
    };
    const iw=w-2*f, ih=h-2*f;
    for(const side of [-1,1]){
      part(0,side*(h-f)/2,w,f,0,depth);
      part(side*(w-f)/2,0,f,ih,0,depth);
      // Retaining spline on the room side.
      part(0,side*(ih/2+3),iw+8,2.5,depth/2,.8,cord);
      part(side*(iw/2+3),0,2.5,ih+8,depth/2,.8,cord);
    }
    if(cross)part(0,0,iw,f,0,depth);
    const plane=keep(new T.PlaneGeometry(iw,ih)),uv=plane.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*iw/13.6,uv.getY(i)*ih/13.6);
    const panel=new T.Mesh(plane,cloth ||= weave(T,keep));
    panel.position.z=depth/2-.6;
    group.add(panel);
    for(let i=0;i<mounts;i++){
      const n=Math.ceil(mounts/2), s=i<n?-1:1, p=(i%n+1)/(n+1)-.5;
      if(insert)part(s*(w/2-5),p*h,10,40,-depth/2-1,2,cord);
      else {
        part(p*w,s*h/2,44,18,-depth/2-1,2);
        part(p*w,s*(h/2+9),44,2,-z-D/2-8,16);
      }
    }
    for(let i=0;i<handles;i++){
      const p=handles===1?0:.72*(i/(handles-1)-.5);
      const cx=insert?-w/2+f+5:p*w,cy=insert?p*h:-h/2+f+5;
      const a=insert?30:38,b=insert?38:30;
      for(const side of [-1,1]){
        part(cx+side*(a-5)/2,cy,5,b,depth/2+1.5,3);
        part(cx,cy+side*(b-5)/2,a-10,5,depth/2+1.5,3);
      }
    }
  }
}
