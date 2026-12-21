/**
 * Каталог шаблонов алюминия (окно «Алюминий — каталог» в конструкторе): двери, окна и витражи, раздвижные, фасад.
 * Шаблон — та же запись, что в construction.js (TEMPLATES): размер и дерево деления. Дверные комплектации (DOOR_SETS) —
 * набор позиций из «Фурнитуры алюминия»: позиция ищется по виду (door_hinge…) и началу названия; нет в справочнике — пропускается.
 */
const cell = (sash = 'fixed', extra = {}) => ({ sash, ...extra });
const split = (dir, children, sizes = []) => ({ split: dir, sizes, children });
// Двустворчатая (штульп): активная — правая (ручка, замок), пассивная — левая (шпингалеты верх + низ); inn — открывание внутрь
const pair = (l, r, inn = false) => ({ ...split('v', [cell(inn ? 'door_in_l' : 'door_out_l'), cell(inn ? 'door_in_r' : 'door_out_r')], [l, r]), shtulp: true, shtulp_active: 1 });

export const ALU_GROUPS = [
  { id: 'door', name: 'Двери' }, { id: 'window', name: 'Окна и витражи' }, { id: 'slide', name: 'Раздвижные' }, { id: 'facade', name: 'Фасад' },
];
// Размеры от левой и верхней кромок. Входные проёмы оставляем без заполнения.
function facade(id,name,widths,heights,entrances=[]){
  const sum=xs=>xs.reduce((a,b)=>a+b,0);
  return {id,group:'facade',kind:'facade',name,w:sum(widths),h:sum(heights),
    note:entrances.length?'проём без заполнения · дверь отдельно':'сквозные стойки · ригели между стойками',
    root:()=>split('v', widths.map((_,i)=>split('h',heights.map((_,j)=>
      cell(entrances.includes(i)&&j===heights.length-1?'void':'fixed')),[...heights])),[...widths])};
}

