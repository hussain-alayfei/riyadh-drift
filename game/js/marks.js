// What the landmarks bring to the street besides their own shape: palms, trees and people, sorted into the cells, so they come and go with them.
// A landmark gives, in its own frame: palms and trees as [x, y, ground, size], people as { type, x, y, h, a, act }.
export function marksOf(landmarks, cell) {
  const out = new Map(), at = (x, y) => { const k = `${Math.floor(x / cell)}_${Math.floor(y / cell)}`; if (!out.has(k)) out.set(k, { palms: [], trees: [], people: [] }); return out.get(k) }
  for (const [n, l] of landmarks.entries()) {
    const m = l.mod || {}, r = l.rot || 0, c = Math.cos(r), s = Math.sin(r), w = (x, y) => [l.x + x * c - y * s, l.y + x * s + y * c]
    for (const k of ['palms', 'trees']) for (const [i, [x, y, h = 0, z = 1]] of (m[k] || []).entries()) { const [X, Y] = w(x, y); at(X, Y)[k].push({ x: X, z: -Y, y: h, a: (i * 2.399) % 6.283, s: z }) }
    for (const [i, p] of (m.people || []).entries()) {
      const [X, Y] = w(p.x, p.y), a = (p.a || 0) + r, q = { type: p.type, x: X, z: -Y, y: p.h || 0, a, act: p.act || 'stand', seed: n * 1000 + i, level: true } // level: stays at its own height
      if (p.act === 'walk') { const d = 7; q.path = [X, -Y, X + Math.cos(a) * d, -(Y + Math.sin(a) * d)]; q.speed = 0.95 + (i % 5) * 0.07 }
      at(X, Y).people.push(q)
    }
  }
  return out
}
