import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-expect-error: es un script sin tipos
import { armarSql } from '../scripts/instalar-sql.mjs'

const leer = (r: string) => readFileSync(new URL('../supabase/' + r, import.meta.url), 'utf8').replace(/\r\n/g, '\n')

test('instalar.sql está al día con las migraciones (si falla: npm run sql)', () => {
  assert.equal(leer('instalar.sql'), armarSql())
})

test('instalar.sql deja la base lista de una sola vez', async () => {
  const db = new PGlite()
  await db.exec(leer('local/00_supabase_simulado.sql'))
  const r = await db.exec(leer('instalar.sql'))
  assert.deepEqual(r.at(-1)!.rows, [{ deportes: 50, niveles: 7 }])
})
