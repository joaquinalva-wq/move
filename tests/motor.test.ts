import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { base } from './ayuda'

test('los MET del catálogo son exactamente los del Compendio 2024', async () => {
  const { db } = await base()
  const oficial = JSON.parse(readFileSync(new URL('./met-oficiales.json', import.meta.url), 'utf8'))
  const { rows } = await db.query<any>('select deporte, esfuerzo, met::float met, codigo from app.deporte_met')
  assert.equal(rows.length, 150)
  for (const r of rows) assert.equal(r.met, oficial[r.codigo]?.met, `${r.deporte} ${r.esfuerzo} ${r.codigo}`)
})

test('XP, calorías y doble toque', async () => {
  const { como, persona, cargar, hoy } = await base()
  const u = await persona('Ana')
  const clave = randomUUID()
  const r = await cargar(u, 'correr', 'medio', 30, 0, clave)
  assert.equal(r.ganado, 69 + 30) // 30 min × 2 × 1,15 + primer día activo
  assert.equal(r.actividad.kcal, Math.round((8.5 - 1) * 3.5 * 70 * 30 / 200)) // 276 con 70 kg
  assert.deepEqual(r.insignias.map((i: any) => i.id), ['primera'])
  const otra = await cargar(u, 'correr', 'medio', 30, 0, clave)
  assert.equal(otra.ganado, 0, 'el doble toque no suma dos veces')
  await como(u, 'actualizar_perfil', { p_cambios: { peso_kg: 90 } })
  const p = await cargar(u, 'caminar', 'suave', 10)
  assert.equal(p.actividad.kcal, Math.round(1.8 * 3.5 * 90 * 10 / 200))
  assert.equal(p.ganado, 20, 'el premio del día es uno solo')
  assert.equal((await como(u, 'inicio')).hoy, hoy)
})

test('topes: 90 minutos por actividad y 400 XP por día', async () => {
  const { persona, cargar } = await base()
  const u = await persona('Beto')
  assert.equal((await cargar(u, 'futbol', 'suave', 200)).ganado, 180 + 30)
  assert.equal((await cargar(u, 'futbol', 'fuerte', 90)).ganado, 220)
  assert.equal((await cargar(u, 'futbol', 'fuerte', 90)).ganado, 0)
})

test('menos de 10 minutos suma, pero todavía no es día activo', async () => {
  const { persona, cargar } = await base()
  const u = await persona('Caro')
  assert.equal((await cargar(u, 'caminar', 'suave', 6)).ganado, 12)
  assert.equal((await cargar(u, 'caminar', 'suave', 4)).ganado, 8 + 30)
})

test('borrar revierte con una línea nueva y no toca el libro', async () => {
  const { db, como, persona, cargar } = await base()
  const u = await persona('Dani')
  const r = await cargar(u, 'yoga', 'medio', 40)
  await como(u, 'borrar_actividad', { p_id: r.actividad.id })
  assert.equal((await como(u, 'yo')).xp, 0)
  const { rows } = await db.query<any>('select count(*)::int n, sum(puntos)::int s from app.xp')
  assert.deepEqual(rows[0], { n: 4, s: 0 })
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
