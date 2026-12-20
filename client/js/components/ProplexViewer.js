import {sectionCanvas} from '../sectionCanvas.js';
import {ref,computed,watch,onBeforeUnmount,nextTick} from 'vue';
import {catalog,proplex,drawing,extrudeSection} from '../proplex.js';

export default {
 props:['cuts','sku'],
 template:`
 <button type="button" class="px-open" :class="{'px-float':!sku}" @click.stop="open">{{sku?'Открыть 3D':'Сечения · 3D'}}</button>
 <dialog class="px-dialog" ref="dialog" @keydown.stop @close="clear" @click.self="dialog.close()">
  <div class="px-body">
   <header><b>ПРОПЛЕКС · Каталог 2025</b><button type="button" aria-label="Закрыть каталог" @click="dialog.close()">✕</button></header>
   <select v-model="id" aria-label="Артикул ПРОПЛЕКС">
    <optgroup v-if="current.length" label="В изделии"><option v-for="i in current" :value="i">{{label(i)}}</option></optgroup>
    <optgroup v-for="group in groups" :label="group.name"><option v-for="i in group.ids" :value="i">{{label(i)}}</option></optgroup>
   </select>
   <div class="px-grid" :class="{'px-single':item.img}">
    <section><img :src="drawing(item)" :alt="item.name"><b>{{item.name}} {{item.dim ? ' · '+item.dim+' мм':''}}</b>
     <span>{{item.sku.join(' / ')}}</span>
     <span v-if="item.steel">Армирование по каталогу · {{item.steel}}</span>
     <span v-if="glass">Заполнение с уплотнителем 254 / 255, мм<br>Basis, Optima, Out-Door · {{glass[0]}}<br>Comfort, Premium, Hit · {{glass[1]}}</span>
    </section>
    <section v-show="!item.img" class="px-space"><div ref="host"></div>
     <span v-if="error">{{error}}</span>
     <button type="button" @click="reset">Сбросить вид</button>
    </section>
   </div>
   <small>Лист {{item.page}} · {{item.img?'Иллюстрация из буклета. Сечение не указано.':'Вращайте мышью или пальцем. Масштаб — колесом или двумя пальцами. Модель по контуру буклета, длина образца условная. Для изготовления нужен заводской чертёж.'}}</small>
  </div>
 </dialog>`,
 setup(props){
  const id=ref(0),dialog=ref(),host=ref(),error=ref('');
  const item=computed(()=>catalog[id.value]);
  const current=computed(()=>[...new Set((props.cuts||[]).map(x=>catalog.indexOf(proplex(x.sku))).filter(i=>i>=0))]);
  const groups=computed(()=>['Окна и двери','Армирование','Дополнительные профили','Штапики','Уплотнители','Комплектация'].map((name,n)=>({name,ids:catalog.map((d,i)=>i).filter(i=>!current.value.includes(i)&&i>=[0,15,27,54,60,65][n]&&i<[15,27,54,60,65,catalog.length][n])})).filter(g=>g.ids.length));
  const glass=computed(()=>[['6–8 / 4–6','14 / 12'],['18 / 16','26 / 24'],['26 / 24','34 / 32'],['26 / 24','34 / 32'],['32 / 30','40 / 38'],['34 / 32','42 / 40']][id.value-54]);
  function label(i){
   const d=catalog[i],code=props.cuts?.find(x=>proplex(x.sku)===d)?.sku||d.sku[0];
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
    dispose=()=>{observer.disconnect();orbit.dispose();geo.dispose();materials.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();};
   }catch(e){
    if(token!==version)return;
    host.value.replaceChildren();
    const fallback=sectionCanvas(host.value,item.value);
    home=fallback.reset;dispose=fallback.dispose;
   }
  }
  function open(){id.value=Math.max(0,props.sku?catalog.indexOf(proplex(props.sku)):current.value[0]??0);nextTick(()=>{dialog.value.showModal();show();});}
  watch(id,show,{flush:'post'});onBeforeUnmount(clear);
  return {id,item,dialog,host,error,open,clear,reset:()=>home?.(),groups,current,label,drawing,glass};
 }
};
