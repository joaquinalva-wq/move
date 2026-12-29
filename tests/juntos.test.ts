import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { base } from './ayuda'

const CLAVE = 'c'.repeat(64), D = (n: string) => 'https://fcm.googleapis.com/fcm/send/' + n
const DE_DIA = (() => { const d = ((13 - new Date().getUTCHours() + 36) % 24) - 12; return 'Etc/GMT' + (d > 0 ? '-' + d : '+' + -d) })()
async function conAvisos(db: any, como: any, ...gente: string[]) {
  await db.query(`insert into app.ajustes values ('recordatorio_sha256', $1)`, [createHash('sha256').update(CLAVE).digest('hex')])
  for (const u of gente) { await db.query('update app.perfiles set zona = $2 where id = $1', [u, DE_DIA]); await como(u, 'avisar_alta', { p_endpoint: D('cel-' + u), p_hora: 9 }) }
  return async (u: string) => { await como(null, 'avisos', { p_clave: CLAVE, p_vencidos: [], p_limite: 100 }); const m = await como(null, 'aviso_para', { p_endpoint: D('cel-' + u) }); await db.exec('delete from app.avisados where tipo = \'hora\''); return m }
}
async function mundo(...n: string[]) {
  const b = await base(), g: string[] = []
  for (const x of n) g.push(await b.persona(x))
  const grupo = async (duenio: string, nombre: string, resto: string[], publico = false) => {
    const x = await b.como(duenio, 'crear_grupo', { p_nombre: nombre, p_publico: publico, p_tipo: 'grupo', p_color: 'indigo' })
    for (const u of resto) await b.como(u, 'unirse_grupo', { p_codigo: x.codigo })
    return x
  }
  const mio = async (u: string, id: string) => (await b.como(u, 'mis_grupos')).mios.find((x: any) => x.id === id)
  return { ...b, g, grupo, mio }
}

test('bienvenida: quien está a cargo ve quién se sumó, saluda una vez y le llega el mensaje', async () => {
  const { db, como, g: [ana, beto, caro, dani], grupo, mio } = await mundo('Ana', 'Beto', 'Caro', 'Dani')
  const ver = await conAvisos(db, como, ana, beto), x = await grupo(ana, 'Los Pumas', [beto, caro])
  assert.deepEqual((await mio(ana, x.id)).nuevos.map((z: any) => [z.alias, z.nombre, z.puedo]).sort(), [['Beto', 'Los Pumas', true], ['Caro', 'Los Pumas', true]])
  assert.deepEqual((await mio(beto, x.id)).nuevos, [], 'solo quien está a cargo'); assert.equal((await como(ana, 'inicio')).recien.length, 2)
  assert.equal((await mio(ana, x.id)).nuevos[0].peso_kg, undefined)

  assert.equal(await ver(ana), null, 'espera un minuto, por si son varios')
  await db.exec(`update app.grupo_miembros set desde = now() - interval '5 minutes'`); await db.query(`update app.grupo_miembros set desde = now() - interval '4 minutes' where usuario = $1`, [caro])
  assert.deepEqual(await ver(ana), { que: 'sumo', quien: 'Caro', mas: 1, grupo: 'Los Pumas', ir: 'grupo/' + x.id, tipo: 'grupo' }); assert.equal(await ver(ana), null, 'una sola vez')
  assert.equal(await ver(beto), null)

  await assert.rejects(como(beto, 'saludar', { p_grupo: x.id, p_usuario: caro, p_texto: 'Hola' }), /a cargo/)
  await como(ana, 'saludar', { p_grupo: x.id, p_usuario: beto, p_texto: '¡Qué bueno que te sumaste!' })
  assert.equal((await como(beto, 'charla', { p_persona: ana })).mensajes.at(-1).texto, '¡Qué bueno que te sumaste!')
  await assert.rejects(como(ana, 'saludar', { p_grupo: x.id, p_usuario: beto, p_texto: 'Otra' }), /Ya le dieron/)
  await como(ana, 'saludar', { p_grupo: x.id, p_usuario: caro, p_texto: null }); assert.deepEqual((await mio(ana, x.id)).nuevos, [])
  // Con los mensajes apagados se ve que entró, sin botón de saludar
  await como(dani, 'actualizar_perfil', { p_cambios: { acepta_mensajes: false } }); await como(dani, 'unirse_grupo', { p_codigo: x.codigo })
  assert.equal((await mio(ana, x.id)).nuevos[0].puedo, false)
})

