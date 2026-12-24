import test from 'node:test'
import assert from 'node:assert/strict'
import { base } from './ayuda'
import { REGLAS, xpBase, type Esfuerzo } from '../src/reglas'

test('la vista previa de XP de la web coincide con el motor', async () => {
  const { como, persona, cargar } = await base()
  const u = await persona('Vera')
  assert.deepEqual((await como(u, 'catalogo')).reglas, REGLAS)
  let n = 0
  for (const [e, m] of [['suave', 7], ['medio', 35], ['fuerte', 20], ['fuerte', 120]] as [Esfuerzo, number][])
    assert.equal((await cargar(u, 'caminar', e, m, -n++)).detalle.find((d: any) => d.motivo === 'actividad').puntos, xpBase(m, e), e + m)
})
