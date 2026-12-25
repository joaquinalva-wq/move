import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-expect-error: es un script sin tipos
import { armarSql, actualizaciones } from '../scripts/instalar-sql.mjs'

const leer = (r: string) => readFileSync(new URL('../supabase/' + r, import.meta.url), 'utf8').replace(/\r\n/g, '\n')

test('instalar.sql está al día con las migraciones (si falla: npm run sql)', () => {
  assert.equal(leer('instalar.sql'), armarSql())
  for (const a of actualizaciones()) assert.equal(leer(a.archivo), a.texto, a.archivo)
})

test('instalar.sql deja la base lista de una sola vez', async () => {
  const db = new PGlite()
  await db.exec(leer('local/00_supabase_simulado.sql'))
  const r = await db.exec(leer('instalar.sql'))
  assert.deepEqual(r.at(-1)!.rows, [{ deportes: 50, niveles: 7 }])
})

test('la actualización se instala sobre una base en uso, sin tocar lo cargado y con todo pasado a calorías', async () => {
  const db = new PGlite()
  await db.exec(leer('local/00_supabase_simulado.sql'))
  for (const m of readdirSync(new URL('../supabase/migrations/', import.meta.url)).sort().filter(m => m < '0005')) await db.exec(leer('migrations/' + m))
  await db.exec(leer('local/01_personas_de_ejemplo.sql').split('-- PLANES Y MENSAJES')[0])
  const cuenta = async () => (await db.query<any>('select (select count(*)::int from app.actividades) a, (select sum(puntos)::int from app.xp) x, (select count(*)::int from app.perfiles) p')).rows[0]
  const antes = await cuenta()
  assert.ok(antes.a > 50)
  for (const a of actualizaciones()) await db.exec(leer(a.archivo))
  const { rows: [{ k }] } = await db.query<any>('select sum(round(kcal_ref))::int k from app.actividades')
  assert.deepEqual(await cuenta(), { ...antes, x: k })
})
