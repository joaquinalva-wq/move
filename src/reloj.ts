import type { Medible } from './reglas'

/** Lee el archivo que exporta un reloj (FIT, TCX o GPX, también dentro de un ZIP). Todo pasa en el teléfono: el archivo no se sube. */
export interface Traida { deporte: string | null; minutos: number; fecha: string; inicio: number; kmh: number | null }

// Los nombres son los de Garmin; Strava, Coros, Polar y Suunto usan los mismos o muy parecidos. Una prueba los compara con la base.
const TIPOS: [string, RegExp][] = [
  ['eliptico', /ellipt/], ['escaleras', /stair|floor_climb/], ['remo', /indoor_row/], ['bici_fija', /indoor_cycl|spin|virtual_ride/], ['escalada', /climbing|boulder/], ['correr', /run/], ['caminar', /walk/],
  ['senderismo', /hik|mountaineer|rucking/], ['tenis_mesa', /table_tennis/], ['tenis', /tennis/], ['bici', /cycl|bik|bmx/], ['natacion', /swim/], ['pesas', /strength/], ['funcional', /cardio|fitness_equip/],
  ['hiit', /hiit/], ['yoga', /yoga/], ['pilates', /pilates/], ['sup', /stand_up/], ['padel', /padel|paddelball/], ['kayak', /rowing|kayak|paddling|canoe/], ['surf', /^surf/], ['squash', /squash/], ['badminton', /badminton/],
  ['futbol', /soccer/], ['basquet', /basketball/], ['voley', /volleyball/], ['rugby', /rugby/], ['hockey', /field_hockey/], ['softbol', /softball|baseball|cricket/], ['frisbee', /ultimate/], ['boxeo', /boxing/],
  ['marciales', /martial/], ['esqui', /ski|snowboard/], ['patin', /skating/], ['caballo', /horse/], ['golf', /^golf/], ['soga', /jump_rope/], ['bailar', /dance|dancing/]]
export const deporteDe = (tipo: string) => { const t = tipo.trim().toLowerCase().replace(/[\s-]+/g, '_'); return /transition|wheelchair/.test(t) ? null : TIPOS.find(x => x[1].test(t))?.[0] ?? null }

/** Igual que app.dato_reloj: los kilómetros o los metros de pileta que recorriste. Null si ese deporte no se mide por distancia. */
export function datoDe(d: Pick<Medible, 'medida' | 'tope'>, kmh: number | null, minutos: number): number | null {
  if (!kmh || !d.tope || d.medida !== 'km' && d.medida !== 'm') return null
  const n = d.medida === 'km' ? Math.round(+(Math.min(kmh, d.tope) * minutos / 60 * 100).toFixed(6)) / 100 : Math.round(+(Math.min(kmh / 0.06, d.tope) * minutos).toFixed(6))
  return n || null
}

const NO_ES = 'No pudimos leer ese archivo. Tiene que ser el que exporta el reloj: FIT, TCX o GPX.'
const armar = (deporte: string | null, inicio: number, segundos: number, metros: number): Traida => {
  if (!(inicio > 0) || !(segundos >= 30)) throw new Error(NO_ES)
  return { deporte, inicio, minutos: Math.min(600, Math.max(1, Math.round(segundos / 60))), fecha: new Date(inicio).toLocaleDateString('sv'), kmh: metros > 0 ? metros / segundos * 3.6 : null }
}

export async function leerReloj(b: Uint8Array): Promise<Traida> {
  try {
    if (b[0] === 0x50 && b[1] === 0x4b) return await leerReloj(await sacarDelZip(b))
    if (String.fromCharCode(...b.slice(8, 12)) === '.FIT') return leerFit(b)
    const t = new TextDecoder().decode(b)
    if (t.includes('<TrainingCenterDatabase')) return leerTcx(t)
    if (t.includes('<gpx')) return leerGpx(t)
  } catch { /* un archivo dañado se informa igual que uno de otro tipo */ }
  throw new Error(NO_ES)
}

