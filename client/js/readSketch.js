import layers from './sketchDigits.js';

// Local adaptive threshold, then connected ink strokes. Never infer dimensions
// from the aspect ratio of a hand drawing. Only offer readable digit groups.
export function scanSheet({width:w,height:h,data}) {
  const N=w*h, integral=new Uint32Array(N), ink=new Uint8Array(N), queue=new Int32Array(N);
  for(let y=0;y<h;y++){
    let sum=0;
    for(let i=y*w;i<(y+1)*w;i++){
      sum+=(data[4*i]+2*data[4*i+1]+data[4*i+2])>>2;
      integral[i]=sum+(y?integral[i-w]:0);
    }
  }
  const d=Math.max(10,Math.round(Math.max(w,h)/55));
  for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++){
    const a=Math.max(0,x-d), b=Math.min(w-1,x+d), t=Math.max(0,y-d), u=Math.min(h-1,y+d);
    const mean=(integral[u*w+b]-integral[u*w+a]-integral[t*w+b]+integral[t*w+a])/((b-a)*(u-t));
    const i=y*w+x;
    if((data[4*i]+2*data[4*i+1]+data[4*i+2])/4<mean-26) ink[i]=1;
  }
  const parts=[], adjacent=[-w-1,-w,-w+1,-1,1,w-1,w,w+1];
  for(let i=0;i<N;i++){
    if(ink[i]!==1)continue;
    let n=1,x=w,y=h,r=0,b=0;
    queue[0]=i; ink[i]=2;
    for(let j=0;j<n;j++){
      const k=queue[j],X=k%w,Y=Math.floor(k/w);
      x=Math.min(x,X);y=Math.min(y,Y);r=Math.max(r,X);b=Math.max(b,Y);
      for(const a of adjacent) if(ink[k+a]===1){ink[k+a]=2;queue[n++]=k+a;}
    }
    if(n>=9&&Math.max(b-y,r-x)>=8)parts.push({x,y,w:r-x+1,h:b-y+1,n});
  }
  const frame=parts.filter(p=>p.w>w*.14&&p.h>h*.14&&p.n<p.w*p.h*.33).sort((a,b)=>b.w*b.h-a.w*a.h)[0];
  const out=[];
  function read(p,rot){
    if(p.w/p.h<.23)return [1,.92];
    const pixels=new Float32Array(140);
    for(let y=0;y<p.h;y++) for(let x=0;x<p.w;x++){
      const i=rot?(p.oy+x)*w+p.ox+p.h-1-y:(p.oy+y)*w+p.ox+x;
      if(!ink[i])continue;
      const X=Math.floor((x+.5)*10/p.w),Y=Math.floor((y+.5)*14/p.h);
      pixels[10*Y+X]+=140/(p.w*p.h);
    }
    const pass=(input,A,m)=>Array.from({length:m},(_,j)=>{
      let z=A[input.length*m+j];
      for(let i=0;i<input.length;i++)z+=Math.min(1,input[i])*A[i*m+j];
      return z/1000;
    });
    const hidden=pass(pixels,layers[0],56).map(v=>Math.max(0,v));
    const scores=Array.from({length:10},(_,j)=>hidden.reduce((sum,x,i)=>sum+x*layers[1][10*i+j],layers[1][560+j])/1000);
    const max=Math.max(...scores);
    return [scores.indexOf(max),1/scores.reduce((sum,x)=>sum+Math.exp(x-max),0)];
  }
  for(const rot of [false,true]){
    const glyphs=parts.map(p=>({ox:p.x,oy:p.y,...(rot?{x:p.y,y:w-p.x-p.w,w:p.h,h:p.w}:p)}))
      .filter(p=>p.h>=9&&p.h<Math.max(w,h)*.25&&p.w<1.18*p.h).slice(0,700).sort((a,b)=>a.x-b.x);
    const used=new Set();
    for(const start of glyphs){
      if(used.has(start))continue;
      const group=[start];let last=start;
      while(group.length<8){
        const next=glyphs.find(q=>!used.has(q)&&q.x>last.x && q.x>=last.x+last.w-2&&q.x-last.x-last.w<start.h*.72&&
          Math.abs(q.y+q.h/2-start.y-start.h/2)<start.h*.36 && q.h/start.h>.58 && q.h/start.h<1.58);
        if(!next)break;
        group.push(next);last=next;
      }
      if(group.length<3||group.length>4)continue;
      const ds=group.map(p=>read(p,rot)),value=Number(ds.map(a=>a[0]).join(''));
      if(value<300||value>6000||Math.min(...ds.map(a=>a[1]))<.44)continue;
      for(const p of group)used.add(p);
      const x=group.reduce((v,p)=>v+p.ox,0)/group.length,y=group.reduce((v,p)=>v+p.oy,0)/group.length;
      const side=rot||!!(frame&&(x<frame.x||x>frame.x+frame.w)&&y>frame.y&&y<frame.y+frame.h);
      out.push({value,side,x,y});
    }
  }
  return out.slice(0,20);
}
