import {ref,computed,watch,onBeforeUnmount,nextTick} from 'vue';
import {inserts,wallNote} from '../steelInsert.js';
import {catalog,sectionOf,productSections,drawing,extrudeSection} from '../proplex.js';

export default {
 props:['cuts','sku','name','bom','system'],
 template:`
 <button type="button" class="px-open" :class="{'px-float':!sku}" @click.stop="open">{{sku?'Открыть 3D':'Сечения · 3D'}}</button>
 <dialog class="px-dialog" ref="dialog" @keydown.stop @close="opened=false;clear()" @click.self="dialog.close()">
  <div v-if="mountedOnce" class="px-body">
   <header><b>ПРОПЛЕКС · Каталог 2025</b><button type="button" aria-label="Закрыть каталог" @click="dialog.close()">✕</button></header>
   <select v-model="id" aria-label="Артикул ПРОПЛЕКС">
    <optgroup v-if="current.length" label="В изделии"><option v-for="i in current" :value="i">{{label(i)}}</option></optgroup>
    <optgroup v-for="group in groups" :label="group.name"><option v-for="i in group.ids" :value="i">{{label(i)}}</option></optgroup>
   </select>
   <div class="px-grid" :class="{'px-single':item.img}">
    <section><button v-if="detail" type="button" class="px-detail" aria-label="Увеличить чертёж с размерами" @click="$refs.enlarged.showModal()"><img :src="detail" :alt="item.name"></button>
     <div v-else-if="canMeasure && !measureError" class="px-loading">Загрузка чертежа…</div>
     <img v-else :src="drawing(item)" :alt="item.name">
     <small v-if="measureError">Не удалось загрузить размерный лист</small>
     <dialog class="px-enlarged" ref="enlarged" @click="$refs.enlarged.close()" @keydown.stop>
      <button type="button" aria-label="Закрыть чертёж">✕</button>
      <img v-if="detail" :src="detail" :alt="item.name">
     </dialog>
     <small v-if="matched?.example">Пример сечения · точный артикул в буклете не найден</small>
     <small v-if="id===53 && matched && /40\\s*[xх×]\\s*60|60\\s*[xх×]\\s*40/i.test(matched.name)">В расчёте 40 × 60 мм. В буклете 65 × 52 мм. Сверьте с поставщиком.</small>
     <span v-if="glass">Заполнение с уплотнителем 254 / 255, мм<br>Basis, Optima, Out-Door · {{glass[0]}}<br>Comfort, Premium, Hit · {{glass[1]}}</span>
    </section>
    <section v-show="!item.img" class="px-space"><div ref="host"></div>
     <span v-if="error">{{error}}</span>
     <button type="button" @click="reset">Сбросить вид</button>
    </section>
   </div>
   <div class="px-line px-spec" v-if="steel||id<15">
    <template v-if="steel">
     <label><input type="checkbox" v-model="withSteel"> С армированием</label>
     <span>{{steel.actual?'Металл в расчёте':'Металл по каталогу'}} · арт.
      <select v-if="options.length>1" v-model.number="steelIndex" aria-label="Армирование для просмотра" class="px-metal">
       <option v-for="(s,j) in options" :value="j">{{s.label}}</option>
      </select><b v-else>{{steel.article}}</b>
     </span>
     <span>{{steel.dimensions}} мм</span>
     <span v-if="steel.gauge">Стенка металла <b>{{steel.gauge}}</b></span>
     <small v-else>Толщина не задана · ориентир 1,5 / 2,0 мм</small>
    </template>
    <small v-if="id<15" style="flex-basis:100%">Лицевая стенка ПВХ · {{wall?'класс '+wall:'класс A от 3,0 мм · B от 2,5 мм'}} (ГОСТ 30673-2013)</small>
   </div>
   <small>Лист {{item.page}} · {{item.img?'Иллюстрация из буклета. Сечение не указано.':'3D-модель и посадка металла показаны схематично. Для изготовления нужен заводской чертёж.'}}</small>
  </div>
 </dialog>`,
 setup(props){
  const id=ref(0),dialog=ref(),host=ref(),error=ref('');
  const item=computed(()=>catalog[id.value]);
  const detail=ref(''),measureError=ref(false);
  const canMeasure=computed(()=>id.value<60 && ![47,51].includes(id.value) && !!item.value.polys);
  const sheets=[()=>import('../proplexDims0.js'),()=>import('../proplexDims1.js'),()=>import('../proplexDims2.js')];
  const opened=ref(false), mountedOnce=ref(false);
  watch([id,opened],async ([i,on],_,cancel)=>{
   detail.value='';measureError.value=false;
   if(!on||!canMeasure.value||!dialog.value?.open)return;
   let active=true;cancel(()=>{active=false;});
   try{
    const data=(await sheets[Math.floor(i/20)]()).default[i%20];
    if(active && !data)measureError.value=true;
    if(active && data)detail.value='data:image/png;base64,'+data;
   }catch{if(active)measureError.value=true;}
  });
  const rows=computed(()=>[...(props.sku?[{sku:props.sku,name:props.name}]:[]),...(props.cuts||[]),...(props.bom||[])]);
  const matches=computed(()=>productSections(rows.value));
  const current=computed(()=>Array.from(matches.value.keys()));
  const matched=computed(()=>matches.value.get(id.value));
  const withSteel=ref(false),steelIndex=ref(0);
  const options=computed(()=>inserts(id.value,matched.value?props.cuts||[]:[]));
  const steel=computed(()=>options.value[steelIndex.value]||options.value[0]);
  const wall=computed(()=>matched.value?wallNote(props.system||matched.value.name||''):'');
  const insert=computed(()=>withSteel.value?steel.value?.part:null);
  watch(id,()=>{steelIndex.value=0;});
  const groups=computed(()=>['Окна и двери','Армирование','Дополнительные профили','Штапики','Уплотнители','Комплектация'].map((name,n)=>({name,ids:catalog.map((d,i)=>i).filter(i=>!current.value.includes(i)&&i>=[0,15,27,54,60,65][n]&&i<[15,27,54,60,65,catalog.length][n])})).filter(g=>g.ids.length));
  const glass=computed(()=>[['6–8 / 4–6','14 / 12'],['18 / 16','26 / 24'],['26 / 24','34 / 32'],['26 / 24','34 / 32'],['32 / 30','40 / 38'],['34 / 32','42 / 40']][id.value-54]);
  function label(i){
   const d=catalog[i],code=matches.value.get(i)?.sku||d.sku[0];
   return code+' · '+d.name+(d.dim?' · '+d.dim+' мм':'');
  }
  let dispose,version=0,home;
  function clear(){version++;dispose?.();dispose=home=null;}
  async function show(){
   clear();error.value='';
   if(item.value.img||!dialog.value?.open)return;
   const token=version;
   try{
    const [T,{OrbitControls}]=await Promise.all([import('three'),import('three/addons/controls/OrbitControls.js')]);
    if(token!==version)return;
    const el=host.value,renderer=new T.WebGLRenderer({antialias:true,alpha:true});
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,1,.01,50);
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    el.append(renderer.domElement);
    const orbit=new OrbitControls(cam,renderer.domElement);
    orbit.enablePan=false;orbit.minDistance=.85;orbit.maxDistance=14;
    const d=item.value,scale=1/Math.max(d.w,d.h);
    const geo=extrudeSection(T,d,1.15,d.w*scale,d.h*scale);
    const materials=[0x447cab,0xd8e4ef].map(color=>new T.MeshStandardMaterial({color,roughness:.76,side:T.DoubleSide}));
    scene.add(new T.Mesh(geo,materials),new T.HemisphereLight(0xffffff,0x8393a9,1.65));
    let core;
    if(insert.value){
     core=extrudeSection(T,insert.value,1.144,d.w*scale,d.h*scale);
     materials.push(...[0xf78b38,0xbb6225].map(color=>new T.MeshStandardMaterial({color,side:T.DoubleSide})));
     scene.add(new T.Mesh(core,materials.slice(-2)));
    }
    const sun=new T.DirectionalLight(0xffffff,2.1);sun.position.set(3,5,4);scene.add(sun);
    const render=()=>renderer.render(scene,cam);
    orbit.addEventListener('change',render);
    home=()=>{cam.position.set(1.55,1.05,2.65).multiplyScalar(Math.max(1,1/cam.aspect));orbit.update();render();};
    const observer=new ResizeObserver(()=>{
     if(!el.clientHeight||!el.clientWidth)return;
     renderer.setSize(el.clientWidth,el.clientHeight,false);
     cam.aspect=el.clientWidth/el.clientHeight;cam.updateProjectionMatrix();home();
    });
    observer.observe(el);
    dispose=()=>{observer.disconnect();orbit.dispose();geo.dispose();core?.dispose();materials.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();};
   }catch(e){
    if(token!==version)return;
    let sectionCanvas;
    try { ({sectionCanvas}=await import('../sectionCanvas.js')); }
    catch { if(token===version)error.value='Не удалось загрузить просмотр сечения'; return; }
    if(token!==version || !host.value)return;
    host.value.replaceChildren();
    const fallback=sectionCanvas(host.value,item.value,insert.value);
    home=fallback.reset;dispose=fallback.dispose;
   }
  }
  function open(){mountedOnce.value=true;id.value=Math.max(0,props.sku?catalog.indexOf(sectionOf(props.sku,props.name)?.part):current.value[0]??0);nextTick(()=>{dialog.value.showModal();opened.value=true;show();});}
  watch([id,insert],show,{flush:'post'});onBeforeUnmount(clear);
  return {mountedOnce,opened,wall,id,item,matched,options,steel,steelIndex,withSteel,insert,detail,canMeasure,measureError,dialog,host,error,open,clear,reset:()=>home?.(),groups,current,label,drawing,glass};
 }
};
