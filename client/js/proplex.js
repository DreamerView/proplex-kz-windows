import catalog from './proplexData.js';
export {catalog};
const index=new Map();
const norm=s=>String(s||'').toUpperCase().trim().replace(/[_\s]+/g,' ');
for(const item of catalog) for(const sku of item.sku) if(sku!=='—')index.set(norm(sku),item);
for(const [code,id] of Object.entries({'PR-643-32':'643','PR-634':'634','PR-219':'219','81803604':'604','81803203':'203','81812655':'655','81802201':'201','81804207':'207','81805200':'200','81813208':'208','81808614':'614 NW'})){
 index.set(code,index.get(id));
}
export function proplex(sku){
 const k=norm(sku);
 return index.get(k)||(/^818\d{5}-\d+$/.test(k)?index.get(k.split('-')[0]):null);
}
const cache=new Map();
export function drawing(item){
 if(item.img)return 'data:image/webp;base64,'+item.img;
 if(!cache.has(item)){
  const paths=item.polys.map(poly=>'<path fill-rule="evenodd" d="'+poly.map(r=>'M'+r.join(' ')+'Z').join('')+'"/>').join('');
  cache.set(item,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
   '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="-15 -15 '+(item.w+30)+' '+(item.h+30)+'" fill="#304867">'+paths+'</svg>'));
 }
 return cache.get(item);
}
// Local shape axes: X along installation depth, Y up. Keep all chamber loops.
export function extrudeSection(T,item,length,width=item.w,height=item.h){
 const ring=coords=>{
  const v=[];
  for(let i=0;i<coords.length;i+=2)v.push(new T.Vector2((coords[i]/item.w-.5)*width,(.5-coords[i+1]/item.h)*height));
  return v;
 };
 const shapes=item.polys.map(([outer,...holes])=>{
  const s=new T.Shape(ring(outer));
  s.holes=holes.map(h=>new T.Path(ring(h)));
  return s;
 });
 return new T.ExtrudeGeometry(shapes,{depth:length,bevelEnabled:false}).translate(0,0,-length/2);
}

// CSS 3D end faces use installation depth horizontally on the left/right ends
// and vertically on the top/bottom ends. Article 147 is drawn on its side.
export function extensionEnd(item,side){
 const vertical=side==='left'||side==='right',turned=item.sku[0]==='147';
 const paths=item.polys.map(poly=>'<path fill-rule="evenodd" d="'+poly.map(r=>{
  const points=[];
  for(let i=0;i<r.length;i+=2){
   const a=r[i]/item.w,b=r[i+1]/item.h;
   const depth=turned?b:a,face=turned?1-a:b;
   points.push(...(vertical?[side==='left'?face:1-face,depth]:[depth,side==='top'?face:1-face]));
  }
  return 'M'+points.map(n=>Math.round(n*1100)).join(' ')+'Z';
 }).join('')+'"/>').join('');
 return 'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 1100" preserveAspectRatio="none" fill="#d6e3ee">'+paths+'</svg>')+'") center/100% 100% no-repeat #354758';
}

// The legacy database has system-level SKUs as well as catalogue codes.
// A representative drawing must never replace the SKU used for ordering.
export function sectionOf(sku,name=''){
 const k=norm(sku).replace(/\s*\.\s*/g,'.').replace(/^(PRNO|PRN|PR|L|C)[ -]*(?=\d\.)/,'$1 ');
 const exact=proplex(k);
 if(exact)return {part:exact};
 const alias={'PR 1.070.4':4,'PR 1.070':6,'PR 2.070.4':7,'PR 2.070.5':7,'PR 2.070':7,'ПЛ-60':53};
 let id=alias[k];
 if(/^ШТ-(58|70)/.test(k))id=k==='ШТ-70'?58:56;
 if(/^(PR|L|C) 2\.(077|377)\b/.test(k))id=k.includes('377')?2:1;
 if(/^(PR|L|C) [123]\./.test(k)&&/створк/i.test(name)&&id==null)id=/70|comfort|premium|hit/i.test(name)?7:1;
 if(id!=null)return {part:catalog[id],example:true};
}
export function productSections(rows){
 const out=new Map();
 for(const row of rows||[]){
  const match=sectionOf(row.sku,row.name);
  if(!match)continue;
  const i=catalog.indexOf(match.part);
  if(!out.has(i))out.set(i,{...match,...row});
 }
 return out;
}
