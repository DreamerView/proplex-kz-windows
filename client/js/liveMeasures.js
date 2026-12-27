// Размеры по делениям рамы. У стеклопакета, света и створки свои вычеты.
const mm = value => Math.round(Number(value) * 10) / 10;
const pretty = value => String(mm(value)).replace('.', ',');
export const overallSize = g => pretty(g.outer?.w || g.width) + ' × ' + pretty(g.outer?.h || g.height) + ' мм';

// Деление створки продолжается до границ её ячейки. Размеры считаем по осям
// импостов, а для размещения текста берём центр конкретного стекла или панели.
function sections(cell, box) {
  const parts = (cell.parts || []).map((part, index) => ({index, r:part.rect}));
  if (parts.length < 2) return [{...box, index:0}];
  const bars = cell.inner_mullions || [];
  const vertical = bars.length ? bars[0].dir === 'v' :
    Math.abs(parts[1].r?.x - parts[0].r?.x) > Math.abs(parts[1].r?.y - parts[0].r?.y);
  const [axis, span] = vertical ? ['x','w'] : ['y','h'];
  parts.sort((a,b) => a.r?.[axis] - b.r?.[axis]);
  const cuts = bars.map(m => Number(m[axis+'1'])).sort((a,b) => a-b);
  const bounds = [box[axis]];
  for (let i=1; i<parts.length; i++) {
    const prev = parts[i-1].r, next = parts[i].r;
    // Старые снимки могут содержать только прямоугольники заполнений.
    const cut = cuts.length === parts.length-1 ? cuts[i-1] :
      (Number(prev?.[axis]) + Number(prev?.[span]) + Number(next?.[axis])) / 2;
    if (!(cut > bounds[i-1] && cut < box[axis]+box[span])) return [{...box, index:null}];
    bounds.push(cut);
  }
  bounds.push(box[axis]+box[span]);
  return parts.map(({index}, i) => ({...box, index, [axis]:bounds[i], [span]:bounds[i+1]-bounds[i]}));
}

export function liveCells(g) {
  const result = [];
  for (const cell of g.cells || []) {
    const box = {x:Number(cell.x), y:Number(cell.y), w:Number(cell.w), h:Number(cell.h)};
    if (!Object.values(box).every(Number.isFinite) || box.w<=0 || box.h<=0) continue;
    for (const s of sections(cell,box)) {
      const part = cell.parts?.[s.index];
      const kind = part?.glass?.kind;
      result.push({...s, id:result.length+1, path:cell.path, width:pretty(s.w), height:pretty(s.h),
        label:kind==='panel' ? 'Панель' : kind ? 'Стекло' : ''});
    }
  }
  return result;
}

// Размерная цепочка идёт по одному ряду/столбцу. Не смешиваем деления разных створок.
export function dimensionRuns(cells) {
  const run=(axis,span,other)=>{
    const groups=new Map();
    for (const c of cells) {
      const key=mm(c[other]);
      if(!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(c);
    }
    const row=[...groups.values()].sort((a,b)=>b.length-a.length || a[0][other]-b[0][other])[0];
    if(!row || row.length<2)return [];
    return row.sort((a,b)=>a[axis]-b[axis]).map(c=>({from:c[axis],to:c[axis]+c[span],label:pretty(c[span])}));
  };
  return {widths:run('x','w','y'),heights:run('y','h','x')};
}

export function projectRuns(runs,project,top,right,vw,vh) {
  const lines=[];
  function draw(parts,vertical,base) {
    const limit=vertical?vh:vw;
    for(const {from,to,label} of parts) {
      const start=mm(project(from,vertical)), end=mm(project(to,vertical));
      const a=Math.min(start,end),b=Math.max(start,end),mid=mm((a+b)/2);
      if(!(b-a>label.length*7+10) || a<1 || b>limit-1)continue;
      const d='M'+a+' '+base+'H'+b+'M'+a+' '+(base-4)+'v8M'+b+' '+(base-4)+'v8';
      lines.push({d,label,x:mid,y:base-4,transform:vertical?'rotate(90)':''});
    }
  }
  if(top>=16) draw(runs.widths,false,mm(top));
  if(right+18<vw) draw(runs.heights,true,-mm(right));
  return lines;
}

// Только публичный номер, без внутреннего ID, контрагента и произвольных заметок заказа.
export function suggestedCaption(number, name, position) {
  const code = String(number ?? '').trim();
  const order = /^[0-9][0-9./-]{0,19}$/.test(code) ? 'Заказ № ' + code : '';
  const item = /^(изделие|окно|дверь|витраж|фасад)\s*№?\s*\d{1,6}$/iu.test(name || '') ? name : 'Изделие ' + (position+1);
  return [order,item].filter(Boolean).join(' · ');
}

// Для узких полей сначала переносим высоту на вторую строку, затем оставляем номер из списка.
export function placeLabels(cells, project, vw, vh) {
  const result=[];
  for(const c of cells) {
    const center=project(c,0,0);
    if(!center || center.x<0 || center.x>vw || center.y<0 || center.y>vh) continue;
    const left=project(c,-.5,0), right=project(c,.5,0), top=project(c,0,-.5), bottom=project(c,0,.5);
    if(!left || !right || !top || !bottom) continue;
    const width=2*Math.min(Math.abs(center.x-left.x),Math.abs(center.x-right.x));
    const height=2*Math.min(Math.abs(center.y-top.y),Math.abs(center.y-bottom.y));
    const line=c.width+' × '+c.height;
    const full=14+line.length*7, stacked=14+Math.max(c.width.length,c.height.length+2)*7;
    let w=full,h=24,lines=[line];
    if(width<full+4 || height<28) {
      if(width>=stacked+4 && height>=42){w=stacked;h=38;lines=[c.width,'× '+c.height];}
      else {w=14+String(c.id).length*7;h=22;lines=[String(c.id)];}
    }
    const x=mm(center.x),y=mm(center.y);
    if(width<12 || height<12 || x<w/2+2 || x>vw-w/2-2 || y<h/2+2 || y>vh-h/2-2) continue;
    if(result.some(p=>Math.abs(x-p.x)<(w+p.w)/2+3 && Math.abs(y-p.y)<(h+p.h)/2+3))continue;
    result.push({id:c.id,x,y,w,h,lines,marker:h===22});
  }
  return result;
}
