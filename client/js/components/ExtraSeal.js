export default {
 props:['extras','seals','locked'],
 template:`
 <div class="extra-seal">
  <div v-if="extras.extra_seal" class="seal-line">
   <span>{{ chosen?.sku || 'Проверьте артикул' }} · дополнительно {{ extras.extra_seal.m }} м</span>
   <button type="button" class="link-btn" :disabled="locked" @click="remove">Убрать</button>
  </div>
  <button type="button" class="link-btn" :disabled="locked" @click="start">{{open?'Свернуть':extras.extra_seal?'Изменить метраж':'＋ Добавить резину вручную'}}</button>
  <div v-if="open">
   <p>К штатному комплекту на одно изделие. Введите чистый метраж. Запас по справочнику добавится при расчёте.</p>
   <select v-model="id" aria-label="Дополнительный уплотнитель">
    <option :value="0">Выберите артикул</option>
    <option v-for="a in list" :key="a.id" :value="a.id">{{a.sku}} · {{a.name}}</option>
   </select>
   <div v-if="list.length" class="seal-line">
    <input type="number" aria-label="Дополнительный метраж" v-model.number="m" min="0.001" step="0.001" placeholder="Метраж"> м
    <button class="btn btn--sm" type="button" :disabled="locked||!list.some(a=>a.id===id)||!(m>=0.001)||!Number.isFinite(m)" @click="apply">Применить</button>
   </div>
   <small v-else>Для этой системы нет погонных уплотнителей. Добавьте артикул в материалы системы.</small>
  </div>
 </div>`,
 data:()=>({open:false,id:0,m:''}),
 computed:{
  list(){return this.seals.filter(a=>a.unit==='м');},
  chosen(){return this.list.find(a=>a.id===this.extras.extra_seal?.id);}
 },
 methods:{
  start(){this.id=this.chosen?.id||0;this.m=this.extras.extra_seal?.m||'';this.open=!this.open;},
  remove(){delete this.extras.extra_seal;this.open=false;},
  apply(){this.extras.extra_seal={id:this.id,m:+this.m.toFixed(3)};this.open=false;}
 }
};
