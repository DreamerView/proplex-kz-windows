export function website(value){
  const raw=String(value||'').trim();
  if(!raw||/\s|[\\@]/.test(raw)||/^(?!https?:)[a-z]+:/i.test(raw))return '';
  try{
    const u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);
    return u.hostname.includes('.')&&!u.username&&!u.password?u.href:'';
  }catch{return ''}
}
export function offerCompany(raw={}){
 const c={...raw};
 if(/ваша компания/i.test(c.company_name||'')){
   c.company_name='';
   if(c.company_address==='г. Алматы')c.company_address='';
 }
 if(String(c.company_phone||'').replace(/\D/g,'')==='77000000000')c.company_phone='';
 if(/^Спасибо за обращение!\s*Бесплатный замер и консультация — по телефону компании\.?$/i.test(c.kp_footer?.trim()||''))c.kp_footer='';
 c.kp_footer=stripThanks(c.kp_footer);
 return c;
}
export const stripThanks=t=>String(t||'').replace(/^\s*(?:спасибо|благодарим(?: вас)?) за обращение[!.,\s]*/i,'').trim();
export function leadLine(t,paid){
 return paid?t:String(t||'').replace(/\s+с момента (?:внесения )?предоплаты[.]?$/i,'');
}
export function terms(pref,code,shared){
 const defaults=[true,false,false];
 return shared?(/^[01]{3}$/.test(code)?Array.from(code,x=>x==='1'):defaults):
 defaults.map((d,i)=>typeof pref.terms?.[i]==='boolean'?pref.terms[i]:d);
}

export function panesOf(it){
 const panes=new Map();
 for(const cell of it.snapshot?.geometry?.cells||[])for(const part of cell.parts||[]){
   const g=part.glass;
   if(!(g?.w>0&&g.h>0))continue;
   const key=(g.formula||g.name||'Заполнение')+' · '+g.w+'×'+g.h;
   panes.set(key,(panes.get(key)||0)+1);
 }
 return [...panes].map(([title,n])=>title+(n>1?' × '+n+' шт.':'')).join(' / ');
}
