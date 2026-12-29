import QuickProfile from '../components/QuickProfile.js';
import { mountSummary, incompleteReason, kitNotice } from '../quickFlow.js';
import {reportLinks,reportKey} from '../reportLinks.js';
import {priceReview,mergePriceFlags} from '../costReview.js';
import {metrics,rankOptions} from '../aluNodes.js';
import AluNodes from '../components/AluNodes.js';
import FacadeWorkshop from '../components/FacadeWorkshop.js';
import {referenceFor,showCorners} from '../aluReference.js';
import {aluSuite} from '../aluSuite.js';
import {reinforce,singleCut,extraPosts,gfPosts,layoutTrials} from '../aluOptimize.js';
import {balance,paneRectangle,verifyPaneScope,glassRange as paneBounds,edgeAt,straight,cutFrame} from '../glassTools.js';
import {crossPlan,insertCross} from '../drawingMenu.js';
import {expanderPreview} from '../profileIcons.js';
import {hasThickSide,funke70,jointFits,sameBlockSeries} from '../connectorSections.js';
import { planBars } from '../cutPlan.js';
import {groupDimMove, planMullionMoves} from '../mullionGroup.js';
import QuickGrip, {GripSummary} from '../components/QuickGrip.js';
import { collectViews } from '../livePack.js';
import { suggestedCaption } from '../liveMeasures.js';
import {issueSettings,needsReview,padReview,reviewItems,reviewKey} from '../issueSettings.js';
import ExtraSeal from '../components/ExtraSeal.js';
import ProplexViewer from '../components/ProplexViewer.js';
import MaterialPhoto from '../components/MaterialPhoto.js';
import MaterialCard from '../components/MaterialCard.js';
import {materialRef,materialKey,catalogPhotoUrl,displayMaterialSku} from '../specMaterial.js';
import {materialPhoto,sectionInfo,sectionDetails} from '../materialPhoto.js';
import { closestAxis, facadeAxes, moveAxis, spliceSummary } from '../facadeAxes.js';
import { planGrid, gridTree, solution } from '../facadeGrid.js';
import { draftScope } from '../draftScope.js';
import { compactQty, materialList, orderQty, stepFor, priceSum } from '../materialList.js';
import { whipPurchase } from '../whipPurchase.js';
import {calcQueue} from '../calcQueue.js';
import {fittingTrial} from '../engineering.js';
import {doorScope,setLimits,compareCost,verifySteel,checkSet,packages,glazing,glassSummary as techGlazing,proof} from '../smartTech.js';
import { h, ref, reactive, computed, watch, onMounted, onBeforeUnmount, nextTick, defineAsyncComponent, shallowRef, triggerRef, toRaw } from 'vue';
import { can, auth } from '../auth.js';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { money, num, STATUS_TONE, date as fmtDate } from '../format.js';
import WindowDrawing from '../components/WindowDrawing.js';
import { doroFit, doroTemplate } from '../components/DoroCheck.js';
import { materialTarget } from '../quickMaterial.js';
import FillSelect from '../components/FillSelect.js';
import ClientPicker from '../components/ClientPicker.js';
import Ico from '../components/Ico.js';
import JointIcon from '../components/JointIcon.js';
import TplIcon from '../components/TplIcon.js';
import {canAddPart,pinLabel,vhsBottom,vals,short,hint as paramHint} from '../hwkit/cond.js';
import HardwareChoice from '../components/HardwareChoice.js';
import { hardwareIssue, pickable, paramSku } from '../hardwareChoice.js';
import { doorPartKind, doorMaterialOk, doorPartIssue, doorPartDetail } from '../doorHardware.js';
import { splitIcon, connSection, connElementIcon } from '../profileIcons.js';
import { hwOptIcon, glassOptIcon } from '../optIcons.js';
import { SLOPE_PLAN } from '../nodeFigs.js';
import CutBar from '../components/CutBar.js';
import JobBlank from '../components/JobBlank.js';
import { blankProduct } from '../jobBlank.js';
import { DRILL_DOC } from '../drillDoc.js';
import { glassLook, LOOK_TONES } from '../glassKind.js';
import { slotIcon, kitIcon, kitIconKey, paramIcon } from '../hwkit/icons.js';
import { countryFlag } from '../flags.js';
import { RAL, ralCode, ralHex, ralName } from '../ral.js';
import { prepareCase, gfDefaults } from '../aluCases.js';
import { doraDoors, ALU_GROUPS, ALU_TEMPLATES, DOOR_SETS, doorSetRows } from '../aluTemplates.js';
import { PVC_GROUPS, PVC_SIZES, sizedTpl } from '../pvcTemplates.js';
import { SASH_TYPES, SASH_GROUPS, isDoor, TEMPLATES, newConstruction, getNode, parentPath, layout, splitCell, mergeParent, rescale,
  switchSeries, joinUnits, refreshGaps, unitAt, splitFrameAt, pipeAdapter, connectorGap, gapSum, syncGaps, connAngle, mirrorConstruction } from '../construction.js';

// Объёмные виды (поворот / 3D и «Живой») — отдельными файлами, когда их открыли: страница расчёта грузится легче
const loadTurn = () => import('../components/ProductTurn.js');
// Render a status immediately. Keep the last resolved component cached, as with defineAsyncComponent.
function lazyPanel(label,load){
  let cached;
  return {
    inheritAttrs:false,
    setup(_, {attrs,slots}){
      const panel=shallowRef(cached),failed=ref(false);
      function retry(){
        failed.value=false;
        load().then(m=>{panel.value=cached=m.default;},()=>{failed.value=true;});
      }
      if(!panel.value)retry();
      return ()=>panel.value ? h(panel.value,attrs,slots) : h('div',{
        class:'qf-loading',role:failed.value?'alert':'status','aria-busy':!failed.value
      },failed.value?['Не удалось загрузить '+label+' ',h('button',{type:'button',onClick:retry},'Повторить')]:['Загружаем '+label+'…']);
    }
  };
}
const ProductTurn = lazyPanel('3D-вид',loadTurn);
const PhotoView = lazyPanel('живой вид',() => import('../components/PhotoView.js'));
// Схема сборки фурнитуры створки (вкладка «Фурнитура») — рисунки деталей грузятся, только когда её открыли
const SashAssembly = lazyPanel('схему сборки',() => import('../components/SashAssembly.js'));
const GlassCutMini = defineAsyncComponent(() => import('../components/GlassCutMini.js'));

/** Черновики конструктора (ctor.draft:*) старше 14 дней — убрать, иначе копятся в браузере навсегда. Раз за загрузку страницы. */
let draftsSwept = false;
function sweepDrafts() {
  if (draftsSwept) return;
  draftsSwept = true;
  try {
    const old = Date.now() - 14 * 86400000;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('ctor.draft:')) continue;
      let ts = 0;
      try { ts = +JSON.parse(localStorage.getItem(k))?.ts || 0; } catch { /* битый черновик — тоже убрать */ }
      if (ts < old) localStorage.removeItem(k);
    }
  } catch { /* хранилище недоступно */ }
}

/**
 * Дилер (роль dealer): конструктор ходит только в /dealer/* — те же вызовы, что у менеджера, в его разделе.
 * Цены — цена дилера, заказы — его заказы: черновик — открытый заказ, отправленный — «под замком» (изделия меняет завод);
 * клиент заказа — клиент дилера (end_client). endClient() — имя клиента для нового черновика (поле в блоке «Заказ»).
 */
const dOrder = (o) => o && ({ ...o, locked_at: o.can_edit ? null : o.sent_at || o.created_at || '1', locked_by: 'отправлен изготовителю',
  client: null, client_id: null, client_name: o.end_client || '', client_phone: o.end_phone || '', is_object: 0 });
function dealerApi(endClient) {
  const item = (r) => ({ ...r, order_locked: !r.data.can_edit, data: { ...r.data, order_locked: !r.data.can_edit } });
  const body = (p) => ({ name: p.name, construction: p.construction, revision: p.revision });
  return {
    catalog: (fresh) => api.dealerCatalog(fresh),
    calc: (con) => api.dealerCalc(con),
    order: async (id) => { const r = await api.dealerOrder(id); return { ...r, data: dOrder(r.data), statuses: {} }; },
    orders: async () => { const r = await api.dealerOrders(); return { ...r, data: (r.data || []).map(dOrder), statuses: {} }; },
    createOrder: async () => { const r = await api.createDealerOrder(endClient() ? { end_client: endClient() } : {}); return { ...r, data: dOrder(r.data) }; },
    updateOrder: async () => ({}), // статус и контрагент дилерского черновика из конструктора не меняются
    getCalculation: async (id) => item(await api.dealerItem(id)),
    createCalculation: (p) => api.createDealerItem(p.order_id, body(p)),
    updateCalculation: (id, p) => api.updateDealerItem(id, body(p)),
  };
}

export default {
  name: 'ConstructorView',
  data(){return {kitVisible:false}},
  components: { AluNodes, FacadeWorkshop, JobBlank,
    KitMotion:defineAsyncComponent(()=>import('../components/KitMotion.js')),
    SteelCheck:{
      props:['art','checked','locked'],emits:['toggle'],
      computed:{preview(){return expanderPreview(this.art,this.checked);}},
      template:`<label v-if="art?.metal" class="addon-steel" :title="art.metal.name+' · '+art.metal.sku" @click.stop>
        <input type="checkbox" :disabled="locked" :checked="checked" @change="$emit('toggle',$event.target.checked)">
        <span>С армированием</span><span v-if="preview" class="addon-steel-pic" v-html="preview"></span>
        <small>{{art.metal.qty===2?'2 × ':''}}{{art.metal.name}}{{checked && !art.metal.priced?' · нет цены':''}}</small>
      </label>`
    },
    QuickProfile, QuickGrip, GripSummary, ExtraSeal, GripPanel:defineAsyncComponent(()=>import('../components/GripPanel.js')), TransomPanel:defineAsyncComponent(()=>import('../components/TransomPanel.js')), Manuals:defineAsyncComponent(()=>import('../components/Manuals.js')), DoraCatalog:defineAsyncComponent(()=>import('../components/DoraCatalog.js')), PriceTree:defineAsyncComponent(()=>import('../components/PriceTree.js')), ProplexViewer, MaterialPhoto, MaterialCard, SystemTrial: defineAsyncComponent(() => import('../components/SystemTrial.js')), MaterialOrder: defineAsyncComponent(() => import('../components/MaterialOrder.js')), SketchImport: defineAsyncComponent(() => import('../components/SketchImport.js')), DoroCheck: defineAsyncComponent(() => import('../components/DoroCheck.js')), WindowDrawing, ProductTurn, PhotoView, SashAssembly, GlassCutMini, FillSelect, JointIcon, TplIcon, ClientPicker, HardwareChoice,
      FlashingDesk:defineAsyncComponent(()=>import('../components/FlashingDesk.js')),
      FittingDesk:defineAsyncComponent(()=>import('../components/FittingDesk.js')),
      ProductPassport:defineAsyncComponent(()=>import('../components/ProductPassport.js')),
      EngineeringDesk:defineAsyncComponent(()=>import('../components/EngineeringDesk.js')), CutBar, Ico },
  template: `
    <p v-if="loadError" class="alert alert--error">{{ loadError }}</p>
    <div v-else-if="!c" class="muted">Загрузка справочников…</div>
    <div v-else class="ctor" :class="{ 'qc-fresh':emptyOrder, 'ctor--top': barTop, 'ctor--focus':fullView }">
 
      <teleport to="body"><dialog ref="newDialog" class="fg-modal new-product" @keydown.stop>
              <form @submit.prevent="blankSubmit">
                <header><strong>Новое изделие</strong><button type="button" class="tool" aria-label="Закрыть" @click="newDialog.close()">✕</button></header>
                <p class="muted">Выберите шаблон или задайте размер отдельного заполнения.</p>
                <div class="new-grid">
                  <button type="button" @click="newTemplate(false)">ПВХ · Шаблоны</button>
                  <button type="button" @click="newTemplate(true)">AL · Шаблоны</button>
                  <button type="button" v-for="k in ITEM_KINDS.slice(1)" :key="k.v" :aria-pressed="blankKind===k.v" @click="blankKind=k.v">{{k.t}}</button>
                </div>
                <div v-if="blankKind" class="new-grid">
                  <label>Ширина, мм<input type="number" min="1" required v-model.number="blankW"></label>
                  <label>Высота, мм<input type="number" min="1" required v-model.number="blankH"></label>
                  <button type="submit" class="btn">Добавить</button>
                </div>
              </form>
            </dialog></teleport>
      <section v-if="emptyOrder" class="qc-start">
        <div><h2>Новый заказ</h2><p>Выберите первое изделие</p>
        <button class="btn" @click="creating=true;showTemplates(false)">ПВХ · Шаблоны</button>
        <button v-if="hasAlu" class="btn btn--ghost" @click="creating=true;showTemplates(true)">AL · Шаблоны</button>
        <button class="btn btn--ghost" @click="blankKind='';blankW=blankH=null;newDialog.showModal()">Сетка или стеклопакет</button>
        </div>
      </section>
      <!-- Контекст заказа и сохранение -->
      <teleport to="#topbar-slot" v-if="topReady">
        <div class="qc-business qc-business--left" role="group" aria-label="Клиент и заказ">
          <button v-if="!dealer && !orderLocked" type="button" class="qc-contact" :title="currentClient ? [currentClient.name, currentClient.phone].filter(Boolean).join(' · ') : 'Найти или добавить контрагента'" @click="openDeal('client')">
              <span class="q-icon" v-html="quickIcons.contact"></span>
              <span><b>{{ currentClient?.name || 'Клиент' }}</b></span><span class="qc-caret" aria-hidden="true"></span>

            </button>
            <router-link v-else-if="!dealer && currentClient" :to="'/clients/' + currentClient.id" class="deal-box__v">{{ currentClient.name }}</router-link>
            <div v-if="dealer && !orderId && meta.order_id === 'new' && (!orderLocked || multiSave)" class="deal-box__row">
              <input v-model.trim="dealEnd" class="deal-box__in" maxlength="160" placeholder="Имя клиента" aria-label="Клиент">
            </div>
            <div class="qc-destination">
              <router-link v-if="orderId && orderInfo" :to="P('/orders/' + orderId)" class="qc-target">{{ orderLabel(orderInfo.number) }}</router-link>
              <router-link v-else-if="orderLocked && lockOrderId && !multiSave" :to="P('/orders/' + lockOrderId)" class="qc-target">{{ calcOrder ? orderLabel(calcOrder.number) : 'Открыть заказ' }}</router-link>
              <button v-else type="button" class="qc-target" @click="openDeal('orders')" :title="'Выбрать заказ · '+destination"><span class="q-icon" v-html="quickIcons.folder"></span><b>{{ !meta.order_id?'Заказ':destination }}</b><span class="qc-caret" aria-hidden="true"></span></button>
              <label v-if="!dealer && orderId && (!orderLocked || multiSave)" class="qc-status">
              <select aria-label="Статус заказа" class="status-select status-select--sm" :class="'pill--' + STATUS_TONE[dealStatus]" v-model="dealStatus">
                  <option v-for="(label, key) in statuses" :key="key" :value="key">{{ label }}</option>
                </select>
              </label>
              <span v-else-if="orderId && dealOrder?.status && !dealer" class="deal-box__tag">{{ statuses[dealOrder.status] }}</span>
            </div>
            <span v-if="objMode && meta.order_id !== 'new'" class="deal-box__tag">Объект</span>
          <span v-if="objNew && meta.order_id==='new'" class="deal-box__tag">Объект</span>
          <div class="qf-save" v-if="!emptyOrder">
            <span role="status" :title="saveMsg || destination">{{ saving ? 'Сохранение…' : saveMsg && !saveOk ? 'Проверить сохранение' : orderLocked && !multiSave ? 'Только чтение' : saveMsg && saveOk ? 'Сохранено' : calcId && !draftRestored ? 'В работе' : 'Черновик' }}</span>
            <button class="btn btn--sm" @click="save()" :disabled="!result || saving || (orderLocked && !multiSave)"
                    :title="multiSave ? 'Сохранить все изделия расчёта (' + prods.length + ') в ' + (meta.order_id && meta.order_id !== 'new' ? 'выбранный заказ' : 'новый заказ') : orderLocked ? (dealer ? 'Заказ уже отправлен' : 'Заказ закрыт замком — снимите замок в заказе') : 'Сохранить изделие · '+destination+(!orderId && meta.order_id ? ' и открыть заказ' : '')">{{saving ? 'Сохраняю…' : multiSave ? 'Сохранить все ('+prods.length+') и открыть заказ' : saveOpensOrder ? 'Сохранить и открыть заказ' : 'Сохранить'}}</button>
          </div>


        </div>
        </teleport>
      <!-- Рецепт изделия: строка сверху — размер, форма, система, стеклопакет, фурнитура; редкое — в чипах с окошками -->
      <!-- На компьютере вся строка изделия — на полке заголовка страницы (две полосы), карточки под заголовком нет -->
      <teleport to="#topbar-slot" :disabled="!barTop">
      <header v-if="!emptyOrder" class="ctor-bar quick-fields" aria-label="Параметры изделия" :style="rowHold.bar && !barTop ? { minHeight: rowHold.bar + 'px' } : null">
        <div class="ctor-bar__main">
          <div v-if="!emptyOrder" class="tpl-bar quick-nav">
          <div v-if="hasAlu" class="quick-material" role="group" aria-label="Материал изделия">
            <button v-for="m in materials" :aria-label="m.name" :key="m.id" type="button" :aria-pressed="!c.item && isAluSystem === m.alu"
              :disabled="orderLocked" :title="'Переключить на ' + m.name + ' с сохранением размеров'" @click="switchMaterial(m.alu)">
              <span class="q-icon" v-html="quickIcons[m.id]"></span>{{ m.alu ? 'AL' : m.name }}
            </button>
          </div>
          <button v-if="vis.tpl" type="button" class="quick-templates" aria-label="Шаблоны" @click="showTemplates(isAluSystem)" title="Каталоги готовых схем ПВХ и алюминия">
            <span class="q-icon" v-html="quickIcons.grid"></span><span>Шаблоны</span>
          </button>
          <template v-if="vis.tpl && myTemplates.length">
            <i class="tpl-bar__sep" title="Мои шаблоны"></i>
            <div v-for="t in myTemplates" :key="t.id" class="tpl-btn tpl-btn--own" :title="'Мой шаблон: ' + t.name">
              <button type="button" class="tpl-btn__main" @click="applyOwn(t)"><tpl-icon :tpl="t.tpl" :catalog="catalog"/><span>{{ t.name }}</span></button>
              <button type="button" class="tpl-btn__del" title="Удалить шаблон" @click="removeOwn(t)">×</button>
            </div>
          </template>
        </div>

          <button type="button" v-if="isFacadeSystem || c.item || (!barTop && c.size_mode==='opening')" class="tool fg-open qc-size" @click="showPanel('size')" :title="(isFacadeSystem ? 'Построить фасад' : 'Изменить размеры') + ' · ' + c.width + '×' + c.height + ' мм'">{{ isFacadeSystem ? 'Фасад' : c.size_mode==='opening' && !c.item ? 'Проём' : 'Размеры' }} ✎</button>
        <!-- Кнопки форм убраны: фигурные изделия — из каталога «Нестандартные»; здесь — только размеры выбранной фигуры -->
        <div v-if="!c.item && ['trapezoid', 'triangle', 'arch'].includes(c.shape?.type)" class="shape-row">
          <template v-if="c.shape?.type === 'trapezoid'">
            <label title="Высота слева, мм">⟵ <input type="number" min="150" step="10" v-model.lazy.number="c.shape.hl"></label>
            <label title="Высота справа, мм"><input type="number" min="150" step="10" v-model.lazy.number="c.shape.hr"> ⟶</label>
            <label title="Сдвиг левого верхнего угла внутрь, мм (0 — боковина вертикальная)">↘ <input type="number" min="0" step="10" :value="c.shape.xl || 0" @change="c.shape.xl = Math.max(0, +$event.target.value || 0)"></label>
            <label title="Сдвиг правого верхнего угла внутрь, мм (0 — боковина вертикальная)"><input type="number" min="0" step="10" :value="c.width - (c.shape.xr ?? c.width)" @change="c.shape.xr = c.width - Math.max(0, +$event.target.value || 0)"> ↙</label>
            <small class="muted">углы можно тянуть на чертеже</small>
          </template>
          <label v-if="c.shape?.type === 'triangle'" title="Положение вершины по ширине, % (50 — по центру)">вершина <input type="number" min="0" max="100" step="5" :value="Math.round((c.shape.apex ?? 0.5) * 100)" @change="c.shape.apex = Math.max(0, Math.min(100, +$event.target.value)) / 100"> %</label>
          <label v-if="c.shape?.type === 'arch'" title="Подъём арки, мм (не больше половины ширины)">подъём <input type="number" min="50" step="10" v-model.lazy.number="c.shape.rise"> мм</label>
        </div>
          <template v-if="c.item === 'mosq'">
            <label class="bar-f bar-f--sys" title="Москитная система: профиль рамки, уголки, крепления, комплект"><span>Система сетки</span>
              <select :value="c.mosq_system_id || ''" @change="c.mosq_system_id = +$event.target.value || undefined">
                <option value="">система по умолчанию</option><option v-for="m in catalog.mosq_systems" :key="m.id" :value="m.id">{{ m.name }}</option></select></label>
            <label class="bar-f" title="Полотно сетки"><span>Полотно</span>
              <select :value="c.mosq_mesh_id || ''" @change="c.mosq_mesh_id = +$event.target.value || undefined">
                <option value="">полотно по умолчанию</option><option v-for="m in catalog.mosq_meshes" :key="m.id" :value="m.id">{{ m.name }}</option></select></label>
            <label class="bar-f bar-f--sm" title="Цвет рамки сетки"><span>Цвет</span>
              <select :value="c.acc?.mosquito || ''" @change="setAcc('mosquito', $event.target.value)">
                <option v-for="a in accList('mosquito')" :key="a.id" :value="a.is_default ? '' : a.id">{{ a.name }}</option></select></label>
          </template>
          <quick-profile v-if="!c.item" :rows="profileRows" :value="profileValue" :storage-key="profileKey" :locked="orderLocked" @pick="pickProfile({value:$event})"/>
          <!-- Алюминий: фурнитура комплектами — на изделие только цвет; комплект подбирается по створке (или выбирается на ней) -->
          <label class="bar-f bar-f--hw" v-if="aluKits && (hasWindowSash || hasDoorSash) && !c.item" title="Фурнитура алюминия идёт комплектом на створку: по виду открывания и массе створки. Здесь — цвет фурнитуры. Комплекты и цены — «Материалы и цены → Комплекты фурнитуры (алюминий)»"><span>Фурнитура</span>
            <select :value="noHwAll ? 'none' : (c.hw_color || 'silver')" @change="setAluHw($event.target.value)">
              <option value="silver">Серебро · комплект</option><option value="black">Чёрный · комплект</option>
              <option v-if="hasWindowSash" value="none">— без фурнитуры —</option>
            </select></label>
          <div v-if="!aluKits && hasWindowSash && !c.item" class="bar-f bar-f--hw hw-picker" @click.stop @keydown.esc.stop="pop=''" @focusout="if (!$event.currentTarget.contains($event.relatedTarget) && pop==='hwPick') pop='';"><span class="qc-cap">Фурнитура</span>
            <button type="button" class="hw-pick" aria-label="Выбор оконной фурнитуры" aria-haspopup="true" :aria-expanded="pop==='hwPick'" :title="(noHwAll?'Без фурнитуры':catalog.hardware.find(h=>h.id===c.hardware_id)?.name || 'Фурнитура')+' · Двойное нажатие — настройки фурнитуры'" @click="pop=pop==='hwPick'?'':'hwPick'" @dblclick.stop.prevent="openHardware()" @keydown.down.prevent="pop='hwPick'">
              <i v-if="!noHwAll && hwFlag(c.hardware_id)" :style="hwFlag(c.hardware_id).style"></i>
              <span>{{ noHwAll ? 'Без фурнитуры' : catalog.hardware.find(h=>+h.id===+c.hardware_id)?.name || 'Фурнитура' }}</span>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 6l5 5 5-5"/></svg>
            </button>
            <div v-if="pop==='hwPick'" class="hw-list" @mousedown.prevent>
              <button type="button" class="hw-config" @click="openHardware()"><span class="q-icon" v-html="quickIcons.settings"></span>Настройки фурнитуры</button>
              <button v-for="h in hwFor('window')" :key="h.id" type="button" :disabled="orderLocked || hwBlocked(h)" :aria-pressed="!noHwAll && +h.id===+c.hardware_id" @click="setHwAll(+h.id);pop=''">{{ h.name }}{{(h.sku||h.article)?' · '+(h.sku||h.article):''}}{{ h.required_axis ? ' · '+h.required_axis+' мм' : '' }}</button>
              <button type="button" :disabled="orderLocked" :aria-pressed="noHwAll" @click="setHwAll(0);pop=''">Без фурнитуры</button>
            </div>
          </div>
          <label class="bar-f bar-f--hw" v-if="!aluKits && hasDoorSash && !c.item" title="Дверная фурнитура"><span>Фурнитура двери</span>
            <select :value="doorHwShown" @change="c.door_hardware_id = +$event.target.value">
              <option v-for="h in hwFor('door')" :key="h.id" :value="h.id">{{ h.name }}</option>
            </select><i v-if="hwFlag(c.door_hardware_id)" :style="hwFlag(c.door_hardware_id).style" :title="'Фурнитура: ' + hwFlag(c.door_hardware_id).title"></i></label>
          <div v-if="c.item !== 'mosq'" class="qc-glazing" :title="c.item ? 'Стеклопакет или панель' : 'Стеклопакет изделия (отдельной ячейке можно задать свой)'"><span class="qc-cap">Заполнение</span>
            <fill-select :value="c.glass_id" :glass="c.item ? glassList : glassList.filter((x) => x.kind !== 'panel')" :inherit="false" :range="c.item ? null : glassRange(null)" @pick="(v) => v && (c.glass_id = v)"/></div>

          <template v-if="isDoorSystem && !c.item">
            <label class="bar-f bar-f--sm"><span>Низ рамы</span>
              <select :value="c.extras.threshold || ''" @change="c.extras.threshold = $event.target.value" title="Низ двери: алюминиевый порог, порог ПВХ, рамный профиль (как у окна) или без порога — рама с трёх сторон, створка до пола">
                <option value="alu">Порог алюм.</option><option v-if="!doroInfo || c.extras.threshold === 'pvc'" value="pvc">Порог ПВХ</option><option value="">Рамный профиль</option><option value="none">Без порога</option></select></label>
            <label v-if="doroInfo && doroInfo.k === 'AWD' && c.extras.threshold === 'alu'" class="bar-f bar-f--sm">
              <span>Порог AWD 65</span>
              <select :value="c.extras.doro_threshold_mm || 14" @change="c.extras.doro_threshold_mm = +$event.target.value">
                <option value="14">14 мм · AWD65.36.37</option><option value="25">25 мм · AWD65.46.47</option>
              </select>
            </label>
            <label class="check check--sm bar-check"><input type="checkbox" v-model="c.extras.closer"> Доводчик</label>
          </template>
        </div>
        <button v-if="!c.item" type="button" class="qf-options" :aria-expanded="optionsOpen" aria-controls="qf-params" @click="optionsOpen=!optionsOpen; if(!optionsOpen) pop=''" title="Цвет, армирование, доборы, опции, монтаж и уплотнители">Параметры</button>
        <div id="qf-params" class="ctor-bar__chips qc-ribbon" :class="{'qf-closed':!optionsOpen && !['color','glass','addons','extras','mount','sealInfo'].includes(pop)}">
          <!-- Параметры изделия (без подписи): вкладка — название и что выбрано; щелчок — окошко с настройками -->
          <div v-if="!c.item" class="ctor-bar__grp ctor-bar__grp--params" role="group" aria-label="Параметры изделия">
          <div class="bar-drop" :class="{ 'is-open': pop === 'color', 'is-flip': popFlip && pop === 'color' }" @click.stop>
            <button type="button" class="bar-chip bar-chip--color" aria-label="Цвет профиля и комплектующих" :class="{ 'is-open': pop === 'color' }" :title="'Цвет: ' + colorSummary" @click="pop = pop === 'color' ? '' : 'color'">
              <span class="bar-chip__ico" v-html="CHIP_ICONS.color"></span><span class="bar-chip__sw" aria-hidden="true"><i :style="{ background: geo?.color_out || '#fff' }"></i><i :style="{ background: geo?.color_in || '#fff' }"></i></span><span class="bar-chip__t">Цвет</span><small class="bar-chip__v">{{ colorShort }}</small><span class="bar-chip__c">▾</span></button>
            <div v-if="pop === 'color'" class="bar-drop__body">
              <div class="bar-drop__head"><b>{{ isAluSystem ? 'Покрытие профиля и комплектующие' : 'Цвет профиля и комплектующих' }}</b><button type="button" class="bar-drop__x" title="Закрыть" @click="pop = ''">✕</button></div>
              <!-- Алюминий: вместо плёнок ПВХ — покрытие (окраска RAL, анодирование); покраска считается своей строкой -->
              <div v-if="isAluSystem" class="kv">
                <label class="kv__row" title="Покрытие алюминиевого профиля. Цена покраски — «Материалы и цены → Покрытия алюминия»"><span>Покрытие</span>
                  <select :value="c.coat?.out_id || ''" @change="setCoat('out', 'id', +$event.target.value)">
                    <option value="">без покрытия</option><option v-for="k in coatings" :key="k.id" :value="k.id">{{ k.name }}</option></select></label>
                <label v-if="coatByRal('out')" class="kv__row" title="Номер RAL: 7016, 9016, 8017…"><span><i class="kv__dot" :style="{ background: c.coat?.out_hex || '#e9ebee' }"></i>RAL</span>
                  <input class="kv__ral" list="ral-list" :value="c.coat?.out_ral || ''" placeholder="7016" maxlength="16" @change="setCoat('out', 'ral', $event.target.value)"></label>
                <label v-if="c.coat?.out_id" class="kv__row" title="Изнутри — другое покрытие или другой цвет"><span>Изнутри</span>
                  <select :value="c.coat?.in_id || ''" @change="setCoat('in', 'id', +$event.target.value)">
                    <option value="">как снаружи</option><option v-for="k in coatings" :key="k.id" :value="k.id">{{ k.name }}</option></select></label>
                <label v-if="c.coat?.in_id && coatByRal('in')" class="kv__row"><span><i class="kv__dot" :style="{ background: c.coat?.in_hex || '#e9ebee' }"></i>RAL изнутри</span>
                  <input class="kv__ral" list="ral-list" :value="c.coat?.in_ral || ''" placeholder="9016" maxlength="16" @change="setCoat('in', 'ral', $event.target.value)"></label>
                <label v-if="hasDoorSash || hasWindowSash" class="kv__row"><span>Петли</span>
                  <select :value="c.alu_hinge || ''" @change="c.alu_hinge = $event.target.value || undefined">
                    <option value="">Как комплект</option><option value="silver">Серебро</option><option value="black">Чёрные</option>
                  </select>
                </label>
                <datalist id="ral-list"><option v-for="(v, k) in RAL" :key="k" :value="k">{{ v[0] }}</option></datalist>
                <p v-if="!coatings.length" class="kv-note">Покрытий в справочнике нет — добавьте в «Материалы и цены → Покрытия алюминия».</p>
              </div>
              <div v-else class="kv">
                <label class="kv__row" title="Цвет самого ПВХ-профиля: белый или окрашенный в массе (коричневый, антрацит, чёрный)"><span>Профиль</span>
                  <select :value="c.mass_color_id || ''" @change="c.mass_color_id = +$event.target.value || undefined">
                    <option value="">белый</option><option v-for="m in massColors" :key="m.id" :value="m.id">{{ m.name }}</option></select></label>
                <label class="kv__row" title="Ламинация плёнкой: с одной стороны, с двух одинаковой или разной"><span>Ламинация</span>
                  <select :value="lamMode" @change="setLamMode($event.target.value)">
                    <option value="none">нет</option><option value="out" :disabled="!films.length">снаружи</option><option value="in" :disabled="!films.length">изнутри</option>
                    <option value="both" :disabled="!films.length">с двух сторон</option><option value="diff" :disabled="films.length < 2">с двух, разная</option></select></label>
                <label v-if="lamMode === 'out' || lamMode === 'both' || lamMode === 'diff'" class="kv__row"><span>{{ lamMode === 'both' ? 'Плёнка' : 'Плёнка снаружи' }}</span>
                  <select :value="c.color_out_id" @change="setFilm('out', +$event.target.value)"><option v-for="col in films" :key="col.id" :value="col.id">{{ col.name }}</option></select></label>
                <label v-if="lamMode === 'in' || lamMode === 'diff'" class="kv__row"><span>Плёнка внутри</span>
                  <select :value="c.color_in_id" @change="setFilm('in', +$event.target.value)"><option v-for="col in films" :key="col.id" :value="col.id">{{ col.name }}</option></select></label>
              </div>
              <div class="bar-drop__sub">Комплектующие <small class="muted">{{ accSummary }}</small></div>
          <p class="kv-note">Под цвет профиля — сами (<i class="acc-auto">авто</i>), пока не выберете вручную.
            <button v-if="Object.keys(c.acc_manual || {}).length" type="button" class="link-btn" @click="resetAcc">↺ всё авто</button></p>
          <div class="kv">
            <label class="kv__row"><span>Ламбри · 100 × 24 мм</span>
              <select :value="c.lambri_dir||'v'" @change="c.lambri_dir=$event.target.value"><option value="v">Вертикально</option><option value="h">Горизонтально</option></select>
            </label>
            <label class="kv__row"><span>Сэндвич-панели</span>
              <select :value="c.panel_color || 'profile'" @change="c.panel_color = $event.target.value">
                <option value="profile">в цвет профиля</option><option value="out">цвет только снаружи</option><option value="in">цвет только изнутри</option><option value="white">белые</option>
              </select></label>
            <label v-for="(label, el) in ACC_LABELS" :key="el" class="kv__row">
              <span><i class="kv__dot" :style="{ background: result?.geometry.acc?.[el] || '#fff' }"></i>{{ label }}<i v-if="AUTO_ACC.includes(el) && !c.acc_manual?.[el]" class="acc-auto" title="Подобрано под цвет профиля">авто</i></span>
              <span v-if="el==='sill' && c.extras?.sill_decor && (c.extras.sill_depth || c.extras.unit_sills?.some(u=>u.sill_depth))">Crystallit · {{c.extras.sill_decor}}</span>
              <select v-else :value="c.acc?.[el] || ''" @change="setAcc(el, $event.target.value)">
                <option v-for="a in accList(el)" :key="a.id" :value="a.is_default ? '' : a.id">{{ a.name }}</option>
              </select></label>
            <label v-if="showHandleOut" class="kv__row" title="Дверь, снаружи и изнутри разный цвет: ручка снаружи — под наружный цвет. Это два гарнитура целиком, их разбирают и собирают на месте">
              <span><i class="kv__dot" :style="{ background: result?.geometry.acc?.handle_out || result?.geometry.acc?.handle || '#fff' }"></i>Ручки снаружи<i v-if="!c.acc_manual?.handle_out && c.acc?.handle_out" class="acc-auto" title="Подобрано под наружный цвет">авто</i></span>
              <select :value="c.acc?.handle_out || ''" @change="setAcc('handle_out', $event.target.value)">
                <option value="">как изнутри</option>
                <option v-for="a in accList('handle')" :key="a.id" :value="a.id">{{ a.name }}</option>
              </select></label>
          </div>
        
            </div>
          </div>
          <div class="bar-drop bar-drop--reinf" :class="{ 'is-open': pop === 'glass', 'is-flip': popFlip && pop === 'glass' }" @click.stop>
            <button type="button" class="bar-chip" :class="{ 'is-open': pop === 'glass', 'is-set': glassSet }" :title="'Армирование и цена стекла: ' + glassSummary" @click="pop = pop === 'glass' ? '' : 'glass'">
              <span class="bar-chip__ico" v-html="isAluSystem ? CHIP_ICONS.glass : CHIP_ICONS.reinf"></span><span class="bar-chip__t">{{ isAluSystem ? 'Цена м²' : 'Армир.' }}</span><small v-if="reinfShort && !isAluSystem" class="bar-chip__v">{{ reinfShort }}</small><span class="bar-chip__c">▾</span></button>
            <div v-if="pop === 'glass'" class="bar-drop__body">
              <div class="bar-drop__head"><b>{{ isAluSystem ? 'Цена стекла' : 'Армирование' }}</b><button type="button" class="bar-drop__x" title="Закрыть" @click="pop = ''">✕</button></div>
          <div v-if="!isAluSystem" class="reinf-grid">
            <label v-for="(label, key) in { frame: 'Рама', sash: 'Створка', mullion: 'Импост' }" :key="key" class="cf__col">
              <span>{{ label }}</span>
              <select :value="c.reinf?.[key] || ''" @change="setReinf(key, $event.target.value)" :disabled="!reinfOptions[key]?.length">
                <option value="" title="Толщина по умолчанию (рама и створка 1,5, импост 2,0 мм — «Параметры расчёта»); для длинных брусков — жёстче, если нужно">авто{{ !c.reinf?.[key] && !busy && !stale && reinfAutoText(key, reinfOptions[key]) ? ' — ' + reinfAutoText(key, reinfOptions[key]) : '' }}</option>
                <option v-for="o in reinfOptions[key] || []" :key="o.id" :value="o.id" :disabled="o.fit===false" :title="o.name + (o.fit === false ? ' — не подходит: ' + o.why : '')">{{ reinfText(o) }}{{ o.fit === false ? ' ✗ не подходит' : '' }}</option>
              </select>
            </label>
          </div>
          <!-- Дверной блок своей (дверной) системы рядом с окном — армирование двери отдельно -->
          <div v-if="doorReinf" class="reinf-grid reinf-grid--door">
            <label v-for="(label, key) in { door_frame: 'Рама двери', door_sash: 'Створка двери' }" :key="key" class="cf__col">
              <span>{{ label }}</span>
              <select :value="c.reinf?.[key] || ''" @change="setReinf(key, $event.target.value)" :disabled="!doorReinf[key.slice(5)]?.length">
                <option value="">авто{{ !c.reinf?.[key] && !busy && !stale && reinfAutoText(key.slice(5), doorReinf[key.slice(5)]) ? ' — ' + reinfAutoText(key.slice(5), doorReinf[key.slice(5)]) : '' }}</option>
                <option v-for="o in doorReinf[key.slice(5)] || []" :key="o.id" :value="o.id" :title="o.name">{{ reinfText(o) }}</option>
              </select>
            </label>
          </div>
          <details v-if="!dealer" class="steel-glass" :open="isAluSystem">
            <summary>Стекло · {{ c.glass_price_m2 || c.igu_own != null ? 'свои параметры' : 'по справочнику' }}</summary>
          <label v-if="!dealer" class="cf__row cf__row--wide" title="Цена за м² заменит цену из справочника для этого изделия: у заказных — готовый стеклопакет (например, стеклопакеты на стороне), у своей сборки — только стёкла">
            <span>Стекло, ₸/м²</span>
            <input type="number" min="0" step="100" v-model.lazy.number="c.glass_price_m2" placeholder="по справочнику"></label>
          <!-- v110: своя сборка стеклопакетов или заказные; пусто — как отмечено у стеклопакета в справочнике -->
          <template v-if="!dealer"><template v-for="iguDef in [!!+(glassList.find((g) => g.id === c.glass_id)?.igu_own)]" :key="'igu-own'">
            <label class="check check--sm v110-igu-own" title="Своя сборка — стеклопакеты собираем сами: цена за м² (из справочника или «Стекло, ₸/м²») — только стёкла, а спейсер с запасом на раскрой, бутил, тиокол, молекулярное сито, уголки и соединители считаются по размеру отдельными строками спецификации. Без галочки — заказные: цена за м² — готовый стеклопакет. По умолчанию — как отмечено в «Материалы и цены → Заполнения»">
              <input type="checkbox" :checked="c.igu_own ?? iguDef" @change="c.igu_own = $event.target.checked === iguDef ? undefined : $event.target.checked"> Своя сборка стеклопакетов</label>
            <p class="kv-note v110-igu-note">{{ (c.igu_own ?? iguDef) ? 'В цене за м² — только стёкла; спейсер, бутил, тиокол, сито — отдельными строками по размеру' : 'Заказные: цена за м² — готовый стеклопакет' }}<template v-if="c.igu_own != null"> · в этом изделии, не как в справочнике</template></p>
          </template></template>
          </details>
        
            </div>
          </div>
          <div class="bar-drop" :class="{ 'is-open': pop === 'addons', 'is-flip': popFlip && pop === 'addons' }" @click.stop>
            <button type="button" class="bar-chip" :class="{ 'is-open': pop === 'addons', 'is-set': addonsSummary !== 'нет' }" :title="'Доборы и пилястры: ' + addonsSummary" @click="pop = pop === 'addons' ? '' : 'addons'">
              <span class="bar-chip__ico" v-html="CHIP_ICONS.addons"></span><span class="bar-chip__t">Доборы</span><b v-if="addonsCount" class="bar-chip__n">{{ addonsCount }}</b><span class="bar-chip__c">▾</span></button>
            <div v-if="pop === 'addons'" class="bar-drop__body bar-drop__body--wide">
              <div class="bar-drop__head"><b>Доборы и пилястры</b><button type="button" class="bar-drop__x" title="Закрыть" @click="pop = ''">✕</button></div>
          <!-- Куда и с каких сторон: схема изделия — доборы на своих сторонах с подписями, пилястры; кнопки сторон у краёв (несколько сразу).
               У составного изделия — всё изделие или один блок -->
          <div class="addon-to">
            <div class="addon-map" role="group" aria-label="Стороны добора" @click="onMapClick">
              <div class="addon-map__fig" v-html="addonMap.svg"></div>
              <button v-for="sd in addonMap.btns" :key="sd.k" type="button" class="addon-side" :class="{ 'is-on': addSides.includes(sd.k) }" :style="sd.style"
                      :aria-pressed="addSides.includes(sd.k) ? 'true' : 'false'" :title="'Расширитель и другой добор — ' + SIDE_NAMES[sd.k] + (addSides.includes(sd.k) ? ' (снять отметку)' : '')"
                      @click.stop="toggleAddSide(sd.k)" @mouseenter="sideHover = sd.k" @mouseleave="sideHover = ''" @focus="sideHover = sd.k" @blur="sideHover = ''">
                <span class="addon-side__ck" aria-hidden="true">{{ addSides.includes(sd.k) ? '✓' : '' }}</span>{{ sd.t }}</button>
            </div>
            <div class="addon-to__info">
              <template v-if="addonUnits.length">
                <span class="cm__label">Куда</span>
                <div class="seg seg--sm addon-to__seg">
                  <button type="button" :class="{ 'is-active': addTo === '' }" @click="addTo = ''">Всё изделие</button>
                  <button v-for="u in addonUnits" :key="u.path" type="button" :class="{ 'is-active': addTo === u.path }" :title="u.w + '×' + u.h + ' мм'" @click="addTo = u.path">Блок {{ u.n }}</button>
                </div>
              </template>
              <small class="muted">{{ addSidesText }}</small>
              <small v-if="result?.geometry.addons?.length" class="addon-to__size">С доборами: <b>{{ result.geometry.outer.w }}×{{ result.geometry.outer.h }}</b> мм</small>
            </div>
          </div>
          <!-- Добавить: подставочный, расширитель, другой добор, пилястра — надписями; наведение показывает на схеме, куда встанет -->
          <p v-if="isAluSystem && !aluAddons" class="addon-hint">У этой алюминиевой системы доборов в базе нет — пластиковые расширители и подставочные к ней не подходят.</p>
          <div v-if="!isAluSystem || aluAddons" class="addon-add addon-add--txt">
            <button type="button" class="addon-add__b addon-k--stand" @click="addAddon('stand')" @mouseenter="addHover = 'stand'" @mouseleave="addHover = ''" @focus="addHover = 'stand'" @blur="addHover = ''"
                    title="Подставочный профиль под раму — на нём стоит окно, под него заводят подоконник и отлив. Ставится снизу">
              <b><i aria-hidden="true">+</i> Подставочный</b><small>снизу</small></button>
            <button type="button" class="addon-add__b addon-k--exp" @click="addAddon('exp')" @mouseenter="addHover = 'exp'" @mouseleave="addHover = ''" @focus="addHover = 'exp'" @blur="addHover = ''"
                    title="Расширитель — надставка к раме: на отмеченные стороны (без отметок — сверху)">
              <b><i aria-hidden="true">+</i> Расширитель</b><small>{{ addSidesShort || 'сверху' }}</small></button>
            <button type="button" class="addon-add__b addon-k--other" @click="addAddon('other')" @mouseenter="addHover = 'other'" @mouseleave="addHover = ''" @focus="addHover = 'other'" @blur="addHover = ''"
                    title="Другой добор: нащельник, планка — на отмеченные стороны (без отметок — справа)">
              <b><i aria-hidden="true">+</i> Другой добор</b><small>{{ addSidesShort || 'нащельник, планка' }}</small></button>
            <button v-if="!isAluSystem" type="button" class="addon-add__b addon-k--pil" @click="addPilaster" @mouseenter="addHover = 'pil'" @mouseleave="addHover = ''" @focus="addHover = 'pil'" @blur="addHover = ''"
                    title="Пилястра — усиление импоста снаружи: идёт одним куском от края до края изделия вдоль линии импостов, через все пересечения. Ставится на выбранный импост, иначе — на линию, где она рекомендуется. Видна на чертеже «Снаружи» и в 3D">
              <b><i aria-hidden="true">+</i> Пилястра</b><small>на импост</small></button>
          </div>
          <p v-if="pilHint" class="addon-hint">{{ pilHint }}</p>
          <!-- Что добавлено: доборы и пилястры одним списком -->
          <div v-if="c.addons?.length || pilRows.length" class="addon-list">
            <!-- Строка — карточка в две линии: вид, сторона (блок) и ✕; ниже профиль во всю ширину, чтобы название и размер читались -->
            <div v-for="(a, i) in c.addons" :key="'a' + i" class="addon-row addon-row--tag" :class="['addon-k--' + addonPic(a), { 'addon-row--unit': addonUnits.length }]">
              <span class="addon-tag">{{ ADDON_TAGS[addonPic(a)] }}</span>
              <select v-model="a.side" class="addon-row__side" title="С какой стороны"><option value="bottom">Снизу</option><option value="top">Сверху</option><option value="left">Слева</option><option value="right">Справа</option></select>
              <select v-if="addonUnits.length" class="addon-row__unit" :value="a.unit ?? ''" title="Куда: всё изделие или один блок" @change="setAddonUnit(a, $event.target.value)">
                <option value="">изделие</option><option v-for="u in addonUnits" :key="u.path" :value="u.path">блок {{ u.n }}</option></select>
              <select v-model.number="a.article_id" @change="delete a.steel" class="addon-row__prof" title="Профиль добора"><option v-if="!addonArt(a)" disabled :value="a.article_id">Выберите добор серии {{sysDepth}}</option><option v-for="ad in addonOpts(a.article_id)" :key="ad.id" :value="ad.id">{{ ad.name }}{{ +ad.addon_size ? ' (+' + ad.addon_size + ')' : ' (габарит 0)' }}</option></select>
              <SteelCheck :art="addonArt(a)" :checked="steelOn(a,addonArt(a))" :locked="orderLocked" @toggle="a.steel=$event"/>
              <button type="button" class="icon-btn icon-btn--danger addon-row__x" title="Убрать добор"  @click="c.addons.splice(i, 1)">✕</button>
            </div>
            <div v-for="row in pilRows" :key="'p' + row.key" class="addon-row addon-row--tag addon-row--pil addon-k--pil">
              <span class="addon-tag">Пилястра</span>
              <select class="addon-row__line" :value="row.key" @change="movePilaster(row, $event.target.value)" :title="'Линия импостов: ' + row.label + ', пилястра ' + row.len + ' мм' + (row.count > 1 ? ', импостов на линии ' + row.count : '')">
                <option v-for="m in mullionList" :key="m.key" :value="m.key" :disabled="!!m.pil && m.key !== row.key">{{ m.label }} · {{ m.len }} мм</option></select>
              <select class="addon-row__prof" :value="row.pil" @change="togglePilaster(row, true, +$event.target.value)" title="Профиль пилястры">
                <option v-for="p in pilOpts(row.pil)" :key="p.id" :value="p.id">{{ p.name }}</option></select>
              <button type="button" class="addon-row__show" @click="showLine(row)" title="Показать импосты этой линии на чертеже">◎</button>
              <button type="button" class="icon-btn icon-btn--danger addon-row__x" title="Убрать пилястру" @click="togglePilaster(row, false)">✕</button>
            </div>
          </div>
          <p v-for="row in mullionList.filter((m) => m.warn && !m.pil)" :key="'s' + row.key" class="addon-sugg">
            Рекомендуется пилястра: {{ row.label }}, {{ row.len }} мм <button type="button" class="link-btn" @click="togglePilaster(row, true)">+ добавить</button></p>

            </div>
          </div>
          <div class="bar-drop" :class="{ 'is-open': pop === 'extras', 'is-flip': popFlip && pop === 'extras' }" @click.stop>
            <button type="button" class="bar-chip" :class="{ 'is-open': pop === 'extras', 'is-set': extrasSummary !== 'нет' }" :title="'Подоконник, отлив, откосы, сетки: ' + extrasSummary + (extrasShort.includes('/') ? ' · на вкладке — подоконник / откосы, мм' : '')" @click="pop = pop === 'extras' ? '' : 'extras'">
              <span class="bar-chip__ico" v-html="CHIP_ICONS.extras"></span><span class="bar-chip__t">Опции</span><small v-if="extrasShort !== 'нет'" class="bar-chip__v">{{ extrasShort }}</small><span class="bar-chip__c">▾</span></button>
            <div v-if="pop === 'extras'" class="bar-drop__body">
              <div class="bar-drop__head"><b>Подоконник, отлив, откосы, сетки</b><button type="button" class="bar-drop__x" title="Закрыть" @click="pop = ''">✕</button></div>
          <div class="kv">
            <label class="kv__row"><span>Подоконник</span>
              <select v-model.number="c.extras.sill_depth"><option :value="0">нет</option><option v-for="d in [150,200,250,300,350,400,450,500,600]" :key="d" :value="d">{{ d }} мм</option></select></label>
            <template v-if="catalog.sill_decors && (c.extras.sill_depth || c.extras.unit_sills?.some(u=>u.sill_depth))">
              <label class="kv__row"><span>Серия</span><select :value="c.extras.sill_decor?'cr':''" @change="c.extras.sill_decor=$event.target.value?'Белый матовый':''">
                <option value="">Стандарт</option><option value="cr">Crystallit</option>
              </select></label>
              <template v-if="c.extras.sill_decor">
                <label class="kv__row"><span><i class="kv__dot" :style="{background:catalog.sill_decors[c.extras.sill_decor]?.[0]}"></i>Декор</span>
                <select v-model="c.extras.sill_decor"><option v-for="(tone,name) in catalog.sill_decors" :key="name" :value="name">{{name}}</option></select></label>
                <div class="sill-sample">
                  <svg viewBox="0 0 118 42" aria-label="Капинос подоконника" role="img" :fill="catalog.sill_decors[c.extras.sill_decor]?.[0]" stroke="#303a41" stroke-linejoin="round">
                    <path d="M3 14L26 3H114L92 14Z"/><path d="M3 14H90Q96 14 96 20V37H87V24H3Z"/>
                    <path d="M91 14L114 3V27L96 37V20Q96 15 91 14Z"/><path d="M4 16H90Q94 16 94 21" fill="none" stroke="#fff" opacity=".65"/>
                  </svg><span>Для всех блоков<br><a href="https://crystallit.com/decors/podokonniki/" target="_blank" rel="noopener noreferrer">Образцы Crystallit ↗</a>
                  <b v-if="!busy && !stale && result?.geometry.sill_finish?.priced===false">Стоимость не включена</b></span>
                </div>
              </template>
            </template>
            <label class="kv__row"><span>Отлив</span>
              <select v-model.number="c.extras.drip_depth"><option :value="0">нет</option><option v-for="d in [100,150,200,250,300]" :key="d" :value="d">{{ d }} мм</option></select></label>
            <div class="kv__row"><span>По размерам</span>
              <button type="button" class="btn btn--sm btn--ghost fl-open" title="Отливы и нащельники со сторонами A, B, C и углами" @click="flashDlg = true">{{ flashShort || '+ отлив, нащельник' }}</button></div>
            <!-- Откосы: панель + стартовый профиль у рамы + F-профиль по краю + утеплитель; длина — по сторонам изделия с доборами -->
            <label class="kv__row" title="Ширина откоса — от рамы до угла стены"><span>Откосы</span>
              <select :value="c.extras.slope_depth || 0" @change="c.extras.slope_depth = +$event.target.value"><option :value="0">нет</option><option v-for="d in [150,200,250,300,350,400,450,500,600]" :key="d" :value="d">{{ d }} мм</option></select></label>
            <template v-if="c.extras.slope_depth">
              <label v-if="catalog.slopes?.length > 1" class="kv__row"><span>Панель</span>
                <select :value="c.extras.slope_id || ''" @change="c.extras.slope_id = +$event.target.value || undefined">
                  <option value="">по умолчанию</option><option v-for="s in catalog.slopes" :key="s.id" :value="s.id">{{ s.name }}</option></select></label>
              <label v-if="accList('slope').length" class="kv__row"><span><i class="kv__dot" :style="{ background: result?.geometry.acc?.slope || '#fff' }"></i>Цвет</span>
                <select :value="c.acc?.slope || ''" @change="setAcc('slope', $event.target.value)">
                  <option v-for="a in accList('slope')" :key="a.id" :value="a.is_default ? '' : a.id">{{ a.name }}</option></select></label>
              <div class="kv__row"><span>Стороны</span>
                <span class="slope-sides">
                  <label v-for="sd in SLOPE_SIDES" :key="sd.k" class="slope-side" :class="{ 'is-on': slopeSides.includes(sd.k) }">
                    <input type="checkbox" :checked="slopeSides.includes(sd.k)" @change="toggleSlopeSide(sd.k, $event.target.checked)">{{ sd.t }}</label>
                </span></div>
              <label class="kv__row kv__row--check"><span>Утеплитель</span>
                <span class="kv__check"><input type="checkbox" :checked="c.extras.slope_insul !== false" @change="c.extras.slope_insul = $event.target.checked"> под панелью</span></label>
              <details class="fold slope-fold"><summary>Как устроен откос</summary>
                <div class="slope-fig" v-html="SLOPE_PLAN"></div>
                <small class="muted">3 — панель откоса, 4 — стартовый профиль у рамы, 5 — F-профиль закрывает край на стене, 6 — утеплитель. Цены — «Материалы и цены → Подоконники, отливы, откосы».</small>
              </details>
            </template>
            <label class="kv__row kv__row--check"><span>Сетки</span>
              <span class="kv__check"><input type="checkbox" :checked="!!c.extras.mosquito_all" @change="allNets($event.target.checked)"> на все окна</span></label>
            <template v-if="catalog.mosq_systems?.length">
              <label class="kv__row" v-if="accList('mosquito').length"><span>Цвет сетки и крепежа</span>
                <select :value="c.acc?.mosquito||''" @change="setAcc('mosquito',$event.target.value)">
                  <option v-for="a in accList('mosquito')" :key="a.id" :value="+a.is_default?'':a.id">{{a.name}}</option>
                </select></label>
              <label class="kv__row"><span>Система сетки</span>
                <select :value="c.mosq_system_id || ''" @change="c.mosq_system_id = +$event.target.value || undefined">
                  <option value="">по умолчанию</option><option v-for="m in catalog.mosq_systems" :key="m.id" :value="m.id">{{ m.name }}</option></select></label>
              <label class="kv__row"><span>Полотно</span>
                <select :value="c.mosq_mesh_id || ''" @change="c.mosq_mesh_id = +$event.target.value || undefined">
                  <option value="">по умолчанию</option><option v-for="m in catalog.mosq_meshes" :key="m.id" :value="m.id">{{ m.name }}{{ dealer ? '' : ' · ' + Math.round(m.price_m2) + ' ₸/м²' }}</option></select></label>
            </template>
          </div>
        
            </div>
          </div>
          <button v-if="!dealer || catalog.dealer?.install" type="button" class="bar-chip bar-chip--tgl" :class="{ 'is-set': !!c.extras.install, 'is-on': !!c.extras.install }" :title="'Монтаж: ' + (c.extras.install ? mountShort : 'не считается') + '. Нажмите — стена, шов, доставка, кран, манипулятор'" @click="openMount">
            <span class="bar-chip__ico" v-html="CHIP_ICONS.mount"></span><span class="bar-chip__t">Монтаж</span><small v-if="c.extras.install" class="bar-chip__v">{{ mountShort }}</small></button>
          <button type="button" v-if="+curSys?.seal_rules && !sealPulled" @click.stop="pop = pop === 'sealInfo' ? '' : 'sealInfo'" data-seal-info :aria-expanded="pop === 'sealInfo'" class="bar-chip bar-chip--seal" aria-label="Уплотнители профиля" title="У этой системы уплотнители считаются правилами комплекта: по раме, створкам и стеклопакетам (Профильные системы → правила)">
            <span class="bar-chip__ico" v-html="CHIP_ICONS.seal"></span><span class="bar-chip__t">Резина</span><small class="bar-chip__v">по системе</small></button>
          <button type="button" v-else class="bar-chip bar-chip--tgl bar-chip--seal" aria-label="Уплотнители профиля" :class="{ 'is-on': sealPulled }" @click.prevent="sealDlg = true"
                 :title="(sealPulled ? 'Уплотнитель протянут в профиль' : 'Отдельный уплотнитель: ' + sealSummary) + '. Нажмите — выбрать уплотнитель (протянутый или резина под прижим и под стеклопакет)'">
            <span class="bar-chip__ico" v-html="CHIP_ICONS.seal"></span><span class="bar-chip__t">Резина</span></button>
          <teleport to="body">
            <div v-if="pop === 'sealInfo'" class="modal-back" @click.self="pop = ''" @keydown.esc="pop = ''">
              <div class="modal qc-seal" role="dialog" aria-label="Уплотнители" @click.stop>
                <b>Уплотнители · {{ curSys.name }}</b>
                <p>Программа подбирает уплотнители по правилам профильной системы. Для разных заполнений комплекты могут отличаться.</p>
                <extra-seal :extras="c.extras" :seals="[...sealsOf('seal_contour'),...sealsOf('seal_glass')]" :locked="orderLocked"/>
                <p v-if="doroInfo?.valid">Основное заполнение {{ doroInfo.t }} мм. Снаружи и внутри по каталогу — {{ doroInfo.pair[1] }}.</p>
                <button v-if="!dealer && specTabs.some(x => x.k === 'bom')" type="button" class="btn" @click="pop = ''; tab = 'bom'">Открыть спецификацию</button>
                <button type="button" class="btn btn--ghost" @click="pop = ''">Закрыть</button>
              </div>
            </div>
          </teleport>
          </div>

        </div>
      </header>
      </teleport>

      <!-- Центр: чертёж -->
      <section class="stage">
        <div class="qf-caption" v-if="!emptyOrder && !fullView">
          <button v-if="stripOn && !fullView" class="qf-items" ref="itemListTrigger" type="button" title="Список изделий, количество и добавление" aria-controls="qf-items-list" :aria-expanded="itemsOpen" @click="itemsOpen=!itemsOpen">Изделия · {{strip.length}}</button>
          <label v-if="!emptyOrder" class="qc-product"><span class="q-icon" v-html="quickIcons.product"></span><input maxlength="160" class="qc-item-name" v-model.trim="meta.name" :placeholder="strip[prodIdx]?.name || 'Изделие'" aria-label="Название изделия" :title="meta.name || 'Название изделия'" :disabled="orderLocked"></label><button type="button" class="qf-dim" aria-label="Изменить размеры изделия" title="Изменить размеры изделия" @click="showPanel('size')">{{c.width}} × {{c.height}} мм</button><nav v-if="!c.item" class="qc-views qc-view-dock" @focusin="toolFocus" @focusout="focusHint=null" aria-label="Вид изделия">
            <button type="button" title="Вернуться к чертежу изделия" :aria-pressed="!free3d&&!photo" @click="chooseView(false);if(free3d)exit3d()">Чертёж</button>
            <button type="button" :aria-pressed="free3d" :aria-busy="turnWait" title="Осмотреть изделие в объёме" @click="chooseView(false);if(!free3d)enter3d()">3D</button>
            <button type="button" :aria-pressed="photo" @click="chooseView(true)" title="Окно в интерьере">Живой</button>
                    <button type="button" class="qc-expand" :title="fullView ? 'Свернуть (Esc)' : 'Изделие на весь экран'" @click.stop="fullView = !fullView" :aria-label="fullView ? 'Свернуть' : 'На весь экран'"><span class="q-icon" v-html="fullView ? quickIcons.close : quickIcons.full"></span></button>
        </nav><div v-if="!c.item" class="qc-sides-switch" role="group" aria-label="Сторона просмотра">
            <button type="button" :aria-pressed="view === 'in'" @click="photo ? (view = 'in') : turn('in')" aria-label="Изнутри" title="Изнутри"><span class="q-icon" v-html="quickIcons.inside"></span><span>Изнутри</span></button>
            <button type="button" :aria-pressed="view === 'out'" @click="photo ? (view = 'out') : turn('out')" aria-label="Снаружи" title="Снаружи"><span class="q-icon" v-html="quickIcons.outside"></span><span>Снаружи</span></button>
          </div></div>
        <dialog ref="hardwareOptions" class="hw-options" aria-label="Настройки фурнитуры" @click.self="$refs.hardwareOptions.close()" @keydown.stop>
          <section>
            <header><b>Настройки фурнитуры</b><button type="button" class="btn btn--ghost" @click="$refs.hardwareOptions.close()">Готово</button></header>
          <FittingDesk :trial="previewHardware" ref="productDesk" v-slot="{cell:contour}" v-if="!dealer && !aluKits && result" :rows="productSets" :cells="result.geometry.cells.filter(x=>x.sash && !isDoor(x.type))"
            :current="noHwAll?0:c.hardware_id" :checks="result.engineering?.leaves" :system="curSys?.name" scope="Базовый комплект изделия · контур для просмотра" product
            :axis="c.hw_params?.axis||curSys?.hw_axis" :locked="orderLocked" :pending="!!(busy||stale||error)" @choose="selectProductSet">
            <QuickGrip v-if="!noHwAll && !isAluSystem && contour?.hw_kit?.grip" :key="contour.path" :cells="result.geometry.cells" :selected="contour.path" :locked="orderLocked||busy||stale" :quantity="qtyNow" @change="asmEdit"/>
            <div class="wb-foot">Индивидуальный комплект створки имеет приоритет. Для изменения выберите створку на чертеже → Фурнитура.</div>
          </FittingDesk>
            <label>Фурнитура изделия
              <select aria-label="Фурнитура изделия" :disabled="orderLocked" :value="noHwAll ? 0 : c.hardware_id" @change="setHwAll(+$event.target.value)">
              <option v-for="h in hwFor('window')" :key="h.id" :value="h.id" :disabled="hwBlocked(h)">{{ h.name }}{{(h.sku||h.article)?' · '+(h.sku||h.article):''}}{{ h.required_axis ? ' · '+h.required_axis+' мм' : '' }}</option>
              <option :value="0">— без фурнитуры —</option>
              </select>
            </label>
            <template v-if="!dealer && !isAluSystem && !noHwAll && result?.geometry?.cells?.some(x=>x.hw_kit?.grip)">
          <quick-grip v-if="!c.item && !isAluSystem && !dealer && !noHwAll" :key="prodIdx" :cells="result?.geometry?.cells" :selected="selCell?.path" :locked="orderLocked || busy || stale" :quantity="qtyNow" @change="asmEdit"/>
          <small>При выборе всех створок высота отсчитывается от низа фальца каждой. Подрезка и стыки — во вкладке «Фурнитура».</small>
            </template>
            <p v-else-if="!dealer && !isAluSystem" class="muted">Для смещения ручки нужна поворотно-откидная створка с поддерживаемым комплектом фурнитуры.</p>
          </section>
        </dialog>
        <system-trial v-if="trial" v-bind="trial" @close="trial = null" @refresh="refreshAll(false)"/>
        <dialog ref="workstation" class="fg-modal" :class="{'check-dialog':panel==='issues','facade-workshop-dialog':panel==='facadeNodes'}" @close="panel='size';nodeSku=''" aria-labelledby="fg-title" @click.self="workstation.close()" @keydown.stop>
          <div class="fg-content">
            <header><strong id="fg-title">{{panel==='issues'?'Что проверить':panel==='axes'?'Выбрать всю ось':panel==='facadeNodes'?'Фасад · узлы и примыкания':isFacadeSystem?'Конструктор фасада':'Размеры и параметры'}}<span v-if="panel==='issues' && dialogRows.length" class="check-count">{{dialogRows.length}}</span></strong><button type="button" class="btn btn--sm" aria-label="Закрыть" @click="workstation.close()">{{panel==='issues'?'×':'Закрыть'}}</button></header>
            <template v-if="panel==='facadeNodes' && isFacadeSystem">
              <facade-workshop :key="curSys?.code" :code="curSys?.code" :name="curSys?.name" :geo="geo" :cuts="result?.cuts" :bom="result?.bom" :extras="c.extras"
                :pending="!!(stale||busy||error||!result)" :locked="orderLocked" :thickness="glassDepths"
                @choose="(key,sku)=>{if(!orderLocked)c.extras[key]=sku}" @navigate="navigateFacade"/>
              <manuals :key="'workshop'+curSys?.code" :code="curSys?.code" :extras="c.extras" :bars="geo?.facade_bars" :thickness="glassDepths"/>
            </template>
            <template v-else-if="panel==='issues'">
              <div v-if="tech?.stops?.length" class="check-stop" role="alert">
                До передачи в цех исправьте · {{tech.stops.length}}
                <button type="button" class="link-btn" @click="workstation.close();specScope='one';tab='bom'">Состав изделия</button>
              </div>
              <small v-if="checkRows.some(r=>r.a)" class="fc-note">Оценка по ветру. Перед изготовлением проверьте опоры, массу стекла и соединения.</small>
              <article v-for="row in dialogRows" :key="row.text" class="review-card" :class="{'review-block':row.block}" :role="row.block?'alert':null">
                <template v-if="row.a">
                  <div class="fc-title">
                    <strong>{{row.cases.length>1 ? (row.a.role==='frame'?'Стойки':'Ригели')+' · осей '+row.cases.length : facScope(row.a)}}</strong>
                    <span>{{row.a.from}} · {{row.a.dims.replace('.',',')}} мм · J {{facNum(row.a.check.j)}} см⁴{{row.a.check.source==='analog'?' (аналог)':row.a.check.source==='box'?' (оценка)':''}}</span>
                  </div>
                  <div v-for="r in row.cases" :key="r.text" class="fc-measure">
                    <b>{{r.a.check.axis[0]==='v'?'X':'Y'}} {{facNum(r.a.check.axis.slice(1))}} мм</b>
                    <span>Прогиб <strong>{{facNum(r.a.check.defl)}}</strong> при норме {{facNum(r.a.check.limit)}} мм</span>
                    <span>Нужно J ≥ {{facNum(r.a.need)}} см⁴</span>
                    <button v-if="!orderLocked && reviewAxes.has(r.a.check.axis)" type="button" class="link-btn" @click="reviewAxis(r.a.check.axis)">Изменить ось</button>
                    <button v-else-if="issueSel(r.text)!=null" type="button" class="link-btn" @click="workstation.close();goIssue(r.text)">На чертеже</button>
                  </div>
                  <div class="fc-action" v-if="row.a.options.length">
                    <b>Заменить на</b>
                    <select :aria-label="'Замена · '+facScope(row.a)" :value="reviewPick(row.a).sku" @change="reviewChoices[row.a.group]=$event.target.value">
                      <option v-for="o in row.a.options" :key="o.sku" :value="o.sku">{{o.sku}} · {{o.dims.replace('.',',')}} мм · {{facInfo(o,o.j)}}{{o.analog?' (аналог)':''}}</option>
                    </select>
                    <button type="button" class="btn btn--sm" :disabled="orderLocked || busy || stale || !!error" @click.stop="applyFacChoice(row.text,reviewPick(row.a).sku)">Заменить</button>
                    <small v-if="row.a.role==='mullion' && row.a.system!=='GF50-STD'">Стойка в роли ригеля. Согласуйте узел и крепления.</small>
                  </div>
                  <div class="fc-action" v-else>
                    <span><b>Подходящей замены нет.</b> {{row.a.role==='frame'?'Уменьшите шаг стоек или согласуйте дополнительную опору.':'Сократите пролёт ригеля, добавив стойку.'}} Затем проверьте новый прогиб.</span>
                    <button v-if="!orderLocked" type="button" class="btn btn--sm" @click="reviewGrid">Изменить сетку</button>
                  </div>
                </template>
                <template v-else>
                  <div class="check-text">
                    <b v-if="row.advice" class="check-prefix">Предварительно · </b>{{row.title}}
                  </div>
                </template>
                <div class="review-links">
                  <template v-if="!row.a">
                    <a v-for="link in row.links" :key="link.href" :href="link.href" target="_blank" rel="noopener">{{link.label}} ↗</a>
                    <a v-if="padReview(row.text) && manualRef?.key==='AWD65' && manualRef.url" :href="manualRef.url+'#page=28'" target="_blank" rel="noopener">Подкладки · стр. 28 ↗</a>
                    <button type="button" @click.stop="fixIssue(row.text)">{{row.action}}</button>
                    <button v-if="row.draw" type="button" @click="workstation.close();goIssue(row.text)">На чертеже</button>
                    <button v-if="row.hint" type="button" @click="hint=''">Понятно</button>
                    <button v-if="row.detail" type="button" class="check-more" :aria-expanded="!!expandedChecks[row.text]" @click="expandedChecks[row.text]=!expandedChecks[row.text]">{{expandedChecks[row.text]?'Свернуть':'Подробнее'}}</button>
                  </template>
                  <template v-else>
                    <button type="button" :aria-expanded="!!expandedChecks[row.text]" @click="expandedChecks[row.text]=!expandedChecks[row.text]">{{expandedChecks[row.text]?'Скрыть расчёт':'Условия расчёта'}}</button>
                    <a v-for="link in settingsFor(row.text)" :key="link.href" :href="link.href" target="_blank" rel="noopener">{{link.label}} ↗</a>
                  </template>
                </div>
                <div v-if="!row.a && expandedChecks[row.text]" class="review-more">
                  <p>{{row.detail}}</p>
                  <template v-if="row.error">
                    <button v-if="lastGood" type="button" class="link-btn" @click="restoreGood();workstation.close()">Вернуть как было</button>
                    <button v-else-if="draftRestored && !multiSave" type="button" class="link-btn" @click="dropDraft();workstation.close()">Вернуть сохранённый</button>
                    <button v-else-if="!isFacadeSystem" type="button" class="link-btn" @click="applyTemplate(TEMPLATES[0]);workstation.close()">Начать с простого окна</button>
                  </template>
                </div>
                <div v-if="row.a && expandedChecks[row.text]" class="review-more">
                  <b>{{facInfo(row.a,row.a.check.j)}}</b>
                  <template v-for="r in row.cases" :key="r.text">
                    <div v-for="msg in r.messages" :key="msg" class="fc-case">
                      <span>{{msg}}</span>
                      <button v-if="issueSel(msg)!=null" type="button" class="link-btn" @click="workstation.close();goIssue(msg)">Показать на чертеже</button>
                    </div>
                  </template>
                </div>
              </article>

          <div v-if="!orderLocked && !dealer && (canCatalog || canCost || canTrial) && checkRows.some(r=>result?.limit_settings?.[r.text]||needsReview(r.text)||/цен[аыу]|прайс/i.test(r.text))" class="review-note">
            <button type="button" class="link-btn" :disabled="refreshing || busy" @click="refreshAll(false)">{{refreshing?'Обновляю…':'Обновить расчёт из справочника'}}</button>
          </div>
          <p v-if="refreshMsg" role="status">{{refreshMsg}}</p>
              <details v-if="tech" class="alu-tech" :open="!!nodeSku || !dialogRows.length" :key="tech.code+':'+nodeSku">
                <summary>Узлы и расчёт · {{tech.code}}<span v-if="tech.checks.some(k=>Math.abs(k.actual-k.n)>0.001)" class="tech-stop"> · разница в количестве</span></summary>
                <alu-nodes :result="result" :key="tech.code+':'+nodeSku" :sku="nodeSku" :sys="curSys.id" :photos="materialPhotos" :cost="canCost" :access="canCatalog&&!dealer"/>
            <details :open="tech.checks.some(k=>Math.abs(k.actual-k.n)>0.001)" v-if="tech.checks.length">
              <summary>{{tech.checks.every(k=>Math.abs(k.actual-k.n)<=0.001)?'Количество совпадает по всем проверенным позициям':'Есть расхождения по количеству'}}</summary>
              <div class="tech-row" v-for="k in tech.checks" :key="k.sku"><span>{{k.sku}}<small>{{k.ref}}</small></span>
                <b :class="{'tech-stop':Math.abs(k.actual-k.n)>0.001}">Учтено {{k.actual}} шт. · нужно {{k.n}}</b></div>
            </details>
            <details><summary>Заполнения, прогиб, раскрой и цены</summary>
                <div class="tech-facts">
                  <span>Заполнения<b>{{tech.fills}} шт. · до {{facNum(tech.maxKg)}} кг</b></span>
                  <span>Ветер · прогиб<b>{{tech.tested? (tech.tested-tech.failed)+' из '+tech.tested+' в допуске':'Нет расчёта'}}</b></span>
                  <span>Раскрой<b>{{tech.stock}} хлыстов</b></span>
                  <span>Цены<b>{{tech.est?tech.est+' уточнить':'Цены указаны'}}</b></span>
                </div>
                <details v-if="tech.wind">
                  <summary>Ветер · {{tech.wind.base}} Па и пробный расчёт при {{tech.wind.trial}} Па</summary>
                  <div class="tech-row"><span>Основной · {{tech.wind.base}} Па<small>Макс. прогиб {{tech.wind.peak}} мм</small></span><b>Превышений · {{tech.failed}} из {{tech.tested}}</b></div>
                  <div class="tech-row"><span>Для сравнения · −20%<small>Макс. прогиб {{tech.wind.trialPeak}} мм</small></span><b>Превышений · {{tech.wind.failed}} из {{tech.tested}}</b></div>
                  <small>Пробный ветер не меняет проект, подбор профиля и проверку для цеха. Для объекта уточните высоту, ветровой район и условия местности.</small>
                </details>
                <details v-if="['DORO-AWD65-Z','DORO-AWD65-T'].includes(tech.code)" :key="tech.code" @toggle="showCorners($event,tech.code)">
                  <summary>Закладные рамы и створки · показать сечения</summary>
                  <img style="display:block;width:100%;max-width:760px;height:auto" alt="Угловые закладные двери Dora AWD 65, лист 2-6 и сечение двери">
                </details>
                <div v-if="tech.advice?.length" class="tech-reserve">
                  <details v-if="tech.reserve?.length">
                    <summary>Резерв на изделие · +{{facNum(tech.reserveCost)}} ₸</summary>
                    <div v-for="row in tech.reserve" :key="row.sku" class="tech-row">
                      <span>{{row.sku}} · {{row.n}} {{row.unit}}<small>{{row.source}}</small></span><b>{{facNum(row.amount)}} ₸</b>
                    </div>
                    <small>Условно 1 000 ₸ за деталь или комплект без цены. Резерв не входит в заказ, закупку и раскрой. Уточните количество и размеры по образцу.</small>
                  </details>
                  <small>Можно сохранить и продолжить расчёт. До изготовления сверьте узел.</small>
                </div>
                <details>
                  <summary>Пример другой системы · {{referenceFor(tech.code).name}}</summary>
                  <p>{{referenceFor(tech.code).detail}}</p>
                  <a :href="referenceFor(tech.code).url" target="_blank" rel="noopener noreferrer">Открыть пример ALUTECH ↗</a>
                  <small>Пример другой системы. Артикулы, размеры, нагрузки и сверление из него не переносятся.</small>
                </details>
                <p v-for="m in tech.notes" :key="m">{{m}}</p>
            </details>
                <small>На одно изделие. Перед выпуском технолог проверяет проект, опоры, крепления и допустимые нагрузки.</small>
                <div class="tech-actions">
                  <button class="btn btn--sm btn--primary" type="button" v-if="!orderLocked" :disabled="toolOff||trying" @click="compareTech">{{trying?'Пересчёт…':'Сравнить варианты'}}</button>
                  <button type="button" class="btn btn--sm" @click="workstation.close();specScope='one';tab='joints'">Стыки</button>
                  <button type="button" class="btn btn--sm" @click="workstation.close();specScope='one';tab='cuts'">Раскрой</button>
                  <button v-if="c.root.split&&!orderLocked" class="btn btn--sm" type="button" :disabled="toolOff||trying" @click="workstation.close();applyGlassTool('both')">Уравнять пакеты</button>
                </div>
                <div class="alu-compare" v-if="techCards.length">
                  <div v-for="card in techCards" :key="card.title">
                    <b>{{card.title}}</b>
                    <template v-if="card.item">
                      <strong>{{money(card.item.metrics.price)}}</strong>
                      <small>{{card.item.title||card.reason}} · {{card.item.metrics.qty}} шт.</small>
                      <small>За изделие · {{facNum(card.item.metrics.weight)}} кг · {{facNum(card.item.metrics.profile)}} м реза · {{card.item.metrics.stock}} хл.</small>
                      <small>{{card.item.metrics.tested?'Прогиб до '+Math.round(card.item.metrics.util*100)+'% допуска':'Нет оценки ветра'}}</small>
                      <small v-if="card.item.metrics.stops" class="tech-stop">Проверить до цеха</small>
                      <small v-if="card.item.detail">{{card.item.detail}}</small>
                      <small v-if="card.item.caution">{{card.item.caution}}</small>
                      <button type="button" v-if="card.item.out" class="btn btn--sm" :disabled="trying||toolOff||orderLocked" @click="useTech(card.item)">Применить</button>
                    </template>
                    <small v-else>{{card.reason}}</small>
                  </div>
                </div>
                <small v-if="techMsg" role="status">{{techMsg}}</small>
                <div class="tech-row" v-for="item in proposals" :key="item.title">
                  <span><b>{{item.title}}</b><small>{{item.detail}}</small>
                    <small>{{item.stock}} хлыстов · {{item.fills}} заполнений · {{item.failed}} превышений · {{item.change>0?'+':''}}{{facNum(item.change)}} ₸</small>
                    <small v-if="item.caution">{{item.caution}}</small>
                  </span><button type="button" class="btn btn--sm" :disabled="trying||toolOff||item.disabled" @click="useTech(item)">Применить</button>
                </div>
              </details>
              <manuals ref="manualRef" :key="curSys?.code" v-if="isAluSystem" :code="curSys?.code" :extras="c.extras" :bars="geo?.facade_bars" :thickness="glassDepths"/>
            </template>
            <div v-else-if="panel==='axes' && axisModel" class="axis-editor">
              <label>Ось на виде изнутри
                <select v-model="axisForm.key" @change="chooseAxis(axisForm.key)">
                  <option v-for="a in axisModel.list" :key="a.key" :value="a.key">{{a.dir==='v'?'Стойка · слева':'Ригель · сверху'}} {{a.pos}} мм</option>
                </select>
              </label>
              <label>Новая отметка, мм
                <input type="number" step="1" min="1" inputmode="numeric" v-model.number="axisForm.pos" @focus="$event.target.select()">
              </label>
              <svg v-if="movingLine" :viewBox="'0 0 '+axisModel.width+' '+axisModel.height" @click="pickAxisAt" :style="{cursor:axisForm.pos===movingLine.pos?'crosshair':'default'}" aria-label="Предпросмотр перемещения оси">
                <rect v-for="cell in axisPlan.cells || axisModel.cells" :key="cell.path" :x="cell.x" :y="cell.y" :width="cell.w" :height="cell.h" :fill="cell.opening?'#fff':'#d4eef7'" stroke="#3c6882" vector-effect="non-scaling-stroke"/>
                <g v-for="(segment,i) in movingLine.parts" :key="i">
                  <path :d="axisPath(segment,movingLine.pos)" stroke="#324e62" stroke-dasharray="4 3" stroke-width="2" vector-effect="non-scaling-stroke"/>
                  <path :d="axisPath(segment,axisPlan.root?axisForm.pos:movingLine.pos)" stroke="#e66016" stroke-width="3" vector-effect="non-scaling-stroke"/>
                </g>
              </svg>
              <small v-if="axisForm.pos===movingLine?.pos">Нажмите на линию схемы или выберите ось в списке. Белым отмечены проёмы.</small>
              <small v-else>Пунктир — прежняя ось. Сдвинутся все участки на этой оси. <button type="button" class="link-btn" @click="chooseAxis(axisForm.key)">Сбросить сдвиг</button></small>
              <div style="grid-column:1/-1;display:grid;gap:8px;white-space:normal" v-if="movingLine">
                <small>Перо и палец только выбирают профиль. Для точного сдвига введите отметку и нажмите «Применить сдвиг».</small>
                <label><input style="width:auto" type="checkbox" v-model="dragAllowed"> Перемещать стойки и ригели мышью</label>
                <button v-if="error && lineMode && Object.keys(design.cross||{}).some(k=>Number(k.split('@')[movingLine.dir==='v'?0:1])===movingLine.pos)" type="button" class="btn" @click="resetFailedLine">Сбросить узлы этой оси и пересчитать</button>
                <template v-if="lineMode && movingLine.pos===axisForm.pos && !busy && !error && !stale">
                  <b>{{movingLine.dir==='v'?'Стойка X':'Ригель Y'}} {{movingLine.pos}} мм · отрезков {{lineBars.length}}</b>
                  <small>{{lineBars.map(b=>b.sku+' · '+b.len+' мм').join(' + ')}}</small>
                  <small v-if="lineChanges.length">Изменится узлов {{lineChanges.length}}. {{movingLine.dir==='h'?'Стойки прервутся на ригеле. Требуется проверка опирания и отдельный подбор крепления стоек.':'Ригели прервутся на стойке.'}} Стыки по высоте и разрывы у проёмов сохранятся.</small>
                  <small v-else>{{lineBars.length===1?'На этой оси уже один отрезок.':'Нет сквозных пересечений для объединения. Проверьте стыки по высоте и проёмы.'}}</small>
                  <button v-if="lineChanges.length" type="button" class="btn" :disabled="orderLocked" @click="mergeLine(false)">Сделать {{movingLine.dir==='v'?'стойку сквозной':'ригель сквозным'}} по всей оси</button>
                  <button v-if="lineNodes.some(n=>design.cross?.[n.id])" type="button" class="btn btn--ghost" :disabled="orderLocked" @click="mergeLine(true)">Вернуть стандартные узлы этой оси</button>
                </template>
                <manuals v-if="curSys?.code==='GF50-STD'" :code="curSys.code" :extras="c.extras" :bars="geo?.facade_bars" :thickness="glassDepths"/>
              </div>
              <div role="status" v-if="axisPlan.root">
                <b>Затронуто полей {{axisPlan.affected}}, из них проёмов {{axisPlan.openings}}</b>
                <p>{{movingLine.dir==='v'?'Ширина':'Высота'}} по осям, мм · {{axisPlan.changes.join(' · ')}}</p>
                <small v-if="axisPlan.openings">Проверьте размеры отдельно рассчитанных окон и дверей.</small>
              </div>
              <div v-else role="alert">{{axisPlan.reason}}</div>
              <button type="button" class="btn" :disabled="!axisPlan.root || axisForm.pos===movingLine?.pos || orderLocked" @click="applyAxis">Применить сдвиг</button>
              <button type="button" class="btn btn--ghost" @click="showPanel('size')">К сетке</button>
            </div>
            <template v-else>
          <div v-if="!stripOn" class="seg seg--xs">
                <button v-for="k in ITEM_KINDS" :key="k.v" type="button" :class="{ 'is-active': (c.item || '') === k.v }" @click="setItem(k.v)">{{ !k.v && isDoorSystem ? 'Дверь' : !k.v && isFacadeSystem ? 'Фасад' : k.t }}</button>
          </div>
          <div v-if="!c.item" class="seg seg--xs size-source" title="Размер проёма: изделие = проём − монтажные зазоры − доборы">
                <button type="button" :class="{ 'is-active': c.size_mode !== 'opening' }" @click="setMode('product')">Изделие</button>
                <button type="button" :class="{ 'is-active': c.size_mode === 'opening' }" @click="setMode('opening')">Проём</button>
              </div>
          <div v-if="doroInfo" class="quick-doro">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">
              <strong style="color:#1266aa">Dora · {{ doroInfo.k === 'AWD' ? 'AWD 65' : doroInfo.k==='GOLD'?'45':'CS45' }}</strong>
              <span v-if="doroInfo.valid">Основное заполнение {{ doroInfo.t }} мм · {{ doroInfo.pair[0] }}</span>
              <strong v-else style="color:#b54708">Нет пары для {{ doroInfo.t || '—' }} мм. Выберите {{ doroInfo.mm.join(' / ') }} мм</strong>
              <button v-if="!licensedOnly && doroInfo.valid && !dealer && !attachTo" type="button" class="btn btn--sm" style="margin-left:auto;min-height:32px" @click="workstation.close(); openDoro()">Проверить узлы</button>
            </div>
            <span v-if="doroInfo.valid">По листу 4-1 снаружи / внутри · {{ doroInfo.pair[1] }}</span>
            <div v-if="doroInfo.i >= 3 && doroInfo.k === 'AWD'">{{ doroInfo.i === 3 ? 'Z · внутрь' : 'T · наружу' }} · длины угловых закладных требуют сверки</div>
          </div>
        <div class="qc-dock qc-top-dims" role="group" aria-label="Размеры изделия">
          <div class="qc-dims" :class="{ 'qc-pair': stripOn }">
            <span class="qc-cap">Ширина, мм</span><span class="qc-cap">Высота, мм</span><span v-if="!stripOn" class="qc-cap">Кол-во, шт</span>
          <template v-if="c.item">
            <input inputmode="numeric" @focus="$event.target.select()" @keydown.enter.prevent="$event.target.blur()" type="number" min="150" max="6000" step="1" :value="c.width" @change="c.width = Math.max(150, Math.min(6000, Math.round(+$event.target.value) || c.width))"
                   :title="c.item === 'mosq' ? 'Ширина сетки (рамки), мм' : 'Ширина стеклопакета, мм'">
            <span class="x">×</span>
            <input inputmode="numeric" @focus="$event.target.select()" @keydown.enter.prevent="$event.target.blur()" type="number" min="150" max="6000" step="1" :value="c.height" @change="c.height = Math.max(150, Math.min(6000, Math.round(+$event.target.value) || c.height))"
                   :title="c.item === 'mosq' ? 'Высота сетки (рамки), мм' : 'Высота стеклопакета, мм'">
            
          </template>
          <template v-else>
          <template v-if="c.size_mode !== 'opening'">
            <input inputmode="numeric" @focus="$event.target.select()" @keydown.enter.prevent="$event.target.blur()" type="number" min="300" :max="mqDesign ? 20000 : 6000" step="1" :value="sizeText.width ?? c.width" @input="sizeText.width=$event.target.value" @blur="commitSize('width')" title="Ширина изделия, мм">
            <span class="x">×</span>
            <input inputmode="numeric" @focus="$event.target.select()" @keydown.enter.prevent="$event.target.blur()" type="number" min="300" :max="mqDesign ? 20000 : 6000" step="1" :value="sizeText.height ?? c.height" @input="sizeText.height=$event.target.value" @blur="commitSize('height')" title="Высота изделия, мм">
          </template>
          <template v-else>
            <input inputmode="numeric" @focus="$event.target.select()" @keydown.enter.prevent="$event.target.blur()" type="number" min="400" :max="mqDesign ? 21000 : 7000" step="1" v-model.lazy.number="c.opening.w" title="Ширина проёма, мм">
            <span class="x">×</span>
            <input inputmode="numeric" @focus="$event.target.select()" @keydown.enter.prevent="$event.target.blur()" type="number" min="400" :max="mqDesign ? 21000 : 7000" step="1" v-model.lazy.number="c.opening.h" title="Высота проёма, мм">
          </template>
          </template>
            <div v-if="!stripOn" class="pc-qty" title="Количество одинаковых изделий. Сумма в расчёте — за все штуки">
              <div class="qty-step">
                <button type="button" class="qty-step__b" :disabled="qtyNow <= 1" @click="setQty(qtyNow - 1)" aria-label="На одно меньше">−</button>
                <input type="number" inputmode="numeric" min="1" max="1000" step="1" aria-label="Количество, шт"
                       :value="qtyNow" @input="setQty($event.target.value)" @change="$event.target.value = qtyNow" @focus="$event.target.select()" @keydown.enter="$event.target.blur()">
                <button type="button" class="qty-step__b" :disabled="qtyNow >= 1000" @click="setQty(qtyNow + 1)" aria-label="На одно больше">+</button>
              </div>
            </div>

          </div>
          <small class="qc-size-error" role="alert" v-if="sizeNote">{{sizeNote}}</small>
          <div v-if="doorPair" class="door-widths">
            <label v-for="leaf in doorPair" :key="leaf.path" :title="leaf.side + ' створка по наружному габариту, мм'">
              <span class="qc-cap">{{ leaf.passive ? 'Пассивная' : 'Активная' }}, мм</span>
              <input type="number" inputmode="numeric" step="1" :disabled="orderLocked || stale" :value="leaf.width"
                     @focus="$event.target.select()" @keydown.enter.prevent="$event.target.blur()" @change="setLeafWidth(leaf, $event.target)">
            </label>
          </div>


        </div>
        <div v-if="isAluSystem && !c.item && (result || isFacadeSystem)" class="alu-guide">
          <label v-if="!c.root.join && ['AH-MQMK50-120','AH-XJ75K-D'].includes(curSys?.code)" class="check" title="Предварительный вариант AL HAUSE. Перед изготовлением проверьте узлы.">
            <input type="checkbox" :disabled="orderLocked" :checked="c.extras.ah_variant === curSys.code"
                   @change="c.extras.ah_variant = $event.target.checked ? curSys.code : undefined">
            По заказу № 92 · {{ isFacadeSystem ? 'ригель 80' : 'створка 04 · штульп 4,8 м' }}
          </label>
          <small class="ag-check" v-for="bay in (geo?.cells || []).filter(x => x.reverse?.width)" :key="'rev'+bay.path"
            title="Размеры от осей импостов. K05 отступает на 22 мм, K24 ещё на 21 мм. Низ створки на 15 мм выше низа блока. Проверьте перед резкой.">
            {{bay.reverse.sku}} · {{bay.reverse.width}} × {{bay.reverse.height}} → K24 · {{bay.sash.w}} × {{bay.sash.h}} мм · предварительно
          </small>
          <div v-if="isFacadeSystem" class="fac-step-strip">
            <button type="button" @click="navigateFacade('grid')">Сетка</button>
            <button type="button" @click="showPanel('facadeNodes')">Узлы и 3D</button>
            <button type="button" @click="navigateFacade('review')">Проверка</button>
          </div>
          <button v-for="part in (isFacadeSystem ? [] : aluSections)" :key="part.id" type="button" @click="inspectPart(part.id); workstation.close()" @dblclick.stop="inspectPart(part.id,true)" :class="{active:sectionPart?.id===part.id}">
            {{ part.label }} <b>{{ part.dims ? part.dims+' мм' : part.sku }}</b>
          </button>
          <span v-if="glassDepths">СП <b>{{ glassDepths }} мм</b></span>
          <small v-if="c.extras.ah_variant === curSys?.code && c.extras.ah_variant && !c.root.join" class="ag-check">Предварительно · проверить узлы</small>
          <button v-if="geo?.meeting_cut && ['AH-XJ75K-D','AH-ZJYF45-D'].includes(curSys?.code)" type="button" class="ag-action" @click="meetingOpen=!meetingOpen">Штульп · {{ geo.meeting_cut.length }} мм · {{geo.meeting_cut.yield}} шт/хлыст</button>
          <div class="ag-grid" v-if="meetingOpen && geo?.meeting_cut && !orderLocked">
            <label>Хлыст <select :value="meeting.stock || ''" @change="saveMeeting('stock',$event.target.value)">
              <option value="">По системе</option><option value="4800">4,8 м</option><option value="6000">6 м</option>
            </select></label>
            <label v-for="k in ['top','bottom']" :key="k">Вычет {{k==='top'?'сверху':'снизу'}}, мм
              <input type="number" min="0" max="200" step="0.1" inputmode="decimal" :value="meeting[k]||0" @focus="$event.target.select()" @change="saveMeeting(k,$event.target.value)">
            </label>
            <small>Дополнительно к норме системы, только по карте узла. На две детали с пропилом и торцовкой нужно {{geo.meeting_cut.pair}} мм из {{geo.meeting_cut.stock}} мм.</small>
          </div>
          <span v-if="geo?.facade_splices?.length" class="ag-check">Стыков стоек {{geo.facade_splices.length}} · проверить крепления</span>
          <manuals v-if="isAluSystem && !isFacadeSystem" :key="'docs'+curSys?.code" :code="curSys?.code" :extras="c.extras" :bars="geo?.facade_bars" :thickness="glassDepths"/>
            <dora-catalog class="review-dora" v-if="curSys?.brand==='Dora'" :key="curSys.code" :code="curSys.code" :extras="c.extras" :locked="orderLocked" :cost="canCost" @choose="(key,sku)=>c.extras[key]=sku"></dora-catalog>
          <div v-if="isFacadeSystem && !orderLocked" class="ag-grid">
            <small v-if="lineMode && c.height>6000" class="ag-check">Укажите стыки по проекту. Проверьте опоры и статику.</small>
            <label v-if="mqDesign && c.height>6000" class="mq-line">Стыки от низа, мм <input data-splice type="text" placeholder="По проекту, через пробел" :value="design.levels||''" @input="saveDesign('levels',$event.target.value)"></label>
            <button type="button" v-if="c.root.split && !c.root.join" @click="editAxis">Сдвинуть ось без замены полей</button>
            <small v-if="spliceInfo">{{spliceInfo}}</small>
            <div class="fg-builder">
              <strong>Стойки и ригели</strong>
              <select v-model="grid.whole" aria-label="Область построения" @change="grid.note=''">
                <option :value="true" :disabled="!!c.root.join">Весь фасад</option>
                <option :value="false">Выбранные поля · {{targets.length}}</option>
              </select>
              <label>Пролёты <b v-if="grid.widths.trim()">{{preview.x?.length || '—'}}</b><input v-else v-model.number="grid.cols" type="number" min="1" max="64"></label>
              <label>Ряды <b v-if="grid.heights.trim()">{{preview.y?.length || '—'}}</b><input v-else v-model.number="grid.rows" type="number" min="1" max="64"></label>
              <label class="fg-all">Ширина слева направо, мм
                <input type="text" v-model="grid.widths" maxlength="500" placeholder="Поровну или 4×1000 800"></label>
              <label class="fg-all">Высота сверху вниз, мм
                <input type="text" v-model="grid.heights" maxlength="500" placeholder="Поровну или 2650 650 1300 2500"></label>
              <small class="fg-all">От края до оси и между осями. Для равного шага оставьте строки пустыми.</small>
              <select class="fg-all" v-model="grid.first" aria-label="Порядок деления">
                <option value="v">Сначала стойки, затем ригели</option><option value="h">Сначала ригели, затем стойки</option>
              </select>
              <template v-if="preview.x">
                <svg class="fg-all" :viewBox="'0 0 '+preview.w+' '+preview.h" aria-label="Предпросмотр первого поля" preserveAspectRatio="xMidYMid meet">
                  <rect width="100%" height="100%" fill="#c5eef7" stroke="#184961" stroke-width="4" vector-effect="non-scaling-stroke"/>
                  <path v-for="x in preview.v" :key="'x'+x" :d="'M'+x+' 0v'+preview.h" stroke="#205774" vector-effect="non-scaling-stroke" :stroke-width="grid.first==='v'?2:1"/>
                  <path v-for="y in preview.u" :key="'y'+y" :d="'M0 '+y+'h'+preview.w" stroke="#205774" vector-effect="non-scaling-stroke" :stroke-width="grid.first==='h'?2:1"/>
                </svg>
                <b class="fg-all">{{preview.w}} × {{preview.h}} мм · {{preview.x.length}} × {{preview.y.length}} · полей после деления {{preview.count}}</b>
              </template>
              <span class="fg-all ag-check" v-else>{{preview.reason}}</span>
              <button class="fg-all fg-build" type="button" :disabled="!preview.x" @click="buildGrid('grid')">{{grid.whole?'Построить фасад':'Разделить поля'}}</button>
              <label class="fg-all">Отступ от края, мм <input type="number" min="230" v-model.number="grid.edge"></label>
              <button v-for="b in ['left','right','top','bottom']" :key="b" type="button" @click="buildGrid(b)">{{ {left:'+ Стойка слева',right:'+ Стойка справа',top:'+ Ригель сверху',bottom:'+ Ригель снизу'}[b] }}</button>
              <span class="fg-all ag-check" role="alert" v-if="grid.note">{{grid.note}}</span>
            </div>
            <strong v-if="mqDesign">Стыки и узлы</strong>
            <button v-if="mqDesign" type="button" @click="nodeEdit=!nodeEdit;workstation.close()">{{nodeEdit?'Скрыть узлы':'Выбрать узел на чертеже'}}</button>
            
            <template v-if="mqDesign">
              <label v-if="c.height<=6000" class="mq-line">Стыки от низа, мм <input data-splice type="text" placeholder="По проекту, через пробел" :value="design.levels||''" @input="saveDesign('levels',$event.target.value)"></label>
              <label>Профиль <select v-model="axisPick" aria-label="Ось профиля">
                <option value="v">Все стойки</option><option value="h">Все ригели</option>
                <option v-for="bar in axes" :key="bar.axis_key" :value="bar.axis_key">{{bar.dir==='v'?'Стойка X':'Ригель Y'}} {{bar.axis}} мм · {{bar.sku}} {{bar.dims?.replace("x"," × ")}} мм</option>
              </select></label>
              <label>Глубина <select :value="design.depth?.[axisPick]||0" @change="setDepth($event.target.value.includes('-')?$event.target.value:+$event.target.value)">
                <option value="0">По системе / группе</option><option v-for="d in [80,100,120]" :key="d" :value="d">50 × {{d}} мм · 2 мм</option><option v-if="String(design.depth?.[axisPick]).endsWith('-1.7')" :value="design.depth[axisPick]">50 × {{parseInt(design.depth[axisPick])}} мм · 1,7 мм</option>
              </select></label>
              <template v-if="geo?.facade_nodes?.length">
                <label>Узел <select aria-label="Пересечение" v-model="nodePick">
                  <option v-for="n in geo.facade_nodes" :key="n.id" :value="n.id">X {{n.x}} · Y {{n.y}} мм</option>
                </select></label>
                <label>Сквозной профиль <select :value="design.cross?.[nodePick]||geo.facade_nodes.find(n=>n.id===nodePick)?.through||'v'" @change="saveDesign('cross',{...design.cross,[nodePick]:$event.target.value})">
                  <option value="v">Стойка</option><option value="h">Ригель</option>
                </select></label>
              </template>
              <button type="button" @click="resetAxes">Сброс осей и узлов</button>
              <small>Выберите профиль или узел по координатам. X от левого края, Y от верха, вид изнутри. Глубина задаётся на всю ось. Индивидуальная настройка важнее общей. После изменения сетки проверьте привязки.</small>
              <small v-if="orphan" class="ag-check">Есть настройки прежних координат. Проверьте оси или сбросьте привязки.</small>
            </template>
            <label v-if="lineMode && !mqDesign" class="mq-line">Стыки стоек от низа, мм <input data-splice type="text" placeholder="По проекту, через пробел" :value="design.levels||''" @change="saveDesign('levels',$event.target.value)"></label>
            <small>Порядок задаёт сквозные оси сетки. Отступ — до оси профиля. Узлы и опоры проверяются отдельно.</small>
          </div>
        </div>

              <button type="button" v-if="error" class="btn btn--sm" @click="panel='issues'">Ошибка расчёта · как исправить</button>
            </template>
          </div>
        </dialog>
        <div v-if="fullView" class="focus-bar">
          <proplex-viewer v-if="matBadge?.k==='pvc' && /про(плекс|plex)|proplex/i.test((curSys?.brand||'')+' '+matBadge.sys)" :system="curSys?.name" :cuts="result?.cuts" :bom="result?.bom"/>
          <nav v-if="!c.item" class="qc-views" aria-label="Вид изделия">
          <div class="seg seg--xs" title="Сторона просмотра">
            <button type="button" :class="{ 'is-active': view === 'in' }" @click="photo ? (view = 'in') : turn('in')">Изнутри</button>
            <button type="button" :class="{ 'is-active': view === 'out' }" @click="photo ? (view = 'out') : turn('out')">Снаружи</button>
          </div>
          <div class="seg seg--xs">
            <button type="button" :class="{ 'is-active': free3d }" title="Осмотреть под любым углом" @click="chooseView(false); free3d ? exit3d() : enter3d()">3D</button>
            <button type="button" :class="{ 'is-active': photo }" title="Живой вид: фотореалистичное 3D — материалы, свет, тени, окно в стене" @click="chooseView(!photo)">Живой</button>
          </div>
          </nav>
          <button type="button" class="tool" @click="showPanel('size')">Размеры</button>
          <button type="button" v-if="!orderLocked && !c.item" class="tool" @click="allFills">Все заполнения</button>
          <button type="button" v-if="!c.item" class="tool" @click="$refs.focusSetup.showModal()">Фурнитура и стекло</button>
          <button type="button" class="tool" @click="fullView=false">Свернуть</button>
          <dialog ref="focusSetup" class="part-view focus-setup" @keydown.stop @click.self="$refs.focusSetup.close()">
            <div class="qc-title"><b>Параметры изделия</b><button type="button" @click="$refs.focusSetup.close()">Готово</button></div>
            <fieldset :disabled="orderLocked">
          <label class="bar-f bar-f--hw" v-if="aluKits && (hasWindowSash || hasDoorSash) && !c.item" title="Фурнитура алюминия идёт комплектом на створку: по виду открывания и массе створки. Здесь — цвет фурнитуры. Комплекты и цены — «Материалы и цены → Комплекты фурнитуры (алюминий)»"><span>Фурнитура</span>
            <select :value="noHwAll ? 'none' : (c.hw_color || 'silver')" @change="setAluHw($event.target.value)">
              <option value="silver">Серебро · комплект</option><option value="black">Чёрный · комплект</option>
              <option v-if="hasWindowSash" value="none">— без фурнитуры —</option>
            </select></label>
          <label class="bar-f bar-f--hw" v-if="!aluKits && hasWindowSash && !c.item" title="Оконная фурнитура. «Без фурнитуры» — створки считаются без фурнитуры (своя фурнитура клиента или ставится отдельно)"><span>Фурнитура</span>
            <select :value="noHwAll ? 0 : c.hardware_id" @change="setHwAll(+$event.target.value)">
              <option v-for="h in hwFor('window')" :key="h.id" :value="h.id" :disabled="hwBlocked(h)">{{ h.name }}{{(h.sku||h.article)?' · '+(h.sku||h.article):''}}{{ h.required_axis ? ' · '+h.required_axis+' мм' : '' }}</option>
              <option :value="0">— без фурнитуры —</option>
            </select><i v-if="!noHwAll && hwFlag(c.hardware_id)" :style="hwFlag(c.hardware_id).style" :title="'Фурнитура: ' + hwFlag(c.hardware_id).title"></i></label>
          <button type="button" v-if="!aluKits && hasWindowSash && !c.item" class="btn" @click="openHardware()">Настройки фурнитуры</button>
          <label class="bar-f bar-f--hw" v-if="!aluKits && hasDoorSash && !c.item" title="Дверная фурнитура"><span>Дверная фурнитура</span>
            <select :value="doorHwShown" @change="c.door_hardware_id = +$event.target.value">
              <option v-for="h in hwFor('door')" :key="h.id" :value="h.id">{{ h.name }}</option>
            </select><i v-if="hwFlag(c.door_hardware_id)" :style="hwFlag(c.door_hardware_id).style" :title="'Фурнитура: ' + hwFlag(c.door_hardware_id).title"></i></label>
          <div v-if="c.item !== 'mosq'" class="qc-glazing" :title="c.item ? 'Стеклопакет или панель' : 'Стеклопакет изделия (отдельной ячейке можно задать свой)'"><span class="qc-cap" hidden>{{ c.item ? 'Заполнение' : 'Стеклопакет' }}</span>
            <fill-select :value="c.glass_id" :glass="c.item ? glassList : glassList.filter((x) => x.kind !== 'panel')" :inherit="false" :range="c.item ? null : glassRange(null)" @pick="(v) => v && (c.glass_id = v)"/></div>
            </fieldset>
          </dialog>
        </div>

        <div v-if="batch" class="batch-panel" @keydown.esc="batch=null">
          <b>Заполнения {{batch.length}} / {{fillTargets.length}}</b>
          <button class="link-btn" @click="allFills">Все</button>
          <fill-select v-if="batch.length" :glass="batchGlass" :value="null" :mixed="true" :inherit="false" @pick="batchPick"/>
          <select :disabled="!selectedGlass.length" aria-label="Обработка стёкол" @change="batchOpt($event.target.value);$event.target.value=''">
            <option value="">Обработка · {{selectedGlass.length}} ст.</option>
            <option value="none">Снять закалку</option>
            <option v-for="o in catalog.glass_options" :key="o.id" :value="o.id">{{selectedGlass.length && selectedGlass.every(x=>x.opts.some(i=>+i===+o.id))?'Снять · ':''}}{{o.name}}</option>
          </select>
          <small>Ctrl / ⌘ или касание · убрать или вернуть</small>
          <button type="button" class="btn btn--sm" @click="batch=null">Готово</button>
        </div>
        <div class="stage__body" :class="{ 'has-strip': stripOn }">
        <!-- Быстрый расчёт: изделия расчёта карточками слева от чертежа; щелчок — открыть, «+» — окно, сетка или стеклопакет -->
        <nav v-if="stripOn" @keydown.esc.stop="itemsOpen=false; $refs.itemListTrigger?.focus()" id="qf-items-list" class="prod-strip no-print" :class="{'qf-unfold':itemsOpen}" aria-label="Изделия расчёта">
            <div class="prod-strip__list" ref="stripList">
            <div v-for="(p, i) in strip" :key="p.uid" class="prod-card" :class="{ 'is-on': p.on, 'is-wait': p.wait, 'is-err': !!p.err }" role="button" tabindex="0"
                 :aria-current="p.on ? 'true' : null" :title="p.title" @click="switchProd(i)" @keydown.enter.self.prevent="switchProd(i)" @keydown.space.self.prevent="switchProd(i)">
              <span class="prod-card__pic">
                <window-drawing v-if="p.geo" :geometry="p.geo" compact :bare="!!p.geo.item" :show-locks="false"/>
                <tpl-icon v-else-if="p.tpl" :tpl="p.tpl" :catalog="catalog"/>
              </span>
              <em v-if="prodMat(i)" class="mat-tag prod-card__mat" :class="prodMat(i) === 'ALU' ? 'mat-tag--alu' : 'mat-tag--pvc'" :title="prodMat(i) === 'ALU' ? 'Алюминий' : 'ПВХ-профиль'">{{ prodMat(i) }}</em>
              <input v-if="nmEdit === i" class="prod-card__in" v-model="nmVal" maxlength="160" :placeholder="p.name" aria-label="Название изделия"
                     @click.stop @dblclick.stop @keydown.enter.prevent="endNm(true)" @keydown.esc.prevent="endNm(false)" @blur="endNm(true)">
              <span v-else class="prod-card__nm" :class="{ 'is-auto': !p.named }" title="Щелчок по названию открытого изделия (или двойной — любого) — переименовать"
                    @click="p.on && ($event.stopPropagation(), startNm(i))" @dblclick.stop="startNm(i)">{{ p.name }}</span>
                <span class="prod-step" @click.stop @dblclick.stop @keydown.stop>
                <button type="button" :disabled="p.readonly || p.qty <= 1" @click="changeCardQty(i,p.qty-1)" :aria-label="'Уменьшить количество · ' + p.name">−</button>
                <input type="number" min="1" max="1000" inputmode="numeric" :aria-label="'Количество · ' + p.name" :value="p.qty" :disabled="p.readonly"
                       @focus="$event.target.select()" @keydown.enter.prevent="$event.target.blur()" @change="changeCardQty(i,$event.target.value); $event.target.value = strip[i]?.qty || 1">
                <button type="button" :disabled="p.readonly || p.qty >= 1000" @click="changeCardQty(i,p.qty+1)" :aria-label="'Увеличить количество · ' + p.name">+</button>
              </span>
              <span class="prod-card__acts">

                <button v-if="strip.length > 1" type="button" class="prod-card__btn prod-card__btn--x" title="Убрать из списка (сохранённый расчёт на сервере не удаляется)" aria-label="Убрать из списка" @click.stop="removeProd(i)">✕</button>
              </span>
            </div>
          </div>
          <div class="prod-add">
            <button type="button" class="prod-add__btn" :disabled="adding||saving||orderLocked" @click="blankKind='';blankW=blankH=null;newDialog.showModal()" aria-label="Добавить изделие">+</button>
            
          </div>
          <button type="button" class="sketch-btn" :disabled="adding || saving || orderLocked" @click="pop=''; sketchOpen=true" title="Создать окно или дверь по фото">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3z" stroke-linejoin="round"/><circle cx="12" cy="13" r="4"/></svg>
            По эскизу
          </button>
        </nav>
        <sketch-import v-if="sketchOpen" :current="c" :catalog="catalog" :adding="adding" @close="sketchOpen=false" @create="createSketch"/>
        <div id="qc-canvas" class="stage__canvas" @dblclick.self="$refs.mainDrawing?.resetCamera()" :style="fullView && cutting?{paddingTop:'46px'}:null" @click.self="pickPane(null)" @pointerdown.capture="blurField">
          <button v-if="tech" type="button" class="fg-issues no-print" :class="{'fg-error':tech.stops.length}" @click="openNode('')">{{tech.stops.length?'До цеха · исправить':issueCount?'Проверить · '+issueCount:tech.advice?.length?'Уточнить комплект':'Детали расчёта'}} ›</button>
        <button v-else-if="issueCount" type="button" class="fg-issues no-print" :class="{'fg-error':error || draftError}" @click="showPanel('issues')" aria-live="polite">{{error || draftError?'Ошибка расчёта':result?.warnings?.length?'⚠ Замечания':'Подсказка'}} · {{issueCount}} ›</button>
        <button v-else-if="legacyJoint" type="button" class="fg-issues no-print" @click="openJointModal(legacyJoint.key)">СП-Н · выбрать {{legacyJoint.sku}} ({{legacyJoint.gap}} мм) ›</button>
        <dialog class="fg-modal fast-panel" ref="fastBox" @click.self="fastBox.close()" @keydown.stop>
            <div class="fg-content">
              <header><strong>Быстрые инструменты</strong><button class="btn btn--sm" type="button" @click="fastBox.close()">Закрыть</button></header>
              <article><b>01　Одинаковые стеклопакеты</b>
                <p>{{multi.length>1?'Только выделенные стеклопакеты · '+multi.length:'Всё изделие. Прямые стыки могут сдвинуться.'}}</p>
                <button type="button" class="btn btn--primary" :disabled="toolOff||!c.root.split" @click="fastBox.close();applyGlassTool('both')">Выровнять по двум осям</button>
              </article>
              <article><b>02　Выделить полосу</b>
                <p>{{fast.source?'Выберите все поля с теми же границами по оси.':'Сначала нажмите на стекло нужной ячейки.'}}</p>
                <button type="button" v-for="(label,k) in {row:'Ряд',col:'Колонка'}" :key="k" class="btn" :disabled="!fast[k].length" @click="pickStrip(k)">{{label}} · {{fast[k].length}}</button>
              </article>
              <article><b>03　Сетка внутри выбранных полей</b>
                <p>Выбрано {{targets.length}} · только глухие поля. Заполнение сохранится.</p>
                <div class="fast-line"><label>Колонок <input type="number" min="1" max="12" v-model.number="fastOpt.x"></label>
                <label>Рядов <input type="number" min="1" max="12" v-model.number="fastOpt.y"></label>
                <button type="button" class="btn" :disabled="toolOff||!targets.length" @click="fastApply('grid')">Разделить</button></div>
              </article>
              <article><b>04　Копировать стеклопакет и опции</b>
                <p>{{fast.glass?.formula||'Выберите поле с одним стеклопакетом'}} · без изменения размеров и открывания</p>
                <div class="fast-line"><select v-model="fastOpt.scope" aria-label="Куда копировать"><option value="row">Весь ряд</option><option value="col">Вся колонка</option><option value="all">Все поля с одним СП</option></select>
                <button type="button" class="btn" :disabled="toolOff||!fast.glass||!fast.dest.length" @click="fastApply('copy')">Копировать · {{fast.dest.length}}</button></div>
              </article>
              <article><b>05　Стеклопакеты на одно изделие</b>
                <p>{{fast.count}} шт. · {{fast.rows.length}} типоразмеров · {{fast.area}} м²</p>
                <div v-for="(r,i) in fast.rows" :key="i" class="fast-line fast-size"><b>{{r.w}} × {{r.h}} мм</b><span>{{r.name}}</span><strong>{{r.qty}} шт.</strong></div>
              </article>
              <div v-if="fastOpt.note||toolBusy" class="fast-msg" role="status">{{toolBusy?'Проверяю расчёт…':fastOpt.note}}</div>
            </div>
          </dialog>
          <dialog ref="cutBox" class="fg-modal" style="width:min(420px,95vw)" @keydown.stop @close="cutState=null" @click.self="cutBox.close()">
            <div class="fg-content" v-if="cutState">
              <header><strong>✂ Разделить контур</strong><button type="button" class="btn btn--sm" @click="cutBox.close()">Закрыть</button></header>
              <div style="display:grid;gap:12px;padding:14px">
                <div style="display:flex;gap:6px">
                  <button v-for="d in ['v','h']" :key="d" type="button" class="btn btn--sm" :class="{'btn--primary':cutState.dir===d}" @click="aimCut(d)">{{d==='v'?'◫ Слева и справа':'⊟ Сверху и снизу'}}</button>
                </div>
                <label>Ось от {{cutState.dir==='v'?'левого края':'верха'}} рамы, мм
                  <input style="width:100%" type="number" min="300" step="0.1" v-model.number="cutState.at" @input="toolNote=''">
                </label>
                <div v-if="cutState.axes.length" style="display:flex;gap:4px;flex-wrap:wrap;align-items:center"><small>По импосту</small>
                  <button v-for="v in cutState.axes" :key="v" class="btn btn--sm" type="button" @click="cutState.at=v;toolNote=''">{{v}}</button>
                </div>
                <label v-if="cutOptions.length">Соединитель
                  <select style="width:100%" v-model="cutState.id" @change="toolNote=''"><option v-for="a in cutOptions" :value="a.id" :key="a.id">{{a.sku}} · {{a.name}}</option></select>
                </label>
                <a v-else href="/catalog" target="_blank">Открыть «Материалы и цены» ↗</a>
                <template v-if="cutPlan?.out">
                  <div :style="{display:'flex',flexDirection:cutState.dir==='v'?'row':'column',gap:'4px',height:cutState.dir==='v'?'64px':'112px',background:'#8198a9'}">
                    <b v-for="(n,i) in [cutPlan.left,cutPlan.right]" :key="i" :style="{flex:n,display:'grid',placeItems:'center',background:'#e2f3fc',color:'#174168',border:'2px solid #669abc'}">{{n}} мм</b>
                  </div>
                  <small>Зазор {{cutPlan.gap}} мм · габарит сохраняется. Импост на линии реза заменится стыком.</small>
                  <small v-if="cutPlan.art.sku?.startsWith('EST-JOIN-') || cutPlan.art.conn_kind==='bridge'" style="color:#975408">Предварительный узел. До закупки уточните профиль, зазор и крепление.</small>
                </template>
                <small role="alert" v-if="toolNote||cutPlan?.reason">{{toolNote||cutPlan?.reason}}</small>
                <button type="button" class="btn btn--primary" :disabled="toolOff||!cutPlan?.out" @click="applyGlassTool(null)">{{toolBusy?'Проверяю…':'Разделить и соединить'}}</button>
              </div>
            </div>
          </dialog>
          <aside v-if="fieldInfo" class="alu-section expanded field-card" @pointerdown.stop @click.stop @dblclick.stop>
            <button type="button" aria-label="Закрыть геометрию" @click="fieldPath=null">×</button>
            <b>{{fieldInfo.void?'Проём':'Поле'}} · {{fieldInfo.w}} × {{fieldInfo.h}} мм</b>
            <small>Фасад изнутри · {{geo.width}} × {{geo.height}} мм</small>
            <svg :viewBox="'0 0 '+geo.width+' '+geo.height" aria-label="Положение выбранного поля на фасаде">
              <rect v-for="cell in geo.cells" :key="cell.path" :x="cell.x" :y="cell.y" :width="cell.w" :height="cell.h" :fill="cell.path===fieldPath?'#7cc7fe':cell.void?'white':'#edf4f9'"/>
              <rect v-for="(b,i) in geo.facade_bars" :key="'bar'+i" :x="b.x" :y="b.y" :width="b.w" :height="b.h" fill="#42566c"/>
              <rect :x="fieldInfo.x" :y="fieldInfo.y" :width="fieldInfo.w" :height="fieldInfo.h" fill="none" stroke="#006dd2" stroke-width="3" vector-effect="non-scaling-stroke"/>
            </svg>
            <small>От левого края {{fieldInfo.x}} мм · от верха {{fieldInfo.y}} мм</small>
            <small v-if="fieldInfo.light">Световой проём {{fieldInfo.light.w}} × {{fieldInfo.light.h}} мм</small>
            <small v-for="(part,k) in fieldInfo.parts" :key="k">{{part.glass.kind==='panel'?'Панель':'Стеклопакет'}} {{part.glass.w}} × {{part.glass.h}} × {{part.glass.thickness}} мм · {{part.glass.formula}}</small>
            <button v-if="!orderLocked" type="button" class="field-edit" @click="openCellModal(fieldPath);fieldPath=null">Изменить поле</button>
          </aside>
          <aside v-if="sectionPart" class="alu-section" style="max-height:78vh;overflow:auto" :class="{expanded:sectionBig}" @dblclick.stop="sectionBig=!sectionBig" @click.stop @pointerdown.stop>
            <button type="button" aria-label="Закрыть разрез" @click="sectionRole='';sectionBig=false">×</button>
            <button type="button" aria-label="Увеличить или свернуть сечение" @click.stop="sectionBig=!sectionBig" @dblclick.stop>{{sectionBig?'⤡':'⤢'}}</button>
            <b>{{ sectionPart.label }} · {{ sectionPart.sku }}</b>
            <button v-if="tech" class="btn btn--sm" type="button" @click.stop="openNode(sectionPart.sku)">Узел и детали</button>
            <img v-if="sectionPart.image" :src="sectionPart.image" :alt="sectionPart.sku" @error="missingSections[sectionPart.sku]=true">
            <svg v-else-if="sectionPart.dims" viewBox="0 0 200 86" aria-label="Габаритная схема без внутренних камер">
              <rect x="12" y="8" :width="sectionPart.w" :height="sectionPart.h" :fill="geo.color_in" stroke="#46617c" stroke-width="2"/>
              <path :d="'M12 76h'+sectionPart.w+' M12 72v8 M'+(12+sectionPart.w)+' 72v8'" stroke="currentColor"/>
            </svg>
            <small>{{ sectionInfo(sectionPart.sku)?.analog ? 'Схема по '+sectionInfo(sectionPart.sku).analog : sectionPart.image ? 'Сечение из каталога' : sectionPart.dims ? 'Габаритная схема' : 'Сечение не загружено' }} · {{ sectionPart.dims ? sectionPart.dims + ' мм' : 'размер не указан' }}</small>
            <small v-if="chosenBar && sectionPart.id===(chosenBar.dir==='v'?'frame':'mullion')+chosenBar.sku">Рез {{chosenBar.len}} мм · {{chosenBar.dir==='v'?'X':'Y'}} {{chosenBar.axis}} мм</small>
            <small v-if="sectionPart.depth">Лицо {{ sectionPart.face }} мм · глубина {{ sectionPart.depth }} мм</small>
            <small v-if="sectionBig && sectionInfo(sectionPart.sku)">{{sectionDetails(sectionInfo(sectionPart.sku))}}</small>
            <small v-if="sectionBig">Изделие {{geo.width}} × {{geo.height}} мм</small>
            <small v-if="sectionBig && sectionPart.lengths">Резы, мм · {{sectionPart.lengths}}</small>
            <small v-if="glassDepths">Стеклопакет {{ glassDepths }} мм</small>
            <small v-if="isFacadeSystem && curSys?.glass_max">Допуск системы {{curSys.glass_min}}–{{curSys.glass_max}} мм</small>
          </aside>
          <span class="series-note" v-if="seriesNote" role="status">{{seriesNote}}</span>
          <span class="busy-tag busy-tag--float" :class="{ 'is-on': busy }">расчёт…</span>
          <!-- Что считаем: ПВХ или алюминий — крупно в углу чертежа, чтобы не перепутать -->
          <span v-if="matBadge && !photo" class="mat-badge" :class="'mat-badge--' + matBadge.k" :title="matBadge.k === 'alu' ? 'Считается алюминий: ' + matBadge.sys : 'Считается ПВХ-профиль: ' + matBadge.sys">
            {{ matBadge.t }}<small>{{ matBadge.sys }}</small></span>
          <button v-if="fullView || c.item" type="button" class="stage-zoom stage-zoom--float" :title="fullView ? 'Свернуть (Esc)' : 'Изделие на весь экран'" @click.stop="fullView = !fullView" :aria-label="fullView ? 'Свернуть' : 'На весь экран'"><span class="q-icon" v-html="fullView ? quickIcons.close : quickIcons.full"></span></button>

          <div class="wp-trying" v-if="trialFilm && photo && stripOn && !orderLocked" role="status">Примерка · {{trialFilm.name}} <button type="button" @click="trialColor=null" aria-label="Завершить примерку">×</button></div>
          <div v-if="turnWait" class="qf-loading" role="status" aria-busy="true">Загружаем 3D-вид…</div>
          <div v-else-if="turnFailed" class="qf-loading" role="alert">Не удалось загрузить 3D-вид <button type="button" @click="enter3d">Повторить</button></div>
          <photo-view :key="liveGeo && liveGeo.shape ? 'shape' : 'rect'" :load-views="loadLiveViews" :caption="liveCaption" :tree="c.root" @inspect="inspectPart" v-if="result && photo && !c.item" :geometry="liveGeo" :view="view" :open="openCells" @drawing="chooseView(false)" :initial-garden="gardenLink" @side="view = $event" @toggle="fullView ? openCellModal($event) : toggleOpen($event)"/>
          <product-turn v-else-if="result && (turning || free3d) && !c.item" :geometry="geo" :depth="sysDepth" :sections="aluSections" @inspect="inspectPart"
                        v-model:ay="ay" v-model:ax="ax" :interactive="free3d" :open="openCells" @done="exit3d" @toggle="fullView ? openCellModal($event) : toggleOpen($event)"/>
          <window-drawing v-else-if="result" ref="mainDrawing" :more-dims="vis.moreDims" :bead-detail="isAluSystem && vis.aluBeads" :size-max="!c.item && c.size_mode!=='opening' ? (mqDesign?20000:6000) : null" :cutting="cutting" @edge-hit="pointOnFrame" :tree="c.root" :geometry="geo" :lock-frame="isFacadeSystem" :lock-bars="isFacadeSystem && !dragAllowed" :edit-nodes="!!(nodeEdit && mqDesign && !orderLocked)" :focus-node="nodePick" @inspect="inspectPart" :selected="selected" :problems="problemSels" :multi="batch || [...multi, ...multiM, ...multiU]" :view="view" :show-locks="showLocks" :show-articles="vis.articles" :lock-dist="false" :editable="!orderLocked"
                          :limits="mullionLimits" :sweep-select="!cutting && areaStart===false" @select="pickPane" @select-mullions="pickMullions" @edit-dim="onEditDim" @move-mullion="onMoveMullion" @shape-drag="onShapeDrag" @toggle-open="openCellModal" @context="openCtx" @edit-connector="openJointModal" @resize="onResize" @resize-unit="onResizeUnit" @move-inner="onMoveInner" @move-bars="onMoveBars" @resize-sash="onResizeSash" @edit-addon="pop = 'addons'"/>
          <div v-else-if="error && !c.item && c.root" class="qc-sketch">
            <svg :viewBox="'0 0 '+c.width+' '+c.height" role="img" aria-label="Предварительная разбивка полей">
              <rect v-for="(r,i) in sketchFields" :key="i" :x="r.x" :y="r.y" :width="r.w" :height="r.h" fill="#d8edf4" stroke="#466475" stroke-width="4" vector-effect="non-scaling-stroke"/>
            </svg>
            <b>Эскиз · {{c.width}} × {{c.height}} мм · расчёт не выполнен</b>
            <button class="btn" type="button" @click="fixIssue(error)">{{issueAction(error)[1]}}</button>
          </div>
        </div>
        </div>
        <label v-if="c.sketch_note != null" class="sketch-memo">Замечания к эскизу
          <input v-model.trim="c.sketch_note" maxlength="500" :disabled="orderLocked" placeholder="Текст для проверки при расчёте">
        </label>
        <!-- Что сейчас в изделии: профиль (ширины видимых частей) и заполнения по ячейкам -->
        <div v-if="result && vis.legend && !c.item" class="stage-legend" :class="{ 'is-flash': legendFlash }" :style="rowHold.leg ? { minHeight: rowHold.leg + 'px' } : null">
          <span>Профиль: <b>{{ result.system.name }}</b>, {{ result.system.depth_mm }} мм, {{ sysTag(result.system, true) }}</span>
          <span>рама <b>{{ result.geometry.frame_h }}</b> · створка <b>{{ result.geometry.sash_h }}</b> · импост <b>{{ result.geometry.mullion_h }}</b> мм
            <span v-if="profileChange" class="chg"> ({{ profileChange }})</span></span>
          <span v-if="+result.totals?.area_m2" title="Площадь изделия по наружному размеру">площадь <b>{{ m2(result.totals.area_m2) }}</b> м²<template v-if="qtyNow > 1"> · {{ qtyNow }} шт — <b>{{ m2(result.totals.area_m2 * qtyNow) }}</b> м²</template></span>
          <span v-for="(fr, k) in (result.geometry.frames || []).filter((x) => x.system_id && x.system_id !== c.system_id)" :key="'us' + k" class="chg">
            блок {{ (result.geometry.frames.indexOf(fr)) + 1 }}: {{ catalog.systems.find((x) => x.id === fr.system_id)?.name }}, рама {{ fr.frame_h }} мм</span>
        </div>
        <!-- Быстрый расчёт: у сетки и стеклопакета — своя строка под чертежом (высотой как у окна), чтобы чертёж не менял высоту при смене -->
        <div v-else-if="result && vis.legend && c.item && stripOn" class="stage-legend" :style="rowHold.leg ? { minHeight: rowHold.leg + 'px' } : null">
          <span>{{ c.item === 'mosq' ? 'Москитная сетка' : 'Стеклопакет' }} <b>{{ c.width }}×{{ c.height }}</b> мм<template v-if="result.geometry?.cells?.[0]?.parts?.[0]?.glass?.formula"> · <b>{{ result.geometry.cells[0].parts[0].glass.formula }}</b></template></span>
          <span>{{ qtyNow }} шт</span>
        </div>
        <!-- Правая кнопка: импост в точке щелчка или деление рамы на блоки через соединитель -->
        <div v-if="ctx" class="ctx-back" @mousedown.self="ctx = null" @contextmenu.prevent="ctx = null">
          <div class="ctx" ref="ctxBox" :style="{ left: ctx.left + 'px', top: ctx.top + 'px' }" role="menu">
            <div class="ctx__head"><b>{{ctx.title}}</b><small>X {{ctx.x}} · Y {{ctx.y}} мм</small>
              <button type="button" class="ctx__x" aria-label="Закрыть меню" @click="ctx=null">✕</button></div>
            <template v-if="ctx.joint">
              <div class="ctx-info">{{ctx.joint.sku}} · {{ctx.joint.name}} · зазор {{ctx.joint.dir==='v'?ctx.joint.w:ctx.joint.h}} мм</div>
              <button type="button" class="ctx__item" @click="openJointModal(ctx.jointKey);ctx=null">Заменить соединитель или настроить стык</button>
              <details @toggle="fitCtx"><summary>Убрать соединение…</summary>
                <small>Останется только первый блок этой группы. Остальные блоки будут удалены.</small>
                <button type="button" class="ctx__item ctx__item--danger" @click="unjoin();ctx=null">Оставить первый блок</button>
              </details>
            </template>
            <template v-else>
            <div v-if="ctx.bar" class="ctx-info"><b>{{ctx.bar.sku}} · {{ctx.bar.dims}}</b> · длина {{facNum(ctx.bar.len)}} мм</div>
            <div v-else-if="ctx.mull" class="ctx-info">{{ctx.mull.dir==='v'?'Вертикальный':'Горизонтальный'}} · длина {{ctx.mull.len}} мм</div>
            <div v-else-if="ctx.cell!=null" class="ctx-info">Поле {{ctx.cw}} × {{ctx.ch}} мм · {{ctx.fill}}</div>
            <div class="ctx-row" v-if="ctx.bar">
              <button type="button" class="ctx__item" @click="inspectPart(ctx.bar,true);ctx=null">Сечение и данные</button>
              <button type="button" class="ctx__item" @click="ctxProfile">Заменить профиль…</button>
            </div>
            <button v-if="ctx.bar && ctx.move" type="button" class="ctx__item" @click="editAxis();ctx=null">Изменить или объединить ось</button>
            <details v-if="ctx.plan" @toggle="fitCtx">
              <summary>{{ctx.plan.fields ? (ctx.plan.dir==='h'?'Разделить стойку ригелем':'Разделить ригель стойкой') : 'Сквозной профиль в узле'}}…</summary>
              <small v-if="ctx.plan.fields">Два соседних поля разделятся по {{ctx.plan.dir==='h'?'Y':'X'}} {{ctx.plan.at}} мм.</small>
              <small>Выберите непрерывный профиль. До изготовления согласуйте узел, крепления и нагрузки.</small>
              <div class="ctx-row">
                <button type="button" class="ctx__item" v-for="d in ['v','h']" :key="d" :disabled="ctx.plan.through===d" @click="ctxCross(d)">{{d==='v'?'Цельная стойка':'Цельный ригель'}}{{ctx.plan.through===d?' ✓':''}}</button>
              </div>
            </details>
            <small v-else-if="ctx.bar && ctx.move && lineMode">Для поперечины выберите точку между двумя глухими полями не ближе 230 мм от края каждого.</small>
            <button v-if="ctx.bar && ctx.bar.dir==='v' && lineMode" class="ctx__item" type="button" @click="ctxLevels">Стыки всех стоек по высоте…</button>
            <template v-if="ctx.mull">
              <div v-if="!isFacadeSystem && ctx.level!=null" class="wp-axis-edit" @keydown.stop>
                <label>{{ctx.mull.dir==='v'?'Слева от края изделия':'От низа изделия'}}, мм
                  <input type="number" step="1" min="1" v-model="ctx.level" @keydown.enter.prevent="ctxShift" @keydown.esc="ctx=null">
                </label>
                <button type="button" class="ctx__item" @click="ctxShift" :disabled="!Number.isInteger(ctx.level)||ctx.level<1||busy||stale||orderLocked">Сдвинуть</button>
              </div>
              <button v-if="!isFacadeSystem" type="button" class="ctx__item" @click="ctx.mull.inner?centerInner():centerMullion();ctx=null">Поставить по центру</button>
              <details @toggle="fitCtx"><summary class="ctx-remove">Удалить {{ctx.mull.inner?'внутренний импост':isFacadeSystem?(ctx.mull.dir==='v'?'стойку':'ригель'):'импост'}}…</summary>
                <small>Соседние поля объединятся. Вложенные деления и заполнения могут быть удалены.</small>
                <button type="button" class="ctx__item ctx__item--danger" @click="ctxRemoveMullion">Удалить и объединить</button>
              </details>
            </template>
            <details v-if="ctxProf && !isFacadeSystem" @toggle="fitCtx"><summary>Заменить · {{ctxProf.title}}</summary>
              <div class="ctx__profs">
                <button v-for="(a, k) in ctxProf.list" :key="a.id" type="button" class="ctx__item ctx__prof" :class="{ 'is-on': a.id === ctxProf.cur }" @click="setProf(a.id)"
                        :title="a.name + (a.note ? ' — ' + a.note : '') + (k === 0 ? ' (профиль системы по умолчанию)' : '')">
                  <b>{{ a.sku }}</b><small>{{ a.dims }}<template v-if="a.note"> · {{ a.note }}</template></small></button>
              </div>
            </details>
            <template v-if="ctx.cell != null && !ctx.mull && !ctx.bar">
              <button type="button" class="ctx__item" @click="openCellModal(ctx.cell);ctx=null">Настройки и замена заполнения</button>
              <details v-if="ctx.sash && !isFacadeSystem" @toggle="fitCtx"><summary>Импост внутри створки…</summary>
                <small>Делится только заполнение. Створка остаётся одной.</small>
                <button type="button" v-if="ctx.inner" class="ctx__item" @click="ctxInner('')">Изменить внутреннее деление</button>
                <div v-else class="ctx-row"><button v-for="d in ['v','h']" :key="d" type="button" class="ctx__item" @click="ctxInner(d)">{{d==='v'?'Вертикально':'Горизонтально'}} пополам</button></div>
              </details>
              <details v-if="!ctx.hole" @toggle="fitCtx"><summary>{{isFacadeSystem?'Добавить стойку или ригель':'Разделить поле импостом'}}…</summary>
                <small>{{ctx.sash?'Створка останется слева или сверху, второе поле станет глухим.':'В пределах одной рамы.'}}</small>
                <label class="ctx-half"><input type="checkbox" v-model="ctx.half"> Поровну вместо точки нажатия</label>
              <div v-if="!ctx.half" class="wp-axis-edit" @keydown.stop @keydown.esc="ctx=null">
                <label>Слева в поле, мм<input type="number" step="1" min="230" :max="ctx.cw-230" v-model="ctx.mx" @keydown.enter.prevent="ctxMullion('v')"></label>
                <label>Снизу в поле, мм<input type="number" step="1" min="230" :max="ctx.ch-230" v-model="ctx.my" @keydown.enter.prevent="ctxMullion('h')"></label>
              </div>
              <div class="ctx__pair">
                <button v-for="d in ['v','h']" :key="d" type="button" class="ctx__tile" @click="ctxMullion(d)" :disabled="!ctxParts(ctx,d)||busy||stale||orderLocked">
                  <span class="ctx__pic" v-html="splitIcon(d,2)"></span><span>{{d==='v'?(isFacadeSystem?'Стойка':'Вертикальный'):(isFacadeSystem?'Ригель':'Горизонтальный')}}<small>{{ctxParts(ctx,d)?.join(d==='v'?' | ':' / ')||'Мин. 230 мм'}}</small></span>
                </button>
              </div>
              </details>
            </template>
            <details v-if="!funke70(curSystem) && !ctx.mull?.inner && !c.shape?.type" @toggle="fitCtx">
              <summary>Два блока через соединитель…</summary>
              <small>Две отдельные рамы. При наличии деления используется ближайшая основная ось. Выберите направление и соединитель.</small>
            <div class="ctx__label ctx__label--row"><span>Разделить на блоки</span>
              <span class="ctx__seg">
                <button type="button" :class="{ 'is-on': ctx.dir === 'v' }" @click="ctx.dir = 'v'" title="Соединитель вертикально — левый и правый блок">‖ рядом</button>
                <button type="button" :class="{ 'is-on': ctx.dir === 'h' }" @click="ctx.dir = 'h'" title="Соединитель горизонтально — верхний и нижний блок">═ друг над другом</button>
              </span></div>
            <!-- Как встанет: узел в разрезе (в масштабе) для соединителя под курсором или в фокусе; по умолчанию — первый -->
            <p v-if="ctxPrevArt?.conn_kind==='bridge'" class="muted small">Две рамы · {{ctx.dir==='v'?'стойка':'ригель'}} {{ctxPrevArt.addon_size}} мм. Дважды нажмите на стык для выбора крепежа.</p>
            <div v-else-if="ctxPrevArt" class="ctx__prev" aria-live="polite">
              <div class="ctx__prev-h"><b>Как встанет</b><small :class="{ 'is-warn': ctx.dir === 'h' && turnsBlocks(ctxPrevArt) }">{{ ctxCut }}</small></div>
              <div class="ctx__fig" v-html="ctxPrevSvg"></div>
              <div class="ctx__cap"><span :title="ctxPrevArt.name">{{ connMeta(ctxPrevArt).name }}{{ctxPrevArt.metal?' · '+(ctxSteel(ctxPrevArt)?'металл ':'подходит ')+ctxPrevArt.metal.name.split(' · ')[0]:''}}</span><b>{{ pgap(ctxPrevArt) ? 'зазор ' + pgap(ctxPrevArt) + ' мм' : 'встык' }}</b></div>
            </div>
            <div class="ctx__conns">
              <div v-for="a in connectors" :key="a.id" class="ctx-joint" @mouseenter="ctxPrev=a.id">
              <button type="button" class="ctx__conn" :disabled="ctx.dir==='h' && turnsBlocks(a)"  :class="{ 'is-prev': ctxPrevArt === a }" @click="ctxSplit(ctx.dir, a.id)" @mouseenter="ctxPrev = a.id" @focus="ctxPrev = a.id"
                      :title="a.name + (pgap(a) ? ' — зазор между рамами ' + pgap(a) + ' мм' : '') + (+a.conn_engage ? ', рама заходит на ' + +a.conn_engage + ' мм' : '') + (turnsBlocks(a) ? ' · ставится только между блоками рядом' : '')">
                <span class="ctx__ci" v-html="a.conn_kind==='bridge'?splitIcon(ctx.dir,2):connElementIcon(a.conn_kind, a)"></span>
                <span class="ctx__cn"><b>{{ connMeta(a).name }}<span v-if="connMeta(a).note" class="ctx__note">{{ ' ' + connMeta(a).note }}</span></b>
                  <small>{{a.sku}}{{autoAdapter(a)?' · 2 адаптера':''}}<em v-if="ctx.dir === 'h' && turnsBlocks(a)" class="ctx__only"> · только рядом</em></small></span>
                <span class="ctx__gap"><small>{{ pgap(a) ? 'зазор' : '' }}</small>{{ pgap(a) ? pgap(a) + ' мм' : 'встык' }}</span>
              </button>
              <label v-if="a.metal" class="ctx-metal" :title="a.metal.name">
                <input type="checkbox" :aria-label="'С армированием '+a.sku" :checked="ctxSteel(a)" :disabled="orderLocked"
                       @focus="ctxPrev=a.id" @change="ctxPrev=a.id;ctx.steelById[a.id]=$event.target.checked">Металл {{a.metal.name.split(' · ')[0]}}
              </label>
              </div>
              <p v-if="!connectors.length" class="muted small">Соединителей нет — добавьте их в «Материалы и цены → Доборы и соединители».</p>
            </div>
            <span class="ctx__adapter" v-if="autoAdapter(ctxPrevArt)">Адаптеры {{autoAdapter(ctxPrevArt).sku}} × 2</span>
            </details>
            <div class="ctx__foot">
              <button v-if="ctx.hole && !orderLocked" type="button" class="ctx__item" :title="'Шаблон из каталога встанет отдельным изделием размером с проём в свету ' + ctx.hole.w + ' × ' + ctx.hole.h + ' мм, системой ближайшей глубины к фасаду'" @click="openAttach('hole')">🚪 Вставить дверь или окно в проём…</button>
              <span v-if="!funke70(curSystem) && !c.shape?.type && !orderLocked" class="ctx__add" title="Шаблон из каталога встанет рядом отдельным блоком через соединитель — той же высоты (сверху — той же ширины)">
                Добавить блок: <button type="button" class="ctx__item" @click="openAttach('l')">◧ слева</button><button type="button" class="ctx__item" @click="openAttach('r')">◨ справа</button><button type="button" class="ctx__item" @click="openAttach('t')">⬒ сверху</button></span>
            </div>
            </template>
            <button type="button" class="ctx__item ctx-all" @click="select('*');ctx=null">Изделие целиком</button>
          </div>
        </div>

        <!-- Замена соединителя блоков (двойной щелчок по соединителю) -->
        <div v-if="jointModal && selJoint" class="cm-back" @mousedown.self="jointModal = false">
          <div class="cm cm--wide joint-dialog" role="dialog" aria-modal="true">
            <div class="cm__head">
              <b>Соединитель · {{sysDepth}} мм</b>
              <span class="muted small">{{ selJoint.g.dir === 'v' ? 'вертикальный' : 'горизонтальный' }} · L = {{ Math.round(selJoint.g.dir === 'v' ? selJoint.g.h : selJoint.g.w) }} мм</span>
              <button class="icon-btn" title="Закрыть (Esc)" @click="jointModal = false">✕</button>
            </div>
            <p v-if="legacyJoint && selJoint.g.sku==='СП-Н'" class="muted small">Сейчас СП-Н · зазор {{selJoint.g.dir==='v'?selJoint.g.w:selJoint.g.h}} мм. При выборе {{legacyJoint.sku}} зазор составит {{legacyJoint.gap}} мм. Общий размер сохранится, изменится последний блок.</p>
            <p v-if="!selJointArt && selJoint.g.sku!=='СП-Н'" class="muted small">В изделии сохранён {{selJoint.g.sku}}. Выберите совместимый соединитель для замены.</p>
            <div class="conn-pick">
              <button v-for="a in connectors" :key="a.id" type="button" class="conn-card" :class="{ 'is-active': selJoint.conn.article_id === a.id }"
                      @click="setConn('article_id', a.id)" :title="a.name">
                <span class="conn-card__pic" v-html="a.conn_kind==='bridge'?splitIcon(selJoint.g.dir,2):connElementIcon(a.conn_kind, a)"></span>
                <b>{{connMeta(a).name}}</b>
                <small class="muted">{{a.sku}} · зазор {{cgap(a)}} мм</small>
              </button>
            </div>
            <!-- Узел в разрезе (вид сверху, в масштабе): рамы, соединитель, зазор и лицо с двух сторон -->
            <section v-if="selJointKind==='bridge'" class="bridge-editor">
              <strong>{{selJoint.g.dir==='v'?'Стойка':'Ригель'}} · {{selJointArt.sku}} · {{selJointArt.addon_size}} мм между рамами</strong>
              <p>Предварительная схема по ширине импоста. Введите общее количество креплений с обеих сторон по карте узла.</p>
              <label v-for="p in (catalog.bridge_parts||[]).filter(p=>+p.system_id===+c.system_id)" :key="p.id">
                <span>{{p.sku}} · {{p.name}}</span>
                <input type="number" min="0" max="10000" step="1" :disabled="orderLocked" :value="selJoint.conn.fixings?.[p.id]||0" @change="setConn('fixings',{...(selJoint.conn.fixings||{}),[p.id]:Math.max(0,Math.min(10000,Math.trunc(+$event.target.value)))})">
              </label>
            </section>
            <div v-else-if="selJointArt" class="conn-sec-wrap">
              <div class="conn-sec-fig" v-html="jointSection"></div>
              <div class="conn-sec-leg">
                <span>Зазор между рамами <b>{{ jointNums.gap }} мм</b> · вычет с каждой рамы {{ +(jointNums.gap/2).toFixed(2) }} мм</span>
                <span v-if="selJoint.g.sku==='159'">Скрыт в пазах рам. На стыке остаётся только шов.</span>
                <span v-else-if="selJointKind==='plate' && jointNums.width">Планка закрывает стык с обеих сторон · {{jointNums.width}} мм</span>
                <span v-else-if="jointNums.width && !jointNums.axis">Ширина соединителя <b>{{ jointNums.width }} мм</b>, рама заходит в него на <b>{{ jointNums.engage }} мм</b> с каждой стороны — блоки считаются с учётом захода</span>
                <span v-if="jointH" :class="{ 'conn-sec-leg__warn': jointH.equal && !jointH.symmetric }">{{ jointH.lam }}</span>
                <span v-if="jointPair && ['out','both','diff'].includes(lamMode)">Адаптеры · широкая сторона наружу</span>
                <span v-if="selJointKind==='corner' && ['out','both','diff'].includes(lamMode)">Ламинация · две наружные грани</span>
                <span v-if="jointNums.angle">Угол внутри помещения <b>{{ jointNums.angle }}°</b></span>
                <span v-if="jointNums.angle && selJoint.g.dir === 'h' && ['bay', 'corner'].includes(selJointKind)"><b>Соединитель горизонтальный</b> — в объёме блоки не повернутся:
                  трубу с адаптером и угловой квадрат ставят между блоками рядом (правая кнопка → «рядом»)</span>
                <span v-if="jointNums.axis">По каталогу: от оси до торца рамы <b>{{ jointNums.axis[0] }} мм</b>, до улицы {{ jointNums.axis[1] }}, до комнаты {{ jointNums.axis[2] }} —
                  зазор {{ jointNums.measure === 'in' ? 'по внутреннему контуру' : jointNums.measure === 'axis' ? 'по осям' : 'по наружному контуру' }}</span>
              </div>
            </div>
            <div class="cm__grid cm__grid--2">
              <SteelCheck :art="selJointArt" :checked="steelOn(selJoint.conn,selJointArt)" :locked="orderLocked" @toggle="selJoint.conn.steel=$event"/>
              <label v-if="takesAdapters(selJointArt) && adapters.length"><span class="cm__label">Адаптеры</span>
                <b v-if="jointPair">{{jointPair.sku}} × 2</b><select v-else :value="selJoint.conn.adapter_id || 0" @change="setConn('adapter_id', +$event.target.value)"><option disabled :value="0">Выберите пару</option>
                  <option v-for="a in adapters" :key="a.id" :value="a.id">{{ a.name }} × 2</option></select></label>
              <label v-if="['bay', 'corner'].includes(selJointKind) || selJointAxial"><span class="cm__label">Угол внутри помещения, °</span>
                <input type="number" :min="selJoint.g.sku==='PR 5.056'?85:90" max="180" step="5" :value="selJoint.conn.angle || (selJointKind === 'corner' ? 90 : selJointKind === 'bay' ? 135 : 180)" @change="setConn('angle', +$event.target.value)"></label>
              <label v-if="selJointAxial"><span class="cm__label">Размер изделия снят</span>
                <select :value="selJoint.conn.measure || 'out'" @change="setConn('measure', $event.target.value)">
                  <option v-for="m in MEASURES" :key="m.v" :value="m.v">{{ m.t }}</option></select></label>
              <label v-if="jointH?.asymmetric"><span class="cm__label">Толстая сторона Н-профиля</span>
                <select aria-label="Толстая сторона Н-профиля" :value="jointH.flip?'out':'in'" @change="setConn('flip',$event.target.value==='out')">
                  <option value="out">Наружу · улица</option><option value="in">Внутрь · помещение</option></select></label>
              <label v-else-if="jointH && !jointH.equal" title="У H-профиля широкая и узкая сторона: какой стороной он смотрит на улицу — ту и ламинируют цветом снаружи"><span class="cm__label">H-профиль к улице</span>
                <select :value="jointH.flip ? 1 : 0" @change="setConn('flip', +$event.target.value ? true : undefined)">
                  <option :value="0">{{ jointH.a > jointH.b ? 'широкой' : 'узкой' }} стороной, {{ jointH.a }} мм</option>
                  <option :value="1">{{ jointH.b > jointH.a ? 'широкой' : 'узкой' }} стороной, {{ jointH.b }} мм (развёрнут)</option></select></label>
            </div>
            <div class="cm__foot">
              <button class="btn btn--ghost btn--sm" @click="unjoin(); jointModal = false">✕ Убрать деление на блоки</button>
              <button class="btn btn--sm" @click="jointModal = false">Готово</button>
            </div>
          </div>
        </div>

        <!-- Настройки ячейки / нескольких ячеек (двойной щелчок; Ctrl/Shift+щелчок — выбрать несколько).
             Шапка с вкладками и «Готово» не уезжает; разделы — по вкладкам: створка, фурнитура, стекло, импост -->
        <div v-if="cellModal && selNode && selCell" class="cm-back" @mousedown.self="cellModal = false">
          <div class="cm cm--tabs" role="dialog" aria-modal="true" tabindex="-1" ref="cmBox">
            <div class="cm__top">
              <div class="cm__head">
                <b v-if="targets.length > 1">Выбрано ячеек: {{ targets.length }}</b>
                <b v-else>{{ selCell.sash ? (isDoor(selCell.type) ? 'Дверь Д' : 'Створка С') + selCell.sash.n : selCell.void ? 'Свободный проём' : 'Глухая ячейка' }}</b>
                <span class="muted small" v-if="targets.length === 1">{{ Math.round(selCell.light.w) }}×{{ Math.round(selCell.light.h) }} мм в свету</span>
                <span class="muted small" v-else>изменения — во всех выбранных</span>
                <i class="cm__q" title="Ctrl/Shift+щелчок по чертежу — выбрать несколько ячеек · Ctrl+Z — отменить · Delete — удалить выбранный импост или створку · Esc — закрыть">?</i>
                <button v-if="fullView && selCell.sash && targets.length===1" type="button" class="tool" @click="toggleOpen(selected);cellModal=false">{{openCells[selected]?'Сменить открывание':'Открыть'}}</button>
                <button class="btn btn--sm cm__done" @click="cellModal = false">Готово</button>
                <button class="icon-btn" title="Закрыть (Esc)" @click="cellModal = false">✕</button>
              </div>
              <div v-if="cmTabs.length > 1" class="cm-tabs" role="tablist">
                <button v-for="t in cmTabs" :key="t.k" type="button" role="tab" :aria-selected="cmTabNow === t.k" :class="{ 'is-active': cmTabNow === t.k }" :title="t.title" @click="cmTab = t.k">
                  {{ t.l }}<small v-if="t.b" class="cm-tabs__b">{{ t.b }}</small></button>
              </div>
            </div>

            <div class="cm__body">
              <!-- Створка: открывание, заполнение, фурнитура, ручка, сетка -->
              <template v-if="cmTabNow === 'main'">
                <div class="cm__sec">
                  <div class="cm__row">
                    <span class="cm__label">Открывание</span>
                    <div v-if="sashHasSide" class="seg seg--xs" :title="(sashBase === 'slide' ? 'Куда сдвигается' : 'Где петли') + ' — вид изнутри'">
                      <button type="button" :class="{ 'is-active': sashSideShown === 'l' }" @click="setSideAll('l')">◧ слева</button>
                      <button type="button" :class="{ 'is-active': sashSideShown === 'r' }" @click="setSideAll('r')">справа ◨</button>
                    </div>
                  </div>
                  <div v-if="sashBase==='awning'" class="awning-info">Низ наружу · ручка внизу изнутри · 2 боковые ножницы.
            <a href="https://ftt.roto-frank.com/int-en/products/details/roto-fs-kempton/" target="_blank" rel="noopener">Roto FS Kempton ↗</a>
          </div>
          <div class="sash-pick">
                    <button v-for="o in openKinds" :key="o.base" type="button" class="sash-pick__btn" :class="{ 'is-active': sashBase === o.base }" :title="o.title" @click="setSashAll(o.base)">
                      <svg viewBox="0 0 30 36" class="sash-ico"><rect x="2" y="2" width="26" height="32" rx="1.5"/><path :d="o.icon(sashSide)"/></svg>
                      <span>{{ o.label }}</span>
                    </button>
                  </div>
                </div>

                <div class="cm__grid cm__grid--2">
                  <label v-if="multiSel || !selNode.inner" class="cm__wide"><span class="cm__label">Заполнение</span>
                    <fill-select :value="multiSel ? multiSel.glassId : selNode.glass_id" :mixed="!!multiSel?.glassMixed" :glass="glassList"
                                 :range="multiSel ? multiSel.range : glassRange(selected)" @pick="setFillAll"/></label>
                  <!-- Створка с импостом внутри (дверь: стекло над панелью) — заполнение по частям -->
                  <div v-else class="cm__wide cm-inner-fill"><span class="cm__label">Заполнение <small class="muted">· по частям (импост внутри)</small></span>
                    <p class="inner-origin">Части наследуют заполнение створки. {{selNode.inner.split==='h'?'«Низ» — от нижней кромки светового проёма створки до оси импоста. Справа на чертеже — от низа рамы или соседней оси.':'От края светового проёма створки до оси импоста.'}} Размер заполнения включает заход под штапик.</p>
              <div v-for="(part, i) in selNode.inner.children" :key="i" class="inner-part">
                      <b>{{ innerLabel(i) }}</b>
                      <fill-select :value="part.glass_id" :glass="glassList" :range="glassRange(selected)" @pick="(v) => (part.glass_id = v)"/>
                    </div></div>
                  <button v-if="cmHwOn" type="button" class="cm__wide hw-choice-link" @click="cmTab='hw'"><span>Фурнитура</span><b>{{hardwareSummary}}</b><span aria-hidden="true">›</span></button>
                </div>

                <div class="check-line">
                  <label v-if="multiSel ? multiSel.anyWin : isWinSash(selNode)" class="check check--sm" :title="noHwAll ? 'У всего изделия выбрано «без фурнитуры» (панель сверху)' : 'Своя фурнитура клиента или сборка без фурнитуры — в расчёт фурнитура створки не идёт'">
                    <input type="checkbox" :checked="noHwAll || !!selNode.no_hw" :disabled="noHwAll" @change="setAll('no_hw', $event.target.checked || undefined, isWinSash)"> Без фурнитуры</label>
                  <label v-if="multiSel ? multiSel.anyWin : isWinSash(selNode)" class="check check--sm"><input type="checkbox" :checked="multiSel ? multiSel.mosq === true : hasNet(selNode)" :indeterminate="multiSel?.mosq === null" @change="changeNet($event.target.checked)"> Москитная сетка</label>
                  <label v-if="multiSel ? multiSel.anyTurn : isTurnSash(selNode)" class="check check--sm"><input type="checkbox" :checked="multiSel ? multiSel.balcony === true : !!selNode.balcony" :indeterminate="multiSel?.balcony === null" @change="setAll('balcony', $event.target.checked || undefined, isTurnSash)"> Балконная дверь</label>
                </div>
                <div class="cm__grid cm__grid--2" v-if="(multiSel ? multiSel.mosq !== false : hasNet(selNode)) && catalog.mosq_meshes?.length">
                  <label><span class="cm__label">Москитная система</span>
                    <select :value="selNode.mosq_system_id || ''" @change="setAll('mosq_system_id', +$event.target.value || undefined, hasNet)">
                      <option value="">как у изделия</option><option v-for="m in catalog.mosq_systems" :key="m.id" :value="m.id">{{ m.name }}</option></select></label>
                  <label><span class="cm__label">Полотно сетки</span>
                    <select :value="selNode.mosq_mesh_id || ''" @change="setAll('mosq_mesh_id', +$event.target.value || undefined, hasNet)">
                      <option value="">как у изделия</option><option v-for="m in catalog.mosq_meshes" :key="m.id" :value="m.id">{{ m.name }}{{ dealer ? '' : ' · ' + Math.round(m.price_m2) + ' ₸/м²' }}</option></select></label>
                </div>
                <!-- Что выбрано на других вкладках — одной строкой, щелчок открывает вкладку -->
                <div v-if="cmSummary.length" class="cm-sum">
                  <button v-for="s in cmSummary" :key="s.k" type="button" class="cm-sum__i" :title="'Открыть вкладку «' + s.tab + '»'" @click="cmTab = s.k"><span class="muted">{{ s.tab }}:</span> {{ s.t }}</button>
                </div>
              </template>

              <!-- Фурнитура: опции (петли, прижимы…), комплектация набора, детали створки -->
              <template v-else-if="cmTabNow === 'hw'">
                <div class="hw-choice-status" v-if="hardwareDisabledAll">Фурнитура отключена для изделия. Включите её в верхней панели.</div>
                <div class="hw-choice-status" v-else-if="!multiSel && selNode.no_hw">
                  Фурнитура отключена. <button v-if="!orderLocked" type="button" class="btn btn--xs" @click="delete selNode.no_hw">Добавить</button>
                </div>
                <template v-else>
                  <FittingDesk :preview-part="!aluKits?previewPart:null" :trial="previewHardware" v-if="!multiSel && !dealer && isSashNode(selNode) && !selNode.awning && selCell?.sash && (!aluKits||kitsFor(selNode).length||doorPartCats.length)"
                    :key="selCell.path" :system="deskSystem?.name" :opening="selNode.sash" :cells="[selCell]" :checks="result?.engineering?.leaves"
                    :scope="aluKits?'Комплект створки':isDoor(selNode.sash)?'Фурнитура всех дверей изделия':'Для этой створки'"
                    :axis="!aluKits && (selNode.hw_params?.axis||c.hw_params?.axis||deskSystem?.hw_axis) || null"
                    :rows="aluKits?aluKitChoices():hardwareChoices(isDoor(selNode.sash)?'door':'window')"
                    :current="aluKits?(selNode.hw_kit_id||''):isDoor(selNode.sash)?doorHwShown:hardwareValue('window')"
                    :locked="orderLocked" :pending="!!(busy||stale||error)" @choose="aluKits?pickKit($event):pickHardware(isDoor(selNode.sash)?'door':'window',$event)">
                    <label class="wb-pair" v-if="accList('handle').length&&!selPassive"><span>Цвет ручки</span>
                      <select :disabled="orderLocked||busy||stale" :value="hardwareValue('color')" @change="pickHandleColor($event.target.value)">
                        <option v-for="a in handleColorChoices()" :key="a.value" :disabled="a.disabled" :value="a.value">{{a.label}}{{a.sku?' · '+a.sku:''}}</option>
                      </select>
                    </label>
                    <label class="wb-pair" v-for="p in sashHwParams" :key="p.code"><span>{{p.name.split(' (')[0]}}</span>
                      <select :disabled="orderLocked||busy||stale" :value="selNode.hw_params?.[p.code]??''" @change="pickParam(p,$event.target.value)">
                        <option v-for="a in paramChoices(p)" :key="a.value" :value="a.value" :disabled="a.disabled">{{a.label}}{{a.sku?' · '+a.sku:''}}</option>
                      </select>
                    </label>
                    <QuickGrip v-if="selCell.hw_kit?.grip" :cells="[selCell]" :selected="selCell.path" :locked="orderLocked||busy||stale" :quantity="qtyNow" @change="asmEdit"/>
                    <div v-if="isDoor(selNode.sash)" class="wb-foot">Проверьте замок, ручку и планку в разделе «Дверные детали». Полный комплект заменяет ручной подбор.</div>
                  </FittingDesk>
                  <div v-if="!aluKits && (multiSel ? multiSel.anyWin : isWinSash(selNode))" class="hw-choice-list">
                    <HardwareChoice label="Фурнитура окна" :model-value="hardwareValue('window')" :mixed="hardwareMixed('window')" :options="hardwareChoices('window')" :disabled="orderLocked" @pick="pickHardware('window',$event)"/>
                  </div>
                  <div v-if="!multiSel && isDoor(selNode.sash) && !selPassive" class="hw-choice-list">
                    <div class="door-pair">
                      <label>
                        <span>Ручка и замок</span>
                        <select aria-label="Ручка и замок двери" :disabled="orderLocked" :value="selNode.door_pair || ''" @change="setDoorPair($event.target.value)">
                          <option value="">{{doorPairLabel}}</option>
                          <option value="multi">Нажимной · многозапорный замок</option>
                          <option value="latch">Нажимной · замок с защёлкой</option>
                          <option value="arc">Ручка-дуга · замок с бочонком</option>
                          <option value="bar">Прямая ручка · замок с бочонком</option>
                        </select>
                      </label>
                      <label v-if="['arc','bar'].includes(selNode.door_pair)">
                        <span>Длина ручки, мм</span>
                        <input aria-label="Длина ручки, мм" type="number" min="200" max="2400" :disabled="orderLocked" :value="selNode.door_length || 500" @change="setDoorLength($event.target)">
                      </label>
                    </div>
                    <div v-if="doorPick" class="door-pick" aria-live="polite">
                        <div v-for="r in doorPick.rows" :key="r.k" :class="{'is-missing':r.issue}">
                          <span>{{r.label}}</span>
                          <span><router-link v-if="r.issue && r.id && canCatalog && !dealer" :to="'/catalog/hw_kits?kit='+r.id" target="_blank" rel="noopener">{{r.sku}}</router-link><template v-else>{{r.sku}}</template>{{r.qty>1?' × '+r.qty:''}} {{r.issue}}</span>
                          <b v-if="r.sum!=null">{{money(r.sum)}}</b>
                        </div>
                        <div v-if="doorPick.incomplete"><b>Цена неполная</b>
                          <router-link v-if="canCatalog && !dealer" to="/catalog/hw_kits" target="_blank" rel="noopener">Открыть справочник ↗</router-link>
                        </div>
                        <div v-else-if="doorPick.sum!=null"><b>За четыре позиции</b><span></span><b>{{money(doorPick.sum)}}</b></div>
                      </div>
                      <small class="hw-choice-status" v-else-if="['multi','latch'].includes(selNode.door_pair)">{{aluKits && selNode.hw_kit_id===-1 ? 'Без артикулов ручка и замок не включены в цену.' : 'Предварительно по цене набора. Уточните артикулы, ответную планку и стоимость.'}}</small>
                    <small class="hw-choice-status" v-else-if="selNode.door_parts?.handle || selNode.door_parts?.lock">Смена типа заменит выбранные ручку, замок и ответную планку.</small>
                  </div>
                  <div v-if="!aluKits && !multiSel && isDoor(selNode.sash)" class="hw-choice-list">
                    <HardwareChoice list label="Фурнитура двери (на изделие)" :model-value="doorHwShown" :options="hardwareChoices('door')" :disabled="orderLocked" @pick="pickHardware('door',$event)"/>
                  </div>
                  <div v-if="aluKits && !multiSel && !selNode.awning" class="hw-choice-list">
                    <HardwareChoice v-if="kitsFor(selNode).length || (isDoor(selNode.sash) && doorPartCats.length)" :list="isDoor(selNode.sash)" label="Комплект" :model-value="pullMode() ? -1 : selNode.hw_kit_id || ''" :options="aluKitChoices()" :disabled="orderLocked" @pick="pickKit($event)"/>
                    <p v-else class="hw-choice-status">Нет комплекта для этого открывания. Проверьте состав в спецификации.</p>
                    <small v-if="pullMode()" class="hw-choice-status">Расчёт по позициям. Проверьте петли и цилиндр.</small>
                      <small v-else class="hw-choice-status">Авто — по массе створки. После расчёта смотрите ограничения и состав.</small>
                  </div>
                  <p v-if="aluKits && !multiSel && selNode.awning" class="hw-choice-status">Верхнеподвесная створка: отдельная схема ножниц.</p>
                  <HardwareChoice v-if="(multiSel ? selNodes.some(isSashNode) : isSashNode(selNode)) && accList('handle').length" :list="isDoor(selNode.sash)" label="Цвет ручки" :model-value="hardwareValue('color')" :mixed="hardwareMixed('color')" :options="handleColorChoices()" :disabled="orderLocked" @pick="pickHandleColor($event)"/>
                  <p v-if="multiSel" class="hw-choice-status">Для деталей и параметров комплекта выберите одну створку. Варианты зависят от открывания и размеров.</p>
                  <template v-else>
                    <div v-if="aluKits && String(selNode.sash || '').startsWith('slide') && slideHandles.length" class="hw-choice-list">
                      <div class="hw-choice-dpart">
                        <HardwareChoice label="Длинная ручка" :model-value="selNode.slide_handle?.id || ''" :options="slideChoices()" :disabled="orderLocked" @pick="pickSlide($event)"/>
                        <button v-if="!dealer && !orderLocked && canCatalog" type="button" class="icon-btn icon-btn--xs" title="Новый товар: длинная ручка" @click="openNewGood({mode:'door',d:{k:'__slide',t:'Длинная ручка',q:1}})">＋</button>
                      </div>
                      <div v-if="selNode.slide_handle?.id" class="seg">
                        <button type="button" :disabled="orderLocked" :class="{'is-active':(selNode.slide_handle.qty||1)===1}" @click="setSlideHandle('qty',1)">С одной стороны</button>
                        <button type="button" :disabled="orderLocked" :class="{'is-active':selNode.slide_handle.qty===2}" @click="setSlideHandle('qty',2)">С двух сторон</button>
                      </div>
                    </div>
                    <div v-if="isDoor(selNode.sash)" class="hw-choice-list">
                      <strong class="hw-choice-section">Дверные детали</strong>
                      <template v-if="!selPassive && !selNode.no_hw && selCell?.sash?.doorFit?.grip">
                        <label class="check check--sm"><input type="checkbox" :disabled="orderLocked" :checked="selNode.door_finish==='nickel'" @change="selNode.door_finish=$event.target.checked?'nickel':undefined"> Матовый никель · с обеих сторон</label>
                        <small v-if="selNode.door_finish==='nickel'" class="hw-choice-status">{{selCell?.door_pick?.missing?.handle?'Сначала подберите артикул ручки.':'Покрытие для живого вида и КП. Доплата не рассчитана, согласуйте её до заказа.'}}</small>
                      </template>
                      <small class="hw-choice-status" v-if="selCell?.hw_kit && !busy && !stale">Фальц {{selCell.hw_kit.w}} × {{selCell.hw_kit.h}} мм · {{selCell.hw_kit.kg}} кг</small>
                      <label v-if="!selPassive" class="check check--sm"><input type="checkbox" :disabled="orderLocked" :checked="!!(selNode.door_closer ?? c.extras?.closer) || !!selNode.door_parts?.closer?.id" @change="setDoorCloser($event.target.checked)"> Доводчик</label>
                      <div v-for="d in doorPartCats" :key="d.k" class="hw-choice-dpart">
                        <HardwareChoice list :label="d.t" :model-value="selNode.door_parts?.[d.k]?.id || ''" :options="doorChoices(d)" :disabled="orderLocked" @pick="pickDoor(d,$event)"/>
                        <input v-if="selNode.door_parts?.[d.k]?.id" type="number" min="1" max="20" class="cm-dparts__q" :disabled="orderLocked"
                          :aria-label="'Количество: '+d.t" :title="partAuto(d)||'Количество, шт.'" :placeholder="partAuto(d)?'авто':''"
                          :value="selNode.door_parts[d.k].qty || (partAuto(d)?'':d.q)" @change="setDoorPart(d,'qty',$event.target.value)">
                        <button v-if="!dealer && !orderLocked && canCatalog" type="button" class="icon-btn icon-btn--xs" :title="'Новый товар: '+d.t" @click="openNewGood({mode:'door',d})">＋</button>
                      </div>
                      <small class="hw-choice-status" v-if="aluKits && selNode.hw_kit_id===-1">По позициям: проверьте наличие всех деталей комплекта.</small>
                      <small class="hw-choice-status" v-if="!aluKits">Авто — по правилам выбранного набора. Ручной выбор заменяет соответствующий узел; артикулы ПВХ должны быть отмечены в справочнике.</small>
                      <p v-if="hwChoiceNote" role="status" class="hw-choice-note">{{hwChoiceNote}}</p>
                    </div>
                    <div v-if="!aluKits && optGroups.length" class="hw-choice-list">
                      <strong class="hw-choice-section">Опции</strong>
                      <HardwareChoice v-for="grp in optGroups" :list="isDoor(selNode.sash)" :key="grp.name" :label="grp.name" :options="optionChoices(grp)" :model-value="optionValue(grp)" :multiple="grp.choice!=='one'" :disabled="orderLocked" @pick="pickOption(grp,$event)"/>
                    </div>
                    <details class="cm-det hwp-sec" v-if="sashHwParams.length" :open="cmOpen.par" @toggle="cmOpen.par=$event.target.open">
                      <summary><b>Комплектация набора</b> <small class="muted">· {{catalog.hardware.find(h=>h.id===sashHwId)?.name}}</small>
                        <router-link v-if="canCatalog" :to="'/hw-kits/'+sashHwId" class="btn btn--ghost btn--xs cm-det__set" title="Настроить набор" @click.stop>⚙</router-link>
                      </summary>
                      <small v-if="busy || stale" class="hw-choice-status" role="status">Пересчитывается — параметры будут доступны после расчёта.</small>
                      <HardwareChoice v-for="p in sashHwParams" :list="isDoor(selNode.sash)" :key="p.code" :label="p.name.split(' (')[0]" :options="paramChoices(p)" :model-value="selNode.hw_params?.[p.code] ?? ''"
                        :disabled="orderLocked || busy || stale" @pick="pickParam(p,$event)"/>
                    </details>
                  </template>
                </template>

                <details class="cm-det qc-kit" v-if="selCell.hw_kit && multi.length <= 1 && !dealer && !hardwareDisabledAll && !selNode.no_hw" :open="cmOpen.kit" @toggle="cmOpen.kit = $event.target.open">
                  <summary><b>Детали фурнитуры</b> <small class="muted">· {{ selCell.hw_kit.items.length }} шт · фальц {{ selCell.hw_kit.w }}×{{ selCell.hw_kit.h }} мм · ≈ {{ selCell.hw_kit.kg }} кг<template v-if="selNode.hw_edit"> · <b class="cm-det__ed">изменено</b></template></small></summary>
                  <GripPanel :key="selCell.path" v-if="selCell.hw_kit.grip" :kit="selCell.hw_kit" :locked="orderLocked" @change="selNode.gripOffset=$event"/>
                  <TransomPanel v-if="selCell.hw_kit.transom" :kit="selCell.hw_kit" :locked="orderLocked" @change="selNode.transom={...selNode.transom,...$event}"/>
                  <div v-if="isDoor(selNode.sash) && selCell.hw_kit.items.length" class="door-kit-list">
                    <span>Деталь</span><span>Артикул</span><span>Кол.</span>
                    <template v-for="(it,i) in selCell.hw_kit.items" :key="i"><span>{{it.name}}</span><span>{{it.sku || 'Не задан'}}</span><span>{{it.qty}} {{it.unit}}</span></template>
                  </div>
                  <div class="kit-open">
                    <button type="button" class="btn btn--ghost btn--sm" @click="openHwStruct()" title="Состав комплекта этой створки: заменить, убрать или добавить деталь">▤ Структура фурнитуры · {{ selCell.hw_kit.items.length }} дет.</button>
                    <small v-if="selNode.hw_edit" class="muted">Состав изменён вручную</small>
                  </div>
                </details>
              </template>

              <!-- Стекло: закалка, плёнки, аргон… -->
              <template v-else-if="cmTabNow === 'glass'">
                <div class="opt-cards opt-cards--chips">
                  <button v-for="o in catalog.glass_options" :key="o.id" type="button" class="opt-card" :class="{ 'is-on': effGlassOpts.includes(o.id) }" @click="toggleGlassOpt(o)" :title="o.name + (o.descr ? '\\n' + o.descr : '')">
                    <span class="opt-card__icon" v-html="glassOptIcon(o)"></span>
                    <span class="opt-card__body"><b>{{ o.name }}</b><small v-if="o.descr" class="opt-card__d">{{ o.descr }}</small></span>
                  </button>
                </div>
                <div v-if="catalog.glass_bars?.length" class="bars-box">
                  <button type="button" class="btn btn--sm" title="Раскладка в стеклопакете или фальш-переплёт: цвет, узор (крест, сетка, рамка), выравнивание по изделию" @click="openBars(false)">▦ Раскладка…</button>
                  <span class="muted small">{{ barsSummary(selNode) }}</span>
                </div>
              </template>

              <!-- Импост внутри створки -->
              <template v-else-if="cmTabNow === 'inner'">
                <div class="btn-row btn-row--xs" v-if="!selNode.inner">
                  <button class="btn btn--ghost btn--xs" @click="addInner('h')">═ Горизонтальный</button>
                  <button class="btn btn--ghost btn--xs" @click="addInner('v')">‖ Вертикальный</button>
                </div>
                <template v-else>
                  <p class="inner-origin">Части наследуют заполнение створки. {{selNode.inner.split==='h'?'«Низ» — от нижней кромки светового проёма створки до оси импоста. Справа на чертеже — от низа рамы или соседней оси.':'От края светового проёма створки до оси импоста.'}} Размер заполнения включает заход под штапик.</p>
              <div v-for="(part, i) in selNode.inner.children" :key="i" class="inner-part">
                    <b>{{ innerLabel(i) }}</b>
                    <fill-select :value="part.glass_id" :glass="glassList" :range="glassRange(selected)" @pick="(v) => (part.glass_id = v)"/>
                  </div>
                  <button class="btn btn--ghost btn--xs" @click="delete selNode.inner">Убрать импост</button>
                </template>
              </template>
            </div>
          </div>
        </div>
      </section>

      <!-- Вид, команды, свойства выбранного элемента и сохранение -->
      <aside class="panel panel--compact ctor-side" :class="{ 'panel--notips': !vis.tips, 'qc-compact-tools': toolPrefs.compact }">
        <header v-if="!c.item" class="qf-selection" aria-live="polite">
          <template v-if="selMullion"><div class="cell-head"><b>{{isFacadeSystem ? (selMullion.m.dir==='v'?'Стойка':'Ригель') : (selMullion.m.dir==='v'?'Импост вертикальный':'Импост горизонтальный')}}</b><span class="muted small">L = {{ selMullion.m.len }} мм</span></div></template>
          <template v-else-if="selCell && selNode"><template v-if="multiSel">
            <div class="cell-head">
              <b>Выбрано ячеек: {{ multiSel.n }}</b>
              <button type="button" class="many-tgl" :class="{ 'is-on': manyMode }" @click="manyMode = !manyMode"
                      title="Щелчок по ячейке добавляет или убирает её (то же — Ctrl/Shift+щелчок)">⊞ несколько</button>
            </div>
            <div class="multi-chips">
              <button v-for="x in multiSel.list" :key="x.path" type="button" class="multi-chip" :title="'Убрать ' + x.label + ' из выбранных'" @click="select(x.path, { add: true })">{{ x.label }}<i aria-hidden="true">✕</i></button>
              <button type="button" class="link-btn link-btn--muted" title="Оставить одну ячейку" @click="multi = []; manyMode = false">сбросить</button>
            </div>
            <p class="muted small sel-note">Всё ниже меняется во всех выбранных ячейках.</p>
          </template>
          <template v-else>
            <div class="cell-head">
              <b>{{ selCell.sash ? (isDoor(selCell.type) ? 'Дверь Д' : 'Створка С') + selCell.sash.n : selCell.void ? 'Свободный проём' : 'Глухая часть' }}</b>
              <span class="cell-head__r">
                <span class="muted small" title="Световой проём ячейки, мм">Проём · {{ Math.round(selCell.light.w) }}×{{ Math.round(selCell.light.h) }} мм</span>
                <button type="button" class="many-tgl" :class="{ 'is-on': manyMode }" @click="manyMode = !manyMode"
                        title="Выбрать несколько ячеек: щелчок по ячейке добавляет или убирает её (то же — Ctrl/Shift+щелчок). Изменения — во всех выбранных">⊞ несколько</button>
              </span>
            </div>
            <p v-if="cellDims" class="muted small cell-dims">{{ cellDims }}</p>
          </template></template>
          <div v-else class="cell-head"><b>{{ selected==='*' ? 'Всё изделие' : 'Выбранная часть' }}</b><span v-if="selected==='*'">{{c.width}} × {{c.height}} мм</span></div>
        </header>
        <section v-if="photo && stripOn && !c.item && result && !orderLocked && filmRows.length" class="wp-finish" aria-label="Отделка окна">
            <div class="wp-finish__title"><strong>Отделка окна</strong><button type="button" title="Все настройки цвета" aria-label="Настройки цвета" @click.stop="pop=pop==='color'?'':'color'"><i v-html="quickIcons.settings"></i></button></div>
            <div class="wp-finish__side" role="group" aria-label="Сторона ламинации">
              <button v-for="s in ['in','out','both']" type="button" :key="s" @click="pickFinishSide(s)" :aria-pressed="finishSide===s">{{s==='both'?'Обе':s==='in'?'Внутри':'Снаружи'}}</button>
            </div>
            <div class="wp-palette" role="group" aria-label="Примерка цвета">
              <button v-for="f in filmRows" :key="f.id" type="button" :aria-pressed="(trialFilm||currentFinish)?.id===f.id" :title="f.name" :aria-label="f.name" @click="trialColor=f.id; if(finishSide!=='both')view=finishSide">
                <i :class="{'is-wood':f.texture==='wood'}" :style="{backgroundColor:f.hex}"></i>
              </button>
            </div>
            <div class="wp-finish__name" role="status">{{trialFilm?.name || currentFinish?.name || colorSummary}}</div>
            <template v-if="trialFilm">
              <small>Примерка без изменения цены</small>
              <div class="wp-finish__apply"><button type="button" :disabled="busy||saving" @click="applyFinish">Применить</button><button type="button" @click="trialColor=null">Сбросить</button></div>
            </template>
          </section>
        <section v-if="!c.item" class="qc-tools" @focusin="toolFocus" @focusout="focusHint=null">
          <h3 class="qf-group">Действия с выбором</h3>
          <div role="group" aria-label="Действия с выбранной частью" class="qc-primary-grid">
            <button v-for="q in quickSet.main" :key="q.name" type="button"
              :title="q.tip" :aria-label="q.name" :aria-disabled="!!q.reason" :aria-pressed="q.on" @click.stop="useTool(q)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="q.d"/></svg><span>{{q.name}}</span>
            </button>
          </div>
          <div v-if="quickSet.pinned.length && drawer!=='more'" class="qc-pinned" role="group" aria-label="Закреплённые инструменты">
            <button v-for="q in quickSet.pinned" :key="q.name" type="button" :title="q.tip" :aria-label="q.name" :aria-disabled="!!q.reason" :aria-pressed="q.on" @click.stop="useTool(q)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="q.d"/></svg><span>{{q.name}}</span>
            </button>
          </div>
          <div v-if="sideNote" class="qc-side-note" role="status">{{sideNote}}</div>
        </section>
          <div class="qc-drawers" @keydown.esc.stop="closeDrawer">
          <div class="qc-fold-buttons">
            <button v-if="!c.item" type="button" aria-controls="qc-additional" :aria-expanded="drawer==='more'" @click="foldTools('more')">Ещё</button>
            <button type="button" aria-controls="qc-settings" :aria-expanded="drawer==='view'" @click="foldTools('view')">Настройки</button>
            <button v-if="!emptyOrder && c.item!=='mosq'" title="Анимация узлов" type="button" :aria-pressed="kitVisible" aria-label="WinProplex Kit — анимация узлов" @click="kitVisible=!kitVisible">
              <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2L14 8 3 14Z" fill="currentColor"/></svg>
              Узлы
            </button>
          </div>
            <kit-motion v-if="kitVisible" :sys="curSys" :geo="geo" :cell="selCell" :c="c" :cuts="result?.cuts" :facade="isFacadeSystem" :door="isDoorSystem"
              :pending="!!(stale||busy||error||!result)" @close="kitVisible=false"/>
          <section v-if="!c.item && drawer==='more'" id="qc-additional" class="qc-tools qc-secondary" @focusin="toolFocus" @focusout="focusHint=null">
            <header class="qc-pin-head">
              <button type="button" :aria-pressed="pinMode" @click.stop="pinMode=!pinMode">{{pinMode?'Готово':'Закрепить'}} · {{toolPrefs.pins.length}}/3</button>
              <button v-if="pinMode&&toolPrefs.pins.length" type="button" @click.stop="toolPrefs.pins=[]">Снять все</button>
            </header>
            <small v-if="pinMode">Выберите до трёх команд. Повторный щелчок снимает закрепление.</small>
            <div role="group" aria-label="Дополнительные инструменты">
              <button v-for="q in quickSet.extra" :key="q.name" type="button" :title="pinMode?q.name:q.tip" :aria-label="(pinMode?'Закрепление · ':'')+q.name"
                 :disabled="pinMode&&toolPrefs.pins.length>=3&&!toolPrefs.pins.includes(q.name)"
                 :aria-disabled="pinMode?(toolPrefs.pins.length>=3&&!toolPrefs.pins.includes(q.name)):!!q.reason" :aria-pressed="pinMode?toolPrefs.pins.includes(q.name):q.on" @click.stop="pinMode?pinTool(q.name):useTool(q)">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="q.d"/></svg><span>{{toolPrefs.pins.includes(q.name)?'★ ':''}}{{q.name}}</span>
              </button>
            </div>
          </section>
          <teleport to="body"><div v-if="focusHint" class="qc-tool-tip" role="tooltip" :style="focusHint.style">{{focusHint.label}}</div></teleport>
          <template v-if="canCost && canCatalog && !dealer && !orderLocked">
            <dialog class="quick-prices" ref="quickPrices" @keydown.stop @cancel.prevent="closePrices">
              <div class="price-head"><b>Единый прайс</b><small>Цены меняются в общем справочнике</small>
               <button type="button" class="btn btn--sm" @click="closePrices">К расчёту ×</button>
              </div>
              <price-tree :jump="priceJump" v-if="pricesOpen" ref="editor" @saved="pricesDirty=true"/>
            </dialog>
          </template>
          <span v-if="refreshMsg" class="refresh-msg">{{ refreshMsg }}</span>
        <div id="qc-settings" v-show="drawer==='view' || pop==='vis'" class="stage__bar qc-view-settings show-tools" @focusin="toolFocus" @focusout="focusHint=null">
          <template v-if="!c.item">
          <button type="button" class="tool stage__locks" aria-label="Прижимы" :aria-pressed="showLocks" :class="{ 'is-active': showLocks }" @click="showLocks = !showLocks" :title="(showLocks ? 'Скрыть' : 'Показать') + ' прижимы — синие точки запорных цапф фурнитуры'"><span class="lock-dot"></span>{{ lockCount || '' }}</button>
          <!-- Для цеха: водоотводные / компенсационные отверстия и подкладки — на чертеже, в «3D», «Живом» и в задании цеху.
               Схемы — каталога PROPLEX (ПВХ); у алюминия свои пазы — вкладка «Обработка» под чертежом -->
          <span v-if="!isAluSystem" class="stage__grp" role="group" aria-label="Обработка ПВХ"><span class="qc-tool-name">ПВХ</span>
            <button type="button" class="tool stage__drill" :disabled="orderLocked" aria-label="Отверстия и подкладки" :aria-pressed="!!c.extras?.holes" :class="{ 'is-active': !!c.extras?.holes }" @click="toggleHoles"
                    :title="(c.extras?.holes ? 'Убрать' : 'Показать') + ' отверстия (дренаж, компенсация давления) и подкладки под стеклопакет — по каталогу PROPLEX; на чертеже число — мм от угла до паза, пунктир — отверстия с другой стороны'"><span class="drill-ico"></span><b v-if="holeCount" class="drill-n">{{ holeCount }}</b></button>
            <a class="tool tool--ico stage__doc" :href="DRILL_DOC" target="_blank" rel="noopener"
               :title="'Каталог PROPLEX: схемы отверстий и подкладок (выписка, PDF)' + (c.extras?.holes ? '' : ' — в изделии отверстия сейчас не показаны, включите «Отверстия»')" aria-label="Схемы отверстий"><span class="q-icon" v-html="quickIcons.doc"></span></a>
          </span>
          </template>
          <proplex-viewer v-if="!fullView && matBadge?.k==='pvc' && /про(плекс|plex)|proplex/i.test((curSys?.brand||'')+' '+matBadge.sys)" :system="curSys?.name" :cuts="result?.cuts" :bom="result?.bom"/>
          <span class="stage__sp"></span>
          <span v-if="c.size_mode === 'opening' && result?.geometry.opening" class="stage-note"
                :title="'Изделие = проём − монтажные зазоры (бок / верх / низ, мм)' + (c.addons?.length ? ' − доборы' : '')">
            <span class="stage-note__in">изделие <b>{{ result.geometry.width }}×{{ result.geometry.height }}</b> = проём − {{ result.geometry.opening.gap_side }}/{{ result.geometry.opening.gap_top }}/{{ result.geometry.opening.gap_bottom }}<template v-if="c.addons?.length"> − доборы</template></span></span>
          <button v-if="!orderLocked" type="button" class="tool tool--ico refresh-btn" :class="{ 'is-busy': refreshing }" :disabled="refreshing" @click="refreshAll" title="Обновить расчёт: заново загрузить цены и справочники и пересчитать изделие; изделие из заказа — пересчитать и сохранить все позиции заказа" aria-label="Обновить расчёт"><span class="q-icon" v-html="quickIcons.refresh"></span></button>
          <span class="stage__pops">
            <button type="button" class="tool tool--ico" :class="{ 'is-active': pop === 'vis' }" @click.stop="pop = pop === 'vis' ? '' : 'vis'" title="Настроить вид" aria-label="Настроить вид"><span class="q-icon" v-html="quickIcons.settings"></span></button>

            <div v-if="pop === 'vis'" class="stage-pop qc-vis-popup" @click.stop>

            <details class="drawing-hints"><summary>Как работать с чертежом</summary>
              <p v-if="canTrial"><button type="button" class="btn btn--ghost" :disabled="busy || stale || orderLocked || !!error" @click="pop=''; openTrial()">Сравнить параметры профиля</button><br>Показывает расход, раскрой и цену до и после изменения норм.</p>
              <ul>
                <li><kbd>щелчок</kbd> — выбрать ячейку, импост или раму; настройки — справа</li>
                <li><kbd>двойной щелчок</kbd> по ячейке — все настройки створки</li>
                <li><kbd>Ctrl</kbd> / <kbd>Shift</kbd> + щелчок — выбрать несколько</li>
                <li>Импост можно <b>тянуть</b>. Нажмите на размер для подсветки и ввода. ↧ и ↥ обозначают отступы рамы.</li>
                <li><kbd>правая кнопка</kbd> по раме — разделить на блоки</li>
                <li><kbd>Ctrl+Z</kbd> / <kbd>Ctrl+Y</kbd> — отменить / повторить</li>
                <li><kbd>Delete</kbd> — удалить выбранный импост или створку (створка станет глухой)</li>
              </ul>
            </details>


              <b>Показывать</b>
              <label class="check check--sm"><input type="checkbox" v-model="vis.articles"> Артикулы фурнитуры на чертеже</label>
              <label class="check check--sm" title="Полная ширина и высота створки"><input type="checkbox" v-model="vis.moreDims"> Размеры створок</label>
              <label class="check check--sm"><input type="checkbox" v-model="vis.tpl"> Шаблоны в шапке</label>
              <label class="check check--sm"><input type="checkbox" v-model="vis.legend"> Профиль и заполнения под чертежом</label>
              <label class="check check--sm"><input type="checkbox" v-model="vis.breakdown"> Разбивку цены</label>
              <label class="check check--sm"><input type="checkbox" v-model="vis.tips"> Пояснения в панели справа</label>
              <template v-if="!dealer"><span class="stage-pop__sub">Детали расчёта (кнопки в строке параметров)</span>
              <label v-for="tb in SPEC_TABS" :key="tb.k" class="check check--sm"><input type="checkbox" v-model="vis.tabs[tb.k]"> {{ tb.t }}</label></template>
              <small class="muted">Запоминается в этом браузере.</small>
            </div>
          </span>
        </div>
        </div>
        <!-- Заказ под замком: изделие можно смотреть и прикидывать, но не сохранять -->
          <div v-if="orderLocked" class="ctor-lock" role="status" :title="lockTitle">
            <ico n="lock" class="ctor-lock__ico"/>
            <div v-if="dealer" class="ctor-lock__txt"><b>Заказ уже отправлен</b> — изменения не сохранятся. Изделия в нём меняет менеджер завода.
              <router-link v-if="lockOrderId" :to="'/dealer/orders/' + lockOrderId">Открыть заказ</router-link></div>
            <div v-else class="ctor-lock__txt"><b>Заказ закрыт замком</b> — изменения не сохранятся.
              <router-link v-if="lockOrderId" :to="'/orders/' + lockOrderId">Снимите замок в заказе</router-link><template v-else>Снимите замок в заказе</template>
              <small v-if="savedItem">В заказе: <b>{{ money(savedItem.total) }}</b><template v-if="savedItem.qty > 1"> за {{ savedItem.qty }} шт</template></small></div>
          </div>
        <section popover="auto" id="quickPrice" aria-label="Цена изделия">
          <button type="button" popovertarget="quickPrice" popovertargetaction="hide" class="qc-price-close">Закрыть ×</button>
        <div v-if="result" ref="pricePanel" class="price-card" :class="{ 'is-stale': stale }" :aria-busy="stale ? 'true' : 'false'">
          <!-- Крупно — итог за все штуки (так он ляжет в заказ), мелко под ним — за 1 шт -->
          <strong>{{ strip[prodIdx]?.name || 'Выбранное изделие' }} · {{qtyNow}} шт.</strong>
          <div v-if="multiTotal" class="qf-total">Весь расчёт · {{multiTotal.n}} поз. · {{multiTotal.qty}} шт.
            <b>{{multiTotal.wait || multiTotal.miss ? 'Пересчёт…' : num(multiTotal.sum,2)+' ₸'}}</b>
          </div>
          <button v-if="problemIndex>=0" type="button" class="noprice-alert" @click="pricePanel.parentElement.hidePopover();switchProd(problemIndex)">Проверить · {{strip[problemIndex]?.name}}</button>
          <button v-if="priceProblem && !result.no_price?.length" class="noprice-alert" type="button" @click="pricePanel.parentElement.hidePopover();priceProblem.startsWith('Проверить состав') ? openReview() : fixIssue(priceProblem)">Расчёт неполный · {{priceProblem}}</button>
          <div class="price-card__main">
            <span>{{ dealer ? (qtyNow > 1 ? 'Ваша цена за ' + qtyNow + ' шт' : 'Ваша цена') : qtyNow > 1 ? 'Итого за ' + qtyNow + ' шт' : 'Цена' }}<i v-if="stale" class="calc-wait" title="Пересчитываем — цена и спецификация обновятся через мгновение">пересчёт</i></span>
            <b :title="qtyNow > 1 ? money(t.price) + ' × ' + qtyNow + ' шт' : null">{{ num(sumAll,2)+' ₸' }}</b>
          </div>
          <div v-if="qtyNow > 1" class="price-card__unit"><b>{{ num(t.price,2) }} ₸</b> за 1 шт</div>
          <!-- Дилер: цена для его клиента — его цена плюс его наценка (наценка — у заказа или его по умолчанию) -->
          <div v-if="dealer && t.retail_markup_pct > 0" class="price-card__retail" title="Цена для вашего клиента: ваша цена плюс ваша наценка. Наценку меняют в заказе">
            <span>Цена для клиента<small>наценка {{ num(t.retail_markup_pct) }}%</small></span><b>{{ money(retailAll) }}</b></div>
          <button v-if="result.no_price?.length" type="button" class="noprice-alert" @click="pricePanel.parentElement.hidePopover();showMissingPrice()"
                  :title="result.no_price.join('; ')">⚠ Не проставлены цены: {{ result.no_price.length }} поз. — цена занижена. Показать</button>
          <div class="price-card__sub">
            <template v-if="canCost"><span :title="qtyNow > 1 ? 'Себестоимость за ' + qtyNow + ' шт' : null">себест. <b>{{ money(costAll) }}</b></span><span v-if="markupMixed" :title="markupTitle">наценка ср. {{ num(t.markup_avg_pct) }}%</span></template><span>{{ money(t.price_m2) }}/м²</span>
            <span v-if="catalog.settings.show_weight" title="Масса изделия: профиль, армирование, стекло, фурнитура">≈ {{ num(t.weight_kg, 1) }} кг</span>
            <span v-if="t.ro && catalog.settings.show_thermal" :class="{ 'text-danger': t.ro_ok === false }" title="Оценка по площадям без краевой зоны. Подробно в разделе «Нагрузки и тепло»">R₀ без края {{ num(t.ro, 2) }}</span>
          </div>
          <!-- Одна строка: количество (− / +, пересчёт сразу при наборе), монтаж, наценка; на узкой карточке переносится -->
          <div class="price-card__ctl">
            <span v-if="!c.item && (!dealer || catalog.dealer?.install)" class="mount-tgl" :class="{ 'is-on': !!c.extras.install }">
              <label class="check check--sm" :title="c.extras.install ? 'Монтаж: ' + mountShort : 'Монтаж выключен. Откосы учитываются отдельно.'"><input type="checkbox" :checked="!!c.extras.install" @change="setInstall($event.target.checked)">Включить монтаж окна</label>
              <button type="button" class="mount-tgl__set" @click="pricePanel.parentElement.hidePopover();openMount()" aria-label="Настроить монтаж"
                      :title="(c.extras.install ? 'Монтаж: ' + mountShort + '. ' : '') + 'Настроить: стена, монтажный шов, доставка, кран, манипулятор, демонтаж…'"><ico n="sliders" class="mount-tgl__ico"/></button>
            </span>
            <label v-if="!dealer" class="pc-mk" :title="'Наценка на изделие (общая), %. Своя на стеклопакеты, сборку и монтаж — в «Разбивке цены»' + (objMarkup != null && !activeIn ? '. Пусто — наценка объектов ' + objMarkup + '%' : '')">Наценка<input type="number" inputmode="decimal" min="0" step="1" v-model.lazy.number="c.markup_pct" :placeholder="mkPh">%</label>
          </div>
          <div v-if="!c.item && !busy && !stale && vis.breakdown && mountInfo.detail && t.breakdown?.install?.price > 0" class="qf-mount-note">
            <strong>{{mountInfo.label}} · {{num(t.breakdown.install.price,2)}} ₸ за 1 шт.</strong>
            <span>{{mountInfo.label==='Откосы' && !c.extras.install ? 'Монтаж выключен. В сумму входят только откосы.' : 'Включено в цену · '+mountInfo.detail}}</span>
            <span v-if="canCost && t.markups?.install!=null">Наценка раздела {{num(t.markups.install)}}% уже учтена</span>
          </div>
          <!-- Изделие уже в заказе-объекте и без своей наценки: наценка объектов — только новым изделиям, его цена в заказе прежняя -->
          <p v-if="objMkSkipped" class="pc-objmk">Объект: наценка объектов {{ objMarkup }}% — для новых изделий. Это изделие сохранено по общей наценке{{ catalog.settings?.markup_pct != null ? ' ' + catalog.settings.markup_pct + '%' : '' }} — цена в заказе прежняя.
            <button v-if="!orderLocked" type="button" class="link-btn" title="Поставить изделию наценку объектов; сохраните — цена в заказе изменится" @click="applyObjMk">Применить {{ objMarkup }}%</button></p>
          <details v-if="vis.breakdown" class="fold fold--inner" :open="folds.breakdown" @toggle="folds.breakdown = $event.target.open">
            <summary>Разбивка цены<template v-if="canCost"> и наценка</template><small v-if="qtyNow > 1" class="muted">за 1 шт</small></summary>
            <div class="pb" v-if="t.breakdown">
              <small class="muted">Цены с учётом наценки за 1 шт. Округление до тенге с сохранением итога.</small>
              <div v-for="(label, key) in SECTIONS" :key="key" class="pb__row" v-show="t.breakdown[key]?.cost > 0 || t.breakdown[key]?.price > 0" :title="label">
                <div class="pb__top"><span class="pb__name"><i class="pb__dot" :class="'pb__dot--' + key"></i>{{ key==='install' ? mountInfo.label : SECTION_SHORT[key] }}</span><b>{{ money(displayTotals.price[key]) }}</b></div>
                <div class="pb__bar"><i :class="'pb__fill--' + key" :style="{ width: share(key) + '%' }"></i></div>
                <div class="pb__sub"><span v-if="canCost">себест. {{ money(displayTotals.cost[key]) }}</span>
                  <label v-if="canCost" class="pb__mk" :title="key === 'product' ? 'Наценка на изделие (общая), %' : 'Наценка на ' + SECTIONS[key].toLowerCase() + ', %. Пусто — ' + (catalog.settings.markups?.[key] != null ? 'из настроек' : 'как общая')">нац.
                    <input v-if="key === 'product'" type="number" min="0" step="1" v-model.lazy.number="c.markup_pct" :placeholder="mkPh">
                    <input v-else type="number" min="0" step="1" v-model.lazy.number="c['markup_' + key + '_pct']" :placeholder="markupDefault(key)">%</label>
                  <span :title="'Доля в цене изделия'">{{ num(share(key), 0) }}%</span></div>
              </div>
              <div v-if="!dealer && canCost" class="pb__foot">
                <div><span>Себестоимость материалов</span><b>{{ money(displayTotals.materials) }}</b></div>
                <div><span>Себестоимость работ</span><b>{{ money(displayTotals.labor) }}</b></div>
                <small v-if="canCost">себест. {{ money(t.cost) }} · наценка {{ markupMixed ? 'в среднем ' + num(t.markup_avg_pct) : num(t.markup_pct) }}% → цена {{ money(t.price) }}</small>
              </div>
            </div>
          </details>
        </div>
        </section>


        <!-- Отдельная сетка или стеклопакет: что входит -->
        <template v-if="c.item && result">
          <div class="cell-head"><b>{{ c.item === 'mosq' ? 'Москитная сетка' : 'Стеклопакет' }}</b><span class="muted small">{{ c.width }}×{{ c.height }}</span></div>
          <p v-if="c.item === 'mosq'" class="muted small sel-note">Отдельная сетка без окна: рамка, уголки, полотно, крепления и комплект системы.
            В задании цеха — в «Москитные сетки: раскрой и комплектация».</p>
          <p v-else class="muted small sel-note">Отдельный стеклопакет без окна: цена за м² (не меньше минимальной площади) и опции стекла.
            В задании цеха — в списке стеклопакетов.</p>
          <div v-if="c.item === 'glass' && catalog.glass_options?.length" class="item-opts">
            <span class="cm__label">Стекло: закалка и другое</span>
            <div v-if="catalog.glass_bars?.length" class="bars-box"><button type="button" class="btn btn--sm" @click="openBars(true)">▦ Раскладка…</button>
              <span class="muted small">{{ barsSummary(c) }}</span></div>
            <div class="opt-cards">
              <button v-for="o in catalog.glass_options" :key="o.id" type="button" class="opt-card" :class="{ 'is-on': (c.glass_opts || []).includes(o.id) }" @click="toggleGlassOpt(o, true)" :title="o.descr">
                <span class="opt-card__icon" v-html="glassOptIcon(o)"></span>
                <span class="opt-card__body"><b>{{ o.name }}</b><small>{{ o.descr }}</small></span>
              </button>
            </div>
          </div>
        </template>
        <!-- Выбрано изделие целиком -->
        <template v-else-if="selected === '*' && result">
          <div class="cell-head"><b>Изделие целиком</b><span class="muted small">{{ c.width }}×{{ c.height }}</span></div>
          <p class="muted small sel-note">Рама, {{ result.geometry.cells.length }} ячеек, {{ result.geometry.mullions.length }} импост(ов). Щёлкните по ячейке или импосту, чтобы настроить их.</p>
          <div class="cell-list">
            <button v-for="cell in result.geometry.cells" :key="cell.path" class="cell-chip" @click="select(cell.path)">
              <b>{{ cell.sash ? (isDoor(cell.type) ? 'Д' : 'С') + cell.sash.n : 'Глухая' }}</b>
              <small>{{ SASH_TYPES[cell.type] }}</small>
            </button>
          </div>
          <div class="tool-row">
            <button class="tool" @click="setAllHinges('l')" title="Все створки — петли слева">◧ все слева</button>
            <button class="tool" @click="setAllHinges('r')" title="Все створки — петли справа">все справа ◨</button>
          </div>
          <div class="units-box">
            <b>Составное изделие</b>
            <p class="muted small sel-note">Разделите изделие на блоки — у каждого своя рама, между ними соединитель. Всё считается: профиль соединителя, адаптеры, крепёж.</p>
            <template v-if="!c.root.join">
              <label class="units-row"><span>Соединитель</span>
                <select v-model.number="joinConn.article_id">
                  <option v-for="a in connectors" :key="a.id" :value="a.id">{{ connMeta(a).name }} · {{a.sku}}{{ cgap(a) ? ' (' + cgap(a) + ' мм)' : '' }}</option>
                </select></label>
              <SteelCheck :art="joinArt" :checked="steelOn(joinConn,joinArt)" :locked="orderLocked" @toggle="joinConn.steel=$event"/>
              <label class="units-row" v-if="takesAdapters(joinArt) && adapters.length"><span>Адаптеры</span>
                <b v-if="joinPair">{{joinPair.sku}} × 2</b><select v-else v-model.number="joinConn.adapter_id"><option disabled :value="0">Выберите пару</option>
                  <option v-for="a in adapters" :key="a.id" :value="a.id">{{ a.name }} × 2</option></select></label>
              <div class="tool-row">
                <button class="tool" @click="makeUnits('v', 2)" :disabled="!joinConn.article_id" title="Два блока рядом">▯▯ 2 блока</button>
                <button class="tool" @click="makeUnits('v', 3)" :disabled="!joinConn.article_id" title="Три блока рядом">▯▯▯ 3</button>
                <button class="tool" @click="makeUnits('h', 2)" :disabled="!joinConn.article_id || turnsBlocks(connectors.find((a) => a.id === joinConn.article_id))"
                        :title="turnsBlocks(connectors.find((a) => a.id === joinConn.article_id)) ? 'Эркер и угол ставятся только между блоками рядом' : 'Блок над блоком'">▭ над ▭</button>
              </div>
            </template>
            <p v-else class="muted small sel-note">Изделие из {{ c.root.children.length }} блоков. Щёлкните по соединителю на чертеже, чтобы сменить его, или по ячейке блока, чтобы настроить.</p>
          </div>
        </template>

        <!-- Выбран блок составного изделия -->
        <!-- Выбрано несколько блоков (Shift / Ctrl + щелчок по раме) -->
        <template v-else-if="selUnits">
          <div class="cell-head"><b>Блоков выбрано: {{ selUnits.list.length }}</b></div>
          <p class="muted small sel-note">Shift или Ctrl + щелчок по раме — добавить / убрать блок. Выравниваются блоки одного ряда; первый выбранный — образец.</p>
          <div class="align-tools">
            <span class="cm__label">Выровнять рамы</span>
            <div class="align-tools__btns" v-if="selUnits.J && selUnits.J.split === 'v'">
              <button type="button" class="tool" @click="alignUnits('top')" title="Верх всех рам — по самому высокому">⤒ по верху</button>
              <button type="button" class="tool" @click="alignUnits('bottom')" title="Низ всех рам — по самому низкому">⤓ по низу</button>
              <button type="button" class="tool" @click="alignUnits('mid')" title="Середины рам — как у первого">↕ по середине</button>
              <button type="button" class="tool" @click="alignUnits('size')" title="Высота — как у первого выбранного (низ на месте)">▯ высота как у первого</button>
              <button type="button" class="tool" @click="alignUnits('same')" title="Высота и положение — как у первого">⊙ как первый</button>
            </div>
            <div class="align-tools__btns" v-else>
              <button type="button" class="tool" @click="alignUnits('top')" title="Левый край — по самому левому">⇤ по левому</button>
              <button type="button" class="tool" @click="alignUnits('bottom')" title="Правый край — по самому правому">⇥ по правому</button>
              <button type="button" class="tool" @click="alignUnits('mid')" title="Середины — как у первого">↔ по середине</button>
              <button type="button" class="tool" @click="alignUnits('size')" title="Ширина — как у первого выбранного">▭ ширина как у первого</button>
              <button type="button" class="tool" @click="alignUnits('same')" title="Ширина и положение — как у первого">⊙ как первый</button>
            </div>
            <small v-if="!selUnits.same" class="pil-box__hint">Выбраны блоки из разных рядов — выровнять можно только блоки одного ряда.</small>
          </div>
        </template>
        <template v-else-if="selBlock">
          <div class="cell-head"><b>Блок {{ selBlock.n }}</b><span class="muted small">{{ Math.round(selBlock.f.w) }}×{{ Math.round(selBlock.f.h) }} мм</span></div>
          <p class="muted small sel-note">Тяните за край рамы этого блока: сверху/снизу (или слева/справа у блоков «один над другим») меняется только этот блок — блоки могут быть разной высоты. Вдоль деления двигается граница с соседним блоком.</p>
          <label class="units-row"><span>Система</span>
            <select :value="blockNode?.system_id || ''" @change="setBlockSystem(+$event.target.value || null)">
              <option value="">{{curSys?.name}} · {{curSys?.depth_mm}} мм (изделие)</option>
              <optgroup v-for="g in blockGroups" :key="g.label" :label="g.label"><option v-for="s in g.list" :key="s.id" :value="s.id">{{ s.name }} · {{ s.depth_mm }} мм, {{ sysTag(s) }}</option></optgroup>
            </select></label>
          <!-- Доборы и подоконник только этого блока -->
          <div class="blk-extra">
            <span class="cm__label">Доборы блока</span>
            <div v-for="(a, k) in blockAddons" :key="k" class="blk-add">
              <span>{{ SIDE_NAMES[a.a.side] }}</span>
              <select :value="a.a.article_id" @change="a.a.article_id = +$event.target.value; delete a.a.steel">
                <option v-for="o in plainAddons" :key="o.id" :value="o.id">{{ o.name }}{{ +o.addon_size ? ' · ' + o.addon_size + ' мм' : '' }}</option>
              </select>
              <button class="icon-btn icon-btn--danger icon-btn--xs" title="Убрать" @click="removeBlockAddon(a.i)">✕</button>
              <SteelCheck :art="addonArt(a.a)" :checked="steelOn(a.a,addonArt(a.a))" :locked="orderLocked" @toggle="a.a.steel=$event"/>
            </div>
            <div class="blk-sides">
              <button v-for="sd in ['bottom', 'top', 'left', 'right']" :key="sd" type="button" class="chip" @click="addBlockAddon(sd)">+ {{ SIDE_NAMES[sd] }}</button>
            </div>
            <span class="cm__label">Подоконник и отлив блока, глубина мм</span>
            <div class="blk-sill">
              <label>подоконник <input type="number" step="50" min="0" :value="blockSill.sill_depth || ''" placeholder="нет" @change="setBlockSill('sill_depth', $event.target.value)"></label>
              <label>отлив <input type="number" step="10" min="0" :value="blockSill.drip_depth || ''" placeholder="нет" @change="setBlockSill('drip_depth', $event.target.value)"></label>
            </div>
            <small class="muted">Только под этим блоком (например, под окном рядом с балконной дверью). Общие доборы и подоконник — в левой панели.</small>
          </div>
          <div class="tool-row">
            <button class="tool" @click="resetBlock" title="Блок снова на весь пролёт">↕ На весь пролёт</button>
            <button class="tool" @click="select('*')">▭ Всё изделие</button>
          </div>
        </template>

        <!-- Выбран соединитель блоков -->
        <template v-else-if="selJoint">
          <button v-if="isAluSystem" class="btn btn--sm" @click="jointModal=true">Профиль и крепления стыка</button>
          <div class="cell-head"><b>Соединитель блоков</b><span class="muted small">{{ selJoint.g.w > selJoint.g.h ? 'гориз.' : 'верт.' }} · L = {{ Math.round(selJoint.g.dir === 'v' ? selJoint.g.h : selJoint.g.w) }} мм</span></div>
          <label class="units-row"><span>Вид</span>
            <select :value="selJoint.conn.article_id" @change="setConn('article_id', +$event.target.value)">
              <option v-if="!selJointArt" disabled :value="selJoint.conn.article_id">Выберите соединитель</option>
              <optgroup v-for="(list, kind) in connectorGroups" :key="kind" :label="CONN_LABELS[kind] || kind">
                <option v-for="a in list" :key="a.id" :value="a.id">{{ connMeta(a).name }} · {{a.sku}}{{ cgap(a) ? ' (' + cgap(a) + ' мм)' : '' }}</option>
              </optgroup>
            </select></label>
          <SteelCheck :art="selJointArt" :checked="steelOn(selJoint.conn,selJointArt)" :locked="orderLocked" @toggle="selJoint.conn.steel=$event"/>
              <label class="units-row" v-if="takesAdapters(selJointArt) && adapters.length"><span>Адаптеры</span>
            <b v-if="jointPair">{{jointPair.sku}} × 2</b><select v-else :value="selJoint.conn.adapter_id || 0" @change="setConn('adapter_id', +$event.target.value)"><option disabled :value="0">Выберите пару</option>
              <option v-for="a in adapters" :key="a.id" :value="a.id">{{ a.name }} × 2</option></select></label>
          <label class="units-row" v-if="['bay', 'corner'].includes(selJointKind) || selJointAxial"><span>Угол, °</span>
            <input type="number" :min="selJoint.g.sku==='PR 5.056'?85:90" max="180" step="5" :value="selJoint.conn.angle || (selJointKind === 'corner' ? 90 : selJointKind === 'bay' ? 135 : 180)" @change="setConn('angle', +$event.target.value)"></label>
          <label class="units-row" v-if="jointH?.asymmetric"><span>Толстая сторона</span>
                <select aria-label="Толстая сторона Н-профиля" :value="jointH.flip?'out':'in'" @change="setConn('flip',$event.target.value==='out')">
                  <option value="out">Наружу · улица</option><option value="in">Внутрь · помещение</option></select></label>
          <p class="muted small sel-note" v-if="jointH?.asymmetric">{{jointH.lam}}</p>
          <label class="units-row" v-if="selJointAxial"><span>Размер</span>
            <select :value="selJoint.conn.measure || 'out'" @change="setConn('measure', $event.target.value)">
              <option v-for="m in MEASURES" :key="m.v" :value="m.v">{{ m.t }}</option></select></label>
          <p class="muted small sel-note" v-if="selJointAxial">Зазор между рамами {{ Math.round(selJoint.g.dir === 'v' ? selJoint.g.w : selJoint.g.h) }} мм — по каталогу, от угла и контура замера.</p>
          <div class="tool-row">
            <button class="tool tool--danger" @click="unjoin" title="Оставить один блок">✕ Убрать деление на блоки</button>
          </div>
        </template>

        <!-- Выбрано одно заполнение створки (дверь: стекло сверху, панель снизу) -->
        <template v-else-if="selPart">
          <div class="cell-head"><b>Заполнение {{ selPart.k + 1 }} из {{ selPart.count }}</b><span class="muted small">{{ selPart.label }} · {{ Math.round(selPart.p.rect.w) }}×{{ Math.round(selPart.p.rect.h) }}</span></div>
          <label class="units-row"><span>Заполнение</span>
            <fill-select :value="selPart.child.glass_id" :glass="glassList" :range="glassRange(selPart.path)" @pick="(v) => (selPart.child.glass_id = v)"/></label>
          <p class="muted small sel-note">Меняется только это заполнение. «Как у изделия» — заполнение изделия.</p>
          <div class="tool-row"><button class="tool" @click="select(selPart.path)">← Вся створка</button></div>
        </template>

        <!-- Выбран импост внутри створки -->
        <!-- Выбран штульп -->
        <template v-else-if="selShtulp">
          <div class="cell-head"><b>Штульп</b><span class="muted small">{{ selShtulp.face ? 'лицо ' + selShtulp.face : '' }}{{ selShtulp.len ? ' · L ' + selShtulp.len + ' мм' : '' }}</span></div>
          <p class="muted small sel-note">Профиль стоит на пассивной створке. Широкая сторона видна со стороны проёма, со стороны наплыва створок — узкая полоска.</p>
          <div class="side-pick">
            <span class="muted small">С ручкой (активная):</span>
            <div class="seg seg--xs">
              <button type="button" :class="{ 'is-active': selShtulp.active === 0 }" @click="setShtulpActive(selShtulp.node, 0)">◧ левая</button>
              <button type="button" :class="{ 'is-active': selShtulp.active === 1 }" @click="setShtulpActive(selShtulp.node, 1)">правая ◨</button>
            </div>
          </div>
          <div v-if="selShtulp.leaves.length" class="mullion-pos">
            <label v-for="leaf in selShtulp.leaves" :key="leaf.i" :title="'Ширина створки; ось штульпа сдвигается, вторая створка меняется на столько же'">{{ leaf.side }} створка{{ leaf.passive ? ' (пассивная)' : '' }}, мм
              <input type="number" step="1" :value="leaf.width" :disabled="orderLocked" @focus="$event.target.select()" @keydown.enter.prevent="$event.target.blur()" @change="setLeafWidth(leaf, $event.target)"></label>
          </div>
          <div class="tool-row">
            <button v-for="leaf in selShtulp.leaves" :key="'go' + leaf.i" class="tool" @click="pickPane(leaf.path)" :title="'Выбрать створку: открывание, заполнение, фурнитура'">{{ leaf.i ? 'Правая ▸' : '◂ Левая' }}</button>
            <button class="tool tool--danger" :disabled="orderLocked" @click="shtulpToMullion" title="Между створками снова будет импост; створки остаются">Импост вместо штульпа</button>
          </div>
        </template>
        <template v-else-if="selInner && !multiInfo">
          <div class="cell-head"><b>Импост в створке {{ selInner.m.dir === 'v' ? 'вертикальный' : 'горизонтальный' }}</b><span class="muted small">{{ selInner.cellLabel }}</span></div>
          <div class="mullion-pos">
            <label>{{ selInner.m.dir === 'v' ? 'Слева' : 'Сверху' }}, мм <input type="number" step="5" :value="selInner.s1" @change="setInnerPart($event.target.value)"></label>
            <label>{{ selInner.m.dir === 'v' ? 'Справа' : 'Снизу' }}, мм <input type="number" :value="selInner.s2" disabled></label>
          </div>
          <div class="tool-row"><button class="tool" @click="centerInner" title="Две соседние части — поровну">{{ selInner.m.dir === 'v' ? '⇔' : '⇕' }} Поровну</button>
            <button v-if="selInner.cell.inner_mullions.length > 1" class="tool" @click="equalizeInner(selInner.cell.path)" title="Все части заполнения — одинаковые">все поровну</button>
            <button class="tool tool--danger" @click="removeInner" title="Убрать этот импост в створке">✕ Убрать</button></div>
          <div v-if="selInner.m.dir === 'h' && alignTargets.length" class="align-box">
            <span class="cm__label">Выровнять по уровню</span>
            <select @change="alignTo(+$event.target.value); $event.target.value = ''">
              <option value="">— стекло соседнего блока —</option>
              <option v-for="(t, k) in alignTargets" :key="k" :value="k">{{ t.label }}</option>
            </select>
            <small class="muted">Импост сдвинется так, чтобы край стекла (штапик) встал в одну линию с выбранным</small>
          </div>
        </template>

        <!-- Выбрано несколько импостов (Shift / Ctrl + щелчок) -->
        <template v-else-if="multiInfo">
          <div class="cell-head"><b>Импостов выбрано: {{ multiInfo.n }}</b><span class="muted small">{{ multiInfo.dir === 'h' ? 'горизонтальные' : multiInfo.dir === 'v' ? 'вертикальные' : 'разные' }}</span></div>
          <p class="muted small sel-note">Зажмите невыбранный импост и проведите по другим. Shift/Ctrl — добавить к выбору. Тяните выбранный или измените размер на чертеже — группа сдвинется вместе.</p>
          <!-- Положение — отдельно для горизонтальных (от низа, вверх/вниз) и вертикальных (от края, вправо/влево): двигаются все выбранные вместе -->
          <div v-for="g in multiInfo.groups" :key="g.dir" class="mullion-pos mullion-pos--grp">
            <span v-if="multiInfo.dir === 'mix'" class="mullion-pos__t">{{ g.dir === 'h' ? 'Горизонтальные' : 'Вертикальные' }} · {{ g.n }}</span>
            <div v-if="g.levels.length>1" class="mullion-levels" aria-label="Размеры выбранных импостов"><div class="mullion-levels__head"><span>Импост</span><span>{{g.dir==='h'?'От низа, мм':'От левого края, мм'}}</span><span>Секции, мм</span></div><div v-for="row in g.rows" :key="row.key"><span>№ {{row.n}}</span><b>{{row.level}}</b><span>{{Math.round(row.s1)}} / {{Math.round(row.s2)}}</span></div></div>
            <label :title="g.dir === 'v' ? 'Ось от левого края изделия, мм. Импосты одного ряда сдвигаются вместе, сохраняя расстояние между собой' : 'Ось от низа изделия, мм. Импосты одного ряда сдвигаются вместе, сохраняя расстояние между собой'">{{ g.dir === 'v' ? 'От левого края' : 'От низа' }}, мм
              <input type="number" step="5" :value="g.level ?? ''" :placeholder="g.levels.join(' / ')" @change="setMultiLevel($event.target.value, g.dir); $event.target.value = multiInfo?.groups.find((x) => x.dir === g.dir)?.level ?? ''"></label>
            <label :title="g.dir === 'v' ? 'Сдвинуть все выбранные вертикальные: плюс — вправо, минус — влево' : 'Сдвинуть все выбранные горизонтальные: плюс — вверх, минус — вниз'">{{ g.dir === 'v' ? 'Вправо +/влево −' : 'Вверх +/вниз −' }}
              <input type="number" step="5" placeholder="±50" @change="shiftMulti($event.target.value, g.dir); $event.target.value = ''"></label>
          </div>
          <div class="align-tools">
            <span class="cm__label">Выровнять в один уровень</span>
            <div class="align-tools__btns">
              <button type="button" class="tool" @click="alignMulti('first')" title="Все — на уровень импоста, выбранного первым">⊙ по первому</button>
              <template v-if="multiInfo.dir !== 'v'">
                <button type="button" class="tool" @click="alignMulti('max')" title="Горизонтальные — по самому верхнему">⤒ по верхнему</button>
                <button type="button" class="tool" @click="alignMulti('min')" title="Горизонтальные — по самому нижнему">⤓ по нижнему</button>
              </template>
              <template v-if="multiInfo.dir !== 'h'">
                <button type="button" class="tool" @click="alignMulti('min')" title="Вертикальные — по самому левому">⇤ по левому</button>
                <button type="button" class="tool" @click="alignMulti('max')" title="Вертикальные — по самому правому">⇥ по правому</button>
              </template>
              <button type="button" class="tool" @click="alignMulti('mid')" title="Все — на середину между крайними">↔ по середине</button>
            </div>
            <small v-if="multiInfo.dir === 'mix'" class="muted">Выбраны и горизонтальные, и вертикальные — каждые выравниваются между собой.</small>
          </div>
          <p class="muted small">{{ multiInfo.level !== null ? 'Все на одном уровне: ' + multiInfo.level + ' мм' : 'Уровни сейчас: ' + multiInfo.levels.join(', ') + ' мм — впишите один, чтобы выровнять' }}</p>
        </template>
        <!-- Выбран импост -->
        <template v-else-if="selMullion">
          <p class="muted small sel-note">Положение можно задать числом или перетащить импост на чертеже (шаг 5 мм).</p>
          <div class="mullion-pos mullion-pos--3">
            <label>{{ selMullion.m.dir === 'v' ? 'Слева' : 'Сверху' }}, мм <input type="number" step="5" :value="selMullion.s1" @change="setMullionPart($event.target.value); $event.target.value = selMullion?.s1 ?? ''"></label>
            <label>{{ selMullion.m.dir === 'v' ? 'Справа' : 'Снизу' }}, мм <input type="number" step="5" :value="selMullion.s2" @change="setMullionPart(selMullion.s1 + selMullion.s2 - Math.round(+$event.target.value)); $event.target.value = selMullion?.s2 ?? ''"></label>
            <label :title="selMullion.m.dir === 'v' ? 'Ось импоста от левого края изделия, мм' : 'Ось импоста от низа изделия, мм'">{{ selMullion.m.dir === 'v' ? 'От края' : 'От низа' }}, мм
              <input type="number" step="5" :value="levelOf(selMullion.m)" @change="setMullionLevel($event.target.value)"></label>
          </div>
          <div class="tool-row tool-row--xs">
            <button class="tool" @click="centerMullion" title="Две соседние части — поровну (импост посередине)">{{ selMullion.m.dir === 'v' ? '⇔' : '⇕' }} Поровну</button>
            <button class="tool tool--danger" @click="removeMullion" title="Убрать этот импост (клавиша Delete)">✕ Убрать</button>
          </div>
          <div class="tool-row tool-row--xs" v-if="!selMullion.node.join">
            <button class="tool" @click="addPart(selMullion.node)" title="Ещё один импост в этом ряду — все части станут одинаковыми">＋ ещё импост</button>
            <button class="tool" @click="equalizeParts(selMullion.node)" :title="'Все ' + selMullion.node.children.length + ' части ряда — одинаковые'">{{ selMullion.m.dir === 'v' ? '⇔' : '⇕' }} все поровну</button>
            <button v-if="shtulpPossible(selMullion.node)" class="tool" :disabled="shtulpBlocked(selMullion.node)" @click="makeShtulp(selMullion.node)"
                    :title="shtulpBlocked(selMullion.node) ? 'Штульп не разрешён этой системе — «Профильные системы → Открывания»'
                      : 'Убрать импост: две створки сходятся на штульпе. Пассивная — со штульпом и задвижками, ручка — на активной. Глухие части станут створками'">⇄ Штульп вместо импоста</button>
          </div>
          <!-- Пилястра: усиление импоста снаружи (профиль + металл), ламинация — по наружному цвету -->
          <div class="pil-box">
            <span class="cm__label">Пилястра — усиление снаружи</span>
            <select :value="selMullion.pil || ''" @change="setPilaster($event.target.value)">
              <option value="">— без пилястры —</option>
              <option v-for="a in pilasterOpts" :key="a.id" :value="a.id">{{ a.name }}</option>
            </select>
            <small v-if="selMullion.m.pilaster" class="muted">Профиль {{ selMullion.m.pilaster.w }}×{{ selMullion.m.pilaster.d }} мм, L = {{ selMullion.m.pilaster.len }} мм{{ selMullion.m.pilaster.metal ? ', металл ' + selMullion.m.pilaster.metal : '' }} · снаружи, ламинация — по цвету снаружи</small>
            <small v-else-if="pilasterFrom && selMullion.m.len >= pilasterFrom" class="pil-box__hint">⚠ Импост длиннее {{ pilasterFrom }} мм — рекомендуется пилястра</small>
            <small v-else class="muted">Ставится снаружи вдоль всей линии этого импоста — от края до края изделия; внутри — металл.</small>
          </div>
          <div v-if="selMullion.m.dir === 'h' && alignTargets.length" class="align-box">
            <span class="cm__label">Выровнять по уровню</span>
            <select @change="alignTo(+$event.target.value); $event.target.value = ''">
              <option value="">— стекло соседнего блока —</option>
              <option v-for="(t, k) in alignTargets" :key="k" :value="k">{{ t.label }}</option>
            </select>
            <small class="muted">Импост сдвинется так, чтобы край стекла (штапик) встал в одну линию с выбранным</small>
          </div>
        </template>

        <template v-else-if="selCell && selNode">
          <!-- Несколько ячеек (Ctrl/Shift+щелчок или «⊞ несколько»): открывание, заполнение, галочки и импосты — во всех выбранных -->
          <div v-if="sashBase==='awning'" class="awning-info">Низ наружу · ручка внизу изнутри · 2 боковые ножницы.
            <a href="https://ftt.roto-frank.com/int-en/products/details/roto-fs-kempton/" target="_blank" rel="noopener">Roto FS Kempton ↗</a>
          </div>
          <h3 class="qf-group">Открывание</h3>
          <div class="sash-pick" :class="{ 'sash-pick--many': openKinds.length > 5 }" title="Тип открывания">
            <button v-for="o in openKinds" :key="o.base" type="button" class="sash-pick__btn" :class="{ 'is-active': sashBase === o.base }" :title="o.title" @click="setSashAll(o.base)">
              <svg viewBox="0 0 30 36" class="sash-ico"><rect x="2" y="2" width="26" height="32" rx="1.5"/><path :d="o.icon(sashSide)"/></svg>
              <span>{{ o.label }}</span>
            </button>
          </div>
          <div class="side-pick sash-cap">
            <span class="small"><b>{{ sashKindTitle }}</b></span>
            <div v-if="sashHasSide" class="seg seg--xs" :title="(sashBase === 'slide' ? 'Куда сдвигается' : 'Где петли') + ' — вид изнутри'">
              <button type="button" :class="{ 'is-active': sashSideShown === 'l' }" @click="setSideAll('l')">◧ слева</button>
              <button type="button" :class="{ 'is-active': sashSideShown === 'r' }" @click="setSideAll('r')">справа ◨</button>
            </div>
          </div>
          <!-- Деление импостом: кнопки делят ячейку; ниже — ряды импостов: ＋ ещё импост, ⇔ / ⇕ поровну, ✕ убрать (размеры частей — на чертеже) -->
          <div v-if="!multiSel && splitRows.some(r=>!r.node.join)" class="insp-sec split-sec">
            <span class="insp-sec__t split-sec__t">{{isFacadeSystem?'Деление поля':'Импост'}}
              <i class="split-sec__q" title="Деление — на панели инструментов выше. Здесь — ряды импостов: ⇔ / ⇕ — все части поровну (импосты симметрично), ＋ — ещё импост, ✕ — убрать. Размер части — щелчком по размеру на чертеже. Импост точно в нужном месте — правой кнопкой по чертежу → «Импост в этой точке». Импост можно тянуть мышью или выбрать щелчком и задать положение числом; выбранный импост удаляется клавишей Delete.">?</i></span>



            <div v-for="row in (multiSel ? [] : splitRows)" :key="row.dir" class="split-parts split-parts--tools" v-show="!row.node.join">
              <span class="split-parts__t" :title="'Размеры частей — числом прямо на чертеже (щелчок по размеру)'">{{ row.dir === 'v' ? 'Вертикальные' : 'Горизонтальные' }} <small class="muted">· {{ (row.node.sizes?.length||row.node.children.length) }} {{ (row.node.sizes?.length||row.node.children.length) < 5 ? 'части' : 'частей' }}</small></span>
              <span class="split-parts__tools">
                <button type="button" class="tool tool--ico tool--xs" @click="addPart(row.node)" :title="'＋ импост: ещё один ' + (row.dir === 'v' ? 'вертикальный' : 'горизонтальный') + ' импост в этом ряду, части — поровну'">＋</button>
                <button type="button" class="tool tool--ico tool--xs" :class="{ 'is-active': isEven(row.node) }" @click="equalizeParts(row.node)"
                        :title="isEven(row.node) ? 'Части уже одинаковые' : (row.dir === 'v' ? '⇔ поровну по ширине' : '⇕ поровну по высоте') + ': все части этого ряда — одинаковые, импосты симметрично'">{{ row.dir === 'v' ? '⇔' : '⇕' }}</button>
                <button v-if="row.direct" type="button" class="tool tool--ico tool--xs tool--danger" @click="doMerge" title="✕ убрать: убрать деление — ячейка снова одна">✕</button>
              </span>
            </div>
          </div>
          <!-- Штульп: две створки рядом без импоста -->
          <div v-if="!multiSel && shtulpOf(parent)" class="pil-box shtulp-box">
            <label class="check check--sm" title="Створки сходятся без импоста; на пассивной — штульповый профиль и задвижки, ручка — на активной">
              <input type="checkbox" :checked="!!parent.shtulp" @change="setShtulp(parent, $event.target.checked)"> Штульп с соседней створкой (без импоста)</label>
            <div v-if="parent.shtulp" class="side-pick">
              <span class="muted small">С ручкой (активная):</span>
              <div class="seg seg--xs">
                <button type="button" :class="{ 'is-active': (parent.shtulp_active ?? 1) === 0 }" @click="setShtulpActive(parent, 0)">◧ левая</button>
                <button type="button" :class="{ 'is-active': (parent.shtulp_active ?? 1) === 1 }" @click="setShtulpActive(parent, 1)">правая ◨</button>
              </div>
            </div>
          </div>
          <fill-select ref="workFill" v-if="!hasVoid && (multiSel || !selNode.inner)" :value="multiSel ? multiSel.glassId : selNode.glass_id" :mixed="!!multiSel?.glassMixed" :glass="glassList"
                       :range="multiSel ? multiSel.range : glassRange(selected)" @pick="setFillAll" title="Заполнение"/>
          <small v-if="multiSel?.anyInner" class="muted">В створках с импостом внутри: стеклопакет меняет стёкла, сэндвич — панели.</small>
          <div class="check-line">
            <label v-if="multiSel ? multiSel.anyWin : isWinSash(selNode)" class="check check--sm">
              <input type="checkbox" :checked="multiSel ? multiSel.mosq === true : hasNet(selNode)" :indeterminate="multiSel?.mosq === null"
                     @change="changeNet($event.target.checked)"> Сетка</label>
            <label v-if="multiSel ? multiSel.anyTurn : isTurnSash(selNode)" class="check check--sm" title="Балконная защёлка и ручка-ракушка">
              <input type="checkbox" :checked="multiSel ? multiSel.balcony === true : !!selNode.balcony" :indeterminate="multiSel?.balcony === null"
                     @change="setAll('balcony', $event.target.checked || undefined, isTurnSash)"> Балконная дверь</label>
            <button v-if="multiSel" type="button" class="link-btn" title="Фурнитура створки, ручка, закалка стекла, москитная система — сразу для всех выбранных" @click="openCellModal(selected)">⚙ ещё для всех…</button>
          </div>
          <details v-if="!isFacadeSystem && !multiSel && selNode.sash !== 'fixed'" class="fold" :open="!!selNode.inner">
            <summary>Импост в створке <small>{{ selNode.inner ? 'есть' : 'нет' }}</small></summary>
            <div class="btn-row btn-row--xs" v-if="!selNode.inner">
              <button class="btn btn--ghost btn--xs" @click="addInner('h')">═ Горизонтальный</button>
              <button class="btn btn--ghost btn--xs" @click="addInner('v')">‖ Вертикальный</button>
            </div>
            <template v-else>
              <p class="inner-origin">Части наследуют заполнение створки. {{selNode.inner.split==='h'?'«Низ» — от нижней кромки светового проёма створки до оси импоста. Справа на чертеже — от низа рамы или соседней оси.':'От края светового проёма створки до оси импоста.'}} Размер заполнения включает заход под штапик.</p>
              <div v-for="(part, i) in selNode.inner.children" :key="i" class="inner-part">
                <b>{{ innerLabel(i) }}</b>
                <fill-select :value="part.glass_id" :glass="glassList" :range="glassRange(selected)" @pick="(v) => (part.glass_id = v)"/>
                <input type="number" step="10" :value="selNode.inner.sizes[i] || ''" placeholder="авто" title="От края светового проёма до оси или между осями, мм (пусто — остаток)"
                       @change="setInner(i, $event.target.value)">
              </div>
              <div class="tool-row tool-row--xs">
                <button type="button" class="tool" @click="equalizeInner(selected)" :title="'Все ' + selNode.inner.children.length + ' части заполнения — одинаковые'">{{ selNode.inner.split === 'v' ? '⇔' : '⇕' }} поровну</button>
                <button type="button" class="tool tool--danger" @click="delete selNode.inner">✕ Убрать импост</button>
              </div>
            </template>
          </details>
        </template>
        <p v-else class="muted small">Выберите ячейку, импост или раму на чертеже.</p>


          <h3 class="qf-group" v-if="!c.item">Чертёж</h3>
        <teleport :to="fullView?'#qc-canvas':'body'" :disabled="!fullView">
            <div v-if="!c.item" class="fg-tools no-print" role="group" aria-label="Инструменты чертежа" @focusin="toolFocus" @focusout="focusHint=null" @click.stop @pointerdown.stop>
            <button  type="button" :disabled="drawOff || cutting || !c.root.split" :aria-pressed="areaStart!==false"
              title="Область · нажмите на две противоположные угловые ячейки" aria-label="Выделить область стеклопакетов" @click="togglePaneArea">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 2"/><path d="M6 11V6h5m2 12h5v-5"/></svg>
            <span class="qf-action">Область</span></button>
            <button  type="button" :disabled="drawOff || cutting || !c.root.split || areaStart!==false" :title="'Выровнять ширину СП · '+(multi.length>1?'выбрано '+multi.length:'всё изделие')+' · вертикальные импосты'" @click="applyGlassTool('v')" aria-label="Выровнять ширину стеклопакетов"><svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4v16M21 4v16M6 12h12M9 9l-3 3 3 3m6-6 3 3-3 3"/></svg><span class="qf-action">По ширине</span></button>
            <button  type="button" :disabled="drawOff || cutting || !c.root.split || areaStart!==false" :title="'Выровнять высоту СП · '+(multi.length>1?'выбрано '+multi.length:'всё изделие')+' · горизонтальные импосты'" @click="applyGlassTool('h')" aria-label="Выровнять высоту стеклопакетов"><svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path transform="rotate(90 12 12)" d="M3 4v16M21 4v16M6 12h12M9 9l-3 3 3 3m6-6 3 3-3 3"/></svg><span class="qf-action">По высоте</span></button>
            <button type="button" :disabled="drawOff" :aria-pressed="cutting" @click="scissors" :title="cutting?'Отменить деление':'Ножницы · разделить контур через соединитель'" :aria-label="cutting?'Отменить деление':'Ножницы · разделить контур'"><svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.2 8.2 21 21M8.2 15.8 21 3"/></svg><span class="qf-action">Разделить</span></button>
            <button type="button" :disabled="drawOff || cutting" title="Быстрые инструменты · 5 действий" aria-label="Быстрые инструменты" @click="fastOpt.note='';fastBox.showModal()"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 10-13h-8z"/></svg><span class="qf-action">Быстрые действия</span></button>
            <button v-if="!cutting && (areaStart!==false || multi.length>1)" class="qc-reset-area" type="button" @click="resetPaneArea" aria-label="Сбросить область">
              {{areaStart===null?'Первый угол':areaStart!==false?'Второй угол':'СП · '+multi.length}} ×
            </button>
            <template v-if="isFacadeSystem && fullView && !cutting && !drawOff">
            <button type="button" @click="showPanel('size')" title="Размеры и сетка фасада" aria-label="Размеры и сетка фасада"><svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18"/></svg></button>
            <button type="button" v-if="c.root.split && !c.root.join" class="fg-axis" title="Изменить положение стойки или ригеля" @click="editAxis" aria-label="Оси · переместить или объединить"><svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M2 12h7m-3-3 3 3-3 3m16-3h-7m3-3-3 3 3 3M4 4h16M4 20h16"/></svg></button>
            <template v-if="targets.length && !error && !stale && !busy">
              <button type="button" v-if="!hasVoid" @click="quickGrid('v')" title="Разделить выбранные поля пополам по ширине" aria-label="Добавить вертикальную стойку"><svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h18v16H3zM12 4v16"/></svg></button>
              <button type="button" v-if="!hasVoid" @click="quickGrid('h')" title="Разделить выбранные поля пополам по высоте" aria-label="Добавить горизонтальный ригель"><svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h18v16H3zM3 12h18"/></svg></button>
              <button type="button" @click="quickGrid('void')" title="Пустое поле под отдельное окно или дверь" aria-label="Переключить проём и стекло"><svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V3h14v18"/><path v-if="hasVoid" d="M8 14l7-7m-4 10 5-5"/><path v-else d="M9 12h6m-3-3v6"/></svg></button>
            </template>
            <small v-else-if="error||stale||busy" role="status">{{error?'Проверьте расчёт':'Расчёт…'}}</small>
            </template>
            <small role="status" v-if="cutting||toolBusy||toolNote" style="max-width:340px;white-space:normal" :style="cutting?{pointerEvents:'none'}:null">{{toolBusy?'Проверяю…':toolNote||(cutting?'Сверху — рез ↕ · сбоку — рез ↔':'')}} <button v-if="!toolBusy&&!cutting" type="button" aria-label="Скрыть" @click="toolNote=''">×</button></small>
          </div>
          </teleport>
        <h3 class="qf-group">Всё изделие</h3>
        <div class="qc-piece-actions qc-object-row" v-if="!c.item || stripOn" @focusin="toolFocus" @focusout="focusHint=null">
          <button type="button" class="qc-fill-every" aria-label="Все заполнения" v-if="!orderLocked && !c.item" :aria-pressed="!!batch" @click="allFills" title="Выбрать заполнения всех ячеек изделия"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="2"/><path d="M8 2v12M2 8h12M4 6l2-2M10 6l2-2M4 12l2-2M10 12l2-2"/></svg>Все заполнения</button>
                <button type="button" v-if="stripOn" :disabled="orderLocked||saving||adding" class="qc-copy" title="Копия изделия — ещё одна карточка с теми же настройками" aria-label="Копия изделия" @click.stop="dupProd(prodIdx)"><svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="7" y="7" width="11" height="11" rx="2"/><path d="M5 13H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v1"/></svg>Копировать</button>
            <button v-if="!c.item" type="button" :disabled="orderLocked||saving||adding" aria-label="Зеркало" title="Отразить изделие по горизонтали" @click="mirrorAll()"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 2V6M12 10V14M12 18V22M8 4L2 19H8ZM16 4L22 19H16Z"/></svg>Отразить</button>
          </div>
        <div class="qc-sides" @focusin="toolFocus" @focusout="focusHint=null">
          <button v-if="!c.item" class="qc-density" type="button" :aria-pressed="toolPrefs.compact" aria-label="Компактные инструменты" :title="toolPrefs.compact?'Увеличить отступы':'Уменьшить отступы'" @click="toolPrefs.compact=!toolPrefs.compact">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5H21M3 19H21M3 9H8V15H3ZM10 9H14V15H10ZM16 9H21V15H16Z"/></svg>
            <span class="qf-action">Плотность</span></button>
            <button type="button" :disabled="!canUndo||orderLocked" @click="undo" title="Отменить · Ctrl+Z" aria-label="Отменить"><i v-html="quickIcons.undo"></i><span class="qf-action">Отменить</span></button>
            <button type="button" :disabled="!canRedo||orderLocked" @click="redo" title="Повторить · Ctrl+Y" aria-label="Повторить"><i style="transform:scaleX(-1)" v-html="quickIcons.undo"></i><span class="qf-action">Повторить</span></button>
        </div>
        <div class="qc-reports" role="group" aria-label="Быстрые отчёты" v-if="reportButtons.length">
            <button v-for="r in reportButtons" :key="r.key" type="button" :title="r.title" :aria-keyshortcuts="'Alt+'+r.digit"
              :disabled="busy||stale||!!error" @click.stop="openReportLink(r)">{{r.label}}</button>
          </div>
        <teleport to="body">
            <dialog ref="dealDialog" class="qc-dialog qc-client" :class="{'qc-pick-small':!orderId}" aria-label="Контрагент и заказ" @close="dealVisible = false; pickClient = false; orderQuery = ''" @click.self="closeDeal" @keydown.stop>
              <div v-if="dealVisible" class="qc-dialog__inner">
                <div class="qc-title"><b>{{ orderId ? 'Контрагент · ' + orderLabel(orderInfo?.number || '') : pickClient ? 'Клиент' : 'Заказ' }}</b>
                  <button type="button" aria-label="Закрыть" @click="closeDeal"><span class="q-icon" v-html="quickIcons.close"></span></button>
                </div>
                <div v-if="currentClient && !dealer" class="qc-selected">
                  <span><b>{{ currentClient.name }}</b><small>{{ currentClient.phone }}</small></span>
                  <router-link v-if="currentClient.id" :to="'/clients/' + currentClient.id" @click="closeDeal">Карточка</router-link>
                  <button v-if="!orderId && !orderLocked" type="button" class="link-btn" @click="clearDeal">Сбросить</button>
                </div>
                <div class="qc-lookup">
            <section v-if="pickClient && !dealer && !orderLocked">

                  <small v-if="orderId" class="muted">При выборе контрагент в заказе изменится сразу.</small>
                  <client-picker calculation :recent-ids="recentIds" @pick="chooseContact" @cancel="closeDeal"/>
            </section>
            <section v-if="!pickClient && !orderId && (!orderLocked || multiSave)">
              
 
                  <button v-if="!emptyOrder" type="button" class="btn" :disabled="saving||adding" @click="startClean">+ Новый заказ с нуля</button>
                  <small v-if="draftError" role="alert">{{draftError}}</small>
                  <div class="qc-modes">
                    <button v-if="!emptyOrder && !multiSave && !dealer" type="button" :aria-pressed="!meta.order_id" @click="chooseOrder('')">Только расчёт</button>
                    <button v-if="!emptyOrder" type="button" :aria-pressed="meta.order_id === 'new'" @click="chooseOrder('new')">{{ dealer ? 'В новый черновик' : 'Текущие изделия в новый заказ' }}</button>
                  </div>
              <label v-if="!dealer && meta.order_id && (!orderLocked || multiSave)" class="qc-status">
              Статус <select aria-label="Статус заказа" class="status-select status-select--sm" :class="'pill--' + STATUS_TONE[dealStatus]" v-model="dealStatus">
                  <option v-for="(label, key) in statuses" :key="key" :value="key">{{ label }}</option>
                </select>
              </label>
              <span v-else-if="dealOrder?.status && !dealer" class="deal-box__tag">{{ statuses[dealOrder.status] }}</span>
            <label v-if="!dealer && !orderId && meta.order_id === 'new' && (!orderLocked || multiSave)" class="deal-box__row check check--sm" title="Этапы, график оплаты, гарантии и скидки для объектов">
              <input type="checkbox" v-model="objNew"><span>Объектовый заказ</span><small v-if="objHint" class="muted">{{ objHint }}</small>
            </label>
                  <label class="qc-find"><span class="q-icon" v-html="quickIcons.search"></span>
                    <input ref="orderInput" v-model="orderQuery" type="search" aria-label="Поиск заказа" placeholder="Номер, клиент или телефон">
                  </label>
                  <small class="muted">{{ currentClient ? 'Заказы контрагента' : 'Открытые заказы' }} · {{ matchingOrders.length }}</small>
                  <div class="qc-orders">
                    <button v-for="o in matchingOrders" :key="o.id" type="button" :aria-pressed="String(meta.order_id) === String(o.id)" @click="chooseOrder(o.id)">
                      <span><b>{{ orderLabel(o.number) }}{{ +o.is_object ? ' · Объект' : '' }}</b><small>{{ o.client_name || 'Без клиента' }}</small></span>
                      <span v-if="!dealer" class="pill" :class="'pill--' + STATUS_TONE[o.status]">{{ statuses[o.status] || o.status }}</span>
                    </button>
                    <p v-if="!matchingOrders.length" class="muted small">{{ orderQuery ? 'Нет совпадений. Измените запрос.' : 'Открытых заказов нет.' }}</p>
                  </div>
                  <button type="button" class="btn" @click="closeDeal">Готово</button>
            </section>
            </div>
              </div>
            </dialog>
          </teleport>
        <footer class="qc-commit">
          <button v-if="saveConflict && !multiSave && !orderLocked" type="button" class="btn btn--sm" :disabled="saving" @click="saveAsNew">Сохранить отдельной копией</button>
          <p v-if="saveStep" class="save-step" role="status">{{ saveStep }}</p>
          <!-- После обновления страницы открылся несохранённый вариант — тихой строкой у «Сохранить», а не плашкой над ценой -->
          <p v-if="draftRestored && !multiSave" class="draft-note" title="Страницу обновили до сохранения — открыт последний несохранённый вариант этого расчёта">↺ не сохранено
            <button type="button" class="link-btn" @click="dropDraft">вернуть сохранённый</button></p>
          <div v-if="calcId && !multiSave && !orderLocked" class="save-box__more">
            <button v-if="calcId && !multiSave" class="link-btn" @click="saveAsNew" :disabled="saving" title="Сохранить как новый расчёт, этот не меняется">Сохранить копией</button>
          </div>
          <p v-if="saveMsg" class="alert" :class="saveOk ? 'alert--ok' : 'alert--error'">{{ saveMsg }}</p>
          </footer>
      </aside>
      <footer class="qf-checkout no-print" v-if="!emptyOrder && !fullView"><div v-if="!emptyOrder" class="qc-price">
          <button v-if="!emptyOrder" class="qc-amount" :class="{'qc-incomplete': priceProblem || problemIndex>=0}" type="button" popovertarget="quickPrice" :disabled="!result" title="Цена изделия, монтаж, наценка и разбивка">
          <b>{{multiTotal ? 'Изделие №'+(prodIdx+1) : 'Итог за изделие'}} · {{qtyNow}} шт. · {{busy || stale ? 'Пересчёт…' : result ? num(sumAll,2)+' ₸' : '—'}}</b>
          <span v-if="multiTotal">Весь расчёт · {{multiTotal.n}} поз. · {{multiTotal.wait || multiTotal.miss ? 'Пересчёт…' : num(multiTotal.sum,2)+' ₸'}}</span>
          <span v-if="priceProblem || problemIndex>=0" role="status">Расчёт неполный</span>
        </button>
        </div><div class="qc-doc-row" @focusin="toolFocus" @focusout="focusHint=null">
            <button v-if="!dealer" type="button" class="btn btn--sm btn--ghost" @click="saveOwn" :disabled="!result" title="Сохранить конструкцию как свой шаблон — появится в шаблонах в шапке">В шаблоны</button>
            <button type="button" class="btn btn--sm btn--ghost" @click="openKp" :disabled="!result" :title="kpTitle" aria-label="КП · предварительный просмотр">КП</button>
              <button type="button" v-if="result && specTabs.length" class="btn btn--sm btn--ghost qc-list-spec" aria-label="Спецификация" :class="{'is-active':!!tab,'is-warn':!!result.no_price?.length}"
                title="Спецификация, фурнитура, раскрой, стеклопакеты, нагрузки и тепло" @click="pop='';tab=specTabs.find(t=>t.k==='bom')?.k || specTabs[0].k">
                <span class="stage-spec__ico" v-html="SPEC_ICONS.bom"></span> Состав
              </button>
            <button v-if="isAluSystem && !dealer" type="button" class="btn btn--sm btn--ghost" @click="openDrawing" :disabled="!result" aria-label="Чертёж на печать" title="Чертёж на печать — отдельно от КП, без цен: виды с размерами, сечения профилей, система, цвет, заполнение, фурнитура. Несколько изделий расчёта — все на одном чертеже, компактно"><svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 7V2H15V7M5 14H2V7H18V14H15M5 11H15V18H5Z"/></svg>Печать</button>
              <button type="button" v-if="result && specTabs.some(s=>s.k==='engineering')" class="btn btn--sm btn--ghost qc-review" aria-label="Проверка изделия" title="Лист проверки изделия · нагрузки, фурнитура, соединения" @click="openReview">
                <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M7 4H4v14h12V4h-3M7 2h6v4H7zM6.5 11l2.5 2.5 5-5"/></svg>
              Проверка</button>
              <button v-if="result && specTabs.some(s=>s.k==='cuts')" type="button" class="btn btn--sm btn--ghost" @click="pop='';tab='cuts'" title="Раскрой профиля и деталей">Раскрой</button>
          </div>
            <div class="qc-commit-actions" @focusin="toolFocus" @focusout="focusHint=null">
            <button v-if="mayOpenWorkOrder && (workOrderReadOnly || !saveOpensOrder)" type="button" class="btn btn--sm btn--ghost qc-open-order" @click="openWorkOrder" :disabled="saving || (!workOrderReadOnly && (!result || busy || stale)) || (workOrderReadOnly && !workOrderId)" :title="workOrderReadOnly ? 'Открыть заказ без изменений' : multiSave ? 'Сохранить все изделия и открыть заказ' : 'Сохранить изделие в выбранном или новом заказе и открыть его'">{{ workOrderReadOnly ? 'Открыть заказ' : 'Сохранить и открыть заказ' }}</button>
            </div></footer>

      <!-- Уплотнитель: протянутый в профиль или отдельная резина — под прижим (притвор) и под стеклопакет -->
      <teleport to="body">
        <!-- Алюминий: каталог шаблонов. Нажали на карточку — шаблон встаёт в конструктор с алюминиевой системой нужного вида -->
        <!-- ПВХ: каталог шаблонов с типовыми размерами. Нажали на размер — шаблон встаёт в конструктор в этом размере -->
        <!-- Новый товар в одно действие: заносится в справочник и сразу ставится на место детали -->
        <!-- Структура фурнитуры: состав комплекта створки отдельным окном (инструмент справа, окно створки, вкладка «Фурнитура») -->
        <div v-if="hwStruct && selCell?.hw_kit && selNode" class="cm-back hw-struct-back" @mousedown.self="hwStruct = false" @keydown.esc.stop="hwStruct = false">
          <div class="modal hw-struct" role="dialog" aria-modal="true" aria-label="Структура фурнитуры" tabindex="-1" ref="hwStructBox">
            <div class="modal__head">
              <b>Структура фурнитуры <small class="muted">· {{ catalog.hardware.find((h) => h.id === selCell.hw_kit.hardware_id)?.name || 'комплект створки' }}</small></b>
              <button type="button" class="btn btn--sm btn--ghost" title="Закрыть (Esc)" @click="hwStruct = false">✕</button>
            </div>
            <div class="hw-struct__body">
              <div v-if="hwStructCells.length > 1" class="hw-struct__sashes" role="tablist" aria-label="Створка">
                <button v-for="x in hwStructCells" :key="x.path" type="button" role="tab" :aria-selected="x.path === selCell.path" :class="{ 'is-active': x.path === selCell.path }" @click="pickHwStruct(x.path)">
                  {{ isDoor(x.type) ? 'Дверь Д' : 'Створка С' }}{{ x.sash?.n }}<small>{{ x.hw_kit.w }}×{{ x.hw_kit.h }}</small><i v-if="hwStructEdited(x.path)" title="Состав изменён вручную">●</i></button>
              </div>
              <p class="hw-struct__info">{{ selCell.hw_kit.items.length }} дет. · фальц {{ selCell.hw_kit.w }}×{{ selCell.hw_kit.h }} мм · ≈ {{ selCell.hw_kit.kg }} кг<template v-if="selNode.hw_edit"> · <b class="cm-det__ed">изменено вручную</b></template>
                <i v-if="stale" class="calc-wait">пересчёт</i></p>
              <p v-if="orderLocked" class="muted small">Заказ закрыт — состав только для просмотра.</p>
              <fieldset class="hw-struct__set" :disabled="orderLocked">
            <table class="kit-table">
              <tbody>
                <tr v-for="(it, k) in selCell.hw_kit.items" :key="k" :class="{ 'is-edited': it.edited }">
                  <td class="kit-slot">{{ SLOT_NAMES[it.slot] || '' }}</td>
                  <td>
                    <select v-if="(it.alts.length || it.xalts?.length) && it.edited !== 'add'" :value="it.id" @change="kitSwap(it, +$event.target.value)" :title="it.name">
                      <option :value="it.id">{{ it.sku }}{{pinLabel(it)}} — {{ it.name }}</option>
                      <option v-for="a in it.alts.filter(x=>!x.bad)" :key="a.id" :value="a.id">{{ a.sku }}{{pinLabel(a)}} — {{ a.name }}</option>
                      <optgroup v-if="it.xalts?.length" label="Такая же деталь других фирм (Каталоги фурнитуры)">
                        <option v-for="a in it.xalts" :key="a.id" :value="a.id">{{ a.brand ? a.brand + ' · ' : '' }}{{ a.sku }} — {{ a.name }}{{ +a.price > 0 ? ' · ' + money(a.price) : '' }}</option></optgroup>
                    </select>
                    <span v-else :title="it.name"><b v-if="!it.sku?.startsWith('handle_')">{{ it.sku }}{{pinLabel(it)}}</b> {{ it.name }}</span>
                  </td>
                  <td class="kit-qty">{{ +it.qty }} {{ it.unit }}</td>
                  <td class="kit-mount"><small :class="'kit-mount--' + (it.mount || 'sash')" :title="it.mount === 'frame' ? 'Крепится на раму' : 'Крепится на створку'">{{ it.mount === 'frame' ? 'рама' : 'створка' }}</small></td>
                  <td class="kit-tag"><small v-if="it.edited === 'swap'">заменено</small><small v-else-if="it.edited === 'add'">добавлено</small></td>
                  <td class="kit-acts"><button v-if="it.slot && it.edited !== 'add'" type="button" class="icon-btn icon-btn--xs" title="Новый товар на это место: другая фирма, своя цена — заносится в «Каталоги фурнитуры» и сразу ставится сюда" @click="openNewGood({ mode: 'hw', it })">＋</button><button type="button" class="icon-btn icon-btn--danger icon-btn--xs" title="Убрать из этой створки" @click="kitRemove(it)">✕</button></td>
                </tr>
              </tbody>
            </table>
            <div class="kit-foot">
              <select v-if="kitAddGroups.length" @change="kitAdd(+$event.target.value); $event.target.value = ''">
                <option value="">+ добавить деталь из состава…</option>
                <optgroup v-for="g in kitAddGroups" :key="g.slot" :label="g.label">
                  <option v-for="x in g.list" :key="x.id" :value="x.id">{{ x.sku }} — {{ x.name }}</option>
                </optgroup>
              </select>
              <button v-if="selNode.hw_edit" type="button" class="btn btn--ghost btn--xs" @click="delete selNode.hw_edit" title="Вернуть детали по составу фурнитуры">↺ как в составе</button>
            </div>
            <small v-if="selCell.hw_kit.door && selCell.hw_kit.fixed?.length" class="muted">По ценам набора, без артикулов: {{ selCell.hw_kit.fixed.map((g) => ({ drive: 'замок', cylinder: 'цилиндр', handle: 'гарнитур', hinge: 'петли', closer: 'доводчик' })[g] || g).join(', ') }}</small>
            <small v-if="kitRemovedNames.length" class="muted">Убрано: {{ kitRemovedNames.join(', ') }}</small>
              </fieldset>
            </div>
            <div class="modal__foot hw-struct__foot">
              <button v-if="hwList.hasKit" type="button" class="btn btn--ghost btn--sm" @click="hwStruct = false; hwView = 'asm'; tab = 'hw'" title="Та же створка на схеме: детали по местам, замена щелчком по детали">Схема сборки</button>
              <router-link v-if="canCatalog" :to="'/hw-kits/' + selCell.hw_kit.hardware_id" class="btn btn--ghost btn--sm" title="Состав набора для всех изделий — в «Сборке окна»">⚙ Набор</router-link>
              <span class="hw-struct__sp"></span>
              <button type="button" class="btn btn--sm" @click="hwStruct = false">Готово</button>
            </div>
          </div>
        </div>
        <div v-if="newGood" class="modal-back" @click.self="newGood = null" @keydown.esc="newGood = null">
          <form class="modal ng-dlg" role="dialog" aria-modal="true" aria-label="Новый товар" @submit.prevent="saveNewGood">
            <div class="modal__head"><b>Новый товар — {{ newGood.title }}</b>
              <button type="button" class="btn btn--sm btn--ghost" @click="newGood = null">✕</button></div>
            <div class="ng-dlg__body">
              <p class="muted ng-dlg__hint">{{ newGood.hint }}</p>
              <label><span>Фирма</span><input v-model.trim="newGood.brand" list="ng-brands" placeholder="например, Allhause, Roto, Kale" required autofocus></label>
              <datalist id="ng-brands"><option v-for="b in newGoodBrands" :key="b" :value="b"/></datalist>
              <label><span>Название</span><input v-model.trim="newGood.name" required></label>
              <label><span>Артикул</span><input v-model.trim="newGood.sku" placeholder="как у поставщика"></label>
              <label><span>Цена, ₸</span><input v-model.number="newGood.price" type="number" min="0" step="1" class="num"></label>
              <label v-if="newGood.mode === 'door'"><span>Держит до, кг</span><input v-model.number="newGood.kg" type="number" min="0" step="5" class="num" placeholder="не важно"></label>
              <div class="ng-dlg__mat"><span>Для</span>
                <div class="seg"><button v-for="m in NG_MATS" :key="m.v" type="button" :class="{ 'is-active': newGood.mat === m.v }" @click="newGood.mat = m.v">{{ m.t }}</button></div></div>
              <p v-if="newGood.err" class="err">{{ newGood.err }}</p>
            </div>
            <div class="modal__foot"><button type="button" class="btn btn--ghost" @click="newGood = null">Отмена</button>
              <button type="submit" class="btn btn--primary" :disabled="newGood.busy">{{ newGood.busy ? 'Сохраняю…' : 'Сохранить и поставить' }}</button></div>
          </form>
        </div>
        <div v-if="pvcDlg" class="modal-back" @click.self="pvcDlg = false; attachTo = null" @keydown.esc="pvcDlg = false; attachTo = null">
          <div class="modal alu-dlg alu-dlg--pvc" role="dialog" aria-modal="true" aria-label="ПВХ: каталог шаблонов">
            <div class="modal__head"><b v-if="attachTo || !hasAlu">{{ attachTo ? attachTitle : 'Шаблоны ПВХ' }}</b>
              <div v-else class="quick-material" role="group" aria-label="Каталог шаблонов">
                <button v-for="m in materials" :key="m.id" type="button" :aria-pressed="m.alu === false" @click="showTemplates(m.alu)"><span class="q-icon" v-html="quickIcons[m.id]"></span>{{ m.name }}</button>
              </div>
              <button type="button" class="btn btn--sm btn--ghost" @click="pvcDlg = false">✕</button></div>
            <div class="alu-dlg__body">
              <div class="seg alu-dlg__tabs">
                <button v-for="g in pvcGroups" :key="g.id" type="button" :class="{ 'is-active': pvcTab === g.id }" @click="pvcTab = g.id">{{ g.name }} <small>{{ g.n }}</small></button>
                <button v-if="!attachTo" type="button" :class="{ 'is-active': pvcTab === 'shape' }" title="Арки, трапеции, треугольники — глухие фигурные окна" @click="pvcTab = 'shape'">Нестандартные <small>{{ SHAPE_TPLS.length }}</small></button>
              </div>
              <div v-if="pvcTab === 'shape'" class="alu-dlg__grid">
                <button v-for="t in SHAPE_TPLS" :key="t.id" type="button" class="alu-card" :title="t.note" @click="applyShapeTpl(t, 'pvc')">
                  <svg class="tpl-icon tpl-icon--shape" viewBox="0 0 44 40"><path :d="t.d" class="ti-frame"/><path :d="t.d" class="ti-glass" transform="translate(22 20) scale(.84) translate(-22 -20)"/></svg>
                  <b>{{ t.name }}</b>
                  <span class="muted">{{ t.w }} × {{ t.h }}</span>
                </button>
              </div>
              <div v-else class="alu-dlg__grid alu-dlg__grid--sz">
                <div v-for="t in pvcList" :key="t.id" class="alu-card alu-card--sz">
                  <button type="button" class="alu-card__pic" :title="'Поставить «' + t.name + '» ' + t.w + ' × ' + t.h" @click="applyPvc(t, [t.w, t.h])"><tpl-icon :tpl="t" :catalog="catalog"/></button>
                  <b>{{ t.name }}</b>
                  <div class="alu-card__sizes">
                    <button v-for="s in pvcSizes(t)" :key="s.join('x')" type="button" class="chip" :class="{ 'is-def': s[0] === t.w && s[1] === t.h }" @click="applyPvc(t, s)">{{ s[0] }} × {{ s[1] }}</button>
                  </div>
                </div>
              </div>
            </div>
            <div class="modal__foot"><span class="muted small">Типовые размеры, мм (ширина × высота). Размер, цвет и заполнение можно поменять после выбора.</span>
              <button type="button" class="btn btn--sm" @click="pvcDlg = false">Закрыть</button></div>
          </div>
        </div>
        <div v-if="aluDlg" class="modal-back" @click.self="aluDlg = false; attachTo = null" @keydown.esc="aluDlg = false; attachTo = null">
          <div class="modal alu-dlg alu-dlg--alu" role="dialog" aria-modal="true" aria-label="Алюминий: каталог шаблонов">
            <div class="modal__head"><b v-if="attachTo || !hasAlu">{{ attachTo ? attachTitle : 'Шаблоны ПВХ' }}</b>
              <div v-else class="quick-material" role="group" aria-label="Каталог шаблонов">
                <button v-for="m in materials" :key="m.id" type="button" :aria-pressed="m.alu === true" @click="showTemplates(m.alu)"><span class="q-icon" v-html="quickIcons[m.id]"></span>{{ m.name }}</button>
              </div>
              <button type="button" class="btn btn--sm btn--ghost" @click="aluDlg = false">✕</button></div>
            <div class="alu-dlg__body">
              <button v-if="!licensedOnly && !attachTo" type="button" class="btn btn--sm" style="min-height:40px" :aria-expanded="aluTab === 'doro'" @click="aluTab = aluTab === 'doro' ? 'door' : 'doro'">{{ aluTab === 'doro' ? '← К шаблонам' : "Dora · Проверка узлов" }}</button>
              <button v-if="!licensedOnly && !attachTo && !dealer && !orderId" type="button" class="btn btn--sm btn--ghost" style="min-height:40px" @click="aluTab='check20'">Контроль · 100 изделий</button>
              <p v-if="aluTab==='check20'" class="muted small">Выберите один образец с заданной серией и толщиной заполнения. Для проверки правил откройте <a href="/rules/kit" target="_blank">Комплектацию</a>.</p>
              <doro-check v-if="!licensedOnly && aluTab === 'doro' && !attachTo" :start="checkStart" />
              <div v-if="aluTab !== 'doro'" class="seg alu-dlg__tabs">
                <button v-for="g in aluGroups" :key="g.id" type="button" :class="{ 'is-active': aluTab === g.id }" @click="aluTab = g.id">{{ g.name }} <small>{{ g.n }}</small></button>
                <button v-if="!attachTo" type="button" :class="{ 'is-active': aluTab === 'shape' }" title="Арки, трапеции, треугольники — глухие фигурные витражи" @click="aluTab = 'shape'">Нестандартные <small>{{ SHAPE_TPLS.length }}</small></button>
              </div>
              <div v-if="aluTab === 'shape'" class="alu-dlg__grid">
                <button v-for="t in SHAPE_TPLS" :key="t.id" type="button" class="alu-card" :title="t.note" @click="applyShapeTpl(t, 'alu')">
                  <svg class="tpl-icon tpl-icon--shape" viewBox="0 0 44 40"><path :d="t.d" class="ti-frame"/><path :d="t.d" class="ti-glass" transform="translate(22 20) scale(.84) translate(-22 -20)"/></svg>
                  <b>{{ t.name }}</b>
                  <span class="muted">{{ t.w }} × {{ t.h }}</span>
                </button>
              </div>
              <p v-if="aluTab==='door' && doorSheets" class="small">Dora · типовые узлы по каталогу. Размеры примерные. При несовместимой толщине шаблон подбирает стеклопакет 24 мм, если он есть. Перед резкой сверьте замечания по выбранному листу.</p>
          <div v-if="aluTab === 'door'" class="alu-dlg__sets">
                <div class="cm__label">Комплектация двери</div>
                <div class="alu-dlg__chips">
                  <button v-for="d in DOOR_SETS" :key="d.id" type="button" class="chip" :class="{ 'is-active': aluSet === d.id }" :title="d.note" @click="aluSet = d.id">{{ d.name }}</button>
                </div>
                <p class="muted small alu-dlg__set">
                  <template v-if="!aluSetRows.length">{{ aluSetCur.note }}. Доводчик и отдельные позиции — двойным щелчком по створке.</template>
                  <template v-else>
                    <span v-for="(r, i) in aluSetRows" :key="r.k" :class="{ 'alu-dlg__miss': !r.row }"><template v-if="i"> · </template>{{ r.row ? r.row.name : r.name + ' — нет в справочнике' }}<template v-if="r.qty > 1"> × {{ r.qty }}</template></span>.
                    Доводчик — двойным щелчком по створке. У двустворчатой пассивная створка — без замка и цилиндра, с ответной планкой и шпингалетами.
                  </template>
                </p>
              </div>
              <div v-if="aluTab !== 'shape' && aluTab !== 'doro'" class="alu-dlg__grid">
                <button v-for="t in aluList" :key="t.id" type="button" class="alu-card" @click="applyAlu(t)">
                  <tpl-icon :tpl="t" :catalog="catalog"/>
                  <b>{{ t.name }}</b>
                  <span class="muted">{{ t.w }} × {{ t.h }}<template v-if="t.note"> · {{ t.note }}</template></span>
                </button>
              </div>
              <p v-if="!['check20','doro'].includes(aluTab) && aluNoSys" class="alu-dlg__miss small">Для этой группы нет алюминиевой системы — загрузите базу в «Сборка окна → Профильные системы».</p>
            </div>
            <div class="modal__foot"><span class="muted small">{{ aluTab === 'doro' ? 'Проверка по каталогу без изменения заказа' : 'Размер, цвет, заполнение и систему можно поменять после выбора.' }}</span>
              <button type="button" class="btn btn--sm" @click="aluDlg = false">Закрыть</button></div>
          </div>
        </div>
        <div v-if="mountDlg" class="modal-back" @click.self="mountDlg = false" @keydown.esc="mountDlg = false">
          <div class="modal mount-dlg" role="dialog" aria-modal="true" aria-label="Монтаж">
            <div class="modal__head"><b>Монтаж</b>
              <label class="check check--sm mount-dlg__on"><input type="checkbox" :checked="!!c.extras.install" @change="setInstall($event.target.checked)"> считать монтаж</label>
              <button type="button" class="icon-btn" title="Закрыть" @click="mountDlg = false">✕</button></div>
            <div class="mount-dlg__body" :class="{ 'is-off': !c.extras.install }">
              <div class="mount-dlg__main">
                <section class="mount-sec">
                  <h4>Стена и проём</h4>
                  <div class="mount-chips">
                    <button v-for="w in catalog.wall_types || []" :key="w.id" type="button" class="mount-chip" :class="{ 'is-on': mountWall === +w.id }" :title="w.note || ''" @click="setMount('wall', +w.id)">
                      {{ w.name }}<small v-if="+w.rate_pct > 0">+{{ num(+w.rate_pct, 0) }}%</small></button>
                  </div>
                  <div class="mount-chips">
                    <button type="button" class="mount-chip" :class="{ 'is-on': c.mount?.quarter === true }" @click="setMount('quarter', c.mount?.quarter === true ? undefined : true)">С четвертью</button>
                    <button type="button" class="mount-chip" :class="{ 'is-on': c.mount?.quarter === false }" @click="setMount('quarter', c.mount?.quarter === false ? undefined : false)">Без четверти</button>
                  </div>
                </section>
                <section v-if="fixGroups.length" class="mount-sec">
                  <h4>Крепёж к стене</h4>
                  <div class="mount-fix">
                    <select :value="mountFix.grp" @change="setFix('grp', $event.target.value)" title="Чем крепится рама: анкерная пластина или шуруп через раму">
                      <option v-for="g in fixGroups" :key="g" :value="g">{{ g }}</option></select>
                    <select v-if="mountFix.lengths.length" :value="c.mount?.fix?.len || ''" @change="setFix('len', +$event.target.value || undefined)" title="Длина шурупа">
                      <option value="">авто{{ mountFix.len ? ': ' + mountFix.len + ' мм' : '' }}</option>
                      <option v-for="L in mountFix.lengths" :key="L" :value="L">{{ L }} мм</option></select>
                    <b v-if="mountFix.qty" class="mount-fix__n">{{ mountFix.qty }} шт</b>
                  </div>
                  <small v-if="mountFix.need" class="muted">нужно ≥ {{ mountFix.need }} мм: рама {{ result?.system?.depth_mm }} + зазор + в стену {{ mountFix.embed }}</small>
                </section>
                <section class="mount-sec">
                  <h4>Монтажный шов</h4>
                  <div class="mount-seam">
                    <label v-for="l in SEAM_LAYERS" :key="l.k" class="mount-seam__c"><span>{{ l.t }}</span>
                      <select :value="mountSeam(l.k)" @change="setSeamLayer(l.k, +$event.target.value)">
                        <option v-for="x in (catalog.seam_layers || []).filter((y) => y.layer === l.k)" :key="x.id" :value="+x.id">{{ x.name }}</option>
                        <option :value="0">без слоя</option></select></label>
                  </div>
                  <div class="mount-tape" title="Ширина пишется в названии ленты в спецификации. Есть в справочнике лента этой ширины — берётся она (со своей ценой), нет — та же лента по своей цене">
                    <span>Ширина лент</span>
                    <select :value="tapeFree ? 'own' : tapePick" @change="setTapeW($event.target.value)">
                      <option value="">{{ tapeDef }} мм — по умолчанию</option>
                      <option v-for="w in TAPE_WIDTHS" :key="w" :value="String(w)">{{ w }} мм</option>
                      <option value="own">другая…</option></select>
                    <input v-if="tapePick === 'own' || tapeFree" type="number" min="10" max="1000" step="5" class="mount-tape__n" placeholder="мм"
                           :value="c.mount?.tape_w ?? ''" @change="setTapeW($event.target.value === '' ? '' : String(Math.round(+$event.target.value)))">
                  </div>
                </section>
                <section class="mount-sec">
                  <h4>Услуги</h4>
                  <table class="mount-svc">
                    <thead><tr><th></th><th>Услуга</th><th>Кол-во</th><th v-if="!dealer">Цена</th><th v-if="canCost">Сумма</th></tr></thead>
                    <tbody>
                      <tr v-for="sv in catalog.install_services || []" :key="sv.id" :class="{ 'is-on': svcOn(sv.id) }">
                        <td><input type="checkbox" :checked="svcOn(sv.id)" @change="toggleSvc(sv.id, $event.target.checked)" :aria-label="sv.name"></td>
                        <td class="mount-svc__n" @click="toggleSvc(sv.id, !svcOn(sv.id))">{{ sv.name }}<small v-if="sv.note">{{ sv.note }}</small></td>
                        <td><template v-if="sv.per !== 'pct'"><input type="number" min="0" step="0.5" :value="c.mount?.svc?.[sv.id]?.qty ?? ''" :placeholder="svcAutoQty(sv)"
                              @change="setSvc(sv.id, 'qty', $event.target.value)"> <small>{{ sv.unit }}</small></template><small v-else>—</small></td>
                        <td v-if="!dealer"><input type="number" min="0" step="1" :value="c.mount?.svc?.[sv.id]?.price ?? ''" :placeholder="num(+sv.price, 0)"
                              @change="setSvc(sv.id, 'price', $event.target.value)"> <small>{{ sv.per === 'pct' ? '% монтажа' : '₸' }}</small></td>
                        <td v-if="canCost" class="mount-svc__s">{{ svcSum(sv.id) }}</td>
                      </tr>
                    </tbody>
                  </table>
                  <small class="muted">Кол-во и цена меняются только в этом изделии; пусто — как в справочнике. Кран, доставку на весь заказ ставьте в одно изделие.</small>
                </section>
                <section class="mount-sec">
                  <h4>Подоконник, отлив, откосы</h4>
                  <div class="mount-row"><span>{{ extrasSummary }}</span><button type="button" class="btn btn--sm btn--ghost" @click="mountDlg = false; pop = 'extras'">Настроить</button></div>
                </section>
              </div>
              <aside class="mount-dlg__side">
                <h4>Что посчитается</h4>
                <p v-if="!c.extras.install" class="muted small">Монтаж выключен — включите «считать монтаж».</p>
                <template v-else>
                  <div v-for="g in mountRows" :key="g.group" class="mount-grp">
                    <b>{{ g.group }}</b>
                    <div v-for="r in g.rows" :key="r.key || r.name" class="mount-line"><span>{{ r.name }}</span><span>{{ num(r.qty, r.unit === 'шт' ? 0 : 2) }} {{ r.unit }}</span></div>
                  </div>
                  <div class="mount-total" :class="{ 'is-stale': stale }"><span>Монтаж в цене изделия<i v-if="stale" class="calc-wait">пересчёт</i></span><b>{{ money(t.breakdown?.install?.price || 0) }}</b></div>
                  <small v-if="!dealer" class="muted">С наценкой на монтаж. Цены крепежа, лент и услуг — «Материалы и цены → Монтаж».</small>
                </template>
              </aside>
            </div>
            <div class="modal__foot"><button type="button" class="btn btn--sm" @click="mountDlg = false">Готово</button></div>
          </div>
        </div>
        <!-- Раскладка стеклопакета / фальш-переплёт: вид и цвет, узор, количество, выравнивание по изделию -->
        <flashing-desk v-if="flashDlg" :items="c.extras.flashings || []" :geometry="result?.geometry" :materials="catalog.flashings || []" :units="addonUnits"
          :color="flashColor" :depth="+c.extras.drip_depth || 0" :locked="orderLocked" @close="flashDlg = false" @apply="applyFlashings"/>
        <div v-if="barsDlg" class="modal-back" @click.self="barsDlg = null" @keydown.esc="barsDlg = null">
          <div class="modal bars-dlg" role="dialog" aria-modal="true" aria-label="Раскладка">
            <div class="modal__head"><b>Раскладка {{ barsDlg.whole ? 'стеклопакета' : barsDlg.all ? '— все стёкла изделия' : '— выбранные стёкла (' + targets.length + ')' }}</b>
              <button type="button" class="icon-btn" title="Закрыть" @click="barsDlg = null">✕</button></div>
            <div class="bars-dlg__body">
              <div class="bars-dlg__row">
                <label>Вид<select :value="barCurrent.kind" @change="changeBar('kind',$event.target.value)"><option v-for="k in barTypes" :value="k">{{ k==='glued'?'На стекле':'Внутри пакета' }}</option></select></label>
                <label>Ширина<select :value="+barCurrent.width_mm" @change="changeBar('width_mm',$event.target.value)"><option v-for="w in barWidths" :value="w">{{ w }} мм</option></select></label>
                <label>Цвет и исполнение<select style="max-width:min(240px,73vw)" v-model.number="barsDlg.id"><option v-for="b in barVariants" :key="b.id" :value="+b.id">{{ b.color || b.name }} {{ b.sku || '' }}</option></select></label>
              </div>
              <details v-if="barCurrent.kind!=='glued'"><summary>Комплектующие на один пакет · {{(+barsDlg.joiner||0)+(+barsDlg.corner||0)+(+barsDlg.clip||0)}} шт.</summary>
                <div class="bars-dlg__row">
                  <label>Соединители<input type="number" min="0" max="999" step="1" v-model.number="barsDlg.joiner"></label>
                  <label>Уголки<input type="number" min="0" max="999" step="1" v-model.number="barsDlg.corner"></label>
                  <label>Скобы<input type="number" min="0" max="999" step="1" v-model.number="barsDlg.clip"></label>
                </div>
                <small>По карте сборки. Крестовины считаются по пересечениям отдельно.</small>
              </details>
              <small><i :style="{display:'inline-block',width:'24px',height:'9px',background:barCurrent.hex,border:'1px solid #a6b6c5'}"></i> {{barCurrent.name}}{{barCurrent.price_m==null?'':+barCurrent.price_m?' · '+money(barCurrent.price_m)+'/м':' · нет цены'}}</small>
              <div class="bars-dlg__pat" role="radiogroup" aria-label="Узор">
                <button v-for="pt in BAR_PATTERNS" :key="pt.k" type="button" class="btn btn--ghost" :class="{ 'is-active': barsDlg.pat === pt.k }" role="radio" :aria-checked="barsDlg.pat === pt.k" @click="setBarPat(pt.k)">
                  <svg viewBox="0 0 40 40" aria-hidden="true"><rect x="2" y="2" width="36" height="36" fill="#dcebf5" stroke="#5b7d96"/><path :d="pt.d" :stroke="barCurrent.hex||'#b8902f'" stroke-width="3" fill="none"/></svg>{{ pt.t }}</button>
              </div>
              <div class="bars-dlg__row">
                <label v-if="['grid', 'v'].includes(barsDlg.pat)">Вертикальных<input type="number" min="1" max="20" v-model.number="barsDlg.v"></label>
                <label v-if="['grid', 'h'].includes(barsDlg.pat)">Горизонтальных<input type="number" min="1" max="20" v-model.number="barsDlg.h"></label>
                <label v-if="['frame', 'frame_cross'].includes(barsDlg.pat)">Рамка от края проёма, мм<input type="number" min="20" step="10" v-model.number="barsDlg.off"></label>
              </div>
              <small v-if="barError" role="alert">{{barError}}</small>
              <template v-if="barsDlg.pat==='axes'">
                <label>Вертикали от левого края изделия, мм<input v-model="barsDlg.x" placeholder="Например, 320 980"></label>
                <label>Горизонтали от верхнего края изделия, мм<input v-model="barsDlg.y" placeholder="Например, 450 950"></label>
              </template>
              <label v-if="!barsDlg.whole" class="check check--sm"><input type="checkbox" v-model="barsDlg.all"> на все стёкла изделия</label>
              <label v-if="!barsDlg.whole && barsDlg.pat!=='axes'" class="check check--sm" title="Глухие и створки одного ряда — горизонтальные шпросы на одной высоте, одной колонки — вертикальные на одной линии"><input type="checkbox" v-model="barsDlg.align"> выравнивать по изделию (на одном уровне)</label>
              <p class="muted small">Длина по проёму рассчитывается автоматически. В задании цеху указаны размеры реза и оси от стекла и от изделия.</p>
            </div>
            <div class="modal__foot">
              <button type="button" class="btn btn--ghost" @click="applyBars(true)">Убрать раскладку</button>
              <button type="button" class="btn btn--primary" :disabled="!!barError" @click="applyBars(false)">Применить</button>
            </div>
          </div>
        </div>
        <div v-if="sealDlg" class="modal-back" @click.self="sealDlg = false" @keydown.esc="sealDlg = false">
          <!-- Компактно: переключатель «Протянутый / Отдельный»; у отдельного — резина притвора и остекления мелкими строками -->
          <div class="modal seal-dlg" role="dialog" aria-modal="true" aria-label="Уплотнитель">
            <div class="modal__head"><b>Уплотнитель <small class="muted">{{ curSys?.name || '' }}</small></b><button type="button" class="icon-btn" title="Закрыть" @click="sealDlg = false">✕</button></div>
            <div class="seal-dlg__body">
              <div class="seg seg--xs seal-dlg__seg" role="radiogroup" aria-label="Какой уплотнитель">
                <button type="button" role="radio" :aria-checked="sealPulled" :class="{ 'is-active': sealPulled }" @click="setSealPulled(true)"
                        :title="'Протянутый в профиль: отдельный уплотнитель не считается, рама, створка, импост и штапик дороже' + (+curSys?.seal_pulled_pct ? ' на ' + +curSys.seal_pulled_pct + '%' : '')">Протянутый<small v-if="+curSys?.seal_pulled_pct"> +{{ +curSys.seal_pulled_pct }}%</small></button>
                <button type="button" role="radio" :aria-checked="!sealPulled" :class="{ 'is-active': !sealPulled }" @click="setSealPulled(false)"
                        title="Отдельная резина закладывается в паз — под прижим и под стеклопакет">Отдельный</button>
              </div>
              <p v-if="sealPulled" class="seal-dlg__note">Резина уже в профиле — отдельно не считается.</p>
              <template v-else>
                <div class="seal-dlg__grp" role="radiogroup" aria-label="Притвор — под прижим">
                  <span class="seal-dlg__h">Притвор <small>под прижим</small></span>
                  <label class="seal-opt" :class="{ 'is-on': !sealPick.seal_contour_id }" :title="sealDefault('seal_contour')?.name || 'не задан в справочнике'"><input type="radio" :checked="!sealPick.seal_contour_id" @change="setSeal('seal_contour_id', null)">
                    <span class="seal-opt__n">по системе</span><small>{{ sealDefault('seal_contour')?.sku || '—' }}</small></label>
                  <label v-for="a in sealsOf('seal_contour')" :key="a.id" class="seal-opt" :class="{ 'is-on': +sealPick.seal_contour_id === a.id }"
                         :title="a.name + (a.dims ? ' · геометрия ' + a.dims : '') + (a.system_id === null ? ' · общий' : '')">
                    <input type="radio" :checked="+sealPick.seal_contour_id === a.id" @change="setSeal('seal_contour_id', a.id)">
                    <span class="seal-opt__n"><b>{{ a.sku }}</b> {{ a.name }}</span><small v-if="!dealer">{{ money(a.price) }}/{{ a.unit || 'м' }}</small></label>
                  <p v-if="!sealsOf('seal_contour').length" class="seal-dlg__note">Нет в «Материалах и ценах» (роль «Уплотнитель притвора»).</p>
                </div>
                <div class="seal-dlg__grp" role="radiogroup" aria-label="Остекление — под стеклопакет">
                  <span class="seal-dlg__h">Остекление <small>под СП{{ sealGlassMm ? ' ' + sealGlassMm + ' мм' : '' }}</small></span>
                  <label class="seal-opt" :class="{ 'is-on': !sealPick.seal_glass_id }" :title="sealDefault('seal_glass')?.name || 'не задан в справочнике'"><input type="radio" :checked="!sealPick.seal_glass_id" @change="setSeal('seal_glass_id', null)">
                    <span class="seal-opt__n">авто по толщине СП</span><small>{{ sealDefault('seal_glass')?.sku || '—' }}<template v-if="sealDefault('seal_glass') && beadFor(sealDefault('seal_glass').id)"> · штапик {{ beadFor(sealDefault('seal_glass').id) }}</template></small></label>
                  <label v-for="a in sealsOf('seal_glass')" :key="a.id" class="seal-opt" :class="{ 'is-on': +sealPick.seal_glass_id === a.id, 'is-off': sealFit(a) === false }"
                         :title="a.name + (a.dims ? ' · геометрия ' + a.dims : '') + (a.glass_from !== null || a.glass_to !== null ? ' · под СП ' + (a.glass_from ?? '…') + '–' + (a.glass_to ?? '…') + ' мм' : '') + (sealFit(a) === false ? (inFit(a) ? ' — по таблице штапиков с этим уплотнителем стеклопакет ' + sealGlassMm + ' мм не встаёт' : ' — под другой стеклопакет') : '')">
                    <input type="radio" :checked="+sealPick.seal_glass_id === a.id" @change="setSeal('seal_glass_id', a.id)">
                    <span class="seal-opt__n"><b>{{ a.sku }}</b> {{ a.name }}<small v-if="beadFor(a.id)" class="seal-opt__bead">штапик {{ beadFor(a.id) }}</small></span>
                    <small><i v-if="sealFit(a) === true" class="seal-opt__fit">✓</i><i v-else-if="sealFit(a) === false" class="seal-opt__fit is-bad">✗</i><template v-if="!dealer">{{ money(a.price) }}/{{ a.unit || 'м' }}</template></small></label>
                  <p v-if="!sealsOf('seal_glass').length" class="seal-dlg__note">Нет в «Материалах и ценах» (роль «Уплотнитель остекления»).</p>
                </div>
              </template>
              <extra-seal :extras="c.extras" :seals="[...sealsOf('seal_contour'),...sealsOf('seal_glass')]" :locked="orderLocked"/>
            </div>
            <div class="modal__foot"><button type="button" class="btn btn--sm" @click="sealDlg = false">Готово</button></div>
          </div>
        </div>
      </teleport>

      <!-- Бланк цеха на печать: отдельной копией вне окна — печатается только он -->
      <teleport to="body"><div v-if="shopBlankPrint && shopBlank" class="blank-print"><job-blank :job="shopBlank.job" :sheets="shopBlank.sheets"/></div></teleport>
      <!-- Детали расчёта: окно по размеру экрана, листается внутри; открывается кнопками над чертежом -->
      <div v-if="result && tab && !dealer" class="spec-dlg" @mousedown.self="tab = ''">
        <div class="spec-dlg__box" :class="{ 'is-stale': stale && tab!=='cuts', 'qc-report':tab==='mach'||tab==='glass' }" :style="dlgSize" role="dialog" aria-modal="true" aria-label="Детали расчёта" :aria-busy="stale ? 'true' : 'false'">
          <span class="spec-dlg__grip" title="Потяните — размер окна; двойной клик — как было" @pointerdown.prevent="dlgGrip" @dblclick.stop="dlgReset"></span>
          <div class="spec-dlg__head">
            <div class="spec-dlg__tabs">
              <button v-for="tb in specTabs" :key="tb.k" type="button" class="spec-dlg__tab" :class="{ 'is-active': tab === tb.k }" @click="tab = tb.k" @dblclick="if(tb.k==='hw' && hasWindowSash && !aluKits)openHardware();">
                <span class="stage-spec__ico" v-html="SPEC_ICONS[tb.k]"></span><span><b>{{ tb.t }}</b></span></button>
            </div>
            <i v-if="stale" class="calc-wait">пересчёт</i>
            <button type="button" class="spec__close" title="Закрыть (Esc)" @click="tab = ''">✕</button>
          </div>
          <material-card v-if="materialCardRow" :row="materialCardRow" :locked="orderLocked" @close="materialCardRow=null" @saved="materialCardSaved"/>
          <div class="spec-dlg__body">
        <section v-if="tab==='smart'" class="wp-tech">
          <strong>Умный технолог · {{curSys?.name}}</strong>
          <div style="max-height:16vh;overflow:auto"><div v-for="x in smartIssues" :key="x"><button v-if="issueSel(x)!=null" @click="tab='';goIssue(x)">На чертёж</button> {{x}}</div></div>
          <details v-if="result.engineering?.wind?.source">
            <summary>Ветер · {{Math.round(result.engineering.wind.pressure)}} Па · {{result.engineering.wind.source}}</summary>
            <p>Предварительная оценка до верха этажа. Сверьте район, расчётную высоту и коэффициенты с проектом.</p>
            <select aria-label="Город" v-model="site.city" @change="site.zone=''"><option value="">Город</option><option v-for="(v,k) in cities" :value="k">{{v[0]}}</option></select>
            <select aria-label="Район" v-model="site.zone"><option value="">{{cities[site.city]?.[1]?'Справочно · '+cities[site.city][1]:'Укажите район'}}</option><option v-for="i in 6" :value="String(i)">Район по проекту {{i}}</option></select>
            <select aria-label="Местность" v-model="site.terrain"><option value="">Местность</option><option v-for="i in [0,1,2,3,4]" :value="String(i)">Категория {{i}}</option></select>
            <label> Этаж <input style="width:58px" type="number" min="1" v-model.number="site.floor"></label>
            <label> Высота этажа, м <input style="width:65px" type="number" min="0" step="0.1" v-model.number="site.step"></label>
            <button :disabled="toolOff||!siteReady" @click="useSite">Задать для изделия · {{+(site.step*site.floor).toFixed(2)}} м</button>
            <button v-if="c.wind_site" :disabled="toolOff" @click="windChange('height',null)">Из настроек</button>
          </details>
          <h4>Остекление · по профилю и толщине</h4>
          <div v-for="s in techGlazing(result)">{{s}}</div>
          <p>Меняется основное заполнение. Сверьте формулу, цвет и теплотехнику. Уплотнение подбирается заново.</p>
          <select aria-label="Подбор остекления" v-if="smartGlass.length" @change="tryGlass(+$event.target.value);$event.target.value=''" :disabled="toolOff||smartBusy"><option value="">Подобрать комплект…</option><option v-for="(g,i) in smartGlass" :value="g.id">{{i===0?'★ ':''}}{{g.name}} · {{g.formula}} · {{g.thickness}} мм</option></select>
          <span v-else>Нет подходящих строк. Проверьте таблицу с технологом.</span>
          <template v-if="!dealer">
            <h4>Фурнитура · по открыванию, размерам и массе</h4>
            <template v-if="smartSets.length">
              Створка №{{selCell.sash.n}} · {{SASH_TYPES[selNode.sash]||'створка'}}
              <label v-if="selCell.hw_kit?.grip">Смещение от центра, мм <input type="number" step="0.5" style="width:80px" v-model.number="smartShift" :disabled="smartBusy"></label>
              <button :disabled="toolOff||smartBusy" @click="trySets">Сравнить комплекты ({{smartSets.length}})</button>
              <p v-if="isDoor(selNode.sash)">{{aluKits?'Комплект заменит индивидуальные позиции двери, кроме доводчика и шпингалета.':'Изменятся все двери изделия.'}}</p>
            </template>
            <p v-else>Выберите одну створку на чертеже. Для ручной комплектации откройте структуру фурнитуры.</p>
          </template>
          <p v-if="canCost&&!dealer"><button :disabled="toolOff||smartBusy" @click="costTrials">Сравнить себестоимость</button> Только варианты без новых замечаний · на весь тираж изделия</p>
          <p v-if="smartBusy||smartError">{{smartBusy?'Пересчёт…':smartError}}</p>
          <article v-for="v in trials">
            <b>{{v.title}} · изменение цены {{v.price}} ₸ · массы {{v.kg}} кг</b>
            <div v-if="canCost&&!dealer&&v.delta!=null">Себестоимость {{v.amount}} ₸ · {{v.delta<0?'экономия '+(-v.delta):'изменение +'+v.delta}} ₸</div>
            <div v-for="s in v.info">{{s}}</div>
            <div v-for="s in v.stop">⛔ {{s}}</div>
            <details v-if="v.review.length"><summary>Проверить с технологом ({{v.review.length}})</summary><div v-for="s in v.review">{{s}}</div></details>
            <button v-if="!v.stop.length" :disabled="toolOff||smartBusy" @click="applyTrial(v)">Применить и пересчитать</button>
          </article>
        </section>
        <ProductPassport v-else-if="tab==='passport'" :key="'passport'+prodIdx" :result="result" :order="String(passportOrder)" :title="meta.name" :allowed="canCost&&!dealer" :disabled="!!(busy||stale||error)"/>
        <EngineeringDesk v-else-if="tab==='engineering'" :initial="reviewStart" @drawing="showWindBar" :locked="orderLocked" @height="windChange('height',$event)" @insert="windChange('insert',$event)" @joint="windChange('joint',$event)" :key="'engineering'+prodIdx" :result="result" :disabled="!!(stale||busy||error)"/>
        <div v-else-if="tab === 'hw'" class="hwl hwl--tab" :class="{'hw-assembly':hwView==='asm' && hwList.hasKit}">
          <div v-if="hwList.hasKit" class="hwl__view" role="tablist" aria-label="Вид">
            <button type="button" role="tab" :class="{ 'is-active': hwView !== 'asm' }" :aria-selected="hwView !== 'asm'" @click="hwView = 'table'">Таблица</button>
            <button type="button" role="tab" :class="{ 'is-active': hwView === 'asm' }" :aria-selected="hwView === 'asm'" @click="hwView = 'asm'">Схема сборки</button>
            <button v-if="hwStructCells.length" type="button" title="Состав комплекта по створкам отдельным окном: заменить, убрать или добавить деталь" @click="tab = ''; openHwStruct()">Структура ✎</button>
          </div>
          <SashAssembly :focus-sku="issueSku" :photos="materialPhotos" :catalog-photos="photoIndex" :material-aliases="materialAliases" v-if="hwView === 'asm' && hwList.hasKit" :cells="result.geometry.cells" :start="selCell?.sash ? selCell.path : ''"
            :editable="!orderLocked" :kit-rows="hwItemsAll" :handle-colors="accList('handle')" :hw-params="catalog.hw_params || {}" :hw-flag="hwFlag" :node-at="asmNode" :handle-models="asmHandleModels" :acc="result.geometry.acc || {}" @edit="asmEdit"/>
          <template v-else>
          <grip-summary :groups="[{r:result,q:qtyNow}]"/>
          <table class="spec-t spec-t--hw">
            <thead><tr><th>Рисунок</th><th>Артикул</th><th>Наименование</th><th class="r">Кол-во</th></tr></thead>
            <tbody><tr v-for="b in hwList.rows" :key="b.key" @contextmenu="openMaterialCard(b,$event)">
              <td class="part-cell"><material-photo :hardware="b.part" :slot="b.part?.slot" :sku="b.sku" :name="b.name" :photos="materialPhotos" :catalog-photo="persistentPhoto(b)" :can-edit="canOpenMaterialCard(b)" @edit-material="openMaterialCard(b)"/></td>
              <td class="spec-t__sku">{{ displaySku(b) || '—' }}</td>
              <td>{{ b.part?.locks ? b.name.replace(/ · [0-9]+ SK$/,'').replace(/ SK (?=[0-9])/,' ') : b.name }}{{ b.part ? pinLabel(b.part) : '' }}<button v-if="canOpenMaterialCard(b)" class="mc-edit no-print" type="button" title="Карточка: артикул, название, цена и фото" aria-label="Открыть карточку материала" @click.stop="openMaterialCard(b)">✎</button></td>
              <td class="r"><b>{{ compactQty(b.qty) }}</b> {{ b.unit }}</td>
            </tr></tbody>
          </table>
          <p v-if="hwList.noHw.length" class="muted small">Без фурнитуры: {{ hwList.noHw.map((n) => 'створка ' + n).join(', ') }}</p>
          </template>
        </div>
        <!-- Стыки и крепёж: соединения и брусья рядом, ниже — что добавили правила -->
        <!-- Обработка алюминия: профиль полосой, отметки с размерами от торца (типовые размеры — уточнить в настройках) -->
        <div v-if="tab === 'mach' && result?.machining" class="mach">
          <p class="muted small">{{ result.machining.note }}</p>
          <div v-for="(p, k) in result.machining.pieces" :key="k" class="mach__row">
            <div class="mach__h"><b>{{ p.piece }}</b><small>L = {{ p.len }} мм · размеры {{ p.from }}</small></div>
            <svg class="mach__svg" width="100%" :height="p.marks.some((m, j) => machRow(p, j)) ? 72 : 58" role="img" :aria-label="p.piece">
              <rect x="0" y="4" width="100%" height="16" rx="2" class="mach__bar"/>
              <svg v-for="(m, j) in p.marks" :key="j" :x="(m.pos / p.len * 100) + '%'" y="0" overflow="visible">
                <rect v-if="m.kind === 'drain'" x="-7" y="9" width="14" height="6" rx="3" class="mach__drain"/>
                <rect v-else-if="m.kind === 'cut'" x="-9" y="6" width="18" height="12" class="mach__cut"/>
                <circle v-else cx="0" cy="12" r="4.5" :class="'mach__' + m.kind"/>
                <line x1="0" y1="20" x2="0" :y2="machRow(p, j) ? 48 : 34" class="mach__tick"/>
                <text x="0" :y="machRow(p, j) ? 60 : 46" text-anchor="middle" class="mach__pos">{{ m.pos }}</text>
              </svg>
            </svg>
            <ul class="mach__list"><li v-for="(m, j) in p.marks" :key="j"><span class="mach__num">{{ m.pos }}</span> {{ m.text }}</li></ul>
          </div>
        </div>
        <div v-if="tab === 'joints'" class="jnt">
          <div class="jnt__cols">
            <table class="spec-t">
              <thead><tr><th colspan="2">Соединение</th><th>Как выполняется</th><th class="r">Шт</th></tr></thead>
              <tbody><tr v-for="j in jointRows.joins" :key="j.code">
                <td class="jnt__ico"><joint-icon :code="j.code"/></td><td><b>{{ j.name }}</b></td><td class="muted">{{ j.method }}</td><td class="r"><b>{{ j.count }}</b></td></tr></tbody>
            </table>
            <table class="spec-t">
              <thead><tr><th>Брусья</th><th>Длины, мм</th><th class="r">Шт</th></tr></thead>
              <tbody><tr v-for="j in jointRows.bars" :key="j.code"><td><b>{{ j.name }}</b></td><td class="muted">{{ j.lens }}</td><td class="r"><b>{{ j.count }}</b></td></tr></tbody>
            </table>
          </div>
          <table v-if="jointRows.rules.length" class="spec-t">
            <thead><tr><th>Крепёж и расходники по правилам</th><th>За что</th><th class="r">Кол-во</th><th class="r">Сумма</th></tr></thead>
            <tbody>
              <tr v-for="(b, i) in jointRows.rules" :key="i">
                <td><b>{{ b.name }}</b> <small class="muted">{{ b.sku }}</small></td>
                <td class="muted">{{ b.rules.join(' · ') }}</td>
                <td class="r nowrap">{{ num(b.qty, b.unit === 'шт' || b.unit === 'компл' ? 0 : 2) }} {{ b.unit }}</td><td class="r nowrap">{{ canCost ? money(b.cost) : '—' }}</td>
              </tr>
            </tbody>
            <tfoot v-if="canCost"><tr><td colspan="3">Итого по правилам</td><td class="r"><b>{{ money(jointRows.rulesCost) }}</b></td></tr></tfoot>
          </table>
          <p class="muted small">Сколько чего ставить — в <a href="/rules/kit" target="_blank">«Правила конструктора → Комплектация»</a>, саморезы — в <a href="/rules/fasteners" target="_blank">«Крепёж»</a>.</p>
        </div>
        <material-order v-if="shopOrder" :photos="materialPhotos" :list="shopOrder.list" :label="shopOrder.label" :can-cost="canCost" :missing="scopeMiss" :changed="stale || busy || shopOrder.source !== scopeSrc" @close="shopOrder=null"/>

        <div v-if="tab==='bom'||tab==='cuts'" class="spec-scope">
          <span class="seg seg--xs" role="group" aria-label="Изделия расчёта" style="max-width:100%;overflow-x:auto">
            <button v-for="(o,i) in productChoices" :key="i" type="button" :class="{'is-active':scopeNow!=='all'&&o.on}" :title="o.title" @click="showProduct(i)">№{{i+1}} · {{o.name}} · {{o.qty}} шт</button>
            <button v-if="multiSave" type="button" :class="{'is-active':scopeNow==='all'}" @click="priceEdit=null;specScope='all'">Весь расчёт</button>
          </span>
          <label v-if="scopeNow!=='all'&&qtyNow>1" class="check check--sm"><input type="checkbox" :checked="scopeNow==='one'" @change="specScope=$event.target.checked?'one':'qty'">Показать 1 шт</label>
          <small v-if="scopeMiss" role="alert">Не посчитано изделий · {{scopeMiss}}</small>
        </div>
        <!-- Спецификация: строки по группам, у группы — сумма -->
        <div v-if="tab === 'bom'">
          <div class="whip-head">
            <button class="btn btn--sm" type="button" @click="openMaterials" :disabled="busy || stale">Заказ материалов</button>
            <template v-if="canCost&&cutMoney.rows.length">
              <label class="check check--sm"><input type="checkbox" :checked="wasteOn" :indeterminate="wasteMixed" :disabled="wasteLocked||busy||stale" @change="setWaste($event.target.checked)">Включить отходы в себестоимость</label>
              <span title="Пропил, торцовка и короткие обрезки. Деловые остатки и запас упаковок исключены.">Отходы · профиль <b>{{ money(wasteTotals.profile) }}</b> · металл <b>{{ money(wasteTotals.metal) }}</b></span>
            </template>
            <button type="button" class="link-btn" @click="specScope=scopeNow; tab='cuts'">Раскрой и остатки ›</button>
          </div>
          <div v-if="bomReview && scopeNow==='one'" class="review-note no-print">
            <span>{{reviewRefs.size?'Выделено для сверки · '+reviewRefs.size:'Нет привязки к справочнику. Пересчитайте изделие.'}}</span>
            <a v-for="link in settingsFor(bomReview)" :key="link.href" :href="link.href" target="_blank" rel="noopener">{{link.label}} ↗</a>
            <button type="button" class="link-btn" @click="bomReview=''">Снять выделение</button>
          </div>
          <small v-if="canCost && canCatalog && !dealer && !orderLocked" class="mc-table-hint no-print">✎ — карточка товара. Для объединённых и расчётных строк — открыть исходный товар в прайсе.</small>
          <details class="cost-review no-print" v-if="canCost&&!dealer&&!busy&&!stale&&costReview.rows.length" :key="scopeNow">
            <summary>Контроль себестоимости · {{costReview.rows.length}} поз.
              <span v-for="(n,k) in costReview.counts" :key="k">{{k}} · {{n}}</span>
              <span v-if="costReview.counts['оценка']">{{costReview.estimate==null?'Смешанная оценка':'По оценке '+money(costReview.estimate)}}</span>
            </summary>
            <label>Показать <select v-model="priceFilter"><option value="">Все замечания</option><option v-for="(n,k) in costReview.counts" :key="k" :value="k">{{k}} · {{n}}</option></select></label>
            <small> Одна позиция может иметь несколько отметок. Сумма оценочных строк уже входит в себестоимость. Разные цены проверяйте по изделиям.</small>
            <div class="cost-review-scroll">
              <button v-for="(a,i) in priceRows" :key="i" type="button" @click="locateCost(a.row)" title="Показать в спецификации">
                <b>{{displaySku(a.row)||'—'}}</b><span>{{a.row.name}}</span><span>{{a.flags.join(' · ')}}</span><b>{{money(a.row.cost)}} ↓</b>
              </button>
              <small v-if="!priceRows.length">Нет позиций в выбранной категории.</small>
            </div>
          </details>
          <table class="spec-t spec-t--bom">
            <thead><tr><th>Фото</th><th>Артикул</th><th>Наименование</th><th class="r">Нетто</th><th class="r">Расход</th><th>Ед.</th><th class="r">Цена</th><th class="r">Сумма</th></tr></thead>
            <tbody v-for="g in bomGroups" :key="g.name">
              <tr class="spec-t__grp"><td colspan="7">{{ g.name === 'Армирование' ? 'Металл · армирование' : g.name }} <small>{{ g.rows.length }}</small></td><td class="r">{{ canCost ? money(g.cost) : '' }}</td></tr>
              <tr v-for="b in g.rows" :key="b.key" tabindex="-1" :class="{ 'review-hit':markedPart(b), 'is-noprice': b.no_price }" @contextmenu="openMaterialCard(b,$event)"
                  :title="(b.no_price ? 'Нет цены — укажите в «Материалы и цены». ' : '') + (b.rules?.length ? 'Правила: ' + b.rules.join('; ') : '')">
                <td class="part-cell"><material-photo :hardware="hardwareBySku.get(b.sku)" :slot="hardwareBySku.get(b.sku)?.slot" :cuts="scopeNow==='one'?result?.cuts:[]" :sku="b.sku" :name="b.name" :photos="materialPhotos" :catalog-photo="persistentPhoto(b)" :can-edit="canOpenMaterialCard(b)" @edit-material="openMaterialCard(b)"/></td>
                <td class="spec-t__sku"><button type="button" class="alu-node-link no-print" v-if="tech&&scopeNow==='one'&&b.sku&&b.src?.type!=='labor'" @click.stop="openNode(b.sku)" title="Узел и детали">↗</button><span :title="displaySku(b)!==b.sku?'Технический код: '+b.sku:''">{{ displaySku(b) }}</span> <small v-if="b.provisional && canCost" title="Условная цена. Нажмите на цену для замены." style="color:#925709">≈ оценка</small></td>
                <td>{{ b.name }}<button v-if="canOpenMaterialCard(b)" class="mc-edit no-print" type="button" title="Карточка: артикул, название, поставщик, цена и фото" aria-label="Открыть карточку материала" @click.stop="openMaterialCard(b)">✎</button><a v-for="rn in b.rules || []" :key="rn" class="rule-ico" :href="'/rules/kit?rule=' + encodeURIComponent(rn)" target="_blank" :title="'Добавлено правилом «' + rn + '» — открыть в новой вкладке'">⚙</a></td>
                <td class="r">{{ compactQty(b.net) }}</td><td class="r">{{ compactQty(b.qty) }}</td><td class="muted">{{ b.unit }}</td>
                <td class="r pe-cell">
                  <span v-if="!canCost" class="muted">—</span>
                  <span v-else-if="b.mixedPrice" title="Цены различаются по изделиям, сумма учтена по строкам">разные</span>
                  <span v-else-if="b.pending_pick||b.no_art" class="noprice-tag">уточнить подбор</span>
                  <span v-else-if="orderLocked" title="Заказ закрыт замком — цену не изменить"><span v-if="b.no_price" class="noprice-tag">нет цены</span><template v-else>{{ money(b.price) }}</template></span>
                  <button v-else type="button" class="pe-btn" :class="{ 'is-over': b.over }" title="Изменить цену" @click="openPrice(b)">
                    <span v-if="b.no_price" class="noprice-tag">нет цены</span><template v-else>{{ money(b.price) }}</template> <i>✎</i></button>
                  <div v-if="priceEdit && priceEdit.key === b.key" class="pe-pop" @click.stop>
                    <div class="pe-pop__title">{{ b.name }}</div>
                    <div class="pe-pop__row">
                      <input type="number" autofocus step="any" min="0" v-model.number="priceEdit.value" @keydown.enter="savePrice('item')" @keydown.esc.prevent="priceEdit = null">
                      <span class="muted small">₸ за {{ b.unit }}</span>
                    </div>
                    <p v-if="b.over" class="muted small">В справочнике: {{ money(b.base_price) }}</p>
                    <p v-if="priceTarget(b) && (priceTarget(b).cur || priceTarget(b).k !== 1) && priceToCatalog(b, priceEdit.value) !== null" class="muted small"
                       title="Цена строки считается из цены справочника: курс валюты, доплата за цвет в массе или протянутый уплотнитель, наценка цвета ламинации">
                      В справочник ляжет: <b>{{ priceTarget(b).cur ? String(priceToCatalog(b, priceEdit.value)).replace('.', ',') + ' ' + (CUR_SIGN[priceTarget(b).cur] || priceTarget(b).cur) : money(priceToCatalog(b, priceEdit.value)) }}</b></p>
                    <div class="pe-pop__btns">
                      <button type="button" class="btn btn--sm" @click="savePrice('item')" title="Цена меняется только в этом расчёте, справочник не трогаем">Только для этого изделия</button>
                      <button type="button" class="btn btn--ghost btn--sm" :disabled="!priceTarget(b) || !canCatalog" @click="savePrice('catalog')"
                              :title="priceTarget(b) ? 'Новая цена в справочнике («Материалы и цены», набор фурнитуры или параметры расчёта) — для всех будущих расчётов' : 'Цена этой строки рассчитывается (сумма, процент, коэффициент) — постоянную цену меняйте в настройках'">{{ b.no_price ? 'Добавить цену в справочник' : 'Заменить в справочнике' }}</button>
                      <button v-if="b.over" type="button" class="btn btn--ghost btn--sm" @click="savePrice('reset')">Вернуть из справочника</button>
                      <button type="button" class="btn btn--ghost btn--sm" @click="priceEdit = null">Отмена</button>
                    </div>
                    <p v-if="priceEdit.msg" class="alert alert--error">{{ priceEdit.msg }}</p>
                  </div>
                </td><td class="r"><b>{{ canCost ? money(b.cost) : '—' }}</b></td>
              </tr>
            </tbody>
            <tfoot v-if="canCost && scopeNow !== 'one'"><tr><td colspan="7">Себестоимость {{ scopeNow === 'all' ? 'всего расчёта (' + scopeQty + ' шт)' : 'за ' + qtyNow + ' шт' }}</td><td class="r"><b>{{ money(scopeCost) }}</b></td></tr></tfoot>
            <tfoot v-else-if="canCost"><tr><td colspan="7">Себестоимость изделия<template v-if="qtyNow > 1">, 1 шт</template></td><td class="r"><b>{{ money(t.cost) }}</b></td></tr>
              <tr v-if="qtyNow > 1"><td colspan="7">Себестоимость за {{ qtyNow }} шт</td><td class="r"><b>{{ money(costAll) }}</b></td></tr></tfoot>
          </table>
        </div>
        <!-- Раскрой: хлыст как профиль, рез 45°/90°, пропил, остаток; справа — сколько хлыста ушло в дело -->
        <div v-if="tab==='cuts' && (busy || stale)" :class="error?'alert alert--error':'qc-progress'" role="status">{{error || 'Пересчитываем раскрой и остатки…'}} </div>
          <template v-if="tab==='cuts' && !busy && !stale">
          <div class="cutv">
          <button type="button" class="btn btn--sm" @click="openMaterials" :disabled="busy || stale">Заказ материалов</button>
          <div class="cutv__legend">
            <span><i class="cutv__sw cutv__sw--piece"></i>отрезок (рез 45° — скошенный край)</span>
            <span><i class="cutv__sw cutv__sw--rem"></i>деловой остаток — на склад</span>
            <span><i class="cutv__sw cutv__sw--waste"></i>отход</span>
            <label class="check check--sm" title="Показать под каждым хлыстом все резы слева направо"><input type="checkbox" v-model="showCutOrder">Порядок резов</label>
            <span v-if="scopeNow==='all'">Поз. — номер изделия в списке сверху</span>
            <span class="cutv__tot">хлыстов: <b>{{ cutView.whips }}</b> · в дело <b>{{ cutView.use }}%</b> · остаток <b>{{ num(cutView.rem / 1000, 1) }} м</b> · отход <b>{{ cutView.waste }}%</b></span>
          </div>
          <small class="muted">Авто выбирает меньше хлыстов. При равном расходе действует настройка цеха. «По 1» и «По 2» задают способ резки для артикула на вкладке одного изделия.</small>
          <section v-for="cut in cutView.list" :key="(cut.material||'') + '|' + (cut.article_id || cut.sku) + '|' + cut.name + '|' + cut.whip" class="cutv__item">
            <header class="cutv__head">
              <span v-if="cut.roleName" class="cutv__role">{{ cut.roleName }}</span><b>{{ cut.sku }}</b><span class="cutv__name">{{ cut.name }}{{ cut.finish && !cut.name.endsWith(' · '+cut.finish) ? ' · '+cut.finish : '' }}</span>
              <!-- Как резать профиль этого изделия: по одному хлысту или два хлыста вместе; по умолчанию — как в настройках цеха -->
              <span v-if="cut.article_id && cut.pieces > 1 && scopeNow === 'one'" class="seg seg--xs cutv__pair" :class="{ 'is-own': cutPairOwn(cut) }" role="group" aria-label="Резать по одному хлысту или два вместе"
                :title="'По настройкам цеха: ' + (cut.pair_def ? '2 хлыста вместе' : '1 хлыст') + (cutPairOwn(cut) ? ' · для этого изделия выбрано своё' : '') + '. Карта раскроя пересчитывается сразу'">
                <button v-for="n in [0, 1, 2]" :key="n" type="button" :class="{ 'is-active': cutPairNow(cut) === n, 'is-two': n === 2 }" :aria-pressed="cutPairNow(cut) === n"
                  :disabled="orderLocked" @click="setCutPair(cut, n)">{{ ['Авто','По 1','По 2'][n] }}</button>
              </span>
              <span class="cutv__chips" v-if="cut.shortLen">
                <span>{{cut.pieces}} × {{cut.shortLen}} мм · {{num(cut.pieces*cut.shortLen/1000,3)}} м без пропила</span>
                <button v-if="cut.one && cut.whips>1 && !orderLocked" type="button" class="btn btn--sm" @click="setCutPair(cut,1)">По 1 · достаточно одного хлыста</button>
              </span>
              <span class="cutv__chips"><span v-if="cut.pattern_saved" class="is-ok" title="По сравнению с обычной укладкой от длинных отрезков к коротким">Раскрой · экономия {{ cut.pattern_saved }} хл.</span><span v-else-if="cut.saved_whips" class="is-ok">Авто · экономия {{ cut.saved_whips }} хл.</span><span>{{ cut.pieces }} отр.</span><span>{{ cut.whips }} × {{ cut.whip }} мм</span>
                <span v-if="cut.pvc_min_key">На склад от {{cut.remnant_min}} мм</span>
                <span v-if="cut.rem" class="is-rem" title="Деловой остаток — уходит на склад и идёт в следующие заказы">остаток {{ num(cut.rem / 1000, 2) }} м</span>
                <span :class="cut.waste > 20 ? 'is-bad' : cut.waste > 10 ? 'is-mid' : 'is-ok'" title="Отход — обрезки короче делового остатка и пропилы">отход {{ cut.waste }}%</span></span>
            </header>
            <div v-for="(bar, i) in cut.bars" :key="i" class="cutv__row">
              <span class="cutv__n" :class="{ 'is-pair': bar.count === 2 }" :title="bar.count === 2 ? 'Два хлыста сложены вместе — режутся парой' : 'Хлыст ' + (i + 1)">{{ bar.count === 2 ? (bar.rep > 1 ? bar.rep + '×2' : '2 хл.') : bar.rep > 1 ? '×' + bar.rep : i + 1 }}</span>
              <cut-bar :bar="bar" :whip="cut.whip" :kerf="cut.kerf ?? cutKerf" :trim="cut.trim ?? cutTrim" :trim-end="cut.trim_end ?? null" :color="cutColor" :show-order="showCutOrder" compact/>
              <span class="cutv__use" :title="'В дело ушло ' + bar.use + '% хлыста'"><i :style="{ width: bar.use + '%' }"></i>{{ bar.use }}%</span>
            </div>
          </section>
        </div>
        <p v-if="tab==='cuts' && canCost && purchase.incomplete" class="muted small">Сумма закупки неполная. Проверьте длины, цены и расчёт изделий в спецификации.</p>
        <!-- Закуп по раскрою: целые хлысты, что из них уходит в окно (отрезки + отход) и что остаётся на складе (деловые остатки) -->
        <div v-if="tab === 'cuts' && canCost && cutMoney.rows.length && !purchase.incomplete" class="cutv__money">
          <h4>Закуп профиля по раскрою ({{ scopeNow === 'all' ? 'весь расчёт, ' + scopeQty + ' шт' : scopeNow === 'qty' ? 'на ' + qtyNow + ' шт' : 'на 1 изделие' }})</h4>
          <table class="spec-t">
            <thead><tr><th>Профиль</th><th class="r">Чисто, м</th><th class="r">Хлыстов</th><th class="r">Закуп, м</th><th class="r">Закуп, сумма</th>
              <th class="r" title="Деловые остатки (не короче «деловой остаток от») — на склад">На склад, м</th><th class="r">На склад, сумма</th>
              <th class="r" title="Обрезки короче делового остатка, кант и пропилы">Отход, м</th><th class="r">Отход, сумма</th></tr></thead>
            <tbody><tr v-for="r in cutMoney.rows" :key="r.k"><td><b>{{ r.sku }}</b> <small class="muted">{{ r.name }}</small></td>
              <td class="r">{{ num(r.net, 2) }}</td><td class="r">{{ r.whips }} × {{ num(r.whip / 1000, 3) }}</td><td class="r">{{ num(r.buy, 2) }}</td><td class="r">{{ money(r.buyS) }}</td>
              <td class="r">{{ num(r.rem, 2) }}</td><td class="r">{{ money(r.remS) }}</td><td class="r">{{ num(r.waste, 2) }}</td><td class="r">{{ money(r.wasteS) }}</td></tr></tbody>
            <tfoot><tr><td colspan="4">Итого</td><td class="r"><b>{{ money(cutMoney.buy) }}</b></td><td></td><td class="r"><b>{{ money(cutMoney.rem) }}</b></td><td></td><td class="r"><b>{{ money(cutMoney.waste) }}</b></td></tr></tfoot>
          </table>
          <p class="muted cutv__note">Полезные остатки возвращаются на склад. {{wasteMixed?'Учёт отходов задан отдельно по изделиям.':wasteOn?'Пропил, торцовка и короткие обрезки включены в себестоимость.':'Отходы исключены из себестоимости.'}}</p>
        </div>
        </template>
          <!-- Заполнения: одинаковые (заполнение, размер, опции) — одной строкой с количеством и ячейками; стеклопакеты и сэндвич-панели — отдельно -->
        <!-- Бланк «Задание в цех» — тот же лист, что в задании в производстве, по этому изделию -->
        <div v-if="tab === 'blank'" class="spec-blank">
          <div class="spec-blank__bar">
            <span class="muted small">Все изделия {{ orderId ? 'сохранённого заказа' : 'расчёта' }}<template v-if="shopBlank"> · {{shopBlank.sheets.products.length}} поз.</template></span>
            <button type="button" class="btn btn--sm" :disabled="!shopBlank || blankPending" @click="printShopBlank">Печать / PDF</button>
          </div>
          <p v-if="blankPending" class="qc-progress" role="status">Подготавливаем все изделия…</p>
          <p v-else-if="blankError||blankMissing.length" class="alert alert--error" role="alert">{{blankError||'Не рассчитано: '+blankMissing.join(', ')}} <button type="button" class="btn btn--sm" @click="retryBlank">Повторить</button></p>
          <job-blank v-else-if="shopBlank" :job="shopBlank.job" :sheets="shopBlank.sheets"/>
        </div>
        <div v-if="tab === 'glass'">
          <table class="spec-t spec-t--fill">
            <thead><tr>
              <th class="c">№</th><th>Заполнение</th><th class="r">Ширина × высота, мм</th><th v-if="!c.item">Где</th>
              <th v-if="qtyN > 1" class="r" title="Штук в одном изделии">На 1 изд.</th>
              <th class="r" :title="qtyN > 1 ? 'Сколько делать на ' + qtyN + ' изд.' : 'Сколько делать'">{{ qtyN > 1 ? 'Всего, шт' : 'Кол-во, шт' }}</th>
              <th class="r" title="Площадь всех штук строки">м²{{ qtyN > 1 ? ' всего' : '' }}</th>
              <th class="r">Масса 1 шт</th><th class="c">На что обратить внимание</th></tr></thead>
            <tbody v-for="gr in fillGroups" :key="gr.k">
              <tr class="spec-t__grp"><td :colspan="(c.item ? 7 : 8) + (qtyN > 1 ? 1 : 0)">{{ gr.name }}
                <small>{{ gr.rows.length }} разм. · {{ gr.n * qtyN }} шт<template v-if="qtyN > 1"> ({{ gr.n }} × {{ qtyN }} изд.)</template> · {{ num(gr.area * qtyN, 2) }} м²</small></td></tr>
              <tr v-for="f in gr.rows" :key="f.key">
                <td class="c"><b>{{ f.no }}</b></td>
                <td><span class="fill-cut" v-html="f.cut" :title="'Разрез: ' + f.formula"></span><b class="fill-f">{{ f.formula }}</b> <small class="muted">{{ f.thick ? f.thick + ' мм' : '' }}</small>
                  <span v-if="f.own && !dealer" class="v110-own-badge" title="Стеклопакет своей сборки: в цене — стёкла за м², рамка, герметики и сито — строками спецификации">своя сборка</span><br><small class="muted">{{ f.about }}</small></td>
                <td class="r nowrap"><b>{{ f.w }} × {{ f.h }}</b><br><small class="muted">{{ num(f.area, 3) }} м² / шт</small></td>
                <td v-if="!c.item" class="fill-where" :title="f.placeTitle">{{ f.place }}</td>
                <td v-if="qtyN > 1" class="r">{{ f.n }}</td>
                <td class="r"><b class="fill-qty">{{ f.n * qtyN }}</b></td>
                <td class="r">{{ num(f.area * f.n * qtyN, 2) }}</td>
                <td class="r nowrap">{{ f.kg ? num(f.kg, 1) + ' кг' : '—' }}</td>
                <td class="c"><span v-for="n in f.notes" :key="n.x" class="fill-note" :class="'fill-note--' + n.t">{{ n.x }}</span><span v-if="!f.notes.length" class="muted small">—</span></td>
              </tr>
            </tbody>
            <tfoot><tr>
              <td :colspan="c.item ? 3 : 4">Итого: {{ fillTotals.sizes }} разм.</td>
              <td v-if="qtyN > 1" class="r"><b>{{ fillTotals.n }}</b></td>
              <td class="r"><b>{{ fillTotals.n * qtyN }}</b></td>
              <td class="r"><b>{{ num(fillTotals.area * qtyN, 2) }}</b></td>
              <td class="r nowrap" :title="'Масса всех штук' + (qtyN > 1 ? ' на ' + qtyN + ' изд.' : '')"><b>{{ fillTotals.kg ? 'Σ ' + num(fillTotals.kg * qtyN, 1) + ' кг' : '' }}</b></td>
              <td></td></tr></tfoot>
          </table>
          <glass-cut-mini v-if="fillGroups.some((g) => g.k === 'glass')" :cells="result.geometry.cells" :qty="qtyN"/>
        </div>
          </div>
        </div>
      </div>
    </div>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    // ----- Дилер: цена дилера и его заказы (/dealer/*), без технических вкладок, наценок, правки цен и состава фурнитуры -----
    const scoped = draftScope(auth.user);
    const dealer = auth.user?.role === 'dealer';
    let revision = null;
    const saveConflict = ref(false);
    /** Имя клиента дилера для нового черновика (необязательно). */
    const dealEnd = ref('');
    const capi = dealer ? dealerApi(() => dealEnd.value) : api;
    /** Адрес заказа: у дилера — в его разделе (/dealer/orders/…). */
    const P = (path) => (dealer ? '/dealer' + path : path);
    const catalog = ref(null);
    const c = ref(null);
    const result = ref(null);
    const error = ref('');
    /** Подсказка «так нельзя» — изделие не менялось, поэтому без кнопок отката. */
    const hint = ref('');
    const loadError = ref('');
    const busy = ref(false);
    /** На экране цена и детали не для текущего изделия: изменение ждёт ответа расчёта. */
    const stale = ref(false);
    const selected = ref(null);
    watch(() => selected.value, () => { hint.value = ''; });
    const reviewStart=ref('heat');
    function openReview(){pop.value='';reviewStart.value='issues';tab.value='engineering'}
    function showWindBar(no){
      if(stale.value||busy.value||error.value)return;
      const bar=result.value?.geometry?.mullions?.[no-1];
      if(!bar||bar.path==null||bar.i==null||bar.inner)return;
      tab.value='';
      select('m:'+bar.path+':'+bar.i);
      nextTick(()=>document.querySelector('.ctor .drawing')?.scrollIntoView({block:'nearest'}));
    }
    const prodIdx = ref(0);
    const tab = ref('');
    const pricing=calcQueue(data=>capi.calc(data));
    let priceEpoch=0;
    watch(tab,k=>{if(!k)reviewStart.value='heat'}); // вкладка «Деталей расчёта»; '' — свёрнуто
    const hwView = ref('table'); // вкладка «Фурнитура»: таблица или схема сборки по створкам
    // Окно деталей расчёта: размер тянут за правый нижний угол (мышью и пальцем), он запоминается; окно — по центру,
    // поэтому угол идёт за указателем при двойном шаге размера
    const DLG_KEY = 'pw.specDlgSize';
    const dlgSz = ref((() => { try { const v = JSON.parse(localStorage.getItem(DLG_KEY) || 'null'); return v && v.w > 0 && v.h > 0 ? v : null; } catch { return null; } })());
    const dlgSize = computed(() => (dlgSz.value ? { width: 'min(' + dlgSz.value.w + 'px, 100%)', height: 'min(' + dlgSz.value.h + 'px, 100%)' } : null));
    function dlgGrip(e) {
      const r = e.currentTarget.parentElement.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
      const move = (ev) => {
        dlgSz.value = { w: Math.round(Math.max(520, Math.min(window.innerWidth, r.width + 2 * (ev.clientX - x0)))),
          h: Math.round(Math.max(360, Math.min(window.innerHeight, r.height + 2 * (ev.clientY - y0)))) };
      };
      const up = () => {
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        try { if (dlgSz.value) localStorage.setItem(DLG_KEY, JSON.stringify(dlgSz.value)); } catch { /* приватный режим */ }
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    }
    function dlgReset() {
      dlgSz.value = null;
      try { localStorage.removeItem(DLG_KEY); } catch { /* приватный режим */ }
    }
    const meta = reactive({ name: '', order_id: '' });
    const calcId = ref(null);
    const orderId = computed(() => route.params.orderId || null);
    const orderInfo = ref(null);
    const orders = ref([]);
    // ----- Замок заказа: изделие можно смотреть и прикидывать, но не сохранять; снимают в заказе -----
    /** Замок по ответу GET /calculations/{id} (order_locked), по строке заказа в быстром расчёте или по отказу 423. */
    const calcLocked = ref(false);
    /** Строка заказа этого расчёта в быстром расчёте: номер и клиент заказа под замком. */
    const calcOrder = ref(null);
    /** Сохранённая цена позиции: живой пересчёт под замком может отличаться от цены в заказе. */
    const savedItem = ref(null);
    // orderInfo — только в заказе: после перехода в быстрый расчёт (тот же экземпляр конструктора) он прежний
    const orderLocked = computed(() => (!!orderId.value && !!orderInfo.value?.locked_at) || calcLocked.value);
    const lockOrderId = computed(() => orderId.value || (orderLocked.value && meta.order_id && meta.order_id !== 'new' ? meta.order_id : null));
    const lockTitle = computed(() => {
      if (dealer) return 'Заказ уже отправлен изготовителю — изделия в нём меняет менеджер завода';
      const o = orderId.value && orderInfo.value?.locked_at ? orderInfo.value : calcOrder.value;
      return o?.locked_at ? `Замок: ${o.locked_by || '—'}, ${fmtDate(o.locked_at)}` : 'Заказ закрыт замком';
    });
    const LOCK_MSG = dealer ? 'Заказ уже отправлен — изделия в нём меняет менеджер завода' : 'Заказ закрыт замком — снимите замок, чтобы изменить';
    /** Сервер отказал из-за замка (поставили, пока изделие было открыто) — включить замок и на экране. */
    function lockedNow(e) {
      if (e?.errors?.revision) return;
      if (e?.status !== 423 && !(dealer && e?.status === 409)) return; // у дилера 409 — заказ уже отправлен (как замок)
      // быстрый расчёт: замок на другом заказе, куда сохраняли, — убрать его из списка и выбрать заново
      const tgt = meta.order_id;
      if (!orderId.value && tgt && tgt !== 'new' && String(tgt) !== String(calcOrder.value?.id ?? '')) {
        orders.value = orders.value.filter((o) => String(o.id) !== String(tgt));
        meta.order_id = '';
        return;
      }
      calcLocked.value = true;
      if (orderId.value) capi.order(orderId.value).then((r) => (orderInfo.value = r.data)).catch(() => {});
    }
    /** Диапазон толщин заполнения [от, до, название] для системы ячейки (своя система блока или изделия). */
    function glassRange(path) {
      if (!c.value || !catalog.value) return null;
      let id = c.value.system_id;
      if (path != null && path !== '*' && typeof path === 'string' && !path.includes(':')) {
        const p = path.split('.').filter((x) => x !== '');
        let n = c.value.root;
        for (const i of p) {
          n = n?.children?.[+i];
          if (n?.system_id) id = n.system_id;
        }
      }
      const s = catalog.value.systems.find((x) => +x.id === +id);
      return s ? [+s.glass_min, +s.glass_max, s.name, beadRanges(s)] : null;
    }
    /** Системы деревом для выбора: бренд → его оконные системы; двери — отдельными группами. */
    const sysGroups = computed(() => {
      const out = new Map();
      for (const s of catalog.value?.systems || []) {
        const label = (s.brand || 'Прочие') + (s.kind === 'door' ? ' — двери' : s.kind === 'facade' ? ' — фасады' : '');
        if (!out.has(label)) out.set(label, { label, list: [], door: s.kind === 'door' ? 1 : s.kind === 'facade' ? 2 : 0 });
        out.get(label).list.push(s);
      }
      return [...out.values()].sort((a, b) => a.door - b.door);
    });
    const statuses = ref({});
    const dealClient = ref(null);
    const dealStatus = ref('new');
    const pickClient = ref(false);
    const dealDialog = ref(null), orderInput = ref(null), orderQuery = ref(''), dealVisible = ref(false);
    const currentClient = computed(() => orderId.value ? orderInfo.value?.client : dealClient.value);
    const orderLabel = n => String(n).startsWith('Ч-') ? 'Черновик · ' + n.slice(-4).toUpperCase() : '№ ' + n;
    const destination = computed(() => {
      if (orderId.value) return orderLabel(orderInfo.value?.number || orderId.value);
      if (!meta.order_id) return 'Только расчёт';
      if (meta.order_id === 'new') return dealer ? 'Черновик' : 'Новый заказ';
      return orderLabel(dealOrder.value?.number || meta.order_id);
    });
    const matchingOrders = computed(() => {
      const query = orderQuery.value.trim().toLowerCase().replace(/^№\s*/, '');
      const digits = query.replace(/\D/g,'');
      return dealOrders.value.filter(o => !query || String(o.number).toLowerCase().includes(query)
        || String(o.client_name || '').toLowerCase().includes(query)
        || (digits && !/[a-zа-яё]/i.test(query) && String(o.client_phone || '').replace(/\D/g,'').includes(digits)));
    });
    function showOrders() {
      pickClient.value = false;
      orderQuery.value = '';
      nextTick(() => orderInput.value?.focus());
    }
    const recentIds=ref([]);
    const recentKey=scoped('ctor.clients');
    function lastContacts(){
      try {return JSON.parse(localStorage.getItem(recentKey)||'[]').map(Number).filter(n=>n>0);}catch{return [];}
    }
    function openDeal(section) {
      if(!dealer && section==='client'){
        const latest=[...orders.value].sort((a,b)=>b.id-a.id).map(o=>Number(o.client_id)).filter(Boolean);
        recentIds.value=[...new Set([...lastContacts(),...latest])].slice(0,5);
      }
      if (orderLocked.value && !multiSave.value) return;
      pop.value = '';
      orderQuery.value = '';
      pickClient.value = !dealer && !orderLocked.value && (!!orderId.value || section === 'client');
      dealVisible.value = true;
      nextTick(() => {
        if (!dealDialog.value || dealDialog.value.open) return;
        dealDialog.value.showModal();
        if (pickClient.value) dealDialog.value.querySelector('.cpick__input')?.focus();
        else nextTick(()=>orderInput.value?.focus());
      });
    }
    function closeDeal() { dealDialog.value?.close(); }
    function chooseContact(cl) {
      if(cl?.id)try{localStorage.setItem(recentKey,JSON.stringify([...new Set([+cl.id,...lastContacts()])].slice(0,5)));}catch{}
      setDealClient(cl);
      closeDeal();
    }
    function chooseOrder(id) {
      if (orderId.value || (orderLocked.value && !multiSave.value)) return;
      if (id && id !== 'new' && !dealOrders.value.some(o => o.id == id)) return;
      meta.order_id = id;
      closeDeal();
    }
    function clearDeal() {
      if (orderId.value || orderLocked.value) return;
      setDealClient(null);
      meta.order_id = multiSave.value || emptyOrder.value ? 'new' : '';
      orderQuery.value = '';
    }
    const trial = ref(null);
    const canTrial = computed(() => !dealer && can('rules') && !c.value?.item && !isFacadeSystem.value);
    function openTrial() {
      if (!canTrial.value || !curSys.value || orderLocked.value || busy.value || stale.value) return;
      pop.value = '';
      trial.value = { construction: JSON.parse(JSON.stringify(withMk(c.value, activeMk.value))), system: curSys.value };
    }
    const profileGroups = computed(() => sysGroups.value.map(group => ({
      ...group, list: group.list.filter(s => (s.material === 'alu') === isAluSystem.value),
    })).filter(group => group.list.length));
    /** Заказы выбранного контрагента (или все открытые, если контрагент не выбран). */
    const dealOrders = computed(() => (dealClient.value ? orders.value.filter((o) => o.client_id == dealClient.value.id) : orders.value));
    function setDealClient(cl) {
      pickClient.value = false;
      if (orderLocked.value) return; // под замком контрагента заказа не меняем
      if (orderId.value) {
        if (cl) capi.updateOrder(orderId.value, { client_id: cl.id }).then(async () => (orderInfo.value = (await capi.order(orderId.value)).data))
          .catch((e) => { saveOk.value = false; saveMsg.value = e.message; lockedNow(e); });
        return;
      }
      dealClient.value = cl;
      // выбран контрагент — его единственный открытый заказ или новый
      if (cl) {
        const own = orders.value.filter((o) => o.client_id == cl.id);
        meta.order_id = own.find(o=>o.id==meta.order_id)?.id || 'new';
      }
    }
    // выбран существующий заказ — подтягиваем его статус и контрагента
    watch(() => meta.order_id, (v) => {
      const o = orders.value.find((x) => x.id == v);
      if (o) {
        dealStatus.value = o.status;
        if (o.client_id && (!dealClient.value || dealClient.value.id != o.client_id)) dealClient.value = { id: o.client_id, name: o.client_name, phone: o.client_phone };
      } else if (v === 'new') dealStatus.value = 'new';
    });
    // ----- Объект: новый заказ с галочкой «объект» или выбран объектовый заказ — наценка объектов и КП объекта -----
    const objNew = ref(false);
    /** Заказ, куда сохраняем: в заказе — он сам; в быстром расчёте — выбранный открытый (или заказ этого расчёта). */
    const dealOrder = computed(() => {
      if (orderId.value) return orderInfo.value;
      const tg = meta.order_id;
      if (!tg || tg === 'new') return null;
      return orders.value.find((o) => String(o.id) === String(tg)) || (calcOrder.value && String(calcOrder.value.id) === String(tg) ? calcOrder.value : null);
    });
    const objMode = computed(() => (!orderId.value && meta.order_id === 'new' ? objNew.value : !!+dealOrder.value?.is_object));
    /** Наценка объектов из настроек (null — обычная), пока сохраняем в объект. */
    const objMarkup = computed(() => (objMode.value && catalog.value?.settings?.obj_markup_pct != null ? +catalog.value.settings.obj_markup_pct : null));
    /** Заказ, куда сохраняем: в заказе — он сам; в быстром расчёте — выбранный (не «новый» и не «без заказа»). */
    const targetOrd = computed(() => orderId.value || (meta.order_id && meta.order_id !== 'new' ? meta.order_id : null));
    /**
     * Заказ, где уже лежит открытое изделие (его сохранённая позиция), — null у нового и у расчёта без заказа.
     * Изделие уже в заказе-объекте — наценку объектов к нему сами не применяем: цена в заказе как сохранена.
     */
    const calcHome = ref(null);
    const inTarget = (id, home) => !!id && home != null && home !== '' && targetOrd.value != null && String(home) === String(targetOrd.value);
    const noMk = (con) => !!con && (con.markup_pct === '' || con.markup_pct == null);
    /** Дилер: его наценка для клиента — у выбранного черновика своя, иначе его наценка по умолчанию (цена для клиента). */
    const dealerMk = computed(() => (dealer ? +(dealOrder.value?.markup_pct ?? catalog.value?.dealer?.markup_pct ?? 0) || 0 : null));
    /** Наценка объектов для изделия (null — не ставим): сохраняем в объект, своей наценки нет и в этом заказе его ещё нет. */
    const effMk = (con, existing) => (dealer ? dealerMk.value : objMarkup.value != null && noMk(con) && !existing ? objMarkup.value : null);
    /** Тело запроса расчёта: изделие без своей наценки — по наценке mk (наценка объектов), иначе как есть. У дилера mk — его наценка для клиента. */
    const withMk = (con, mk) => (mk == null ? con : dealer ? { ...con, dealer_markup_pct: mk } : { ...con, markup_pct: mk });
    const activeIn = computed(() => inTarget(calcId.value, calcHome.value));
    const activeMk = computed(() => effMk(c.value, activeIn.value));
    /** Изделие списка: его наценка объектов (как activeMk у открытого). */
    const prodMk = (p) => effMk(p.c, inTarget(p.calcId, p.home));
    /** Открытое изделие уже в заказе-объекте и без своей наценки: наценка объектов к нему не применена — предложить. */
    const objMkSkipped = computed(() => objMarkup.value != null && activeIn.value && noMk(c.value));
    function applyObjMk() { if (objMkSkipped.value) c.value.markup_pct = objMarkup.value; }
    /** Подсказка в пустом поле наценки изделия: наценка объектов (если она к нему применяется) или общая из настроек. */
    const mkPh = computed(() => (objMarkup.value != null && !activeIn.value ? objMarkup.value : catalog.value?.settings?.markup_pct));
    /** Подпись у галочки «объект»: что поменяется (наценка, скидка из настроек «Объекты») — коротко, чтобы помещалась. */
    const objHint = computed(() => {
      const st = catalog.value?.settings || {};
      return [st.obj_markup_pct != null ? 'нац. ' + st.obj_markup_pct + '%' : '', st.obj_discount_pct > 0 ? 'ск. ' + st.obj_discount_pct + '%' : ''].filter(Boolean).join(' · ');
    });
    /**
     * КП по экрану для объекта: разделы объекта, скидка (своя у заказа или скидка объектов), свои график, гарантия и риски
     * заказа, заказчик и адрес объекта (выбранный заказ или контрагент нового).
     */
    const objDraft = () => {
      if (!objMode.value) return {};
      const o = dealOrder.value;
      const cl = orderId.value ? orderInfo.value?.client : dealClient.value;
      return { is_object: 1, discount_pct: o ? +o.discount_pct || 0 : +catalog.value?.settings?.obj_discount_pct || 0,
        pay_schedule: o?.pay_schedule || '', obj_warranty: o?.obj_warranty || '', obj_risks: o?.obj_risks || '',
        client: cl?.name || o?.client_name || '', address: o?.object_address || cl?.address || '' };
    };
    // Сменили «куда сохранить» (объект ↔ обычный, другой объект) — у изделий другая наценка: пересчитать открытое и остальные
    watch(() => (objMarkup.value == null ? '' : objMarkup.value + '|' + String(targetOrd.value ?? '')), (v, old) => {
      if (v !== old && c.value && catalog.value) { recalc(true); staleOthers(); }
    });
    // Дилер выбрал другой черновик (у него своя наценка) — цена для клиента по ней
    if (dealer) watch(dealerMk, (v, old) => { if (v !== old && old != null && c.value && catalog.value) { recalc(true); staleOthers(); } });
    // «Без заказа» у дилера нет: сбросили выбор (заказ закрыли, отправили) — новый черновик
    if (dealer) watch(() => meta.order_id, (v) => { if (!v && !orderId.value && c.value) meta.order_id = 'new'; });
    const saving = ref(false);
    const saveMsg = ref('');
    const saveOk = ref(false);

    const t = computed(() => result.value?.totals || {});
    // Корректировка только представления в целых тенге. Исходные суммы остаются в totals.
    function allocateDisplay(parts,total){
      const entries=Object.entries(parts).map(([k,v])=>[k,Math.round(Number(v)*100)]);
      const out=Object.fromEntries(entries.map(([k,v])=>[k,Math.round(v/100)]));
      const target=Math.round(Number(total)),gap=target-Object.values(out).reduce((s,n)=>s+n,0);
      if(!gap || Math.abs(entries.reduce((s,[,v])=>s+v,0)-Math.round(Number(total)*100))>entries.length)return out;
      const direction=Math.sign(gap);
      const ranked=entries.filter(([,v])=>v%100!==0).sort(([a,x],[b,y])=>direction*((y-out[b]*100)-(x-out[a]*100)));
      for(const [key] of ranked.slice(0,Math.abs(gap)))out[key]+=direction;
      return out;
    }
    const displayTotals=computed(()=>{
      const totals=t.value;
      const group=field=>allocateDisplay(Object.fromEntries(Object.entries(totals.breakdown||{}).map(([k,r])=>[k,r[field]])),totals[field]);
      return {price:group('price'),cost:group('cost'),...allocateDisplay({materials:totals.materials,labor:totals.labor},totals.cost)};
    });
    const focusHint=ref(null);
    function toolFocus(e){
      const el=e.target.closest('button,a');
      if(!el || !el.matches(':focus-visible'))return;
      const r=el.getBoundingClientRect(),label=el.title||el.getAttribute('aria-label');
      if(label)focusHint.value={label,style:{left:Math.max(8,Math.min(r.left,window.innerWidth-308))+'px',top:(r.bottom+74>window.innerHeight?Math.max(4,r.top-64):r.bottom+6)+'px'}};
    }
    // ----- Количество: крупно в карточке — итог за все штуки; ввод пересчитывает сразу, не по уходу из поля -----
    const QTY_MAX = 1000; // как на сервере: Engine — min(1000, max(1, quantity))
    const qtyNow = computed(() => Math.min(QTY_MAX, Math.max(1, Math.floor(+c.value?.quantity) || 1)));
    /** Площадь, м²: до тысячных, без лишних нулей (2,816). */
    const m2 = (v) => (Math.round(+v * 1000) / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 3 });
    /** Пустое поле или 0 во время набора изделие не трогают (иначе пересчёт на «1» посреди ввода «12»). */
    function setQty(v) {
      const n = Math.floor(+v);
      if (!Number.isFinite(n) || n < 1) return;
      const q = Math.min(QTY_MAX, n);
      if (c.value.quantity !== q) c.value.quantity = q;
    }
    /** Итог за все штуки. Пока сервер не ответил на новое количество — как Engine (цена × кол-во), чтобы сумма менялась сразу. */
    const sumAll = computed(() => (+t.value.quantity === qtyNow.value && t.value.price_total != null ? +t.value.price_total : Math.round((+t.value.price || 0) * qtyNow.value * 100) / 100));
    const costAll = computed(() => (+t.value.quantity === qtyNow.value && t.value.cost_total != null ? +t.value.cost_total : Math.round((+t.value.cost || 0) * qtyNow.value * 100) / 100));
    /** Наценка разделов: у стеклопакетов, сборки или монтажа своя (не как общая) — есть в этом изделии. */
    const markupMixed = computed(() => {
      const m = t.value.markups, b = t.value.breakdown;
      return !!m && Object.keys(m).some((k) => (b?.[k]?.cost || 0) > 0 && m[k] !== t.value.markup_pct);
    });
    const markupTitle = computed(() => {
      const m = t.value.markups || {}, b = t.value.breakdown || {};
      return Object.keys(m).filter((k) => (b[k]?.cost || 0) > 0).map((k) => SECTION_SHORT[k] + ' — ' + m[k] + '%').join(', ');
    });
    /** Подсказка в пустом поле наценки раздела: из настроек или общая. */
    const markupDefault = (key) => catalog.value.settings?.markups?.[key] ?? (c.value?.markup_pct ?? mkPh.value);
    const isCellSel = (s) => s != null && s !== '*' && !/^(?:[mjup]|im|sh):/.test(String(s));
    const selNode = computed(() => (c.value && isCellSel(selected.value) ? getNode(c.value.root, selected.value) : null));
    const cellIndex=computed(()=>new Map((result.value?.geometry?.cells||[]).map(c=>[c.path,c])));
    const selCell = computed(() => (isCellSel(selected.value) && cellIndex.value.get(selected.value)) || null);
    /** Подпись под заголовком ячейки: размеры створки и стеклопакетов / панелей. */
    const cellDims = computed(() => {
      const cl = selCell.value;
      if (!cl) return '';
      const out = cl.sash ? ['створка ' + Math.round(cl.sash.w) + '×' + Math.round(cl.sash.h)] : [];
      for (const p of cl.parts || []) out.push((p.glass.kind === 'panel' ? 'панель ' : 'СП ') + p.glass.w + '×' + p.glass.h);
      return out.join(' · ');
    });
    const parent = computed(() => {
      if (!c.value || !isCellSel(selected.value)) return null;
      const pp = parentPath(selected.value);
      return pp === null ? null : getNode(c.value.root, pp);
    });
    /**
     * Деления над выбранной ячейкой: ближайшее по ширине (вертикальные импосты) и ближайшее по высоте (горизонтальные).
     * direct — деление, где стоит сама ячейка (только его убирает ✕); cur — номер части, в которой ячейка; выше составного (join) не идём.
     */
    const splitRows = computed(() => {
      const sel = selected.value;
      if (!c.value || !isCellSel(sel)) return [];
      const own = parentPath(sel), rows = [];
      for (let path = sel, pp = own; pp !== null && rows.length < 2; path = pp, pp = parentPath(pp)) {
        const node = getNode(c.value.root, pp);
        if (!node?.split) continue;
        const row = { dir: node.split, node, direct: pp === own, cur: +String(path).split('.').pop() };
        if (node.join) { if (pp === own) rows.push(row); break; }
        if (!rows.some((r) => r.dir === node.split)) rows.push(row);
      }
      return rows.sort((a, b) => (a.dir === b.dir ? 0 : a.dir === 'v' ? -1 : 1));
    });
    /** Части деления уже одинаковые (±1 мм — последняя добирает остаток). */
    const isEven = (node) => !!node?.sizes?.length && Math.max(...node.sizes) - Math.min(...node.sizes) <= 1;

    // Пересчёт при любом изменении конструкции (с задержкой, чтобы не дёргать API на каждый символ).
    let timer = null;
    let seq = 0;
    /**
     * Изменение ждёт пересчёта или последний пересчёт не удался: чертёж показывает не то изделие, что сейчас, —
     * Delete в это время не удаляет (иначе — по устаревшим номерам импостов и ячеек).
     */
    let calcDue = false;
    let calcFailed = false;
    /**
     * Смена изделия в списке быстрого расчёта (карточки слева): наблюдатели не трогают пришедшее изделие
     * (автоподбор цветов, фурнитура под систему, вспышка «рама X→Y», шаг отмены) — пересчёт решает сама смена.
     */
    let swapping = false;
    watch(c, () => {
      if (swapping || emptyOrder.value) return;
      calcDue = true;
      stale.value = true;
      clearTimeout(timer);
      timer = setTimeout(recalc, busy.value?180:125);
    }, { deep: true });

    // ----- Цена в спецификации: только для изделия (c.price_over) или постоянно в справочнике -----
    const priceEdit = ref(null);
    /**
     * Куда писать постоянную цену строки: сервер говорит src.to — таблица, запись, поле и множитель k (цена строки = поле × k:
     * курс валюты, доплата за цвет в массе…); у старых ответов — артикул, стеклопакет или цвет ламинации. Иначе — только для изделия.
     */
    const priceTarget = (b) => {
      if (b.differentTargets) return null;
      const t = b.src?.to;
      if (t?.t && t.id) return { table: t.t, id: t.id, field: t.f, k: +t.k > 0 ? +t.k : 1, cur: t.cur || '' };
      const f = ({ article: ['articles', 'price'], glass: ['glass', 'price_m2'] })[b.src?.type];
      return f && b.src.id ? { table: f[0], id: b.src.id, field: f[1], k: 1, cur: '' } : null;
    };
    /** Что ляжет в справочник при «Заменить в справочнике»: цена строки ÷ k (в валюте записи). */
    const priceToCatalog = (b, v) => {
      const t = priceTarget(b);
      if (!t || v === null || v === '' || !(+v >= 0)) return null;
      return Math.round((+v / t.k) * (t.cur ? 10000 : 100)) / (t.cur ? 10000 : 100);
    };
    const CUR_SIGN = { USD: '$', RUB: '₽' };
    async function showMissingPrice(sku) {
      specScope.value='one';
      tab.value='bom';
      const rows=result.value?.bom||[];
      const row=rows.find(x=>sku&&x.sku===sku)||rows.find(x=>x.no_price&&!x.no_art&&!x.pending_pick)||rows.find(x=>x.no_price);
      if(!row)return;
      if(can('cost')&&!orderLocked.value&&!row.pending_pick&&!row.no_art&&!busy.value&&!stale.value)return openPrice(row);
      await nextTick();
      const el=document.querySelector('.spec-t--bom .pe-pop')||document.querySelector('.spec-t--bom .is-noprice');
      el?.scrollIntoView({block:'center',inline:'nearest'});
      el?.querySelector('input')?.focus({preventScroll:true});
    }
    async function openPrice(b) {
      if (orderLocked.value||b.pending_pick||b.no_art||b.mixedPrice||busy.value||stale.value) return;
      if(scopeNow.value==='all'){
        const match=(p,j)=>(j===prodIdx.value?result.value:p.res)?.bom?.some(row=>row.key===b.key);
        const i=match(prods.value[prodIdx.value],prodIdx.value)?prodIdx.value:prods.value.findIndex(match);
        if(i<0)return;
        await showProduct(i);
        if(orderLocked.value||prodIdx.value!==i)return;
        b=result.value?.bom.find(row=>row.key===b.key);
        if(!b)return;
      }
      b=bomGroups.value.flatMap(g=>g.rows).find(x=>x.key===b.key||x.mergedKeys?.includes(b.key))||b;
      priceEdit.value = { key: b.key, keys:b.mergedKeys||[b.key], value: +b.price || null, msg: '' };
      await nextTick();
      const box=document.querySelector('.spec-t--bom .pe-pop');
      box?.scrollIntoView({block:'center',inline:'nearest'});
      box?.querySelector('input')?.focus({preventScroll:true});
    }
    async function savePrice(mode) {
      const pe = priceEdit.value, b = result.value?.bom.find((x) => x.key === pe?.key);
      if (!pe || !b) return;
      if (orderLocked.value) { priceEdit.value = null; return; } // под замком цены не правим
      const con = c.value; // изделие, у которого правят цену: пока сохраняем в справочник, могут открыть другое
      const over = { ...(con.price_over || {}) };
      try {
        if (mode === 'item') {
          if (pe.value === null || pe.value === '' || +pe.value < 0) { pe.msg = 'Введите цену'; return; }
          for(const key of pe.keys) over[key] = +pe.value;
        } else if (mode === 'catalog') {
          const t = priceTarget(b);
          if (pe.value === null || pe.value === '' || +pe.value < 0) { pe.msg = 'Введите цену'; return; }
          const val = priceToCatalog(b, pe.value);
          const inCat = t.cur ? ` (в справочнике — ${String(val).replace('.', ',')} ${CUR_SIGN[t.cur] || t.cur})` : t.k !== 1 ? ` (в справочнике — ${money(val)} без доплат)` : '';
          if (!confirm(`Заменить цену «${b.name}» в справочнике на ${money(+pe.value)}${inCat}? Она будет во всех новых расчётах.`)) return;
          await api.adminUpdate(t.table, t.id, { [t.field]: t.table === 'settings' ? String(val) : val });
          for(const key of pe.keys) delete over[key];
          catalog.value = await capi.catalog(true); // свежий справочник, не из памяти
        } else {
          for(const key of pe.keys) delete over[key];
        }
        con.price_over = Object.keys(over).length ? over : undefined;
        priceEdit.value = null;
        if (mode === 'catalog') { staleOthers(); recalc(true); } // изделие то же, а цена в справочнике новая
      } catch (e) {
        pe.msg = e.errors ? Object.values(e.errors).join('; ') : e.message;
      }
    }

    /** «Обновить расчёт»: свежие цены и справочники с сервера → пересчёт изделия и спецификации. */
    const refreshing = ref(false);
    const refreshMsg = ref('');
    /** manual — нажали ⟳ (событие щелчка): тогда и весь заказ; справочник сменили в другой вкладке — только открытое изделие. */
    async function refreshAll(manual) {
      if (orderLocked.value) return;
      refreshing.value = true;
      refreshMsg.value = '';
      try {
        catalog.value = await capi.catalog(true); // свежий справочник, не из памяти
        hwItemsAll.value = {};
        staleOthers(); // другие изделия списка — тоже по свежим ценам (в фоне)
        await recalc(true);
        refreshMsg.value = '✓ цены и справочники обновлены';
        // Изделие из заказа: все позиции заказа — заново по свежим ценам, с записью (открытое — его сохранённая версия;
        // несохранённые правки остаются на экране до «Сохранить»)
        const oid = !!manual && !dealer && (orderId.value || calcHome.value);
        if (oid) {
          try {
            const r = (await api.recalcOrder(oid)).data;
            const ch = r.changed || [];
            refreshMsg.value = `✓ цены обновлены · в заказе пересчитано ${r.items} поз.` + (ch.length ? `, изменилась цена: ${ch.length}` : ', цены те же')
              + (r.errors?.length ? ` · не пересчитано: ${r.errors.map((x) => x.name + ' — ' + x.error).join('; ')}` : '');
            if (orderId.value) capi.order(orderId.value).then((o) => (orderInfo.value = o.data)).catch(() => {});
            if (calcId.value && ch.some((x) => +x.id === +calcId.value) && JSON.stringify(c.value) === savedJson) {
              savedItem.value = { total: +t.value.price_total || 0, qty: +t.value.quantity || 1 };
            }
          } catch (e) {
            refreshMsg.value = '✓ цены обновлены · заказ: ' + e.message;
          }
        }
        setTimeout(() => (refreshMsg.value = ''), oid ? 8000 : 3000);
      } catch (e) {
        refreshMsg.value = e.message;
      } finally {
        refreshing.value = false;
      }
    }
    // В другой вкладке поменяли справочники или цены — свежие списки и цена здесь сразу, без ⟳ (под замком refreshAll ничего не делает)
    let catTimer = null;
    const onCatalogChanged = () => {
      clearTimeout(catTimer);
      // Идёт обновление — не теряем событие, проверяем ещё раз через полсекунды
      catTimer = setTimeout(function tick() {
        if (!c.value || !result.value) return;
        if (refreshing.value) { catTimer = setTimeout(tick, 500); return; }
        refreshAll();
      }, 500);
    };
    onMounted(() => window.addEventListener('pw:catalog', onCatalogChanged));
    onBeforeUnmount(() => { window.removeEventListener('pw:catalog', onCatalogChanged); clearTimeout(catTimer); });
    /** Последняя конструкция, которая рассчиталась: к ней можно вернуться одной кнопкой после ошибки. */
    const lastGood = ref('');
    function restoreGood() {
      if (!lastGood.value) return;
      c.value = JSON.parse(lastGood.value);
      error.value = '';
    }
    /** Тело последнего запроса расчёта: то же изделие второй раз не отправляем. */
    let sentJson = '',sentMk=null;
    /** Номер запроса, чей ответ сейчас на экране: более новый ответ показываем сразу, даже если ушёл ещё запрос. */
    let shownSeq = 0;
    /** Тело запроса, по которому посчитан result на экране ('' — промежуточный ответ или нет ответа). */
    let resBody = '';
    /** Наценка объектов, с которой посчитан result на экране (null — без неё): ответ без неё после смены «куда» — устаревший. */
    let resMk = null;
    /** force = true — считать заново и то же изделие (цены в справочнике сменились). */
    function balconyBase(con,i){
      const r=con.root;
      return r?.join && r.split==='v' && r.children?.length===2 && r.children[i].balcony &&
        !con.addons?.some(a=>a.side==='bottom'&&(a.unit==null||a.unit===''||+a.unit===i));
    }
    function fitBalcony(con){
      con.root?.perp?.forEach((p,i)=>{
        if(p && !+p.o && +p.s>=Math.min(+con.root.perp[1-i]?.s||con.height,con.height) && balconyBase(con,i))p.s=+con.height;
      });
    }
    async function recalc(force) {
      if(emptyOrder.value)return;
      calcDue = false;
      if (!c.value.item) {
        syncGaps(catalog.value, c.value.root); // зазоры соединителей — по справочнику (старые расчёты)
        fitBalcony(c.value);
        layout(c.value.root, c.value.width, c.value.height); // нормализует размеры частей
      }
      // layout()/syncGaps() сами дописывают размеры в c — наблюдатель зовёт пересчёт ещё раз с тем же изделием:
      // его не отправляем (если тот расчёт не упал)
      const body = JSON.stringify(c.value);
      if (force !== true && body === sentJson && sentMk===activeMk.value && !calcFailed) {
        if (!busy.value) stale.value = false; // считать нечего — на экране уже это изделие
        return;
      }
      sentJson = body;
      sentMk=activeMk.value;
      const my = ++seq;
      const owner = activeProd();
      const mk = activeMk.value;
      busy.value = true;
      try {
        const epoch=priceEpoch;
        const r = await (force===true||dealer?capi.calc(withMk(c.value,mk)):pricing.request(body,mk,withMk(c.value,mk)));
        if(epoch!==priceEpoch&&owner!==activeProd())return;
        // Пока считали, открыли другое изделие списка — ответ в его карточку, на экран не выводим
        if (owner !== activeProd()) { if (owner) cacheRes(owner, r, body, mk); return; }
        if (my === seq && (mk!==activeMk.value||body !== JSON.stringify(c.value))) {
          sentJson = '';
          if(mk!==activeMk.value&&!calcDue){stale.value=true;clearTimeout(timer);timer=setTimeout(recalc,0)}
          return;
        }
        if (my !== seq || my < shownSeq) return;   // опоздал: уже показан ответ на более новое изделие
        shownSeq = my;
        // Одна версия результата для чертежа, закупки и карты раскроя.
        result.value = r;
        resBody = body;
        resMk = mk;
        calcFailed = false;
        lastGood.value = body;       // ровно то, что посчитано
        stale.value = calcDue;       // за время запроса поменяли ещё — ждём следующий
        // Размер «по проёму»: сервер вычислил изделие — подстраиваем размеры частей пропорционально.
        if (!c.value.item && c.value.size_mode === 'opening' && (r.geometry.width !== c.value.width || r.geometry.height !== c.value.height)) {
          rescale(c.value.root, r.geometry.width / (c.value.width || r.geometry.width), r.geometry.height / (c.value.height || r.geometry.height));
          c.value.width = r.geometry.width;
          c.value.height = r.geometry.height;
        }
        error.value = '';
        const sel = selected.value;
        const ok = sel === '*' || (String(sel).startsWith('u:') ? (r.geometry.frames || []).some((f) => 'u:' + f.path === sel) : String(sel).startsWith('m:') ? r.geometry.mullions.some((m) => `m:${m.path}:${m.i}` === sel)
          : String(sel).startsWith('j:') ? (r.geometry.connectors || []).some((j) => `j:${j.path}:${j.i}` === sel)
          : String(sel).startsWith('sh:') ? r.geometry.cells.some((x) => x.shtulp && (parentPath(x.path) ?? '') === String(sel).slice(3))
          : String(sel).startsWith('im:') ? r.geometry.cells.some((x) => (x.inner_mullions || []).some((_, k) => `im:${x.path}:${k}` === sel))
          : String(sel).startsWith('p:') ? r.geometry.cells.some((x) => (x.parts || []).some((_, k) => `p:${x.path}:${k}` === sel))
          : r.geometry.cells.some((x) => x.path === sel));
        if (sel !== null && !ok) selected.value = r.geometry.cells[0]?.path ?? null;
        // Выбранные вместе ячейки, которых больше нет (объединили, отменили) — убрать из набора
        if (multi.value.length) {
          const live = multi.value.filter((p) => { const n = getNode(c.value.root, p); return n && !n.split; }); // по изделию, а не по ответу
          if (live.length !== multi.value.length) multi.value = live.length > 1 ? live : [];
        }
      } catch (e) {
        if (my === seq && owner === activeProd()) { error.value = e.message; calcFailed = true; stale.value = true; }
      } finally {
        if (my === seq) busy.value = false;
      }
    }

    // ---------- Выбор: одна ячейка или несколько (Ctrl/Shift+щелчок) ----------
    const multi = ref([]);
    /** Импосты, выбранные вместе (Shift / Ctrl + щелчок): меняются одновременно. */
    const multiM = ref([]);
    /** Лупа: изделие на весь экран (Esc — свернуть). */
    const fullView = ref(false);
    const onFullEsc = (e) => { if (e.key === 'Escape' && fullView.value && !cellModal.value && !jointModal.value && !document.querySelector("dialog[open]") && !e.defaultPrevented && !tab.value) fullView.value = false; }; // Esc в поле размера — только отменить ввод
    onMounted(() => window.addEventListener('keydown', onFullEsc));
    onBeforeUnmount(() => window.removeEventListener('keydown', onFullEsc));
    /** Блоки (рамы составного изделия), выбранные вместе. */
    const multiU = ref([]);
    /** «⊞ несколько»: щелчок по ячейке добавляет / убирает её из выбранных — на планшете нет Ctrl и Shift. */
    const manyMode = ref(false);
    /** Ячейка выбранного заполнения створки «p:путь:номер»; undefined — это не заполнение. */
    const partCell = (s) => /^p:(.*):\d+$/.exec(String(s ?? ''))?.[1];
    const batch=ref(null);
    const fillTargets=computed(()=> (result.value?.geometry.cells||[]).flatMap(cell=>{
      if(cell.void)return [];
      const parent=getNode(c.value.root,cell.path);
      if(!parent)return [];
      return (cell.parts||[]).map((p,i)=>{
        const node=parent.inner?.children?.[i]||parent;
        return {key:cell.parts.length>1?'p:'+cell.path+':'+i:cell.path,node,path:cell.path,
          panel:p.glass?.kind==='panel',opts:node.glass_opts??parent.glass_opts??c.value.glass_opts??[]};
      });
    }));
    const batchRows=computed(()=>fillTargets.value.filter(x=>batch.value?.includes(x.key)));
    const selectedGlass=computed(()=>batchRows.value.filter(x=>!x.panel));
    const batchGlass=computed(()=>glassList.value.filter(g=>batchRows.value.every(x=>{
      const r=glassRange(x.path),t=+g.thickness;
      return !r||(r[3]?r[3].some(([a,b])=>t>=a&&t<=b):t>=r[0]&&t<=r[1]);
    })));
    function allFills(){
      photo.value=false;free3d.value=false;selected.value=null;multi.value=[];multiU.value=[];multiM.value=[];
      batch.value=fillTargets.value.map(x=>x.key);
    }
    watch(()=>[c.value,c.value?.root],([con,root],[old,oldRoot])=>{if(con!==old||root!==oldRoot)batch.value=null;});
    function batchPick(id){
      if(orderLocked.value||!id)return;
      for(const x of batchRows.value)x.node.glass_id=+id;
    }
    function batchOpt(v){
      if(!v||orderLocked.value)return;
      const glass=selectedGlass.value;
      const tempered=catalog.value.glass_options.filter(o=>/^tempered/.test(o.code)).map(o=>+o.id);
      const remove=glass.every(x=>x.opts.some(i=>+i===+v));
      for(const x of glass){
        const ids=x.opts.map(Number).filter(i=>v==='none'||tempered.includes(+v)?!tempered.includes(i):i!==+v);
        if(v!=='none'&&!remove)ids.push(+v);
        x.node.glass_opts=ids;
      }
    }
    function select(path, opts = {}) {
      if(batch.value){
        if(fillTargets.value.some(x=>x.key===path)){
          batch.value=batch.value.includes(path)?batch.value.filter(k=>k!==path):[...batch.value,path];
          return;
        }
        batch.value=null;
      }
      // Ctrl/Shift+щелчок (или «несколько») по заполнению створки из частей (дверь: стекло + панель) — выбирается вся ячейка
      if ((opts.add || manyMode.value) && partCell(path) !== undefined) path = partCell(path);
      if (manyMode.value && isCellSel(path)) opts = { ...opts, add: true };
      const isU = String(path ?? '').startsWith('u:');
      if (opts.add && isU) {
        const cur = String(selected.value ?? '');
        const list = multiU.value.length ? [...multiU.value] : (cur.startsWith('u:') ? [cur] : []);
        const k = list.indexOf(path);
        if (k >= 0) list.splice(k, 1); else list.push(path);
        multiU.value = list.length > 1 ? list : [];
        multiM.value = [];
        multi.value = [];
        selected.value = list.length ? (k >= 0 ? list[list.length - 1] : path) : null;
        return;
      }
      if (!multiU.value.includes(path)) multiU.value = [];
      const isM = /^i?m:/.test(String(path ?? ''));
      if (opts.add && isM) {
        const cur = String(selected.value ?? '');
        const list = multiM.value.length ? [...multiM.value] : (/^i?m:/.test(cur) ? [cur] : []);
        const k = list.indexOf(path);
        if (k >= 0) list.splice(k, 1); else list.push(path);
        multiM.value = list.length > 1 ? list : [];
        multi.value = [];
        selected.value = list.length ? (k >= 0 ? list[list.length - 1] : path) : null;
        return;
      }
      if (!multiM.value.includes(path)) multiM.value = [];
      if (opts.add && isCellSel(path)) {
        const cur = isCellSel(selected.value) ? selected.value : partCell(selected.value); // было выбрано заполнение — берём его ячейку
        const list = multi.value.length ? [...multi.value] : (cur !== undefined ? [cur] : []);
        const k = list.indexOf(path);
        if (k >= 0) list.splice(k, 1); else list.push(path);
        multi.value = list.length > 1 ? list : [];
        selected.value = list.length ? (k >= 0 ? list[list.length - 1] : path) : null;
        return;
      }
      // Щелчок по одной из уже выбранных — набор сохраняется (иначе двойной щелчок его сбросит)
      if (!multi.value.includes(path)) multi.value = [];
      selected.value = path;
    }
    // «Несколько» гаснет, когда выбрана не ячейка (импост, рама, пустое место)
    watch(selected, (s) => { if (!isCellSel(s)) manyMode.value = false; });
    /** Ячейки, к которым применяются изменения (панель справа и окно настроек). */
    const targets = computed(() => (multi.value.length > 1 ? multi.value : selected.value !== null && isCellSel(selected.value) ? [selected.value] : []));
    const targetNodes = () => targets.value.map((p) => getNode(c.value.root, p)).filter((n) => n && !n.split);
    /** Узлы выбранных ячеек: несколько (Ctrl/Shift, «⊞ несколько») или одна. */
    const selNodes = computed(() => (multi.value.length > 1 ? targetNodes() : selNode.value ? [selNode.value] : []));
    const isSashNode = (n) => !!n?.sash && n.sash !== 'fixed';
    /** Оконная створка (не дверь): сетка, фурнитура створки, «без фурнитуры». */
    const isWinSash = (n) => n?.sash!=='void' && isSashNode(n) && !isDoor(n.sash);
    /** Поворотная или поворотно-откидная — может быть «балконной дверью». */
    const isTurnSash = (n) => ['turn', 'tilt_turn'].some((k) => String(n?.sash || '').startsWith(k));
    /** only(n) — менять только подходящие ячейки (сетку — оконным створкам, балкон — поворотным). */
    const hasNet=n=>isWinSash(n) && (!!n.mosquito || (c.value.extras?.mosquito_all && !n.no_net) || false);
    function changeNet(on){
      if(on)autoAcc({netOnly:true});
      for(const n of targetNodes().filter(isWinSash)){
        delete n.no_net;
        if(on && !c.value.extras?.mosquito_all)n.mosquito=true;
        else delete n.mosquito;
        if(!on){
          if(c.value.extras?.mosquito_all)n.no_net=true;
          delete n.mosq_mesh_id;delete n.mosq_system_id;
        }
      }
    }
    function allNets(on){
      if(on)autoAcc({netOnly:true});
      c.value.extras.mosquito_all=on;
      function visit(n){
        if(!n)return;
        delete n.no_net;
        if(!on && !n.mosquito){delete n.mosq_system_id;delete n.mosq_mesh_id;}
        n.children?.forEach(visit);
      }
      visit(c.value.root);
    }
    function setAll(key, value, only) {
      for (const n of targetNodes()) {
        if (only && !only(n)) continue;
        if (value === undefined || value === null || value === false) delete n[key];
        else n[key] = value;
        if (key === 'mosquito' && !value) { delete n.mosq_mesh_id; delete n.mosq_system_id; }
      }
    }
    const fillKind = (id) => ((catalog.value?.glass || []).find((g) => +g.id === +id)?.kind === 'panel' ? 'panel' : 'glass');
    /**
     * Заполнение всем выбранным. Створка с импостом внутри (дверь: стекло сверху, панель снизу) — меняются части
     * того же вида: стеклопакет — стёкла, сэндвич — панели. «Как у изделия» (v = undefined) — снимает своё у ячейки.
     */
    function setFillAll(v) {
      const k = v ? fillKind(v) : null;
      for (const n of targetNodes()) {
        const kids = n.inner?.children || [];
        if (k && kids.length) {
          const same = kids.filter((ch) => fillKind(ch.glass_id || n.glass_id || c.value.glass_id) === k);
          if (same.length) {
            let viaNode = false;
            for (const ch of same) { if (ch.glass_id) ch.glass_id = v; else viaNode = true; }
            if (viaNode) n.glass_id = v; // части без своего заполнения берут его у створки
            continue;
          }
        }
        if (v) n.glass_id = v; else delete n.glass_id;
      }
    }
    /** Сторона петель (сдвига) у всех выбранных створок; открывание у каждой остаётся своё. */
    function setSideAll(side) {
      for (const n of targetNodes()) if (/_[lr]$/.test(n.sash || '')) n.sash = n.sash.replace(/_[lr]$/, '_' + side);
    }
    /** Несколько выбранных ячеек: что у них общее — для панели справа и окна настроек (null — выбрана одна). */
    const multiSel = computed(() => {
      if (multi.value.length < 2 || !c.value) return null;
      const cells = result.value?.geometry.cells || [];
      // ячейка может на миг не найтись (пересчёт после деления) — панель всё равно остаётся «несколько»
      const list = multi.value.map((p) => ({ path: p, node: getNode(c.value.root, p), cell: cells.find((x) => x.path === p) }))
        .filter((x) => x.node && !x.node.split);
      if (list.length < 2) return null;
      const nodes = list.map((x) => x.node);
      /** У всех — true, ни у кого — false, у части — null (галочка «частично»). */
      const all = (arr, f) => (arr.every(f) ? true : arr.some(f) ? null : false);
      const win = nodes.filter(isWinSash), turn = nodes.filter(isTurnSash);
      const fills = [...new Set(nodes.map((n) => +n.glass_id || 0))];
      const rs = list.map((x) => glassRange(x.path)).filter(Boolean);
      return {
        n: list.length,
        list: list.map((x) => ({ path: x.path, label: !x.cell ? 'ячейка' : x.cell.sash ? (isDoor(x.cell.type) ? 'Д' : 'С') + x.cell.sash.n : 'глух. ' + Math.round(x.cell.light.w) + '×' + Math.round(x.cell.light.h) })),
        glassId: fills.length === 1 ? fills[0] || undefined : undefined,
        glassMixed: fills.length > 1,
        // Толщины, которые примут все выбранные (у блоков бывают разные системы)
        range: rs.length ? [Math.max(...rs.map((r) => r[0])), Math.min(...rs.map((r) => r[1])), [...new Set(rs.map((r) => r[2]))].join(' + '),
          rs.reduce((common,r)=>common.flatMap(([a,b])=>(r[3]||[[r[0],r[1]]]).map(([x,y])=>[Math.max(a,x),Math.min(b,y)]).filter(([lo,hi])=>lo<=hi)),[[0,Infinity]])] : null,
        anyInner: nodes.some((n) => n.inner),
        anyPanel: list.some((x) => (x.cell?.parts || []).some((p) => p.glass?.kind === 'panel')),
        anyWin: win.length > 0, anyTurn: turn.length > 0,
        mosq: win.length ? all(win, hasNet) : false, balcony: turn.length ? all(turn, (n) => !!n.balcony) : false,
      };
    });
    // ---------- Опции фурнитуры и стекла ----------
    const sashKind = computed(() => {
      const t = String(selNode.value?.sash || 'fixed');
      return t.startsWith('door') ? 'door' : t.replace(/_[lr]$/, '');
    });
    /** Группы опций, подходящие выбранной створке. */
    const optGroups = computed(() => {
      const k = sashKind.value;
      const fits = (o) => { const ap = String(o.applies).split(',').map((x) => x.trim()); return ap.includes(k) || (ap.includes('window') && k !== 'door') || (ap.includes('door') && k === 'door'); };
      // Дверной набор по правилам сам выбирает замок (дорнмасс, межосевое) и сердцевину — те же группы опций с доплатой не показываем,
      // иначе замок или цилиндр посчитались бы дважды
      const kit = k === 'door' ? new Set(sashHwParams.value.map((p) => p.code)) : null;
      const covered = (o) => kit && ((o.grp === 'Замок' && kit.has('backset')) || (o.grp === 'Сердцевина' && kit.has('cyl')));
      const map = new Map();
      for (const o of (catalog.value?.hw_options || []).filter(fits)) {
        if (covered(o)) continue;
        if(k==='door'&&(o.code==='closer'||o.grp==='Доводчик'))continue;
        const cat={Замок:'lock',Сердцевина:'cyl',Петли:'hinge',Ручка:'handle',Ручки:'handle',Гарнитур:'handle'}[o.grp];
        if(k==='door'&&pullMode()&&(['lock','handle'].includes(cat)||o.grp?.startsWith('Ответн')))continue;
        if(k==='door'&&cat&&selNode.value?.door_parts?.[cat]?.id)continue;
        if (!map.has(o.grp)) map.set(o.grp, { name: o.grp, choice: o.choice, list: [] });
        map.get(o.grp).list.push(o);
      }
      return [...map.values()];
    });
    /** Действующий выбор: у створки, иначе у изделия, иначе «по умолчанию». */
    const effOpts = computed(() => {
      const n = selNode.value;
      const explicit = n?.hw_opts ?? c.value?.hw_opts;
      if (explicit) {
        // В группах «одно из» без выбора — показываем умолчание
        const out = [...explicit];
        for (const g of optGroups.value) if (g.choice === 'one' && !g.list.some((o) => out.includes(o.id))) out.push((g.list.find((o) => +o.is_default) || g.list[0]).id);
        return out;
      }
      return optGroups.value.flatMap((g) => (g.choice === 'one' ? [(g.list.find((o) => +o.is_default) || g.list[0]).id] : g.list.filter((o) => +o.is_default).map((o) => o.id)));
    });
    function toggleOpt(o, grp) {
      let list = [...effOpts.value];
      if (grp.choice === 'one') list = list.filter((id) => !grp.list.some((x) => x.id === id)).concat(o.id);
      else list = list.includes(o.id) ? list.filter((id) => id !== o.id) : list.concat(o.id);
      setAll('hw_opts', list, isSashNode);
    }
    // ----- Параметры комплектации набора фурнитуры на створке (node.hw_params) -----
    // Дверная створка — набор дверной фурнитуры изделия (он один на изделие); окно — свой у створки или у изделия
    const sashHwId = computed(() => {
      const n = selNode.value;
      if (n && isDoor(n.sash)) return +(c.value?.door_hardware_id || catalog.value?.settings?.default_door_hardware_id || 0);
      return +(n?.hardware_id || c.value?.hardware_id || 0);
    });
    const sashHwParams = computed(() => {
      if(isAluSystem.value)return [];
      const params=(catalog.value?.hw_params || {})[sashHwId.value] || [];
      if(!params.some(p=>p.code==='vhcorner'))return params;
      const t=selNode.value?.sash||'';
      const show=t==='tilt'?['axis','cover','vhstay']:t.startsWith('turn_')?['axis','cover','vhturn','vhpress','vhh']:null;
      const kit=selCell.value?.hw_kit;
      const ext=kit?.params?.vhext;
      const h=(kit?.h||0)-(ext==='handle'?500:0),w=(kit?.w||0)-(ext==='top'?500:0);
      return params.filter(p=>show?show.includes(p.code):!['vhstay','vhturn'].includes(p.code))
        .filter(p=>!kit || !(p.code==='vhdrive'&&(h<950||h>1400) || p.code==='vhsc'&&(w<615||w>840) || p.code==='vhmid'&&(h<=850||h>=1200)))
        .map(p=>{
          if(!kit)return p;
          if(p.code==='vhbottom')return {...p,raw:Object.fromEntries(vhsBottom(kit.w))};
          if(p.code!=='vhext')return p;
          const fits={off:true,top:kit.w>=875&&kit.w<=1480,handle:kit.h>=980&&kit.h<=2530};
          return {...p,raw:Object.fromEntries(Object.entries(p.raw||p.vals).filter(([key])=>fits[key]))};
        });
    });
    /** «Авто»: что будет без выбора — из опций клиента (from_opt) или по умолчанию. */
    function hwParamAuto(p) {
      // дорнмасс двери: у профильной системы может быть свой («Профильные системы» → «Параметры» → «Фурнитура»)
      if (p.code === 'backset') {
        const sys = (catalog.value?.systems || []).find((s) => +s.id === +c.value?.system_id);
        if (sys?.door_backset && p.vals[sys.door_backset]) return p.vals[sys.door_backset] + ' (по системе)';
      }
      // гарнитур «обычный / узкий» без «по умолчанию» у набора — по дорнмассу: до 30 мм — узкий (как считает сервер)
      if (p.code === 'grip' && !p.def) {
        const sys = (catalog.value?.systems || []).find((s) => +s.id === +c.value?.system_id);
        const bp = sashHwParams.value.find((x) => x.code === 'backset');
        const bs = +(selNode.value?.hw_params?.backset || c.value?.hw_params?.backset || (bp && sys?.door_backset && bp.vals[sys.door_backset] ? sys.door_backset : 0) || bp?.def || (bp ? Object.keys(bp.vals || {})[0] : 0) || sys?.door_backset || 0);
        const k = bs > 0 && bs <= 30 ? 'narrow' : 'std';
        if (p.vals[k]) return String(p.vals[k]).split(/ \(|: /)[0] + (bs ? ' (дорнмасс ' + bs + ')' : '');
      }
      const codes = (catalog.value?.hw_options || []).filter((o) => effOpts.value.includes(o.id) && o.code).map((o) => o.code);
      for (const t of String(p.from_opt || '').split(/\s+/)) {
        const m = t.match(/^(\w+)=(.+)$/);
        if (m && codes.includes(m[1]) && p.vals[m[2]]) return p.vals[m[2]].split(/ \(|: /)[0] + ' (по опции)';
      }
      return String(p.vals[p.def] || Object.values(p.vals)[0] || '').split(/ \(|: /)[0];
    }
    const hwParamNow = computed(() => {
      const v = selCell.value?.hw_kit?.params || {};
      return sashHwParams.value.map((p) => String(p.vals[v[p.code]] || v[p.code] || '').split(/ \(|: /)[0]).filter(Boolean).join(' · ');
    });
    function setHwParam(code, value) {
      for (const n of targetNodes()) {
        const next = { ...(n.hw_params || {}) };
        if (value === '') delete next[code]; else next[code] = value;
        if (Object.keys(next).length) n.hw_params = next; else delete n.hw_params;
      }
    }
    const glassOptsOf = (n) => n?.glass_opts ?? c.value?.glass_opts ?? [];
    /** Опции стекла выбранных: у нескольких горят только те, что есть у всех. */
    const effGlassOpts = computed(() => {
      const ns = selNodes.value;
      return ns.length > 1 ? glassOptsOf(ns[0]).filter((id) => ns.every((n) => glassOptsOf(n).includes(id))) : glassOptsOf(selNode.value);
    });
    /** whole = true — опции всего изделия (отдельный стеклопакет), иначе — выбранных ячеек: у всех есть — снять у всех, иначе поставить всем (свои прочие опции у каждой остаются). */
    function toggleGlassOpt(o, whole = false) {
      // Закалка одного или всех стёкол — взаимоисключающие
      const tempered = /^tempered/.test(o.code || '') ? (catalog.value.glass_options || []).filter((x) => x.id !== o.id && /^tempered/.test(x.code || '')).map((x) => x.id) : [];
      const next = (cur, on) => (on ? cur.filter((id) => id !== o.id && !tempered.includes(id)).concat(o.id) : cur.filter((id) => id !== o.id));
      if (whole === true) {
        const cur = c.value.glass_opts || [];
        const list = next(cur, !cur.includes(o.id));
        if (list.length) c.value.glass_opts = list; else delete c.value.glass_opts;
        return;
      }
      const on = !effGlassOpts.value.includes(o.id);
      for (const n of targetNodes()) {
        const list = next(glassOptsOf(n), on);
        n.glass_opts = list;
      }
    }

    /** Открывание всем выбранным; сторона у каждой створки своя (у бывшей глухой — как у выбранных, иначе справа). */
    function setSashAll(base, side) {
      for(const n of targetNodes()){
        if(base==='awning'){n.awning=true;delete n.mosquito;delete n.hardware_id;delete n.hw_edit;delete n.hw_params;}
        else delete n.awning;
      }
      if(base==='awning')base='tilt';
      if (base === 'fixed') { makeFixed(targets.value); return; } // как Delete: снять створочные свойства и штульп у пары
      for (const n of targetNodes()) {
        const sd = side || (/_[lr]$/.test(n.sash || '') ? n.sash.slice(-1) : sashSide.value);
        if (base === 'nohw') { n.sash = nohwSash(n, sd); n.no_hw = true; continue; }
        delete n.no_hw;
        const oldOpening=kitOpening(n);
        n.sash = base === 'tilt' || base === 'void' ? base : `${base}_${sd}`;
        if(aluKits.value && oldOpening!==kitOpening(n))delete n.hw_kit_id;
        if (isDoor(n.sash)) { delete n.no_net; delete n.mosquito; delete n.mosq_mesh_id; delete n.mosq_system_id; }
        if (!isTurnSash(n)) delete n.balcony; // балконная защёлка — только у поворотных
      }
      onTypeChange();
    }

    const sysKind = (id) => catalog.value.systems.find((s) => +s.id === +id)?.kind || 'window';
    const isDoorSystem = computed(() => c.value && sysKind(c.value.system_id) === 'door');
    const isFacadeSystem = computed(() => !!c.value && sysKind(c.value.system_id) === 'facade');
    /** Алюминиевая система: цвет задаёт покрытие (c.coat), плёнки ПВХ не показываются. */
    const isAluSystem = computed(() => !!c.value && (catalog.value?.systems || []).find((s) => +s.id === +c.value.system_id)?.material === 'alu');
    /** Метка материала в углу чертежа (сетка и отдельный стеклопакет — без метки). */
    const matBadge = computed(() => {
      if (!c.value || c.value.item) return null;
      const s = (catalog.value?.systems || []).find((x) => +x.id === +c.value.system_id);
      if (!s) return null;
      return s.material === 'alu' ? { k: 'alu', t: 'Алюминий', sys: s.name } : { k: 'pvc', t: 'ПВХ', sys: s.name };
    });
    const types = computed(() => (result.value?.geometry.cells || []).map((x) => x.type));
    const hasDoorSash = computed(() => types.value.some(isDoor) || isDoorSystem.value);
    const hasWindowSash = computed(() => types.value.some((t) => t !== 'fixed' && !isDoor(t)) || !isDoorSystem.value);
    const tplGroups = [...new Set(TEMPLATES.map((t) => t.group))];

    /** Шаблон: тип изделия (окно/дверь) берёт свою систему; цвета, наценка и кол-во сохраняются. */
    /** Что считаем: '' — окно/дверь, 'mosq' — отдельная москитная сетка, 'glass' — отдельный стеклопакет. Окно при этом не теряется. */
    const ITEM_KINDS = [{ v: '', t: 'Изделие' }, { v: 'mosq', t: 'Сетка' }, { v: 'glass', t: 'Стеклопакет' }];
    const ITEM_NAMES = { '': 'Изделие', mosq: 'Москитная сетка', glass: 'Стеклопакет' };
    function setItem(v) {
      const was = c.value.item || '';
      if (was === v) return;
      const box = { ...(c.value.item_size || {}) };
      box[was] = { w: c.value.width, h: c.value.height }; // у каждого вида — свой последний размер
      if (v) c.value.item = v; else delete c.value.item;
      const back = box[v];
      if (back) { c.value.width = back.w; c.value.height = back.h; }
      else if (v === 'mosq') { c.value.width = 700; c.value.height = 1400; }
      else if (v === 'glass') { c.value.width = 1000; c.value.height = 1000; }
      c.value.item_size = box;
      selected.value = '';
      // название по умолчанию («Окно 2» → «Москитная сетка 2»), своё — не трогаем
      const m = /^(Окно|Изделие|Москитная сетка|Стеклопакет)( \d+)?$/.exec(meta.name || '');
      if (m) meta.name = ITEM_NAMES[v] + (m[2] || '');
    }

    // Алюминий: каталог шаблонов (модальное окно)
    /** Хвост названия системы: у алюминия — холодная / тёплая серия, иначе число камер. */
    const sysTag = (s, long) => (s.thermal === 'warm' ? 'тёплая' + (long ? ' серия' : '') : s.thermal === 'cold' ? 'холодная' + (long ? ' серия' : '') : s.chambers + (long ? '-кам.' : ' кам.'));
    const aluDlg = ref(false), aluTab = ref('door'), aluSet = ref('kit');
    const aluSystems = computed(() => (catalog.value?.systems || []).filter((s) => s.material === 'alu'));
    const shortProfiles = {
      'DORO-CS45': 'Dora CS45 · окно', 'DORO-CS45-D': 'Dora CS45 · дверь',
      'DORO-AWD65-54': 'Dora AWD 65 · 54', 'DORO-AWD65-63': 'Dora AWD 65 · 63',
      'DORO-AWD65-76': 'Dora AWD 65 · 76', 'DORO-AWD65-Z': 'Dora AWD 65 Z внутрь',
      'DORO-AWD65-T': 'Dora AWD 65 T наружу',
    };
    const materials = [{id:'pvc', name:'ПВХ', alu:false}, {id:'alu', name:'Алюминий', alu:true}];
    const lastMaterial = new WeakMap();
    const pricePanel = ref(null);
    function goPrice() {
      pricePanel.value?.parentElement?.showPopover();
    }
    const newDialog=ref(),blankKind=ref(''),blankW=ref(null),blankH=ref(null),creating=ref(false);
    function blankSubmit(){
      if(!blankKind.value||!blankW.value||!blankH.value)return;
      const con=freshProd(blankKind.value);
      con.width=blankW.value;con.height=blankH.value;
      newDialog.value.close();addProd(blankKind.value,{c:con});
    }
    function newTemplate(alu){
      newDialog.value.close();creating.value=true;showTemplates(alu);
    }
    function showTemplates(alu) {
      if (attachTo.value) return;
      if (alu && !aluDlg.value) aluTab.value = isFacadeSystem.value ? 'facade' : isDoorSystem.value ? 'door' : 'window';
      if (!alu && !pvcDlg.value) pvcTab.value = isDoorSystem.value && pvcGroups.value.some(g=>g.id==='Двери') ? 'Двери' : 'Окна';
      aluDlg.value = alu;
      pvcDlg.value = !alu;
    }
    function switchMaterial(alu) {
      const cv = c.value, sys = curSys.value;
      if (!cv || !sys || orderLocked.value) return;
      if (isAluSystem.value === alu) { if (cv.item) setItem(''); return; }
      const history = lastMaterial.get(cv) || {};
      const prev = history[alu ? 'alu' : 'pvc'];
      const glass = catalog.value.glass.find(g => +g.id === +cv.glass_id);
      const next = materialTarget(catalog.value.systems,sys,cv.root,alu,prev?.id,+glass?.thickness);
      if (!next) {
        hint.value = 'Для этой схемы нет прямой замены. Выберите профиль для каждого блока или откройте «Шаблоны».';
        return;
      }
      history[alu ? 'pvc' : 'alu'] = {id:sys.id, glass:cv.glass_id};
      lastMaterial.set(cv,history);
      if (cv.item) setItem('');
      pop.value = '';
      cv.system_id = next.id;
      if (prev?.id === next.id && glassList.value.some(g => g.id === prev.glass && +g.active !== 0)) cv.glass_id = prev.glass;
      nextTick(() => {
        if (c.value !== cv || cv.system_id !== next.id) return;
        const changed = glass && +glass.id !== +cv.glass_id;
        const replacement = catalog.value.glass.find(g => +g.id === +cv.glass_id);
        hint.value = changed && replacement ? 'Заполнение изменено с ' + glass.formula + ' на ' + replacement.formula + '. Проверьте комплектацию.' : '';
      });
    }
    const hasAlu = computed(() => aluSystems.value.length > 0);
    /** Алюминиевая система под группу шаблонов: текущая, если подходит, иначе первая подходящая. */
    function aluSystemFor(group) {
      const ok = (s) => (group === 'door' ? s.kind === 'door' : group === 'facade' ? s.kind === 'facade'
        : s.kind !== 'door' && s.kind !== 'facade' && /раздвиж/i.test(s.name) === (group === 'slide'));
      const candidates = aluSystems.value.filter(ok);
      const current=curSys.value;
      const exact=candidates.find(s=>+s.id===+c.value?.system_id);
      if(exact)return exact;
      const sameBrand=candidates.filter(s=>current?.brand && s.brand===current.brand);
      const list=sameBrand.length?sameBrand:candidates;
      const family=String(current?.code||'').replace(/-D$/,'');
      const sibling=list.find(s=>s.code===family+(group==='door'?'-D':''));
      if(sibling)return sibling;
      // Двери — 75-й серии и толще (у 45/65 статика двери 2,2 м обычно не проходит): текущая, если она такая, иначе первая 75-я
      if (group === 'door') {
        const deep = list.filter((s) => +s.depth_mm >= 75);
        if (deep.length) return deep.find((s) => +s.id === +c.value?.system_id) || deep.find((s) => +s.depth_mm === 75) || deep[0];
      }
      return list.find((s) => +s.id === +c.value?.system_id) || list[0] || null;
    }
    // ПВХ: каталог шаблонов с типовыми размерами (модальное окно)
    const pvcDlg = ref(false), pvcTab = ref('Окна');
    const pvcTpls = computed(() => TEMPLATES.filter((t) => t.kind !== 'facade' && PVC_GROUPS.some((g) => g.id === t.group)));
    const pvcGroups = computed(() => PVC_GROUPS.map((g) => ({ ...g, n: pvcTpls.value.filter((t) => t.group === g.id).length })).filter((g) => g.n));
    const pvcList = computed(() => pvcTpls.value.filter((t) => t.group === pvcTab.value));
    const pvcSizes = (t) => { const l = PVC_SIZES[t.id] || []; return l.some((s) => s[0] === t.w && s[1] === t.h) ? l : [[t.w, t.h], ...l]; };
    function applyPvc(t, s) {
      if(creating.value){
        const con=newConstruction(catalog.value,sizedTpl(t,s[0],s[1]));
        const sys=catalog.value.systems.find(x=>x.material!=='alu'&&x.kind===(t.kind==='door'?'door':'window') && /раздвиж/i.test(x.name)===(t.group==='Раздвижные'));
        if(sys)con.system_id=sys.id;
        pvcDlg.value=false;return addProd('',{c:con});
      }
      applyTemplate(sizedTpl(t, s[0], s[1]));
      // стояла алюминиевая система — поставить ПВХ того же вида (дверная / оконная)
      const all = catalog.value?.systems || [], cur = all.find((x) => +x.id === +c.value.system_id);
      if (cur?.material === 'alu') {
        const door = t.kind === 'door';
        const to = all.find((x) => x.material !== 'alu' && x.kind !== 'facade' && (x.kind === 'door') === door && /раздвиж/i.test(x.name) === (t.group === 'Раздвижные'))
          || all.find((x) => x.material !== 'alu' && x.kind !== 'facade' && (x.kind === 'door') === door);
        if (to) c.value.system_id = to.id;
      }
      finishAttach();
      pvcDlg.value = false;
    }
    const doorSheets = computed(()=>doraDoors(curSys.value?.code));
    const aluGroups = computed(() => ALU_GROUPS.map((g) => ({ ...g, n: g.id==='door' && doorSheets.value ? doorSheets.value.length : ALU_TEMPLATES.filter((t) => t.group === g.id).length })));
    // Never pass a catalogue-only choice to the order or its pricing watcher.
    const checkStart = ref(null);
    // A restricted catalogue must never be supplemented from the offline demo list.
    const licensedOnly = computed(() => !!catalog.value?.restricted_profiles || Array.isArray(auth.licence?.modules?.systems));
    const checkProfiles = computed(() => {
      if (licensedOnly.value) return [];
      if (dealer || orderId.value) return [];
      const active = new Set((catalog.value?.systems || []).map(s => s.code));
      return [
        ['DORO-CS45', "Dora CS45 · окна", 'CS45', 0],
        ['DORO-CS45-D', "Dora CS45 · двери", 'CS45', 3],
        ['DORO-AWD65-54', "Dora AWD 65 · окно 54", 'AWD', 0],
        ['DORO-AWD65-63', "Dora AWD 65 · окно 63", 'AWD', 1],
        ['DORO-AWD65-76', "Dora AWD 65 · окно 76", 'AWD', 2],
        ['DORO-AWD65-Z', "Dora AWD 65 · дверь Z внутрь", 'AWD', 3],
        ['DORO-AWD65-T', "Dora AWD 65 · дверь T наружу", 'AWD', 4],
        ['GOLD-45-W', 'Dora 45 · окна', 'GOLD', 0],
        ['GOLD-45-D', 'Dora 45 · двери', 'GOLD', 3],
        ['GF50-STD', 'Dora GF50 · фасад', 'GF', 0],
      ].filter(([code]) => !active.has(code)).map(([code,name,k,i]) => ({code,name,k,i}));
    });
    const doroInfo = computed(() => {
      if (!c.value || c.value.item) return null;
      const g = catalog.value?.glass?.find(x => +x.id === +c.value.glass_id);
      if(/^GOLD-45-[DW]$/.test(curSys.value?.code)){
        const t=+g?.thickness;
        return {k:'GOLD',i:curSys.value.code.endsWith('-D')?3:0,t,valid:[6,24].includes(t),mm:[6,24],pair:[t===6?'4550':'4551','сверить по листу 4-1']};
      }
      return doroFit(curSys.value?.code, +g?.thickness);
    });
    function openDoro() {
      if (licensedOnly.value) return;
      const { k,i,t } = doroInfo.value;
      const root = c.value.root || {};
      let sheet = i;
      if (k === 'CS45') {
        const leaves = root.children || [root];
        const door = leaves.find(n => isDoor(n.sash || 'fixed'));
        const inside = door?.sash.startsWith('door_in');
        if (!i) sheet = root.shtulp ? 2 : root.split === 'v' && leaves.length === 2 && leaves.some(n => n.sash === 'fixed') ? 1 : 0;
        else sheet = root.shtulp ? (inside ? 6 : 7) : inside ? 4 : door?.inner ? 5 : 3;
      }
      const pair=root.split==='h' && root.children?.length===2 && root.children[1]?.shtulp ? root.children[1] : null;
      if(k==='GOLD')sheet=i ? (root.shtulp?4:3) : root.shtulp?2:0;
      if(pair && i>=3 && k!=='AWD')sheet=k==='GOLD'?5:pair.children[0].sash.startsWith('door_in')?9:8;
      const first=(n,len)=>n.sizes?.[0]>0 ? +n.sizes[0] : n.sizes?.[1]>0 ? len-n.sizes[1] : len/2;
      const w=+c.value.width,h=+c.value.height;
      checkStart.value = {k,i:sheet,t,w,h,reference:true,...(pair?{x:first(pair,w),y:h-first(root,h)}:{})};
      aluTab.value = 'doro';
      aluDlg.value = true;
    }
    function profileAxes(s){
      if(!s||s.material==='alu')return [''];
      const current=+s.id===+c.value?.system_id;
      const both=+s.hw_axis===9 || (+s.depth_mm===58 && /проплекс|proplex/i.test((s.brand||'')+' '+s.name) && s.kind!=='door');
      if(!both && !(current && (axisBtn.value?.mixed || +c.value.hw_params?.axis===9 || +axisUsed.value[0]===9)))return [''];
      return current && axisBtn.value?.mixed?['9/13','9','13']:['9','13'];
    }
    const profileValue=computed(()=>{
      const sys=curSys.value,options=profileAxes(sys);
      const axis=axisBtn.value?.mixed?'9/13':String(c.value?.hw_params?.axis||axisUsed.value[0]||sys?.hw_axis||13);
      return String(c.value?.system_id)+(options.includes(axis)?':'+axis:'');
    });
    const profileRows=computed(()=>{
      const rows=profileGroups.value.flatMap(g=>g.list.flatMap(s=>profileAxes(s).map(axis=>{
        const dim=' · '+s.depth_mm+' мм'+(axis?' · паз '+axis:'');
        return {value:String(s.id)+(axis?':'+axis:''),code:s.code,group:s.brand || g.label,
          label:s.name+dim, short:(shortProfiles[s.code]||s.name)+dim};
      })));
      if(isAluSystem.value)for(const p of checkProfiles.value)rows.push({
        value:'check:'+p.code,code:p.code,group:'Алюминий · проверка без цены',label:p.name+' · проверка',check:true
      });
      return rows;
    });
    function pickProfile(select) {
      if (!select.value.startsWith('check:')) {
        const [id,axis]=select.value.split(':');
        if(!(+id>0)||orderLocked.value){select.value=profileValue.value;return;}
        const changed=+c.value.system_id!==+id;
        if(changed && !c.value.item) {
          const sys=catalog.value.systems.find(x=>+x.id===+id);
          try { switchSeries(c.value,catalog.value,curSys.value,sys,jointFits); }
          catch(e){select.value=profileValue.value;window.alert(e.message);return;}
        }
        c.value.system_id=+id;
        if(axis==='9'||axis==='13')setGroove(axis,String((catalog.value?.systems || []).find(s=>+s.id===+id)?.hw_axis||''));
        else if(changed && (c.value.hw_params?.axis || axisBtn.value?.mixed))setGroove('', '');
        return;
      }
      const p = checkProfiles.value.find(p => 'check:'+p.code === select.value);
      select.value = String(c.value.system_id);
      if (!p) return;
      checkStart.value = { k:p.k, i:p.i, w:+c.value.width, h:+c.value.height };
      attachTo.value = null;
      aluTab.value = 'doro';
      aluDlg.value = true;
    }
    watch(aluDlg, open => {
      if (!open) {
        checkStart.value = null;
        if (aluTab.value === 'doro') aluTab.value = 'door';
      }
    });
    const aluList = computed(() => aluTab.value==='check20' ? (licensedOnly.value ? [] : aluSuite) : aluTab.value==='door' && doorSheets.value ? doorSheets.value : ALU_TEMPLATES.filter((t) => t.group === aluTab.value).map(t=>{
      if(t.id==='aw7' && /^GOLD-45-[WD]$/.test(curSys.value?.code||'')) return {...t,note:'проверьте прогиб 4520 · при превышении выберите 5 секций'};
      if(t.group==='facade' && aluSystemFor('facade')?.code==='GF50-STD')return {...t,note:[t.note,'ригель 2004 · сухарь 4001 · сверить нагрузку'].filter(Boolean).join(' · ')};
      return t;
    }));
    const aluNoSys = computed(() => !!c.value && !aluSystemFor(aluTab.value === 'shape' ? 'window' : aluTab.value));
    const aluSetCur = computed(() => DOOR_SETS.find((d) => d.id === aluSet.value) || DOOR_SETS[0]);
    const aluSetRows = computed(() => doorSetRows(aluSetCur.value, catalog.value?.hw_kits));
    /**
     * Нестандартные (фигурные) окна — вкладка в каталогах ПВХ и алюминия: глухое изделие с формой (трапеция, треугольник, арка).
     * d — контур значка в поле 44 × 40.
     */
    const SHAPE_TPLS = [
      { id: 'arch_half', name: 'Арка полукруглая', w: 1200, h: 1500, shape: { type: 'arch', rise: 600 }, d: 'M6 37V20a16 16 0 0 1 32 0v17z', note: 'Верх — полукруг: подъём равен половине ширины' },
      { id: 'arch_low', name: 'Арка пологая', w: 1400, h: 1500, shape: { type: 'arch', rise: 300 }, d: 'M5 37V14a17 9 0 0 1 34 0v23z', note: 'Верх — пологая дуга' },
      { id: 'arch_fan', name: 'Полукруг (фрамуга)', w: 1400, h: 700, shape: { type: 'arch', rise: 650 }, d: 'M4 34a18 26 0 0 1 36 0z', note: 'Полукруглая фрамуга над окном или дверью' },
      { id: 'arch_wide', name: 'Арка широкая', w: 2000, h: 1800, shape: { type: 'arch', rise: 500 }, d: 'M3 37V15a19 10 0 0 1 38 0v22z', note: 'Широкий проём с дугой' },
      { id: 'circle', name: 'Круг', w: 1000, h: 1000, shape: { type: 'circle' }, d: 'M5 20a17 17 0 1 0 34 0a17 17 0 1 0 -34 0z', note: 'Круглое окно — рама и штапик гнутся' },
      { id: 'circle_s', name: 'Круг малый (иллюминатор)', w: 600, h: 600, shape: { type: 'circle' }, d: 'M9 20a13 13 0 1 0 26 0a13 13 0 1 0 -26 0z', note: 'Круглое окно 600 мм' },
      { id: 'quarter', name: 'Четверть круга', w: 1000, h: 1000, shape: { type: 'quarter' }, d: 'M6 36V5a31 31 0 0 1 31 31z', note: 'Прямой угол слева внизу, дуга сверху справа' },
      { id: 'house', name: 'Домик (пятиугольник)', w: 1200, h: 1600, shape: { type: 'house', wall: 1000 }, d: 'M8 37V16L22 4l14 12v21z', note: 'Прямые стенки и двускатный верх — под конёк крыши' },
      { id: 'house_low', name: 'Домик широкий', w: 2000, h: 1400, shape: { type: 'house', wall: 800 }, d: 'M3 36V19L22 6l19 13v17z', note: 'Широкий проём под двускатной крышей' },
      { id: 'octagon', name: 'Восьмиугольник', w: 1000, h: 1000, shape: { type: 'octagon' }, d: 'M5 26V14l9-9h16l9 9v12l-9 9H14z', note: 'Правильный восьмиугольник' },
      { id: 'hexagon', name: 'Шестиугольник', w: 1200, h: 1040, shape: { type: 'hexagon', cut: 300 }, d: 'M3 20L12 5h20l9 15-9 15H12z', note: 'Шесть сторон, вершины слева и справа' },
      { id: 'rhomb', name: 'Ромб', w: 1000, h: 1400, shape: { type: 'rhomb' }, d: 'M22 3l13 17-13 17L9 20z', note: 'Вершины посередине сторон габарита' },
      { id: 'trap_r', name: 'Трапеция, скос вправо', w: 1200, h: 1500, shape: { type: 'trapezoid', hl: 1500, hr: 900 }, d: 'M7 37V4l30 13v20z', note: 'Слева выше, справа ниже — под скат крыши' },
      { id: 'trap_l', name: 'Трапеция, скос влево', w: 1200, h: 1500, shape: { type: 'trapezoid', hl: 900, hr: 1500 }, d: 'M7 37V17L37 4v33z', note: 'Справа выше, слева ниже — под скат крыши' },
      { id: 'trap_sym', name: 'Трапеция равнобокая', w: 1600, h: 1200, shape: { type: 'trapezoid', hl: 1200, hr: 1200, xl: 350, xr: 1250 }, d: 'M3 36L12 5h20l9 31z', note: 'Обе боковины наклонены внутрь' },
      { id: 'trap_one', name: 'Трапеция, наклон справа', w: 1400, h: 1300, shape: { type: 'trapezoid', hl: 1300, hr: 1300, xr: 950 }, d: 'M5 36V5h22l12 31z', note: 'Левая боковина вертикальная, правая наклонена' },
      { id: 'tri_iso', name: 'Треугольник равнобедренный', w: 1600, h: 1100, shape: { type: 'triangle', apex: 0.5 }, d: 'M22 5l19 31H3z', note: 'Вершина по центру — фронтон' },
      { id: 'tri_l', name: 'Треугольник, прямой угол слева', w: 1400, h: 1200, shape: { type: 'triangle', apex: 0 }, d: 'M6 5v31h33z', note: 'Вершина над левым углом' },
      { id: 'tri_r', name: 'Треугольник, прямой угол справа', w: 1400, h: 1200, shape: { type: 'triangle', apex: 1 }, d: 'M38 5v31H5z', note: 'Вершина над правым углом' },
      { id: 'tri_off', name: 'Треугольник со смещением', w: 1800, h: 1100, shape: { type: 'triangle', apex: 0.3 }, d: 'M14 5l27 31H3z', note: 'Вершина смещена влево' },
    ];
    function applyShapeTpl(t, mat) {
      const base = { ...TEMPLATES.find((x) => x.id === 'fixed'), w: t.w, h: t.h };
      if(creating.value){
        const con=newConstruction(catalog.value,base);
        if(mat==='alu'){const sys=aluSystemFor('window');if(!sys)return;con.system_id=sys.id;}
        con.shape={hl:t.h,hr:Math.round(t.h*.065)*10,apex:.5,rise:Math.round(Math.min(t.w/4,t.h/3)/10)*10,...t.shape};
        aluDlg.value=pvcDlg.value=false;return addProd('',{c:con});
      }
      if (mat === 'alu') {
        const sys = aluSystemFor('window');
        if (!sys) return;
        applyTemplate(base);
        c.value.system_id = sys.id;
      } else applyPvc(base, [t.w, t.h]);
      c.value.shape = { hl: t.h, hr: Math.round(t.h * 0.65 / 10) * 10, apex: 0.5, rise: Math.round(Math.min(t.w / 4, t.h / 3) / 10) * 10, ...t.shape };
      aluDlg.value = pvcDlg.value = false;
    }

    /**
     * «Добавить блок» (меню правой кнопки): каталог того же материала; выбранный шаблон — отдельным блоком рядом через соединитель.
     * attachTo = { side: l | r | t, keep: изделие до выбора }. Шаблон ставится как обычно (система, комплектация двери),
     * затем изделие возвращается, а шаблон — его новым блоком: сбоку — высотой изделия, сверху — шириной изделия.
     */
    const attachTo = ref(null);
    // Каталог закрыли без выбора (крестик, «Закрыть») — режим «добавить блок» сбрасывается
    watch(() => aluDlg.value || pvcDlg.value, (open) => { if (!open) {attachTo.value = null;creating.value=false;} });
    const attachTitle = computed(() => {
      const a = attachTo.value;
      if (a?.side === 'hole') return 'Дверь или окно в проём ' + a.hole.w + ' × ' + a.hole.h + ' мм — отдельным изделием';
      return 'Добавить блок ' + ({ l: 'слева', r: 'справа', t: 'сверху' }[a?.side] || '');
    });
    function openAttach(side,opening=null) {
      const hole = opening || ctx.value?.hole;
      ctx.value = null;
      if (orderLocked.value || !c.value) return;
      attachTo.value = { side, hole, keep: JSON.parse(JSON.stringify(c.value)) };
      const alu = catalog.value.systems.find((s) => +s.id === +c.value.system_id)?.material === 'alu';
      if (alu) { if (['shape', 'facade', 'doro'].includes(aluTab.value)) aluTab.value = 'door'; aluDlg.value = true; }
      else { if (pvcTab.value === 'shape') pvcTab.value = 'Окна'; pvcDlg.value = true; }
    }
    function finishAttach() {
      const a = attachTo.value;
      if (!a) return;
      attachTo.value = null;
      const tpl = c.value, old = a.keep;
      if (a.side === 'hole') { fillHole(a, tpl); return; }
      const dir = a.side === 't' ? 'h' : 'v';
      const block = JSON.parse(JSON.stringify(tpl.root));
      // Новый блок по размеру изделия: сбоку — высота изделия, сверху — ширина
      rescale(block, dir === 'h' ? old.width / tpl.width : 1, dir === 'v' ? old.height / tpl.height : 1);
      const size = dir === 'v' ? tpl.width : tpl.height;
      // Своя система у блоков: у нового — система шаблона (у составного шаблона — у его блоков, где не задана)
      const own = (n, sid) => { if (n.join) n.children.forEach((ch) => own(ch, sid)); else if (!n.system_id) n.system_id = sid; };
      own(block, tpl.system_id);
      c.value = old;
      const root = c.value.root;
      own(root, old.system_id);
      // Соединитель — первый подходящий системе изделия (меняется потом, как у любого составного)
      const cn = connectors.value.find((x) => x.conn_kind === 'h' || x.conn_kind === 'strip') || connectors.value[0];
      const conn = cn ? { article_id: cn.id } : {};
      const gap = cn ? connectorGap(catalog.value, conn) : 0;
      const first = a.side === 'l' || a.side === 't';
      if (root.join && root.split === dir) {
        if (first) { root.children.unshift(block); root.sizes.unshift(size); root.connectors.unshift(conn); }
        else { root.children.push(block); root.sizes.push(size); root.connectors.push(conn); }
        refreshGaps(catalog.value, root);
      } else {
        const span = dir === 'v' ? old.width : old.height;
        c.value.root = { split: dir, join: true, sizes: first ? [size, span] : [span, size], gaps: [gap], connectors: [conn], children: first ? [block, root] : [root, block] };
      }
      c.value[dir === 'v' ? 'width' : 'height'] += size + gap;
      if (c.value.size_mode === 'opening') c.value.size_mode = 'product';
      const k = first ? 0 : c.value.root.children.length - 1;
      selected.value = 'j::' + (first ? 0 : k - 1);
      if (!cn) nextTick(() => { hint.value = 'Соединителей для этой системы в справочнике нет — расчёт возьмёт соединитель по умолчанию.'; });
    }
    /**
     * Дверь или окно в проём фасада — отдельным изделием: размер = проём в свету, система — того же вида, ближайшая по глубине
     * к фасаду (чтобы профили стыковались). Фасад остаётся как был, новое изделие открывается рядом в списке.
     */
    function fillHole(a, tpl) {
      const old = a.keep, h = a.hole;
      c.value = old;
      if (!h) return;
      rescale(tpl.root, h.w / tpl.width, h.h / tpl.height);
      tpl.width = h.w; tpl.height = h.h; tpl.size_mode = 'product'; tpl.quantity = 1;
      const all = catalog.value?.systems || [];
      const cur = all.find((s) => +s.id === +tpl.system_id), fac = all.find((s) => +s.id === +old.system_id);
      if (cur && fac) {
        const slide = /раздвиж/i.test(cur.name);
        const same = all.filter((s) => s.material === cur.material && s.kind === cur.kind && /раздвиж/i.test(s.name) === slide);
        const best = same.sort((x, y) => Math.abs(+x.depth_mm - +fac.depth_mm) - Math.abs(+y.depth_mm - +fac.depth_mm))[0];
        if (best) tpl.system_id = best.id;
      }
      // цвет — как у фасада
      for (const k of ['color_out_id', 'color_in_id', 'coat', 'mass_color_id']) if (old[k] !== undefined) tpl[k] = JSON.parse(JSON.stringify(old[k]));
      addProd('', { c: tpl, name: (cur?.kind === 'door' ? 'Дверь' : 'Окно') + ' в проём ' + h.w + '×' + h.h });
    }
    function beadRanges(s){
      return doroFit(s.code,0)?.spans ?? (s.glass_spans?.length ? s.glass_spans : s.code==='AH-ZJYF45X' ? [[4,8],[21,25]] : null);
    }
    function templateGlass(sys,cat,id,previous){
      const spans=beadRanges(sys);
      const off=new Set((cat.access?.[sys.id]?.glass_off||[]).map(Number));
      const candidates=(cat.glass||[]).filter(g=>g.kind!=='panel' && +g.active!==0 && !off.has(+g.id)
        && +g.thickness>=+sys.glass_min && +g.thickness<=+sys.glass_max
        && (!spans?.length || spans.some(([lo,hi])=>+g.thickness>=lo && +g.thickness<=hi)));
      const original=cat.glass?.find(g=>+g.id===+id);
      return candidates.find(g=>+g.id===+previous) || candidates.find(g=>+g.id===+id)
        || candidates.find(g=>+g.thickness===24 && g.formula==='4-16-4')
        || candidates.sort((a,b)=>Number(b.subgroup===original?.subgroup)-Number(a.subgroup===original?.subgroup)
          || Math.abs(a.thickness-24)-Math.abs(b.thickness-24))[0];
    }
    function applyAlu(t) {
      if (t.code && t.id.startsWith('alu-check-')) {
        let sample;
        try { sample=prepareCase(catalog.value,t); }
        catch(e){error.value=e.message;aluDlg.value=false;return;}
        aluDlg.value=false;
        return addProd('',{c:sample,name:t.name});
      }
      const current = curSys.value;
      const keepDoro = (doroFit(current?.code,0) || doorSheets.value) && ['door','window'].includes(t.group);
      const sys = keepDoro ? doroTemplate(aluSystems.value,current,t.group,typeof t.root === 'function' ? t.root() : t.root) : aluSystemFor(t.group);
      if (keepDoro && !sys) {
        aluDlg.value = false;
        error.value = 'Для шаблона нет подходящей активной системы Dora. Проверьте направление открывания и доступные профили.';
        return;
      }
      if (!sys) return;
      if(t.sideFixed && !aluSystems.value.some(s=>s.brand===sys.brand && s.kind==='window' && !/раздвиж/i.test(s.name))){
        error.value='Включите оконную серию того же производителя для боковых блоков.';aluDlg.value=false;return;
      }
      const previousGlass = +current?.id===+sys.id ? c.value?.glass_id : null;
      const draft=creating.value?newConstruction(catalog.value,t):null;
      if(!draft)applyTemplate(t);
      const built=draft||c.value;
      built.system_id = sys.id;
      if(t.group==='facade' && sys.code==='GF50-STD') Object.assign(built.extras,gfDefaults);
      if (keepDoro) {
        if(t.group==='door')built.extras.threshold='alu';
        const allowed=doroFit(sys.code,0)?.mm || [6,24];
        const glass=catalog.value.glass||[];
        if(!glass.some(g=>+g.id===+built.glass_id && allowed.includes(+g.thickness))){
          const order=sys.code.startsWith('DORO-AWD65-')?[32,24,...allowed]:[24,...allowed];
          const match=order.filter(mm=>allowed.includes(mm)).map(mm=>glass.find(g=>+g.thickness===mm && g.kind!=='panel' && +g.active!==0)).find(Boolean);
          if(match)built.glass_id=match.id;
        }
      }
      if (!keepDoro && t.group==='window') {
        const next=templateGlass(sys,catalog.value,built.glass_id,previousGlass);
        if(next && +built.glass_id!==+next.id){
          built.glass_id=next.id;
          const note='Заполнение по штапику · '+next.thickness+' мм · '+(next.formula||next.name);
          seriesNote.value=note;
          setTimeout(()=>{if(seriesNote.value===note)seriesNote.value='';},9000);
        }
      }
      if (t.sideFixed) {
        // Глухие блоки — оконной системой того же бренда, ближайшей по глубине к раздвижной; соединитель — свой у этих систем
        // или общий бренда, иначе общий H-профиль; соединитель меняется после выбора, как у любого составного изделия
        const wins = aluSystems.value.filter((s) => s.brand===sys.brand && s.kind === 'window' && !/раздвиж/i.test(s.name));
        const win = wins.sort((a, b) => Math.abs(+a.depth_mm - +sys.depth_mm) - Math.abs(+b.depth_mm - +sys.depth_mm))[0];
        const kinds = ['h', 'strip', 'pipe', 'plate'];
        const conn = (catalog.value?.addons || []).filter((a) => kinds.includes(a.conn_kind)
          && ([sys.id, win?.id].includes(+a.system_id) || (!a.system_id && a.fit_brand && a.fit_brand === sys.brand)))
          .sort((a, b) => kinds.indexOf(a.conn_kind) - kinds.indexOf(b.conn_kind))[0]
          // своего нет — общий H-профиль (системы разной глубины: расчёт сам советует H-профиль)
          || (catalog.value?.addons || []).find((a) => a.conn_kind === 'h' && !a.system_id && !a.fit_brand);
        const cn = conn ? { article_id: conn.id } : {};
        const gap = conn ? connectorGap(catalog.value, cn) : 0;
        const r = built.root, side = 1000, mid = 2000;
        Object.assign(r, { sizes: [side, mid, side], gaps: [gap, gap], connectors: [{ ...cn }, { ...cn }] });
        if (win) for (const k of [0, 2]) r.children[k].system_id = win.id;
        built.width = 2 * side + mid + 2 * gap;
      }
      if (t.group === 'door') {
        const parts = {};
        for (const r of aluSetRows.value) if (r.row) parts[r.k] = { id: r.row.id, qty: r.qty };
        // Двустворчатая (штульп): активная — петли, ручка, замок, цилиндр (ответная планка — на пассивной);
        // пассивная — петли, ручка, ответная планка замка и шпингалеты (первые в справочнике), без замка и цилиндра
        const bolt = (catalog.value?.hw_kits || []).find((x) => x.opening === 'door_bolt');
        const walk = (n, role = '') => {
          if (!n) return;
          if (isDoor(n.sash)) {
            if (Object.keys(parts).length) {
              const own = { ...parts };
              if (role === 'passive') { delete own.lock; delete own.cyl; delete own.closer; if (bolt) own.bolt = { id: bolt.id, qty: 1 }; }
              if (role === 'active') delete own.strike;
              n.hw_kit_id = -1; n.door_parts = own;
            } else { delete n.hw_kit_id; delete n.door_parts; }
          }
          const pair = n.shtulp && (n.children || []).length === 2 ? ((n.shtulp_active ?? 1) === 0 ? 0 : 1) : null;
          (n.children || []).forEach((ch, i) => walk(ch, pair === null ? '' : i === pair ? 'active' : 'passive'));
        };
        walk(built.root);
      }
      if(draft){aluDlg.value=false;return addProd('',{c:draft});}
      finishAttach();
      aluDlg.value = false;
    }

    function applyTemplate(tpl) {
      const keep = c.value;
      const fresh = newConstruction(catalog.value, tpl);
      const kindOf = (k) => (['door', 'facade'].includes(k) ? k : 'window');
      const sameKind = kindOf(tpl.kind) === kindOf(sysKind(keep.system_id));
      c.value = {
        ...fresh,
        ...pick(keep, ['glass_id', 'hardware_id', 'door_hardware_id', 'hw_params', 'color_out_id', 'color_in_id', 'coat', 'hw_color', 'markup_pct', 'markup_glass_pct', 'markup_assembly_pct', 'markup_install_pct', 'quantity', 'size_mode', 'opening', 'addons', 'acc']),
        ...(sameKind ? { system_id: keep.system_id, reinf: keep.reinf || {} } : {}),
        extras: { ...fresh.extras, ...(keep.extras?.flashings?.length ? { flashings: keep.extras.flashings.filter((f) => !f.unit) } : {}), ...pick(keep.extras, ['sill_depth', 'drip_depth', 'install', 'slope_depth', 'slope_id', 'slope_sides', 'slope_insul', 'holes']) },
      };
      // Доборы отдельных блоков к новой схеме не относятся
      if (c.value.addons?.length) c.value.addons = c.value.addons.filter((a) => a.unit == null);
      selected.value = c.value.root.split ? '0' : '';
      syncHandleOut(); // окно → дверь (или наоборот) при разном цвете сторон
    }

    // Свёрнутые блоки — запоминаем у пользователя в браузере (удобство, не данные).
    const folds = reactive((() => {
      try { return JSON.parse(localStorage.getItem('ctor.folds')) || {}; } catch { return {}; }
    })());
    watch(folds, (v) => { try { localStorage.setItem('ctor.folds', JSON.stringify(v)); } catch { /* приватный режим */ } }, { deep: true });

    /** Короткие сводки в заголовках свёрнутых блоков. */
    const glassSummary = computed(() => {
      if (!c.value) return '';
      const parts = [];
      if (c.value.glass_price_m2 > 0) parts.push(`стекло ${c.value.glass_price_m2} ₸/м²`);
      if (c.value.igu_own != null) parts.push(c.value.igu_own ? 'стеклопакеты своей сборки' : 'стеклопакеты заказные');
      const th = ['frame', 'sash', 'mullion'].map((k) => {
        const list = reinfOptions.value[k] || [];
        const o = list.find((x) => x.id === c.value.reinf?.[k]);
        return o?.thickness ? o.thickness.toFixed(1) : (list.length ? 'авто' : '—');
      });
      parts.push('арм. ' + th.join('/'));
      return parts.join(' · ');
    });
    // ----- Отливы и нащельники по размерам -----
    const flashDlg = ref(false);
    const flashShort = computed(() => {
      const l = c.value?.extras?.flashings || [], n = (k) => l.filter((f) => f.kind === k).length;
      return [n('drip') && 'отлив' + (n('drip') > 1 ? ' × ' + n('drip') : ''), n('casing') && 'нащельник' + (n('casing') > 1 ? ' × ' + n('casing') : '')].filter(Boolean).join(', ');
    });
    const flashColor = computed(() => { const l = accList('drip'); return l.find((a) => +a.id === +c.value?.acc?.drip) || l.find((a) => +a.is_default) || null; });
    function applyFlashings(list, drip) {
      flashDlg.value = false;
      if (orderLocked.value) return;
      if (list.length) c.value.extras.flashings = list;
      else delete c.value.extras.flashings;
      if (drip) c.value.extras.drip_depth = 0; // отлив по размерам вместо обычного — не считать дважды
    }
    const extrasSummary = computed(() => {
      const e = c.value?.extras || {};
      const p = [];
      if (e.sill_depth) p.push((e.sill_decor?'Crystallit '+e.sill_decor+' ':'подок. ') + e.sill_depth);
      if (e.drip_depth) p.push('отлив ' + e.drip_depth);
      if (flashShort.value) p.push(flashShort.value + ' по размерам');
      if (e.slope_depth) p.push('откосы ' + e.slope_depth);
      if (e.mosquito_all) p.push('сетки');
      return p.join(' · ') || 'нет';
    });
    /** Коротко на вкладке «Подоконник, откосы»: «300 / 150» (подоконник / откосы, мм) или «нет». */
    const extrasShort = computed(() => {
      const e = c.value?.extras || {};
      if (e.sill_depth || e.slope_depth) return (e.sill_depth || '—') + ' / ' + (e.slope_depth || '—');
      if (e.drip_depth) return 'отлив ' + e.drip_depth;
      if (flashShort.value) return flashShort.value;
      return e.mosquito_all ? 'сетки' : 'нет';
    });
    /** Армирование в списке: «1,5 мм · 81804207-15». */
    const reinfText = (o) => (o ? (o.thickness ? (+o.thickness).toFixed(1).replace('.', ',') + ' мм · ' : '') + (o.code || o.sku || '') : '');
    /** Что «авто» взяло на самом деле: артикулы армирования из раскроя изделия — роль reinf_frame / reinf_sash / reinf_mullion → [id]. */
    const reinfAuto = computed(() => {
      const out = {};
      for (const ct of result.value?.cuts || []) {
        const m = /^reinf_(frame|sash|mullion)$/.exec(String(ct.role || ''));
        if (m && !(out[m[1]] ||= []).includes(+ct.article_id)) out[m[1]].push(+ct.article_id);
      }
      return out;
    });
    /** «авто — 1,5 мм · 81804207-15» в списке выбора: только артикулы этого списка (окно и дверь — свои). */
    const reinfAutoText = (key, list) => (reinfAuto.value[key] || []).map((id) => reinfText((list || []).find((o) => o.id === id))).filter(Boolean).join(', ');
    /** Строка «Сейчас: рама 1,5 мм · 207-15 авто · …» — какой металл стоит (выбранный вручную или подобранный). */
    const reinfNowList = computed(() => {
      const out = [];
      for (const [k, t] of [['frame', 'рама'], ['sash', 'створка'], ['mullion', 'импост']]) {
        const list = reinfOptions.value[k] || [];
        if (!list.length) continue;
        const man = list.find((o) => o.id === c.value?.reinf?.[k]);
        const auto = reinfAutoText(k, list);
        out.push({ k, t, v: man ? reinfText(man) : auto || 'нет', auto: !man && !!auto });
      }
      return out;
    });
    /** Коротко на кнопке «Армирование»: толщины металла рамы / створки / импоста, как сейчас в расчёте (+ своя цена стекла). */
    const reinfShort = computed(() => {
      const th = ['frame', 'sash', 'mullion'].map((k) => {
        const list = reinfOptions.value[k] || [];
        const o = list.find((x) => x.id === c.value?.reinf?.[k]) || list.find((x) => (reinfAuto.value[k] || []).includes(x.id));
        return o?.thickness ? (+o.thickness).toFixed(1).replace('.', ',') : '';
      });
      const s = th.some(Boolean) ? th.map((x) => x || '—').join('/') : '';
      return [s, c.value?.glass_price_m2 > 0 ? 'стекло' : ''].filter(Boolean).join(' · ');
    });
    /** Откосы: стороны проёма (снизу — подоконник). По умолчанию — все три. */
    const SLOPE_SIDES = [{ k: 'left', t: 'слева' }, { k: 'top', t: 'сверху' }, { k: 'right', t: 'справа' }];
    const slopeSides = computed(() => (Array.isArray(c.value?.extras?.slope_sides) ? c.value.extras.slope_sides : ['left', 'right', 'top']));
    function toggleSlopeSide(k, on) {
      const set = new Set(slopeSides.value);
      on ? set.add(k) : set.delete(k);
      c.value.extras.slope_sides = SLOPE_SIDES.map((x) => x.k).filter((x) => set.has(x));
    }
    // Вид изделия: изнутри / снаружи, с анимацией поворота
    const view = ref('in');
    const turning = ref(false);
    const showLocks = ref(true);
    /** Файл объёмного вида грузится при первом повороте / 3D — до анимации, чтобы не мелькал пустой кадр. */
    let turnReady = false, turnTicket = 0;
    const turnWait=ref(false),turnFailed=ref(false);
    function cancelTurnLoad(){++turnTicket;turnWait.value=false;turnFailed.value=false;}
    onBeforeUnmount(cancelTurnLoad);
    function withTurn(go, fail) {
      if (turnReady) return go();
      const ticket=++turnTicket;
      turnWait.value=true;turnFailed.value=false;
      loadTurn().then(() => {
        turnReady=true;
        if(ticket!==turnTicket)return;
        turnWait.value=false;
        go();
      }, () => {
        if(ticket!==turnTicket)return;
        turnWait.value=false;fail();
      });
    }
    /** Анимированный поворот в объёме: видно глубину профиля, затем — плоский вид другой стороны. */
    function turn(to) {
      if (to === view.value || turning.value) return;
      if (!turnReady) return withTurn(() => turn(to), () => { free3d.value = false; view.value = to; }); // не загрузился — без анимации
      free3d.value = false;
      const from = view.value === 'out' ? 180 : 0;
      const target = from + 180;
      const t0 = performance.now(), dur = 1100;
      turning.value = true;
      const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
      (function step(now) {
        const k = Math.min(1, (now - t0) / dur);
        ay.value = from + (target - from) * ease(k);
        ax.value = -14 * Math.sin(Math.PI * k);
        if (k < 1) requestAnimationFrame(step);
        else { view.value = to; turning.value = false; ax.value = -8; }
      })(t0);
    }
    const lockCount = computed(() => (result.value?.geometry.cells || []).reduce((a, cell) => a + (cell.no_hw ? 0 : cell.sash?.locks?.length || 0), 0));

    // Цвета комплектующих
    const ACC_LABELS = { handle: 'Ручки', hinge_cover: 'Накладки петель', seal: 'Уплотнитель', sill: 'Подоконник', drip: 'Отлив', slope: 'Откосы', mosquito: 'Москитные сетки' };
    /** Цвета комплектующих элемента; цвета «только для алюминия» (material = alu) — лишь у алюминиевой системы. */
    const accList = (el) => (catalog.value.acc_colors || []).filter((a) => a.element === el && (a.material !== 'alu' || isAluSystem.value));
    function setAcc(el, value) {
      c.value.acc = { ...(c.value.acc || {}) };
      if (value) c.value.acc[el] = +value;
      else delete c.value.acc[el];
      // Выбор вручную — больше не подбираем этот элемент автоматически
      c.value.acc_manual = { ...(c.value.acc_manual || {}), [el]: true };
    }

    // ---------- Подпись под чертежом: профиль и заполнения ----------
    const fillLegend = computed(() => {
      const map = new Map();
      for (const cell of result.value?.geometry.cells || []) {
        const name = cell.sash ? (isDoor(cell.type) ? 'Д' : 'С') + cell.sash.n : 'глух.';
        for (const p of cell.parts || []) {
          const key = p.glass.id;
          if (!map.has(key)) map.set(key, { key, label: p.glass.kind === 'panel' ? p.glass.name : p.glass.formula, color: p.glass.kind === 'panel' ? '#e8e2d6' : '#b6d6ef', cells: [] });
          const e = map.get(key);
          if (!e.cells.includes(name)) e.cells.push(name);
        }
      }
      return [...map.values()];
    });
    // Смена профильной системы — показываем, как изменились ширины рамы/створки/импоста
    const profileChange = ref(''), seriesNote = ref('');
    const legendFlash = ref(false);
    let lastProf = null;
    watch(() => result.value?.geometry && [result.value.system.name, result.value.geometry.frame_h, result.value.geometry.sash_h, result.value.geometry.mullion_h], (now) => {
      if (!now) return;
      if (lastProf && lastProf[0] !== now[0] && !swapping) {
        const d = (i, label) => (lastProf[i] !== now[i] ? `${label} ${lastProf[i]} → ${now[i]}` : '');
        profileChange.value = [d(1, 'рама'), d(2, 'створка'), d(3, 'импост')].filter(Boolean).join(', ') || 'ширины те же';
        legendFlash.value = false;
        requestAnimationFrame(() => { legendFlash.value = true; });
        setTimeout(() => { legendFlash.value = false; }, 1700);
        setTimeout(() => { profileChange.value = ''; }, 6000);
      }
      lastProf = now;
    });

    // ---------- Комплектующие под цвет профиля ----------
    const AUTO_ACC = ['handle', 'hinge_cover', 'sill', 'drip', 'slope', 'mosquito'];
    const rgb = (hex) => { const h = String(hex || '#ffffff').replace('#', ''); return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16) || 0); };
    const dist = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
    /** Ручки, накладки, подоконник — под внутренний цвет, отлив — под наружный. Белый профиль — базовые цвета. */
    function autoAcc({ load = false, netOnly = false } = {}) {
      if (!c.value || !catalog.value) return;
      const col = (id) => catalog.value.colors.find((x) => +x.id === +id)?.hex || '#ffffff';
      const acc = { ...(c.value.acc || {}) };
      for (const el of netOnly ? ['mosquito'] : AUTO_ACC) {
        if (c.value.acc_manual?.[el]) continue;
        const target = el === 'drip' || el === 'mosquito' ? col(c.value.color_out_id) : col(c.value.color_in_id);
        const list = accList(el);
        if (!list.length) continue;
        const white = rgb(target).every((v) => v > 230);
        if(el==='mosquito'){
          if(load && acc[el])continue;
          const exterior=catalog.value.colors.find(x=>+x.id===+c.value.color_out_id);
          const anth=/антрацит|7016|#383e42/i.test((exterior?.name||'')+' '+target);
          const net=white?null:list.find(a=>(anth?/антрацит|7016/i:/корич/i).test(a.name));
          if(net)acc[el]=+net.id;else delete acc[el];
          continue;
        }
        const best = white ? list.find((a) => +a.is_default) || list[0] : list.reduce((p, q) => (dist(q.hex, target) < dist(p.hex, target) ? q : p));
        if (+best.is_default) delete acc[el]; else acc[el] = best.id;
      }
      // Открыли сохранённое изделие — второй гарнитур сам не добавляем (цена не меняется без выбора)
      if (!load && !netOnly) pickHandleOut(acc);
      c.value.acc = acc;
    }
    /**
     * Ручки снаружи (в acc) — у двери при разном цвете сторон: под наружный цвет (белый снаружи — базовые);
     * тот же цвет, что изнутри, или нет двери — не нужны. Выбранные вручную не трогаем.
     */
    function pickHandleOut(acc) {
      if (!c.value || c.value.acc_manual?.handle_out) return;
      const col = (id) => catalog.value.colors.find((x) => +x.id === +id)?.hex || '#ffffff';
      const list = accList('handle'), outHex = col(c.value.color_out_id), inHex = col(c.value.color_in_id);
      if (hasDoorLeaf.value && list.length && outHex.toLowerCase() !== inHex.toLowerCase()) {
        const best = rgb(outHex).every((v) => v > 230) ? list.find((a) => +a.is_default) || list[0]
          : list.reduce((p, q) => (dist(q.hex, outHex) < dist(p.hex, outHex) ? q : p));
        const inId = acc.handle || (list.find((a) => +a.is_default) || list[0]).id;
        if (best.id !== inId) acc.handle_out = best.id; else delete acc.handle_out;
      } else delete acc.handle_out;
    }
    /** Появилась / пропала дверь в том же изделии (не открыли другое) — ручки снаружи заново. */
    function syncHandleOut() {
      if (!c.value) return;
      const acc = { ...(c.value.acc || {}) };
      pickHandleOut(acc);
      if ((acc.handle_out || 0) !== (c.value.acc?.handle_out || 0)) c.value.acc = acc;
    }
    /** В изделии есть дверная створка (по самой конструкции — без ожидания пересчёта). */
    const hasDoorLeaf = computed(() => {
      let found = false;
      (function walk(n) {
        if (!n || found) return;
        if (isDoor(n.sash || '')) { found = true; return; }
        (n.children || []).forEach(walk);
        if (n.inner) walk(n.inner);
      })(c.value?.root);
      return found;
    });
    /** «Ручки снаружи»: дверь с разным цветом сторон (или уже выбраны). */
    const showHandleOut = computed(() => !!c.value && (!!c.value.acc?.handle_out || (hasDoorLeaf.value && c.value.color_out_id !== c.value.color_in_id)));
    watch(() => [c.value, hasDoorLeaf.value], (now, before) => {
      // Открыли сохранённое / другое изделие (другой объект) — его комплектующие не трогаем
      if (swapping || !before || now[0] !== before[0] || now[1] === before[1]) return;
      syncHandleOut();
    });
    function resetAcc() {
      c.value.acc_manual = {};
      autoAcc();
    }
    watch(() => [c.value?.color_in_id, c.value?.color_out_id, c.value], (now, before) => {
      if (swapping) return; // открыли другое изделие списка — у него свои комплектующие
      // Другой объект изделия — открыли сохранённое / новое, а не сменили цвет у этого
      if (before && (now[0] !== before[0] || now[1] !== before[1])) autoAcc({ load: now[2] !== before[2] });
    });
    const accSummary = computed(() => {
      const names = Object.keys(ACC_LABELS).map((el) => accList(el).find((a) => a.id === c.value?.acc?.[el]))
        .filter(Boolean).map((a) => a.name.toLowerCase());
      const ho = accList('handle').find((a) => a.id === c.value?.acc?.handle_out);
      if (ho) names.push('ручки снаружи — ' + ho.name.toLowerCase());
      return names.length ? names.join(', ') : 'базовые';
    });

    /** Варианты армирования текущей системы (толщины) — из каталога. */
    const reinfOptions = computed(() => (c.value && catalog.value.reinf?.[c.value.system_id]) || {});
    /** Армирование двери: у изделия есть блок дверной системы, отличной от системы изделия (балконный блок, дверь + окно). */
    const doorReinf = computed(() => {
      if (!c.value?.root) return null;
      let id = null;
      (function walk(n) {
        if (!n || id) return;
        if (n.system_id && +n.system_id !== +c.value.system_id && catalog.value.systems?.find((s) => s.id === +n.system_id)?.kind === 'door') id = +n.system_id;
        (n.children || []).forEach(walk);
      })(c.value.root);
      return id ? catalog.value.reinf?.[id] || null : null;
    });
    function windChange(kind,value){
      if(!c.value||orderLocked.value||stale.value||busy.value||error.value)return;
      if(kind==='joint'){
        c.value.extras??={};
        if(value==='4001')c.value.extras.gf50_joint='4001';
        else if(value==='complete')c.value.extras.joint_completion=result.value.joint_selection[0].system;
        else delete c.value.extras.joint_completion;
      }else if(kind==='height'){
        delete c.value.wind_site;
        if(value==null)delete c.value.wind_height_m;
        else if(value>0&&value<=200)c.value.wind_height_m=value;
      }else if(reinfOptions.value.mullion?.some(a=>+a.id===value))setReinf('mullion',value);
    }
    function setReinf(key, value) {
      c.value.reinf = { ...(c.value.reinf || {}) };
      if (value) c.value.reinf[key] = +value;
      else delete c.value.reinf[key];
    }
    // Смена системы — сбрасываем армирование другой системы.
    // Сменили систему у этого же изделия — своё армирование и резка «1/2 хлыста» к ней не относятся.
    // Загрузка, отмена (Ctrl+Z) и «вернуть сохранённый» подменяют изделие целиком — их выбор не трогаем.
    watch(() => [c.value, c.value?.system_id], ([cv, n], [cvOld, o] = []) => {
      if (!cv || cv !== cvOld || !o || n === o) return;
      if (cv.reinf) cv.reinf = {};
      if (cv.cut_pairs) delete cv.cut_pairs;
    });

    /** Режим размеров: изделие или проём (изделие = проём − зазоры − доборы, считает сервер). */
    function setMode(mode) {
      if (mode === 'opening') {
        const m = catalog.value.mount || {};
        const door = isDoorSystem.value;
        c.value.opening = c.value.opening?.w ? c.value.opening : {
          w: c.value.width + 2 * (m.mount_gap_side || 0),
          h: c.value.height + (m.mount_gap_top || 0) + ((door ? m.mount_gap_door_bottom : m.mount_gap_bottom) || 0),
        };
      }
      c.value.size_mode = mode;
    }

    /**
     * Двойной щелчок по размеру на чертеже: общий габарит — размер изделия (в режиме проёма — проём),
     * размер части — ищем деление, у которого часть ровно на этом отрезке, и меняем его.
     */
    function onEditDim(e) {
      if(orderLocked.value)return;
      if(e.invalidBlock){error.value='Минимальная высота блока 300 мм. Для увеличения за пределы изделия измените общий габарит.';return;}
      error.value = '';
      if (e.total) {
        const key = e.axis === 'x' ? 'width' : 'height';
        if (c.value.size_mode === 'opening') {
          const k = e.axis === 'x' ? 'w' : 'h';
          c.value.opening = { ...c.value.opening, [k]: c.value.opening[k] + (e.value - c.value[key]) };
        } else {
          setSize(key, e.value);
        }
        return;
      }
      const group = groupDimMove(result.value?.geometry.mullions || [], multiM.value, e);
      if(group){
        if(group.error){error.value=group.error;return;}
        moveMany(selMullions.value.filter(x=>!x.inner && x.m.dir===group.dir).map(x=>[x,group.delta]));
        return;
      }
      const rects = layout(c.value.root, c.value.width, c.value.height);
      const dir = e.axis === 'x' ? 'v' : 'h';
      const hits = Object.entries(rects).filter(([path, r]) => {
        if (path === '') return false;
        const pp = parentPath(path);
        if (getNode(c.value.root, pp).split !== dir) return false;
        const [from, len] = e.axis === 'x' ? [r.x, r.w] : [r.y, r.h];
        return Math.round(from) === Math.round(e.a) && Math.round(from + len) === Math.round(e.b);
      }).sort((x, y) => x[0].length - y[0].length);
      if (!hits.length) {
        error.value = 'Этот размер складывается из частей разных рядов — щёлкните размер отдельной части на чертеже или выберите импост и задайте его положение числом справа';
        return;
      }
      const path = hits[0][0];
      const parent = getNode(c.value.root, parentPath(path));
      const i = +path.split('.').pop();
      const sizes = [...parent.sizes];
      const total = sizes.reduce((a, b) => a + b, 0);
      const absorb = i === sizes.length - 1 ? i - 1 : sizes.length - 1; // остаток забирает соседняя часть
      sizes[i] = e.value;
      sizes[absorb] = total - sizes.reduce((a, b, k) => (k === absorb ? a : a + b), 0);
      if (sizes.some((v) => v < 150)) {
        error.value = 'Часть конструкции не может быть меньше 150 мм';
        return;
      }
      parent.sizes = sizes;
    }

    // ----- Профиль и ламинация -----
    /** Белый (без плёнки) — цвет без цены за метр; плёнки — остальные. */
    const whiteId = computed(() => (catalog.value?.colors || []).find((x) => !(+x.price_per_m > 0))?.id ?? null);
    const films = computed(() => (catalog.value?.colors || []).filter((x) => +x.price_per_m > 0 && (!sysAccess.value?.color_off.includes(x.id) || [c.value?.color_out_id, c.value?.color_in_id].includes(x.id))));
    /** Цвет профиля в массе: без запрещённых системой (Профильные базы); выбранный остаётся в списке. */
    const massColors = computed(() => (catalog.value?.mass_colors || []).filter((m) => !sysAccess.value?.color_off?.includes(m.id) || m.id === c.value?.mass_color_id));
    const lamMode = computed(() => {
      const w = whiteId.value, o = c.value?.color_out_id, i = c.value?.color_in_id;
      const lo = o && o !== w, li = i && i !== w;
      return !lo && !li ? 'none' : lo && !li ? 'out' : !lo && li ? 'in' : o === i ? 'both' : 'diff';
    });
    /** Чип «Цвет»: цвет профиля и плёнка — коротко. */
    const colorSummary = computed(() => {
      if (!c.value) return '';
      if (isAluSystem.value) {
        const k = coatRow('out');
        return k ? k.name + (coatFixed(k) ? '' : ' ' + (c.value.coat.out_ral || '') + (ralName(c.value.coat.out_ral) ? ' (' + ralName(c.value.coat.out_ral) + ')' : '')) + (c.value.coat.in_id ? ' · изнутри другое' : '') : 'без покрытия';
      }
      const mc = (catalog.value.mass_colors || []).find((m) => m.id === c.value.mass_color_id)?.name || 'белый';
      const film = (id) => (catalog.value.colors || []).find((x) => x.id === id)?.name || '';
      const lm = lamMode.value;
      const f = lm === 'none' ? '' : lm === 'in' ? film(c.value.color_in_id) + ' внутри' : lm === 'diff' ? film(c.value.color_out_id) + ' / ' + film(c.value.color_in_id) : film(c.value.color_out_id) + (lm === 'both' ? '' : ' снаружи');
      return f ? mc + ' · ' + f : mc;
    });
    /** Коротко на вкладке «Цвет»: снаружи / изнутри (одинаковые — одним словом): «белый», «Золотой дуб / белый». */
    /**
     * Чертёж и образцы цвета — сразу после выбора, не дожидаясь ответа (как в Engine: плёнка; без плёнки — цвет
     * профиля в массе, иначе белый). Цена и спецификация приходят с пересчётом. 3D и «Живой» — по ответу.
     */
    const geom = computed(() => result.value?.geometry); // та же геометрия — чертёж не перерисовывается
    const geo = computed(() => {
      const g = geom.value;
      if (!g || !c.value || c.value.item) return g || null;
      if (isAluSystem.value) return g; // алюминий: цвет покрытия считает сервер
      const cols = catalog.value?.colors || [];
      const mass = (catalog.value?.mass_colors || []).find((m) => +m.id === +c.value.mass_color_id) || null;
      const side = (id) => {
        const col = cols.find((x) => +x.id === +id);
        if (!col) return null; // цвета нет в справочнике — как посчитал сервер
        return { hex: +col.price_per_m > 0 || !mass ? col.hex : mass.hex, tex: col.texture || 'plain' };
      };
      const o = side(c.value.color_out_id), i = side(c.value.color_in_id);
      if (!o || !i) return g;
      const white = c.value.panel_color === 'white';
      const pOut = white || c.value.panel_color==='in' ? '#f1f3f5' : o.hex, pIn = white || c.value.panel_color==='out' ? '#f1f3f5' : i.hex;
      if (o.hex === g.color_out && i.hex === g.color_in && o.tex === g.texture_out && i.tex === g.texture_in && pOut === g.panel_out && pIn === g.panel_in) return g;
      return { ...g, color_out: o.hex, color_in: i.hex, texture_out: o.tex, texture_in: i.tex, panel_out: pOut, panel_in: pIn };
    });
    const coatings = computed(() => catalog.value?.coatings || []);
    /** Алюминий с комплектами фурнитуры: вместо наборов — комплект на створку и цвет фурнитуры на изделие. */
    const aluKits = isAluSystem;
    const kitOpening = (n) => { const s = String(n?.sash || ''); return isDoor(s) ? 'door' : s.startsWith('slide') ? 'slide' : s.startsWith('tilt_turn') ? 'tilt_turn' : s.startsWith('turn') ? 'turn' : 'tilt'; };
    const kitsFor = (n) => (catalog.value?.hw_kits || []).filter(k=>k.opening===kitOpening(n) && !/футурус|futurus/i.test([k.brand,k.name,k.sku].join(' ')));
    /** Дверные позиции алюминия, у которых в справочнике есть строки: категория, подпись, количество по умолчанию. */
    /** Выбранная створка — пассивная створка штульпа (без ручки по умолчанию, со шпингалетами). */
    const selPassive = computed(() => {
      const pn = parent.value;
      if (!pn?.shtulp || (pn.children || []).length !== 2) return false;
      const i = +String(selected.value).split('.').pop();
      return i !== ((pn.shtulp_active ?? 1) === 0 ? 0 : 1);
    });
    // ПВХ: только явно отмеченные в справочнике детали; алюминий сохраняет прежний каталог.
    const doorPartCats = computed(() => [['hinge', 'Петли / петлевая группа', 3], ['handle', 'Ручка', 1], ['lock', 'Замок', 1], ['cyl', 'Цилиндр', 1], ['strike', 'Ответная планка', 1], ['closer', 'Доводчик', 1], ['bolt', 'Шпингалеты', 1]]
      .filter(([k]) => selPassive.value ? ['hinge','bolt',...(aluKits.value?['handle']:[])].includes(k) : k!=='bolt')
      .map(([k,t,q])=>({k,t,q,list:(catalog.value?.hw_kits||[]).filter(x=>x.opening==='door_'+k&&(k==='bolt'||doorMaterialOk(x,aluKits.value?'alu':'pvc')))})));
    const doorContext = () => ({height: !busy.value&&!stale.value?(selCell.value?.hw_kit?.h||(selCell.value?.sash?.fz?selCell.value.sash.h-2*selCell.value.sash.fz:0)):0,weight:!busy.value&&!stale.value?selCell.value?.hw_kit?.kg:0,leafHeight:!busy.value&&!stale.value?selCell.value?.sash?.h:0});
    const doorRow = (k,id) => doorPartCats.value.find(d=>d.k===k)?.list.find(x=>+x.id===+id);
    function pullMode(){
      const n=selNode.value;
      if(!n||selPassive.value||!isDoor(n.sash))return false;
      return n.door_parts?.handle?.id ? doorPartKind('handle',doorRow('handle',n.door_parts.handle.id))==='pull' : ['arc','bar'].includes(n.door_pair);
    }
    const doorPick=computed(()=>{
      const pick=selCell.value?.door_pick;
      if(!pick||busy.value||stale.value||!pullMode())return null;
      const rows=Object.entries({handle:'Ручка',lock:'Замок',strike:'Планка',cyl:'Цилиндр'}).map(([k,label])=>{
        const part=pick.parts[k], issue=pick.missing[k]||(!part?'обновите расчёт':'');
        const row=part && doorRow(k,part.id);
        const b=part && result.value?.bom?.find(x=>x.key==='hwk_'+part.id+(c.value?.hw_color==='black'?'_b':''));
        const sku=row?.sku?displayMaterialSku({t:'hw_kits',id:row.id,sku:row.sku},materialAliases.value):'';
        const sum=!issue&&b&&can('cost')&&!dealer ? +b.price*part.qty : null;
        return {k,label,sku,id:part?.id,qty:part?.qty,issue,sum,name:row?.name};
      });
      return {rows,incomplete:rows.some(x=>x.issue),sum:rows.every(x=>x.sum!=null)?rows.reduce((s,x)=>s+x.sum,0):null};
    });
    const doorDefaults = (d,row) => d.k==='handle'&&doorPartKind('handle',row)==='pull'&&/\b1\s*шт|поштучно/i.test(row.name)?2:d.k==='hinge'&&(row?.shape==='hinge_g'||/петлев[а-яё]* групп/i.test(row?.name||''))?1:d.q;
    const doorPairLabel=computed(()=>{
      const n=selNode.value, s=selCell.value?.sash, f=s?.doorFit;
      const manual=n?.door_parts?.handle || n?.door_parts?.lock;
      const label=manual?'По артикулам':aluKits.value&&n?.hw_kit_id===-1?'По позициям':'По комплекту';
      if(!f || n?.door_pair || busy.value || stale.value)return label;
      const handle=!f.grip?'Без ручки':s.handle?.pull?(s.handle.arc?'Дуга':'Прямая'):'Нажимной';
      const lock=({multi:'многозапорный',roller:'с бочонком',latch:'с защёлкой',none:'без замка'})[f.lockKind];
      return [label,handle,lock].filter(Boolean).join(' · ');
    });
    function setDoorPair(value){
      const n=selNode.value;
      if(orderLocked.value || !isDoor(n?.sash) || selPassive.value || n.no_hw || targets.value.length!==1 ||
          !['','arc','bar','multi','latch'].includes(value))return;
      hwChoiceNote.value='';
      if(value || pullMode()){
        if(value)n.door_pair=value;
        else delete n.door_pair;
        const parts={...n.door_parts};
        for(const key of ['handle','lock','strike'])delete parts[key];
        n.door_parts=Object.keys(parts).length?parts:undefined;
      }else delete n.door_pair;
      if(!['arc','bar'].includes(value))delete n.door_length;
    }
    function setDoorLength(input){
      const n=selNode.value;
      if(orderLocked.value||!['arc','bar'].includes(n?.door_pair))return;
      const max=Math.max(200,Math.min(2400,Math.floor(selCell.value?.sash?.h||2640)-240));
      if(+input.value!==(n.door_length||500)&&n.door_parts){delete n.door_parts.lock;delete n.door_parts.strike;}
      n.door_length=Math.max(200,Math.min(max,Math.round(+input.value||500)));
      input.value=n.door_length;
    }
    function setDoorCloser(on){
      if(orderLocked.value)return;
      const n=selNode.value;
      n.door_closer=!!on;
      if(!on&&n.door_parts?.closer){const all={...n.door_parts};delete all.closer;n.door_parts=all;}
    }
    function setDoorPart(d, what, v) {
      const n=selNode.value, all={...(n.door_parts||{})};
      const wasPull=pullMode();
      const auto=id=>+(d.list.find(x=>+x.id===+id)?.kg_2)>0;
      if(what==='id'){
        if(v){const row=doorRow(d.k,v);if(!row)return;
          if(d.k==='handle'||(d.k==='lock'&&!wasPull)){delete n.door_pair;delete n.door_length;}
          if(d.k==='handle'&&(wasPull||doorPartKind('handle',row)==='pull')){delete all.lock;delete all.strike;}
          if(d.k==='lock'&&wasPull)delete all.strike;
          all[d.k]=auto(v)?{id:v}:{id:v,qty:doorDefaults(d,row)};}
        else {
          delete all[d.k];
          if(wasPull&&d.k==='handle'){delete all.lock;delete all.strike;}
          if(wasPull&&d.k==='lock')delete all.strike;
        }
      }else if(all[d.k]){
        const q=Math.round(+v);
        all[d.k]=String(v).trim()===''&&auto(all[d.k].id)?{id:all[d.k].id}:{...all[d.k],qty:Math.max(1,Math.min(20,q||doorDefaults(d,doorRow(d.k,all[d.k].id))))};
      }
      const pull=!selPassive.value&&(['arc','bar'].includes(n.door_pair)||doorPartKind('handle',doorRow('handle',all.handle?.id))==='pull');
      const notes=what==='id'&&v&&!pull?fitDoorParts(all,d.k):[];
      if(what==='id'&&d.k==='closer')n.door_closer=!!v;
      // AL: полный дверной комплект уже содержит петли, замок, цилиндр, ручку. Не суммируем повторно.
      if((!pull||['hinge','cyl'].includes(d.k))&&aluKits.value&&what==='id'&&v&&['hinge','handle','lock','cyl','strike'].includes(d.k)&&n.hw_kit_id!==-1){
        n.hw_kit_id=-1;notes.push('Расчёт по позициям вместо полного комплекта. Проверьте состав.');
      }
      n.door_parts=Object.keys(all).length?all:undefined;
      hwChoiceNote.value=notes.join(' · ');
      if(notes.length)nextTick(()=>{hint.value=hwChoiceNote.value;});
    }
    const partAuto = d => {
      const k=d.list.find(x=>+x.id===+selNode.value?.door_parts?.[d.k]?.id);
      return +k?.kg_2>0?`до ${k.kg_2} кг — 2 шт, тяжелее — 3 шт${+k.kg_to>0?` (до ${k.kg_to} кг)`:''}`:'';
    };
    // Подбор только из реальных позиций. Если вариантов несколько, решение остаётся за технологом.
    function fitDoorParts(all,changed){
      const notes=[], ctx=doorContext();
      const row=k=>doorRow(k,all[k]?.id);
      const h=doorPartKind('handle',row('handle')),l=doorPartKind('lock',row('lock'));
      const select=(k,kinds,why,required=false)=>{
        const d=doorPartCats.value.find(x=>x.k===k);if(!d)return;
        if(kinds.includes(doorPartKind(k,row(k))))return;
        const candidates=d.list.filter(x=>kinds.includes(doorPartKind(k,x))&&!doorPartIssue(x,k,ctx)&&!!x.sku&&x.data_status!=='est');
        if(candidates.length===1){
          all[k]={id:candidates[0].id,qty:doorDefaults(d,candidates[0])};
          notes.push(why+': '+candidates[0].name);
        }else if(all[k]||required){
          delete all[k];
          notes.push(why+': '+(candidates.length?'выберите подходящий вариант из списка':'нет совместимой позиции в справочнике'));
        }
      };
      if(changed==='handle'&&h==='pull')select('lock',['roller'],'Для ручки-скобы нужен роликовый замок',true);
      if(changed==='handle'&&h==='lever'&&l==='roller')select('lock',['latch','multi'],'Для нажимной ручки нужен замок с защёлкой',true);
      if(changed==='lock'&&l==='roller')select('handle',['pull'],'Под роликовый замок нужна ручка-скоба',true);
      if(changed==='lock'&&['latch','multi'].includes(l)&&h==='pull')select('handle',['lever'],'Под замок нужна нажимная ручка',true);
      const lock=doorPartKind('lock',row('lock'));
      if(changed==='lock'||changed==='handle'){
        // Ответка должна соответствовать конкретному замку и профилю. Одного совпадения типа недостаточно.
        if(all.strike && (!lock||doorPartKind('strike',row('strike'))!==lock)){
          delete all.strike;notes.push('Выберите ответную планку по артикулу замка и профилю');
        }else if(lock&&!all.strike)notes.push('Проверьте ответную планку по каталогу замка и профиля');
      }
      return notes;
    }
    // ----- Новый товар в одно действие (деталь фурнитуры ПВХ или позиция алюминиевой двери) -----
    const NG_MATS = [{ v: 'any', t: 'любых' }, { v: 'pvc', t: 'ПВХ' }, { v: 'alu', t: 'алюминия' }];
    const newGood = ref(null);
    const newGoodBrands = computed(() => [...new Set([...(catalog.value?.hw_kits || []).map((k) => k.brand), ...(catalog.value?.brands || []).map((b) => b.name)]
      .filter(Boolean).map(String))].sort());
    function openNewGood(o) {
      const mat = isAluSystem.value ? 'alu' : 'pvc';
      if (o.mode === 'hw') {
        newGood.value = { ...o, mat, brand: '', name: String(o.it.name || '').replace(/\s*\(цвет:.*$/, ''), sku: '', price: null,
          title: SLOT_NAMES[o.it.slot] || 'деталь фурнитуры',
          hint: 'Встанет вместо «' + o.it.sku + '» в этой створке и появится в списке замены у всех створок с таким же узлом. Цапфы, размеры и количество — как у заменяемой детали.' };
      } else {
        newGood.value = { ...o, mat, brand: '', name: o.d.t.replace(/и$/, 'я').replace(/^Петля$/, 'Петля дверная'), sku: '', price: null, kg: null,
          title: o.d.t.toLowerCase() + ' двери',
          hint: 'Появится в списке «' + o.d.t + '» для выбранного материала. Укажите точный артикул и проверьте совместимость.' };
      }
    }
    async function saveNewGood() {
      const g = newGood.value;
      if (!g || g.busy) return;
      g.busy = true; g.err = '';
      const matNote = g.mat === 'pvc' ? 'для ПВХ' : g.mat === 'alu' ? 'для алюминия' : '';
      try {
        if (g.mode === 'hw') {
          // Каталог фирмы «<фирма> — свои товары»: создаётся при первом товаре
          const cname = g.brand + ' — свои товары';
          const cats = (await api.adminList('hw_catalogs')).data;
          let cat = cats.find((x) => x.name === cname);
          if (!cat) cat = (await api.adminCreate('hw_catalogs', { name: cname, brand: g.brand, kind: 'window', currency: 'KZT', note: 'Товары, заведённые из конструктора («＋» у детали)', sort: 200, active: 1 })).data;
          const row = (await api.adminCreate('hw_articles', { catalog_id: cat.id, grp: SLOT_NAMES[g.it.slot] || 'Прочее', slot: g.it.slot, sku: g.sku || (g.brand + '-' + Date.now() % 100000),
            name: g.name, unit: g.it.unit || 'шт', price: +g.price || 0, screws: 0, locks: 0, mount_on: g.it.mount === 'frame' ? 'frame' : 'sash', note: matNote || null, sort: 100, active: 1 })).data;
          kitSwap(g.it, -row.id);
        } else {
          const slide = g.d.k === '__slide';
          const row = (await api.adminCreate('hw_kits', { name: g.name, brand: g.brand, sku: g.sku || null, opening: slide ? 'slide_handle' : 'door_' + g.d.k, kg_to: +g.kg || null, price: +g.price || 0, price_black: 0,
            note: matNote || 'универсальная для ПВХ и алюминия', data_status: 'est', data_source: 'заведено из конструктора; требуется сверка', sort: 100, active: 1 })).data;
          catalog.value = await capi.catalog(true);
          if (slide) setSlideHandle('id', row.id);
          else setDoorPart(doorPartCats.value.find((x) => x.k === g.d.k) || g.d, 'id', row.id);
        }
        newGood.value = null;
      } catch (e) {
        g.err = e.message || 'Не сохранилось';
      } finally { g.busy = false; }
    }
    /** Длинные ручки раздвижной створки (справочник «Комплекты фурнитуры», вид «раздвижка: длинная ручка»). */
    const slideHandles = computed(() => (catalog.value?.hw_kits || []).filter((x) => x.opening === 'slide_handle'));
    function setSlideHandle(what, v) {
      const n = selNode.value;
      if (what === 'id') n.slide_handle = v ? { id: v, qty: n.slide_handle?.qty || 1 } : undefined;
      else if (n.slide_handle) n.slide_handle = { ...n.slide_handle, qty: v };
    }
    function setAluHw(v) {
      if (v === 'none') { c.value.extras.no_hw = true; return; }
      delete c.value.extras.no_hw;
      c.value.hw_color = v === 'black' ? 'black' : undefined;
    }
    const coatRow = (side) => coatings.value.find((k) => +k.id === +(c.value?.coat?.[side + '_id'] || 0)) || null;
    /** Цвет покрытия задаётся номером RAL (у анодирования и декора цвет свой). */
    const coatFixed = (k) => /^#[0-9a-f]{6}$/i.test(k?.hex || '');
    const coatByRal = (side) => { const k = coatRow(side); return !!k && !coatFixed(k); };
    const coatLabel = (side) => { const k = coatRow(side); return k ? (coatFixed(k) ? k.name : 'RAL ' + (ralCode(c.value.coat[side + '_ral']) || c.value.coat[side + '_ral'] || '—')) : ''; };
    function setCoat(side, what, v) {
      const co = { ...(c.value.coat || {}) };
      if (what === 'id') {
        if (!v) {
          if (side === 'out') { c.value.coat = undefined; return; } // без покрытия
          delete co.in_id; delete co.in_ral; delete co.in_hex;
        } else co[side + '_id'] = v;
      } else {
        const t = String(v || '').trim().slice(0, 16);
        co[side + '_ral'] = ralCode(t) || t;
        const hex = ralHex(t);
        if (hex) co[side + '_hex'] = hex; else delete co[side + '_hex'];
      }
      c.value.coat = co;
    }
    const colorShort = computed(() => {
      if (!c.value) return '';
      if (isAluSystem.value) {
        const o = coatLabel('out'), i = c.value.coat?.in_id ? coatLabel('in') : o;
        return !o ? 'без покрытия' : o === i ? o : o + ' / ' + i;
      }
      const mc = (catalog.value.mass_colors || []).find((m) => m.id === c.value.mass_color_id)?.name || 'белый';
      const film = (id) => (catalog.value.colors || []).find((x) => x.id === id)?.name || '';
      const lm = lamMode.value;
      const out = ['out', 'both', 'diff'].includes(lm) ? film(c.value.color_out_id) || mc : mc;
      const inn = ['in', 'both', 'diff'].includes(lm) ? film(c.value.color_in_id) || mc : mc;
      return out === inn ? out : out + ' / ' + inn;
    });
    function setLamMode(m) {
      const w = whiteId.value, first = films.value[0]?.id ?? w;
      const o = c.value.color_out_id !== w ? c.value.color_out_id : null, i = c.value.color_in_id !== w ? c.value.color_in_id : null;
      if (m === 'none') { c.value.color_out_id = w; c.value.color_in_id = w; }
      else if (m === 'out') { c.value.color_out_id = o || i || first; c.value.color_in_id = w; }
      else if (m === 'in') { c.value.color_in_id = i || o || first; c.value.color_out_id = w; }
      else if (m === 'both') { const x = o || i || first; c.value.color_out_id = x; c.value.color_in_id = x; }
      else { c.value.color_out_id = o || first; c.value.color_in_id = (i && i !== c.value.color_out_id) ? i : (films.value.find((x) => x.id !== c.value.color_out_id)?.id ?? first); }
    }
    function setFilm(side, id) {
      if (lamMode.value === 'both') { c.value.color_out_id = id; c.value.color_in_id = id; return; }
      c.value[side === 'out' ? 'color_out_id' : 'color_in_id'] = id;
    }
    const curSys = computed(() => (catalog.value?.systems || []).find((s) => +s.id === +c.value?.system_id) || null);
    const sealPulled = computed(() => (c.value?.extras && 'seal_pulled' in c.value.extras ? !!c.value.extras.seal_pulled : !!+curSys.value?.seal_pulled));
    function setSealPulled(v) { c.value.extras = { ...(c.value.extras || {}), seal_pulled: v }; }
    // Всё изделие без фурнитуры (оконные створки; двери и раздвижные — как были)
    const noHwAll = computed(() => !!c.value?.extras?.no_hw);
    function setHwAll(v) {
      const e = { ...(c.value.extras || {}) };
      if (v) { delete e.no_hw; c.value.hardware_id = v; } else e.no_hw = true;
      c.value.extras = e;
    }
    // Окно «Уплотнитель»: резина притвора и остекления (extras.seal_contour_id / seal_glass_id; пусто — по системе / по толщине СП)
    // ---------- Раскладка стеклопакета / фальш-переплёт (v179) ----------
    const BAR_PATTERNS = [
      { k: 'axes', t: 'По осям', d: 'M9 2V38M28 2V38M2 13H38' },
      { k: 'cross', t: 'Крест', d: 'M20 2V38M2 20H38' },
      { k: 'grid', t: 'Сетка', d: 'M14 2V38M26 2V38M2 14H38M2 26H38' },
      { k: 'v', t: 'Вертикальные', d: 'M14 2V38M26 2V38' },
      { k: 'h', t: 'Горизонтальные', d: 'M2 14H38M2 26H38' },
      { k: 'frame', t: 'Рамка', d: 'M10 2V38M30 2V38M2 10H38M2 30H38' },
      { k: 'frame_cross', t: 'Рамка с крестом', d: 'M10 2V38M30 2V38M2 10H38M2 30H38M20 2V38M2 20H38' },
    ];
    const barsDlg = ref(null);
    const barRows=computed(()=>catalog.value?.glass_bars||[]);
    const barTypes=computed(()=>[...new Set(barRows.value.map(b=>b.kind))]);
    const barCurrent=computed(()=>barRows.value.find(b=>+b.id===+barsDlg.value?.id)||barRows.value[0]||{});
    const barWidths=computed(()=>[...new Set(barRows.value.filter(b=>b.kind===barCurrent.value.kind).map(b=>+b.width_mm))].sort((a,b)=>a-b));
    const barVariants=computed(()=>barRows.value.filter(b=>b.kind===barCurrent.value.kind && +b.width_mm===+barCurrent.value.width_mm));
    function changeBar(field,val){
      const old=barCurrent.value;
      const options=barRows.value.filter(b=>field==='kind'?b.kind===val:b.kind===old.kind && +b.width_mm===+val);
      const pick=options.find(b=>b.hex===old.hex && (field!=='kind'|| +b.width_mm===+old.width_mm))||options.find(b=>b.hex===old.hex)||options[0];
      if(pick)barsDlg.value.id=+pick.id;
    }
    const barCoords=str=>String(str||'').trim().split(/[;,\s]+/).filter(Boolean).map(Number).sort((a,b)=>a-b);
    const barError=computed(()=>{
      const d=barsDlg.value;
      if(!d)return '';
      if(barCurrent.value.kind!=='glued' && [d.joiner,d.corner,d.clip].some(v=>!Number.isInteger(+v)||+v<0||+v>999))return 'Комплектующие · укажите целое количество от 0 до 999';
      if(d.pat!=='axes')return '';
      if(!barCoords(d.x).length&&!barCoords(d.y).length)return 'Задайте хотя бы одну ось';
      for(const [str,max] of [[d.x,c.value.width],[d.y,c.value.height]]){
        const arr=barCoords(str);
        if(arr.length>20||arr.some((v,i)=>!Number.isInteger(v)||v<=0||v>=max||(i&&v-arr[i-1]<+barCurrent.value.width_mm)))
          return 'До 20 целых размеров через пробел внутри габарита, без наложения планок';
      }
      return '';
    });
    /** Узор диалога → запись в конструкции: {id, p: grid|frame|frame_cross, v, h, off}. */
    function barSpec(d) {
      if(d.pat==='axes')return {id:+d.id,p:'axes',x:barCoords(d.x),y:barCoords(d.y)};
      const p = d.pat === 'frame' || d.pat === 'frame_cross' ? d.pat : 'grid';
      const v = d.pat === 'cross' ? 1 : d.pat === 'grid' || d.pat === 'v' ? Math.max(1, Math.min(20, +d.v || 1)) : 0;
      const h = d.pat === 'cross' ? 1 : d.pat === 'grid' || d.pat === 'h' ? Math.max(1, Math.min(20, +d.h || 1)) : 0;
      return p === 'grid' ? { id: +d.id, p, v, h } : { id: +d.id, p, off: Math.max(20, +d.off || 100) };
    }
    function patOf(b) {
      if (!b) return 'cross';
      if(b.p==='axes')return 'axes';
      if (b.p === 'frame' || b.p === 'frame_cross') return b.p;
      return b.v === 1 && b.h === 1 ? 'cross' : !b.h ? 'v' : !b.v ? 'h' : 'grid';
    }
    function openBars(whole) {
      const cur = whole ? c.value.bars : selNodes.value[0]?.bars;
      const first = (catalog.value.glass_bars || [])[0];
      barsDlg.value = { whole, joiner:cur?.joiner||0,corner:cur?.corner||0,clip:cur?.clip||0, all: false, align: c.value.bars_align !== false, id: +(barRows.value.find(b=>+b.id===+cur?.id)||first)?.id, pat: patOf(cur), x:cur?.x?.join(' ')||'', y:cur?.y?.join(' ')||'',
        v: cur?.v || 2, h: cur?.h || 2, off: cur?.off || 100 };
    }
    function setBarPat(k) { barsDlg.value.pat = k; }
    function applyBars(off) {
      const d = barsDlg.value;
      const spec = off ? null : barSpec(d);
      if(spec && barCurrent.value.kind!=='glued')for(const k of ['joiner','corner','clip'])if(+d[k])spec[k]=+d[k];
      const put = (n) => { if (spec) n.bars = { ...spec }; else delete n.bars; };
      if (d.whole) put(c.value);
      else if (d.all) (function walk(n) { if (n.children?.length) n.children.forEach(walk); else { put(n); if (n.inner?.children) n.inner.children.forEach((ch) => delete ch.bars); } })(c.value.root);
      else targetNodes().forEach(put);
      if (!d.whole && d.pat!=='axes') { if (d.align) delete c.value.bars_align; else c.value.bars_align = false; }
      barsDlg.value = null;
    }
    function barsSummary(n) {
      const b = n?.bars;
      if (!b) return 'нет';
      const bar = (catalog.value.glass_bars || []).find((x) => +x.id === +b.id);
      const pt = BAR_PATTERNS.find((x) => x.k === patOf(b));
      return (bar ? bar.name : 'раскладка') + ' · ' + (pt?.t || '').toLowerCase() + (b.p === 'grid' && patOf(b) === 'grid' ? ' ' + b.v + '×' + b.h : '');
    }
    const sealDlg = ref(false);
    const pricesOpen=ref(false),pricesDirty=ref(false),quickPrices=ref(null),editor=ref(null);
    async function closePrices(){
      document.activeElement?.blur();
      await nextTick();
      if(editor.value?.pending?.size || editor.value?.saveFailed)return;
      quickPrices.value?.close();
      pricesOpen.value=false;
      if(pricesDirty.value){pricesDirty.value=false;await refreshAll(false);}
    }
    // ----- Окно «Монтаж»: стена, четверть, слои шва, услуги (c.mount; без него — как раньше, по правилам комплектации) -----
    const mountDlg = ref(false);
    const SEAM_LAYERS = [{ k: 'out', t: 'Снаружи' }, { k: 'mid', t: 'Середина' }, { k: 'in', t: 'Внутри' }];
    const ensureMount = () => { if (!c.value.mount || typeof c.value.mount !== 'object' || Array.isArray(c.value.mount)) c.value.mount = {}; return c.value.mount; };
    function setInstall(on) {
      c.value.extras.install = !!on;
      if (on) ensureMount();
    }
    function openMount() { if (c.value.extras.install) ensureMount(); tapeFree.value = false; mountDlg.value = true; pop.value = ''; }
    function setMount(key, v) {
      const m = ensureMount();
      if (v === undefined) delete m[key]; else m[key] = v;
      if (key === 'wall' && m.fix) delete m.fix; // у стены свой крепёж по умолчанию
    }
    const mountWall = computed(() => +(c.value?.mount?.wall || result.value?.mount?.wall || 0));
    const mountSeam = (l) => { const own = c.value?.mount?.seam; return own && l in own ? +own[l] : +(result.value?.mount?.seam?.[l] ?? 0); };
    const fixGroups = computed(() => [...new Set((catalog.value?.mount_fixings || []).map((x) => x.grp))]);
    const mountFix = computed(() => {
      const f = result.value?.mount?.fix || {};
      const grp = c.value?.mount?.fix?.grp || f.grp || fixGroups.value[0] || '';
      const lengths = [...new Set((catalog.value?.mount_fixings || []).filter((x) => x.grp === grp && +x.length_mm > 0).map((x) => +x.length_mm))].sort((a, b) => a - b);
      const wall = (catalog.value?.wall_types || []).find((x) => +x.id === mountWall.value);
      return { grp, lengths, len: f.grp === grp ? f.len : null, need: f.grp === grp ? f.need : null, qty: f.grp === grp ? f.qty : 0, embed: wall ? +wall.embed_mm : '' };
    });
    function setFix(key, v) {
      const m = ensureMount();
      const fix = { ...(m.fix || {}) };
      if (v === undefined || v === '') delete fix[key]; else fix[key] = v;
      if (key === 'grp') delete fix.len; // другая линейка — длина снова подбором
      m.fix = fix;
    }
    function setSeamLayer(l, id) { const m = ensureMount(); m.seam = { ...(m.seam || {}), [l]: id }; }
    // Ширина монтажных лент (c.mount.tape_w, мм): пусто — по умолчанию (настройка tape_width_mm); пишется в названии ленты
    const TAPE_WIDTHS = [50, 70, 100, 150, 200];
    const tapeFree = ref(false);
    const tapeDef = computed(() => +(result.value?.mount?.tape_def || 100));
    const tapePick = computed(() => {
      const w = +(c.value?.mount?.tape_w || 0);
      return !w ? '' : TAPE_WIDTHS.includes(w) ? String(w) : 'own';
    });
    function setTapeW(v) {
      if (v === 'own') { tapeFree.value = true; return; }
      tapeFree.value = false;
      const m = ensureMount();
      const w = Math.round(+v);
      if (v === '' || !(w >= 10 && w <= 1000)) delete m.tape_w; else m.tape_w = w;
    }
    const svcOn = (id) => !!c.value?.mount?.svc?.[id];
    function toggleSvc(id, on) {
      const m = ensureMount();
      const svc = { ...(m.svc || {}) };
      if (on) svc[id] = svc[id] || {}; else delete svc[id];
      m.svc = svc;
      if (on && !c.value.extras.install) setInstall(true);
    }
    function setSvc(id, key, val) {
      const m = ensureMount();
      const row = { ...(m.svc?.[id] || {}) };
      if (val === '' || val === null || !(+val >= 0)) delete row[key]; else row[key] = +val;
      m.svc = { ...(m.svc || {}), [id]: row };
    }
    const svcAutoQty = (sv) => {
      const q = result.value?.mount?.svc?.[sv.id];
      if (q !== undefined) return num(+q, 2);
      const area = (c.value.width * c.value.height) / 1e6;
      return num(+sv.qty * (sv.per === 'm2' ? area : 1), 2);
    };
    const svcSum = (id) => { const b = result.value?.bom.find((x) => x.key === 'svc_' + id); return b ? money(b.cost) : ''; };
    const mountRows = computed(() => {
      const groups = ['Работа: монтаж', 'Монтаж: материалы', 'Монтаж: услуги', 'Откосы'];
      return groups.map((g) => ({ group: g.replace('Работа: монтаж', 'Работа'), rows: (result.value?.bom || []).filter((b) => b.group === g) })).filter((g) => g.rows.length);
    });
    const mountShort = computed(() => {
      const w = (catalog.value?.wall_types || []).find((x) => +x.id === mountWall.value);
      const n = Object.keys(c.value?.mount?.svc || {}).length;
      return [w ? w.name.toLowerCase() : 'да', n ? '+' + n + ' усл.' : ''].filter(Boolean).join(' · ');
    });
    const sealPick = computed(() => c.value?.extras || {});
    const sealGlassMm = computed(() => +(catalog.value?.glass || []).find((g) => +g.id === +c.value?.glass_id)?.thickness || 0);
    const sealsOf = (role) => (catalog.value?.seals || []).filter((a) => a.role === role && (a.system_id === null || +a.system_id === +c.value?.system_id))
      .sort((x, y) => (x.system_id === null) - (y.system_id === null) || String(x.sku).localeCompare(String(y.sku)));
    /** Таблица системы «штапик × уплотнитель → толщина» (если у системы включено «по таблице»), по порядку. */
    const beadFitRows = computed(() => (+curSys.value?.bead_table ? (catalog.value?.bead_fit || []).filter((r) => r.system_id === +c.value?.system_id) : []));
    /** Штапик по таблице для уплотнителя остекления и толщины СП: артикул штапика или null. */
    const beadFor = (sealId) => beadFitRows.value.find((r) => r.seal_id === sealId && sealGlassMm.value >= r.from && sealGlassMm.value <= r.to)?.bead || null;
    const inFit = (a) => beadFitRows.value.some((r) => r.seal_id === a.id);
    /** Подходит ли резина остекления под толщину стеклопакета: true / false; null — у артикула не задано «СП от–до». По таблице — есть ли штапик. */
    const sealFit = (a) => (!sealGlassMm.value ? null : a.role === 'seal_glass' && inFit(a) ? !!beadFor(a.id)
      : (a.glass_from === null && a.glass_to === null) ? null : sealGlassMm.value >= (a.glass_from ?? 0) && sealGlassMm.value <= (a.glass_to ?? 999));
    /** Что возьмёт расчёт без выбора: системный (для остекления — пара из таблицы или подходящий по толщине), как на сервере — по порядку заведения. */
    function sealDefault(role) {
      const own = sealsOf(role).filter((a) => a.system_id !== null).sort((x, y) => x.id - y.id);
      const list = own.length ? own : sealsOf(role);
      if (role === 'seal_glass') {
        const row = beadFitRows.value.find((r) => sealGlassMm.value >= r.from && sealGlassMm.value <= r.to && list.some((a) => a.id === r.seal_id));
        if (row) return list.find((a) => a.id === row.seal_id);
        return list.find((a) => sealFit(a) === true) || list.find((a) => sealFit(a) === null) || list[0];
      }
      return list[0];
    }
    function setSeal(key, id) {
      const e = { ...(c.value.extras || {}) };
      if (id) e[key] = id; else delete e[key];
      c.value.extras = e;
    }
    const sealSummary = computed(() => {
      const one = (role, key) => {
        const id = +sealPick.value[key];
        const a = (id && sealsOf(role).find((x) => x.id === id)) || sealDefault(role);
        return a ? a.sku : '—';
      };
      return one('seal_contour', 'seal_contour_id') + ' + ' + one('seal_glass', 'seal_glass_id');
    });
    // ----- Форма изделия: прямоугольник / трапеция / треугольник / арка (фигурные — только глухие) -----
    const SHAPES = [
      { v: 'rect', t: 'Прямоугольник', icon: 'M4 5h16v14H4z' },
      { v: 'trapezoid', t: 'Трапеция (скос сверху)', icon: 'M4 4l16 6v9H4z' },
      { v: 'triangle', t: 'Треугольник', icon: 'M12 4l8 15H4z' },
      { v: 'arch', t: 'Арка', icon: 'M4 19V11a8 6 0 0 1 16 0v8z' },
    ];
    function setShape(type) {
      if (type === 'rect') { delete c.value.shape; return; }
      const root = c.value.root || {};
      if (root.split || root.join || (root.sash && root.sash !== 'fixed')) {
        if (!confirm('Фигурное окно — пока только глухое, без деления и створок. Сбросить деление и створки?')) return;
        c.value.root = { sash: 'fixed', ...(root.glass_id ? { glass_id: root.glass_id } : {}) };
        selected.value = '';
      }
      const H = +c.value.height || 1400, W = +c.value.width || 1200;
      c.value.shape = { type, hl: H, hr: Math.round(H * 0.65 / 10) * 10, apex: 0.5, rise: Math.round(Math.min(W / 4, H / 3) / 10) * 10, ...(c.value.shape?.type === type ? c.value.shape : {}) };
    }
    // ----- Фурнитура изделия: детали по створкам (из составов) + крепёж и прочее из спецификации -----
    const hardwareBySku=computed(()=>new Map(scopeSrc.value.flatMap(({r})=>(r.geometry?.cells||[]).flatMap(x=>(x.hw_kit?.items||[]).filter(i=>i.sku).map(i=>[i.sku,i])))));
    const handleLast=(a,b)=>Number(/^ручка(?:\s|[-–])/i.test(a.name)||a.part?.slot==='handle')-Number(/^ручка(?:\s|[-–])/i.test(b.name)||b.part?.slot==='handle');
    const hwList = computed(() => {
      const cells=result.value?.geometry?.cells||[];
      const parts=cells.flatMap(x=>x.hw_kit?.items||[]);
      const byCode=new Map(parts.filter(x=>x.sku).map(x=>[x.sku,x]));
      const rows=(result.value?.bom||[]).filter(b=>b.group.startsWith('Фурнитура'))
        .map(b=>({...b,part:byCode.get(b.sku)||(/^ручка/i.test(b.name)?parts.find(x=>x.slot==='handle'):null)})).sort(handleLast);
      return {rows,hasKit:!!parts.length,total:rows.reduce((v,b)=>v+(b.unit==='шт'?+b.qty:0),0),
        noHw:cells.filter(c=>c.sash&&c.no_hw).map(c=>c.sash.n)};
    });

    /** Дверная фурнитура в списке: своя у изделия, иначе та, что возьмёт расчёт (по умолчанию из настроек) — список не бывает пустым. */
    const doorHwShown = computed(() => +(c.value?.door_hardware_id || catalog.value?.settings?.default_door_hardware_id || 0) || '');
    // ----- Бланк по всем изделиям. Для заказа — сохранённые результаты, включая замороженный расчёт. -----
    const shopBlankPrint = ref(false), orderBlank=shallowRef(null),blankLoading=ref(false),blankError=ref('');
    let blankSeq=0;
    async function loadBlank(){
      const seq=++blankSeq;orderBlank.value=null;blankError.value='';
      if(tab.value!=='blank')return;
      if(!orderId.value){warmUp();return;}
      blankLoading.value=true;
      try{const r=await api.orderBlank(orderId.value);if(seq===blankSeq)orderBlank.value=r.data;}
      catch(e){if(seq===blankSeq)blankError.value=e.message||'Бланк заказа не загружен';}
      finally{if(seq===blankSeq)blankLoading.value=false;}
    }
    async function retryBlank(){
      if(!orderId.value){prods.value.forEach(p=>{p.failKey='';});if(calcFailed)await recalc(true);}
      await loadBlank();
    }
    watch([tab,orderId],()=>{blankLoading.value=false;loadBlank();});
    const blankPending=computed(()=>blankLoading.value||(!orderId.value&&(busy.value||(stale.value&&!calcFailed)))||(!orderId.value&&multiSave.value&&prods.value.some((p,i)=>i!==prodIdx.value&&p.pending)));
    const blankMissing=computed(()=>{
      if(orderId.value)return orderBlank.value?.errors||[];
      if(calcFailed)return [meta.name||'Изделие'];
      if(!multiSave.value)return result.value?[]:['Изделие не рассчитано'];
      return prods.value.flatMap((p,i)=>i===prodIdx.value?(!result.value?[meta.name||defaultName(i)]:[]):!resFresh(p)?[p.name||defaultName(i)]:[]);
    });
    const shopBlank = computed(() => {
      if(dealer||blankPending.value||blankMissing.value.length||blankError.value)return null;
      const o=orderInfo.value||calcOrder.value||null,no=o?.number||'';
      let products=[];
      if(orderId.value){
        if(!orderBlank.value)return null;
        products=orderBlank.value.items.map(it=>blankProduct(it.result,{mark:no+'/'+(it.position||it.id),qty:it.quantity,name:it.name,order_number:no,client:o?.client_name||o?.client?.name||'',phone:o?.client_phone||o?.client?.phone||'',address:o?.object_address||'',order_notes:o?.notes||''}));
      }else{
        const list=multiSave.value?prods.value.map((p,i)=>({r:i===prodIdx.value?result.value:p.res,q:qtyOf(conOf(i)),name:(i===prodIdx.value?meta.name:p.name)||defaultName(i),i})):[{r:result.value,q:qtyN.value,name:meta.name||c.value?.name||'Изделие',i:0}];
        if(list.some(x=>!x.r?.geometry))return null;
        products=list.map(({r,q,name,i})=>blankProduct(r,{mark:no?no+'/'+(i+1):String(i+1),qty:q,name,order_number:no,client:o?.client_name||o?.client?.name||'',phone:o?.client_phone||o?.client?.phone||'',address:o?.object_address||'',order_notes:o?.notes||''}));
      }
      return products.length?{job:{number:'',due_date:o?.due_date||null,notes:''},sheets:{products}}:null;
    });
    /** Печать бланка: копия листа вне окна, на время печати всё остальное скрыто. */
    async function printShopBlank() {
      if (!shopBlank.value) return;
      shopBlankPrint.value = true;
      await nextTick();
      await new Promise((ok) => setTimeout(ok, 150));
      const done = () => { document.body.classList.remove('print-blank'); shopBlankPrint.value = false; window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done);
      document.body.classList.add('print-blank');
      window.print();
      setTimeout(done, 60000);
    }
    // ----- Что показывать на экране (настройка пользователя в браузере) -----
    const SPEC_TABS = [
      { k: 'bom', t: 'Спецификация', s: 'Спецификация' }, { k: 'hw', t: 'Фурнитура', s: 'Фурнитура' }, { k: 'cuts', t: 'Раскрой', s: 'Раскрой' }, { k: 'blank', t: 'Бланк', s: 'Бланк' },
      { k:'smart', t:'Умный технолог', s:'Умный технолог' },
      { k:'passport', t:'Паспорт', s:'Паспорт изделия' },
      { k:'engineering', t:'Нагрузки и тепло', s:'Инженерный расчёт' },
      { k: 'glass', t: 'Заполнения', s: 'Стёкла' }, { k: 'joints', t: 'Стыки и крепёж', s: 'Стыки' }, { k: 'mach', t: 'Обработка', s: 'Обработка' },
    ];
    const ico = (b) => '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + b + '</svg>';
    const quickIcons = {
      product: ico('<rect x="2.5" y="2.5" width="15" height="15" rx="2"/><path d="M8 3v14m1-7h8M4.8 8v3"/>'),
      layout: ico('<rect x="2" y="3" width="16" height="14" rx="2"/><path d="M2 8h16M7 8v9M5 5.5h2m3 0h2"/>'),
      contact: ico('<circle cx="8" cy="6" r="3.2"/><path d="M2 17v-1a6 5 0 0 1 12 0v1M14 3.5a3 3 0 0 1 0 5.5m1 2.7a5 5 0 0 1 3 4.3v1"/>'),
      folder: ico('<rect x="3.5" y="3.5" width="13" height="14.5" rx="2"/><rect x="7" y="2" width="6" height="3" rx="1" fill="var(--c-surface)"/><path d="m6.5 11 2.2 2.2 4.8-5"/>'),
      search: ico('<circle cx="8.5" cy="8.5" r="6"/><path d="m13 13 5 5"/>'),
      ruler: ico('<rect x="2" y="5" width="16" height="10" rx="2"/><path d="M6 5v5m4-5v3m4-3v5"/>'),
      plus: ico('<rect x="3" y="3" width="14" height="14" rx="4"/><path d="M6.5 10h7M10 6.5v7"/>'),
      pvc: ico('<rect x="2.5" y="2.5" width="15" height="15" rx="2"/><path d="M9 3v14M15 5l-4 5 4 5"/>'),
      alu: ico('<path d="M3 5l7-3 7 3v10l-7 3-7-3zM3 5l7 3 7-3M10 8v10M6.5 3.5l7 3v6"/>'),
      grid: ico('<rect x="2" y="2" width="6.5" height="6.5" rx="1.3"/><rect x="11.5" y="2" width="6.5" height="6.5" rx="1.3"/><rect x="2" y="11.5" width="6.5" height="6.5" rx="1.3"/><rect x="11.5" y="11.5" width="6.5" height="6.5" rx="1.3"/>'),
      undo: ico('<path d="M7 3 2.5 7.5 7 12M3 7.5h9a5 5 0 0 1 0 10H9"/>'),
      mirror: ico('<path d="M10 2v16" stroke-dasharray="2 2"/><path d="M7 5 2 15h5zM13 5l5 10h-5z"/>'),
      refresh: ico('<path d="M17 3v5h-5M3 17v-5h5M3 8a7.2 7.2 0 0 1 13.6-1M17 12a7.2 7.2 0 0 1-13.6 1"/>'),
      inside: ico('<rect x="3" y="3" width="14" height="14" rx="2"/><path d="M10 3v14m-3-8v3m6-3v3"/>'),
      outside: ico('<path d="M1 9l9-7 9 7M4 8v10h12V8M8 18v-7h4v7"/>'),
      live: ico('<path d="M1 10Q10-3 19 10Q10 23 1 10z"/><circle cx="10" cy="10" r="3"/>'),
      settings: ico('<path d="M2 6h3m4 0h9M2 14h9m4 0h3"/><circle cx="7" cy="6" r="2"/><circle cx="13" cy="14" r="2"/>'),
      doc: ico('<path d="M4 2h8l4 4v12H4zM11 2v5h5M7 10h6M7 14h4"/>'),
      copy: ico('<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M4 13H3V3h10v1"/>'),
      full: ico('<path d="M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5"/>'),
      close: ico('<path d="M4 4l12 12M16 4 4 16"/>')
    };
    const SPEC_ICONS = {
      smart: quickIcons.doc,
      passport: quickIcons.doc,
      engineering: ico('<path d="M2 15h16M3 9q7 6 14 0M6 3v5m4-5v6m4-6v5"/>'),
      bom: ico('<rect x="3.5" y="2.5" width="13" height="15" rx="2"/><path d="M7 7h6M7 10h6M7 13h3.5"/>'),
      hw: ico('<rect x="7.5" y="2.5" width="5" height="7" rx="1.6"/><path d="M10 9.5v8"/><circle cx="10" cy="6" r=".9" fill="currentColor"/>'),
      cuts: ico('<path d="M2.5 12.5h15v4h-15z"/><path d="M6.5 12.5l2-4M13.5 12.5l-2-4" /><path d="M8 3.5l1.2 3h1.6l1.2-3"/>'),
      blank: ico('<rect x="3.5" y="2.5" width="13" height="15" rx="1.5"/><rect x="10" y="5" width="4.5" height="4.5"/><path d="M5.5 5.5h2.5M5.5 8h2.5M5.5 12h9M5.5 14.5h9"/>'),
      glass: ico('<rect x="3" y="3" width="14" height="14" rx="1.5"/><path d="M6 11.5l5-5M8.5 14.5l6-6" opacity=".7"/>'),
      joints: ico('<path d="M3 17V3h14"/><path d="M7.5 17V7.5H17"/><path d="M3 3l4.5 4.5"/>'),
      mach: ico('<rect x="2.5" y="8" width="15" height="4.5" rx="1"/><path d="M6 10.2h2M12 10.2h2"/><path d="M10 2.5v4M8.6 5.1L10 6.5l1.4-1.4"/>'),
    };
    /** Значки вкладок «Параметры изделия»: профиль с армированием, добор под рамой, окно с подоконником и откосами. */
    const CHIP_ICONS = {
      color: ico('<path d="M9.5 2a8 8 0 0 0 .5 16c2.2 0 3-1.5 2-3.2-.8-1.5 0-2.8 1.7-2.8H15c4.8 0 4-10-5.5-10Z"/><g stroke="none"><circle cx="6" cy="8" r="1.5" fill="#1883c5"/><circle cx="10" cy="5.8" r="1.5" fill="#ea9040"/><circle cx="14" cy="8" r="1.5" fill="#16a584"/></g>'),
      reinf: ico('<path d="M3 3h4v10h6V3h4v14H3z" fill="currentColor" fill-opacity=".14"/><path d="M10 3v6" stroke-dasharray="1 2"/>'),
      addons: ico('<rect x="2" y="3" width="16" height="8" rx="1"/><path d="M6 3v8m8-8v8"/><rect x="2" y="14" width="16" height="3" rx=".6" fill="currentColor" fill-opacity=".18"/>'),
      extras: ico('<path d="M2 5h3m4 0h9M2 10h9m4 0h3M2 15h3m4 0h9"/><circle cx="7" cy="5" r="1.8"/><circle cx="13" cy="10" r="1.8"/><circle cx="7" cy="15" r="1.8"/>'),
      glass: ico('<path d="M3 5l10-3v13L3 18zM16 4l1 1v11l-9 2M6 10l3-3m-2 6 3-3"/>'),
      mount: ico('<path d="M2 6l4-3h5l3 3-4 4-3-3H2zM12 9l2-2 4 4-2 2zM8 9l-6 7 2 2 7-7"/>'),
      seal: ico('<path d="M3 3v14h14v-4H7V3z" fill="currentColor" fill-opacity=".12"/><path d="M11 13v-3a3.5 3.5 0 1 1 3.5 3.5M7 7c3-1 5-3 6-5"/>'),
    };
    // ----- Таблицы деталей расчёта -----
    /** Спецификация по группам (как идут в расчёте) с суммой группы. */
    /** На что показывать спецификацию и раскрой: one — одно изделие, qty — все его штуки, all — все изделия расчёта вместе. */
    const specScope = ref('auto');
    const showCutOrder = ref(false);
    const productChoices=computed(()=>multiSave.value?strip.value:[{name:meta.name||'Изделие',on:true,qty:qtyNow.value}]);
    async function showProduct(i){
      const view=tab.value;
      priceEdit.value=null;
      if(multiSave.value&&prodIdx.value!==i)await switchProd(i);
      specScope.value=qtyNow.value>1?'qty':'one';
      tab.value=view;
    }
    const wasteIndices=computed(()=>scopeNow.value==='all'?prods.value.map((_,i)=>i):[prodIdx.value]);
    const wasteOn=computed(()=>wasteIndices.value.every(i=>conOf(i)?.include_cut_waste!==false));
    const wasteMixed=computed(()=>!wasteOn.value&&wasteIndices.value.some(i=>conOf(i)?.include_cut_waste!==false));
    const wasteLocked=computed(()=>orderLocked.value||wasteIndices.value.some(i=>i!==prodIdx.value&&prods.value[i]?.locked));
    function setWaste(on){
      if(wasteLocked.value)return;
      priceEdit.value=null;
      for(const i of wasteIndices.value){
        const con=conOf(i);
        if(con)con.include_cut_waste=on;
      }
      touchProds();
      if(scopeNow.value==='all')staleOthers();
    }
    const wasteTotals=computed(()=>cutMoney.value.rows.reduce((a,r)=>{
      a[r.metal?'metal':'profile']+=r.wasteS;
      return a;
    },{profile:0,metal:0}));
    const scopeOpts = computed(() => {
      const o = [{ k: 'one', t: 'На 1 изделие', h: 'Расход на одну штуку этого изделия' }];
      if (qtyNow.value > 1) o.push({ k: 'qty', t: 'На ' + qtyNow.value + ' шт', h: 'Расход на все штуки этого изделия, раскрой — общий' });
      if (multiSave.value) o.push({ k: 'all', t: 'Весь расчёт', h: 'Все изделия расчёта вместе — как одно задание: общий расход, раскрой и остатки' });
      return o;
    });
    const scopeNow = computed(() => scopeOpts.value.some(o => o.k === specScope.value) ? specScope.value : (['bom','cuts'].includes(tab.value)&&qtyNow.value>1?'qty':'one'));
    const scopeSrc = computed(() => {
      if (!result.value) return [];
      if (scopeNow.value === 'one') return [{ r: result.value, q: 1 }];
      if (scopeNow.value === 'qty') return [{ r: result.value, q: qtyNow.value }];
      return prods.value.map((p, i) => { const r = i === prodIdx.value ? result.value : p.res; return r ? { r, index:i, q: qtyOf(conOf(i)) } : null; }).filter(Boolean);
    });
    const scopeMiss = computed(() => (scopeNow.value === 'all' ? prods.value.length - scopeSrc.value.length : 0));
    const scopeQty = computed(() => scopeSrc.value.reduce((a, x) => a + x.q, 0));
    /** Раскрой на выбранный объём: одно изделие — как посчитал сервер; несколько штук или весь расчёт — общий, по всем отрезкам. */
    const cutsScoped = computed(() => {
      if(stale.value || busy.value)return [];
      if (scopeNow.value === 'one') return result.value?.cuts || [];
      const set = catalog.value?.settings || {}, kerf = +(set.saw_kerf ?? 4), tA = +(set.bar_trim ?? 0), tB = +(set.bar_trim_end ?? set.bar_trim ?? 0), remMin = +(set.remnant_min ?? 0);
      const map = new Map();
      for (const { r, q, index } of scopeSrc.value) for (const cu of r.cuts || []) {
        const material = r.geometry?.material==='alu'?'alu':'pvc';
        const stock = material==='alu' && cu.stock_key;
        const price = stock && r.bom?.find(b=>b.key?.startsWith('a'+cu.article_id+'|'))?.price;
        const k = stock ? JSON.stringify([stock,cu.whip,cu.role,cu.kerf,cu.trim,cu.trim_end,price])
          : material + '|' + (cu.article_id || cu.sku) + '|' + cu.whip + '|' + cu.name;
        if (!map.has(k)) map.set(k, { ...cu, material, list: [] });
        if(cu.remnant_min!=null)map.get(k).remnant_min=Math.max(map.get(k).remnant_min??0,cu.remnant_min);
        if (stock) {
          const group = map.get(k);
          group.stockIds ||= [];
          if (!group.stockIds.includes(cu.article_id)) group.stockIds.push(cu.article_id);
          group.stockNet ||= {};
          group.stockNet[cu.article_id]=(group.stockNet[cu.article_id]||0)+q*cu.list.reduce((n,p)=>n+(+p.len),0);
          group.name=cu.name+' · '+cu.finish;
        }
        const list = cu.list || cu.bars.flatMap((b) => b.pieces.flatMap((x) => Array.from({ length: x.pair || b.count || 1 }, (_, j) => {
          const { mateLabel, pair, ...part } = x;
          return j && mateLabel ? { ...part, label: mateLabel } : part;
        })));
        const to = map.get(k).list;
        for (let n = 0; n < q; n++) for (const x of list) to.push({
          ...x, pp: cu.pair_own, pairDefault: cu.pair_def, productNo: index == null ? null : index + 1,
        });
      }
      return [...map.values()].map((cu) => {
        // Припуски пилы — у отрезков сервера свои (алюминий — свои настройки), у старых расчётов — общие
        const pk = planBars(cu.list, +cu.whip, cu.kerf != null ? +cu.kerf : String(cu.role || '').startsWith('reinf_') ? +(set.saw_kerf_reinf ?? kerf) : kerf,
          cu.trim != null ? +cu.trim : tA, cu.trim_end != null ? +cu.trim_end : tB, cu.remnant_min ?? remMin);
        return { ...cu, bars: pk.bars, whips: pk.whips, pieces: cu.list.length, paired: !!pk.paired, saved_whips:pk.saved_whips || 0, pattern_saved:pk.over ? 0 : pk.pattern_saved, over: pk.over };
      });
    });
    /** Спецификация на выбранный объём. При отходе по раскрою профиль пересчитывается по общему раскрою (хлысты минус деловые остатки). */
    const bomScoped = computed(() => {
      if (scopeNow.value === 'one') return result.value?.bom || [];
      const map = new Map();
      for (const { r, q } of scopeSrc.value) for (const [i, b] of (r.bom || []).entries()) {
        const k = String(b.key || b.sku + '|' + b.name + '|' + i) + (b.src?.to?.t==='hardware'?'|'+materialKey(b):'');
        if (!map.has(k)) map.set(k, { ...b, key: k, net: 0, qty: 0, cost: 0 });
        const x = map.get(k);
        if (!!x.provisional!==!!b.provisional) x.mixedEstimate=true;
        mergePriceFlags(x,b);
        if(materialKey(x)!==materialKey(b))x.differentMaterials=true;
        if(b.waste_cut){
          const amount=(+b.net||0)*q*(+b.price||0);
          x.netCost=(x.netCost||0)+amount;
          if(b.include_cut_waste!==false){
            x.chargeNet=(x.chargeNet||0)+(+b.net||0)*q;
            x.chargeCost=(x.chargeCost||0)+amount;
          }
        }
        if (b.count==='order') x.orderQty=Math.max(x.orderQty||0,+b.qty);
        else if (stepFor(b)>0) {
          const key=r.geometry?.material==='alu'?'aluQty':'pvcQty';
          x[key]=(x[key]||0)+b.qty*q;
          x.orderQty=orderQty(x.aluQty||0,stepFor(b))+orderQty(x.pvcQty||0,stepFor(b));
        }
        x.net += (+b.net || 0) * q; x.qty += (+b.qty || 0) * q; x.cost += (+b.cost || 0) * q;
      }
      const rows = [...map.values()];
      if (rows.some((b) => b.waste_cut)) {
        const need = {}, netBy = {};
        for (const cu of cutsScoped.value) {
          if (!cu.article_id) continue;
          const mm = cu.bars.reduce((a, b) => a + (b.rep || 1) * (b.count || 1) * (+cu.whip - (b.remnant ? +b.free : 0)), 0) + (cu.over || 0);
          const net = cu.stockNet || {[cu.article_id]:1};
          const total = Object.values(net).reduce((a,b)=>a+b,0);
          for (const [id,len] of Object.entries(net)) need[id] = (need[id] || 0) + mm * len / (total || 1) / 1000;
        }
        const idOf = (b) => (b.waste_cut ? +(/^a(\d+)\|/.exec(b.key)?.[1] || 0) : 0);
        for (const b of rows) if (idOf(b)) netBy[idOf(b)] = (netBy[idOf(b)] || 0) + b.net;
        for (const b of rows) {
          const id = idOf(b);
          if (!id || !netBy[id] || need[id] == null) continue;
          // Distribute common cutting loss by net length, respecting each product's option and price.
          const loss=Math.max(0,need[id]/netBy[id]-1);
          b.qty=b.net+loss*(b.chargeNet||0);
          b.cost=Math.round((b.netCost+loss*(b.chargeCost||0))*100)/100;
        }
      }
      return rows;
    });
    /** Себестоимость выбранного объёма: по итогам изделий плюс поправка профиля по общему раскрою. */
    const scopeCost = computed(() => {
      let base = 0, raw = 0;
      for (const { r, q } of scopeSrc.value) { base += (+r.totals?.cost || 0) * q; raw += (r.bom || []).reduce((a, b) => a + (+b.cost || 0), 0) * q; }
      return base + bomScoped.value.reduce((a, b) => a + (+b.cost || 0), 0) - raw;
    });
    const purchase = computed(() => whipPurchase(bomScoped.value, cutsScoped.value, scopeMiss.value));
    const buyQty = b => orderQty(b.orderQty ?? b.qty,stepFor(b));
    const shopOrder = shallowRef(null);
    watch(tab,(v)=>{shopOrder.value=null;if(v!=='bom')priceEdit.value=null;if(!v)specScope.value='auto';});
    const materialPhotos=reactive(new Map());
    const materialCardRow=shallowRef(null),photoIndex=ref({}),materialAliases=ref({});
    let photoRead=0;
    async function loadPhotoIndex(){
      if(dealer||!can('calc','catalog'))return;
      const seq=++photoRead;
      try{const r=await api.materialPhotoIndex();if(seq===photoRead){photoIndex.value=r.data||{};materialAliases.value=r.aliases||{};}}catch{/* Справочные изображения остаются доступны без нового индекса. */}
    }
    watch(tab,v=>{if(['bom','hw'].includes(v))loadPhotoIndex();materialCardRow.value=null;});
    const persistentPhoto=b=>catalogPhotoUrl(b,photoIndex.value);
    const displaySku=b=>orderLocked.value?b.sku:displayMaterialSku(b,materialAliases.value);
    const canOpenMaterialCard=b=>!dealer&&can('catalog')&&can('cost')&&!orderLocked.value&&!busy.value&&!stale.value&&!!materialRef(b);
    function openMaterialCard(b,event){
      if(!canOpenMaterialCard(b))return;
      event?.preventDefault();priceEdit.value=null;materialCardRow.value=b;
    }
    async function materialCardSaved({target,revision,alias}){
      materialCardRow.value=null;
      ++photoRead;
      const key=target.table+':'+target.id;
      const aliases={...materialAliases.value};if(alias)aliases[key]=alias;else delete aliases[key];materialAliases.value=aliases;
      if(revision)photoIndex.value={...photoIndex.value,[key]:revision};
      else{const next={...photoIndex.value};delete next[key];photoIndex.value=next;}
      // Не сохраняем заказ, не сбрасываем индивидуальные цены.
      await refreshAll(false);
    }
    onBeforeUnmount(()=>{for(const url of materialPhotos.values())URL.revokeObjectURL(url);});
    function openMaterials(){
      if (busy.value || stale.value || calcFailed || dealer) return;
      priceEdit.value=null;
      const prefix=dealOrder.value?.number ? orderLabel(dealOrder.value.number)+' · ' : '';
      const title=scopeNow.value==='all'?'Весь расчёт':meta.name||'Изделие';
      shopOrder.value={source:scopeSrc.value,label:prefix+title+' · '+scopeQty.value+' шт.',list:materialList(scopeSrc.value,purchase.value)};
    }
    const bomGroups = computed(() => {
      const map = new Map();
      for (const [i, b] of bomScoped.value.entries()) {
        const g = b.group?.startsWith('Фурнитура')?'Фурнитура':b.group || 'Прочее';
        if (!map.has(g)) map.set(g, { name: g, rows: [], cost: 0 });
        const x = map.get(g);
        x.rows.push({ ...b, key: b.key || i });
        x.cost += +b.cost || 0;
      }
      // Только представление. Заготовки рамы и створки сохраняют ключи и привязку к раскрою.
      for(const steel of map.values()){
        const seen=new Map();
        steel.rows=steel.rows.filter(b=>{
          if(!b.sku?.trim()||b.mixedPrice||(!b.dora_name && steel.name!=='Армирование'))return true;
          const id=JSON.stringify([b.sku.trim(),b.dora_name||b.name,b.unit,b.price,b.pack_qty||0]);
          const a=seen.get(id);
          if(!a){seen.set(id,b);return true;}
          (a.mergedKeys??=[a.key]).push(b.key);
          if(b.dora_name && b.name!==a.name)a.name=b.dora_name+' · '+[...new Set([a.name,b.name].map(t=>t.slice(b.dora_name.length).trim()))].filter(Boolean).join(' / ');
          if(JSON.stringify(priceTarget(a))!==JSON.stringify(priceTarget(b)))a.differentTargets=true;
          if(materialKey(a)!==materialKey(b))a.differentMaterials=true;
          for(const k of ['net','qty','cost'])a[k]=+(Number(a[k])+Number(b[k])).toFixed(k==='cost'?2:3);
          a.rules=[...new Set([...(a.rules||[]),...(b.rules||[])])];
          if (!!a.provisional!==!!b.provisional||b.mixedEstimate) a.mixedEstimate=true;
          mergePriceFlags(a,b);
          return false;
        });
      }
      map.get('Фурнитура')?.rows.sort(handleLast);
      return [...map.values()];
    });
    const costReview=computed(()=>priceReview(!dealer&&can('cost')?bomGroups.value:[]));
    const priceFilter=ref('');
    const priceRows=computed(()=>costReview.value.rows.filter(a=>!priceFilter.value||a.flags.includes(priceFilter.value)));
    watch([tab,specScope,result],()=>{priceFilter.value=''});
    async function locateCost(row){
      const i=bomGroups.value.flatMap(g=>g.rows).indexOf(row);
      if(i<0)return;
      const el=document.querySelectorAll('.spec-t--bom > tbody > tr[tabindex]')[i];
      el?.scrollIntoView({block:'center',inline:'nearest'});
      el?.focus({preventScroll:true});
    }
    /** Стыки: соединения, брусья и что добавили правила комплектации. */
    const jointRows = computed(() => {
      const j = result.value?.joints || [];
      const rules = (result.value?.bom || []).filter((x) => x.rules?.length);
      return {
        joins: j.filter((x) => !x.code.startsWith('bar_')),
        bars: j.filter((x) => x.code.startsWith('bar_')).map((x) => ({ ...x, lens: x.method.replace('брусья: ', '').replace(' мм', '') })),
        rules, rulesCost: rules.reduce((a, x) => a + (+x.cost || 0), 0),
      };
    });
    /** Раскрой: у хлыста — доля в деле, у профиля и в целом — отход. */
    const CUT_PALETTE = ['#d7e5f7', '#dcefd6', '#fbe3c8', '#e7def6', '#f8d9dc', '#d5edf0', '#f2ebc6', '#e3e7ec'];
    const cutMarks = ref([]);
    const cutColor = (mark) => {
      let i = cutMarks.value.indexOf(mark);
      if (i < 0) { cutMarks.value.push(mark); i = cutMarks.value.length - 1; }
      return CUT_PALETTE[i % CUT_PALETTE.length];
    };
    const cutKerf = computed(() => +(catalog.value?.settings?.saw_kerf ?? 4));
    const cutTrim = computed(() => +(catalog.value?.settings?.bar_trim ?? 0));
    // Подпись группы раскроя по роли профиля (role приходит с сервера; нет — без подписи)
    const CUT_ROLES = { frame: 'Рама', sash: 'Створка', mullion: 'Импост', threshold: 'Порог', threshold_pvc: 'Порог', bead: 'Штапик', addon: 'Добор',
      reinf_frame: 'Армирование', reinf_sash: 'Армирование', reinf_mullion: 'Армирование', mosq_profile: 'Москитная рамка' };
    const cutView = computed(() => {
      let used = 0, total = 0, whips = 0, remAll = 0;
      const list = cutsScoped.value.map((c0) => {
        let u = 0, tot = 0, rem = 0;
        const bars = c0.bars.map((bar) => {
          const len = bar.pieces.reduce((a, p) => a + +p.len, 0);
          const n = (bar.count || 1) * (bar.rep || 1);
          u += len * n; tot += c0.whip * n;
          if (bar.remnant) rem += Math.max(0, +bar.free) * n;
          return { ...bar, use: Math.round(len / c0.whip * 100), pieces: bar.pieces.map((p) => ({ ...p, mark: p.mark || String(p.label || '').replace(/^(Рама|Створка|Импост|Штапик|Армирование|Порог)\s*/i, '') || '—' })) };
        });
        used += u; total += tot; remAll += rem; whips += c0.whips ?? c0.bars.length;
        const gf = String(c0.sku||'').startsWith('GF50.');
        const roleName = gf ? ({frame:'Стойка',mullion:'Ригель',bead:'Опора заполнения',fac_press:'Прижим',fac_cap:'Крышка',kit:'Закладная'}[c0.role] || '') : CUT_ROLES[c0.role] || '';
        const short = gf && bars.length && bars.every(b=>b.pieces.every(p=>+p.len===+bars[0].pieces[0].len && +p.len<300));
        const one = short && c0.pieces*(+bars[0].pieces[0].len + +(c0.kerf??cutKerf.value)) + +(c0.trim??cutTrim.value) + +(c0.trim_end??c0.trim??cutTrim.value) <= +c0.whip;
        return { ...c0, bars, rem, roleName, one, shortLen:short?bars[0].pieces[0].len:0, whips: c0.whips ?? c0.bars.length, waste: tot ? Math.max(0, Math.round((1 - (u + rem) / tot) * 100)) : 0 };
      });
      return { list, whips, rem: remAll, use: total ? Math.round(used / total * 100) : 0, waste: total ? Math.max(0, Math.round((1 - (used + remAll) / total) * 100)) : 0 };
    });
    /** Закуп по раскрою: хлысты × длина, чистая длина, деловые остатки (на склад) и отход — в метрах и деньгах по цене строки спецификации. */
    const cutMoney = computed(() => {
      const bom = bomScoped.value;
      const priceOf = (id) => +(bom.find((b) => String(b.key || '').startsWith('a' + id + '|') && b.unit === 'м')?.price || 0);
      const rows = cutView.value.list.filter((cu) => cu.article_id).map((cu) => {
        const p = priceOf(cu.article_id);
        const net = cu.bars.reduce((a, b) => a + b.pieces.reduce((x, q) => x + +q.len, 0) * (b.count || 1) * (b.rep || 1), 0) / 1000;
        const buy = cu.whips * cu.whip / 1000, rem = cu.rem / 1000, waste = Math.max(0, buy - net - rem);
        return { metal:String(cu.role).startsWith('reinf_')||bom.some(b=>b.key?.startsWith('a'+cu.article_id+'|')&&b.group==='Армирование'), k: (cu.material||'') + '|' + cu.article_id + '|' + cu.name + '|' + cu.whip, sku: cu.sku, name: cu.name, whips: cu.whips, whip: cu.whip, net, buy, rem, waste,
          buyS: buy * p, remS: rem * p, wasteS: waste * p };
      });
      const sum = (f) => rows.reduce((a, r) => a + r[f], 0);
      return { rows, buy: sum('buyS'), rem: sum('remS'), waste: sum('wasteS'), byCut: bom.some((b) => b.waste_cut) };
    });
    /** Резка профиля этого изделия: 1 — по одному хлысту, 2 — два хлыста вместе (c.cut_pairs: id артикула → 1 | 2; как в настройках — ключа нет). */
    const cutPairOwn = (cut) => { const v = +(c.value?.cut_pairs?.[cut.article_id] || 0); return v === 1 || v === 2 ? v : 0; };
    // Выбор виден сразу, карта хлыстов — после пересчёта (watch(c) → recalc)
    const cutPairNow = cutPairOwn;
    function setCutPair(cut, n) {
      if (orderLocked.value || !cut.article_id) return;
      const own = { ...(c.value.cut_pairs || {}) };
      if (!n) delete own[cut.article_id]; else own[cut.article_id] = n;
      if (Object.keys(own).length) c.value.cut_pairs = own; else delete c.value.cut_pairs;
    }
    /** Заполнения: что это, размер, масса и подсказки для заказа стеклопакетов. */
    const LOOK_NAMES = { clear: 'прозрачное', lowe: 'энергосберегающее (i-стекло)', mf: 'мультифункциональное', triplex: 'безопасное (триплекс / закалка)',
      single: 'одинарное стекло', frost: 'матовое', pattern: 'узорчатое', mirror: 'зеркальное', bronze: 'тонированное бронза', graphite: 'тонированное графит',
      blue: 'тонированное голубое', green: 'тонированное зелёное', panel: 'сэндвич-панель' };
    function aboutFill(g) {
      const look = glassLook(g);
      if (look === 'panel') return { look, text: 'непрозрачная панель' };
      const parts = String(g.formula || '').split('-');
      const panes = parts.filter((x, i) => i % 2 === 0).length;
      const frames = parts.filter((x, i) => i % 2 === 1);
      const cams = frames.length;
      const text = [cams ? cams + '-камерный' : 'одно стекло', cams ? panes + ' стекла' : '', frames.length ? 'рамки ' + frames.map((x) => x.replace(/[^\d.]/g, '') || x).join('+') + ' мм' : '',
        /ar/i.test(g.formula) ? 'аргон' : '', LOOK_NAMES[look] && look !== 'clear' ? LOOK_NAMES[look] : ''].filter(Boolean).join(' · ');
      return { look, text };
    }
    /** Разрез стеклопакета: стёкла (синие), дистанционные рамки (серые) и камеры (аргон — сиреневым), в масштабе толщины. */
    function fillSection(g, look) {
      const H = 26, W = 58;
      if (look === 'panel') {
        return '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><rect x="16" y="2" width="26" height="22" rx="1" fill="#f3f1ec" stroke="#a9a49b"/><rect x="18" y="4" width="22" height="18" fill="#fde9b8" opacity=".7"/></svg>';
      }
      const parts = String(g.formula || '').split('-').map((x, i) => ({ glass: i % 2 === 0, mm: parseFloat(String(x).replace(',', '.').match(/[\d.]+/)?.[0]) || (i % 2 ? 12 : 4), ar: /ar/i.test(x) }));
      const sum = parts.reduce((a, p) => a + p.mm, 0) || 1;
      const k = Math.min(1.6, (W - 4) / sum);
      let x = (W - sum * k) / 2, out = '';
      const tone = (LOOK_TONES[look] || LOOK_TONES.clear)[2];
      for (const p of parts) {
        const w = p.mm * k;
        if (p.glass) out += '<rect x="' + x.toFixed(1) + '" y="1.5" width="' + Math.max(1.4, w).toFixed(1) + '" height="23" fill="' + tone + '" stroke="#5f86a8" stroke-width=".6"/>';
        else out += '<rect x="' + x.toFixed(1) + '" y="1.5" width="' + w.toFixed(1) + '" height="23" fill="' + (p.ar ? '#efeaf8' : '#f2f7fb') + '"/>'
          + '<rect x="' + (x + 0.6).toFixed(1) + '" y="1.5" width="' + (w - 1.2).toFixed(1) + '" height="4" rx=".6" fill="#b9c0c8"/>'
          + '<rect x="' + (x + 0.6).toFixed(1) + '" y="20.5" width="' + (w - 1.2).toFixed(1) + '" height="4" rx=".6" fill="#b9c0c8"/>';
        x += w;
      }
      return '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' + out + '</svg>';
    }
    /** Сколько изделий — то же, что в карточке цены (1…1000); таблица заполнений меняется сразу, без ожидания пересчёта. */
    const qtyN = qtyNow;
    /** «С1, С2, глух. ×2» — где стоит заполнение; одинаковые ячейки — с числом. */
    const placeList = (arr) => {
      const m = new Map();
      for (const x of arr) m.set(x, (m.get(x) || 0) + 1);
      return [...m].map(([x, k]) => (k > 1 ? x + ' ×' + k : x)).join(', ');
    };
    /** Подсказки для заказа: по размеру, массе, виду стекла и опциям (у группы — одна на все одинаковые). */
    function fillNotes(e) {
      const { w, h, kg, look } = e, notes = [];
      if (Math.min(w, h) < 250) notes.push({ t: 'warn', x: 'малый размер — уточните у поставщика' });
      if (Math.max(w, h) / Math.max(1, Math.min(w, h)) > 6) notes.push({ t: 'warn', x: 'узкий и длинный — риск трещины, лучше закалка' });
      if (e.area > 3) notes.push({ t: 'warn', x: 'крупный — стекло толще или закалка' });
      if (e.inSash && kg > 60) notes.push({ t: 'warn', x: 'тяжёлый для створки — усиленные петли' });
      else if (kg > 90) notes.push({ t: 'info', x: 'тяжёлый — ставить вдвоём' });
      if (look === 'lowe' || look === 'mf') notes.push({ t: 'info', x: 'покрытие — по маркировке на рамке' });
      if (look === 'triplex') notes.push({ t: 'info', x: 'безопасное стекло — отметить в заказе' });
      if (look === 'pattern' || look === 'frost') notes.push({ t: 'info', x: 'сторона рисунка — внутрь' });
      if (e.shape) notes.push({ t: 'warn', x: 'фигурный — нужен шаблон' });
      // опция стекла приходит кодом (tempered) или названием — показываем название из справочника
      for (const o of e.opts) notes.push({ t: 'opt', x: '+ ' + ((catalog.value.glass_options || []).find((g) => g.code === o)?.name || o) });
      return notes;
    }
    /**
     * Заполнения для заказа стекольщику: одинаковые (то же заполнение, размер, опции, форма — ключ как в «Закупке»: id:w×h:опции)
     * — одной строкой с количеством и списком ячеек. Стеклопакеты и сэндвич-панели — отдельно.
     * n — штук в ОДНОМ изделии (геометрия с сервера — на одно изделие); всего = n × qtyN.
     */
    const fillGroups = computed(() => {
      const map = new Map();
      for (const cell of result.value?.geometry?.cells || []) {
        const sashN = cell.sash?.n;
        (cell.parts || []).forEach((p, i) => {
          const g = p.glass;
          if (!g) return;
          const w = +g.w, h = +g.h;
          const opts = (g.opts || []).map(String).sort();
          const key = g.id + ':' + w + 'x' + h + ':' + opts.join('|') + ':' + (g.shape || '');
          if (!map.has(key)) {
            const { look, text } = aboutFill(g);
            map.set(key, { key, panel: g.kind === 'panel', look, formula: g.kind === 'panel' ? g.name : g.formula, thick: g.thickness, about: text,
              cut: fillSection(g, look), w, h, area: +g.area || 0, kg: +p.kg || 0, opts, shape: g.shape || '', n: 0, places: [], types: [], inSash: false, own: !!g.igu_own });
          }
          const e = map.get(key);
          const place = (sashN ? (isDoor(cell.type) ? 'Д' : 'С') + sashN : 'глух.') + (cell.parts.length > 1 ? '·' + (i + 1) : '');
          e.n++;
          if (sashN) e.inSash = true;
          e.places.push(place);
          e.types.push(place + ' — ' + (SASH_TYPES[cell.type] || 'глухая'));
        });
      }
      const rows = [...map.values()].map((e) => ({ ...e, notes: fillNotes(e), place: placeList(e.places), placeTitle: [...new Set(e.types)].join('\n') }));
      const bySize = (a, b) => String(a.formula).localeCompare(String(b.formula), 'ru') || (b.w * b.h - a.w * a.h) || (b.w - a.w);
      let no = 0;
      return [
        { k: 'glass', name: 'Стеклопакеты', rows: rows.filter((x) => !x.panel).sort(bySize) },
        { k: 'panel', name: 'Панели и ламбри', rows: rows.filter((x) => x.panel).sort(bySize) },
      ].filter((gr) => gr.rows.length).map((gr) => ({
        ...gr, rows: gr.rows.map((x) => ({ ...x, no: ++no })),
        n: gr.rows.reduce((a, x) => a + x.n, 0), area: gr.rows.reduce((a, x) => a + x.area * x.n, 0),
      }));
    });
    /** Итого на ОДНО изделие (в таблице умножается на qtyN): размеров, штук, м², кг. */
    const fillTotals = computed(() => {
      const all = fillGroups.value.flatMap((gr) => gr.rows);
      return { sizes: all.length, n: all.reduce((a, x) => a + x.n, 0), area: all.reduce((a, x) => a + x.area * x.n, 0), kg: all.reduce((a, x) => a + x.kg * x.n, 0) };
    });
    const vis = reactive((() => {
      const d = { aluBeads:true, moreDims: true, tpl: true, contact: true, articles: false, legend: true, breakdown: true, tips: false, tabs: { smart:true, passport:true, engineering:true, bom: true, hw: true, cuts: true, blank: true, glass: true, joints: true, mach: true } };
      try { const v = JSON.parse(localStorage.getItem('ctor.vis')) || {}; return { ...d, ...v, tabs: { ...d.tabs, ...(v.tabs || {}) } }; } catch { return d; }
    })());
    watch(vis, (v) => { try { localStorage.setItem('ctor.vis', JSON.stringify(v)); } catch { /* приватный режим */ } }, { deep: true });
    const pop = ref('');
    const closePop = () => { pop.value = ''; };
    // Чертёж гасит click (выбор ячеек), поэтому закрываем и по нажатию мыши вне окошка
    const closePopOutside = (e) => { if (pop.value && !e.target.closest?.('.bar-drop, .hw-picker, .stage__pops, .prod-add, .qc-seal, [data-seal-info]')) pop.value = ''; };
    onMounted(() => { document.addEventListener('click', closePop); document.addEventListener('pointerdown', closePopOutside, true); });
    onBeforeUnmount(() => { document.removeEventListener('click', closePop); document.removeEventListener('pointerdown', closePopOutside, true); });
    // Окно с таблицей: Esc — закрыть; при открытии страница под ним не листается
    const onSpecEsc = (e) => { if (e.key === 'Escape' && tab.value && !priceEdit.value && !e.defaultPrevented) tab.value = ''; };
    onMounted(() => window.addEventListener('keydown', onSpecEsc));
    onBeforeUnmount(() => { window.removeEventListener('keydown', onSpecEsc); document.documentElement.classList.remove('is-dlg'); });
    watch(tab, (v) => document.documentElement.classList.toggle('is-dlg', !!v));
    /** Вкладки деталей расчёта с короткими итогами — видно главное, не открывая. */
    const specTabs = computed(() => {
      const r = result.value;
      if (!r || dealer) return []; // дилеру спецификация, раскрой, соединения, фурнитура и стекло не показываются
      const fmt = (x, d = 1) => num(x, d);
      const parts = (r.geometry.cells || []).flatMap((x) => x.parts || []);
      const area = parts.reduce((a, x) => a + (+x.glass.area || 0), 0);
      const whips = (r.cuts || []).reduce((a, x) => a + (x.whips ?? x.bars.length), 0);
      const q = qtyN.value;
      const n = {
        bom: (tab.value==='bom'?bomScoped.value.length:r.bom.length) + ' поз.' + (can('cost') ? ' · ' + money(tab.value==='bom'?scopeCost.value:t.value.cost) : ''),
        hw: hwList.value.rows.length ? hwList.value.rows.length + ' наим. · ' + hwList.value.total + ' дет.' : '',
        cuts: whips ? whips + ' хлыст.' : '',
        blank: r.geometry ? 'задание в цех' : '',
        glass: parts.length ? (q > 1 ? parts.length * q + ' шт (' + parts.length + ' × ' + q + ' изд.)' : parts.length + ' шт') + ' · ' + fmt(area * q, 2) + ' м²' : '',
        joints: (r.joints || []).filter((x) => !x.code.startsWith('bar_')).length + ' видов',
        mach: r.machining?.pieces?.length ? r.machining.pieces.length + ' проф.' : '',
        smart: r.geometry?'Проверка и подбор':'',
        passport: r.geometry && r.bom ? 'Паспорт текущего изделия' : '',
        engineering: r.engineering ? 'Створки, ветер, теплопередача' : '',
      };
      // Число на кнопке — коротко (подробно — в подсказке и в окне)
      const cnt = {
        bom: r.bom.length, hw: hwList.value.rows.length, cuts: whips, glass: parts.length * q,
        joints: (r.joints || []).filter((x) => !x.code.startsWith('bar_')).length,
        mach: r.machining?.pieces?.length || 0,
      };
      return SPEC_TABS.filter((x) => vis.tabs[x.k] && n[x.k] !== '' && (!c.value.item || ['bom', 'cuts', 'glass', 'blank'].includes(x.k))).map((x) => ({ ...x, n: n[x.k], c: cnt[x.k] || '' }));
    });
    // ----- Предупреждения с элементом: красная подсветка и переход -----
    const priceJump=ref(null),issueSku=ref('');
    const bomReview=ref('');
    const reviewRefs=computed(()=>bomReview.value?reviewItems(bomReview.value,result.value):new Map());
    watch([tab,result],()=>{if(tab.value!=='bom'||!result.value)bomReview.value='';});
    const markedPart=b=>scopeNow.value==='one' && reviewRefs.value.has(reviewKey(b));
    watch(tab,v=>{if(v!=='hw')issueSku.value='';});
    function issueAction(w){
      const limit=result.value?.limit_settings?.[w]?.[0];
      if(limit && !['hardware','kit'].includes(limit[0]))return ['size','Изменить размеры'];
      if(needsReview(w)||padReview(w))return ['reviewBom','Показать в составе'];
      if(isAluSystem.value && !/верхнеподвесная|наружная фрамуга/i.test(w) && /HOPO|VITRUV|комплект.*(?:кг|AL)|фурнитур|петл|цапф|запор|ножниц/i.test(w) && !/цен[аыу]|прайс|стоимост/i.test(w))return ['aluKit','Проверить комплект AL'];
      if(/^Ручка\s+\d+/i.test(w))return ['hw','Проверить смещение ручки'];
      const joint=w.match(/\[(j:[\d.]*:\d+)\]/)?.[1];
      if(joint)return ['joint','Профиль и крепления',joint];
      if(/верхнеподвесная|наружная фрамуга/i.test(w))return ['awning','Открывание и ножницы',w.match(/Створка\s+(\d+)/)?.[1]];
      if(/соединител|стык блоков/i.test(w)){
        const j=result.value?.geometry?.connectors?.find(x=>w.includes(x.sku))||result.value?.geometry?.connectors?.[0];
        if(j)return ['joint','Исправить стык','j:'+j.path+':'+j.i];
      }
      if(can('catalog') && /Ламбри · укажите массу/i.test(w))return ['lambri','Указать массу ламбри'];
      if(/Не проставлены цены/i.test(w))return ['price','Заполнить в спецификации',{}];
      const sku=w.match(/цена\s+([^\s]+)\s+ориентировочна/i)?.[1];
      if(sku||/цен[аыу]|прайс|стоимост/i.test(w)){
        if(!can('cost'))return ['bom','Открыть состав'];
        const matches=(result.value?.bom||[]).filter(b=>sku?b.sku===sku:b.sku&&w.includes(b.sku));
        const b=matches.length===1?matches[0]:null;
        const t=b&&priceTarget(b);
        return ['price','Цена в спецификации '+(sku||b?.sku||''),{sku:sku||b?.sku,key:t?t.table+':'+t.id+':'+t.field:b?.src?.type==='hw_article'?'hw_articles:'+b.src.id+':price':''}];
      }
      if(/предел фрамуги|диаграмму применения|нет ножниц на выбранную ширину|нет среднего запора для этой высоты/i.test(w))return ['size','Проверить размеры створки'];
      if(/VHS|фурнитур|петл|цапф|ответн.*планк|запор|ножниц/i.test(w)){
        const code=w.match(/\bV[A-Z]+(?:-[A-Z0-9]+)+\b/)?.[0];
        return ['hw',code?'Проверить '+code:'Открыть фурнитуру',code];
      }
      if(/стеклопакет|штапик|заполнени/i.test(w)&&!orderLocked.value)return ['fill','Подобрать заполнение'];
      if(/добор|расширител|пилястр/i.test(w)&&!orderLocked.value)return ['addons','Проверить доборы'];
      if(/армирован/i.test(w)&&!isAluSystem.value&&!orderLocked.value)return ['glass','Выбрать армирование'];
      if(/уплотнител/i.test(w)&&!orderLocked.value)return ['seal','Проверить уплотнитель'];
      if(isFacadeSystem.value && lineMode.value && /укажите отметки стыков|стойка .*длиннее хлыста/i.test(w))return ['levels','Настроить стыки стоек'];
      if(isFacadeSystem.value && /длиннее хлыста/i.test(w)){
        if(lineMode.value && /стойка /i.test(w))return ['levels','Настроить стыки стоек'];
        return ['grid','Изменить сетку фасада'];
      }
      if(/раскро|хлыст/i.test(w))return ['cuts','Проверить раскрой'];
      if(/ширин|высот|габарит|размер|делени|зазор/i.test(w))return ['size','Открыть размеры'];
      return issueSel(w)!=null?['draw','Показать на чертеже']:['bom','Проверить состав'];
    }
    function facChoice(w){
      const a=result.value?.facade_choices?.[w];
      return a && a.system===curSys.value?.code && !c.value?.root?.join ? a : null;
    }
    const facNum=n=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:3});
    const facInfo=(o,j)=>['J '+facNum(j)+' см⁴',o.wall?'стенка '+facNum(o.wall)+' мм':'',o.kg?facNum(o.kg)+' кг/м':''].filter(Boolean).join(' · ');
    const checkRows=computed(()=>{
      const groups=new Map(),rows=[];
      for(const text of result.value?.warnings||[]){
        const choice=facChoice(text);
        const a=choice?.check && Array.isArray(choice.options)?choice:null;
        if(a && groups.has(a.group)){groups.get(a.group).messages.push(text);continue;}
        const row={text,a,messages:[text]};
        if(a)groups.set(a.group,row);
        rows.push(row);
      }
      return rows;
    });
    const reviewChoices=reactive({}),expandedChecks=reactive({});
    const reviewPick=a=>a.options.find(o=>o.sku===reviewChoices[a.group])||a.options[0];
    const issueCards=computed(()=>{
      const cards=[],same=new Map();
      for(const r of checkRows.value){
        const a=r.a;
        const id=a && !a.options.length && [a.system,a.role,a.from,a.check.j,a.check.source].join('|');
        if(id && same.has(id)){same.get(id).cases.push(r);continue;}
        const card={...r,cases:[r]};
        cards.push(card);
        if(id)same.set(id,card);
      }
      return cards;
    });
    const reviewAxes=computed(()=>new Set(panel.value==='issues' && isFacadeSystem.value ? facadeAxes(c.value)?.list.map(x=>x.key) : []));
    function reviewAxis(key){
      if(!reviewAxes.value.has(key)||orderLocked.value)return;
      showPanel('axes');chooseAxis(key);
    }
    function axisMessage(msg){
      return String(msg).replace(/^Ригель ([\d.,]+) мм длиннее хлыста/,'Ригель на оси Y = $1 мм длиннее хлыста').replace(/^Стойка ([\d.,]+) мм длиннее хлыста/,'Стойка на оси X = $1 мм длиннее хлыста');
    }
    function reviewGrid(){
      showPanel('size');
      nextTick(()=>workstation.value?.querySelector('.fg-builder')?.scrollIntoView({block:'center'}));
    }
    function facScope(a){
      if(a.system==='GF50-STD')return a.role==='frame'?'Все стойки изделия':'Все ригели изделия';
      return (a.role==='frame'?'Стойки по оси X ':'Ригели по оси Y ')+facNum(a.group.slice(1))+' мм';
    }
    function applyFacChoice(w,sku){
      const a=facChoice(w);
      const next=a?.options?.find(o=>o.sku===sku);
      if(!next||orderLocked.value||busy.value||stale.value||error.value)return;
      if(a.system==='GF50-STD'){
        if((c.value.extras.gf50_joint||'')!==a.joint)return;
        c.value.extras['gf50_'+a.role]=next.sku;
        if(a.role==='mullion'&&!a.joint)hint.value='Выберите соединение ригеля в каталоге Dora.';
      }else if(mqDesign.value && next.depth && axes.value.some(b=>b.axis_key===a.group && b.sku===a.from)){
        saveDesign('depth',{...design.value.depth,[a.group]:next.setting});
      }
    }
    function issueHelp(w){
      if(result.value?.limit_settings?.[w])return 'Откройте выделенный предел для сверки. Меняйте его только по каталогу производителя. После правки обновите расчёт.';
      if(/Предварительный порог/i.test(w))return 'Это контрольный порог Dora. Изменение настроек системы не отключает эту проверку.';
      if(/VHS:.*(предел|диаграмм)/i.test(w))return 'Это ограничение комплекта VHS. Проверьте подбор фурнитуры и размеры по фальцу.';
      if(/Петли выбраны отдельно/i.test(w))return 'Сверьте цвет петель с комплектом. Для разных цветов уточните цену у поставщика.';
      if(needsReview(w))return 'Статус «Ориентир». Сверьте код, единицу и цену с поставщиком. Исправьте расхождения и только после проверки выберите «Подтверждено» в колонке «Данные».';
      if(padReview(w))return 'Сверьте число точек, тип и толщину подкладок по листу 4-2. Ввод цены не подтверждает схему установки.';
      if(w.includes('[j:'))return 'Откройте именно этот стык. Общий размер сохранится, изменится размер крайнего блока.';
      if(w.includes('верхнеподвесная'))return 'Ручка снизу из помещения. Уточните монтажный зазор и допустимую массу по каталогу.';
      if(w.includes('Ламбри'))return 'Проверьте фактическую массу в карточке заполнения 24 мм.';
      if(/VKK-0[27]/.test(w))return 'Сравните форму основания планки с рамой по листу 107 VHS. Одной ширины паза недостаточно. Нажмите на фото детали для увеличения.';
      if(/Не проставлены цены/i.test(w))return 'Введите цену в спецификации. Выберите сохранение в справочник или только для изделия.';
      return solution(w);
    }
    async function fixIssue(w){
      const [target,,arg]=issueAction(w);
      if(target==='grid')return reviewGrid();
      if(target==='levels')return ctxLevels();
      if(target==='size')return showPanel('size');
      workstation.value.close();
      if(target==='reviewBom'){
        specScope.value='one';tab.value='bom';bomReview.value=w;
        await nextTick();
        document.querySelector('.spec-t--bom .review-hit')?.scrollIntoView({block:'center'});
        return;
      }
      if(target==='lambri'){window.open('/catalog/glass?group=lambri','_blank','noopener');return;}
      if(target==='joint')return openJointModal(arg);
      if(target==='awning'){
        const cell=result.value?.geometry.cells.find(x=>arg?+x.sash?.n===+arg:x.awning);
        return openCellModal(cell?.path??(targets.value[0]??''));
      }
      if(target==='price'){
        return showMissingPrice(arg?.sku);
      }
      if(target==='aluKit'){
        const n=w.match(/створка\s+(\d+)/i)?.[1];
        const cell=result.value?.geometry?.cells?.find(x=>x.sash && (!n||+x.sash.n===+n));
        if(cell){multi.value=[];return openCellModal(cell.path);}
        if(can('catalog')&&!dealer)return window.open('/catalog/hw_kits','_blank','noopener');
        tab.value='bom';return;
      }
      if(target==='hw'){
        const n=w.match(/(?:Створка|Ручка)\s+(\d+)/i)?.[1];
        const cell=result.value?.geometry.cells.find(x=>n?+x.sash?.n===+n:x.path===issueSel(w));
        if(cell?.sash)select(cell.path);
        issueSku.value=arg||'';hwView.value='asm';tab.value='hw';return;
      }
      if(target==='draw')return goIssue(w);
      if(target==='fill'){
        const sel=issueSel(w);
        if(sel!=null && result.value?.geometry.cells.some(x=>x.path===sel)){openCellModal(sel);return;}
await nextTick();document.querySelector('.qc-glazing .fsel__btn')?.click();return;}
      if(target==='seal'){sealDlg.value=true;return;}
      if(target==='addons'||target==='glass'){pop.value=target;return;}
      tab.value=target;
    }
    const issueIndex=computed(()=>{
      const first=new Map(),sel=new Set();
      for(const x of result.value?.issues||[]){
        if(!first.has(x.text))first.set(x.text,x.sel);
        if(!x.soft)sel.add(x.sel);
      }
      return {first,list:[...sel]};
    });
    const issueSel=text=>issueIndex.value.first.get(text)??null;
    const problemSels=computed(()=>issueIndex.value.list);
    function goIssue(text) {
      const sel = issueSel(text);
      if (sel === null) return;
      select(sel === 'frame' ? '*' : sel);
      document.querySelector('.drawing')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    // ----- Доборы и подоконник отдельного блока составного изделия -----
    const SIDE_NAMES = { bottom: 'снизу', top: 'сверху', left: 'слева', right: 'справа' };
    /**
     * Доборы и соединители, подходящие к системе изделия: общие (без бренда) и с тем же брендом и глубиной профиля.
     * Доборы своего бренда — первыми.
     */
    const curSystem = computed(() => (catalog.value?.systems || []).find((s) => +s.id === +c.value?.system_id) || null);
    const addonFits = (a) => jointFits(curSystem.value,a);
    const sysAddons = computed(() => (catalog.value?.addons || []).filter(addonFits).sort((x, y) => (!!y.fit_brand - !!x.fit_brand)));
    /** Доборы (не соединители): подставочный, расширители и т.п. */
    const plainAddons = computed(() => sysAddons.value.filter((a) => !a.conn_kind));
    const aluAddons = computed(() => plainAddons.value.length > 0);
    const addonOpts=()=>plainAddons.value;
    const addonArt=row=>plainAddons.value.find(a=>+a.id===+row.article_id);
    const steelOn=(row,art)=>!!(row?.steel ?? art?.metal?.default);
    const blockAddons = computed(() => (selBlock.value ? (c.value.addons || []).map((a, i) => ({ a, i })).filter((x) => x.a.unit === selBlock.value.path) : []));
    /** Профиль добора по виду: свой бренд первым; подставочный / расширитель — с «добавкой к габариту» (без неё размер и чертёж не меняются). */
    function pickAddon(kind) {
      const list = plainAddons.value;
      const re = kind === 'stand' ? /подстав|донн/i : kind === 'exp' ? /расшир/i : null;
      if (!re) return list.find((a) => !/подстав|донн|расшир/i.test(a.name)) || list[0];
      return list.find((a) => re.test(a.name) && +a.addon_size > 0) || list.find((a) => re.test(a.name)) || list[0];
    }
    function addBlockAddon(side) {
      const art = pickAddon(side === 'bottom' ? 'stand' : 'exp');
      if (!art || !selBlock.value) return;
      c.value.addons = [...(c.value.addons || []), { side, article_id: art.id, unit: selBlock.value.path }];
    }
    function removeBlockAddon(i) {
      c.value.addons = (c.value.addons || []).filter((_, k) => k !== i);
    }
    const blockSill = computed(() => (selBlock.value && (c.value.extras?.unit_sills || []).find((u) => u.unit === selBlock.value.path)) || {});
    function setBlockSill(key, v) {
      if (!selBlock.value) return;
      c.value.extras ??= {};
      const list = [...(c.value.extras.unit_sills || [])];
      let u = list.find((x) => x.unit === selBlock.value.path);
      if (!u) { u = { unit: selBlock.value.path }; list.push(u); }
      u[key] = Math.max(0, Math.round(+v || 0));
      c.value.extras.unit_sills = list.filter((x) => x.sill_depth || x.drip_depth);
    }

    /** Какой рисунок у добора в списке: подставочный, расширитель или другой — по названию артикула. */
    function addonPic(a) {
      const n = String((catalog.value?.addons || []).find((x) => x.id === a.article_id)?.name || '');
      return /подстав|донн/i.test(n) ? 'stand' : /расшир/i.test(n) ? 'exp' : 'other';
    }
    // ----- Добавление доборов: стороны (несколько сразу) и куда — всё изделие или блок составного изделия -----
    const ADD_SIDES = [{ k: 'top', t: 'Сверху' }, { k: 'left', t: 'Слева' }, { k: 'right', t: 'Справа' }, { k: 'bottom', t: 'Снизу' }];
    const KIND_SIDE = { stand: 'bottom', exp: 'top', other: 'right' };
    const addSides = ref([]);
    const addTo = ref('');
    /** Блоки составного изделия (рамы) — для «Куда»; у изделия из одной рамы список пуст. */
    const addonUnits = computed(() => {
      const fr = result.value?.geometry?.frames || [];
      return fr.length > 1 ? fr.map((f, i) => ({ path: f.path, n: i + 1, w: Math.round(f.w), h: Math.round(f.h) })) : [];
    });
    const addSidesShort = computed(() => addSides.value.map((s) => SIDE_NAMES[s]).join(', '));
    const addSidesText = computed(() => {
      const u = addonUnits.value.find((x) => x.path === addTo.value);
      return (addSides.value.length ? 'Расширитель и другой добор встанут ' + addSidesShort.value
        : 'Отметьте стороны на схеме. Без отметок расширитель — сверху, другой — справа')
        + (u ? ', только блок ' + u.n : '') + '. Подставочный — снизу.';
    });
    function toggleAddSide(sd) {
      addSides.value = addSides.value.includes(sd) ? addSides.value.filter((x) => x !== sd) : [...addSides.value, sd];
    }
    /** Куда встанет новый добор этого вида: подставочный — снизу, остальные — на отмеченные стороны (без отметок — по виду). */
    const sidesFor = (kind) => (kind === 'stand' ? ['bottom'] : (addSides.value.length ? addSides.value : [KIND_SIDE[kind]]));
    function addAddon(kind) {
      const art = pickAddon(kind);
      if (!art) return;
      const sides = sidesFor(kind);
      const unit = addonUnits.value.some((u) => u.path === addTo.value) ? addTo.value : null;
      c.value.addons = [...(c.value.addons || []), ...sides.map((side) => (unit !== null ? { side, article_id: art.id, unit } : { side, article_id: art.id }))];
    }
    /** Строка добора: всё изделие или блок. */
    function setAddonUnit(a, v) {
      if (v === '') delete a.unit; else a.unit = v;
    }
    // ----- Схема в «Доборы и пилястры»: изделие (блоки, импосты), доборы полосами на своих сторонах с подписью,
    //       пилястры по линии импостов; кнопки сторон у краёв; «сюда встанет» — пунктиром цвета темы -----
    const ADDON_TAGS = { stand: 'Подставочный', exp: 'Расширитель', other: 'Другой добор' };
    const sideHover = ref('');
    const addHover = ref('');
    const addonMap = computed(() => {
      const VW = 252, VH = 172, BW = 70, BWH = 80, BH = 24, GH = 8, GAP = 3, FR = 5;
      const g = result.value?.geometry;
      const W = +g?.width || +c.value?.width || 1000, H = +g?.height || +c.value?.height || 1000;
      const cat = catalog.value?.addons || [];
      const frames = (g?.frames || []).length > 1 ? g.frames : [];
      const units = new Map(frames.map((f, i) => [f.path, { x: +f.x, y: +f.y, w: +f.w, h: +f.h, n: i + 1 }]));
      const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      // Доборы: вид, толщина полосы (примерно по «добавке к габариту», не тоньше 10 px), подписи от длинной к короткой
      const items = [];
      for (const a of c.value?.addons || []) {
        if (!['top', 'bottom', 'left', 'right'].includes(a.side)) continue;
        if (a.unit != null && !units.has(a.unit)) continue;        // блока уже нет — расчёт его не рисует
        const art = cat.find((x) => +x.id === +a.article_id);
        const size = +art?.addon_size || 0, kind = addonPic(a);
        // «Другой»: первое слово названия без бренда (ПРОПЛЕКС …) — первое слово со строчными буквами
        let nm = String(art?.name || '').trim();
        const brand = String(art?.fit_brand || '').trim();
        if (brand && nm.toLowerCase().startsWith(brand.toLowerCase() + ' ')) nm = nm.slice(brand.length + 1);
        const word = kind === 'stand' ? 'подставочный' : kind === 'exp' ? 'расширитель' : (nm.split(/[\s(«,]+/).find((w) => /[a-zа-яё]/.test(w)) || 'добор').toLowerCase();
        const short = kind === 'stand' ? 'подст.' : kind === 'exp' ? 'расш.' : word.length > 6 ? word.slice(0, 5) + '.' : word;
        items.push({ side: a.side, unit: a.unit ?? null, kind, size, name: art?.name || '',
          t: size > 0 ? Math.min(18, Math.max(10, 8 + size * 0.08)) : 9,
          labels: size > 0 ? [word + ' ' + size, short + ' ' + size, String(size)] : [word, short] });
      }
      // Стопки полос: у блока — от его рамы; у всего изделия — снаружи стопок блоков, стоящих на том же краю изделия
      const SIDES4 = ['top', 'bottom', 'left', 'right'];
      const stackOf = (u, sd, flat) => items.filter((x) => x.unit === u && x.side === sd && (flat === undefined || (x.size <= 0) === flat)).reduce((acc, x) => acc + x.t, 0);
      const fl = [...units.values()];
      const ex = fl.length ? { left: Math.min(...fl.map((f) => f.x)), top: Math.min(...fl.map((f) => f.y)),
        right: Math.max(...fl.map((f) => f.x + f.w)), bottom: Math.max(...fl.map((f) => f.y + f.h)) } : null;
      const onEdge = (f, sd) => (sd === 'left' ? f.x - ex.left : sd === 'top' ? f.y - ex.top : sd === 'right' ? ex.right - f.x - f.w : ex.bottom - f.y - f.h) < 1;
      // «Сюда встанет»: при наведении на «+ Подставочный / Расширитель» (с добавкой к габариту) — между такими полосами и нулевыми (нащельник),
      // как поставит расчёт; нулевые на эти стороны на время наведения сдвигаются наружу
      const target = units.has(addTo.value) ? addTo.value : null;
      const hovKind = addHover.value && addHover.value !== 'pil' ? addHover.value : '';
      const hovSized = !!hovKind && +pickAddon(hovKind)?.addon_size > 0;
      const ghosts = hovKind ? sidesFor(hovKind) : [...new Set([...addSides.value, ...(sideHover.value ? [sideHover.value] : [])])];
      const tk = (target ?? '*') + '|';
      const shift = new Set(hovSized ? ghosts.filter((sd) => stackOf(target, sd, true) > 0).map((sd) => tk + sd) : []);
      // full — внешний край стопки (sh — с местом под «сюда встанет»: у блока «Куда» стопка изделия отходит наружу,
      // нулевые на время наведения сдвигаются), base — откуда стопка начинается
      const gx = (u, sd) => ((u != null && u === target && ghosts.includes(sd)) || shift.has((u ?? '*') + '|' + sd) ? GH : 0);
      const full = (u, sd, sh = true) => base(u, sd, sh) + stackOf(u, sd) + (sh ? gx(u, sd) : 0);
      const base = (u, sd, sh = true) => (u != null || !ex ? 0 : Math.max(0, ...[...units].filter(([, f]) => onEdge(f, sd)).map(([p]) => full(p, sd, sh))));
      // Поля под полосы, «сюда встанет» и кнопки — по самой толстой стопке у края изделия
      // (без сдвига: место под «сюда встанет» уже оставлено — схема при наведении не прыгает)
      const st = Object.fromEntries(SIDES4.map((sd) => [sd, Math.max(full(null, sd, false), ...[...units.keys()].map((p) => full(p, sd, false)))]));
      const rT = BH + GAP + GH + st.top + 2, rB = BH + GAP + GH + st.bottom + 2, rL = BW + GAP + GH + st.left + 2, rR = BW + GAP + GH + st.right + 2;
      const aw = Math.max(40, VW - rL - rR), ah = Math.max(30, VH - rT - rB);
      const k0 = Math.min(aw / W, ah / H);
      const dw = Math.max(W * k0, Math.min(aw, 84)), dh = Math.max(H * k0, Math.min(ah, 56));
      const x0 = rL + (aw - dw) / 2, y0 = rT + (ah - dh) / 2, sx = dw / W, sy = dh / H;
      const r1 = (v) => Math.round(v * 10) / 10;
      const X = (v) => r1(x0 + v * sx), Y = (v) => r1(y0 + v * sy);
      const box = (u) => (u == null ? { x: x0, y: y0, w: dw, h: dh } : (() => { const f = units.get(u); return { x: X(f.x), y: Y(f.y), w: r1(f.w * sx), h: r1(f.h * sy) }; })());
      const rect = (x, y, w, h, cls, extra = '') => '<rect class="' + cls + '" x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(Math.max(0, w)) + '" height="' + r1(Math.max(0, h)) + '"' + extra;
      const text = (x, y, t, cls, rot) => '<text class="' + cls + '" x="' + r1(x) + '" y="' + r1(y) + '"' + (rot ? ' transform="rotate(-90 ' + r1(x) + ' ' + r1(y) + ')"' : '') + '>' + esc(t) + '</text>';
      let svg = '';
      // Щелчок у края схемы (по полосам и «сюда встанет» тоже) — та же отметка стороны, что и кнопкой
      const hit = { top: [x0, y0 - st.top - GH - GAP, dw, st.top + GH + GAP + FR], bottom: [x0, y0 + dh - FR, dw, st.bottom + GH + GAP + FR],
        left: [x0 - st.left - GH - GAP, y0, st.left + GH + GAP + FR, dh], right: [x0 + dw - FR, y0, st.right + GH + GAP + FR, dh] };
      for (const sd of SIDES4) svg += rect(...hit[sd], 'am-hit', ' data-side="' + sd + '"/>');
      // Рамы: изделие или блоки составного изделия (блок «Куда» — цветом темы)
      const frameSvg = (b, cls) => rect(b.x, b.y, b.w, b.h, 'am-frame' + cls, ' rx="1.5"/>') + rect(b.x + FR, b.y + FR, b.w - 2 * FR, b.h - 2 * FR, 'am-glass', '/>');
      if (frames.length) for (const path of units.keys()) svg += frameSvg(box(path), path === target ? ' is-target' : '');
      else svg += frameSvg(box(null), '');
      // Импосты рамы
      for (const m of g?.mullions || []) {
        if (m.path === undefined || m.inner) continue;
        svg += m.dir === 'v'
          ? rect(X(m.x1) - 1.6, Math.min(Y(m.y1), Y(m.y2)), 3.2, Math.abs(Y(m.y2) - Y(m.y1)), 'am-mull', '/>')
          : rect(Math.min(X(m.x1), X(m.x2)), Y(m.y1) - 1.6, Math.abs(X(m.x2) - X(m.x1)), 3.2, 'am-mull', '/>');
      }
      // Пилястры — по линии импостов от края до края; рекомендованные — пунктиром; «сюда встанет» — при наведении на «+ Пилястра».
      // Сначала все полосы, потом подписи — в самом длинном куске между поперечными пилястрами (поперечная полоса их не закрывает)
      const pils = [];
      for (const row of mullionList.value) {
        if (row.pil) pils.push([row, 'am-pil', 'Пилястра: ' + row.label + ', ' + row.len + ' мм']);
        else if (row.warn) pils.push([row, 'am-rec', 'Рекомендуется пилястра: ' + row.label]);
      }
      if (addHover.value === 'pil') { const row = pilTarget(); if (row) pils.push([row, 'am-ghost', 'Сюда встанет пилястра']); }
      for (const [row, cls, label] of pils) {
        svg += row.dir === 'v'
          ? rect(X(row.axis) - 3.5, y0 - 3, 7, dh + 6, cls, ' rx="1.5"><title>' + esc(label) + '</title></rect>')
          : rect(x0 - 3, Y(row.axis) - 3.5, dw + 6, 7, cls, ' rx="1.5"><title>' + esc(label) + '</title></rect>');
      }
      const longest = (from, to, cuts) => {
        const pts = [from, ...cuts.filter((v) => v > from && v < to).sort((p1, p2) => p1 - p2), to];
        let best = [from, from];
        for (let i = 1; i < pts.length; i++) if (pts[i] - pts[i - 1] > best[1] - best[0]) best = [pts[i - 1], pts[i]];
        return best;
      };
      for (const [row, cls] of pils) {
        if (cls !== 'am-pil') continue;
        const cross = pils.filter(([r]) => r.dir !== row.dir).map(([r]) => (r.dir === 'v' ? X(r.axis) : Y(r.axis)));
        if (row.dir === 'v') {
          const [s0, s1] = longest(y0, y0 + dh, cross);
          if (s1 - s0 > 52) svg += text(X(row.axis) + 10, (s0 + s1) / 2, 'пилястра', 'am-t am-t--pil', true);
        } else {
          const [s0, s1] = longest(x0, x0 + dw, cross);
          if (s1 - s0 > 52) svg += text((s0 + s1) / 2, Y(row.axis) - 9, 'пилястра', 'am-t am-t--pil');
        }
      }
      // Доборы: полосы наружу от рамы (изделия или блока), друг за другом, как в расчёте; бока — во всю высоту с верхом и низом
      const off = {}, shifted = new Set();
      const band = (b, u, sd, o, t) => {
        const tt = full(u, 'top'), tb = full(u, 'bottom');
        return sd === 'top' ? [b.x, b.y - o - t, b.w, t] : sd === 'bottom' ? [b.x, b.y + b.h + o, b.w, t]
          : sd === 'left' ? [b.x - o - t, b.y - tt, t, b.h + tt + tb] : [b.x + b.w + o, b.y - tt, t, b.h + tt + tb];
      };
      // Подставочные и с «добавкой» — ближе к раме, нулевые (нащельник) — снаружи (как в расчёте)
      const order = items.map((x, i) => [x, i]).sort((p1, p2) => ((p1[0].size <= 0) - (p2[0].size <= 0)) || p1[1] - p2[1]).map((p1) => p1[0]);
      for (const it of order) {
        const key = (it.unit ?? '*') + '|' + it.side;
        let o = off[key] ?? base(it.unit, it.side);
        if (it.size <= 0 && shift.has(key) && !shifted.has(key)) { o += GH; shifted.add(key); }
        const [x, y, w, h] = band(box(it.unit), it.unit, it.side, o, it.t);
        off[key] = o + it.t;
        svg += rect(x, y, w, h, 'am-bar am-bar--' + it.kind + (it.size <= 0 ? ' am-bar--flat' : ''), ' rx="1.5" data-side="' + it.side + '"><title>' + esc(it.name + (it.size > 0 ? ' · +' + it.size + ' мм к габариту' : ' · габарит не меняет')) + '</title></rect>');
        // Полоса блока между блоками (не на краю изделия) — подпись ниже середины, чтобы не сойтись с «Блок N»
        const vert = it.side === 'left' || it.side === 'right', mid = vert && it.unit != null && !onEdge(units.get(it.unit), it.side);
        const len = mid ? h * 0.72 - 6 : (vert ? h : w) - 6;
        const lab = it.labels.find((l) => l.length * 4.9 <= len);
        if (lab) svg += text(x + w / 2, mid ? y + h * 0.64 : y + h / 2, lab, 'am-t', vert);
      }
      // «Сюда встанет»: отмеченные стороны (наведённая — светлее), при наведении на «+ …» — стороны этого добора
      const tb = box(target);
      for (const sd of ghosts) {
        const o = base(target, sd) + (hovSized ? stackOf(target, sd, false) : stackOf(target, sd)) + 1;
        const [x, y, w, h] = band(tb, target, sd, o, GH - 1);
        svg += rect(x, y, w, h, 'am-ghost' + (addSides.value.includes(sd) || addHover.value ? '' : ' am-ghost--hint'), ' rx="1.5" data-side="' + sd + '"/>');
      }
      // Подписи блоков — поверх полос, в верхней части блока (полоса между блоками их не закрывает)
      if (frames.length) for (const [path, f] of units) { const b = box(path); svg += text(b.x + b.w / 2, b.y + b.h * 0.28, 'Блок ' + f.n, 'am-blk' + (path === target ? ' is-target' : '')); }
      // Кнопки сторон — вплотную к полосам
      const cx = x0 + dw / 2, cy = y0 + dh / 2;
      const pos = {
        top: [cx - BWH / 2, y0 - st.top - GH - GAP - BH, BWH], bottom: [cx - BWH / 2, y0 + dh + st.bottom + GH + GAP, BWH],
        left: [x0 - st.left - GH - GAP - BW, cy - BH / 2, BW], right: [x0 + dw + st.right + GH + GAP, cy - BH / 2, BW],
      };
      const btns = ADD_SIDES.map((sd) => {
        const [l, t, w] = pos[sd.k];
        return { ...sd, style: { left: r1(Math.max(0, Math.min(VW - w, l))) + 'px', top: r1(Math.max(0, Math.min(VH - BH, t))) + 'px', width: w + 'px', height: BH + 'px' } };
      });
      return { btns, svg: '<svg viewBox="0 0 ' + VW + ' ' + VH + '" width="' + VW + '" height="' + VH + '" class="am" aria-hidden="true">' + svg + '</svg>' };
    });
    /** Щелчок по полосе у края схемы — отметить / снять сторону. */
    function onMapClick(e) {
      const sd = e.target?.closest?.('[data-side]')?.getAttribute('data-side');
      if (sd) toggleAddSide(sd);
    }

    /** Выбрали дверной тип в оконной системе — переключаем на дверную систему и ставим порог. */
    function onTypeChange() {
      if (!selNode.value) return;
      if (isDoor(selNode.value.sash) && !isDoorSystem.value) {
        const door = catalog.value.systems.find((s) => s.id === catalog.value.settings.default_door_system_id) || catalog.value.systems.find((s) => s.kind === 'door');
        if (door) {
          c.value.system_id = door.id;
          c.value.extras.threshold ??= 'alu';
          if (!c.value.extras.threshold) c.value.extras.threshold = 'alu';
        }
      }
      if (isDoor(selNode.value.sash)) {delete selNode.value.mosquito;delete selNode.value.no_net;}
      if (selNode.value.sash === 'fixed') delete selNode.value.inner;
    }

    function addInner(dir) {
      selNode.value.inner = { split: dir, sizes: [0, dir === 'h' ? 700 : 0], children: [{}, {}] };
      if (dir === 'v') selNode.value.inner.sizes = [];
    }
    const innerLabel = (i) => {
      const n = selNode.value.inner.children.length;
      return selNode.value.inner.split === 'h' ? (i === 0 ? 'Верх' : i === n - 1 ? 'Низ' : `Часть ${i + 1}`) : (i === 0 ? 'Лево' : i === n - 1 ? 'Право' : `Часть ${i + 1}`);
    };
    function setInner(i, value) {
      const inner = selNode.value.inner;
      const sizes = inner.children.map((_, k) => +(inner.sizes?.[k] || 0));
      sizes[i] = Math.max(0, Math.round(+value || 0));
      if (!sizes.includes(0)) sizes[i === sizes.length - 1 ? 0 : sizes.length - 1] = 0; // одна часть всегда «авто»
      inner.sizes = sizes;
    }

    const sizeText=reactive({width:null,height:null}),sizeNote=ref('');
    function commitSize(k){
      if(sizeText[k]===null)return;
      const v=+sizeText[k], max=mqDesign.value?20000:6000;
      sizeText[k]=null;
      sizeNote.value=Number.isInteger(v)&&v>=300&&v<=max?'':(k==='height'?'Высота':'Ширина')+' '+v+' мм не принята. Допустимы целые значения 300–'+max+' мм. Оставлено '+c.value[k]+' мм.';
      if(!sizeNote.value)setSize(k,v);
    }
    function setSize(key, value) {
      const v = Math.round(+value);
      if (!(v >= 300 && v <= (mqDesign.value ? 20000 : 6000))) return;
      if (mqDesign.value && key==='height' && v>6000 && !design.value.levels) {
        grid.note='Введите отметки стыков от низа по проекту и проверьте раскрой.';
      }
      const kx = key === 'width' ? v / c.value.width : 1;
      const ky = key === 'height' ? v / c.value.height : 1;
      rescale(c.value.root, kx, ky);
      c.value[key] = v;
    }

    function spanOf(path) {
      const r = layout(c.value.root, c.value.width, c.value.height)[path];
      return r;
    }

    /** Разделить импостами: все выбранные ячейки сразу (каждую — поровну на n частей), иначе — текущую. */
    /** Угол / вершина фигурного изделия перетащены на чертеже. */
    function onShapeDrag({ key, x, y }) {
      const sh = c.value.shape;
      if (!sh) return;
      const H = c.value.height, W = c.value.width;
      if (key === 'tl') { sh.xl = Math.round(x); sh.hl = Math.round(H - y); }
      else if (key === 'tr') { sh.xr = Math.round(x); sh.hr = Math.round(H - y); }
      else if (key === 'apex') {
        sh.apex = Math.round((x / W) * 1000) / 1000;
        if (y) setSize('height', Math.round(H - y));
      } else if (key === 'spring') sh.rise = Math.round(y);
    }
    /** Деление импостом — две кнопки: вертикальный и горизонтальный (ещё части — «＋», фрамуги — делением частей). */
    const SPLITS = [
      { k: 'v2', l: 'Вертикально', t: 'Вертикальный импост: две части по ширине', p: { kind: 'grid', cols: 2, rows: 1 }, ico: splitIcon('v', 2) },
      { k: 'h2', l: 'Горизонтально', t: 'Горизонтальный импост: две части по высоте', p: { kind: 'grid', cols: 1, rows: 2 }, ico: splitIcon('h', 2) },
    ];
    function doSplit(dir, n) { applySplit(dir === 'v' ? { kind: 'grid', cols: n, rows: 1 } : { kind: 'grid', cols: 1, rows: n }); }
    /**
     * Деление ячейки (или всех выбранных) по готовой схеме (кнопки «Импосты» в панели справа):
     * сетка столбцов × рядов, фрамуга сверху / снизу, Т (фрамуга над двумя), ⊥ (две над одной).
     */
    function applySplit(p) {
      hint.value = '';
      const list = targets.value.length ? [...targets.value] : [selected.value];
      const sub = (path, i) => (path === '' ? '' : path + '.') + i;
      const cut = (path, dir, n) => { const r = spanOf(path); if (r) c.value.root = splitCell(c.value.root, path, dir, n, dir === 'v' ? r.w : r.h); };
      // Проверка до деления: иначе изделие не рассчитается (световой проём < 120 мм)
      const MIN = 230;
      const fanOf = (h) => Math.min(Math.round(h / 2), Math.max(300, Math.round(h * 0.3)));
      for (const path of list) {
        const r = spanOf(path);
        if (!r) continue;
        const w = p.kind === 'grid' ? r.w / p.cols : (p.kind === 'T' || p.kind === 'iT' ? r.w / 2 : r.w);
        const h = p.kind === 'grid' ? r.h / p.rows : Math.min(fanOf(r.h), r.h - fanOf(r.h));
        if (Math.min(w, h) < MIN) {
          hint.value = `Слишком мелко: часть получится ${Math.round(Math.min(w, h))} мм, а нужно не меньше ${MIN} мм. Выберите меньше делений.`;
          return;
        }
      }
      for (const path of list) {
        const r = spanOf(path);
        if (!r) continue;
        if (p.kind === 'grid') {
          if (p.cols > 1) cut(path, 'v', p.cols);
          if (p.rows > 1) {
            if (p.cols > 1) for (let i = 0; i < p.cols; i++) cut(sub(path, i), 'h', p.rows);
            else cut(path, 'h', p.rows);
          }
          continue;
        }
        // Фрамуга — треть высоты, но не меньше 300 мм и не больше половины
        const fan = Math.min(Math.round(r.h / 2), Math.max(300, Math.round(r.h * 0.3)));
        cut(path, 'h', 2);
        const node = getNode(c.value.root, path);
        const small = p.kind === 'top' || p.kind === 'T';
        node.sizes = small ? [fan, r.h - fan] : [r.h - fan, fan];
        // Створка остаётся в большой части, фрамуга — глухая (её можно сделать откидной)
        if (small) [node.children[0].sash, node.children[1].sash] = ['fixed', node.children[0].sash];
        if (p.kind === 'T') cut(sub(path, 1), 'v', 2);
        if (p.kind === 'iT') cut(sub(path, 0), 'v', 2);
      }
      selected.value = sub(list[0], 0);
      multi.value = list.length > 1 ? list.map((x) => sub(x, 0)) : [];
      cellModal.value = false;
    }
    /** Ещё одна часть в том же делении (ещё один импост), все части — поровну. */
    function addPart(node) {
      hint.value = '';
      if (!node?.split || node.join) return;
      const each = node.sizes.reduce((a, b) => a + b, 0) / (node.children.length + 1);
      if (each < 230) { hint.value = `Ещё один импост не поместится: части будут по ${Math.round(each)} мм, нужно не меньше 230 мм.`; return; }
      const last = node.children[node.children.length - 1];
      node.children.push({ sash: 'fixed', ...(last && !last.split && last.glass_id ? { glass_id: last.glass_id } : {}) });
      equalizeParts(node, node.sizes.reduce((a, b) => a + b, 0));
    }
    /** Все части деления — одинаковые (последняя добирает остаток). */
    /** Все части деления — одинаковые (последняя добирает остаток). Уже одинаковые — подсказка, а не «тишина». */
    function equalizeParts(node, total = node?.sizes?.reduce((a, b) => a + b, 0)) {
      if (!node?.split || node.join || !total) return;
      const n = node.children.length, base = Math.round(total / n);
      if (base < 150) { error.value = 'Часть конструкции не может быть меньше 150 мм'; return; }
      const next = Array.from({ length: n }, (_, i) => (i < n - 1 ? base : total - base * (n - 1)));
      if (next.length === node.sizes.length && next.every((v, i) => Math.abs(v - node.sizes[i]) < 0.5)) { hint.value = 'Части уже одинаковые: ' + next.join(' / ') + ' мм'; return; }
      error.value = '';
      node.sizes = next;
    }

    function doMerge() {
      const pp = parentPath(selected.value);
      c.value.root = mergeParent(c.value.root, selected.value);
      selected.value = pp;
    }

    // ---------- Импосты: перетаскивание, положение, удаление ----------
    /** Границы, между которыми ходит импост: начало его части и конец следующей (в координатах изделия). */
    function mullionLimits(m) {
      const rects = layout(c.value.root, c.value.width, c.value.height);
      const node = getNode(c.value.root, m.path);
      const r = rects[m.path];
      if (!node?.split || !r) return null;
      const s = node.sizes;
      const start = (node.split === 'v' ? r.x : r.y) + s.slice(0, m.i).reduce((a, b) => a + b, 0);
      return { a: start, b: start + s[m.i] + s[m.i + 1] };
    }
    function moveMullion(path, i, delta) {
      const node = getNode(c.value.root, path);
      if (!node?.split || i + 1 >= (node.sizes?.length || 0)) return false; // импост уже убрали, а на чертеже он ещё нарисован
      const s = [...node.sizes];
      if (s[i] + delta < 150 || s[i + 1] - delta < 150) { error.value = 'Часть конструкции не может быть меньше 150 мм'; return false; }
      s[i] += delta; s[i + 1] -= delta;
      node.sizes = s;
      return true;
    }
    function onMoveMullion({ path, i, delta }) {
      error.value = '';
      const key = `m:${path}:${i}`;
      if (multiM.value.length > 1 && multiM.value.includes(key)) {
        const dir = barOf(key)?.m.dir;
        moveMany(selMullions.value.filter((x) => x.m.dir === dir).map((x) => [x, delta]));
        return;
      }
      if (moveMullion(path, i, delta)) selected.value = key;
    }
    /** Импост по ключу: рамы (m:путь:номер) или в створке (im:путь:номер) → { key, m, node, inner?, cell? }. */
    function barOf(k) {
      const g = result.value?.geometry;
      if (!g) return null;
      const im = /^im:(.*):(\d+)$/.exec(String(k));
      if (im) {
        const cell = g.cells.find((x) => x.path === im[1]), m = cell?.inner_mullions?.[+im[2]];
        return m ? { key: String(k), m, node: getNode(c.value.root, im[1]), inner: { path: im[1], i: +im[2] }, cell } : null;
      }
      const m = g.mullions.find((x) => `m:${x.path}:${x.i}` === k);
      return m ? { key: String(k), m, node: getNode(c.value.root, m.path) } : null;
    }
    /** Части заполнения створки по фактическим границам: от кромки заполнения до осей импостов в ней. */
    function innerSizes(cell, node) {
      const v = node.inner.split === 'v', gz = cell.glazing;
      const pts = [v ? gz.x : gz.y, ...cell.inner_mullions.map((m) => (v ? m.x1 : m.y1)), v ? gz.x + gz.w : gz.y + gz.h];
      return pts.slice(1).map((p, k) => p - pts[k]);
    }
    /** Размеры двух частей по сторонам импоста (для списка выбранных). */
    const barParts = (x) => { const s = x.inner ? (x.node?.inner && x.cell?.glazing ? innerSizes(x.cell, x.node) : []) : x.node.sizes || []; const i = x.inner ? x.inner.i : x.m.i; return { s1: s[i] ?? 0, s2: s[i + 1] ?? 0 }; };
    /** Выбранные вместе импосты — рамы и в створках: [{ key, m, node, inner? }]. */
    const selMullions = computed(() => {
      if (multiM.value.length < 2 || !result.value) return [];
      return multiM.value.map(barOf).filter((x) => x && x.node);
    });
    /**
     * Сдвинуть несколько импостов (каждый — на свой сдвиг): рамы — деление секций, в створках — части заполнения.
     * Если хоть одна часть станет меньше допустимой (150 мм у рамы, 100 мм в створке) — ничего не меняется.
     */
    function moveMany(list) {
      if(orderLocked.value || (isFacadeSystem.value && !dragAllowed.value))return false;
      const frame=list.filter(([x])=>!x.inner), inner=list.filter(([x])=>x.inner);
      const {changes=[],error:reason}=frame.length?planMullionMoves(c.value.root,c.value.width,c.value.height,frame):{};
      if(reason){error.value=reason;return false;}
      const cells=new Map();
      for(const [x,d] of inner){
        if(!x.node?.inner || !x.cell?.glazing || !Number.isFinite(d))continue;
        const sizes=cells.get(x.node) || innerSizes(x.cell,x.node);
        sizes[x.inner.i]+=d;sizes[x.inner.i+1]-=d;
        cells.set(x.node,sizes);
      }
      for(const s of cells.values())if(s.some(v=>!(v>=100))){error.value='Часть заполнения не может быть меньше 100 мм — импосты не сдвинуты';return false;}
      for(const [path,sizes] of changes)getNode(c.value.root,path).sizes=sizes;
      for(const [node,s] of cells)node.inner.sizes=s.map(v=>Math.round(v));
      error.value='';
      return true;
    }
    /** Размер на чертеже сдвигает сразу несколько импостов: в створках (inner) и рамы на одной оси (axis). */
    function onMoveBars(p) {
      const g = result.value?.geometry, list = [];
      if (!g) return;
      for (const n of p.inner || []) { const x = barOf(`im:${n.path}:${n.i}`); if (x) list.push([x, n.delta]); }
      if (p.axis) for (const m of g.mullions) {
        if (m.path !== undefined && !m.inner && m.dir === p.axis.dir && Math.round(m.dir === 'v' ? m.x1 : m.y1) === Math.round(p.axis.at)) list.push([{ key: `m:${m.path}:${m.i}`, m, node: getNode(c.value.root, m.path) }, p.axis.delta]);
      }
      if (list.length) moveMany(list);
    }
    /**
     * Размер створки на чертеже: меняется её секция в ближайшем делении этого направления (остаток — соседней части, как у
     * размеров цепочки); делений нет — створка во весь размер, меняется размер изделия.
     */
    function onResizeSash({ dir, delta, paths }) {
      error.value = '';
      if (orderLocked.value || !delta) return;
      const split = dir === 'x' ? 'v' : 'h', plan = new Map();
      let whole = false;
      for (const path of paths) {
        let p = String(path), hit = null;
        while (p !== '' && !hit) { const pp = parentPath(p) ?? '', n = getNode(c.value.root, pp); if (n?.split === split && Array.isArray(n.sizes)) hit = [n, +p.split('.').pop()]; p = pp; }
        if (!hit) { whole = true; continue; }
        const [n, i] = hit;
        if (plan.has(n)) continue;   // две одинаковые створки одного ряда: меняется первая, остаток — соседней
        if (n.join) { error.value = 'Составное изделие: меняйте размер блока — щёлкните его размер в цепочке'; return; }
        const sizes = n.sizes.map(Number), absorb = i === sizes.length - 1 ? i - 1 : i + 1;
        sizes[i] += delta; sizes[absorb] -= delta;
        if (sizes.some((v) => !(v >= 150))) { error.value = 'Часть конструкции не может быть меньше 150 мм'; return; }
        plan.set(n, sizes);
      }
      for (const [n, sizes] of plan) n.sizes = sizes;
      if (whole && !plan.size) {
        const key = dir === 'x' ? 'width' : 'height';
        if (c.value.size_mode === 'opening') { const k = dir === 'x' ? 'w' : 'h'; c.value.opening = { ...c.value.opening, [k]: c.value.opening[k] + delta }; }
        else setSize(key, c.value[key] + delta);
      }
    }
    /** Уровень импоста: горизонтальный — от низа изделия до оси, вертикальный — от левого края до оси, мм. */
    const levelOf = (m) => Math.round(m.dir === 'h' ? (result.value?.geometry.height ?? c.value.height) - m.y1 : m.x1);
    const multiInfo = computed(() => {
      const l = selMullions.value;
      if (!l.length) return null;
      const dirs = [...new Set(l.map((x) => x.m.dir))];
      const levels = [...new Set(l.map((x) => levelOf(x.m)))];
      // По направлениям: у горизонтальных — уровень от низа, у вертикальных — от левого края
      const groups = ['h', 'v'].filter((d) => dirs.includes(d)).map((dir) => {
        const g = l.filter((x) => x.m.dir === dir), lv = [...new Set(g.map((x) => levelOf(x.m)))];
        return { dir, n: g.length, level: lv.length === 1 ? lv[0] : null, levels: lv, rows: g.map((x,i)=>({key:x.key,n:i+1,level:levelOf(x.m),...barParts(x)})) };
      });
      return { n: l.length, dir: dirs.length === 1 ? dirs[0] : 'mix', level: levels.length === 1 ? levels[0] : null, levels, groups };
    });
    /**
     * Выбранные импосты направления dir — на уровень v (мм от низа / от левого края). Импосты из разных рядов встают на один
     * уровень; несколько выбранных в одном ряду (их на один уровень не поставить) сдвигаются вместе — на сдвиг первого из них.
     */
    function setMultiLevel(v, dir) {
      const lv = Math.round(+v);
      if (v === '' || !Number.isFinite(lv)) return;
      const moves = [], byNode = new Map();
      for (const x of selMullions.value) {
        if (dir && x.m.dir !== dir) continue;
        let d = byNode.get(x.node);
        if (d === undefined) { d = x.m.dir === 'h' ? levelOf(x.m) - lv : lv - levelOf(x.m); byNode.set(x.node, d); }
        moves.push([x, d]);
      }
      moveMany(moves);
    }
    /**
     * Выровнять выбранные импосты: first — по выбранному первым, min / max — по крайнему (низ / верх у горизонтальных,
     * левый / правый у вертикальных), mid — по середине. Горизонтальные и вертикальные — каждые своей группой.
     */
    function alignMulti(mode) {
      const moves = [];
      for (const dir of ['h', 'v']) {
        const g = selMullions.value.filter((x) => x.m.dir === dir);
        if (g.length < 2) continue;
        const lv = g.map((x) => levelOf(x.m));
        const target = mode === 'first' ? lv[0] : mode === 'min' ? Math.min(...lv) : mode === 'max' ? Math.max(...lv) : Math.round((Math.min(...lv) + Math.max(...lv)) / 2);
        for (const x of g) moves.push([x, dir === 'h' ? levelOf(x.m) - target : target - levelOf(x.m)]);
      }
      if (moves.length) moveMany(moves);
    }

    // ----- Выбранные вместе блоки (рамы составного изделия) -----
    /** Блоки одного деления: [{ path, i, f }] и деление J. */
    const selUnits = computed(() => {
      if (multiU.value.length < 2 || !result.value) return null;
      const frames = result.value.geometry.frames || [];
      const list = multiU.value.map((k) => frames.find((f) => 'u:' + f.path === k)).filter(Boolean);
      const parents = [...new Set(list.map((f) => parentPath(f.path)))];
      return { list, same: parents.length === 1, pp: parents[0], J: parents.length === 1 ? getNode(c.value.root, parents[0]) : null };
    });
    /**
     * Выровнять блоки: top / bottom — верх или низ рамы (у блоков «один над другим» — левый / правый край), size — размер поперёк как у первого,
     * mid — по середине. Меняются поперечные размеры и отступы блоков (как при перетаскивании края).
     */
    function alignUnits(mode) {
      error.value = '';
      const su = selUnits.value;
      if (!su) return;
      if (!su.same || !su.J?.join) { error.value = 'Выровнять можно блоки одного деления (стоящие рядом в одном ряду)'; return; }
      const J = su.J, pp = su.pp, v = J.split === 'v';
      const rects = layout(c.value.root, c.value.width, c.value.height);
      const pr = rects[pp];
      const across = v ? pr.h : pr.w;
      const frames = result.value.geometry.frames;
      const cur = J.children.map((_, k) => {
        const fr = frames.find((f) => f.path === (pp === '' ? String(k) : `${pp}.${k}`));
        return fr ? { s: v ? fr.h : fr.w, o: v ? fr.y - pr.y : fr.x - pr.x } : { s: across, o: 0 };
      });
      const idx = su.list.map((f) => +f.path.split('.').pop());
      const first = cur[idx[0]];
      for (const k of idx) {
        const p = cur[k];
        if (mode === 'top') p.o = Math.min(...idx.map((j) => cur[j].o));
        else if (mode === 'bottom') { const e = Math.max(...idx.map((j) => cur[j].o + cur[j].s)); p.o = e - p.s; }
        else if (mode === 'size') { const e = p.o + p.s; p.s = first.s; p.o = Math.min(Math.max(0, e - p.s), across - p.s); } // низ на месте, если помещается
        else if (mode === 'mid') { const m = first.o + first.s / 2; p.o = Math.min(Math.max(0, m - p.s / 2), across - p.s); }
        else if (mode === 'same') { p.o = first.o; p.s = first.s; }
        if (p.o < 0 || p.o + p.s > across + 0.5 || p.s < 300) { error.value = 'Блок выходит за габарит изделия — сначала измените размер изделия или блока'; return; }
      }
      J.perp = cur.map((p) => ({ s: Math.round(p.s), o: Math.round(p.o) }));
      const full = v ? c.value.height : c.value.width;
      if (pp === '' && J.perp.every((p) => p.o === 0 && Math.abs(p.s - full) < 1)) delete J.perp;
    }

    /** Сдвинуть все выбранные на ± мм (вверх / вправо — плюс). */
    /** Сдвинуть все выбранные импосты (направления dir) вместе: плюс — вверх / вправо, минус — вниз / влево. */
    function shiftMulti(v, dir) {
      const d = Math.round(+v);
      if (!d) return;
      moveMany(selMullions.value.filter((x) => !dir || x.m.dir === dir).map((x) => [x, x.m.dir === 'h' ? -d : d]));
    }
    const selMullion = computed(() => {
      const sel = String(selected.value ?? '');
      if (!sel.startsWith('m:') || !result.value) return null;
      const m = result.value.geometry.mullions.find((x) => `m:${x.path}:${x.i}` === sel);
      if (!m) return null;
      const node = getNode(c.value.root, m.path);
      return { m, node, s1: node.sizes[m.i], s2: node.sizes[m.i + 1], pil: node.pilasters?.[m.i] || null };
    });
    /** Одно заполнение створки с разделением (p:путь:номер). */
    const selPart = computed(() => {
      const mm = /^p:(.*):(\d+)$/.exec(String(selected.value ?? ''));
      if (!mm || !result.value) return null;
      const cell = cellIndex.value.get(mm[1]);
      const k = +mm[2];
      const node = getNode(c.value.root, mm[1]);
      const p = cell?.parts?.[k];
      if (!p || !node?.inner?.children?.[k]) return null;
      const label = cell.sash ? (isDoor(cell.type) ? 'Дверь Д' : 'Створка С') + cell.sash.n : 'ячейка';
      return { path: mm[1], k, p, child: node.inner.children[k], count: cell.parts.length, label };
    });
    /** Импост внутри створки (im:путь:номер): размеры частей заполнения и подпись ячейки. */
    const selInner = computed(() => {
      const mm = /^im:(.*):(\d+)$/.exec(String(selected.value ?? ''));
      if (!mm || !result.value) return null;
      const cell = cellIndex.value.get(mm[1]);
      const k = +mm[2];
      const m = cell?.inner_mullions?.[k];
      if (!m) return null;
      const v = m.dir === 'v', gz = cell.glazing;
      const pts = [v ? gz.x : gz.y, ...cell.inner_mullions.map((x) => (v ? x.x1 : x.y1)), v ? gz.x + gz.w : gz.y + gz.h];
      const sizes = pts.slice(1).map((p, i) => Math.round(p - pts[i]));
      const cellLabel = cell.sash ? (isDoor(cell.type) ? 'Дверь Д' : 'Створка С') + cell.sash.n : 'ячейка';
      return { cell, k, m, s1: sizes[k], s2: sizes[k + 1], cellLabel };
    });
    function setInnerPart(v) {
      const si = selInner.value;
      if (si) onMoveInner({ path: si.cell.path, i: si.k, delta: Math.round(+v) - si.s1 });
    }
    function centerInner() {
      const si = selInner.value;
      if (si) onMoveInner({ path: si.cell.path, i: si.k, delta: Math.round((si.s1 + si.s2) / 2) - si.s1 });
    }
    /** Все части заполнения створки — одинаковые (по полю заполнения, как при перетаскивании импоста в створке). */
    function equalizeInner(path) {
      error.value = '';
      const cell = cellIndex.value.get(path);
      const node = getNode(c.value.root, path);
      if (!cell?.glazing || !node?.inner) return;
      const v = node.inner.split === 'v', total = v ? cell.glazing.w : cell.glazing.h, n = node.inner.children.length;
      const base = Math.round(total / n);
      if (base < 120) { error.value = 'Часть заполнения не может быть меньше 120 мм'; return; }
      node.inner.sizes = Array.from({ length: n }, (_, i) => (i < n - 1 ? base : Math.round(total - base * (n - 1))));
    }
    /** Убрать импост в створке: две части — заполнение снова целое, больше — соседние части сливаются. */
    function removeInner() {
      const si = selInner.value;
      const node = si ? getNode(c.value.root, si.cell.path) : null;
      if (!node?.inner) return;
      const inn = node.inner, k = si.k;
      if (inn.children.length <= 2) {
        delete node.inner;
        selected.value = si.cell.path;
        return;
      }
      if (inn.sizes?.length === inn.children.length) {
        const s = [...inn.sizes];
        s[k] += s[k + 1];
        s.splice(k + 1, 1);
        inn.sizes = s;
      } else delete inn.sizes;
      inn.children.splice(k + 1, 1);
      // профили импостов, выбранные вручную: убранный импост — долой, следующие сдвигаются
      if (inn.m_arts) {
        const m = {};
        for (const [j, id] of Object.entries(inn.m_arts)) if (+j !== k) m[+j > k ? +j - 1 : +j] = id;
        if (Object.keys(m).length) inn.m_arts = m; else delete inn.m_arts;
      }
      selected.value = si.cell.path;
    }
    /** Выбранный горизонтальный импост (рамы или створки): ось, пролёт, края стекла над и под ним. */
    const alignSubject = computed(() => {
      const g = result.value?.geometry;
      if (!g) return null;
      const m = selInner.value?.m || selMullion.value?.m;
      if (!m || m.dir !== 'h') return null;
      const axis = m.y1, x1 = Math.min(m.x1, m.x2), x2 = Math.max(m.x1, m.x2);
      const parts = g.cells.flatMap((c) => (c.parts || []).map((p) => ({ c, r: p.rect })));
      const over = (r) => r.x < x2 - 5 && r.x + r.w > x1 + 5;
      const above = parts.filter((p) => over(p.r) && p.r.y + p.r.h <= axis && axis - (p.r.y + p.r.h) < 200).sort((a, b) => (b.r.y + b.r.h) - (a.r.y + a.r.h))[0];
      const below = parts.filter((p) => over(p.r) && p.r.y >= axis && p.r.y - axis < 200).sort((a, b) => a.r.y - b.r.y)[0];
      return { axis, x1, x2, above: above ? above.r.y + above.r.h : null, below: below ? below.r.y : null };
    });
    /** Края стекла соседних блоков (не над / не под этим импостом), к которым можно выровнять. */
    const alignTargets = computed(() => {
      const g = result.value?.geometry, s = alignSubject.value;
      if (!g || !s) return [];
      const out = [], seen = new Set();
      for (const c of g.cells) {
        const name = c.sash ? (isDoor(c.type) ? 'Д' : 'С') + c.sash.n : 'глухая';
        for (const p of c.parts || []) {
          const r = p.rect;
          if (r.x < s.x2 - 5 && r.x + r.w > s.x1 + 5) continue; // та же вертикаль — это свои части
          for (const [edge, y, txt] of [['bottom', r.y + r.h, 'низ стекла'], ['top', r.y, 'верх стекла']]) {
            const key = edge + Math.round(y);
            if (seen.has(key)) continue;
            seen.add(key);
            out.push({ edge, y, label: `${txt} · ${name} · ${Math.round(y)} мм от верха` });
          }
        }
      }
      return out.sort((a, b) => a.y - b.y);
    });
    /** Сдвинуть импост: край стекла над ним — к «низу стекла», под ним — к «верху стекла» выбранного. */
    function alignTo(k) {
      const t = alignTargets.value[k], s = alignSubject.value;
      if (!t || !s) return;
      const own = t.edge === 'bottom' ? s.above : s.below;
      if (own === null) { error.value = 'Нет стекла ' + (t.edge === 'bottom' ? 'над' : 'под') + ' импостом — выравнивать нечего'; return; }
      const delta = Math.round(t.y - own);
      if (!delta) return;
      if (selInner.value) onMoveInner({ path: selInner.value.cell.path, i: selInner.value.k, delta });
      else if (selMullion.value) moveMullion(selMullion.value.m.path, selMullion.value.m.i, delta);
    }
    // ----- Детали фурнитуры створки (node.hw_edit: swap / remove / add) -----
    const SLOT_NAMES = { drive: 'Привод', corner: 'Угол', scissors: 'Ножницы', mid_lock: 'Промеж.', v_lock: 'Верт. замок', microlift: 'Микролифт',
      hinge_top: 'Петли верх', hinge_bottom: 'Петли низ', hinge_mid: 'Ср. петля', cover: 'Декоры', striker: 'Ответные', handle: 'Ручка', extra: 'Доп.',
      bolt: 'Шпингалет', scissors_drive: 'Задн. прижим', ext: 'Удлинитель', aux_drive: 'Вспом. привод', mid_press: 'Ср. прижим',
      cylinder: 'Цилиндр', door_hinge: 'Петли двери', closer: 'Доводчик' };
    /** Узел строки комплекта: у петель и прижима — рамная или створочная часть, у зацепов — откидной или периметральный. */
    const KIT_SLOT_NAMES = { 'hinge_top:frame': 'Петля рамы, верх', 'hinge_top:sash': 'Петля створки, верх', 'hinge_bottom:frame': 'Петля рамы, низ',
      'hinge_bottom:sash': 'Петля створки, низ', 'hinge_mid:frame': 'Ср. петля рамы', 'hinge_mid:sash': 'Ср. петля створки', 'mid_press:frame': 'Ср. прижим, рама',
      'mid_press:sash': 'Ср. прижим', 'microlift:frame': 'Микролифт, рама', 'microlift:sash': 'Микролифт', 'striker:tilt': 'Откидной зацеп' };
    const kitSlotName = (r) => KIT_SLOT_NAMES[kitIconKey(r)] || SLOT_NAMES[r.slot] || '';
    const hwItemsAll = ref({});   // hardware_id → все детали состава (для «добавить»)
    async function loadHwItems(id) {
      if (!id || hwItemsAll.value[id] || dealer) return; // дилеру состав набора не правится (и справочник деталей закрыт)
      const rows = (await api.adminList('hw_items?hardware_id=' + id)).data.filter((x) => +x.hardware_id === +id);
      hwItemsAll.value = { ...hwItemsAll.value, [id]: rows };
    }
    watch(() => selCell.value?.hw_kit?.hardware_id, (id) => loadHwItems(id));
    // node — створка, чью фурнитуру правим (по умолчанию — выбранная; со схемы сборки — створка её вкладки)
    const kitEdit = (node) => (node.hw_edit ??= { swap: {}, remove: [], add: [] });
    function kitSwap(it, toId, node = selNode.value) {
      const e = kitEdit(node);
      e.swap ??= {};
      const orig = it.edited === 'swap' ? it.from : it.id;
      if (toId === orig) delete e.swap[orig]; else e.swap[orig] = toId;
      node.hw_edit = { ...e };
    }
    function kitRemove(it, node = selNode.value) {
      const e = kitEdit(node);
      if (it.edited === 'add') {
        const k = (e.add || []).findIndex((a) => +a.id === +it.id);
        if (k >= 0) e.add.splice(k, 1);
      } else {
        const orig = it.edited === 'swap' ? it.from : it.id;
        e.remove = [...new Set([...(e.remove || []), orig])];
        if (e.swap) delete e.swap[orig];
      }
      node.hw_edit = { ...e };
    }
    /** side — сторона (угол) створки, куда ставится деталь (со схемы сборки); без неё — как в составе. */
    function kitAdd(id, node = selNode.value, hwId = selCell.value?.hw_kit?.hardware_id, side = '') {
      if (!id) return;
      const e = kitEdit(node);
      // убранную деталь — просто вернуть
      if ((e.remove || []).includes(id) && !side) e.remove = e.remove.filter((x) => x !== id);
      else e.add = [...(e.add || []), { id, qty: +(hwItemsAll.value[hwId] || []).find((x) => +x.id === id)?.qty || 1, ...(side ? { side } : {}) }];
      node.hw_edit = { ...e };
    }
    const asmNode = (p) => (c.value ? getNode(c.value.root, p) : null);
    /** Правка со схемы сборки: { path, op: swap | remove | add | handle | cover | reset, … }. */
    function asmEdit(ev) {
      const node = c.value && getNode(c.value.root, ev.path);
      if (!node) return;
      if(ev.op==='grip'){
        if(!orderLocked.value)node.gripOffset=ev.value;
      }else if(ev.op==='transom'){
        if(!orderLocked.value && node.sash==='tilt')node.transom={...node.transom,...ev.value};
      }else if (ev.op === 'bottom'){
        node.hw_params={...node.hw_params,vhbottom:ev.value};
        const rows=hwItemsAll.value[ev.hw||selCell.value?.hw_kit?.hardware_id]||[];
        if(node.hw_edit?.remove)node.hw_edit.remove=node.hw_edit.remove.filter(id=>!rows.some(x=>+x.id===+id&&/^(VAK$|VY-|VM2035-|VCD-2$|VYK$)/.test(x.sku)));
      }
      else if (ev.op === 'swap') kitSwap(ev.it, ev.to, node);
      else if (ev.op === 'remove') kitRemove(ev.it, node);
      else if (ev.op === 'add') kitAdd(ev.id, node, ev.hw, ev.side || '');
      else if (ev.op === 'restore') {
        const e = kitEdit(node);
        e.remove = (e.remove || []).filter((x) => x !== ev.id);
        node.hw_edit = { ...e };
      } else if (ev.op === 'handle') { if (ev.id) node.acc_handle = ev.id; else delete node.acc_handle; }
      else if (ev.op === 'cover') {
        const next = { ...(node.hw_params || {}) };
        if (ev.code) next.cover = ev.code; else delete next.cover;
        if (Object.keys(next).length) node.hw_params = next; else delete node.hw_params;
      } else if (ev.op === 'flip') {
        // развернуть угловую передачу или привод (цапфа на другом плече / зеркально по длине); повторно — как в составе
        const e = kitEdit(node);
        const on = (e.flip || []).includes(ev.id);
        e.flip = on ? e.flip.filter((x) => x !== ev.id) : [...(e.flip || []), ev.id];
        if (!e.flip.length) delete e.flip;
        node.hw_edit = { ...e };
      } else if (ev.op === 'hmodel') {
        const g = handleGroup(node);
        if (!g) return;
        const list = effOptsOf(node).filter((id) => !g.list.some((o) => o.id === id));
        node.hw_opts = [...list, ev.id];
      } else if (ev.op === 'reset') { delete node.hw_edit; delete node.transom; delete node.gripOffset; }
    }
    // Модель ручки на схеме сборки — группа опций «Ручка» (обычная, с ключом, с кнопкой…) у створки по пути
    const kindOfNode = (n) => { const t = String(n?.sash || 'fixed'); return t.startsWith('door') ? 'door' : t.replace(/_[lr]$/, ''); };
    const fitsKind = (o, k) => { const ap = String(o.applies).split(',').map((x) => x.trim()); return ap.includes(k) || (ap.includes('window') && k !== 'door') || (ap.includes('door') && k === 'door'); };
    function optGroupsOf(n) {
      const k = kindOfNode(n), map = new Map();
      for (const o of (catalog.value?.hw_options || []).filter((x) => fitsKind(x, k))) {
        if (!map.has(o.grp)) map.set(o.grp, { name: o.grp, choice: o.choice, list: [] });
        map.get(o.grp).list.push(o);
      }
      return [...map.values()];
    }
    /** Выбор опций створки: свой, иначе изделия, иначе «по умолчанию» (как effOpts у выбранной). */
    function effOptsOf(n) {
      const groups = optGroupsOf(n), explicit = n?.hw_opts ?? c.value?.hw_opts;
      if (explicit) {
        const out = [...explicit];
        for (const g of groups) if (g.choice === 'one' && !g.list.some((o) => out.includes(o.id))) out.push((g.list.find((o) => +o.is_default) || g.list[0]).id);
        return out;
      }
      return groups.flatMap((g) => (g.choice === 'one' ? [(g.list.find((o) => +o.is_default) || g.list[0]).id] : g.list.filter((o) => +o.is_default).map((o) => o.id)));
    }
    const handleGroup = (n) => (isWinSash(n) ? optGroupsOf(n).find((g) => g.choice === 'one' && (g.name === 'Ручка' || g.list.some((o) => /^handle_/.test(o.code || '')))) : null);
    function asmHandleModels(path) {
      const n = asmNode(path), g = n && handleGroup(n);
      if (!g) return null;
      const eff = effOptsOf(n);
      return { list: g.list, on: g.list.find((o) => eff.includes(o.id))?.id || 0 };
    }
    // Схема сборки: детали состава всех фурнитур створок — для «добавить»
    watch(() => hwView.value === 'asm' && [...new Set((result.value?.geometry?.cells || []).map((x) => x.hw_kit?.hardware_id).filter(Boolean))].join(','),
      (ids) => { if (ids) for (const id of ids.split(',')) loadHwItems(+id); }, { immediate: true });
    const kitAddGroups = computed(() => {
      const kit = selCell.value?.hw_kit;
      const rows = kit ? hwItemsAll.value[kit.hardware_id] || [] : [];
      const out = new Map();
      const kind=['tilt_turn','turn','tilt','door_passive','door'].find(k=>selCell.value?.type?.startsWith(k))||'';
      for (const x of rows) {
        if(!canAddPart(x,kit,kind))continue;
        const slot = x.slot || 'extra';
        if (!out.has(slot)) out.set(slot, { slot, label: SLOT_NAMES[slot] || slot, list: [] });
        out.get(slot).list.push(x);
      }
      return [...out.values()];
    });
    // ---------- Структура фурнитуры отдельным окном ----------
    const hwStruct = ref(false), hwStructBox = ref(null);
    const hwStructCells = computed(() => (result.value?.geometry.cells || []).filter((x) => x.hw_kit));
    const hwStructEdited = (path) => !!(c.value && getNode(c.value.root, path)?.hw_edit);
    function pickHwStruct(path) { multi.value = []; selected.value = path; }
    function openHwStruct() {
      const cells = hwStructCells.value;
      if (!cells.length || dealer) return;
      if (!(selCell.value?.hw_kit && targets.value.length === 1)) pickHwStruct(cells[0].path);
      hwStruct.value = true;
      nextTick(() => hwStructBox.value?.focus());
    }
    watch(hwStructCells, (cells) => { if (hwStruct.value && !cells.some((x) => x.path === selected.value)) { if (cells.length) pickHwStruct(cells[0].path); else hwStruct.value = false; } });
    const kitRemovedNames = computed(() => {
      const kit = selCell.value?.hw_kit;
      const rows = kit ? hwItemsAll.value[kit.hardware_id] || [] : [];
      return (kit?.removed || []).map((id) => rows.find((x) => +x.id === id)?.sku).filter(Boolean);
    });
    // ---------- Пилястра на импост ----------
    /** Импосты изделия для списка пилястр: вертикальные слева направо, затем горизонтальные сверху вниз. */
    /**
     * Линии импостов для пилястр: импосты одного направления на одной оси — одна линия.
     * Пилястра ставится на линию — от края до края изделия (по ширине или высоте), а не на кусок импоста.
     */
    const mullionList = computed(() => {
      const g = result.value?.geometry;
      const ms = (g?.mullions || []).filter((m) => m.path !== undefined && !m.inner);
      const lines = new Map();
      for (const m of ms) {
        const axis = m.dir === 'v' ? m.x1 : m.y1, k = m.dir + '|' + Math.round(axis);
        if (!lines.has(k)) lines.set(k, { key: k, dir: m.dir, axis, ms: [] });
        lines.get(k).ms.push(m);
      }
      const lim = pilasterFrom.value, H = g?.height || c.value.height, W = g?.width || c.value.width;
      const pilOf = (m) => getNode(c.value.root, m.path)?.pilasters?.[m.i] || null;
      return [...lines.values()].sort((a, b) => (a.dir === b.dir ? (a.dir === 'v' ? a.axis - b.axis : b.axis - a.axis) : a.dir === 'v' ? -1 : 1)).map((l) => ({
        ...l, m: l.ms[0], keys: l.ms.map((m) => `m:${m.path}:${m.i}`),
        label: l.dir === 'v' ? `${Math.round(l.axis)} мм от левого края` : `${Math.round(H - l.axis)} мм от низа`,
        len: l.dir === 'v' ? H : W, count: l.ms.length,
        pil: l.ms.map(pilOf).find(Boolean) || null, warn: lim > 0 && l.ms.some((m) => m.len >= lim),
      }));
    });
    /** Пилястра на линию: ставится у первого импоста линии (у остальных снимается) — расчёт ведёт её от края до края. */
    function togglePilaster(row, on, art = row.pil || pilasterOpts.value[0]?.id || 1) {
      row.ms.forEach((m, k) => {
        const node = getNode(c.value.root, m.path);
        if (!node) return;
        const p = { ...(node.pilasters || {}) };
        if (on && k === 0) p[m.i] = art; else delete p[m.i];
        if (Object.keys(p).length) node.pilasters = p; else delete node.pilasters;
      });
    }
    /** «Показать»: выделить на чертеже все импосты линии. */
    function showLine(row) {
      selected.value = row.keys[0];
      multiM.value = row.keys.length > 1 ? [...row.keys] : [];
    }
    /** Линии с пилястрой — строки списка «Доборы и пилястры». */
    const pilRows = computed(() => mullionList.value.filter((m) => m.pil));
    const pilOpts=()=>pilasterOpts.value;
    /** Перенести пилястру на другую линию импостов (вид пилястры — тот же). */
    function movePilaster(row, key) {
      const to = mullionList.value.find((m) => m.key === key);
      if (!to || to.key === row.key || to.pil) return;
      const art = row.pil;
      togglePilaster(row, false);
      togglePilaster(to, true, art);
    }
    /** Плитка «Пилястра»: на линию выбранного импоста, иначе — где рекомендуется, иначе — на первую свободную. */
    const pilHint = ref('');
    /** Окошко вкладки не влезает справа (узкое окно, открытое меню) — прижать его к правому краю вкладки. */
    const popFlip = ref(false);
    watch(pop, async (v) => {
      pilHint.value = '';
      popFlip.value = false;
      addHover.value = '';
      sideHover.value = '';
      if (!v) return;
      // Доборы: открыли при выбранном блоке — «Куда» = этот блок, иначе всё изделие
      if (v === 'addons') addTo.value = selBlock.value?.path ?? '';
      await nextTick();
      const body = document.querySelector('.ctor-bar__chips .bar-drop.is-open > .bar-drop__body');
      if (!body || window.innerWidth <= 900) return;
      const b = body.getBoundingClientRect(), host = body.parentElement.getBoundingClientRect();
      if (b.right > document.documentElement.clientWidth - 8 && host.right - b.width >= 8) popFlip.value = true;
    });
    /** Линия для новой пилястры: выбранного импоста, иначе где рекомендуется, иначе первая свободная (и для подсказки на схеме). */
    function pilTarget() {
      const rows = mullionList.value;
      const sm = selMullion.value;
      const key = sm ? `m:${sm.m.path}:${sm.m.i}` : null;
      return (key !== null && rows.find((r) => r.keys.includes(key) && !r.pil)) || rows.find((r) => r.warn && !r.pil) || rows.find((r) => !r.pil) || null;
    }
    function addPilaster() {
      pilHint.value = '';
      const rows = mullionList.value;
      if (!rows.length) { pilHint.value = 'Пилястра ставится на импост — сначала разделите окно импостом'; return; }
      if (!pilasterOpts.value.length) { pilHint.value = 'В справочнике нет пилястр — добавьте их в «Материалы и цены → Доборы и соединители»'; return; }
      const row = pilTarget();
      if (!row) { pilHint.value = 'На всех импостах уже есть пилястры'; return; }
      togglePilaster(row, true);
    }
    const addonsCount = computed(() => (c.value?.addons?.length || 0) + mullionList.value.filter((m) => m.pil).length);
    const extrasCount = computed(() => { const e = c.value?.extras || {}; return [e.sill_depth, e.drip_depth, e.flashings?.length, e.slope_depth, e.mosquito_all].filter(Boolean).length; });
    const holeCount = computed(() => (c.value?.extras?.holes ? (result.value?.geometry?.holes || []).length : 0));
    function toggleHoles() {
      if (!c.value) return;
      if (!c.value.extras) c.value.extras = {};
      c.value.extras.holes = c.value.extras.holes ? undefined : true;
    }
    /** Стекло по своей цене или армирование не «авто» — на чипе точка. */
    const glassSet = computed(() => c.value?.glass_price_m2 > 0 || c.value?.igu_own != null || ['frame', 'sash', 'mullion', 'door_frame', 'door_sash'].some((k) => c.value?.reinf?.[k]));
    const addonsSummary = computed(() => {
      const a = c.value?.addons?.length || 0, p = mullionList.value.filter((m) => m.pil).length;
      return [a ? a + ' добор.' : '', p ? p + ' пиляст.' : ''].filter(Boolean).join(', ') || 'нет';
    });
    const pilasterOpts=computed(()=>sysAddons.value.filter(a=>a.conn_kind==='pilaster'));
    const pilasterFrom = computed(() => +(catalog.value?.settings?.pilaster_from ?? 2500) || 0);
    // ----- Штульп: вертикальное деление на 2 открывающиеся створки без импоста -----
    const shtulpOf = (node) => !!node && (!sysAccess.value?.openings.length || sysAccess.value.openings.includes('shtulp') || !!node.shtulp) && node.split === 'v' && (node.children || []).length === 2
      && node.children.every((ch) => !ch.split && ch.sash && ch.sash !== 'fixed');
    /** Импост между двумя простыми частями (вертикальный, без вложенных делений, не двери-раздвижные) — его можно заменить штульпом. */
    const shtulpPossible = (node) => !!node && node.split === 'v' && (node.children || []).length === 2 && !node.join
      && node.children.every((ch) => !ch.split && !String(ch.sash || '').startsWith('slide'));
    /** Почему штульп сейчас нельзя: система не разрешает — подсказка вместо кнопки. */
    const shtulpBlocked = (node) => !!sysAccess.value?.openings.length && !sysAccess.value.openings.includes('shtulp') && !node?.shtulp;
    /** «Штульп вместо импоста» из любых двух частей: глухие становятся створками (левая — поворотная, правая — поворотно-откидная). */
    function makeShtulp(node) {
      if (!shtulpPossible(node) || shtulpBlocked(node)) return;
      node.children.forEach((ch, i) => {
        if (!ch.sash || ch.sash === 'fixed') ch.sash = i === 0 ? 'turn_l' : 'tilt_turn_r';
        delete ch.no_hw;
      });
      setShtulp(node, true);
    }
    const baseOf = (t) => String(t).replace(/_(l|r)$/, '');
    /** Пассивная — поворотная (у двери — та же дверная), петли к краю; активная — петли к своему краю. */
    function shtulpSides(node) {
      const act = node.shtulp_active ?? 1;
      node.children.forEach((ch, i) => {
        const side = i === 0 ? 'l' : 'r';
        let base = baseOf(ch.sash);
        if (i !== act && base === 'tilt_turn') base = 'turn';
        ch.sash = base + '_' + side;
      });
    }
    function setShtulp(node, on) {
      if (!node) return;
      if (on) {
        node.shtulp = true;
        node.shtulp_active ??= 1;
        delete node.pilasters;
        shtulpSides(node);
        // Импоста больше нет — выбрать первую створку пары (иначе выбор остаётся)
        const sel = String(selected.value ?? '');
        if (sel.startsWith('m:')) { const p = sel.split(':')[1]; selected.value = p ? p + '.0' : '0'; }
      } else {
        delete node.shtulp;
        delete node.shtulp_active;
      }
    }
    function setShtulpActive(node, i) {
      // Новая активная берёт открывание прежней активной (поворотно-откидная остаётся у створки с ручкой)
      const old = node.shtulp_active ?? 1;
      if (old !== i) {
        const a = baseOf(node.children[old].sash), p = baseOf(node.children[i].sash);
        node.children[i].sash = a;      // сторону петель допишет shtulpSides
        node.children[old].sash = p;
      }
      node.shtulp_active = i;
      shtulpSides(node);
    }
    function setPilaster(v) {
      const sm = selMullion.value;
      if (!sm) return;
      const p = { ...(sm.node.pilasters || {}) };
      if (v) p[sm.m.i] = +v; else delete p[sm.m.i];
      if (Object.keys(p).length) sm.node.pilasters = p; else delete sm.node.pilasters;
    }
    /** Импосты узла после удаления импоста i: пилястры с большими номерами сдвигаются. */
    function shiftPilasters(node, i) {
      if (!node.pilasters) return;
      const p = {};
      for (const [k, v] of Object.entries(node.pilasters)) if (+k !== i) p[+k > i ? +k - 1 : k] = v;
      if (Object.keys(p).length) node.pilasters = p; else delete node.pilasters;
    }
    function setMullionPart(v) {
      const sm = selMullion.value;
      if (sm) moveMullion(sm.m.path, sm.m.i, Math.round(+v) - sm.s1);
    }
    function centerMullion() {
      const sm = selMullion.value;
      if (sm) moveMullion(sm.m.path, sm.m.i, Math.round((sm.s1 + sm.s2) / 2) - sm.s1);
    }
    /** Ось выбранного импоста — на заданном расстоянии от левого края (вертикальный) или от низа изделия (горизонтальный), мм. */
    function setMullionLevel(v) {
      const sm = selMullion.value, lv = Math.round(+v);
      if (!sm || v === '' || !Number.isFinite(lv)) return;
      const d = sm.m.dir === 'h' ? levelOf(sm.m) - lv : lv - levelOf(sm.m);
      if (d) { error.value = ''; moveMullion(sm.m.path, sm.m.i, d); }
    }
    /**
     * Убрать импост i деления path: соседние части сливаются (остаётся левая/верхняя ячейка).
     * Узел берётся заново по пути — можно вызывать несколько раз подряд. Возвращает путь оставшейся ячейки или null.
     */
    function dropMullion(path, i) {
      const node = getNode(c.value.root, path);
      if (!node?.split || !node.children?.[i + 1]) return null;
      if (node.children.length <= 2) {
        const keep = node.children[0];
        c.value.root = mergeParent(c.value.root, path === '' ? '0' : `${path}.0`);
        if (keep && !keep.split) Object.assign(getNode(c.value.root, path), { sash: keep.sash, glass_id: keep.glass_id });
        return path;
      }
      shiftPilasters(node, i);
      const s = [...node.sizes];
      s[i] += s[i + 1];
      s.splice(i + 1, 1);
      node.children.splice(i + 1, 1);
      node.sizes = s;
      return path === '' ? String(i) : `${path}.${i}`;
    }
    /** Убрать один импост (кнопка «✕ Убрать», меню правой кнопки, Delete). */
    function removeMullion() {
      const sm = selMullion.value;
      if (!sm) return false;
      const to = dropMullion(sm.m.path, sm.m.i);
      if (to === null) return false;
      selected.value = to;
      return true;
    }
    /**
     * Убрать несколько импостов рамы сразу (Delete при выборе Shift / Ctrl + щелчок): сначала самые вложенные деления,
     * в одном делении — с конца, чтобы номера импостов и пилястр оставшихся не сдвигались.
     */
    function removeMullions(keys) {
      const depth = (p) => (p === '' ? 0 : p.split('.').length);
      const list = keys.map((k) => /^m:(.*):(\d+)$/.exec(String(k))).filter(Boolean).map((x) => ({ path: x[1], i: +x[2] }))
        .sort((a, b) => depth(b.path) - depth(a.path) || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0) || b.i - a.i);
      let to = null;
      for (const x of list) {
        const r = dropMullion(x.path, x.i);
        if (r !== null) to = r;
      }
      if (to === null) return false;
      multiM.value = [];
      selected.value = to;
      return true;
    }
    /** Убрать выбранные вместе импосты: в створках — от последнего к первому (номера не съезжают), затем импосты рамы. */
    function removeBars(keys) {
      const inner = keys.map((k) => /^im:(.*):(\d+)$/.exec(String(k))).filter(Boolean).map((x) => ({ path: x[1], k: +x[2] }))
        .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : b.k - a.k));
      const frame = keys.filter((k) => String(k).startsWith('m:'));
      for (const x of inner) { selected.value = `im:${x.path}:${x.k}`; removeInner(); }
      const ok = frame.length ? removeMullions(frame) : false;
      multiM.value = [];
      return ok || inner.length > 0;
    }
    /** Выбранный штульп (sh:путь деления): пара створок, активная сторона, ширины створок. */
    const selShtulp = computed(() => {
      const mm = /^sh:(.*)$/.exec(String(selected.value ?? ''));
      if (!mm || !c.value) return null;
      const node = getNode(c.value.root, mm[1]);
      if (!node?.shtulp || (node.children || []).length !== 2) return null;
      const cells = [0, 1].map((i) => result.value?.geometry.cells.find((x) => x.path === (mm[1] ? mm[1] + '.' + i : String(i))));
      const pas = cells.find((x) => x?.shtulp);
      return { node, path: mm[1], active: (node.shtulp_active ?? 1) === 0 ? 0 : 1, face: Math.round(pas?.shtulp?.w || 0), len: Math.round(pas?.shtulp?.h || 0),
        leaves: node.sizes?.length === 2 ? cells.map((x, i) => ({ node, i, path: x?.path, width: Math.round(x?.sash?.w || 0), side: i ? 'Правая' : 'Левая', passive: !!x?.shtulp })).filter((x) => x.width > 0) : [] };
    });
    /** «Импост вместо штульпа»: створки остаются, между ними снова импост — он и выбирается. */
    function shtulpToMullion() {
      const s = selShtulp.value;
      if (!s || orderLocked.value) return;
      setShtulp(s.node, false);
      selected.value = `m:${s.path}:0`;
    }
    /** Свойства, которые есть только у створки: у глухой ячейки их быть не должно. */
    const SASH_ONLY = ['hw_kit_id','door_parts','door_pair','door_length','door_finish','door_closer','slide_handle','awning','inner', 'hardware_id', 'acc_handle', 'mosquito', 'balcony', 'hw_opts', 'hw_params', 'hw_edit', 'no_hw', 'mosq_mesh_id', 'mosq_system_id'];
    /** Створки по путям → глухие (как «Глухая» в окне настроек); штульп у пары снимается — с глухой частью его не бывает. */
    function makeFixed(paths) {
      let n = 0;
      for (const p of paths) {
        const node = getNode(c.value.root, p);
        if (!node || node.split || node.join || !node.sash || node.sash === 'fixed') continue;
        const pp = parentPath(p);
        const par = pp === null ? null : getNode(c.value.root, pp);
        if (par?.shtulp) setShtulp(par, false);
        node.sash = 'fixed';
        for (const k of SASH_ONLY) delete node[k];
        n++;
      }
      return n > 0;
    }

    // ---------- Тип открывания и сторона петель ----------
    const sideIcon = (base) => (side) => {
      const L = 2, R = 28, T = 2, B = 34, cy = 18, cx = 15;
      const turnPath = side === 'l' ? `M${L} ${T} L${R} ${cy} L${L} ${B}` : `M${R} ${T} L${L} ${cy} L${R} ${B}`;
      if (base === 'awning') return 'M2 2L15 34L28 2M10 30H20';
      if (base === 'fixed') return 'M8 18 H22 M15 11 V25';
      if (base === 'nohw') return 'M7 7 H23 V29 H7 Z';
      if (base === 'void') return 'M7 7 L23 29 M23 7 L7 29';
      if (base === 'tilt') return `M${L} ${B} L${cx} ${T} L${R} ${B}`;
      if (base === 'tilt_turn') return `${turnPath} M${L} ${B} L${cx} ${T} L${R} ${B}`;
      if (base === 'slide') return side === 'l' ? 'M23 18 H7 M7 18 L12 14 M7 18 L12 22' : 'M7 18 H23 M23 18 L18 14 M23 18 L18 22';
      return turnPath;
    };
    // ----- Профильная база: что разрешено выбранной системе -----
    const sysAccess = computed(() => catalog.value?.access?.[c.value?.system_id] || null);
    /** Наборы фурнитуры, подключённые к системе (не настроено — все); выбранный остаётся в списке. */
    /** Флаг страны бренда набора (AGB — Италия) — рядом с выбором фурнитуры и на схеме сборки; null — без флага. */
    const hwFlag = (id) => countryFlag((catalog.value?.hardware || []).find((h) => h.id === +id)?.country);
    function hwBlocked(h,node=null){
      if(!h.required_axis)return false;
      const axis=+(node?.hw_params?.axis||c.value?.hw_params?.axis||curSys.value?.hw_axis||13);
      if(axis!==+h.required_axis)return true;
      if(node)return false;
      const incompatible=n=>n?.split?n.children.some(incompatible):
        !n?.hardware_id && n && isWinSash(n) && +n?.hw_params?.axis===9;
      return incompatible(c.value?.root);
    }
    const hwFor = (kind) => {
      const a = sysAccess.value, cur = [c.value?.hardware_id, c.value?.door_hardware_id];
      return (catalog.value?.hardware || []).filter((h) => (kind === 'door') === (h.kind === 'door') && (!a?.hardware.length || a.hardware.map(Number).includes(+h.id) || cur.map(Number).includes(+h.id)));
    };
    const glassList = computed(() => (catalog.value?.glass || []).filter((g) => !sysAccess.value?.glass_off.includes(g.id) || g.id === c.value?.glass_id));
    /** Название выбранного типа открывания — под рядом значков. */
    const sashKindTitle = computed(() => (sashBase.value === '' ? 'Разное открывание' : (OPEN_KINDS.find((o) => o.base === sashBase.value)?.title || '').split(':')[0].replace(' створка', '')));
    const openKinds = computed(() => {
      const a = sysAccess.value?.openings;
      // Фасад (стойки и ригели): ячейка — заполнение или проём под отдельное изделие; створок в ригеле нет
      if (isFacadeSystem.value) return OPEN_KINDS.filter((o) => o.base === 'fixed' || o.base === 'void');
      return OPEN_KINDS.filter((o) => o.base==='awning' ? !!curSys.value?.awning : o.base !== 'void' && (o.base === 'fixed' || o.base === 'nohw' || !a?.length || a.includes(o.base) || o.base === sashBase.value));
    });
    // Сменили систему — фурнитура по умолчанию для неё, если прежняя не подключена
    watch(() => c.value?.system_id, () => {
      const a = sysAccess.value;
      if (isAluSystem.value || !a?.hardware.length || !c.value || swapping) return;
      const hw = catalog.value.hardware.filter(h=>!hwBlocked(h));
      const pick = (kind, cur) => (a.hardware.map(Number).includes(+cur) ? cur : (hw.find((h) => h.id === a.default_hw && (h.kind === 'door') === (kind === 'door')) || hw.find((h) => a.hardware.map(Number).includes(+h.id) && (h.kind === 'door') === (kind === 'door')))?.id ?? cur);
      if (c.value.hardware_id) c.value.hardware_id = pick('window', c.value.hardware_id);
      if (c.value.door_hardware_id) c.value.door_hardware_id = pick('door', c.value.door_hardware_id);
    });
    // При смене системы, а заполнение (изделия или ячейки) не встаёт в её штапики — берём ближайшее подходящее
    // (того же вида стекла, если есть; затем ближе по толщине). У блоков с другой системой заполнение не трогаем.
    watch(() => c.value?.system_id, () => {
      if (!c.value || swapping || c.value.item) return;
      const spans = curSys.value && beadRanges(curSys.value);
      if (!spans?.length) return;
      const ok = (g) => !sysAccess.value?.glass_off?.includes(g.id) && +g.thickness>=+curSys.value.glass_min && +g.thickness<=+curSys.value.glass_max && spans.some((r) => +g.thickness >= r[0] && +g.thickness <= r[1]);
      const swapped=new Set();
      const fit = (id) => {
        const cur = catalog.value.glass.find((g) => +g.id === +id);
        if (!cur || ok(cur)) return id;
        const best = glassList.value.filter((g) => g.kind === cur.kind && +g.active !== 0 && ok(g))
          .sort((x, y) => (x.subgroup === cur.subgroup ? 0 : 1) - (y.subgroup === cur.subgroup ? 0 : 1)
            || Math.abs(x.thickness - cur.thickness) - Math.abs(y.thickness - cur.thickness) || y.thickness - x.thickness)[0];
        if(best)swapped.add(cur.thickness+' → '+best.thickness+' мм');
        return best ? best.id : id;
      };
      if (c.value.glass_id) c.value.glass_id = fit(c.value.glass_id);
      const walk = (n) => {
        if (!n || (n.system_id && +n.system_id!==+c.value.system_id)) return;
        if (n.glass_id) n.glass_id = fit(n.glass_id);
        for (const ch of n.children || []) walk(ch);
        for (const ch of n.inner?.children || []) walk(ch);
      };
      walk(c.value.root);
      if(swapped.size) {
        const text='Заполнение заменено по штапику · '+[...swapped].join(', ');
        seriesNote.value=text;
        setTimeout(()=>{if(seriesNote.value===text)seriesNote.value='';},9000);
      }
    });
    const OPEN_KINDS = [
      { base: 'fixed', label: 'Глухая', title: 'Глухое остекление' },
      { base: 'turn', label: 'Поворот', title: 'Поворотная створка' },
      { base: 'tilt_turn', label: 'Пов.-отк.', title: 'Поворотно-откидная створка' },
      { base:'awning',label:'Наружу ↑',title:'Верхнеподвесная · ручка снизу, низ от себя из помещения' },
      { base: 'tilt', label: 'Откидная', title: 'Откидная (фрамуга)' },
      { base: 'slide', label: 'Раздвижн.', title: 'Раздвижная: все части деления — раздвижные → створки на полозьях без импостов' },
      { base: 'door_in', label: 'Дверь ↘', title: 'Дверь, открывается внутрь' },
      { base: 'door_out', label: 'Дверь ↗', title: 'Дверь, открывается наружу' },
      { base: 'nohw', label: 'Без фурн.', title: 'Створка без фурнитуры: створка стоит, но не открывается — без фурнитуры, ручки и петель (фурнитуру можно поставить позже)' },
      { base: 'void', label: 'Проём', title: 'Проём без заполнения: место под дверь или окно, которые считаются отдельным изделием (у пола — без нижнего ригеля)' },
    ].map((o) => ({ ...o, icon: sideIcon(o.base.startsWith('door') ? 'turn' : o.base) }));
    // «Без фурн.» — створка (поворотная) с пометкой no_hw: профиль створки есть, фурнитуры нет
    const sashBaseOf = (n) => n?.awning && n.sash==='tilt' ? 'awning' : (n?.no_hw && !['fixed', undefined].includes(n?.sash) ? 'nohw' : String(n?.sash || 'fixed').replace(/_[lr]$/, ''));
    /** Открывание выбранных: у всех одно — оно, разное — '' (ни одна кнопка не подсвечена). */
    const sashBase = computed(() => { const b = [...new Set(selNodes.value.map(sashBaseOf))]; return b.length > 1 ? '' : b[0] || 'fixed'; });
    /** Сторона петель: у всех створок одна — 'l' / 'r', разная или створок нет — ''. */
    const sashSideShown = computed(() => {
      const sd = [...new Set(selNodes.value.filter((n) => /_[lr]$/.test(n.sash || '')).map((n) => n.sash.slice(-1)))];
      return sd.length === 1 ? sd[0] : '';
    });
    const sashSide = computed(() => sashSideShown.value || 'r');
    const sashHasSide = computed(() => (sashBase.value === ''
      ? selNodes.value.some((n) => /_[lr]$/.test(n.sash || '') && !n.no_hw)
      : !['fixed', 'tilt', 'awning','nohw', 'void'].includes(sashBase.value)));
    /** Тип створки для «Без фурн.»: оставить открывание, если уже створка, иначе поворотная. */
    const nohwSash = (n, side) => (n.sash && n.sash !== 'fixed' && !isDoor(n.sash) && !String(n.sash).startsWith('slide') ? n.sash : `turn_${side}`);
    function setSash(base, side = sashSide.value) {
      if (!selNode.value) return;
      if(base==='awning'){selNode.value.awning=true;base='tilt';}else delete selNode.value.awning;
      if (base === 'nohw') { selNode.value.sash = nohwSash(selNode.value, side); selNode.value.no_hw = true; onTypeChange(); return; }
      delete selNode.value.no_hw;
      selNode.value.sash = ['fixed', 'tilt', 'void'].includes(base) ? base : `${base}_${side}`;
      onTypeChange();
    }
    function setAllHinges(side) {
      (function walk(n) {
        if (n.split) return n.children.forEach(walk);
        if (/_[lr]$/.test(n.sash || '') && !String(n.sash).startsWith('slide')) n.sash = n.sash.replace(/_[lr]$/, '_' + side);
      })(c.value.root);
    }

    // ---------- Составные изделия: блоки и соединители ----------
    const CONN_LABELS = { bridge:'Стойка или ригель · предварительно', strip: 'Соединительный профиль', h: 'H-профиль', plate: 'Накладная планка', pipe: 'Соединительная труба', bay: 'Труба с адаптером', corner: 'Угловой квадрат 90°' };
    /** Соединители блоков — только настоящие виды (не адаптеры, пилястры, штульп и детали раздвижных). */
    const CONN_KINDS = ['bridge','strip', 'h', 'plate', 'pipe', 'bay', 'corner'];
    function systemH(sys,list){
      if(!sys || sys.material==='alu' || !/проплекс|proplex/i.test((sys.brand||'')+' '+sys.name))return null;
      const sku=({58:'PR 5.044',70:'352'})[+sys.depth_mm];
      return sku && list.find(a=>a.sku===sku && a.conn_kind==='h');
    }
    const connectors = computed(() => {
      const list=sysAddons.value.filter(a=>CONN_KINDS.includes(a.conn_kind) && jointFits(curSystem.value,a));
      const first=systemH(curSystem.value,list);
      return first?[first,...list.filter(a=>a!==first)]:list;
    });
    const cutting=ref(false), toolBusy=ref(false), cutBox=ref(null), cutState=ref(null);
    const toolNote=ref(''), edgePick=ref(null);
    const cutOptions=computed(()=>straight(connectors.value));
    const toolOff=computed(()=>orderLocked.value||toolBusy.value||!!error.value||busy.value||stale.value||!result.value);
    // false = ordinary selection, null = waiting for first corner, string = first cell path.
    const areaStart=ref(false);
    function resetPaneArea(){
      areaStart.value=false;batch.value=null;manyMode.value=false;
      select(null);toolNote.value='';
    }
    function togglePaneArea(){
      const begin=areaStart.value===false;
      resetPaneArea();
      if(begin)areaStart.value=null;
    }
    function pickMullions(keys){
      if (orderLocked.value || cutting.value || areaStart.value!==false) return;
      const valid = new Set((result.value?.geometry.mullions || []).filter(m=>m.path!==undefined).map(m=>`m:${m.path}:${m.i}`));
      for (const x of result.value?.geometry.cells || []) (x.inner_mullions || []).forEach((_, k) => valid.add(`im:${x.path}:${k}`));
      const list = [...new Set(keys)].filter(k=>valid.has(k));
      if(!list.length)return;
      batch.value=null;multi.value=[];multiU.value=[];manyMode.value=false;toolNote.value='';
      multiM.value=list.length>1?list:[];
      selected.value=list[list.length-1];
    }
    function pickPane(path,opts){
      if(areaStart.value===false){
        if(multi.value.length)toolNote.value='';
        return select(path,opts);
      }
      path=partCell(path)??path;
      if(!isCellSel(path)){resetPaneArea();return}
      if(toolOff.value)return;
      toolNote.value='';
      if(areaStart.value===null){areaStart.value=path;select(path);return}
      try{
        const paths=paneRectangle(result.value.geometry,areaStart.value,path);
        paneBounds(result.value.geometry,'v',paths);
        areaStart.value=false;select(path);multi.value=paths;
      }catch(e){toolNote.value=e.message}
    }
    watch(()=>[c.value?.root,c.value?.system_id,c.value?.width,c.value?.height,cutting.value],()=>{areaStart.value=false});
    function clearCut(){
      cutting.value=false;edgePick.value=null;toolNote.value='';
      cutBox.value?.close();cutState.value=null;
    }
    watch(()=>[c.value?.root,c.value?.system_id,c.value?.width,c.value?.height],clearCut);
    function pointOnFrame(p){
      edgePick.value=null;
      if(!c.value || toolOff.value)return;
      try{
        const pt=edgeAt(c.value,p),b=pt.box;
        const x=p.x-b.x,y=p.y-b.y;
        if(Math.min(x,y,b.w-x,b.h-y)<0||Math.min(x,y,b.w-x,b.h-y)>Math.max(24,+geo.value.frame_h||0)+4)
          throw Error('Нажмите на верхнюю или боковую сторону контура.');
        pt.dir=Math.min(y,b.h-y)<=Math.min(x,b.w-x)?'v':'h';
        pt.at=Math.round(pt.dir==='v'?x:y);
        edgePick.value=pt;
        if(cutting.value)showCut(pt);
      }catch(err){if(cutting.value)toolNote.value=err.message}
    }
    function scissors(){
      if(toolOff.value)return;
      toolNote.value='';
      if(cutting.value){cutting.value=false;return}
      if(edgePick.value&&(selected.value==='*'||String(selected.value).startsWith('u:')))showCut(edgePick.value);
      else cutting.value=true;
    }
    function showCut(pt){
      cutting.value=false;
      const first=cutOptions.value[0];
      cutState.value={...pt,id:first?.id||0};
      aimCut(pt.dir,pt.at);
      cutBox.value.showModal();
    }
    function aimCut(dir,at){
      const s=cutState.value,b=s.box,span=dir==='v'?b.w:b.h;
      s.dir=dir;toolNote.value='';
      if(!(at>=300&&span-at>=300))at=Math.round(span/2);
      const positions=(result.value.geometry.mullions||[]).filter(m=>m.dir===dir && (s.path===''||m.path===s.path||String(m.path).startsWith(s.path+'.')))
        .map(m=>Math.round((dir==='v'?m.x1-b.x:m.y1-b.y)*10)/10).filter(v=>v>=300&&v<=span-300);
      s.axes=[...new Set(positions)].sort((a,b)=>a-b);
      const near=s.axes.filter(v=>Math.abs(v-at)<150 || result.value.geometry.cells.some(c=>c.sash));
      s.at=near.length?near.reduce((a,b)=>Math.abs(a-at)<=Math.abs(b-at)?a:b):at;
    }
    const cutPlan=computed(()=>{
      const s=cutState.value;
      if(!s)return null;
      const art=cutOptions.value.find(a=>a.id===s.id);
      try{
        if(Object.keys(design.value.cross||{}).length||Object.keys(design.value.depth||{}).length)
          throw Error('Есть ручная настройка стоек или узлов. Сохраните вариант и сбросьте настройки осей перед разделением.');
        return {...cutFrame(c.value,catalog.value,s.path,s.dir,Number(s.at),art),art};
      }catch(err){return {reason:err.message}}
    });
    const fastBox=ref(null), fastOpt=reactive({x:2,y:2,scope:'row',note:''});
    const fast=computed(()=>{
      const cells=result.value?.geometry?.cells||[], boxes=c.value?layout(JSON.parse(JSON.stringify(c.value.root)),c.value.width,c.value.height):{};
      const source=cells.find(a=>a.path===selected.value), b=source&&boxes[source.path];
      const strip=(p,d)=>!b?[]:cells.filter(a=>boxes[a.path] && Math.abs(boxes[a.path][p]-b[p])<.1 && Math.abs(boxes[a.path][d]-b[d])<.1);
      const row=strip('y','h'),col=strip('x','w');
      const single=a=>a&&!a.void&&a.parts?.length===1&&a.parts[0].glass?.kind==='glass';
      const glass=single(source)?source.parts[0].glass:null;
      const dest=(fastOpt.scope==='row'?row:fastOpt.scope==='col'?col:cells).filter(a=>a!==source&&single(a));
      const sizes=new Map();let count=0,area=0;
      for(const a of cells)for(const p of a.parts||[]){
        const s=p.glass;if(!s||s.kind!=='glass'||a.void)continue;
        const key=JSON.stringify([s.w,s.h,s.id,s.formula,s.opts,s.tint,s.thickness]);
        if(!sizes.has(key))sizes.set(key,{w:s.w,h:s.h,name:[s.formula||s.name,...(s.opts||[]).map(o=>o.name||o.code||o)].join(' · '),qty:0});
        sizes.get(key).qty++;count++;area+=s.w*s.h;
      }
      return {source,row,col,glass,dest,boxes,rows:[...sizes.values()],count,area:(area/1e6).toFixed(2)};
    });
    function pickStrip(k){
      const paths=fast.value[k].map(a=>a.path);
      if(!paths.length)return;
      batch.value=null;multiM.value=[];multiU.value=[];multi.value=paths.length>1?paths:[];
      fastBox.value.close();toolNote.value='Выбрано полей · '+paths.length;
    }
    async function fastApply(mode){
      if(toolOff.value)return;
      const before=JSON.stringify(c.value),out=JSON.parse(before),owner=activeProd(),{boxes,source,glass,dest}=fast.value;
      let count=result.value.geometry.cells.length;
      fastOpt.note='';
      try{
        if(mode==='grid'){
          const {x,y}=fastOpt;
          if(![x,y].every(n=>Number.isInteger(n)&&n>=1&&n<=12)||x*y<2)throw Error('Задайте от 1 до 12 рядов и колонок, минимум два поля.');
          count+=targets.value.length*(x*y-1);
          if(count>144)throw Error('Максимум 144 поля на изделие.');
          for(const path of targets.value){
            const leaf=getNode(out.root,path),{w,h}=boxes[path];
            if(leaf.split||leaf.sash!=='fixed'||leaf.inner||leaf.addons?.length||leaf.sill)throw Error('Для сетки выберите глухие поля без доборов и подоконника.');
            const plan=planGrid(w,h,{cols:x,rows:y,widths:'',heights:''});
            plan.x[x-1]+=w-Math.round(w);plan.y[y-1]+=h-Math.round(h);
            const tree=gridTree(plan,'v',leaf);
            for(const key of ['frame_art','system_id'])if(leaf[key]!=null)tree[key]=leaf[key];
            if(path==='')out.root=tree;
            else getNode(out.root,parentPath(path)).children[+path.split('.').pop()]=tree;
          }
        }else{
          const opts=fillTargets.value.find(f=>f.path===source.path)?.opts||[];
          if(!glass?.id||!dest.length)throw Error('Выберите исходный пакет и получателей.');
          for(const a of dest){
            const node=getNode(out.root,a.path),r=glassRange(a.path),t=+glass.thickness;
            if(node.inner||r&&!(r[3]?r[3].some(([l,h])=>t>=l&&t<=h):t>=r[0]&&t<=r[1]))throw Error('Толщина не подходит для всех выбранных полей. Сузьте область копирования.');
            node.glass_id=+glass.id;node.glass_opts=[...opts];
          }
          if(!window.confirm('Заменить заполнение в '+dest.length+' полях на '+(glass.formula||glass.name)+' с опциями?'))return;
        }
        toolBusy.value=true;
        const trial=await capi.calc(withMk(out,activeMk.value));
        if(!fastBox.value?.open||orderLocked.value||owner!==activeProd()||JSON.stringify(c.value)!==before)return;
        if(trial.geometry.cells.length!==count)throw Error('Расчёт не подтвердил число полей. Изменения отменены.');
        if(mode==='copy'&&dest.some(a=>+trial.geometry.cells.find(z=>z.path===a.path)?.parts?.[0]?.glass?.id!==+glass.id))throw Error('Проверьте совместимость заполнений.');
        c.value.root=out.root;select(null);fastBox.value.close();await nextTick();
        toolNote.value=mode==='grid'?'Всего полей · '+count:'Пакет скопирован · '+dest.length+' шт.';
      }catch(e){fastOpt.note=e.message}finally{toolBusy.value=false}
    }
    async function applyGlassTool(dir){
      if(toolOff.value)return;
      if(dir&&areaStart.value!==false){toolNote.value='Завершите выбор области.';return}
      const scope=dir&&multi.value.length>1?[...multi.value]:null;
      const owner=activeProd(),before=JSON.stringify(c.value),g=result.value.geometry;
      toolBusy.value=true;toolNote.value='';
      try{
        const plan=dir?balance(c.value,g,dir==='both'?'v':dir,scope):cutPlan.value;
        if(!plan||plan.reason)throw Error(plan?.reason||'Выберите соединитель.');
        let {out}=plan;
        let trial=await capi.calc(withMk(out,activeMk.value));
        if(dir==='both'){
          const second=balance(out,trial.geometry,'h',scope);
          if(second.changes){
            plan.changes+=second.changes;out=second.out;
            trial=await capi.calc(withMk(out,activeMk.value));
          }
        }
        if(owner!==activeProd()||before!==JSON.stringify(c.value)||orderLocked.value||(!dir&&!cutBox.value?.open))return;
        let note;
        if(dir){
          if(areaStart.value!==false||JSON.stringify(scope)!==JSON.stringify(multi.value.length>1?multi.value:null))return;
          verifyPaneScope(g,trial.geometry,scope,dir);
          const [lo,hi]=paneBounds(trial.geometry,dir==='both'?'v':dir,scope);
          if((trial.geometry.frames||[]).length!==(g.frames||[]).length || (g.connectors||[]).some(j=>!trial.geometry.connectors?.some(t=>t.path===j.path&&t.i===j.i&&t.kind===j.kind&&t.sku===j.sku)))throw Error('Состав рам или соединители изменились. Размеры сохранены.');
          if(trial.geometry.cells.length!==g.cells.length)throw Error('Изменилось число полей. Проверьте деление.');
          if(hi-lo>1)throw Error('После расчёта пакеты от '+lo+' до '+hi+' мм. Проверьте деление соседних рядов и типы створок. Размеры сохранены.');
          note=(dir==='v'?'Ширина':'Высота')+' СП · '+lo+(lo===hi?'':'–'+hi+' (округление)')+' мм';
          if(dir==='both'){
            const [a,b]=paneBounds(trial.geometry,'h',scope);
            if(b-a>1)throw Error('Высота пакетов различается. Проверьте деления. Изменения не внесены.');
            note='СП · '+lo+(hi===lo?'':'–'+hi)+' × '+a+(a===b?'':'–'+b)+' мм';
          }
        }else{
          if(trial.geometry.frames.length!==g.frames.length+1||!trial.geometry.connectors?.some(j=>'j:'+j.path+':'+j.i===plan.key && j.kind!=='unresolved' && j.sku===plan.art.sku))
            throw Error('Стык не подтверждён расчётом. Выберите другой соединитель.');
          note='Два контура · '+plan.art.sku+' · двойной щелчок по стыку для замены';
        }
        clearCut();
        if(!dir||plan.changes){
          c.value.root=out.root;
          if(dir&&out.extras?.facade_design)c.value.extras.facade_design=out.extras.facade_design;
          if(!scope)select(dir?null:plan.key);
        }
        await nextTick();
        toolNote.value=note+(scope?' · выбрано '+scope.length:'');
      }catch(err){if(owner===activeProd())toolNote.value=err.message||'Проверьте размеры и соединитель.'}
      finally{toolBusy.value=false}
    }
    const legacyJoint=computed(()=>{
      const g=result.value?.geometry?.connectors?.find(j=>j.sku==='СП-Н');
      const a=systemH(curSystem.value,connectors.value);
      if(!g||!a||orderLocked.value)return null;
      return {key:`j:${g.path}:${g.i}`,sku:a.sku,gap:cgap(a)};
    });
    /** Зазор между рамами у соединителя (ширина − 2 × заход или «добавка к габариту»). */
    const cgap = (a, cn) => Math.round(connectorGap(catalog.value, { ...(cn || {}), article_id: a.id }) * 10) / 10;
    const adapters = computed(() => sysAddons.value.filter(a=>a.conn_kind==='adapter' && jointFits(curSystem.value,a)));
    const connectorGroups = computed(() => {
      const out = {};
      for (const a of connectors.value) (out[a.conn_kind] ??= []).push(a);
      return out;
    });
    const autoAdapter = a => pipeAdapter(a,adapters.value);
    const joinConn = reactive({ article_id: null, adapter_id: 0 });
    watch([connectors,()=>c.value?.system_id], ([l,id],prev) => { if (id!==prev?.[1] || !l.some(x=>x.id===joinConn.article_id)) joinConn.article_id = l[0]?.id ?? null; }, { immediate: true });
    const takesAdapters=a=>['pipe','bay'].includes(a?.conn_kind) && a.sku!=='TY165';
    const joinArt=computed(()=>connectors.value.find(a=>a.id===joinConn.article_id));
    watch(()=>joinConn.article_id,()=>{delete joinConn.steel;},{flush:'sync'});
    const joinPair=computed(()=>autoAdapter(connectors.value.find(a=>a.id===joinConn.article_id)));
    watch([()=>joinConn.article_id,joinPair],()=>{joinConn.adapter_id=joinPair.value?.id||0;},{flush:'sync'});
    function makeUnits(dir, n) {
      error.value = '';
      joinUnits(catalog.value, c.value, dir, n, {...joinConn});
      selected.value = 'j::0';
    }
    const selJoint = computed(() => {
      const sel = String(selected.value ?? '');
      if (!sel.startsWith('j:') || !result.value) return null;
      const g = (result.value.geometry.connectors || []).find((j) => `j:${j.path}:${j.i}` === sel);
      if (!g) return null;
      const node = getNode(c.value.root, g.path);
      if (!node?.join) return null;
      node.connectors ??= [];
      node.connectors[g.i] ??= {};
      return { g, node, i: g.i, conn: node.connectors[g.i] };
    });
    const selJointArt = computed(() => connectors.value.find((a) => +a.id === +selJoint.value?.conn.article_id) || null);
    const jointPair=computed(()=>autoAdapter(selJointArt.value));
    const selJointKind = computed(() => selJointArt.value?.conn_kind || '');
    /** Соединитель «на оси» (эркерная труба, угол по каталогу): зазор зависит от угла и контура, по которому снят размер. */
    const selJointAxial = computed(() => +selJointArt.value?.conn_axis > 0);
    const MEASURES = [{ v: 'out', t: 'по наружному контуру' }, { v: 'in', t: 'по внутреннему контуру' }, { v: 'axis', t: 'по осям соединителей' }];
    /** Цифры узла для подписи под разрезом: зазор, лицо изнутри/снаружи (с учётом ручной правки), угол. */
    const jointNums = computed(() => {
      const sj = selJoint.value;
      if (!sj) return {};
      const g = sj.g, gap = Math.round(10*(g.dir === 'v' ? g.w : g.h))/10;
      const kind = g.kind || selJointKind.value;
      return { kind, gap, fin: Math.round(+(g.face_in ?? gap) || 0), fout: Math.round(+(g.face_out ?? gap) || 0), width: +g.width || 0, engage: +g.engage || 0,
        adapter: !!g.adapter, chambers: result.value?.system?.chambers || 3, axis: g.axis || null, measure: g.measure || '', size: +g.size || 0,
        angle: ['bay', 'corner'].includes(kind) || g.axis ? (+sj.conn.angle || +g.angle || (kind === 'corner' ? 90 : 135)) : 0 };
    });
    const jointFrameIndex=computed(()=>{
      const name=curSys.value?.name||'';
      if(!/про(плекс|plex)|proplex/i.test(name))return null;
      if(/out.door/i.test(name))return +sysDepth.value===70?13:10;
      return +sysDepth.value===58?0:+sysDepth.value===70?(/comfort/i.test(name)?4:6):null;
    });
    const jointSection = computed(() => {
      const n = jointNums.value;
      if (!n.kind) return '';
      return connSection({ steel:steelOn(selJoint.value.conn,selJointArt.value),sku:selJoint.value.g.sku,flip:selJoint.value.conn.flip ?? selJoint.value.g.flip,adapter_sku:selJoint.value.g.adapter_sku,frameIndex:jointFrameIndex.value,kind: n.kind, gap: n.gap, fin: n.fin, fout: n.fout, angle: n.angle, depth: sysDepth.value, frame: result.value?.geometry.frame_h,
        width: n.width, engage: n.engage, adapter: n.adapter, chambers: n.chambers, axis: n.axis, size: n.size, measure: n.measure });
    });
    function setConn(key, v) {
      const sj = selJoint.value;
      if (!sj) return;
      if(key==='flip'){sj.node.connectors[sj.i]={...sj.conn,flip:!!v};return;}
      if(key==='article_id' && +sj.conn.article_id===+v)return;
      // Пролёт узла = блоки + прежние зазоры (у вложенного узла — не весь габарит изделия)
      const span = sj.node.sizes.reduce((a, b) => a + (+b || 0), 0) + gapSum(sj.node);
      const updated={ ...sj.conn, [key]: v };
      if(key==='article_id'){
        updated.adapter_id=autoAdapter(connectors.value.find(a=>a.id===v))?.id||0;
        for(const field of ['fixings','angle','measure','flip','face_in','face_out','steel'])delete updated[field];
      }
      const trial={connectors:sj.node.connectors.slice()};
      trial.connectors[sj.i]=updated;
      refreshGaps(catalog.value,trial);
      // Сумма блоков = пролёт − соединители: последний блок забирает разницу
      const gaps = trial.gaps.reduce((a, b) => a + b, 0);
      const s = [...sj.node.sizes];
      s[s.length - 1] = span - gaps - s.slice(0, -1).reduce((a, b) => a + b, 0);
      if (s[s.length - 1] < 300) { error.value = 'Блок не может быть меньше 300 мм'; return; }
      Object.assign(sj.node,trial,{sizes:s});
    }
    function unjoin() {
      const sj = selJoint.value;
      if (!sj) return;
      const first = sj.node.children[0];
      if (sj.g.path === '') c.value.root = first;
      else {
        const pp = sj.g.path.split('.');
        const parent = getNode(c.value.root, pp.slice(0, -1).join('.'));
        parent.children[+pp[pp.length - 1]] = first;
      }
      selected.value = '*';
    }

    // ---------- Отмена и повтор изменений ----------
    const past = ref([]);
    const future = ref([]);
    let lastSnap = null;
    let restoring = false;
    let snapTimer = null;
    watch(c, (v) => {
      if (!v || swapping) return; // смена изделия списка: история — своя у каждого изделия
      clearTimeout(snapTimer);
      // Серия быстрых правок (ввод числа, перетаскивание) — один шаг истории
      snapTimer = setTimeout(() => {
        const snap = JSON.stringify(v);
        if (restoring) { restoring = false; lastSnap = snap; return; }
        if (lastSnap !== null && snap !== lastSnap) {
          past.value.push(lastSnap);
          if (past.value.length > 60) past.value.shift();
          future.value = [];
        }
        lastSnap = snap;
      }, 350);
    }, { deep: true });
    const canUndo = computed(() => past.value.length > 0);
    const canRedo = computed(() => future.value.length > 0);
    function restore(snap) {
      restoring = true;
      c.value = JSON.parse(snap);
      if (selected.value !== '*') selected.value = c.value.root.split ? '0' : '';
    }
    /** Зеркально всё изделие (лево ↔ право); история — как у любой правки, отменяется ↶. */
    function mirrorAll() {
      error.value = '';
      const why = mirrorConstruction(c.value);
      if (why) { error.value = why; return; }
      selected.value = null;
      multi.value = [];
      multiM.value = [];
      multiU.value = [];
      cellModal.value = false;
    }
    function undo() {
      // Правка только что сделана и ещё не записана шагом (пауза 350 мс) — сначала записать, потом отменить именно её
      const now = JSON.stringify(c.value);
      if (!restoring && lastSnap !== null && now !== lastSnap) { past.value.push(lastSnap); lastSnap = now; future.value = []; }
      if (!past.value.length) return;
      clearTimeout(snapTimer);
      future.value.push(lastSnap ?? JSON.stringify(c.value));
      const snap = past.value.pop();
      lastSnap = snap;
      restore(snap);
    }
    function redo() {
      if (!future.value.length) return;
      clearTimeout(snapTimer);
      past.value.push(lastSnap ?? JSON.stringify(c.value));
      const snap = future.value.pop();
      lastSnap = snap;
      restore(snap);
    }
    const reportButtons=computed(()=>c.value&&!c.value.item&&result.value?reportLinks(specTabs.value,dealer):[]);
    function openReportLink(r){
      if(busy.value||stale.value||error.value||tab.value||!reportButtons.value.includes(r))return;
      pop.value='';drawer.value='';
      reviewStart.value=r.tab==='engineering'?r.key:'heat';
      tab.value=r.tab;
    }
    function onKey(e) {
      if(e.altKey){
        const r=reportKey(e,reportButtons.value);
        if(!r||typingIn(e.target)||typingIn(document.activeElement)||tab.value||pop.value||ctx.value!=null||
           busy.value||stale.value||error.value||emptyOrder.value||document.querySelector('dialog[open], [role="dialog"][aria-modal="true"], .modal__box'))return;
        e.preventDefault();openReportLink(r);return;
      }
      if(e.key==='Escape'&&areaStart.value!==false){resetPaneArea();return}
      if (!(e.ctrlKey || e.metaKey) || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if ((k === 'z' || k === 'я') && !e.shiftKey) { e.preventDefault(); undo(); }
      else if (k === 'y' || k === 'н' || ((k === 'z' || k === 'я') && e.shiftKey)) { e.preventDefault(); redo(); }
    }
    onMounted(() => window.addEventListener('keydown', onKey));
    onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
    /**
     * Delete (или Backspace) на чертеже: выбран импост — убрать импост (несколько выбранных — все), импост в створке — его,
     * створка или заполнение створки — створка становится глухой. Не срабатывает при вводе в поле, в открытых окнах,
     * в 3D / «Живом» и пока изделие пересчитывается (чертёж ещё старый).
     */
    const typingIn = (el) => !!el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || !!el.isContentEditable);
    function onDelKey(e) {
      if(emptyOrder.value)return;
      if ((e.key !== 'Delete' && e.key !== 'Backspace') || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
      if (orderLocked.value) return; // заказ под замком — чертёж только смотрим
      if (typingIn(e.target) || typingIn(document.activeElement)) return;
      // в выпадающих списках (стекло, клиент) и окнах Backspace правит их поиск, а не изделие
      if (e.target?.closest?.('.fsel, .cpick, .cm, .bar-drop, [role="dialog"]')) return;
      const modalOpen = (cellModal.value && selNode.value && selCell.value) || (jointModal.value && selJoint.value);
      if (!c.value || !result.value || modalOpen || sealDlg.value || mountDlg.value || ctx.value !== null || pop.value || tab.value || priceEdit.value !== null) return;
      if (photo.value || turning.value || free3d.value || calcDue || calcFailed || busy.value) return;
      const sel = selected.value;
      if (sel === null || sel === '*') return;
      const s = String(sel);
      let done = false;
      if (s.startsWith('m:')) {
        done = multiM.value.length > 1 && multiM.value.includes(s) ? removeBars(multiM.value) : removeMullion();
      } else if (s.startsWith('im:')) {
        if (multiM.value.length > 1 && multiM.value.includes(s)) done = removeBars(multiM.value);
        else if (selInner.value) { removeInner(); done = true; }
      } else if (s.startsWith('p:')) {
        const cellPath = /^p:(.*):\d+$/.exec(s)?.[1];
        if (cellPath !== undefined && makeFixed([cellPath])) { selected.value = cellPath; done = true; }
      } else if (isCellSel(sel)) {
        done = makeFixed(multi.value.length > 1 ? [...multi.value] : [sel]);
      }
      if (done) { e.preventDefault(); hint.value = ''; error.value = ''; }
    }
    onMounted(() => window.addEventListener('keydown', onDelKey));
    onBeforeUnmount(() => window.removeEventListener('keydown', onDelKey));
    /**
     * Нажатие на чертёж: поле ввода в панели теряет фокус. Импост гасит нажатие мыши (чтобы тянуть его) —
     * без этого фокус оставался бы в поле, и Delete стирал бы цифры вместо импоста.
     */
    function blurField(e) {
      const a = document.activeElement;
      if (typingIn(a) && !a.contains(e.target)) a.blur();
    }

    // ---------- Окно соединителя и изменение размера перетаскиванием рамы ----------
    const jointModal = ref(false);
    function openJointModal(key) {
      selected.value = key;
      jointModal.value = true;
    }
    /** Значения лица соединителя из справочника — подсказка для ручной правки. */
    const jointDefaults = computed(() => {
      const a = connectors.value.find((x) => +x.id === +selJoint.value?.conn.article_id);
      return { in: a?.conn_face_in ?? a?.addon_size ?? 0, out: a?.conn_face_out ?? a?.addon_size ?? 0 };
    });
    /**
     * H-профиль: широкая и узкая сторона. a — сторона, что по справочнику смотрит на улицу (лицо снаружи), b — в комнату;
     * flip — развёрнут. Подсказка — какую сторону каким цветом ламинировать.
     */
    const jointH = computed(() => {
      const sj = selJoint.value;
      if (!sj || selJointKind.value !== 'h') return null;
      const own = (k) => Math.round(+(sj.conn[k] ?? jointDefaults.value[k === 'face_in' ? 'in' : 'out']) || 0);
      const a = own('face_out'), b = own('face_in'), flip = !!sj.conn.flip;
      const st = flip ? b : a, rm = flip ? a : b;
      const w = (x, y) => (x > y ? 'широкая' : 'узкая');
      if(hasThickSide(sj.g.sku)){
        const outward=sj.conn.flip ?? true;
        const film=(side,id)=>sj.g.lam && [side,'both','diff'].includes(lamMode.value)
          ? (catalog.value.colors || []).find(x=>+x.id===+id)?.name || 'плёнка' : 'без плёнки';
        return {asymmetric:true,flip:outward,equal:false,
          lam:`Снаружи — ${outward?'толстая':'тонкая'} сторона · ${film('out',c.value.color_out_id)}. Изнутри — ${outward?'тонкая':'толстая'} · ${film('in',c.value.color_in_id)}`};
      }
      if(a===b && sj.g.sku==='СП-Н')return {a,b,flip,equal:true,symmetric:true,lam:'СП-Н · одинаковые полки. Для ламинации используются цвета снаружи и изнутри.'};
      if (a === b) return { a, b, flip, equal: true, lam: 'У сторон H-профиля одна ширина лица — укажите в справочнике «Лицо снаружи» и «Лицо изнутри», чтобы цех знал, какую сторону ламинировать' };
      const film = (id) => (catalog.value.colors || []).find((x) => x.id === id)?.name || '';
      const lm = lamMode.value, parts = [];
      if (['out', 'both', 'diff'].includes(lm)) parts.push(`${w(st, rm)} сторона (${st} мм) — цветом снаружи «${film(c.value.color_out_id)}»`);
      if (['in', 'both', 'diff'].includes(lm)) parts.push(`${w(rm, st)} сторона (${rm} мм) — цветом изнутри «${film(c.value.color_in_id)}»`);
      return { a, b, flip, equal: false, lam: parts.length ? 'Ламинировать: ' + parts.join('; ') : `К улице — ${w(st, rm)} сторона (${st} мм)` };
    });
    function onResize({ axis, value }) {
      onEditDim({ total: true, axis, value: Math.round(value) });
    }

    /**
     * Растягивание одного блока составного изделия.
     * Поперёк деления (у блоков «рядом» — верх/низ) меняется только высота этого блока — блоки получаются разной высоты;
     * если блок выходит за габарит — габарит растёт, остальные блоки остаются как были.
     * Вдоль деления — граница с соседним блоком (или внешний край — тогда растёт габарит).
     */
    function onResizeUnit({ path, side, w, h, dw, dh }) {
      error.value = '';
      const pp = parentPath(path);
      if (pp === null) return;
      const J = getNode(c.value.root, pp);
      if (!J?.join) return;
      const i = +path.split('.').pop();
      const n = J.children.length;
      const v = J.split === 'v';
      const isRoot = pp === '';
      const frames = result.value?.geometry.frames || [];
      const rects = layout(c.value.root, c.value.width, c.value.height);
      const pr = rects[pp];
      const across = v ? pr.h : pr.w;
      const perpSide = v ? (side === 'top' || side === 'bottom') : (side === 'left' || side === 'right');
      if (perpSide) {
        // Текущие поперечные размеры всех блоков — по фактическим рамам
        const cur = J.children.map((_, k) => {
          const fr = frames.find((f) => f.path === (pp === '' ? String(k) : `${pp}.${k}`));
          return fr ? { s: v ? fr.h : fr.w, o: (v ? fr.y - pr.y : fr.x - pr.x) } : { s: across, o: 0 };
        });
        let s = v ? h : w;
        let o = cur[i].o;
        if (side === 'top' || side === 'left') o = cur[i].o + cur[i].s - s;
        let grow = 0, shift = 0;
        if (o < 0) { if (!isRoot) { s += o; o = 0; } else { grow += -o; shift = -o; o = 0; } }
        if (o + s > across + grow) { if (!isRoot) s = across - o; else grow += o + s - (across + grow); }
        if (s < 300) { error.value = 'Блок не может быть меньше 300 мм'; return; }
        J.perp = cur.map((p, k) => (k === i ? { s: Math.round(s), o: Math.round(o) } : { s: Math.round(p.s), o: Math.round(p.o + shift) }));
        if(isRoot && v && side==='bottom' && !o && balconyBase(c.value,i) && s>=cur[1-i].s+cur[1-i].o)c.value.height=Math.round(s);
        if (grow) c.value[v ? 'height' : 'width'] = Math.round(across + grow);
        // Все блоки снова на весь пролёт — поперечные размеры не нужны
        const full = v ? c.value.height : c.value.width;
        if (isRoot && J.perp.every((p) => p.o === 0 && Math.abs(p.s - full) < 1)) delete J.perp;
        return;
      }
      // Вдоль деления
      const d = v ? dw : dh;
      const s = [...J.sizes];
      const growsOuter = (side === 'right' || side === 'bottom') ? i === n - 1 : i === 0;
      if (growsOuter) {
        if (!isRoot) { error.value = 'Внешний край вложенного блока меняется вместе с изделием'; return; }
        s[i] += d;
        if (s[i] < 300) { error.value = 'Блок не может быть меньше 300 мм'; return; }
        J.sizes = s;
        c.value[v ? 'width' : 'height'] += d;
        return;
      }
      const nb = (side === 'right' || side === 'bottom') ? i + 1 : i - 1;
      s[i] += d; s[nb] -= d;
      if (s[i] < 300 || s[nb] < 300) { error.value = 'Блок не может быть меньше 300 мм'; return; }
      J.sizes = s;
    }

    /** Выбранный блок (u:путь): его рама и номер. */
    const selBlock = computed(() => {
      const sel = String(selected.value ?? '');
      if (!sel.startsWith('u:')) return null;
      const f = (result.value?.geometry.frames || []).find((x) => 'u:' + x.path === sel);
      return f ? { f, path: f.path, n: (result.value.geometry.frames.indexOf(f) + 1) } : null;
    });
    const blockNode = computed(() => (selBlock.value ? getNode(c.value.root, selBlock.value.path) : null));
    const blockGroups=computed(()=>sysGroups.value.map(group=>({...group,
      list:group.list.filter(s=>sameBlockSeries(curSystem.value,s) && +s.id!==+curSystem.value.id)
    })).filter(group=>group.list.length));
    function setBlockSystem(id) {
      if(id&&!blockGroups.value.some(g=>g.list.some(s=>+s.id===+id)))return;
      const n = blockNode.value;
      if (!n) return;
      if (id && id !== c.value.system_id) n.system_id = id; else delete n.system_id;
    }
    function resetBlock() {
      const b = selBlock.value;
      if (!b) return;
      const J = getNode(c.value.root, parentPath(b.path));
      const i = +b.path.split('.').pop();
      if (J?.perp) {
        J.perp[i] = null;
        if (J.perp.every((p) => !p)) delete J.perp;
      }
    }

    /** Импост в створке перетащили: пересчитываем размеры частей заполнения по фактическим границам. */
    function onMoveInner({ path, i, delta }) {
      error.value = '';
      // Импост из выбранной группы — двигается вся группа этого направления (и импосты рамы, и в других створках)
      const key = `im:${path}:${i}`;
      if (multiM.value.length > 1 && multiM.value.includes(key)) {
        const dir = barOf(key)?.m.dir;
        moveMany(selMullions.value.filter((x) => x.m.dir === dir).map((x) => [x, delta]));
        return;
      }
      const cell = cellIndex.value.get(path);
      const node = getNode(c.value.root, path);
      if (!cell || !node?.inner) return;
      const v = node.inner.split === 'v', gz = cell.glazing;
      const pts = [v ? gz.x : gz.y, ...cell.inner_mullions.map((m) => (v ? m.x1 : m.y1)), v ? gz.x + gz.w : gz.y + gz.h];
      const sizes = pts.slice(1).map((p, k) => p - pts[k]);
      sizes[i] += delta; sizes[i + 1] -= delta;
      if (sizes.some((x) => x < 100)) { error.value = 'Часть заполнения не может быть меньше 100 мм'; return; }
      node.inner.sizes = sizes.map((x) => Math.round(x));
    }

    // ---------- Контекстное меню: разделить раму через соединитель ----------
    const ctx = ref(null);
    const ctxBox = ref(null);
    /**
     * Импост под точкой щелчка (мм изделия): импосты рамы (m:путь:номер) и в створках (im:путь:номер).
     * Попадание — в пределах ширины профиля (не меньше ±25 мм, чтобы узкий импост легко «поймать»), ближайший.
     */
    function mullionAt(x, y) {
      const g = result.value?.geometry;
      if (!g) return null;
      let best = null;
      const test = (m, key, inner) => {
        const v = m.dir === 'v';
        const d = Math.abs(v ? x - m.x1 : y - m.y1);
        const a = v ? y : x, lo = Math.min(v ? m.y1 : m.x1, v ? m.y2 : m.x2), hi = Math.max(v ? m.y1 : m.x1, v ? m.y2 : m.x2);
        if (a < lo - 5 || a > hi + 5 || d > Math.max(25, (+m.t || 0) / 2 + 5)) return;
        if (!best || d < best.d) best = { d, key, inner, dir: m.dir, len: Math.round(+m.len || hi - lo) };
      };
      for (const m of g.mullions || []) if (m.path !== undefined && !m.inner) test(m, `m:${m.path}:${m.i}`, false);
      for (const cl of g.cells || []) (cl.inner_mullions || []).forEach((m, k) => test(m, `im:${cl.path}:${k}`, true));
      return best && { key: best.key, inner: best.inner, dir: best.dir, len: best.len };
    }
    /** «Удалить импост» из меню правой кнопки — так же, как кнопка «✕ Убрать» у выбранного импоста. */
    function ctxRemoveMullion() {
      if(orderLocked.value||busy.value||stale.value)return;
      const key = ctx.value?.mull?.key;
      ctx.value = null;
      if (!key) return;
      error.value = '';
      selected.value = key;
      if (key.startsWith('im:')) removeInner(); else removeMullion();
    }
    /**
     * Профиль у элемента (алюминий): правой кнопкой по импосту — его профиль, по ячейке — профиль рамы блока.
     * Список — артикулы этой роли у системы блока (profile_alts, где их больше одного); первый — профиль системы по умолчанию.
     */
    // система блока: ближайший узел с system_id по пути (у составного — своя у блока), иначе изделия
    const sysAt = (path) => {
      let n = c.value.root, sid = +c.value.system_id;
      if (!n.join && n.system_id) sid = +n.system_id;
      for (const p of path ? String(path).split('.') : []) { n = n?.children?.[+p]; if (n && !n.join && n.system_id) sid = +n.system_id; }
      return sid;
    };
    const ctxProf = computed(() => {
      const x = ctx.value, alts = catalog.value?.profile_alts || {};
      if (!x || !c.value) return null;
      if (x.mull?.inner) {
        // Импост в створке: свой профиль у каждого (inner.m_arts), список — импосты системы блока
        const im = /^im:(.*):(\d+)$/.exec(String(x.mull.key));
        if (!im) return null;
        const cp = im[1], cn = cp === '' ? c.value.root : getNode(c.value.root, cp);
        const node = cn?.inner, list = alts[sysAt(cp)]?.mullion, i = +im[2];
        if (!node?.split || !list) return null;
        return { kind: 'm', node, i, list, cur: +(node.m_arts?.[i] || list[0].id), title: 'Профиль импоста в створке' };
      }
      if (x.mull) {
        const m = !x.mull.inner && /^m:(.*):(\d+)$/.exec(x.mull.key);
        if (!m) return null;
        const node = m[1] === '' ? c.value.root : getNode(c.value.root, m[1]), list = alts[sysAt(m[1])]?.mullion;
        if (!node || !list) return null;
        return { kind: 'm', node, i: +m[2], list, cur: +(node.m_arts?.[m[2]] || list[0].id), title: 'Профиль импоста' };
      }
      if (x.cell == null) return null;
      const root = c.value.root, k = root.join ? String(x.cell).split('.')[0] : null;
      const node = k != null && k !== '' ? root.children?.[+k] : root;
      const list = node && !node.join ? alts[sysAt(k ?? '')]?.frame : null;
      if (!list) return null;
      return { kind: 'f', node, list, cur: +(node.frame_art || list[0].id), title: 'Профиль рамы' + (k != null && k !== '' ? ' блока ' + (+k + 1) : '') };
    });
    /** Обработка: подпись отметки — во второй ряд, если соседняя слева ближе 6 % длины и сама в первом ряду. */
    function machRow(p, j) {
      let row = 0;
      for (let k = 1; k <= j; k++) row = (p.marks[k].pos - p.marks[k - 1].pos) / p.len < 0.06 ? 1 - row : 0;
      return row;
    }
    /** Поставить профиль элементу из меню; профиль системы по умолчанию — снять ручной выбор. */
    function setProf(id) {
      const p = ctxProf.value;
      if (!p || orderLocked.value) return;
      const def = id === p.list[0].id;
      if (p.kind === 'm') {
        const m = { ...(p.node.m_arts || {}) };
        if (def) delete m[p.i]; else m[p.i] = id;
        if (Object.keys(m).length) p.node.m_arts = m; else delete p.node.m_arts;
      } else if (def) delete p.node.frame_art;
      else p.node.frame_art = id;
      ctx.value = null;
    }
    function openCtx(e) {
      const cell = result.value?.geometry.cells.find((x) => e.x >= x.x && e.x <= x.x + x.w && e.y >= x.y && e.y <= x.y + x.h);
      // Направление по умолчанию — где щелчок ближе к середине: у боковой кромки — «друг над другом» (иначе блок у края
      // получится узким), у верхней / нижней — «рядом». Эркер и угол всё равно ставятся рядом (ctxSplit)
      const W = c.value.width, H = c.value.height;
      const dir = Math.min(e.x, W - e.x) / W <= Math.min(e.y, H - e.y) / H ? 'h' : 'v';
      // Положение щелчка внутри ячейки — для «Импост в этой точке» (кратно 10 мм)
      const r = cell ? spanOf(cell.path) : null;
      const snap = (v) => Math.round(v / 10) * 10;
      const geo = r ? { lx: snap(e.x - r.x), ly: snap(e.y - r.y), cw: Math.round(r.w), ch: Math.round(r.h) } : {};
      // Щелчок по импосту (рамы или в створке) — в меню «Удалить импост», сам импост подсвечивается выбором
      const mull = mullionAt(e.x, e.y);
      if(orderLocked.value||busy.value||stale.value||error.value)return;
      const g=result.value?.geometry;
      const inside=(b,pad=0)=>e.x>=b.x-pad && e.x<=b.x+b.w+pad && e.y>=b.y-pad && e.y<=b.y+b.h+pad;
      const joint=g?.connectors?.find(j=>inside(j,4));
      const jointKey=joint?'j:'+joint.path+':'+joint.i:null;
      const bar=!joint && g?.facade_bars?.filter(b=>inside(b,1)).sort((a,b)=>Number(b.dir===mull?.dir)-Number(a.dir===mull?.dir))[0];
      const move=bar && lineMode.value && facadeAxes(c.value)?.list.some(a=>a.key===bar.axis_key);
      const plan=move?crossPlan(c.value,bar,e.x,e.y,g.cells,g.facade_nodes||[]):null;
      const title=joint?'Соединитель':bar?(bar.dir==='v'?'Стойка X ':'Ригель Y ')+bar.axis+' мм':mull?(mull.inner?'Импост створки':'Импост'):cell?.sash?'Створка '+cell.sash.n:cell?.void?'Проём':cell?'Заполнение':'Рама';
      batch.value=null;multi.value=[];multiM.value=[];multiU.value=[];
      if(joint)selected.value=jointKey;
      else if(mull)selected.value=mull.key;
      else if(cell)selected.value=cell.path;
      if(bar)axisPick.value=bar.axis_key;
      const hole=cell?.void ? {w:Math.round(cell.light?.w||cell.w),h:Math.round(cell.light?.h||cell.h)}:null;
      const node=cell && getNode(c.value.root,cell.path);
      const fill=cell?.void?'без заполнения':catalog.value.glass.find(a=>+a.id===+(node?.glass_id||c.value.glass_id))?.name||'по изделию';
      ctx.value={...e,...geo,cell:r?cell.path:null,mull,hole,steelById:{},dir:mull?.dir||dir,left:e.clientX,top:e.clientY,
        joint,jointKey,title,bar,move,plan,sash:!!cell?.sash,inner:!!node?.inner,fill,half:false,
        mx:geo.lx,my:geo.ch-geo.ly,level:mull&&barOf(mull.key)?levelOf(barOf(mull.key).m):null};
      ctxPrev.value=null;
      nextTick(fitCtx);
    }
    function fitCtx(){
      const el=ctxBox.value,x=ctx.value;
      if(!el||!x)return;
      x.left=Math.max(8,Math.min(x.clientX,window.innerWidth-el.offsetWidth-8));
      x.top=Math.max(8,Math.min(x.clientY,window.innerHeight-el.offsetHeight-8));
    }
    function ctxProfile(){
      const bar=ctx.value.bar;
      ctx.value=null;
      showPanel('size');
      nextTick(()=>{
        const box=workstation.value;
        const details=box.querySelector('.review-dora');
        if(details)details.open=true;
        const target=details?.querySelectorAll('select')[bar.dir==='v'?0:1] || box.querySelector('[aria-label="Ось профиля"]');
        target?.scrollIntoView({block:'center'});target?.focus();
      });
    }
    function ctxLevels(){
      ctx.value=null;showPanel('size');
      nextTick(()=>{const field=workstation.value.querySelector('[data-splice]');field?.scrollIntoView({block:'center'});field?.focus()});
    }
    function ctxInner(dir){
      const path=ctx.value.cell;
      ctx.value=null;
      if(orderLocked.value||stale.value||busy.value)return;
      const node=getNode(c.value.root,path);
      if(!node)return;
      if(dir && !node.inner){
        const box=geo.value?.cells?.find(x=>x.path===path)?.glazing;
        if(!box || (dir==='v'?box.w:box.h)<240){hint.value='Для двух частей заполнения нужно по 120 мм с каждой стороны.';return;}
        node.inner={split:dir,sizes:[],children:[{},{}]};
      }
      openCellModal(path);cmTab.value='inner';
    }
    function ctxCross(dir){
      const plan=ctx.value?.plan;
      ctx.value=null;
      if(!plan||!lineMode.value||orderLocked.value||stale.value||busy.value||error.value)return;
      const cross={...design.value.cross,[plan.id]:dir};
      if(plan.fields)c.value.root=insertCross(c.value.root,plan);
      c.value.extras.facade_design={...design.value,system:curSys.value.code,cross};
      selected.value='*';
      nextTick(()=>{hint.value='Проверьте соединение в узле '+plan.id.replace('@',' × ')+' мм, крепления и передачу нагрузки.'});
    }
    /**
     * Импост в точке щелчка правой кнопкой. Если ячейка уже в ряду с тем же направлением — импост добавляется в этот ряд
     * (без лишней вложенности), иначе ячейка делится на две части. Части не меньше 230 мм.
     */
    function ctxParts(e,dir){
      const span=dir==='v'?e.cw:e.ch;
      const value=dir==='v'?e.mx:e.my;
      if(!Number.isInteger(span)||(!e.half&&!Number.isInteger(value)))return null;
      const a=e.half?Math.round(span/2):dir==='v'?value:span-value;
      return a>=230 && span-a>=230?[a,span-a]:null;
    }
    function ctxShift(){
      const e=ctx.value,lv=e?.level;
      if(!e?.mull||orderLocked.value||isFacadeSystem.value||busy.value||stale.value||!Number.isInteger(lv)||lv<1)return;
      const x=barOf(e.mull.key);
      if(!x?.node||selected.value!==e.mull.key)return;
      const delta=(lv-levelOf(x.m))*(x.m.dir==='v'?1:-1);
      if(!delta||moveMany([[x,delta]]))ctx.value=null;
    }
    function ctxMullion(dir) {
      if(orderLocked.value||busy.value||stale.value)return;
      const e = ctx.value;
      const pair=e&&ctxParts(e,dir);
      if(!pair)return;
      ctx.value = null;
      hint.value = '';
      error.value = '';
      const path = e?.cell;
      const node = path != null ? getNode(c.value.root, path) : null;
      const r = node ? spanOf(path) : null;
      if (!node || !r || node.split) return;
      if(isFacadeSystem.value && (node.sash!=='fixed' || geo.value?.cells?.length>=144)){hint.value='Выберите глухое поле. На фасаде допускается до 144 полей.';return;}
      const span = Math.round(dir === 'v' ? r.w : r.h);
      const [a,b]=pair;
      if(span!==a+b){hint.value='Размер изменился. Выберите поле ещё раз.';return;}
      const MIN = 230;
      if (a < MIN || b < MIN) {
        hint.value = `Импост сюда не встанет: части получатся ${a} и ${b} мм, а нужно не меньше ${MIN} мм. Щёлкните дальше от края.`;
        return;
      }
      const pp = parentPath(path);
      const parent = pp !== null ? getNode(c.value.root, pp) : null;
      if (parent && parent.split === dir && !parent.join && parent.sizes?.length === parent.children.length) {
        const i = +path.split('.').pop();
        const sizes = parent.sizes.slice();
        if(!(sizes[i]-a>=230)){hint.value='Проверьте размер соседней части.';return;}
        sizes.splice(i, 1, a, sizes[i] - a);
        parent.children.splice(i + 1, 0, { sash: 'fixed', ...(node.glass_id ? { glass_id: node.glass_id } : {}) });
        parent.sizes = sizes;
        selected.value = path;
      } else {
        c.value.root = splitCell(c.value.root, path, dir, 2, span);
        const splitNode=getNode(c.value.root,path);
        splitNode.sizes = [a, b];
        splitNode.children[1]={sash:'fixed',...(node.glass_id?{glass_id:node.glass_id}:{})};
        selected.value = (path === '' ? '' : path + '.') + 0;
      }
      multi.value = [];
    }
    /** Эркер и угол 90° поворачивают блоки вокруг вертикальной оси — ставятся только между блоками рядом. */
    const turnsBlocks = (a) => a?.conn_kind === 'bay' || a?.conn_kind === 'corner';
    // ----- Соединители в меню: название целиком (бренд и пояснение в скобках — мельче), «Как встанет» — разрез узла -----
    const connMetaMap = computed(() => new Map(connectors.value.map((a) => {
      let name = String(a.name || '').trim(), brand = '';
      const b = String(a.fit_brand || '').trim();
      if (b && name.toLowerCase().startsWith(b.toLowerCase() + ' ')) { brand = name.slice(0, b.length); name = name.slice(b.length + 1); }
      if(a.conn_kind==='bridge')name=((ctx.value?.dir||selJoint.value?.g.dir)==='h'?'Ригель':'Стойка')+' · '+a.addon_size+' мм';
      if(hasThickSide(a.sku))name='Н-соединитель';
      if(['PR 5.056','PR 5.068.70'].includes(a.sku))name='Труба с адаптерами';
      if(['PR 5.058','355'].includes(a.sku))name='Квадрат 90°';
      if(a.sku==='159')name='Скрытый соединитель «лапша»';
      if(['PR 5.021','PR 5.021.70'].includes(a.sku))name='Соединительная планка';
      const m = name.match(/^(.*\S)\s+(\([^()]*\))$/);
      return [a.id, { brand, name: m ? m[1] : name, note: m ? m[2] : '' }];
    })));
    const connMeta = (a) => connMetaMap.value.get(a?.id) || { brand: '', name: String(a?.name || ''), note: '' };
    /** Зазор соединителя в меню — с адаптерами, если отмечено (у трубы «на оси» адаптеры зазор не меняют — как в расчёте). */
    const pgap = a=>a?cgap(a):0;
    /** Соединитель для «Как встанет»: под курсором / в фокусе, иначе первый. */
    const ctxPrev = ref(null);
    const ctxSteel=a=>!!(a?.metal && (ctx.value?.steelById?.[a.id] ?? a.metal.default));
    const ctxPrevArt = computed(() => connectors.value.find((a) => a.id === ctxPrev.value) || connectors.value[0] || null);
    /** Угол узла для разреза: у эркера, угла и соединителей «на оси» — по справочнику, иначе прямой. */
    const ctxAngle = (a) => (a && (+a.conn_axis > 0 || a.conn_kind === 'bay' || a.conn_kind === 'corner') ? connAngle(a, 0) : 0);
    /** Блоки друг над другом и прямой узел — разрез сбоку: рисунок повёрнут (рамы сверху и снизу, улица слева). */
    const ctxTurn = computed(() => {
      const a = ctxPrevArt.value, z = ctxAngle(a);
      return ctx.value?.dir === 'h' && !!a && !turnsBlocks(a) && !(z > 0 && z < 180);
    });
    const ctxCut = computed(() => {
      if (ctx.value?.dir !== 'h') return 'разрез сверху · блоки рядом';
      if (turnsBlocks(ctxPrevArt.value)) return 'разрез сверху · ставится только рядом';
      return ctxTurn.value ? 'разрез сбоку · блоки друг над другом' : 'разрез сверху';
    });
    /** Узел в разрезе по данным справочника — так же, как его посчитает расчёт (зазор, ширина и заход, ось, угол по виду). */
    const ctxPrevSvg = computed(() => {
      const a = ctxPrevArt.value;
      if (!a || !ctx.value) return '';
      const gap = pgap(a), ax = +a.conn_axis || 0, kind = a.conn_kind;
      const face = (v) => (v !== null && v !== undefined && v !== '' ? Math.max(0, +v || 0) : gap);
      const turn = ctxTurn.value;
      return connSection({ steel:ctxSteel(a),sku:a.sku,adapter_sku:autoAdapter(a)?.sku,frameIndex:jointFrameIndex.value,kind, gap, fin: face(a.conn_face_in), fout: face(a.conn_face_out),
        angle: ctxAngle(a), depth: sysDepth.value, frame: result.value?.geometry.frame_h,
        width: +a.conn_width || 0, engage: +a.conn_engage || 0, adapter: !!autoAdapter(a), chambers: result.value?.system?.chambers || 3,
        axis: ax > 0 ? [ax, +a.conn_axis_out || ax, +a.conn_axis_in || ax] : null, size: +a.addon_size || 0, measure: ax > 0 ? 'out' : '',
        brief: true, turn, fs: turn ? 2.4 : ax > 0 || kind === 'bay' || kind === 'corner' ? 1.9 : 1.3, ext: turn ? 8 : 22 });
    });
    function ctxSplit(dir, articleId) {
      if(orderLocked.value||busy.value||stale.value)return;
      const e = ctx.value;
      ctx.value = null;
      error.value = '';
      const forced = dir === 'h' && turnsBlocks(connectors.value.find((a) => a.id === articleId));
      if (forced) dir = 'v';
      const unit = unitAt(c.value.root, c.value.width, c.value.height, e.x, e.y);
      if (unit === null) { error.value = 'Щёлкните по раме или ячейке, а не по соединителю'; return; }
      try {
        const art=connectors.value.find(a=>a.id===articleId);
        const conn={article_id:articleId,adapter_id:autoAdapter(art)?.id||0};
        if(art?.metal && e.steelById?.[articleId]!=null)conn.steel=e.steelById[articleId];
        selected.value = splitFrameAt(catalog.value, c.value, unit, dir, dir === 'v' ? e.x : e.y, conn);
        // Подсказка — после смены выделения (оно стирает подсказки)
        if (forced) nextTick(() => { hint.value = 'Эркер и угол ставятся только между блоками рядом — рама разделена вертикально.'; });
      } catch (err) {
        error.value = err.message;
      }
    }

    // ---------- Окно настроек ячейки (двойной щелчок на плоском чертеже) ----------
    const cellModal = ref(false);
    const cmBox = ref(null);
    // Compact choices: use the same catalog IDs and existing calculation functions.
    const hwChoiceNote=ref('');
    const activeSash=n=>n?.sash!=='void'&&isSashNode(n);
    const hardwareDisabledAll=computed(()=>noHwAll.value&&!(targets.value.length===1&&(isDoor(selNode.value?.sash)||String(selNode.value?.sash||'').startsWith('slide'))));
    function hardwareContexts(kind){
      const out=[];
      const sysForPath=path=>{
        let id=c.value.system_id,n=c.value.root;
        for(const i of String(path??'').split('.').filter(Boolean)){
          n=n?.children?.[+i];if(n?.system_id)id=n.system_id;
        }
        return {system:catalog.value.systems.find(s=>+s.id===+id),node:n,product:c.value,access:catalog.value.access?.[id]};
      };
      if(kind==='door'){
        const walk=(n,path='')=>{if(n?.split)n.children?.forEach((ch,i)=>walk(ch,path?path+'.'+i:String(i)));else if(isDoor(n?.sash))out.push(sysForPath(path));};
        walk(c.value.root);
      }else for(const path of targets.value){const ctx=sysForPath(path);if(isWinSash(ctx.node))out.push(ctx);}
      return out;
    }
    const hardwareSummary=computed(()=>{
      if(hardwareDisabledAll.value||selNode.value?.no_hw)return 'Без фурнитуры';
      if(targets.value.length>1)return 'Настройки выбранных створок';
      const n=selNode.value;
      if(isAluSystem.value)return catalog.value?.hw_kits?.find(k=>+k.id===+n?.hw_kit_id)?.name||(n?.hw_kit_id===-1?'По позициям':'Авто по массе');
      return catalog.value?.hardware?.find(h=>+h.id===sashHwId.value)?.name||'Настроить';
    });
    const deskSystem=computed(()=>{
      const id=c.value?.root?sysAt(selCell.value?.path):null;
      return catalog.value?.systems?.find(s=>+s.id===+id)||curSys.value;
    });
    const productSets=computed(()=>{
      const linked=(stale.value||busy.value||!c.value?.root?[]:result.value?.geometry?.cells||[]).filter(x=>{
        if(!x.sash||isDoor(x.type))return false;
        const n=x.path===''?c.value.root:getNode(c.value.root,x.path);
        return n && !n.hardware_id && !n.no_hw && isWinSash(n);
      });
      const weights=new Map((result.value?.engineering?.leaves||[]).map(y=>[y.n,y.kg]));
      const mass=linked.reduce((m,x)=>Math.max(m,weights.get(x.sash.n)||0),0);
      return [...hwFor('window').map(h=>({value:h.id,sku:h.sku||h.article,label:h.name,limit:+h.max_sash_kg,
        detail:h.required_axis?'Паз '+h.required_axis+' мм':'',disabled:hwBlocked(h),reason:hwBlocked(h)?'Проверьте паз системы и створки':h.max_sash_kg>0&&mass>h.max_sash_kg?'Есть створка тяжелее '+h.max_sash_kg+' кг':''})),
        {value:0,label:'Без фурнитуры'}];
    });
    async function previewPart(path,it,to){
      const original=c.value,before=JSON.stringify(original),owner=activeProd();
      const available=()=>!dealer&&!orderLocked.value&&!busy.value&&!stale.value&&!aluKits.value&&owner===activeProd()&&
        c.value===original&&before===JSON.stringify(original)&&selCell.value?.path===path&&
        selCell.value.hw_kit?.items?.some(x=>x.id===it.id&&x.slot===it.slot&&x.alts?.some(a=>+a.id===+to&&+a.active===1&&!a.bad));
      if(!available())throw Error();
      const copy=JSON.parse(before);
      kitSwap(it,+to,path===''?copy.root:getNode(copy.root,path));
      const calc=await capi.calc(withMk(copy,activeMk.value));
      if(!available())throw Error();
      return {calc,apply:()=>{if(!available())return false;kitSwap(it,+to,selNode.value);return true}};
    }
    async function previewHardware(id,product,path){
      if(!id||busy.value||stale.value||dealer||!result.value)throw Error('Дождитесь пересчёта');
      const before=JSON.stringify(c.value),out=JSON.parse(before),owner=activeProd();
      const at=p=>p===''?out.root:getNode(out.root,p);
      const node=at(path);
      const cells=result.value.geometry.cells.filter(x=>x.sash);
      let affected=[path];
      if(product){
        affected=cells.filter(x=>{
          const n=at(x.path);
          return n&&isWinSash(n)&&!n.hardware_id&&!n.no_hw;
        }).map(x=>x.path);
        out.hardware_id=id;
        if(out.extras)delete out.extras.no_hw;
      }else if(aluKits.value){
        node.hw_kit_id=id;
        if(isDoor(node.sash)){
          delete node.door_pair;delete node.door_length;
          if(node.door_parts){const {closer,bolt}=node.door_parts;node.door_parts={...(closer?{closer}:{}),...(bolt?{bolt}:{})}}
        }
      }else if(isDoor(node.sash)){
        out.door_hardware_id=id;
        affected=cells.filter(x=>isDoor(at(x.path)?.sash)).map(x=>x.path);
      }else node.hardware_id=id;
      if(!affected.length)throw Error('Нет связанных створок');
      const calc=await capi.calc(withMk(out,activeMk.value));
      if(owner!==activeProd()||JSON.stringify(c.value)!==before)throw Error('Изделие изменено');
      return {calc,affected};
    }
    function selectProductSet(v){
      if(!orderLocked.value&&!busy.value&&!stale.value&&pickable(productSets.value,v))setHwAll(+v);
    }
    function hardwareChoices(kind){
      const contexts=hardwareContexts(kind);
      const list=(catalog.value?.hardware||[]).filter(h=>(kind==='door')===(h.kind==='door')).map(h=>{
        const reason=hardwareIssue(h,contexts);
        return {value:h.id,sku:h.sku||h.article,limit:+h.max_sash_kg,label:h.name,detail:h.required_axis?'Паз '+h.required_axis+' мм':'',disabled:!!reason,reason};
      });
      if(kind!=='window')return list;
      const h=(catalog.value?.hardware||[]).find(h=>+h.id===+c.value.hardware_id);
      const reason=h?hardwareIssue(h,contexts):'Комплект изделия не задан';
      return [{value:'',label:'Как у изделия'+(h?' · '+h.name:''),disabled:!!reason,reason},...list];
    }
    function hardwareValues(kind){
      return selNodes.value.filter(kind==='window'?isWinSash:activeSash).map(n=>kind==='window'?(n.hardware_id||''):(n.acc_handle||''));
    }
    function hardwareMixed(kind){return new Set(hardwareValues(kind).map(String)).size>1;}
    function hardwareValue(kind){return hardwareValues(kind)[0]??'';}
    function pickHardware(kind,v){
      if(orderLocked.value||hardwareDisabledAll.value||!pickable(hardwareChoices(kind),v))return;
      if(kind==='door'){if(targets.value.length===1&&isDoor(selNode.value?.sash))c.value.door_hardware_id=+v;return;}
      setAll('hardware_id',+v||undefined,isWinSash);
    }
    function kitTile(k){
      return {value:k.id,limit:+k.kg_to,sku:k.sku?displayMaterialSku({t:'hw_kits',id:k.id,sku:k.sku},materialAliases.value):'',label:[k.brand,k.name].filter(Boolean).join(' · '),detail:[+k.kg_2>0?'2 шт до '+k.kg_2+' кг':'',(+k.kg_to>0?'до '+k.kg_to+' кг':['tilt_turn','turn','tilt'].includes(k.opening)?'Допустимая масса не задана':'')].filter(Boolean).join(' · ')};
    }
    function aluKitChoices(){
      const n=selNode.value;
      const list=[{value:'',label:'Авто по массе',preview:{mark:'A'}} ,...kitsFor(n).map(k=>kitTile(k,'extra'))];
      if(isDoor(n?.sash)&&doorPartCats.value.some(d=>d.k!=='bolt'))list.push({value:-1,label:'Без комплекта — по позициям'});
      return list;
    }
    function pickKit(v){if(!orderLocked.value&&targets.value.length===1&&!hardwareDisabledAll.value&&!selNode.value?.no_hw&&pickable(aluKitChoices(),v)){
      const n=selNode.value;n.hw_kit_id=+v||undefined;
      if(isDoor(n.sash)){delete n.door_pair;delete n.door_length;}
      if(+v!==-1&&isDoor(n.sash)&&n.door_parts){const {closer,bolt}=n.door_parts;n.door_parts={...(closer?{closer}:{}),...(bolt?{bolt}:{})};hwChoiceNote.value='Полный комплект выбран; отдельные основные позиции сброшены.';}
    }}
    function doorChoices(d){
      const ctx=doorContext();
      const preset=selNode.value?.door_pair;
      const byType=preset && ({handle:({arc:'Ручка-дуга',bar:'Прямая ручка'})[preset]||'Нажимной гарнитур',lock:({latch:'С защёлкой',multi:'Многозапорный'})[preset]||'Роликовый с бочонком'})[d.k];
      const label=byType?byType+' · по типу':d.k==='closer'||d.k==='bolt'?'Не добавлять':aluKits.value&&selNode.value?.hw_kit_id===-1?'Не выбрано':'Авто / по комплекту';
      const choices=d.list.map(k=>{
        const kind=doorPartKind(d.k,k);
        let reason=doorPartIssue(k,d.k,ctx);
        // Не предлагаем ручку-скобу ПВХ, пока для неё нет явного роликового замка этого материала.
        if(pullMode()&&((d.k==='lock'&&kind!=='roller')||(d.k==='strike'&&['multi','latch'].includes(kind))))reason='Для этой ручки нужен замок с бочонком и его планка';
        if(!aluKits.value&&d.k==='handle'&&kind==='pull'&&!doorPartCats.value.find(x=>x.k==='lock')?.list.some(x=>doorPartKind('lock',x)==='roller'&&!doorPartIssue(x,'lock',ctx)))reason='Нет роликового замка ПВХ в справочнике';
        if(!aluKits.value&&d.k==='lock'&&kind==='roller'&&!doorPartCats.value.find(x=>x.k==='handle')?.list.some(x=>doorPartKind('handle',x)==='pull'&&!doorPartIssue(x,'handle',ctx)))reason='Нет ручки-скобы ПВХ в справочнике';
        const sku=k.sku?displayMaterialSku({t:'hw_kits',id:k.id,sku:k.sku},materialAliases.value):'';
        return {value:k.id,label:[k.brand,k.name].filter(Boolean).join(' · '),sku,detail:doorPartDetail(k,d.k),disabled:!!reason,reason};
      });
      const sortKey=x=>String(x.label).toLocaleLowerCase('ru');
      choices.sort((a,b)=>sortKey(a).localeCompare(sortKey(b),'ru',{numeric:true}));
      const slot={hinge:['door_hinge','hinge_top','hinge_bottom','hinge_mid'],handle:['handle'],lock:['drive'],cyl:['cylinder'],strike:['striker'],closer:['closer'],bolt:['bolt']}[d.k];
      const autoRows=(!busy.value&&!stale.value&&!aluKits.value?selCell.value?.hw_kit?.items||[]:[]).filter(it=>slot.includes(it.slot));
      const option={value:'',label:label+(autoRows.length?' · '+autoRows.map(it=>it.name).join('; '):''),sku:autoRows.map(it=>it.sku).filter(Boolean).join(' / '),detail:!autoRows.length&&!aluKits.value&&!['closer','bolt'].includes(d.k)?(choices.length?'Артикулы — если заданы правила набора':'Нет отдельных позиций ПВХ. Добавьте товар с артикулом в справочник.') : (!choices.length?'Нет отдельных позиций в справочнике':'')};
      const picked=doorPick.value?.rows.find(r=>r.k===d.k);
      if(picked)Object.assign(option,{label:'Авто · '+(picked.name||picked.issue),sku:picked.sku,detail:picked.issue||''});
      const current=selNode.value?.door_parts?.[d.k]?.id;
      if(current&&!choices.some(x=>+x.value===+current))choices.unshift({value:current,label:'Текущая позиция недоступна',reason:'Проверьте материал или доступ к товару',disabled:true});
      return [option,...choices];
    }
    function pickDoor(d,v){if(!orderLocked.value&&!hardwareDisabledAll.value&&!selNode.value?.no_hw&&targets.value.length===1&&isDoor(selNode.value?.sash)&&pickable(doorChoices(d),v))setDoorPart(d,'id',+v);}
    function slideChoices(){return [{value:'',label:'По комплекту'},...slideHandles.value.map(k=>kitTile(k,'handle'))];}
    function pickSlide(v){if(!orderLocked.value&&!hardwareDisabledAll.value&&!selNode.value?.no_hw&&targets.value.length===1&&String(selNode.value?.sash||'').startsWith('slide')&&pickable(slideChoices(),v))setSlideHandle('id',+v);}
    function handleColorChoices(){return [{value:'',label:'Как у изделия'},...accList('handle').map(a=>({value:a.id,label:a.name,sku:a.sku||a.article}))];}
    function pickHandleColor(v){if(!orderLocked.value&&!hardwareDisabledAll.value&&pickable(handleColorChoices(),v))setAll('acc_handle',+v||undefined,activeSash);}
    function optionChoices(grp){return grp.list.map(o=>({value:o.id,label:o.name,detail:o.descr,sku:o.sku||o.article||o.code}));}
    function optionValue(grp){const list=grp.list.filter(o=>effOpts.value.includes(o.id)).map(o=>o.id);return grp.choice==='one'?(list[0]??''):list;}
    function pickOption(grp,v){const o=grp.list.find(x=>String(x.id)===String(v));if(o&&!orderLocked.value&&!hardwareDisabledAll.value&&!selNode.value?.no_hw&&targets.value.length===1)toggleOpt(o,grp);}
    function paramChoices(p){
      const auto=hwParamAuto(p);
      const kit=!busy.value&&!stale.value&&targets.value.length===1?selCell.value?.hw_kit:null;
      const sku=paramSku(p.code,kit?.items);
      const current=String(selNode.value?.hw_params?.[p.code]??'');
      const row=(value,label)=>({value,label,sku:current===String(value)?sku:'',skuHint:current===String(value)&&kit?'По составу':'После расчёта'});
      return [row('','Авто'+(auto?' · '+auto:'')),...vals(p.raw||p.vals).map(([v,l])=>row(v,String(l)))];
    }
    function pickParam(p,v){const current=sashHwParams.value.find(x=>x.code===p.code);if(current&&!orderLocked.value&&!busy.value&&!stale.value&&!hardwareDisabledAll.value&&!selNode.value?.no_hw&&targets.value.length===1&&pickable(paramChoices(current),v))setHwParam(p.code,v);}
    function openCellModal(path) {
      // Двойной щелчок по одной из выбранных ячеек — правим все выбранные, иначе только эту
      if (!multi.value.includes(path)) multi.value = [];
      selected.value = path;
      cmTab.value = 'main';
      // разделы «Комплектация» и «Детали» открыты, если на створке уже что-то изменено; дальше — как оставил пользователь
      cmOpen.par = true;
      cmOpen.kit = !!(selNode.value?.hw_edit || selCell.value?.hw_kit?.grip);
      hwChoiceNote.value = '';
      loadPhotoIndex();
      cellModal.value = true;
      setTimeout(() => cmBox.value?.focus(), 0);
    }
    // Вкладки окна: «Створка» (открывание, заполнение, ручка, сетка), «Фурнитура», «Стекло», «Импост» — только нужные
    const cmTab = ref('main');
    const cmOpen = reactive({ par: false, kit: false });
    /** Ось фурнитурного паза, по которой посчитаны створки (своя у створки / изделия — важнее системы). */
    const axisUsed = computed(() => [...new Set((result.value?.geometry?.cells || []).map((x) => x.hw_kit?.params?.axis).filter(Boolean))]);
    const axisNow = computed(() => axisUsed.value.join(' / ') || result.value?.system?.hw_axis || '');
    /** Ось паза профильной системы изделия (пусто — не задана, по набору фурнитуры). */
    const sysAxis = computed(() => String((catalog.value?.systems || []).find((s) => s.id === c.value?.system_id)?.hw_axis || ''));
    const axisTitle = computed(() => {
      const sys = result.value?.system?.hw_axis;
      return 'Ось фурнитурного паза: по ней подбираются ответные планки, петли, ножницы и зацепы.'
        + (sys ? ' У системы — ' + sys + ' мм.' : ' У системы не задана — берётся из набора фурнитуры (параметр «Ось паза»).')
        + (c.value?.hw_params?.axis ? ' На изделии выбрана ' + c.value.hw_params.axis + ' мм — кнопкой «паз» рядом с системой.'
          : axisUsed.value.length && String(axisUsed.value.join()) !== String(sys || '') && sys ? ' В расчёте другая: выбрана в комплектации створки.' : '')
        + '\nСменить на изделии — кнопка «паз» рядом с профильной системой. По умолчанию для системы: «Сборка окна» → «Профильные системы» → система → «Параметры» → «Фурнитура»'
        + (can('catalog') ? ' (щелчок — открыть).' : '.');
    });
    /**
     * Кнопка «паз 9 / 13» у профильной системы: ось изделия (своя — выделена), у створок разная — «9/13».
     * Набор фурнитуры не различает ось (в расчёте её нет) — кнопка неактивна.
     */
    const axisBtn = computed(() => {
      const x = c.value;
      if (!x || x.item || !hasWindowSash.value || noHwAll.value || !result.value) return null;
      if (!(result.value.geometry?.cells || []).some((cl) => cl.hw_kit)) return null;
      const used = axisUsed.value, own = String(x.hw_params?.axis || ''), sys = sysAxis.value;
      if (!used.length) {
        return { text: own || sys || '—', own: !!own, mixed: false, can: false, sys,
          title: 'Набор фурнитуры не различает ось паза 9 / 13 мм — детали одни для любого паза.' };
      }
      const mixed = used.length > 1;
      const eff = mixed ? '' : used[0];
      const next = mixed ? (sys || '13') : eff === '9' ? '13' : '9';
      return { text: mixed ? used.join('/') : eff, own: !!own, mixed, can: true, sys, next,
        title: 'Ось фурнитурного паза изделия: ' + (mixed ? 'у створок разная (' + used.join(' и ') + ' мм)' : eff + ' мм')
          + (own ? ' — выбрана на изделии' : sys ? ' — как у профильной системы' : ' — по набору фурнитуры') + '.'
          + '\nЩелчок — ' + next + ' мм для всех створок: ответные планки, петли, ножницы, прижимы и зацепы подберутся под этот паз.' };
    });
    function toggleAxis() {
      const b = axisBtn.value;
      if (!b?.can) return;
      setGroove(b.next,b.sys);
    }
    function setGroove(axis,sys){
      const hp = { ...(c.value.hw_params || {}) };
      // Как у системы — своё не храним (сменят ось системы — изделие пойдёт за ней)
      if (axis === sys) delete hp.axis; else hp.axis = axis;
      // Профиль зацепов KBE 9 / 13 идёт за осью; другой профиль (REHAU, VEKA…) — выбор пользователя, не трогаем
      if (['k9', 'k13'].includes(hp.prof)) delete hp.prof;
      if (Object.keys(hp).length) c.value.hw_params = hp; else delete c.value.hw_params;
      // Ось — на всё изделие: своя ось у створок снимается
      (function walk(n) {
        if (n.split) return n.children.forEach(walk);
        if (!n.hw_params) return;
        delete n.hw_params.axis;
        if (['k9', 'k13'].includes(n.hw_params.prof)) delete n.hw_params.prof;
        if (!Object.keys(n.hw_params).length) delete n.hw_params;
      })(c.value.root);
    }
    const cmHwOn = computed(() => {
      const n = selNode.value;
      if (isFacadeSystem.value) return false;
      return selNodes.value.some(n=>n.sash!=='void' && isSashNode(n));
    });
    /** Выбранные опции, кроме «по умолчанию» (что изменено против стандарта). */
    const cmHwPicked = computed(() => optGroups.value.flatMap((g) => g.list).filter((o) => effOpts.value.includes(o.id) && !+o.is_default));
    const cmGlassPicked = computed(() => (catalog.value.glass_options || []).filter((o) => effGlassOpts.value.includes(o.id)));
    const cmTabs = computed(() => {
      const n = selNode.value;
      if (!n) return [];
      const sash = !isFacadeSystem.value && !!n.sash && n.sash !== 'fixed';
      const t = [{ k: 'main', l: sash ? (isDoor(n.sash) ? 'Дверь' : 'Створка') : 'Ячейка', title: 'Открывание, заполнение, ручка, москитная сетка' }];
      if (cmHwOn.value) t.push({ k: 'hw', l: 'Фурнитура', b: cmHwPicked.value.length + (n.hw_edit ? 1 : 0) || '', title: 'Петли, прижимы и другие опции, комплектация набора, детали створки' });
      if (catalog.value.glass_options?.length || catalog.value.glass_bars?.length) t.push({ k: 'glass', l: 'Стекло', b: cmGlassPicked.value.length + (n.bars ? 1 : 0) || '', title: 'Закалка, плёнки, раскладка и другое' });
      if (sash && targets.value.length === 1) t.push({ k: 'inner', l: 'Импост', b: n.inner ? n.inner.children.length : '', title: 'Импост внутри створки' });
      return t;
    });
    const cmTabNow = computed(() => (cmTabs.value.some((t) => t.k === cmTab.value) ? cmTab.value : 'main'));
    /** Что выбрано на других вкладках — строкой на первой. */
    const cmSummary = computed(() => {
      const n = selNode.value, out = [];
      if (!n) return out;
      const has = (k) => cmTabs.value.some((t) => t.k === k);
      if (has('hw') && (cmHwPicked.value.length || n.hw_edit)) out.push({ k: 'hw', tab: 'Фурнитура', t: [...cmHwPicked.value.map((o) => o.name), ...(n.hw_edit ? ['детали изменены'] : [])].join(', ') });
      if (has('glass') && cmGlassPicked.value.length) out.push({ k: 'glass', tab: 'Стекло', t: cmGlassPicked.value.map((o) => o.name).join(', ') });
      if (has('inner') && n.inner) out.push({ k: 'inner', tab: 'Импост', t: (n.inner.split === 'v' ? 'вертикальный' : 'горизонтальный') + ', ' + n.inner.children.length + ' части' });
      return out;
    });
    const onEscModal = (e) => { if (e.key === 'Escape') { cellModal.value = false; ctx.value = null; jointModal.value = false; pop.value = ''; } };
    onMounted(() => window.addEventListener('keydown', onEscModal));
    onBeforeUnmount(() => window.removeEventListener('keydown', onEscModal));

    // ---------- Открывание створок ----------
    const openMode = ref(null);       // null | 'turn' | 'tilt' — для всех створок
    const openCells = ref({});         // path → 'turn' | 'tilt'
    const cellMode = (cell, mode) => {
      const kind = cell.type.replace(/_[lr]$/, '');
      if (kind === 'fixed') return null;
      if (kind === 'tilt') return 'tilt';
      if (mode === 'tilt') return kind === 'tilt_turn' ? 'tilt' : null;
      return 'turn';
    };
    function applyOpen(mode) {
      const out = {};
      for (const cell of result.value?.geometry.cells || []) {
        const m = mode && cellMode(cell, mode);
        if (m) out[cell.path] = m;
      }
      openCells.value = out;
    }
    function cycleOpen() {
      openMode.value = openMode.value ? null : 'turn';
      applyOpen(openMode.value);
    }
    function toggleOpen(path) {
      const cell = cellIndex.value.get(path);
      if (!cell) return;
      const cur = openCells.value[path];
      const kind = cell.type.replace(/_[lr]$/, '');
      const next = !cur ? cellMode(cell, 'turn') : cur === 'turn' && kind === 'tilt_turn' ? 'tilt' : null;
      const o = { ...openCells.value };
      if (next) o[path] = next; else delete o[path];
      openCells.value = o;
    }

    // ---------- Свои шаблоны изделий ----------
    const ownRows = ref([]);
    const myTemplates = computed(() => ownRows.value.map((r) => {
      let con = r.construction;
      try { if (typeof con === 'string') con = JSON.parse(con); } catch { con = null; }
      return con ? { id: r.id, name: r.name, con, tpl: { w: con.width, h: con.height, root: () => JSON.parse(JSON.stringify(con.root)) } } : null;
    }).filter(Boolean));
    async function loadOwn() {
      if (dealer) return; // свои шаблоны — у фирмы; дилеру — только общие
      try { ownRows.value = (await api.adminList('product_templates')).data; } catch { /* таблицы может не быть до миграции */ }
    }
    async function saveOwn() {
      const name = prompt('Название шаблона (например: «Эркер 3 створки», «Окно с фрамугой 3 части»):', meta.name || '');
      if (!name) return;
      try {
        await api.adminCreate('product_templates', { name: name.slice(0, 120), grp: 'Мои шаблоны', sort: 100,
          construction: JSON.parse(JSON.stringify({ ...c.value, quantity: 1 })) });
        await loadOwn();
        saveOk.value = true; saveMsg.value = `Шаблон «${name}» сохранён — он в списке шаблонов слева`;
      } catch (e) { saveOk.value = false; saveMsg.value = e.message; }
    }
    function applyOwn(t) {
      const keep = c.value;
      c.value = { ...fixDicts(JSON.parse(JSON.stringify(t.con))), ...pick(keep, ['color_out_id', 'color_in_id', 'coat', 'markup_pct', 'markup_glass_pct', 'markup_assembly_pct', 'markup_install_pct', 'acc']), quantity: 1 };
      selected.value = '*';
      syncHandleOut();
    }
    async function removeOwn(t) {
      if (!confirm(`Удалить шаблон «${t.name}»?`)) return;
      await api.adminDelete('product_templates', t.id);
      loadOwn();
    }
    onMounted(loadOwn);
    // Цель для шаблонов в заголовке появляется в документе после монтирования страницы
    const topReady = ref(false);
    onMounted(() => (topReady.value = !!document.getElementById('topbar-slot')));
    // Перенос панели зависит от режима навигации, длина подписей — от места для кнопок.
    const wideMq = typeof matchMedia === 'function' ? matchMedia('(min-width: 901px)') : null;
    const wideTop = ref(!!wideMq?.matches);
    const longLabels = ref(false);
    const onWide = e => { wideTop.value = e.matches; };
    wideMq?.addEventListener?.('change', onWide);
    const barTop = computed(() => topReady.value && wideTop.value);
    let tbRo = null, tbFrame=0;
    onMounted(() => {
      const tb = document.querySelector('.topbar');
      if (!tb || typeof ResizeObserver !== 'function') return;
      tbRo = new ResizeObserver(() => {
        cancelAnimationFrame(tbFrame);
        tbFrame=requestAnimationFrame(()=>{
        document.documentElement.style.setProperty('--tb-h', tb.getBoundingClientRect().height + 'px');
        const ribbon = document.querySelector('.qc-ribbon');
        longLabels.value = !!ribbon && ribbon.clientWidth >= 1000;
        });
      });
      tbRo.observe(tb);
    });
    onBeforeUnmount(() => {
      wideMq?.removeEventListener?.('change', onWide);
      tbRo?.disconnect();
      cancelAnimationFrame(tbFrame);
      document.documentElement.style.removeProperty('--tb-h');
    });

    // ---------- Объёмный поворот ----------
    const ay = ref(0);
    const ax = ref(-8);
    const free3d = ref(false);
    // Восстанавливаем только выбранный человеком режим. Инструменты чертежа могут временно скрывать сцену.
    const modeKey = scoped('ctor.startView');
    const pref = key => { try { return localStorage.getItem(key); } catch { return null; } };
    const gardenLink = route.query.view === 'garden';
    const savedView = pref(modeKey);
    const liveChoice = ref(gardenLink || route.query.view === 'live' || (route.query.view !== 'drawing' && savedView === 'live'));
    const photo = ref(liveChoice.value);
    function chooseView(live) {
      cancelTurnLoad();
      photo.value = liveChoice.value = live;
      try { localStorage.setItem(modeKey,live?'live':'drawing'); } catch {}
      if (live && free3d.value) exit3d();
    }
    const grid = reactive({whole:true,widths:'',heights:'',cols:2, rows:3, first:'v', edge:500, note:''});
    const mqDesign=computed(()=>curSys.value?.code?.startsWith('AH-MQMK50-') && !c.value?.root?.join);
    const axisPick=ref('v'), nodePick=ref(''), meetingOpen=ref(false);
    const scopedOpt=k=>computed(()=>c.value?.extras?.[k]?.system===curSys.value?.code ? (c.value?.extras?.[k]||{}) : {});
    const design=scopedOpt('facade_design'), meeting=scopedOpt('meeting');
    function saveDesign(k,v) {
      if (!orderLocked.value && (mqDesign.value || (curSys.value?.code==='GF50-STD'&&!c.value?.root?.join&&['levels','cross'].includes(k))))
        c.value.extras.facade_design={...design.value,system:curSys.value.code,[k]:v};
    }
    function saveMeeting(k,v) {
      if (!orderLocked.value) c.value.extras.meeting={...meeting.value,system:curSys.value.code,[k]:v};
    }
    function setDepth(v) {
      const next={...design.value.depth};
      if(v) next[axisPick.value]=v; else delete next[axisPick.value];
      saveDesign('depth',next);
    }
    function resetAxes(){saveDesign('depth',{});saveDesign('cross',{});}
    const axes=computed(()=>[...new Map((geo.value?.facade_bars||[]).filter(r=>r.axis_key).map(r=>[r.axis_key,r])).values()]);
    const orphan=computed(()=>Object.keys(design.value.depth||{}).some(k=>k.length>1&&!axes.value.some(b=>b.axis_key===k)) ||
      Object.keys(design.value.cross||{}).some(k=>!geo.value?.facade_nodes?.some(n=>n.id===k)));
    watch(geo,g=>{
      if(!g?.facade_nodes?.some(n=>n.id===nodePick.value))nodePick.value=g?.facade_nodes?.[0]?.id||'';
      if(axisPick.value.length>1&&!axes.value.some(b=>b.axis_key===axisPick.value))axisPick.value='v';
    },{immediate:true});
    const sectionRole = ref(''), missingSections = reactive({});

    const glassDepths = computed(() => [...new Set((geo.value?.cells || []).flatMap(x => [x.glass, ...(x.parts || []).map(p => p.glass)])
      .filter(x => x && x.kind !== 'panel' && +x.thickness).map(x => +x.thickness))].join(' / '));
    const aluSections = computed(() => {
      if (!isAluSystem.value || c.value?.item) return [];
      const names = isFacadeSystem.value ? {frame:'Стойка',mullion:'Ригель',fac_press:'Прижим',fac_cap:'Крышка'}
        : {frame:'Рама',mullion:'Импост',sash:'Створка',sash_out:'Наружная створка',bead:'Штапик',threshold:'Порог'};
      const parts=(result.value?.cuts||[]).filter(x=>(names[x.role] || (x.role==='addon' && /^(XJ-(65|75)K05|CS45\.1[01]|4512)$/.test(x.sku))) && (!isFacadeSystem.value || !['frame','mullion'].includes(x.role)));
      if(isFacadeSystem.value) for(const b of axes.value) {
        const role=b.dir==='v'?'frame':'mullion';
        if(!parts.some(x=>x.role===role && x.sku===b.sku))parts.push({...b,role});
      }
      return parts.sort((a,b)=>Object.keys(names).indexOf(a.role)-Object.keys(names).indexOf(b.role)).map(cu=>{
        const role=cu.role,label=role==='addon'?'Разворот '+cu.sku:names[role];
        if (!cu) return [];
        const pair = String(cu.dims || sectionInfo(cu.sku)?.dims || '').match(/([0-9.,]+)\s*[x×х*]\s*([0-9.,]+)/i);
        const face = pair ? Number(pair[1].replace(',','.')) : role==='frame' ? geo.value.frame_h : role==='mullion' ? geo.value.mullion_h : 0;
        const depth = pair ? Number(pair[2].replace(',','.')) : role==='frame' ? sysDepth.value : 0;
        const scale = Math.min(175/(depth||1),60/(face||1));
        const image = missingSections[cu.sku] ? '' : materialPhoto(cu.sku,true).src;
        const lengths=[...new Set((isFacadeSystem.value && ['frame','mullion'].includes(role) ?
          (geo.value?.facade_bars||[]).filter(b=>b.sku===cu.sku && b.dir===(role==='frame'?'v':'h')) : cu.list||[]).map(x=>x.len))].sort((a,b)=>a-b).join(' · ');
        return {lengths,role,id:role+cu.sku,label,sku:cu.sku,face,depth,dims:face && depth ? face+' × '+depth : '',image,w:depth*scale,h:face*scale};
      });
    });
    const sectionPart = computed(() => aluSections.value.find(x=>x.id===sectionRole.value || x.role===sectionRole.value));
    const fieldPath=ref(null);
    const fieldInfo=computed(()=>fieldPath.value==null?null:geo.value?.cells?.find(x=>x.path===fieldPath.value));
    watch([()=>c.value,()=>c.value?.system_id],()=>{fieldPath.value=null;});
    const sectionBig=ref(false), chosenBar=ref(null);
    let lastHit=0, lastPart='';
    watch(geo,()=>{chosenBar.value=null;});
    function inspectPart(role,large=false) {
      if(role?.field!=null){
        fieldPath.value=role.field;sectionRole.value='';return;
      }
      fieldPath.value=null;
      const id=role?.axis_key || role;
      const now=Date.now();
      sectionBig.value=!!large || (id===lastPart && now-lastHit<450);
      lastPart=id;lastHit=now;
      chosenBar.value=role?.axis_key?role:null;
      if (role?.node) {nodePick.value=role.node;showPanel('size');sectionRole.value='';return;}
      if (role?.axis_key) {
        axisPick.value=role.axis_key;
        sectionRole.value=(role.dir==='v'?'frame':'mullion')+role.sku;
        return;
      }
      if (isAluSystem.value) sectionRole.value = role==='sash_out' && !aluSections.value.some(x=>x.role===role) ? 'sash' : role;
    }
    watch([() => c.value, () => c.value?.system_id],()=>{sectionRole.value='';workstation.value?.close();nodeEdit.value=false;grid.widths=grid.heights='';meetingOpen.value=false;axisPick.value='v';grid.note='';});
    const hardwareOptions=ref(null),productDesk=ref(null);
    function openHardware(){
      pop.value='';
      if(productDesk.value?.show && !error.value && !isAluSystem.value && !c.value?.item){
        productDesk.value.show(selCell.value?.path);
        return;
      }
      if(!hardwareOptions.value?.open)hardwareOptions.value?.showModal();
    }
    const workstation=ref(null), panel=ref('size'), nodeEdit=ref(false);
    const tech=computed(()=>result.value && !error.value&&!stale.value&&!busy.value&&result.value?.alu_review?.code===curSys.value?.code?result.value?.alu_review:null);
    const nodeSku=ref('');
    const manualRef=ref(null);
    watch(manualRef,m=>{if(m?.key==='AWD65' && result.value?.warnings?.some(padReview))m.refresh();});
    const reviewCountFor=w=>result.value?.unconfirmed?.articles?.length || w.match(/(\d+) поз/)?.[1] || reviewItems(w,result.value).size;
    function padHint(w){
      const n=w.match(/(\d+) точ/)?.[1];
      return n && w.includes('одна подкладка на точку') ?
        w.split(' · ')[0]+' · учтено по одной подкладке на точку. Всего точек — '+n+'. По листу 4-2 проверьте толщину и расположение опорных и дистанционных подкладок.' : w;
    }
    function openNode(sku){nodeSku.value=sku;showPanel('issues')}
    const techCards=computed(()=>tech.value&&!trying.value&&techMsg.value?rankOptions(metrics(result.value),proposals.value):[]);
    const cities={"astana":["Астана","4"],"almaty":["Алматы","2"],"shymkent":["Шымкент",""],"aktau":["Актау",""],"aktobe":["Актобе",""],"atyrau":["Атырау",""],"uralsk":["Уральск",""],"kostanay":["Костанай",""],"petropavlovsk":["Петропавловск",""],"kokshetau":["Кокшетау",""],"pavlodar":["Павлодар",""],"ekibastuz":["Экибастуз",""],"karaganda":["Караганда",""],"balkash":["Балхаш",""],"zhezkazgan":["Жезказган",""],"semey":["Семей",""],"ust-kamenogorsk":["Усть-Каменогорск",""],"taldykorgan":["Талдыкорган",""],"konaev":["Конаев",""],"taraz":["Тараз",""],"turkestan":["Туркестан",""],"kyzylorda":["Кызылорда",""]};
    const site=ref({});
    watch([tab,prodIdx,result],()=>{if(tab.value==='smart')site.value={city:'',terrain:'',zone:'',step:'',floor:'',...c.value?.wind_site}});
    const siteReady=computed(()=>{const x=site.value;return cities[x.city]&&(x.zone||cities[x.city][1])&&x.terrain!==''&&Number.isInteger(x.floor)&&x.floor>0&&x.step>0&&x.step*x.floor<=200});
    function useSite(){
      if(!siteReady.value||toolOff.value)return;
      const data={...site.value};if(!data.zone)delete data.zone;
      c.value.wind_site=data;delete c.value.wind_height_m;
    }
    const smartShift=ref(0);
    watch([()=>selCell.value?.path,result,tab],()=>{smartShift.value=+selNode.value?.gripOffset||0;clearTrials()});
    watch(smartShift,()=>clearTrials());
    const smartSets=computed(()=>{
      const n=selNode.value;
      if(dealer||!n||multiSel.value||!selCell.value?.sash||n.no_hw||n.hw_edit||n.awning||hardwareDisabledAll.value)return [];
      const door=isDoor(n.sash);
      if(door&&selPassive.value)return [];
      return (aluKits.value?aluKitChoices():hardwareChoices(door?'door':'window')).filter(x=>+x.value>0&&!x.disabled&&
        (!door||doorScope(x.label,!!parent.value?.shtulp,deskSystem.value?.depth_mm??curSys.value?.depth_mm)));
    });
    function trySets(){
      const path=selCell.value.path,offset=Number(smartShift.value),door=isDoor(selNode.value.sash),alu=aluKits.value;
      if(!Number.isInteger(offset*2)){clearTrials();smartError.value='Шаг смещения 0,5 мм';return}
      const at=(out,p)=>p===''?out.root:getNode(out.root,p);
      const affected=door&&!alu?result.value.geometry.cells.filter(x=>x.sash&&isDoor(at(c.value,x.path)?.sash)).map(x=>x.path):[path];
      runTrials(smartSets.value.map(x=>{
        const id=+x.value;
        return {title:x.label,change(out){
          const n=at(out,path);
          if(alu){
            n.hw_kit_id=id;
            if(door){
              delete n.door_pair;delete n.door_length;
              if(n.door_parts){const {closer,bolt}=n.door_parts;n.door_parts={...(closer?{closer}:{}),...(bolt?{bolt}:{})}}
            }
          }else if(door)out.door_hardware_id=id;
          else {n.hardware_id=id;if(offset)n.gripOffset=offset;else delete n.gripOffset}
        },inspect(calc){
          const info=checkSet(calc,affected,id,offset),audit=fittingTrial({calc,affected},id);
          if(audit.blocked)throw Error(x.label+' · '+audit.text);
          const limits=setLimits(calc,affected);
          calc.release_check.stop.push(...limits);
          return [...info,...(limits.length?[]:[audit.text]),...calc.geometry.cells.filter(c=>affected.includes(c.path)).map(c=>[...new Set([...(c.hw_kit?.items||[]),...(c.hw_articles||[])].map(i=>i.sku).filter(Boolean))].join(' · '))];
        }};
      }));
    }
    const trials=shallowRef([]),smartBusy=ref(false),smartError=ref('');
    const smartIssues=computed(()=>[...new Set([...(result.value?.release_check?.stop||[]),...(result.value?.issues||[]).map(x=>x.text),...(result.value?.release_check?.review||[])])]);
    const smartGlass=computed(()=>curSys.value?packages(glassList.value,curSys.value,beadRanges(curSys.value),beadFitRows.value,c.value.glass_id):[]);
    let trialRun=0;
    function clearTrials(){trialRun++;trials.value=[];smartBusy.value=false;smartError.value=''}
    watch([result,tab,prodIdx,stale,orderLocked,()=>c.value?activeMk.value:null],clearTrials);
    async function runTrials(jobs){
      if(toolOff.value||smartBusy.value)return;
      clearTrials();smartBusy.value=true;
      const run=trialRun,base=result.value,before=JSON.stringify(c.value),owner=activeProd(),mk=activeMk.value;
      const valid=()=>run===trialRun&&base===result.value&&owner===activeProd()&&mk===activeMk.value&&before===JSON.stringify(c.value)&&!toolOff.value;
      const rejected=[];
      try{
        for(const job of jobs){
          if(!valid())break;
          try{
            const out=JSON.parse(before);job.change(out);
            const res=await capi.calc(withMk(out,mk));
            if(!valid())break;
            if(!res?.release_check)throw Error('Не получен контрольный расчёт');
            const info=job.inspect(res,out);
            const delta=job.cost?compareCost(base,res):null;
            trials.value=[...trials.value,{title:job.title,...proof(base,res),info,valid,change:job.change,delta,amount:job.cost?res.totals.cost_total:null}].sort((a,b)=>a.delta-b.delta);
          }catch(e){rejected.push(e.message)}
        }
      }finally{if(run===trialRun){smartBusy.value=false;smartError.value=[...new Set(rejected)].join(' · ')}}
    }
    function costTrials(){
      if(!can('cost')||dealer||toolOff.value)return;
      const base=result.value,jobs=[];
      for(const [title,out,detail] of gfPosts(c.value,base)){
        const sku=out.extras.gf50_frame;
        jobs.push({title,change:x=>{(x.extras??={}).gf50_frame=sku},inspect:r=>{
          if(!r.geometry.facade_bars?.some(x=>x.dir==='v'&&x.sku===sku)||!r.alu_review?.tested||r.alu_review.estimated||r.alu_review.stops?.length)throw Error('Сверьте расчёт стоек');
          return [detail,'Проверьте примыкания при изменении глубины'];
        }});
      }
      if(!c.value.root.join&&base.engineering?.reinforcement?.some(x=>x.bar&&x.sku)){
        for(const a of (reinfOptions.value.mullion||[]).filter(a=>a.sku&&+a.id!==+c.value.reinf?.mullion).slice(0,8))
          jobs.push({title:'Импост · '+a.sku,change:x=>{(x.reinf??={}).mullion=+a.id},inspect:r=>verifySteel(base,r,a.sku)});
      }
      const glasses=glazing(base);
      if(glasses.length&&new Set(glasses.map(g=>g.thickness)).size===1)
        for(const a of sealsOf('seal_glass').filter(a=>a.sku&&beadFor(a.id)&&glasses.some(g=>g.seal_sku!==a.sku)).slice(0,5)){
          jobs.push({title:'Штапик + '+a.sku,change:x=>{(x.extras??={}).seal_glass_id=+a.id},inspect:r=>{
            if(!glazing(r).every(g=>g.seal_sku===a.sku&&Object.values(g.beads||{}).length===4))throw Error('Не подтверждён комплект остекления');
            return techGlazing(r);
          }});
        }
      if(base.cuts?.some(k=>k.paired||k.pair_def||k.pair_own===2)){
        const out=singleCut(c.value,base);
        jobs.push({title:'Одиночный раскрой',change:x=>{x.cut_pairs={...out.cut_pairs}},inspect:r=>['Хлыстов · '+r.cuts.reduce((n,k)=>n+k.whips,0)]});
      }
      if(!jobs.length){clearTrials();smartError.value='Для данного изделия нет вариантов по таблицам подбора';return}
      runTrials(jobs.map(x=>({...x,cost:true})));
    }
    function tryGlass(id){
      if(!smartGlass.value.some(g=>+g.id===id))return;
      runTrials([{title:'Комплект остекления',change:out=>{out.glass_id=id;if(out.extras)delete out.extras.seal_glass_id},inspect:r=>{
        const used=glazing(r).filter(g=>+g.id===id);
        if(!used.length||used.some(g=>Object.keys(g.beads||{}).length!==4||Object.values(g.beads).some(b=>!b.sku))||r.release_check?.review?.some(x=>/нет штапика/i.test(x)))throw Error('Нужна проверка штапика и заполнений по секциям');
        if(used.some(g=>!g.seal_sku))r.release_check.review.push('Сверьте уплотнение по узлу с технологом');
        return techGlazing(r);
      }}]);
    }
    function applyTrial(v){if(v.valid()&&!smartBusy.value&&!v.stop.length){v.change(c.value);clearTrials()}}
    const proposals=ref([]),trying=ref(false),techMsg=ref('');
    let techRun=0;
    watch([tech,()=>c.value?activeMk.value:null,()=>c.value,orderLocked],()=>{techRun++;trying.value=false;proposals.value=[];techMsg.value=''});
    async function compareTech(){
      if(toolOff.value||trying.value||!tech.value)return;
      const run=++techRun,before=JSON.stringify(c.value),base=result.value,owner=activeProd();
      trying.value=true;proposals.value=[];techMsg.value='';
      const variants=[...gfPosts(c.value,base),...layoutTrials(c.value,base)], rejected=[];
      try{
        if(tech.value.code==='AH-XJ65K-D'&&tech.value.failed){
          const target=catalog.value.systems.find(s=>s.code==='AH-XJ85K-D'&&s.material==='alu'&&s.kind==='door');
          if(target)for(const [,candidate,detail] of layoutTrials(c.value,base)){
            if(candidate.root.join||candidate.addons?.length||Object.keys(candidate.price_over||{}).length||candidate.extras?.seal_glass_id||candidate.extras?.seal_contour_id||/"(?:system_id|m_arts|frame_art|glass_id)":/.test(JSON.stringify(candidate.root)))continue;
            const thickness=Number(glassDepths.value);
            if(!((thickness>=22&&thickness<=26)||(thickness>=32&&thickness<=36)))continue;
            const out=JSON.parse(JSON.stringify(candidate));
            try{
              switchSeries(out,catalog.value,curSys.value,target,jointFits);out.system_id=target.id;
              variants.push(['Портал · XJ65K → XJ85K',out,detail+' Глубина и примыкания меняются. Нужна сверка инерции и узлов.','series',target.code]);
            }catch(e){rejected.push(e.message)}
          }
        }
        const fix=reinforce(c.value,base);
        if(fix)variants.push(['Усилить профили',fix.out,fix.changes.join(' · '),'profiles']);
        if(tech.value.tested)for(const factor of [2,3]){
          const dense=extraPosts(c.value,base,factor);
          if(dense)variants.push(['Сетка · '+dense.root.children.length+' колонок',dense,'Добавляются стойки, меняются размеры стекла','grid']);
        }
        if(base.cuts.some(k=>k.paired||k.pair_def||k.pair_own===2))variants.push(['Раскрой по одному хлысту',singleCut(c.value,base),'Сравнение с текущей картой','cuts']);
        if(tech.value.code==='GF50-STD'&&!c.value.root.join){
          for(const joint of ['4001','5507','PP0455.50']){
            const out=JSON.parse(before);out.extras??={};
            if(out.extras.gf50_joint===joint)continue;
            const rail=base.geometry.facade_bars?.find(b=>b.dir==='h')?.sku;
            const id=Number(rail?.split('.')[1]);
            if(!id||id>2017)continue;
            if(id<2003){out.extras.gf50_mullion='GF50.2004.XX';}
            else if(id===2003&&joint!=='4001')continue;
            out.extras.gf50_joint=joint;
            variants.push(['GF50 · '+joint,out,(id<2003?rail+' → GF50.2004.XX · ':'')+(joint==='4001'?'Сухарь 7-3':'Кнопка '+(joint==='5507'?'7-1':'7-2')),'profiles']);
          }
        }
        for(const [title,out,detail,mode,targetCode] of variants){
          if(run!==techRun||!workstation.value?.open)break;
          try{
            const r=await capi.calc(withMk(out,activeMk.value)),a=r.alu_review;
            if(run!==techRun||owner!==activeProd()||before!==JSON.stringify(c.value))return;
            if(!a||!tech.value||a.code!==(targetCode||tech.value.code))continue;
            if(title.startsWith('Стойка ')&&!r.geometry.facade_bars?.some(b=>b.sku===out.extras.gf50_frame))continue;
            const change=Math.round(r.totals.price_total-base.totals.price_total);
            if(mode==='cuts'&&a.stock>=tech.value.stock&&change>=0)continue;
            const caution=[a.stops[0],a.advice?.length?'Уточните комплектующие':'',a.estimated?'Инерция по оценке':'',a.est?'Цена предварительная':''].filter(Boolean).join(' · ');
            const disabled=a.stops.length>0;
            const unchecked=a.tested<tech.value.tested||mode!=='cuts'&&!a.tested;
            proposals.value.push({title,detail,metrics:metrics(r),mode,before,out,stock:a.stock,fills:a.fills,failed:a.failed,change,caution:unchecked?['Недостаточно данных по нагрузкам',caution].filter(Boolean).join(' · '):caution,disabled});
          }catch(e){rejected.push(title+' · '+e.message)}
        }
        if(run===techRun){
          proposals.value.sort((a,b)=>Number(a.disabled)-Number(b.disabled)||a.change-b.change);
          techMsg.value=[proposals.value.length?'Среди пересчитанных вариантов. Метраж по карте реза, цены без резерва. Замены требуют проверки узла.':'Выгодных вариантов не найдено. Проверьте разбивку и параметры системы.',...rejected].join(' ');
        }
      }finally{if(run===techRun)trying.value=false}
    }
    function useTech(item){
      if(orderLocked.value||item.disabled||toolOff.value||trying.value||!proposals.value.includes(item)||JSON.stringify(c.value)!==item.before)return;
      if(!window.confirm(item.title+' · '+item.detail+(item.caution?'\n'+item.caution:'')+'\nИзменение цены '+item.change+' ₸. Применить к изделию?'))return;
      if(item.mode==='series'){Object.assign(c.value,JSON.parse(JSON.stringify(item.out)));select(null)}
      else if(item.mode==='cuts')c.value.cut_pairs=item.out.cut_pairs;
      else if(item.mode==='grid'){c.value.root=item.out.root;select(null)}
      else c.value.extras=item.out.extras;
      proposals.value=[];workstation.value.close();
    }
    const settingsFor=w=>w && !dealer ? issueSettings(w,result.value,c.value?.system_id,c.value?.hardware_id,isAluSystem.value,can) : [];
    // Keep the original message as the lookup key for settings, selection and actions.
    const dialogRows=computed(()=>{
      if(panel.value!=='issues')return [];
      const rows=[], seen=new Set();
      function add(text,flags={}){
        if(!text || seen.has(text))return;
        seen.add(text);
        if(flags.a){rows.push(flags);return;}
        const [target,action]=issueAction(text);
        const links=settingsFor(text).filter((link,i,all)=>all.findIndex(a=>a.href===link.href)===i);
        const source=flags.error ? axisMessage(text) : text.replace(/\[j:[\d.]*:\d+\]\s*/,'Стык · ');
        let title=source;
        if(needsReview(text))title='Сверить комплектующие · '+reviewCountFor(text)+' поз.';
        else if(padReview(text))title='Подкладки под стеклопакет · лист 4-2';
        else if(source.length>112){
          // Separate full sentences only. Keep article numbers, dimensions and decimal points intact.
          const end=source.search(/[.!?]\s+(?=[А-ЯЁA-Z])/);
          if(end>=30 && end<126)title=source.slice(0,end+1);
          else if(source.length>140 && !flags.block)title=source.slice(0,130).replace(/\s+\S*$/,'')+'…';
        }
        const help=flags.hint?'':padReview(text)?padHint(text):issueHelp(text);
        const detail=[title!==source?source:'',help!==source?help:''].filter(Boolean).join(' ');
        rows.push({...flags,text,title,links,action,detail,
          draw:issueSel(text)!=null && target!=='draw' && target!=='price'});
      }
      add(error.value,{error:true,block:true});
      add(draftError.value,{block:true});
      for(const msg of tech.value?.stops||[])add(msg,{...issueCards.value.find(r=>r.a && r.text===msg),block:true});
      for(const row of issueCards.value)add(row.text,row);
      for(const msg of tech.value?.advice||[])add(msg,{advice:true});
      if(!error.value)add(hint.value,{hint:true});
      return rows;
    });
    const issueCount=computed(()=>Number(!!error.value)+Number(!!draftError.value)+Number(!!hint.value&&!error.value)+issueCards.value.length);
    function showPanel(which){
      if(which==='issues') refreshMsg.value='';
      sizeText.width=sizeText.height=null;
      sizeNote.value='';
      panel.value=which;
      grid.whole=!c.value.root?.join && (!c.value.root?.split || !targets.value.length || !!error.value);
      grid.note='';
      if (!workstation.value.open) workstation.value.showModal();
      nextTick(()=>{const body=workstation.value?.querySelector('.fg-content');if(body){body.scrollTop=0;if(which==='issues' && nodeSku.value)body.querySelector('.alu-tech')?.scrollIntoView({block:'start'});}});
    }
    function navigateFacade(action){
      if(action==='review')return showPanel('issues');
      showPanel('size');
      nextTick(()=>{
        const box=workstation.value;
        if(!box)return;
        const el=action==='splice'?box.querySelector('[data-splice]'):action==='profiles'?box.querySelector('.review-dora')||box.querySelector('.ag-grid'):box.querySelector('.fg-builder');
        if(el?.tagName==='DETAILS')el.open=true;
        el?.scrollIntoView({block:'start'});
        if(action==='splice')el?.focus();
      });
    }
    const dragAllowed=ref(true);
    watch([()=>c.value,()=>c.value?.system_id],()=>dragAllowed.value=true);
    const lineMode=computed(()=>mqDesign.value || (curSys.value?.code==='GF50-STD'&&!c.value?.root?.join));
    const lineBars=computed(()=>(geo.value?.facade_bars||[]).filter(b=>b.axis_key===axisForm.key));
    const lineNodes=computed(()=>{
      const line=movingLine.value;
      if(!line)return [];
      return (geo.value?.facade_nodes||[]).filter(n=>{
        const [p,q]=line.dir==='v'?[n.x,n.y]:[n.y,n.x];
        return Math.abs(p-line.pos)<0.05 && line.parts.some(([a,b])=>q>=a && q<=b);
      });
    });
    const lineChanges=computed(()=>lineNodes.value.filter(n=>n.through!==movingLine.value.dir));
    function resetFailedLine(){
      if(orderLocked.value || !lineMode.value || !error.value || !movingLine.value)return;
      const cross={...design.value.cross},line=movingLine.value;
      for(const id of Object.keys(cross))if(Number(id.split('@')[line.dir==='v'?0:1])===line.pos)delete cross[id];
      c.value.extras.facade_design={...design.value,cross};
    }
    function mergeLine(reset){
      if(!lineMode.value || orderLocked.value || busy.value || error.value || stale.value || !movingLine.value || axisForm.pos!==movingLine.value.pos)return;
      const cross={...design.value.cross};
      for(const n of lineNodes.value){
        if(reset)delete cross[n.id];else cross[n.id]=movingLine.value.dir;
      }
      axisPick.value=axisForm.key;
      c.value.extras.facade_design={...design.value,system:curSys.value.code,cross};
    }
    const axisForm=reactive({key:'',pos:0});
    const axisModel=computed(()=>panel.value==='axes' && isFacadeSystem.value ? facadeAxes(c.value):null);
    const movingLine=computed(()=>axisModel.value?.list.find(a=>a.key===axisForm.key));
    function chooseAxis(key){
      axisForm.key=key;
      axisForm.pos=movingLine.value?.pos ?? 0;
    }
    function editAxis(){
      if(orderLocked.value || !isFacadeSystem.value)return;
      showPanel('axes');
      const lines=axisModel.value?.list;
      if(!lines?.length){panel.value='size';grid.note='В этом блоке нет доступных осей.';return;}
      const picked=lines.find(a=>a.key===axisPick.value);
      chooseAxis((picked || lines[0]).key);
    }
    const axisPlan=computed(()=>{
      try{return moveAxis(axisModel.value,axisForm.key,axisForm.pos,design.value);}
      catch(e){return {reason:e.message};}
    });
    function pickAxisAt(event){
      if(!movingLine.value || axisForm.pos!==movingLine.value.pos)return;
      const matrix=event.currentTarget.getScreenCTM();
      if(!matrix || !matrix.a)return;
      const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
      const key=closestAxis(axisModel.value.list,point.x,point.y,14/Math.abs(matrix.a));
      if(key)chooseAxis(key);
    }
    function axisPath([start,end],pos){
      return movingLine.value.dir==='v'?'M'+pos+' '+start+'V'+end:'M'+start+' '+pos+'H'+end;
    }
    function applyAxis(){
      if(orderLocked.value || !isFacadeSystem.value || panel.value!=='axes' || !axisPlan.value.root)return;
      const plan=axisPlan.value, key=movingLine.value.dir+axisForm.pos;
      if(lineMode.value && design.value.system)c.value.extras.facade_design=plan.design;
      c.value.root=plan.root;
      axisPick.value=key;
      chosenBar.value=null;
      sectionRole.value='';
      fieldPath.value=null;
      nodeEdit.value=false;
      workstation.value.close();
    }
    const spliceInfo=computed(()=>{
      if(!mqDesign.value || !design.value.levels)return '';
      const current=!error.value && !busy.value && !stale.value ? geo.value:null;
      return spliceSummary(design.value.levels,c.value.height,current?.facade_bars,current?.facade_splices);
    });
    const hasVoid=computed(()=>targets.value.some(p=>getNode(c.value.root,p)?.sash==='void'));
    function quickGrid(dir){
      if(!targets.value.length || orderLocked.value || error.value || stale.value || busy.value)return;
      if(dir==='void'){
        setSashAll(hasVoid.value?'fixed':'void');
        return;
      }
      grid.whole=false;
      buildGrid(dir);
      if(grid.note)hint.value=grid.note;
    }
    function plans(mode){
      const cv=c.value;
      if(!cv || !isFacadeSystem.value || cv.item || orderLocked.value) throw Error('Редактирование недоступно.');
      if(grid.whole && cv.root.join) throw Error('Выберите поле внутри блока.');
      const paths=grid.whole?['']:[...new Set(targets.value)];
      if(!paths.length)throw Error('Выберите глухое поле на чертеже.');
      const root=JSON.parse(JSON.stringify(cv.root));
      const boxes=layout(root,cv.width,cv.height);
      let count=grid.whole?1:Object.keys(boxes).filter(path=>!getNode(root,path).split).length;
      const jobs=paths.map(path=>{
        const leaf=getNode(root,path), box=boxes[path];
        if(!box || (!grid.whole && (leaf.split || leaf.sash!=='fixed'))) throw Error('Можно делить только глухие поля.');
        const {w,h}=box;
        let g=grid;
        if(mode==='v'||mode==='h')g={cols:mode==='v'?2:1,rows:mode==='h'?2:1,widths:'',heights:''};
        else if(mode!=='grid'){
          const e=grid.edge, v=mode==='left'||mode==='right', len=v?w:h;
          if(!Number.isInteger(e)||e<230||len-e<230) throw Error('Отступ до оси и остаток должны быть от 230 мм.');
          const sizes=(mode==='left'||mode==='top'?[e,len-e]:[len-e,e]).join(' ');
          g={cols:1,rows:1,widths:v?sizes:'',heights:v?'':sizes};
        }
        const plan=planGrid(w,h,g);
        count+=plan.x.length*plan.y.length-1;
        if(count>144)throw Error('На фасаде будет больше 144 полей. Уменьшите число делений.');
        return {path,plan,leaf};
      });
      return {jobs,count,root};
    }
    const preview=computed(()=>{
      try {const {jobs,count}=plans('grid');return {...jobs[0].plan,count};}
      catch(e){return {reason:e.message};}
    });
    function buildGrid(mode){
      if(orderLocked.value || !isFacadeSystem.value)return;
      try{
        grid.note='';
        let {jobs,root}=plans(mode);
        const reset=grid.whole && (root.split || root.sash!=='fixed' || root.inner);
        if(reset && !window.confirm('Заменить всю разбивку фасада? Проёмы, индивидуальные заполнения и привязки узлов будут сброшены. Для локальной правки выберите «Выбранные поля».'))return;
        let target;
        for(const {path,plan,leaf} of jobs){
          const tree=gridTree(plan,grid.first,reset?{sash:'fixed'}:leaf);
          if(!path)root=tree;
          else getNode(root,parentPath(path)).children[+path.split('.').pop()]=tree;
          if(target===undefined){
            target=path;
            let n=tree;
            while(n.split){
              const i=mode==='left'||mode==='top'?1:0;
              target=(target?target+'.':'')+i;
              n=n.children[i];
            }
          }
        }
        if(reset && mqDesign.value){
          saveDesign('cross',{});
          saveDesign('depth',Object.fromEntries(Object.entries(design.value.depth||{}).filter(([k])=>k==='h'||k==='v')));
        }
        c.value.root=root;
        multi.value=[]; selected.value=target; sectionRole.value='';nodeEdit.value=false;
        grid.note=grid.widths=grid.heights='';
        workstation.value.close();
      } catch(e){grid.note=e.message;}
    }

    const sysDepth = computed(() => +(catalog.value?.systems.find((s) => s.id === c.value?.system_id)?.depth_mm) || 70);
    function enter3d() {
      if (!turnReady) return withTurn(enter3d, () => { turnFailed.value=true; });
      ay.value = view.value === 'out' ? 180 : 0; ax.value = -12; ay.value += 25; free3d.value = true;
    }
    function exit3d() {
      const a = ((ay.value % 360) + 360) % 360;
      view.value = a > 90 && a < 270 ? 'out' : 'in';
      free3d.value = false;
    }

    // Сдвиг штульпа меняет наружную ширину каждой створки на тот же размер.
    // Отступы берём из расчёта выбранной системы, без фиксированного вычета.
    const doorPair = computed(() => {
      if (!isDoorSystem.value || c.value?.item) return null;
      const root = c.value?.root;
      const path = root?.shtulp ? '' : parent.value?.shtulp ? parentPath(selected.value) : null;
      if (path == null) return null;
      const node = getNode(root, path);
      if (node.split !== 'v' || node.sizes?.length !== 2) return null;
      const leaves = [0, 1].map(i => {
        const key = path ? path + '.' + i : String(i);
        const w = result.value?.geometry?.cells?.find(x => x.path === key)?.sash?.w;
        return { node, path: key, i, side: i ? 'Правая' : 'Левая', passive: i !== (node.shtulp_active ?? 1), width: Math.round(w) };
      });
      return leaves.every(x => x.width > 0) ? leaves : null;
    });
    function setLeafWidth(leaf, input) {
      const n = Math.round(+input.value);
      input.value = leaf.width;
      if (orderLocked.value || stale.value || !Number.isFinite(n) || n < 1 || n === leaf.width) return;
      const sizes = leaf.node.sizes.map(Number), delta = n - leaf.width;
      sizes[leaf.i] += delta;
      sizes[1 - leaf.i] -= delta;
      if (sizes.some(x => x < 150)) {
        error.value = 'Проверьте ширину двери. Для каждой части нужно оставить не менее 150 мм до оси штульпа.';
        return;
      }
      error.value = '';
      leaf.node.sizes = sizes;
      input.value = n;
    }

    /** Сохранение позиции. В заказе — в заказ; в быстром расчёте — отдельно или в выбранный/новый заказ. */
    /**
     * «КП» сразу из расчёта, в новой вкладке. Расчёт сохранён в заказ и с тех пор не менялся — КП заказа (на клиента, с номером);
     * иначе — КП по тому, что на экране: изделие, цена и описание — из расчёта, заказчик «Частное лицо» (страница /calc/kp).
     */
    const kpOrder = () => (calcId.value && JSON.stringify(c.value) === savedJson ? orderId.value || calcOrder.value?.id || null : null);
    const kpTitle = computed(() => {
      if (dealer) return 'КП для вашего клиента — ваши реквизиты и цены для клиента' + (multiSave.value ? ' (все изделия расчёта: ' + prods.value.length + ')' : '');
      // КП по экрану: заказчик «Частное лицо»; в объект — КП объекта на заказчика выбранного заказа (контрагента нового)
      const cl = objMode.value ? objDraft().client : '';
      const who = objMode.value ? 'КП объекта, заказчик ' + (cl ? '«' + cl + '»' : '«Частное лицо»') : 'заказчик «Частное лицо»';
      return multiSave.value ? 'Коммерческое предложение по всем изделиям расчёта (' + prods.value.length + '). Пока они не сохранены в заказ — КП по экрану, ' + who
        : orderId.value || calcOrder.value ? 'Коммерческое предложение по заказу — на клиента. Есть несохранённые правки — КП по экрану, ' + who
          : 'Коммерческое предложение по этому расчёту. Пока расчёт не сохранён в заказ — КП по экрану, ' + who;
    });
    // КП по экрану: у дилера — своя страница (/dealer/kp) и свой ключ в памяти браузера; клиент — его клиент, наценка — его
    const KP_KEY = scoped(dealer ? 'kp.dealer' : 'kp.draft');
    const KP_URL = dealer ? '/dealer/kp' : '/calc/kp';
    const kpExtra = () => (dealer ? { client: dealOrder.value?.client_name || dealEnd.value || '', markup_pct: dealerMk.value, order_number: dealOrder.value?.number || '' } : objDraft());
    /** Позиция КП по ответу расчёта: название, количество, сумма и эскиз с описанием. */
    function kpItem(name, r) {
      const tt = r.totals || {};
      // у дилера в КП — цена для его клиента (его цена + его наценка)
      return { name: name || 'Изделие', quantity: +tt.quantity || 1, total_price: +(dealer ? tt.retail_total ?? tt.price_total : tt.price_total) || 0,
        snapshot: { geometry: r.geometry, description: r.description, totals: { breakdown: tt.breakdown || {}, laminated: !!tt.laminated },
          ...(r.system?.material === 'alu' ? { system: { material: 'alu' } } : {}) } };
    }
    /**
     * Чертёж на печать (алюминий) — без цен. Одно изделие — с экрана; несколько изделий расчёта — все на одном чертеже
     * (компактно, по несколько на лист). По каждому: геометрия, описание, фурнитура и профили рамы / створки / импоста (для сечений).
     */
    const DWG_ROLES = { frame: 'Рама', sash: 'Створка', sash_out: 'Створка', sash_in: 'Створка', mullion: 'Импост', threshold: 'Порог', bead: 'Штапик' };
    function dwgItem(name, r) {
      const hardware = (r.bom || []).filter((b) => b.group === 'Фурнитура').map((b) => b.name + (b.qty > 1 ? ' × ' + b.qty : ''));
      const seen = new Set(), profiles = [];
      for (const cu of r.cuts || []) {
        const title=(cu.sku?.startsWith('MQ-MK50')?{frame:'Стойка',mullion:'Ригель'}[cu.role]:null)||(cu.sku?.startsWith('GF50.')?{frame:'Стойка',mullion:'Ригель',bead:'Опора',fac_press:'Прижим',fac_cap:'Крышка',kit:'Закладная'}[cu.role]:null)||({'XJ-65K05':'Разворотный профиль','XJ-75K05':'Разворотный профиль','CS45.10':'Разворотный профиль','CS45.11':'Разворотный профиль','4512':'Разворотный профиль','CS45.13':'Адаптер порога'})[cu.sku]||DWG_ROLES[cu.role];
        if (!title || !cu.sku || seen.has(cu.sku)) continue;
        seen.add(cu.sku);
        profiles.push({ role: title, sku: cu.sku, name: cu.name, dims: cu.dims || '', kg_m: +cu.kg_m || 0 });
      }
      // масса: всё изделие (профиль, стекло, фурнитура) и отдельно заполнения — на одно изделие
      const glassKg = (r.geometry?.cells || []).reduce((a, ce) => a + (ce.parts || []).reduce((b, p) => b + (+p.kg || 0), 0), 0);
      return { name: name || 'Изделие', quantity: +r.totals?.quantity || 1, geometry: r.geometry, description: r.description || {}, hardware, profiles,
        weight: +r.totals?.weight_kg || 0, glass_kg: Math.round(glassKg * 10) / 10, area: +r.totals?.area_m2 || 0 };
    }
    async function openDrawing() {
      if (!result.value) return;
      const multi = multiSave.value;
      // вкладку открываем сразу (после ожидания расчётов браузер её заблокирует)
      const win = window.open(multi ? '' : router.resolve('/calc/drawing').href, '_blank');
      let items;
      if (multi) {
        for (const p of prods.value.filter((p, i) => i !== prodIdx.value && !resFresh(p))) await calcProd(p);
        items = prods.value.map((p, i) => {
          const on = i === prodIdx.value, r = on ? result.value : p.res;
          return r && r.geometry && !kindOf(on ? c.value : p.c) ? dwgItem((on ? meta.name : p.name) || defaultName(i), r) : null;
        }).filter(Boolean);
      } else items = [dwgItem(meta.name, result.value)];
      const od = objDraft() || {};
      try {
        localStorage.setItem(scoped('drawing.draft'), JSON.stringify({ ts: new Date().toISOString(), sourceCalc: route.fullPath, workOrderId: !multi && savedName === meta.name ? kpOrder() : null, manager: auth.user?.name || '', client: od.client || '', address: od.address || '', items }));
      } catch {
        win?.close();
        saveOk.value = false;
        saveMsg.value = 'Не хватило памяти браузера для чертежа';
        return;
      }
      if (multi && win) win.location = router.resolve('/calc/drawing').href;
    }
    function openKp() {
      if (!result.value) return;
      // цена на экране ещё по прежней наценке (только что отметили «объект» или сменили заказ) — дождаться пересчёта
      if (resMk !== activeMk.value) {
        saveOk.value = false;
        saveMsg.value = 'Цена пересчитывается по наценке ' + (activeMk.value != null ? 'объектов' : 'заказа') + ' — откройте КП через секунду';
        return;
      }
      if (multiSave.value) { openKpMulti(); return; }
      const oid = kpOrder();
      if (oid) { window.open(router.resolve(P(`/orders/${oid}/kp`)).href, '_blank'); return; }
      const item = kpItem(meta.name, result.value);
      try { localStorage.setItem(KP_KEY, JSON.stringify({ item, manager: auth.user?.name || '', ts: Date.now(), ...kpExtra() })); } catch {
        saveOk.value = false;
        saveMsg.value = 'Не хватило памяти браузера для КП';
        return;
      }
      window.open(router.resolve(KP_URL).href, '_blank');
    }
    /** КП по всем изделиям списка (несохранённый расчёт): недосчитанные — досчитать, вкладку открыть сразу (иначе браузер её заблокирует). */
    async function openKpMulti() {
      const url = router.resolve(KP_URL).href;
      const need = prods.value.filter((p, i) => i !== prodIdx.value && !resFresh(p));
      const win = need.length ? window.open('', '_blank') : null;
      for (const p of need) {
        // ждали запрос, отправленный до смены наценки (галочка «объект», другой заказ), — посчитать ещё раз по нынешней
        for (let n = 0; n < 3; n++) {
          await calcProd(p);
          if (resFresh(p) || (p.failKey && p.failKey === JSON.stringify(p.c))) break;
        }
      }
      const miss = [];
      const items = prods.value.map((p, i) => {
        const on = i === prodIdx.value, r = on ? result.value : p.res;
        // нет ответа или последний расчёт этой конструкции не удался (в карточке — прежняя цена)
        if (!r || (!on && ((p.failKey && p.failKey === JSON.stringify(p.c)) || !resFresh(p)))) { miss.push((on ? meta.name : p.name) || defaultName(i)); return null; }
        return kpItem((on ? meta.name : p.name) || defaultName(i), r);
      });
      if (miss.length) {
        win?.close();
        saveOk.value = false;
        saveMsg.value = 'Не рассчитано: ' + miss.map((n) => '«' + (n || 'без названия') + '»').join(', ') + ' — исправьте и откройте КП ещё раз';
        return;
      }
      try { localStorage.setItem(KP_KEY, JSON.stringify({ items, manager: auth.user?.name || '', ts: Date.now(), ...kpExtra() })); } catch {
        win?.close();
        saveOk.value = false;
        saveMsg.value = 'Не хватило памяти браузера для КП';
        return;
      }
      if (win && !win.closed) win.location.href = url; else window.open(url, '_blank');
    }

    /**
     * Куда сохранять: 'new' — создать заказ (статус и контрагент из блока «Контрагент / Заказ»); у существующего —
     * обновить статус и (если не было) контрагента. Возвращает номер заказа или null (без заказа).
     */
    async function saveTarget(target) {
      if (target === 'new') {
        const created = (await capi.createOrder({ status: dealStatus.value, ...(objNew.value ? { is_object: 1 } : {}), ...(dealClient.value ? { client_id: dealClient.value.id, object_address: dealClient.value.address || '' } : {}) })).data;
        // Повтор сохранения после сбоя записи изделия — в тот же заказ.
        meta.order_id = created.id;
        orders.value = [{ id: created.id, number: created.number, status: created.status || dealStatus.value, is_object: created.is_object ?? (objNew.value ? 1 : 0), discount_pct: created.discount_pct ?? 0, client_id: created.client_id ?? dealClient.value?.id ?? null, client_name: created.client?.name || dealClient.value?.name || '', client_phone: created.client?.phone || dealClient.value?.phone || '' }, ...orders.value];
        return created.id;
      }
      if (target) {
        // у существующего заказа — статус и (если не было) контрагент
        const cur = orderId.value ? orderInfo.value : orders.value.find((o) => o.id == target);
        const upd = {};
        if (cur && cur.status !== dealStatus.value) upd.status = dealStatus.value;
        if (cur && !cur.client_id && dealClient.value) upd.client_id = dealClient.value.id;
        if (Object.keys(upd).length) {
          await capi.updateOrder(target, upd);
          if (orderId.value) orderInfo.value = (await capi.order(orderId.value)).data;
        }
      }
      return target;
    }

    const mayOpenWorkOrder = computed(() => !dealer && (can('orders') || ((orderId.value || calcHome.value) && can('orders.view'))));
    const workOrderReadOnly = computed(() => orderLocked.value || !can('orders'));
    const workOrderId = computed(() => orderId.value || calcHome.value || lockOrderId.value);
    function openWorkOrder() {
      if (saving.value || !mayOpenWorkOrder.value) return;
      // Замок и право только просмотра: переход без записи.
      if (workOrderReadOnly.value) {
        const id = workOrderId.value;
        if (id) router.push(P('/orders/' + id));
        return;
      }
      if (!orderId.value && !meta.order_id) meta.order_id = 'new';
      return save(false, true);
    }

    async function save(asNew = false, back = false) {
      if (saving.value || emptyOrder.value) return;
      if (multiSave.value) return saveMulti();
      if (saveConflict.value && asNew !== true) {
        saveMsg.value = 'У позиции есть более новая версия. Сохраните свою отдельной копией.';
        return;
      }
      if (calcFailed || stale.value || busy.value || !result.value) {
        saveOk.value = false;
        saveMsg.value = calcFailed ? 'Исправьте ошибку расчёта перед сохранением.' : 'Дождитесь пересчёта изделия и сохраните ещё раз.';
        return;
      }
      if (orderLocked.value) { // ни статус, ни контрагент, ни позиция — до снятия замка
        saveOk.value = false;
        saveMsg.value = LOCK_MSG;
        return;
      }
      if (!meta.name && !orderId.value && !calcId.value) nameFirst();
      if (!meta.name) {
        saveOk.value = false;
        saveMsg.value = 'Укажите название позиции';
        return;
      }
      saving.value = true;
      saveMsg.value = '';
      const objMk = objMarkup.value; // куда сохраняем решено до создания заказа
      try {
        const target = await saveTarget(orderId.value || meta.order_id || (dealer ? 'new' : null)); // дилер — всегда в заказ (свой черновик)
        let id = calcId.value;
        const upd = !!id && asNew !== true;
        // В объект: изделию без своей наценки, которого в этом заказе ещё нет, — наценка объектов (сервер делает так же).
        // Только в тело запроса: не сохранится (замок, ошибка) — в изделии она не останется «своей» для другого заказа
        const mk = target && objMk != null && noMk(c.value) && !(upd && calcHome.value != null && String(calcHome.value) === String(target)) ? objMk : null;
        const payload = { name: meta.name, construction: withMk(c.value, mk), order_id: target ? Number(target) : null };
        const submitted = JSON.stringify(payload.construction);
        if (!target && dealClient.value?.name) payload.client = dealClient.value.name;
        if (upd) {
          const r = await capi.updateCalculation(id, { ...payload, revision });
          revision = r.data.revision;
        } else {
          const r = await capi.createCalculation(payload);
          id = r.data.id;
          revision = r.data.revision;
        }
        if (mk != null && noMk(c.value)) c.value[dealer ? 'dealer_markup_pct' : 'markup_pct'] = mk;
        calcHome.value = target || null;
        saveOk.value = true;
        saveMsg.value = 'Сохранено';
        savedItem.value = { total: +t.value.price_total || 0, qty: +t.value.quantity || 1 };
        clearDraft();
        saveConflict.value = false;
        savedName = payload.name;
        draftError.value = '';
        savedJson = submitted;
        const edited = savedJson !== JSON.stringify(c.value) || savedName !== meta.name;
        draftBase = hashStr(savedJson);
        draftRestored.value = false;
        if (!edited && target && (back || !orderId.value)) {
          // изделие уже в заказе — отложенная запись черновика не должна вернуть его «несохранённым»
          clearTimeout(draftTimer);
          draftTimer = null;
          draftOff = true;
          router.push(P(`/orders/${target}`));
          return;
        }
        if (id !== calcId.value) {
          calcId.value = id;
          workspace="";entryCalcId = id; // адрес сменим сами — загружать заново не нужно, черновик — уже под новым номером
          router.replace(orderId.value ? P(`/orders/${orderId.value}/items/${id}`) : `/calc/${id}`);
        }
        if (edited) {
          saveOk.value = false;
          saveMsg.value = 'Версия сохранена. Есть новые изменения, сохраните их ещё раз.';
          writeDraft();
        }
      } catch (e) {
        saveOk.value = false;
        saveConflict.value = !!e.errors?.revision && !!calcId.value && !orderLocked.value;
        saveMsg.value = e.errors?.name || e.message;
        lockedNow(e);
      } finally {
        saving.value = false;
      }
    }

    // ---------- Черновик: после обновления страницы — тот же расчёт с несохранёнными изменениями ----------
    /**
     * С какого адреса открыт конструктор (/calc/:id → id, заказ — orderId). Ключи черновиков и «перешли на другой расчёт» —
     * по нему, а не по открытой карточке списка и не по адресу: после перехода адрес уже новый, а на экране ещё прежнее.
     * Меняется в load() и там, где конструктор сам меняет адрес (сохранили новый расчёт, в списке осталось одно изделие).
     */
    const emptyOrder=ref(false);
    const workspaceId=()=>!route.params.id && !route.params.orderId && /^[a-f0-9-]{36}$/.test(String(route.query.start||'')) ? String(route.query.start) : '';
    let workspace=workspaceId();
    function startClean(){
      if(saving.value||adding.value||orderId.value)return;
      flushDraft();
      if(draftError.value)return;
      const path=route.path.replace(/\/\d+\/?$/,'');
      window.location.assign(router.resolve({path,query:{start:crypto.randomUUID()}}).href);
    }
    let entryCalcId = null;
    let entryOrderId = null;
    // у дилера — свои черновики (ctor.draft:d…): номера его заказов и изделий — из его раздела
    const draftKey = () => scoped(`ctor.draft:${dealer ? 'd' : ''}${entryOrderId || ''}:${entryCalcId || workspace || 'new'}`);
    sweepDrafts();
    const draftRestored = ref(false);
    let draftBase = 'new';
    let savedJson = '';
    let savedName = '';
    const draftError = ref('');
    const draftFailed = () => {
      draftError.value = 'Не удалось записать черновик на устройстве. Сохраните расчёт на сервере перед выходом.';
    };
    function flushDraft() {
      if (!draftTimer) return;
      clearTimeout(draftTimer);
      draftTimer = null;
      writeDraft();
    }
    function onHidden() { if (document.hidden) flushDraft(); }
    onMounted(() => {
      window.addEventListener('pagehide', flushDraft);
      document.addEventListener('visibilitychange', onHidden);
    });
    onBeforeUnmount(() => {
      window.removeEventListener('pagehide', flushDraft);
      document.removeEventListener('visibilitychange', onHidden);
      flushDraft();
    });
    let draftTimer = null;
    /** Пока загружается другой расчёт (и после сохранения списка) черновик не пишем: на экране ещё прежнее изделие. */
    let draftOff = false;
    /** Заказ расчёта с адреса под замком при открытии: его прежний черновик не трогаем (пригодится после снятия замка). */
    let entryLocked = false;
    /** Отпечаток сохранённой версии: черновик применяется только поверх той же версии. */
    const hashStr = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return String(h); };
    const readDraft = () => { try { return JSON.parse(localStorage.getItem(draftKey())); } catch { return null; } };
    const clearDraft = () => { try { localStorage.removeItem(draftKey()); } catch { /* приватный режим */ } };
    function writeDraft() {
      if (draftOff || !c.value || emptyOrder.value) return;
      // несколько изделий — черновик всего списка (черновик расчёта под замком не стираем: его в списке нет)
      if (multiSave.value) { if (writeMulti() && !entryLocked) clearDraft(); return; }
      if (orderLocked.value) return; // под замком черновик не пишем (прежний остаётся до снятия замка)
      const json = JSON.stringify(c.value);
      try {
        const changed = json !== savedJson || meta.name !== savedName || !!workspace;
        if (!changed && !draftRestored.value) localStorage.removeItem(draftKey());
        else if (changed) localStorage.setItem(draftKey(), JSON.stringify({ revision: typeof revision === 'string' ? revision : null, base: draftBase, c: c.value, name: meta.name, order_id: meta.order_id, ts: Date.now() }));
        draftError.value = '';
      } catch { draftFailed(); }
    }
    watch([c, () => meta.name], () => {
      if(!swapping && !draftOff && !saving.value && saveOk.value && saveMsg.value==='Сохранено'){
        saveMsg.value='';saveOk.value=false;
      }
      queueDraft();
    }, { deep: true });
    /** «Вернуть сохранённый»: забыть черновик и загрузить расчёт заново. */
    function dropDraft() {
      clearDraft();
      draftRestored.value = false;
      load();
    }

    /**
     * PHP хранит пустой словарь {} как [] — свойства массива (стена, крепёж, шов…) наблюдатель не видит, а при отправке
     * они пропадают: расчёт их не получает, цена не меняется. Словари изделия — всегда объекты.
     */
    const DICT_KEYS = ['mount', 'extras', 'acc', 'acc_manual', 'reinf', 'price_over', 'cut_pairs'];
    function fixDicts(con) {
      if (con && typeof con === 'object') for (const k of DICT_KEYS) if (Array.isArray(con[k])) con[k] = {};
      return con;
    }
    let rawBase = null; // отпечаток версии как в базе (до fixDicts) — черновики, записанные до этой правки
    let loadTok = 0; // номер загрузки: ответы прежней (адрес уже сменили) не применяем

    async function load() {
      saveConflict.value = false;
      draftOff = true; // до конца загрузки: отложенная запись прежнего изделия не ляжет под ключ нового адреса
      clearTimeout(draftTimer);
      workspace=workspaceId();
      emptyOrder.value=false;
      entryCalcId = route.params.id || null;
      entryOrderId = route.params.orderId || null;
      entryLocked = false;
      const tok = ++loadTok;
      try {
        catalog.value ??= await capi.catalog();
        if (tok !== loadTok) return; // пока грузили, открыли другой адрес — его загрузка и покажет
        saveMsg.value = '';
        let allOrders = [];
        if (orderId.value) {
          const r = await capi.order(orderId.value);
          if (tok !== loadTok) return;
          orderInfo.value = r.data;
          statuses.value = r.statuses;
          dealStatus.value = r.data.status;
        } else {
          const r = await capi.orders();
          if (tok !== loadTok) return;
          orderInfo.value = null; // пришли из заказа в быстрый расчёт — название и итоги уже не по заказу
          statuses.value = r.statuses;
          allOrders = r.data;
          // куда сохранить: открытые заказы без замка
          orders.value = r.data.filter((o) => !['done', 'lost'].includes(o.status) && !o.locked_at);
        }
        if (entryCalcId) {
          const r = await capi.getCalculation(entryCalcId);
          if (tok !== loadTok) return;
          const data = r.data;
          // замок заказа позиции: order_locked от сервера (рядом с data или внутри), в быстром расчёте — ещё и по строке заказа
          const own = !orderId.value && data.order_id ? allOrders.find((o) => o.id == data.order_id) || null : null;
          calcOrder.value = own;
          calcLocked.value = !!(r.order_locked ?? data.order_locked) || !!own?.locked_at;
          savedItem.value = { total: +data.total_price || 0, qty: +data.quantity || 1 };
          if (calcLocked.value && !orderId.value) dealClient.value = own?.client_id ? { id: own.client_id, name: own.client_name, phone: own.client_phone } : null;
          revision = data.revision || null;
          calcId.value = data.id;
          calcHome.value = data.order_id || null;
          meta.name = data.name;
          meta.order_id = data.order_id || '';
          rawBase = hashStr(JSON.stringify(data.construction));
          c.value = fixDicts(data.construction);

        } else {
          calcLocked.value = false;
          calcOrder.value = null;
          savedItem.value = null;
          revision = null;
          calcId.value = null;
          calcHome.value = null;
          meta.order_id = '';
          meta.name = orderInfo.value ? `Окно ${(orderInfo.value.items?.length || 0) + 1}` : '';
          rawBase = null;
          c.value = newConstruction(catalog.value);
        }
        savedName = meta.name;
        draftError.value = '';
        savedJson = JSON.stringify(c.value);
        draftBase = hashStr(savedJson);
        draftRestored.value = false;
        // под замком черновик не подставляем (и не стираем — пригодится после снятия замка)
        const dr = orderLocked.value ? null : readDraft();
        const dc = dr?.c ? fixDicts(dr.c) : null;
        const conflict = dc && dr.revision && revision && dr.revision !== revision;
        if (dc && (conflict || dr.base === draftBase || dr.base === rawBase) && (workspace || JSON.stringify(dc) !== savedJson || (typeof dr.name === 'string' && dr.name !== savedName))) {
          if (conflict) {
            revision = dr.revision;
            saveConflict.value = true;
            saveOk.value = false;
            saveMsg.value = 'Открыт ваш черновик. На сервере уже другая версия. Сохраните копию или верните сохранённое.';
          }
          c.value = dc;
          if (typeof dr.name === 'string') meta.name = dr.name;
          // заказ из черновика — если на нём с тех пор не поставили замок
          if (dr.order_id !== undefined && !entryCalcId && !allOrders.find((o) => o.id == dr.order_id)?.locked_at) meta.order_id = dr.order_id;
          draftRestored.value = true;
        } else if (dr) clearDraft();
        selected.value = c.value.root.split ? '0' : '';
        past.value = []; future.value = []; lastSnap = null;
        openMode.value = null; openCells.value = {};
        entryLocked = orderLocked.value;
        if (dealer && !orderId.value && !meta.order_id) meta.order_id = 'new'; // дилер сохраняет только в заказ: по умолчанию — новый черновик
        initProds(); // список изделий быстрого расчёта: это изделие или черновик всего списка
        if(workspace && !draftRestored.value && prods.value.length===1){
          meta.order_id='new';
          dealStatus.value='new';dealClient.value=null;dealEnd.value='';objNew.value=false;
          emptyOrder.value=true; selected.value=null; result.value=null;
        }
        photo.value = liveChoice.value && !c.value?.item && !free3d.value;
        draftOff = false;
      } catch (e) {
        if (tok === loadTok) loadError.value = e.message;
      }
    }

    // ---------- Несколько изделий в быстром расчёте: карточки слева от чертежа ----------
    /**
     * Изделия расчёта по порядку (так они лягут в заказ). Открытое изделие живёт, как и раньше, в c / result /
     * meta.name / calcId — его запись в списке обновляется при смене; остальные хранят своё: конструкцию, последний
     * ответ расчёта (resKey — тело запроса, по которому он посчитан), историю отмены, номер сохранённого расчёта.
     * Список — только в быстром расчёте: в заказе изделия — строки заказа.
     */
    const prods = shallowRef([]);
    // prodIdx is initialized alongside the active tab.
    let prodSeq = 0;
    const mkProd = (o) => ({ uid: ++prodSeq, name: '', c: null, res: null, resKey: '', resMk: null, calcId: null, orderOf: null, home: null, saved: '', base: '', ver: '', hist: null,
      locked: false, lockOrder: null, savedItem: null, pending: null, failKey: '', wait: false, err: '', ...o });
    /**
     * Отпечаток содержимого сохранённого расчёта так, как его вернёт сервер: PHP хранит {} как [], {"0":…,"1":…} — как
     * список, порядок ключей не важен. Сравнить «та же ли версия на сервере» без ложных расхождений из-за этого.
     */
    function phpNorm(v) {
      if (Array.isArray(v)) return v.map(phpNorm);
      if (!v || typeof v !== 'object') return v;
      const ks = Object.keys(v);
      if (ks.every((k, i) => k === String(i))) return ks.map((k) => phpNorm(v[k]));
      return Object.fromEntries(ks.sort().map((k) => [k, phpNorm(v[k])]));
    }
    const verOf = (json) => { try { return json ? hashStr(JSON.stringify(phpNorm(JSON.parse(json)))) : ''; } catch { return ''; } };
    const touchProds = () => triggerRef(prods);
    const stripOn = computed(() => !orderId.value && !!c.value && prods.value.length > 0);
    /** Два и больше изделия: «Сохранить» кладёт их все в один заказ, «КП» — по всем. */
    const multiSave = computed(() => !orderId.value && prods.value.length > 1);
    function activeProd() { return orderId.value ? null : prods.value[prodIdx.value] || null; }
    const kindOf = (con) => con?.item || '';
    /** Материал изделия списка: ALU / ПВХ по его системе (сетка, стеклопакет — без метки). */
    const prodMat = (i) => { const con = conOf(i); if (!con || con.item) return ''; const s = (catalog.value?.systems || []).find((x) => +x.id === +con.system_id); return s ? (s.material === 'alu' ? 'ALU' : 'ПВХ') : ''; };
    const conOf = (i) => (i === prodIdx.value ? c.value : prods.value[i]?.c);
    const qtyOf = (con) => Math.min(QTY_MAX, Math.max(1, Math.floor(+con?.quantity) || 1));
    /** Название по умолчанию: «Окно 2», «Москитная сетка 1» — номер среди изделий того же вида до этого места. */
    function defaultName(i) {
      const k = kindOf(conOf(i));
      let n = 0;
      for (let j = 0; j <= i && j < prods.value.length; j++) if (kindOf(conOf(j)) === k) n++;
      return ITEM_NAMES[k] + ' ' + Math.max(1, n);
    }
    /** Название нового изделия вида kind: следующий номер, не занятый в списке. */
    function nextName(kind) {
      const names = new Set(prods.value.map((p, i) => String((i === prodIdx.value ? meta.name : p.name) || '').trim().toLowerCase()));
      let n = prods.value.filter((_, i) => kindOf(conOf(i)) === kind).length + 1;
      while (names.has((ITEM_NAMES[kind] + ' ' + n).toLowerCase())) n++;
      return ITEM_NAMES[kind] + ' ' + n;
    }
    /** Ответ расчёта ещё про эту конструкцию (её не меняли после запроса) и с той же наценкой объектов (не сменили «куда»). */
    const resFresh = (p) => !!p.res && p.resKey !== '' && p.resKey === JSON.stringify(p.c) && (p.resMk ?? null) === prodMk(p);
    /** Сумма изделия за все штуки по его ответу — как sumAll у открытого. */
    function resSum(p) {
      const tt = p.res?.totals;
      if (!tt) return null;
      const q = qtyOf(p.c);
      return +tt.quantity === q && tt.price_total != null ? +tt.price_total : Math.round((+tt.price || 0) * q * 100) / 100;
    }
    /** Карточки: эскиз (по ответу расчёта, пока его нет — по дереву конструкции), название, количество. */
    function changeCardQty(i, value) {
      const p = prods.value[i], n = Math.floor(+value);
      if (!p || strip.value[i].readonly || !Number.isFinite(n) || n < 1) return;
      if (i === prodIdx.value) return setQty(n);
      const q = Math.min(QTY_MAX, n);
      if (!p.c || qtyOf(p.c) === q) return;
      p.c.quantity = q;
      p.failKey = '';
      touchProds();
      queueDraft();
      warmUp();
    }
    const strip = computed(() => prods.value.map((p, i) => {
      const on = i === prodIdx.value;
      const con = on ? c.value : p.c;
      const kind = kindOf(con);
      const g = on ? geo.value : p.res?.geometry;
      const nm = String((on ? meta.name : p.name) || '').trim();
      const name = nm || defaultName(i);
      const qty = on ? qtyNow.value : qtyOf(con);
      const sum = on ? (result.value ? sumAll.value : null) : resSum(p);
      return {
        readonly: saving.value || adding.value || p.wait || (on ? orderLocked.value : !!p.locked),
        uid: p.uid, on, wait: p.wait, err: p.err, named: !!nm, name, qty,
        geo: g || (kind && con ? { item: kind, width: con.width, height: con.height, cells: [] } : null),
        tpl: !g && !kind && con?.root ? { w: con.width, h: con.height, root: () => con.root } : null,
        title: name + ' — ' + qty + ' шт' + (con ? ', ' + con.width + '×' + con.height + ' мм' : '') + (sum != null ? ', ' + money(sum) : '')
          + (p.err ? '\nНе сохранено: ' + p.err : '') + (on ? '' : '\nЩелчок — открыть'),
      };
    }));
    const nWord = (n) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'изделие' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'изделия' : 'изделий'; };
    /** «Всего: 3 изделия · 5 шт · 250 000 ₸» — по всем карточкам (у открытой — как в карточке цены). */
    const multiTotal = computed(() => {
      if (!multiSave.value) return null;
      let qty = 0, sum = 0, miss = 0, wait = stale.value;
      prods.value.forEach((p, i) => {
        const on = i === prodIdx.value;
        qty += on ? qtyNow.value : qtyOf(p.c);
        const v = on ? (result.value ? sumAll.value : null) : resSum(p);
        if (v == null) miss++; else sum += v;
        if (!on && (p.pending || (p.res && !resFresh(p)))) wait = true;
      });
      const n = prods.value.length;
      return { n, nWord: nWord(n), qty, sum: Math.round(sum * 100) / 100, miss, wait };
    });
    /** Ответ на запрос изделия, которое уже не на экране, — в его карточку (если с тех пор его не меняли). */
    function cacheRes(p, r, body, mk) {
      if (!prods.value.includes(p) || p === activeProd() || JSON.stringify(p.c) !== body) return;
      p.res = r;
      p.resKey = body;
      p.resMk = mk ?? null;
      p.failKey = '';
      touchProds();
      if (!resFresh(p)) warmUp(); // пока считали, сменили «куда» — наценка уже другая
    }
    /** Расчёт изделия, которое не на экране (в фоне или перед тем, как его открыть): ответ — в его карточку. */
    function calcProd(p) {
      if (p.pending) return p.pending;
      const con = p.c;
      if (!con || !catalog.value) return Promise.resolve();
      if (!con.item) { syncGaps(catalog.value, con.root); fitBalcony(con); layout(con.root, con.width, con.height); } // как recalc — то же тело запроса
      const body = JSON.stringify(con);
      const mk = prodMk(p);
      let stale = false;
      const epoch=priceEpoch;
      p.pending = (dealer?capi.calc(withMk(con,mk)):pricing.request(body,mk,withMk(con,mk))).then((r) => {
        if(epoch!==priceEpoch){stale=true;return}
        if (p.c !== con || JSON.stringify(con) !== body) return;
        p.res = r;
        p.resKey = body;
        p.resMk = mk; // наценку сменили, пока считали (галочка «объект», другой заказ) — ответ не свежий, warmUp досчитает
        stale = mk !== prodMk(p);
        p.failKey = '';
        // Размер «по проёму»: изделие вычислил сервер — части пропорционально (как recalc у открытого); пересчёт — по новым размерам
        if (!con.item && con.size_mode === 'opening' && (r.geometry.width !== con.width || r.geometry.height !== con.height)) {
          rescale(con.root, r.geometry.width / (con.width || r.geometry.width), r.geometry.height / (con.height || r.geometry.height));
          con.width = r.geometry.width;
          con.height = r.geometry.height;
        }
      }, () => { if (epoch!==priceEpoch) stale=true;else if(p.c===con)p.failKey=body; })
        .finally(() => { p.pending = null; touchProds(); if (stale || (p.c === con && JSON.stringify(con) !== body)) warmUp(); });
      touchProds();
      return p.pending;
    }
    /** Фоном досчитать изделия без свежего ответа: эскизы, «Всего», КП. По одному запросу за раз. */
    let warming = false;
    async function warmUp() {
      if (warming || orderId.value) return;
      warming = true;
      const tries = new Map();
      try {
        for (;;) {
          const p = prods.value.find((x, i) => i !== prodIdx.value && x.c && !x.pending && !resFresh(x) && x.failKey !== JSON.stringify(x.c) && (tries.get(x.uid) || 0) < 3);
          if (!p) break;
          tries.set(p.uid, (tries.get(p.uid) || 0) + 1);
          await calcProd(p);
        }
      } finally {
        warming = false;
      }
    }
    /** Цены в справочнике сменились: ответы остальных изделий устарели — досчитать заново. */
    function staleOthers() {
      pricing.clear();priceEpoch++;
      prods.value.forEach((p, i) => { if (i !== prodIdx.value) { p.resKey = ''; p.failKey = ''; } });
      warmUp();
    }
    /** Открытое изделие — в его запись: конструкция, ответ, название, история отмены (недосчитанный шаг — тоже). */
    function stashActive() {
      const p = activeProd();
      if (!p || !c.value) return;
      clearTimeout(snapTimer);
      const snap = JSON.stringify(c.value);
      if (!restoring && lastSnap !== null && snap !== lastSnap) {
        past.value.push(lastSnap);
        if (past.value.length > 60) past.value.shift();
        future.value = [];
      }
      restoring = false;
      lastSnap = snap;
      p.hist = { past: past.value, future: future.value, lastSnap: snap };
      p.c = toRaw(c.value);
      p.res = result.value ? toRaw(result.value) : null;
      p.resKey = resBody; // правку за миг до смены ещё не считали — resKey не совпадёт, warmUp досчитает
      p.resMk = resMk;
      p.home = calcHome.value;
      p.name = meta.name;
      p.ver = verNow(p); // версия на сервере, на которой основаны правки (до обновления calcId / saved)
      p.calcId = calcId.value;
      p.conflict = saveConflict.value;
      p.revision = revision;
      p.savedName = savedName;
      p.saved = savedJson;
      p.base = draftBase;
      p.locked = calcLocked.value;
      p.lockOrder = calcOrder.value;
      p.savedItem = savedItem.value;
    }
    const stripList = ref(null);
    /**
     * Строки вокруг чертежа — параметры сверху, строка над чертежом («Изнутри / Снаружи», 3D…), подпись и предупреждения
     * под ним — у окна выше, чем у сетки или стеклопакета, и у разных окон разные. Чтобы чертёж не прыгал при смене
     * изделия, держим их высоту — наибольшую из виденных (min-height). Высоты окна запоминаются при каждом его показе
     * (и в браузере — после обновления страницы первой может открыться сетка): одной сетке или стеклопакету — сразу
     * высоты окна, тогда добавленное потом окно встанет на то же место. Сменилась ширина — меряем заново.
     */
    const rowHold = reactive({ bar: 0, sbar: 0, leg: 0, warn: 0 });
    const ROW_SEL = { bar: '.ctor > .ctor-bar', sbar: '.ctor > .stage > .stage__bar', leg: '.ctor > .stage > .stage-legend', warn: '.ctor > .stage > .warnings' };
    /**
     * Собственные высоты строк — без удержания: min-height на миг снимаем у всех сразу (одна перекладка, на экран это
     * не попадает). С долями пикселя: округлённая вверх высота сдвигала бы чертёж на полпикселя.
     */
    function natRows() {
      const els = {}, held = {}, nat = {};
      for (const k in ROW_SEL) els[k] = k === 'bar' && barTop.value ? null : document.querySelector(ROW_SEL[k]);
      for (const k in els) if (els[k]?.style.minHeight) { held[k] = els[k].style.minHeight; els[k].style.minHeight = ''; }
      for (const k in els) nat[k] = els[k] ? els[k].getBoundingClientRect().height : 0;
      for (const k in held) els[k].style.minHeight = held[k];
      return nat;
    }
    const WIN_ROWS = 'ctor.rows.211';
    /** Высоты строк окна по ширине строки параметров: [{ w, bar, sbar, leg }], последние — первыми. */
    let winRows = (() => { try { const a = JSON.parse(localStorage.getItem(WIN_ROWS)); return Array.isArray(a) ? a : []; } catch { return []; } })();
    function rememberWin(w, nat) {
      const old = winRows.find((x) => x.w === w);
      if (old && old.bar === nat.bar && old.sbar === nat.sbar && old.leg === nat.leg) return;
      winRows = [{ w, bar: nat.bar, sbar: nat.sbar, leg: nat.leg }, ...winRows.filter((x) => x.w !== w)].slice(0, 8);
      try { localStorage.setItem(WIN_ROWS, JSON.stringify(winRows)); } catch { /* приватный режим */ }
    }
    let rowsW = 0;
    function measureRows() {
      const set = (k, v) => { if (rowHold[k] !== v) rowHold[k] = v; };
      if (!stripOn.value || !c.value) { for (const k in rowHold) set(k, 0); return; }
      const w = document.querySelector(barTop.value ? '.ctor' : ROW_SEL.bar)?.clientWidth || 0;
      if (!w) return;
      if (w !== rowsW) { rowsW = w; for (const k in rowHold) set(k, 0); } // другая ширина — прежние высоты не годятся
      const nat = natRows();
      const win = !c.value.item;
      if (win && result.value) rememberWin(w, nat);
      const seen = winRows.find((x) => x.w === w);
      if (multiSave.value) {
        for (const k of ['bar', 'sbar', 'leg']) set(k, Math.max(rowHold[k], nat[k], seen?.[k] || 0));
        set('warn', Math.max(rowHold.warn, nat.warn));
      } else {
        // одно изделие: окно — как есть; сетка или стеклопакет — высоты окна (добавят окно — чертёж на месте)
        for (const k of ['bar', 'sbar', 'leg']) set(k, win ? 0 : seen?.[k] || 0);
        set('warn', 0);
      }
    }
    // после отрисовки: пришёл ответ расчёта, открыли другое изделие, сменили вид изделия, список стал больше одного…
    watch([result, () => c.value?.item, prodIdx, multiSave, stripOn], measureRows, { flush: 'post' });
    // сменили, что показывать (подпись под чертежом, кнопки деталей расчёта) — высоты другие, меряем заново
    watch(() => vis, () => { rowsW = 0; measureRows(); }, { deep: true, flush: 'post' });
    let barTimer = null;
    const onBarResize = () => { clearTimeout(barTimer); barTimer = setTimeout(measureRows, 150); };
    onMounted(() => window.addEventListener('resize', onBarResize));
    onBeforeUnmount(() => { window.removeEventListener('resize', onBarResize); clearTimeout(barTimer); });
    function scrollCard(i) {
      nextTick(() => {
        const list = stripList.value, card = list?.children[i];
        if (!card) return;
        const r = list.getBoundingClientRect(), b = card.getBoundingClientRect();
        list.scrollLeft += Math.min(0, b.left-r.left) + Math.max(0, b.right-r.right);
        list.scrollTop += Math.min(0, b.top-r.top) + Math.max(0, b.bottom-r.bottom);
      });
    }
    /**
     * Открыть изделие i списка (запись прежнего уже обновлена stashActive). Ответы на запросы прежнего на экран не
     * попадут (seq), вид — с чистого листа, наблюдатели пришедшее изделие не трогают (swapping), пересчёт — только
     * если ответ в карточке не про эту конструкцию.
     */
    function activate(i) {
      const p = prods.value[i];
      if (!p) return;
      swapping = true;
      clearTimeout(timer);
      clearTimeout(snapTimer);
      seq++;
      shownSeq = seq;
      busy.value = false;
      calcDue = false;
      calcFailed = false;
      prodIdx.value = i;
      // Сбрасываем выделение, открытые створки, поворот и ошибки. Вид берём из предпочтений.
      selected.value = null;
      multi.value = []; multiM.value = []; multiU.value = []; manyMode.value = false;
      openMode.value = null; openCells.value = {};
      photo.value = liveChoice.value && !p.c.item; free3d.value = false;
      cellModal.value = false; ctx.value = null; jointModal.value = false; priceEdit.value = null; mountDlg.value = false; sealDlg.value = false;
      tab.value = ''; pop.value = '';
      error.value = ''; hint.value = ''; saveMsg.value = '';
      profileChange.value = ''; legendFlash.value = false; lastProf = null;
      // изделие
      c.value = p.c;
      result.value = p.res;
      resBody = p.res ? p.resKey : '';
      resMk = p.res ? p.resMk ?? null : null;
      meta.name = p.name;
      calcId.value = p.calcId;
      calcHome.value = p.home ?? null;
      // ответ в карточке с другой наценкой объектов (сменили «куда») — тот же запрос не пропускать: пересчитать
      sentMk=resMk;
      sentJson = resMk === activeMk.value ? resBody : '';
      lastGood.value = resBody;
      saveConflict.value = !!p.conflict;
      revision = p.revision || null;
      savedName = p.savedName ?? p.name;
      savedJson = p.saved;
      draftBase = p.base || hashStr(p.saved);
      rawBase = null;
      calcLocked.value = !!p.locked;
      calcOrder.value = p.lockOrder || null;
      savedItem.value = p.savedItem || null;
      past.value = p.hist?.past || [];
      future.value = p.hist?.future || [];
      lastSnap = p.hist?.lastSnap ?? JSON.stringify(p.c);
      restoring = false;
      selected.value = p.c.item ? '' : p.c.root?.split ? '0' : '';
      stale.value = false;
      recalc(); // ответ в карточке про эту же конструкцию — запроса не будет
      if (busy.value && result.value) stale.value = true;
      touchProds();
      // после смены — наблюдатели этого же такта пропускают (снятие флага — после их очереди: nextTick в конце, когда она уже есть)
      nextTick(() => { swapping = false; });
      scrollCard(i);
      warmUp();
    }
    /** Номер последнего щелчка по карточке: пока досчитывали одно изделие, выбрали другое — первое не открываем. */
    let switchTok = 0;
    // ----- Название изделия прямо в карточке списка слева: щелчок по названию открытого (двойной — любого), Enter — готово, Esc — отмена -----
    const nmEdit = ref(null);
    const nmVal = ref('');
    function startNm(i) {
      if (i < 0 || i >= prods.value.length) return;
      nmEdit.value = i;
      nmVal.value = String((i === prodIdx.value ? meta.name : prods.value[i].name) || '');
      nextTick(() => { const el = stripList.value?.querySelector('.prod-card__in'); el?.focus(); el?.select(); });
    }
    function endNm(ok) {
      const i = nmEdit.value;
      if (i === null) return;
      nmEdit.value = null;
      if (!ok || i >= prods.value.length) return;
      const v = nmVal.value.trim().slice(0, 160);
      if (i === prodIdx.value) meta.name = v;
      else { prods.value[i].name = v; touchProds(); writeDraft(); }
    }
    async function switchProd(i) {
      const p = prods.value[i];
      if (!p || saving.value) return;
      if (i===prodIdx.value){switchTok++;return}
      pop.value = '';
      const tok = ++switchTok;
      // Ещё ни разу не считали (после обновления страницы) — сначала расчёт, чтобы чертёж и цена не пропадали
      if (p.c && (!p.res || (p.pending && !resFresh(p)))) {
        p.wait = true;
        touchProds();
        await calcProd(p);
        p.wait = false;
        touchProds();
        if (tok !== switchTok) return;
      }
      const j = prods.value.indexOf(p);
      if (j < 0 || j === prodIdx.value) return;
      stashActive();
      activate(j);
    }
    /** Новое изделие: окно — как «новый расчёт», но система, цвета, стеклопакет и фурнитура — как у окна рядом; сетка и стеклопакет — как в setItem. */
    function freshProd(kind) {
      const con = newConstruction(catalog.value);
      const list = prods.value.map((_, i) => conOf(i)).filter(Boolean);
      const act = c.value;
      const win = act && !kindOf(act) ? act : [...list].reverse().find((x) => !kindOf(x));
      if (win) {
        const keys = ['glass_id', 'color_out_id', 'color_in_id', 'mass_color_id', 'coat', 'panel_color', 'acc', 'acc_manual', 'markup_pct', 'markup_glass_pct', 'markup_assembly_pct', 'markup_install_pct'];
        if (sysKind(win.system_id) !== 'door') keys.push('system_id', 'hardware_id', 'hw_params'); // дверную систему новому окну не берём
        Object.assign(con, JSON.parse(JSON.stringify(pick(win, keys))));
      }
      if (kind) {
        const same = act && kindOf(act) === kind ? act : [...list].reverse().find((x) => kindOf(x) === kind);
        if (same) Object.assign(con, JSON.parse(JSON.stringify(pick(same, kind === 'mosq' ? ['mosq_system_id', 'mosq_mesh_id', 'acc'] : ['glass_id', 'glass_opts']))));
        con.item_size = { '': { w: con.width, h: con.height } };
        con.item = kind;
        if (kind === 'mosq') { con.width = 700; con.height = 1400; } else { con.width = 1000; con.height = 1000; }
      }
      con.quantity = 1;
      return con;
    }
    /** Первое изделие без названия — «Окно 1», как только рядом появилось второе. */
    function nameFirst() {
      if (prods.value.length === 1 && !String(meta.name || '').trim()) meta.name = defaultName(0);
    }
    const sketchOpen = ref(false);
    function createSketch(product) {
      if(adding.value || saving.value || orderLocked.value || orderId.value) return;
      sketchOpen.value=false;
      // An untouched initial placeholder should not become a second billable product.
      if (prods.value.length===1 && !calcId.value && !meta.name && JSON.stringify(c.value)===savedJson) {
        meta.name=product.name;
        c.value=product.c;
        selected.value=product.c.root.split?'0':'';
        syncHandleOut();
        return;
      }
      addProd('',product);
    }
    const adding = ref(false);
    /** «+»: окно, сетка или стеклопакет — карточка сразу, открывается, когда посчитано (без пустого чертежа). */
    async function addProd(kind, given) {
      pop.value = '';
      if (adding.value || saving.value || !catalog.value || !c.value) return;
      if(emptyOrder.value){
        emptyOrder.value=false;
        clearTimeout(snapTimer);past.value=[];future.value=[];lastSnap=null;
        c.value=given?.c || freshProd(kind);
        meta.name=given?.name || defaultName(0);
        selected.value=c.value.root.split?'0':'';
        queueDraft();
        return;
      }
      nameFirst();
      const p = mkProd({ c: given?.c || freshProd(kind), name: given?.name || nextName(kind), wait: true });
      prods.value = [...prods.value, p];
      scrollCard(prods.value.length - 1);
      adding.value = true;
      const tok = ++switchTok;
      try {
        await calcProd(p);
      } finally {
        adding.value = false;
        p.wait = false;
      }
      p.saved = JSON.stringify(p.c); // «не меняли» — после выравнивания размеров расчётом
      p.base = hashStr(p.saved);
      touchProds();
      const j = prods.value.indexOf(p);
      if (tok !== switchTok || j < 0) { queueDraft(); return; } // пока считали, открыли другое — не перескакиваем
      stashActive();
      activate(j);
    }
    /** «Копия»: та же конструкция и тот же ответ расчёта — открывается сразу, без запроса. */
    function dupProd(i) {
      if (adding.value || saving.value) return;
      const on = i === prodIdx.value, src = conOf(i), from = prods.value[i];
      if (!src || !from) return;
      nameFirst();
      const name0 = String((on ? meta.name : from.name) || '').trim() || defaultName(i);
      const copy = JSON.parse(JSON.stringify(src));
      const p = mkProd({ c: copy, name: /^(Окно|Изделие|Москитная сетка|Стеклопакет)( \d+)?$/.test(name0) ? nextName(kindOf(src)) : name0 + ' (копия)',
        res: on ? (result.value ? toRaw(result.value) : null) : from.res, resKey: on ? resBody : from.resKey, resMk: on ? resMk : from.resMk });
      p.saved = JSON.stringify(copy);
      p.base = hashStr(p.saved);
      switchTok++;
      stashActive();
      const list = [...prods.value];
      list.splice(i + 1, 0, p);
      prods.value = list;
      activate(i + 1);
    }
    /** ✕ — убрать из списка (на сервере ничего не удаляется). Спрашиваем, только если в изделии есть несохранённое. */
    async function removeProd(i) {
      const p = prods.value[i];
      if (!p || prods.value.length < 2 || saving.value || adding.value) return;
      const on = i === prodIdx.value;
      const nm = String((on ? meta.name : p.name) || '').trim() || defaultName(i);
      const edited = JSON.stringify(conOf(i)) !== (on ? savedJson : p.saved);
      if (edited && !confirm(`Убрать «${nm}» из расчёта? ` + (p.calcId || (on && calcId.value) ? 'Несохранённые изменения пропадут, сохранённый расчёт останется.' : 'Изделие не сохранено — оно пропадёт.'))) return;
      pop.value = '';
      const tok = ++switchTok;
      if (!on) {
        const act = prods.value[prodIdx.value];
        prods.value = prods.value.filter((x) => x !== p);
        prodIdx.value = prods.value.indexOf(act);
        listChanged();
        return;
      }
      // Убираем открытое — открыть соседнее (ниже, иначе выше); не считанное — сначала посчитать
      const next = prods.value[i + 1] || prods.value[i - 1];
      if (!next.res) {
        next.wait = true;
        touchProds();
        await calcProd(next);
        next.wait = false;
        if (tok !== switchTok || !prods.value.includes(p)) { touchProds(); return; }
      }
      prods.value = prods.value.filter((x) => x !== p);
      activate(prods.value.indexOf(next));
      listChanged();
    }
    /** Список сменился: черновик; осталось одно изделие — дальше как обычный расчёт (адрес — по нему). */
    function listChanged() {
      touchProds();
      if (prods.value.length !== 1) { queueDraft(); return; }
      clearMulti();
      // «новый заказ» ставили сами, когда стало два изделия, и с тех пор его не меняли — как было у одного изделия
      if (prevTarget !== null && meta.order_id === 'new') meta.order_id = prevTarget;
      prevTarget = null;
      if (!calcId.value) { // как у «нового расчёта»: черновик по адресу /calc ложится поверх пустого изделия
        savedJson = JSON.stringify(newConstruction(catalog.value));
        draftBase = hashStr(savedJson);
      }
      // адрес меняем сами — загружать заново не нужно; черновик дальше — по этому изделию
      entryCalcId = calcId.value || null;
      if(entryCalcId)workspace='';
      entryLocked = orderLocked.value;
      const want = calcId.value ? `/calc/${calcId.value}` : '/calc';
      if (route.path !== want) router.replace(want).then(queueDraft, queueDraft);
      else queueDraft();
    }
    /** Куда сохранялся расчёт, пока изделие было одно, — если «новый заказ» при втором изделии поставили сами. */
    let prevTarget = null;
    // Стало два изделия и больше: без заказа их не сохранить — по умолчанию «новый заказ»
    watch(multiSave, (on) => {
      if (!on) return;
      draftRestored.value = false;
      const tg = meta.order_id;
      if (!tg || (tg !== 'new' && !orders.value.some((o) => o.id == tg))) {
        prevTarget = tg ?? '';
        meta.order_id = 'new';
      }
    });

    /** С какого адреса начат список: черновик подставляется на том же (/calc или /calc/:id). */
    const entryKey = () => String(entryCalcId || workspace || 'new');
    // Черновик списка: ctor.draft::multi:new (или :multi:<id>) — все изделия и какое открыто (обновили страницу — список на месте).
    // Свой у каждого адреса: список, начатый с сохранённого расчёта, не затирает список «нового расчёта».
    const multiKey = () => scoped(`ctor.draft:${dealer ? 'd' : ''}${entryOrderId || ''}:multi:${entryKey()}`);
    const readMulti = () => { try { return JSON.parse(localStorage.getItem(multiKey())); } catch { return null; } };
    const clearMulti = () => { try { localStorage.removeItem(multiKey()); } catch { /* приватный режим */ } };
    function queueDraft() {
      clearTimeout(draftTimer);
      draftTimer = setTimeout(() => { draftTimer = null; writeDraft(); }, 300);
    }
    /** Отпечаток сохранённой версии открытого изделия (тот же расчёт и тот же сохранённый текст — прежний, без пересчёта). */
    const verNow = (p) => (!calcId.value ? '' : p?.ver && p.calcId === calcId.value && p.saved === savedJson ? p.ver : verOf(savedJson));
    function writeMulti() {
      const items = prods.value.map((p, i) => {
        const on = i === prodIdx.value;
        return { revision: on ? revision : p.revision, name: on ? meta.name : p.name, c: on ? c.value : p.c, calcId: on ? calcId.value : p.calcId, orderOf: p.orderOf,
          home: on ? calcHome.value : p.home, base: on ? draftBase : p.base, ver: on ? verNow(p) : p.ver };
      });
      try {
        localStorage.setItem(multiKey(), JSON.stringify({ entry: entryKey(), idx: prodIdx.value, order_id: meta.order_id, order_was: prevTarget, ts: Date.now(), items }));
        draftError.value = '';
        return true;
      } catch { draftFailed(); return false; }
    }
    /** После load(): список из одного изделия; черновик списка с этого же адреса — весь список. */
    function initProds() {
      switchTok++;
      saveStep.value = '';
      prevTarget = null;
      if (orderId.value) { prods.value = []; prodIdx.value = 0; return; }
      prods.value = [mkProd({ name: meta.name, calcId: calcId.value, orderOf: calcId.value && meta.order_id && meta.order_id !== 'new' ? meta.order_id : null, home: calcId.value ? calcHome.value : null,
        conflict: saveConflict.value, revision, savedName, saved: savedJson, base: draftBase, ver: calcId.value ? verOf(savedJson) : '', locked: calcLocked.value, lockOrder: calcOrder.value, savedItem: savedItem.value })];
      prodIdx.value = 0;
      const md = readMulti();
      if (md && Array.isArray(md.items) && md.items.length > 1 && md.entry === entryKey()) restoreMulti(md);
    }
    function restoreMulti(md) {
      const list = md.items.filter((x) => x && x.c && typeof x.c === 'object' && x.c.root)
        .map((x) => mkProd({ revision: x.revision, name: String(x.name || ''), c: fixDicts(x.c), calcId: x.calcId || null, orderOf: x.orderOf || null, home: x.calcId ? x.home ?? x.orderOf ?? null : null, base: x.base || '', ver: x.ver || '' }));
      if (list.length < 2) return;
      // расчёт с адреса уже загружен: его замок и сохранённая версия — из ответа сервера
      const own = calcId.value && list.find((p) => String(p.calcId) === String(calcId.value));
      let outdated = false;
      if (own) {
        const v = verOf(savedJson);
        // Список записан поверх другой версии: расчёт с тех пор сохранили в другом месте (в заказе, на другом компьютере) —
        // копия из черновика устарела, берём с сервера (как черновик одного изделия: применяется только к той же версии)
        outdated = own.revision ? own.revision !== revision : own.ver ? own.ver !== v : own.base !== draftBase && own.base !== rawBase;
        if (outdated && !own.revision) Object.assign(own, { c: toRaw(c.value), name: meta.name });
        Object.assign(own, { conflict: outdated && !!own.revision, revision: own.revision || revision, locked: calcLocked.value, lockOrder: calcOrder.value, savedItem: savedItem.value, saved: savedJson, base: draftBase, ver: v, home: calcHome.value });
      }
      prods.value = list;
      prevTarget = md.order_was ?? null;
      const tg = md.order_id;
      meta.order_id = tg === 'new' || (tg && orders.value.some((o) => o.id == tg)) ? tg : 'new';
      draftRestored.value = false;
      activate(Math.min(Math.max(0, Math.floor(+md.idx) || 0), list.length - 1));
      if (outdated) {
        saveOk.value = false;
        saveMsg.value = own.conflict ? 'У позиции есть более новая версия. Правки остаются в карточке. Создайте копию перед сохранением.' : `«${own.name || 'Расчёт'}» после этого изменили в другом месте — в его карточке сохранённая версия, несохранённые правки этого изделия не применены`;
      }
    }

    // ----- «Сохранить» с несколькими изделиями: заказ (новый или выбранный) и все изделия в него по порядку -----
    const saveStep = ref('');
    async function saveMulti() {
      if (saving.value) return;
      stashActive();
      const list = prods.value, n = list.length;
      list.forEach((p, i) => { if (!String(p.name || '').trim()) p.name = defaultName(i); });
      meta.name = list[prodIdx.value].name;
      const t0 = meta.order_id;
      if (t0 && t0 !== 'new' && !orders.value.some((o) => o.id == t0)) {
        saveOk.value = false;
        saveMsg.value = 'Этот заказ закрыт или под замком — выберите другой заказ или «+ новый заказ»';
        return;
      }
      saving.value = true;
      saveMsg.value = '';
      list.forEach((p) => { p.err = ''; });
      touchProds();
      const objMk = objMarkup.value; // в объект: изделия без своей наценки — по наценке объектов
      let target = null, k = -1;
      const sentNames = [];
      try {
        if (!t0 || t0 === 'new') {
          saveStep.value = 'Создаю заказ…';
          const o = (await capi.createOrder({ status: dealStatus.value, ...(objNew.value ? { is_object: 1 } : {}), ...(dealClient.value ? { client_id: dealClient.value.id, object_address: dealClient.value.address || '' } : {}) })).data;
          target = o.id;
          // заказ уже есть: сбой на изделии — повторное «Сохранить» допишет в него же, второй заказ не создаётся
          orders.value = [{ id: o.id, number: o.number, status: o.status || dealStatus.value, is_object: o.is_object ?? (objNew.value ? 1 : 0), discount_pct: o.discount_pct ?? 0, client_id: o.client_id ?? dealClient.value?.id ?? null,
            client_name: o.client?.name || o.client_name || dealClient.value?.name || '', client_phone: o.client?.phone || dealClient.value?.phone || '' }, ...orders.value];
          meta.order_id = o.id;
        } else {
          saveStep.value = 'Заказ…';
          target = await saveTarget(t0);
        }
        for (k = 0; k < n; k++) {
          const p = list[k], on = k === prodIdx.value;
          const con = on ? c.value : p.c;
          saveStep.value = `Сохраняю ${k + 1} из ${n}: «${p.name}»…`;
          let home = null; // заказ, где расчёт уже лежит (по серверу)
          // свой расчёт этого заказа (или ещё без заказа) — обновить; расчёт другого заказа — копия в этот
          let put = !!p.calcId && !p.locked && (!p.orderOf || String(p.orderOf) === String(target));
          if (put) {
            // Сохранённый расчёт могли изменить в другом месте, пока висел список (черновик живёт до 14 дней) — не затирать молча
            const r = await capi.getCalculation(p.calcId).catch((e) => { if (e?.status === 404) return null; throw e; });
            const srv = r?.data;
            if (!srv || (srv.order_id && String(srv.order_id) !== String(target))) put = false; // удалён или уже в другом заказе — копией в этот
            else if (p.revision ? srv.revision !== p.revision : p.ver && verOf(JSON.stringify(srv.construction)) !== p.ver) {
              throw new Error('изделие уже изменено. Ваши правки оставлены в списке. Создайте копию карточки и уберите устаревшую позицию.');
            }
            if (put) p.revision = srv.revision;
            if (put) home = srv.order_id || null;
          }
          // В объект: изделию без своей наценки, которого в этом заказе ещё нет, — наценка объектов (как на экране и на сервере).
          // Только в тело запроса; в изделие — после сохранения (сбой или замок не оставят её «своей»)
          const mk = objMk != null && noMk(con) && !(put && home != null && String(home) === String(target)) ? objMk : null;
          const payload = { name: p.name, construction: withMk(con, mk), order_id: Number(target) };
          const submitted = JSON.stringify(payload.construction); // что ушло на сервер: за время запроса изделие могли поправить
          sentNames[k] = p.name;
          if (put) p.revision = (await capi.updateCalculation(p.calcId, { ...payload, revision: p.revision })).data.revision;
          else {
            const created = (await capi.createCalculation(payload)).data;
            p.calcId = created.id;
            p.revision = created.revision;
            p.locked = false;
            if (on) { calcId.value = p.calcId; calcLocked.value = false; }
          }
          if (mk != null) con.markup_pct = mk;
          p.orderOf = target;
          p.home = target;
          if (on) calcHome.value = target;
          p.saved = submitted;
          p.base = hashStr(p.saved);
          p.ver = verOf(p.saved);
          if (on) { saveConflict.value = false; revision = p.revision; savedJson = p.saved; draftBase = p.base; }
        }
        // Правили, пока шло сохранение, — остаёмся на странице, правки не теряем
        stashActive();
        if (list.some((p, i) => p.name !== sentNames[i] || JSON.stringify(p.c) !== p.saved)) {
          saveOk.value = false;
          saveMsg.value = 'Версия сохранена. Есть новые изменения, сохраните их ещё раз.';
          queueDraft();
          return;
        }
        draftOff = true;
        clearTimeout(draftTimer);
        clearMulti();
        if (!entryLocked) clearDraft();
        saveOk.value = true;
        saveMsg.value = 'Сохранено: ' + n + ' ' + nWord(n);
        router.push(P(`/orders/${target}`));
      } catch (e) {
        saveOk.value = false;
        const msg = e.errors ? Object.values(e.errors).join('; ') : e.message;
        const p = k >= 0 ? list[k] : null;
        if (p) p.err = msg;
        saveMsg.value = (p ? `Не сохранено «${p.name}» (${k + 1} из ${n}): ` : t0 && t0 !== 'new' ? 'Заказ не обновлён: ' : 'Заказ не создан: ') + msg
          + (k > 0 ? '. ' + (k === 1 ? 'Первое изделие уже в заказе' : `Первые ${k} ${nWord(k)} уже в заказе`) + ' — «Сохранить» ещё раз допишет остальные' : '');
        if (e?.status === 423 && target) { // заказ закрыли замком, пока сохраняли — выбрать другой
          orders.value = orders.value.filter((o) => String(o.id) !== String(target));
          meta.order_id = 'new';
        }
        queueDraft();
      } finally {
        saving.value = false;
        saveStep.value = '';
        touchProds();
      }
    }

    onMounted(load);
    // Переход между расчётами (или на «новый», в заказ) внутри конструктора. Сравниваем с адресом, с которого открыт
    // конструктор (не с открытой карточкой списка); адрес, сменённый самим конструктором, entryCalcId уже совпадает.
    watch(() => [route.params.id, route.params.orderId,route.query.start], ([id, oid]) => {
      if (workspace===workspaceId() && String(id ?? '') === String(entryCalcId ?? '') && String(oid ?? '') === String(entryOrderId ?? '')) return;
      // правка за миг до перехода — в черновик прежнего адреса (ключи ещё по нему), потом загрузка нового
      flushDraft();
      load();
    });

    const sketchFields=computed(()=>{
      const cv=c.value;
      if(!cv?.root || !error.value || result.value)return [];
      try{return Object.values(layout(JSON.parse(JSON.stringify(cv.root)),cv.width,cv.height));}
      catch{return [{x:0,y:0,w:cv.width,h:cv.height}];}
    });
    const drawOff=computed(()=>toolOff.value || !!c.value?.shape || turning.value || photo.value || free3d.value);
    const workFill=ref(null);
    const workTools=computed(()=>{
      const nodes=selNodes.value, cell=selCell.value, paths=targets.value;
      const valid=!!cell && paths.length && nodes.length===paths.length;
      const lock=orderLocked.value?'Заказ закрыт':busy.value||stale.value?'Идёт пересчёт':error.value||!result.value?'Проверьте расчёт':'';
      const box='M3 3H21V21H3Z', field='Выберите поле', wing='Выберите створку';
      const tool=(name,d,ok,why,run,on,reason=lock)=>({name,d,run,on,reason:reason||(ok?'':why),tip:name+(reason||!ok?' · '+(reason||why):'')});
      const has=k=>valid&&cmTabs.value.some(t=>t.k===k);
      const modal=k=>()=>{openCellModal(selected.value);cmTab.value=k};
      const spans=valid&&!lock&&!isFacadeSystem.value?layout(JSON.parse(JSON.stringify(c.value.root)),c.value.width,c.value.height):{};
      const split=(dir,count,d)=>{
        const facade=isFacadeSystem.value;
        const fixed=valid&&nodes.every(n=>!n.sash||n.sash==='fixed');
        const fits=fixed&&(facade?count===2:paths.every(p=>{
          const r=spans[p];return r && r.w>=(dir==='v'?count:1)*230 && r.h>=(dir==='h'?count:1)*230;
        }));
        return tool(facade?(dir==='v'?'Добавить стойку':'Добавить ригель'):(dir==='v'?(count===2?'Вертикальный импост':'Два вертикальных импоста'):(count===2?'Горизонтальный импост':'Два горизонтальных импоста')),box+d,fits,!fixed?'Выберите глухое поле':facade?'Используйте сетку':'Минимум 230 мм на часть',()=>facade?quickGrid(dir):doSplit(dir,count));
      };
      const side=s=>tool(s==='l'?'Петли слева':'Петли справа',box+(s==='l'?'M4 4L19 12L4 20':'M20 4L5 12L20 20'),valid&&sashHasSide.value&&nodes.every(n=>/_[lr]$/.test(n.sash)&&!n.no_hw),wing,()=>setSideAll(s),valid&&sashSideShown.value===s);
      const net=!!valid&&nodes.every(hasNet);
      const fac=isFacadeSystem.value, al=isAluSystem.value||fac, one=valid && paths.length===1;
      const action=(short,...args)=>({...tool(...args),short});
      const chooseKit=()=>{
        if(fac){
          const light=cell.light;
          openAttach('hole',{w:Math.round(light.w),h:Math.round(light.h)});
          return;
        }
        modal('main')();
        nextTick(()=>cmBox.value?.querySelector('.al-kit-guide')?.scrollIntoView({block:'nearest'}));
      };
      const fixed=valid && nodes.every(n=>!n.sash||n.sash==='fixed');
      const pane=valid && !hasVoid.value;
      const editing=drawOff.value||cutting.value||areaStart.value!==false;
      const axisAllowed=c.value?.root?.split && !c.value.root.join;
      const tools=[
        split('v',2,'M12 3V21'),split('h',2,'M3 12H21'),
        ...(fac?[
          tool('Узлы и примыкания · 3D','M12 2L22 7V17L12 22L2 17V7ZM2 7L12 12L22 7M12 12V22M7 4L17 9',true,'',()=>showPanel('facadeNodes'),undefined,''),
          tool('Оси стоек и ригелей',box+'M12 3V21M6 12H18M8 9L5 12L8 15M16 9L19 12L16 15',axisAllowed,'Сначала разделите фасад',editAxis),
          tool('Сделать пустой проём',box+'M6 20V6H18V20M10 12H14',fixed&&!editing,'Выберите глухое поле',()=>quickGrid('void'),!!hasVoid.value)
        ]:[split('v',3,'M9 3V21M15 3V21'),split('h',3,'M3 9H21M3 15H21')]),
        tool(fac?'Размеры и сетка фасада':'Размеры и проём','M3 8V3H21V8M3 5H21M4 11H20V21H4ZM8 11V15M12 11V13M16 11V15',true,'',()=>showPanel('size'),undefined,orderLocked.value?'Заказ закрыт':''),
        ...(!fac?[
        side('l'),side('r'),tool('Тип открывания',box+'M7 6L17 9V18L7 20ZM13 13H15',valid,field,modal('main')),
        tool('Москитная сетка',box+'M9 3V21M15 3V21M3 9H21M3 15H21',valid&&nodes.every(isWinSash),'Выберите оконную створку',()=>changeNet(!net),net),
        tool('Импост в створке',box+'M6 6H18V18H6ZM6 12H18',has('inner'),'Выберите одну створку',modal('inner')),]:[]),
        tool('Заполнение','M3 5H17V21H3ZM7 2H21V17M7 13L12 8M10 15L13 12',pane,'Выберите поле с заполнением',()=>workFill.value?workFill.value.toggle():modal(has('inner')?'inner':'main')()),
        tool('Опции стекла','M3 3H15V21H3ZM7 10L11 6M18 9H22M20 7V11M18 16H22',pane&&has('glass'),'Выберите поле с опциями стекла',modal('glass')),
        tool('Раскладка стекла',box+'M3 3L21 21M3 21L21 3M12 3V21',pane&&catalog.value.glass_bars?.length&&!selNode.value?.inner,'Выберите поле для раскладки',()=>openBars(false)),
        fac?tool('Заполнения фасада · размеры и состав',box+'M3 12H21M12 3V21M6 8H9M15 16H18',specTabs.value.some(t=>t.k==='glass'),'Раздел недоступен',()=>{specScope.value='one';tab.value='glass'}):tool('Доборы и пилястры','M3 3H15V21H3ZM18 3H21V21H18ZM6 12H12M9 9V15',true,'',()=>{pop.value=pop.value==='addons'?'':'addons'},pop.value==='addons'),
        al?action('Глухая','Глухая часть · убрать створку или закрыть проём стеклом',box+'M8 15L15 8M12 16L16 12',valid&&!fixed&&!editing,'Выберите створку или пустой проём',()=>setSashAll('fixed'),!!fixed):tool('Настройки фурнитуры','M3 7H7M11 7H21M3 17H13M17 17H21M7 4H11V10H7ZM13 14H17V20H13Z',!aluKits.value&&hasWindowSash.value,'Для окон ПВХ',openHardware),
        ...(al?[
          action(fac?'Вставка':'Компл.',fac?'Окно или дверь в проём · отдельное изделие с фурнитурой':'Фурнитура AL · открывание и комплект для выбранной ячейки','M4 3H13V21H4ZM8 8V12H15M16 17H22M19 14V20',one&&!editing&&(!fac||cell?.void&&cell.light?.w>0&&cell.light?.h>0),fac?'Выберите один пустой проём':'Выберите одну ячейку',chooseKit),
          fac?action('Раскрой','Раскрой профилей фасада','M3 6H21V18H3ZM8 6V18M16 6V18M11 9V15',specTabs.value.some(t=>t.k==='cuts'),'Раздел раскроя недоступен',()=>{specScope.value='one';tab.value='cuts'}):action('Штапик','Выделить штапики по сторонам · условный контур, не размер реза',box+'M6 6H18V18H6ZM3 3L6 6M18 6L21 3M3 21L6 18M18 18L21 21',!fac&&!c.value?.shape&&!photo.value&&!free3d.value,fac?'В фасаде прижимные профили':'Перейдите к обычному чертежу',()=>{vis.aluBeads=!vis.aluBeads},vis.aluBeads&&!fac, ''),
          action('Стыки','Стыки, крепёж и элементы изделия','M4 3H10V14H21V20H4ZM10 14L4 20M15 4V10M12 7H18',specTabs.value.some(t=>t.k==='joints'),'Раздел стыков недоступен',()=>{specScope.value='one';tab.value='joints'})
        ]:[
        tool('Дополнения фурнитуры','M4 3H12V21H4ZM8 7V10M16 12H22M19 9V15',has('hw'),wing,modal('hw')),
        tool('Структура фурнитуры','M4 3H20V21H4ZM4 9H20M4 15H20M9 3V21M12 6H17M12 12H17M12 18H17',!dealer&&hwStructCells.value.length>0,'Нет створки с комплектом фурнитуры',openHwStruct,hwStruct.value),
        tool('Смещение ручки','M4 3H9V21H4ZM7 10H15V14H7ZM19 4V20M16 7L19 4L22 7M16 17L19 20L22 17',has('hw')&&!dealer&&paths.length===1&&cell?.hw_kit?.grip,'Нужна створка с приводом',()=>{modal('hw')();cmOpen.kit=true;nextTick(()=>cmBox.value?.querySelector('.qc-kit')?.scrollIntoView({block:'start'}))}),
        tool('Схема сборки','M4 3H20V21H4ZM8 7H16V17H8ZM4 7H8M16 17H20',specTabs.value.some(t=>t.k==='hw')&&hwList.value.rows.length,'Нет комплекта',()=>{hwView.value='asm';tab.value='hw'}),]),
      ];
      return tools.map(q=>({...q,tip:q.tip+(q.reason?'':({
          'Заполнение':' · выбранная ячейка',
          'Горизонтальный импост':' · разделить поле по высоте',
          'Вертикальный импост':' · разделить поле по ширине',
          'Добавить ригель':' · разделить поле по высоте',
          'Добавить стойку':' · разделить поле по ширине',
          'Сделать пустой проём':' · затем нажмите «Вставка»',
          'Тип открывания':' · створка, дверь или глухое поле',
          'Доборы и пилястры':' · расширить раму с выбранной стороны',
          'Структура фурнитуры':' · состав комплекта: заменить, убрать, добавить деталь'
        }[q.name]||''))}));
    });
    const drawer=ref(''), sideNote=ref('');
    function closeDrawer(){
      const id=drawer.value==='more'?'qc-additional':'qc-settings';
      drawer.value='';pop.value='';
      nextTick(()=>document.querySelector('[aria-controls="'+id+'"]')?.focus());
    }
    function foldTools(id){
      pop.value='';
      sideNote.value='';
      drawer.value=drawer.value===id?'':id;
      if(drawer.value)nextTick(()=>{
        const panel=document.getElementById(id==='more'?'qc-additional':'qc-settings');
        panel?.querySelector('button:not(:disabled),input:not(:disabled),select:not(:disabled)')?.focus();
      });
    }
    function useTool(q){
      sideNote.value=q.reason || '';
      if(!q.reason){drawer.value='';q.run();}
    }
    watch([selected,prodIdx,photo,()=>c.value?.system_id,()=>c.value?.item],()=>{
      drawer.value='';sideNote.value='';
    });
    // Подписи краткие, доступность, обработчики и пояснения остаются общими.
    const toolKey=scoped('ctor.toolPrefs');
    const toolPrefs=reactive((()=>{
      let v;
      try{v=JSON.parse(localStorage.getItem(toolKey))}catch{}
      const pins=Array.isArray(v?.pins)?v.pins.filter(k=>typeof k==='string'):[];
      return {compact:v?.compact!==false,pins:[...new Set(pins)].slice(0,3)};
    })());
    const pinMode=ref(false);
    watch(drawer,()=>{pinMode.value=false});
    watch(toolPrefs,v=>{try{localStorage.setItem(toolKey,JSON.stringify(v))}catch{}},{deep:true});
    function pinTool(k){
      const a=toolPrefs.pins,i=a.indexOf(k);
      if(i>=0)a.splice(i,1);
      else if(a.length<3)a.push(k);
    }
    const quickSet=computed(()=>{
      const labels={
        'Вертикальный импост':'Импост ↕','Горизонтальный импост':'Импост ↔',
        'Два вертикальных импоста':'Два вертик.','Два горизонтальных импоста':'Два гориз.',
        'Размеры и проём':'Размеры','Тип открывания':'Створка','Настройки фурнитуры':'Фурнитура',
        'Фурнитура AL · открывание и комплект для выбранной ячейки':'Фурнитура',
        'Импост в створке':'В створке','Москитная сетка':'Москитка','Доборы и пилястры':'Доборы',
        'Дополнения фурнитуры':'Дополнения','Структура фурнитуры':'Состав','Смещение ручки':'Ручка',
        'Раскладка стекла':'Раскладка','Добавить стойку':'Стойка','Добавить ригель':'Ригель',
        'Размеры и сетка фасада':'Сетка','Оси стоек и ригелей':'Оси','Сделать пустой проём':'Проём',
        'Узлы и примыкания · 3D':'Узлы 3D','Заполнения фасада · размеры и состав':'Заполнения'
      };
      const list=workTools.value.map(q=>({...q,label:labels[q.name]||q.short||q.name}));
      const primary=isFacadeSystem.value
        ? ['Стойка','Ригель','Сетка','Проём','Заполнение','Оси']
        : ['Импост ↕','Импост ↔','Размеры','Створка','Заполнение','Фурнитура'];
      // У двери открываем сразу её настройки, включая режимы 3D и живого вида.
      const doors=(result.value?.geometry?.cells||[]).filter(c=>c.sash && isDoor(c.type) && !c.passive);
      const active=doors.find(c=>c.path===selected.value) || (doors.length===1?doors[0]:null);
      if(!isFacadeSystem.value && doors.length && (!selCell.value || isDoor(selCell.value.type) || !hasWindowSash.value)){
        const reason=!active?'Выберите рабочую створку двери':busy.value||stale.value?'Идёт пересчёт':'';
        list.unshift({label:'Фурнитура',name:'Фурнитура двери',tip:reason||'Ручка и замок двери · петли · цилиндр · доводчик',
          d:'M5 21V3H18V21M9 10H15M9 9V11M9 14V16M3 21H21',reason,
          run:()=>{multi.value=[];openCellModal(active.path);cmTab.value='hw';}});
      }
      const main=primary.map(label=>list.find(q=>q.label===label)).filter(Boolean);
      const extra=list.filter(q=>!main.includes(q));
      const pinned=toolPrefs.pins.map(k=>extra.find(q=>q.name===k)).filter(Boolean);
      return {main,extra,pinned};
    });
    // Примерка отделки работает только с копией геометрии. До «Применить» не трогаем заказ.
    const finishSide = ref('in'), trialColor = ref(null);
    const filmRows = computed(()=>{
      if (!c.value || !catalog.value || c.value.item || isAluSystem.value || !whiteId.value) return [];
      const mass=(catalog.value.mass_colors||[]).find(m=>+m.id===+c.value.mass_color_id);
      const palette=films.value.filter(f=>!sysAccess.value?.color_off?.includes(f.id));
      if(!palette.length)return [];
      return [{id:whiteId.value,name:mass?.name||'Белый',hex:mass?.hex||'#fafaf7',texture:'plain'},...palette];
    });
    const currentFinish = computed(()=>{
      const item=c.value;
      if(!item)return null;
      const id=finishSide.value==='out'?item.color_out_id:item.color_in_id;
      if(finishSide.value==='both' && item.color_out_id!==item.color_in_id)return null;
      return filmRows.value.find(f=>+f.id===+(id||whiteId.value))||null;
    });
    const trialFilm = computed(()=>filmRows.value.find(f=>f.id===trialColor.value && f!==currentFinish.value) || null);
    const liveCaption = computed(() => {
      const order = dealOrder.value;
      if (!orderId.value) return suggestedCaption(order?.number, strip.value[prodIdx.value]?.name, prodIdx.value);
      const items = order?.items || [];
      const index = items.findIndex(it => String(it.id) === String(calcId.value));
      return suggestedCaption(order?.number, meta.name, index < 0 ? items.length : index);
    });
    const liveGeo = computed(()=>{
      const base=result.value?.geometry, f=trialFilm.value;
      if(!base || !f || !stripOn.value || !photo.value || orderLocked.value)return base;
      const copy={...base};
      for (const side of ['in','out']) if(finishSide.value==='both'||finishSide.value===side){
        copy['color_'+side]=f.hex;
        copy['texture_'+side]=f.texture||'plain';
        if(!c.value.panel_color || c.value.panel_color==='profile' || c.value.panel_color===side)copy['panel_'+side]=f.hex;
      }
      return copy;
    });
    async function loadLiveViews() {
      const order=dealOrder.value;
      const active={current:true, geometry:liveGeo.value, tree:c.value.root, result:result.value,
        caption:liveCaption.value, trial:trialFilm.value && liveGeo.value!==result.value?.geometry
          ? trialFilm.value.name + (finishSide.value==='both'?'':finishSide.value==='in'?' внутри':' снаружи') : null};
      if(multiSave.value){
        const rows=prods.value.map((p,i)=>i===prodIdx.value ? active :
          {result:p.res,tree:p.c?.root,loose:p.c?.item,name:p.name,pending:!resFresh(p)});
        return {...collectViews(rows,order?.number),scope:'Весь расчёт'};
      }
      const oid=orderId.value || (calcHome.value && String(calcHome.value)===String(order?.id) ? calcHome.value : null);
      if (!oid) return collectViews([active],order?.number);
      const id=calcId.value;
      const full=order?.items ? order : (await capi.order(oid)).data;
      const rows=(full.items || []).map((it,i) => String(it.id)===String(id)
        ? {...active,caption:suggestedCaption(full.number,meta.name,i)}
        : {name:it.name,result:it.snapshot});
      if (!rows.some(r=>r.current)) rows.push(active);
      return {...collectViews(rows,full.number),scope:'Весь заказ'};
    }
    function pickFinishSide(s){
      trialColor.value=null; finishSide.value=s;
      if(s!=='both')view.value=s;
    }
    function applyFinish(){
      const f=trialFilm.value;
      if(!f || !c.value || saving.value || busy.value || orderLocked.value || !photo.value || !stripOn.value)return;
      if(finishSide.value!=='out')c.value.color_in_id=f.id;
      if(finishSide.value!=='in')c.value.color_out_id=f.id;
      trialColor.value=null;
    }
    watch([photo,prodIdx,()=>c.value,()=>c.value?.system_id,()=>c.value?.color_in_id,()=>c.value?.color_out_id,()=>c.value?.mass_color_id,orderLocked],()=>{
      trialColor.value=null;finishSide.value=view.value==='out'?'out':'in';
    });
    watch(view,side=>{ if(finishSide.value!=='both' && !trialFilm.value) finishSide.value=side; });
    const problemFor=r=>incompleteReason(r)||kitNotice(r,hwItemsAll.value);
    const priceProblem = computed(() => problemFor(result.value));
    const mountInfo = computed(() => mountSummary(result.value));
    const problemIndex = computed(() => multiSave.value ? prods.value.findIndex((p,i) =>
      i !== prodIdx.value && problemFor(p.res)) : -1);
    return { saveOpensOrder:computed(()=>multiSave.value || (!orderId.value && !!meta.order_id)), turnWait, turnFailed, itemsOpen:ref(false), profileRows, profileKey:scoped("ctor.profiles"), closeDrawer, optionsOpen:ref(false), priceProblem, mountInfo, problemIndex, costTrials,cities,site,siteReady,useSite,smartShift, smartSets, trySets, smartIssues, smartGlass, tryGlass, techGlazing, trials, smartBusy, smartError, applyTrial, passportOrder:computed(()=>orderInfo.value?.number||calcOrder.value?.number||''),reportButtons,openReportLink,toolPrefs,pinMode,pinTool,costReview,priceFilter,priceRows,locateCost,openReview,reviewStart,showWindBar,previewPart,previewHardware,productDesk,productSets,selectProductSet,deskSystem,liveGeo,liveCaption,loadLiveViews,finishSide,trialColor,filmRows,currentFinish,trialFilm,pickFinishSide,applyFinish,chooseView,gardenLink,quickSet,drawer,sideNote,foldTools,useTool,hardwareDisabledAll,hwChoiceNote,doorPairLabel,doorPick,pullMode,setDoorPair,setDoorLength,setDoorCloser,hardwareSummary,hardwareChoices,hardwareMixed,hardwareValue,pickHardware,aluKitChoices,pickKit,doorChoices,pickDoor,slideChoices,pickSlide,handleColorChoices,pickHandleColor,optionChoices,optionValue,pickOption,paramChoices,pickParam,materialCardRow,canOpenMaterialCard,openMaterialCard,materialCardSaved,persistentPhoto,displaySku,hwStruct,hwStructBox,hwStructCells,hwStructEdited,pickHwStruct,openHwStruct,emptyOrder,startClean,creating,recentIds,drawOff,workFill,displayTotals,focusHint,toolFocus,sketchFields,areaStart,togglePaneArea,resetPaneArea,pickPane,pickMullions,nodeSku,openNode,techCards,showCorners,referenceFor,tech,trying,compareTech,proposals,useTech,techMsg,fastBox,fastOpt,fast,fastApply,pickStrip,cutting,toolBusy,toolOff,toolNote,cutBox,cutState,cutOptions,cutPlan,applyGlassTool,aimCut,scissors,pointOnFrame,axisMessage,fitCtx,ctxProfile,ctxLevels,ctxInner,ctxCross,reviewChoices,expandedChecks,reviewPick,issueCards,dialogRows,reviewAxes,reviewAxis,reviewGrid,hardwareOptions,openHardware,settingsFor, checkRows,facNum,facInfo,facScope,applyFacChoice,funke70,curSystem,barTypes,barWidths,barVariants,barCurrent,changeBar,barError, materialPhotos, newDialog,blankKind,blankW,blankH,blankSubmit,newTemplate,batch,fillTargets,selectedGlass,batchGlass,batchOpt,batchPick,allFills, showMissingPrice, productChoices, showProduct, wasteMixed, wasteOn, wasteLocked, setWaste, wasteTotals, pinLabel, hardwareBySku, issueSku, priceJump, manualRef,needsReview,padReview,padHint,reviewCountFor,bomReview,reviewRefs,markedPart,issueHelp, issueAction, fixIssue, seriesNote, editor, quickPrices, pricesOpen, pricesDirty, closePrices, hasNet, changeNet, allNets, profileAxes, profileValue, scopeSrc, shopOrder, openMaterials, compactQty, buyQty, priceSum, sketchOpen, createSketch, purchase, specScope, scopeOpts, scopeNow, scopeMiss, scopeQty, scopeCost, cutMoney, beadFor, inFit, openKp, openDrawing, kpTitle, hwView, dlgSize, dlgGrip, dlgReset, fixGroups, mountFix, setFix, mountDlg, SEAM_LAYERS, setInstall, openMount, setMount, mountWall, mountSeam, setSeamLayer, TAPE_WIDTHS, tapeFree, tapeDef, tapePick, setTapeW, svcOn, toggleSvc, setSvc, svcAutoQty, svcSum, mountRows, mountShort, ITEM_KINDS, setItem, popFlip, SPEC_ICONS, bomGroups, jointRows, cutView, showCutOrder, cutPairOwn, cutPairNow, setCutPair, cutColor, cutKerf, cutTrim, fillGroups, fillTotals, qtyN, slotIcon, kitIcon, kitSlotName, lastGood, restoreGood, SPEC_TABS, vis, pop, specTabs, photo, shtulpOf, setShtulp, setShtulpActive, applySplit, addPart, equalizeParts, splitRows, isEven, equalizeInner, setMullionLevel, levelOf, sashHwId, sashHwParams, hwParamAuto, hwParamNow, setHwParam,
      canCost: computed(() => can('cost')), canCatalog: computed(() => can('catalog')),
      orderLocked, lockOrderId, lockTitle, calcOrder, savedItem,
      // дилер: режим, клиент нового черновика, адреса его раздела, цена для клиента (за все штуки)
      dealer, dealEnd, P, dealerMk, retailAll: computed(() => (+t.value.quantity === qtyNow.value && t.value.retail_total != null ? +t.value.retail_total
        : Math.round((+t.value.retail_price || 0) * qtyNow.value * 100) / 100)),
      saveConflict, draftError, draftRestored, dropDraft, onShapeDrag, ctxProf, setProf, machRow, attachTo, attachTitle, openAttach, NG_MATS, newGood, newGoodBrands, openNewGood, saveNewGood, slideHandles, setSlideHandle, fullView, multiU, selUnits, alignUnits, alignMulti, multiM, multiInfo, setMultiLevel, shiftMulti, refreshing, refreshMsg, refreshAll,
      catalog, c, result, error, hint, loadError, busy, stale, geo, massColors, selected, tab, meta, calcId, saving, saveMsg, saveOk, t,
      canTrial, openTrial, trial, orderLabel, profileGroups, currentClient, destination, dealDialog, orderInput, orderQuery, matchingOrders, dealOrder, openDeal, showOrders, chooseContact, chooseOrder, closeDeal, clearDeal, dealVisible,
      longLabels, barTop, partAuto, nmEdit, nmVal, startNm, endNm, selPassive, priceToCatalog, CUR_SIGN, objNew, objMode, objMarkup, objHint, mkPh, activeIn, objMkSkipped, applyObjMk, orderId, orderInfo, orders, blockGroups, licensedOnly, checkProfiles, pickProfile, checkStart, doroInfo, openDoro, ctxBox, SLOT_NAMES, kitSwap, kitRemove, kitAdd, asmEdit, asmNode, asmHandleModels, hwItemsAll, kitAddGroups, kitRemovedNames, selPart, SIDE_NAMES, plainAddons, addonOpts, issueSel, problemSels, goIssue, hwList, SHAPES, setShape, films, lamMode, setLamMode, setFilm, curSys, shtulpPossible, shtulpBlocked, makeShtulp, sealPulled, setSealPulled, noHwAll, setHwAll, sealDlg, sealPick, sealGlassMm, sealsOf, sealFit, sealDefault, setSeal, sealSummary, blockAddons, addBlockAddon, removeBlockAddon, blockSill, setBlockSill, selInner, setInnerPart, centerInner, alignTargets, alignTo, priceEdit, priceTarget, openPrice, savePrice, topReady, glassRange, statuses, dealClient, dealStatus, pickClient, dealOrders, setDealClient, STATUS_TONE,
      selNode, selCell, parent, SASH_TYPES, SASH_GROUPS, isDoor, TEMPLATES, tplGroups, money, num, prodMat, pvcDlg, pvcTab, pvcGroups, pvcList, pvcSizes, applyPvc, SHAPE_TPLS, applyShapeTpl, aluDlg, aluTab, aluSet, hasAlu, aluAddons, sysTag, aluGroups, doorSheets, aluList, aluNoSys, aluSetCur, aluSetRows, applyAlu, DOOR_SETS,
      isDoorSystem, hasDoorSash, hasWindowSash, onTypeChange, addInner, innerLabel, setInner,
      flashDlg, flashShort, flashColor, applyFlashings, addonArt, steelOn, reinfOptions, doorReinf, windChange, setReinf, reinfText, reinfAutoText, reinfNowList, setMode, addAddon, ADD_SIDES, addSides, toggleAddSide, addTo, addonUnits, addSidesText, addSidesShort, setAddonUnit, onEditDim, SECTIONS, folds, glassSummary, extrasSummary,
      view, turning, showLocks, turn, lockCount, ACC_LABELS, accList, setAcc, accSummary, AUTO_ACC, resetAcc, showHandleOut,
      isAluSystem, matBadge, coatings, coatByRal, setCoat, RAL, aluKits, kitOpening, kitsFor, setAluHw, doorPartCats, setDoorPart,
      dragAllowed,lineMode,lineBars,lineNodes,lineChanges,mergeLine,resetFailedLine,axisForm,axisModel,movingLine,chooseAxis,editAxis,axisPlan,axisPath,pickAxisAt,applyAxis,spliceInfo,quickGrid,hasVoid,sizeText,commitSize,sizeNote,workstation,nodeEdit,panel,showPanel,navigateFacade,preview,solution,issueCount,fieldInfo,fieldPath,sectionBig,chosenBar,mqDesign,design,meeting,meetingOpen,axisPick,nodePick,axes,orphan,saveDesign,setDepth,saveMeeting,resetAxes,isFacadeSystem, grid, buildGrid, sectionInfo, sectionDetails, aluSections, glassDepths, sectionPart, sectionRole, inspectPart, missingSections, ay, ax, free3d, sysDepth, enter3d, exit3d, mullionLimits, onMoveMullion, selMullion, setMullionPart, pilasterOpts, pilasterFrom, setPilaster, mullionList, cellDims, sashKindTitle, colorSummary, togglePilaster, showLine, addonsSummary, addonsCount, extrasCount, holeCount, toggleHoles, DRILL_DOC, glassSet, centerMullion, removeMullion,
      OPEN_KINDS, openKinds, legacyJoint, hwFor, hwBlocked, hwFlag, glassList, sysAccess, sashBase, sashSide, sashHasSide, setSash, setAllHinges,
      SECTION_SHORT, markupMixed, markupTitle, markupDefault, qtyNow, setQty, sumAll, costAll, share: (key) => (t.value.price > 0 ? (t.value.breakdown?.[key]?.price || 0) / t.value.price * 100 : 0),
      CONN_LABELS, connectors, cgap, adapters, autoAdapter, takesAdapters, joinArt, selJointArt, joinPair, jointPair, connectorGroups, joinConn, makeUnits, selJoint, selJointKind, selJointAxial, MEASURES, setConn, unjoin,
      jointModal, openJointModal, jointDefaults, jointH, jointNums, jointSection, connElementIcon, ADDON_TAGS, addonMap, sideHover, addHover, onMapClick, ctxSteel, ctxPrev, ctxPrevArt, ctxPrevSvg, ctxCut, connMeta, pgap, addonPic, splitIcon, SPLITS, ctxParts,ctxShift,ctxMullion, turnsBlocks, hwOptIcon, glassOptIcon, SLOPE_PLAN, SLOPE_SIDES, slopeSides, toggleSlopeSide, onResize, onResizeUnit, onMoveInner, selBlock, resetBlock, blockNode, setBlockSystem,
      fillLegend, profileChange, legendFlash, m2,
      colorShort, extrasShort, reinfShort, CHIP_ICONS, shortProfiles, materials, quickIcons, switchMaterial, showTemplates, pricePanel, goPrice, pilRows, pilOpts, movePilaster, addPilaster, pilHint, blurField,
      BAR_PATTERNS, barsDlg, openBars, setBarPat, applyBars, barsSummary,
      cellModal, cmBox, openCellModal, cmTab, cmTabs, cmTabNow, cmHwOn, cmSummary, cmOpen, axisNow, axisTitle, axisBtn, toggleAxis, multi, manyMode, targets, setAll, setSashAll,
      multiSel, selNodes, setFillAll, setSideAll, sashSideShown, isSashNode, isWinSash, isTurnSash, optGroups, effOpts, toggleOpt, effGlassOpts, toggleGlassOpt, ctx, openCtx, ctxSplit, ctxRemoveMullion, removeInner, shortName: (n) => String(n).split(' (')[0],
      canUndo, canRedo, undo, redo, mirrorAll, openMode, openCells, cycleOpen, toggleOpen, myTemplates, saveOwn, applyOwn, removeOwn,
      select, applyTemplate, setSize, doSplit, doMerge, doorPair, setLeafWidth, changeCardQty, onMoveBars, onResizeSash, selShtulp, shtulpToMullion, shopBlank, shopBlankPrint, printShopBlank, blankPending,blankMissing,blankError,loadBlank,retryBlank,photoIndex,materialAliases,doorHwShown,
      mayOpenWorkOrder, workOrderReadOnly, workOrderId, openWorkOrder, save: () => save(false), saveAsNew: () => save(true),
      ITEM_NAMES, rowHold, prods, prodIdx, strip, stripOn, stripList, multiSave, multiTotal, saveStep, adding, switchProd, addProd, dupProd, removeProd,
    };
  },
};

const SECTION_SHORT = { product: 'Изделие', glass: 'Стеклопакеты', assembly: 'Сборка', install: 'Монтаж' };
const SECTIONS = { product: 'Изделие (профиль, фурнитура, комплектующие)', glass: 'Стеклопакеты и остекление', assembly: 'Сборка', install: 'Монтаж и откосы (работа, материалы, услуги)' };

function pick(obj, keys) {
  return obj ? Object.fromEntries(keys.filter((k) => k in obj).map((k) => [k, obj[k]])) : {};
}
