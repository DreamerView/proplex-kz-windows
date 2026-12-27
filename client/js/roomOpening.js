// Контур проёма по наружным кромкам рам и соединителей, в координатах расчёта.
export function openingBands(g) {
  if (!(g.frames?.length > 1)) return [];
  const parts = [...g.frames, ...(g.connectors || [])].filter(p => p.w > 0 && p.h > 0);
  const xs = [...new Set([0,g.width,...parts.flatMap(p => [p.x,p.x+p.w])])].sort((a,b) => a-b);
  const bands = [];
  for (let i=1; i<xs.length; i++) {
    const l=xs[i-1], r=xs[i];
    const here = parts.filter(p => p.x < r && p.x+p.w > l);
    if (!here.length) return [];
    const top = Math.min(...here.map(p => p.y)), bottom = Math.max(...here.map(p => p.y+p.h));
    const last = bands[bands.length-1];
    if (last && last.top===top && last.bottom===bottom) last.r=r;
    else bands.push({l,r,top,bottom});
  }
  return bands;
}
export function hasBalcony(node) {
  return !!node && (!!node.balcony || !!node.children?.some(hasBalcony));
}

// Размер сам по себе не делает окно дверью. В том числе при смене шаблона.
export function atFloor(g,tree){
  if(g.cells?.some(c=>String(c.type).startsWith('door') && c.y+c.h>=g.height-2))return true;
  if(g.kind==='door' && (g.threshold || g.thresholds?.length))return true;
  return g.height>=1700 && (hasBalcony(tree)||g.kind==='door'||g.kind==='facade');
}

// План покрытия в координатах сцены. maxOrbit учитывает смену ориентации экрана.
export function groundPlan(style,floorStand,floor,maxOrbit){
  const reach=Math.max(16000,maxOrbit*2+4000);
  return {reach,span:2*reach,gy:floor-(floorStand?2:250),
    grass:!floorStand && ['house','garden'].includes(style)};
}
