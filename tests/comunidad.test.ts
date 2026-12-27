import test from 'node:test'
import assert from 'node:assert/strict'
import { base } from './ayuda'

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
  await assert.rejects(como(a, 'actualizar_perfil', { p_cambios: { ropa: 'azul' } }), /"Azul" todavía no está desbloqueado/)
  await assert.rejects(como(a, 'actualizar_perfil', { p_cambios: { cuerpo: 'x' } }), /no válida/)
  await db.query(`insert into app.xp (usuario, fecha, puntos, motivo, clave) values ($1, now()::date, 2000, 'meta', 'prueba')`, [a])
  await db.query('select app.recalcular($1, now()::date)', [a])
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
  // quien no comparte nada abre la charla solo para alentar: vacía y sin texto libre; y si no quiere aparecer, ni eso
  const ajena = await como(x, 'charla', { p_persona: a }); assert.deepEqual([ajena.puedo, ajena.aliento, ajena.mensajes.length], [false, true, 0]); await assert.rejects(di(x, a), /No podés escribirle/)
  await como(a, 'actualizar_perfil', { p_cambios: { visible: false, en_ranking: false } }); await assert.rejects(como(x, 'charla', { p_persona: a }), /comparten/); await como(a, 'actualizar_perfil', { p_cambios: { visible: true, en_ranking: true } })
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
  const a = await persona('Jefa'), b = await persona('Otra')
  await db.query("update app.perfiles set creado = now() - interval '30 days' where id = $1", [a])
  const { codigo } = await como(a, 'conectar_reloj')
  const traer = (...l: any[]) => como(null, 'reloj', { p_codigo: codigo, p_actividades: JSON.stringify(l) })
  const corrida = { id: '1', tipo: 'running', fecha: hoy, segundos: 1800, velocidad: 2.4, intensidad: 'fuerte' }
  await assert.rejects(como(null, 'reloj', { p_codigo: 'x', p_actividades: '[]' }), /ya no está conectado/)
  assert.equal((await como(a, 'yo')).reloj, false, 'hasta que el conector no habla, no está conectado')
  assert.deepEqual(await traer(corrida, { id: '2', tipo: 'fishing', fecha: hoy, segundos: 5000 }), { cargadas: 1, salteadas: 1, desde: dia(-30) })
  assert.equal((await como(a, 'yo')).reloj, true)
  const h = await como(a, 'historial', { p_antes: null, p_limite: 5 })
  assert.deepEqual([h.length, h[0].deporte, h[0].minutos, h[0].esfuerzo], [1, 'correr', 30, 'r12030'])
  assert.equal(h[0].dato, 4.32, 'la distancia sale del reloj y manda sobre el pulso')
  assert.equal((await traer(corrida)).cargadas, 0)
  assert.equal((await como(a, 'comunidad')).reloj.length, 1)
  await como(a, 'borrar_actividad', { p_id: h[0].id })
  assert.equal((await traer(corrida)).cargadas, 0, 'lo borrado no vuelve')
  await cargar(a, 'padel', 'fuerte', 85)
  assert.equal((await traer({ id: '4', tipo: 'padel', fecha: hoy, segundos: 5400 })).cargadas, 0, 'ya estaba a mano')
  assert.equal((await traer({ id: '5', tipo: 'padel', fecha: dia(-1), segundos: 5400 })).cargadas, 1)
  assert.equal((await como(b, 'historial', { p_antes: null, p_limite: 5 })).length, 0, 'solo carga en la cuenta de su dueño')
})

test('reloj: cuenta desde el día de la inscripción, ni uno antes', async () => {
  const { db, como, persona, cargar, dia, hoy } = await base()
  const a = await persona('Ana')
  const { codigo } = await como(a, 'conectar_reloj'), rema = (n: number) => ({ id: 'd' + n, tipo: 'walking', fecha: dia(n), segundos: 3600, velocidad: 1.4 })
  const traer = (...l: any[]) => como(null, 'reloj', { p_codigo: codigo, p_actividades: JSON.stringify(l) })
  assert.deepEqual(await traer(rema(-1), rema(0), rema(1)), { cargadas: 1, salteadas: 2, desde: hoy })
  await db.query("update app.perfiles set creado = creado - interval '20 days' where id = $1", [a])
  assert.deepEqual(await traer(rema(-21), rema(-20), rema(-8)), { cargadas: 2, salteadas: 1, desde: dia(-20) }, 'también lo de hace más de una semana')
  await assert.rejects(cargar(a, 'caminar', 'o17160', 30, -8), /hasta 7 días/, 'a mano sigue el límite')
  const puntos = (await db.query<any>('select fecha::text f, puntos p from app.xp where usuario = $1 order by fecha', [a])).rows
  assert.deepEqual(puntos.map((x: any) => x.f), [dia(-20), dia(-8), hoy], 'cada una suma en su día')
  assert.ok(puntos.every((x: any) => x.p > 0))
})

