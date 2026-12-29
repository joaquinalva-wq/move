import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { base } from './ayuda'

const CLAVE = 'c'.repeat(64), D = (n: string) => 'https://fcm.googleapis.com/fcm/send/' + n
/** Una zona donde ahora es la hora pedida: así la prueba da igual a cualquier hora del día. */
const zonaA = (h: number) => { const d = ((h - new Date().getUTCHours() + 36) % 24) - 12; return 'Etc/GMT' + (d > 0 ? '-' + d : '+' + -d) }

async function lista() {
  const b = await base(), { db, como, persona } = b
  await db.query(`insert into app.ajustes values ('recordatorio_sha256', $1)`, [createHash('sha256').update(CLAVE).digest('hex')])
  const gente: string[] = []
  for (const n of ['Ana', 'Caro', 'Juli', 'Leo']) gente.push(await persona(n, { p_zona: zonaA(15) }))
  const [ana, caro, juli, leo] = gente
  const g = await como(ana, 'crear_grupo', { p_nombre: 'Los martes', p_publico: false, p_tipo: 'grupo', p_color: 'indigo' })
  for (const x of [caro, juli, leo]) await como(x, 'unirse_grupo', { p_codigo: g.codigo })
  await como(ana, 'avisar_alta', { p_endpoint: D('ana'), p_hora: 9 })
  const pedir = (limite = 300) => como<string[]>(null, 'avisos', { p_clave: CLAVE, p_vencidos: [], p_limite: limite })
  const ver = (n = 'ana') => como(null, 'aviso_para', { p_endpoint: D(n) })
  const escribir = async (de: string, a = ana) => { await como(de, 'enviar_mensaje', { p_persona: a, p_texto: 'Secreto entre las dos' }); await db.exec(`update app.mensajes set creado = creado - interval '5 minutes' where creado > now() - interval '4 minutes'`) }
  /** Un plan que empieza en tantos minutos, armado hace tres horas. */
  const plan = async (de: string, minutos: number, conQuien: string[] = []) => {
    const { rows: [{ f, h }] } = await db.query<any>(`select to_char(z, 'YYYY-MM-DD') f, to_char(z, 'HH24:MI') h from (select (now() + $1 * interval '1 minute') at time zone zona z from app.perfiles where id = $2) t`, [minutos, de])
    const p = await como(de, 'crear_plan', { p_deporte: 'correr', p_fecha: f, p_hora: h, p_minutos: 60, p_zona: 'Bosques de Palermo', p_nota: '', p_cupo: null, p_alcance: 'grupos' })
    await db.query(`update app.planes set creado = now() - interval '3 hours' where id = $1`, [p.id])
    for (const x of conQuien) await como(x, 'sumarse_plan', { p_id: p.id, p_voy: true })
    return p.id as string
  }
  return { ...b, ana, caro, juli, leo, pedir, ver, escribir, plan }
}

test('Mensajes: avisa quién escribió, sin decir qué, una vez por tanda', async () => {
  const { ana, caro, juli, pedir, ver, escribir, como } = await lista()
  assert.deepEqual(await pedir(), [])
  await escribir(caro)
  assert.deepEqual(await pedir(0), [], 'sin lugar no marca nada')
  assert.deepEqual(await pedir(), [D('ana')])
  const v = await ver()
  assert.deepEqual(v, { tipo: 'mensaje', quien: 'Caro', mas: 0, ir: 'mensajes/' + caro })
  assert.equal(await ver(), null, 'se muestra una sola vez')
  assert.equal(await ver('otro'), null)
  await escribir(caro); assert.deepEqual(await pedir(), [], 'la misma tanda sin leer no vuelve a sonar')
  await como(ana, 'charla', { p_persona: caro })
  await escribir(caro); await escribir(juli)
  assert.deepEqual(await pedir(), [D('ana')])
  assert.deepEqual(await ver(), { tipo: 'mensaje', quien: 'Juli', mas: 1, ir: 'mensajes' })
  await como(ana, 'charla', { p_persona: caro }); await como(ana, 'charla', { p_persona: juli }); await escribir(juli)
  await como(ana, 'bloquear', { p_persona: juli, p_si: true })
  assert.deepEqual(await pedir(), [], 'a quien bloqueó no se la anuncia')
})

