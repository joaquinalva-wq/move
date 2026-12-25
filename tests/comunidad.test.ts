import test from 'node:test'
import assert from 'node:assert/strict'
import { base } from './ayuda'

const CLAVE = 'c'.repeat(40)
const grupo = async (como: any, a: string, ...otros: string[]) => {
  const g = await como(a, 'crear_grupo', { p_nombre: 'Los jueves', p_publico: false, p_tipo: 'grupo', p_color: 'indigo' })
  for (const o of otros) await como(o, 'unirse_grupo', { p_codigo: g.codigo })
  return g
}

test('atleta propio: la ropa se gana con el nivel', async () => {
  const { db, como, persona } = await base()
  const a = await persona('Ale')
  assert.equal((await como(a, 'yo')).cuerpo, null, 'hasta que elige, la web lo invita a armarlo')
  const y = await como(a, 'actualizar_perfil', { p_cambios: { cuerpo: 'b', pelo: 2, ropa: 'blanca' } })
  assert.deepEqual([y.cuerpo, y.pelo, y.ropa], ['b', 2, 'blanca'])
  await assert.rejects(como(a, 'actualizar_perfil', { p_cambios: { ropa: 'azul' } }), /se gana en el nivel "Explorador"/)
  await assert.rejects(como(a, 'actualizar_perfil', { p_cambios: { cuerpo: 'x' } }), /no válida/)
  await db.query(`insert into app.xp (usuario, fecha, puntos, motivo, clave) values ($1, now()::date, 2000, 'meta', 'prueba')`, [a])
  assert.equal((await como(a, 'actualizar_perfil', { p_cambios: { ropa: 'azul' } })).ropa, 'azul')
})

test('ligas: de a diez, parejas, y sin quien no quiso aparecer', async () => {
  const { como, persona, cargar } = await base()
  const gente: string[] = []
  for (let i = 0; i < 13; i++) gente.push(await persona('Liga' + i))
  const oculta = await persona('Oculta', { p_en_ranking: false })
  await cargar(gente[12], 'correr', 'fuerte', 60)
  const l = await como(gente[12], 'mi_liga')
  assert.equal(l.ligas, 2); assert.equal(l.yo.puesto, 1)
  const tam = await Promise.all([0, 12].map(async i => (await como(gente[i], 'mi_liga'))))
  assert.deepEqual(tam.map(t => t.personas).sort((x, y) => x - y), [3, 10])
  assert.equal((await como(oculta, 'mi_liga')).fuera, true)
  const tarde = await persona('Tarde')
  assert.equal((await como(tarde, 'mi_liga')).liga, 2, 'quien llega a mitad de semana entra en la última')
})

test('ranking: dice de qué puesto venía cada persona', async () => {
  const { db, como, persona, cargar, hoy } = await base()
  const [a, b] = [await persona('Ana'), await persona('Beto')]
  await cargar(a, 'caminar', 'medio', 30, -7); await cargar(b, 'correr', 'fuerte', 60, -7)
  await cargar(a, 'correr', 'fuerte', 90); await cargar(a, 'natacion', 'fuerte', 90, -1)
  const r = await como(a, 'ranking', { p_grupo: null, p_periodo: 'siempre', p_metrica: 'xp' })
  assert.deepEqual(r.filas.map((f: any) => [f.alias, f.puesto, f.antes]), [['Ana', 1, 2], ['Beto', 2, 1]])
  assert.ok(hoy && db)
})

