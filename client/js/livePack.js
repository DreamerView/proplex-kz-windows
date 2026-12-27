import { snapshot } from './liveSnapshot.js';
import { overallSize, suggestedCaption } from './liveMeasures.js';

// В публичное описание попадают только два поля каталога. Названия изделий
// с произвольным текстом менеджер указывает явно перед отправкой.
const clean = (s, limit=64) => Array.from(String(s??'').replace(/[^\p{L}\p{M}\p{N} .,№#_+×()\/·:–—&«»"’'-]/gu,' ').replace(/\s+/g,' ').trim()).slice(0,limit).join('');
export function publicFinish(r, trial) {
  const profile=clean(r?.system?.name || r?.description?.system?.split(',')[0]);
  const finish=clean(trial || r?.description?.color,96);
  return {...(profile && {profile}), ...(finish && {finish})};
}

export function collectViews(rows, number) {
  const entries=[];
  let missing=0, skipped=0;
  for (const [i,row] of rows.entries()) {
    const g=row.geometry || row.result?.geometry;
    if (g?.item || g?.shape || row.loose) { skipped++;continue; }
    if (!g?.cells?.length || row.pending) { missing++;continue; }
    entries.push({current:!!row.current, geometry:g, tree:row.tree,
      caption:row.caption || suggestedCaption(number,row.name,i), size:overallSize(g),
      details:publicFinish(row.result,row.trial)});
  }
  return {entries,missing,skipped};
}

export function packViews(entries,open,view,cover) {
  const start=entries.findIndex(e=>e.current);
  if(start<0)throw new Error('Выберите изделие');
  const items=entries.map(e=>{
    // Ракурс текущего изделия может быть сильно приближен. Остальные показываем целиком.
    const v=e.current?view:{...view,pose:[0,0,0]};
    const m=snapshot(e.geometry,e.tree,e.current?open:{},v);
    const caption=e.caption.trim().replace(/\s+/g,' ');
    return {...m,...e.details,...(caption && {caption})};
  });
  const model=items.length===1 ? items[0] : {format:2,start,items};
  if(cover)model.cover=cover;
  return model;
}

// Снимаем только WebGL-холст в том же кадре. Панели, реквизиты и цены вне него.
export function makeCover(canvas) {
  if(!canvas?.width || !canvas.height)return '';
  const out=document.createElement('canvas');
  out.width=960;out.height=540;
  const ctx=out.getContext('2d');
  if(!ctx)return '';
  function draw(scale) {
    const w=canvas.width*scale,h=canvas.height*scale;
    ctx.drawImage(canvas,(960-w)/2,(540-h)/2,w,h);
  }
  const x=960/canvas.width,y=540/canvas.height;
  ctx.fillStyle='#193e36';ctx.fillRect(0,0,960,540);
  ctx.save();ctx.globalAlpha=.58;ctx.filter='blur(18px)';draw(Math.max(x,y)*1.15);ctx.restore();
  draw(Math.min(x,y));
  for(const quality of [.84,.67,.5]){
    const url=out.toDataURL('image/jpeg',quality);
    if(url.startsWith('data:image/jpeg;base64,') && url.length<270000)return url.slice(23);
  }
  return '';
}
