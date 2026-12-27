import test from 'node:test'
import assert from 'node:assert/strict'
import { base } from './ayuda'

test('metas: estrellas por exigencia, sin inventar calorías y reversible', async () => {
  const { como, persona, cargar, hoy } = await base()
  const u = await persona('Fer')
  const m = await como(u, 'fijar_meta', { p_periodo: 'mes', p_inicio: hoy, p_tipo: 'minutos', p_objetivo: 120, p_repetir: true })
  assert.equal(m.metas[0].estrellas, 1)
  assert.equal(m.fijas.mes.objetivo, 120)
  const r = await cargar(u, 'bici', 'suave', 120)
  assert.equal(r.ganado, Math.round(3.3 * 1.225 * 120), 'cumplir una meta da estrellas, no calorías')
  assert.equal(r.metas[0].periodo, 'mes')
  // Otra del mismo mes no da estrellas dos veces: queda para cuando esta termine.
  const sig = (await como(u, 'fijar_meta', { p_periodo: 'mes', p_inicio: hoy, p_tipo: 'dias', p_objetivo: 28, p_repetir: false })).metas.filter((x: any) => x.periodo === 'mes')
  assert.equal(sig.length, 2); assert.ok(sig[0].inicio > sig[1].fin)
  await como(u, 'borrar_actividad', { p_id: r.actividad.id })
  assert.equal((await como(u, 'yo')).xp, 0)
  const sim = async (p: string, t: string, o: number) => (await como(u, 'simular_meta', { p_periodo: p, p_inicio: hoy, p_tipo: t, p_objetivo: o })).estrellas
  assert.deepEqual(await Promise.all([1, 3, 4, 5, 6].map(n => sim('semana', 'dias', n))), [1, 2, 3, 4, 5])
  assert.deepEqual(await Promise.all([60, 90, 150, 225, 300].map(n => sim('semana', 'minutos', n))), [1, 2, 3, 4, 5])
})

test('metas: no se pueden ganar estrellas con una meta regalada, ya hecha o imposible', async () => {
  const { db, como, persona, cargar, hoy } = await base()
  const u = await persona('Lola')
  const fijar = (p: string, t: string, o: number) => como(u, 'fijar_meta', { p_periodo: p, p_inicio: hoy, p_tipo: t, p_objetivo: o, p_repetir: false })
  for (const [p, t, o] of [['anio', 'dias', 1], ['anio', 'dias', 51], ['mes', 'dias', 3], ['anio', 'minutos', 1559], ['semana', 'minutos', 29]] as const) await assert.rejects(fijar(p, t, o), /muy baja/, p + t + o)
  await cargar(u, 'caminar', 'suave', 60)
  await assert.rejects(fijar('semana', 'dias', 1), /ya hiciste/)
  await assert.rejects(fijar('semana', 'minutos', 60), /ya hiciste/)
  const quedan = (await db.query<{ n: number }>("select app.fin_periodo('semana', $1::date) - $1::date + 1 n", [hoy])).rows[0].n
  if (quedan < 7) await assert.rejects(fijar('semana', 'dias', 7), quedan < 6 ? /suficientes/ : /^/)
  assert.equal((await como(u, 'yo')).xp, 132)
})

test('racha: un descanso por semana no la corta', async () => {
  const { db, persona, dia } = await base()
  const u = await persona('Gus')
  const sembrar = async (ns: number[]) => {
    await db.exec('delete from app.actividades')
    for (const n of ns) await db.query(`insert into app.actividades (usuario,deporte,esfuerzo,minutos,fecha,met,kcal_activas,kcal_brutas,kcal_ref,regla,clave)
      values ($1,'caminar','suave',20,$2,2.8,1,1,1,1,gen_random_uuid())`, [u, dia(-n)])
    return (await db.query<any>('select app.racha($1) r', [u])).rows[0].r
  }
  assert.equal(await sembrar([]), 0)
  assert.equal(await sembrar([0, 1, 2]), 3)
  assert.equal(await sembrar([1, 2]), 2, 'hoy todavía no la corta')
  // lunes de la semana pasada en adelante, con un hueco el miércoles
  const iso = (new Date(dia(0) + 'T12:00:00Z').getUTCDay() + 6) % 7
  const L = iso + 7
  assert.equal(await sembrar([...Array(L + 1).keys()].filter(n => n !== L - 2)), L)
  assert.equal(await sembrar([...Array(L + 1).keys()].filter(n => n !== L - 2 && n !== L - 4)), L - 3, 'el segundo hueco de la semana sí la corta')
})

test('recordatorio: solo con la clave y sin pasarse del cupo de mails', async () => {
  const { db, como, persona } = await base()
  const clave = 'x'.repeat(40)
  await assert.rejects(como(null, 'recordatorios', { p_clave: clave }), /No autorizado/)
  await db.query(`insert into app.ajustes values ('recordatorio_sha256', encode(sha256(convert_to($1,'UTF8')),'hex'))`, [clave])
  assert.deepEqual(await como(null, 'recordatorios', { p_clave: clave }), [])
  const gente = [await persona('Abril'), await persona('Bruno'), await persona('Celia'), await persona('Dante')]
  // una zona donde ahora mismo son las 19
  const d = (19 - new Date().getUTCHours() + 36) % 24 - 12
  await db.query('update app.perfiles set zona = $1', ['Etc/GMT' + (d > 0 ? '-' : '+') + Math.abs(d)])
  const hoy = (await db.query<any>('select app.hoy($1)::text d', [gente[3]])).rows[0].d
  await como(gente[3], 'cargar_actividad', { p_deporte: 'caminar', p_esfuerzo: 'suave', p_minutos: 20, p_fecha: hoy, p_clave: crypto.randomUUID() })
  assert.equal((await como(null, 'recordatorios', { p_clave: clave, p_limite: 0 })).length, 0, 'sin cupo no se marca a nadie')
  const primera = await como(null, 'recordatorios', { p_clave: clave, p_limite: 2 }), segunda = await como(null, 'recordatorios', { p_clave: clave })
  assert.equal(primera.length, 2)
  assert.deepEqual([...primera, ...segunda].map((x: any) => x.alias).sort(), ['Abril', 'Bruno', 'Celia'], 'cada uno una sola vez, y nunca a quien ya cargó')
  assert.deepEqual(await como(null, 'recordatorios', { p_clave: clave }), [])
})

test('exportar y borrar la cuenta', async () => {
  const { db, como, persona, cargar } = await base()
  const u = await persona('Vera')
  await cargar(u, 'surf', 'medio', 50)
  assert.equal((await como(u, 'exportar_datos')).actividades.length, 1)
  await assert.rejects(como(u, 'borrar_cuenta', { p_alias: 'otra' }), /tal cual/)
  await como(u, 'borrar_cuenta', { p_alias: 'vera' })
  assert.equal((await db.query<any>('select (select count(*) from auth.users)::int + (select count(*) from app.xp)::int n')).rows[0].n, 0)
})

test('si se va quien creó el grupo, el grupo sigue con otra persona a cargo', async () => {
  const { como, persona } = await base()
  const [a, b] = [await persona('Wanda'), await persona('Yago')]
  const g = await como(a, 'crear_grupo', { p_nombre: 'Curso', p_publico: false, p_tipo: 'grupo', p_color: 'oro' })
  await como(b, 'unirse_grupo', { p_codigo: g.codigo })
  await como(a, 'borrar_cuenta', { p_alias: 'Wanda' })
  const m = (await como(b, 'mis_grupos')).mios
  assert.equal(m.length, 1); assert.equal(m[0].soy_duenio, true)
})
