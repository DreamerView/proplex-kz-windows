// Ортографическая проекция. У тонких стенок сортировка по центру грани
// даёт ложные перекрытия. Глубина и выбор детали вычисляются в одной точке.
export function makeBuffer(width,height){
  return {width,height,depth:new Float32Array(width*height),ids:new Uint8Array(width*height),keys:[]};
}

export function raster({faces,bounds},buffer,pixels,dimensioned=false){
  const {width:w,height:h,depth,ids,keys}=buffer;
  const [x0,y0,x1,y1]=bounds;
  const scale=Math.min((w-(dimensioned?200:80))/Math.max(1,x1-x0),(h-(dimensioned?182:74))/Math.max(1,y1-y0));
  const cx=(w-(x1+x0)*scale)/2-.5+(dimensioned?64:0),cy=(h-(y1+y0)*scale)/2-.5-(dimensioned?53:0);
  depth.fill(Infinity);ids.fill(0);keys.length=0;
  for(const f of faces){
    let id=keys.indexOf(f.key)+1;
    if(!id)id=keys.push(f.key);
    const [a,b,,d]=f.points;
    const x=a[0]*scale+cx,y=a[1]*scale+cy;
    const ax=(b[0]-a[0])*scale,ay=(b[1]-a[1])*scale,az=b[2]-a[2];
    const bx=(d[0]-a[0])*scale,by=(d[1]-a[1])*scale,bz=d[2]-a[2];
    const det=ax*by-ay*bx;
    if(Math.abs(det)<1e-6)continue;
    const du=by/det,dv=-ay/det,wu=Math.abs(det)/Math.hypot(bx,by),wv=Math.abs(det)/Math.hypot(ax,ay);
    const left=Math.max(0,Math.ceil(x+Math.min(0,ax)+Math.min(0,bx)-1e-6));
    const right=Math.min(w-1,Math.floor(x+Math.max(0,ax)+Math.max(0,bx)+1e-6));
    const top=Math.max(0,Math.ceil(y+Math.min(0,ay)+Math.min(0,by)-1e-6));
    const bottom=Math.min(h-1,Math.floor(y+Math.max(0,ay)+Math.max(0,by)+1e-6));
    const [r,g,bl]=f.rgb;
    for(let j=top;j<=bottom;j++){
      let u=(left-x)*du-(j-y)*bx/det,v=(left-x)*dv+(j-y)*ax/det;
      for(let i=left,t=j*w+left;i<=right;i++,t++,u+=du,v+=dv){
        if(u< -1e-6||u>1.000001||v< -1e-6||v>1.000001)continue;
        if(f.circle&&(u-.5)**2+(v-.5)**2>.25)continue;
        const z=a[2]+u*az+v*bz;
        if(z>=depth[t])continue;
        depth[t]=z;ids[t]=id;
        const edge=Math.min(Math.min(u,1-u)*wu,Math.min(v,1-v)*wv);
        const shade=f.smooth?1:.65+.35*Math.min(1,Math.max(0,edge-.25)),k=t*4;
        const opacity=f.dim ? .32 : 1,light=240*(1-opacity);
        pixels[k]=r*shade*opacity+light;pixels[k+1]=g*shade*opacity+light;
        pixels[k+2]=bl*shade*opacity+light;pixels[k+3]=255;
      }
    }
  }
  return [x0*scale+cx,y0*scale+cy,x1*scale+cx,y1*scale+cy];
}

export function dimensionEnd(ctx,[x0,y0,x1,y1],profile){
  const rail=profile.key==='rail';
  ctx.save();
  ctx.strokeStyle='#467690';ctx.fillStyle='#174763';ctx.lineWidth=2;
  ctx.textAlign='center';ctx.font='600 40px Arial, sans-serif';
  function line(x,y,length,label,angle){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.beginPath();ctx.moveTo(0,54);ctx.lineTo(length,54);
    for(const dx of [0,length]){
      ctx.moveTo(dx,14);ctx.lineTo(dx,72);
      ctx.moveTo(dx-9,63);ctx.lineTo(dx+9,45);
    }
    ctx.stroke();ctx.fillText(label+' мм',length/2,103);ctx.restore();
  }
  line(x0,y1,x1-x0,rail?profile.depth:profile.width,0);
  line(x0,y0,y1-y0,rail?profile.width:profile.depth,Math.PI/2);
  ctx.restore();
}

// Учитываем свободные поля у canvas с object-fit:contain.
export function pick(buffer,rect,x,y){
  if(!buffer)return '';
  const {width:w,height:h,keys,ids}=buffer,fit=Math.min(rect.width/w,rect.height/h);
  if(!(fit>0))return '';
  const i=Math.floor((x-rect.left-(rect.width-w*fit)/2)/fit);
  const j=Math.floor((y-rect.top-(rect.height-h*fit)/2)/fit);
  return i>=0&&j>=0&&i<w&&j<h ? keys[ids[j*w+i]-1]||'' : '';
}