test('a cargo: ayuda a llevar el grupo, pero solo quien lo creó nombra y saca a los demás a cargo', async () => {
  const { db, como, g: [ana, beto, caro, dani], grupo, mio } = await mundo('Ana', 'Beto', 'Caro', 'Dani'), x = await grupo(ana, 'Quinto A', [beto, caro, dani])
  const poner = (q: string, a: string, si = true) => como(q, 'poner_a_cargo', { p_grupo: x.id, p_usuario: a, p_si: si })
  await assert.rejects(poner(beto, beto), /Solo quien creó/); await assert.rejects(como(beto, 'cambiar_modo', { p_grupo: x.id, p_modo: 'equipo' }), /a cargo/); await assert.rejects(como(beto, 'panel_grupo', { p_grupo: x.id }), /a cargo/)
  await poner(ana, beto); await poner(ana, caro); await assert.rejects(poner(ana, ana), /Vos ya/)
  const m = await mio(beto, x.id); assert.deepEqual([m.a_cargo, m.soy_duenio], [true, false]); assert.equal(m.nuevos.length, 2)
  assert.deepEqual((await como(dani, 'entre_todos', { p_grupo: x.id, p_periodo: 'semana' })).integrantes.map((z: any) => [z.alias, z.cargo]), [['Ana', 'creo'], ['Beto', 'ayuda'], ['Caro', 'ayuda'], ['Dani', null]])
  await como(beto, 'cambiar_modo', { p_grupo: x.id, p_modo: 'equipo' }); assert.equal((await como(beto, 'panel_grupo', { p_grupo: x.id })).nombre, 'Quinto A')
  await assert.rejects(como(beto, 'quitar_de_grupo', { p_grupo: x.id, p_usuario: ana }), /solo lo puede sacar/); await assert.rejects(como(beto, 'quitar_de_grupo', { p_grupo: x.id, p_usuario: caro }), /solo lo puede sacar/)
  await como(beto, 'quitar_de_grupo', { p_grupo: x.id, p_usuario: dani }); await poner(ana, caro, false); assert.equal((await mio(caro, x.id)).a_cargo, false)
  // Si se va quien lo creó, sigue alguien a cargo aunque haya entrado después
  await db.query(`update app.grupo_miembros set desde = now() + case when usuario = $1 then interval '1 hour' else interval '0' end`, [beto])
  await como(ana, 'quitar_de_grupo', { p_grupo: x.id, p_usuario: ana }); assert.equal((await mio(beto, x.id)).soy_duenio, true)
})

