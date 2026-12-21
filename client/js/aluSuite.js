import {ALU_TEMPLATES,doraDoors} from './aluTemplates.js';
export const aluSuite=[];
for (const [code,kind,mm] of [["DORO-CS45","window",24],
["DORO-CS45-D","door",24],
["DORO-AWD65-54","window",32],
["DORO-AWD65-63","window",32],
["DORO-AWD65-76","window",32],
["DORO-AWD65-Z","door",32],
["DORO-AWD65-T","door",32],
["GOLD-45-W","window",24],
["GOLD-45-D","door",24],
["GF50-STD","facade",32],
["AH-ZJYF45X","window",24],
["AH-ZJYF45","window",24],
["AH-ZJYF45-D","door",24],
["AH-ASP45","window",20],
["AH-ASP45-D","door",20],
["AH-XJ65K14","window",32],
["AH-XJ65K","window",32],
["AH-XJ65K-D","door",32],
["AH-XJPQ75K","window",32],
["AH-XJPQ75K-D","door",32],
["AH-XJ75K14","window",32],
["AH-XJ75K","window",32],
["AH-XJ75K-D","door",32],
["AH-XJ85K","window",32],
["AH-XJ85K-D","door",32],
["AH-XJ95K","window",32],
["AH-XJ95K-D","door",32],
["AH-KD115X","window",32],
["AH-KDTL140","window",34],
["AH-MQMK50-80","facade",32],
["AH-MQMK50-100","facade",32],
["AH-MQMK50-120","facade",32]]){
 const ids=kind==='facade'?['af22','afTest','af33']:kind==='door'?['ad1','ad1t','ad2']:['aw1','awCross','aw3'];
 if(code==='GF50-STD')ids.push('af42','af53','af64','af32');
 for(const [i,id] of ids.entries()){
 const t={...ALU_TEMPLATES.find(x=>x.id===id),code,mm};
 if(/^DORO-AWD65-[ZT]$/.test(code)){
  Object.assign(t,doraDoors(code)[code.endsWith('Z')?1:0],{w:[900,980,1050][i],h:[2050,2100,2200][i]});
 }

 const joint=code==='GF50-STD'?['4001','5507','PP0455.50'][i%3]:undefined;
 aluSuite.push({...t,id:'alu-check-suite-'+aluSuite.length,joint,name:code+' · '+t.name,note:mm+' мм'+(joint?' · '+joint:'')});
 }
}
