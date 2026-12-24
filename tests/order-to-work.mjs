// Перевод черновика в рабочие (версия 264): папки списка заказов, пункт меню правой кнопки, кнопка в заказе.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const list = read('client/js/views/OrdersView.js'), card = read('client/js/views/OrderView.js');
const crm = read('server/Controllers/CrmController.php'), ord = read('server/Orders.php');
const part = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + 1); assert(i >= 0 && j > i, a); return s.slice(i, j); };

// Папка: «Рабочие» — с производства или переведённые вручную
const {working, workingSt} = new Function(part(list, 'const workingSt', 'const drafts = ref(') + '; return {working, workingSt};')();
assert.equal(working({status: 'draft'}), false);
assert.equal(working({status: 'new'}), false);
assert.equal(working({status: 'new', accepted_at: '2026-12-24 10:00:00'}), true);
assert.equal(working({status: 'production'}), true);
assert.equal(workingSt('prepaid'), false);

// Меню правой кнопки: у черновика — «Перевести в рабочие», у переведённого — «Вернуть в черновики»
const computed = f => ({get value() { return f(); }});
const menuFor = (o, orders = true) => {
  const menu = {value: {o}};
  const f = new Function('computed', 'menu', 'can', 'working', 'workingSt', 'lockTitle', 'invoiceHint',
    part(list, 'const menuItems = computed', 'function onPick') + '; return menuItems;');
  return f(computed, menu, k => (k === 'orders' ? orders : true), working, workingSt, () => '', () => '').value.map(x => x.key).filter(Boolean);
};
assert(menuFor({status: 'draft', items_qty: 1}).includes('work'));
assert(menuFor({status: 'new', items_qty: 1}).includes('work'));
assert(!menuFor({status: 'lost'}).includes('work'), 'отказ в рабочие не переводится');
assert(!menuFor({status: 'draft'}, false).includes('work'), 'без права «заказы» пункта нет');
const moved = menuFor({status: 'new', accepted_at: '2026-12-24 10:00:00'});
assert(moved.includes('unwork') && !moved.includes('work'));
const made = menuFor({status: 'production', accepted_at: '2026-12-24 10:00:00'});
assert(!made.includes('unwork') && !made.includes('work'), 'из производства в черновики не возвращают');
assert(list.includes("api.updateOrder(o.id, { to_work: on })"));

// Карточка заказа: кнопка и возврат к нужной папке
assert(card.includes("patch({ to_work: true })") && card.includes("isWork ? '/orders' : '/orders?tab=drafts'"));

// Сервер: кнопка и смена этапа с «Черновика» дают номер; прежние заказы (accepted_at пуст) остаются на месте
assert(crm.includes("array_key_exists('to_work', $in)"));
assert(crm.includes("$before['status'] === 'draft' && !in_array($d['status'], ['draft', 'lost'], true)"));
assert(crm.includes('\\App\\Orders::writeFields($id, $d, $toWork)'));
assert(ord.includes("if ($number || self::numbered($fields['status'] ?? '')) self::withNumber($write);"));
const sql = read('database/migrations/207_order_accepted.sql');
assert(/ADD COLUMN `accepted_at` DATETIME NULL DEFAULT NULL/.test(sql) && !/\b(UPDATE|DELETE|DROP)\b/i.test(sql.replace(/^--.*$/gm, '')));
console.log('Order to work OK: folders, context menu, card button, server rules, migration 207');
