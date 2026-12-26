import test from 'node:test'
import assert from 'node:assert/strict'
import { falla, vaciar, type Pendiente } from '../src/fallas'

const p = (clave: string): Pendiente => ({ args: { p_clave: clave, p_fecha: '2026-12-25' }, nombre: clave, minutos: 30, kcal: 200 })

test('distingue lo que conviene reintentar de lo que hay que corregir', () => {
  for (const e of [new TypeError('Failed to fetch'), new Error('Load failed'), { message: 'JWT expired' }, { message: '<html>', estado: 503 }, { message: 'x', estado: 429 }]) assert.equal(falla(e).temporal, true)
  const r = falla({ message: 'Ese día ya pasó', estado: 400 })
  assert.deepEqual([r.temporal, r.message], [false, 'Ese día ya pasó'])
  assert.doesNotMatch(falla({ message: '<html>', estado: 503 }).message, /html/)
})

test('al volver la conexión se suman en orden y la lista queda vacía', async () => {
  let l = [p('a'), p('b')]; const llegaron: string[] = []
  const r = await vaciar(() => l, x => { l = x }, async a => { llegaron.push(a.p_clave); return a.p_clave })
  assert.deepEqual([r, llegaron, l], [['a', 'b'], ['a', 'b'], []])
})

test('si la conexión se corta a mitad, lo que falta sigue guardado', async () => {
  let l = [p('a'), p('b'), p('c')], n = 0
  const r = await vaciar(() => l, x => { l = x }, async a => { if (++n > 1) throw new TypeError('Failed to fetch'); return a.p_clave })
  assert.deepEqual([r, l.map(x => x.args.p_clave), n], [['a'], ['b', 'c'], 2])
})

test('lo que el servidor rechaza queda con su motivo, no frena al resto y no se reintenta', async () => {
  let l = [p('a'), p('b')], n = 0
  const mandar = async (a: Pendiente['args']) => { n++; if (a.p_clave === 'a') throw { message: 'Ya cargaste demasiado ese día', estado: 400 }; return a.p_clave }
  assert.deepEqual(await vaciar(() => l, x => { l = x }, mandar), ['b'])
  assert.deepEqual(l, [{ ...p('a'), mal: 'Ya cargaste demasiado ese día' }])
  await vaciar(() => l, x => { l = x }, mandar)
  assert.equal(n, 2)
})

test('lo que se agrega mientras se está enviando no se pierde', async () => {
  let l = [p('a')]
  await vaciar(() => l, x => { l = x }, async a => { l = [...l, p('nueva')]; return a.p_clave })
  assert.deepEqual(l.map(x => x.args.p_clave), ['nueva'])
})
