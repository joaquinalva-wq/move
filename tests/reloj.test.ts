import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'
import vm from 'node:vm'
import { claveDe, datoDe, deporteDe, leerReloj } from '../src/reloj'
import { armarConector } from '../src/conector'
import { ACCESORIOS, BARBAS, CORTES, ETAPAS, FIGURAS, FONDOS, MEJOR, PEINADOS, ROPAS, TINTES } from '../src/ropas'
import { base } from './ayuda'

const texto = (t: string) => new TextEncoder().encode(t), INICIO = Date.parse('2026-12-20T13:00:00Z')

/** Arma un FIT mínimo: una definición con campo de desarrollador, un punto suelto y dos sesiones. */
function fit(sesiones: [number, number, number, number][], le = true) {
  const o: number[] = [], n = (v: number, l: number) => { const b = Array.from({ length: l }, (_, i) => (v >>> (8 * i)) & 255); o.push(...(le ? b : b.reverse())) }
  o.push(0x41, 0, le ? 0 : 1); n(20, 2); o.push(1, 253, 4, 0x86)                      // definición 1: punto
  o.push(0x60, 0, le ? 0 : 1); n(18, 2); o.push(6, 2, 4, 0x86, 8, 4, 0x86, 9, 4, 0x86, 5, 1, 0, 6, 1, 0, 14, 2, 0x84, 1, 0, 2, 0) // definición 0: sesión
  o.push(1); n(1, 4); o.push(0x80 | 1 << 5 | 3); n(2, 4)                               // punto común y punto con hora comprimida
  for (const [sport, sub, seg, m] of sesiones) { o.push(0); n(INICIO / 1000 - 631065600, 4); n(seg * 1000, 4); n(m * 100, 4); o.push(sport, sub); n(0xffff, 2); o.push(7, 7) }
  const c = new Uint8Array(14 + o.length + 2), v = new DataView(c.buffer); v.setUint8(0, 14); v.setUint32(4, o.length, true); c.set(texto('.FIT'), 8); c.set(o, 14)
  return c
}
/** ZIP con un archivo de más adelante, como los que arma Garmin Connect. */
function zip(nombre: string, d: Uint8Array) {
  const partes: Buffer[] = [], indice: Buffer[] = []; let pos = 0
  for (const [nom, dato] of [['leeme.txt', texto('hola')], [nombre, d]] as const) {
    const z = deflateRawSync(dato), l = Buffer.alloc(30), c = Buffer.alloc(46), t = Buffer.from(nom)
    l.writeUInt32LE(0x04034b50); l.writeUInt16LE(8, 8); l.writeUInt16LE(t.length, 26)
    c.writeUInt32LE(0x02014b50); c.writeUInt16LE(8, 10); c.writeUInt32LE(z.length, 20); c.writeUInt16LE(t.length, 28); c.writeUInt32LE(pos, 42)
    partes.push(l, t, z); indice.push(c, t); pos += 30 + t.length + z.length
  }
  const f = Buffer.alloc(22); f.writeUInt32LE(0x06054b50); f.writeUInt16LE(2, 10); f.writeUInt32LE(pos, 16)
  return new Uint8Array(Buffer.concat([...partes, ...indice, f]))
}

test('reloj: lee FIT, también en ZIP y con los bytes al revés', async () => {
  for (const b of [fit([[1, 0, 1800, 5000]]), fit([[1, 0, 1800, 5000]], false), zip('1.fit', fit([[1, 0, 1800, 5000]]))]) {
    const t = await leerReloj(b)
    assert.deepEqual([t.deporte, t.minutos, t.inicio, Math.round(t.kmh!)], ['correr', 30, INICIO, 10])
  }
  assert.equal((await leerReloj(fit([[64, 85, 5400, 0]]))).deporte, 'padel')
  assert.equal((await leerReloj(fit([[10, 20, 2400, 0]]))).deporte, 'pesas')
  assert.equal((await leerReloj(fit([[73, 90, 2400, 0]]))).deporte, 'hockey')
  assert.equal((await leerReloj(fit([[2, 58, 2400, 0]]))).deporte, 'bici_fija')
  assert.equal((await leerReloj(fit([[53, 53, 2400, 0]]))).deporte, null, 'lo que no conocemos lo elige la persona')
  const tri = await leerReloj(fit([[5, 18, 900, 750], [2, 7, 2700, 20000], [1, 0, 1500, 5000]]))
  assert.deepEqual([tri.deporte, tri.minutos], ['bici', 45], 'de varias, la más larga')
})

