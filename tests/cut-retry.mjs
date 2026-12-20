import assert from 'node:assert/strict';
globalThis.window = new EventTarget();
const {api}=await import('../client/js/api.js');
let calls=0;
globalThis.fetch=async () => ++calls===1
  ? Response.json({errors:{cut_busy:true}},{status:429})
  : Response.json({ok:true});
assert.equal((await api.cutting({orders:'1'})).ok,true);
assert.equal(calls,2);
globalThis.fetch=async () => {calls++;return Response.json({error:'limit'},{status:429});};
await assert.rejects(api.glassCutting({orders:'1'}),e=>e.status===429);
assert.equal(calls,3);
console.log('Cut retry OK');
