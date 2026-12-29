import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { base } from './ayuda'

const CLAVE = 'c'.repeat(64), D = (n: string) => 'https://fcm.googleapis.com/fcm/send/' + n
const nuevo = (p_nombre: string, p_hora: string | null = null, p_minutos: number | null = null, p_id: string | null = null) => ({ p_id, p_nombre, p_minutos, p_hora })
/** Una zona donde ahora es la hora pedida: así la prueba da igual a cualquier hora del día. */
const zonaA = (h: number) => { const d = ((h - new Date().getUTCHours() + 36) % 24) - 12; return 'Etc/GMT' + (d > 0 ? '-' + d : '+' + -d) }

test('hábitos: anotarlos, tildarlos, cambiarlos y dejarlos, sin tocar las calorías', async () => {
  const { db, como, persona, dia, hoy } = await base()
  const a = await persona('Ana'), b = await persona('Beto')
  const ver = async (u = a) => como(u, 'mis_habitos')
  assert.deepEqual(await ver(), { hoy, lista: [], dejados: [] }); assert.deepEqual((await como(a, 'inicio')).habitos.lista, [], 'sin hábitos no pasa nada')

  const flex = await como(a, 'guardar_habito', nuevo('  27 flexiones   de brazos ', '08:30')), leer = await como(a, 'guardar_habito', nuevo('Leer 2 páginas', null, 25))
  let l = (await ver()).lista
  assert.deepEqual(l.map((x: any) => [x.nombre, x.hora, x.minutos, x.dias, x.hoy]), [['27 flexiones de brazos', '08:30', null, 0, false], ['Leer 2 páginas', null, 25, 0, false]])
  for (const [p, e] of [[nuevo('x'), /hasta 60/], [nuevo('x'.repeat(61)), /hasta 60/], [nuevo('leer 2 PÁGINAS'), /ya está en tu lista/], [nuevo('Nada', '25:00'), /hora/], [nuevo('Nada', null, 90), /5 a 60/], [nuevo('Nada', null, null, '00000000-0000-0000-0000-000000000000'), /ya no está/]] as const)
    await assert.rejects(como(a, 'guardar_habito', p), e)

  // Tildar: hoy o ayer, una vez por día, y se puede destildar
  const til = (id: string, f: string | null = null, si = true, u = a) => como(u, 'tildar_habito', { p_id: id, p_fecha: f, p_si: si })
  assert.deepEqual(await til(flex), { dias: 1, llego: false }); assert.equal((await til(flex)).dias, 1, 'dos toques son un día')
  assert.equal((await til(flex, null, false)).dias, 0); assert.equal((await til(flex)).dias, 1)
  await assert.rejects(til(flex, dia(-1)), /todavía no tenías/); await assert.rejects(til(flex, dia(1)), /hoy o el de ayer/)
  await db.query('update app.habitos set desde = $1', [dia(-90)])
  assert.equal((await til(flex, dia(-1))).dias, 2); await assert.rejects(til(flex, dia(-2)), /hoy o el de ayer/)
  await assert.rejects(til(flex, null, true, b), /ya no está/); assert.deepEqual((await ver(b)).lista, [], 'nadie ve los hábitos de otra persona')
  l = (await como(a, 'inicio')).habitos.lista; assert.deepEqual([l[0].hoy, l[0].ultimos], [true, [dia(-1), hoy]])
  const y = await como(a, 'yo'); assert.equal(y.xp, 0); assert.equal((await db.query('select 1 from app.xp')).rows.length, 0, 'un hábito no suma calorías')

  // Cambiarlo conserva lo hecho; dejarlo lo guarda aparte; retomarlo sigue donde estaba; el que nunca se tildó se borra
  await como(a, 'guardar_habito', nuevo('30 flexiones', null, null, flex)); assert.deepEqual((await ver()).lista.map((x: any) => [x.nombre, x.hora, x.dias])[0], ['30 flexiones', null, 2])
  await como(b, 'dejar_habito', { p_id: flex, p_dejar: true }); assert.equal((await ver()).lista.length, 2)
  for (const id of [flex, leer]) await como(a, 'dejar_habito', { p_id: id, p_dejar: true })
  assert.deepEqual([(await ver()).lista, (await ver()).dejados.map((x: any) => [x.nombre, x.dias])], [[], [['30 flexiones', 2]]])
  await assert.rejects(til(flex), /ya no está/)
  await como(a, 'dejar_habito', { p_id: flex, p_dejar: false }); assert.equal((await ver()).lista[0].dias, 2)
  for (let i = 0; i < 7; i++) await como(a, 'guardar_habito', nuevo('Hábito ' + i))
  await assert.rejects(como(a, 'guardar_habito', nuevo('Uno más')), /Ya tenés 8/)

  const e = await como(a, 'exportar_datos'); assert.equal(e.habitos.length, 8); assert.deepEqual(e.habitos[0].dias, [dia(-1), hoy])
  assert.ok(!/flexiones/.test(JSON.stringify(await como(b, 'gente', { p_buscar: null, p_desde: 0 }).catch(() => ''))))
  await como(a, 'borrar_cuenta', { p_alias: 'Ana' }); assert.equal((await db.query('select 1 from app.habitos')).rows.length, 0)
})

