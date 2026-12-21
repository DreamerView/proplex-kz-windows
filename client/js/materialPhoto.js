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
// Catalogue silhouettes. Keep the whole extrusion inside the viewBox, including its rear edge.
function doraDrawing(key){
  const sku=key.replace(/-L\d+(?:\.\d+)?$/,'');
  const cleats={
    '03-131':['M78 94L103 80L108 83L111 76L133 65L139 68L142 61L198 31L204 36V96L200 101L204 105V142L200 148L204 152V179L180 192V98L78 152Z',
      'M84 101L101 92L104 96V114L84 125Z M110 90L133 77L138 82L138 96L110 111Z M143 76L194 47L178 79L150 94Z M186 83L198 58V94L186 101Z M186 110L198 105V137L186 144Z M186 153L198 148V175L186 181Z',180,98,192],
    '03-132':['M78 95L105 80L110 82L115 74L135 63L141 66L146 57L198 29L204 34V88L201 94L204 100V136L201 142L204 146V172L157 198V107L78 151Z',
      'M84 100L106 88V128L84 140Z M113 85L134 74L153 100L113 123Z M145 68L190 44L164 91Z M173 89L198 50V88Z M164 102L178 95L197 99V132L164 149Z M164 157L197 140V167L164 185Z',157,107,198],
    '03-136':['M75 92L108 74L113 77L117 69L145 54L149 57L154 48L193 27V75L190 81L193 86V118L190 124L193 129V160L138 190V116L75 151Z',
      'M82 97L109 83V127L82 141Z M117 80L142 66V109L117 123Z M150 63Q181 29 187 48V76L150 96Z M145 110L187 86V116L145 138Z M145 146L187 124V155L145 177Z',138,116,190]
  };
  const outline={
    'AWD75.043':'M97 126V66Q97 59 103 60H110V65H102V71H109V80H105V75H102V99L105 102L102 105V115H106V121H117V126Z',
    'AWD75.044':'M92 127V72L97 60H118Q125 60 121 70L104 108V115H110V120H116V123H122V127H106L100 123L96 127Z M98 69L101 64H117L115 69Z M98 74H113L98 104Z',
    'CLS.00.W0160':'M7 170V9H170L121 59H63Q55 55 58 65V120Z',
    '02-116':'M10 100a90 90 0 1 0 180 0a90 90 0 1 0 -180 0M15 100a85 85 0 1 0 170 0a85 85 0 1 0 -170 0'
  };
  let body,box='0 0 200 200',label='Схема сечения';
  if(cleats[sku]){
    const [edge,holes,x,y,b]=cleats[sku];
    box='-10 -26 230 240';
    const shift=x-70;
    body='<path fill="#dce8ef" d="M5 56L128 -10L'+(sku==='03-136'?193:198)+' 30L76 97Z"/>'+
      '<path fill="#93adbd" d="M5 56L76 94V151L5 113Z M'+shift+' '+(y-38)+'l70 38V'+b+'l-70 -38Z"/>'+
      '<path fill="none" d="M6 108L76 146M6 62L76 100M30 43L100 81M36 40L106 78M60 27L130 65M67 23L137 61M'+shift+' '+(b-46)+'l70 38"/>'+
      '<path fill="#f5f9fb" d="'+edge+'"/><path fill="#7493a6" d="'+holes+'"/>';
    label='Объёмная схема закладной';
  }else if(outline[sku]){
    box=sku.startsWith('AWD')?'69 53 79 81':sku==='CLS.00.W0160'?'-6 -6 190 190':box;
    body='<path fill="#cadbe5" fill-rule="evenodd" d="'+outline[sku]+'"/>';
  }else if(['PVC.CS.01','PVC.WD.0002.L100'].includes(key)){
    box='0 0 200 110';label='Условное обозначение опоры стеклопакета';
    body='<path fill="#deebf3" d="M12 60L137 14L188 36L62 84Z"/><path fill="#98b5c8" d="M12 60L62 84V97L12 73Z"/><path fill="#63869d" d="M62 84L188 36V49L62 97Z"/>';
  }else return null;
  return svgImage('<svg viewBox="'+box+'"><g stroke="#223e52" stroke-linejoin="round" stroke-width="'+(sku.startsWith('AWD')?1.35:2.1)+'">'+body+'</g></svg>',label+' · '+sku+' · без масштаба');
}

