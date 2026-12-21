import {vhsPhoto} from './hwkit/vhs.js';
import {sectionOf,drawing} from './proplex.js';
import {partIcon,agbLook} from './hwkit/parts.js';
// ПРОПЛЕКС BASIS, ссылки по артикулам из каталога производителя.
// Печать и экспорт используют только локальные ресурсы.
const basis=new Map(Object.entries({
 'L 1.063':'c93/1_063','L 2.077':'7d8/2_077','L 3.082':'ef8/3_082','PR 3.065':'404/3_065',
 'PR 5.021':'c1b/5_021','PR 5.022':'59e/5_022','PR 5.035':'1cc/5_035','PR 5.044':'6fd/5_044',
 'PR 5.056':'091/5_056','PR 5.058':'9ba/5_058','PR 782':'894/782','PR 788_N':'a39/788_n',
 'PR 5.030.2':'b68/5_030_2','PR 5.343':'0f2/5_343'
}));
export function basisImage(sku){
 const file=basis.get(String(sku||'').trim().toUpperCase());
 return file?'https://www.proplex.ru/upload/medialibrary/'+file+'.jpg':'';
}
const examples=[
 [/накладк.*петл|декоративн.*петл/i,'cover'],[/зацеп.*откид|ответн.*откид/i,'striker:tilt'],
 [/ответн.*планк|зацеп|планка ответн/i,'striker'],[/микролифт/i,'microlift'],
 [/ножниц/i,'scissors'],[/углов.*передач/i,'corner'],[/основн.*запор|привод|запор основн/i,'drive'],
 [/средн.*запор|промежуточн.*запор/i,'mid_lock'],[/средн.*прижим/i,'mid_press'],
 [/верхн.*петл|петл.*верхн/i,'hinge_top'],[/нижн.*петл|петл.*нижн/i,'hinge_bottom'],
 [/^ручка/i,'handle'],[/^удлинитель.*(запор|фурнитур)/i,'ext']
];
const drawings=new Map();
function example(key,name,slot){
 const agb=agbLook(key);
 const group=agb?'agb:'+agb:examples.find(([rx])=>rx.test(name))?.[1]||slot;
 if(!group)return null;
 if(drawings.has(group))return drawings.get(group);
 const art=partIcon(group);
 if(!art||art.includes('<image'))return null;
 const img=svgImage(art,'Пример детали этого типа · сверяйте артикул');
 drawings.set(group,img);
 return img;
}
import {sections} from './catalogSections.js';
const shapes = new Set(["ASP-4501", "ASP-4502", "ASP-4502JQ", "ASP-4503", "ASP-4503JM", "ASP-4504", "ASP-4505", "ASP-4506", "ASP-4507", "ASP-4508", "ASP-4511", "ASP-4512", "ASP-4513", "ASP-4513JM", "ASP-4521", "ASP-4523", "ASP-4531", "ASP-4532", "ASP-4533", "KD-115X01", "KD-115X02", "KD-115X09", "KD-115X10", "KD-115X19", "KD-115X20", "KD-75X03", "KD-TL14001", "KD-TL14002", "KD-TL14003", "KD-TL14004", "KD-TL14005", "KD-TL14006", "KD-TL14007", "KD-TL14008", "KD-TL14009", "KD-TL14010", "KDJM141", "KDJM143", "KDJM285", "KDJM322", "KDJM387", "MCJM045", "MQ-MK50-KG", "MQ-MK50-YB-1", "MQ-MK50100", "MQ-MK50100-1.7", "MQ-MK50100-YM", "MQ-MK50100CX", "MQ-MK50120", "MQ-MK50120-YM", "MQ-MK50120CX", "MQ-MK5050", "MQ-MK5050-24", "MQ-MK5050-30", "MQ-MK5050CJ", "MQ-MK5080", "MQ-MK5080-1.7", "MQ-MK5080CX", "NS002", "SC046A", "SC102", "SC203", "SC204", "TY137", "TY165", "TY165A", "XJ-65K01", "XJ-65K01-1.4", "XJ-65K02", "XJ-65K02-1.4", "XJ-65K02-LJ1", "XJ-65K02-LJ2", "XJ-65K03", "XJ-65K03-1.4", "XJ-65K04", "XJ-65K04-1.4", "XJ-65K05-1.4", "XJ-65K07", "XJ-65K08-1.4", "XJ-65K09", "XJ-65K10", "XJ-65K17", "XJ-65K20", "XJ-65K22", "XJ-65K22-1.4", "XJ-65K23", "XJ-65K24", "XJ-65K24-1.4", "XJ-65K27", "XJ-65K37", "XJ-75K01", "XJ-75K01-1.4", "XJ-75K02", "XJ-75K02-1.4", "XJ-75K03", "XJ-75K03-1.4", "XJ-75K04", "XJ-75K05-1.4", "XJ-75K07", "XJ-75K08-1.4", "XJ-75K09", "XJ-75K22-1.4", "XJ-75K23", "XJ-75K24", "XJ-85K01", "XJ-85K02", "XJ-85K05", "XJ-85K07", "XJ-85K27", "XJ-95K01", "XJ-95K02", "XJ-95K05", "XJ-95K08-1.4", "XJ-95K09", "XJ-95K24", "XJ-95K33", "XJ-95K83", "XJ-95K93", "XJ-PQ75K01", "XJ-PQ75K02", "XJ-PQ75K11", "YC-82C06", "ZJYF-4501", "ZJYF-4502", "ZJYF-4502LJ", "ZJYF-4503", "ZJYF-4504", "ZJYF-4505", "ZJYF-4506", "ZJYF-4507", "ZJYF-4509", "ZJYF-45X01", "ZJYF-45X02", "ZJYF-45X03", "ZJYF-45X04"]);
const hardware=new Map(Object.entries({
  A507900000:'pin_agb', A507110000:'support_agb', A508120700:'hinge_frame_bottom_agb',
  A509220700:'hinge_sash_bottom_agb', A501900000:'dss_agb', G018091000:'screw_agb',
  A52300BF03:'dss_keeper_agb', A501940100:'joint_plate_agb', A51400BF24:'micro_agb'
}));
export function materialPhoto(sku,full=false,name='',slot=''){
  const key=String(sku||'').trim().toUpperCase();
  if(['XJ-65K05','XJ-75K05'].includes(key))return svgImage(`<svg viewBox="0 0 58 86">
    <g stroke="#324d61" stroke-width=".45" fill="#a6bed0" fill-rule="evenodd" stroke-linejoin="round">
      <path fill="#465368" d="M10 22h2v42h-2zM24 22h2v42h-2z"/>
      <path d="M6 6h45.6v4h-3V8H29v15h-3v2h-4v-2h-8v2h-4v-2H8V8H6z M11 9h14.4v12H11z"/>
      <path d="M6 80.8v-2h2V63h2v-2h4v2h8v-2h4v2h2.6v11h4v2h-6v-1H10v3.8h18.6v2z M11 65h14.4v8H11z"/>
    </g></svg>`,key+' · схема сечения, без масштаба');
  const support=key.match(/^GF50-PAD-(26|32)X(1|3)-L100$/);
  if(support){
    const h=+support[2]*4;
    return svgImage(`<svg viewBox="0 0 200 110"><g stroke="#384f64" stroke-width="2"><path d="M14 54L144 14L186 36L56 76Z" fill="#e0ebf2"/><path d="M14 54L56 76v${h}L14 ${54+h}Z" fill="#96b5cc"/><path d="M56 76L186 36v${h}L56 ${76+h}Z" fill="#7197ad"/></g><text x="100" y="106" text-anchor="middle" font-size="15">100 × ${support[1]} × ${support[2]} мм</text></svg>`,'Схема подкладки GF50');
  }
  const fn=key.match(/^FN-(58|70)-(R|S|I|SH[0-9]+)$/);
  if(fn){
    const bead=fn[2].startsWith('SH'),imp=fn[2]==='I',sash=fn[2]==='S',seal=/протянут/i.test(name);
    const outer=bead?'M33 84V47Q33 30 53 30H87V84Z':imp?'M16 20H43V36H103V80H43V96H16Z':sash?'M16 20H42V39H119V96H92V80H16Z':'M16 20H43V39H119V84H16Z';
    const rubber='<path d="M16 0h9l-2 4 5 2 5-4 8 1-10 9-10-1-5-5Z" fill="#1c2631"/>';
    return svgImage(`<svg width="140" height="116" viewBox="0 0 140 116">
      <path d="${outer}" stroke="#435b74" stroke-width="2.6" fill="#edf3f8"/>
      ${seal?'<g transform="'+(bead?'translate(87 14) rotate(90)': 'translate(43 2) rotate(90)')+'">'+rubber+'</g>':''}
      ${seal&&imp?'<g transform="translate(43 114) scale(1 -1) rotate(90)">'+rubber+'</g>':''}
      ${seal&&sash?'<g transform="translate(92 114) rotate(-90)">'+rubber+'</g>':''}
      </svg>`,'Схема Funke '+fn[1]+(seal?' · чёрным показан заводской уплотнитель':' · без заводской резины')+' · не для изготовления');
  }
  const mesh=meshPicture(key);
  if(mesh)return mesh;
  const vhs=vhsPhoto(key);
  if(vhs)return vhs;
  if(/^VGMD-/.test(key))return example(key,name,'mid_press');
  const hit=sectionOf(key,name),px=hit?.part;
  if(px)return {kind:hit.example?"Пример сечения · точный артикул в буклете не найден":(px.img?'Иллюстрация':'Схема')+' ПРОПЛЕКС · 2025 · лист '+px.page,src:drawing(px),model:!!px.polys};
  const parent=key.replace(/-L[\d.]+$/,'');
  if(!sections.has(key) && sections.has(parent)){
    const [source,data]=sections.get(parent);
    return {kind:'Сечение заготовки '+parent+' · '+source,src:'data:image/webp;base64,'+data};
  }
  if(sections.has(key)){
    const [source,data]=sections.get(key);
    return {kind:'Техкаталог '+source,src:'data:image/webp;base64,'+data};
  }
  if(shapes.has(key))return {kind:'Сечение из каталога',src:new URL('../img/profile/'+(full?'alu':'alu-b')+'/'+encodeURIComponent(key)+'.png',import.meta.url).href};
  if(hardware.has(key))return {kind:'Изображение детали AGB',src:new URL('../img/hw/'+hardware.get(key)+'.webp',import.meta.url).href};
  return glazingAccessory(name) || fastener(key,name) || diagram(key,name) || example(key,name,slot) || partSketch(key,name) || {kind:'',src:''};
}
import {reinfSvg} from './section.js';

