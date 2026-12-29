import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { base } from './ayuda'

async function preparar() {
  const b = await base(), { db, hoy, dia } = b
  const l = -((new Date(hoy + 'T12:00:00Z').getUTCDay() + 6) % 7)
  const vieja = async (u: string, deporte: string, esfuerzo: string, minutos: number, n: number) => {
    await db.query('select app.insertar_actividad($1,$2,$3,$4,$5::date,$6,null,null,true)', [u, deporte, esfuerzo, minutos, dia(n), randomUUID()])
    await db.query('select app.recalcular($1,$2::date)', [u, dia(n)])
  }
  return { ...b, l, vieja }
}
const nuevo = (extra: Record<string, unknown> = {}) => ({ p_nombre: 'Los de siempre', p_publico: false, p_tipo: 'grupo', p_color: 'verde', ...extra })

test('un grupo sin modo sigue siendo de competencia, como los de antes', async () => {
  const { como, persona } = await preparar(), a = await persona('Ana'), b = await persona('Beto')
  const g = await como(a, 'crear_grupo', nuevo())
  assert.equal(g.modo, 'competencia')
  assert.equal((await como(a, 'mis_grupos')).mios[0].modo, 'competencia')
  await assert.rejects(como(b, 'cambiar_modo', { p_grupo: g.id, p_modo: 'equipo' }), /Solo quien está a cargo/)
  await assert.rejects(como(a, 'cambiar_modo', { p_grupo: g.id, p_modo: 'otro' }), /Elegí cómo/)
  await como(a, 'cambiar_modo', { p_grupo: g.id, p_modo: 'equipo' })
  assert.equal((await como(null, 'invitacion', { p_codigo: g.codigo })).modo, 'equipo')
  await assert.rejects(como(b, 'entre_todos', { p_grupo: g.id, p_periodo: 'semana' }), /No sos parte/)
  await assert.rejects(como(a, 'entre_todos', { p_grupo: g.id, p_periodo: 'siglo' }), /Período/)
})

test('quien recién entra a un grupo figura enseguida, aunque no haya cargado nada', async () => {
  const { como, persona } = await preparar(), a = await persona('Ana'), b = await persona('Beto')
  const g = await como(a, 'crear_grupo', nuevo())
  await como(b, 'unirse_grupo', { p_codigo: g.codigo })
  for (const modo of ['competencia', 'equipo']) {
    await como(a, 'cambiar_modo', { p_grupo: g.id, p_modo: modo })
    for (const quien of [a, b]) {
      const t = await como(quien, 'entre_todos', { p_grupo: g.id, p_periodo: 'semana' })
      assert.deepEqual(t.integrantes.map((x: any) => x.alias), ['Ana', 'Beto'], modo)
    }
  }
})

test('modo equipo: suma, promedios, objetivos y comparación, sin puestos', async () => {
  const { db, como, persona, cargar, vieja, l, dia } = await preparar()
  const a = await persona('Ana'), b = await persona('beto'), c = await persona('Caro')
  const g = await como(a, 'crear_grupo', nuevo({ p_modo: 'equipo' }))
  for (const u of [b, c]) await como(u, 'unirse_grupo', { p_codigo: g.codigo })
  await vieja(a, 'caminar', 'medio', 60, l - 7); await vieja(b, 'caminar', 'medio', 60, l - 7)
  const ra = await cargar(a, 'caminar', 'medio', 150), rb = await cargar(b, 'caminar', 'medio', 30)
  await como(b, 'aplaudir', { p_actividad: ra.actividad.id })
  await db.query(`insert into app.metas (usuario, periodo, inicio, tipo, objetivo, estrellas, cumplida) values ($1,'semana',$3::date,'dias',1,1,now()), ($2,'semana',$3::date,'dias',5,4,null)`, [a, b, dia(l)])
  const t = await como(a, 'entre_todos', { p_grupo: g.id, p_periodo: 'semana' })
  assert.deepEqual([t.modo, t.personas, t.ahora.activas, t.ahora.minutos, t.ahora.dias, t.ahora.oms, t.ahora.actividades], ['equipo', 3, 2, 180, 2, 1, 2])
  assert.equal(t.ahora.kcal, ra.actividad.xp + rb.actividad.xp, 'son las mismas calorías del ranking')
  assert.deepEqual([t.antes.minutos, t.antes.activas], [120, 2], 'lunes contra lunes: compara a la misma altura')
  assert.equal(t.ritmo, 10, '120 minutos entre 3 personas y 4 semanas')
  assert.deepEqual(t.metas, { puestas: 2, cumplidas: 1, personas: 1 })
  assert.equal(t.aplausos, 1); assert.equal(t.juntos, 0); assert.equal(t.semanas.length, 8)
  assert.deepEqual(t.semanas.slice(-2).map((x: any) => x.minutos), [120, 180])
  assert.deepEqual(t.integrantes.map((x: any) => [x.alias, x.dias]), [['Ana', 1], ['beto', 1], ['Caro', 0]], 'por orden alfabético')
  assert.equal(t.equipos, null)
  const clave = JSON.stringify(t); for (const x of ['puesto', 'peso', 'email', 'correo']) assert.ok(!clave.includes(`"${x}`), x)
  assert.equal((await como(a, 'entre_todos', { p_grupo: g.id, p_periodo: 'siempre' })).antes, null)
})

