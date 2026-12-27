// Фасад живого вида. Масштаб всех деталей и фактур задан в мм.
import { finishFacade } from './interiorLight.js';

// Одинаковая раскладка при смене ракурса. Цвет и рельеф получают один
// профиль шва, чтобы блики совпадали с кромками кирпичей.
function clinker(T, cv, mat) {
  const w=1280, h=750;
  let seed=179;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  const tones=Array.from({length:50},()=>[rnd()*48-24,rnd()*16-8]);
  const grains=new Float32Array(w*h);
  for(let i=0;i<grains.length;i++) grains[i]=rnd()-.5;
  const cloud=(x,y,n)=>{
    const a=Math.floor(x/n), b=Math.floor(y/n), u=x/n-a, v=y/n-b;
    const k=b*w+a;
    return (1-v)*((1-u)*grains[k]+u*grains[k+1])+v*((1-u)*grains[k+w]+u*grains[k+w+1]);
  };
  let height;
  mat.map=cv(w,h,ctx=>{
    const color=ctx.createImageData(w,h);
    height=ctx.createImageData(w,h);
    const c=color.data, z=height.data;
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const i=y*w+x, j=4*i, row=Math.floor(y/75), xx=(x+128*(row%2))%w;
      const dx=128-Math.abs(xx%256-128), dy=37.5-Math.abs(y%75-37.5);
      const grain=grains[i], pebble=cloud(x,y,5), sand=cloud(x,y,22);
      const edge=Math.min(dx,dy)+grain*1.6+pebble*2+sand*3;
      const [tone,heat]=tones[row*5+Math.floor(xx/256)];
      const bevel=Math.min(1,Math.max(0,(edge-3.5)/3));
      const light=grain*30+pebble*19+sand*28+cloud(x,y,63)*22;
      if(edge>4){
        const v=tone+light+(1-bevel)*(y%75<37.5?15:-28);
        c[j]=171+v; c[j+1]=105+v*.84+heat; c[j+2]=78+v*.76+heat;
      }else{
        const v=light*.62-32*(1-edge/5);
        c[j]=185+v; c[j+1]=171+v; c[j+2]=151+v;
      }
      z[j]=z[j+1]=z[j+2]=45+bevel*159+light*.8;
      z[j+3]=c[j+3]=255;
    }
    ctx.putImageData(color,0,0);
  });
  mat.bumpMap=cv(w,h,ctx=>ctx.putImageData(height,0,0));
  mat.bumpMap.colorSpace=T.NoColorSpace;
  mat.bumpScale=3.4;
  for(const tex of [mat.map,mat.bumpMap]){
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.repeat.set(1/w,1/h);
  }
  mat.color.set('#ffffff');
  mat.needsUpdate=true;
}

