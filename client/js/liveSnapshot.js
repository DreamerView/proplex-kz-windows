import { glassLook, glassColor, swatch } from './glassKind.js';
import { coverHex } from './hwkit/colors.js';
import { keeperLook } from './hwkit/parts.js';
import { hasBalcony } from './roomOpening.js';

// Белый список полей рендера. Не копировать исходную конструкцию, справочники или весь geometry:
// среди них могут быть имена, коммерческие параметры и внутренние номера.
const pick = (source, keys) => Object.fromEntries(keys.split(' ')
  .filter(key => source?.[key] != null && ['number','boolean','string'].includes(typeof source[key]))
  .map(key => [key,source[key]]));
const rect = 'x y w h';
const bar = 'x1 x2 y1 y2 dir t';
const rows = (a,keys) => (a || []).map(v=>pick(v,keys));
const numbers = a => Array.isArray(a) ? a.map(Number) : undefined;
const glass = g => g && ({
  ...pick(g,'kind thickness'), tint:glassColor(g), shade:swatch(g), look:glassLook(g),
  formula:g.formula === 'LB24-L' ? 'LB24-L' : undefined,
  slats:g.slats ? pick(g.slats,'count h offset') : undefined,
  bars:g.bars ? pick(g.bars,'sides') : undefined
});
function part(p) {
  const b=p.bars;
  return {rect:pick(p.rect,rect),glass:glass(p.glass),
    bars:b ? {...pick(b,'w hex glued'),v:numbers(b.v),h:numbers(b.h),
      vs:b.vs?.map(numbers),hs:b.hs?.map(numbers)} : undefined};
}
function sash(s) {
  if(!s) return null;
  return {...pick(s,rect+' fz'),closer:!!s.closer,
    doorFit:s.doorFit ? pick(s.doorFit,'grip lockKind strike cylinder pz deadbolt bolts finish') : undefined,
    hinges:rows(s.hinges,'x y o k'),handle:s.handle ? pick(s.handle,'x y o pull arc passive') : undefined,
    parts:(s.parts||[]).map(p=>numbers(p.slice(0,4))),
    locks:(s.locks||[]).map(([x,y,info])=>[x,y,{
      k:keeperLook(info?.k)==='agb' ? 'A52300' : '',
      kn:/зацеп\s+откидн|шпингалет/i.test(info?.kn||'') ? 'шпингалет' : ''
    }])};
}
export function snapshot(g,tree,open,view){
  const geometry = {
    ...pick(g,'width height material kind depth color_in color_out texture_in texture_out core_hex frame_h mullion_h sash_h panel_in panel_out facade_cover_mm sill_depth drip_depth'),
    sill:!!g.sill,drip:!!g.drip,outer:pick(g.outer,'w h'),
    acc:pick(g.acc,'handle handle_out hinge_cover drip seal sill'),
    film:g.film ? {in:!!g.film.in,out:!!g.film.out} : undefined,
    threshold:g.threshold ? pick(g.threshold,rect+' kind') : undefined,
    thresholds:rows(g.thresholds,rect+' kind'), frame_bottoms:rows(g.frame_bottoms,rect),
    frames:(g.frames||[]).map(f=>({...pick(f,rect+' frame_h'),threshold:!!f.threshold})),
    facade_bars:rows(g.facade_bars,rect+' dims dir'),mullions:rows(g.mullions,bar),
    connectors:(g.connectors||[]).map(j=>({...pick(j,rect+' width size sku dir kind angle flip adapter_sku lam'),
      adapter:!!j.adapter,axis:numbers(j.axis)})),
    addons:(g.addons||[]).map(a=>({...pick(a,rect+' side sku lam'),brandMatch:/про(плекс|plex)|proplex/i.test(a.name||'')})),
    holes:rows(g.holes,rect+' face on kind'),
    cells:g.cells.map((c,i)=>({
      ...pick(c,rect+' type no_hw passive awning bead_out sash_h handle_hex'),
      path:String(i),mode:open[c.path]||null,cover:coverHex(c,g.acc),
      hw_codes:(c.hw_codes||[]).filter(code=>['hidden_hinge','closer'].includes(code)),
      ...(c.mosquito?{mosquito:true,mesh_geo:pick(c.mesh_geo,'place add frame_w mounts handles w h hex cross')}:{}),
      sash:sash(c.sash),light:pick(c.light,rect),shtulp:c.shtulp ? pick(c.shtulp,rect+' side face') : undefined,
      inner_mullions:rows(c.inner_mullions,bar),glass:glass(c.glass),parts:(c.parts||[]).map(part)
    }))
  };
  return {format:1,geometry,balcony:hasBalcony(tree),view};
}
