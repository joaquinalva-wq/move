import { avisar } from './comunes'
import { estampar, type Look } from './Figura'
import { MARCA } from './marca'
import { BASE } from './ruta'

/** Imagen vertical para historias o WhatsApp. Se arma en el celular: no pasa por ningún servidor. */
export interface Tarjeta { numero: string; unidad?: string; titulo: string; detalle?: string; pose: string; de: Look; negra?: boolean; alias: string }
const W = 1080, H = 1920, L = 72

async function armar(t: Tarjeta) {
  const el = document.createElement('canvas'), c = el.getContext('2d')!
  el.width = W; el.height = H
  const D = (px: number, italica = false) => `${italica ? 'italic ' : ''}900 ${px}px "Sofia Sans Extra Condensed"`, fondo = t.negra ? '#0B0B0C' : '#6D28FF', tinta = '#FFFFFF'
  await Promise.all([document.fonts.load(D(100)), document.fonts.load(D(100, true)), document.fonts.load('600 40px "Sofia Sans"')])
  /** Achica la letra hasta que entre en el ancho. */
  const entra = (texto: string, fuente: (px: number) => string, px: number, ancho = W - 2 * L) => { c.font = fuente(px); const w = c.measureText(texto).width; if (w > ancho) c.font = fuente(px * (ancho / w)); return Math.min(px, px * (ancho / w)) }
  c.fillStyle = fondo; c.fillRect(0, 0, W, H); c.fillStyle = tinta; c.textBaseline = 'alphabetic'
  c.font = D(92, true); c.fillText(MARCA.nombre.toUpperCase(), L, 170)
  c.font = '600 40px "Sofia Sans"'; c.textAlign = 'right'; c.fillText(t.alias, W - L, 162); c.textAlign = 'left'
  // El número manda: ocupa todo el ancho y la figura le pasa por delante.
  const px = entra(t.numero, x => D(x, true), 620), y = 230 + px * .74
  c.fillStyle = t.negra ? '#A98BFF' : '#FFFFFF'
  c.fillText(t.numero, L - px * .02, y)
  c.fillStyle = tinta
  if (t.unidad) { c.font = D(120, true); c.fillText(t.unidad, L, y + 122) }
  await estampar(c, t.pose, t.de, t.negra ? 'negro' : 'energia', { x: L - 40, y: 760, w: W - 2 * L + 80, h: 700 })
  c.fillStyle = t.negra ? '#6D28FF' : '#0B0B0C'; c.fillRect(0, 1460, W, H - 1460); c.fillStyle = '#5CC8FF'; c.fillRect(0, 1460, W, 14); c.fillStyle = tinta
  const alto = entra(t.titulo.toUpperCase(), D, 190); c.fillText(t.titulo.toUpperCase(), L, 1500 + alto * .82)
  c.font = '600 46px "Sofia Sans"'; if (t.detalle) c.fillText(t.detalle, L, 1500 + alto * .82 + 84, W - 2 * L)
  c.font = '600 38px "Sofia Sans"'; c.fillText((location.host + BASE).replace(/^www\./, ''), L, H - 78)
  return new Promise<Blob>((si, no) => el.toBlob(b => b ? si(b) : no(new Error('No pudimos armar la imagen. Probá de nuevo.')), 'image/png'))
}
export async function compartirTarjeta(t: Tarjeta) {
  const f = new File([await armar(t)], `${MARCA.nombre.toLowerCase()}.png`, { type: 'image/png' })
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return } catch (e) { if ((e as Error).name === 'AbortError') return } }
  const u = URL.createObjectURL(f), a = document.createElement('a')
  a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000)
  avisar('Imagen descargada: ya la podés subir a tus historias')
}