export function surround({T, RBG, root, keep, cv, facadeMat, court, leaf, style, ox, oy, wz0, yF, floorStand, drip}){
  const garden=style==='garden', shop=style==='shop', metal=garden||shop;
  const tb=style==='plain'?0:metal?59:style==='flat'?62:94;
  const bottom=floorStand?yF:-oy;
  const front=wz0-(metal?38:32);
  const group=new T.Group();
  root.add(group);
  const material=(color,roughness=.72,metalness=0)=>keep(new T.MeshStandardMaterial({color,roughness,metalness}));
  const trim=metal?material('#42484a',.34,.46):material('#e0d6c5');
  const shade=material(metal?'#181f23':'#847c70');
  const lip=metal?material('#777e7e',.32,.55):material('#f3ecdf');
  const part=(x,y,w,h,z0,z1,mat,r=2)=>{
    if(w<=0||h<=0)return;
    const m=new T.Mesh(keep(new RBG(w,h,z1-z0,1,r)),mat);
    m.position.set(x+w/2,y+h/2,(z0+z1)/2);
    m.castShadow=m.receiveShadow=true;
    group.add(m);
  };
  if(metal){
    facadeMat.color.set(garden?'#7797a4':'#abaeab');
    facadeMat.metalness=garden ? .24 : .32;
    facadeMat.roughness=garden ? .17 : .46;
    // Рейки останавливаются у наличника. Шаг не зависит от размера проёма.
    const pitch=garden?890:1220, course=garden?1530:610, bar=garden?38:10;
    const xMax=ox+4800, yMax=oy+4200;
    for(let x=pitch/2;x<xMax;x+=pitch) for(const sign of [-1,1]){
      const x0=sign*x-bar/2;
      const rail=(y,h)=>{
        part(x0,y,bar,h,wz0-16,wz0+1,shade);
        if(garden)part(x0+4,y,bar-8,h,wz0-24,wz0-15,trim);
      };
      if(x<ox+tb/2){rail(oy+tb,yMax-oy-tb);rail(-yMax,yMax+bottom-tb);}
      else rail(-yMax,yMax*2);
    }
    for(let y=0;y<yMax;y+=course) for(const sign of (y?[1,-1]:[1])){
      const y0=sign*y-bar/2;
      const gap=y<oy+tb/2?ox+tb:0;
      for(const x of [-xMax,gap])part(x,y0,xMax-gap,bar,wz0-12,wz0+1,trim);
    }
  }
  if(tb){
    for(const sign of [-1,1]){
      const x=sign<0?-ox-tb:ox;
      part(x,bottom,tb,oy-bottom,front,wz0+2,trim,3);
      part(x+(sign<0?tb-12:0),bottom,12,oy-bottom,front-5,front+2,lip);
      part(x+(sign<0?16:tb-20),bottom,4,oy-bottom,front-1,front+2,shade,1);
    }
    part(-ox-tb,oy,2*(ox+tb),tb,front,wz0+2,trim,3);
    part(-ox-tb,oy+tb-12,2*(ox+tb),12,front-7,front+4,lip);
    if(!floorStand){
      const width=ox+tb+(metal?0:22);
      part(-width,bottom-58,2*width,58,front-20,wz0+2,trim,3);
      part(-width,bottom-62,2*width,6,front-12,wz0,shade);
      if(!drip)part(-width,bottom-17,2*width,17,front-29,front-17,lip);
    }
  }
  finishFacade(T,facadeMat,court,leaf,ox,oy,tb,garden);
  return {tb, group, prepare(){
    if(style==='house'&&!facadeMat.map)clinker(T,cv,facadeMat);
  }};
}

