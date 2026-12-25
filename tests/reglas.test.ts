import test from 'node:test'
import assert from 'node:assert/strict'
import { base } from './ayuda'
import { REGLAS, xpBase, type Esfuerzo } from '../src/reglas'

test('la vista previa de XP de la web coincide con el motor', async () => {
  const { db, como, persona, cargar } = await base()
  const u = await persona('Vera')
  assert.deepEqual((await como(u, 'catalogo')).reglas, REGLAS)
  const todas = (await db.query<{ e: Esfuerzo; m: number; x: number }>("select e, m, app.xp_base(1, e, m) x from unnest(array['suave','medio','fuerte']) e, generate_series(1, 100) m")).rows
  assert.equal(todas.length, 300)
  for (const { e, m, x } of todas) assert.equal(xpBase(m, e), x, e + m)
  let n = 0
  for (const [e, m] of [['suave', 7], ['medio', 35], ['fuerte', 20], ['fuerte', 120]] as [Esfuerzo, number][])
    assert.equal((await cargar(u, 'caminar', e, m, -n++)).detalle.find((d: any) => d.motivo === 'actividad').puntos, xpBase(m, e), e + m)
})