// Схема расположения детали не подменяет каталожный чертёж.
function svgImage(svg,kind){
  const src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '));
  return {src,kind};
}
const steel=new Map([
  ['81803604',['box','38×20']],['81803203',['box','30×20']],['81812655',['box','40×40']],
  ['81802201',['box','32×31']],['81804207',['U','23×31,5×25']],['81805200',['U','14×32,5×30,5']],
  ['81813208',['C','20×13×80×13×20']],['81808614',['box','50×40']]
]);
// Illustrative part views, independent of supplier and nominal size.
function glazingAccessory(name){
  const pad=/подкладк.*(?:стеклопакет|под сп\b)|рихтовочн.*пластин/iu.test(name);
  if(!pad&&!/(?:заглушк|колпач).*(?:дренаж|водоотвод|водослив)/iu.test(name))return null;
  const body=pad?`
    <path fill="#186695" d="M10 77L138 34 184 51V63L56 108 10 90Z"/>
    <path fill="#368fc0" d="M10 77L56 94V108L10 90Z"/>
    <g transform="matrix(1 -.34 .84 .32 10 77)">
      <rect width="128" height="55" fill="#83ccef"/>
      ${Array.from({length:10},(_,i)=>[4,29].map(y=>`<path transform="translate(${5+i*12} ${y})" fill="#235f8d" stroke-width=".9" d="M0 0H9V21H0Z M0 0L9 21M0 21L9 0" stroke="#a6e2fa"/>`).join('')).join('')}
    </g>`:`
    <g fill="#a5b5c4"><path d="M50 63V36l16-4 6 6-10 4v18zM121 50V26l16-4 6 6-10 4v18z"/></g>
    <path fill="#748a9c" d="M15 76Q12 55 37 51L144 34Q172 31 184 67L44 95Q21 99 15 76Z"/>
    <path fill="url(#shell)" d="M14 78Q9 53 34 48L145 30Q176 27 186 65L49 91Q40 71 14 78Z"/>
    <path fill="#354c63" d="M51 91L182 66 174 74 48 99Z"/>
    <path fill="#e4edf4" d="M14 78Q39 66 49 91L48 99Q23 104 14 78Z"/>
    <path fill="none" stroke="white" stroke-width="3" d="M40 55L145 38Q165 36 174 57"/>`;
  return svgImage(`<svg viewBox="0 0 200 130"><defs><linearGradient id="shell" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#afc1d2"/></linearGradient></defs><g stroke="#526b80" stroke-width="1.5" stroke-linejoin="round">${body}</g></svg>`,pad?'Схема рихтовочной подкладки':'Схема дренажной заглушки');
}
function diagram(key,name){
  const code=key.replace(/-(12|15|20)$/,'');
  if(steel.has(code)){
    const [shape,dims]=steel.get(code);
    const thickness_mm=Number(name?.match(/(\d+[.,]\d+)\s*мм/i)?.[1].replace(',','.')) || Number(key.split('-')[1])/10 || 1.5;
    return svgImage(reinfSvg({shape,dims,thickness_mm},120),'Схема армирования · '+dims+' мм');
  }
  const size={'PR 5.035':[58,35],'545':[58,45],'546':[58,60],'147':[58,120],'PR 5.035.70':[70,35],'362':[70,60]}[key];
  if(Array.isArray(size)){
    const [w,h]=size;
    return svgImage('<svg viewBox="-5 -8 '+(w+10)+' '+(h+24)+'"><g fill="none" stroke="#294359" stroke-width="1.3"><rect width="'+w+'" height="'+h+'"/><path d="M5 0v-4h5v4 M'+(w-10)+' 0v-4h5v4 M5 '+h+'v-4h5v4 M'+(w-10)+' '+h+'v-4h5v4"/></g><text x="50%" y="'+(h+10)+'" font-size="8" text-anchor="middle">'+w+'×'+h+'</text></svg>','Условная схема габаритов добора, мм');
  }
  const family=/^(?:(?:PR|L)\s*\d\.|FN-(?:58|70)-|S-5(?:70|52)\.|ШТ-)/.test(key);
  if(!family)return null;
  const role=['рама','створка','импост','штапик'].findIndex(word=>String(name||'').trim().toLowerCase().startsWith(word));
  if(role<0)return null;
  const line=i=>i===role?'#0065b3':'#9eafbd';
  return svgImage(`<svg width="140" height="120" viewBox="0 0 140 120">
    <rect x="7" y="7" width="126" height="106" rx="1" fill="#e9f4f9" stroke="${line(0)}" stroke-width="11"/>
    <path d="M70 12V108" stroke="${line(2)}" stroke-width="10"/>
    <rect x="20" y="20" width="38" height="80" stroke="${line(1)}" fill="none" stroke-width="9"/>
    <rect x="28" y="28" width="22" height="64" fill="none" stroke="${line(3)}" stroke-width="5"/>
    <path d="M54 55v13" stroke="#435060" stroke-width="3"/>
    </svg>`,'Схема расположения · синим выделена деталь. Точного сечения в каталоге нет.');
}

