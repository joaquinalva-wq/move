/**
 * MOVE · Recordatorio de las 18 h
 * Va en https://script.google.com con la casilla de MOVE. Paso a paso: docs/PUESTA_EN_MARCHA.md, parte H.
 *
 * 1. Completar los tres datos de CONFIG (son públicos, no son secretos).
 * 2. Ejecutar "preparar" una sola vez y pegar en Supabase la línea que muestra el registro.
 * 3. Ejecutar "probarConmigo" para ver cómo llega el mail.
 *
 * La clave secreta la inventa este script y queda guardada en sus Propiedades: nunca se escribe acá.
 */
const CONFIG = {
  SUPABASE_URL: '',   // https://xxxxxxxx.supabase.co
  CLAVE_PUBLICA: '',  // sb_publishable_...
  SITIO: '',          // https://... (sin barra final)
  NOMBRE: 'MOVE',
}

/** Mails que se reservan del cupo diario de Gmail, para que siempre quede margen. */
const RESERVA = 5

const MENSAJES = [
  { asunto: 'Diez minutos y hoy ya cuenta', texto: 'Una vuelta manzana, bailar un rato, subir escaleras. Lo que salga, suma.' },
  { asunto: '¿Te moviste hoy y no lo cargaste?', texto: 'Caminar hasta el trabajo también vale. Cargarlo lleva diez segundos.' },
  { asunto: 'Todavía hay día', texto: 'No hace falta entrenar fuerte: lo que más suma es aparecer seguido.' },
  { asunto: 'Tu XP de hoy te está esperando', texto: 'Con diez minutos de movimiento ya sumás el premio del día activo.' },
  { asunto: '¿Y si invitás a alguien?', texto: 'Si se mueven juntos y los dos lo confirman, el XP del tiempo compartido vale doble.' },
]

/** Se ejecuta UNA vez: crea la clave, la guarda y programa el control de cada hora. */
function preparar() {
  revisarConfig_()
  const clave = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '')
  PropertiesService.getScriptProperties().setProperty('CLAVE', clave)
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'enviarRecordatorios').forEach(t => ScriptApp.deleteTrigger(t))
  ScriptApp.newTrigger('enviarRecordatorios').timeBased().everyHours(1).create()
  const huella = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, clave, Utilities.Charset.UTF_8)
    .map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('')
  console.log("Copiá esta línea entera en Supabase > SQL Editor y tocá Run:\n\n" +
    "insert into app.ajustes (clave, valor) values ('recordatorio_sha256', '" + huella + "') on conflict (clave) do update set valor = excluded.valor;")
}

/** Corre sola cada hora. Supabase decide a quién le toca: son las 18 h donde vive y hoy no cargó nada. */
function enviarRecordatorios() {
  revisarConfig_()
  const cupo = Math.max(0, Math.min(80, MailApp.getRemainingDailyQuota() - RESERVA))
  const personas = pedir_(cupo)
  const fallas = []
  personas.forEach(p => { try { enviar_(p) } catch (e) { fallas.push(e.message) } })
  console.log('Recordatorios enviados: ' + (personas.length - fallas.length) + '. Cupo de mails antes de empezar: ' + (cupo + RESERVA) + '.')
  if (fallas.length) throw new Error(fallas.length + ' mails no salieron. El primero: ' + fallas[0])
}

/** Manda un ejemplo a la propia casilla y comprueba la conexión con Supabase, sin avisarle a nadie. */
function probarConmigo() {
  revisarConfig_()
  pedir_(0)
  enviar_({ alias: 'Ejemplo', email: Session.getEffectiveUser().getEmail(), racha: 4 })
  console.log('Conexión correcta. Te mandamos un ejemplo a tu casilla.')
}

function pedir_(limite) {
  const clave = PropertiesService.getScriptProperties().getProperty('CLAVE')
  if (!clave) throw new Error('Falta ejecutar "preparar" una vez.')
  const r = UrlFetchApp.fetch(CONFIG.SUPABASE_URL + '/rest/v1/rpc/recordatorios', {
    method: 'post', contentType: 'application/json', headers: { apikey: CONFIG.CLAVE_PUBLICA },
    payload: JSON.stringify({ p_clave: clave, p_limite: limite }), muteHttpExceptions: true,
  })
  if (r.getResponseCode() !== 200) throw new Error('Supabase respondió ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200))
  return JSON.parse(r.getContentText())
}

function enviar_(p) {
  const m = MENSAJES[Math.floor(Date.now() / 864e5) % MENSAJES.length]
  const racha = p.racha > 1 ? 'Llevás ' + p.racha + ' días de racha.' : ''
  MailApp.sendEmail({
    to: p.email, name: CONFIG.NOMBRE, subject: m.asunto,
    body: ['Hola, ' + p.alias + '.', m.texto, racha, 'Cargar: ' + CONFIG.SITIO + '/cargar', 'Para no recibir más este aviso: ' + CONFIG.SITIO + '/ajustes'].filter(Boolean).join('\n\n'),
    htmlBody: '<div style="background:#F3F5FA;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#17123B">' +
      '<div style="max-width:440px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px">' +
      '<p style="margin:0 0 12px;font-size:22px;font-weight:bold">Hola, ' + limpiar_(p.alias) + '</p>' +
      '<p style="margin:0 0 12px;font-size:17px;line-height:1.5">' + m.texto + '</p>' +
      (racha ? '<p style="margin:0 0 12px;font-size:17px;font-weight:bold">' + racha + '</p>' : '') +
      '<p style="margin:24px 0 0"><a href="' + CONFIG.SITIO + '/cargar" style="display:inline-block;background:#FF4A26;color:#17123B;padding:15px 28px;border-radius:99px;font-size:17px;font-weight:bold;text-decoration:none">Cargar y sumar XP</a></p></div>' +
      '<p style="max-width:440px;margin:16px auto 0;font-size:13px;color:#544F78;text-align:center">Te avisamos una vez por día, solo si no cargaste nada. <a href="' + CONFIG.SITIO + '/ajustes" style="color:#3B2DD6">No recibir más</a></p></div>',
  })
}

function limpiar_(t) { return String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';') }
function revisarConfig_() {
  ;['SUPABASE_URL', 'CLAVE_PUBLICA', 'SITIO'].forEach(k => { if (!CONFIG[k]) throw new Error('Completá ' + k + ' al principio del script.') })
}
