import {ref,computed} from 'vue';
const nodes=[
 ['frame','Рама · импост',[['mullion_add','Прибавка с торца'],['weld_allow','Припуск на сварку'],['reinf_inset_mullion','Отступ стали']]],
 ['cross','Импост · импост',[['mullion_add','Прибавка с торца'],['sash_mullion_add','Внутри створки']]],
 ['sash','Створка · рама',[['sash_overlap','Нахлёст'],['falz_deduct','Вычет до фальца, суммарно'],['shtulp_gap','Зазор штульпа'],['shtulp_add','Прибавка штульпа']]],
 ['fill','Стекло · штапик',[['glass_bite','Глубина захода'],['glass_gap','Зазор до дна'],['bead_add','Прибавка с торца'],['bead_butt','Вычет встык']]],
 ['door','Дверь · порог',[['sash_overlap','Общий нахлёст'],['threshold_overlap','Нахлёст на порог'],['threshold_add','Прибавка порога']]],
 ['fac','Стойка · ригель',[['mullion_add','Прибавка ригеля'],['glass_bite','Глубина захода'],['glass_gap','Зазор до дна']]]
];
export default {
 props:['base','sys','live','hint','labels'],emits:['edit','flush','save'],
 setup(p){
  const s=p.sys,fac=s.kind==='facade',alu=s.material==='alu';
  const list=nodes.filter(([k])=>fac?k==='fac':k!=='fac'&&(k!=='door'||s.kind==='door'));
  const key=ref(list[0][0]),size=ref(1000);
  const fields=computed(()=>list.find(([k])=>key.value===k)[2].filter(([f])=>!alu||!['reinf_inset_mullion','weld_allow'].includes(f)));
  const articles=computed(()=>[...p.base.profiles.filter(g=>['mullion','frame','sash'].includes(g.role)).flatMap(g=>g.items),...p.base.addons].filter(a=>+a.active));
  const sample=computed(()=>{
    const z=p.sys,n=+size.value;if(!(n>0))return [];
    const v=(f,d=0)=>z[f]==null||z[f]===''?d:+z[f],ov=v('sash_overlap'),bite=v('glass_bite')-v('glass_gap'),add=v('mullion_add');
    const weld=z.mullion_joint==='weld',sash=n+ov*2;
    if(key.value==='frame'||key.value==='cross')return [['Два торца · длина профиля',n+2*(weld?v('weld_allow'):add)],['Импост внутри створки',n+2*v('sash_mullion_add',add)]];
    if(key.value==='sash')return [['Габарит по наплавам',sash],['По фальцу',z.falz_deduct==null?null:sash-v('falz_deduct')]];
    if(key.value==='door')return [['Высота с порогом',n+ov+v('threshold_overlap',ov)],['Высота без нижнего нахлёста',n+ov]];
    if(fac)return [['Ригель · базовая длина',n+2*add],['Заполнение по свету до округления',n+2*bite]];
    return [['Чистый заход с края',bite],['Заполнение до округления',n+2*bite],['Штапик по горизонтали',n+2*v('bead_add')],['Штапик по вертикали',n+2*(v('bead_add')-v('bead_butt'))]];
  });
  return {list,fields,articles,fac,alu,key,size,sample};
 },
 template:`
 <section class="wk">
  <nav class="wb-switch"><button type="button" v-for="a in list" :key="a[0]" :aria-pressed="key===a[0]" @click="key=a[0]">{{a[1]}}</button></nav>
  <div class="wk-grid">
    <div><b>Параметры системы · мм</b><p>Изменения сохраняются автоматически для всей серии.</p>
    <label v-if="['frame','cross'].includes(key)">Стыковка импоста<select :value="sys.mullion_joint" @change="$emit('save',{mullion_joint:$event.target.value})"><option value="mech">Механическая</option><option value="weld" :disabled="alu">Сварная</option></select></label>
    <label v-for="[f,l] in fields" :key="f">{{l}}<input type="number" step="0.1" :value="f in live?live[f]:base.system[f]" :placeholder="hint(f)||'по системе'" @input="$emit('edit',f,$event.target.value)" @blur="$emit('flush')" @keydown.enter.prevent="$emit('flush')"></label>
    <p v-if="key==='cross' || key==='frame'">{{alu?'Проверьте закладные, обработку торцов и крепление по каталогу серии.':sys.mullion_joint==='weld'?'При сварке действует припуск на сварку.':'Торец импоста фрезеруют по ответному профилю. При креплении через соединитель проверьте артикул и саморезы. Для винтовых каналов действует схема конкретного профиля.'}}</p>
    <router-link to="/rules/joints">Правила соединений ↗</router-link></div>
    <div><b>Контрольный пример</b><label>Световой размер, мм<input type="number" min="1" v-model="size"></label>
    <div v-for="[title,num] in sample" :key="title" class="wk-line"><span>{{title}}</span><strong :class="{'wk-bad':num!=null&&num<=0}">{{num==null?'по комплекту':Number(num.toFixed(3))+' мм'}}</strong></div>
    <p>Один и тот же исходный размер по каждой оси. Проверка базовой формулы. Вычеты конкретного артикула, открытые торцы, специальные узлы и округление проверяйте в раскрое изделия.</p></div>
  </div>
  <details><summary>Активные профили и доборы серии · {{articles.length}}</summary><div v-for="a in articles" :key="a.id" class="wk-line"><b>{{a.sku}}</b><span>{{a.name}}</span><span>{{a.conn_kind==='screw'?'Винтовые каналы':labels[a.conn_kind]||a.dims}}</span></div></details>
 </section>`
};