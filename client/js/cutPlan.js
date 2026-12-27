/** Раскрой хлыстов «первый подходящий по убыванию» (как на сервере, без парной резки): одинаковые хлысты — одной строкой (rep). */
function packBars(pieces, whip, kerf, trimA, trimB, remMin) {
  const usable = whip - trimA - trimB;
  let over=0;
  const fit=pieces.filter(p=>{if(+p.len<=usable)return true;over+=+p.len;return false;}).sort((a,b)=>b.len-a.len);
  const min=+(fit[fit.length-1]?.len||0);
  function pack(bestFit){
    const bars=[], open=new Set();
    let largest=0;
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
    for(const b of bars)largest=Math.max(largest,b.free);
    return {bars,largest};
  }
  const f=pack(false), b=pack(true);
  const bars=(b.bars.length<f.bars.length || (b.bars.length===f.bars.length && b.largest>f.largest)?b:f).bars;
  const out = new Map();
  for (const b of bars) {
    const free = Math.round(Math.max(0, b.free));
    // Сжимаем повторы лишь при одинаковом назначении всех резов на обоих хлыстах.
    const k = JSON.stringify(b.pieces.map(q => [q.len, q.angle, q.mark, q.label, q.productNo, q.mateLabel, q.mateNo]));
    if (out.has(k)) out.get(k).rep++;
    else out.set(k, { pieces: b.pieces, free, used: b.pieces.reduce((a, q) => a + +q.len, 0), remnant: remMin > 0 && free >= remMin, count: 1, rep: 1 });
  }
  return { bars: [...out.values()].sort((a, b) => a.free - b.free), whips: bars.length, over };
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
  if (!forced && !pair.over && !one.over) {
    const single = packBars(pieces,...params);
    if (single.whips < whips) return {...single,saved_whips:whips-single.whips};
  }
  return {bars:[...pair.bars.map(b=>({...b,count:2})),...one.bars], whips, paired:true, over:2*pair.over+one.over};
}