// Неглубокая обстановка за стеклом. Объекты разнесены по глубине,
// с улицы виден параллакс, а внутри камера свободно проходит за ними.
export function sittingRoom({T, keep, cv, xs, xR, ox, oy, yF, yT, deep}){
  const room=new T.Group();
  const z=Math.min(deep-80,Math.max(2920,ox+1300,oy+1400));
  const x=Math.min(235,ox*.19);
  const y=Math.max(yF+1450,0);
  const basic=(map)=>keep(new T.MeshBasicMaterial({map}));
  const paint=(color)=>keep(new T.MeshStandardMaterial({color,roughness:.74}));
  function put(geo,mat,x,y,z){
    const mesh=new T.Mesh(keep(geo),mat);
    mesh.position.set(x,y,z);
    room.add(mesh);
    return mesh;
  }
  const block=(w,h,d,mat,x,y,z)=>put(new T.BoxGeometry(w,h,d),mat,x,y,z);
  const ww=Math.min(10400,2*(xR-10)), hh=Math.max(3900,oy-yF+1200);
  const wall=cv(1024,512,c=>{
    const wash=c.createRadialGradient(372,220,40,390,220,520);
    wash.addColorStop(0,'#9d8d79'); wash.addColorStop(.47,'#72685e'); wash.addColorStop(1,'#443d36');
    c.fillStyle=wash; c.fillRect(0,0,1024,512);
    c.save(); c.transform(1,0,-.41,1,0,0);
    const beam=c.createLinearGradient(0,90,0,490);
    beam.addColorStop(0,'#fbe5c200'); beam.addColorStop(1,'#ffe0ac85');
    c.fillStyle=beam;
    for(let i=0;i<3;i++) c.fillRect(656+i*81,0,73,512);
    c.restore();
    const low=c.createLinearGradient(0,380,0,512);
    low.addColorStop(0,'#2b1e1400'); low.addColorStop(1,'#2b1e1488');
    c.fillStyle=low; c.fillRect(0,380,1024,132);
    // Обратная сторона BoxGeometry разворачивает координату U.
    c.save();
    c.translate(512-1024*x/ww,512);
    c.fillStyle='#443429';
    c.shadowColor='rgba(30,19,12,.65)';
    c.shadowBlur=7; c.shadowOffsetX=3; c.shadowOffsetY=4;
    c.fillRect(-385*1024/ww,-(y-yF+473)*512/hh,770*1024/ww,946*512/hh);
    c.shadowBlur=25;
    c.fillRect(-900*1024/ww,-800*512/hh,1800*1024/ww,800*512/hh);
    c.restore();
  });
  block(xR-xs,yT-yF,40,paint('#9e9181'),(xs+xR)/2,(yF+yT)/2,z+21);
  block(ww,hh,3,basic(wall),0,yF+hh/2,z);
  const walnut=paint('#594233'), brass=paint('#a5875a');
  const art=cv(384,480,c=>{
    c.fillStyle='#e3d7c2'; c.fillRect(0,0,384,480);
    c.fillStyle='#bd714d'; c.beginPath(); c.arc(240,158,61,0,Math.PI*2); c.fill();
    for(const [dy,clr] of [[0,'#bcaa8d'],[44,'#807e6d'],[94,'#394942']]){
      c.fillStyle=clr; c.beginPath(); c.moveTo(28,258+dy);
      c.bezierCurveTo(191,100+dy,175,388+dy,356,194+dy*1.8);
      c.lineTo(356,452); c.lineTo(28,452); c.fill();
    }
  });
  block(798,978,30,walnut,x,y,z-18);
  block(768,948,3,basic(art),x,y,z-35);
  const base=yF+840;
  block(1770,150,310,walnut,x,base-670,z-172);
  const oak=cv(1024,320,c=>{
    const light=c.createLinearGradient(0,0,0,320);
    light.addColorStop(0,'#402b21'); light.addColorStop(.09,'#835e46');
    light.addColorStop(.72,'#6d4935'); light.addColorStop(1,'#453126');
    c.fillStyle=light; c.fillRect(0,0,1024,320);
    for(let i=0;i<1024;i++){
      const grain=Math.sin(i*1.4)+.8*Math.sin(i*.134)+Math.sin(i*2.35);
      c.fillStyle=grain>0?'rgba(251,209,157,.11)':'rgba(38,19,10,.16)';
      c.fillRect(i,0,Math.abs(grain)*.78,320);
    }
  });
  block(1850,610,400,keep(new T.MeshStandardMaterial({map:oak,roughness:.64})),x,base-320,z-208);
  const ao=cv(256,128,c=>{
    const shadow=c.createRadialGradient(128,128,20,128,128,128);
    shadow.addColorStop(0,'#1a110bee');shadow.addColorStop(.57,'#1a110b99');shadow.addColorStop(1,'#1a110b00');
    c.scale(1,.5); c.fillStyle=shadow; c.fillRect(0,0,256,256);
  });
  const contact=keep(new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false}));
  const rug=put(new T.PlaneGeometry(2800,1120),contact,x,yF+2,z-220);
  rug.rotation.x=-Math.PI/2;
  rug.renderOrder=-2;
  block(1880,32,426,walnut,x,base-16,z-218);
  for(let i=-2;i<=2;i++){
    block(4,565,4,walnut,x+i*370-177,base-325,z-409);
    block(56,7,16,brass,x+i*370+112,base-105,z-416);
  }
  // Подвес с матовым рассеивателем и латунной втулкой.
  const px=-Math.min(990,ox*.96), py=Math.min(oy*.72+200,yF+2010), pz=z*.54;
  const cord=Math.max(120,yT-py);
  put(new T.CylinderGeometry(3,3,cord,8),walnut,px,py+cord/2,pz);
  put(new T.CylinderGeometry(34,34,104,24),brass,px,py-48,pz);
  const silk=keep(new T.MeshStandardMaterial({color:'#fff2dd',emissive:'#f5c086',emissiveIntensity:.55,side:T.DoubleSide}));
  const shade=[[0,-80],[75,-83],[149,-105],[200,-149],[213,-185],[205,-214],[169,-231],[0,-232]];
  put(new T.LatheGeometry(shade.map(([a,b])=>new T.Vector2(a,b)),48),silk,px,py,pz);
  return room;
}

