// Projection in the product coordinate system (mm). Manufacturing sizes stay in Engine.
export const opensOut = c => !!c.awning || String(c.type).startsWith('door_out');

export function beadSeat(g, r, cuts) {
  // A 45° mitre runs from the visible opening to the base of the rebate.
  // Butt-cut lengths in aluminium must not be interpreted as a face width.
  if (g.material === 'alu' || g.kind === 'facade') return 22;
  for (let i=0; i<4; i++) {
    const d=cuts?.[i];
    if (!r || +d?.angle !== 45) continue;
    const seat=(+d.len - (i<2 ? r.w : r.h))/2;
    if (seat>=8 && seat<=35) return seat;
  }
  return 20;
}

// Engine already supplies the outer edge, including the rebate overlap.
// Intersect with the actual light on the recessed side only. Thresholds,
// meeting stiles and reverse profiles have different offsets on each edge.
export function sashFace(c, g, outside) {
  const s=c.sash, a=c.light, h=c.sash_h ?? g.sash_h;
  const lip=outside===opensOut(c);
  const pane=c.glazing || {x:s.x+h,y:s.y+h,w:s.w-2*h,h:s.h-2*h};
  let {x,y,w,h:height}=s;
  if (!lip && a && !String(c.type).startsWith('slide')) {
    const right=Math.min(x+w,a.x+a.w), bottom=Math.min(y+height,a.y+a.h);
    x=Math.max(x,a.x); y=Math.max(y,a.y);
    w=right-x; height=bottom-y;
  }
  const widths=[pane.y-y,y+height-pane.y-pane.h,pane.x-x,x+w-pane.x-pane.w];
  if (!(w>0 && height>0 && widths.every(n=>n>0))) {
    return {lip,rect:{x:s.x,y:s.y,w:s.w,h:s.h},widths:[h,h,h,h]};
  }
  return {lip,rect:{x,y,w,h:height},widths};
}
