import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { CARRERAS, DIAS, EJERCICIOS, MUSCULOS, RUTINAS, proxima, REPES } from '../src/entrenar'
import { lunes, paraLlegar, semanaDe } from '../src/semanas'

test('cada ejercicio tiene su animación, y cada rutina usa ejercicios que existen', () => {
  const ids = EJERCICIOS.map(e => e.id as string), todos = [...ids, ...RUTINAS.map(r => r.id), ...CARRERAS.map(c => c.id)]
  assert.equal(new Set(todos).size, todos.length, 'comparten la misma dirección /entrenar/<id>')
  for (const id of ids) assert.ok(existsSync(`public/gestos/${id}.webp`), 'falta la tira de ' + id)
  for (const m of Object.keys(MUSCULOS)) assert.ok(EJERCICIOS.some(e => e.musculo === m), 'sin ejercicios: ' + m)
  for (const r of RUTINAS) for (const p of r.partes) for (const [id, series, veces] of p.lista) {
    assert.ok(ids.includes(id), `${r.id}: ${id}`); assert.ok(series >= 2 && series <= 4)
    if (r.casa) assert.ok(EJERCICIOS.find(e => e.id === id)!.con === 'Sin equipo' || veces.endsWith('sin peso'), `${r.id} promete sin equipo: ${id}`)
  }
})

test('ninguna salida supera en más de 10 % a la más larga que ya se hizo, y al final se descarga', () => {
  for (const c of CARRERAS) {
    for (const s of c.semanas) assert.equal(s.length, c.dias, c.id)
    assert.equal(DIAS[c.dias].length, c.dias)
    if (typeof c.semanas[0][0] !== 'number') continue
    const km = c.semanas as number[][]; let mayor = Math.max(...km[0])
    km.forEach((s, i) => { const ultima = i === km.length - 1; s.forEach((x, j) => {
      if (c.id === '42k' && ultima && j === s.length - 1) return assert.equal(x, 42.2) // la carrera: ningún plan llega a 42 entrenando
      assert.ok(x <= mayor * 1.1 + 1e-9, `${c.id}, semana ${i + 1}: ${x} km después de ${mayor}`); mayor = Math.max(mayor, x)
    }) })
    if (km.length > 12) { const suma = (s: number[]) => s.reduce((a, x) => a + x, 0), pico = Math.max(...km.map(suma)); assert.ok(suma(km.at(-1)!.slice(0, -1)) < pico * 0.6) }
  }
})

test('cuándo subir: entre 2 y 10 % recién cuando sobran repeticiones', () => {
  const sube = proxima(20, REPES.hasta + REPES.sobra); assert.equal(sube.que, 'subir'); assert.ok(sube.de > 20 && sube.a <= 22.5, JSON.stringify(sube))
  assert.equal(proxima(20, REPES.hasta).que, 'seguir'); assert.equal(proxima(20, REPES.desde).que, 'seguir')
  const baja = proxima(20, REPES.desde - 1); assert.equal(baja.que, 'bajar'); assert.ok(baja.a < 20 && baja.de > 0)
  for (const kg of [1, 2.5, 7, 12.5, 40, 100]) for (const v of [3, 10, 14, 20]) { const p = proxima(kg, v); assert.ok(p.de > 0 && p.de <= p.a, `${kg} × ${v}`) }
})

test('las semanas del plan caen donde tienen que caer', () => {
  assert.equal(lunes('2026-12-26'), '2026-12-21'); assert.equal(lunes('2026-12-21'), '2026-12-21'); assert.equal(lunes('2026-12-27'), '2026-12-21')
  assert.equal(semanaDe('2026-12-21', '2026-12-27'), 1); assert.equal(semanaDe('2026-12-21', '2026-12-28'), 2); assert.equal(semanaDe('2026-12-28', '2026-12-26'), 0)
  assert.deepEqual(paraLlegar(3, '2027-01-10', '2026-12-26'), { inicio: '2026-12-21', hay: 3, alcanza: true })
  assert.equal(paraLlegar(9, '2027-01-10', '2026-12-26').alcanza, false)
})