export const ALU_TEMPLATES = [
  { id: 'ad1', group: 'door', kind: 'door', name: 'Одностворчатая', note: 'полотно на всю раму', w: 1000, h: 2200, root: () => cell('door_out_r') },
  { id: 'ad1t', group: 'door', kind: 'door', name: 'С фрамугой', note: 'глухая фрамуга сверху', w: 1000, h: 2700, root: () => split('h', [cell('fixed'), cell('door_out_r')], [500, 2200]) },
  { id: 'ad1s', group: 'door', kind: 'door', name: 'С боковой частью', note: 'глухая часть слева', w: 1500, h: 2200, root: () => split('v', [cell('fixed'), cell('door_out_r')], [500, 1000]) },
  { id: 'ad1s2', group: 'door', kind: 'door', name: 'С двумя боковыми', note: 'глухие части с обеих сторон', w: 2000, h: 2200, root: () => split('v', [cell('fixed'), cell('door_out_r'), cell('fixed')], [500, 1000, 500]) },
  { id: 'ad1st', group: 'door', kind: 'door', name: 'Боковая часть и фрамуга', note: 'фрамуга на всю ширину', w: 1500, h: 2700,
    root: () => split('h', [cell('fixed'), split('v', [cell('fixed'), cell('door_out_r')], [500, 1000])], [500, 2200]) },
  { id: 'ad1p', group: 'door', kind: 'door', name: 'Портал: дверь, две боковые, фрамуга', note: 'входная группа', w: 2000, h: 2700,
    root: () => split('h', [cell('fixed'), split('v', [cell('fixed'), cell('door_out_r'), cell('fixed')], [500, 1000, 500])], [500, 2200]) },
  { id: 'ad2', group: 'door', kind: 'door', name: 'Двустворчатая', note: 'штульп, створки равные', w: 1600, h: 2200, root: () => pair(800, 800) },
  { id: 'ad2u', group: 'door', kind: 'door', name: 'Полуторная', note: 'штульп, узкая и рабочая створки', w: 1400, h: 2200, root: () => pair(500, 900) },
  { id: 'ad2in', group: 'door', kind: 'door', name: 'Двустворчатая внутрь', note: 'штульп, створки равные, открывание внутрь', w: 1600, h: 2200, root: () => pair(800, 800, true) },
  { id: 'ad2uin', group: 'door', kind: 'door', name: 'Полуторная внутрь', note: 'штульп, узкая и рабочая, открывание внутрь', w: 1400, h: 2200, root: () => pair(500, 900, true) },
  { id: 'ad2t', group: 'door', kind: 'door', name: 'Двустворчатая с фрамугой', note: 'штульп, глухая фрамуга', w: 1600, h: 2700, root: () => split('h', [cell('fixed'), pair(800, 800)], [500, 2200]) },
  { id: 'ad2p', group: 'door', kind: 'door', name: 'Портал: двустворчатая, боковые, фрамуга', note: 'широкая входная группа', w: 2800, h: 2700,
    root: () => split('h', [cell('fixed'), split('v', [cell('fixed'), pair(800, 800), cell('fixed')], [600, 1600, 600])], [500, 2200]) },

  {id:'awCross',group:'window',name:'Четыре глухих поля',note:'цельная стойка, два встречных торца',w:1800,h:1800,
    root:()=>split('v',[0,1].map(()=>split('h',[cell(),cell()],[900,900])),[900,900])},
  {id:'awLobby',group:'window',name:'Тамбур · центральная рама',note:'две цельные стойки, пояс на 800 мм',w:3390,h:2100,
    root:()=>split('v',[0,1,2].map(()=>split('h',[cell(),cell()],[1300,800])),[1050,1290,1050])},
  { id: 'aw1', group: 'window', name: 'Глухое', note: 'четыре угла рамы', w: 1000, h: 1200, root: () => cell('fixed') },
  { id: 'aw2', group: 'window', name: 'Поворотно-откидное', note: 'одна створка', w: 800, h: 1300, root: () => cell('tilt_turn_r') },
  { id: 'aw3', group: 'window', name: 'Глухое и створка', note: 'два Т-стыка', w: 1300, h: 1400, root: () => split('v', [cell('fixed'), cell('tilt_turn_r')]) },
  { id: 'aw4', group: 'window', name: 'Две створки', note: 'через импост', w: 1400, h: 1400, root: () => split('v', [cell('turn_l'), cell('tilt_turn_r')]) },
  { id: 'aw5', group: 'window', name: 'Трёхстворчатое', note: 'середина глухая', w: 2100, h: 1400, root: () => split('v', [cell('tilt_turn_l'), cell('fixed'), cell('tilt_turn_r')]) },
  { id: 'aw6', group: 'window', name: 'С откидной фрамугой', note: '', w: 1300, h: 2000, root: () => split('h', [cell('tilt'), split('v', [cell('fixed'), cell('tilt_turn_r')])], [500, 1500]) },
  {id:'awNarrow',group:'window',name:'Витраж глухой, 5 секций',note:'шаг 600 мм · четыре импоста, восемь торцов',w:3000,h:2000,
    root:()=>split('v',Array.from({length:5},()=>cell()),Array(5).fill(600))},
  { id: 'aw7', group: 'window', name: 'Витраж глухой, 3 секции', note: '', w: 3000, h: 2000, root: () => split('v', [cell('fixed'), cell('fixed'), cell('fixed')]) },
  { id: 'aw8', group: 'window', name: 'Витраж 3 × 2 со створкой', note: 'створка в средней секции', w: 3000, h: 2400,
    root: () => split('v', [split('h', [cell('fixed'), cell('fixed')], [800, 1600]), split('h', [cell('fixed'), cell('tilt_turn_r')], [800, 1600]), split('h', [cell('fixed'), cell('fixed')], [800, 1600])]) },

  { id: 'as2', group: 'slide', name: 'Раздвижная, 2 створки', note: '', w: 2000, h: 2200, root: () => split('v', [cell('slide_r'), cell('slide_l')]) },
  { id: 'as3', group: 'slide', name: 'Раздвижная, 3 створки', note: '', w: 3000, h: 2200, root: () => split('v', [cell('slide_r'), cell('slide_l'), cell('slide_l')]) },
  // Глухие окна по бокам раздвижки — отдельными блоками своей (оконной) системы, через соединитель (ConstructorView.applyAlu)
  { id: 'as2f', group: 'slide', name: 'Раздвижная 2 створки + глухие по бокам', note: 'три блока через соединитель', w: 4000, h: 2200, sideFixed: true,
    root: () => ({ split: 'v', join: true, sizes: [1000, 2000, 1000], children: [cell(), split('v', [cell('slide_r'), cell('slide_l')]), cell()] }) },
  { id: 'as4', group: 'slide', name: 'Раздвижная, 4 створки', note: 'сходятся в середине', w: 4000, h: 2200, root: () => split('v', [cell('slide_r'), cell('slide_l'), cell('slide_r'), cell('slide_l')]) },

  facade('afTest','Витрина 3 × 2',[1100,1150,1100],[850,1250]),
  facade('af22','Узкий фасад 2 × 2',[1100,1100],[800,2000]),
  facade('af33','Квадратная сетка 3 × 3',[1200,1200,1200],[1200,1200,1200]),
  facade('af42','Витрина с верхним рядом',[1000,1500,1500,1000],[700,2100]),
  facade('af53','Фасад с нижним поясом',[1200,1200,1200,1200,1200],[800,1800,700]),
  facade('af64','Сетка 6 × 4',Array(6).fill(1250),Array(4).fill(1200)),
  facade('af83','Панорама 8 × 3',Array(8).fill(1250),[1200,1500,1200]),
  facade('af12x3','Длинный фасад 16 м',[1500,...Array(10).fill(1300),1500],[1500,1500,1500]),
  facade('afLeft','Вход слева',[1150,1300,1300,1300],[900,2200],[0]),
  facade('afRight','Вход справа',[1300,1300,1300,1150],[900,2200],[3]),
  facade('afWide','Широкий вход по центру',[1050,1050,1850,1050,1050],[850,2250],[2]),
  facade('afTwin','Два входа',[1200,1100,1300,1300,1100,1200],[900,2200],[1,4]),
  { id: 'af32', group: 'facade', kind: 'facade', name: 'Фасад 3 × 2', note: '', w: 3900, h: 3300, root: () => split('v', [0, 1, 2].map(() => split('h', [cell('fixed'), cell('fixed')], [950, 2350]))) },
  { id: 'af43', group: 'facade', kind: 'facade', name: 'Фасад 4 × 3', note: '', w: 5200, h: 4500, root: () => split('v', [0, 1, 2, 3].map(() => split('h', [cell('fixed'), cell('fixed'), cell('fixed')]))) },
  { id: 'afd', group: 'facade', kind: 'facade', name: 'Фасад с проёмом под дверь', note: 'дверь — отдельным изделием', w: 3900, h: 3300,
    root: () => split('v', [split('h', [cell('fixed'), cell('fixed')], [950, 2350]), split('h', [cell('fixed'), cell('void')], [950, 2350]), split('h', [cell('fixed'), cell('fixed')], [950, 2350])]) },
];

