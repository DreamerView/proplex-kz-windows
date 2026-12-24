// Колонки списков (версия 265): порядок и ширина у пользователя — заказы, черновики, снабжение, задания в цех.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const src = read('client/js/tableCols.js');
const part = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + 1); assert(i >= 0 && j > i, a); return s.slice(i, j); };
const {orderCols, cleanWidths} = new Function(part(src, 'export function orderCols', 'export function useCols').replace(/export function/g, 'function') + '; return {orderCols, cleanWidths};')();

const defs = [{k: 'no', fixed: 'start'}, {k: 'date'}, {k: 'cl', min: 90}, {k: 'st'}, {k: 'sum'}, {k: 'act', fixed: 'end'}];
const keys = l => l.map(c => c.k).join(' ');
// ничего не сохранено — как в программе
assert.equal(keys(orderCols(defs, null)), 'no date cl st sum act');
// свой порядок; закреплённые колонки остаются по краям, даже если попали в сохранённое
assert.equal(keys(orderCols(defs, ['sum', 'cl', 'date', 'st'])), 'no sum cl date st act');
assert.equal(keys(orderCols(defs, ['act', 'st', 'no', 'date', 'cl', 'sum'])), 'no st date cl sum act');
// в программе появилась новая колонка (st) — встаёт после своей обычной соседки слева; убранная (old) и повтор пропадают
assert.equal(keys(orderCols(defs, ['sum', 'cl', 'old', 'cl', 'date'])), 'no sum cl st date act');
assert.equal(keys(orderCols(defs, ['sum'])), 'no date cl st sum act');
// ширины: только известные колонки, не уже минимума, не шире 900, без закреплённой справа
assert.deepEqual(cleanWidths(defs, {cl: 300.4, date: 10, st: '120', sum: 5000, act: 80, old: 100, no: 70}), {no: 70, cl: 300, st: 120});
assert.deepEqual(cleanWidths(defs, {cl: 60}), {});
assert.deepEqual(cleanWidths(defs, null), {});

// три списка подключены, настройка у каждого своя; «Рабочие» и «Черновики» — раздельно
const orders = read('client/js/views/OrdersView.js'), jobs = read('client/js/views/JobsView.js'), buy = read('client/js/components/PurchasePicker.js');
assert(orders.includes("useCols('orders', COLS)") && orders.includes("useCols('drafts', COLS)"));
assert(jobs.includes("useCols('jobs'") && buy.includes("useCols('purchase'"));
for (const s of [orders, jobs, buy]) assert(s.includes('<cols-tool :cols="cols"') && s.includes('<col-grip'));
// у таблицы заказов столько же ячеек, сколько колонок: каждая колонка COLS выведена в строке
const cols = [...part(orders, 'const COLS = [', '];').matchAll(/k: '(\w+)'/g)].map(m => m[1]);
assert.equal(cols.length, 12);
for (const k of cols.slice(0, -1)) assert(orders.includes(`c.k === '${k}'`), 'нет ячейки ' + k);
// сервер: настройки хранятся у пользователя; адрес под /me — справочник конструктора из-за них не сбрасывается
const api = read('api/index.php'), sys = read('server/Controllers/SystemController.php'), sql = read('database/migrations/208_user_prefs.sql');
assert(api.includes("'/me/prefs/{key}'") && api.includes("'/me/prefs'"));
assert(sys.includes("WHERE user_id = ?") && sys.includes("strlen($json) > 4000"));
assert(/CREATE TABLE IF NOT EXISTS `pw_user_prefs`/.test(sql) && /PRIMARY KEY \(`user_id`, `pkey`\)/.test(sql) && !/\b(UPDATE|DELETE|DROP|ALTER)\b/i.test(sql.replace(/^--.*$/gm, '')));
console.log('Table columns OK: order, widths, three lists, per-user storage, migration 208');
