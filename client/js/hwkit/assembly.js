/**
 * Схема сборки фурнитуры одной створки — как в каталоге: детали створки разнесены вокруг её контура,
 * ответные части рамы — ещё дальше, у каждой детали номер, в середине створки — список.
 *
 * Детали берутся из parts.js в своём «каноническом» виде (деталь створки — как на верхней стороне,
 * цапфами наружу; угловая — как правый верхний угол) и ставятся на свою сторону поворотом.
 */
import {pinLabel} from './cond.js';
import { partScene, PART, keeperLook, agbLook } from './parts.js';

// VHS SK, листы 20–37. Координаты цапф задаёт расчёт, а не масштаб рисунка.
function vhsScene(key, o) {
  const {sku='', L, La, Lb} = o;
  const metal = '#c2cbd1', dark = '#536574';
  const rect = (x,y,w,h,f=metal) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${f}"/>`;
  const dot = (x,y,r=2,f='#fff') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  const path = (d,f=metal) => `<path d="${d}" fill="${f}"/>`;
  const scene = (b,body,cams=[]) => ({b,cams,svg:()=>`<g stroke="#364754" stroke-width="1.15" stroke-linejoin="round">${body}</g>`});
  const roller = x => rect(x-5,-14,10,11,metal)+path(`M${x-3} -12v7`,'none');
  const mushroom = x => rect(x-3,-13,6,10,dark)+rect(x-7,-16,14,5);
  const straight = body => scene([0,-17,L+10,24],body+o.cams.map(roller).join(''),o.cams.map(x=>({x,kind:'roller'})));
  if (/^VAK(?:-|$)/.test(sku) && L) {
    return straight(rect(0,-3,L,7)+rect(0,3,L-6,4,dark)+rect(0,-5,5,23)+rect(L-23,4,22,6)+dot(16,0)+dot(L-32,0));
  }
  if (/^VMK-/.test(sku) && L) {
    // VHS, лист 24. Шарнир и две тяги, каретка, регулировка, отогнутый конец.
    const a=L*.58,b=L*.77,lift=Math.min(41,L*.095), end=L+6;
    const rivet=(x,y)=>dot(x,y,4.2,dark)+dot(x,y,2.35,'#eef2f4');
    const rail=rect(0,-5,L,10)+rect(3,4,L-6,2,dark)+[.11,.29,.44].map(t=>rect(t*L,-2,Math.min(21,L*.09),4,'#f7fafc')).join('');
    const runner=rect(a-12,-7,b-a+22,14,'#9daeb9')+rect(a-8,-3,b-a+12,6,'#eef2f4')
      +rect(.81*L,-3,.14*L,6,dark)+rect(.86*L-9,-9,18,18)+dot(.86*L,0,4,dark)+path('M'+(.86*L-3)+' 0h6','none');
    const joint=a+(end-a)*.34;
    const arms=path(`M${b-2} 5 L${joint-4} ${-lift*.34+4} l4 -10 L${b+5} -5 l-1 9Z`,'#a4b4bf')
      +path(`M${a-5} -5L${end-3} ${-lift-7}q6 0 6 5v25h-6v-17L${a+1} 6q-10 -2 -6 -11Z`,'#e0e6ea')
      +rivet(a,0)+rivet(b,0)+rivet(joint,-lift*.34)+dot(end-17,-lift+1,2.7)+dot(end-29,-lift+3,2.7)
      +rect(end-10,-lift-4,4,5,dark)+rect(L-3,0,4,13);
    return scene([0,-lift-9,L+11,16],rail+runner+arms+o.cams.map(roller).join(''),o.cams.map(x=>({x,kind:'roller'})));
  }
  if (/^V(?:GR|IG|TA)-/.test(sku) && L) {
    const c=o.c??L/2, z=sku.startsWith('VIG')?7.5:15;
    return straight(rect(0,-3,L,6)+rect(c-27,2,54,7,dark)
      +path(`M${c-26} 6 v${z-4} h15 l5 5 h12 l5 -5 h15 V6Z`)
      +dot(c-21.5,z-1)+dot(c+21.5,z-1)+dot(c,z,7,dark)+rect(c-3.5,z-3.5,7,7,'white'));
  }
  if (/^V(CD|OK)-/.test(sku) && La && Lb) {
    const cams=[];
    let body=path(`M-${La} -4 H-6 Q4 -4 4 6 V${Lb} H-3 V7 Q-3 3 -8 3 H-${La}Z`)
      +path(`M-${La-3} 4 H-12 Q-5 4 -5 12 V${Lb-3}`,'none')+dot(-14,0)+dot(0,14);
    for(const leg of ['a','b']) for(const d of (leg==='a'?o.ca:o.cb)){
      const gk=sku==='VCD-2'&&leg==='a';
      cams.push({leg,d,kind:gk?'mushroom':'roller'});
      body+=leg==='a'?(gk?mushroom:roller)(-d):`<g transform="rotate(90)">${roller(d)}</g>`;
    }
    return scene([-La,-16,16,Lb],body,cams);
  }
  if (/^VY-/.test(sku)) return scene([-58,-10,58,10],rect(-58,-8,116,16)+rect(-31,-5,62,10,dark)+[-49,-35,35,49].map(x=>rect(x-5,-10,10,13)+dot(x,-4)).join(''));
  if (/^VM2035-/.test(sku)) return scene([-40,-12,40,12],
    rect(-40,-12,80,24)+rect(-25,-7,50,14,dark)+rect(-21,-4,42,8,'#eef3f6')+
    [-33,33].map(x=>dot(x,-6)+dot(x,6)).join(''));
  if (/^VKK-/.test(sku)) return scene([-26,-10,26,10],
    rect(-26,-10,52,20)+path('M-25 -9H25V-4H9L5 3H-5L-9 -4H-25Z',dark)
    +rect(-21,4,42,4)+dot(0,-2,3.4));
  if (/^VKEK-/.test(sku)) return scene([-10,-28,10,28],rect(-9,-28,18,56)+dot(0,-20)+dot(0,20)+rect(-9,-8,19,16,dark));
  if (sku==='VKKE') return scene([-12,-31,12,31],path('M-11 29V-17L3 -30H11V21L4 29Z')+dot(0,19,5)+dot(3,-19,4)+rect(-10,-12,12,21,dark));
  if (sku==='VAM') return scene([-104,-6,6,70],path('M-104 -5H5V69H-5V6H-104Z')+rect(-88,-3,47,6,dark)+dot(-98,0)+dot(-21,0)+dot(0,17)+dot(0,59));
  if (/^VUM-/.test(sku)) return scene([-16,-20,16,24],rect(-16,-18,22,41)+dot(-10,-11)+dot(-10,15)+rect(1,-20,15,44,dark)+rect(5,-19,4,42));
  if (o.transomStay || sku==='VVM') return scene([-91,-39,91,8],
    rect(-68,-5,158,10)+rect(-53,-2,69,4,dark)+rect(-35,-6,23,12)+dot(-61,0,3)+dot(81,0,3)
    +path('M-28 -4L8 -22L13 -15L-23 5Z','#94a7b8')
    +path('M-90 -34Q-90 -39 -82 -38L68 -6Q76 -3 71 4L-86 -28Z','#d7e1e7')
    +dot(-83,-33,3)+dot(-24,0,3)+dot(10,-14,3)+dot(67,-1,3)+rect(-70,-32,10,3,dark));
  if(/^VABM-/.test(sku))return scene([-20,-30,19,30],rect(-19,-29,22,58)+rect(2,-22,16,44,dark)+rect(6,-20,7,40)+dot(-9,-20,3)+dot(-9,20,3)+dot(-9,0,5,dark)+rect(-11,-2,4,4,'white'));
  if(sku==='VUMF' && key==='hinge_frame_bottom')return scene([-17,-37,17,37],rect(-16,-36,21,72)+rect(0,-33,15,19,dark)+rect(0,14,15,19,dark)+rect(6,-37,4,74)+dot(-8,-26,3)+dot(-8,26,3)+dot(-8,0,3));
  if (sku==='VOBML') return scene([-45,-6,45,6],path('M-45 -6H-21L-16 0H16L21 -6H45V0H24L19 6H-19L-24 0H-45Z')+dot(-32,-3)+dot(32,-3)+dot(0,3));
  const finish=/^#[0-9a-f]{6}$/i.test(o.hex)?o.hex:'#fff';
  if (/^VKP/.test(sku) && o.upper) return scene([0,0,34,54],rect(0,0,13,52,finish)+rect(17,9,12,35,finish));
  return null;
}

