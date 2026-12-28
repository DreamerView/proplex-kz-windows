// Поперечное сечение в мм: z к комнате, y вниз от низа рамы.
export function sillSection(depth) {
  const d=+depth,r=Math.min(6,d/5),lip=Math.min(18,d*.6);
  const pts=[[0,0],[d-r,0]];
  for(let i=1;i<=5;i++){
    const a=i*Math.PI/10;
    pts.push([d-r+r*Math.sin(a),r-r*Math.cos(a)]);
  }
  return [...pts,[d,38],[d-2,40],[d-lip+2,40],[d-lip,38],[d-lip,22],[d-lip-2*r/6,20],[0,20],[0,0]];
}

// Те же направления, что в flashing.js, без увеличения коротких полок для эскиза.
export function dripSection(sides,depth,shape='drip'){
  if(!sides?.length){
    const d=+depth,h=d*.12;
    return [[0,-16],[0,0],[-d,h],[-d,h+19],[-d-5,h+22]];
  }
  let a=shape==='free'||shape==='strip'?0:Math.PI/2,z=0,y=0;
  const pts=[[0,0]];
  for(const s of sides){
    z-=Math.cos(a)*s.l;y+=Math.sin(a)*s.l;
    pts.push([z,y]);
    a+=(+s.d<0?-1:1)*(180-Number(s.a??90))*Math.PI/180;
  }
  const dy=shape==='drip'?pts[1][1]:0;
  return pts.map(([z,y])=>[z,y-dy]);
}

export function ledges(g){
  const out=[],over=Math.max(0,+(g.sill_overhang??50));
  const box={x:0,y:0,w:+g.width,h:+g.height};
  const units=g.unit_sills||[],special=new Set();
  function add(u,sill,pts,len,title){
    const mid=+u.x+u.w/2,bottom=+u.y+(+u.h);
    const extra=Math.max(0,...(g.addons||[]).filter(a=>a.side==='bottom'&&(!u.unit||u.unit===a.unit)).map(a=>+a.y+(+a.h)-bottom));
    if(!(len>0)||!pts.flat().every(Number.isFinite))return;
    out.push({a:mid-len/2,b:mid+len/2,bottom,y:bottom+extra,sill,pts,title,unit:u.unit||''});
  }
  for(const f of g.flashings||[]){
    if(f.kind!=='drip'||!f.sides?.length)continue;
    const u=f.unit?units.find(x=>x.unit===f.unit):box;
    const p=f.pieces?.find(p=>p.where?.includes('bottom')||!p.where?.length);
    if(!u||!p)continue;
    special.add(f.unit||'');
    add(u,false,dripSection(f.sides,0,f.shape),+p.len,'Отлив · '+f.sides.map(s=>s.l).join(' × ')+' мм · L '+p.len);
  }
  for(const u of [{...box,sill_depth:g.sill&&g.sill_depth,drip_depth:g.drip&&g.drip_depth},...units]){
    if(+u.sill_depth>0)add(u,true,sillSection(u.sill_depth),+u.w+2*over,(g.sill_finish?.name||'Подоконник')+' · '+u.sill_depth+' мм');
    if(+u.drip_depth>0&&!special.has(u.unit||''))add(u,false,dripSection(null,u.drip_depth),+u.w+2*over,'Отлив · '+u.drip_depth+' мм');
  }
  return out;
}

