// Только однозначная идентичность позиции, никогда не поиск по артикулу/названию.
const types={article:'articles',glass:'glass',hw_article:'hw_articles',hw_kit:'hw_kits'};
const fields={articles:['price','lam_price'],glass:['price_m2'],hw_articles:['price'],hw_kits:['price','price_black']};
export function materialRef(row){
  if(!row||row.differentMaterials)return null;
  const table=types[row.src?.type],id=Number(row.src?.id);
  return table&&Number.isSafeInteger(id)&&id>0?{table,id}:null;
}
export function materialKey(row){const r=materialRef(row);return r?r.table+':'+r.id:'';}
export function materialPriceField(row){
  const r=materialRef(row);
  if(!r||row.differentTargets||row.mixedPrice)return '';
  const t=row.src?.to;
  if(t)return t.t===r.table&&Number(t.id)===r.id&&fields[r.table].includes(t.f)?t.f:'';
  // Старые ответы: достоверная базовая ставка только у товара/стекла.
  return r.table==='articles'?'price':r.table==='glass'?'price_m2':'';
}
export function catalogPhotoUrl(row,index){
  const r=materialRef(row),rev=r&&index?.[materialKey(row)];
  return r&&rev?'/api/material-cards/'+r.table+'/'+r.id+'/photo?v='+encodeURIComponent(rev):'';
}