test('reloj: lee TCX y GPX', async () => {
  const tcx = await leerReloj(texto(`<TrainingCenterDatabase><Activities><Activity Sport="Biking"><Id>2026-12-20T13:00:00.000Z</Id>
    <Lap StartTime="x"><TotalTimeSeconds>1200.0</TotalTimeSeconds><DistanceMeters>8000.0</DistanceMeters><Track><Trackpoint><DistanceMeters>5</DistanceMeters></Trackpoint></Track></Lap>
    <Lap StartTime="y"><TotalTimeSeconds>600.0</TotalTimeSeconds><DistanceMeters>4000.0</DistanceMeters></Lap></Activity></Activities></TrainingCenterDatabase>`))
  assert.deepEqual([tcx.deporte, tcx.minutos, tcx.kmh, tcx.inicio], ['bici', 30, 24, INICIO])
  const gpx = await leerReloj(texto(`<?xml version="1.0"?><gpx><metadata><time>2026-12-20T12:00:00Z</time></metadata><trk><type>trail_running</type><trkseg>
    <trkpt lat="-34.60" lon="-58.40"><ele>5</ele><time>2026-12-20T13:00:00Z</time></trkpt><trkpt lat="-34.63" lon="-58.40"><time>2026-12-20T13:20:00Z</time></trkpt></trkseg></trk></gpx>`))
  assert.deepEqual([gpx.deporte, gpx.minutos, gpx.inicio, Math.round(gpx.kmh!)], ['correr', 20, INICIO, 10])
})

test('reloj: un archivo ajeno o dañado se avisa con palabras claras', async () => {
  for (const b of [texto('hola'), new Uint8Array(0), fit([]), fit([[1, 0, 1800, 5000]]).slice(0, 30), zip('foto.jpg', texto('x')), texto('<gpx></gpx>')]) await assert.rejects(leerReloj(b), /No pudimos leer ese archivo/)
})

test('reloj: el mismo archivo da siempre la misma clave', async () => {
  const [a, b, c] = await Promise.all([fit([[1, 0, 1800, 5000]]), zip('a.fit', fit([[1, 0, 1800, 5000]])), texto('<gpx><trkpt lat="1" lon="1"><time>2026-12-20T14:00:00Z</time></trkpt><trkpt lat="1" lon="1"><time>2026-12-20T14:10:00Z</time></trkpt></gpx>')].map(async x => claveDe(await leerReloj(x))))
  assert.equal(a, b); assert.notEqual(a, c); assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/)
})

test('la web y la base coinciden en deportes, distancia del reloj y ropa', async () => {
  const { db } = await base()
  for (const { tipo, deporte } of (await db.query('select tipo, deporte from app.tipos_reloj')).rows as any[]) assert.equal(deporteDe(tipo), deporte, tipo)
  for (const d of (await db.query('select id, medida, tope::float from app.deportes')).rows as any[]) for (const v of [0, 2, 3, 4.5, 5.6, 8, 9.7, 16, 22.5, 30]) for (const min of [7, 40]) {
    const { rows } = await db.query('select app.dato_reloj($1, $2::numeric, $3::numeric)::float e', [d.id, v / 3.6, min * 60]); assert.equal(datoDe(d, v, min), (rows[0] as any).e, `${d.id} a ${v}`)
  }
  // Todo lo que se puede ganar tiene su color, su dibujo o su movimiento, y no sobra nada.
  const premios = (await db.query('select tipo, valor from app.premios')).rows as any[], de = (t: string) => premios.filter(x => x.tipo === t).map(x => x.valor).sort()
  assert.deepEqual(de('ropa'), ROPAS.map(x => x.id).sort()); assert.deepEqual(((await db.query('select id from app.ropas')).rows as any[]).map(x => x.id).sort(), de('ropa'))
  assert.deepEqual(de('pelo'), PEINADOS.map(x => String(x[0])).sort()); assert.deepEqual(de('tinte'), Object.keys(TINTES).sort())
  assert.deepEqual(de('accesorio'), ['nada', ...ACCESORIOS].sort()); assert.deepEqual(de('corte'), [...CORTES].sort()); assert.deepEqual(de('barba'), [...BARBAS].sort()); assert.deepEqual(de('fondo'), [...FONDOS].sort())
  assert.equal(ETAPAS.length, 8)
  const poses = Object.keys(JSON.parse(readFileSync(new URL('../src/atletas.json', import.meta.url), 'utf8')))
  for (const { id, pose } of (await db.query('select id, pose from app.deportes')).rows as any[]) { assert.equal(MEJOR[id] ?? pose, pose, id); assert.ok(poses.includes(pose), pose) }
  assert.deepEqual(de('pose'), poses.filter(p => de('pose').includes(p)).sort())
  for (const [p] of FIGURAS) assert.ok(poses.includes(p), p)
})

