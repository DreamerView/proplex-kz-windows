import {proplex,extrudeSection} from './proplex.js';

// Local drawing axes: depth from exterior to interior, then across the joint.
// Mounting deductions (conn_width/conn_engage) are independent of the outline.
const profiles={
 'PR 5.044':['h',94,44,58,13], '352':['h',98,48,70,9],
 'PR 5.021':['plate',66,21,58,4], 'PR 5.021.70':['plate',78,21,70,4],
 '159':['strip',22.4,15.6,0,0],
 'PR 5.056':['bay',56,56,0,0], 'PR 5.068.70':['bay',68,68,0,0]
};
export const hasThickSide=sku=>sku==='PR 5.044'||sku==='352';
export function jointProfile(j){
 const flip=j.flip==null?hasThickSide(j.sku):!!j.flip;
 const spec=profiles[j.sku];
 if(!spec||spec[0]!==j.kind)return null;
 const [,depth,across,system,lip]=spec;
 const offset=system?(depth-system)/2-lip:0;
 return {part:proplex(j.sku),depth,across,offset:flip?-offset:offset,flip};
}
export function adapterProfile(j,right){
 if(!j.adapter||!j.axis)return null;
 const raw=proplex(j.adapter_sku);
 if(!raw||raw.name!=='Переходник')return null;
 const depth=raw.sku[0]==='PR 5.022'?58:70;
 const across=depth===58?22:depth*raw.w/raw.h;
 // The flat back rests against the frame, concave side faces the tube.
 const part={w:raw.h,h:raw.w,polys:raw.polys.map(p=>p.map(r=>{
   const a=[];
   for(let k=0;k<r.length;k+=2)a.push(r[k+1],right?r[k]:raw.w-r[k]);
   return a;
 }))};
 return {part,depth,across,offset:0,flip:false};
}

// Extrude all chambers and split finishes on the depth plane.
export function jointMesh(T,keep,s,vertical,length,inside,outside){
 const geo=keep(extrudeSection(T,s.part,length,s.depth,s.across));
 geo.rotateY(-Math.PI/2);
 if(vertical)geo.rotateZ(Math.PI/2);
 if(s.flip)vertical?geo.rotateX(Math.PI):geo.rotateY(Math.PI);
 const pos=geo.attributes.position;
 geo.clearGroups();
 for(let i=0;i<pos.count;i+=3){
   const side=pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2)<0?1:0;
   if(geo.groups.at(-1)?.materialIndex===side)geo.groups.at(-1).count+=3;
   else geo.addGroup(i,3,side);
 }
 const mesh=new T.Mesh(geo,[inside,outside]);
 mesh.castShadow=mesh.receiveShadow=true;
 return mesh;
}

// CSS 3D: sweep the outside perimeter; the end faces retain the hollow chambers.
export function jointFaces(out,s,v,x,y,len,z,k,dk,inside,outside,body,title,grp){
 const {part}=s,span=s.across*k,depth=s.depth*dk;
 const paths=[];
 for(const poly of part.polys){
   let path='';
   for(const r of poly){
     const points=[];
     for(let i=0;i<r.length;i+=2){
       const a=(r[i+1]/part.h-.5)*span,b=(r[i]/part.w-.5)*depth*(s.flip?-1:1);
       points.push([a,b]);path+=(i?'L':'M')+(v?[a+span/2,b+depth/2]:[b+depth/2,a+span/2]).join(' ');
     }
     path+='Z';
     if(r!==poly[0])continue;
     for(let i=0;i<points.length;i++){
       const [a,b]=points[i],[c,d]=points[(i+1)%points.length];
       const w=Math.hypot(c-a,d-b);
       if(w<.025)continue;
       const angle=Math.atan2(d-b,c-a);
       const style={left:(v?x+a:x)+'px',top:(v?y:y+a)+'px',width:(v?w+.12:len)+'px',height:(v?len:w+.12)+'px',
        transformOrigin:'0 0',background:b+d>0?inside:outside,
        transform:'translateZ('+(z+b)+'px) rotate'+(v?'Y('+(-angle):'X('+angle)+'rad)',
        filter:'brightness('+(0.74+0.26*Math.abs(Math.cos(angle)))+')'};
       out.push({cls:'f-joint',style,title,grp});
     }
   }
   paths.push('<path fill-rule="evenodd" d="'+path+'"/>');
 }
 const width=v?span:depth,height=v?depth:span;
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" fill="'+body+'" stroke="#536576" stroke-width=".25">'+paths.join('')+'</svg>';
 for(const e of [0,len])out.push({cls:'f-cap',title,grp,style:{
   left:(v?x-span/2:x+e)+'px',top:(v?y+e:y-span/2)+'px',width:width+'px',height:height+'px',
   transformOrigin:'0 0',transform:'translateZ('+(z-depth/2)+'px) '+(v?'rotateX(90deg)':'rotateY(-90deg)'),
   backgroundImage:'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")',backgroundSize:'100% 100%'
 }});
}

// Selection is scoped to new choices. Old joints retain their original articles.
export function sameBlockSeries(sys,candidate){
 if(!sys||!candidate||!+sys.depth_mm)return false;
 return (sys.material||'pvc')===(candidate.material||'pvc') &&
   (sys.brand||'')===(candidate.brand||'') && +sys.depth_mm===+candidate.depth_mm &&
   (sys.kind==='facade')===(candidate.kind==='facade');
}
export const funke70 = s => +s?.depth_mm===70 && /funke|функе/i.test([s.brand,s.name,s.code].join(' '));
export function jointFits(sys,a){
 if(funke70(sys) && ['h','plate','strip','bay','pipe','corner','adapter','bridge'].includes(a?.conn_kind))return false;
 if(!sys)return false;
 if(+a.system_id && +a.system_id!==+sys.id)return false;
 if(a.fit_brand && a.fit_brand!==sys.brand)return false;
 if(+a.fit_depth && +a.fit_depth!==+sys.depth_mm)return false;
 if(sys.material==='alu')return !!(+a.system_id||a.fit_brand);
 if(/проплекс|proplex/i.test(sys.brand||'') && [58,70].includes(+sys.depth_mm)){
   // A generic placeholder has no verified groove or series.
   return !!(+a.system_id||a.fit_brand);
 }
 return true;
}
