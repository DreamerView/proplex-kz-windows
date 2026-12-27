import { doorFace, doorEdge, colors, finishColor, arcPoint } from './doorVisual.js';

// Планки остаются на коробке или на пассивной створке. Замок, ручки и
// корпус доводчика поворачиваются с активной створкой.
export function liveDoor(f,c,{T,RBG,keep,X,Y,D,root,sashObj,metalMat,acc,stepped}){
  const o=sashObj(c), outward=c.type.startsWith('door_out');
  const inZ=D/2+(outward?-6:12), outZ=-D/2+(outward?-12:stepped?-4:6);
  const steel=metalMat(colors.metal);
  function mesh(parent,geo,mat,x,y,z){
    const m=new T.Mesh(keep(geo),mat);
    m.position.set(x,y,z);
    m.castShadow=m.receiveShadow=true;
    parent.add(m);
    return m;
  }
  function block(parent,x,y,z,w,h,d,r,mat){
    return mesh(parent,new RBG(w,h,d,2,Math.min(r,w/2,h/2,d/2)),mat,x,y,z);
  }
  const lever=new T.Group();
  lever.userData.own=true;
  lever.position.set(X(f.x),Y(f.y),0);
  if(f.grip==='lever')o.content.add(lever);
  for(const out of [false,true]){
    const sign=out?-1:1, z0=out?outZ:inZ, paint=metalMat(finishColor(c,acc,out));
    for(const p of doorFace(f,out)){
      const mat=colors[p.mat]?metalMat(colors[p.mat]):paint;
      const swing=p.role==='lever'||p.role==='tip';
      const x=X(p.x)-(swing?lever.position.x:0), y=Y(p.y)-(swing?lever.position.y:0);
      const z=z0+sign*(p.z+p.d/2);
      if(p.role==='bar'){
        mesh(o.content,new T.CylinderGeometry(14,14,p.h,24),mat,x,y,z);
      }else if(p.w===p.h && p.r>=p.w*.45){
        mesh(o.content,new T.CylinderGeometry(p.r,p.r,p.d,24),mat,x,y,z).rotation.x=Math.PI/2;
      }else block(swing?lever:o.content,x,y,z,p.w,p.h,p.d,p.r,mat);
    }
    if(f.grip==='arc'){
      const curve=Array.from({length:25},(_,i)=>{
        const [x,y,z]=arcPoint(f,i/24);
        return new T.Vector3(X(x),Y(y),z0+sign*z);
      });
      mesh(o.content,new T.TubeGeometry(new T.CatmullRomCurve3(curve),64,13,16,false),paint,0,0,0);
    }
  }
  const edge=doorEdge(f);
  const groove=(outward?-1:1)*(D/2-20);
  const railEdge=f.dir<0?Math.min(f.edge,f.jamb):Math.max(f.edge,f.jamb);
  const movable=new T.Group(), fixed=new T.Group();
  fixed.userData.own=movable.userData.own=true;
  o.content.add(movable);
  (f.mate?sashObj(f.mate).content:root).add(fixed);
  for(const [group,parts,axis,sign] of [[movable,edge.rail,railEdge,-f.dir],[fixed,edge.keepers,f.jamb,f.dir]]){
    for(const p of parts){
      const x=X(axis+sign*(p.offset+p.d/2)), y=Y(p.y), z=groove+p.z;
      const mat=metalMat(colors[p.mat]);
      if(group===movable && p.y===f.latch && f.lock==='roller'){
        mesh(group,new T.CylinderGeometry(6,6,p.h,18),mat,x,y,z);
      }else if(group===movable && f.points.includes(p.y)){
        mesh(group,new T.CylinderGeometry(p.w/2,p.w/2,p.d,16),mat,x,y,z).rotation.z=Math.PI/2;
      }else block(group,x,y,z,p.d,p.h,p.w,1.5,mat);
    }
  }
  // Два рычага соединены шарниром. Точка на раме неподвижна,
  // точку на створке поворачиваем вокруг той же оси, что и полотно.
  let arm;
  if(f.closer){
    const p=f.closer;
    const anchor=new T.Vector3(X(p.mount),Y(p.ay),D/2+14);
    block(root,anchor.x,anchor.y,D/2+7,72,23,14,3,steel);
    const pin=new T.Vector3(X(p.pivot),Y(p.y-33),inZ+32);
    const pivot=new T.Vector3(o.turn.position.x,0,o.tilt.position.z);
    const links=[0,1].map(()=>{
      const b=block(root,0,0,0,1,9,16,.4,steel);
      b.userData.own=true;
      return b;
    });
    const joint=mesh(root,new T.CylinderGeometry(11,11,16,18),steel,0,0,0);
    joint.userData.own=true;
    const xAxis=new T.Vector3(1,0,0), yAxis=new T.Vector3(0,1,0);
    arm=()=>{
      const a=pin.clone().sub(pivot).applyAxisAngle(yAxis,o.turn.rotation.y).add(pivot);
      const mid=a.clone().lerp(anchor,.5);
      const delta=anchor.clone().sub(a);
      const reach=Math.sqrt(Math.max(0,283**2-delta.lengthSq()/4));
      mid.addScaledVector(new T.Vector3(delta.z,0,-delta.x).normalize(),reach*f.dir);
      joint.position.copy(mid);
      for(const [i,end] of [anchor,a].entries()){
        const bar=links[i], axis=end.clone().sub(mid);
        bar.position.copy(mid).lerp(end,.5);
        bar.scale.x=axis.length();
        bar.quaternion.setFromUnitVectors(xAxis,axis.normalize());
      }
    };
  }
  o.poseDoor=(press,open)=>{
    lever.rotation.z=-f.dir*.38*press*(1-open);
    movable.visible=fixed.visible=open>.005;
    arm?.();
  };
  o.poseDoor(0,0);
}