test('planes que se repiten: cuatro por delante, siguen solos, se va siempre o una vez, y se cortan', async () => {
  const { db, como, g: [ana, beto, caro], grupo, dia, hoy } = await mundo('Ana', 'Beto', 'Caro'); await grupo(ana, 'Fútbol', [beto, caro])
  const p = await como(ana, 'crear_plan', { p_deporte: 'futbol', p_fecha: dia(1), p_hora: '21:00', p_minutos: 60, p_zona: 'Palermo', p_nota: null, p_cupo: 2, p_alcance: 'grupos' })
  await assert.rejects(como(beto, 'repetir_plan', { p_id: p.id }), /Solo quien armó/); assert.equal(p.serie, null)
  const s = await como(ana, 'repetir_plan', { p_id: p.id }); assert.deepEqual([s.serie.sigue, s.serie.siempre, s.id], [true, false, p.id]); await assert.rejects(como(ana, 'repetir_plan', { p_id: p.id }), /ya se repite/)
  const lista = async (u: string) => (await como(u, 'planes')).planes
  assert.deepEqual((await lista(beto)).map((x: any) => x.fecha), [dia(1), dia(8), dia(15)]); assert.equal((await como(beto, 'comunidad')).planes.length, 1, 'en el inicio, solo la próxima')
  // Una vez, o siempre. El cupo se respeta fecha por fecha
  const l = await lista(ana); await como(caro, 'sumarse_plan', { p_id: l[1].id, p_voy: true })
  const v = await como(beto, 'ir_siempre', { p_id: p.id, p_voy: true }); assert.deepEqual([v.voy, v.serie.siempre], [true, true])
  assert.deepEqual((await lista(ana)).map((x: any) => x.gente.map((z: any) => z.alias).join()), ['Beto', 'Caro', 'Beto'])
  // Pasan dos semanas: aparecen las que faltan, con quien va siempre
  await db.exec(`update app.planes set fecha = fecha - 14; update app.series set ultima = ultima - 14, hasta = hasta - 14`); await como(caro, 'comunidad')
  let t = (await lista(ana)).filter((x: any) => x.fecha >= hoy); assert.deepEqual(t.map((x: any) => [x.fecha, x.gente.map((z: any) => z.alias).join()]), [[dia(1), 'Beto'], [dia(8), 'Beto'], [dia(15), 'Beto']])
  await como(beto, 'ir_siempre', { p_id: t[1].id, p_voy: false }); assert.ok((await lista(ana)).filter((x: any) => x.fecha >= hoy).every((x: any) => !x.gente.length))
  // Cortar desde el segundo: ese queda, los de después no, y no vuelven a aparecer
  await assert.rejects(como(beto, 'cortar_plan', { p_id: t[1].id, p_este: false }), /Solo quien armó/); await como(ana, 'cortar_plan', { p_id: t[1].id, p_este: false }); await como(ana, 'comunidad')
  t = (await lista(ana)).filter((x: any) => x.fecha >= hoy); assert.deepEqual(t.map((x: any) => [x.fecha, x.serie.sigue]), [[dia(1), true], [dia(8), false]])
  await como(ana, 'cortar_plan', { p_id: t[0].id, p_este: true }); assert.equal((await lista(ana)).filter((x: any) => x.fecha >= hoy).length, 0)
})

test('planes que se repiten: una serie avisa una sola vez', async () => {
  const { db, como, g: [ana, beto], grupo, dia } = await mundo('Ana', 'Beto'); const ver = await conAvisos(db, como, ana, beto); await grupo(ana, 'Fútbol', [beto]); await db.exec('update app.grupo_miembros set saludo = now()')
  const p = await como(ana, 'crear_plan', { p_deporte: 'futbol', p_fecha: dia(2), p_hora: '21:00', p_minutos: 60, p_zona: 'Palermo', p_nota: null, p_cupo: null, p_alcance: 'grupos' }); await como(ana, 'repetir_plan', { p_id: p.id })
  await db.exec(`update app.planes set creado = now() - interval '30 minutes'`)
  assert.equal((await ver(beto)).ir, 'plan/' + p.id); await db.exec(`update app.avisados set creado = creado - interval '21 hours'; update app.series set creado = creado - interval '21 hours'`); assert.equal(await ver(beto), null, 'las fechas que aparecen solas no avisan')
  await como(beto, 'ir_siempre', { p_id: p.id, p_voy: true }); assert.equal((await ver(ana)).ir, 'plan/' + p.id); assert.equal(await ver(ana), null)
})

