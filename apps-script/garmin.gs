/**
 * MOVE · Conector de Garmin
 *
 * Corre en la cuenta de Google de cada persona. Cada hora le pregunta a Garmin si hay algo nuevo y le manda a MOVE el deporte,
 * el día, el tiempo, la velocidad y la intensidad. No manda recorridos, pulsaciones, nombres ni datos de salud.
 *
 * Hay dos maneras de usarlo:
 *  1. Como página (la común). Se publica una sola vez, en la cuenta de MOVE, para que se ejecute como quien la abre. Cada persona
 *     entra desde MOVE, lo autoriza y pega su clave ahí. La clave queda en el espacio privado de su propia cuenta.
 *     CLAVE_GARMIN queda vacía, y CODIGO también.
 *  2. Como programa propio, copiado desde MOVE en una computadora. Se pega la clave de Garmin entre las comillas de abajo
 *     y se ejecuta "conectar". Ese programa no se comparte: tiene la clave de Garmin y el código de MOVE.
 */
const CLAVE_GARMIN = ''

/** Lo completa MOVE al copiar el programa. */
const MOVE = { DIRECCION: '', CLAVE_PUBLICA: '', CODIGO: '' }
const GARMIN = 'https://personal.connectapi.garmin.com'
const CLAVES = 'https://connect.garmin.com/app/settings/personalApiToken'

/** Mientras se prueba una clave nueva desde la página: todavía no se guardó. */
let probando = null

/** Siempre en el espacio de cada persona, nunca en el del programa, que sería común a todas. */
const guardado_ = () => PropertiesService.getUserProperties()
const caja_ = () => CacheService.getUserCache()

/** Con qué clave y con qué código se trabaja: lo que se está probando, lo escrito arriba o lo que esta persona guardó. */
function datos_() {
  const g = guardado_()
  return probando || { clave: CLAVE_GARMIN.trim() || g.getProperty('CLAVE') || '', codigo: MOVE.CODIGO || g.getProperty('CODIGO') || '' }
}

/** Se ejecuta una vez: trae lo que hiciste desde que te sumaste a MOVE y deja programado el control de cada hora. */
function conectar() {
  const r = traer()
  apagar_()
  ScriptApp.newTrigger('traer').timeBased().everyHours(1).create()
  console.log('LISTO. Actividades sumadas: ' + r.cargadas + '. Ya podés cerrar esta página: lo próximo que grabes se suma solo.')
  return r
}

/** Lo corre Google cada hora. MOVE reconoce lo que ya cargó, así que repetir no duplica nada. */
function traer() {
  const { clave, codigo: mio } = datos_()
  if (!clave) throw new Error('Falta tu clave de Garmin: pegala entre las comillas de CLAVE_GARMIN, arriba de todo, y volvé a ejecutar.')
  if (!mio) throw new Error('A este programa le falta tu código. Copialo de nuevo desde MOVE, con el botón "Copiar mi conector".')
  const memoria = guardado_(), dia = d => Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd')
  const alta = mover_(null).desde, [codigo, ultima] = (memoria.getProperty('AL_DIA') || '').split(' ')
  // la primera vez, todo desde que te sumaste a MOVE; después, desde una semana antes de la última vez que salió bien
  const semana = codigo === mio ? dia(new Date(Date.parse(ultima) - 7 * 864e5)) : '', desde = semana > alta ? semana : alta
  const ruta = '/activitylist-service/activities/search/activities?limit=50&excludeChildren=false&startDate=' + desde + '&endDate=' + dia(new Date(Date.now() + 864e5)) + '&start='
  const total = { cargadas: 0, salteadas: 0 }
  for (let i = 0, hay = 50; hay === 50 && i < 2000; i += 50) {
    const lista = garmin_(ruta + i, 'get', 'Bearer ' + pase_())
    hay = lista.length
    const tanda = lista.filter(a => !a.isParent && a.activityType && a.startTimeLocal).map(resumir_)
    // aunque no haya nada nuevo se avisa: así MOVE sabe que Garmin contestó
    const r = mover_(tanda); total.cargadas += r.cargadas; total.salteadas += r.salteadas
  }
  memoria.setProperty('AL_DIA', mio + ' ' + dia(new Date()))
  console.log('Nuevas en MOVE: ' + total.cargadas + '. Sin sumar, por ser muy cortas, de un deporte que MOVE no tiene o ya cargadas a mano: ' + total.salteadas + '.')
  return total
}

