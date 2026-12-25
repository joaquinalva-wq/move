/**
 * MOVE · Tu Garmin, automático
 * Va en el mismo proyecto de Google que recordatorio.gs, en un archivo nuevo. Paso a paso: docs/PUESTA_EN_MARCHA.md, parte K.
 *
 * Usa la clave personal gratuita que da Garmin (https://connect.garmin.com/app/settings/personalApiToken).
 * Garmin la permite solo para la cuenta de su dueño: por eso carga únicamente en la cuenta que administra MOVE.
 * La clave va en Configuración del proyecto > Propiedades de la secuencia de comandos, con el nombre GARMIN_CLAVE. Nunca acá.
 */
const GARMIN = 'https://personal.connectapi.garmin.com'

/** Se ejecuta UNA vez: comprueba la clave, trae lo último y programa el control de cada hora. */
function prepararGarmin() {
  traerDeGarmin()
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'traerDeGarmin').forEach(t => ScriptApp.deleteTrigger(t))
  ScriptApp.newTrigger('traerDeGarmin').timeBased().everyHours(1).create()
  console.log('Listo: MOVE va a mirar tu Garmin cada hora.')
}

/** Trae los últimos tres días. MOVE reconoce lo que ya cargó, así que repetir no duplica nada. */
function traerDeGarmin() {
  revisarConfig_()
  const dia = atras => Utilities.formatDate(new Date(Date.now() - atras * 864e5), Session.getScriptTimeZone(), 'yyyy-MM-dd')
  const lista = garmin_('/activitylist-service/activities/search/activities?start=0&limit=50&startDate=' + dia(3) + '&endDate=' + dia(-1), 'get', 'Bearer ' + paseGarmin_())
  // de cada actividad viaja lo mínimo: ni recorrido, ni pulsaciones, ni nombre
  const actividades = lista.filter(a => !a.isParent && a.activityType && a.startTimeLocal).map(a => ({
    id: String(a.activityId), tipo: a.activityType.typeKey, fecha: a.startTimeLocal.slice(0, 10), segundos: a.duration || 0, velocidad: a.averageSpeed || null,
  }))
  const r = actividades.length ? llamar_('reloj', { p_actividades: actividades }) : { cargadas: 0 }
  console.log('Actividades en Garmin de los últimos días: ' + actividades.length + '. Nuevas en MOVE: ' + r.cargadas + '.')
}

/** Garmin cambia la clave por un pase de 24 horas. Se guarda 6 para no pedirlo de más. */
function paseGarmin_() {
  const clave = (PropertiesService.getScriptProperties().getProperty('GARMIN_CLAVE') || '').trim(), memoria = CacheService.getScriptCache()
  if (!clave) throw new Error('Falta la propiedad GARMIN_CLAVE en Configuración del proyecto > Propiedades de la secuencia de comandos.')
  const guardado = memoria.get('pase')
  if (guardado) return guardado
  const pase = garmin_('/personalapitoken-service/personal-api/personal-api-key/token', 'post', 'ApiKey ' + clave).access_token
  if (!pase) throw new Error('Garmin no devolvió el pase de acceso.')
  // la memoria de Google admite hasta 100 KB por dato; si algún día no entrara, se pide de nuevo y listo
  if (pase.length < 90000) memoria.put('pase', pase, 21600)
  return pase
}

function garmin_(ruta, metodo, permiso) {
  const r = UrlFetchApp.fetch(GARMIN + ruta, { method: metodo, headers: { Accept: '*/*', Authorization: permiso }, muteHttpExceptions: true }), c = r.getResponseCode()
  if (c === 401 || c === 403) {
    CacheService.getScriptCache().remove('pase')
    throw new Error('Garmin rechazó la clave: puede estar vencida o mal pegada. Creá una nueva en connect.garmin.com/app/settings/personalApiToken y reemplazá GARMIN_CLAVE.')
  }
  if (c !== 200) throw new Error('Garmin respondió ' + c + ': ' + r.getContentText().slice(0, 200))
  return JSON.parse(r.getContentText() || '[]')
}