// Местная плоскость XY лежит на фальце. Положительная Z направлена
// в световой проём. Штатные модели AGB остаются в исходном масштабе.
export function keeperFactory(T, RBG, keep, steel, dark){
  const cache=new Map();
  return length=>{
    if(!cache.has(length)){
      const plate=new T.Group();
      const add=(geo,mat,x,y,z)=>{
        const m=new T.Mesh(keep(geo),mat);
        m.position.set(x,y,z);
        m.castShadow=m.receiveShadow=true;
        plate.add(m);
        return m;
      };
      add(new RBG(length,15,2.8,3,1.35),steel,0,0,1.4);
      add(new RBG(17,8,.65,1,.3),dark,0,-1,2.86);
      // Заходная горка и бортик над карманом цапфы.
      add(new RBG(19,4,5.7,2,1.2),steel,0,5,5.3);
      add(new RBG(17,6,2.1,2,1),steel,0,3.1,7.4);
      add(new RBG(8,9,2.1,2,1),steel,-8,-1.6,5.1).rotation.y=-.58;
      for(const x of [5-length/2,length/2-5]){
        add(new T.CylinderGeometry(2.6,2.6,.45,16),steel,x,0,2.92).rotation.x=Math.PI/2;
        for(const a of [0,Math.PI/2])add(new T.BoxGeometry(3.4,.72,.2),dark,x,0,3.18).rotation.z=a;
      }
      cache.set(length,plate);
    }
    return cache.get(length).clone();
  };
}

// Силуэт отдельной ветки для объёмных крон. Каждая ветка имеет свою
// ориентацию и оттенок, у одного дерева общий буфер экземпляров.
export function branches(T,keep,cv,root,rnd){
  const plane=keep(new T.PlaneGeometry(2,2));
  const maps=new Map();
  function material(needles){
    if(maps.has(needles))return maps.get(needles);
    const map=cv(128,192,c=>{
      c.lineCap='round';
      const line=(x,y,a,b,w,color)=>{
        c.strokeStyle=color; c.lineWidth=w;
        c.beginPath(); c.moveTo(x,y); c.lineTo(a,b); c.stroke();
      };
      line(64,191,64,17,4,'#74684e');
      for(let i=0;i<15;i++)for(const sign of [-1,1]){
        const u=i/15, x=64, y=182-u*151-rnd()*7;
        const dx=sign*(23+27*Math.sin(u*3))*(.72+rnd()*.28), dy=-24-rnd()*15;
        line(x,y,x+dx,y+dy,2,'#899066');
        for(let j=0;j<9;j++){
          const f=j/9, a=x+dx*f,b=y+dy*f;
          const lum=Math.round(40+u*16+f*28+12*rnd());
          const color='hsl(77,18%,'+lum+'%)';
          if(needles){
            line(a,b,a+sign*(4+rnd()*7),b-12-rnd()*9,3+rnd()*3,color);
            line(a,b,a+sign*(8+rnd()*7),b-5,3.5,color);
          }else{
            c.fillStyle=color;
            c.beginPath(); c.ellipse(a,b,5+5*rnd(),10+6*rnd(),rnd()*3,0,Math.PI*2); c.fill();
          }
        }
      }
    });
    const mat=keep(new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:.39,roughness:.9}));
    maps.set(needles,mat);
    return mat;
  }
  const pos=new T.Vector3(), scale=new T.Vector3(), q=new T.Quaternion(), angles=new T.Euler(), world=new T.Matrix4();
  return (count,place,needles)=>{
    const mesh=keep(new T.InstancedMesh(plane,material(needles),count));
    const low=new T.Color(needles?'#102d20':'#22371b'), high=new T.Color(needles?'#71884a':'#8da552');
    const color=new T.Color();
    for(let i=0;i<count;i++){
      const b=place();
      angles.set((rnd()-.5)*1.28,rnd()*Math.PI,(rnd()-.5)*(needles?1.15:3.1),'YXZ');
      world.compose(pos.set(b.x,b.y,b.z),q.setFromEuler(angles),scale.set(b.r,b.r*b.sy,1));
      mesh.setMatrixAt(i,world);
      const light=Math.max(.02,Math.min(1,b.t*.76+(rnd()-.6)*.45));
      mesh.setColorAt(i,color.copy(low).lerp(high,light*light));
    }
    mesh.castShadow=mesh.receiveShadow=true;
    root.add(mesh);
  };
}