function fastener(key,name){
 const s=key+' '+name;
 if(/ПЛ-М|металл пилястр/i.test(s)){
  const m=s.match(/(\d+)\s*[xх×]\s*(\d+)/i);
  return svgImage('<svg viewBox="0 0 100 110"><path fill="#425c74" fill-rule="evenodd" d="M12 7H88V95H12Z M19 14V88H81V14Z"/><text x="50" y="108" text-anchor="middle" font-size="12">'+(m?m[1]+'×'+m[2]:'')+'</text></svg>','Схема трубы пилястры');
 }
 if(key==='ПЛ-90')return svgImage('<svg viewBox="0 0 100 100"><path d="M10 90V10H90V26H26V90Z" fill="none" stroke="#334c69" stroke-width="5"/></svg>','Условная схема угловой пилястры');
 if(!/саморез|^СМ-|^AH-SCR/i.test(s))return null;
 const m=s.match(/(\d+(?:[.,]\d+)?)\s*[xх×*]\s*(\d+(?:[.,]\d+)?)/i);
 const drill=!/без (?:сверл|бур)/i.test(s)&&/(?:сверл|буром|бур\b)/i.test(s);
 const end=Math.min(140,72+Number(m?.[2]?.replace(',','.')||20)*1.7);
 let thread='';
 for(let i=30;i<end-4;i+=6)thread+='M'+i+' 21l5 20';
 const tip=drill?'M'+end+' 25h12l6 6-6 6h-12l7-6Z':'M'+end+' 25l15 6-15 6Z';
 return svgImage('<svg viewBox="0 0 165 70"><g fill="#8295a7" stroke="#263f58" stroke-width="2"><rect x="24" y="25" width="'+(end-24)+'" height="12"/><path d="M7 14H15L29 25V37L15 48H7Z M7 28H16V34H7"/><path d="'+thread+'"/><path d="'+tip+'"/></g><text x="80" y="62" text-anchor="middle" font-size="16">'+(m?m[1]+'×'+m[2]:'')+'</text></svg>','Схема самореза · '+(drill?'со сверлом':/без (?:сверл|бур)/i.test(s)?'без сверла':'тип наконечника не указан'));
}

