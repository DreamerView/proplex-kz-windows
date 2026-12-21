// Прямые переходы из быстрого расчёта и сохранённого снимка заказа.
export function issueSettings(message,result,systemId,hardwareId,alu=result?.geometry?.material==='alu'){
 const w=String(message||''), links=[];
 const add=(label,path,params)=>links.push({label,href:path+'?'+new URLSearchParams(params)});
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
