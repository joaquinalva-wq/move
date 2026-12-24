import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { base } from './ayuda'

test('×2: solo con confirmación, solo XP, una sola vez por persona', async () => {
  const { como, persona, cargar } = await base()
  const [a, b, c, x] = [await persona('Ale'), await persona('Bru'), await persona('Cat'), await persona('Xim')]
  const r = await cargar(a, 'padel', 'medio', 60) // 138 + 30
  const { codigo } = await como(a, 'crear_partido', { p_actividad: r.actividad.id })
  const antes = (await como(a, 'inicio')).recientes[0].kcal
  const s = await como(b, 'sumarse_partido', { p_codigo: codigo, p_esfuerzo: 'medio', p_minutos: 30, p_clave: randomUUID() })
  assert.equal(s.ganado, 69 + 30, 'sin confirmar todavía no hay ×2')
  await assert.rejects(como(b, 'responder_partido', { p_codigo: codigo, p_usuario: b, p_ok: true }), /Solo quien creó/)
  assert.equal((await como(a, 'inicio')).por_confirmar.length, 1)
  await como(a, 'responder_partido', { p_codigo: codigo, p_usuario: b, p_ok: true })
  assert.equal((await como(a, 'yo')).xp, 138 + 30 + 69, 'el extra es por los minutos en común')
  assert.equal((await como(b, 'yo')).xp, 69 + 30 + 69)
  assert.equal((await como(a, 'inicio')).recientes[0].kcal, antes, 'las calorías no se duplican')
  await como(c, 'sumarse_partido', { p_codigo: codigo, p_esfuerzo: 'medio', p_minutos: 60, p_clave: randomUUID() })
  await como(a, 'responder_partido', { p_codigo: codigo, p_usuario: c, p_ok: true })
  assert.equal((await como(a, 'yo')).xp, 138 * 2 + 30, 'nunca más de ×2 aunque sean tres')
  await como(x, 'sumarse_partido', { p_codigo: codigo, p_esfuerzo: 'medio', p_minutos: 60, p_clave: randomUUID() })
  await como(a, 'responder_partido', { p_codigo: codigo, p_usuario: x, p_ok: false })
  assert.equal((await como(x, 'yo')).xp, 138 + 30, 'rechazado: conserva lo suyo, sin ×2')
  // si se van los compañeros, el ×2 se revierte
  for (const q of [b, c]) await como(q, 'borrar_actividad', { p_id: (await como(q, 'historial', { p_antes: null, p_limite: 1 }))[0].id })
  assert.equal((await como(a, 'yo')).xp, 138 + 30)
})

test('ranking por calorías usa 70 kg para todos', async () => {
  const { como, persona, cargar } = await base()
  const [a, b] = [await persona('Juli'), await persona('Kari')]
  await como(a, 'actualizar_perfil', { p_cambios: { peso_kg: 120 } })
  await cargar(a, 'tenis', 'medio', 60); await cargar(b, 'tenis', 'medio', 60)
  const r = await como(b, 'ranking', { p_grupo: null, p_periodo: 'semana', p_metrica: 'kcal' })
  assert.deepEqual(r.filas.map((f: any) => f.puesto), [1, 1])
})

test('competencia por equipos: cupo, un solo equipo y XP sin premios de metas', async () => {
  const { como, persona, cargar, hoy, dia } = await base()
  const [a, b, c, d] = [await persona('Leo'), await persona('Mia'), await persona('Nico'), await persona('Olga')]
  const k = await como(a, 'crear_competencia', { p_nombre: 'Copa invierno', p_tamanio: 2, p_inicio: hoy, p_fin: dia(20), p_publica: false })
  let v = await como(a, 'unirse_competencia', { p_codigo: k.codigo, p_equipo: null, p_nombre_equipo: 'Rayo' })
  await como(b, 'unirse_competencia', { p_codigo: k.codigo, p_equipo: v.mi_equipo, p_nombre_equipo: null })
  await assert.rejects(como(c, 'unirse_competencia', { p_codigo: k.codigo, p_equipo: v.mi_equipo, p_nombre_equipo: null }), /completo/)
  await como(c, 'unirse_competencia', { p_codigo: k.codigo, p_equipo: null, p_nombre_equipo: 'Trueno' })
  await assert.rejects(como(c, 'unirse_competencia', { p_codigo: k.codigo, p_equipo: null, p_nombre_equipo: 'Otro' }), /Ya estás/)
  await como(d, 'unirse_competencia', { p_codigo: k.codigo, p_equipo: null, p_nombre_equipo: 'Sol' })
  await como(a, 'fijar_meta', { p_periodo: 'semana', p_inicio: hoy, p_tipo: 'dias', p_objetivo: 1, p_repetir: false })
  await cargar(a, 'caminar', 'suave', 30); await cargar(b, 'caminar', 'suave', 30); await cargar(c, 'caminar', 'suave', 45)
  v = await como(a, 'ver_competencia', { p_id: k.id })
  assert.deepEqual(v.equipos.map((e: any) => [e.nombre, e.xp, e.puesto]), [['Rayo', 180, 1], ['Trueno', 120, 2], ['Sol', 0, 3]])
})
