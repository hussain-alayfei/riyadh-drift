// The opening screen: choose the street, the car, day or night, the sound.
const $ = id => document.getElementById(id), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e }
export function createMenu({ levels, cars, store, app }) {
  let H = {}, busy = true, car = Math.max(0, cars.findIndex(c => c.id === store.get('car', cars[0].id))), level = store.get('level', levels[0]?.id)
  const label = $('go').firstElementChild, setGo = (t, dis) => { label.textContent = t; $('go').disabled = dis }
  const api = {
    on(h) { H = h }, progress(f, t) { $('bar').style.transform = `scaleX(${f})`; if (t) setGo(t, true) }, busy(b) { busy = b; if (b) setGo('جاري تجهيز الشارع', true); document.body.classList.toggle('busy', b) },
    ready(L) { level = L.id; $('lvAr').textContent = L.name_ar; $('lvEn').textContent = L.name_en; draw(); $('bar').style.transform = 'scaleX(1)'; setGo('ابدأ السواقة', false); if (!/nofocus/.test(location.search)) $('go').focus() },
    paused(s) { setGo(s ? 'كمّل السواقة' : 'ابدأ السواقة', false); $('go').focus() }, time(v) { const r = document.querySelector(`#time input[value="${v ? 1 : 0}"]`); if (r) r.checked = true },
  }
  const streets = $('streets'); for (const l of levels) { const r = el('input', { type: 'radio', name: 'street', value: l.id }); r.onchange = () => { if (busy) return; level = l.id; draw(); H.level?.(l.id) }; streets.append(el('label', {}, r, el('span', { textContent: l.short }))) }
  const paints = () => { const c = cars[car], f = $('paint'); f.replaceChildren(el('legend', { textContent: 'اللون' })); const at = +store.get('paint.' + c.id, 0); (c.paints || [['أحمر', 0xa3121a], ['أبيض لؤلؤي', 0xe9e8e2], ['أسود', 0x0c0d10], ['أزرق', 0x0d3f8f], ['رملي', 0xb58f58]]).forEach(([n, h], i) => { const r = el('input', { type: 'radio', name: 'paint', checked: i === at }); r.setAttribute('aria-label', n); r.onchange = () => H.paint?.(i); const l = el('label', { title: n }, r); l.style.background = '#' + (typeof h === 'string' ? h.replace('#', '') : h.toString(16).padStart(6, '0')); f.append(l) }) }
  function draw() { for (const r of streets.querySelectorAll('input')) r.checked = r.value === level; const l = levels.find(q => q.id === level); if (l) { $('lvAr').textContent = l.ar; $('lvEn').textContent = l.en } const c = cars[car]; $('carAr').textContent = c.ar; $('carEn').textContent = c.en; paints() }
  const turn = d => { car = (car + d + cars.length) % cars.length; draw(); H.car?.(cars[car].id) }; $('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1)
  for (const r of document.querySelectorAll('#time input')) { r.checked = r.value === store.get('night', '0'); r.onchange = () => H.time?.(+r.value) }
  for (const k of ['music', 'effects']) { const r = $('v-' + k); r.value = store.get(k, k === 'music' ? 0.6 : 0.9); r.oninput = () => H.volume?.(k, +r.value) }
  $('track').onclick = async () => { const t = await H.track?.(); if (t) $('trackName').textContent = typeof t === 'string' ? t : t.ar }
  $('go').onclick = () => H.go?.(); $('quit').hidden = !app; $('quit').onclick = () => window.close(); let drag = null; $('view').addEventListener('pointerdown', e => { if (document.body.classList.contains('menu')) drag = e.clientX }); addEventListener('pointermove', e => { if (drag !== null) { H.orbit?.((e.clientX - drag) * 0.004); drag = e.clientX } }); addEventListener('pointerup', () => (drag = null)); draw(); return api
}
