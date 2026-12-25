/**
 * MOVE · Conector de Garmin
 *
 * Este programa es tuyo y corre en tu cuenta de Google. Cada hora le pregunta a Garmin si hay algo nuevo y le manda a MOVE
 * el deporte, el día, el tiempo, la velocidad y la intensidad. No manda recorridos, pulsaciones, nombres ni datos de salud.
 *
 * Lo único que tenés que completar es la línea de abajo: pegá tu clave de Garmin entre las comillas.
 * No compartas este programa con nadie: tiene tu clave de Garmin y tu código de MOVE.
 */
const CLAVE_GARMIN = ''

/** Lo completa MOVE cuando tocás "Copiar mi conector". */
const MOVE = { DIRECCION: '', CLAVE_PUBLICA: '', CODIGO: '' }
const GARMIN = 'https://personal.connectapi.garmin.com'

/** Se ejecuta una vez: trae lo que hiciste desde que te sumaste a MOVE y deja programado el control de cada hora. */
function conectar() {
  const r = traer()
  apagar_()
  ScriptApp.newTrigger('traer').timeBased().everyHours(1).create()
  console.log('LISTO. Actividades sumadas: ' + r.cargadas + '. Ya podés cerrar esta página: lo próximo que grabes se suma solo.')
}

/** Lo corre Google cada hora. MOVE reconoce lo que ya cargó, así que repetir no duplica nada. */
function traer() {
  if (!CLAVE_GARMIN.trim()) throw new Error('Falta tu clave de Garmin: pegala entre las comillas de CLAVE_GARMIN, arriba de todo, y volvé a ejecutar.')
  if (!MOVE.CODIGO) throw new Error('A este programa le falta tu código. Copialo de nuevo desde MOVE, con el botón "Copiar mi conector".')
  const memoria = PropertiesService.getScriptProperties(), dia = d => Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd')
  const alta = mover_(null).desde, [codigo, ultima] = (memoria.getProperty('AL_DIA') || '').split(' ')
  // la primera vez, todo desde que te sumaste a MOVE; después, desde una semana antes de la última vez que salió bien
  const semana = codigo === MOVE.CODIGO ? dia(new Date(Date.parse(ultima) - 7 * 864e5)) : '', desde = semana > alta ? semana : alta
  const ruta = '/activitylist-service/activities/search/activities?limit=50&excludeChildren=false&startDate=' + desde + '&endDate=' + dia(new Date(Date.now() + 864e5)) + '&start='
  const total = { cargadas: 0, salteadas: 0 }
  for (let i = 0, hay = 50; hay === 50 && i < 2000; i += 50) {
    const lista = garmin_(ruta + i, 'get', 'Bearer ' + pase_())
    hay = lista.length
    const tanda = lista.filter(a => !a.isParent && a.activityType && a.startTimeLocal).map(resumir_)
    // aunque no haya nada nuevo se avisa: así MOVE sabe que Garmin contestó
    const r = mover_(tanda); total.cargadas += r.cargadas; total.salteadas += r.salteadas
  }
  memoria.setProperty('AL_DIA', MOVE.CODIGO + ' ' + dia(new Date()))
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
  const caja = CacheService.getScriptCache(), guardado = caja.get('pase')
  if (guardado) return guardado
  const pase = garmin_('/personalapitoken-service/personal-api/personal-api-key/token', 'post', 'ApiKey ' + CLAVE_GARMIN.trim()).access_token
  if (!pase) throw new Error('Garmin no devolvió el pase de acceso. Probá de nuevo en un rato.')
  // la caja de Google admite hasta 100 KB por dato; si algún día no entrara, se pide de nuevo y listo
  if (pase.length < 90000) caja.put('pase', pase, 21600)
  return pase
}

function garmin_(ruta, metodo, permiso) {
  const r = UrlFetchApp.fetch(GARMIN + ruta, { method: metodo, headers: { Accept: '*/*', Authorization: permiso }, muteHttpExceptions: true }), c = r.getResponseCode()
  if (c === 401 || c === 403) {
    CacheService.getScriptCache().remove('pase')
    throw new Error('Garmin no aceptó tu clave: puede estar vencida o mal pegada. Creá una nueva en connect.garmin.com/app/settings/personalApiToken, reemplazala arriba y ejecutá "conectar".')
  }
  if (c === 429 || c >= 500) throw new Error('Garmin está ocupado (' + c + '). No hace falta hacer nada: se vuelve a intentar en una hora.')
  if (c !== 200) throw new Error('Garmin respondió ' + c + ': ' + r.getContentText().slice(0, 200))
  return JSON.parse(r.getContentText() || '[]')
}

function mover_(actividades) {
  const r = UrlFetchApp.fetch(MOVE.DIRECCION + '/rest/v1/rpc/reloj', { method: 'post', contentType: 'application/json', headers: { apikey: MOVE.CLAVE_PUBLICA },
    payload: JSON.stringify({ p_codigo: MOVE.CODIGO, p_actividades: actividades }), muteHttpExceptions: true })
  const t = r.getContentText()
  if (r.getResponseCode() === 200) return JSON.parse(t)
  if (t.includes('ya no está conectado')) {
    apagar_() // lo desconectaste desde MOVE: deja de correr
    throw new Error('Este conector ya no está conectado a MOVE y se apagó solo. Para volver a usarlo, copiá uno nuevo desde MOVE.')
  }
  throw new Error('MOVE respondió ' + r.getResponseCode() + ': ' + t.slice(0, 200))
}

function apagar_() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t))
}
