import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { base } from './ayuda'

test('los MET del catálogo son exactamente los del Compendio 2024', async () => {
  const { db, como } = await base()
  const oficial = JSON.parse(readFileSync(new URL('./met-oficiales.json', import.meta.url), 'utf8'))
  const { rows } = await db.query<any>('select deporte, esfuerzo, met::float met, codigo from app.deporte_met')
  assert.ok(rows.length > 300)
  for (const r of rows) assert.equal(r.met, oficial[r.codigo]?.met, `${r.deporte} ${r.esfuerzo} ${r.codigo}`)
  const { deportes } = await como(null, 'catalogo')
  assert.equal(deportes.length, 50)
  for (const d of deportes) {
    assert.ok(d.opciones.length, d.id)
    for (const o of d.opciones) assert.ok(o.texto && (d.opciones.length === 1 || o.detalle !== undefined), d.id)
    if (d.medida) assert.ok(d.ritmos.length > 3 && d.ritmos[0].desde === 0 && d.ritmos.every((r: any, n: number) => !n || (r.desde > d.ritmos[n - 1].desde && r.met >= d.ritmos[n - 1].met && r.desde < d.tope)), d.id + ': los ritmos suben de a uno')
  }
  assert.equal((await db.query("select 1 from app.deportes d where (select count(*) from app.deporte_met where deporte = d.id and defecto) <> 1")).rows.length, 0, 'una sola opción habitual por deporte')
})

test('calorías: los puntos son las del peso de referencia, sin premios ni doble toque', async () => {
  const { como, persona, cargar, hoy } = await base()
  const u = await persona('Ana')
  const clave = randomUUID()
  const r = await cargar(u, 'correr', 'o12020', 30, 0, clave)
  assert.equal(r.ganado, Math.round((7.5 - 1) * 3.5 * 70 * 30 / 200)) // 239
  assert.equal(r.actividad.kcal, r.ganado, 'sin peso cargado, las dos cuentas usan 70 kg')
  assert.deepEqual([r.actividad.opcion, r.actividad.dato], ['Trote', null])
  assert.deepEqual(r.insignias.map((i: any) => i.id), ['primera'])
  const otra = await cargar(u, 'correr', 'o12020', 30, 0, clave)
  assert.equal(otra.ganado, 0, 'el doble toque no suma dos veces')
  await como(u, 'actualizar_perfil', { p_cambios: { peso_kg: 90 } })
  const p = await cargar(u, 'caminar', 'suave', 10)
  assert.equal(p.actividad.kcal, Math.round(1.8 * 3.5 * 90 * 10 / 200))
  assert.equal(p.ganado, Math.round(1.8 * 3.5 * 70 * 10 / 200), 'los puntos no dependen del peso')
  assert.equal((await como(u, 'inicio')).hoy, hoy)
  assert.equal((await como(u, 'yo')).unidad, 'kcal')
})

test('con distancia o vatios, la intensidad la calcula el servidor', async () => {
  const { como, persona, cargar } = await base()
  const u = await persona('Beto')
  const met = async (d: string, min: number, dato: number) => (await cargar(u, d, null, min, 0, undefined, dato)).actividad.met
  // 5 km en 30 minutos son 10 km/h: el Compendio da 9,3 MET desde 9,6 km/h
  assert.equal(await met('correr', 30, 5), 9.3)
  assert.equal(await met('caminar', 60, 5), 3.8)
  assert.equal(await met('bici', 60, 20), 8)
  assert.equal(await met('natacion', 40, 1000), 5.8) // 25 m por minuto
  assert.equal(await met('natacion', 20, 1000), 8)
  assert.equal(await met('bici_fija', 30, 95), 6)
  const a = (await como(u, 'inicio')).recientes[0]
  assert.deepEqual([a.dato, a.medida, a.opcion], [95, 'w', null])
  await assert.rejects(cargar(u, 'caminar', null, 30, 0, undefined, 6), /ya no es caminar/)
  await assert.rejects(cargar(u, 'correr', null, 10, 0, undefined, 10), /no entra en ese tiempo/)
  await assert.rejects(cargar(u, 'correr', null, 10, 0, undefined, 0), /no entra en ese tiempo/)
  await assert.rejects(cargar(u, 'bici_fija', null, 10, 0, undefined, 900), /vatios/)
  await assert.rejects(cargar(u, 'correr', null, 10), /cómo fue/)
  await assert.rejects(cargar(u, 'correr', 'r12030', 10), /cómo fue/, 'un ritmo solo sale de una distancia')
  assert.equal((await cargar(u, 'padel', 'o15500', 60, 0, undefined, 8)).actividad.dato, null, 'donde no se mide, el dato se ignora')
})

test('cada caloría cuenta: sin topes, y los 10 minutos solo definen el día activo', async () => {
  const { como, persona, cargar } = await base()
  const u = await persona('Caro')
  assert.equal((await cargar(u, 'futbol', 'o15610', 200)).ganado, Math.round(6 * 1.225 * 200))
  const v = await persona('Cata')
  assert.equal((await cargar(v, 'caminar', 'o17160', 6)).ganado, 18)
  assert.equal((await como(v, 'inicio')).dias_semana ?? 0, 0)
  assert.equal((await cargar(v, 'caminar', 'o17160', 4)).ganado, 12)
})

test('borrar revierte con una línea nueva y no toca el libro', async () => {
  const { db, como, persona, cargar } = await base()
  const u = await persona('Dani')
  const r = await cargar(u, 'yoga', 'o02150', 40)
  await como(u, 'borrar_actividad', { p_id: r.actividad.id })
  assert.equal((await como(u, 'yo')).xp, 0)
  const { rows } = await db.query<any>('select count(*)::int n, sum(puntos)::int s from app.xp')
  assert.deepEqual(rows[0], { n: 2, s: 0 })
})

test('fechas: ni futuro ni más de 7 días atrás', async () => {
  const { persona, cargar } = await base()
  const u = await persona('Eli')
  await assert.rejects(cargar(u, 'caminar', 'suave', 20, 1), /Todavía no llegó/)
  await assert.rejects(cargar(u, 'caminar', 'suave', 20, -8), /7 días/)
  await assert.rejects(cargar(u, 'caminar', 'suave', 0), /entre 1 minuto/)
  await assert.rejects(cargar(u, 'quidditch', 'suave', 20), /de la lista/)
  await cargar(u, 'caminar', 'suave', 20, -7)
})
