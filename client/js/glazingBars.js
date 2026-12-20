// Coordinates from resolveBars, in product mm, including clipped chords on shaped glazing.
export function glazingBars(p) {
  const b=p?.bars, r=p?.rect;
  if (!b || !r || !(b.w>0) || p.glass?.kind==='panel') return [];
  const out=[];
  for (const vertical of [true,false]) {
    const axes=vertical?b.v:b.h, span=vertical?b.vs:b.hs;
    (axes||[]).forEach((axis,i)=>{
      const [a,z]=span?.[i] || (vertical?[r.y,r.y+r.h]:[r.x,r.x+r.w]);
      if (!(z>a)) return;
      out.push(vertical ? {x:axis-b.w/2,y:a,w:b.w,h:z-a,vertical}
                        : {x:a,y:axis-b.w/2,w:z-a,h:b.w,vertical});
    });
  }
  return out;
}