/** Lo mínimo de cada actividad. */
function resumir_(a) {
  return { id: String(a.activityId), tipo: a.activityType.typeKey, fecha: a.startTimeLocal.slice(0, 10), segundos: a.duration || 0,
    velocidad: a.averageSpeed || null, vatios: a.avgPower || null, intensidad: intensidad_(a) }
}

/**
 * La intensidad según tu reloj: fuerte si al menos la mitad del tiempo fue vigoroso; media si al menos la mitad fue moderado o vigoroso;
 * suave si no. Usa los minutos de intensidad que calcula Garmin y, si no vienen, el tiempo en cada zona de pulso. Sin pulso no opina.
 */
function intensidad_(a) {
  const minutos = (a.duration || 0) / 60, z = n => (a['hrTimeInZone_' + n] || 0) / 60
  let vigoroso = a.vigorousIntensityMinutes || 0, moderado = a.moderateIntensityMinutes || 0
  if (!vigoroso && !moderado) {
    if (!(z(1) + z(2) + z(3) + z(4) + z(5))) return null
    vigoroso = z(4) + z(5); moderado = z(3)
  }
  return vigoroso >= minutos / 2 ? 'fuerte' : vigoroso + moderado >= minutos / 2 ? 'media' : 'suave'
}

/** Garmin cambia la clave por un pase de 24 horas. Se guarda 6 para no pedirlo de más. */
function pase_() {
  const caja = caja_(), guardado = caja.get('pase')
  if (guardado) return guardado
  const pase = garmin_('/personalapitoken-service/personal-api/personal-api-key/token', 'post', 'ApiKey ' + datos_().clave).access_token
  if (!pase) throw new Error('Garmin no devolvió el pase de acceso. Probá de nuevo en un rato.')
  // la caja de Google admite hasta 100 KB por dato; si algún día no entrara, se pide de nuevo y listo
  if (pase.length < 90000) caja.put('pase', pase, 21600)
  return pase
}

function garmin_(ruta, metodo, permiso) {
  const r = UrlFetchApp.fetch(GARMIN + ruta, { method: metodo, headers: { Accept: '*/*', Authorization: permiso }, muteHttpExceptions: true }), c = r.getResponseCode()
  if (c === 401 || c === 403) {
    caja_().remove('pase')
    throw new Error('Garmin no aceptó tu clave: puede estar vencida o mal pegada. ' + (CLAVE_GARMIN.trim() ? 'Creá una nueva en ' + CLAVES + ', reemplazala arriba y ejecutá "conectar".'
      : probando ? 'Copiala entera y probá de nuevo, o creá otra.' : 'Creá una nueva y volvé a conectarte desde MOVE, en "Vincular reloj".'))
  }
  if (c === 429 || c >= 500) throw new Error('Garmin está ocupado (' + c + '). ' + (probando ? 'Esperá unos minutos y tocá Conectar otra vez.' : 'No hace falta hacer nada: se vuelve a intentar en una hora.'))
  if (c !== 200) throw new Error('Garmin respondió ' + c + ': ' + r.getContentText().slice(0, 200))
  return JSON.parse(r.getContentText() || '[]')
}