export function materialPhoto(sku,full=false,name='',slot=''){
  const key=String(sku||'').trim().toUpperCase();
  const doraImage=doraDrawing(key);
  if(doraImage)return doraImage;
  if(['XJ-65K05','XJ-75K05','XJ-75K22'].includes(key))return kundaSection(key,full);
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

// Kunda outlines. No factory contour for the unsuffixed variants.
// Dimensions in mm. Small internal details reconstructed from the -1.4 sheets.
function kundaSection(key,dimensioned){
  const imp=key.endsWith('K22'), short=key==='XJ-65K05';
  const h=short?64.8:74.8, w=imp?83:45.6, bridge=short?24:34;
  const top=imp?23.4:18;
  const strip=short?
    'M0 0h4.8l-1.3 3v2l-3 1.5v11l3 1.5v2L4.8 24H0l1.3-3L-2 19.5v-15L1.3 3Z':
    'M0 0h4.8L3.4 3.2l3.1 1.3v25L3.4 31 4.8 34H0l1.2-3-3-1.4V4.4l3-1.2Z M-.6 5.2L2 4l3.3 1.2v6H-.6Z M-.6 12.4h5.9v9.2H-.6Z M-.6 22.8h5.9v6L2 30l-2.6-1.2Z';
  const bar=(x,s)=>'<path transform="translate('+x+' '+top+') scale('+s+' 1)" d="'+strip+'"/>';
  const metal=imp?
    'M19.5 0h44v3l-2 1V1.6H59V20h3v-2h1.5v6H62v-2.4h-3l.7 5-3-.6.6-2.6H26l.6 2.6-3 .6.7-5h-3V24h-1.8v-6H21v2h3V1.6h-2.5V4l-2-1Z M25.6 1.6h31.8v20.2H25.6Z '+
    'M0 74.8v-4h3v1.3H1.6v1.1h4v-1.1H5v-1.3h2.3v2.4H24V60h-3v1.6h-1.5v-5H21v1.8h3l-.7-4.4 3 .7-.4 2.7h31l-.4-2.7 3-.7-.5 4.4h3v-1.8h1.5v5H62V60h-3v13.2h16.7v-2.4H78v1.3h-.6v1.1h4v-1.1H80v-1.3h3v4Z M25.6 59h31.8v14.2H25.6Z':
    'M0 0H45.6v4.5h-2.4V3h.8V1.6h-5V3h1.1v1.5h-3V3H36V2h1V1.6H21.2v1.2h1V4h-1v10.6h5v3.2h-1.5v-1.6h-3.5V19l.7 2.5-3.2-.4.8-3.1H5.4l.8 3.1-3.2.4.8-2.5V1.6H1.6v2L0 4.4Z M5.4 1.6h14.4v14.8H5.4Z '+
    'M3.8 0H21l-.7-3 2.1-.3-.9 3.3v1.4H25V0h1.4v5.2H25V3h-3.6v18.4h3.4l-.6-2.4 2.2 1.5V22.8H19.8v-5h-3v3.2h-1.3V18H3.8V0l-.8-3.3 3 .3-.6 3Z M5.4 1.6h14.4v14.8H5.4Z';
  const [upper,lower]=imp?[metal,'']:metal.split(' M3.8 0H21');
  let svg='<svg viewBox="'+(dimensioned?'-16 -12 '+(w+20)+' '+(h+25):'-1 -1 '+(w+2)+' '+(h+2))+'"><g fill-rule="evenodd" stroke-linejoin="round" stroke="#172f44" stroke-width=".25"><g fill="#40596b">'+
    bar(imp?27:6,1)+bar(imp?56:19,-1)+(short?'':'<path fill="none" stroke="#40596b" stroke-width="1.15" d="M'+(imp?57.8:20.8)+' '+(top+7)+'h3v2m-3 18h3v-2'+(imp?'M25.2 30.4h-3v2m3 18h-3v-2':'')+'"/>')+'</g><g fill="#a7c7d8"><path d="'+upper+'"/>'+
    (imp?'<path fill="none" stroke="#496d85" stroke-width="1.7" d="M30.5 9a2.7 2.7 0 1 0 0 3.5 M52.5 65a2.7 2.7 0 1 1 0 3.5"/>':'<path transform="translate(0 '+(top+bridge)+')" d="M3.8 0H21'+lower+'"/>')+'</g></g>';
  if(dimensioned){
    const dim=(x,y,len,label,rotate=false)=>'<g transform="translate('+x+' '+y+') rotate('+(rotate?-90:0)+')"><path stroke="#337296" stroke-width=".22" d="M0 -1V2M0 0H'+len+'m0 -1v3"/><path fill="#337296" d="M0 0l2 -.55v1.1Z M'+len+' 0l-2 -.55v1.1Z"/><text x="'+len/2+'" y="-1.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="4" fill="#16344b">'+label+'</text></g>';
    svg+=dim(imp?19.5:0,-4,imp?44:w,imp?'44':'45,6')+dim(-9,h,h,short?'64,8':'74,8',true)+dim(imp?12:-1,top+bridge,bridge,bridge,true);
    if(imp)svg+=dim(0,h+8,83,'83');
    else svg+=dim(5.4,12,14.4,'14,4')+dim(3.8,h+9,22.6,'22,6')+dim(19.8,h+3,6.6,'6,6');
  }
  return svgImage(svg+'</svg>',key+' · схема по '+key+'-1.4 · сверить узел');
}

// Reference data only. Keep source variants separate from the production rules.
export const sectionCatalog = [
{"sku":"XJ-65K05","dims":"45.6x64.8","mass":"1,106","wall":"1,6","source":"Kunda · 铝材断面 · XJ-65K","name":"Разворотный профиль","note":"Уголок KDJM141 · камера 14,4 мм. Внутренний контур по аналогу, сверить перед резкой.","analog":"XJ-65K05-1.4"},
{"sku":"XJ-75K05","dims":"45.6x74.8","mass":"1,214","wall":"1,6","source":"Kunda · 铝材断面 · XJ-75K","name":"Разворотный профиль","note":"Уголок KDJM141 · камера 14,4 мм. Внутренний контур по аналогу, сверить перед резкой.","analog":"XJ-75K05-1.4"},
{"sku":"XJ-75K22","dims":"83x74.8","mass":"1,878","wall":"1,6","source":"Kunda · 铝材断面 · XJ-75K","name":"Усиленный импост","note":"Винтовые каналы в обеих камерах. Внутренний контур по аналогу.","analog":"XJ-75K22-1.4"},
{"sku":"XJ-65K08","dims":"56x68.8","mass":"1,318","wall":"1,6","source":"Kunda · 铝材断面 · XJ-65K","name":"Штульп","note":"Пассивная створка"},
{"sku":"XJ-75K08","dims":"56x78.8","mass":"1,426","wall":"1,6","source":"Kunda · 铝材断面 · XJ-75K","name":"Штульп","note":"Пассивная створка"},
{"sku":"XJ-75K02-JQ","dims":"83x124.8","mass":"2,308","wall":"1,6","source":"Kunda · 铝材断面 · XJ-75K","name":"Усиленный импост","note":"Труба 50 × 34 мм"},
{"sku":"XJ-85K02-JQ","dims":"83x134.8","mass":"2,449","wall":"1,6","source":"Kunda · 铝材断面 · XJ-85K","name":"Усиленный импост","note":"Труба 50 × 34 мм"},
{"sku":"ZJYF-45X01","name":"Рама","wall":"1,5","mass":"0,928","dims":"61.3x45","source":"AL HAUSE 03 · ZJYF-45X стр. 6"},
{"sku":"ZJYF-45X03","name":"Оконная створка внутреннего открывания","wall":"1,5","mass":"1,059","dims":"80x54","source":"AL HAUSE 03 · ZJYF-45X стр. 6"},
{"sku":"ZJYF-45X04","name":"Створка наружного открывания","wall":"1,7","mass":"1,316","dims":"98x54","source":"AL HAUSE 03 · ZJYF-45X стр. 6"},
{"sku":"ZJYF-45X02","name":"Импост","wall":"1,5","mass":"0,992","dims":"82x44.8","source":"AL HAUSE 03 · ZJYF-45X стр. 6"},
{"sku":"ZJYF-4505","name":"Прямой штапик","wall":"1,4","mass":"0,217","dims":"","source":"AL HAUSE 03 · ZJYF-45X стр. 7","conflict":true},
{"sku":"ZJYF-4506","name":"Прямой штапик","wall":"1,2","mass":"0,261","dims":"","source":"AL HAUSE 03 · ZJYF-45X стр. 7","conflict":true},
{"sku":"ZJYF-4501","name":"Рама","wall":"1,2","mass":"0,691","dims":"56.9x45","source":"AL HAUSE 03 · ZJYF-45 стр. 10"},
{"sku":"ZJYF-4503","name":"Створка внутреннего открывания","wall":"1,2","mass":"0,858","dims":"59x54","source":"AL HAUSE 03 · ZJYF-45 стр. 10"},
{"sku":"ZJYF-4504","name":"Створка наружного открывания","wall":"1,2","mass":"0,905","dims":"84x45","source":"AL HAUSE 03 · ZJYF-45 стр. 10"},
{"sku":"ZJYF-4502","name":"Импост","wall":"1,2","mass":"0,803","dims":"72.6x44.8","source":"AL HAUSE 03 · ZJYF-45 стр. 10"},
{"sku":"ZJYF-4505","name":"Штульп","wall":"1,2","mass":"0,728","dims":"","source":"AL HAUSE 03 · ZJYF-45 стр. 11","conflict":true},
{"sku":"ZJYF-4506","name":"Штапик","wall":"1,1","mass":"0,204","dims":"","source":"AL HAUSE 03 · ZJYF-45 стр. 11","conflict":true},
{"sku":"ZJYF-4507","name":"Прямой штапик","wall":"1,4","mass":"0,176","dims":"","source":"AL HAUSE 03 · ZJYF-45 стр. 11"},
{"sku":"ZJYF-4502LJ","name":"Соединитель импоста","wall":"3,0","mass":"1,044","dims":"26x37.8","source":"AL HAUSE 03 · ZJYF-45 стр. 11"},
{"sku":"ZJYF-4509","name":"Порог","wall":"1,4","mass":"0,483","dims":"43x19.8","source":"AL HAUSE 03 · ZJYF-45 стр. 12"},
{"sku":"KDJM143","name":"Угловой соединитель внутренней створки","wall":"3,0","mass":"2,543","dims":"75x75","source":"AL HAUSE 03 · ZJYF-45 стр. 13"},
{"sku":"KDJM285","name":"Угловой соединитель рамы","wall":"3,0","mass":"3,478","dims":"80x80","source":"AL HAUSE 03 · ZJYF-45 стр. 13"},
{"sku":"KDJM387","name":"Угловой соединитель наружной створки","wall":"4,0","mass":"4,310","dims":"80x80","source":"AL HAUSE 03 · ZJYF-45 стр. 13"},
{"sku":"TY165","name":"Усилительный профиль","wall":"1,2","mass":"0,788","dims":"40x55","source":"AL HAUSE 03 · ZJYF-45 стр. 13"},
{"sku":"TY165A","name":"Крышка усилительного профиля","wall":"1,0","mass":"0,177","dims":"","source":"AL HAUSE 03 · ZJYF-45 стр. 14"},
{"sku":"ASP-4501","name":"Рама","wall":"1,1","mass":"0,602","dims":"59.5x45.5","source":"AL HAUSE 03 · ASP-45 стр. 17"},
{"sku":"ASP-4511","name":"Угловая рама 90°","wall":"1,2","mass":"0,739","dims":"","source":"AL HAUSE 03 · ASP-45 стр. 17"},
{"sku":"ASP-4521","name":"Угловая рама 135°","wall":"1,4","mass":"0,969","dims":"","source":"AL HAUSE 03 · ASP-45 стр. 17"},
{"sku":"ASP-4531","name":"Рама","wall":"0,8","mass":"0,484","dims":"59x45.5","source":"AL HAUSE 03 · ASP-45 стр. 17"},
{"sku":"ASP-4503","name":"Оконная створка","wall":"1,1","mass":"0,695","dims":"76.5x45.5","source":"AL HAUSE 03 · ASP-45 стр. 18"},
{"sku":"ASP-4513","name":"Дверная створка","wall":"1,5","mass":"1,174","dims":"110x45.5","source":"AL HAUSE 03 · ASP-45 стр. 18"},
{"sku":"ASP-4533","name":"Оконная створка","wall":"0,8","mass":"0,569","dims":"76x45.5","source":"AL HAUSE 03 · ASP-45 стр. 18"},
{"sku":"ASP-4502","name":"Импост","wall":"1,1","mass":"0,695","dims":"76.5x45.5","source":"AL HAUSE 03 · ASP-45 стр. 18"},
{"sku":"ASP-4502JQ","name":"Усиленный импост","wall":"1,5","mass":"1,222","dims":"","source":"AL HAUSE 03 · ASP-45 стр. 19"},
{"sku":"ASP-4512","name":"Расширенный импост","wall":"1,5","mass":"1,174","dims":"110x45.5","source":"AL HAUSE 03 · ASP-45 стр. 19"},
{"sku":"ASP-4532","name":"Импост","wall":"0,8","mass":"0,569","dims":"","source":"AL HAUSE 03 · ASP-45 стр. 19"},
{"sku":"ASP-4504","name":"Прямой штапик для стеклопакета","wall":"0,9","mass":"0,187","dims":"","source":"AL HAUSE 03 · ASP-45 стр. 19"},
{"sku":"ASP-4505","name":"Штапик для одинарного стекла","wall":"0,9","mass":"0,191","dims":"","source":"AL HAUSE 03 · ASP-45 стр. 20"},
{"sku":"ASP-4503JM","name":"Угловой соединитель 33,7","wall":"2,0","mass":"1,066","dims":"36.5x36.5","source":"AL HAUSE 03 · ASP-45 стр. 20"},
{"sku":"ASP-4513JM","name":"Угловой соединитель 66,4","wall":"2,0","mass":"1,403","dims":"36x36","source":"AL HAUSE 03 · ASP-45 стр. 20"},
{"sku":"ASP-4506","name":"С-образный пазовый профиль","wall":"1,25","mass":"0,131","dims":"","source":"AL HAUSE 03 · ASP-45 стр. 20"},
{"sku":"ASP-4508","name":"Порог","wall":"2,8","mass":"0,531","dims":"40.7x13","source":"AL HAUSE 03 · ASP-45 стр. 21"},
{"sku":"ASP-4507","name":"Тяга привода","wall":"1,5","mass":"0,121","dims":"","source":"AL HAUSE 03 · ASP-45 стр. 22"},
{"sku":"ASP-4523","name":"Назначение уточняется","wall":"1,1","mass":"0,929","dims":"","source":"AL HAUSE 03 · ASP-45 стр. 22"},
{"sku":"XJ-65K01-1.4","name":"Рама","wall":"1,4","mass":"1,350","dims":"63.5x65","source":"AL HAUSE 03 · XJ-65K / 1,4 стр. 24"},
{"sku":"XJ-65K03-1.4","name":"Створка внутреннего открывания","wall":"1,4","mass":"1,719","dims":"85x73","source":"AL HAUSE 03 · XJ-65K / 1,4 стр. 24"},
{"sku":"XJ-65K04-1.4","name":"Створка наружного открывания","wall":"1,4","mass":"1,704","dims":"85x73","source":"AL HAUSE 03 · XJ-65K / 1,4 стр. 25"},
{"sku":"XJ-65K02-1.4","name":"Импост","wall":"1,4","mass":"1,493","dims":"83x64.8","source":"AL HAUSE 03 · XJ-65K / 1,4 стр. 25"},
{"sku":"XJ-65K24-1.4","name":"Дверная створка наружного открывания","wall":"1,4","mass":"1,855","dims":"95x73","source":"AL HAUSE 03 · XJ-65K / 1,4 стр. 26"},
{"sku":"XJ-65K22-1.4","name":"Импост с креплением винтами","wall":"1,4","mass":"1,594","dims":"83x64.8","source":"AL HAUSE 03 · XJ-65K / 1,4 стр. 27"},
{"sku":"XJ-65K08-1.4","name":"Штульп","wall":"1,4","mass":"1,285","dims":"56x68.8","source":"AL HAUSE 03 · XJ-65K / 1,4 стр. 27 · XJ-65K стр. 35 · XJ-PQ75K стр. 46"},
{"sku":"XJ-65K05-1.4","name":"Переходный профиль","wall":"1,4","mass":"1,063","dims":"45.2x64.8","source":"AL HAUSE 03 · XJ-65K / 1,4 стр. 28 · XJ-65K стр. 40 · XJ-PQ75K стр. 48","note":"Камера 14,4 · мост 24 · полка 6,4 мм."},
{"sku":"XJ-65K01","name":"Рама","wall":"1,6","mass":"1,526","dims":"63.5x65","source":"AL HAUSE 03 · XJ-65K стр. 31"},
{"sku":"XJ-65K03","name":"Створка внутреннего открывания","wall":"1,6","mass":"1,874","dims":"85x73","source":"AL HAUSE 03 · XJ-65K стр. 31 · XJ-PQ75K стр. 44"},
{"sku":"XJ-65K04","name":"Створка наружного открывания","wall":"1,6","mass":"1,821","dims":"85x73","source":"AL HAUSE 03 · XJ-65K стр. 32 · XJ-PQ75K стр. 44"},
{"sku":"XJ-65K23","name":"Дверная створка внутреннего открывания","wall":"1,6","mass":"1,992","dims":"95x73","source":"AL HAUSE 03 · XJ-65K стр. 32"},
{"sku":"XJ-65K10","name":"Нижний профиль дверной створки","wall":"1,2","mass":"0,252","dims":"","source":"AL HAUSE 03 · XJ-65K стр. 33 · XJ-PQ75K стр. 45 · XJ-75K стр. 57 · XJ-85K стр. 68"},
{"sku":"XJ-65K07","name":"Прямой штапик для стеклопакета","wall":"1,0","mass":"0,254","dims":"","source":"AL HAUSE 03 · XJ-65K стр. 33 · XJ-75K стр. 57"},
{"sku":"XJ-65K17","name":"Штапик для тройного остекления","wall":"1,0","mass":"0,193","dims":"","source":"AL HAUSE 03 · XJ-65K стр. 33 · XJ-75K стр. 57"},
{"sku":"XJ-65K27","name":"Прямой штапик для стеклопакета","wall":"1,0","mass":"0,243","dims":"","source":"AL HAUSE 03 · XJ-65K стр. 33 · XJ-75K стр. 58 · XJ-85K стр. 71"},
{"sku":"XJ-65K24","name":"Расширенная дверная створка наружного открывания","wall":"1,6","mass":"1,991","dims":"95x73","source":"AL HAUSE 03 · XJ-65K стр. 34"},
{"sku":"XJ-65K02","name":"Импост","wall":"1,6","mass":"1,611","dims":"83x64.8","source":"AL HAUSE 03 · XJ-65K стр. 34"},
{"sku":"XJ-65K22","name":"Импост","wall":"1,6","mass":"1,713","dims":"83x64.8","source":"AL HAUSE 03 · XJ-65K стр. 35","note":"Верх 44 мм · мост 24 мм · два винтовых канала."},
{"sku":"XJ-65K37","name":"Прямой штапик для стеклопакета","wall":"1,0","mass":"0,221","dims":"","source":"AL HAUSE 03 · XJ-65K стр. 36 · XJ-75K стр. 58"},
{"sku":"XJ-65K20","name":"Нижний профиль безбарьерной двери","wall":"1,2","mass":"0,756","dims":"68.8x30","source":"AL HAUSE 03 · XJ-65K стр. 36 · XJ-PQ75K стр. 45"},
{"sku":"KDJM141","name":"Уголок переходного профиля","wall":"2,4","mass":"1,449","dims":"55x55","source":"AL HAUSE 03 · XJ-65K стр. 36 · XJ-75K стр. 58 · XJ-85K стр. 68","note":"Полка 14,1 мм в камеру 14,4 мм. Длину реза сверить отдельно."},
{"sku":"KDJM322","name":"Угловой соединитель","wall":"2,5","mass":"2,199","dims":"68x68","source":"AL HAUSE 03 · XJ-65K стр. 36 · XJ-75K стр. 60 · XJ-85K стр. 68"},
{"sku":"XJ-65K09","name":"Порог / соединительный профиль","wall":"2,0","mass":"1,223","dims":"64.8x20","source":"AL HAUSE 03 · XJ-65K стр. 37 · XJ-PQ75K стр. 47"},
{"sku":"TY137","name":"Дверная панель","wall":"1,1","mass":"0,760","dims":"85x24","source":"AL HAUSE 03 · XJ-65K стр. 37 · XJ-75K стр. 62 · XJ-85K стр. 74"},
{"sku":"MCJM045","name":"Уголок расширенной дверной створки","wall":"3,0","mass":"4,282","dims":"81x65","source":"AL HAUSE 03 · XJ-65K стр. 38 · XJ-75K стр. 60 · XJ-85K стр. 68"},
{"sku":"XJ-65K02-LJ1","name":"Соединитель","wall":"3,0","mass":"0,734","dims":"","source":"AL HAUSE 03 · XJ-65K стр. 39 · XJ-75K стр. 59 · XJ-85K стр. 72"},
{"sku":"XJ-65K02-LJ2","name":"Соединитель","wall":"3,7","mass":"0,795","dims":"","source":"AL HAUSE 03 · XJ-65K стр. 39 · XJ-75K стр. 61 · XJ-85K стр. 73"},
{"sku":"XJ-PQ75K01","name":"Рама","wall":"1,6","mass":"1,695","dims":"63.5x75","source":"AL HAUSE 03 · XJ-PQ75K стр. 43"},
{"sku":"XJ-PQ75K11","name":"Рама","wall":"1,6","mass":"1,785","dims":"76.5x75","source":"AL HAUSE 03 · XJ-PQ75K стр. 43"},
{"sku":"XJ-PQ75K02","name":"Импост","wall":"1,6","mass":"1,782","dims":"83x75","source":"AL HAUSE 03 · XJ-PQ75K стр. 46"},
{"sku":"XJ-75K01-1.4","name":"Рама","wall":"1,4","mass":"1,459","dims":"63.5x75","source":"AL HAUSE 03 · XJ-75K / 1,4 стр. 50"},
{"sku":"XJ-75K03-1.4","name":"Створка внутреннего открывания","wall":"1,4","mass":"1,739","dims":"85x83","source":"AL HAUSE 03 · XJ-75K / 1,4 стр. 50"},
{"sku":"XJ-75K02-1.4","name":"Импост","wall":"1,4","mass":"1,624","dims":"83x74.8","source":"AL HAUSE 03 · XJ-75K / 1,4 стр. 51"},
{"sku":"XJ-75K22-1.4","name":"Импост с креплением винтами","wall":"1,4","mass":"1,695","dims":"83x74.8","source":"AL HAUSE 03 · XJ-75K / 1,4 стр. 51"},
{"sku":"XJ-75K01","name":"Рама","wall":"1,6","mass":"1,605","dims":"63.5x75","source":"AL HAUSE 03 · XJ-75K стр. 54"},
{"sku":"XJ-75K03","name":"Створка внутреннего открывания","wall":"1,6","mass":"1,894","dims":"85x83","source":"AL HAUSE 03 · XJ-75K стр. 54 · XJ-85K стр. 66"},
{"sku":"XJ-75K04","name":"Створка наружного открывания","wall":"1,6","mass":"1,905","dims":"85x83","source":"AL HAUSE 03 · XJ-75K стр. 55 · XJ-85K стр. 66"},
{"sku":"XJ-75K23","name":"Дверная створка внутреннего открывания","wall":"1,6","mass":"2,066","dims":"95x83","source":"AL HAUSE 03 · XJ-75K стр. 55 · XJ-85K стр. 67"},
{"sku":"XJ-75K24","name":"Расширенная дверная створка наружного открывания","wall":"1,6","mass":"2,075","dims":"95x83","source":"AL HAUSE 03 · XJ-75K стр. 56 · XJ-85K стр. 67"},
{"sku":"XJ-75K02","name":"Импост","wall":"1,6","mass":"1,743","dims":"83x74.8","source":"AL HAUSE 03 · XJ-75K стр. 56"},
{"sku":"XJ-75K08-1.4","name":"Штульп","wall":"1,6","mass":"1,363","dims":"","source":"AL HAUSE 03 · XJ-75K стр. 57","conflict":true},
{"sku":"XJ-75K07","name":"Прямой штапик для стеклопакета","wall":"1,0","mass":"0,270","dims":"","source":"AL HAUSE 03 · XJ-75K стр. 58 · XJ-85K стр. 71"},
{"sku":"XJ-75K09","name":"Порог / соединительный профиль","wall":"2,0","mass":"1,307","dims":"74.8x20","source":"AL HAUSE 03 · XJ-75K стр. 59 · XJ-85K стр. 72"},
{"sku":"XJ-75K05-1.4","name":"Переходный профиль","wall":"1,6","mass":"1,141","dims":"45.6x74.8","source":"AL HAUSE 03 · XJ-75K стр. 61","note":"Суффикс −1.4 расходится с таблицей. Камеры 14,4 · мост 34 · низ 22,6 · полка 6,6 мм. XJ-65K05A-1.4 + XJ-65K05B-1.4."},
{"sku":"XJ-85K01","name":"Рама","wall":"1,6","mass":"1,774","dims":"63.5x85","source":"AL HAUSE 03 · XJ-85K стр. 65"},
{"sku":"XJ-85K02","name":"Импост","wall":"1,6","mass":"1,884","dims":"83x84.8","source":"AL HAUSE 03 · XJ-85K стр. 69"},
{"sku":"XJ-75K08-1.4","name":"Штульп","wall":"1,4","mass":"1,363","dims":"","source":"AL HAUSE 03 · XJ-85K стр. 69","conflict":true},
{"sku":"XJ-85K07","name":"Штапик рамы / импоста","wall":"1,0","mass":"0,400","dims":"","source":"AL HAUSE 03 · XJ-85K стр. 70"},
{"sku":"XJ-85K27","name":"Штапик рамы / импоста","wall":"1,0","mass":"0,373","dims":"","source":"AL HAUSE 03 · XJ-85K стр. 70"},
{"sku":"XJ-85K05","name":"Переходный профиль заподлицо","wall":"1,6","mass":"1,478","dims":"","source":"AL HAUSE 03 · XJ-85K стр. 73"},
{"sku":"XJ-95K01","name":"Рама","wall":"1,6","mass":"2,069","dims":"63.5x96.3","source":"AL HAUSE 03 · XJ-95K стр. 77"},
{"sku":"XJ-95K33","name":"Стекольная створка внутреннего открывания","wall":"1,6","mass":"1,588","dims":"72x72.7","source":"AL HAUSE 03 · XJ-95K стр. 77"},
{"sku":"SC203","name":"Рама москитной сетки","wall":"1,3","mass":"0,274","dims":"","source":"AL HAUSE 03 · XJ-95K стр. 78"},
{"sku":"SC204","name":"Створка москитной сетки","wall":"1,3","mass":"0,345","dims":"","source":"AL HAUSE 03 · XJ-95K стр. 78"},
{"sku":"NS002","name":"Крышка створки москитной сетки","wall":"1,2","mass":"0,093","dims":"","source":"AL HAUSE 03 · XJ-95K стр. 78"},
{"sku":"XJ-95K24","name":"Дверная створка наружного открывания","wall":"1,6","mass":"2,361","dims":"95x94.3","source":"AL HAUSE 03 · XJ-95K стр. 79"},
{"sku":"XJ-95K83","name":"Профиль створки микропроветривания","wall":"1,8","mass":"1,389","dims":"","source":"AL HAUSE 03 · XJ-95K стр. 79"},
{"sku":"XJ-95K93","name":"Створка микропроветривания","wall":"1,8","mass":"5,390","dims":"250x71.9","source":"AL HAUSE 03 · XJ-95K стр. 80"},
{"sku":"XJ-95K02","name":"Импост","wall":"1,6","mass":"2,190","dims":"83x96.1","source":"AL HAUSE 03 · XJ-95K стр. 81"},
{"sku":"XJ-95K08-1.4","name":"Штульп","wall":"1,4","mass":"1,659","dims":"56x90.1","source":"AL HAUSE 03 · XJ-95K стр. 81"},
{"sku":"XJ-95K09","name":"Порог","wall":"2,0","mass":"1,593","dims":"86.1x20","source":"AL HAUSE 03 · XJ-95K стр. 82"},
{"sku":"XJ-95K05","name":"Переходный профиль","wall":"1,6","mass":"1,701","dims":"","source":"AL HAUSE 03 · XJ-95K стр. 82"},
{"sku":"KD-115X01","name":"Рама","wall":"1,8","mass":"2,012","dims":"64x115","source":"AL HAUSE 03 · KD-115X стр. 84"},
{"sku":"KD-115X02","name":"Импост","wall":"1,8","mass":"1,948","dims":"76x114.8","source":"AL HAUSE 03 · KD-115X стр. 84"},
{"sku":"YC-82C06","name":"Дополнительная рама москитной сетки","wall":"1,4","mass":"0,163","dims":"","source":"AL HAUSE 03 · KD-115X стр. 85"},
{"sku":"SC102","name":"Створка москитной сетки","wall":"1,2","mass":"0,550","dims":"","source":"AL HAUSE 03 · KD-115X стр. 85"},
{"sku":"KD-115X09","name":"Штапик глухого заполнения","wall":"1,0","mass":"0,362","dims":"","source":"AL HAUSE 03 · KD-115X стр. 85"},
{"sku":"KD-115X10","name":"Штапик створки","wall":"1,0","mass":"0,276","dims":"","source":"AL HAUSE 03 · KD-115X стр. 85"},
{"sku":"KD-75X03","name":"Оконная створка","wall":"1,8","mass":"1,538","dims":"69x73.4","source":"AL HAUSE 03 · KD-115X стр. 86"},
{"sku":"SC046A","name":"Штапик москитной сетки","wall":"0,9","mass":"0,089","dims":"","source":"AL HAUSE 03 · KD-115X стр. 87"},
{"sku":"KD-115X19","name":"Штапик глухого заполнения","wall":"1,0","mass":"0,335","dims":"","source":"AL HAUSE 03 · KD-115X стр. 88"},
{"sku":"KD-115X20","name":"Штапик створки","wall":"1,0","mass":"0,249","dims":"","source":"AL HAUSE 03 · KD-115X стр. 88"},
{"sku":"KD-TL14003","name":"Боковая рама двери","wall":"2,0","mass":"2,358","dims":"40x140","source":"AL HAUSE 03 · KD-TL140 стр. 91"},
{"sku":"KD-TL14001","name":"Верхняя направляющая двери","wall":"2,0","mass":"3,009","dims":"50x140","source":"AL HAUSE 03 · KD-TL140 стр. 91"},
{"sku":"KD-TL14004","name":"Дверная створка","wall":"2,5","mass":"2,425","dims":"87x55.1","source":"AL HAUSE 03 · KD-TL140 стр. 92"},
{"sku":"KD-TL14005","name":"Штапик дверной створки","wall":"1,5","mass":"0,177","dims":"","source":"AL HAUSE 03 · KD-TL140 стр. 93"},
{"sku":"KD-TL14006","name":"Нижний рельс","wall":"1,8","mass":"0,296","dims":"","source":"AL HAUSE 03 · KD-TL140 стр. 93"},
{"sku":"KD-TL14010","name":"Завершающий профиль","wall":"1,5","mass":"0,400","dims":"","source":"AL HAUSE 03 · KD-TL140 стр. 93"},
{"sku":"KD-TL14002","name":"Нижняя направляющая двери","wall":"2,0","mass":"2,643","dims":"40x140","source":"AL HAUSE 03 · KD-TL140 стр. 94"},
{"sku":"KD-TL14007","name":"Зацеп дверной створки","wall":"1,7","mass":"0,471","dims":"","source":"AL HAUSE 03 · KD-TL140 стр. 94"},
{"sku":"KD-TL14008","name":"Боковая крышка дверной створки","wall":"1,4","mass":"0,302","dims":"","source":"AL HAUSE 03 · KD-TL140 стр. 95"},
{"sku":"KD-TL14009","name":"Крышка боковой рамы","wall":"1,2","mass":"0,146","dims":"","source":"AL HAUSE 03 · KD-TL140 стр. 95"},
{"sku":"MQ-MK50120","name":"Стойка фасадной системы","wall":"2,0","mass":"2,235","dims":"50x120","source":"AL HAUSE 03 · MQ-MK50 стр. 97"},
{"sku":"MQ-MK50100","name":"Стойка фасадной системы","wall":"2,0","mass":"1,994","dims":"50x100","source":"AL HAUSE 03 · MQ-MK50 стр. 97"},
{"sku":"MQ-MK5050","name":"Ригель 50","wall":"1,8","mass":"1,264","dims":"50x61.8","source":"AL HAUSE 03 · MQ-MK50 стр. 98"},
{"sku":"MQ-MK5080","name":"Стойка 80","wall":"2,0","mass":"1,741","dims":"50x80","source":"AL HAUSE 03 · MQ-MK50 стр. 98"},
{"sku":"MQ-MK5080-1.7","name":"Стойка 80","wall":"1,7","mass":"1,567","dims":"50x80","source":"AL HAUSE 03 · MQ-MK50 стр. 98"},
{"sku":"MQ-MK5050CJ","name":"Вставка ригеля 50","wall":"3,2","mass":"0,718","dims":"45.6x21.9","source":"AL HAUSE 03 · MQ-MK50 стр. 98"},
{"sku":"MQ-MK50100-1.7","name":"Стойка фасадной системы","wall":"1,7","mass":"1,788","dims":"50x100","source":"AL HAUSE 03 · MQ-MK50 стр. 99"},
{"sku":"MQ-MK50120CX","name":"Вставка стойки 120","wall":"2,0","mass":"1,626","dims":"","source":"AL HAUSE 03 · MQ-MK50 стр. 99"},
{"sku":"MQ-MK50100-YM","name":"Закладной элемент стойки 100","wall":"6,0","mass":"6,197","dims":"","source":"AL HAUSE 03 · MQ-MK50 стр. 100"},
{"sku":"MQ-MK50120-YM","name":"Закладной элемент стойки 120","wall":"6,0","mass":"6,845","dims":"","source":"AL HAUSE 03 · MQ-MK50 стр. 100"},
{"sku":"MQ-MK50100CX","name":"Вставка стойки 100","wall":"2,0","mass":"1,412","dims":"","source":"AL HAUSE 03 · MQ-MK50 стр. 101"},
{"sku":"MQ-MK5050-24","name":"Опора стеклопакета 24","wall":"2,7","mass":"0,212","dims":"","source":"AL HAUSE 03 · MQ-MK50 стр. 101"},
{"sku":"MQ-MK5080CX","name":"Вставка стойки 80","wall":"2,0","mass":"1,199","dims":"","source":"AL HAUSE 03 · MQ-MK50 стр. 102"},
{"sku":"MQ-MK50-KG","name":"Декоративная крышка 50","wall":"1,5","mass":"0,353","dims":"50x17","source":"AL HAUSE 03 · MQ-MK50 стр. 103"},
{"sku":"MQ-MK50-YB-1","name":"Прижимная планка 50","wall":"2,0","mass":"0,328","dims":"46.6x9.5","source":"AL HAUSE 03 · MQ-MK50 стр. 103"},
{"sku":"MQ-MK5050-30","name":"Опора стеклопакета 30","wall":"2,7","mass":"0,247","dims":"","source":"AL HAUSE 03 · MQ-MK50 стр. 104"},
{"sku":"CS45.01","source":"DORA · CS45 · стр. 7","mass":"0,938","name":"Профиль CS45","note":"Jx 10,23 · Jy 10,18 см⁴ · S 347,460 мм²"},
{"sku":"CS45.02","source":"DORA · CS45 · стр. 7","mass":"1,107","name":"Профиль CS45","note":"Jx 16,32 · Jy 15,00 см⁴ · S 409,928 мм²"},
{"sku":"CS45.03","source":"DORA · CS45 · стр. 7","mass":"1,048","name":"Профиль CS45","note":"Jx 11,54 · Jy 15,19 см⁴ · S 388,171 мм²"},
{"sku":"CS45.04","source":"DORA · CS45 · стр. 8","mass":"0,929","name":"Профиль CS45","note":"Jx 10,73 · Jy 16,08 см⁴ · S 344,187 мм²"},
{"sku":"CS45.05","source":"DORA · CS45 · стр. 8","mass":"1,110","name":"Профиль CS45","note":"Jx 11,79 · Jy 24,14 см⁴ · S 411,045 мм²"},
{"sku":"CS45.06","source":"DORA · CS45 · стр. 8","mass":"1,110","name":"Профиль CS45","note":"Jx 12,81 · Jy 24,14 см⁴ · S 411,090 мм²"},
{"sku":"CS45.08","source":"DORA · CS45 · стр. 9","mass":"0,804","name":"Профиль CS45","note":"Jx 5,79 · Jy 6,52 см⁴ · S 297,896 мм²"},
{"sku":"CS45.09","source":"DORA · CS45 · стр. 9","mass":"0,858","name":"Профиль CS45","note":"Jx 9,12 · Jy 6,78 см⁴ · S 317,908 мм²"},
{"sku":"CS45.10","source":"DORA · CS45 · стр. 9","mass":"0,736","name":"Адаптер оконной рамы T · наружу · лист 9-7","note":"Jx 6,71 · Jy 6,84 см⁴ · S 272,776 мм²"},
{"sku":"CS45.11","source":"DORA · CS45 · стр. 9","mass":"0,602","name":"Адаптер оконной рамы Z · внутрь · лист 9-8","note":"Jx 4,72 · Jy 2,37 см⁴ · S 223,102 мм²"},
{"sku":"CS45.07","source":"DORA · CS45 · стр. 10","mass":"0,622","name":"Профиль CS45","note":"Jx 0,74 · Jy 4,41 см⁴ · S 230,484 мм²"},
{"sku":"CS45.12","source":"DORA · CS45 · стр. 10","mass":"0,801","name":"Профиль CS45","note":"Jx 9,62 · Jy 9,62 см⁴ · S 296,592 мм²"},
{"sku":"CS45.13","source":"DORA · CS45 · стр. 10","mass":"0,179","name":"Адаптер порога двери","note":"Jx 0,22 · Jy 0,19 см⁴ · S 66,46 мм²"},
{"sku":"CS45.14","source":"DORA · CS45 · стр. 10","mass":"0,763","name":"Профиль CS45","note":"Jx 7,50 · Jy 5,05 см⁴ · S 282,624 мм²"},
{"sku":"AWD750049","source":"DORA · CS45 · стр. 11","mass":"0,217","name":"Профиль CS45","note":"Jx 0,74 · Jy 0,24 см⁴ · S 80,345 мм²"},
{"sku":"AWD750038","source":"DORA · CS45 · стр. 11","mass":"0,259","name":"Профиль CS45","note":"Jx 0,74 · Jy 0,50 см⁴ · S 96,05 мм²"},
{"sku":"AWD750039","source":"DORA · CS45 · стр. 11","mass":"0,299","name":"Профиль CS45","note":"Jx 0,86 · Jy 0,71 см⁴ · S 110,84 мм²"},
{"sku":"AWD750040","source":"DORA · CS45 · стр. 11","mass":"0,319","name":"Профиль CS45","note":"Jx 0,92 · Jy 0,98 см⁴ · S 118,04 мм²"},
{"sku":"08.02-39.9","source":"DORA · CS45 · стр. 12","mass":"5,805","name":"Профиль CS45","note":"Jx 126,37 · Jy 126,37 см⁴ · S 2150,13 мм²"},
{"sku":"08.02-26.9","source":"DORA · CS45 · стр. 12","mass":"4,809","name":"Профиль CS45","note":"Jx 92,57 · Jy 92,57 см⁴ · S 1781,21 мм²"},
{"sku":"4560","source":"DORA · 45 · стр. 9","mass":"0,732","name":"Профиль 45","note":"Jx 10,54 · Jy 3,29 см⁴ · S 271,236 мм²"},
{"sku":"4511","source":"DORA · 45 · стр. 9","mass":"0,738","name":"Профиль 45","note":"Jx 7,18 · Jy 4,24 см⁴ · S 273,413 мм²"},
{"sku":"4510","source":"DORA · 45 · стр. 9","mass":"0,732","name":"Профиль 45","note":"Jx 10,54 · Jy 3,29 см⁴ · S 271,236 мм²"},
{"sku":"4530","source":"DORA · 45 · стр. 9","mass":"0,764","name":"Профиль 45","note":"Jx 13,316 · Jy 4,657 см⁴ · S 282,850 мм²"},
{"sku":"4520","source":"DORA · 45 · стр. 9","mass":"0,818","name":"Профиль 45","note":"Jx 9,30 · Jy 11,03 см⁴ · S 302,79 мм²"},
{"sku":"4532","source":"DORA · 45 · стр. 9","mass":"0,986","name":"Профиль 45","note":"Jx 23,54 · Jy 5,13 см⁴ · S 365,298 мм²"},
{"sku":"4580","source":"DORA · 45 · стр. 9","mass":"0,879","name":"Профиль 45","note":"Jx 12,25 · Jy 6,10 см⁴ · S 325,727 мм²"},
{"sku":"4531","source":"DORA · 45 · стр. 9","mass":"0,967","name":"Профиль 45","note":"Jx 20,258 · Jy 11,070 см⁴ · S 358,078 мм²"},
{"sku":"4581","source":"DORA · 45 · стр. 9","mass":"0,920","name":"Профиль 45","note":"Jx 10,705 · Jy 17,688 см⁴ · S 340,583 мм²"},
{"sku":"02-116","source":"DORA · 45 · стр. 9","mass":"0,872","name":"Профиль 45","note":"Jx 18,942 · Jy 18,942 см⁴ · S 322,798 мм²"},
{"sku":"4521","source":"DORA · 45 · стр. 10","mass":"1,387","name":"Профиль 45","note":"Jx 52,65 · Jy 13,02 см⁴ · S 513,627 мм²"},
{"sku":"4540","source":"DORA · 45 · стр. 10","mass":"0,248","name":"Профиль 45","note":"Jx 0,22 · Jy 0,80 см⁴ · S 91,918 мм²"},
{"sku":"2049","source":"DORA · 45 · стр. 10","mass":"0,505","name":"Профиль 45","note":"Jx 0,55 · Jy 3,94 см⁴ · S 187,161 мм²"},
{"sku":"4541","source":"DORA · 45 · стр. 10","mass":"0,218","name":"Профиль 45","note":"Jx 0,21 · Jy 0,52 см⁴ · S 80,762 мм²"},
{"sku":"4512","source":"DORA · 45 · стр. 10","mass":"0,536","name":"Разворотный профиль · лист 8-4","note":"Jx 4,62 · Jy 1,95 см⁴ · S 198,512 мм²"},
{"sku":"4542","source":"DORA · 45 · стр. 10","mass":"0,278","name":"Профиль 45","note":"Jx 0,23 · Jy 1,16 см⁴ · S 103,074 мм²"},
{"sku":"4570","source":"DORA · 45 · стр. 10","mass":"0,874","name":"Профиль 45","note":"Jx 3,755 · Jy 5,056 см⁴ · S 323,631 мм²"},
{"sku":"4550","source":"DORA · 45 · стр. 10","mass":"0,215","name":"Профиль 45","note":"Jx 0,34 · Jy 0,52 см⁴ · S 79,806 мм²"},
{"sku":"4553.1","source":"DORA · 45 · стр. 10","mass":"1,003","name":"Профиль 45","note":"Jx 5,16 · Jy 8,17 см⁴ · S 371,34 мм²"},
{"sku":"4551","source":"DORA · 45 · стр. 10","mass":"0,170","name":"Профиль 45","note":"Jx 0,23 · Jy 0,22 см⁴ · S 63,122 мм²"},
{"sku":"AWD65.01.02","source":"DORA · AWD 65 · стр. 12","mass":"01,02","name":"Профиль AWD 65","note":"Jx 556,15 · Jy 17,64 см⁴ · S 340,87 мм² · P 1,27 мм · хлыст 6 м"},
{"sku":"AWD65.03.04","source":"DORA · AWD 65 · стр. 12","mass":"1,43","name":"Профиль AWD 65","note":"Jx 19,99 · Jy 10,96 см⁴ · S 614,91 мм² · P 358,87 мм · хлыст 6 м"},
{"sku":"AWD65.05.06","source":"DORA · AWD 65 · стр. 12","mass":"1,64","name":"Профиль AWD 65","note":"Jx 23,34 · Jy 20,91 см⁴ · S 695,51 мм² · P 384,87 мм · хлыст 6 м"},
{"sku":"AWD65.07.08","source":"DORA · AWD 65 · стр. 12","mass":"1,50","name":"Профиль AWD 65","note":"Jx 28,65 · Jy 10,31 см⁴ · S 646,79 мм² · P 405,28 мм · хлыст 6 м"},
{"sku":"AWD65.09.10","source":"DORA · AWD 65 · стр. 12","mass":"1,65","name":"Профиль AWD 65","note":"Jx 28,65 · Jy 16,50 см⁴ · S 704,20 мм² · P 423,28 мм · хлыст 6 м"},
{"sku":"AWD65.11.12","source":"DORA · AWD 65 · стр. 13","mass":"1,87","name":"Профиль AWD 65","note":"Jx 33,26 · Jy 29,26 см⁴ · S 784,80 мм² · P 449,28 мм · хлыст 6 м"},
{"sku":"AWD65.13.02","source":"DORA · AWD 65 · стр. 13","mass":"1,40","name":"Профиль AWD 65","note":"Jx 19,66 · Jy 10,05 см⁴ · S 423,41 мм² · P 423,41 мм · хлыст 6 м"},
{"sku":"AWD65.14.04","source":"DORA · AWD 65 · стр. 13","mass":"1,56","name":"Профиль AWD 65","note":"Jx 22,31 · Jy 15,85 см⁴ · S 673,35 мм² · P 467,41 мм · хлыст 6 м"},
{"sku":"AWD65.15.06","source":"DORA · AWD 65 · стр. 13","mass":"1,78","name":"Профиль AWD 65","note":"Jx 25,92 · Jy 27,78 см⁴ · S 753,95 мм² · P 467,41 мм · хлыст 6 м"},
{"sku":"AWD65.16.17","source":"DORA · AWD 65 · стр. 13","mass":"1,66","name":"Профиль AWD 65","note":"Jx 23,48 · Jy 18,91 см⁴ · S 681,60 мм² · P 336,37 мм · хлыст 6 м"},
{"sku":"AWD65.18.19","source":"DORA · AWD 65 · стр. 14","mass":"1,66","name":"Профиль AWD 65","note":"Jx 23,14 · Jy 18,92 см⁴ · S 682,05 мм² · P 335,82 мм · хлыст 6 м"},
{"sku":"AWD65.20.21","source":"DORA · AWD 65 · стр. 14","mass":"1,88","name":"Профиль AWD 65","note":"Jx 27,32 · Jy 32,82 см⁴ · S 764,33 мм² · P 408,82 мм · хлыст 6 м"},
{"sku":"AWD65.22.23","source":"DORA · AWD 65 · стр. 14","mass":"1,88","name":"Профиль AWD 65","note":"Jx 28,73 · Jy 32,85 см⁴ · S 764,68 мм² · P 409,36 мм · хлыст 6 м"},
{"sku":"AWD65.24.25","source":"DORA · AWD 65 · стр. 14","mass":"7,20","name":"Адаптер оконной рамы AWD65.01.02 · лист 6-3","note":"Jx 509,84 · Jy 14,66 см⁴ · S 253,33 мм² · P 1,20 мм · хлыст 6 м"},
{"sku":"AWD65.01.27","source":"DORA · AWD 65 · стр. 14","mass":"1,61","name":"Профиль AWD 65","note":"Jx 13,05 · Jy 23,14 см⁴ · S 635,52 мм² · P 217,14 мм · хлыст 6 м"},
{"sku":"AWD65.02.29","source":"DORA · AWD 65 · стр. 15","mass":"1,73","name":"Профиль AWD 65","note":"Jx 30,29 · Jy 30,29 см⁴ · S 706,11 мм² · P 343,67 мм · хлыст 6 м"},
{"sku":"AWD65.30.31","source":"DORA · AWD 65 · стр. 15","mass":"30,31","name":"Профиль AWD 65","note":"Jx 544,68 · Jy 15,89 см⁴ · S 406,08 мм² · P 1,24 мм · хлыст 6 м"},
{"sku":"AWD65.32.33","source":"DORA · AWD 65 · стр. 15","mass":"1,09","name":"Профиль AWD 65","note":"Jx 11,39 · Jy 4,13 см⁴ · S 469,19 мм² · P 246,09 мм · хлыст 6 м"},
{"sku":"AWD65.34.35","source":"DORA · AWD 65 · стр. 15","mass":"1,18","name":"Профиль AWD 65","note":"Jx 12,32 · Jy 4,22 см⁴ · S 503,87 мм² · P 245,80 мм · хлыст 6 м"},
{"sku":"AWD65.36.37","source":"DORA · AWD 65 · стр. 15","mass":"0,81","name":"Профиль AWD 65","note":"Jx 0,60 · Jy 6,75 см⁴ · S 364,99 мм² · P 102,83 мм · хлыст 6 м"},
{"sku":"AWD65.46.47","source":"DORA · AWD 65 · стр. 15","mass":"1,04","name":"Профиль AWD 65","note":"Jx 1,79 · Jy 9,10 см⁴ · S 450,67 мм² · P 174,68 мм · хлыст 6 м"},
{"sku":"AWD75.038","source":"DORA · AWD 65 · стр. 16","mass":"0,25","name":"Профиль AWD 65","note":"Jx 0,68 · Jy 0,49 см⁴ · S 92,62 мм² · P 141,91 мм · хлыст 6 м"},
{"sku":"AWD75.039","source":"DORA · AWD 65 · стр. 16","mass":"0,29","name":"Профиль AWD 65","note":"Jx 0,79 · Jy 0,69 см⁴ · S 107,38 мм² · P 162,72 мм · хлыст 6 м"},
{"sku":"AWD75.040","source":"DORA · AWD 65 · стр. 16","mass":"0,309","name":"Профиль AWD 65","note":"Jx 0,84 · Jy 0,95 см⁴ · S 114,58 мм² · P 174,72 мм · хлыст 6 м"},
{"sku":"AWD75.041","source":"DORA · AWD 65 · стр. 16","mass":"0,207","name":"Профиль AWD 65","note":"Jx 0,59 · Jy 0,11 см⁴ · S 76,59 мм² · P 94,87 мм · хлыст 6 м"},
{"sku":"AWD75.042","source":"DORA · AWD 65 · стр. 16","mass":"0,21","name":"Профиль AWD 65","note":"Jx 0,11 · Jy 0,23 см⁴ · S 78,49 мм² · P 79,55 мм · хлыст 6 м"},
{"sku":"AWD75.043","source":"DORA · AWD 65 · стр. 16","mass":"0,546","name":"Профиль AWD 65","note":"Jx 4,42 · Jy 0,19 см⁴ · S 202,16 мм² · P 145,40 мм · хлыст 6 м"},
{"sku":"AWD75.044","source":"DORA · AWD 65 · стр. 16","mass":"0,99","name":"Профиль AWD 65","note":"Jx 7,79 · Jy 0,96 см⁴ · S 366,77 мм² · P 145,40 мм · хлыст 6 м"},
{"sku":"AWD75.045","source":"DORA · AWD 65 · стр. 16","mass":"0,14","name":"Адаптер порога","note":"Jx 0,06 · Jy 0,18 см⁴ · S 51,71 мм² · P 79,54 мм · хлыст 6 м"},
{"sku":"75.51-98","source":"DORA · AWD 65 · стр. 17","mass":"4,002","name":"Профиль AWD 65","note":"Jx 84,11 · Jy 84,11 см⁴ · S 1482,19 мм² · P 367,72 мм · хлыст 6 м"},
{"sku":"75.50-98","source":"DORA · AWD 65 · стр. 17","mass":"3,703","name":"Профиль AWD 65","note":"Jx 72,07 · Jy 72,07 см⁴ · S 1371,64 мм² · P 357,28 мм · хлыст 6 м"},
{"sku":"75.50-97","source":"DORA · AWD 65 · стр. 17","mass":"3,469","name":"Профиль AWD 65","note":"Jx 63,72 · Jy 63,72 см⁴ · S 1284,83 мм² · P 349,11 мм · хлыст 6 м"},
{"sku":"75.20-93","source":"DORA · AWD 65 · стр. 17","mass":"3,388","name":"Профиль AWD 65","note":"Jx 58,59 · Jy 58,59 см⁴ · S 1255,15 мм² · P 320,43 мм · хлыст 6 м"},
{"sku":"75.20-94","source":"DORA · AWD 65 · стр. 17","mass":"3,259","name":"Профиль AWD 65","note":"Jx 53,52 · Jy 53,52 см⁴ · S 1207,03 мм² · P 431,34 мм · хлыст 6 м"},
{"sku":"GF50.1004.XX","name":"Стойка","mass":"1,503","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 42,41 см⁴"},
{"sku":"GF50.1005.XX","name":"Стойка","mass":"1,746","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 78,19 см⁴"},
{"sku":"GF50.1006.XX","name":"Стойка","mass":"1,982","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 131,65 см⁴"},
{"sku":"GF50.1007.XX","name":"Стойка","mass":"2,109","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 177,57 см⁴"},
{"sku":"GF50.1008.XX","name":"Стойка","mass":"2,328","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 231,1 см⁴"},
{"sku":"GF50.1009.XX","name":"Стойка","mass":"2,6","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 288,34 см⁴"},
{"sku":"GF50.1011.XX","name":"Стойка","mass":"2,9","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 381,17 см⁴"},
{"sku":"GF50.1013.XX","name":"Стойка","mass":"3,311","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 520,06 см⁴"},
{"sku":"GF50.1014.XX","name":"Стойка","mass":"3,6","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 623,62 см⁴"},
{"sku":"GF50.1016.XX","name":"Стойка","mass":"3,714","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 707,98 см⁴"},
{"sku":"GF50.1017.XX","name":"Стойка","mass":"4","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 885,96 см⁴"},
{"sku":"GF50.2001.XX","name":"Ригель","mass":"0,59","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 5,79 см⁴"},
{"sku":"GF50.2002.XX","name":"Ригель","mass":"0,924","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 4,08 см⁴"},
{"sku":"GF50.2003.XX","name":"Ригель","mass":"1,188","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 15,76 см⁴"},
{"sku":"GF50.2004.XX","name":"Ригель","mass":"1,457","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 42,02 см⁴"},
{"sku":"GF50.2005.XX","name":"Ригель","mass":"1,627","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 74,39 см⁴"},
{"sku":"GF50.2006.XX","name":"Ригель","mass":"1,826","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 121,13 см⁴"},
{"sku":"GF50.2007.XX","name":"Ригель","mass":"1,993","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 168,47 см⁴"},
{"sku":"GF50.2008.XX","name":"Ригель","mass":"2,14","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 204,15 см⁴"},
{"sku":"GF50.2009.XX","name":"Ригель","mass":"2,359","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 247,02 см⁴"},
{"sku":"GF50.2010.XX","name":"Ригель","mass":"2,072","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 213,01 см⁴"},
{"sku":"GF50.2011.XX","name":"Ригель","mass":"2,444","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 298,21 см⁴"},
{"sku":"GF50.2012.XX","name":"Ригель","mass":"2,597","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 318,76 см⁴"},
{"sku":"GF50.2013.XX","name":"Ригель","mass":"2,889","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 428,79 см⁴"},
{"sku":"GF50.2014.XX","name":"Ригель","mass":"2,775","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 438,09 см⁴"},
{"sku":"GF50.2015.XX","name":"Ригель","mass":"3,048","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 523,55 см⁴"},
{"sku":"GF50.2016.XX","name":"Ригель","mass":"3,158","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 593,4 см⁴"},
{"sku":"GF50.2017.XX","name":"Ригель","mass":"3,45","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":"J 753,41 см⁴"},
{"sku":"GF50.3004.00","name":"Соединитель стойки","mass":"1,573","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.3005.00","name":"Соединитель стойки","mass":"1,854","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.3006.00","name":"Соединитель стойки","mass":"2,132","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.3007.00","name":"Соединитель стойки","mass":"2,345","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.3008.00","name":"Соединитель стойки","mass":"2,472","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.3009.00","name":"Соединитель стойки","mass":"2,605","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.3011.00","name":"Соединитель стойки","mass":"2,807","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.3013.00","name":"Соединитель стойки","mass":"2,991","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.3014.00","name":"Соединитель стойки","mass":"3,218","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.3016.00","name":"Соединитель стойки","mass":"3,765","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.3017.00","name":"Соединитель стойки","mass":"3,958","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.4001.00","name":"Закладная","mass":"1,137","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.4002.00","name":"Закладная","mass":"1,253","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.4003.00","name":"Закладная","mass":"6,657","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.4004.00","name":"Закладная","mass":"1,746","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6101.00","name":"Прижим","mass":"0,332","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6102.00","name":"Прижим","mass":"0,516","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6201.XX","name":"Крышка","mass":"0,252","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6202.XX","name":"Крышка","mass":"0,301","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6203.XX","name":"Крышка","mass":"0,343","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6204.XX","name":"Крышка","mass":"0,369","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6205.XX","name":"Крышка","mass":"0,397","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6206.XX","name":"Крышка","mass":"0,411","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6207.XX","name":"Крышка","mass":"0,366","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6208.XX","name":"Крышка","mass":"0,652","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6209.XX","name":"Крышка","mass":"0,816","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6210.XX","name":"Крышка","mass":"1,143","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6211.XX","name":"Крышка","mass":"1,369","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6212.XX","name":"Крышка","mass":"2,319","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6213.XX","name":"Крышка","mass":"1,239","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6214.XX","name":"Крышка","mass":"1,806","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6215.XX","name":"Крышка","mass":"2,495","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6216.XX","name":"Крышка","mass":"2,566","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.6217.XX","name":"Крышка","mass":"2,858","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5001.00","name":"Опора","mass":"0,164","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5002.00","name":"Опора","mass":"0,201","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5003.00","name":"Опора","mass":"0,241","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5004.00","name":"Опора","mass":"0,272","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5005.00","name":"Опора","mass":"0,309","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5006.00","name":"Опора","mass":"0,49","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5007.00","name":"Опора","mass":"0,536","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5008.00","name":"Опора","mass":"0,601","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5009.00","name":"Опора","mass":"0,658","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5102.00","name":"Усиленная опора","mass":"1,338","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5103.00","name":"Усиленная опора","mass":"1,469","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5104.00","name":"Усиленная опора","mass":"1,65","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5105.00","name":"Усиленная опора","mass":"1,778","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5106.00","name":"Усиленная опора","mass":"1,905","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5111.00","name":"Усиленная опора","mass":"0,576","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5112.00","name":"Усиленная опора","mass":"0,723","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5113.00","name":"Усиленная опора","mass":"0,816","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5114.00","name":"Усиленная опора","mass":"0,964","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5115.00","name":"Усиленная опора","mass":"1,055","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5116.00","name":"Усиленная опора","mass":"1,16","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5401.XX","name":"Профиль по листам 3-19…3-24","mass":"0,079","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5402.XX","name":"Профиль по листам 3-19…3-24","mass":"0,125","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5403.XX","name":"Профиль по листам 3-19…3-24","mass":"0,181","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5404.XX","name":"Профиль по листам 3-19…3-24","mass":"0,215","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5405.XX","name":"Профиль по листам 3-19…3-24","mass":"0,249","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5406.XX","name":"Профиль по листам 3-19…3-24","mass":"0,309","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5511.XX","name":"Профиль по листам 3-19…3-24","mass":"0,147","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5512.XX","name":"Профиль по листам 3-19…3-24","mass":"0,153","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5513.XX","name":"Профиль по листам 3-19…3-24","mass":"0,159","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5514.XX","name":"Профиль по листам 3-19…3-24","mass":"0,167","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5521.XX","name":"Профиль по листам 3-19…3-24","mass":"0,434","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5522.XX","name":"Профиль по листам 3-19…3-24","mass":"0,479","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5523.XX","name":"Профиль по листам 3-19…3-24","mass":"0,516","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5524.XX","name":"Профиль по листам 3-19…3-24","mass":"0,641","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.5531.XX","name":"Профиль по листам 3-19…3-24","mass":"0,927","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.8001.00","name":"Крепление","mass":"0,397","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.8002.00","name":"Крепление","mass":"0,232","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.8101.00","name":"Крепление","mass":"5,029","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.8102.00","name":"Крепление","mass":"1,656","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.8103.00","name":"Крепление","mass":"2,37","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.8201.00","name":"Крепление","mass":"1,341","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""},
{"sku":"GF50.8202.00","name":"Крепление","mass":"0,374","source":"DORA · база GF50 · предварительно, сверить по оригиналу","note":""}
];
const byCode=new Map(sectionCatalog.filter(r=>!r.conflict).map(r=>[r.sku,r]));
export function sectionInfo(sku){return byCode.get(sku)}
export function sectionDetails(r){
  if(!r)return '';
  return [r.dims && r.dims.replace('x',' × ').replaceAll('.',',')+' мм',r.wall && 'стенка '+r.wall+' мм',r.mass+' кг/м',r.note,r.source].filter(Boolean).join(' · ');
}
export function referenceImage(r){
  if(!r || r.conflict)return '';
  if(shapes.has(r.sku)||sections.has(r.sku)||r.analog)return materialPhoto(r.sku,true).src;
  return '';
}
