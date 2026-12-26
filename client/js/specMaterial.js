// Only explicit catalog identities; no lookup by name or article.
const types={article:'articles',glass:'glass',hw_article:'hw_articles',hw_kit:'hw_kits'};
const fields={articles:['price','lam_price'],glass:['price_m2'],hw_articles:['price'],hw_kits:['price','price_black'],
  reinf_catalog:['price'],hw_items:['price'],hw_options:['price'],glass_bars:['price_m','cross_price'],glass_options:['price_m2','price_pcs'],mosq_meshes:['price_m2'],
  colors:['price_per_m'],acc_colors:['price_add'],coatings:['price'],install_services:['price']};
const rates=['price_turn','price_tilt_turn','price_tilt','price_handle','price_mid_lock','price_lock','price_cylinder','price_hinge','price_closer'];
const rateTable=f=>rates.includes(f)?'hardware_rate_'+f.slice(6):'';
for(const f of rates)fields[rateTable(f)]=[f];
function identity(table,rawId){const id=Number(rawId);return Object.hasOwn(fields,table)&&Number.isSafeInteger(id)&&id>0?{table,id}:null;}
export function materialRef(row){
  if(!row||row.differentMaterials)return null;
  if(row.t)return identity(row.t==='hardware'?rateTable(row.field):row.t,row.id); // exact unified price row
  const direct=identity(types[row.src?.type],row.src?.id);
  if(direct)return direct;
  // Calculated rates may refer to a different physical item; allow only exact
  // product/option records via their explicit price reference, not settings or labor.
  const t=row.src?.to;
  if(!row.differentTargets&&t?.t==='hardware')return identity(rateTable(t.f),t.id);
  if(row.differentTargets||!t||!Object.hasOwn(fields,t.t)||!fields[t.t].includes(t.f)||!['hw_items','hw_options','reinf_catalog','glass_bars','glass_options','mosq_meshes','acc_colors','coatings','install_services'].includes(t.t))return null;
  // A crosspiece is not the same product as the decorative bar itself.
  if(t.t==='glass_bars'&&t.f==='cross_price')return null;
  return identity(t.t,t.id);
}
export function materialKey(row){const r=materialRef(row);return r?r.table+':'+r.id:'';}
export function materialPriceField(row){
  const r=materialRef(row);
  if(!r||row.differentTargets||row.mixedPrice)return '';
  if(row.t)return fields[r.table].includes(row.field)?row.field:'';
  const t=row.src?.to;
  if(t)return (t.t===r.table||t.t==='hardware'&&rateTable(t.f)===r.table)&&Number(t.id)===r.id&&fields[r.table].includes(t.f)?t.f:'';
  return r.table==='articles'?'price':r.table==='glass'?'price_m2':'';
}
export function displayMaterialSku(row,aliases){return aliases?.[materialKey(row)]??row?.sku??'';}
export function catalogPhotoUrl(row,index){
  const r=materialRef(row),rev=r&&index?.[materialKey(row)];
  return r&&rev?'/api/material-cards/'+r.table+'/'+r.id+'/photo?v='+encodeURIComponent(rev):'';
}