function mover_(actividades) {
  const r = UrlFetchApp.fetch(MOVE.DIRECCION + '/rest/v1/rpc/reloj', { method: 'post', contentType: 'application/json', headers: { apikey: MOVE.CLAVE_PUBLICA },
    payload: JSON.stringify({ p_codigo: datos_().codigo, p_actividades: actividades }), muteHttpExceptions: true })
  const t = r.getContentText()
  if (r.getResponseCode() === 200) return JSON.parse(t)
  if (t.includes('ya no está conectado')) {
    // un enlace viejo no tiene que cortar una conexión que anda
    if (probando) throw new Error('Este enlace ya no sirve. Volvé a MOVE, tocá "Pedir un enlace nuevo" y entrá desde ahí.')
    apagar_() // lo desconectaste desde MOVE: deja de correr y se olvida de la clave
    for (const k of ['CLAVE', 'CODIGO', 'AL_DIA']) guardado_().deleteProperty(k)
    throw new Error('Este conector ya no está conectado a MOVE y se apagó solo. Para volver a usarlo, conectate de nuevo desde MOVE.')
  }
  throw new Error('MOVE respondió ' + r.getResponseCode() + ': ' + t.slice(0, 200))
}

function apagar_() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t))
}

/* ---------- La página ---------- */

/** Lo que se ve al tocar "Conectar con Google" en MOVE. */
function doGet(e) {
  const codigo = String((e && e.parameter && e.parameter.codigo) || ''), g = guardado_()
  const permiso = ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL)
  let dentro
  if (permiso.getAuthorizationStatus() === ScriptApp.AuthorizationStatus.REQUIRED) {
    dentro = '<h1>Falta un permiso</h1><p>Google te muestra dos casillas y hacen falta las dos: una para consultar a Garmin y otra para hacerlo solo, cada hora.</p>'
      + '<a class="b" target="_blank" rel="noopener" href="' + permiso.getAuthorizationUrl() + '">Dar los permisos</a><p class="nota">Después volvé a MOVE y tocá «Conectar con Google» otra vez.</p>'
  } else if (/^[0-9a-f]{64}$/.test(codigo)) dentro = formulario_(codigo)
  else if (g.getProperty('CODIGO')) dentro = '<h1>Tu Garmin está conectado</h1><p>No hace falta hacer nada más. Para cambiar la clave o desconectarlo, entrá a MOVE y tocá «Vincular reloj».</p>'
  else dentro = '<h1>Entrá desde MOVE</h1><p>Esta página conecta tu Garmin, pero necesita saber quién sos. Abrí MOVE, tocá «Vincular reloj» y seguí los dos pasos.</p>'
  return HtmlService.createHtmlOutput(pagina_(dentro)).setTitle('MOVE · Conectá tu Garmin').addMetaTag('viewport', 'width=device-width, initial-scale=1')
}

/** La llama la página. Primero prueba la clave de verdad y recién la guarda si Garmin y MOVE contestaron bien. */
function vincular(clave, codigo) {
  const limpia = String(clave || '').replace(/\s+/g, ''), turno = LockService.getUserLock()
  if (limpia.length < 10) return { error: 'Pegá la clave que te dio Garmin.' }
  if (!/^[0-9a-f]{64}$/.test(String(codigo))) return { error: 'Este enlace está incompleto. Volvé a MOVE y entrá desde ahí.' }
  if (!turno.tryLock(20000)) return { error: 'Ya se está conectando. Esperá un momento.' }
  try {
    probando = { clave: limpia, codigo: String(codigo) }
    caja_().remove('pase') // el pase guardado puede ser de la clave anterior
    const r = conectar()
    guardado_().setProperties({ CLAVE: limpia, CODIGO: String(codigo) })
    return { cargadas: r.cargadas }
  } catch (x) {
    caja_().remove('pase')
    return { error: String((x && x.message) || x) }
  } finally { probando = null; turno.releaseLock() }
}