/** Corre el conector real, como en Google, con Garmin y MOVE simulados. mover: qué contesta MOVE a cada lista. */
function garmin(o: { paginas?: any[][]; codigo?: number; clave?: string; mover?: (l: any[]) => Promise<any> | any; memoria?: Record<string, string>; compartido?: boolean; sinPermiso?: boolean } = {}) {
  const pedidos: any[] = [], registro: string[] = [], caja: Record<string, string> = {}, props = o.memoria ?? {}; let relojes: string[] = ['viejo']
  const da = (c: number, x: any) => ({ getResponseCode: () => c, getContentText: () => JSON.stringify(x) })
  const g: any = { Math, JSON, String, Date, Error, console: { log: (t: string) => registro.push(t) }, Session: { getScriptTimeZone: () => 'America/Argentina/Buenos_Aires' },
    Utilities: { formatDate: (d: Date, z: string) => d.toLocaleDateString('sv', { timeZone: z }) },
    PropertiesService: { getUserProperties: () => ({ getProperty: (k: string) => props[k] ?? null, setProperty: (k: string, v: string) => { props[k] = v }, setProperties: (x: object) => { Object.assign(props, x) }, deleteProperty: (k: string) => { delete props[k] } }) },
    LockService: { getUserLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    HtmlService: { createHtmlOutput: (t: string) => { const h = { t, setTitle: () => h, addMetaTag: () => h }; return h } },
    CacheService: { getUserCache: () => ({ get: (k: string) => caja[k] ?? null, put: (k: string, v: string) => { caja[k] = v }, remove: (k: string) => { delete caja[k] } }) },
    ScriptApp: { AuthMode: { FULL: 'FULL' }, AuthorizationStatus: { REQUIRED: 'REQUIRED' }, getAuthorizationInfo: () => ({ getAuthorizationStatus: () => o.sinPermiso ? 'REQUIRED' : 'NOT_REQUIRED', getAuthorizationUrl: () => 'https://accounts.google.com/permiso' }), getProjectTriggers: () => [...relojes], deleteTrigger: (t: string) => { relojes = relojes.filter(x => x !== t) }, newTrigger: (n: string) => ({ timeBased: () => ({ everyHours: () => ({ create: () => relojes.push(n) }) }) }) },
    UrlFetchApp: { fetch: (url: string, x: any) => { pedidos.push({ url, ...x })
      if (url.endsWith('/token')) return da(o.codigo ?? 200, { access_token: 'pase' })
      if (url.includes('garmin.com')) return da(200, o.paginas?.[Number(new URL(url).searchParams.get('start')) / 50] ?? [])
      const l = JSON.parse(x.payload).p_actividades, r = o.mover?.(l) ?? { cargadas: l?.length ?? 0, salteadas: 0, desde: '2026-11-01' }
      return r.message ? da(400, r) : da(200, r) } } }
  const armado = armarConector(readFileSync(new URL('../apps-script/garmin.gs', import.meta.url), 'utf8'), 'https://x.supabase.co', 'publica', o.compartido ? '' : 'c'.repeat(64))
  vm.runInNewContext(armado.replace("CLAVE_GARMIN = ''", `CLAVE_GARMIN = '${o.compartido ? '' : o.clave ?? ' clave-de-prueba '}'`), g)
  return { g, pedidos, registro, props, relojes: () => relojes, mandado: () => pedidos.filter(p => p.url.endsWith('/rpc/reloj')).flatMap(p => JSON.parse(p.payload).p_actividades ?? []) }
}
const CORRIDA = { activityId: 9001, activityName: 'Vuelta con Ana', activityType: { typeKey: 'running' }, startTimeLocal: '2026-12-20 09:00:00', duration: 1800.5, averageSpeed: 2.8, averageHR: 150, vigorousIntensityMinutes: 20, moderateIntensityMinutes: 8, startLatitude: -34 }

test('Garmin: el conector pide el pase, manda solo lo necesario y queda programado una sola vez', () => {
  const a = garmin({ paginas: [[CORRIDA, { activityId: 1, isParent: true, activityType: { typeKey: 'multi_sport' }, startTimeLocal: '2026-12-20 09:00:00' }]] })
  a.g.conectar(); a.g.traer()
  assert.equal(a.pedidos[1].headers.Authorization, 'ApiKey clave-de-prueba')
  assert.equal(a.pedidos[2].headers.Authorization, 'Bearer pase')
  assert.equal(a.pedidos.filter(p => p.url.endsWith('/token')).length, 1, 'el pase se reutiliza')
  assert.deepEqual(a.relojes(), ['traer'], 'reemplaza lo programado antes')
  assert.deepEqual(a.mandado()[0], { id: '9001', tipo: 'running', fecha: '2026-12-20', segundos: 1800.5, velocidad: 2.8, vatios: null, intensidad: 'fuerte' })
  assert.ok(!JSON.stringify(a.pedidos.filter(p => p.url.includes('supabase'))).match(/clave-de-prueba|150|Ana|-34/), 'a MOVE no llegan la clave, el pulso, el nombre ni el lugar')
  assert.ok(!a.registro.join().includes('clave-de-prueba'))
})

test('Garmin: la primera vez trae todo desde la inscripción, de a 50; después, una semana antes de la última vez', () => {
  const muchas = (n: number, d: number) => Array.from({ length: n }, (_, i) => ({ ...CORRIDA, activityId: d + i })), memoria = {}
  const a = garmin({ paginas: [muchas(50, 0), muchas(50, 100), muchas(7, 200)], memoria }); a.g.conectar()
  const de = (x: ReturnType<typeof garmin>) => x.pedidos.filter(p => p.url.includes('/search/')).map(p => new URL(p.url).searchParams)
  assert.deepEqual(de(a).map(p => [p.get('startDate'), p.get('start')]), [['2026-11-01', '0'], ['2026-11-01', '50'], ['2026-11-01', '100']])
  assert.equal(a.mandado().length, 107)
  const b = garmin({ memoria }); b.g.traer()
  assert.ok(de(b)[0].get('startDate')! > '2026-11-01')
  const vencida = { AL_DIA: 'c'.repeat(64) + ' 2026-11-20' }, v = garmin({ memoria: vencida }); v.g.traer()
  assert.ok(['2026-11-12', '2026-11-13'].includes(de(v)[0].get('startDate')!), 'si estuvo sin funcionar, retoma donde quedó')
  const c = garmin({ memoria, mover: () => ({ cargadas: 0, salteadas: 0, desde: '2999-01-01' }) }); c.g.traer()
  assert.equal(de(c)[0].get('startDate'), '2999-01-01', 'nunca pide algo anterior a la inscripción')
})

test('Garmin: la intensidad sale de los minutos del reloj, o de las zonas de pulso', () => {
  const { g } = garmin(), i = (x: object) => g.intensidad_({ duration: 3600, ...x })
  assert.equal(i({}), null); assert.equal(i({ averageHR: 120 }), null)
  assert.equal(i({ vigorousIntensityMinutes: 30 }), 'fuerte'); assert.equal(i({ vigorousIntensityMinutes: 29, moderateIntensityMinutes: 1 }), 'media')
  assert.equal(i({ vigorousIntensityMinutes: 5, moderateIntensityMinutes: 10 }), 'suave')
  assert.equal(i({ hrTimeInZone_1: 3000, hrTimeInZone_2: 600 }), 'suave'); assert.equal(i({ hrTimeInZone_3: 1500, hrTimeInZone_4: 600 }), 'media'); assert.equal(i({ hrTimeInZone_4: 1000, hrTimeInZone_5: 900 }), 'fuerte')
})

test('Garmin: cada problema se explica, y al desconectarse se apaga solo', () => {
  assert.throws(() => garmin({ clave: '' }).g.conectar(), /pegala entre las comillas/)
  assert.throws(() => garmin({ codigo: 401 }).g.conectar(), /vencida o mal pegada/)
  assert.throws(() => garmin({ codigo: 503 }).g.conectar(), /se vuelve a intentar/)
  const k = garmin({ codigo: 401 }), listas = (x: typeof k) => x.pedidos.filter(p => p.url.endsWith('/rpc/reloj')).map(p => JSON.parse(p.payload).p_actividades)
  assert.throws(() => k.g.traer()); assert.deepEqual(listas(k), [null], 'con la clave vencida no da señal')
  const n = garmin(); n.g.traer(); assert.deepEqual(listas(n), [null, []], 'sin nada nuevo, la da igual')
  const a = garmin({ mover: () => ({ message: 'Este conector ya no está conectado a MOVE.' }) })
  assert.throws(() => a.g.traer(), /se apagó solo/); assert.deepEqual(a.relojes(), [])
  assert.throws(() => armarConector('otra cosa', 'u', 'p', 'c'), /conector/)
})

test('Garmin desde el celular: la clave se prueba antes de guardarla, queda en la cuenta de cada persona y suma sola', () => {
  const uno = 'a'.repeat(64), dos = 'b'.repeat(64), memoria: Record<string, string> = {}
  const a = garmin({ compartido: true, memoria, paginas: [[CORRIDA]] })
  assert.equal(a.g.vincular(' clave-de-\nana-123 ', uno).cargadas, 1)
  assert.deepEqual([memoria.CLAVE, memoria.CODIGO, a.relojes()], ['clave-de-ana-123', uno, ['traer']])
  assert.ok(a.pedidos.filter(p => p.url.endsWith('/rpc/reloj')).every(p => JSON.parse(p.payload).p_codigo === uno))
  assert.ok(!JSON.stringify(a.pedidos.filter(p => p.url.includes('supabase'))).includes('clave-de-ana'), 'a MOVE no llega la clave')
  // A la hora, sin nadie delante, sigue con lo guardado.
  const h = garmin({ compartido: true, memoria, paginas: [[CORRIDA]] }); h.g.traer()
  assert.equal(h.pedidos.find(p => p.url.endsWith('/token')).headers.Authorization, 'ApiKey clave-de-ana-123'); assert.equal(h.mandado().length, 1)
  // Un intento que sale mal lo explica y no toca la conexión que andaba.
  const igual = (x: ReturnType<typeof garmin>) => assert.deepEqual([memoria.CLAVE, memoria.CODIGO, x.relojes()], ['clave-de-ana-123', uno, ['viejo']])
  for (const [o, clave, codigo, dice] of [
    [{ codigo: 401 }, 'otra-clave-123', dos, /Copiala entera y probá de nuevo/], [{ codigo: 503 }, 'otra-clave-123', dos, /Esperá unos minutos/],
    [{ mover: () => ({ message: 'Este conector ya no está conectado a MOVE.' }) }, 'otra-clave-123', dos, /enlace ya no sirve/],
    [{}, '  ', dos, /Pegá la clave/], [{}, 'otra-clave-123', 'x', /incompleto/]] as const) { const x = garmin({ compartido: true, memoria, ...o }); assert.match(x.g.vincular(clave, codigo).error, dice); igual(x) }
  // Una clave nueva reemplaza a la anterior, sin usar el pase viejo.
  const n = garmin({ compartido: true, memoria }); n.g.traer(); n.g.vincular('clave-nueva-456', dos)
  assert.equal(n.pedidos.filter(p => p.url.endsWith('/token')).at(-1).headers.Authorization, 'ApiKey clave-nueva-456'); assert.equal(memoria.CODIGO, dos)
  // Al desconectarse desde MOVE se apaga y se olvida la clave.
  const f = garmin({ compartido: true, memoria, mover: () => ({ message: 'Este conector ya no está conectado a MOVE.' }) })
  assert.throws(() => f.g.traer(), /se apagó solo/); assert.deepEqual([memoria, f.relojes()], [{}, []])
})

test('Garmin desde el celular: la página muestra lo que corresponde y no deja colar nada en la dirección', () => {
  const ver = (codigo?: string, o = {}) => garmin({ compartido: true, ...o }).g.doGet({ parameter: codigo ? { codigo } : {} }).t as string, c = 'a'.repeat(64)
  assert.match(ver(c), /Pegá tu clave de Garmin/); assert.ok(ver(c).includes(c))
  assert.match(ver(), /Entrá desde MOVE/); assert.match(ver(undefined, { memoria: { CODIGO: c } }), /está conectado/)
  assert.match(ver(c, { sinPermiso: true }), /accounts\.google\.com\/permiso/)
  const malo = '"><script>alert(1)</script>'; assert.ok(!ver(malo).includes('alert(1)'))
  const guion = readFileSync(new URL('../apps-script/garmin.gs', import.meta.url), 'utf8')
  assert.ok(!/getScript(Properties|Cache)/.test(guion), 'nada se guarda en un lugar común a todas las personas')
})

test('Garmin: lo que manda el conector, la base lo entiende', async () => {
  const { como, persona, hoy } = await base(), a = await persona('Ana'), { codigo } = await como(a, 'conectar_reloj')
  const x = garmin({ paginas: [[{ ...CORRIDA, startTimeLocal: hoy + ' 09:00:00' }]] }); x.g.conectar()
  assert.equal((await como(null, 'reloj', { p_codigo: codigo, p_actividades: JSON.stringify(x.mandado()) })).cargadas, 1)
  const m = await como(a, 'mi_reloj'); assert.deepEqual([m.traidas, m.ultima.deporte, m.ultima.minutos, m.ultima.dato], [1, 'correr', 30, 5.04])
})
