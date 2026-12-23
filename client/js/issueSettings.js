// Прямые переходы из быстрого расчёта и сохранённого снимка заказа.
export const needsReview = w => /Требуется сверка комплектации|Артикулы-ориентиры/i.test(w);
export const padReview = w => /подкладк|опор[аы].*4-2/i.test(w) && /4-2/.test(w);
// The warning only prints 12 names. Join the full list to the actual BOM sources.
export function reviewItems(w,result){
 const names=result?.unconfirmed?.articles || [];
 const refs=new Map(), bulk=needsReview(w);
 for(const b of result?.bom||[]){
   const src=b.src||{}, kit=src.type==='hw_kit'||src.to?.t==='hw_kits';
   if(!kit && src.type!=='article' && src.to?.t!=='articles')continue;
   const id=Number(src.type===(kit?'hw_kit':'article')?src.id:src.to?.id);
   if(!Number.isSafeInteger(id)||id<=0)continue;
   const sku=String(b.sku||'').trim(), name=String(b.name||'').trim();
   const match=bulk ? names.some(n=>n && (kit ? name===n||name.startsWith(n+', ') : (sku||name)===n))
     || (!names.length && (sku && w.includes(sku) || b.al_est || kit && w.includes(name.replace(/, (чёрный|серебро).*$/,''))))
     : sku && w.split(/[\s·,]+/).includes(sku);
   if(match)refs.set((kit?'k':'a')+id,{id,kit});
 }
 return refs;
}
export function reviewKey(b){
 const s=b.src||{};
 if(!['article','hw_kit'].includes(s.type)&&!['articles','hw_kits'].includes(s.to?.t))return '';
 return (s.type==='hw_kit'||s.to?.t==='hw_kits'?'k':'a')+(['hw_kit','article'].includes(s.type)?s.id:s.to?.id);
}

export function issueSettings(message,result,systemId,hardwareId,alu=result?.geometry?.material==='alu',allowed=()=>true){
 const w=String(message||''), links=[];
 const add=(label,path,params)=>links.push({label,href:path+'?'+new URLSearchParams(params)});
 const limits=result?.limit_settings?.[w];
 if(Array.isArray(limits)){
   for(const [source,id,limit] of limits){
     if(!(+id>0))continue;
     if(source==='limits' && allowed('rules'))add('Размеры по открыванию','/rules/limits',{ruleId:id,limit});
     if(source==='system' && (allowed('catalog')||allowed('rules')))add('Пределы системы','/bases',{sys:id,tab:'params',limit});
     if(source==='hardware' && allowed('catalog'))add('Масса · набор фурнитуры','/catalog/hardware',{setId:id,limit});
     if(source==='kit' && allowed('catalog'))add('Нагрузка · комплект AL','/catalog/hw_kits',{kit:id,limit});
   }
   return links;
 }
 if(/^Dora[: ·].*(?:пределы створок|Предварительный порог)/i.test(w) && +systemId>0){
   if(allowed('catalog')||allowed('rules'))add('Пределы системы','/bases',{sys:systemId,tab:'params',limit:'all'});
   return links;
 }
 if(/^Створка \d+ \(.*\): (ширина|высота)/i.test(w)){
   if(allowed('rules'))add('Размеры по открыванию','/rules/limits',{});
   if(+systemId>0 && (allowed('catalog')||allowed('rules')))add('Пределы системы','/bases',{sys:systemId,tab:'params',limit:'all'});
   return links;
 }
 if(!allowed('catalog'))return links;
 if(needsReview(w)||padReview(w)){
   const keys=[...reviewItems(w,result).keys()];
   if(keys.length){
     add(padReview(w)?'Сверить подкладку':'Открыть для сверки · '+keys.length,'/catalog/articles',{review:keys.join(','),...(padReview(w)?{pad:1}:{})});
     return links;
   }
   if(needsReview(w))return links;
 }
 if(alu && /фурнитур|комплект.*(?:кг|AL)|HOPO|VITRUV|петл|цапф|запор|ножниц|удлинител|привод/i.test(w) && !/верхнеподвесная|наружная фрамуга/i.test(w)){
  const id=result?.bom?.find(b=>b.src?.to?.t==='hw_kits' && ((b.sku && w.includes(b.sku)) || (b.name && w.includes(b.name))))?.src.to.id;
  return [{label:'Комплекты фурнитуры AL',href:'/catalog/hw_kits'+(+id>0?'?kit='+Number(id):'')}];
 }
 const n=w.match(/(?:Створка|Ручка|Фрамуга)\s+(\d+)/i)?.[1];
 const cells=(result?.geometry?.cells||[]).filter(c=>c.hw_kit);
 const kit=(n?cells.find(c=>+c.sash?.n===+n):cells.length===1?cells[0]:null)?.hw_kit;
 const hw=kit?.hardware_id || hardwareId;
 const offset=/^Ручка\s+\d+/i.test(w);
 const mentioned=a=>a.sku && a.sku.length>2 && w.includes(a.sku);
 const longest=list=>list.filter(mentioned).sort((a,b)=>b.sku.length-a.sku.length)[0];
 const items=kit?.items||[], bom=result?.bom||[];
 const sku=(offset && kit?.grip?.plan?.ext) || longest([...items,...bom])?.sku || w.match(/\b(?:VIL|VKK-\d+|VOK-\d+|XU\.\d+-\d+U)\b/)?.[0];
 const part=sku && items.find(i=>i.sku===sku);
 const src=sku && bom.find(i=>i.sku===sku)?.src;
 const article=src?.to?.t==='hw_articles'?src.to.id:src?.type==='hw_article'?src.id:null;
 if(!alu && (article || part || offset || /VHS|FUTURUSS|фурнитур|петл|цапф|ответн.*планк|запор|ножниц|удлинител|привод/i.test(w))){
  if(sku && (article || part || offset || /^V[A-Z]/.test(sku)))add('Карточка '+sku,'/catalog/hardware',{sku,...(article?{article}:{})});
  const node=part?.slot || (/удлинител/i.test(w)&&!offset?'ext':/ножниц/i.test(w)?'scissors':/ответн/i.test(w)?'striker':/углов/i.test(w)?'corner':/нижн.*петл/i.test(w)?'hinge_bottom':/петл/i.test(w)?'hinge_top':offset||/запор|привод/i.test(w)?'drive':'');
  if(+hw>0)add('Настройки фурнитуры','/hw-kits/'+Number(hw),node?{tab:'nodes',node}:{tab:'check'});
  if(links.length)return links;
 }
 if(/ламбри/i.test(w))add('Настройки ламбри','/catalog/glass',{group:'lambri'});
 else if(+systemId>0){
  const sys=+systemId;
  const rule=[
   [/армирован/i,'reinf','Армирование'],[/штапик|стеклопакет|заполнени/i,'glass','Штапики и заполнения'],
   [/добор|расширител|пилястр/i,'addons','Доборы'],[/открыван|размер.*створк|фрамуг/i,'openings','Открывания'],
   [/фурнитур/i,'hardware','Фурнитура'],[/профил|стойк|ригел|импост|статика|стык|соединител/i,'profiles','Профили'],
   [/систем|габарит|уплотнител/i,'params','Параметры системы']
  ].find(([re])=>re.test(w));
  if(sku && (src?.type==='article'||src?.to?.t==='articles'))add('Артикул '+sku,'/catalog/articles',{sys,sku});
  if(rule)add(rule[2],'/bases',{sys,tab:rule[1]});
 }
 return links;
}
