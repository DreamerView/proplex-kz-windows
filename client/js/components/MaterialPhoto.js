import FuturButton from './FuturButton.js';
import {ref,computed,watch,nextTick} from 'vue';
import {kitIcon} from '../hwkit/icons.js';
import {vhsDetail} from '../hwkit/vhs.js';
import {basisImage,materialPhoto} from '../materialPhoto.js';

import ProplexViewer from './ProplexViewer.js';
export default {
  components:{FuturButton,ProplexViewer},
  props:['sku','name','photos','slot','cuts','hardware','catalogPhoto','canEdit'],
  emits:['edit-material'],
  template:`
    <button type="button" class="part-thumb" style="box-sizing:border-box;padding:1px;grid-template: minmax(0,1fr) / minmax(0,1fr)" @click.stop="openDetail" :title="tip" :aria-label="tip+' '+(sku||name)">
      <span v-if="hardware && !own && !catalogPhoto" style="display:grid;width:26px;height:25px" v-html="kitIcon(hardware)"></span>
      <img v-else-if="src && !broken" :src="src" style="max-width:100%;max-height:100%;object-fit:contain;object-position:center;min-width:0;min-height:0" :alt="sku || name" loading="lazy" referrerpolicy="no-referrer" @error="failed">
      <span v-else>{{sku?'+':'—'}}</span>
    </button>
    <dialog v-if="expanded" @close="expanded=false" class="part-view" :class="{'cover-photo':slot==='cover'&&!own&&!catalogPhoto}" ref="viewer" @click.self="viewer.close()" @keydown.stop>
      <div class="qc-title"><b>{{sku || name}}</b><button type="button" @click="viewer.close()" aria-label="Закрыть фото">✕</button></div>
      <p>{{name}}</p><futur-button :sku="sku" label="Открыть 3D · ФУТУРУСС"/>
      <img v-if="src && !broken" :src="own || catalogPhoto || vhsDetail(sku) || src" loading="lazy" :alt="name" referrerpolicy="no-referrer" @error="failed">
      <p v-if="!src || broken">Нет изображения для этого артикула.</p>
      <small v-else>{{own?'Ваше фото':catalogPhoto?'Фото из справочника':catalog&&!info.photo?'Каталог ПРОПЛЕКС · BASIS':info.kind}}</small>
      <proplex-viewer v-if="info.model" :sku="sku" :name="name" :cuts="cuts"/>
      <button v-if="canEdit" type="button" class="btn btn--sm" @click="viewer.close();$emit('edit-material')">{{catalogPhoto?'Заменить фото / изменить товар':'Добавить фото / изменить товар'}}</button>
      <template v-if="sku">
        <label>Добавить фото для этой закупки<input type="file" accept="image/jpeg,image/png,image/webp" @change="attach"></label>
        <button v-if="own" class="link-btn" type="button" @click="remove">Убрать своё фото</button>
        <small>Фото доступно для этого артикула до выхода из конструктора. Оно попадёт в Excel и печать. В каталог не записывается.</small>
      </template>
      <small role="alert" v-if="failure">{{failure}}</small>
    </dialog>`,
  setup(props){
    const expanded=ref(false);
    async function openDetail(){ expanded.value=true;await nextTick();viewer.value?.showModal(); }
    const viewer=ref(),broken=ref(false),failure=ref('');
    const info=computed(()=>materialPhoto(props.sku,false,props.name,props.slot));
    const own=computed(()=>props.photos?.get(props.sku));
    const offline=ref(false);
    const catalog=computed(()=>offline.value||info.value.model?'':info.value.photo||basisImage(props.sku));
    const src=computed(()=>own.value||props.catalogPhoto||catalog.value||info.value.src);
    watch(()=>[props.sku,props.catalogPhoto],()=>{offline.value=false;broken.value=false;});
    function failed(e){
      if(e.target.getAttribute('src')!==src.value&&e.target.src!==src.value)return;
      if(!own.value && !props.catalogPhoto && catalog.value)offline.value=true;
      else broken.value=true;
    }
    const tip=computed(()=>!src.value||broken.value?(props.sku?'Добавить фото':'Нет фото'):'Увеличить изображение');
    watch(src,()=>broken.value=false);
    function remove(){
      if(own.value)URL.revokeObjectURL(own.value);
      props.photos.delete(props.sku);
    }
    async function attach(event){
      const file=event.target.files?.[0],key=props.sku;
      event.target.value='';
      if(!file)return;
      failure.value='';
      if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>15*1024*1024){failure.value='Выберите JPG, PNG или WebP до 15 МБ.';return;}
      const url=URL.createObjectURL(file);
      try{
        const image=new Image();image.src=url;await image.decode();
        if(!viewer.value || props.sku!==key){URL.revokeObjectURL(url);return;}
        remove();props.photos.set(key,url);
      }catch{URL.revokeObjectURL(url);failure.value='Не удалось открыть фото.';}
    }
    return {expanded,openDetail,kitIcon,vhsDetail,catalog,failed,viewer,info,tip,own,src,broken,failure,attach,remove};
  }
};

