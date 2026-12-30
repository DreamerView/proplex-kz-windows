import assert from 'node:assert/strict';
import { projectTotal } from '../client/js/orderTotal.js';

for (const [sum, total] of [[0,0],[49.99,49.99],[50,100],[81102,81100],[81149.99,81100],[81150,81200],[81150.01,81200],[81200,81200]]) {
  const q = projectTotal(sum);
  assert.equal(q.total, total);
  assert.equal(Math.round((sum + q.rounding) * 100), total * 100);
}
assert.deepEqual(projectTotal(81102,0,false), {discount:0, rounding:0, total:81102});
assert.deepEqual(projectTotal(243306,10), {discount:24330.6, rounding:24.6, total:219000});
assert.equal(projectTotal(40142+40142).total,80300);
assert.equal(projectTotal(100.50,1).discount,1.01);
console.log('Draft discounts, boundaries and project totals OK');
