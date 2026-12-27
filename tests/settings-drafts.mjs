// node tests/settings-drafts.mjs — isolated view logic, no API or DOM.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const view = n => readFileSync('client/js/views/'+n+'View.js','utf8').replaceAll('\r','');
const between=(s,a,b)=>{
  const i=s.indexOf(a), j=s.indexOf(b,i+1);
  assert.ok(i>=0&&j>i,a);
  return s.slice(i,j);
};
const source=view('Bases');
const wait=()=>new Promise(resolve=>setImmediate(resolve));
const api={};
const setup=new Function('api',`
  const onMounted=()=>{}, onUnmounted=()=>{}, onBeforeRouteLeave=()=>{}, confirm=()=>false;
  const router={replace(){}},tree={value:{profile:[]}},open={},tab={value:'glass'},sel={};
  const base={value:null},dirty={},error={},live={},NULLABLE=new Set(['step']);
  const flash=()=>{},fail=e=>error.value=e.message,loadTree=()=>{};
  let paramTimer; const requestedSys=0, requestedField='';
  ${between(source,'    let generation','    async function pickHw')}
  ${between(source,'    function saveSys','    function setDefaultHw')}
  ${between(source,'    let pending = null','    // Шаг саморезов армирования')}
  return {base,sel,dirty,live,pickSys,saveAccess,flushParams,mayLeave,error};
`)(api);
const {base,sel,dirty,live,pickSys,saveAccess,flushParams,mayLeave,error}=setup;
const card=id=>({data:{system:{id,width:58},glass:[{on:true}],colors:[{on:true}]}});
let release;
api.systemBase=id=>id===1?new Promise(resolve=>release=resolve):card(id);
await pickSys(1);
await pickSys(2);
release(card(1));
await wait();
assert.equal(base.value.system.id,2);
dirty.glass=dirty.colors=true;
base.value.glass[0].on=false;
api.systemAccess=async()=>card(2);
await saveAccess({color_off:[]});
assert.equal(dirty.colors,undefined);
assert.equal(dirty.glass,true);
assert.equal(base.value.glass[0].on,false);
await pickSys(1);
assert.equal(sel.sys,2);
api.systemAccess=()=>new Promise(resolve=>release=resolve);
const save=saveAccess({glass_off:[1]});
await wait();
base.value.glass[0].on=true;
release(card(2));
await save;
assert.equal(dirty.glass,true);
delete dirty.glass;
live.width=65;
const calls=[];
api.adminUpdate=async(t,id,data)=>{
  calls.push([id,data.width]);
  if(calls.length===1)await new Promise(resolve=>release=resolve);
};
const first=flushParams();
live.width=70;
assert.equal(first,flushParams());
release();
assert.equal(await first,true);
assert.deepEqual(calls,[[2,65],[2,70]]);
assert.equal(base.value.system.width,70);
live.width=75;
api.adminUpdate=async()=>{throw Error('offline')};
assert.equal(await mayLeave(),false);
assert.equal(live.width,75);
assert.equal(error.value,'offline');
live.width='';
assert.equal(await mayLeave(),false);
const ctor=view('Constructor');
new Function('assert',`
  const ref=value=>({value}),onMounted=()=>{},onBeforeUnmount=()=>{};
  const c={value:{width:1000}},meta={name:'Новое'},orderLocked=ref(false),multiSave=ref(false),emptyOrder=ref(false);
  const draftKey=()=>'a',draftRestored=ref(false),localStorage=new Map();
  localStorage.setItem=localStorage.set;
  localStorage.removeItem=localStorage.delete;
  ${between(ctor,'    let draftBase =','    watch([c, () => meta.name]')}
  savedJson=JSON.stringify(c.value);
  savedName='Старое';
  draftTimer=setTimeout(()=>{},500);
  flushDraft();
  assert.equal(JSON.parse(localStorage.get('a')).name,'Новое');
  localStorage.setItem=()=>{throw Error('Quota')};
  writeDraft();
  assert.ok(draftError.value);
  orderLocked.value=true;
  meta.name='Замок';
  localStorage.setItem=localStorage.set;
  writeDraft();
  assert.equal(JSON.parse(localStorage.get('a')).name,'Новое');
`)(assert);
console.log('System switching, partial saves, pending edits, errors, locked and renamed drafts OK');