test('desafío entre grupos: se propone, se acepta y se compara por persona, con la gente de ese día', async () => {
  const { db, como, g: [ana, beto, caro, dani, eva, fede], grupo, cargar, hoy, dia } = await mundo('Ana', 'Beto', 'Caro', 'Dani', 'Eva', 'Fede')
  const ver = await conAvisos(db, como, caro), a = await grupo(ana, 'Pumas', [beto]), b = await grupo(caro, 'Teros', [dani, eva], true), solo = await grupo(fede, 'Solo', []); await db.exec('update app.grupo_miembros set saludo = now()')
  await assert.rejects(como(beto, 'proponer_duelo', { p_grupo: a.id, p_contra: b.id }), /a cargo/); await assert.rejects(como(fede, 'proponer_duelo', { p_grupo: solo.id, p_contra: b.id }), /al menos 2/)
  await assert.rejects(como(caro, 'proponer_duelo', { p_grupo: b.id, p_contra: a.id }), /no está disponible/, 'uno privado no se puede desafiar directo')
  let d = await como(ana, 'duelo', { p_grupo: a.id }); assert.deepEqual(d.rivales.map((x: any) => x.nombre), ['Teros']); assert.equal((await como(beto, 'duelo', { p_grupo: a.id })).rivales, null)
  d = await como(ana, 'proponer_duelo', { p_grupo: a.id, p_contra: b.id }); assert.equal(d.propusimos.ellos.nombre, 'Teros'); assert.equal(d.actual, null)
  assert.deepEqual((await como(dani, 'duelo', { p_grupo: b.id })).nos, [], 'lo contesta quien está a cargo')
  await db.exec(`update app.duelos set creado = now() - interval '5 minutes'`); const av = await ver(caro); assert.deepEqual([av.que, av.quien, av.grupo], ['desafio', 'Pumas', 'Teros'])
  const n = (await como(caro, 'duelo', { p_grupo: b.id })).nos; assert.deepEqual([n[0].nosotros.nombre, n[0].ellos.nombre, n[0].codigo], ['Teros', 'Pumas', null])
  await assert.rejects(como(dani, 'responder_duelo', { p_id: n[0].id, p_grupo: b.id, p_si: true }), /a cargo/)
  d = await como(caro, 'responder_duelo', { p_id: n[0].id, p_grupo: b.id, p_si: true }); assert.deepEqual([d.actual.estado, d.actual.inicio, d.actual.fin], ['empieza', dia(1), dia(7)])
  await assert.rejects(como(ana, 'proponer_duelo', { p_grupo: a.id, p_contra: null }), /ya está en un desafío/)

  // Ya en juego: quien entra después no cuenta; las calorías se promedian entre todos
  await db.query(`update app.duelos set inicio = $1, fin = $2`, [hoy, dia(6)]); await como(fede, 'unirse_grupo', { p_codigo: a.codigo })
  await cargar(ana, 'correr', 'o12020', 60); await cargar(fede, 'correr', 'o12020', 120); await cargar(caro, 'caminar', 'suave', 30)
  d = (await como(beto, 'duelo', { p_grupo: a.id })).actual; assert.deepEqual([d.estado, d.nosotros.personas, d.ellos.personas, d.nosotros.activas], ['juega', 2, 3, 1])
  assert.equal(d.nosotros.promedio, Math.round(d.nosotros.kcal / 2)); assert.equal(d.ellos.promedio, Math.round(d.ellos.kcal / 3)); assert.ok(d.nosotros.kcal > 0 && d.ellos.kcal > 0)
  assert.equal((await como(ana, 'comunidad')).duelos[0].ellos.nombre, 'Teros')
  await db.query(`update app.duelos set inicio = $1, fin = $2`, [dia(-7), dia(-1)]); assert.equal((await como(ana, 'duelo', { p_grupo: a.id })).actual.estado, 'termino')
  await db.query(`update app.duelos set inicio = $1, fin = $2`, [dia(-20), dia(-14)]); d = await como(ana, 'duelo', { p_grupo: a.id }); assert.equal(d.actual, null); assert.equal(d.antes.length, 1)

  // Por enlace: lo acepta cualquiera que esté a cargo de otro grupo
  d = await como(ana, 'proponer_duelo', { p_grupo: a.id, p_contra: null }); const c = d.propusimos.codigo; assert.equal(d.propusimos.ellos, null)
  const vista = await como(caro, 'ver_duelo', { p_codigo: c.toLowerCase() }); assert.deepEqual([vista.libre, vista.de.nombre, vista.grupos.map((x: any) => x.nombre)], [true, 'Pumas', ['Teros']]); assert.equal(vista.de.kcal, undefined)
  await assert.rejects(como(ana, 'responder_duelo', { p_id: vista.id, p_grupo: a.id, p_si: true }), /otro grupo/)
  await como(caro, 'responder_duelo', { p_id: vista.id, p_grupo: b.id, p_si: true }); assert.equal((await como(ana, 'ver_duelo', { p_codigo: c })).libre, false)
  // Una misma persona a cargo de los dos: arranca directo. Y borrar un grupo no rompe nada
  await db.exec('delete from app.duelos'); await como(caro, 'unirse_grupo', { p_codigo: a.codigo }); await como(ana, 'poner_a_cargo', { p_grupo: a.id, p_usuario: caro, p_si: true })
  assert.equal((await como(caro, 'proponer_duelo', { p_grupo: b.id, p_contra: a.id })).actual.estado, 'empieza'); await db.query('delete from app.grupos where id = $1', [a.id]); assert.equal((await como(caro, 'duelo', { p_grupo: b.id })).actual, null)
})