function assemblyName(i) {
  const sku=String(i.sku||'').trim();
  let name=String(i.name||'').trim();
  if(sku) name=name.replace(new RegExp('(^|[\\s(·])'+sku.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=$|[\\s)·,])','gi'),'$1').replace(/\(\s*\)/g,'').replace(/^[·,\s]+|[·,\s]+$/g,'').trim();
  const size=+i.len>0?String(+i.len)+(+i.len2>0?'×'+Number(i.len2):''):'';
  if(size&&!name.includes(size+' мм')&&!name.endsWith(size))name+=' · '+(+i.len2>0?'':'L ')+size+' мм';
  else if(size&&name.endsWith(size))name+=' мм';
  if(/^VOK-/.test(sku)){
    name=name.replace(/ · [0-9]+ SK/,'');
    const l=Number(i.side==='corner_bh'?i.len2:i.len);
    if(l>0)name=name.replace(/ · [0-9]+×[0-9]+ мм/,' · L '+String(l-.5).replace('.',',')+' мм');
    if(i.side==='corner_bh')name+=' · низ от ручки';
  }
  if(/^VCD-/.test(sku))name=name.replace('передача SK','передача');
  return name+pinLabel(i);
}

const R = (n) => Math.round(n * 100) / 100;
// аффинные матрицы [a b c d e f], как у SVG matrix()
const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
const tr = (x, y) => [1, 0, 0, 1, x, y];
const rt = (deg) => { const a = (deg * Math.PI) / 180, c = Math.round(Math.cos(a) * 1e9) / 1e9, s = Math.round(Math.sin(a) * 1e9) / 1e9; return [c, s, -s, c, 0, 0]; };
const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Поворот рабочей стороной к створке: для деталей створки — наружу, для деталей рамы — внутрь. */
const OUT = { top: 0, right: 90, bottom: 180, left: -90 };
const IN = { top: 180, right: -90, bottom: 0, left: 90 };

/**
 * Типовой комплект поворотно-откидной створки. o: { W, H, hinge: 'right' | 'left' }.
 * Возвращает список установленных деталей: { key, no, side, at, L, opt } — по нему рисуется схема.
 */
export function standardKit(o = {}) {
  const W = o.W ?? 640, H = o.H ?? 1100, j = 8;
  const kit = [];
  const La = 108, Lt = 130, Ls = 62, LsB = 190;
  // сторона ручки — слева, петли — справа (зеркало для левых — потом, целиком)
  kit.push({ key: 'corner', corner: 'tl', opt: { La, Lb: La } });
  kit.push({ key: 'corner_tilt', corner: 'bl', opt: { La, Lb: Lt } });
  const dL = H - La - Lt - 2 * j;
  kit.push({ key: 'drive', side: 'left', at: La + j, L: dL, opt: { L: dL, c: La + j + dL - H / 2, cams: [70, dL - 70] } });
  const sL = W - La - Ls - 2 * j;
  kit.push({ key: 'scissors', side: 'top', at: La + j, L: sL, opt: { L: sL } });
  kit.push({ key: 'corner_stay', corner: 'tr', opt: { La: Ls, Lb: LsB } });
  const mL = W - La - j - 74;
  kit.push({ key: 'mid_lock', side: 'bottom', at: La + j, L: mL, opt: { L: mL, cams: [mL * 0.55] } });
  if (H > 800) kit.push({ key: 'mid_press', side: 'right', at: H * 0.55 - 48, L: 96, opt: { part: 'sash' } });
  // петли — группой над правым верхним углом и под правым нижним (ответные планки стоят ниже/выше их)
  kit.push({ key: 'hinge_sash_top', hinge: 'top', dx: 30, dy: -62 });
  kit.push({ key: 'pin', hinge: 'top', dx: 78, dy: -50 });
  kit.push({ key: 'hinge_frame_top', hinge: 'top', dx: 116, dy: -48 });
  kit.push({ key: 'hinge_sash_bottom', hinge: 'bottom', dx: 30, dy: 96 });
  kit.push({ key: 'hinge_frame_bottom', hinge: 'bottom', dx: 92, dy: 118 });
  return { W, H, kit };
}