// Product references for on-screen preview. Export and offline use local diagrams.
const meshSources={
 'МП-25':'https://cdn.vseinstrumenti.ru/images/goods/krepezh/metizy/9937664/1000x1000/136384700.jpg',
 'МК-Z':'https://cdn.vseinstrumenti.ru/images/goods/krepezh/metizy/22238331/1000x1000/212208855.jpg',
 'МУ-25':'https://www.zaluzieservis.sk/fotky47883/fotos/_vyrp12_396Vnitrni-roh-pro-profil-ISSO-OV-25x10_2.jpeg'
};
function meshPicture(key){
  if(!Object.hasOwn(meshSources,key) && !['МП-32У','МП-ВН-20','МУ-ВН-20'].includes(key))return;
  const path=key.startsWith('МП-')?
    '<path d="M16 67L143 14 182 32 55 86Z" fill="#f5f8fa"/><path d="M55 86L182 32V61L55 115Z" fill="#b6cbd9"/><path d="M16 67L55 86V115L16 96Z M22 77L48 90V105L22 92Z" fill-rule="evenodd"/><path d="M30 72L157 20M36 76L163 23" stroke-width="4"/>':
    key.startsWith('МУ-')?'<path d="M10 40L43 20 172 68 174 82 102 122 65 108 111 81 10 55Z"/><path d="M10 40L132 83 172 68M132 83L132 97M65 108L114 78" fill="none"/><path d="M41 27L27 42M60 33L46 48M79 40L65 55M105 99L127 106" stroke-width="4"/>':
    '<g id="clip"><path d="M16 21L60 13V56L90 66 89 111 42 121 42 81 16 71Z"/><path d="M16 21V70L60 56M42 81L90 66" fill="none"/><ellipse cx="38" cy="40" rx="6" ry="7" fill="#657c8d"/></g><use href="#clip" transform="translate(98 10) scale(.87)"/>';
  return {...svgImage('<svg viewBox="0 0 200 132"><g fill="#e0ebf2" stroke="#435970" stroke-width="2.5" stroke-linejoin="round">'+path+'</g></svg>','Пример детали москитной сетки · сверьте размеры по артикулу'),photo:meshSources[key]};
}

