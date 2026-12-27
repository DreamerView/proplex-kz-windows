// Размеры по делениям рамы. У стеклопакета, света и створки свои вычеты.
const mm = value => Math.round(Number(value) * 10) / 10;
const pretty = value => String(mm(value)).replace('.', ',');
export const overallSize = g => pretty(g.outer?.w || g.width) + ' × ' + pretty(g.outer?.h || g.height) + ' мм';

export function liveCells(g) {
  return (g.cells || []).map((cell, i) => ({
    id:i+1, x:Number(cell.x), y:Number(cell.y), w:Number(cell.w), h:Number(cell.h),
    width:pretty(cell.w), height:pretty(cell.h)
  })).filter(c => [c.x,c.y,c.w,c.h].every(Number.isFinite) && c.w>0 && c.h>0);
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
