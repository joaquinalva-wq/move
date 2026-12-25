import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'
import vm from 'node:vm'
import { claveDe, datoDe, deporteDe, leerReloj } from '../src/reloj'
import { ROPAS } from '../src/ropas'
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
  const ropas = (await db.query('select * from app.ropas')).rows as any[]
  assert.deepEqual(ropas.map(x => [x.id, x.nivel]).sort(), ROPAS.map(x => [x.id, x.nivel]).sort())
})

/** Corre el script real junto con el otro, como en Google, con Garmin y Supabase simulados. */
function garmin(lista: any[], codigo = 200) {
  const pedidos: any[] = [], registro: string[] = [], relojes: string[] = [], memoria: Record<string, string> = {}
  const props: Record<string, string> = { CLAVE: 'c'.repeat(64), GARMIN_CLAVE: ' clave-de-prueba ' }
  const da = (c: number, x: any) => ({ getResponseCode: () => c, getContentText: () => JSON.stringify(x) })
  const g: any = { Math, JSON, String, Date, Error, console: { log: (t: string) => registro.push(t) }, Session: { getScriptTimeZone: () => 'America/Argentina/Buenos_Aires' },
    Utilities: { formatDate: (d: Date, z: string) => d.toLocaleDateString('sv', { timeZone: z }) }, PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props[k] ?? null }) },
    CacheService: { getScriptCache: () => ({ get: (k: string) => memoria[k] ?? null, put: (k: string, v: string) => { memoria[k] = v }, remove: (k: string) => { delete memoria[k] } }) },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: (n: string) => ({ timeBased: () => ({ everyHours: () => ({ create: () => relojes.push(n) }) }) }) },
    UrlFetchApp: { fetch: (url: string, o: any) => { pedidos.push({ url, ...o }); return url.endsWith('/token') ? da(codigo, { access_token: 'pase' }) : url.includes('garmin.com') ? da(200, lista) : da(200, { cargadas: 1, salteadas: 0 }) } } }
  const leer = (f: string) => readFileSync(new URL('../apps-script/' + f, import.meta.url), 'utf8')
  vm.runInNewContext(leer('recordatorio.gs').replace("SUPABASE_URL: ''", "SUPABASE_URL: 'https://x.supabase.co'").replace("CLAVE_PUBLICA: ''", "CLAVE_PUBLICA: 'p'").replace("SITIO: ''", "SITIO: 'https://move.test'") + '\n' + leer('garmin.gs'), g)
  return { g, pedidos, registro, relojes, props, memoria }
}

test('Garmin: pide el pase, manda solo lo necesario y la base lo entiende', async () => {
  const a = garmin([{ activityId: 9001, activityName: 'Vuelta con Ana', activityType: { typeKey: 'running' }, startTimeLocal: '2026-12-20 09:00:00', duration: 1800.5, averageSpeed: 2.8, averageHR: 150, startLatitude: -34 }, { activityId: 1, isParent: true, activityType: { typeKey: 'multi_sport' }, startTimeLocal: '2026-12-20 09:00:00', duration: 1 }])
  a.g.prepararGarmin(); a.g.traerDeGarmin()
  assert.equal(a.pedidos[0].headers.Authorization, 'ApiKey clave-de-prueba')
  assert.equal(a.pedidos[1].headers.Authorization, 'Bearer pase')
  assert.equal(a.pedidos.filter(p => p.url.endsWith('/token')).length, 1, 'el pase se reutiliza')
  assert.deepEqual(a.relojes, ['traerDeGarmin'])
  const mandado = JSON.parse(a.pedidos.find(p => p.url.endsWith('/rpc/reloj')).payload)
  assert.deepEqual(mandado.p_actividades, [{ id: '9001', tipo: 'running', fecha: '2026-12-20', segundos: 1800.5, velocidad: 2.8 }])
  assert.ok(!a.registro.join().includes('clave-de-prueba'))
})

test('Garmin: sin clave o con la clave vencida lo dice, y sin actividades no molesta a la base', () => {
  const a = garmin([], 401); assert.throws(() => a.g.traerDeGarmin(), /vencida o mal pegada/)
  const b = garmin([]); delete b.props.GARMIN_CLAVE; assert.throws(() => b.g.traerDeGarmin(), /Falta la propiedad GARMIN_CLAVE/)
  const c = garmin([]); c.g.traerDeGarmin(); assert.ok(!c.pedidos.some(p => p.url.includes('supabase')))
})
