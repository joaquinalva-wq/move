import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, createPublicKey, verify } from 'node:crypto'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { kcalDe, PORTADA } from '../src/reglas'

/** Corre el script real de Google Apps Script con los servicios de Google simulados. */
function guion(cupo: number, respuesta: any[], codigo = 200, avisos: Record<string, number> = {}, copia: any = { perfiles: [{ alias: 'Ana' }], actividades: [] }) {
  const cada: number[] = [], disco: { id: string; nombre: string; texto: string; borrado: boolean }[] = [], hoy = { dia: '2026-12-25' }
  const archivo = (a: any) => ({ getId: () => a.id, getName: () => a.nombre, setTrashed: (x: boolean) => { a.borrado = x } })
  const carpeta = { getId: () => 'carpeta', isTrashed: () => false, createFile: (nombre: string, texto: string) => { const a = { id: 'a' + disco.length, nombre, texto, borrado: false }; disco.push(a); return archivo(a) }, getFiles: () => { const l = disco.filter(a => !a.borrado).map(archivo); return { hasNext: () => l.length > 0, next: () => l.shift() } } }
  const props: Record<string, string> = {}, mails: any[] = [], pedidos: any[] = [], empujes: any[] = [], registro: string[] = []
  const g: any = {
    Math, JSON, String, Date, Error, console: { log: (t: string) => registro.push(t) },
    DriveApp: { getFolderById: (id: string) => { if (id !== 'carpeta') throw new Error('No existe'); return carpeta }, createFolder: () => carpeta },
    Utilities: { formatDate: () => hoy.dia, base64EncodeWebSafe: (b: number[]) => Buffer.from(b).toString('base64').replaceAll('+', '-').replaceAll('/', '_'), newBlob: (t: string) => ({ getBytes: () => [...new Int8Array(Buffer.from(t))] }), getUuid: () => crypto.randomUUID(), DigestAlgorithm: {}, Charset: {}, computeDigest: (_: any, t: string) => [...new Int8Array(createHash('sha256').update(t).digest())] },
    PropertiesService: { getScriptProperties: () => ({ setProperty: (k: string, v: string) => { props[k] = v }, getProperty: (k: string) => props[k] ?? null }) },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: (n: number) => ({ create() { cada.push(n) } }) }) }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'casilla@ejemplo.test' }) },
    MailApp: { getRemainingDailyQuota: () => cupo, sendEmail: (m: any) => mails.push(m) },
    UrlFetchApp: { fetch: (url: string, o: any) => {
      if (url in avisos) { empujes.push({ url, ...o }); return { getResponseCode: () => avisos[url] } }
      if (url.endsWith('/avisos')) { const p = JSON.parse(o.payload); pedidos.push({ url, payload: p }); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(p.p_limite ? Object.keys(avisos) : []) } }
      if (url.endsWith('/respaldo')) { pedidos.push({ url, payload: JSON.parse(o.payload) }); return { getResponseCode: () => copia ? 200 : 404, getContentText: () => JSON.stringify(copia ?? 'no existe') } }
      pedidos.push({ url, ...o, payload: JSON.parse(o.payload) }); return { getResponseCode: () => codigo, getContentText: () => JSON.stringify(respuesta) } } },
  }
  const fuente = readFileSync(new URL('../apps-script/recordatorio.gs', import.meta.url), 'utf8')
    .replace("SUPABASE_URL: ''", "SUPABASE_URL: 'https://x.supabase.co'").replace("CLAVE_PUBLICA: ''", "CLAVE_PUBLICA: 'sb_publishable_x'").replace("SITIO: ''", "SITIO: 'https://move.test'")
  vm.runInNewContext(fuente, g)
  return { g, cada, disco, hoy, props, mails, empujes, pedidos, registro, get mailsPedidos() { return pedidos.filter(p => p.url.endsWith('/recordatorios')) } }
}

test('Apps Script: la clave no se muestra y su huella coincide', () => {
  const { g, props, registro } = guion(100, [])
  g.preparar()
  assert.ok(props.CLAVE.length >= 32)
  assert.ok(registro[0].includes(createHash('sha256').update(props.CLAVE).digest('hex')))
  assert.ok(!registro[0].includes(props.CLAVE))
})

test('Apps Script: respeta el cupo, manda un mail por persona y avisa si falla', () => {
  const a = guion(12, [{ alias: 'Ana', email: 'ana@ejemplo.test', racha: 3 }, { alias: '<b>', email: 'b@ejemplo.test', racha: 0 }])
  a.g.preparar(); a.g.enviarRecordatorios()
  assert.equal(a.mailsPedidos[0].payload.p_limite, 7)
  assert.equal(a.mailsPedidos[0].headers.apikey, 'sb_publishable_x')
  assert.equal(a.mails.length, 2)
  assert.match(a.mails[0].htmlBody, /3 días de racha/)
  assert.doesNotMatch(a.mails[1].htmlBody, /<b>|racha\./)
  const b = guion(3, []); b.g.preparar(); b.g.enviarRecordatorios()
  assert.equal(b.mailsPedidos[0].payload.p_limite, 0)
  const c = guion(50, [], 400); c.g.preparar()
  assert.throws(() => c.g.enviarRecordatorios(), /respondió 400/)
})