test('Mensajes y planes: hasta tres por día y nunca de noche', async () => {
  const { db, ana, caro, pedir, escribir, como } = await lista()
  const zona = (h: number) => db.query('update app.perfiles set zona = $1 where id = $2', [zonaA(h), ana])
  await escribir(caro)
  for (const h of [22, 3, 7]) { await zona(h); assert.deepEqual(await pedir(), [], `a las ${h} no suena`) }
  await zona(15)
  for (let i = 0; i < 5; i++) {
    assert.equal((await pedir()).length, i < 3 ? 1 : 0, 'vuelta ' + i)
    await como(ana, 'charla', { p_persona: caro }); await como(ana, 'enviar_mensaje', { p_persona: caro, p_texto: 'Va' }); await escribir(caro)
  }
})

test('Planes: avisa cuando alguien se suma y una hora antes, a todos los que van', async () => {
  const { db, ana, caro, juli, leo, pedir, ver, plan, como } = await lista()
  await como(caro, 'avisar_alta', { p_endpoint: D('caro'), p_hora: 9 })
  const lejos = await plan(ana, 60 * 30, [juli, caro])
  assert.deepEqual(await pedir(), [D('ana')])
  const v = await ver()
  assert.deepEqual([v.tipo, v.quien, v.mas, v.deporte, v.ir], ['plan', 'Caro', 1, 'Correr', 'plan/' + lejos])
  assert.match(v.fecha, /^\d{4}-\d\d-\d\d$/); assert.match(v.hora, /^\d{1,2}:\d\d$/)
  assert.deepEqual(await pedir(), [])
  await como(caro, 'sumarse_plan', { p_id: lejos, p_voy: false }); await como(caro, 'sumarse_plan', { p_id: lejos, p_voy: true })
  assert.deepEqual(await pedir(), [], 'bajarse y volver no suena dos veces')

  const ya = await plan(leo, 50, [ana, caro])
  assert.deepEqual(await pedir(), [], 'recién se sumaron: no hace falta recordárselo')
  await db.exec(`update app.plan_gente set creado = now() - interval '3 hours'; update app.perfiles set zona = '${zonaA(23)}' where alias in ('Ana', 'Caro')`)
  assert.deepEqual((await pedir()).sort(), [D('ana'), D('caro')], 'este llega también de noche')
  const h = await ver()
  assert.deepEqual([h.tipo, h.deporte, h.zona, h.van, h.ir], ['hora', 'Correr', 'Bosques de Palermo', 3, 'plan/' + ya])
  assert.deepEqual(await pedir(), [])
  await db.query(`update app.avisos set muestra = jsonb_build_array($1::jsonb)`, [JSON.stringify({ ...h, hasta: new Date(Date.now() - 1000).toISOString() })])
  assert.equal(await ver(), null, 'si el celular se despierta tarde, no anuncia un plan que ya empezó')
})

test('Desbloqueos: avisa una vez, juntos, y nunca lo que ya se vio', async () => {
  const { db, ana, pedir, ver, como } = await lista()
  const gana = (min: number, ...que: string[]) => db.query(`insert into app.ganados (usuario, premio, creado) select $1, id, now() - make_interval(mins => $3) from app.premios where id = any($2)`, [ana, que, min])
  const ids = (await db.query<any>(`select id, nombre from app.premios where regla <> 'inicio' and tipo = 'ropa' order by orden limit 3`)).rows
  await gana(2, ids[0].id); assert.deepEqual(await pedir(), [], 'los primeros minutos se festeja adentro')
  await db.exec(`update app.ganados set creado = now() - interval '20 minutes' where visto is null`); await gana(20, ids[1].id)
  assert.deepEqual(await pedir(), [D('ana')])
  const v = await ver(); assert.deepEqual([v.tipo, v.clase, v.que, v.mas, v.ir], ['premio', 'ropa', ids[0].nombre, 1, 'atleta'])
  assert.deepEqual(await pedir(), [], 'no se repite')
  await gana(20, ids[2].id); await como(ana, 'premios_vistos'); assert.deepEqual(await pedir(), [], 'si ya lo vio al entrar, no suena')
})

