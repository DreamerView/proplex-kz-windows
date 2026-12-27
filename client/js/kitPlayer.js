import {isJoint} from './pvcJoint.js';
import {sectionList,sectionFor} from './kitSections.js';
import {render} from './kitRender.js';
import {chapters,choose,clamp} from './kitMotion.js';

// A single isolated player is shared by the calculator and the offline presentation.
export function mountKit(host,onClose,demos){
 const root=host.shadowRoot||host.attachShadow({mode:'open'});
 root.innerHTML=`<style>
 :host{display:block;font:14px "Segoe UI",sans-serif;color:#e9f3ff;line-height:1.35;color-scheme:dark}
 *{box-sizing:border-box}
 section{background:#17283b;border:1px solid #52677c;border-radius:16px;overflow:hidden;box-shadow:0 22px 64px #08182b55}
 section.full{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;justify-content:center;align-items:center;background:#0c1825;border:0;border-radius:0}
 section.full>*{width:min(100vw,calc((100dvh - 138px)*16/9))}
 header,footer,.settings{display:flex;align-items:center;gap:8px;padding:10px 13px;flex-wrap:wrap}
 button,select{border:1px solid #43566e;background:#20354a;color:#f6fcff;font:inherit;border-radius:8px;min-height:32px;padding:4px 10px;cursor:pointer;max-width:100%}
 select{flex:1;min-width:130px}button:hover,select:hover{background:#334c62}button:focus-visible,select:focus-visible{outline:2px solid #64e8de}
 button.primary{background:#77ebe0;color:#142e40;border-color:transparent;font-weight:600;min-width:88px}
 canvas{display:block;width:100%;height:auto;aspect-ratio:16/9;touch-action:pan-y;cursor:grab}
 canvas:active{cursor:grabbing}input{min-width:50px;flex:1;accent-color:#63eadd;cursor:pointer}
 .settings{background:#1f3347;color:#c4d5e6;font-size:13px}.settings b{color:#76ede1}
 [hidden]{display:none!important}.msg{background:#334d65;font-size:14px;padding:15px;text-align:center}
 .settings select{flex:0 1 186px}.settings #profile{flex:1 1 205px;max-width:100%}.settings label{display:flex;flex:1;gap:10px;align-items:center}
 @media(max-width:650px){header,footer,.settings{gap:5px;padding:7px}button,select{font-size:12px;padding:3px 6px}button.primary{min-width:66px}.full{overflow:auto}.settings label{min-width:145px}section.full>*{width:100%;max-width:calc((100dvh - 150px)*16/9)}}
 </style><section><header><select aria-label="Узел"></select><button id="prev" title="Предыдущий узел">‹</button><button id="next" title="Следующий узел">›</button><button id="full">Развернуть</button><button id="close" aria-label="Закрыть">✕</button></header>
 <div class="msg" hidden>Нет актуального расчёта. Проверьте параметры изделия.</div>
 <canvas width="960" height="540" role="img"></canvas>
 <footer><button id="play" class="primary">Пауза</button><input id="time" aria-label="Ход анимации" type="range" min="0" max="1000"><button id="repeat">Сначала</button><button id="save" title="Сохранить текущий кадр Full HD">Кадр PNG</button><button id="dock">Вправо</button></footer>
 <div class="settings"><select id="profile" aria-label="3D-сечение по каталогу"></select><b>Демо</b><select id="fill" aria-label="Формула стеклопакета"><option>4-16-4</option><option selected>4-10-4-10-4</option><option>6-12-4-12-6</option></select><label>Разборка<input id="gap" type="range" min="0" max="100" value="0"></label></div></section>`;
 const $=q=>root.querySelector(q),panel=$('section'),canvas=$('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true}),menu=$('select'),ids=Object.keys(chapters);
 let previous=null,data=null,id='glass',t=0,angle=0,drag=null,raf=0,play=false,prev=0,last=0,manual=null,closed=false,pausedForTab=false;
 const profile=$('#profile');
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 $('#close').hidden=$('#dock').hidden=!!demos;
 $('.settings b').hidden=$('#fill').hidden=!demos;
 const paint=()=>{
  if(!data||closed)return;
  render(ctx,id,data,t,manual,angle);
  $('.settings label').firstChild.textContent=['door','pvcDoor','sash'].includes(id)?'Открытие ':id==='section'?'Сечение ':['post','rail'].includes(id)?'Поворот ':'Разборка ';
  $('#time').value=Math.round(t*1000);
  $('#gap').value=Math.round(100*(manual??(isJoint(id)?1-easeAt(t,.47,.66):id==='section'?easeAt(t,.1,.68):easeAt(t,.06,.34)*(1-easeAt(t,.49,.89)))));
  $('#play').textContent=play?'Пауза':t>=1?'Повтор':'Старт';
 };
 function easeAt(t,a,b){let x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
 function stop(){play=false;cancelAnimationFrame(raf);raf=0;pausedForTab=false}
 function tick(now){
  if(!play||closed)return;
  if(!prev)prev=now;
  if(now-last>=33||!last){
   t=clamp(t+(now-prev)/(isJoint(id)?12500:5000));prev=last=now;
   if(t>=1)stop();
   paint()
  }
  if(play)raf=requestAnimationFrame(tick)
 }
 function start(reset=false){
  stop();if(!data)return;
  if(reset||t>=1||manual!==null)t=0;
  manual=null;prev=last=0;play=true;raf=requestAnimationFrame(tick);paint()
 }
 function select(k){
  if(!k)return;
  if(k==='section'){
   if(!profile.value)return;
   data={...previous,section:profile.value,fromOrder:!demos&&!!previous?.skus?.includes(profile.value)};
   angle=0;manual=null;stop();id=k;
   menu.value=k;$('#fill').hidden=true;
   canvas.setAttribute('aria-label','Сечение '+profile.value);
   if(reduced){t=1;paint()}else start(true);
   return;
  }
  profile.value='';
  id=k;menu.value=k;angle=0;manual=null;stop();
  if(demos){
   data={...demos[ids.indexOf(id)]};
   if(['glass','glazing','seal','bead'].includes(id)){
    const formula=$('#fill').value,mm=formula.split('-').reduce((a,b)=>a+Number(b),0);
    Object.assign(data,{mm,formula,depths:String(mm)})
   }
   $('#fill').hidden=!['glass','glazing','seal','bead'].includes(id)
  }
  canvas.setAttribute('aria-label',chapters[id].slice(0,3).join('. '));
  if(reduced){t=.45;paint()}else start(true);
 }
 function update(s){
  if(closed)return;
  const old=previous;if(s)previous=s;
  stop();data=s;
  $('.msg').hidden=!!s;canvas.hidden=$('footer').hidden=$('.settings').hidden=!s;
  menu.disabled=$('#prev').disabled=$('#next').disabled=!s;
  if(!s){ctx.clearRect(0,0,canvas.width,canvas.height);return}
  const active=ids.filter((k,i)=>demos||k==='glass'||!s.glassOnly&&(s.facade?i<16:s.pvc?i>=19||k==='threshold'&&s.door:i>=16&&i<=18));
  menu.replaceChildren(...active.map(k=>new Option(String(ids.indexOf(k)+1).padStart(2,'0')+'  ·  '+chapters[k][0],k)));
  const refs=demos?[]:s.skus||[],lastProfile=profile.value;
  const sectionOption=new Option('Сечение из каталога','section');
  const matches=refs.map(sectionFor).filter(Boolean);
  const option=(a,local)=>new Option((local?'Изделие · ':'')+a.sku+' · '+a.name.split(' · ')[0]+' · '+a.W+' × '+a.H+' мм',a.sku);
  profile.replaceChildren(new Option('3D-сечения · '+sectionList.length,''),...matches.map(a=>option(a,true)),...sectionList.filter(a=>!matches.includes(a)).map(a=>option(a,false)));
  menu.add(sectionOption);
  let picked=choose(s,old);
  const changed=old&&refs.find(k=>!old.skus?.includes(k));
  if(!demos&&s.skus?.length&&!s.pvc&&!s.door&&!s.facade&&!s.glassOnly&&(!old||old.sys!==s.sys)){profile.value=refs[0];select('section');return}
  if(changed&&!picked&&s.sys===old.sys){profile.value=changed;select('section');return}
  if(id==='section'&&!picked&&lastProfile&&(!old?.skus?.includes(lastProfile)||refs.includes(lastProfile))){profile.value=lastProfile;select('section');return}
  select(active.includes(picked)?picked:active.includes(id)?id:active[0])
 }
 profile.onchange=()=>select(profile.value?'section':choose(previous,null));
 const jump=k=>{
  if(k==='section'&&!profile.value)profile.selectedIndex=1;
  select(k)
 };
 menu.onchange=()=>jump(menu.value);$('#fill').onchange=()=>select(id);
 for(let [key,direction] of [['#prev',-1],['#next',1]])$(key).onclick=()=>{
  if(id==='section'){
   const n=profile.length-1;
   profile.selectedIndex=1+(profile.selectedIndex-1+direction+n)%n;select(id);return;
  }
  jump(menu.options[(menu.selectedIndex+direction+menu.length)%menu.length].value);
 };
 $('#play').onclick=()=>{if(play){stop();paint()}else start()};
 $('#repeat').onclick=()=>{angle=0;start(true)};
 $('#time').oninput=e=>{stop();manual=null;t=e.target.value/1000;paint()};
 $('#gap').oninput=e=>{stop();manual=e.target.value/100;t=.48;paint()};
 $('#dock').onclick=()=>{const right=host.style.right==='12px';host.style.left=right?'12px':'auto';host.style.right=right?'auto':'12px';$('#dock').textContent=right?'Вправо':'Влево'};
 $('#full').onclick=()=>{const full=panel.classList.toggle('full');$('#full').textContent=full?'Свернуть':'Развернуть';canvas.width=full?1440:960;canvas.height=canvas.width*9/16;paint()};
 $('#close').onclick=()=>onClose?.();
 $('#save').onclick=()=>{
  if(!data)return;
  const c=document.createElement('canvas');c.width=1920;c.height=1080;
  render(c.getContext('2d'),id,data,t,manual,angle);
  const a=document.createElement('a');a.download='WinProplex-'+(id==='section'?profile.value:id)+'.png';a.href=c.toDataURL('image/png');a.click()
 };
 canvas.onpointerdown=ev=>{if(!data)return;drag=[ev.clientX,angle];canvas.setPointerCapture(ev.pointerId)};
 canvas.onpointermove=ev=>{if(!drag)return;angle=Math.max(-23,Math.min(23,drag[1]+(ev.clientX-drag[0])*68/canvas.clientWidth));if(!play)paint()};
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>drag=null;
 const visible=()=>{if(document.hidden&&play){stop();pausedForTab=true}else if(!document.hidden&&pausedForTab)start()};
 const key=e=>{if(e.key==='Escape'&&panel.classList.contains('full')){e.preventDefault();e.stopPropagation();$('#full').click()}};
 document.addEventListener('visibilitychange',visible);document.addEventListener('keydown',key,true);
 if(demos)update(demos[1]);
 return {update,destroy(){closed=true;stop();root.replaceChildren();document.removeEventListener('visibilitychange',visible);document.removeEventListener('keydown',key,true)}}
}