/** Дверные комплектации: parts — [вид позиции, начало названия, количество]; пусто — комплект фурнитуры одной строкой. */
export const DOOR_SETS = [
  { id: 'kit', name: 'Комплект', note: 'фурнитура двери одной строкой — комплектом', parts: [] },
  { id: 'lever', name: 'Нажимной гарнитур', note: 'ручка с двух сторон, замок с защёлкой',
    parts: [['hinge', 'Петля дверная двухсекционная', 3], ['handle', 'Нажимной гарнитур', 1], ['lock', 'Замок с защёлкой', 1], ['cyl', 'Цилиндр ключ — ключ', 1], ['strike', 'Ответная планка замка', 1]] },
  ...[500, 1000, 1500, 2000].map((mm) => ({ id: 'pull' + mm, name: `Ручка-скоба ${mm} мм`, note: 'скоба с двух сторон, замок с роликом',
    parts: [['hinge', 'Петля дверная трёхсекционная', 3], ['handle', `Ручка-скоба ${mm} мм`, 1], ['lock', 'Замок с роликом', 1], ['cyl', 'Цилиндр ключ — вертушка', 1], ['strike', 'Ответная планка замка', 1]] })),
  ...[500, 1000].map((mm) => ({ id: 'arc' + mm, name: `Скоба дугой ${mm} мм`, note: 'скоба дугой с двух сторон, замок с роликом',
    parts: [['hinge', 'Петля дверная трёхсекционная', 3], ['handle', `Ручка-скоба дугой ${mm} мм`, 1], ['lock', 'Замок с роликом', 1], ['cyl', 'Цилиндр ключ — вертушка', 1], ['strike', 'Ответная планка замка', 1]] })),
  { id: 'multi', name: 'Многозапорный замок', note: 'нажимной гарнитур, запирание в нескольких точках',
    parts: [['hinge', 'Петля дверная трёхсекционная', 3], ['handle', 'Нажимной гарнитур', 1], ['lock', 'Замок многозапорный', 1], ['cyl', 'Цилиндр ключ — вертушка', 1], ['strike', 'Ответная планка многозапорного', 1]] },
];
/** Позиции комплектации по справочнику: [{ k, name, qty, row|null }]. */
export function doorSetRows(set, kits) {
  return set.parts.map(([k, name, qty]) => ({ k, name, qty, row: (kits || []).find((x) => x.opening === 'door_' + k && String(x.name).startsWith(name)) || null }));
}

export function doraDoors(code){
  const single=(id,note,inward=false)=>({id,name:inward?'Одна внутрь':'Одна наружу',note,w:1000,h:2100,root:()=>cell(inward?'door_in_r':'door_out_r')});
  const top=(id,note,inward=false)=>({id,name:inward?'Две внутрь с фрамугой':'Две наружу с фрамугой',note,w:1600,h:2500,root:()=>split('h',[cell(),pair(800,800,inward)],[400,2100])});
  let list;
  if(/^GOLD-45-[DW]$/.test(code))list=[single('gold82','8-2 · 4510 + 4581'),top('gold84','8-4 · разворот 4512 · порог 2049')];
  if(/^DORO-CS45(-D)?$/.test(code))list=[single('cs92','9-2 · CS45.05 + порог с CS45.13'),top('cs97','9-7 · T · CS45.10 + CS45.05'),top('cs98','9-8 · Z · CS45.11 + CS45.06',true)];
  if(/^DORO-AWD65-/.test(code))list=[single('awd62','6-2 · Т · 16.17 + 20.21'),single('awd61','6-1 · Z · 18.19 + 22.23',true)];
  return list?.map(t=>({...t,kind:'door',group:'door'}))||null;
}
