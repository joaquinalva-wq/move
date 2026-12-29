import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { base } from './ayuda'

/** Lunes de esta semana y una forma de cargar en fechas viejas, que la app no permite. */
async function preparar() {
  const b = await base(), { db, hoy, dia } = b
  const l = -((new Date(hoy + 'T12:00:00Z').getUTCDay() + 6) % 7)
  const vieja = async (u: string, deporte: string, esfuerzo: string | null, minutos: number, n: number, dato: number | null = null) => {
    await db.query('select app.insertar_actividad($1,$2,$3,$4,$5::date,$6,null,$7,true)', [u, deporte, esfuerzo, minutos, dia(n), randomUUID(), dato])
    await db.query('select app.recalcular($1,$2::date)', [u, dia(n)])
  }
  return { ...b, l, vieja }
}

test('plan de cuatro semanas: parte de lo que hacés y nunca quita nada', async () => {
  const { db, como, persona, cargar, vieja, l, dia, hoy } = await preparar()
  const a = await persona('Ana')
  let p = await como(a, 'programa')
  assert.equal(p.programa, null)
  assert.deepEqual([p.propuesta.viene, p.propuesta.minutos, p.propuesta.fuerza], [0, [60, 90, 120, 150], [1, 1, 2, 2]])
  assert.equal(p.propuesta.inicio, l >= -2 ? dia(l) : dia(l + 7), 'desde el jueves arranca el lunes que viene')

  // Venía haciendo 80 por semana y un día de fuerza
  for (const s of [-14, -7]) { await vieja(a, 'caminar', 'medio', 80, l + s); await vieja(a, 'pesas', 'medio', 40, l + s + 2) }
  p = await como(a, 'programa')
  assert.equal(p.propuesta.viene, 80); assert.deepEqual(p.propuesta.minutos, [100, 120, 130, 150]); assert.deepEqual(p.propuesta.fuerza, [1, 2, 2, 2])

  const b = await persona('Beto'); await vieja(b, 'correr', 'medio', 100, l - 7) // intenso: vale 200
  assert.deepEqual((await como(b, 'programa')).propuesta.minutos, [220, 230, 250, 260])
  const c = await persona('Caro'); await vieja(c, 'correr', 'medio', 200, l - 7)
  assert.deepEqual((await como(c, 'programa')).propuesta.minutos, [300, 300, 300, 300], 'no se empuja más allá de 300')

  await assert.rejects(como(a, 'empezar_programa', { p_dias: 7 }), /entre 2 y 6/)
  p = await como(a, 'empezar_programa', { p_dias: 3 })
  assert.equal(p.programa.dias, 3); assert.equal(p.programa.semanas.length, 4)
  await como(a, 'empezar_programa', { p_dias: 4 })
  assert.equal((await como(a, 'inicio')).programa.dias, 4, 'empezar otro reemplaza al anterior')

  // Lo corremos para que hoy sea la última semana
  await db.query('update app.programas set inicio = $2::date where usuario = $1', [a, dia(l - 21)])
  assert.equal((await como(a, 'inicio')).programa.semana, 4)
  const kcal = (await como(a, 'yo')).xp, falta = (await como(a, 'mis_insignias')).find((i: any) => i.id === 'programa1')
  assert.deepEqual([falta.va, falta.de, falta.ganada], [0, 150, null])
  const r = await cargar(a, 'caminar', 'medio', 150)
  assert.ok(r.insignias.some((i: any) => i.id === 'programa1'))
  assert.equal((await como(a, 'yo')).xp - kcal, r.actividad.xp, 'el plan no suma calorías')
  await db.query('update app.programas set inicio = $2::date where usuario = $1', [a, dia(l - 28)])
  assert.equal((await como(a, 'inicio')).programa.semana, 5)
  await db.query('update app.programas set inicio = $2::date where usuario = $1', [a, dia(l - 35)])
  assert.equal((await como(a, 'inicio')).programa, null, 'a la semana de terminar deja de mostrarse')
  assert.ok((await como(a, 'exportar_datos')).programa.dias)
  await como(a, 'dejar_programa')
  assert.equal((await como(a, 'programa')).programa, null); assert.ok(hoy)
})

test('marcas propias: se avisan desde la tercera vez y el ritmo pide 20 minutos', async () => {
  const { como, persona, cargar } = await preparar()
  const a = await persona('Ana')
  assert.deepEqual(await como(a, 'marcas'), [])
  assert.deepEqual((await cargar(a, 'correr', null, 30, -3, undefined, 5)).marcas, [])
  assert.deepEqual((await cargar(a, 'correr', null, 40, -2, undefined, 6)).marcas, [], 'con una sola vez antes no se compara')
  const r = await cargar(a, 'correr', null, 35, -1, undefined, 6.5)
  assert.deepEqual(r.marcas.map((m: any) => m.clase), ['ritmo', 'distancia', 'kcal'])
  assert.deepEqual([r.marcas[1].valor, r.marcas[1].antes], [6.5, 6])
  assert.ok(!(await cargar(a, 'correr', null, 10, 0, undefined, 2.2)).marcas.length, 'un pique de 10 minutos no es récord de ritmo')
  const [m] = await como(a, 'marcas')
  assert.deepEqual([m.id, m.veces, m.marcas.tiempo.valor, m.marcas.distancia.valor], ['correr', 4, 40, 6.5])
})