/** Схема сборки: SVG и список деталей (номер, название, количество). */
export function assemblyScheme({ W, H, kit, list: given, flip = false, keepers: kdef = {}, falz = null, scale = null }, o = {}) {
  const g = 24, gf = 92;
  const placed = [];
  // номера: по списку комплекта (номер строки), без списка — по каталогу рисунков
  const noOf = (sku) => (given ? given.findIndex((r) => r.sku === sku) + 1 : 0);
  const put = (key, m, opt, side, extra = {}) => {
    // mir — деталь зеркально (нижняя петля створки — пальцами к петле рамы): надписи — тоже наоборот, чтобы читались
    const sc = vhsScene(key,{...opt,sku:extra.sku}) || partScene(key, { ...opt, flipText: opt?.mir ? !flip : flip });
    const [x0, y0, x1, y1] = sc.b;
    const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ap(m, x, y));
    const bb = [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))];
    const no = extra.no ?? (given ? noOf(extra.sku) : PART[key].no);
    placed.push({ key, no, side, bb, m, sc, ...extra });
    return sc;
  };
  const cams = []; // { x, y, side, kind, of, k }
  const sideOf = (x, y, vx, vy) => (Math.abs(vx) > Math.abs(vy) ? (y < H / 2 ? 'top' : 'bottom') : (x < W / 2 ? 'left' : 'right'));
  // ответная планка цапфы: как в расчёте (k), иначе — откидной зацеп или периметральный из комплекта
  // (по расчёту пусто, а планки в составе есть — под эту цапфу планки нет, например убрана на схеме: не подставлять чужую)
  const kEntry = (it, d, leg) => (it.keepers || []).find((q) => (leg ? q.leg === leg : true) && Math.abs(q.d - d) < 3);
  const keeperOf = (it, c, d, leg) => {
    const k = kEntry(it, d, leg);
    if (k && given && !k.k && (kdef.tilt || kdef.perim)) return null;
    return k?.k || (c.kind === 'tilt' ? kdef.tilt : kdef.perim) || '';
  };
  // номер детали задан комплектом (артикул в составе дважды — по стороне строки), иначе — по артикулу
  // lab — сторона номера (у привода ножниц AGB — справа, вдоль стороны петель: вверху тесно от группы петли)
  const own = (it) => ({ sku: it.sku, ...(it.no ? { no: it.no } : {}), ...(it.frame ? { frame: true } : {}), ...(it.lab ? { lab: it.lab } : {}) });
  for (const it of kit) {
    if (it.side) {
      const s = it.side, L = it.L;
      const m = s === 'top' ? tr(it.at, -g)
        : s === 'bottom' ? mul(tr(it.at + L, H + g), rt(180))
          : s === 'left' ? mul(tr(-g, it.at + L), rt(-90))
            : mul(tr(W + g, it.at), rt(90));
      const sc = put(it.key, m, it.opt, s, own(it));
      // планка цапфы — против неё; одна планка на две цапфы (kd) — между ними
      for (const c of sc.cams) { const [x, y] = ap(m, kEntry(it, c.x)?.kd ?? c.x, 0); cams.push({ x, y, side: s, kind: c.kind, of: it.key, k: keeperOf(it, c, c.x) }); }
    } else if (it.corner) {
      const m = { tr: tr(W + g, -g), tl: mul(tr(-g, -g), rt(-90)), bl: mul(tr(it.sku==='VOK-0'?-g-19:-g, H + g), rt(180)), br: mul(tr(W + g, H + g), rt(90)) }[it.corner];
      const sc = put(it.key, m, it.opt, it.corner, own(it));
      const p0 = ap(m, 0, 0);
      for (const c of sc.cams) {
        const dd = kEntry(it, c.d, c.leg)?.kd ?? c.d;
        const [x, y] = c.leg === 'a' ? ap(m, -dd, 0) : ap(m, 0, dd);
        cams.push({ x, y, side: sideOf(x, y, x - p0[0], y - p0[1]), kind: c.kind, of: it.key, k: keeperOf(it, c, c.d, c.leg) });
      }
    } else if (it.hinge) {
      let m = it.hinge === 'top' ? tr(W + it.dx, it.dy) : tr(W + it.dx, H + it.dy);
      if (it.opt?.mir) m = mul(m, [-1, 0, 0, 1, 0, 0]);
      put(it.key, m, it.opt, it.hinge === 'top' ? 'hinge-top' : 'hinge-bottom', own(it));
    } else if (it.place) {
      // rot — повернуть деталь и поставить её серединой в точку place
      let m = tr(it.place[0], it.place[1]);
      if (it.rot != null) {
        const b = (vhsScene(it.key,{...it.opt,sku:it.sku}) || partScene(it.key, { ...it.opt, flipText: flip })).b;
        m = mul(m, mul(rt(it.rot), tr(-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2)));
      }
      // turn: [угол, x, y] — повернуть деталь вокруг своей точки (рычаг ножниц на раме — приоткрыт вокруг петли)
      if (it.turn) m = mul(m, mul(tr(it.turn[1], it.turn[2]), mul(rt(it.turn[0]), tr(-it.turn[1], -it.turn[2]))));
      put(it.key, m, it.opt, it.at || 'right', own(it));
    }
  }
  // ответные части на раме — напротив каждой цапфы; у AGB — своя противовзломная планка (keeperLook)
  // и заглушка винтов (kdef.cap) — у каждой такой планки (она идёт на каждую): рядом с планкой вдоль стороны, к середине
  // стороны (у угла тесно), лицом и поперёк стороны — как 8.2 рядом с 8.1 на листе AGB
  for (const c of cams) {
    if (c.k === null) continue;
    const tilt = given ? isTiltKeeper(c.k, given.find((r) => r.sku === c.k)?.name) : c.kind === 'tilt';
    const key = c.of === 'mid_press' ? 'mid_press' : tilt ? 'keeper_tilt' : keeperLook(c.k) === 'agb' ? 'keeper_agb' : 'keeper';
    const opt = key === 'mid_press' ? { part: 'frame' } : {};
    const sc = vhsScene(key,{sku:c.k}) || partScene(key, opt);
    const cx = (sc.b[0] + sc.b[2]) / 2;
    const at = c.side === 'top' ? [c.x, -gf] : c.side === 'bottom' ? [c.x, H + gf] : c.side === 'left' ? [-gf, c.y] : [W + gf, c.y];
    const m = mul(tr(at[0], at[1]), mul(rt(IN[c.side]+(/^VKK-/.test(c.k)?180:0)), tr(-cx, 0)));
    put(key, m, opt, c.side, { frame: true, sku: c.k });
    if (kdef.cap && key === 'keeper_agb') {
      const cs = partScene('keeper_cap_agb', {}), ccx = (cs.b[0] + cs.b[2]) / 2;
      // по высоте — середина к середине планки; вдоль стороны — сразу за планкой, зазор 4
      const d = gf - (sc.b[1] + sc.b[3]) / 2 + (cs.b[1] + cs.b[3]) / 2;
      const off = (sc.b[2] - sc.b[0]) / 2 + 4 + (cs.b[2] - cs.b[0]) / 2;
      const along = c.side === 'top' || c.side === 'bottom' ? (c.x < W / 2 ? off : -off) : (c.y < H / 2 ? off : -off);
      const at2 = c.side === 'top' ? [c.x + along, -d] : c.side === 'bottom' ? [c.x + along, H + d]
        : c.side === 'left' ? [-d, c.y + along] : [W + d, c.y + along];
      put('keeper_cap_agb', mul(tr(at2[0], at2[1]), mul(rt(IN[c.side]), tr(-ccx, 0))), {}, c.side, { frame: true, sku: kdef.cap });
    }
  }
  // номера: один на номер — у первой детали, снаружи; если место занято — сдвигаем вдоль стороны
  const seen = new Set(), badges = [];
  const free = (c, self) => !placed.some((q) => q !== self && c[0] + 17 > q.bb[0] && c[0] - 17 < q.bb[2] && c[1] + 17 > q.bb[1] && c[1] - 17 < q.bb[3])
    && !badges.some((b) => Math.hypot(b.at[0] - c[0], b.at[1] - c[1]) < 34)
    && !(c[0] + 17 > 0 && c[0] - 17 < W && c[1] + 17 > 0 && c[1] - 17 < H);
  for (const p of placed) {
    if (!p.no || seen.has(p.no)) continue;
    seen.add(p.no);
    const [x0, y0, x1, y1] = p.bb, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, d = 30, bs = p.lab || p.side;
    const base = {
      top: [cx, y0 - d], bottom: [cx, y1 + d], left: [x0 - d, cy], right: [x1 + d, cy],
      tl: [x0 - d * 0.7, y0 - d * 0.7], tr: [x1 + d, y0 + 24], bl: [x0 - d * 0.7, y1 + d * 0.7], br: [x1 + d * 0.7, y1 + d * 0.7],
      'hinge-top': [cx, y0 - d], 'hinge-bottom': [cx, y1 + d],
    }[bs] || [x1 + d, cy];
    const along = bs === 'left' || bs === 'right' ? [0, 1] : [1, 0];
    let at = base;
    for (const s of [0, 34, -34, 68, -68, 102, -102, 140, -140]) {
      const c = [base[0] + along[0] * s, base[1] + along[1] * s];
      if (free(c, p)) { at = c; break; }
    }
    const near = [Math.min(Math.max(at[0], x0), x1), Math.min(Math.max(at[1], y0), y1)];
    badges.push({ no: p.no, at, near });
  }
  // общий размер
  const all = placed.map((p) => p.bb).concat(badges.map((b) => [b.at[0] - 16, b.at[1] - 16, b.at[0] + 16, b.at[1] + 16]), [[0, 0, W, H]]);
  let X0 = Math.min(...all.map((b) => b[0])) - 10, Y0 = Math.min(...all.map((b) => b[1])) - 10;
  let X1 = Math.max(...all.map((b) => b[2])) + 10, Y1 = Math.max(...all.map((b) => b[3])) + 10;
  // размер по фальцу — сверху и слева (у зеркальной — место справа, после отражения оно тоже слева)
  if (falz) { Y0 -= 46; if (flip) X1 += 46; else X0 -= 46; }
  // список по номерам: из комплекта расчёта — как есть (все строки, и без рисунка), иначе — по нарисованным деталям
  const count = new Map();
  for (const p of placed) if (p.no) count.set(p.no, (count.get(p.no) || 0) + 1);
  const list = given ? given.map((r, i) => ({ ...r, no: i + 1, drawn: count.has(i + 1) }))
    : [...count.entries()].sort((a, b) => a[0] - b[0]).map(([no, qty]) => {
      const p = Object.values(PART).find((q) => q.no === no);
      return { no, qty, name: p?.name || '', sku: p?.sku || '' };
    });
  const rowText = (r) => (r.sku ? r.sku+' ' : '') + r.name + (r.qty > 1 ? ' — ' + r.qty + ' шт' : '');

  const pw = 64; // профиль створки
  // левая створка — зеркально: детали отражаются целиком, номера и выноски — только местом
  const fx = (x) => (flip ? W - x : x);
  const points=placed.filter(p=>p.no).map(({no,bb:[l,t,r,b]})=>({no,x:fx((l+r)/2),y:(t+b)/2}));
  const vb = flip ? [W - X1, Y0, X1 - X0, Y1 - Y0] : [X0, Y0, X1 - X0, Y1 - Y0];
  let svg = '<svg class="asm" viewBox="' + vb.map(R).join(' ') + '">'
    + '<rect class="asm-sash" x="0" y="0" width="' + W + '" height="' + H + '" rx="2"/>'
    + '<rect class="asm-glass" x="' + pw + '" y="' + pw + '" width="' + (W - 2 * pw) + '" height="' + (H - 2 * pw) + '"/>';
  for (const b of badges) svg += '<line class="asm-lead" data-no="' + b.no + '" x1="' + R(fx(b.at[0])) + '" y1="' + R(b.at[1]) + '" x2="' + R(fx(b.near[0])) + '" y2="' + R(b.near[1]) + '"/>';
  if (flip) svg += '<g transform="matrix(-1 0 0 1 ' + W + ' 0)">';
  for (const p of placed) svg += '<g class="asm-part' + (p.frame ? ' asm-frame' : '') + '" data-no="' + p.no + '" transform="matrix(' + p.m.map(R).join(' ') + ')">' + p.sc.svg() + '</g>';
  if (flip) svg += '</g>';
  for (const b of badges) svg += '<g class="asm-badge" data-no="' + b.no + '"><circle cx="' + R(fx(b.at[0])) + '" cy="' + R(b.at[1]) + '" r="14"/><text x="' + R(fx(b.at[0])) + '" y="' + R(b.at[1] + 5.4) + '">' + b.no + '</text></g>';
  if (falz) {
    const yd = Y0 + 24, xd = vb[0] + 24, t = 7;
    svg += '<g class="asm-dim"><path d="M0 ' + R(yd) + 'H' + W + 'M0 ' + R(yd - t) + 'v' + 2 * t + 'M' + W + ' ' + R(yd - t) + 'v' + 2 * t
      + '"/>'
      + '<text x="' + W / 2 + '" y="' + R(yd - 6) + '">' + falz[0] + ' по фальцу</text>'
      + '<path d="M' + R(xd) + ' 0V' + H + 'M' + R(xd - t) + ' 0h' + 2 * t + 'M' + R(xd - t) + ' ' + H + 'h' + 2 * t + '"/>'
      + '<text transform="translate(' + R(xd - 7) + ' ' + H / 2 + ') rotate(-90)">' + falz[1] + ' по фальцу</text></g>';
  }
  // Линейки (показываются галочкой «Линейки»): деления в мм от угла створки по верхней и левой кромке — по той же
  // шкале, что детали (у углов — натуральная величина, середина сжата, поэтому деления там чаще)
  if (scale) {
    let d = '', tx = '';
    const axis = (len, at, horiz) => {
      let prev = -1e9, lastLbl = -1e9;
      for (let t = 0; t <= len + 0.01; t += 10) {
        const v = at(t), big = t % 100 === 0, mid = t % 50 === 0;
        if (!mid && v - prev < 3.2) continue;
        prev = v;
        const k = big ? 7 : mid ? 4.5 : 2.5;
        d += horiz ? 'M' + R(v) + ' 0v' + k : 'M0 ' + R(v) + 'h' + k;
        if (big && t > 0 && t < len - 40 && v - lastLbl >= 24) {
          lastLbl = v;
          tx += horiz ? '<text x="' + R(v) + '" y="16">' + t + '</text>'
            : '<text transform="translate(16 ' + R(v) + ') rotate(-90)">' + t + '</text>';
        }
      }
    };
    axis(scale.w, scale.x, true);
    axis(scale.h, scale.y, false);
    svg += '<g class="asm-ruler"><path d="' + d + '"/>' + tx + '</g>';
  }
  const glass = { x: pw, y: pw, w: W - 2 * pw, h: H - 2 * pw };
  // место под список поверх рисунка — вся створка внутри, с отступом от кромки (снаружи детали, внутри пусто)
  const area = { x: 20, y: 20, w: W - 40, h: H - 40 };
  if (o.listInSvg === false) return { svg: svg + '</svg>', list, vb, glass, area, W, H, points };
  // список — в середине створки
  // кегль — чтобы самое длинное название уместилось в стекло
  const avail = W - 2 * pw - 70, longest = Math.max(...list.map((r) => rowText(r).length));
  const fs = R(Math.max(9, Math.min(17, avail / (longest * 0.52))));
  const rowH = Math.round(fs * 2), lx = pw + 22, ly = H / 2 - (list.length * rowH) / 2 + 12;
  svg += '<g class="asm-list" style="font-size:' + fs + 'px">';
  list.forEach((r, i) => {
    const y = ly + i * rowH;
    svg += '<g class="asm-row" data-no="' + r.no + '"><rect x="' + (lx - 10) + '" y="' + R(y - rowH / 2) + '" width="' + (W - 2 * pw - 24) + '" height="' + (rowH - 2) + '" rx="6"/>'
      + '<circle cx="' + (lx + 4) + '" cy="' + y + '" r="12"/><text class="n" x="' + (lx + 4) + '" y="' + (y + 4.6) + '">' + r.no + '</text>'
      + '<text class="t" style="font-size:' + fs + 'px" x="' + (lx + 26) + '" y="' + (y + 6) + '">' + esc((r.sku?r.sku+' ':'')+r.name) + (r.qty > 1 ? ' — ' + r.qty + ' шт' : '') + '</text></g>';
  });
  svg += '</g></svg>';
  return { svg, list, vb, glass, area, W, H, points };
}

