import {ref,computed,onMounted} from 'vue';
import {api} from '../api.js';
import SupplierPick from './SupplierPick.js';
import {materialRef,materialPriceField} from '../specMaterial.js';
import {materialPhoto} from '../materialPhoto.js';
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const same=(a,b)=>a===b||(a!=null&&b!=null&&String(a)===String(b));
const signs={KZT:'₸',USD:'$',RUB:'₽'};
const labels={price:'Закупочная цена',price_m2:'Закупочная цена',lam_price:'Ламинация',price_black:'Цена чёрного комплекта',price_m:'Цена за метр',price_pcs:'Цена за штуку',cross_price:'Цена крестовины',price_per_m:'Цена за метр',price_add:'Доплата'};
async function preparePhoto(file){
  if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>15*1024*1024)throw Error('Выберите JPG, PNG или WebP до 15 МБ.');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    const k=Math.min(1,1400/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*k));canvas.height=Math.max(1,Math.round(img.naturalHeight*k));
    const g=canvas.getContext('2d');
    g.fillStyle='#fff';g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(img,0,0,canvas.width,canvas.height);
    for(const quality of [.87,.72,.55]){
      const data=canvas.toDataURL('image/jpeg',quality).split(',')[1];
      if(data&&data.length<=1398000)return data;
    }
    throw Error('Фото слишком большое — уменьшите изображение.');
  }finally{URL.revokeObjectURL(url);}
}
export default {
  components:{SupplierPick},
  props:{row:{type:Object,required:true},locked:Boolean},
  emits:['close','saved'],
  setup(props,{emit}){
    const dlg=ref(),data=ref(null),form=ref({}),busy=ref(false),loading=ref(true),photoBusy=ref(false),error=ref(''),photo=ref(undefined),imgFailed=ref(false);
    const target=materialRef(props.row);
    const field=computed(()=>{const f=materialPriceField(props.row);return f&&has(data.value?.fields||{},f)?f:'';});
    const supplier=computed(()=>has(data.value?.fields||{},'supplier_id'));
    const existing=computed(()=>data.value?.revision&&target?'/api/material-cards/'+target.table+'/'+target.id+'/photo?v='+encodeURIComponent(data.value.revision):'');
    const fallback=computed(()=>materialPhoto(props.row.technicalSku??props.row.sku,false,props.row.name)?.src||'');
    const preview=computed(()=>photo.value===null?fallback.value:photo.value?'data:image/jpeg;base64,'+photo.value:existing.value||fallback.value);
    const changed=computed(()=>{
      if(!data.value)return {};
      const next={};
      for(const k of [...(has(data.value.fields,'name')?['name']:[]),...(supplier.value?['supplier_id']:[]),...(field.value?[field.value]:[])]){
        let value=form.value[k];if(k==='name'&&value!==data.value.fields.name)value=String(value||'').trim();
        if(k!=='name'&&value==='')value=null;
        if(!same(value,data.value.fields[k]))next[k]=value;
      }return next;
    });
    const aliasChanged=computed(()=>data.value&&String(form.value.supplier_sku??'').trim()!==(data.value.supplier_sku||''));
    const dirty=computed(()=>Object.keys(changed.value).length>0||photo.value!==undefined||aliasChanged.value);
    const close=()=>{if(!busy.value&&!photoBusy.value)emit('close');};
    onMounted(async()=>{
      dlg.value.showModal();
      try{if(!target)throw Error('Нет точной записи справочника.');
        const r=await api.materialCard(target.table,target.id);data.value=r.data;form.value={...r.data.fields,supplier_sku:r.data.supplier_sku||''};
      }catch(e){error.value=e.message;}finally{loading.value=false;}
    });
    async function selectPhoto(e){
      const file=e.target.files?.[0];e.target.value='';if(!file||props.locked)return;
      photoBusy.value=true;error.value='';
      try{photo.value=await preparePhoto(file);imgFailed.value=false;}
      catch(e){error.value=e.message;}finally{photoBusy.value=false;}
    }
    function clearPhoto(){photo.value=existing.value?null:undefined;imgFailed.value=false;}
    async function save(){
      if(!dirty.value||busy.value||photoBusy.value||props.locked)return;
      error.value='';
      if(has(changed.value,'name')&&!String(form.value.name||'').trim()){error.value='Введите название.';return;}
      if(field.value&&has(changed.value,field.value)){
        const p=changed.value[field.value];
        if((p===null&&field.value!=='lam_price')||(p!==null&&(!Number.isFinite(+p)||+p<0||+p>999999999))){error.value='Укажите корректную цену.';return;}
      }
      const body={...changed.value,expected:Object.fromEntries(Object.keys(changed.value).map(k=>[k,data.value.fields[k]]))};
      if(aliasChanged.value){body.supplier_sku=String(form.value.supplier_sku??'').trim();body.expected_supplier_sku=data.value.supplier_sku||'';}
      if(photo.value!==undefined){body.photo=photo.value;body.photo_revision=data.value.revision||'';}
      if(field.value&&has(body,field.value)&&!confirm('Сохранить закупочную цену в справочнике? Она будет применяться в новых расчётах.'))return;
      busy.value=true;
      try{const r=await api.saveMaterialCard(target.table,target.id,body);emit('saved',{target,revision:r.data.revision||'',alias:r.data.supplier_sku||''});}
      catch(e){error.value=e.errors?Object.values(e.errors).join('; '):e.message;}finally{busy.value=false;}
    }
    return {hasName:computed(()=>has(data.value?.fields||{},'name')),dlg,data,form,busy,loading,photoBusy,error,photo,imgFailed,field,supplier,preview,existing,dirty,close,save,selectPhoto,clearPhoto,priceName:computed(()=>labels[field.value]||'Цена'),priceUnit:computed(()=>['lam_price','price_m','price_per_m'].includes(field.value)?'м':field.value==='price_m2'?'м²':['price_pcs','cross_price','price_add'].includes(field.value)?'шт':data.value?.unit),currency:computed(()=>signs[data.value?.currency]||data.value?.currency||'₸')};
  },
  template:`
    <teleport to="body"><dialog ref="dlg" class="material-card no-print" aria-label="Карточка материала" @cancel.prevent="close" @keydown.stop>
      <form class="mc-form" @submit.prevent="save">
        <header class="mc-head"><div><b>Карточка материала</b><small>{{data?.sku || row.sku || 'Без артикула'}}<template v-if="data?.catalog"> · {{data.catalog}}</template></small></div><button type="button" class="tool" @click="close" :disabled="busy||photoBusy" aria-label="Закрыть">✕</button></header>
        <p v-if="loading" class="muted" role="status">Загрузка карточки…</p>
        <div v-else-if="data" class="mc-body">
          <div class="mc-image"><div class="mc-preview"><img v-if="preview&&!imgFailed" :src="preview" alt="Фото или сечение материала" @error="imgFailed=true"><span v-else>Нет фото</span></div>
            <label class="btn btn--ghost btn--sm mc-file">{{photoBusy?'Обработка…':photo||existing&&photo!==null?'Заменить фото':'Загрузить фото'}}<input type="file" accept="image/jpeg,image/png,image/webp" @change="selectPhoto" :disabled="busy||photoBusy||locked"></label>
            <button v-if="photo||existing&&photo!==null" type="button" class="link-btn" @click="clearPhoto" :disabled="busy||photoBusy||locked">Убрать фото</button>
            <small>Фото сохраняется в справочнике этой компании.</small>
          </div>
          <div class="mc-fields">
            <label>Артикул поставщика<input v-model="form.supplier_sku" :placeholder="data.sku||'Введите артикул'" maxlength="120" :disabled="busy||locked"></label>
            <small v-if="data.base_rate" class="mc-hint">Базовая ставка узла набора, не отдельная деталь. Фото и артикул относятся к этому узлу; название зависит от параметров створки.</small><small v-else class="mc-hint">Технический код {{data.sku||'—'}} не меняется. Очистите поле, чтобы вернуть исходный артикул.</small>
            <label v-if="hasName">Наименование<input v-model="form.name" maxlength="160" :disabled="busy||locked"></label>
            <label v-if="supplier">Поставщик<supplier-pick v-model="form.supplier_id" :disabled="busy||locked" :empty="data.inherited_supplier?'Как у каталога':'— не указан —'"/></label>
            <label v-if="field">{{priceName}} · {{currency}}/{{priceUnit}}<input type="number" v-model.number="form[field]" min="0" max="999999999" step="0.001" :disabled="busy||locked"></label>
            <small v-else class="mc-hint">Цена определяется другой записью или расчётным правилом. Настройте её в прайсе.</small>
            <small v-if="row.over" class="mc-hint">Индивидуальная цена изделия сохранится.</small>
          </div>
        </div>
        <p v-if="error" class="alert alert--error" role="alert">{{error}}</p>
        <footer class="mc-foot"><small>Изменения — для справочника, не для сохранённых заказов.</small><button type="button" class="btn btn--ghost btn--sm" @click="close" :disabled="busy||photoBusy">Отмена</button><button v-if="data" type="submit" class="btn btn--sm" :disabled="!dirty||busy||photoBusy||locked">{{busy?'Сохраняем…':'Сохранить'}}</button></footer>
      </form>
    </dialog></teleport>`
};
