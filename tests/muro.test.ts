import test from 'node:test'
import assert from 'node:assert/strict'
import { base } from './ayuda'

test('pasos: los que se cargan mandan, lo caminado da un piso estimado y no suman calorías', async () => {
  const { como, persona, cargar, hoy, dia } = await base(), a = await persona('Ana'), b = await persona('Beto')
  await cargar(a, 'caminar', 'medio', 30); await cargar(a, 'correr', 'medio', 20, -1)
  const antes = (await como(a, 'yo')).xp
  let p = await como(a, 'mis_pasos')
  assert.equal(p.dias.length, 28); assert.deepEqual(p.dias.at(-1), { fecha: hoy, pasos: 3000, estimado: true }); assert.equal(p.dias.at(-2).pasos, 2600); assert.equal(p.mejor, null)
  p = await como(a, 'cargar_pasos', { p_fecha: hoy, p_pasos: 8450 }); assert.deepEqual(p.dias.at(-1), { fecha: hoy, pasos: 8450, estimado: false })
  await como(a, 'cargar_pasos', { p_fecha: dia(-3), p_pasos: 12000 }); p = await como(a, 'cargar_pasos', { p_fecha: hoy, p_pasos: 9000 })
  assert.deepEqual(p.mejor, { fecha: dia(-3), pasos: 12000 }); assert.equal(p.semana, 9000 + 2600 + 12000); assert.equal(p.promedio, Math.round(23600 / 3)); assert.equal(p.total, 21000)
  assert.equal((await como(a, 'yo')).pasos, 9000); assert.equal((await como(a, 'yo')).xp, antes, 'los pasos no cambian las calorías del ranking')
  p = await como(a, 'cargar_pasos', { p_fecha: hoy, p_pasos: 0 }); assert.equal(p.dias.at(-1).estimado, true, 'con 0 se borra')
  for (const [f, n] of [[dia(1), 10], [dia(-28), 10], [hoy, 100001], [hoy, -1], [hoy, null]] as const) await assert.rejects(como(a, 'cargar_pasos', { p_fecha: f, p_pasos: n }), /Elegí un día|Revisá el número/)
  assert.equal((await como(b, 'mis_pasos')).semana, 0, 'cada uno ve los suyos')
  assert.equal((await como(a, 'exportar_datos')).pasos.length, 1)
})

test('recomendar: estrellas, insignias y ropa, nunca calorías', async () => {
  const { db, como, persona } = await base(), a = await persona('Ana')
  let y = await como(a, 'yo'); assert.match(y.amigo, /^[A-Z2-9]{7}$/); assert.equal(y.compartio, null); assert.equal(y.trajo, 0)
  y = await como(a, 'recomendar'); assert.ok(y.compartio); assert.deepEqual(y.nuevos.map((x: any) => x.id), ['ropa:cielo']); assert.equal(y.xp, 0)
  assert.equal((await como(a, 'recomendar')).compartio, y.compartio, 'se premia una sola vez'); assert.equal((await como(a, 'mis_metas')).estrellas, 1)
  assert.equal((await como(a, 'actualizar_perfil', { p_cambios: { ropa: 'cielo' } })).ropa, 'cielo')
  const amigos: string[] = []
  for (let i = 1; i <= 5; i++) { amigos.push(await persona('Amigo' + i)); assert.equal(await como(amigos[i - 1], 'vengo_de', { p_codigo: ' ' + y.amigo.toLowerCase() }), true) }
  assert.equal(await como(amigos[0], 'vengo_de', { p_codigo: y.amigo }), false, 'una persona cuenta una vez')
  assert.equal(await como(a, 'vengo_de', { p_codigo: y.amigo }), false, 'nadie se recomienda solo'); assert.equal(await como(amigos[1], 'vengo_de', { p_codigo: 'NADA' }), false)
  const viejo = await persona('Viejo'); await db.query(`update app.perfiles set creado = now() - interval '3 days' where id = $1`, [viejo]); assert.equal(await como(viejo, 'vengo_de', { p_codigo: y.amigo }), false, 'quien ya estaba no cuenta')
  y = await como(a, 'yo'); assert.equal(y.trajo, 5); assert.deepEqual(y.nuevos.map((x: any) => x.id), ['ropa:cielo', 'tinte:celeste', 'ropa:noche']); assert.equal(y.xp, 0)
  assert.equal((await como(a, 'mis_metas')).estrellas, 5)
  const i = (await como(a, 'mis_insignias')).filter((x: any) => /^(compartio|trajo)/.test(x.id)); assert.equal(i.length, 3); assert.ok(i.every((x: any) => x.ganada && x.va === x.de))
  await como(amigos[0], 'borrar_cuenta', { p_alias: 'Amigo1' }); assert.equal((await como(a, 'yo')).trajo, 4); assert.equal((await como(a, 'premios')).cuenta.trajo, 4)
})

