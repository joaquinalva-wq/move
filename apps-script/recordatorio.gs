/**
 * MOVE · Avisos en el celular, recordatorio por mail de las 18 h y copia de respaldo diaria
 * Va en https://script.google.com con la casilla de MOVE. Paso a paso: docs/PUESTA_EN_MARCHA.md, parte H.
 *
 * 1. Completar los tres datos de CONFIG (son públicos, no son secretos).
 * 2. Ejecutar "preparar" una sola vez y pegar en Supabase la línea que muestra el registro.
 * 3. Ejecutar "probarConmigo": manda un mail de ejemplo, guarda la primera copia y deja todo programado.
 *    Al pegar una versión nueva de este script alcanza con completar CONFIG y repetir solo este paso.
 *
 * Las claves secretas las inventa este script y quedan guardadas en sus Propiedades: nunca se escriben acá.
 */
const CONFIG = {
  SUPABASE_URL: '',   // https://xxxxxxxx.supabase.co
  CLAVE_PUBLICA: '',  // sb_publishable_...
  SITIO: '',          // https://usuario.github.io/move (sin barra final)
  NOMBRE: 'MOVE',
}

/** Mails que se reservan del cupo diario de Gmail, para que siempre quede margen. */
const RESERVA = 5
/** Copias de respaldo que se conservan, una por día. */
const COPIAS = 14

/** Uno por día. Las calorías son las mismas que da la app: tests/recordatorio.test.ts las compara con el catálogo. */
const MENSAJES = [
  { asunto: 'Una caminata son 110 kcal', texto: 'Media hora caminando para llegar a algún lado suma unas 110 kcal activas. Si ya la hiciste, cargala.' },
  { asunto: '¿Te moviste hoy y no lo cargaste?', texto: 'Ir a trabajar en bici, el picado, la clase de baile: todo gasta calorías y todo cuenta. Cargarlo lleva diez segundos.' },
  { asunto: 'Diez minutos y hoy ya cuenta', texto: 'Diez minutos subiendo escaleras son unas 71 kcal activas, y alcanzan para que hoy sea un día activo.' },
  { asunto: 'Bailar también suma calorías', texto: 'Veinte minutos bailando en una fiesta son unas 81 kcal activas. En casa, con tu música, también vale.' },
  { asunto: 'Todavía hay día', texto: 'No hace falta entrenar fuerte. Lo que construye el hábito es aparecer seguido.' },
  { asunto: '¿Y si lo hacés con alguien?', texto: 'Mirá en Juntos quién tiene un plan cerca, o proponé uno. Cada uno suma sus calorías y queda marcado como hecho juntos.' },
  { asunto: 'Media hora de bici son 221 kcal', texto: 'A buen ritmo, en la calle o en el parque. Y si hoy toca más tranquilo, también suma.' },
]

/** Se ejecuta UNA vez: crea la clave, la guarda y programa el control de cada diez minutos. */
function preparar() {
  revisarConfig_()
  const clave = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '')
  const props = PropertiesService.getScriptProperties()
  props.setProperty('CLAVE', clave)
  // la clave de los avisos no se cambia nunca: si cambiara, todos los celulares dejarían de recibirlos
  if (!props.getProperty('AVISOS')) props.setProperty('AVISOS', azar_())
  programar_()
  const huella = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, clave, Utilities.Charset.UTF_8)
    .map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('')
  console.log("Copiá esta línea entera en Supabase > SQL Editor y tocá Run:\n\n" +
    "insert into app.ajustes (clave, valor) values ('recordatorio_sha256', '" + huella + "'), ('aviso_clave_publica', '" + publica_(props.getProperty('AVISOS')) + "') on conflict (clave) do update set valor = excluded.valor;")
}

/** Diez minutos: un mensaje o un plan que empieza en una hora no pueden esperar más. */
function programar_() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'enviarRecordatorios').forEach(t => ScriptApp.deleteTrigger(t))
  ScriptApp.newTrigger('enviarRecordatorios').timeBased().everyMinutes(10).create()
}

/** Corre sola cada diez minutos: avisos al celular, mails y, una vez por día, la copia. Si algo falla, lo otro sale igual. */
function enviarRecordatorios() {
  revisarConfig_()
  const errores = []
  ;[enviarAvisos_, enviarMails_, copiaDelDia_].forEach(f => { try { f() } catch (e) { errores.push(e.message) } })
  if (errores.length) throw new Error(errores.join(' · '))
}

/**
 * Despierta a los celulares que tienen algo para mostrar. La señal viaja vacía: cada celular le pregunta a MOVE qué es.
 * Así ningún dato personal pasa por los servicios de Google, Apple, Mozilla o Microsoft que lo entregan.
 */