test('lo que se hace juntos cuenta una sola vez para el grupo', async () => {
  const { db, como, persona, cargar, hoy } = await preparar(), a = await persona('Ana'), b = await persona('Beto')
  const g = await como(a, 'crear_grupo', nuevo({ p_modo: 'equipo' })); await como(b, 'unirse_grupo', { p_codigo: g.codigo })
  const x = await cargar(a, 'padel', 'medio', 60), y = await cargar(b, 'padel', 'medio', 60)
  const p = (await db.query<{ id: string }>(`insert into app.partidos (codigo, deporte, fecha, creador) values ('JUNTOS99','padel',$1::date,$2) returning id`, [hoy, a])).rows[0].id
  await db.query('insert into app.partido_jugadores values ($1,$2,$3,true), ($1,$4,$5,true)', [p, a, x.actividad.id, b, y.actividad.id])
  assert.equal((await como(a, 'entre_todos', { p_grupo: g.id, p_periodo: 'semana' })).juntos, 1)
})

test('equipos que compiten: reparto parejo, promedio por persona y cambio de equipo', async () => {
  const { db, como, persona, cargar } = await preparar()
  const gente: string[] = []; for (const n of ['Ana', 'Beto', 'Caro', 'Dani', 'Eli']) gente.push(await persona(n))
  const [a, b, c, d, e] = gente
  await assert.rejects(como(a, 'crear_grupo', nuevo({ p_modo: 'equipos', p_equipos: ['Uno'] })), /entre 2 y 4/)
  await assert.rejects(como(a, 'crear_grupo', nuevo({ p_modo: 'equipos', p_equipos: ['Norte', ' norte '] })), /mismo nombre/)
  assert.equal((await como(a, 'mis_grupos')).mios.length, 0, 'si falla no queda un grupo a medias')
  const g = await como(a, 'crear_grupo', nuevo({ p_modo: 'equipos', p_equipos: ['Norte', 'Sur'] }))
  for (const u of [b, c, d, e]) await como(u, 'unirse_grupo', { p_codigo: g.codigo })
  const ver = (u = a, per = 'semana') => como(u, 'entre_todos', { p_grupo: g.id, p_periodo: per })
  let t = await ver(), por = (n: string) => t.equipos.find((x: any) => x.nombre === n)
  assert.deepEqual([por('Norte').personas, por('Sur').personas], [3, 2])
  assert.ok(por('Norte').mio); assert.ok(!por('Sur').mio)

  // Norte suma más en total, pero Sur se movió más por persona
  for (const u of [a, c, e]) await cargar(u, 'caminar', 'medio', 40)
  for (const u of [b, d]) await cargar(u, 'caminar', 'medio', 50)
  t = await ver()
  assert.ok(por('Norte').kcal > por('Sur').kcal); assert.ok(por('Sur').promedio > por('Norte').promedio)
  assert.deepEqual(t.equipos.map((x: any) => [x.nombre, x.puesto]), [['Sur', 1], ['Norte', 2]])
  assert.equal(t.ahora.kcal, por('Norte').kcal + por('Sur').kcal, 'y entre todos suman lo mismo')

  const sur = por('Sur').id, norte = por('Norte').id
  await assert.rejects(como(b, 'elegir_equipo', { p_grupo: g.id, p_usuario: a, p_equipo: sur }), /Solo quien está a cargo/)
  await assert.rejects(como(a, 'elegir_equipo', { p_grupo: g.id, p_usuario: a, p_equipo: randomUUID() }), /ya no existe/)
  await como(a, 'elegir_equipo', { p_grupo: g.id, p_usuario: b, p_equipo: norte })
  await como(c, 'elegir_equipo', { p_grupo: g.id, p_usuario: c, p_equipo: sur })
  t = await ver(); assert.deepEqual([por('Norte').personas, por('Sur').personas], [3, 2])

  // Cambia nombres, suma un equipo y después saca dos: nadie queda afuera
  await como(a, 'cambiar_modo', { p_grupo: g.id, p_modo: 'equipos', p_equipos: ['Norte', 'Sur', 'Oeste'] })
  await como(d, 'elegir_equipo', { p_grupo: g.id, p_usuario: d, p_equipo: (await ver()).equipos.find((x: any) => x.nombre === 'Oeste').id })
  await como(a, 'cambiar_modo', { p_grupo: g.id, p_modo: 'equipos', p_equipos: ['Norte', 'Sureños'] })
  t = await ver(); assert.equal(t.equipos.length, 2); assert.equal(por('Norte').personas + por('Sureños').personas, 5)
  assert.ok(t.integrantes.every((x: any) => x.equipo))
  const tv = await como(a, 'tv', { p_grupo: g.id }); assert.equal(tv.modo, 'equipos'); assert.equal(tv.equipos.length, 2); assert.equal(tv.conjunto.personas, 5)

  // Vuelve a competencia y nadie pierde nada
  await como(a, 'cambiar_modo', { p_grupo: g.id, p_modo: 'competencia' })
  assert.equal((await ver()).equipos, null)
  await assert.rejects(como(c, 'elegir_equipo', { p_grupo: g.id, p_usuario: c, p_equipo: norte }), /ya no existe/)

  // La copia de respaldo se lleva los equipos y vuelve a ponerlos
  await como(a, 'cambiar_modo', { p_grupo: g.id, p_modo: 'equipos', p_equipos: ['Norte', 'Sureños'] })
  const orden = (await db.query<{ o: string[] }>('select app.del_respaldo() o')).rows[0].o
  assert.ok(orden.indexOf('grupos') < orden.indexOf('bandos') && orden.indexOf('bandos') < orden.indexOf('grupo_miembros'))
})

