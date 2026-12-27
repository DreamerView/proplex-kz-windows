/**
 * Накладная регулируемая дверная петля ПВХ: на раме — высокая планка с нижним стаканом оси, на створке — верхний стакан
 * с широким флажком. Одна форма для чертежа, 3D и «Живого» вида. Размеры — для рисунка (мм), в расчёт не идут.
 * Без Vue: этим же модулем пользуется проверка tests/door-hinge.mjs.
 */
export const DOOR_HINGE = {
  H: 118,       // высота петли: два стакана оси, один над другим
  R: 11,        // радиус стакана оси
  plateW: 19,   // планка на раме: ширина от стакана в сторону рамы
  plateT: 8,    // …и толщина над лицом рамы
  flagW: 72,    // флажок на створке: длина от оси
  flagT: 10,    // …и толщина над лицом створки
};

/** Такая петля — у распашной двери ПВХ: вертикальная, без своего вида по позициям (k — алюминиевые петли). */
export function isDoorHinge(g, c, h) {
  return !!h && g?.material !== 'alu' && String(c?.type || '').startsWith('door') && h.o !== 'h' && !h.k;
}

/**
 * Петля на плоскости. s — видимый контур створки, h — петля ({ x, y }).
 * ax — ось (кромка створки со стороны петель), dir: +1 — створка справа от оси, −1 — слева.
 * Части: plate — планка на раме, lower — нижний стакан (рама), upper — верхний стакан (створка), flag — флажок на створке.
 */
export function doorHingeShape(s, h) {
  const { H, R, plateW, flagW } = DOOR_HINGE;
  const left = h.x < s.x + s.w / 2, ax = left ? s.x : s.x + s.w, dir = left ? 1 : -1, y0 = h.y - H / 2;
  const span = (a, b) => ({ x: Math.min(a, b), w: Math.abs(b - a) });
  return {
    ax, dir, y0, h: H, r: R,
    plate: { ...span(ax - dir * (R + plateW), ax - dir * (R - 3)), y: y0, h: H },
    lower: { x: ax - R, w: 2 * R, y: y0 + H / 2, h: H / 2 },
    upper: { x: ax - R, w: 2 * R, y: y0, h: H / 2 },
    flag: { ...span(ax, ax + dir * flagW), y: y0 + 3, h: H / 2 - 6 },
  };
}

// Общая геометрия для SVG, CSS 3D и WebGL. Карты и втулки
// привязаны отдельно к раме и полотну. k — исполнение из каталога.
export function isSurfaceDoorHinge(g,c,h) {
  return !!h && !!c?.type?.startsWith('door') && h.o!=='h' &&
    !c.no_hw && !c.hw_codes?.includes('hidden_hinge');
}
export function fittingShape(g,s,h){
  const a=doorHingeShape(s,h), {ax,dir}=a, alu=g?.material==='alu';
  const kind=String(h.k || (alu?'3':'flag'));
  const sections=[], plates=[];
  const flag=kind==='flag', slim=kind==='g', short=kind==='s';
  const height=flag?a.h:slim?164:short?104:kind==='2'?110:150;
  const count=kind==='3'||slim?3:2, step=height/count;
  const plate=(moving,y,len,width,from,d)=>{
    const sign=moving?dir:-dir;
    const x=ax+sign*from;
    plates.push({moving,x:sign>0?x:x-width,y,w:width,h:len,d});
  };
  const y0=h.y-height/2;
  if(flag){
    plates.push({...a.plate,moving:false,d:6},{...a.flag,moving:true,d:DOOR_HINGE.flagT});
  }
  for(let i=0;i<count;i++){
    const moving=count===3?i===1:i===0;
    const y=y0+i*step;
    sections.push({moving,y:y+.9,h:step-1.8});
    if(!flag)plate(moving,y+2,step-4,slim?16:short?23:moving?46:32,4,slim?6:9);
  }
  const title=flag?'ПВХ · накладная дверная петля':(alu?'Алюминий':'ПВХ')+' · '+(slim?'петлевая группа':short?'компактная петля':count+'-секционная дверная петля');
  return {ax,dir,y0,h:height,r:a.r,plates,sections,title};
}
export function fittingSvg(shape,fill,grad,moving){
  const col=/^#[0-9a-f]{6}$/i.test(fill||'')?fill:'#f4f5f7';
  const {ax,r}=shape;
  const rect=(x,y,w,h,rx,c,cls='hinge')=>'<rect x="'+n1(x)+'" y="'+n1(y)+'" width="'+n1(w)+'" height="'+n1(h)+'" rx="'+rx+'" fill="'+c+'" class="'+cls+'"/>';
  let svg='<title>'+shape.title+'</title>';
  for(const p of shape.plates.filter(p=>p.moving===moving)){
    svg+=rect(p.x,p.y,p.w,p.h,5,col);
    svg+=rect(p.x+3,p.y+3,p.w-6,p.h-6,3,'none','hinge-split');
    svg+=rect(p.x+4,p.y+4,p.w-8,2,1,'#ffffff60','hinge-sh');
  }
  for(const b of shape.sections.filter(b=>b.moving===moving)){
    svg+=rect(ax-r,b.y,2*r,b.h,3,col);
    if(grad)svg+=rect(ax-r,b.y,2*r,b.h,3,'url(#'+grad+')','hinge-sh');
  }
  return svg;
}

