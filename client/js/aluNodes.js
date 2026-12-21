export const sourceLabels={catalog:'По каталогу',shop:'Проверено цехом',analog:'Предварительно',review:'Проверить'};
export function attest(record,stamp,owner){
 if(record)return record.stamp===stamp&&Object.hasOwn(sourceLabels,record.state)?record.state:'review';
 return owner.data_status==='est'?'analog':'review';
}
export const groupNames={frame:'Рама и углы',leaf:'Створка и притвор',bar:'Импост и крепления',glass:'Остекление и уплотнение',bottom:'Порог и адаптер',joint:'Стык блоков',facade:'Стойка и ригель',fit:'Фурнитура и крепёж'};
export function groupOf(b,code){
 const s=b.sku||'',r=b.al_role||'',n=b.name||'';
 if(/порог|адаптер порога/i.test(n)||/^(AWD75\.045|PVCP\.WD75\.003)/.test(s))return 'bottom';
 if(/K05|разворот|переходный профиль/i.test(s+' '+n))return 'leaf';
 if(/^GF50\.5|^PVC\.|подклад|опора стек|уплотн|штапик|стеклопакет|резин|манжет/i.test(s+' '+n)||/bead|seal|glass/.test(r))return 'glass';
 if(/GF50-|AH-MQMK/.test(code))return 'facade';
 if(/AWD75\.04[34]|CS45\.14|импост|Т-стык|ригел/i.test(s+' '+n)||r==='mullion')return 'bar';
 if(r==='addon'||/стык блоков|соединитель рам|угол 90/i.test(n))return 'joint';
 if(/^75\.51-98|MCJM045/.test(s)||r.startsWith('sash')||/створк|штульп/i.test(n))return 'leaf';
 if(/угол|рам[аы]|закладн|сухарь/i.test(n)||r==='frame'||/^75\.|^CLS|^08\.02|^KDJM/.test(s))return 'frame';
 return 'fit';
}
export function groupRows(result){
 const a=result.alu_review,rows=new Map();
 for(const b of result.bom){
  if(!b.sku||b.src?.type==='labor')continue;
  const group=groupOf(b,a.code),key=[b.sku,b.unit,group,b.src?.id||'',b.price].join('|');
  if(!rows.has(key))rows.set(key,{...b,key,group,net:0,cost:0,rules:[]});
  const x=rows.get(key);x.net+=Number(b.net);x.cost+=Number(b.cost);
  x.rules=[...new Set([...x.rules,...(b.rules||[])])];
  x.al_est ||= b.al_est;x.provisional ||= b.provisional;
 }
 for(const b of a.reserve||[])rows.set('reserve'+b.sku,{...b,group:groupOf(b,a.code),key:'reserve'+b.sku,name:b.source,net:b.n,cost:b.amount,reserve:true,al_est:true,rules:[]});
 return [...rows.values()];
}
export function metrics(r){
 const profile=r.cuts.reduce((n,k)=>n+k.list.reduce((s,p)=>s+p.len,0),0)/1000;
 const util=Math.max(0,...(r.statics||[]).map(x=>x.limit>0?x.defl/x.limit:0));
 return {price:r.totals.price_total,qty:r.totals.quantity||1,weight:r.totals.weight_kg,profile,util,stock:r.alu_review.stock,estimated:r.alu_review.estimated,failed:r.alu_review.failed,stops:r.alu_review.stops.length,tested:r.alu_review.tested,reserve:r.alu_review.reserveCost||0};
}
export function rankOptions(base,items){
 const valid=items.filter(x=>!x.disabled&&x.metrics&&x.metrics.tested>=base.tested&&!x.metrics.stops&&!x.metrics.failed&&x.metrics.reserve<=base.reserve&&x.metrics.estimated<=base.estimated);
 const economy=valid.filter(x=>x.mode!=='grid'&&x.mode!=='series'&&x.metrics.price<base.price&&x.metrics.price>0).sort((a,b)=>a.metrics.price-b.metrics.price)[0];
 const stronger=base.tested?valid.filter(x=>x.metrics.tested&&x.metrics.util<base.util&&x.mode!=='cuts').sort((a,b)=>a.metrics.util-b.metrics.util||a.metrics.price-b.metrics.price)[0]:null;
 return [{title:'Эконом',item:economy,reason:'Нет более дешёвого варианта без изменения сетки'},{title:'Стандарт',item:{metrics:base},reason:'Текущее изделие'},{title:'Усиленный',item:stronger,reason:base.tested?'Нет проверенного улучшения прогиба':'Нет расчёта прогиба'}];
}