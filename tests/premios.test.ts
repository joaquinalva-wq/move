import test from 'node:test'
import assert from 'node:assert/strict'
import { base } from './ayuda'

test('lo que se desbloquea: con reglas, sin trampa y sin perderlo nunca', async () => {
  const { db, como, persona, cargar } = await base()
  const a = await persona('Ana'), b = await persona('Beto')
  let y = await como(a, 'yo')
  assert.equal(y.base, 16); assert.equal(y.etapa, 0, 'sin actividades, el atleta recién empieza'); assert.deepEqual(y.nuevos, [])
  let p = await como(a, 'premios')
  assert.ok(p.lista.length > 60); assert.ok(p.lista.filter((x: any) => x.regla === 'inicio').every((x: any) => x.tengo)); assert.ok(p.lista.filter((x: any) => x.regla !== 'inicio').every((x: any) => !x.tengo))
  assert.deepEqual(p.cuenta, { nivel: 1, metas: 0, dias: 0, deportes: 0, juntos: 0, comparte: 0, trajo: 0, habitos: 0 })

  // Nadie se pone lo que no ganó, y el mensaje lo dice con el nombre de la cosa
  for (const c of [{ ropa: 'cebra' }, { tinte: 'azul' }, { accesorio: 'medalla' }, { fondo: 'playa' }, { pelo: 7 }, { corte: 'campera' }, { accesorio: 'corona' }, { pose: 'surf' }]) await assert.rejects(como(a, 'actualizar_perfil', { p_cambios: c }), /todavía no está desbloquead/)
  for (const c of [{ ropa: 'x' }, { tinte: 'x' }, { fondo: 'x' }, { corte: 'x' }, { barba: 'x' }, { piel: 7 }, { piel: null }, { pose: 'volar' }]) await assert.rejects(como(a, 'actualizar_perfil', { p_cambios: c }), /Opción no válida/)
  y = await como(a, 'actualizar_perfil', { p_cambios: { piel: 5, tinte: 'rubio', pelo: 2, ropa: 'blanca', pose: 'yoga', corte: 'basquet', barba: 'corta' } })
  assert.deepEqual([y.piel, y.tinte, y.pelo, y.ropa, y.pose, y.corte, y.barba], [5, 'rubio', 2, 'blanca', 'yoga', 'basquet', 'corta'])

  // Hacer un deporte por primera vez desbloquea su gesto y le da vida al atleta
  const r = await cargar(a, 'surf', 'medio', 40)
  y = await como(a, 'yo'); assert.equal(y.etapa, 1); assert.deepEqual(y.nuevos.map((x: any) => x.id), ['pose:surf'])
  assert.equal((await como(a, 'actualizar_perfil', { p_cambios: { pose: 'surf' } })).pose, 'surf')
  await como(a, 'premios_vistos'); assert.deepEqual((await como(a, 'yo')).nuevos, [], 'se festeja una sola vez')
  await como(a, 'borrar_actividad', { p_id: r.id ?? r.actividad?.id ?? (await como(a, 'historial', { p_antes: null, p_limite: 1 }))[0].id })
  p = await como(a, 'premios'); assert.ok(p.lista.find((x: any) => x.id === 'pose:surf').tengo, 'lo ganado no se pierde'); assert.equal((await como(a, 'yo')).etapa, 0, 'la etapa acompaña al nivel')
  await cargar(a, 'boxeo', 'medio', 40); assert.deepEqual((await como(a, 'yo')).nuevos.map((x: any) => x.id), ['pose:boxeo'])
  await como(a, 'borrar_actividad', { p_id: (await como(a, 'historial', { p_antes: null, p_limite: 1 }))[0].id })
  assert.deepEqual((await como(a, 'yo')).nuevos, [], 'deshacer una carga deshace lo que todavía no se anunció')
  assert.deepEqual((await como(b, 'premios')).lista.filter((x: any) => x.regla !== 'inicio' && x.tengo), [], 'cada uno gana lo suyo')

  // Cada gesto se puede ganar: hay al menos un deporte que lo tiene
  const { rows } = await db.query<any>(`select valor from app.premios p where tipo = 'pose' and not exists (select 1 from app.deportes d where d.pose = p.valor)`)
  assert.deepEqual(rows, [], 'gestos sin deporte'); const s = await db.query<any>(`select distinct pose from app.deportes where 'pose:' || pose not in (select id from app.premios)`)
  assert.deepEqual(s.rows, [], 'deportes sin gesto')
})

test('la gente de MOVE: alias y atleta de todos, sin números de quien no los muestra', async () => {
  const { como, persona, cargar } = await base()
  const a = await persona('Ana'), b = await persona('Beto', { p_en_ranking: false }), c = await persona('Caro')
  await como(b, 'actualizar_perfil', { p_cambios: { en_ranking: false, comparte: 'nadie' } }); await cargar(b, 'correr', 'medio', 30)
  let g = await como(a, 'gente', { p_busca: '', p_desde: 0 })
  assert.equal(g.total, 3); assert.equal(g.personas[0].alias, 'Ana')
  const x = g.personas.find((p: any) => p.alias === 'Beto'); assert.equal(x.nivel, null); assert.deepEqual(x.hace, []); assert.equal(x.valor, undefined); assert.equal(x.peso_kg, undefined)
  const e = await como(a, 'estadisticas', { p_usuario: b }); assert.equal(e.privado, true); assert.equal(e.persona.alias, 'Beto'); assert.equal(e.xp, undefined); assert.equal(e.nivel, undefined)
  assert.equal((await como(a, 'gente', { p_busca: 'car', p_desde: 0 })).total, 1); assert.equal((await como(a, 'gente', { p_busca: '%', p_desde: 0 })).total, 3); assert.equal((await como(a, 'gente', { p_busca: '_', p_desde: 0 })).total, 0)
  await como(b, 'actualizar_perfil', { p_cambios: { visible: false } })
  assert.equal((await como(a, 'gente', { p_busca: '', p_desde: 0 })).total, 2, 'quien no quiere figurar, no figura')
  await assert.rejects(como(a, 'estadisticas', { p_usuario: b }), /No encontramos/)
  assert.equal((await como(c, 'gente', { p_busca: '', p_desde: 40 })).personas.length, 0)
})

test('el aviso del día llega a la hora que cada uno elige', async () => {
  const { como, persona } = await base(), a = await persona('Ana')
  assert.equal((await como(a, 'yo')).avisos.quiero, 9)
  await como(a, 'avisar_hora', { p_hora: 21 }); assert.equal((await como(a, 'yo')).avisos.quiero, 21, 'se puede elegir antes de activar los avisos')
  await como(a, 'avisar_alta', { p_endpoint: 'https://fcm.googleapis.com/fcm/send/x', p_hora: 21 })
  await como(a, 'avisar_hora', { p_hora: 6 }); const y = await como(a, 'yo'); assert.deepEqual([y.avisos.hora, y.avisos.quiero], [6, 6])
  for (const h of [5, 23, null]) await assert.rejects(como(a, 'avisar_hora', { p_hora: h }), /entre las 6 y las 22/)
})
