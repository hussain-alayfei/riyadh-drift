import test from 'node:test'; import assert from 'node:assert/strict'; import { marksOf } from '../js/marks.js'
test('people and palms of a turned landmark land in the right cell, at their own height', () => {
  const M = marksOf([{ x: 390, y: 10, rot: Math.PI / 2, mod: { palms: [[0, -20, 5, 0.9]], people: [{ type: 'thobe', x: 0, y: 5, h: 5, a: 0, act: 'walk' }] } }], 400), a = M.get('1_0'), b = M.get('0_0')
  assert.equal(a.palms.length, 1); assert.ok(Math.abs(a.palms[0].x - 410) < 1e-6 && Math.abs(a.palms[0].z + 10) < 1e-6 && a.palms[0].y === 5)
  const p = b.people[0]; assert.ok(Math.abs(p.x - 385) < 1e-6 && Math.abs(p.z + 10) < 1e-6); assert.equal(p.y, 5); assert.ok(Math.abs(p.path[3] + 17) < 1e-6, 'walks along its own direction'); assert.ok(p.level)
})
test('a landmark without people brings nothing', () => assert.equal(marksOf([{ x: 0, y: 0, mod: {} }], 400).size, 0))
