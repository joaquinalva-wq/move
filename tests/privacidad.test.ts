import test from 'node:test'
import assert from 'node:assert/strict'
import { base } from './ayuda'

test('privacidad: sin puerta trasera a tablas, perfiles ni peso', async () => {
  const { db, como, persona, cargar } = await base()
  const [a, b] = [await persona('Hugo'), await persona('Ines', { p_en_ranking: false })]
  await como(a, 'actualizar_perfil', { p_cambios: { peso_kg: 81 } })
  await cargar(a, 'caminar', 'medio', 30); await cargar(b, 'caminar', 'medio', 30)
  for (const rol of ['anon', 'authenticated']) {
    const r = await db.query<any>(`select count(*)::int n from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'app' and has_function_privilege($1, p.oid, 'execute')`, [rol])
    assert.equal(r.rows[0].n, 0, rol + ' no ejecuta funciones internas')
    const t = await db.query<any>(`select count(*)::int n from pg_tables where schemaname='app' and has_table_privilege($1, 'app.'||quote_ident(tablename), 'select')`, [rol])
    assert.equal(t.rows[0].n, 0)
  }
  const anon = await db.query<any>(`select array_agg(p.proname::text order by p.proname) a from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and has_function_privilege('anon', p.oid, 'execute')`)
  assert.deepEqual(anon.rows[0].a, ['aviso_para', 'avisos', 'catalogo', 'invitacion', 'recordatorios', 'reloj', 'respaldo'])
  const rk = await como(a, 'ranking', { p_grupo: null, p_periodo: 'semana', p_metrica: 'xp' })
  assert.deepEqual(rk.filas.map((f: any) => f.alias), ['Hugo'], 'quien no quiso aparecer, no aparece')
  assert.deepEqual(Object.keys(rk.filas[0]).sort(), ['accesorio', 'alias', 'antes', 'barba', 'color', 'corte', 'cuerpo', 'etapa', 'fondo', 'id', 'nivel', 'pelo', 'piel', 'pose', 'puesto', 'ropa', 'soy_yo', 'tinte', 'valor'], 'del resto solo se ve alias, figura, nivel y puntos')
  const f = await como(a, 'estadisticas', { p_usuario: b }); assert.deepEqual(Object.keys(f).sort(), ['persona', 'privado'], 'de quien no está en el ranking, solo alias y atleta')
  await como(b, 'actualizar_perfil', { p_cambios: { visible: false } }); await assert.rejects(como(a, 'estadisticas', { p_usuario: b }), /No encontramos/)
  assert.equal((await como(b, 'estadisticas', { p_usuario: a })).privado, true)
  const g = await como(a, 'crear_grupo', { p_nombre: 'Los martes', p_publico: false, p_tipo: 'grupo', p_color: 'indigo' })
  await assert.rejects(como(b, 'ranking', { p_grupo: g.id, p_periodo: 'mes', p_metrica: 'xp' }), /No sos parte/)
  await como(b, 'unirse_grupo', { p_codigo: g.codigo.toLowerCase() })
  const e = await como(b, 'estadisticas', { p_usuario: a })
  assert.equal(e.privado, false); assert.equal(e.total.kcal, undefined, 'las calorías ajenas delatarían el peso'); assert.equal(e.salud, null)
  assert.equal((await como(b, 'ranking', { p_grupo: g.id, p_periodo: 'mes', p_metrica: 'dias' })).filas.length, 2)
  await como(a, 'actualizar_perfil', { p_cambios: { comparte: 'nadie' } })
  assert.equal((await como(b, 'estadisticas', { p_usuario: a })).privado, true)
  await assert.rejects(como(b, 'borrar_actividad', { p_id: (await como(a, 'historial', { p_antes: null, p_limite: 1 }))[0].id }), /No encontramos/)
  await assert.rejects(como(b, 'admin_panel', { p_buscar: '' }), /solo para quien administra/)
  await como(b, 'actualizar_perfil', { p_cambios: { es_admin: true, estado: 'activo' } })
  await assert.rejects(como(b, 'admin_panel', { p_buscar: '' }), /solo para quien administra/)
})

test('administración: suspender, auditoría y borrado', async () => {
  const { db, como, persona, cargar } = await base()
  const [jefe, z] = [await persona('Jefe'), await persona('Zoe')]
  await db.query('update app.perfiles set es_admin = true where id = $1', [jefe])
  await cargar(z, 'caminar', 'suave', 20)
  await como(jefe, 'admin_persona', { p_id: z, p_accion: 'suspender', p_valor: null })
  await assert.rejects(cargar(z, 'caminar', 'suave', 20), /suspendida/)
  await assert.rejects(como(jefe, 'admin_persona', { p_id: jefe, p_accion: 'borrar', p_valor: null }), /propia cuenta/)
  await como(jefe, 'admin_persona', { p_id: z, p_accion: 'borrar', p_valor: null })
  const p = await como(jefe, 'admin_panel', { p_buscar: '' })
  assert.equal(p.personas, 1); assert.equal(p.actividades, 0); assert.equal(p.auditoria.length, 2)
})
