import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { base } from './ayuda'
import { ALIENTO } from '../src/aliento'

test('muro del grupo: entradas, me gusta, comentarios y quién puede qué', async () => {
  const { db, como, persona, cargar } = await base(), [a, b, c, d] = [await persona('Ana'), await persona('Beto'), await persona('Caro'), await persona('Dani')]
  const g = await como(a, 'crear_grupo', { p_nombre: 'Los de siempre', p_publico: false, p_tipo: 'grupo', p_color: 'indigo' }), otro = await como(b, 'crear_grupo', { p_nombre: 'Otro grupo', p_publico: false, p_tipo: 'grupo', p_color: 'indigo' })
  for (const u of [b, c]) await como(u, 'unirse_grupo', { p_codigo: g.codigo }); await como(a, 'unirse_grupo', { p_codigo: otro.codigo })
  const act = (await cargar(a, 'wakeboard', 'o18150', 60)).actividad.id; await cargar(b, 'tenis', 'o15680', 45, -1); await cargar(d, 'correr', 'medio', 30)
  const muro = (u: string, p_desde = 0, p_grupo = g.id) => como(u, 'muro_grupo', { p_grupo, p_desde })
  let m = await muro(c); assert.deepEqual(m.entradas.map((x: any) => [x.alias, x.nombre, x.minutos]), [['Ana', 'Wakeboard / esquí acuático', 60], ['Beto', 'Tenis', 45]]); assert.equal(m.hay_mas, false)
  assert.ok(!/kcal|peso|mail|"xp"/.test(JSON.stringify(m)), 'el muro no lleva calorías ni datos privados')
  await assert.rejects(muro(d), /No sos parte/); await assert.rejects(como(d, 'ver_actividad', { p_grupo: g.id, p_actividad: act }), /ya no está/); await assert.rejects(como(d, 'comentar_actividad', { p_grupo: g.id, p_actividad: act, p_texto: 'Hola' }), /ya no está/)
  await assert.rejects(como(c, 'ver_actividad', { p_grupo: otro.id, p_actividad: act }), /ya no está/, 'hay que ser del grupo, no solo compartir otro')

  await como(b, 'aplaudir', { p_actividad: act }); await como(c, 'aplaudir', { p_actividad: act })
  m = await muro(a); assert.equal(m.entradas[0].aplausos, 2); assert.deepEqual(m.entradas[0].quienes, ['Beto', 'Caro']); assert.equal(m.entradas[0].aplaudi, false); assert.deepEqual((await muro(c)).entradas[0].quienes, ['Beto'], 'a uno mismo no se lo nombra')
  const com = (u: string, t: string, p_grupo = g.id) => como(u, 'comentar_actividad', { p_grupo, p_actividad: act, p_texto: t })
  await com(b, '  ¡Tremendo! '); await com(c, 'Quiero ir'); let v = await com(a, 'Gracias'); assert.deepEqual(v.charla.map((x: any) => x.texto), ['¡Tremendo!', 'Quiero ir', 'Gracias']); assert.equal(v.comentarios, 3)
  m = await muro(b); assert.deepEqual(m.entradas[0].charla.map((x: any) => x.texto), ['Quiero ir', 'Gracias'], 'en el muro, los dos últimos'); assert.equal(m.entradas[0].comentarios, 3)
  assert.equal((await muro(b, 0, otro.id)).entradas.find((x: any) => x.actividad === act).comentarios, 0, 'lo que se dice en un grupo queda en ese grupo')
  await assert.rejects(com(b, ' '), /500 letras/); await assert.rejects(com(b, 'x'.repeat(501)), /500 letras/)

  const i = (await como(a, 'inicio')).comentarios; assert.equal(i.cantidad, 2); assert.equal(i.personas, 2); assert.equal(i.de, 'Caro'); assert.equal(i.grupo, g.id); assert.equal(i.actividad, act); assert.equal((await como(b, 'inicio')).comentarios.cantidad, 0)
  const [uno, dos] = v.charla; assert.equal(uno.borro, true); assert.equal((await como(c, 'ver_actividad', { p_grupo: g.id, p_actividad: act })).charla[0].borro, false)
  await assert.rejects(como(c, 'borrar_comentario', { p_id: uno.id }), /Solo podés borrar/); await como(b, 'borrar_comentario', { p_id: uno.id }); await como(a, 'borrar_comentario', { p_id: dos.id })
  await com(c, 'De nuevo'); await como(b, 'bloquear', { p_persona: c, p_si: true }); assert.deepEqual((await como(b, 'ver_actividad', { p_grupo: g.id, p_actividad: act })).charla.map((x: any) => x.texto), ['Gracias'], 'no se leen los comentarios de quien se bloqueó')
  await como(b, 'bloquear', { p_persona: a, p_si: true }); assert.ok(!(await muro(b)).entradas.some((x: any) => x.alias === 'Ana')); await assert.rejects(como(b, 'aplaudir', { p_actividad: act }), /No encontramos/); await como(b, 'bloquear', { p_persona: a, p_si: false })

  await como(a, 'actualizar_perfil', { p_cambios: { comparte: 'nadie' } }); assert.ok(!(await muro(c)).entradas.some((x: any) => x.alias === 'Ana'), 'quien no comparte no aparece'); await como(a, 'actualizar_perfil', { p_cambios: { comparte: 'grupos' } })
  await como(b, 'bloquear', { p_persona: c, p_si: false }); for (let n = 0; n < 16; n++) await cargar(b, 'yoga', 'medio', 10, -(n % 7))
  m = await muro(c); assert.equal(m.entradas.length, 15); assert.equal(m.hay_mas, true); const mas = await muro(c, 15); assert.equal(mas.entradas.length, 3); assert.equal(mas.hay_mas, false)
  assert.equal((await como(c, 'exportar_datos')).comentarios_en_grupos.length, 1)
  await como(a, 'borrar_actividad', { p_id: act }); assert.equal((await db.query<any>('select count(*)::int n from app.act_comentarios')).rows[0].n, 0)
})

