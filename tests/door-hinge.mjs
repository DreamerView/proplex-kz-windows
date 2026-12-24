// Накладная дверная петля ПВХ: у кого рисуется, с какой стороны планка и флажок, цвет на чертеже.
import assert from 'node:assert/strict';
import { DOOR_HINGE, isDoorHinge, doorHingeShape, doorHingeSvg } from '../client/js/doorHinge.js';

const pvc = {}, alu = { material: 'alu' };
const door = { type: 'door_out_l' }, win = { type: 'tilt_turn_l' };
assert.equal(isDoorHinge(pvc, door, { x: 77, y: 227, o: 'v' }), true, 'дверь ПВХ — накладная петля');
assert.equal(isDoorHinge(pvc, { type: 'door_in_r' }, { x: 77, y: 227 }), true, 'дверь внутрь — тоже');
assert.equal(isDoorHinge(pvc, win, { x: 77, y: 227, o: 'v' }), false, 'окно — оконная петля');
assert.equal(isDoorHinge(alu, door, { x: 77, y: 227, o: 'v' }), false, 'алюминий — свои петли');
assert.equal(isDoorHinge(pvc, door, { x: 77, y: 227, o: 'v', k: 3 }), false, 'петля со своим видом по позициям');
assert.equal(isDoorHinge(pvc, door, { x: 77, y: 227, o: 'h' }), false, 'нижняя (горизонтальная) петля');

// Контрольная дверь 880×1960: створка 794×1874 от 43, петли слева (вид изнутри)
const sash = { x: 43, y: 43, w: 794, h: 1874 };
const L = doorHingeShape(sash, { x: 77, y: 980 });
assert.equal(L.ax, 43); assert.equal(L.dir, 1);
assert.ok(L.plate.x + L.plate.w <= L.ax, 'планка — на раме, левее оси');
assert.ok(L.flag.x >= L.ax && L.flag.x + L.flag.w === L.ax + DOOR_HINGE.flagW, 'флажок — на створке, правее оси');
assert.equal(L.upper.y, 980 - DOOR_HINGE.H / 2); assert.equal(L.lower.y, 980);
assert.equal(L.upper.h + L.lower.h, DOOR_HINGE.H);
assert.ok(L.flag.y >= L.upper.y && L.flag.y + L.flag.h <= L.upper.y + L.upper.h, 'флажок — на верхнем стакане');

const R = doorHingeShape(sash, { x: 803, y: 980 });
assert.equal(R.ax, 837); assert.equal(R.dir, -1);
assert.ok(R.plate.x >= R.ax, 'петли справа: планка правее оси');
assert.ok(R.flag.x + R.flag.w <= R.ax && R.flag.w === DOOR_HINGE.flagW, 'петли справа: флажок левее оси');

const svg = doorHingeSvg(L, '#5b3a26', 'gr1');
assert.equal((svg.match(/fill="#5b3a26"/g) || []).length, 3, 'планка, флажок и стакан — в цвет накладок');
assert.ok(svg.includes('url(#gr1)') && svg.includes('class="hinge-split"'));
assert.ok(!svg.includes('NaN'));
assert.ok(doorHingeSvg(L, 'red"/><script>', '').includes('fill="#f4f5f7"'), 'цвет не #RRGGBB — базовый белый');
assert.ok(!doorHingeSvg(L, '#5b3a26').includes('url(#'), 'без градиента — без блика');

console.log('Door hinge OK: PVC doors only, plate on frame, flag on sash, cover colour');