test('Un plan nuevo le llega a quien puede sumarse, y como mucho uno por día', async () => {
  const { db, ana, caro, leo, pedir, ver, plan, como } = await lista()
  const viejo = () => db.exec(`update app.planes set creado = now() - interval '20 minutes'`)
  const lleno = await plan(caro, 60 * 30, [leo]); await db.query('update app.planes set cupo = 2 where id = $1', [lleno]); await viejo()
  assert.deepEqual(await pedir(), [], 'sin lugar no se invita')
  const id = await plan(caro, 60 * 30, []); await db.query('update app.planes set creado = now() where id = $1', [id]); assert.deepEqual(await pedir(), [], 'espera unos minutos por si se corrige'); await viejo()
  assert.deepEqual(await pedir(), [D('ana')])
  const v = await ver(); assert.deepEqual([v.tipo, v.quien, v.deporte, v.ir], ['nuevo', 'Caro', 'Correr', 'plan/' + id])
  await plan(leo, 60 * 31, []); await viejo(); assert.deepEqual(await pedir(), [], 'uno por día')
  await db.exec(`truncate app.avisados`); await como(ana, 'sumarse_plan', { p_id: id, p_voy: true })
  await db.exec(`delete from app.planes where creador = '${leo}'`); assert.deepEqual(await pedir(), [], 'si ya va, no se lo ofrece')
})

test('Cada persona elige qué avisos quiere, y la frase del día no se pierde', async () => {
  const { db, ana, caro, juli, pedir, ver, escribir, como, plan } = await lista()
  const elige = (avisa: unknown) => como(ana, 'actualizar_perfil', { p_cambios: { avisa } })
  assert.deepEqual((await como(ana, 'yo')).avisa.sort(), ['dia', 'grupo', 'hora', 'mensaje', 'muro', 'nuevo', 'plan', 'premio'])
  for (const mal of [['otro'], 'dia', { a: 1 }]) await assert.rejects(elige(mal), /no válida/)
  await db.query('update app.perfiles set zona = $1 where id = $2', [zonaA(9), ana])
  await escribir(caro)
  assert.deepEqual(await pedir(), [D('ana')]); assert.deepEqual(await pedir(), [D('ana')], 'primero el mensaje, en la vuelta siguiente la frase')
  assert.equal((await ver()).tipo, 'mensaje'); assert.equal(await ver(), null)
  assert.deepEqual(await pedir(), [])
  assert.deepEqual((await elige([])).avisa, [])
  await db.exec('update app.avisos set enviado = null; truncate app.avisados'); await plan(ana, 60, [juli])
  assert.deepEqual(await pedir(), [], 'con todo apagado no llega nada')
  await elige(['dia']); assert.deepEqual(await pedir(), [D('ana')]); assert.equal(await ver(), null)
  await elige(['plan']); await pedir()
  await como(caro, 'avisar_alta', { p_endpoint: D('ana'), p_hora: 9 })
  assert.equal(await ver(), null, 'si en ese celular entra otra persona, no ve lo de la anterior')
})

