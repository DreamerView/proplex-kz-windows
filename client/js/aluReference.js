// Comparison only. Dimensions and ratings stay with the originating system.
const base='https://alutech-group.com/';
export function referenceFor(code=''){
 if(code==='AH-KDTL140')return {
  name:'ALT SL160 · схема движения',url:base+'global/ru/fabricator/sliding-systems/alt-sl160-lift-and-slide-doors/',
  detail:'Для KD-TL140 проверьте верхнюю и нижнюю направляющие, рельс 06, зацеп 07, ограничители и ролики по массе. Уточните тип механизма. См. AL HAUSE, стр. 69–73.'};
 if(code==='GF50-STD'||code.startsWith('AH-MQMK50'))return {
  name:'ALT F50 · стойка и ригель',url:base+'images/support/profiles/ALTF50_WEB_01.pdf#page=3',
  detail:'Проверьте тип примыкания ригеля, опоры стекла, крепление к основанию и отвод воды. Видимая ширина 50 мм не определяет вычет на торце.'};
 if(/CS45|GOLD-45|ZJYF45|ASP45/.test(code))return {
  name:'ALT C48 · холодное остекление',url:base+'upload/iblock/d4b/tehnicheskiy-alutech-alt-c48.pdf#page=28',
  detail:'Разделите угловые закладные рамы и створки, крепления торцов импоста и выравнивающие уголки. Для каждой детали сверьте полость и способ фиксации.'};
 if(code.endsWith('-D')||/^DORO-AWD65-[TZ]$/.test(code))return {
  name:'ALT W62 · сечение двери',url:base+'images/pdf/profiles/w62/W62_all_web.pdf#page=73',
  detail:'Сверьте открывание, углы рамы и створки, примыкание к порогу, нижнее уплотнение и торцевые детали. Вычеты зависят от сечения.'};
 return {name:'ALT W62 · крепление импоста',url:base+'images/pdf/profiles/w62/MN_W62_KT.pdf#page=159',
  detail:'На каждом торце проверьте камеры профиля, закладные и элементы фиксации. Считайте торцы отдельных деталей, включая частичные деления.'};
}

export async function showCorners(event,code){
 const box=event.currentTarget;
 if(!box.open||box.querySelector('img')?.hasAttribute('src'))return;
 try{
  const image=(await import('./awdCornerViews.js')).default[code];
  if(box.isConnected&&image)box.querySelector('img').src=image;
 }catch{box.querySelector('img').alt='Откройте каталог AWD 65, стр. 17 и 35–36.'}
}