/** Garmin Connect entrega el original como ZIP con un solo archivo adentro. */
async function sacarDelZip(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  let fin = b.length - 22
  while (v.getUint32(fin, true) !== 0x06054b50) fin--
  for (let p = v.getUint32(fin + 16, true), n = v.getUint16(fin + 10, true); n--; p += 46 + v.getUint16(p + 28, true) + v.getUint16(p + 30, true) + v.getUint16(p + 32, true)) {
    if (!/\.(fit|tcx|gpx)$/i.test(new TextDecoder().decode(b.slice(p + 46, p + 46 + v.getUint16(p + 28, true))))) continue
    const l = v.getUint32(p + 42, true), datos = b.slice(l + 30 + v.getUint16(l + 26, true) + v.getUint16(l + 28, true)).slice(0, v.getUint32(p + 20, true))
    return v.getUint16(p + 10, true) ? new Uint8Array(await new Response(new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : datos
  }
  throw new Error(NO_ES)
}

// Números oficiales del perfil FIT de Garmin para deporte y variante.
const FIT: Record<number, string> = { 1: 'running', 2: 'cycling', 4: 'fitness_equipment', 5: 'swimming', 6: 'basketball', 7: 'soccer', 8: 'tennis', 11: 'walking', 12: 'skiing', 13: 'skiing', 14: 'snowboarding', 15: 'rowing', 16: 'mountaineering', 17: 'hiking', 19: 'paddling', 21: 'e_biking', 25: 'golf', 27: 'horseback_riding', 30: 'inline_skating', 31: 'rock_climbing', 33: 'skating', 37: 'stand_up_paddleboarding', 38: 'surfing', 41: 'kayaking', 47: 'boxing', 48: 'floor_climbing', 49: 'baseball', 62: 'hiit', 71: 'cricket', 72: 'rugby', 75: 'volleyball', 80: 'mixed_martial_arts', 83: 'dance', 84: 'jump_rope', 88: 'canoeing' }
const VARIANTE: Record<number, string> = { 5: 'spin', 6: 'indoor_cycling', 14: 'indoor_rowing', 15: 'elliptical', 16: 'stair_climbing', 20: 'strength', 26: 'cardio', 43: 'yoga', 44: 'pilates', 68: 'indoor_climbing', 69: 'bouldering', 70: 'hiit', 85: 'padel', 90: 'field_hockey', 92: 'ultimate_disc', 94: 'squash', 95: 'badminton', 97: 'table_tennis', 124: 'rucking' }

/** Recorre los registros FIT y se queda con el resumen de la sesión (mensaje 18). Si hay varias, como en un triatlón, la más larga. */
function leerFit(b: Uint8Array): Traida {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), formas: Record<number, { n: number; le: boolean; campos: [number, number][]; total: number }> = {}
  let p = v.getUint8(0), mejor: Record<number, number> | null = null
  const fin = p + v.getUint32(4, true)
  while (p < fin) {
    const cabeza = v.getUint8(p++), comprimida = cabeza & 0x80, local = comprimida ? (cabeza >> 5) & 3 : cabeza & 15
    if (!comprimida && cabeza & 0x40) {
      const le = !v.getUint8(p + 1), n = v.getUint16(p + 2, le), campos: [number, number][] = []; let k = v.getUint8(p + 4), total = 0; p += 5
      for (; k--; p += 3) { campos.push([v.getUint8(p), v.getUint8(p + 1)]); total += v.getUint8(p + 1) }
      if (cabeza & 0x20) for (k = v.getUint8(p++); k--; p += 3) total += v.getUint8(p + 1)
      formas[local] = { n, le, campos, total }; continue
    }
    const f = formas[local]
    if (f.n === 18) {
      const s: Record<number, number> = {}; let q = p
      for (const [campo, largo] of f.campos) { if (largo === 1) s[campo] = v.getUint8(q); else if (largo === 4) s[campo] = v.getUint32(q, f.le); q += largo }
      if (!mejor || (s[8] ?? 0) > (mejor[8] ?? 0)) mejor = s
    }
    p += f.total
  }
  const s = mejor!, nulo = 0xffffffff, sub = s[5] === 2 && s[6] === 58 ? 'virtual_ride' : s[6] === 90 && s[5] !== 73 ? undefined : VARIANTE[s[6]]
  // la fecha del formato FIT cuenta segundos desde el 31 de diciembre de 1989
  return armar(deporteDe(sub ?? FIT[s[5]] ?? ''), (s[2] + 631065600) * 1000, (s[8] && s[8] !== nulo ? s[8] : s[7]) / 1000, s[9] === nulo ? 0 : (s[9] ?? 0) / 100)
}

function leerTcx(t: string): Traida {
  const vueltas = [...t.matchAll(/<Lap\b[^>]*>\s*<TotalTimeSeconds>([\d.]+)<\/TotalTimeSeconds>\s*(?:<DistanceMeters>([\d.]+))?/g)], suma = (i: number) => vueltas.reduce((s, x) => s + +(x[i] ?? 0), 0)
  return armar(deporteDe(t.match(/<Activity\s+Sport="([^"]*)"/)?.[1] ?? ''), Date.parse(t.match(/<Id>([^<]+)</)?.[1] ?? ''), suma(1), suma(2))
}

function leerGpx(t: string): Traida {
  const puntos = [...t.matchAll(/<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>/g)].map(x => [x[1].match(/lat="([^"]+)/)?.[1], x[1].match(/lon="([^"]+)/)?.[1], Date.parse(x[2].match(/<time>([^<]+)/)?.[1] ?? '')].map(Number)).filter(x => x[2])
  const rad = Math.PI / 180; let metros = 0
  puntos.slice(1).forEach(([la, lo], i) => { const [a, o] = puntos[i], h = Math.sin((la - a) * rad / 2) ** 2 + Math.cos(a * rad) * Math.cos(la * rad) * Math.sin((lo - o) * rad / 2) ** 2; metros += 12742000 * Math.asin(Math.sqrt(h)) })
  return armar(deporteDe(t.match(/<type>([^<]+)</)?.[1] ?? ''), puntos[0][2], (puntos.at(-1)![2] - puntos[0][2]) / 1000, metros)
}

/** Mismo archivo, misma clave: si lo trae dos veces, el servidor no lo suma de nuevo. */
export async function claveDe(t: Traida) {
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('reloj:' + Math.round(t.inicio / 1000))))].map(x => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}
