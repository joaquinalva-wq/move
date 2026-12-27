import test from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { base, migraciones } from './ayuda'

const fijar = (p: string, o: number, inicio: string, rep = true, tipo = 'dias') => ({ p_periodo: p, p_inicio: inicio, p_tipo: tipo, p_objetivo: o, p_repetir: rep })
const de = (r: any, p: string) => r.metas.filter((m: any) => m.periodo === p)

test('la meta del mes y la del año arrancan el día que te las ponés', async () => {
  const { db, como, persona, cargar, hoy, dia } = await base()
  const u = await persona('Fer')
  // Se registró hace mucho: antes, pasada la mitad del año, tenía que esperar a enero.
  await db.query(`update app.perfiles set creado = now() - interval '700 days' where id = $1`, [u])
  await cargar(u, 'caminar', 'suave', 30, -1)
  for (const [p, o] of [['mes', 12], ['anio', 150]] as const) {
    const m = de(await como(u, 'fijar_meta', fijar(p, o, hoy)), p)
    assert.equal(m.length, 1); assert.equal(m[0].inicio, hoy); assert.equal(m[0].progreso, 0, 'lo de ayer no cuenta')
    const fin = (await db.query<any>(`select ($1::date + $2::interval)::date - 1 = $3::date ok`, [hoy, p === 'mes' ? '1 month' : '1 year', m[0].fin])).rows[0].ok
    assert.ok(fin, m[0].fin)
  }
  await cargar(u, 'caminar', 'suave', 30)
  const i = await como(u, 'inicio')
  assert.deepEqual(i.metas.map((m: any) => [m.periodo, m.progreso]), [['mes', 1], ['anio', 1]])
  // Ponerla de nuevo la reemplaza; no quedan dos.
  await db.query(`update app.metas set inicio = inicio - 10 where usuario = $1`, [u]); await db.query(`update app.metas_fijas set desde = desde - 10 where usuario = $1`, [u])
  assert.equal(de(await como(u, 'mis_metas'), 'mes')[0].inicio, dia(-10))
  const otra = de(await como(u, 'fijar_meta', fijar('mes', 15, hoy, false)), 'mes')
  assert.deepEqual(otra.map((m: any) => [m.inicio, m.objetivo]), [[hoy, 15]])
  assert.equal((await como(u, 'mis_metas')).fijas.mes, undefined)
})

test('cumplida la del mes, la siguiente arranca cuando esa termina y no se juntan estrellas dos veces', async () => {
  const { como, persona, cargar, hoy } = await base()
  const u = await persona('Lola')
  await como(u, 'fijar_meta', fijar('mes', 120, hoy, true, 'minutos'))
  const a = (await cargar(u, 'bici', 'suave', 120)).actividad.id
  const l = de(await como(u, 'fijar_meta', fijar('mes', 200, hoy, true, 'minutos')), 'mes')
  assert.equal(l.length, 2); assert.equal(l[1].cumplida, true)
  assert.equal(new Date(l[0].inicio).getTime() - new Date(l[1].fin).getTime(), 864e5)
  assert.equal(de(await como(u, 'inicio'), 'mes').length, 1, 'la que todavía no arrancó no se muestra en el inicio')
  // Si borra lo que la cumplía, puede empezar otra hoy, y es la única.
  await como(u, 'borrar_actividad', { p_id: a })
  assert.deepEqual(de(await como(u, 'fijar_meta', fijar('mes', 200, hoy, true, 'minutos')), 'mes').map((m: any) => m.inicio), [hoy])
})

test('las que se repiten siguen una detrás de la otra, también si empezaron un 31', async () => {
  const { db } = await base()
  const r = async (p: string, desde: string, f: string) => (await db.query<any>('select app.inicio_meta($1,$2,$3)::text i', [p, desde, f])).rows[0].i
  assert.equal(await r('mes', '2026-12-27', '2027-01-26'), '2026-12-27')
  assert.equal(await r('mes', '2026-12-27', '2027-01-27'), '2027-01-27')
  assert.equal(await r('mes', '2027-01-31', '2027-02-28'), '2027-02-28')
  assert.equal(await r('mes', '2027-01-31', '2027-03-29'), '2027-03-28')
  assert.equal(await r('mes', '2026-12-01', '2027-02-15'), '2027-02-01', 'las que ya estaban siguen por mes de calendario')
  assert.equal(await r('anio', '2026-12-27', '2027-12-26'), '2026-12-27')
  assert.equal(await r('anio', '2026-12-27', '2027-12-27'), '2027-12-27')
  assert.equal(await r('semana', '2026-12-21', '2026-12-30'), '2026-12-28')
})