// ---------- схема по расчёту: настоящие детали створки ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Откидной зацеп (XZSP, ZVO — «Зацеп откидной…»); зацеп шпингалета («откидного шпингалета») — обычный. */
const isTiltKeeper = (sku, name) => /^(XZSP|ZVO)/i.test(sku || '') || /зацеп\s+откидной/i.test(name || '');
/** Узел комплекта → рисунок; угловые — отдельно (по углу, к которому примыкают отрезки). */
const EDGE_KEY = { drive: 'drive', scissors: 'scissors', ext: 'ext', mid_lock: 'mid_lock', aux_drive: 'ext', v_lock: 'drive', mid_press: 'mid_press' };
/** Модель ручки по опциям створки (коды расчёта): с ключом, с кнопкой — свой рисунок; иначе — обычная. */
const handleModel = (codes) => { const c = (codes || []).join(' '); return /handle_key/.test(c) ? 'key' : /handle_button/.test(c) ? 'button' : ''; };
const CORNER_KEY = { corner: 'corner', bolt: 'corner_tilt', scissors_drive: 'corner_stay' };
/** Плечо углового рисунка по вертикали: в каноническом виде (правый верхний) A — влево, B — вниз; поворот меняет роли. */
const V_LEG = { tr: 'b', bl: 'b', tl: 'a', br: 'a' };
const LEG_MIN = { corner: 64, corner_tilt: 64, corner_stay: 46 };
const LEG_DEF = { corner: [108, 108], corner_tilt: [108, 130], corner_stay: [62, 190] };

