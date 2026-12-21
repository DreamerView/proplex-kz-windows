// Stand-study meshes. Local coordinates in approximate mm, never used in fabrication.
export function mechanism(T,id,sku=''){
 const root=new T.Group();root.name='FUTURUSS '+(sku||id);
 const material=(color,metalness=.62,roughness=.32)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
 const zn=material(0xc1c8ce),edge=material(0xe0e5e8,.76,.23),dark=material(0x56616e),black=material(0x232b34,.17),grey=material(0x8a96a1,.08),white=material(0xf6f5ef,.08),brass=material(0xaa9d80,.65);
 let parent=root;
 function mesh(g,m,x,y,z,rz=0){
  const obj=new T.Mesh(g,m);obj.position.set(x,y,z);obj.rotation.z=rz;parent.add(obj);return obj;
 }
 function slab(path,m,z,h,b=.18){
  b=Math.min(h*.27,b);
  return mesh(new T.ExtrudeGeometry(path,{depth:h-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:3,curveSegments:10}),m,0,0,z+b);
 }
 function rect(x,y,w,h,r=.8){
  const p=new T.Shape(),a=x-w/2,b=x+w/2,c=y-h/2,d=y+h/2;
  r=Math.min(r,w*.49,h*.49);
  p.moveTo(a+r,c);p.lineTo(b-r,c);p.quadraticCurveTo(b,c,b,c+r);p.lineTo(b,d-r);p.quadraticCurveTo(b,d,b-r,d);p.lineTo(a+r,d);p.quadraticCurveTo(a,d,a,d-r);p.lineTo(a,c+r);p.quadraticCurveTo(a,c,a+r,c);return p;
 }
 const pad=(m,x,y,z,w,h,t,r)=>slab(rect(x,y,w,h,r),m,z,t);
 function pin(m,x,y,z,r,h,axis='z',s=32){
  const o=mesh(new T.CylinderGeometry(r,r,h,s),m,x,y,z);
  if(axis==='z')o.rotation.x=Math.PI/2;
  if(axis==='x')o.rotation.z=Math.PI/2;return o;
 }
 function screw(x,y,z,r=2.45){
  pin(dark,x,y,z,r+.25,.32);pin(edge,x,y,z+.34,r,.62);
  for(const a of [.38,1.9508])mesh(new T.BoxGeometry(r*1.38,r*.31,.1),black,x,y,z+.69,a);
 }
 function cam(x,y,z=2,cap=true){
  pin(dark,x,y,z,4.8,1);pin(zn,x,y,z+3.6,4,6.5);
  if(cap)pin(edge,x,y,z+7.4,5.3,1.6);
  pin(dark,x+.55,y,z+(cap?8.24:6.9),1.8,.12,'z',6);
 }
 function rack(x,y,rot=0){
  for(let i=0;i<10;i++)mesh(new T.BoxGeometry(1,7,1.4),edge,x+i*1.65*Math.cos(rot),y+i*1.65*Math.sin(rot),-.4,rot);
 }
 function build(k){
  if(k==='keep'||k==='ramp'){
   if(k==='ramp'){
    pad(zn,0,0,0,14,70,2,2);pad(dark,0,-4,2,10,25,2,2);
    mesh(new T.BoxGeometry(9,19,2),edge,0,0,6).rotation.x=-.35;
    for(const y of [-28,28])screw(0,y,2);return;
   }
   pad(grey,0,0,0,15,48,3,2);
   const p=new T.Shape();p.moveTo(-7,-22);p.lineTo(-7,22);p.quadraticCurveTo(-7,24,-5,24);p.lineTo(.8,24);p.quadraticCurveTo(3,24,3,21);p.lineTo(3,9);p.quadraticCurveTo(3,5,7,5);p.lineTo(7,-5);p.quadraticCurveTo(3,-5,3,-9);p.lineTo(3,-21);p.quadraticCurveTo(3,-24,1,-24);p.lineTo(-5,-24);p.quadraticCurveTo(-7,-24,-7,-22);
   p.holes.push(rect(0,0,9,9,4.45));slab(p,grey,3,6,.44);screw(0,0,5,3.6);pin(zn,0,0,4,3.8,2);
  }else if(k==='tilt'){
   const shape=(a,b)=>{
    const p=new T.Shape();p.moveTo(-a,-b);p.lineTo(-8,-b);p.lineTo(-8,-5);p.lineTo(-10,-3);p.lineTo(-21,-3);p.absarc(-21,0,3,-Math.PI/2,-3*Math.PI/2,true);p.lineTo(-10,3);p.lineTo(-8,5);p.lineTo(8,5);p.lineTo(10,3);p.lineTo(21,3);p.absarc(21,0,3,Math.PI/2,-Math.PI/2,true);p.lineTo(10,-3);p.lineTo(8,-5);p.lineTo(8,-b);p.lineTo(a,-b);p.lineTo(a,b);p.lineTo(-a,b);p.closePath();return p;
   };
   slab(shape(38,12),black,0,8);const p=shape(35.7,11.5);
   for(const x of [-21,21])p.holes.push(rect(x,7.7,3.5,3.5,.35));
   slab(p,zn,8,1.7);for(const x of [-30,30])for(const y of [-7,7])screw(x,y,9.7,3.2);
   for(const x of [-28,0,28])pad(black,x,11,1,10,4,4);
  }else if(k==='corner'||k==='back'){
   const h=k==='back'?232:140;
   pad(zn,62,0,0,140,16,2);pad(zn,0,(h+8)/2,0,16,h-8,2);
   for(const [r,z,m] of [[13,-3,dark],[10,-5,edge],[7,-7,zn]]){
    const p=new T.Shape();p.moveTo(165,r-6);p.lineTo(22,r-6);p.quadraticCurveTo(r-6,r-6,r-6,22);p.lineTo(r-6,h+33);p.lineTo(r+2,h+33);p.lineTo(r+2,22);p.quadraticCurveTo(r+2,r+2,22,r+2);p.lineTo(165,r+2);p.closePath();slab(p,m,z,1.7);
   }
   for(const [x,y,w,h] of [[113,4,9,21],[4,112,21,9]]){pad(white,x,y,-7,w,h,6);pad(white,x,y,2,w,h,1.5)}
   rack(148,5);rack(5,h+15,Math.PI/2);cam(63,0,2,!/^(X?U1?|X?UU)$/.test(sku));
   if(/U(12|22)$|-2/.test(sku))cam(0,h*.56);
   for(const [x,y] of [[0,26],[0,h-15],[24,0],[96,0]])screw(x,y,2,1.85);
  }else if(k==='upper'||k==='base'||k==='leaf'||k==='wing'){
   const hi=k==='upper'||k==='wing',bare=k==='leaf'||k==='wing',h=hi?79:87;
   pad(zn,-7,0,0,18,h-17,4,3);pin(dark,4,0,6,5,h,'y');
   if(bare){
    pin(brass,4,-h*.2,6,7,h*.56,'y');pad(brass,-3,2,4,13,h-8,9,4);
    for(const y of [-h*.27,h*.27])pin(zn,-25,y,6,2.4,22,'x');screw(-3,-h*.32,13);
   }else{
    for(const y of [-h*.25,h*.25])screw(-11,y,4);
    if(hi){
     pin(white,5,0,6,8.1,37,'y');for(const s of [-1,1])pin(white,5,29.7*s,6,7.9,21.8,'y');
     pad(white,-3,0,3,10,36,8,2);
    }else{
     const p=new T.Shape();p.moveTo(-6,-22);p.lineTo(-6,44);p.lineTo(11,38);p.lineTo(11,-22);p.closePath();slab(p,white,-1,17,1.1);
     pad(white,3,-35,0,16,19,15,2);pad(white,12,-4,2,4,62,6);pin(dark,3,-24,7,4,3,'y');
    }
   }
  }else if(k==='lift'){
   pad(zn,0,0,0,15,78,3);pad(dark,0,-20,3,13,29,8,4);
   const arm=pad(zn,0,0,6,8,54,3,3);arm.rotation.z=-.21;
   pin(brass,-5,-23,10,3,2);pin(grey,6,26,9,4,12,'x');screw(0,33,3);
  }else{
   const stay=k==='stay',gear=k==='gear',L=stay?290:gear?340:166;
   pad(zn,0,0,0,L,16,2);pad(dark,0,0,-3,L+5,11,2);pad(edge,0,0,-5,L+34,8,1.7);
   rack(-L/2-16,0);rack(L/2,0);
   for(const x of [-L*.43,-L*.21,L*.21,L*.43])screw(x,0,2,1.8);
   if(stay){
    for(const x of [-115,109])pin(dark,x,0,5,5,6);
    const p=rect(-8,0,234,11,5);p.holes.push(rect(-38,0,76,4,2));slab(p,edge,7,2);
    const arm=pad(zn,0,0,11,164,8,2,4);arm.rotation.z=.115;arm.position.x=28;arm.position.y=-9;
    for(const x of [109,-115,24])screw(x,0,13,3);
    pin(brass,-53,-18,7,4,12);pad(white,-52,-9,3,13,27,3,3);
   }else if(gear){
    pad(dark,0,0,-19,62,15,14,4);pad(edge,0,0,-21,53,14,2,3);
    for(const x of [-21.5,21.5])screw(x,0,2);
    pin(zn,0,0,4,8.8,5);pin(black,0,0,6.6,4.8,.3,'z',4).rotation.z=Math.PI/4;
   }
   if(!stay){const count=+(sku.match(/-(\d)/)?.[1]||2);for(let i=0;i<count;i++)cam((count===1?.32:(i/(count-1)-.5)*.69)*L,0,2,sku.endsWith('.V'))}
  }
 }
 if(id==='set'){
  const put=(k,x,y,a=0,scale=1)=>{parent=new T.Group();parent.name=k;root.add(parent);parent.position.set(x,y,0);parent.rotation.z=a;parent.scale.setScalar(scale);build(k)};
  put('corner',0,540,-Math.PI/2,.88);put('gear',0,255,Math.PI/2);put('stay',275,540);put('back',438,540,Math.PI,.82);
  put('ext',438,230,Math.PI/2);put('lift',-10,74);put('corner',63,0,0,.65);put('tilt',120,-42);
  put('upper',466,512);put('base',458,34);put('leaf',383,34);
  for(const y of [105,335,480])put('keep',-32,y);for(const y of [175,381])put('keep',473,y,Math.PI);
 }else build(id);
 const box=new T.Box3().setFromObject(root);root.position.sub(box.getCenter(new T.Vector3()));root.updateMatrixWorld(true);return root;
}