// Плоскости и торцы для CSS 3D. Ось поворота каждой полки проходит по линии гиба.
export function ledgeFaces(g,K,D,spans){
  const out=[];
  for(const row of ledges(g)){
    const {pts,sill,title}=row,base=sill?D/2-10*K:-D/2-1*K;
    const color=sill?(g.acc?.sill||'#f7f7f5'):(g.acc?.drip||'#eef0f2');
    const pattern=sill&&g.sill_finish?.pattern;
    const grain=pattern==='wood'?'repeating-linear-gradient(1deg,#32170019 0px,transparent 2px,transparent 5px,#ffc77d17 7px),':pattern==='stone'?'repeating-linear-gradient(133deg,transparent 0px,#56545920 17px,#ffffff48 18px,transparent 20px,transparent 64px),':'';
    for(const sp of spans(row.a,row.b,row.bottom)){
      const push=style=>out.push({style,grp:sp.grp,title,cls:'ledge-face'});
      for(let i=1;i<pts.length;i++){
        const [z,y]=pts[i-1],dz=pts[i][0]-z,dy=pts[i][1]-y;
        const shine=sill&&i>1&&i<6?.4:.12;
        push({left:sp.a*K+'px',top:(row.y+y)*K+'px',width:(sp.b-sp.a)*K+'px',height:Math.hypot(dz,dy)*K+.18+'px',
          background:'linear-gradient(rgba(255,255,255,'+shine+'),rgba(0,0,0,'+(sill&&dz<0?.25:.09)+')),'+grain+color,
          transformOrigin:'0 0',transform:'translateZ('+(base+z*K)+'px) rotateX('+Math.atan2(dz,dy)+'rad)'});
      }
      if(sill)for(const x of [sp.a,sp.b]){
        const depth=Math.max(...pts.map(p=>p[0]));
        push({left:x*K+'px',top:row.y*K+'px',width:depth*K+'px',height:40*K+'px',background:'linear-gradient(#0001,#0003),'+color,
          clipPath:'polygon('+pts.map(([z,y])=>z/depth*100+'% '+y/40*100+'%').join(',')+')',transformOrigin:'0 0',transform:'translateZ('+base+'px) rotateY(-90deg)'});
      }
    }
  }
  return out;
}

// Процедурный рисунок. Постоянное зерно при пересборке.
export function sillSurface(T,keep,g){
  const f=g.sill_finish,gloss=/глянц/i.test(f?.name||'');
  const mat=keep(new T.MeshPhysicalMaterial({color:g.acc?.sill||'#f7f7f5',roughness:gloss ? .17 : /сатин/i.test(f?.name) ? .36 : .49,clearcoat:gloss ? .8 : .25}));
  if(!f||f.pattern==='solid')return mat;
  const wood=f.pattern==='wood',canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=256;
  const c=canvas.getContext('2d');
  c.fillStyle=g.acc?.sill||f.hex;c.fillRect(0,0,1024,256);
  let seed=1823;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<(wood?500:72);i++){
    const a=rand()*Math.PI*2,y=rand()*256,b=rand()*12;
    c.strokeStyle=rand()<.5?'#391c12':'#fff';
    c.globalAlpha=.03+rand()*.1;c.lineWidth=.4+rand()*(wood?1.4:3);
    c.beginPath();
    for(let x=0;x<=1024;x+=4){
      const v=y+(wood?1:7)*b*Math.sin(a+x*Math.PI/512)+(wood ? .4 : 6)*Math.sin(x*Math.PI/64+a)+rand()*(wood?1:4);
      c.lineTo(x,v);
    }
    c.stroke();
  }
  const map=keep(new T.CanvasTexture(canvas));
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
  mat.color.set('#fff');mat.map=map;
  return mat;
}

export function mountLedges(T,keep,rows,{D,X,Y,mmUV,segments,sillMat,dripMat}){
  for(const {a,b,pts,y,bottom,sill,title} of rows){
    for(const part of segments(a,b,bottom)){
      const left=X(part.a),len=part.b-part.a;
      if(!(len>0))continue;
      function place(geo,m,x,h,z){
        const mesh=new T.Mesh(geo,m);
        mesh.position.set(x,h,z);mesh.name=title;
        mesh.castShadow=mesh.receiveShadow=true;
        part.parent.add(mesh);
        return mesh;
      }
      if(sill){
        const shape=new T.Shape(pts.slice(0,-1).map(([z,v])=>new T.Vector2(-z,-v)));
        const geo=keep(new T.ExtrudeGeometry(shape,{depth:len,bevelEnabled:false}));
        geo.rotateY(Math.PI/2);
        place(mmUV(geo,1100,320),sillMat,left,Y(y),D/2-10);
      }else{
        for(let i=1;i<pts.length;i++){
          const [z0,y0]=pts[i-1],[z1,y1]=pts[i];
          const geo=keep(new T.BoxGeometry(len,1.2,Math.hypot(z1-z0,y1-y0)+.5));
          const m=place(geo,dripMat,left+len/2,Y(y)-(y0+y1)/2,-D/2-1+(z0+z1)/2);
          m.rotation.x=Math.atan2(y1-y0,z1-z0);
        }
      }
    }
  }
}