test('la comunidad: todos los del ranking general, y nadie que haya elegido no estar', async () => {
  const { como, persona, cargar } = await preparar()
  const a = await persona('Ana'), b = await persona('Beto'), oculta = await persona('Oculta', { p_en_ranking: false })
  const x = await cargar(a, 'correr', 'medio', 30), y = await cargar(b, 'caminar', 'medio', 60); await cargar(oculta, 'correr', 'fuerte', 90)
  const t = await como(a, 'entre_todos', { p_grupo: null, p_periodo: 'mes' })
  assert.deepEqual([t.personas, t.ahora.minutos, t.ahora.kcal], [2, 90, x.actividad.xp + y.actividad.xp])
  assert.equal(t.integrantes, undefined, 'solo totales')
  assert.equal((await como(oculta, 'entre_todos', { p_grupo: null, p_periodo: 'mes' })).personas, 3, 'quien no está se suma solo en lo que ve')
})

test('ganar no da nada: quien va primero no recibe estrellas, insignias ni calorías por eso', async () => {
  const { db, como, persona, cargar } = await preparar(), a = await persona('Ana'), b = await persona('Beto')
  const g = await como(a, 'crear_grupo', nuevo({ p_modo: 'equipos', p_equipos: ['Norte', 'Sur'] })); await como(b, 'unirse_grupo', { p_codigo: g.codigo })
  const r = await cargar(a, 'caminar', 'medio', 60); await cargar(b, 'caminar', 'medio', 10)
  const y = await como(a, 'yo'); assert.equal(y.xp, r.actividad.xp)
  const n = (await db.query<{ n: number }>(`select count(*)::int n from app.insignias where nombre || detalle ~* 'primer (puesto|lugar)|ganaste|podio|campe'`)).rows[0].n
  assert.equal(n, 0)
})
