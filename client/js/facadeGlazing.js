// GF50: таблица остекления 5.1-1 (PDF 107). Эти же группы использует Engine::gf50Glass.
// Сведения о фактической поставке берём только из спецификации и раскроя.
export const caps={'GF50.6201.XX':12,'GF50.6202.XX':15,'GF50.6203.XX':17,'GF50.6204.XX':19,'GF50.6205.XX':23,'GF50.6206.XX':25};
export const presses={'GF50.6101.00':10.6,'GF50.6102.00':12};
export const mmList=Array.from({length:30},(_,i)=>4+i*2);
export function glassRow(mm){
  if(!mmList.includes(mm))return null;
  const i=(mm-4)/2,g=Math.floor(i/3);
  const bridges=[[],[],[1],[2],[3],[4],[5],[6],[2,4],[3,4]][g].map(n=>'118110'+n);
  const seat=g?'GF50.500'+g+'.00':null;
  return {mm,g,seat,bridges,post:'19-'+(1870-i%3),rail:'19-'+(1867-i%3),outside:'19-1864',
    sealH:12-2*(i%3),padWidth:[10,14,20,26,32,38,44,50,56,62][g],
    bolt:20+6*g,washer:'GF50-WASHER-10.2x5.8x2',
    alternatives:[g>=5?'GF50.510'+(g-3)+'.00':'',g>=4?'GF50.511'+(g-3)+'.00':''].filter(Boolean)};
}

export function glassFields(geo){
  return (geo?.cells||[]).flatMap((cell,i)=>{
    if(cell.void||cell.type==='void')return [];
    const parts=cell.parts?.length?cell.parts:[cell];
    return parts.flatMap(({glass:a,kg},j)=>a?[{id:i+'.'+j,index:i+1,part:j+1,cell,mm:Number(a.thickness),
      w:Number(a.w),h:Number(a.h),kg:Number(kg)||0,formula:a.formula||'',kind:a.kind,name:a.name||'Заполнение'}]:[]);
  });
}

// Выбор отрезка для разреза. Центр проекции поля должен попадать на реальную планку.
export function adjacentBars(bars,cell,dir){
  if(!cell)return [];
  const v=dir==='v',a=v?'x':'y',b=v?'y':'x',size=v?'w':'h',span=v?'h':'w';
  const r=cell.light||cell,mid=r[b]+r[span]/2;
  return (bars||[]).filter(bar=>bar.dir===dir&&mid>=bar[b]&&mid<=bar[b]+bar[span]&&
    (Math.abs(bar[a]+bar[size]-r[a])<1.1||Math.abs(bar[a]-r[a]-r[size])<1.1))
    .sort((l,r)=>v?l.x-r.x:r.y-l.y);
}

export function screwCount(bar){
  return bar?.cover_len>0?1+Math.ceil(Math.max(0,bar.cover_len-40)/(bar.dir==='v'?250:300)):null;
}

export function loadPlan(field){
  const row=glassRow(field?.mm);if(!row)return null;
  const {w,h,kg}=field,heavy=kg>500,pads=[];
  const notes=[];
  if(!kg||kg<0)notes.push('Нет массы. Проверьте вес заполнения и допустимую нагрузку на опоры.');
  if(heavy)notes.push(kg>1000?'Масса свыше 1 000 кг. Требуется отдельное проектное решение.':'Свыше 500 кг. Стандартные опоры исключены, нужны специальный расчёт и испытания.');
  if(!heavy&&w>=1000&&w<=2000){
    pads.push({sku:'GF50-PAD-'+row.padWidth+'x3-L100',qty:row.g?2:4,h:3});
    if(row.g<6)pads.push({sku:'GF50-PAD-'+row.padWidth+'x1-L100',qty:2,h:1});
  }else if(!heavy)notes.push('Ширина вне диапазона 1 000–2 000 мм. Подкладки подберите вручную по листу 5-2.');
  if(!row.seat&&!heavy)notes.push('Для этой толщины отдельная алюминиевая опора в расчёте не предусмотрена.');
  return {row,seat:heavy?null:row.seat,pads,notes,vertical:2*h/1000,horizontal:2*w/1000,heavy};
}

export function glazingAudit(geo,bom,cuts){
  const fields=glassFields(geo),bars=geo?.facade_bars||[],items=new Map(),notes=[];
  function add(sku,n,unit='м'){
    if(!sku||!(n>0))return;
    const entry=items.get(sku)||{sku,unit,qty:0};
    entry.qty+=n;items.set(sku,entry);
  }
  for(const f of fields){
    const p=loadPlan(f);
    if(!p||!(f.w>0&&f.h>0)){notes.push('Поле '+f.index+' — проверьте размеры и толщину.');continue}
    add(p.row.post,p.vertical);add(p.row.rail,p.horizontal);
    if(p.seat)add(p.seat,2,'отр.');
    for(const pad of p.pads)add(pad.sku,pad.qty,'шт.');
    if(p.notes.length)notes.push('Поле '+f.index+' — '+p.notes.join(' '));
  }
  const row=glassRow(fields[0]?.mm);
  const mixed=new Set(fields.map(f=>f.mm)).size>1;
  const opening=geo?.cells?.some(c=>c.void||c.type==='void');
  if(mixed||opening)notes.push('Разные толщины или проём. Сверьте термомосты и крепёж по участкам. Общий подбор отключён.');
  const valid=bars.length>0&&bars.every(b=>['h','v'].includes(b.dir)&&b.cover_len>0&&b.cap_sku&&b.press_sku);
  if(!valid)notes.push('Нужны результаты расчёта длин прижимов и крышек.');
  const auto=valid&&!!row&&!mixed&&!opening;
  if(valid)for(const b of bars){
    const m=b.cover_len/1000;
    add(b.press_sku,m);add(b.cap_sku,m);
    if(fields.length)add('19-1864',2*m);
    if(!auto)continue;
    const n=screwCount(b);
    row.bridges.forEach(k=>add(k,m));add(row.washer,n,'шт.');add('ISO4762-5.5x'+row.bolt,n,'шт.');
  }
  // Опоры считаются в отрезках, остальное — по net, без отходов и закупочного запаса.
  const rows=[...items.values()].map(item=>{
    const piece=item.unit==='отр.',list=piece?cuts:bom,match=list?.filter(x=>x.sku===item.sku);
    const net=match?.length?match.reduce((n,x)=>n+Number(piece?x.pieces:x.net),0):null;
    const present=Number.isFinite(net);
    return {...item,actual:present?net:null,ok:present&&Math.abs(net-item.qty)<(item.unit==='м'?0.0011:0.0001)};
  });
  return {rows,notes:[...new Set(notes)],auto,fields};
}
