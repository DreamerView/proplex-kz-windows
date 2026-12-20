// Настройка одной фрамуги в карточке створки и на схеме сборки.
export default {
 props:['kit','locked'],emits:['change'],
 computed:{t(){return this.kit?.transom}},
 template:`
 <div v-if="t" class="transom-config" style="display:grid;gap:7px;padding:10px;border:1px solid var(--c-border);border-radius:10px;margin:6px 0;min-width:0;white-space:normal;line-height:1.45" @click.stop @keydown.stop>
  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
   <b>Фрамуга · {{kit.w}} × {{kit.h}} мм</b>
   <button v-for="m in ['simple','plus']" type="button" class="btn btn--xs" :class="{'btn--ghost':t.mode!==m}" :aria-pressed="t.mode===m" :disabled="locked || (m==='plus'&&!t.available)" @click="$emit('change',{mode:m})">{{m==='simple'?'Обычная':'Улучшенная'}}</button>
   <span>{{t.sku}} {{t.mode==='plus'?' + 2 × '+t.angle:''}}</span>
  </div>
  <small v-if="!t.available">Нет пары углов и привода П/О нужного размера для этой системы и ширины.</small>
  <label v-if="t.mode==='simple'">Поворотный запор
   <select style="width:100%;min-width:0;max-width:100%;min-height:36px" :value="t.drive" :disabled="locked" @change="$emit('change',{drive:+$event.target.value})">
    <option value="0">По системе</option><option v-for="d in t.choices" :value="d.id">{{d.label}}</option>
   </select>
  </label>
  <small v-if="t.available && t.mode==='simple'">Улучшенная · вместо {{t.sku}} поставить {{t.plusSku}} по ширине и две угловые передачи {{t.angle}}. Открывание останется откидным.</small>
  <label v-if="t.canShop">Нижние петли VHS
   <select style="width:100%;min-height:36px" :disabled="locked" :value="t.shop?'shop':'catalog'" @change="$emit('change',{hinges:$event.target.value})">
    <option value="shop">Цех · VABM-13 + VUMF + VKPM × 2</option>
    <option value="catalog">Стр. 77 · VUM-13 + VUMF + VOBML + VKPM × 2</option>
   </select>
  </label>
  <div v-if="t.mode==='plus'&&t.vhs" style="display:flex;align-items:center;flex-wrap:wrap;gap:8px">
   <label>VIL по бокам вниз
    <select :value="t.ext" :disabled="locked" @change="$emit('change',{ext:$event.target.value,length:t.max})">
     <option value="auto">Авто · целые 500 мм</option><option value="off">Без удлинителей</option>
     <option value="cut" :disabled="t.max<82">С подрезкой</option>
    </select>
   </label>
   <label v-if="t.ext==='cut'">Длина, мм <input type="number" style="width:84px" min="82" :max="t.max" :disabled="locked" :value="t.length||t.max" @change="$emit('change',{length:+$event.target.value})"></label>
   <small>До {{t.max}} мм по геометрии · {{t.length?'2 × '+t.length+' мм':'не установлены'}}. Проверьте зону рубки и место под петли.</small>
  </div>
  <small v-for="msg in t.notes">{{msg}}</small>
 </div>`
};