test('un día cargado tarde cuenta para la meta que estaba en marcha, y el grupo la ve cumplida aunque haya empezado antes', async () => {
  const { db, como, persona, cargar, hoy, dia } = await base()
  const u = await persona('Gus')
  await db.query(`insert into app.metas (usuario, periodo, inicio, tipo, objetivo, estrellas) values ($1,'anio',$2::date,'dias',52,1)`, [u, dia(-300)])
  await db.query(`insert into app.actividades (usuario,deporte,esfuerzo,minutos,fecha,met,kcal_activas,kcal_brutas,kcal_ref,regla,clave)
    select $1,'caminar','suave',20,$2::date - n,2.8,1,1,1,1,gen_random_uuid() from generate_series(10, 60) n`, [u, hoy])
  assert.equal((await como(u, 'inicio')).metas[0].progreso, 51)
  const r = await cargar(u, 'caminar', 'suave', 20, -2)
  assert.deepEqual(r.metas.map((m: any) => m.periodo), ['anio'])
  const t = (await db.query<any>(`select app.conjunto(array[$1::uuid], 'semana', $2::date) c`, [u, hoy])).rows[0].c
  assert.deepEqual(t.metas, { puestas: 1, cumplidas: 1, personas: 1 })
})

test('al actualizar una base en uso, las metas en marcha quedan como estaban', async () => {
  const db = new PGlite(), leer = (p: string) => readFileSync(new URL('../supabase/' + p, import.meta.url), 'utf8')
  await db.exec(leer('local/00_supabase_simulado.sql'))
  for (const m of migraciones.filter(m => m < '0014')) await db.exec(leer('migrations/' + m))
  const u = '00000000-0000-0000-0000-000000000001'
  const como = (fn: string, a: Record<string, unknown> = {}) => db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: u })]); await tx.exec('set local role authenticated')
    const k = Object.keys(a)
    return (await tx.query<any>('select public.' + fn + '(' + k.map((n, i) => n + ' => $' + (i + 1)).join(', ') + ') r', k.map(n => a[n]))).rows[0].r
  })
  await db.query('insert into auth.users values ($1, $2)', [u, 'ana@ejemplo.test'])
  await como('crear_perfil', { p_alias: 'Ana', p_en_ranking: true, p_color: 'indigo', p_pose: 'correr', p_zona: 'America/Argentina/Buenos_Aires' })
  const hoy = (await como('mis_metas')).hoy
  await db.query("insert into app.metas (usuario, periodo, inicio, tipo, objetivo, estrellas) values ($1, 'anio', app.inicio_periodo('anio', $2), 'dias', 60, 1)", [u, hoy])
  await db.query("insert into app.metas_fijas values ($1, 'anio', 'dias', 60, app.inicio_periodo('anio', $2))", [u, hoy])
  await como('cargar_actividad', { p_deporte: 'caminar', p_esfuerzo: 'suave', p_minutos: 40, p_fecha: hoy, p_clave: crypto.randomUUID(), p_dato: null })
  const antes = await como('mis_metas')
  await db.exec(leer('actualizar-0014.sql'))
  assert.deepEqual(await como('mis_metas'), antes)
  assert.deepEqual((await como('inicio')).metas.map((m: any) => m.inicio), [hoy.slice(0, 4) + '-01-01'])
  await assert.rejects(db.exec(leer('actualizar-0014.sql')), /ya está hecha/); await db.exec('rollback')
  // Al volver a ponerla, arranca hoy.
  assert.deepEqual(de(await como('fijar_meta', fijar('anio', 150, hoy)), 'anio').map((m: any) => [m.inicio, m.progreso]), [[hoy, 1]])
})