function enviarAvisos_() {
  const secreta = PropertiesService.getScriptProperties().getProperty('AVISOS')
  if (!secreta) throw new Error('Falta ejecutar "preparar" otra vez para activar los avisos.')
  const publica = publica_(secreta), pases = {}, vencidos = [], fallas = []
  const direcciones = llamar_('avisos', { p_vencidos: [], p_limite: 300 })
  direcciones.forEach(d => {
    try {
      const origen = d.match(/^https:\/\/[^/]+/)[0]
      pases[origen] = pases[origen] || pase_(origen, secreta)
      const c = UrlFetchApp.fetch(d, { method: 'post', headers: { TTL: '21600', Urgency: 'normal', Authorization: 'vapid t=' + pases[origen] + ', k=' + publica }, muteHttpExceptions: true }).getResponseCode()
      if (c === 404 || c === 410) vencidos.push(d); else if (c >= 300) fallas.push('respuesta ' + c + ' de ' + origen)
    } catch (e) { fallas.push(e.message) }
  })
  if (vencidos.length) llamar_('avisos', { p_vencidos: vencidos, p_limite: 0 })
  console.log('Avisos enviados: ' + (direcciones.length - vencidos.length - fallas.length) + '. Dispositivos que ya no existen: ' + vencidos.length + '.')
  if (fallas.length) throw new Error(fallas.length + ' avisos no salieron. El primero: ' + fallas[0])
}

/** Supabase decide a quién le toca el mail: son las 18 h donde vive y hoy no cargó nada. */
function enviarMails_() {
  const cupo = Math.max(0, Math.min(80, MailApp.getRemainingDailyQuota() - RESERVA))
  const personas = pedir_(cupo)
  const fallas = []
  personas.forEach(p => { try { enviar_(p) } catch (e) { fallas.push(e.message) } })
  console.log('Recordatorios enviados: ' + (personas.length - fallas.length) + '. Cupo de mails antes de empezar: ' + (cupo + RESERVA) + '.')
  if (fallas.length) throw new Error(fallas.length + ' mails no salieron. El primero: ' + fallas[0])
}

const hoy_ = () => Utilities.formatDate(new Date(), 'America/Argentina/Buenos_Aires', 'yyyy-MM-dd')
function copiaDelDia_() {
  if (PropertiesService.getScriptProperties().getProperty('COPIA') !== hoy_()) guardarCopia_()
}
/** Guarda la copia en una carpeta privada del Drive de esta casilla y manda a la papelera las que pasan de COPIAS. */
function guardarCopia_() {
  const datos = llamar_('respaldo', {}), props = PropertiesService.getScriptProperties(), nombre = 'move-' + hoy_() + '.json'
  if (!datos || !Array.isArray(datos.perfiles)) throw new Error('La copia de respaldo llegó incompleta y no se guardó.')
  let carpeta = null
  try { carpeta = DriveApp.getFolderById(props.getProperty('CARPETA')); if (carpeta.isTrashed()) carpeta = null } catch (e) { /* todavía no existe, o la borraron */ }
  if (!carpeta) { carpeta = DriveApp.createFolder('MOVE · copias de respaldo'); props.setProperty('CARPETA', carpeta.getId()) }
  const nueva = carpeta.createFile(nombre, JSON.stringify(datos), 'application/json').getId(), otras = []
  // Solo toca archivos con el nombre exacto de una copia: lo demás que haya en la carpeta queda.
  for (const l = carpeta.getFiles(); l.hasNext();) { const a = l.next(); if (a.getId() !== nueva && /^move-\d{4}-\d\d-\d\d\.json$/.test(a.getName())) otras.push(a) }
  const sobran = otras.filter(a => a.getName() === nombre) // si ya había una de hoy, vale la última
    .concat(otras.filter(a => a.getName() !== nombre).sort((a, b) => b.getName().localeCompare(a.getName())).slice(COPIAS - 1))
  sobran.forEach(a => a.setTrashed(true))
  props.setProperty('COPIA', hoy_())
  console.log('Copia guardada: ' + nombre + ', con ' + datos.perfiles.length + ' personas y ' + datos.actividades.length + ' actividades.')
}

/** Manda un ejemplo a la propia casilla, guarda una copia y deja programado el control de cada diez minutos. No le avisa a nadie. */
function probarConmigo() {
  revisarConfig_()
  pedir_(0)
  enviar_({ alias: 'Ejemplo', email: Session.getEffectiveUser().getEmail(), racha: 4 })
  programar_()
  guardarCopia_()
  console.log('Todo en orden. Te mandamos un ejemplo a tu casilla y quedó guardada la copia de hoy en tu Drive.')
}

