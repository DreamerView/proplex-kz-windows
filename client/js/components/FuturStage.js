import {ref,onMounted,onBeforeUnmount,watch} from 'vue';
import {mechanism,binaryModel} from '../hwkit/futurMesh.js';
const names={set:'Общий вид стенда',corner:'Угловая передача',keep:'Периметральный зацеп',tilt:'Откидная ответная планка',base:'Нижняя петля с накладкой',leaf:'Нижняя петля створки',upper:'Верхняя петля со штифтом',wing:'Верхняя петля створки',gear:'Основной привод',stay:'Поворотно-откидные ножницы',back:'Привод ножниц',ext:'Удлинитель',lift:'Приподниматель-блокиратор',ramp:'Трамплин приподнимателя'};
export default {
 props:['initial','sku'],
 setup(p){
  const host=ref(),id=ref(p.initial),error=ref(''),ready=ref(false);
  let T,renderer,cam,scene,orbit,model,obs,disposed=false;
  const render=()=>{if(renderer&&model)renderer.render(scene,cam)};
  function fit(){
   if(!model||!host.value||!renderer)return;
   const w=host.value.clientWidth,h=host.value.clientHeight;if(!w||!h)return;
   const v=new T.Box3().setFromObject(model).getSize(new T.Vector3());
   const d=Math.max(v.y+v.z*.36,(v.x+v.z*.6)*h/w)*.65;
   Object.assign(cam,{top:d,bottom:-d,left:-d*w/h,right:d*w/h});cam.updateProjectionMatrix();renderer.setSize(w,h);render();
  }
  function view(a=.44,b=.31){
   if(!cam||!orbit)return;cam.zoom=1;cam.position.set(a,b,1).normalize().multiplyScalar(1200);orbit.target.set(0,0,0);cam.lookAt(0,0,0);orbit.update();fit()
  }
  function zoom(f){if(cam){cam.zoom=Math.min(10,Math.max(.45,cam.zoom*f));cam.updateProjectionMatrix();render()}}
  function clear(){if(model){scene.remove(model);model.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});model=null}}
  function change(){
   if(!scene)return;clear();model=mechanism(T,id.value,id.value===p.initial?p.sku||'':'');scene.add(model);
   view(.44,id.value==='set'?.14:.31);ready.value=true
  }
  function save(){
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([binaryModel(T,model)],{type:'model/gltf-binary'}));
   a.download='Futuruss-'+id.value+(p.sku&&id.value===p.initial?'-'+p.sku.replace(/[^a-z0-9.-]/ig,'_'):'')+'.glb';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  onMounted(async()=>{
   try{
    const [three,{OrbitControls}]=await Promise.all([import('three'),import('three/addons/controls/OrbitControls.js')]);if(disposed)return;
    T=three;scene=new T.Scene();cam=new T.OrthographicCamera(-1,1,1,-1,.1,3500);
    renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio));
    host.value.append(renderer.domElement);
    orbit=new OrbitControls(cam,renderer.domElement);orbit.minZoom=.45;orbit.maxZoom=10;orbit.addEventListener('change',render);
    scene.add(new T.HemisphereLight(0xf3f8ff,0xb7bfd4,1.55));
    for(const [x,y,z,c,power] of [[4,6,5,0xfff3db,2.4],[-4,1,3,0xc0dfff,1.75],[1,-4,-3,0xffffff,2.3],[-2,3,-2,0xdceaff,1.6]]){
     const light=new T.DirectionalLight(c,power);light.position.set(x,y,z);scene.add(light);
    }
    change();obs=new ResizeObserver(fit);obs.observe(host.value);
   }catch(e){error.value='3D недоступно. Проверьте WebGL в браузере.';if(T&&!model){scene=new T.Scene();change()}}
  });
  watch(id,change);onBeforeUnmount(()=>{disposed=true;obs?.disconnect();orbit?.dispose();clear();renderer?.dispose();renderer?.domElement.remove()});
  return {names,id,host,view,zoom,save,ready,error};
 },
 template:`<div class="fut-work">
 <select aria-label="Модель фурнитуры" v-model="id"><option v-for="(label,k) in names" :value="k">{{label}}{{sku&&initial===k?' · '+sku:''}}</option></select>
 <div ref="host" class="fut-stage"><span v-if="error||!ready">{{error||'Загружаю модель…'}}</span></div>
 <div class="fut-tools"><button type="button" @click="view(0,0)">Спереди</button><button type="button" @click="view()">Изометрия</button>
 <button type="button" aria-label="Отдалить" @click="zoom(.8)">−</button><button type="button" aria-label="Приблизить" @click="zoom(1.25)">+</button>
 <button type="button" :disabled="!ready" @click="save">Скачать GLB ↓</button></div>
 <small>Тяните для вращения · колесо или два пальца для масштаба. Модель семейства по фото. Размеры и скрытые узлы условны. Для монтажа используйте чертёж производителя.</small></div>`
};