test('aliento: a cualquiera de Gente, solo con las frases y una vez por día', async () => {
  const { db, como, persona } = await base(), [a, b, c] = [await persona('Ana'), await persona('Beto'), await persona('Caro')]
  assert.deepEqual((await db.query<any>('select app.alientos() f')).rows[0].f, ALIENTO, 'la pantalla y el servidor tienen las mismas frases')
  const al = (u: string, p: string, t = ALIENTO[0]) => como(u, 'alentar', { p_persona: p, p_texto: t })
  assert.equal(await como(a, 'puedo_escribir', { p_persona: b }), true); assert.equal((await como(a, 'gente', { p_busca: 'Beto', p_desde: 0 })).personas[0].alentar, true); assert.equal((await como(a, 'gente', { p_busca: 'Ana', p_desde: 0 })).personas[0].alentar, false)
  let ch = await como(a, 'charla', { p_persona: b }); assert.deepEqual([ch.puedo, ch.aliento, ch.ya_hoy], [false, true, false])
  await assert.rejects(al(a, b, 'Cualquier cosa'), /una de las frases/); await assert.rejects(como(a, 'enviar_mensaje', { p_persona: b, p_texto: 'Hola' }), /No podés/); await assert.rejects(al(a, a), /No podés/)
  ch = await al(a, b); assert.equal(ch.mensajes[0].texto, ALIENTO[0]); assert.equal(ch.ya_hoy, true); await assert.rejects(al(a, b, ALIENTO[1]), /Ya le mandaste/)
  assert.equal((await como(b, 'yo')).sin_leer ?? (await como(b, 'mensajes')).charlas[0].sin_leer, 1); await al(b, a, ALIENTO[1])
  await como(c, 'actualizar_perfil', { p_cambios: { acepta_mensajes: false } }); await assert.rejects(al(a, c), /No podés/); await assert.rejects(al(c, a), /No podés/)
  await como(c, 'actualizar_perfil', { p_cambios: { acepta_mensajes: true, visible: false, en_ranking: false } }); await assert.rejects(al(a, c), /No podés/, 'a quien eligió no aparecer no se le escribe')
  await al(c, a); await al(a, c, ALIENTO[2]); await como(b, 'bloquear', { p_persona: a, p_si: true }); await assert.rejects(al(a, b), /No podés/)
  const g = await como(a, 'crear_grupo', { p_nombre: 'Los tres', p_publico: false, p_tipo: 'grupo', p_color: 'indigo' }); await como(c, 'unirse_grupo', { p_codigo: g.codigo }); ch = await al(a, c, ALIENTO[3]); assert.equal(ch.puedo, true, 'en un grupo se escribe libre'); await como(a, 'enviar_mensaje', { p_persona: c, p_texto: 'Lo que quiera' })
})