function formulario_(codigo) {
  return '<form id="f"><h1>Pegá tu clave de Garmin</h1><p>Es la que copiaste recién. Queda guardada en tu cuenta de Google y no llega a MOVE.</p>'
    + '<label for="k">Tu clave</label><input id="k" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Mantené apretado y tocá Pegar">'
    + '<p id="m" role="alert" hidden></p><button class="b" id="c">Conectar</button>'
    + '<p class="nota">¿Todavía no la tenés? <a target="_blank" rel="noopener" href="' + CLAVES + '">Creala en Garmin</a> y volvé a esta página.</p></form>'
    + '<div id="l" tabindex="-1" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 6.5"/></svg><h1>Listo, conectado</h1><p id="n"></p><p><b>Cerrá esta página y volvé a MOVE.</b></p></div>'
    + '<script>(' + function (codigo) {
      const $ = i => document.getElementById(i), mal = t => { $('m').textContent = t; $('m').hidden = !t; $('c').disabled = false; $('c').textContent = 'Conectar' }
      $('f').onsubmit = e => {
        e.preventDefault()
        if (!$('k').value.trim()) { mal('Pegá la clave que te dio Garmin.'); $('k').focus(); return }
        mal(''); $('c').disabled = true; $('c').textContent = 'Hablando con Garmin…'
        google.script.run.withSuccessHandler(r => {
          if (!r || r.error) return mal((r && r.error) || 'No hubo respuesta. Probá de nuevo.')
          $('n').textContent = (r.cargadas === 1 ? 'Sumamos 1 actividad que ya tenías. ' : r.cargadas ? 'Sumamos ' + r.cargadas + ' actividades que ya tenías. ' : '') + 'Lo próximo que grabes aparece solo, en el transcurso de la hora.'
          $('f').hidden = true; $('l').hidden = false; $('l').focus()
        }).withFailureHandler(x => mal('Google no pudo completar el pedido. Probá de nuevo. (' + ((x && x.message) || 'sin detalle') + ')')).vincular($('k').value, codigo)
      }
    } + ')("' + codigo + '")</script>'
}

function pagina_(dentro) {
  return '<!doctype html><html lang="es"><head><base target="_top"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sofia+Sans+Extra+Condensed:ital,wght@0,800;0,900;1,900&family=Sofia+Sans:wght@400;700&display=swap"><style>'
    + '*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;min-height:100vh;display:grid;grid-template-rows:auto 1fr;background:#fff;color:#0B0B0C;font:400 17px/1.5 "Sofia Sans",system-ui,sans-serif}'
    + 'header{background:#6D28FF;color:#fff;padding:18px 20px;font:italic 900 34px/1 "Sofia Sans Extra Condensed","Arial Narrow",sans-serif}main{width:100%;max-width:520px;margin:0 auto;padding:32px 20px 48px}'
    + 'form,#l{display:grid;gap:16px;outline:0}h1{margin:0;font:900 44px/.92 "Sofia Sans Extra Condensed","Arial Narrow",sans-serif;text-transform:uppercase;text-wrap:balance}p{margin:0}main>*+*{margin-top:16px}label{font-weight:700;margin-bottom:-8px}'
    + 'input{width:100%;min-height:56px;padding:12px 16px;border:2px solid #0B0B0C;border-radius:14px;font:400 17px/1.3 ui-monospace,Consolas,monospace;color:inherit}input::placeholder{font-family:"Sofia Sans",system-ui,sans-serif;color:#626266}'
    + '.b{display:flex;align-items:center;justify-content:center;width:100%;min-height:56px;padding:12px 22px;border:0;border-radius:14px;background:#6D28FF;color:#fff;font:800 24px/1 "Sofia Sans Extra Condensed","Arial Narrow",sans-serif;letter-spacing:.02em;text-transform:uppercase;text-decoration:none;cursor:pointer}'
    + '.b:hover{background:#5B16E8}.b:disabled{background:#333336;cursor:progress}:focus-visible{outline:3px solid #0B0B0C;outline-offset:3px}#m{padding:14px 16px;border-radius:14px;background:#0B0B0C;color:#fff}.nota{font-size:15px;color:#626266}.nota a{color:#0B0B0C}'
    + '#l svg{width:72px;height:72px;padding:14px;border-radius:50%;background:#6D28FF;fill:none;stroke:#fff;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round}</style></head>'
    + '<body><header>MOVE</header><main>' + dentro + '</main></body></html>'
}