test('reloj: la intensidad elige la opción, y donde no se puede saber queda la habitual', async () => {
  const { db, como, persona, hoy } = await base()
  const a = await persona('Ana'), { codigo } = await como(a, 'conectar_reloj')
  const casos: [string, string | null, object, string][] = [
    ['strength_training', 'fuerte', {}, 'o02055'], ['strength_training', 'suave', {}, 'o02054'], ['strength_training', null, {}, 'o02054'],
    ['elliptical', 'fuerte', {}, 'o02049'], ['hiit', 'fuerte', {}, 'o02214'], ['cycling', 'suave', {}, 'o01015'], ['running', 'fuerte', {}, 'o12145'],
    ['padel', 'fuerte', {}, 'o15500'], ['soccer', 'fuerte', {}, 'o15610'], ['tennis', 'suave', {}, 'o15680'], ['yoga', 'inventada', {}, 'o02150']]
  for (const [i, [tipo, intensidad, mas, espera]] of casos.entries()) {
    await como(null, 'reloj', { p_codigo: codigo, p_actividades: JSON.stringify([{ id: 'i' + i, tipo, fecha: hoy, segundos: 1800, intensidad, ...mas }]) })
    const { rows } = await db.query<any>('select esfuerzo, dato from app.actividades a join app.externas z on z.actividad = a.id where z.externo = $1', ['i' + i])
    assert.deepEqual([rows[0]?.esfuerzo, rows[0]?.dato], [espera, null], tipo + ' ' + intensidad)
  }
  await como(null, 'reloj', { p_codigo: codigo, p_actividades: JSON.stringify([{ id: 'w', tipo: 'indoor_cycling', fecha: hoy, segundos: 1800, vatios: 121.6, intensidad: 'suave' }]) })
  const w = (await db.query<any>("select dato::float d, esfuerzo e from app.actividades a join app.externas z on z.actividad = a.id where z.externo = 'w'")).rows[0]
  assert.equal(w.d, 122); assert.match(w.e, /^r/, 'con vatios, valen los vatios')
  // la opción que se elige por intensidad siempre va de menos a más
  const { rows } = await db.query<any>("select deporte, array_agg(met::float order by array_position('{suave,media,fuerte}'::text[], intensidad)) m from app.deporte_met where intensidad is not null group by 1")
  for (const r of rows) assert.deepEqual(r.m, [...r.m].sort((x: number, y: number) => x - y), r.deporte)
  assert.equal((await db.query<any>('select count(*)::int n from app.deporte_met where intensidad is not null')).rows[0].n, 26)
})

test('reloj: conectar de nuevo o desconectar apaga el código anterior', async () => {
  const { db, como, persona } = await base()
  const a = await persona('Ana'), pide = (c: string) => como(null, 'reloj', { p_codigo: c, p_actividades: '[]' })
  const uno = (await como(a, 'conectar_reloj')).codigo, dos = (await como(a, 'conectar_reloj')).codigo
  assert.match(dos, /^[0-9a-f]{64}$/)
  await assert.rejects(pide(uno), /ya no está conectado/)
  assert.ok((await como(null, 'reloj', { p_codigo: dos, p_actividades: null })).desde)
  assert.equal((await como(a, 'mi_reloj')).visto, null, 'preguntar la fecha no es señal de Garmin')
  assert.equal((await pide(dos)).cargadas, 0)
  const m = await como(a, 'mi_reloj'); assert.ok(m.visto); assert.equal(m.traidas, 0); assert.equal(m.ultima, null)
  assert.equal((await db.query<any>('select count(*)::int n from app.relojes where codigo_sha256 = $1', [dos])).rows[0].n, 0, 'el código no se guarda, solo su huella')
  await db.query("update app.perfiles set estado = 'suspendido' where id = $1", [a]); await assert.rejects(pide(dos), /ya no está conectado/)
  await db.query("update app.perfiles set estado = 'activo' where id = $1", [a])
  await como(a, 'desconectar_reloj'); await assert.rejects(pide(dos), /ya no está conectado/)
  assert.equal((await como(a, 'yo')).reloj, false)
  await assert.rejects(como(null, 'mi_reloj'), /denied|ingresar/)
})

test('resumen de la semana que terminó', async () => {
  const { db, como, persona, cargar } = await base()
  const a = await persona('Ana')
  const atras = (await db.query<any>(`select (app.hoy($1) - app.inicio_periodo('semana', app.hoy($1)) + 1)::int n`, [a])).rows[0].n
  await cargar(a, 'caminar', 'medio', 40, -atras)
  const r = await como(a, 'resumen_semana')
  assert.deepEqual([r.minutos, r.dias, r.deportes[0].id, r.por_dia[6], r.xp_anterior], [40, 1, 'caminar', 40, 0])
})