test('Respaldo: exige la clave, incluye cada tabla o dice por qué no, y se puede restaurar en una base vacía', async () => {
  const { db, como, cargar, ana, caro, juli, escribir, plan, hoy } = await lista()
  await cargar(ana, 'correr', 'medio', 40); await cargar(caro, 'yoga', 'suave', 60, -2); await cargar(juli, 'bici', 'suave', 90, -1)
  await como(ana, 'actualizar_perfil', { p_cambios: { peso_kg: 61.5 } })
  await como(ana, 'fijar_meta', { p_periodo: 'semana', p_inicio: hoy, p_tipo: 'minutos', p_objetivo: 300, p_repetir: true })
  await plan(ana, 600, [caro]); await escribir(caro)
  await assert.rejects(como(null, 'respaldo', { p_clave: 'x'.repeat(64) }), /No autorizado/)
  await assert.rejects(como(ana, 'respaldo', { p_clave: CLAVE }), /permission denied/)
  const copia = await como(null, 'respaldo', { p_clave: CLAVE })
  const { rows } = await db.query<any>(`select tablename t from pg_tables where schemaname = 'app' order by 1`)
  const afuera = ['ajustes', 'auditoria', 'avisados', 'avisos', 'deporte_met', 'deportes', 'insignias', 'mensajes', 'niveles', 'premios', 'ropas', 'tipos_reloj']
  assert.deepEqual(rows.map(r => r.t), [...Object.keys(copia).filter(k => k !== 'hecho' && k !== 'personas'), ...afuera].sort(), 'tabla nueva: sumarla a app.del_respaldo() o a esta lista de lo que queda afuera')
  assert.doesNotMatch(JSON.stringify(copia), /Secreto entre|fcm\.googleapis/)

  const otra = await base()
  const { rows: [{ r }] } = await otra.db.query<any>('select app.restaurar($1) r', [JSON.stringify(copia)])
  assert.equal(r.personas, 4); assert.equal(r.actividades, 3)
  for (const t of Object.keys(copia).filter(k => !['hecho', 'personas'].includes(k))) {
    const q = `select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text), '[]') j from app.${t} t`
    assert.deepEqual((await otra.db.query<any>(q)).rows, (await db.query<any>(q)).rows, t)
  }
  const [a, b] = [await como(ana, 'yo'), await otra.como(ana, 'yo')]
  assert.deepEqual({ ...b, avisos: 0 }, { ...a, avisos: 0 })
  await otra.cargar(ana, 'caminar', 'medio', 30)
  assert.ok((await otra.como(ana, 'yo')).xp > a.xp, 'se puede seguir usando')
  assert.equal((await otra.db.query<any>('select app.restaurar($1) r', [JSON.stringify(copia)])).rows[0].r.actividades, 0, 'repetirlo no duplica')
  await assert.rejects(otra.db.query(`select app.restaurar('{}')`), /no es una copia/)
})

/** Corre el service worker real con el navegador simulado. */
function celular(respuesta: unknown, { estado = 200, servidor = true, abierta = false } = {}) {
  const oye: Record<string, (e: any) => void> = {}, mostrados: any[] = [], pedidos: any[] = [], hecho: any[] = []
  const g: any = {
    Date, Math, JSON, Promise, Number, AbortSignal, location: { origin: 'https://move.test' }, caches: {},
    clients: { matchAll: async () => abierta ? [{ focus: async () => hecho.push('al frente'), postMessage: (m: any) => hecho.push(m) }] : [], openWindow: async (u: string) => hecho.push(u) },
    fetch: async (url: string, o: any) => { pedidos.push({ url, ...o }); if (respuesta instanceof Error) throw respuesta; return { ok: estado === 200, json: async () => respuesta } },
  }
  g.self = { addEventListener: (n: string, f: any) => { oye[n] = f }, registration: { pushManager: { getSubscription: async () => ({ endpoint: D('ana') }) }, showNotification: async (titulo: string, o: any) => { mostrados.push({ titulo, ...o }) } } }
  let f = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8').replace('const MENSAJES = []', `const MENSAJES = [{ q: 'Luciana Aymar', t: 'Frase' }]`)
  if (servidor) f = f.replace('const SERVIDOR = null', `const SERVIDOR = { url: 'https://x.supabase.co', clave: 'publica' }`)
  vm.runInNewContext(f, g)
  const corre = async (n: string, e: any) => { let p: any; oye[n]({ ...e, waitUntil: (x: any) => { p = x } }); await p }
  return { pedidos, hecho, llega: async () => { await corre('push', {}); return mostrados.at(-1) }, tocar: () => corre('notificationclick', { notification: { close() {}, data: mostrados.at(-1).data } }) }
}

