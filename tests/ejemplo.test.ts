import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { base } from './ayuda'

test('las personas de ejemplo del modo prueba se arman con el motor real', async () => {
  const { db, como, persona } = await base()
  for (const f of ['01_personas', '02_equipos']) await db.exec(readFileSync(new URL(`../supabase/local/${f}_de_ejemplo.sql`, import.meta.url), 'utf8'))
  const u = await persona('Prueba')
  const r = await como(u, 'ranking', { p_grupo: null, p_periodo: 'mes', p_metrica: 'xp' })
  assert.equal(r.total, 9)
  assert.ok(r.filas[0].valor > r.filas[8].valor)
  const g = await como(u, 'mis_grupos')
  assert.deepEqual(g.publicos.map((x: any) => x.modo).sort(), ['competencia', 'equipo', 'equipos']); assert.equal(g.competencias.length, 1)
  const c = await como(u, 'ver_competencia', { p_id: g.competencias[0].id })
  assert.equal(c.equipos.length, 4)
  const o = await como(u, 'entre_todos', { p_grupo: null, p_periodo: 'mes' })
  assert.ok(o.ahora.activas > 5 && o.ahora.minutos > 0 && !o.integrantes)
  console.log(r.filas.map((f: any) => `${f.puesto} ${f.alias} ${f.valor} ${f.nivel}`).join('\n'))
})