test('hábitos: a los 21 días desbloquea un lugar y a los 66, otra insignia; saltear un día no borra nada', async () => {
  const { db, como, persona, dia } = await base()
  const a = await persona('Ana'), llenar = async (nombre: string, n: number) => {
    const id = await como(a, 'guardar_habito', nuevo(nombre)); await db.query('update app.habitos set desde = $2 where id = $1', [id, dia(-200)])
    // Día por medio: son días tildados, no seguidos
    await db.query('insert into app.habito_dias select $1, $2::date - 2 * i from generate_series(1, $3::int) i', [id, dia(0), n]); return id
  }
  const uno = await llenar('Leer', 20), til = (id: string, si = true) => como(a, 'tildar_habito', { p_id: id, p_fecha: null, p_si: si })
  assert.equal((await como(a, 'premios')).cuenta.habitos, 0); assert.deepEqual(await til(uno), { dias: 21, llego: true })
  assert.deepEqual((await como(a, 'yo')).nuevos, [{ id: 'fondo:jacaranda', tipo: 'fondo', valor: 'jacaranda', nombre: 'Jacarandá', regla: 'habitos' }])
  assert.equal((await til(uno)).llego, false, 'se festeja una sola vez'); assert.equal((await como(a, 'yo')).etapa, 0, 'el nivel sigue saliendo del movimiento')
  await til(uno, false); assert.deepEqual((await como(a, 'yo')).nuevos, [], 'destildar deshace lo que todavía no se anunció')
  await til(uno); await como(a, 'premios_vistos'); await til(uno, false)
  assert.equal((await como(a, 'actualizar_perfil', { p_cambios: { fondo: 'jacaranda' } })).fondo, 'jacaranda', 'lo ganado no se pierde'); await til(uno)
  await assert.rejects(como(a, 'actualizar_perfil', { p_cambios: { fondo: 'amanecer' } }), /todavía no está desbloquead/)
  const dos = await llenar('Flexiones', 65); assert.deepEqual(await til(dos), { dias: 66, llego: true })
  assert.deepEqual((await como(a, 'yo')).nuevos.map((x: any) => x.valor), ['amanecer'])
  const i = (await como(a, 'mis_insignias')).filter((x: any) => x.id.startsWith('habito')); assert.deepEqual(i.map((x: any) => [x.id, !!x.ganada, x.va, x.de]), [['habito21', true, 21, 21], ['habito66', true, 66, 66]])
  await como(a, 'dejar_habito', { p_id: uno, p_dejar: true }); assert.equal((await como(a, 'premios')).cuenta.habitos, 2, 'dejar un hábito no borra lo que se logró')
})

test('hábitos: el recordatorio llega a la hora elegida, uno solo, y nunca si ya está tildado', async () => {
  const { db, como, persona } = await base()
  await db.query(`insert into app.ajustes values ('recordatorio_sha256', $1)`, [createHash('sha256').update(CLAVE).digest('hex')])
  // A las 22 los demás avisos ya no salen: este sí, porque la hora la eligió la persona
  const a = await persona('Ana', { p_zona: zonaA(22) }), b = await persona('Beto', { p_zona: zonaA(22) })
  for (const [u, n] of [[a, 'ana'], [b, 'beto']]) { await como(u, 'avisar_alta', { p_endpoint: D(n), p_hora: 9 }); await como(u, 'actualizar_perfil', { p_cambios: { avisa: [] } }) }
  const pedir = () => como<string[]>(null, 'avisos', { p_clave: CLAVE, p_vencidos: [], p_limite: 300 }), ver = () => como(null, 'aviso_para', { p_endpoint: D('ana') })
  const flex = await como(a, 'guardar_habito', nuevo('27 flexiones', '22:00')), leer = await como(a, 'guardar_habito', nuevo('Leer 2 páginas', '21:00')); await como(a, 'guardar_habito', nuevo('Tomar agua')); await como(a, 'guardar_habito', nuevo('Dormir', '23:30'))
  assert.deepEqual(await pedir(), [], 'si la hora ya pasó cuando se anota, empieza mañana')
  const manana = () => db.exec(`delete from app.avisados where tipo = 'habito'`)
  await manana(); assert.deepEqual(await pedir(), [D('ana')]); assert.deepEqual(await pedir(), [], 'una vez por día')
  assert.deepEqual(await ver(), { que: ['Leer 2 páginas', '27 flexiones'], dias: 0, con: null, ir: 'habitos', tipo: 'habito' }); assert.equal(await ver(), null)
  await manana(); await como(a, 'tildar_habito', { p_id: leer, p_fecha: null, p_si: true }); await pedir(); assert.deepEqual((await ver()).que, ['27 flexiones'], 'lo que ya se hizo no se recuerda')
  await manana(); await como(a, 'dejar_habito', { p_id: flex, p_dejar: true }); assert.deepEqual(await pedir(), [], 'lo que se dejó, tampoco')
})
