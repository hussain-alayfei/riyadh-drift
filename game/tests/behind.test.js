import test from 'node:test'; import assert from 'node:assert/strict'; import { behind } from '../js/behind.js'
const car = { x: 0, z: 0, yaw: 0 }
test('finds the car right behind, in metres between the bumpers', () => { const b = behind([{ x: -10, z: 0, l: 4.8 }, { x: -20, z: 0.5, l: 4.8 }], car, 4.8); assert.ok(Math.abs(b.gap - 5.2) < 1e-9) })
test('not the one ahead, beside, far away or on the bridge', () => { assert.equal(behind([{ x: 10, z: 0 }, { x: -10, z: 4 }, { x: -80, z: 0 }, { x: -10, z: 0, layer: 1 }], car, 4.8), null) })
test('turns with the car: yaw 90 degrees looks to north, that is z negative', () => { const b = behind([{ x: 0, z: 12, l: 5 }], { x: 0, z: 0, yaw: Math.PI / 2 }, 5); assert.ok(Math.abs(b.gap - 7) < 1e-9) })
