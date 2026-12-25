import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

/** Corre el script real de Google Apps Script con los servicios de Google simulados. */
function guion(cupo: number, respuesta: any[], codigo = 200) {
  const props: Record<string, string> = {}, mails: any[] = [], pedidos: any[] = [], registro: string[] = []
  const g: any = {
    Math, JSON, String, Date, Error, console: { log: (t: string) => registro.push(t) },
    Utilities: { getUuid: () => crypto.randomUUID(), DigestAlgorithm: {}, Charset: {}, computeDigest: (_: any, t: string) => [...new Int8Array(createHash('sha256').update(t).digest())] },
    PropertiesService: { getScriptProperties: () => ({ setProperty: (k: string, v: string) => { props[k] = v }, getProperty: (k: string) => props[k] ?? null }) },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyHours: () => ({ create() {} }) }) }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'casilla@ejemplo.test' }) },
    MailApp: { getRemainingDailyQuota: () => cupo, sendEmail: (m: any) => mails.push(m) },
    UrlFetchApp: { fetch: (url: string, o: any) => { pedidos.push({ url, ...o, payload: JSON.parse(o.payload) }); return { getResponseCode: () => codigo, getContentText: () => JSON.stringify(respuesta) } } },
  }
  const fuente = readFileSync(new URL('../apps-script/recordatorio.gs', import.meta.url), 'utf8')
    .replace("SUPABASE_URL: ''", "SUPABASE_URL: 'https://x.supabase.co'").replace("CLAVE_PUBLICA: ''", "CLAVE_PUBLICA: 'sb_publishable_x'").replace("SITIO: ''", "SITIO: 'https://move.test'")
  vm.runInNewContext(fuente, g)
  return { g, props, mails, pedidos, registro }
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
  assert.equal(a.pedidos[0].payload.p_limite, 7)
  assert.equal(a.pedidos[0].headers.apikey, 'sb_publishable_x')
  assert.equal(a.mails.length, 2)
  assert.match(a.mails[0].htmlBody, /3 días de racha/)
  assert.doesNotMatch(a.mails[1].htmlBody, /<b>|racha\./)
  const b = guion(3, []); b.g.preparar(); b.g.enviarRecordatorios()
  assert.equal(b.pedidos[0].payload.p_limite, 0)
  const c = guion(50, [], 400); c.g.preparar()
  assert.throws(() => c.g.enviarRecordatorios(), /respondió 400/)
})