test('hábito de a dos: se invita, se ve solo ese y se corta sin perder días', async () => {
  const { db, como, g: [ana, beto, caro], hoy, dia } = await mundo('Ana', 'Beto', 'Caro')
  const h = (u: string, n: string) => como(u, 'guardar_habito', { p_id: null, p_nombre: n, p_minutos: null, p_hora: null }), lista = async (u: string) => (await como(u, 'mis_habitos')).lista
  const leer = await h(ana, 'Leer 2 páginas'); await h(ana, 'Secreto'); await assert.rejects(como(beto, 'invitar_habito', { p_id: leer }), /ya no está/)
  const c = await como(ana, 'invitar_habito', { p_id: leer }); assert.equal(await como(ana, 'invitar_habito', { p_id: leer }), c); assert.equal((await lista(ana))[0].codigo, c)
  const i = await como(beto, 'ver_habito', { p_codigo: c }); assert.deepEqual([i.nombre, i.de.alias, i.mio, i.tengo], ['Leer 2 páginas', 'Ana', false, false]); await assert.rejects(como(ana, 'aceptar_habito', { p_codigo: c }), /otra persona/)
  // Beto ya lo tenía: se une el suyo, con sus días
  const suyo = await h(beto, 'leer 2 PÁGINAS'); await db.query('update app.habitos set desde = $1', [dia(-9)])
  await como(beto, 'tildar_habito', { p_id: suyo, p_fecha: dia(-1), p_si: true }); assert.equal(await como(beto, 'aceptar_habito', { p_codigo: c }), suyo)
  await assert.rejects(como(caro, 'ver_habito', { p_codigo: c }), /ya no está disponible/); await assert.rejects(como(ana, 'invitar_habito', { p_id: leer }), /ya lo hacés/)
  await como(ana, 'tildar_habito', { p_id: leer, p_fecha: dia(-1), p_si: true }); await como(ana, 'tildar_habito', { p_id: leer, p_fecha: null, p_si: true })
  const a = await lista(ana), b = await lista(beto); assert.deepEqual([a[0].con.alias, a[0].con.hoy, a[0].con.juntos, a[1].con], ['Beto', false, 1, null]); assert.deepEqual([b.length, b[0].con.alias, b[0].con.hoy, b[0].con.ultimos], [1, 'Ana', true, [dia(-1), hoy]])
  assert.ok(!JSON.stringify(b).includes('Secreto'))
  await como(beto, 'separar_habito', { p_id: suyo }); assert.deepEqual([(await lista(ana))[0].con, (await lista(ana))[0].dias, (await lista(beto))[0].dias], [null, 2, 1])
  // Dejarlo y bloquear también lo cortan
  await como(caro, 'aceptar_habito', { p_codigo: await como(ana, 'invitar_habito', { p_id: leer }) }); assert.equal((await lista(caro))[0].con.alias, 'Ana'); await como(caro, 'bloquear', { p_persona: ana, p_si: true }); assert.equal((await lista(ana))[0].con, null)
  await como(beto, 'aceptar_habito', { p_codigo: await como(ana, 'invitar_habito', { p_id: leer }) }); await como(ana, 'dejar_habito', { p_id: leer, p_dejar: true }); assert.equal((await lista(beto))[0].con, null)
})

test('hábito de a dos: el recordatorio cuenta si la otra persona ya lo hizo', async () => {
  const { db, como, g: [ana, beto] } = await mundo('Ana', 'Beto'); const ver = await conAvisos(db, como, ana)
  const a = await como(ana, 'guardar_habito', { p_id: null, p_nombre: 'Leer', p_minutos: null, p_hora: '12:59' }); await db.exec('delete from app.avisados')
  const b = await como(beto, 'aceptar_habito', { p_codigo: await como(ana, 'invitar_habito', { p_id: a }) }); await db.query('update app.perfiles set zona = $2 where id = $1', [beto, DE_DIA]); await db.query(`update app.habitos set desde = desde - 2`)
  await como(beto, 'tildar_habito', { p_id: b, p_fecha: null, p_si: true })
  const m = await ver(ana); assert.deepEqual([m.que, m.con], [['Leer'], 'Beto'])
})