// Binary glTF, unindexed triangles, one primitive per finish.
export function binaryModel(T,model){
 const mats=new Map();
 model.updateMatrixWorld(true);
 model.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
  g.applyMatrix4(o.matrixWorld);g.scale(.001,.001,.001);
  if(!mats.has(o.material))mats.set(o.material,[[],[]]);
  for(const [i,key] of ['position','normal'].entries())mats.get(o.material)[i].push(g.attributes[key].array);
  g.dispose();
 });
 const primitives=[],json={asset:{version:'2.0',generator:'Proplex Windows · visual study'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:model.name}],meshes:[{primitives}],accessors:[],bufferViews:[],materials:[]};
 let size=0;const arrays=[];
 for(const [m,pair] of mats){
  const i=json.materials.length;
  json.materials.push({doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[...m.color.toArray(),1],metallicFactor:m.metalness,roughnessFactor:m.roughness}});
  primitives.push({attributes:{POSITION:i*2,NORMAL:i*2+1},material:i});
  for(const chunks of pair){
   const len=chunks.reduce((s,a)=>s+a.length,0),min=[Infinity,Infinity,Infinity],max=min.map(x=>-x);
   for(const a of chunks){arrays.push(a);a.forEach((x,k)=>{min[k%3]=Math.min(min[k%3],x);max[k%3]=Math.max(max[k%3],x)})}
   json.accessors.push({bufferView:json.bufferViews.length,componentType:5126,count:len/3,type:'VEC3',min,max});
   json.bufferViews.push({buffer:0,byteOffset:size,byteLength:len*4,target:34962});size+=len*4;
  }
 }
 json.buffers=[{byteLength:size}];
 const raw=new TextEncoder().encode(JSON.stringify(json)),n=Math.ceil(raw.length/4)*4,bytes=new Uint8Array(28+n+size);
 new Uint32Array(bytes.buffer,0,5).set([0x46546c67,2,bytes.length,n,0x4e4f534a]);
 bytes.fill(32,20,20+n);bytes.set(raw,20);new Uint32Array(bytes.buffer,20+n,2).set([size,0x004e4942]);
 let pos=28+n;for(const a of arrays){new Float32Array(bytes.buffer,pos,a.length).set(a);pos+=a.byteLength}
 return bytes;
}