test('Apps Script: los mails hablan de calorías, con los mismos números que la app', () => {
  const a = guion(50, [{ alias: 'Ana', email: 'ana@ejemplo.test', racha: 0 }])
  a.g.preparar()
  const real = Date.now, mails: string[] = []
  a.g.Date = class extends Date { static now() { return real() + mails.length * 864e5 } }
  for (let i = 0; i < 7; i++) { a.g.enviarMails_(); mails.push(a.mails.at(-1).subject + ' ' + a.mails.at(-1).htmlBody) }
  assert.equal(new Set(mails).size, 7, 'uno distinto cada día de la semana')
  const todo = mails.join(' '), met = (d: string) => PORTADA.find(x => x[0] === d)![3]
  assert.doesNotMatch(todo, /\bXP\b|puntos/i)
  for (const [d, minutos] of [['caminar', 30], ['escaleras', 10], ['bailar', 20], ['bici', 30]] as const) assert.ok(todo.includes(kcalDe(met(d), minutos) + ' kcal'), d)
})

test('Apps Script: el aviso sale firmado como piden los navegadores, sin contenido, y olvida los celulares que ya no están', () => {
  const [bien, viejo] = ['https://fcm.googleapis.com/fcm/send/abc', 'https://web.push.apple.com/xyz']
  const a = guion(50, [], 200, { [bien]: 201, [viejo]: 410 })
  a.g.preparar()
  const secreta = a.props.AVISOS
  assert.ok(!a.registro[0].includes(secreta))
  a.g.enviarRecordatorios()
  assert.equal(a.empujes.length, 2)
  assert.equal(a.empujes[0].payload, undefined, 'ningún dato viaja en el aviso')
  for (const e of a.empujes) {
    const [, t, k] = e.headers.Authorization.match(/^vapid t=(\S+), k=(\S+)$/)
    assert.ok(a.registro[0].includes(k), 'la clave pública es la que se registra en Supabase')
    const p = Buffer.from(k, 'base64url'), [c, d, f] = t.split('.')
    assert.equal(p.length, 65)
    const clave = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: p.subarray(1, 33).toString('base64url'), y: p.subarray(33).toString('base64url') } })
    assert.ok(verify('sha256', Buffer.from(c + '.' + d), { key: clave, dsaEncoding: 'ieee-p1363' }, Buffer.from(f, 'base64url')), 'firma válida')
    const datos = JSON.parse(Buffer.from(d, 'base64url').toString())
    assert.equal(datos.aud, new URL(e.url).origin); assert.ok(datos.exp > Date.now() / 1000 && datos.exp < Date.now() / 1000 + 86400)
  }
  assert.deepEqual(a.pedidos.filter(p => p.url.endsWith('/avisos')).at(-1).payload, { p_clave: a.props.CLAVE, p_vencidos: [viejo], p_limite: 0 })
  a.g.preparar()
  assert.equal(a.props.AVISOS, secreta, 'preparar de nuevo no deja mudos a los celulares')
})

test('Apps Script: una copia por día en el Drive de la casilla, y quedan las últimas catorce', () => {
  const a = guion(50, [])
  a.g.preparar(); assert.deepEqual(a.cada, [10], 'corre cada diez minutos')
  a.disco.push({ id: 'x', nombre: 'notas.json', texto: '', borrado: false })
  a.g.enviarRecordatorios(); a.g.enviarRecordatorios()
  assert.equal(a.disco.length, 2, 'una sola por día')
  a.g.probarConmigo()
  assert.deepEqual(a.disco.map(x => [x.nombre, x.borrado]), [['notas.json', false], ['move-2026-12-25.json', true], ['move-2026-12-25.json', false]], 'la de hoy se reemplaza')
  assert.equal(a.mails.length, 1); assert.deepEqual(a.cada, [10, 10], 'alcanza con probarConmigo para reprogramar')
  for (let i = 1; i <= 20; i++) { a.hoy.dia = '2027-01-' + String(i).padStart(2, '0'); a.g.enviarRecordatorios() }
  const quedan = a.disco.filter(x => !x.borrado).map(x => x.nombre)
  assert.equal(quedan.length, 15); assert.ok(quedan.includes('notas.json'), 'no toca lo que no es una copia'); assert.ok(quedan.includes('move-2027-01-07.json') && !quedan.includes('move-2027-01-06.json'))
  assert.equal(JSON.parse(a.disco.at(-1)!.texto).perfiles[0].alias, 'Ana')
  const b = guion(50, [{ alias: 'Ana', email: 'ana@ejemplo.test', racha: 0 }], 200, {}, null); b.g.preparar()
  assert.throws(() => b.g.enviarRecordatorios(), /respondió 404/); assert.equal(b.mails.length, 1, 'si la copia falla, los mails salen igual'); assert.equal(b.props.COPIA, undefined)
})

test('Apps Script: sin números terminados en "n", que el editor de Google rechaza al guardar', () => {
  const fuente = readFileSync(new URL('../apps-script/recordatorio.gs', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')
  assert.doesNotMatch(fuente, /\b(0x[\da-f]+|\d+)n\b/i)
})