const pedir_ = limite => llamar_('recordatorios', { p_limite: limite })
function llamar_(funcion, datos) {
  const clave = PropertiesService.getScriptProperties().getProperty('CLAVE')
  if (!clave) throw new Error('Falta ejecutar "preparar" una vez.')
  const r = UrlFetchApp.fetch(CONFIG.SUPABASE_URL + '/rest/v1/rpc/' + funcion, {
    method: 'post', contentType: 'application/json', headers: { apikey: CONFIG.CLAVE_PUBLICA },
    payload: JSON.stringify(Object.assign({ p_clave: clave }, datos)), muteHttpExceptions: true,
  })
  if (r.getResponseCode() !== 200) throw new Error('Supabase respondió ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200))
  return JSON.parse(r.getContentText())
}

function enviar_(p) {
  const m = MENSAJES[Math.floor(Date.now() / 864e5) % MENSAJES.length]
  const racha = p.racha > 1 ? 'Llevás ' + p.racha + ' días de racha.' : ''
  MailApp.sendEmail({
    to: p.email, name: CONFIG.NOMBRE, subject: m.asunto,
    body: ['Hola, ' + p.alias + '.', m.texto, racha, 'Cargar y sumar calorías: ' + CONFIG.SITIO + '/?ir=cargar', 'Para no recibir más este aviso: ' + CONFIG.SITIO + '/?ir=ajustes'].filter(Boolean).join('\n\n'),
    htmlBody: '<div style="background:#F2F2F0;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#0B0B0C">' +
      '<div style="max-width:440px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px">' +
      '<p style="margin:0 0 12px;font-size:22px;font-weight:bold">Hola, ' + limpiar_(p.alias) + '</p>' +
      '<p style="margin:0 0 12px;font-size:17px;line-height:1.5">' + m.texto + '</p>' +
      (racha ? '<p style="margin:0 0 12px;font-size:17px;font-weight:bold">' + racha + '</p>' : '') +
      '<p style="margin:24px 0 0"><a href="' + CONFIG.SITIO + '/?ir=cargar" style="display:inline-block;background:#FF5200;color:#0B0B0C;padding:15px 28px;border-radius:99px;font-size:17px;font-weight:bold;text-decoration:none">Cargar y sumar calorías</a></p></div>' +
      '<p style="max-width:440px;margin:16px auto 0;font-size:13px;color:#626266;text-align:center">Calorías activas, contadas con 70 kg como en el ranking.<br>Te avisamos una vez por día, solo si no cargaste nada. <a href="' + CONFIG.SITIO + '/?ir=ajustes" style="color:#0B0B0C">No recibir más</a></p></div>',
  })
}

function limpiar_(t) { return String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';') }
function revisarConfig_() {
  ;['SUPABASE_URL', 'CLAVE_PUBLICA', 'SITIO'].forEach(k => { if (!CONFIG[k]) throw new Error('Completá ' + k + ' al principio del script.') })
}

// ───────────── Firma de los avisos (VAPID: curva P-256 y SHA-256) ─────────────
// Google Apps Script no trae esta firma, así que está escrita acá. Una prueba la compara con la de Node.
// El editor de Google no acepta números terminados en "n" (como 1n): siempre con BigInt().
const [CERO_, UNO_, DOS_, TRES_] = [0, 1, 2, 3].map(BigInt)
const P_ = BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff')
const N_ = BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551')
const G_ = [BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')]

const mod_ = (a, m) => ((a % m) + m) % m
function inverso_(a, m) {
  let [r0, r1, s0, s1] = [mod_(a, m), m, UNO_, CERO_]
  while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1] }
  return mod_(s0, m)
}
function sumar_(a, b) {
  if (!a) return b
  if (!b) return a
  if (a[0] === b[0] && a[1] !== b[1]) return null
  const k = mod_(a[0] === b[0] ? TRES_ * (a[0] * a[0] - UNO_) * inverso_(DOS_ * a[1], P_) : (b[1] - a[1]) * inverso_(b[0] - a[0], P_), P_)
  const x = mod_(k * k - a[0] - b[0], P_)
  return [x, mod_(k * (a[0] - x) - a[1], P_)]
}
function porG_(k) { let r = null, g = G_; for (; k; k >>= UNO_) { if (k & UNO_) r = sumar_(r, g); g = sumar_(g, g) } return r }

const aHex_ = n => ('0'.repeat(64) + n.toString(16)).slice(-64)
const hexABytes_ = h => h.match(/../g).map(x => { const b = parseInt(x, 16); return b > 127 ? b - 256 : b })
const bytesANumero_ = b => BigInt('0x' + b.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join(''))
const b64_ = bytes => Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '')
const sha_ = t => bytesANumero_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t, Utilities.Charset.UTF_8))

/** Número secreto: mezcla cuatro identificadores al azar de Google (más de 256 bits). */
function azar_() {
  for (;;) { const n = sha_([1, 2, 3, 4].map(() => Utilities.getUuid()).join('')); if (n > CERO_ && n < N_) return aHex_(n) }
}
function publica_(secreta) { const q = porG_(BigInt('0x' + secreta)); return b64_(hexABytes_('04' + aHex_(q[0]) + aHex_(q[1]))) }
/** Pase firmado, válido 12 horas, para un solo servicio de entrega. */
function pase_(origen, secreta) {
  const parte = o => b64_(Utilities.newBlob(JSON.stringify(o)).getBytes())
  const texto = parte({ typ: 'JWT', alg: 'ES256' }) + '.' + parte({ aud: origen, exp: Math.floor(Date.now() / 1000) + 43200, sub: CONFIG.SITIO })
  const e = sha_(texto), d = BigInt('0x' + secreta)
  for (;;) {
    const k = BigInt('0x' + azar_()), r = mod_(porG_(k)[0], N_), s = mod_(inverso_(k, N_) * (e + r * d), N_)
    if (r && s) return texto + '.' + b64_(hexABytes_(aHex_(r) + aHex_(s)))
  }
}
