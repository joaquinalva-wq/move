/** Completa el conector de Garmin (apps-script/garmin.gs) con los datos de quien lo va a usar. */
export function armarConector(guion: string, direccion: string, publica: string, codigo: string) {
  const vacio = "{ DIRECCION: '', CLAVE_PUBLICA: '', CODIGO: '' }"
  if (!guion.includes(vacio)) throw new Error('No se pudo armar el conector.')
  return guion.replace(vacio, () => `{ DIRECCION: '${direccion}', CLAVE_PUBLICA: '${publica}', CODIGO: '${codigo}' }`)
}