test('destacados del grupo: el más constante y quien más mejoró contra sí mismo', async () => {
  const { como, persona, vieja, l } = await preparar()
  const [a, b, c] = [await persona('Ana'), await persona('Beto', { p_en_ranking: false }), await persona('Caro')]
  const g = await como(a, 'crear_grupo', { p_nombre: 'Los jueves', p_publico: false, p_tipo: 'colegio', p_color: 'indigo' })
  assert.equal(g.tipo, 'colegio')
  for (const u of [b, c]) await como(u, 'unirse_grupo', { p_codigo: g.codigo })
  assert.equal((await como(a, 'novedades', { p_grupo: g.id })).destacados, null, 'sin semana anterior no se inventa nada')
  for (const d of [-7, -6, -5, -4]) await vieja(a, 'caminar', 'medio', 20, l + d)
  await vieja(a, 'correr', 'fuerte', 100, l - 14); await vieja(a, 'correr', 'fuerte', 100, l - 21); await vieja(a, 'correr', 'fuerte', 200, l - 28)
  await vieja(b, 'caminar', 'medio', 20, l - 14); await vieja(b, 'caminar', 'medio', 20, l - 21); await vieja(b, 'caminar', 'medio', 60, l - 3)
  await vieja(c, 'caminar', 'medio', 300, l - 3)
  const d = (await como(b, 'novedades', { p_grupo: g.id })).destacados
  assert.deepEqual(d.constantes.map((x: any) => [x.alias, x.dias]), [['Ana', 4]])
  assert.deepEqual([d.mejoro.alias, d.mejoro.minutos, d.mejoro.antes, d.mejoro.soy_yo], ['Beto', 60, 10, true], 'Caro recién empieza: no hay con qué compararla')
  assert.ok(!JSON.stringify(d).match(/peso|kcal|mail/))
  const tv = await como(a, 'tv', { p_grupo: g.id })
  assert.ok(!JSON.stringify(tv).includes('Beto'), 'en la pantalla pública no aparece quien no quiso estar en el ranking general')
  await assert.rejects(como(await persona('Otro'), 'tv', { p_grupo: g.id }), /No sos parte/)
})

test('plan cargado juntos: quedan unidos sin volver a confirmar', async () => {
  const { como, persona, dia, hoy } = await preparar()
  const [a, b, c] = [await persona('Ana'), await persona('Beto'), await persona('Caro')]
  const p = await como(a, 'crear_plan', { p_deporte: 'padel', p_fecha: hoy, p_hora: '19:00', p_minutos: 90, p_zona: 'Palermo', p_nota: '', p_cupo: null, p_alcance: 'todos' })
  await como(b, 'sumarse_plan', { p_id: p.id, p_voy: true })
  const carga = (u: string, extra: any = {}) => como(u, 'cargar_actividad', { p_deporte: 'padel', p_esfuerzo: 'medio', p_minutos: 90, p_fecha: hoy, p_clave: randomUUID(), p_plan: p.id, ...extra })
  const clave = randomUUID()
  const espera = async (u: string) => (await como(u, 'comunidad')).por_cargar.map((x: any) => x.id)
  assert.deepEqual(await espera(b), [p.id], 'se le ofrece cargarlo'); assert.deepEqual(await espera(c), [], 'a quien no va, no')
  const uno = await carga(b, { p_clave: clave })
  assert.deepEqual(await espera(b), [])
  assert.equal(uno.actividad.juntos, false)
  await carga(b, { p_clave: clave }) // el mismo pedido dos veces, como en la cola sin conexión
  assert.equal((await como(b, 'ver_plan', { p_id: p.id })).hicieron, 1)
  const dos = await carga(a)
  assert.equal(dos.actividad.juntos, true); assert.ok(dos.insignias.some((i: any) => i.id === 'juntos1'))
  assert.equal(dos.ganado, dos.actividad.xp, 'juntos no suma calorías')
  assert.equal((await como(b, 'historial', { p_antes: null, p_limite: 1 }))[0].juntos, true)
  assert.ok((await como(b, 'inicio')).insignias.includes('juntos1'))
  const v = await como(a, 'ver_plan', { p_id: p.id }); assert.deepEqual([v.cargue, v.hicieron], [true, 2])
  // Quien no estaba en el plan, otro día, otro deporte o un plan que no existe: se carga igual, solo.
  for (const x of [await carga(c), await carga(a), await carga(b, { p_fecha: dia(-1) }), await carga(b, { p_deporte: 'tenis' }), await carga(b, { p_plan: randomUUID() })]) assert.equal(x.actividad.juntos, false)
  await como(a, 'borrar_plan', { p_id: p.id })
  assert.equal((await como(a, 'historial', { p_antes: null, p_limite: 9 })).filter((x: any) => x.juntos).length, 1, 'borrar el plan no toca lo hecho')
  await como(a, 'borrar_actividad', { p_id: dos.actividad.id })
  assert.equal((await como(b, 'historial', { p_antes: null, p_limite: 9 })).filter((x: any) => x.juntos).length, 0)
})