// CSS-3D конструктора. Размеры XY масштабируются по изделию, глубина по профилю.
export function turnDoor(f,c,{item,boxFaces,mm,K,D,T,OV,z0,turnDeg,acc,mode,meet}){
  const s=f.s, outDoor=c.type.startsWith('door_out');
  const gradient=color=>'linear-gradient(115deg,#ffffff70,transparent 42%,#0003),'+color;
  const box=(list,x,y,z,w,h,d,color,r=1,back=false)=>{
    const faces=boxFaces(x-w/2,y-h/2,w,h,z,d,{color});
    Object.assign(faces[0].style,{background:gradient(color),borderRadius:r+'px'});
    if(back)faces[0].style.transform='translateZ('+z+'px)';
    list.push(...faces);
  };
  const link=(list,a,b,width,color)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2], len=Math.hypot(dx,dy,dz);
    if(!len)return;
    for(const rot of [0,90]){
      const transform='translateZ('+a[2]+'px) rotateZ('+Math.atan2(-dx,dy)+'rad) rotateX('+Math.asin(dz/len)+'rad) rotateY('+rot+'deg)';
      list.push({cls:'door-link',style:{left:a[0]-width/2+'px',top:a[1]+'px',width:width+'px',height:len+.6+'px',
        transformOrigin:'50% 0',transform,background:gradient(color)}});
    }
  };
  for(const out of [false,true]){
    const face=out?-T-.6:.6, paint=finishColor(c,acc,out);
    for(const p of doorFace(f,out)){
      const z=face+mm(out?-p.z-p.d:p.z);
      box(item.edges,(p.x-s.x)*K,(p.y-s.y)*K,z,p.w*K,p.h*K,mm(p.d),colors[p.mat]||paint,p.r*K,out);
    }
    if(f.grip==='arc'){
      let last;
      for(let i=0;i<=32;i++){
        const [x,y,z]=arcPoint(f,i/32);
        const next=[(x-s.x)*K,(y-s.y)*K,face+mm(out?-z:z)];
        if(last)link(item.edges,last,next,26*K,paint);
        last=next;
      }
    }
  }
  if(mode){
    const {rail,keepers}=doorEdge(f), groove=(outDoor?-1:1)*(D/2-mm(20));
    for(const p of rail){
      const edge=f.dir>0?OV:s.w*K-OV;
      box(item.edges,edge-f.dir*(p.offset+p.d/2)*K,(p.y-s.y)*K,groove-z0+mm(p.z-p.w/2),
          p.d*K,p.h*K,mm(p.w),colors[p.mat]);
    }
    for(const p of keepers){
      const x=(f.jamb+f.dir*(p.offset+p.d/2))*K, z=groove+mm(p.z-p.w/2);
      if(f.mate)meet.push({path:f.mate.path,x:x-f.mate.sash.x*K,y:(p.y-f.mate.sash.y)*K,z,p});
      else box(item.keepers,x,p.y*K,z,p.d*K,p.h*K,mm(p.w),colors[p.mat]);
    }
  }
  if(f.closer){
    const p=f.closer, hinge=f.dir<0?s.x:s.x+s.w, a=turnDeg*Math.PI/180;
    const dx=(p.pivot-hinge)*K, dz=mm(32)+(outDoor?T:0);
    const A=[hinge*K+dx*Math.cos(a)+dz*Math.sin(a),(p.y-33)*K,z0-(outDoor?T:0)-dx*Math.sin(a)+dz*Math.cos(a)];
    const B=[p.mount*K,p.ay*K,D/2+mm(14)];
    const mid=[(A[0]+B[0])/2,(A[1]+B[1])/2,(A[2]+B[2])/2+mm(190)];
    box(item.keepers,B[0],B[1],D/2,72*K,23*K,mm(14),colors.metal);
    for(const end of [A,B])link(item.keepers,end,mid,13*K,colors.metal);
  }
}

export function attachStrikes(meet,items,boxFaces,mm,K){
  for(const {path,x,y,z,p} of meet){
    const leaf=items.find(it=>it.path===path);
    if(!leaf)continue;
    const color=colors[p.mat];
    const faces=boxFaces(x-p.d*K/2,y-p.h*K/2,p.d*K,p.h*K,z-leaf.z0,mm(p.w),{color});
    faces[0].style.background=color;
    leaf.edges.push(...faces);
  }
}