test('muro: publicar, gustar, comentar, orden por me gusta y cuidado de lo que se lee', async () => {
  const { db, como, persona } = await base(), [a, b, c, d, e] = [await persona('Ana'), await persona('Beto'), await persona('Caro'), await persona('Dani'), await persona('Edu')]
  const pub = (u: string, titulo: string, tipo = 'receta', enlace: string | null = null) => como(u, 'publicar', { p_tipo: tipo, p_titulo: titulo, p_texto: 'Rico y simple', p_enlace: enlace })
  const ver = async (u: string, tipo: string | null = null, orden = 'gusta') => (await como(u, 'muro', { p_tipo: tipo, p_orden: orden, p_desde: 0 })).publicaciones.map((x: any) => x.titulo)
  const uno = await pub(a, 'Guiso de lentejas'), dos = await pub(b, 'Cocina de estación', 'libro', 'https://ejemplo.com/libro'), tres = await pub(c, 'Pan casero')
  assert.deepEqual(await ver(a), ['Pan casero', 'Cocina de estación', 'Guiso de lentejas'], 'sin me gusta, lo más nuevo primero')
  await como(b, 'gustar', { p_id: uno.id, p_si: true }); await como(c, 'gustar', { p_id: uno.id, p_si: true }); assert.equal(await como(c, 'gustar', { p_id: uno.id, p_si: true }), 2, 'un me gusta por persona'); await como(a, 'gustar', { p_id: dos.id, p_si: true })
  assert.deepEqual(await ver(a), ['Guiso de lentejas', 'Cocina de estación', 'Pan casero']); assert.deepEqual(await ver(a, null, 'nuevo'), ['Pan casero', 'Cocina de estación', 'Guiso de lentejas']); assert.deepEqual(await ver(a, 'libro'), ['Cocina de estación'])
  assert.equal(await como(c, 'gustar', { p_id: uno.id, p_si: false }), 1)
  for (const x of ['http://malo.com', 'javascript:alert(1)', 'https://a b.com', 'https://a.com/"><script>']) await assert.rejects(pub(a, 'Con enlace', 'marca', x), /https/)
  await assert.rejects(pub(a, 'ab'), /título/); await assert.rejects(pub(a, 'Otra cosa', 'dieta'), /Elegí qué/)
  let v = await como(b, 'comentar', { p_id: uno.id, p_texto: ' La hice ayer ' }); assert.equal(v.charla[0].texto, 'La hice ayer'); assert.equal(v.comentarios, 1); assert.deepEqual(Object.keys(v.autor).filter(k => /mail|peso/.test(k)), [])
  await assert.rejects(como(c, 'borrar_del_muro', { p_id: uno.id, p_comentario: v.charla[0].id }), /Solo podés borrar/); await como(a, 'borrar_del_muro', { p_id: uno.id, p_comentario: v.charla[0].id })
  await assert.rejects(como(b, 'borrar_del_muro', { p_id: uno.id, p_comentario: null }), /Solo podés borrar/)

  // Tres personas distintas lo ocultan; quien administra decide
  await assert.rejects(como(c, 'denunciar', { p_id: tres.id, p_comentario: null }), /Es tuyo/)
  for (const u of [a, b, b]) await como(u, 'denunciar', { p_id: tres.id, p_comentario: null }); assert.equal((await ver(d)).length, 3)
  await como(d, 'denunciar', { p_id: tres.id, p_comentario: null }); assert.ok(!(await ver(d)).includes('Pan casero')); assert.ok((await ver(c)).includes('Pan casero'), 'quien lo escribió lo sigue viendo')
  await assert.rejects(como(a, 'admin_muro'), /solo para quien administra/); await assert.rejects(como(a, 'admin_muro_resolver', { p_id: tres.id, p_comentario: null, p_mostrar: true }), /solo para quien administra/)
  await db.query('update app.perfiles set es_admin = true where id = $1', [e]); assert.deepEqual((await como(e, 'admin_muro')).map((x: any) => [x.titulo, x.avisos, x.oculto]), [['Pan casero', 3, true]])
  await como(e, 'admin_muro_resolver', { p_id: tres.id, p_comentario: null, p_mostrar: true }); assert.ok((await ver(d)).includes('Pan casero')); assert.deepEqual(await como(e, 'admin_muro'), [])
  await como(e, 'denunciar', { p_id: tres.id, p_comentario: null }); assert.ok((await ver(d)).includes('Pan casero'), 'lo revisado no se vuelve a ocultar solo')

  // Bloqueos, límites y borrado
  await como(d, 'bloquear', { p_persona: a, p_si: true }); assert.ok(!(await ver(d)).includes('Guiso de lentejas')); await assert.rejects(como(d, 'comentar', { p_id: uno.id, p_texto: 'hola' }), /ya no está/)
  for (let i = 0; i < 9; i++) await pub(a, 'Idea ' + i, 'idea'); await assert.rejects(pub(a, 'Una más', 'idea'), /10 publicaciones/)
  const hoja = await como(d, 'muro', { p_tipo: null, p_orden: 'gusta', p_desde: 0 }); assert.equal(hoja.total, 2); assert.equal((await como(b, 'muro', { p_tipo: null, p_orden: 'gusta', p_desde: 11 })).publicaciones.length, 1)
  assert.equal((await como(a, 'exportar_datos')).muro.publicaciones.length, 10)
  await como(a, 'borrar_del_muro', { p_id: uno.id, p_comentario: null }); await como(b, 'borrar_cuenta', { p_alias: 'Beto' }); assert.ok(!(await ver(c)).includes('Cocina de estación'))
})
