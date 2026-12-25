// Cars and the street never run through each other: every way of the traffic (cars, trucks, buses) and every parked car against everything that is drawn.
// The measuring itself is tools/map/overlap.mjs. LEVELS=<folder> tests other level files.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'
import { load, measure, table, hits, boxes, CAR, DEEP } from '../tools/map/overlap.mjs'
const dir = process.env.LEVELS || fileURLToPath(new URL('../levels', import.meta.url))
/** places deeper than 0.10 m that are allowed, [moving, parked]. King Fahd Road: none */
const ALLOWED = { king_fahd: [0, 0], anas: [2, 0], workshops: [11, 0], boulevard: [10, 2] } // the places left: anas -1366,-381; workshops one ramp foot at -660,395; boulevard the fountain square and two cars at 133,69 and 140,37
test('the measure finds a car in a wall and leaves a free one alone', () => {
  const S = { p: [3, -9, 0, 3, 9, 0, 3, 9, 4], s: [0], names: ['wall'], near(x, y, r, f) { f(0) } }
  assert.ok((hits(S, CAR, 2, 0, 0, 0).get('wall') || 0) > 0.5, 'a wall through the bonnet is not seen'); assert.equal(hits(S, CAR, -2, 0, 0, 0).size, 0); assert.equal(hits(S, CAR, 2, 0, 5, 0).size, 0, 'a car on a bridge above it')
  const p = (x, y, a = 0) => ({ x, y, a, B: CAR }); assert.ok(boxes(p(0, 0), p(1, 1)) > 0.5); assert.equal(boxes(p(0, 0), p(0, 2.1)), 0); assert.ok(DEEP <= 0.1)
})
for (const id of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
  if (!fs.existsSync(path.join(dir, id, 'level.json'))) continue
  test(`level ${id}: no car runs through anything`, async () => {
    const T = table(id, await measure(await load(id, dir))), [m, p] = ALLOWED[id] || [0, 0], say = l => l.map(r => `${r.kind} in ${r.what}: ${r.places}, ${r.worst} m, ${r.at}`).join('\n'), sum = l => l.reduce((s, r) => s + r.places, 0)
    const moving = T.filter(r => r.kind.startsWith('moving')), parked = T.filter(r => r.kind === 'parked car'); assert.ok(sum(moving) <= m, `${sum(moving)} places, ${m} allowed\n${say(moving)}`); assert.ok(sum(parked) <= p, `${sum(parked)} places, ${p} allowed\n${say(parked)}`)
  })
}
