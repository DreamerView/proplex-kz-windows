import {ref,computed,nextTick,watch} from 'vue';
import Barcode from './Barcode.js';
import {api} from '../api.js';
import {remnantList} from '../workshop.js';
export default {
 components:{Barcode},props:['pieces','editable'],emits:['refresh'],
 setup(p){
   const query=ref(''),min=ref(''),page=ref(1),selected=ref(new Set()),edit=ref(null),busy=ref(false),message=ref(''),labels=ref(null),printing=ref(false);
   const matches=computed(()=>remnantList(p.pieces,query.value,min.value));
   const chunk=computed(()=>matches.value.slice(0,40*page.value));
   const batch=computed(()=>p.pieces.filter(r=>selected.value.has(r.id)));
   watch([query,min],()=>{page.value=1;message.value=''});
   watch(()=>p.pieces,()=>{selected.value.clear();edit.value=null;message.value=''});
   async function save(){
     if(busy.value||!edit.value)return;
     const {row,place}=edit.value;
     busy.value=true;
     try{
       const res=await api.locateRemnant(row.id,{place,revision:row.revision});
       Object.assign(row,{place:res.place,revision:res.revision});edit.value=null;message.value='Адрес R'+row.id+' сохранён';
     }catch(e){message.value=e.message}
     finally{busy.value=false}
   }
   async function print(){
     if(printing.value||!batch.value.length)return;
     printing.value=true;
     await nextTick();
     const frame=document.createElement('iframe');
     frame.style.cssText='position:fixed;width:1px;height:1px;border:none;bottom:0;right:0';document.body.appendChild(frame);
     const doc=frame.contentDocument;
     doc.title='Деловые остатки · 58 × 40';
     const style=doc.createElement('style');
     style.textContent='@page{size:58mm 40mm;margin:0}body{margin:0;font:10pt Arial}article{height:39mm;padding:2mm;box-sizing:border-box;break-inside:avoid;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1mm;text-align:center}article+article{break-before:page}b{font-size:12pt}span{display:block;overflow-wrap:anywhere}svg{display:block;margin:auto}small{font-size:8pt}';
     doc.head.appendChild(style);
     doc.body.appendChild(labels.value.cloneNode(true));
     printing.value=false;
     frame.contentWindow.onafterprint=()=>frame.remove();
     try{frame.contentWindow.print()}finally{setTimeout(()=>frame.remove(),120000)}
   }
   return {query,min,page,chunk,matches,edit,busy,message,save,selected,batch,printing,print,labels};
 },
 template:`
  <div class="wk">
    <div class="wb-tools">
      <input type="search" v-model="query" placeholder="Сканер, артикул, адрес…" aria-label="Найти остаток" @keydown.enter.stop.prevent="$event.target.select()">
      <label>От, мм <input v-model="min" type="number" min="0" step="1"></label>
      <b>{{matches.length}} шт.</b>
      <button type="button" class="btn btn--sm" :disabled="busy" @click="$emit('refresh')">Обновить</button>
      <button type="button" class="btn btn--sm" @click="chunk.forEach(r=>selected.add(r.id))">Выбрать видимые</button>
      <button type="button" class="btn btn--sm" @click="selected.clear()">Снять</button>
      <button type="button" class="btn btn--sm" @click="print" :disabled="!batch.length || printing || !!edit">Этикетки · {{batch.length}}</button>
    </div>
    <p>R — уникальный номер обрезка. Сканирование только находит запись. Для этикеток 58 × 40 мм установите масштаб 100 % и нулевые поля.</p>
    <strong v-if="message" role="status">{{message}}</strong>
    <div class="wk-list">
      <div v-for="r in chunk" :key="r.id" class="wk-line">
        <label><input type="checkbox" v-model="selected" :value="r.id"> R{{r.id}}</label>
        <b>{{r.len}} мм · {{r.sku}} {{r.color}}</b><span>{{r.name}} · {{r.source}}</span>
        <form v-if="edit?.row.id===r.id" @submit.prevent="save">
         <input v-model="edit.place" :disabled="busy" maxlength="60" placeholder="Стеллаж / ячейка">
         <button class="btn btn--xs" :disabled="busy">Сохранить</button>
         <button type="button" class="btn btn--xs" :disabled="busy" @click="edit=null">Отмена</button>
        </form>
        <button v-else-if="editable" type="button" class="btn btn--sm" :disabled="!!edit" @click="message='';edit={row:r,place:r.place||''}">{{r.place||'Указать адрес'}}</button>
        <span v-else>{{r.place||'Без адреса'}}</span>
      </div>
      <p v-if="!matches.length">Свободный остаток не найден. Проверьте код, длину и фильтр.</p>
      <button v-if="chunk.length<matches.length" class="btn btn--sm" @click="page++">Ещё 40</button>
    </div>
    <div v-if="printing" hidden><div ref="labels">
      <article v-for="r in batch" :key="r.id"><b>{{r.len}} мм · {{r.sku}}</b><small>{{r.color}} {{r.place||'Без адреса'}}</small><barcode :value="'R'+r.id" :height="9" :module=".29"/></article>
    </div></div>
  </div>`
};