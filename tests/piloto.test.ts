import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { base } from './ayuda'

test('novedades y aplausos: solo dentro del grupo y respetando lo que cada uno comparte', async () => {
  const { como, persona, cargar } = await base()
  const [a, b, c, x] = [await persona('Ana'), await persona('Beto'), await persona('Caro'), await persona('Xoel')]
  const g = await como(a, 'crear_grupo', { p_nombre: 'Los de siempre', p_publico: false, p_tipo: 'grupo', p_color: 'rosa' })
  for (const q of [b, c]) await como(q, 'unirse_grupo', { p_codigo: g.codigo })
  const r = await cargar(a, 'caminar', 'medio', 40); await cargar(b, 'yoga', 'suave', 20); await cargar(c, 'correr', 'fuerte', 30)
  await como(c, 'actualizar_perfil', { p_cambios: { comparte: 'nadie' } })
  let n = await como(b, 'novedades', { p_grupo: g.id })
  assert.deepEqual(n.actividades.map((q: any) => q.alias).sort(), ['Ana', 'Beto'])
  assert.deepEqual(Object.keys(n.actividades[0]).sort(), ['accesorio', 'actividad', 'alias', 'aplaudi', 'aplausos', 'barba', 'color', 'corte', 'cuerpo', 'deporte', 'etapa', 'fecha', 'fondo', 'id', 'minutos', 'pelo', 'piel', 'pose', 'pose_deporte', 'ropa', 'soy_yo', 'tinte'], 'ni calorías ni peso')
  assert.deepEqual(n.juntos, { personas: 3, activas: 3, minutos: 90 })
  assert.deepEqual(await como(b, 'aplaudir', { p_actividad: r.actividad.id }), { aplausos: 1, aplaudi: true })
  const i = await como(a, 'inicio')
  assert.deepEqual(i.aplausos, { cantidad: 1, de: 'Beto', personas: 1 }); assert.equal(i.grupos, 1)
  assert.deepEqual(await como(b, 'aplaudir', { p_actividad: r.actividad.id }), { aplausos: 0, aplaudi: false })
  await assert.rejects(como(a, 'aplaudir', { p_actividad: r.actividad.id }), /No encontramos/, 'nadie se aplaude solo')
  await assert.rejects(como(x, 'aplaudir', { p_actividad: r.actividad.id }), /No encontramos/)
  await assert.rejects(como(x, 'novedades', { p_grupo: g.id }), /No sos parte/)
  const inv = await como(null, 'invitacion', { p_codigo: g.codigo })
  assert.deepEqual(inv.invita, { alias: 'Ana', color: 'indigo', pose: 'correr', cuerpo: null, pelo: 4, ropa: 'naranja', piel: null, tinte: 'negro', accesorio: 'nada', fondo: 'liso', corte: 'remera', barba: 'nada', etapa: 1 }); assert.equal(inv.miembros, 3)
})

test('vos contra vos: compara con la semana pasada hasta el mismo día y con tu mejor semana', async () => {
  const { como, persona, cargar, dia } = await base()
  const a = await persona('Sola')
  await cargar(a, 'caminar', 'suave', 30, -7)
  const i = await como(a, 'inicio')
  assert.equal(i.xp_semana, 0); assert.equal(i.xp_pasada, 66); assert.equal(i.xp_record, 66); assert.ok(dia(-7))
})

test('aviso diario: una vez por día, a la hora elegida, y solo a servicios conocidos', async () => {
  const { db, como, persona } = await base()
  const [a, b] = [await persona('Avi'), await persona('Bru')], clave = 'k'.repeat(40), url = 'https://fcm.googleapis.com/fcm/send/uno'
  await db.query("insert into app.ajustes values ('recordatorio_sha256', $1), ('aviso_clave_publica', 'BPublica')", [createHash('sha256').update(clave).digest('hex')])
  for (const mala of ['https://malo.example/x', 'http://fcm.googleapis.com/x', 'https://googleapis.com.malo.example/x', 'https://malogoogle.com/x', null]) await assert.rejects(como(a, 'avisar_alta', { p_endpoint: mala, p_hora: 9 }), /no permite avisos/)
  await assert.rejects(como(a, 'avisar_alta', { p_endpoint: url, p_hora: 3 }), /entre las 6 y las 22/)
  for (const u of [url, 'https://web.push.apple.com/abc', 'https://updates.push.services.mozilla.com/wpush/v2/a', 'https://db5p.notify.windows.com/w/?token=a']) await como(a, 'avisar_alta', { p_endpoint: u, p_hora: 9 })
  assert.deepEqual((await como(a, 'yo')).avisos, { clave: 'BPublica', hora: 9, quiero: 9 }); assert.equal((await como(b, 'yo')).avisos.hora, null)
  await como(b, 'avisar_baja', { p_endpoint: url })
  assert.equal((await db.query<any>('select count(*)::int n from app.avisos')).rows[0].n, 4, 'nadie da de baja el aviso de otra persona')
  // zona en la que ahora son las 9 y pico, para que la prueba no dependa de la hora
  const z = async (h: number) => { const r = await db.query<any>("select name from pg_timezone_names where extract(hour from now() at time zone name) = $1 and name like 'Etc/%' limit 1", [h]); await db.query('update app.perfiles set zona = $1 where id = $2', [r.rows[0].name, a]) }
  await z(3); assert.equal((await como(null, 'avisos', { p_clave: clave, p_vencidos: [], p_limite: 300 })).length, 0)
  await z(10); assert.equal((await como(null, 'avisos', { p_clave: clave, p_vencidos: [], p_limite: 300 })).length, 4)
  assert.equal((await como(null, 'avisos', { p_clave: clave, p_vencidos: [url], p_limite: 300 })).length, 0, 'uno por día')
  assert.equal((await db.query<any>('select count(*)::int n from app.avisos')).rows[0].n, 3)
  await assert.rejects(como(null, 'avisos', { p_clave: 'x'.repeat(40), p_vencidos: [], p_limite: 300 }), /No autorizado/)
  await assert.rejects(como(a, 'avisos', { p_clave: clave, p_vencidos: [], p_limite: 300 }), /permission denied/)
})

test('frases: cada una con su fuente, sin repetidas y de un largo que entra en el aviso', () => {
  const l: { f: string; q: string; d: string; p: string; m: string; u: string }[] = JSON.parse(readFileSync(new URL('../src/frases.json', import.meta.url), 'utf8'))
  const poses = JSON.parse(readFileSync(new URL('../src/atletas.json', import.meta.url), 'utf8'))
  assert.ok(l.length >= 20); assert.equal(new Set(l.map(x => x.f)).size, l.length)
  l.forEach((x, i) => {
    assert.ok(x.f.length <= 150 && x.q.length <= 40, x.f); assert.ok(x.p in poses, x.p); assert.ok(x.d && x.m, x.f)
    assert.match(x.u, /^https:\/\/[^ ]+$/, x.f); assert.doesNotMatch(x.f, /[«»"]/, x.f)
    assert.notEqual(x.q, l[(i + 1) % l.length].q, 'dos seguidas de la misma persona')
  })
})