// Условные обозначения для спецификации, когда нет каталожного изображения.
function partSketch(key,name){
 let art='';
 if(/EPDM|уплотнител[ья]|резина (притвора|стекла)/i.test(key+' '+name)){
   const d=/EPDM-F|фасад/i.test(key+name)?'M16 61H84V52H65V36L89 22V13L57 23H43L11 13V22L35 36V52H16Z':
       /EPDM-S|остекл|стеклопакет/i.test(key+name)?'M15 59H79L65 48H53V36Q76 30 85 9Q54 24 36 22L27 30H39V48H26Z':
       'M23 61H77L62 49H57V41C92 39 88 9 55 8C14 6 8 45 43 41V49H37ZM43 33C17 31 42 8 62 18C82 28 58 36 43 33Z';
   art='<path fill="#253442" fill-rule="evenodd" d="'+d+'"/>';
 }else if(/^\d+(?:[.,]\d+)?(?:-\d+){2,}$/.test(key)||/стеклопакет|камерный \d+ мм|^СП \d+ мм/i.test(name)){
   const n=key.split('-').length>=5||/двухкамерн/i.test(name)?3:2;
   for(let j=0;j<n;j++){
     const x=15+j*(62/(n-1));
     art+='<path d="M'+x+' 12l12-8h7v48l-12 9h-7z" fill="#c3e4f4"/><path d="M'+(x+7)+' 61V12l12-8" fill="none"/>';
     if(j<n-1)art+='<rect x="'+(x+8)+'" y="49" width="'+(62/(n-1)-8)+'" height="11" fill="#637789"/>';
   }
 }else if(/шпингалет|задвижка штульп/i.test(name))art='<rect x="8" y="22" width="62" height="25" rx="4"/><path d="M38 31H94V39H38Z"/><rect x="28" y="27" width="19" height="15" rx="4" fill="#8195aa"/><circle cx="16" cy="34" r="3"/>';
 else if(/нажимной гарнитур/i.test(name))art='<rect x="20" y="5" width="21" height="59" rx="7"/><circle cx="30" cy="48" r="4"/><rect x="25" y="16" width="64" height="10" rx="5"/>';
 else if(/HOPO.*комплект/i.test(name))art='<rect x="21" y="5" width="58" height="58" rx="2"/><rect x="26" y="10" width="48" height="48" fill="white"/><path d="M12 27h12v13H12zM76 12h9v13h-9zM76 45h9v13h-9z"/>' + (/поворотно/i.test(name)?'<path fill="none" d="M24 58L49 10L75 58M75 10L26 34L75 58"/>':'<rect x="11" y="27" width="34" height="6" rx="3"/>');
 else if(/бутиловая лента/i.test(name))art='<path fill="#526476" d="M10 25A34 19 0 0 0 78 25V44A34 19 0 0 1 10 44Z"/><ellipse cx="44" cy="25" rx="34" ry="19"/><ellipse cx="44" cy="25" rx="15" ry="8" fill="white"/><path d="M45 44L92 40V58L45 63Z"/>';
 else if(/герметик|клей 2к/i.test(name))art='<path d="M12 24H65V46H12ZM65 29L96 34V36L65 41ZM8 21H13V49H8Z"/><path d="M27 25H46V45H27Z" fill="#4083b5"/>';
 else if(/^(AH-BOLT|AH-ANCHOR|AH-PRESS-SCR)/.test(key)){
   art='<path d="M9 20H21V49H9ZM21 30H87L96 35L87 40H21Z"/>';
   for(let i=42;i<88;i+=5)art+='<path d="M'+i+' 28l4 14"/>';
   if(key!=='AH-PRESS-SCR')art+='<rect x="25" y="23" width="12" height="24"/>';
 }else if(/кронштейн крепления/i.test(name))art='<path d="M14 12L40 4V37L87 46L58 61L14 50Z"/><path d="M14 12V45L58 55L87 46M14 45L40 37" fill="none"/><ellipse cx="27" cy="23" rx="4" ry="7"/><ellipse cx="51" cy="47" rx="9" ry="3"/>';
 else if(/термовставка|термомост/i.test(name))art='<path fill="#465a6a" d="M18 55L59 10H86L45 55ZM18 55V62H45V55L86 10V17L45 62ZM27 55L68 10M37 55L78 10"/>';
 else if(/заглушк|уплотнительная прокладка/i.test(name))art='<path d="M11 22L39 9L87 23V47L60 60L11 46Z"/><path d="M11 22L60 36L87 23M60 36V60" fill="none"/><path d="M25 22L40 16L73 24L59 30Z" fill="#627689"/>';
 if(!art)return null;
 return svgImage('<svg viewBox="0 0 105 70"><g stroke="#31485c" stroke-linejoin="round" stroke-width="1.6" fill="#d6e0e8">'+art+'</g></svg>','Схема типа детали · форма и размеры условны');
}