test('calorías por día: suman igual que el total y se comparan a la misma altura', async () => {
  const { db, como, persona, cargar, hoy, dia } = await base(), u = await persona('Ana')
  await db.query(`update app.perfiles set creado = now() - interval '2 years' where id = $1`, [u])
  assert.deepEqual((await como(u, 'mis_calorias')).dias, [])
  await cargar(u, 'correr', 'medio', 30); await cargar(u, 'yoga', 'medio', 20); await cargar(u, 'correr', 'medio', 40, -1); await cargar(u, 'correr', 'medio', 25, -7)
  const m = await como(u, 'mis_calorias'), i = await como(u, 'inicio'), suma = (d: string) => m.dias.filter((x: any) => x.fecha >= d).reduce((s: number, x: any) => s + x.kcal, 0)
  assert.equal(m.hoy, hoy); assert.equal(suma(hoy), i.xp_hoy); assert.equal(suma(m.semana), i.xp_semana); assert.equal(m.antes.semana, i.xp_pasada); assert.equal(m.dias.at(-1).minutos, 50)
  assert.equal(m.antes.hoy, (await db.query<any>('select coalesce(sum(puntos),0)::int n from app.xp where usuario = $1 and fecha = $2', [u, dia(-1)])).rows[0].n); assert.equal(m.antes.anio, 0)
  assert.ok(m.dias.every((x: any) => x.fecha >= hoy.slice(0, 4) + '-01-01' || x.fecha >= m.semana))
})

test('deportes: los que se pedían se encuentran, también con otras palabras', async () => {
  const { como, persona } = await base(), cat = await como(await persona('Ana'), 'catalogo'), { buscarDeportes } = await import('../src/buscar')
  const halla = (q: string) => buscarDeportes(cat.deportes, q).map((d: any) => d.id)
  for (const [q, id] of [['tenis', 'tenis'], ['wake', 'wakeboard'], ['entrenamiento de futbol', 'futbol_entreno'], ['entrenamiento futbol', 'futbol_entreno'], ['judo', 'marciales'], ['running', 'correr'], ['gym', 'pesas'], ['kite', 'windsurf'], ['picado', 'futbol'], ['paddle', 'padel'], ['frontón', 'paleta'], ['Trekking', 'senderismo']]) assert.ok(halla(q).includes(id), q)
  assert.equal(halla('tenis')[0], 'tenis', 'primero lo que se llama así'); assert.equal(halla('futbol')[0], 'futbol'); assert.deepEqual(halla('zzz'), [])
  assert.ok(cat.deportes.every((d: any) => d.buscar), 'todos tienen con qué buscarlos')
  assert.match(readFileSync(new URL('../src/pantallas/Landing.tsx', import.meta.url), 'utf8'), new RegExp(`${cat.deportes.length} actividades`))
})
