import { doorFace, doorEdge, colors, arcPoint } from './doorVisual.js';

const rect=(x,y,w,h,r,color,line=.9)=>'<rect x="'+(x-w/2)+'" y="'+(y-h/2)+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'" stroke="#414950" stroke-width="'+line+'"/>';
const rod=(points,d,color)=>'<polyline points="'+points.map(p=>p.slice(0,2).join(',')).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="'+d+'" stroke-linejoin="round" stroke-linecap="round"/>';
export function faceSvg(f,out,color,uid,handle=true){
  let svg='';
  for(const p of doorFace(f,out)){
    if(!handle && p.mat==='paint')continue;
    const fill=colors[p.mat]||color;
    svg+=rect(p.x,p.y,p.w,p.h,p.r,fill,p.mat==='dark'?0:1.6);
    if(p.w>=14&&p.h>=12 && p.mat!=='dark')svg+=rect(p.x,p.y,p.w,p.h,p.r,'url(#'+uid+(p.w>p.h?'metalv':'metal')+')',0);
  }
  if(handle && f.grip==='arc'){
    const pts=Array.from({length:29},(_,i)=>arcPoint(f,i/28));
    svg+=rod(pts,30,'#505a65')+rod(pts,26,color)+rod(pts.map(([x,y])=>[x-4,y]),4,'#ffffff80');
  }
  return svg;
}

export function rimSvg(f,fixed){
  const parts=doorEdge(f)[fixed?'keepers':'rail'];
  const x=fixed?f.jamb+f.dir*8:f.edge+f.dir*7;
  return parts.map(p=>rect(x+p.z,p.y,p.w,p.h,Math.min(3,p.h/2),colors[p.mat])).join('');
}

export function closerSvg(f,open){
  const {pivot,mount,y,ay}=f.closer;
  const a=open*1.15, origin=f.dir<0?f.s.x:f.s.x+f.s.w;
  const x=origin+(pivot-origin)*Math.cos(a);
  const pts=[[x,y-32],[x+(mount-x)*.48,ay+10],[mount,ay]];
  return '<title>Доводчик</title>'+rect(mount,ay,72,23,5,colors.metal)+rod(pts,14,colors.dark)+rod(pts,10,colors.metal)+rect(...pts[1],16,16,8,colors.edge);
}