test('desafío de la semana: lo gana el grupo y la insignia es solo para quien aportó', async () => {
  const { db, como, persona, cargar } = await base()
  const [a, b, c] = [await persona('Ana'), await persona('Beto'), await persona('Cora')]
  await grupo(como, a, b, c); await grupo(como, a, b)
  const semana = (await db.query<any>(`select app.inicio_periodo('semana', app.hoy($1))::text s`, [a])).rows[0].s
  assert.equal((await como(a, 'comunidad')).desafios.length, 2)
  // cuatro clases que rotan: con dos personas moviéndose, todas tienen un objetivo alcanzable
  const clases = await db.query<any>(`select app.desafio((select id from app.grupos limit 1), $1::date + 7 * n) d from generate_series(0, 3) n`, [semana])
  assert.deepEqual(clases.rows.map(r => r.d.clase).sort(), ['dias', 'minutos', 'personas', 'variedad'])
  // cada semana cae en una clase distinta: se fuerza el objetivo para probar el premio
  await db.exec(`create or replace function app.desafio(g uuid, s date) returns jsonb language sql stable as $$ select jsonb_build_object('clase','minutos','objetivo',60,'valor', v, 'cumplido', v >= 60, 'personas', 2)
    from (select coalesce(sum(a.minutos),0) v from app.actividades a join app.grupo_miembros gm on gm.usuario = a.usuario and gm.grupo = g where a.fecha between s and s + 6) z $$`)
  await cargar(a, 'caminar', 'medio', 30)
  assert.equal((await como(a, 'comunidad')).desafio_ganado, false)
  const r = await cargar(b, 'caminar', 'medio', 30)
  const xpA = (await como(a, 'yo')).xp
  for (let i = 0; i < 3; i++) assert.equal((await como(a, 'comunidad')).desafio_ganado, true)
  assert.equal((await como(a, 'yo')).xp, xpA, 'ganar el desafío no inventa calorías')
  const tiene = async (u: string) => (await db.query(`select 1 from app.insignias_ganadas where usuario = $1 and insignia = 'desafio1'`, [u])).rows.length
  assert.deepEqual([await tiene(a), await tiene(c)], [1, 0])
  assert.equal((await como(c, 'comunidad')).desafio_ganado, false, 'sin aportar no se gana')
  await como(b, 'borrar_actividad', { p_id: r.actividad.id })
  assert.equal((await como(a, 'comunidad')).desafio_ganado, false, 'si alguien borra, el desafío vuelve a estar en juego')
  assert.equal(await tiene(a), 1, 'la insignia ganada queda')
  await como(a, 'borrar_actividad', { p_id: (await como(a, 'historial', { p_antes: null, p_limite: 1 }))[0].id })
  assert.equal((await como(a, 'comunidad')).desafio_ganado, false)
  assert.equal((await como(a, 'yo')).xp, 0)
})

test('planes: quién los ve, cupo, sumarse y borrar', async () => {
  const { como, persona, dia } = await base()
  const [a, b, c, x] = [await persona('Ana'), await persona('Beto'), await persona('Cora'), await persona('Xime')]
  await grupo(como, a, b, c)
  const plan = (mas = {}) => ({ p_deporte: 'padel', p_fecha: dia(2), p_hora: '20:00', p_minutos: 90, p_zona: ' Palermo ', p_nota: '', p_cupo: 2, p_alcance: 'grupos', ...mas })
  const p = await como(a, 'crear_plan', plan())
  assert.deepEqual([p.zona, p.nota, p.voy, p.hora], ['Palermo', null, true, '20:00'])
  assert.equal((await como(b, 'planes')).planes.length, 1)
  assert.equal((await como(x, 'planes')).planes.length, 0, 'es para sus grupos')
  assert.equal((await como(x, 'ver_plan', { p_id: p.id })).zona, 'Palermo', 'con el enlace se abre, como una invitación')
  await como(a, 'bloquear', { p_persona: x, p_si: true })
  for (const f of ['ver_plan', 'sumarse_plan']) await assert.rejects(como(x, f, { p_id: p.id, ...(f === 'sumarse_plan' && { p_voy: true }) }), /ya no está/)
  await como(a, 'bloquear', { p_persona: x, p_si: false })
  assert.equal((await como(b, 'sumarse_plan', { p_id: p.id, p_voy: true })).gente.length, 1)
  await assert.rejects(como(c, 'sumarse_plan', { p_id: p.id, p_voy: true }), /cupo/)
  assert.equal((await como(b, 'sumarse_plan', { p_id: p.id, p_voy: false })).voy, false)
  await assert.rejects(como(b, 'borrar_plan', { p_id: p.id }), /Solo quien/)
  for (const [mal, dice] of [[{ p_zona: '' }, /zona/], [{ p_fecha: dia(-1) }, /día/], [{ p_hora: '25:00' }, /hora/], [{ p_deporte: 'x' }, /lista/]] as const)
    await assert.rejects(como(a, 'crear_plan', plan(mal)), dice)
  await como(a, 'crear_plan', plan({ p_alcance: 'todos' }))
  assert.equal((await como(x, 'planes')).planes.length, 1)
  await como(a, 'borrar_plan', { p_id: p.id })
  assert.equal((await como(b, 'comunidad')).planes.length, 1)
})

