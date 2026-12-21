import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {aluCases,prepareCase,reviewCase} from '../client/js/aluCases.js';
import {ALU_TEMPLATES} from '../client/js/aluTemplates.js';

function walk(n,w,h){
  assert(w>0&&h>0);
  if(!n.split)return;
  const span=n.split==='v'?w:h;
  const widths=n.sizes?.length?n.sizes:n.children.map(()=>span/n.children.length);
  assert.equal(widths.length,n.children.length);
  assert(Math.abs(widths.reduce((a,b)=>a+b,0)-span)<.001);
  n.children.forEach((c,i)=>walk(c,n.split==='v'?widths[i]:w,n.split==='h'?widths[i]:h));
}
for(const t of [...ALU_TEMPLATES,...aluCases])walk(t.root(),t.w,t.h);
assert.equal(aluCases.length,20);
const data=aluCases.map((t,i)=>[t.code,t.mm,prepareCase({settings:{},systems:[{code:t.code,material:'alu',id:i+1,kind:t.kind||'window'}],glass:[{id:1,thickness:t.mm}],colors:[{id:1}],hardware:[{id:1},{id:2,kind:'door'}]},t)]);
assert.equal(new Set(data.map(v=>JSON.stringify([v[0],v[1],v[2].root,v[2].extras]))).size,20);
const p=spawnSync(process.env.PHP_BINARY||'php',['-n',fileURLToPath(new URL('alu-cases.php',import.meta.url))],{input:JSON.stringify(data),encoding:'utf8',maxBuffer:16777216});
assert.equal(p.status,0,String(p.error||p.stderr||p.stdout));
const results=JSON.parse(p.stdout);
assert.equal(results.length,20);
for(const [i,r] of results.entries()){
  const [code,,config]=data[i];
  const counts=expected=>{
    for(const [sku,n] of Object.entries(expected)){
      const sum=r.bom.filter(b=>b.sku===sku).reduce((s,b)=>s+Number(b.net),0);
      assert.equal(sum,n,code+' '+sku);
    }
  };
  if(code==='DORO-CS45-D' && config.root.sash==='door_out_r')
    counts({'08.02-39.9':6,'CLS.00.W0160':10,'PVC.CS.01':10,'PVCP.WD75.004':1,'PVCP.WD75.003':1});
  if(code==='DORO-CS45-D' && config.root.children?.[1]?.shtulp)
    counts({'08.02-39.9':8,'08.02-26.9':2,'CLS.00.W0160':16,'PVC.CS.01':14,'PVCP.CS.4501':1,'PVCP.CS.4503':1,'CS45.14':2});
  if(code==='DORO-AWD65-54' && config.root.split)counts({'AWD75.043-L18':6,'AWD75.044-L18':6});
  if(code==='DORO-AWD65-63' && config.root.split)counts({'AWD75.043-L26.9':10,'AWD75.044-L26.9':10});
  const report=reviewCase(aluCases[i],r);
  assert(!r.bom.some(b=>b.no_price&&b.src.type!=='labor'),aluCases[i].name);
  assert(r.bom.length&&r.cuts.length&&r.totals.cost_total>0);
  assert(!r.warnings.some(w=>/GF50-.*не найден/.test(w)));
  assert.deepEqual(report.notes.filter(x=>!r.warnings.includes(x)),[]);
  assert(!r.cuts.some(c=>c.list.some(piece=>!(piece.len>0))));
}
console.log(ALU_TEMPLATES.length,'templates, 20 calculations OK. Supplier approvals and static loads are separate.');