const n1 = (v) => Math.round(v * 10) / 10;

/**
 * Рисунок петли для чертежа (SVG-строка). fill — цвет накладок (#RRGGBB), grad — id градиента «цилиндр» (или пусто).
 * Классы hinge / hinge-sh / hinge-split — те же, что у оконной петли.
 */
export function doorHingeSvg(shape, fill, grad = '') {
  const col = /^#[0-9a-f]{6}$/i.test(fill || '') ? fill : '#f4f5f7';
  const { plate: p, flag: f, ax, dir, y0, h, r } = shape;
  const far = dir > 0 ? f.x + f.w : f.x, cr = 9;
  // Флажок: у оси — прямой край (уходит под стакан), дальний край скруглён
  const flag = `M${n1(ax)} ${n1(f.y)}H${n1(far - dir * cr)}Q${n1(far)} ${n1(f.y)} ${n1(far)} ${n1(f.y + cr)}V${n1(f.y + f.h - cr)}`
    + `Q${n1(far)} ${n1(f.y + f.h)} ${n1(far - dir * cr)} ${n1(f.y + f.h)}H${n1(ax)}Z`;
  const capX = Math.min(ax + dir * (r + 5), far - dir * 6), capW = Math.abs(far - dir * 6 - (ax + dir * (r + 5)));
  return `<rect x="${n1(p.x)}" y="${n1(p.y)}" width="${n1(p.w)}" height="${n1(p.h)}" rx="3" fill="${col}" class="hinge"/>`
    + `<path d="${flag}" fill="${col}" class="hinge"/>`
    + `<rect x="${n1(capX)}" y="${n1(f.y + 6)}" width="${n1(capW)}" height="${n1(f.h - 12)}" rx="4" fill="none" class="hinge-split"/>`
    + `<rect x="${n1(ax - r)}" y="${n1(y0)}" width="${2 * r}" height="${h}" rx="5" fill="${col}" class="hinge"/>`
    + (grad ? `<rect x="${n1(ax - r)}" y="${n1(y0)}" width="${2 * r}" height="${h}" rx="5" fill="url(#${grad})" class="hinge-sh"/>` : '')
    + `<line x1="${n1(ax - r + 1)}" y1="${n1(y0 + h / 2)}" x2="${n1(ax + r - 1)}" y2="${n1(y0 + h / 2)}" class="hinge-split"/>`
    + '<title>Петля дверная накладная: планка на раме, флажок на створке</title>';
}
