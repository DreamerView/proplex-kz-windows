import {outlines,hauseOutlines} from './kitContours.js';
import {catalog,proplex} from './proplex.js';

// XY follows the printed sheet. Every contour (including holes) shares one transform.
const sections=new Map(),aliases=new Map();
function register(s,raw,insulation=[],unit=1){
 const points=r=>Array.from({length:r.length/2},(_,i)=>[r[i*2]/unit,r[i*2+1]/unit]);
 const all=[...raw,...insulation].map(points),flat=all.flat();
 const ranges=[0,1].map(i=>{const v=flat.map(p=>p[i]);return [Math.min(...v),Math.max(...v)]});
 for(const p of flat)for(const [i,[lo,hi]] of ranges.entries())p[i]=(p[i]-lo)*(i?s.H:s.W)/(hi-lo);
 if(s.sku==='207')for(const p of flat)if(p[0]<3&&p[1]>22)p[1]=23;
 sections.set(s.sku,{...s,rings:all.slice(0,raw.length),thermal:all.slice(raw.length),number:sections.size+1});
}
for(const [sku,a] of Object.entries(outlines).sort(([a],[b])=>a.localeCompare(b))){
 const {name,page,W,H}=a;
 register({sku,name,page,W,H,series:'D’oro '+sku.split('.')[0],key:'metal'},a.rings,a.thermal,100);
}
for(const item of catalog){
 if(item.page!==4||!item.polys?.[0]||!item.dim)continue;
 const [W,H]=item.dim.replaceAll(',','.').match(/[0-9]+(?:\.[0-9]+)?/g)?.map(Number)||[];
 if(!W||!H&&item.dim[0]!=='Ø')continue;
 const key=item.name==='Армирование'?'steel':'plastic',sku=item.sku.includes('PR 1.063')?'PR 1.063':item.sku[0];
 aliases.set(item,sku);
 register({sku,name:item.name,page:item.page,W,H:sku==='207'?25:H||W,key,series:'PROPLEX'},item.polys[0]);
}
for(const [sku,a] of Object.entries(hauseOutlines)){
 const {name,page,W,H,body,estimated}=a;
 const series='AL HAUSE '+(sku.startsWith('MQ')?'MQ-MK50':sku.slice(0,6));
 register({sku,name,page,W,H,series,body,estimated,key:'metal',draft:true},a.rings,a.thermal,100);
}
export function mqSpec(sku,key){
 const a=sectionFor(sku);
 if(!a||!a.draft||a.name!==(key==='post'?'Стойка':'Ригель'))return null;
 return {key,sku,width:50,depth:a.body?a.W:a.H,nose:11.8,body:a.body};
}
export const sectionList=Array.from(sections.values());
export function sectionFor(sku){
 if(!sku)return null;
 return sections.get(sku)||sections.get(aliases.get(proplex(sku)))||null;
}
export const remap=(loops,fn)=>loops.map(r=>r.map(([u,v])=>fn(u,v)));
export function sectionModel(item,t){
 const {W,H,sku,rings,thermal,key}=item,L=Math.max(W,H)*1.24;
 const block=(key,r)=>({key,x:-L,y:0,z:0,w:L,d:W,h:H,rings:remap(r,(u,v)=>[u,H-v])});
 const boxes=[block(key,rings)];
 if(thermal.length)boxes.push(block('thermal',thermal));
 return {boxes,yaw:-40-50*t,pitch:26*(1-t),model:sku,section:item,zoom:.99-.12*t};
}
export function facadeMember(spec,x,y,z,len,scale=1){
 const item=sectionFor(spec.sku),v=spec.key==='post';
 if(!item)return null;
 const rings=remap(item.rings,(u,b)=>item.draft?(v?[b*scale,(item.W-u)*scale]:[b*scale,u*scale]):v?[u*scale,(item.H-b)*scale]:[(item.W-u)*scale,(item.H-b)*scale]);
 return {key:spec.key,x,y,z,w:v?50*scale:len,d:spec.depth*scale,h:v?len:50*scale,vertical:v,rings,sku:item.sku};
}
