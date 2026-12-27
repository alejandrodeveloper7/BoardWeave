import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange, fitView, settle, zoomView } from '../src/layout.js';

const box = (id, x, y, w = 400, h = 200) => ({ id, x, y, w, h });
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const anyOverlap = (l) => l.some((a, i) => l.slice(i + 1).some((b) => overlap(a, b)));

test('settle leaves separate boards alone and pushes by the shortest way', () => {
  const apart = [box('a', 0, 0), box('b', 500, 0)];
  assert.deepEqual(settle(structuredClone(apart)), apart);
  const [, right] = settle([box('a', 0, 0), box('b', 380, 0)]);
  assert.deepEqual([right.x, right.y], [430, 0]);
  const [, below] = settle([box('a', 0, 0), box('b', 0, 190)]);
  assert.deepEqual([below.x, below.y], [0, 220]);
});

test('settle ends without overlaps in a crowd, and with boards in the same place', () => {
  const crowd = Array.from({ length: 25 }, (_, i) => box('b' + i, (i * 137) % 700, (i * 89) % 500));
  assert.ok(!anyOverlap(settle(crowd)));
  assert.ok(!anyOverlap(settle([box('a', 0, 0), box('b', 0, 0), box('c', 0, 0)])));
});

test('arrange puts each board after the ones it waits for', () => {
  const boxes = [box('c', 0, 0), box('b', 0, 300), box('a', 0, 600), box('b2', 0, 900)];
  const at = arrange(boxes, [['a', 'b'], ['a', 'b2'], ['b', 'c'], ['b2', 'c'], ['c', 'c']]);
  assert.ok(at.get('a').x < at.get('b').x && at.get('b').x === at.get('b2').x && at.get('b').x < at.get('c').x);
  assert.ok(!anyOverlap(boxes.map((b) => ({ ...b, ...at.get(b.id) }))));
});

test('arrange survives boards that wait for each other, and none', () => {
  const at = arrange([box('a', 0, 0), box('b', 0, 0)], [['a', 'b'], ['b', 'a']]);
  assert.ok([...at.values()].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)) && at.size === 2);
  assert.equal(arrange([], []).size, 0);
});

test('fitView shows everything and zoomView keeps the point still', () => {
  const v = fitView([box('a', -100, -50), box('b', 900, 700)], 1400, 800);
  assert.ok((-100) * v.z + v.x >= 0 && 1300 * v.z + v.x <= 1400 && 900 * v.z + v.y <= 800);
  assert.deepEqual(fitView([], 100, 100), { x: 40, y: 40, z: 1 });
  const z = zoomView({ x: 10, y: 20, z: 1 }, 1.2, 300, 200);
  assert.ok(Math.abs((300 - 10) - (300 - z.x) / z.z) < 1e-9);
  assert.equal(zoomView({ x: 0, y: 0, z: 1 }, 100, 0, 0).z, 1.6);
});
