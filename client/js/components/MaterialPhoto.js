import {ref,computed,watch} from 'vue';
import {materialPhoto} from '../materialPhoto.js';

export default {
  props:['sku','name','photos'],
  template:`
    <button type="button" class="part-thumb" @click.stop="viewer.showModal()" :title="tip" :aria-label="tip+' '+(sku||name)">
      <img v-if="src && !broken" :src="src" alt="" loading="lazy" @error="broken=true">
      <span v-else>{{sku?'+':'—'}}</span>
    </button>
    <dialog class="part-view" ref="viewer" @click.self="viewer.close()" @keydown.stop>
      <div class="qc-title"><b>{{sku || name}}</b><button type="button" @click="viewer.close()" aria-label="Закрыть фото">✕</button></div>
      <p>{{name}}</p>
      <img v-if="src && !broken" :src="src" loading="lazy" :alt="name" @error="broken=true">
      <p v-if="!src || broken">Нет изображения для этого артикула.</p>
      <small v-else>{{own?'Ваше фото':info.kind}}</small>
      <template v-if="sku">
        <label>Добавить фото для этой закупки<input type="file" accept="image/jpeg,image/png,image/webp" @change="attach"></label>
        <button v-if="own" class="link-btn" type="button" @click="remove">Убрать своё фото</button>
        <small>Фото доступно для этого артикула до выхода из конструктора. Оно попадёт в Excel и печать. В каталог не записывается.</small>
      </template>
      <small role="alert" v-if="failure">{{failure}}</small>
    </dialog>`,
  setup(props){
    const viewer=ref(),broken=ref(false),failure=ref('');
    const info=computed(()=>materialPhoto(props.sku,false,props.name));
    const own=computed(()=>props.photos.get(props.sku));
    const src=computed(()=>own.value||info.value.src);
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
    return {viewer,info,tip,own,src,broken,failure,attach,remove};
  }
};
