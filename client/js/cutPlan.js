// Как в CutOptimizer::patterns. Сначала самый длинный отрезок, затем подбираем
// комбинацию на оставшееся место. Для повторов берём детали в исходном порядке.
function patterns(fit, usable, kerf, breadth, limit) {
  const sizes=[], qty=[], next=[], bars=[];
  for (let i=0; i<fit.length; i++) {
    const size=+fit[i].len+kerf;
    if (size!==sizes.at(-1)) {
      if (sizes.length===128) return null;
      sizes.push(size); qty.push(0); next.push(i);
    }
    qty[qty.length-1]++;
  }
  if (sizes.length<2) return null;
  for (let first=0; first<sizes.length; first++) while (qty[first]) {
    const path=[first];
    let best=[], gap=Infinity, steps=128;
    function search(start, room) {
      if (room<gap-1e-6) { gap=room; best=path.slice(); }
      if (!steps || path.length>=9 || gap<=1e-6) return;
      let tried=0;
      for (let i=start; i<sizes.length; i++) {
        if (!qty[i] || sizes[i]>room+1e-6) continue;
        if (++tried>breadth) break;
        steps--; qty[i]--; path.push(i);
        search(i,room-sizes[i]);
        path.pop(); qty[i]++;
        if (!steps || gap<=1e-6) return;
      }
    }
    qty[first]--;
    // Один пропил после последней детали может приходиться на обрезку торца.
    search(first,usable+kerf-sizes[first]);
    qty[first]++;
    for (const i of best) qty[i]--;
    // Если ограничение поиска сработало раньше, добираем мелкие детали.
    for (let i=first; i<sizes.length; i++) while (qty[i] && sizes[i]<=gap+1e-6) {
      gap-=sizes[i]; qty[i]--; best.push(i);
    }
    const counts=new Map();
    for (const i of best) counts.set(i,(counts.get(i)||0)+1);
    let copies=Infinity;
    for (const [i,n] of counts) copies=Math.min(copies,1+Math.floor(qty[i]/n));
    if (bars.length+copies>limit) return null;
    for (const [i,n] of counts) qty[i]-=(copies-1)*n;
    for (let k=0; k<copies; k++) bars.push({pieces:best.map(i=>fit[next[i]++]),free:gap-kerf});
  }
  return bars;
}

// Так же, как на сервере, не теряем полмиллиметра из-за погрешности вычитания.
const stockTail = free => Math.round(Math.max(0, free) + 1e-6);

function score(bars, remMin) {
  let reusable=0, largest=0;
  for (const b of bars) {
    const free=stockTail(b.free);
    if (remMin>0 && free>=remMin) reusable+=free;
    largest=Math.max(largest,b.free);
  }
  return {bars,reusable,largest};
}

function better(a,b) {
  if (a.bars.length!==b.bars.length) return a.bars.length<b.bars.length;
  if (a.reusable!==b.reusable) return a.reusable>b.reusable;
  return a.largest>b.largest;
}

function packBars(pieces, whip, kerf, trimA, trimB, remMin) {
  const usable = whip - trimA - trimB;
  let over=0;
  const fit=pieces.filter(p=>{if(+p.len<=usable)return true;over+=+p.len;return false;}).sort((a,b)=>b.len-a.len);
  const min=+(fit[fit.length-1]?.len||0);
  function pack(bestFit){
    const bars=[], open=new Set();
    for(const p of fit){
      let bar;
      for(const b of open) {
        if(b.free+1e-6<+p.len)continue;
        if(!bar||b.free<bar.free)bar=b;
        if(!bestFit)break;
      }
      if(!bar){bar={pieces:[],free:usable};bars.push(bar);open.add(bar);}
      bar.pieces.push(p);
      bar.free-=+p.len+kerf;
      if(bar.free+1e-6<min)open.delete(bar);
    }
    return score(bars,remMin);
  }
  const f=pack(false), b=pack(true);
  const baseline=Math.min(f.bars.length,b.bars.length);
  let best=better(b,f)?b:f;
  if (baseline>1 && fit[0].len!==fit.at(-1).len) for (const breadth of [4,8]) {
    const candidate=patterns(fit,usable,kerf,breadth,best.bars.length);
    if (!candidate) continue;
    const trial=score(candidate,remMin);
    if (better(trial,best)) best=trial;
  }
  const bars=best.bars;
  const out = new Map();
  for (const b of bars) {
    const free = stockTail(b.free);
    // Сжимаем повторы лишь при одинаковом назначении всех резов на обоих хлыстах.
    const k = JSON.stringify(b.pieces.map(q => [q.len, q.angle, q.mark, q.label, q.productNo, q.mateLabel, q.mateNo]));
    if (out.has(k)) out.get(k).rep++;
    else out.set(k, { pieces: b.pieces, free, used: b.pieces.reduce((a, q) => a + +q.len, 0), remnant: remMin > 0 && free >= remMin, count: 1, rep: 1 });
  }
  return { bars: [...out.values()].sort((a, b) => a.free - b.free), whips: bars.length, pattern_saved: baseline-bars.length, over };
}

// Повторяет выбор CutOptimizer::plan для общего расчёта нескольких изделий.
export function planBars(pieces, ...params) {
  const bins = new Map(), singles = [], pairs = [];
  let forced = false;
  for (const p of pieces) {
    if (!(p.pp === 2 || (!p.pp && p.pairDefault))) { singles.push(p); continue; }
    if (p.pp === 2) forced = true;
    const key = Number(p.len).toFixed(1) + '|' + (p.angle ?? '');
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(p);
  }
  for (const list of bins.values()) {
    let i = 0;
    for (; i+1 < list.length; i+=2) {
      const a = list[i], b = list[i+1];
      pairs.push({ ...a, mateLabel: b.label, mateNo: b.productNo,
        mark: [...new Set([a.mark, b.mark].filter(Boolean))].join(' + ') });
    }
    if (i < list.length) singles.push(list[i]);
  }
  if (!pairs.length) return packBars(pieces,...params);
  const pair = packBars(pairs,...params), one = packBars(singles,...params);
  const whips = 2*pair.whips + one.whips;
  let baseline=whips+2*pair.pattern_saved+one.pattern_saved;
  if (!forced && !pair.over && !one.over) {
    const single = packBars(pieces,...params);
    baseline=Math.min(baseline,single.whips+single.pattern_saved);
    if (single.whips < whips) return {...single,pattern_saved:baseline-single.whips,saved_whips:whips-single.whips};
  }
  return {bars:[...pair.bars.map(b=>({...b,count:2})),...one.bars], whips, pattern_saved:baseline-whips, paired:true, over:2*pair.over+one.over};
}