test('tu mes: totales, comparación y semanas sin contar dos veces', async () => {
  const { como, persona, cargar, vieja, hoy } = await preparar()
  const a = await persona('Ana'), n = Number(hoy.slice(8)) // hoy - n = último día del mes anterior
  assert.equal((await como(a, 'resumen_mes')).actividades, 0)
  await vieja(a, 'caminar', 'medio', 60, -n); await vieja(a, 'padel', 'medio', 90, -n - 3); await vieja(a, 'caminar', 'medio', 30, -n - 45)
  await cargar(a, 'yoga', 'suave', 30)
  const m = await como(a, 'resumen_mes')
  assert.deepEqual([m.minutos, m.actividades, m.dias, m.variedad, m.en_curso, m.hay_antes], [150, 2, 2, 2, false, true])
  assert.deepEqual(m.nuevos, ['Pádel']); assert.equal(m.por_dia.length, Number(m.fin.slice(8))); assert.equal(m.por_dia.at(-1), 60)
  assert.equal(m.deportes[0].nombre, 'Pádel')
  const e = await como(a, 'resumen_mes', { p_mes: hoy })
  assert.deepEqual([e.en_curso, e.minutos], [true, 30])
  assert.equal((await como(a, 'resumen_mes', { p_mes: '2999-01-01' })).inicio, e.inicio, 'un mes que no llegó muestra el actual')
  const i = await como(a, 'mis_insignias')
  assert.equal(i.length, 21); assert.ok(i[0].ganada); assert.deepEqual([i.find((x: any) => x.id === 'variado5').va, i.find((x: any) => x.id === 'horas10').va], [3, 3])
})

test('panel de la organización: solo quien la creó, solo totales, nunca de menos de cinco', async () => {
  const { db, como, persona, cargar } = await preparar()
  const jefa = await persona('Jefa'), gente = [jefa]
  const g = await como(jefa, 'crear_grupo', { p_nombre: 'Mi colegio', p_publico: false, p_tipo: 'colegio', p_color: 'indigo' })
  for (let i = 0; i < 5; i++) { const u = await persona('Persona' + i); await como(u, 'unirse_grupo', { p_codigo: g.codigo }); gente.push(u) }
  for (const u of gente.slice(0, 4)) await cargar(u, 'caminar', 'medio', 160)
  await cargar(gente[0], 'padel', 'medio', 60)
  let p = await como(jefa, 'panel_grupo', { p_grupo: g.id }), s = p.semanas.at(-1)
  assert.deepEqual([p.personas, p.activas, s.activas, s.promedio, s.llegan, p.dias, p.deportes.length], [6, 4, 4, null, null, null, 0])
  await cargar(gente[4], 'caminar', 'medio', 20)
  p = await como(jefa, 'panel_grupo', { p_grupo: g.id }); s = p.semanas.at(-1)
  assert.deepEqual([s.activas, s.promedio, s.llegan, p.deportes.map((d: any) => d.nombre)], [5, 144, 4, ['Caminar']], 'pádel lo hizo una sola persona: no se nombra')
  assert.ok(!/Persona|Jefa|kcal|peso/.test(JSON.stringify(p)), 'sin nombres ni datos personales')
  assert.equal(p.dias.reduce((x: number, y: number) => x + y), 720)
  // Un grupo armado un domingo a la noche cuenta en esa semana, aunque en hora universal ya sea lunes.
  const noche = `((app.inicio_periodo('semana', app.hoy('${jefa}')) + 6 + time '23:30') at time zone (select zona from app.perfiles where id = '${jefa}'))`
  await db.exec(`update app.grupos set creado = ${noche} where id = '${g.id}'; update app.grupo_miembros set desde = ${noche} where grupo = '${g.id}'`)
  assert.deepEqual((await como(jefa, 'panel_grupo', { p_grupo: g.id })).semanas, p.semanas)
  await assert.rejects(como(gente[1], 'panel_grupo', { p_grupo: g.id }), /solo para quienes están a cargo/)
  // La copia diaria incluye los planes de cuatro semanas
  await como(jefa, 'empezar_programa', { p_dias: 3 })
  assert.ok((await db.query<any>('select app.del_respaldo() x')).rows[0].x.includes('programas'))
})