/**
 * Комплект для схемы из ячейки расчёта (geometry.cells[i]): отрезки деталей по фальцу (sash.parts), цапфы с ответными
 * планками (sash.locks), петли, ручка и состав комплекта (hw_kit.items — список с номерами).
 * Створка сжимается до схемы, углы (≈130 мм от угла) — в натуральную величину. Левая — строится как правая и отражается.
 * colors: { handle, cover } — #RRGGBB ручки и накладок петель (пусто — белые).
 */
export function sashKit(cell, colors = {}) {
  const s = cell?.sash;
  if (!s) return null;
  // линия фурнитуры — в 14 мм от фальца; створка по наружной кромке (s.fz — до фальца) — глубже на этот отступ
  const IN = 14 + (+s.fz || 0);
  const plan = cell.hw_kit?.grip?.plan;
  const insetY = plan ? (s.h - plan.ffh - plan.add) / 2 : IN;
  const L0 = s.x + IN, T0 = s.y + insetY, wr = s.w - 2 * IN, hr = s.h - 2 * insetY;
  const flip = /_l$/.test(cell.type || '');
  // схема ниже и шире настоящей створки — чтобы на экране хватило места списку в середине
  const W = Math.round(clamp(wr, 560, 680)), H = Math.round(clamp(hr, 560, Math.max(560, W * 1.3)));
  const Z = 130;
  const lin = (t, real, sch) => {
    if (sch >= real || real <= 2 * Z + 60) return (t * sch) / real;
    if (t <= Z) return t;
    if (t >= real - Z) return sch - (real - t);
    return Z + ((t - Z) * (sch - 2 * Z)) / (real - 2 * Z);
  };
  const X = (x) => { const u = clamp(x - L0, 0, wr); return lin(flip ? wr - u : u, wr, W); };
  const Y = (y) => lin(clamp(y - T0, 0, hr), hr, H);
  const items = cell.hw_kit?.items || [];
  const vhs = items.some(i=>/^V(UM|AK|CD|MK|GR|IG|TA)(-|$)/.test(i.sku));
  const bySku = new Map(items.map((i) => [i.sku, i]));
  // Вид цапф детали — по её артикулу (cam: 11, 8, v); без артикула — по параметру «Цапфы» створки. v — грибовидные (противовзломные)
  // у AGB ARTech все запорные цапфы — грибовидные (лист AGB)
  const camKind = (sku) => ((bySku.get(sku)?.cam || cell.hw_kit?.params?.cam || '') === 'v' || agb ? 'mushroom' : undefined);
  // список: строки комплекта, ручка «HANDLE» — без артикула
  const list = items.map((i) => ({ sku: i.sku, name: assemblyName(i), side:i.side, qty: +i.qty || 0, unit: i.unit || 'шт', slot: i.slot, mount: i.mount,
    id: i.id, edited: i.edited || '', from: i.from ?? null, alts: (i.alts || []).filter(a=>!a.bad), canFlip: !!i.can_flip, flip: !!i.flip }));
  const tiltK = items.find((i) => i.slot === 'striker' && isTiltKeeper(i.sku, i.name));
  // заглушка винтов AGB — не ответная планка: не подставлять её к цапфам
  const capK = items.find((i) => i.slot === 'striker' && keeperLook(i.sku) === 'agb_cap');
  const perimK = items.filter((i) => i.slot === 'striker' && i !== tiltK && i !== capK).sort((a, b) => (+b.qty || 0) - (+a.qty || 0))[0];
  const locks = (s.locks || []).map((l) => ({ x: X(l[0]), y: Y(l[1]), sku: l[2]?.sku || '', k: l[2]?.k || '', sh: !!l[2]?.sh }));
  const kit = [];
  // Номер детали на схеме — строка состава; артикул в составе дважды (конечный удлинитель и у петель, и по низу) — по стороне строки
  const SIDE_OF = { handle: 'left', hinge: 'right', top: 'top', bottom: 'bottom', corner_th: 'tl', corner_bh: 'bl', corner_tp: 'tr', corner_bp: 'br' };
  const twice = new Set(items.map((i) => i.sku).filter((k, n, a) => a.indexOf(k) !== n));
  // деталь на углу, а строка — на прилежащей к нему стороне (и наоборот): привод ножниц ФУТУРУСС — строка «сторона петель»,
  // рисунок — угол верх у петель; тот же артикул по низу (вспомогательный привод) — своя строка «низ»
  const NEAR = { tl: ['handle', 'top'], tr: ['hinge', 'top'], bl: ['handle', 'bottom'], br: ['hinge', 'bottom'],
    left: ['corner_th', 'corner_bh'], right: ['corner_tp', 'corner_bp'], top: ['corner_th', 'corner_tp'], bottom: ['corner_bh', 'corner_bp'] };
  const noAt = (sku, where) => {
    if (!twice.has(sku)) return undefined;
    let n = items.findIndex((i) => i.sku === sku && SIDE_OF[i.side] === where);
    if (n < 0) n = items.findIndex((i) => i.sku === sku && (NEAR[where] || []).includes(i.side));
    return n >= 0 ? n + 1 : undefined;
  };
  // одна ответная планка на две цапфы («~» в расчёте — у второй своей нет): планка — посередине между ними
  const shareKeeper = (keepers) => {
    for (const q of keepers) {
      if (!q.sh) continue;
      const p = keepers.filter((r) => r !== q && !r.sh && r.leg === q.leg && r.d < q.d).sort((a, b) => b.d - a.d)[0];
      if (p) p.kd = (p.d + q.d) / 2;
    }
  };
  // AGB ARTech — по артикулам состава (свои рисунки деталей: ножницы, опора, штифт, накладки, DSS…), а не по наличию ножниц на раме:
  // убранная на схеме деталь не должна переключать всю схему на общий вид.
  // Ножницы на створке и на раме — пара (рычаг на раме — длиной до шарнира, уголок шарнира — верхняя петля створки)
  const agb = items.some((i) => agbLook(i.sku));
  const stayF = agb ? items.find((i) => i.slot === 'scissors' && i.mount === 'frame') : null;
  const armPx = stayF && +stayF.len > 0 ? W - lin(Math.max(0, wr - +stayF.len), wr, W) : 0;
  const near = (a, b, d = 3) => Math.abs(a - b) < d;
  const cornerOf = (x, y) => (near(x, 0, 4) || near(x, W, 4)) && (near(y, 0, 4) || near(y, H, 4)) ? (y < H / 2 ? 't' : 'b') + (x < W / 2 ? 'l' : 'r') : null;
  // отрезки деталей → в координаты схемы
  const segs = (s.parts || []).map(([x1, y1, x2, y2, sku]) => ({ a: [X(x1), Y(y1)], b: [X(x2), Y(y2)], v: Math.abs(x1 - x2) < 1, sku, slot: /^VOK-/.test(sku)?'scissors_drive':bySku.get(sku)?.slot || '' }));
  // угловые: отрезки одного артикула у одного угла
  const corners = new Map();
  for (const sg of segs) {
    if (!CORNER_KEY[sg.slot]) continue;
    const c = cornerOf(...sg.a) || cornerOf(...sg.b);
    if (!c) { sg.edge = true; continue; }
    const id = sg.sku + '|' + c;
    if (!corners.has(id)) corners.set(id, { sku: sg.sku, slot: sg.slot, corner: c, segs: [] });
    corners.get(id).segs.push(sg);
  }
  for (const cg of corners.values()) {
    const key = CORNER_KEY[cg.slot];
    const cx = cg.corner[1] === 'l' ? 0 : W, cy = cg.corner[0] === 't' ? 0 : H;
    const len = (sg) => Math.hypot(sg.a[0] - sg.b[0], sg.a[1] - sg.b[1]);
    const vLen = Math.max(0, ...cg.segs.filter((q) => q.v).map(len)), hLen = Math.max(0, ...cg.segs.filter((q) => !q.v).map(len));
    const vl = V_LEG[cg.corner], [da, db] = LEG_DEF[key];
    let La = vl === 'a' ? vLen : hLen, Lb = vl === 'b' ? vLen : hLen;
    const minLeg=/^V(CD|OK)-/.test(cg.sku)?1:LEG_MIN[key];
    La = Math.max(minLeg, La || da); Lb = Math.max(minLeg, Lb || db);
    const ca = [], cb = [], keepers = [];
    for (const l of locks) {
      if (l.sku !== cg.sku) continue;
      const onV = near(l.x, cx, 4), d = onV ? Math.abs(l.y - cy) : Math.abs(l.x - cx);
      if (!onV && !near(l.y, cy, 4)) continue;
      const leg = (onV ? vl : vl === 'a' ? 'b' : 'a');
      if (d > (leg === 'a' ? La : Lb) + 4) continue;
      (leg === 'a' ? ca : cb).push(d);
      keepers.push({ leg, d, k: l.k, ...(l.sh ? { sh: true } : {}) });
    }
    shareKeeper(keepers);
    // шпингалет (низ у ручки) — опорная цапфа откидывания; у угловой откидной AGB — откидывания и запорная (грибовидная) на одном плече
    const opt = { La, Lb, ca, cb, sku: cg.sku, kind: key === 'corner_tilt' ? 'tilt' : camKind(cg.sku) };
    if (agb && key === 'corner_tilt' && ca.length > 1) opt.kinds = ca.map((d, i) => (i ? camKind(cg.sku) || 'mushroom' : 'tilt'));
    kit.push({ key, corner: cg.corner, sku: cg.sku, keepers, ...(noAt(cg.sku, cg.corner) ? { no: noAt(cg.sku, cg.corner) } : {}),
      ...(agb && key === 'corner_stay' ? { lab: 'right' } : {}), opt });
  }
  // прямые детали вдоль стороны
  for (const sg of segs) {
    if (CORNER_KEY[sg.slot] && !sg.edge) continue;
    const key = agb && sg.slot === 'scissors' ? 'stay_sash_agb' : EDGE_KEY[sg.slot] || (CORNER_KEY[sg.slot] ? 'ext' : 'ext');
    const side = sg.v ? (sg.a[0] < W / 2 ? 'left' : 'right') : (sg.a[1] < H / 2 ? 'top' : 'bottom');
    const along = (p) => (sg.v ? p[1] : p[0]);
    const at = Math.min(along(sg.a), along(sg.b)), L = Math.abs(along(sg.a) - along(sg.b));
    if (L < 20) continue;
    const loc = (a) => (side === 'top' || side === 'right' ? a - at : at + L - a);
    const cams = [], keepers = [];
    for (const l of locks) {
      if (l.sku !== sg.sku) continue;
      const off = sg.v ? Math.abs(l.x - sg.a[0]) : Math.abs(l.y - sg.a[1]);
      const a = sg.v ? l.y : l.x;
      if (off > 4 || a < at - 2 || a > at + L + 2) continue;
      cams.push(loc(a)); keepers.push({ d: loc(a), k: l.k, ...(l.sh ? { sh: true } : {}) });
    }
    shareKeeper(keepers);
    // ножницы на створке AGB — без цапфы на схеме: у петли они соединены с рычагом на раме пластиной
    const opt = { L, cams: key === 'stay_sash_agb' ? [] : cams, sku: sg.sku, kind: camKind(sg.sku) };
    // ползун ножниц AGB — под палец рычага на раме (длина рычага до шарнира — от угла петель)
    if (key === 'stay_sash_agb' && armPx) opt.slide = (side === 'top' ? W - armPx - at : L - (W - armPx - at));
    if (key === 'drive' && s.handle) {
      const h = s.handle.o === 'h' ? X(s.handle.x) : Y(s.handle.y);
      opt.c = clamp(loc(h), 40, L - 40);
    }
    if (key === 'mid_lock') opt.both = true;
    // AGB: редуктор привода — свой (лист AGB, 2.1); удлинитель — конечный, с рубкой или с соединением (5.1–5.3)
    if (agb && key === 'drive') opt.look = 'agb';
    if (agb && key === 'ext') { const q = String(sg.sku).replace(/[^0-9A-Z]/gi, '').toUpperCase(); opt.type = /^A51803/.test(q) ? 'joint' : /^A50411/.test(q) ? 'cut' : 'end'; }
    if (key === 'mid_press') opt.part = 'sash';
    const no = noAt(sg.sku, side);
    kit.push({ key, side, at, L: key === 'mid_press' ? 96 : L, sku: sg.sku, keepers, ...(no ? { no } : {}), opt });
  }
  if (agb) {
    // удлинители AGB: сцепка — у стыка с предыдущей деталью (у петель — сверху, по низу — у угловой у ручки), у промежуточного — и на дальнем конце
    for (const e of kit) {
      if (e.key !== 'ext' || (e.side !== 'right' && e.side !== 'bottom')) continue;
      const next = kit.some((q) => q !== e && q.side === e.side && Math.abs(q.at - (e.at + e.L)) < 3);
      e.opt.combs = next ? 'ab' : e.side === 'right' ? 'a' : 'b';
    }
    // ножницы на раме, как на листе AGB: рычаг лежит над ножницами створки (-24 — линия деталей верхней стороны, g в assemblyScheme),
    // палец — в их ползуне; на конце рычаг загнут вниз в петлю — она за углом створки, правее привода ножниц в углу
    const st = kit.find((q) => q.key === 'stay_sash_agb');
    const sx = st ? st.at + st.opt.slide : W - armPx;
    // рычаг приоткрыт вокруг пальца: у центра лежит на ножницах створки, к углу — выше на ~30; между ними — соединительная
    // пластина, её шарнир на ножницах створки — в 66 мм от их конца у петли (там на листе была цапфа)
    const A = W + 42 - sx, ang = Math.min(7, (Math.atan2(30, A) * 180) / Math.PI);
    const link = (st ? st.at + st.L : W) - 66 - sx;
    if (stayF && (st || armPx)) kit.push({ key: 'stay_frame_agb', place: [sx, -24], at: 'top', sku: stayF.sku, frame: true, turn: [-ang, 0, -6], opt: { A, lift: 6, ang, link, sku: stayF.sku } });
  }
  // средний прижим без места в расчёте (старые расчёты) — ниже ручки, между ней и нижней петлёй; против его цапфы — своя ответная часть (PN.R / PS.R)
  const mpS = items.find((i) => i.slot === 'mid_press' && i.mount !== 'frame'), mpF = items.find((i) => i.slot === 'mid_press' && i.mount === 'frame');
  if (mpS && !segs.some((q) => q.sku === mpS.sku)) {
    kit.push({ key: 'mid_press', side: 'right', at: Y(s.y + s.h * 0.74) - 48, L: 96, sku: mpS.sku, keepers: [{ d: 56, k: mpF?.sku || '' }], opt: { part: 'sash' } });
  }
  // петли: группы у верхнего и нижнего угла стороны петель (после отражения — справа)
  const hingeItems = items.filter((i) => /^hinge_/.test(i.slot));
  // откидная (фрамуга): петли на горизонтальной стороне — у каждой петли под (над) створкой, лёжа
  const hz = (s.hinges || []).filter((h) => h.o === 'h');
  if (hz.length && hz.length === (s.hinges || []).length) {
    {
      const hd=items.find(i=>i.slot==='handle'), cap=items.find(i=>i.slot==='cover');
      for(const stay of items.filter(i=>i.slot==='scissors'&&!segs.some(g=>g.sku===i.sku))){
        for(let j=0;j<Math.min(2,stay.qty);j++)kit.push({key:'scissors',place:[j?W+148:-148,H*.45],at:j?'right':'left',rot:j?90:-90,sku:stay.sku,opt:{transomStay:true}});
      }
      if(hd&&s.handle?.o==='h')kit.push({key:'handle',place:[X(s.handle.x),-120],at:'top',rot:90,sku:hd.sku,opt:{hex:colors.handle||''}});
      if(cap)for(const h of hz.slice(0,+cap.qty))kit.push({key:'covers',place:[X(h.x)+(X(h.x)<W/2?60:-85),H+76],at:'bottom',sku:cap.sku,opt:{upper:true,hex:colors.cover||''}});
    }
    const bot = Y(hz[0].y) > H / 2;
    for (const i of hingeItems) {
      const frame = i.mount === 'frame';
      for (const h of hz) {
        if(i.sku==='VOBML'){
          kit.push({key:'ext',place:[X(h.x)+(X(h.x)<W/2?120:-120),H+36],at:'bottom',sku:i.sku});
          continue;
        }
        const off = frame ? 150 : 72;
        kit.push({ key: frame ? 'hinge_frame_bottom' : 'hinge_sash_bottom', place: [X(h.x), bot ? H + off : -off], rot: 90, at: bot ? 'bottom' : 'top', sku: i.sku });
      }
    }
    hingeItems.length = 0;
  }
  // штифт верхней петли — своей строкой состава (AGB A50790 заказывается отдельно): рисуется сплошным, со своим номером
  const pinItem = items.find((i) => !/^hinge_/.test(i.slot || '') && (agbLook(i.sku) === 'pin' || /^штифт/i.test(i.name || '')));
  // AGB: штифт — по своей строке (и без опоры на раме: убрана на схеме), ось верхней петли — у угла петель
  if (agb && pinItem && hingeItems.length) kit.push({ key: 'pin', hinge: 'top', dx: 75, dy: -8, sku: pinItem.sku, opt: { look: 'agb' } });
  for (const i of hingeItems) {
    const top = i.slot === 'hinge_top', frame = i.mount === 'frame';
    if (i.slot === 'hinge_mid') { kit.push({ key: frame ? 'hinge_frame_top' : 'hinge_sash_top', place: [W + 40, H / 2 - 20], sku: i.sku }); continue; }
    if (i.sku==='VAM') {
      kit.push({key:'hinge_sash_top',place:[W+14,-42],at:'top',sku:i.sku});
      continue;
    }
    if (vhs && top && !frame && /^VUM-/.test(i.sku)) {
      kit.push({key:'hinge_sash_top',hinge:'top',dx:43,dy:-24,sku:i.sku});
    } else if (top && frame && agb) {
      // AGB: опора ножниц на раме — рядом с уголком шарнира ножниц на раме, штифт (своей строкой, выше) — между ними (ось петли)
      kit.push({ key: 'support_agb', hinge: 'top', dx: 92, dy: -4, sku: i.sku });
    } else if (top && frame) {
      kit.push({ key: 'hinge_frame_top', hinge: 'top', dx: vhs?94:100, dy: vhs?6:-40, sku: i.sku });
      kit.push({ key: 'pin', hinge: 'top', dx: 68, dy: vhs?4:-44, sku: pinItem?.sku || i.sku });
    } else if (top) kit.push({ key: 'hinge_sash_top', hinge: 'top', dx: 30, dy: -62, sku: i.sku });
    // нижние петли — у угла створки, одна возле другой: петля створки пальцами Ø6 — в створку, петля рамы — рядом
    // у AGB — свои нижние петли (листы 6.3, 6.4)
    else if (frame) kit.push({ key: agb ? 'hinge_frame_bottom_agb' : 'hinge_frame_bottom', hinge: 'bottom', dx: agb ? 84 : 78, dy: vhs?-12:44, sku: i.sku });
    else kit.push({ key: agb ? 'hinge_sash_bottom_agb' : 'hinge_sash_bottom', hinge: 'bottom', dx: 40, dy: vhs?-16:30, sku: i.sku });
  }
  const cover = items.find((i) => i.slot === 'cover');
  if (cover && hingeItems.length && agb) {
    // комплект накладок AGB — на обе петли: вверху уголок ножниц и опора, внизу петля и угловая опора (цветом накладок)
    kit.push({ key: 'covers_agb', hinge: 'top', dx: 128, dy: -2, sku: cover.sku, opt: { part: 'top', hex: colors.cover || '' } });
    kit.push({ key: 'covers_agb', hinge: 'bottom', dx: 124, dy: 30, sku: cover.sku, opt: { part: 'bottom', hex: colors.cover || '' } });
  } else if (cover && hingeItems.length) kit.push({ key: 'covers', hinge: 'bottom', dx: 124, dy: 30, sku: cover.sku, opt: { hex: colors.cover || '' } });
  if (vhs && cover && hingeItems.some(i=>i.slot==='hinge_top'))
    kit.push({key:'covers',hinge:'top',dx:121,dy:-28,sku:cover.sku,opt:{upper:true,hex:colors.cover||''}});
  // ручка — снаружи стороны ручки, на её высоте
  const hd = items.find((i) => i.slot === 'handle');
  if (hd && s.handle && s.handle.o !== 'h') kit.push({ key: 'handle', place: [-190, Y(s.handle.y)], at: 'left', sku: hd.sku, opt: { hex: colors.handle || '', model: handleModel(cell.hw_kit?.codes) } });
  // микролифт: места в расчёте нет — у нижнего угла стороны ручки, под створкой;
  // с «Цапфы, мм» ±N в составе (блокиратор DSS AGB) — у стороны ручки, на N мм выше (ниже) оси ручки
  const ml = items.find((i) => i.slot === 'microlift' && i.mount !== 'frame');
  const mlOff = ml && /^[+-]\d+$/.test(String(ml.pos || '').trim()) && s.handle && s.handle.o !== 'h' ? parseFloat(ml.pos) : null;
  if (ml?.sku==='VKKE' && s.handle && s.handle.o!=='h') {
    // Разнесённый вид, без сверловочного размера. Не перекрывать планки цапф.
    const y=Y(s.handle.y), dk=items.find(i=>i.slot==='microlift'&&i.mount==='frame');
    const pos=[96,140,-96,-140,180,-180].map(d=>y+d).find(t=>t>60&&t<H-80&&!locks.some(l=>l.x<4&&Math.abs(t-l.y)<66))??clamp(y+96,42,H-42);
    kit.push({key:'microlift',place:[-42,pos],at:'left',sku:ml.sku});
    if(dk)kit.push({key:'microlift',place:[-92,pos],at:'left',sku:dk.sku,frame:true});
  } else if (ml && mlOff !== null && agb) {
    // AGB: блокиратор DSS стоит в пазу стороны ручки — вертикально, рядом винт; его ответная планка — на раме, тоже вертикально
    const yd = Y(s.handle.y - mlOff);
    kit.push({ key: 'dss_agb', place: [-56, yd], rot: -90, at: 'left', sku: ml.sku });
    const scr = items.find((i) => i.slot === 'microlift' && i.mount !== 'frame' && i !== ml);
    // винт — в язычок блокиратора (лист AGB, 7.2: сверху, поперёк)
    if (scr) kit.push({ key: 'screw_agb', place: [-126, yd - 22], rot: -90, at: 'left', sku: scr.sku });
    const dk = items.find((i) => i.slot === 'microlift' && i.mount === 'frame');
    const dkOff = dk && /^[+-]\d+(\.\d+)?$/.test(String(dk.pos || '').trim()) ? parseFloat(dk.pos) : mlOff - 28.5;
    if (dk) kit.push({ key: 'dss_keeper_agb', place: [-84, Y(s.handle.y - dkOff)], rot: 90, at: 'left', sku: dk.sku, frame: true });
  } else if (ml && mlOff !== null) kit.push({ key: 'microlift', place: [-120, Y(s.handle.y - mlOff)], at: 'left', sku: ml.sku });
  else if (ml) kit.push({ key: 'microlift', place: [150, H + 150], at: 'bottom', sku: ml.sku });
  if (agb) {
    // соединительные планки AGB — на стыки лицевых планок: у ручки (угловая сверху — привод, привод — угловая снизу), сверху (угловая — ножницы)
    const jp = items.find((i) => agbLook(i.sku) === 'plate' && i.mount !== 'frame');
    const tl = kit.find((q) => q.corner === 'tl'), bl = kit.find((q) => q.corner === 'bl');
    const joints = [];
    if (tl) joints.push({ place: [-28, tl.opt.La], rot: -90, at: 'left' });
    if (bl) joints.push({ place: [-28, H - bl.opt.Lb], rot: -90, at: 'left' });
    if (tl && kit.some((q) => q.key === 'stay_sash_agb')) joints.push({ place: [tl.opt.Lb, -28], rot: 0, at: 'top' });
    if (jp) for (const j of joints.slice(0, Math.max(1, Math.round(+jp.qty || 1)))) kit.push({ key: 'joint_plate_agb', ...j, sku: jp.sku });
    // микровентиляция — на раме у цапфы верхней угловой (вместо её ответной планки — рядом с ней)
    const mv = items.find((i) => agbLook(i.sku) === 'micro');
    if (mv) {
      const kp = tl?.keepers?.[0];
      if (kp && kp.leg === 'b') kit.push({ key: 'micro_agb', place: [kp.d + 44, -84], rot: 180, at: 'top', sku: mv.sku, frame: true });
      else kit.push({ key: 'micro_agb', place: [-84, (kp?.d ?? 110) + 44], rot: 90, at: 'left', sku: mv.sku, frame: true });
    }
  }
  const falz = [Math.round(cell.hw_kit?.w || s.w), Math.round(cell.hw_kit?.h || s.h)];
  const scale = { w: wr, h: hr, x: (t) => lin(t, wr, W), y: (t) => lin(t, hr, H) };
  return { W, H, kit, list, flip, falz, scale, keepers: { tilt: tiltK?.sku || '', perim: perimK?.sku || '', cap: capK?.sku || '' } };
}