test('En el celular: pregunta qué mostrar, arma el texto y abre la pantalla que corresponde', async () => {
  const c = celular({ tipo: 'mensaje', quien: 'Caro', mas: 0, ir: 'mensajes/abc-1' }), m = await c.llega()
  assert.deepEqual([m.titulo, m.body, m.tag, m.renotify], ['Caro te escribió', 'Tocá para leer y contestar.', 'mensaje', true])
  assert.equal(c.pedidos[0].url, 'https://x.supabase.co/rest/v1/rpc/aviso_para'); assert.deepEqual(JSON.parse(c.pedidos[0].body), { p_endpoint: D('ana') }); assert.equal(c.pedidos[0].headers.apikey, 'publica')
  await c.tocar(); assert.deepEqual(c.hecho, ['./?ir=mensajes/abc-1'])
  const abierta = celular({ tipo: 'mensaje', quien: 'Caro', mas: 2, ir: 'mensajes' }, { abierta: true })
  assert.equal((await abierta.llega()).titulo, 'Caro y 2 más te escribieron')
  await abierta.tocar(); assert.equal(JSON.stringify(abierta.hecho), JSON.stringify(['al frente', { ir: 'mensajes' }]))
  const d = new Date(), iso = (n: number) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return [x.getFullYear(), String(x.getMonth() + 1).padStart(2, '0'), String(x.getDate()).padStart(2, '0')].join('-') }
  const plan = async (n: number) => (await celular({ tipo: 'plan', quien: 'Juli', mas: 0, deporte: 'Correr', fecha: iso(n), hora: '19:00', ir: 'plan/x' }).llega()).body
  assert.equal(await plan(0), 'Correr, hoy a las 19:00'); assert.equal(await plan(1), 'Correr, mañana a las 19:00'); assert.match(await plan(5), /^Correr, [a-zéá]+ \d{1,2} a las 19:00$/)
  const h = await celular({ tipo: 'hora', deporte: 'Correr', hora: '19:00', zona: 'Costanera', van: 3, ir: 'plan/x' }).llega()
  assert.deepEqual([h.titulo, h.body], ['Tu plan es a las 19:00', 'Correr en Costanera. Van 3'])
  const p = async (o: any) => { const m = await celular({ tipo: 'premio', ir: 'atleta', ...o }).llega(); return [m.titulo, m.body] }
  assert.deepEqual(await p({ clase: 'pose', que: 'Bicicleta', mas: 0 }), ['Tu atleta aprendió: bicicleta', 'Tocá para usarlo en tu atleta.'])
  assert.deepEqual(await p({ clase: 'ropa', que: 'Azul', mas: 2 }), ['Desbloqueaste: azul', 'Y 2 más. Tocá para usarlo en tu atleta.'])
  const nv = await celular({ tipo: 'nuevo', quien: 'Caro', deporte: 'Tenis', fecha: iso(1), hora: '19:00', zona: 'Costanera', ir: 'plan/x' }).llega()
  assert.deepEqual([nv.titulo, nv.body, nv.tag], ['Caro busca con quién: tenis', 'Mañana a las 19:00, en Costanera. ¿Te sumás?', 'plan/x'])
})

test('En el celular: sin nada para mostrar, sin conexión o con la base sin actualizar, llega la frase del día', async () => {
  for (const c of [celular(null), celular(new Error('sin conexión')), celular({ message: 'no existe' }, { estado: 404 }), celular(null, { servidor: false })]) {
    const m = await c.llega(); assert.deepEqual([m.titulo, m.body, m.tag], ['Luciana Aymar', 'Frase', 'dia'])
    await c.tocar(); assert.deepEqual(c.hecho, ['./?ir=inicio'])
  }
})
