import { api } from '../api.js';

/** The export/import workflow uses stable signed row IDs, never fuzzy article matching. */
export default {
  name: 'UnifiedPriceTransfer',
  props: { rows: {type:Array,default:()=>[]}, mode:String, context:String, unavailable:Number },
  emits: ['close','done'],
  data:()=>({internal:false,busy:false,error:'',result:null,picked:new Set(),fileName:'',done:null,page:0,onlyErrors:false}),
  computed:{
    changes(){return this.result?.changes||[]},
    shown(){return this.changes.slice(this.page*100,this.page*100+100)},
    pages(){return Math.max(1,Math.ceil(this.changes.length/100))},
    allPicked(){return this.changes.length>0&&this.picked.size===this.changes.length},
    zeroPicked(){return this.changes.filter(r=>r.new===0&&this.picked.has(r.key)).length}
  },
  template: `
  <div class="modal-back" @click.self="!busy && $emit('close')">
   <section class="pw-modal upr-modal" role="dialog" aria-modal="true" :aria-label="mode==='export'?'Выгрузить прайс':'Загрузить цены'">
    <header class="upr-head"><h3>{{mode==='export'?'Выгрузить прайс Excel':'Загрузить цены из Excel'}}</h3><button class="btn btn--ghost btn--xs" :disabled="busy" @click="$emit('close')" aria-label="Закрыть">✕</button></header>
    <p v-if="error" class="alert alert--error" role="alert">{{error}}</p>
    <template v-if="mode==='export'">
      <div class="upr-info"><b>{{context}}</b><span>{{rows.length}} поз. · все страницы выбранной группы и фильтров</span></div>
      <p v-if="unavailable" class="muted small">Исключено {{unavailable}} поз. без права на редактирование параметров систем.</p>
      <label class="upr-option"><input type="radio" :value="false" v-model="internal" :disabled="busy"> <span><b>Для поставщика</b><small>Пустая колонка «Цена», без текущих цен и наценок.</small></span></label>
      <label class="upr-option"><input type="radio" :value="true" v-model="internal" :disabled="busy"> <span><b>Для себя</b><small>Текущие цены заполнены. Не отправляйте этот файл поставщику.</small></span></label>
      <p class="muted small">Группа · Подгруппа · Артикул · Наименование · Ед. · Валюта · Цена. Код строки оставьте без изменений.</p>
      <footer class="upr-actions"><button class="btn" :disabled="busy||!rows.length" @click="exportFile">{{busy?'Готовим Excel…':'Скачать Excel'}}</button><button class="btn btn--ghost" :disabled="busy" @click="$emit('close')">Отмена</button></footer>
    </template>
    <template v-else-if="done">
      <p class="upr-info" role="status">Сохранено цен: <b>{{done.updated}}</b>. Запись добавлена в историю изменений.</p>
      <footer class="upr-actions"><button class="btn btn--ghost" :disabled="busy||done.undone" @click="undo">{{done.undone?'Цены восстановлены':'Отменить загрузку'}}</button><button class="btn" :disabled="busy" @click="$emit('close')">Готово</button></footer>
    </template>
    <template v-else-if="!result">
      <p>Выберите заполненный бланк «Единый прайс» (.xlsx). Сначала покажем изменения — без записи цен.</p>
      <label class="btn upr-upload" :class="{'is-busy':busy}">{{busy?'Проверяем файл…':'Выбрать Excel'}}<input type="file" accept=".xlsx" :disabled="busy" @change="pick"></label>
      <small class="muted">Пустые цены пропускаются. Другой формат — кнопка «Другой прайс».</small>
    </template>
    <template v-else>
      <div class="upr-info"><b>{{fileName}}</b><span>Изменений: {{changes.length}} · без изменений: {{result.same}} · пустых: {{result.blank}} · ошибок: {{result.errors.length}}</span></div>
      <p v-if="result.errors.length" class="alert alert--error">Ошибочные строки не будут сохранены. Исправьте файл или выберите корректные позиции.</p>
      <div class="upr-select" v-if="changes.length">
        <label><input type="checkbox" :checked="allPicked" @change="selectAll($event.target.checked)" :disabled="busy"> Все изменения</label>
        <span>Выбрано {{picked.size}}</span>
        <label v-if="result.errors.length"><input type="checkbox" v-model="onlyErrors"> Только ошибки</label>
      </div>
      <div class="upr-table" v-if="changes.length&&!onlyErrors">
        <table class="table table--dense"><thead><tr><th></th><th>Группа / артикул</th><th>Наименование</th><th>Ед.</th><th>Было</th><th>Станет</th></tr></thead>
         <tbody><tr v-for="r in shown" :key="r.key" :class="{'upr-warn':r.new===0||r.old>0&&Math.abs(r.new/r.old-1)>.3}">
          <td><input type="checkbox" :checked="picked.has(r.key)" :aria-label="'Обновить '+r.name" @change="toggle(r.key,$event.target.checked)" :disabled="busy"></td>
          <td><b>{{r.sku||'—'}}</b><small>{{r.group}} · {{r.subgroup}}</small></td>
          <td>{{r.name}}</td><td>{{r.unit}}</td><td class="upr-num">{{fmt(r.old)}} {{r.currency}}</td><td class="upr-num"><b>{{fmt(r.new)}} {{r.currency}}</b><small v-if="r.new===0">Нулевая цена</small><small v-else-if="r.confirm">Цена подтверждена</small></td>
         </tr></tbody></table>
      </div>
      <div v-if="pages>1&&!onlyErrors" class="upr-paging"><button class="btn btn--xs" :disabled="page===0" @click="page--">‹</button>{{page+1}} / {{pages}}<button class="btn btn--xs" :disabled="page+1===pages" @click="page++">›</button></div>
      <details v-if="result.errors.length" :open="onlyErrors||!changes.length"><summary>Ошибки в файле · {{result.errors.length}}</summary><div class="upr-table upr-errors"><table class="table table--dense"><thead><tr><th>Строка</th><th>Артикул</th><th>Причина</th></tr></thead><tbody><tr v-for="(e,i) in result.errors" :key="i"><td>{{e.row}}</td><td>{{e.sku}}</td><td>{{e.reason}}</td></tr></tbody></table></div></details>
      <p v-if="zeroPicked" class="alert alert--error">Выбрано нулевых цен: {{zeroPicked}}. Проверьте, что это намеренно.</p>
      <footer class="upr-actions"><button class="btn" :disabled="busy||!picked.size" @click="apply">{{busy?'Сохраняем…':'Сохранить цены ('+picked.size+')'}}</button><button class="btn btn--ghost" :disabled="busy" @click="reset">Другой файл</button><button class="btn btn--ghost" :disabled="busy" @click="$emit('close')">Отмена</button></footer>
    </template>
   </section>
  </div>`,
  methods:{
    fmt(v){return v==null?'—':Number(v).toLocaleString('ru-RU',{maximumFractionDigits:6})},
    async exportFile(){
      this.busy=true;this.error='';
      try {
        const rows=this.rows.map(r=>({key:r.key,group:r.path[0]||'Общие',subgroup:r.path.slice(1).join(' › '),sku:String(r.sku||''),name:[r.name,...String(r.note||'').split(' · ').filter(x=>x&&!/При нуле|Для всех привязанных систем|при расчёте без состава|Своя сборка/i.test(x))].filter(Boolean).join(' · '),unit:r.unit,currency:r.currency}));
        const {data}=await api.unifiedPriceExport({rows,internal:this.internal});
        const b=Uint8Array.from(atob(data.file),c=>c.charCodeAt(0));
        const url=URL.createObjectURL(new Blob([b],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
        const a=document.createElement('a');a.href=url;a.download=data.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
        this.$emit('close');
      }catch(e){this.error=e.message}finally{this.busy=false}
    },
    async pick(ev){
      const file=ev.target.files?.[0];ev.target.value='';
      if(!file)return;
      this.error='';this.busy=true;this.fileName=file.name;
      try{
        if(!/\.xlsx$/i.test(file.name)||file.size>10*1024*1024)throw Error('Нужен Excel (.xlsx), до 10 МБ.');
        const buf=new Uint8Array(await file.arrayBuffer());let bin='';
        for(let i=0;i<buf.length;i+=0x8000)bin+=String.fromCharCode.apply(null,buf.subarray(i,i+0x8000));
        this.result=(await api.unifiedPricePreview({file:btoa(bin)})).data;
        // Zero is valid, but never preselect a destructive price change to zero.
        this.picked=new Set(this.changes.filter(r=>r.new!==0).map(r=>r.key));this.page=0;this.onlyErrors=false;
      }catch(e){this.error=e.message}finally{this.busy=false}
    },
    selectAll(v){this.picked=new Set(v?this.changes.map(r=>r.key):[])},
    toggle(k,v){if(v)this.picked.add(k);else this.picked.delete(k)},
    reset(){this.result=null;this.picked=new Set();this.page=0;this.error='';this.onlyErrors=false},
    async apply(){
      if(!this.picked.size||this.busy)return;
      if(!window.confirm('Изменить закупочные цены '+this.picked.size+' поз.?'+(this.zeroPicked?' В том числе нулевых: '+this.zeroPicked+'.':'')))return;
      this.busy=true;this.error='';
      try{
        const rows=this.changes.filter(r=>this.picked.has(r.key)).map(r=>({key:r.key,new:r.new,token:r.token}));
        this.done=(await api.unifiedPriceApply({rows})).data;this.$emit('done');
      }catch(e){this.error=e.message}finally{this.busy=false}
    },
    async undo(){
      if(!window.confirm('Вернуть цены, которые были до этой загрузки?'))return;
      this.busy=true;this.error='';
      try{await api.undo(this.done.audit_id);this.done.undone=true;this.$emit('done')}
      catch(e){this.error=e.message}finally{this.busy=false}
    }
  }
};