test('mensajes: solo entre conocidos, con bloqueo y sin insistir', async () => {
  const { como, persona, dia } = await base()
  const [a, b, x] = [await persona('Ana'), await persona('Beto'), await persona('Xime')]
  const di = (de: string, a: string, t = '¡Vamos!') => como(de, 'enviar_mensaje', { p_persona: a, p_texto: t })
  await assert.rejects(di(a, b), /No podés escribirle/)
  await grupo(como, a, b)
  assert.equal((await di(a, b)).mensajes[0].mio, true)
  assert.equal((await como(b, 'comunidad')).sin_leer, 1)
  assert.equal((await como(b, 'mensajes')).charlas[0].alias, 'Ana')
  await assert.rejects(como(x, 'charla', { p_persona: a }), /comparten/)
  assert.equal((await como(b, 'charla', { p_persona: a })).mensajes[0].texto, '¡Vamos!')
  assert.equal((await como(b, 'comunidad')).sin_leer, 0)
  assert.equal((await como(a, 'charla', { p_persona: b })).mensajes[0].leido, true)
  await assert.rejects(di(a, b, ' '), /280/); await assert.rejects(di(a, b, 'a'.repeat(281)), /280/)
  for (let i = 0; i < 9; i++) await di(a, b)
  await assert.rejects(di(a, b), /Esperá/)
  await di(b, a); await di(a, b)
  await como(b, 'actualizar_perfil', { p_cambios: { acepta_mensajes: false } })
  await assert.rejects(di(a, b), /No podés/)
  await como(b, 'actualizar_perfil', { p_cambios: { acepta_mensajes: true } })
  await como(b, 'bloquear', { p_persona: a, p_si: true })
  await assert.rejects(di(a, b), /No podés/)
  assert.equal((await como(a, 'mensajes')).charlas.length, 0)
  assert.equal((await como(b, 'mensajes')).bloqueadas.length, 1)
  await como(b, 'bloquear', { p_persona: a, p_si: false })
  // un plan abierto también presenta: quien se suma puede coordinar
  const p = await como(a, 'crear_plan', { p_deporte: 'correr', p_fecha: dia(1), p_hora: '07:00', p_minutos: 40, p_zona: 'Costanera', p_nota: null, p_cupo: null, p_alcance: 'todos' })
  await como(x, 'sumarse_plan', { p_id: p.id, p_voy: true })
  assert.equal((await di(x, a)).mensajes.length, 1)
  assert.equal((await como(a, 'exportar_datos')).mensajes.length, 13)
})

test('reloj: carga sola, sin duplicar lo manual ni revivir lo borrado', async () => {
  const { db, como, persona, cargar, hoy, dia } = await base()
  const a = await persona('Jefa')
  await db.query(`insert into app.ajustes (clave, valor) values ('recordatorio_sha256', encode(sha256($1::bytea), 'hex')) on conflict (clave) do update set valor = excluded.valor`, [Buffer.from(CLAVE)])
  const traer = (...l: any[]) => como(null, 'reloj', { p_clave: CLAVE, p_actividades: JSON.stringify(l) })
  const corrida = { id: '1', tipo: 'running', fecha: hoy, segundos: 1800, velocidad: 2.4 }
  await assert.rejects(como(null, 'reloj', { p_clave: 'x', p_actividades: '[]' }), /No autorizado/)
  await assert.rejects(traer(corrida), /administración/)
  await db.query('update app.perfiles set es_admin = true where id = $1', [a])
  assert.deepEqual(await traer(corrida, { id: '2', tipo: 'fishing', fecha: hoy, segundos: 5000 }, { id: '3', tipo: 'walking', fecha: dia(-20), segundos: 1800 }), { cargadas: 1, salteadas: 2 })
  const h = await como(a, 'historial', { p_antes: null, p_limite: 5 })
  assert.deepEqual([h.length, h[0].deporte, h[0].minutos, h[0].esfuerzo], [1, 'correr', 30, 'r12030'])
  assert.equal(h[0].dato, 4.32, 'la distancia sale del reloj')
  assert.equal((await traer(corrida)).cargadas, 0)
  assert.equal((await como(a, 'comunidad')).reloj.length, 1)
  await como(a, 'borrar_actividad', { p_id: h[0].id })
  assert.equal((await traer(corrida)).cargadas, 0, 'lo borrado no vuelve')
  await cargar(a, 'padel', 'fuerte', 85)
  assert.equal((await traer({ id: '4', tipo: 'padel', fecha: hoy, segundos: 5400 })).cargadas, 0, 'ya estaba a mano')
  assert.equal((await traer({ id: '5', tipo: 'padel', fecha: dia(-1), segundos: 5400 })).cargadas, 1)
})

test('resumen de la semana que terminó', async () => {
  const { db, como, persona, cargar } = await base()
  const a = await persona('Ana')
  const atras = (await db.query<any>(`select (app.hoy($1) - app.inicio_periodo('semana', app.hoy($1)) + 1)::int n`, [a])).rows[0].n
  await cargar(a, 'caminar', 'medio', 40, -atras)
  const r = await como(a, 'resumen_semana')
  assert.deepEqual([r.minutos, r.dias, r.deportes[0].id, r.por_dia[6], r.xp_anterior], [40, 1, 'caminar', 40, 0])
})
