import { createContext, useContext, useEffect, useRef, type CSSProperties, type SyntheticEvent } from 'react'
import atletas from './atletas.json'
import { ropaDe, ropaSobre, type Ropa } from './ropas'
import { BASE } from './ruta'

/** El atleta de MOVE. Las imágenes salen de `npm run atleta` (scripts/atleta). Por deporte y contextura hay una tira de 24
 *  cuadros en blanco y negro, otra con la forma de la ropa (la que toma color) y una por peinado, que se apoya encima.
 *  Todas tienen una versión liviana (-m): es la que se usa en chico y la que aparece mientras llega la grande. */
interface Tira { w: number; h: number; n: number; cols: number; ms: number; quieto: number }
const TIRAS = atletas as unknown as Record<string, Tira>
const esta = (pose: string) => TIRAS[pose] ? pose : 'correr'
const tira = (pose: string) => TIRAS[esta(pose)]

/** Cómo es el atleta de una persona. Sin elegir, el de siempre. */
export interface Look { cuerpo?: string | null; pelo?: number; ropa?: string }
/** El atleta de quien está usando MOVE: lo toman todas las figuras que no digan de quién son. */
export const MiAtleta = createContext<Look>({})
const cuerpo = (l: Look) => l.cuerpo ?? 'a'
const pelo = (l: Look) => l.cuerpo ? l.pelo ?? 0 : 4
const archivos = (pose: string, l: Look, chica: boolean) => {
  const b = `${BASE}/atleta/${esta(pose)}-${cuerpo(l)}`, m = chica ? '-m.webp' : '.webp', h = pelo(l)
  return [b + m, b + '-ropa' + m, ...(h ? [b + h + m] : [])]
}

/** Figura chica y quieta de cada deporte. */
export const Icono = ({ pose, className = '' }: { pose: string; className?: string }) =>
  <img className={'icono ' + className} src={`${BASE}/atleta/${esta(pose)}-icono.webp`} width={88} height={88} alt="" decoding="async" draggable={false} onError={otraVez} onLoad={e => e.currentTarget.classList.remove('falla')} />

/** Cabeza y torso, para el círculo de color de cada persona. */
export const Retrato = ({ pose, de = {} }: { pose: string; de?: Look }) =>
  <img src={`${BASE}/atleta/${esta(pose)}-${cuerpo(de)}${pelo(de)}-retrato.webp`} width={104} height={104} alt="" decoding="async" draggable={false} onError={otraVez} onLoad={e => e.currentTarget.classList.remove('falla')} />

interface Vestido { pose: string; className?: string
  /** De quién es la figura. Si no se dice, de quien está usando MOVE. */
  de?: Look
  /** El color de atrás ('naranja', 'negro' o el de una persona), para que la ropa se despegue. */
  sobre?: string
  /** Fuerza una ropa, sin mirar la de la persona. */
  ropa?: string }
const vestir = (l: Look, ropa?: string, sobre?: string) => ropa ? ropaDe(ropa) : ropaSobre(l.ropa, sobre)

/** Una sola exposición: el cuadro `i` de la secuencia, quieto y sin canvas. */
export function Cuadro({ pose, i, de, sobre, ropa, className = '' }: Vestido & { i?: number }) {
  const mio = useContext(MiAtleta), l = de ?? mio, r = vestir(l, ropa, sobre)
  const t = tira(pose), k = (((i ?? t.quieto) % t.n) + t.n) % t.n, filas = Math.ceil(t.n / t.cols), [b, m, h] = archivos(pose, l, true), franja = (4 * t.h) / t.w
  return <i className={'cuadro ' + className} aria-hidden="true" style={{
    '--f': `url(${b})`, '--m': `url(${m})`, '--w': t.w, '--h': t.h,
    '--ropa': r.otro ? `repeating-linear-gradient(${r.diagonal ? 58 : 90}deg,${r.color} 0 ${franja}%,${r.otro} ${franja}% ${franja * 2}%)` : r.color,
    '--px': `${((k % t.cols) / (t.cols - 1)) * 100}%`, '--py': `${(Math.floor(k / t.cols) / (filas - 1)) * 100}%`, '--ps': `${t.cols * 100}% ${filas * 100}%`,
  } as CSSProperties}>{h && <u style={{ backgroundImage: `url(${h})` }} />}</i>
}

/** Actividades cuya figura del catálogo no las representa bien. */
const MEJOR: Record<string, string> = { huerta: 'barrer', limpieza: 'barrer', caballo: 'caminar' }
export const poseDe = (deporte: string, pose: string) => MEJOR[deporte] ?? pose

// Pocas tiras a la vez en memoria: una decodificada pesa bastante en un celular.
type Tiras = HTMLImageElement[]
const traidas = new Map<string, Promise<Tiras>>()
const clave = (pose: string, l: Look, chica: boolean) => esta(pose) + cuerpo(l) + pelo(l) + (chica ? 'm' : '')
/** Con mala señal, una imagen puede cortarse: se vuelve a pedir dos veces antes de darse por vencida. */
async function bajar(u: string) {
  for (let n = 1; ; n++) {
    const i = new Image(); i.src = u
    try { await i.decode(); return i } catch (e) { if (n > 2) throw e; await new Promise(r => setTimeout(r, n * 1200)) }
  }
}
function otraVez(e: SyntheticEvent<HTMLImageElement>) {
  const i = e.currentTarget, n = Number(i.dataset.n ?? 0) + 1, u = i.src
  i.classList.add('falla'); i.dataset.n = String(n)
  if (n < 3) setTimeout(() => { if (i.src === u) i.src = u }, n * 1200)
}
function traer(pose: string, l: Look, chica: boolean) {
  const k = clave(pose, l, chica)
  let p = traidas.get(k)
  if (!p) {
    p = Promise.all(archivos(pose, l, chica).map(bajar))
    p.catch(() => traidas.delete(k))
  } else traidas.delete(k)
  traidas.set(k, p)
  if (traidas.size > 7) traidas.delete(traidas.keys().next().value!)
  return p
}
/** Baja en un rato libre las figuras que la persona va a ver enseguida. Quedan guardadas en el celular. */
export function precalentar(poses: string[], l: Look) {
  if ((navigator as any).connection?.saveData) return
  const cuando = (window as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1500))
  cuando(async () => { for (const p of new Set(poses)) for (const chica of [true, false]) for (const u of archivos(p, l, chica)) await fetch(u).catch(() => {}) })
}

/** Tela a franjas para la ropa de dos colores, del mismo ancho relativo que en `Cuadro`. */
function franjas(c: CanvasRenderingContext2D, r: Ropa, alto: number) {
  if (!r.otro) return r.color
  const f = Math.max(1, alto * 0.04), g = r.diagonal ? [f * 1.5, f * 0.95] : [f * 2, 0], d = c.createLinearGradient(0, 0, g[0] * 30, g[1] * 30)
  for (let i = 0; i < 60; i++) { const q = i % 2 ? r.otro : r.color; d.addColorStop(i / 60, q); d.addColorStop((i + 1) / 60, q) }
  return d
}

interface P extends Vestido { ritmo?: number; titulo?: string
  /** Cantidad de exposiciones que deja atrás, como en una cronofotografía. */
  rastro?: number }

/**
 * El atleta en movimiento, apoyado en el borde de abajo de su caja. Con `rastro`, entra por la izquierda
 * y deja una exposición por cada tramo recorrido; queda moviéndose a la derecha.
 */
export function Figura({ pose, ritmo = 1, de, sobre, ropa, className = '', titulo, rastro = 0 }: P) {
  const mio = useContext(MiAtleta), l = de ?? mio, r = vestir(l, ropa, sobre), cual = clave(pose, l, false)
  const ref = useRef<HTMLCanvasElement>(null), quiero = useRef({ pose, ritmo, r, rastro, l, cual }), despertar = useRef(() => {})
  quiero.current = { pose, ritmo, r, rastro, l, cual }
  useEffect(() => { despertar.current() }, [cual, r, rastro])
  useEffect(() => {
    const el = ref.current!, c = el.getContext('2d')!, mq = matchMedia('(prefers-reduced-motion: reduce)')
    const tela = document.createElement('canvas'), tc = tela.getContext('2d')!       // donde se tiñe la ropa
    const estela = document.createElement('canvas'), ec = estela.getContext('2d')!   // exposiciones ya marcadas
    let W = 0, H = 0, raf = 0, antes = 0, fase = 0, visible = false, vivo = true, sellos = 0
    let actual: { pose: string; cual: string; par: Tiras; desde: number } | null = null, previa: ImageBitmap | null = null

    const medida = (t: Tira) => {
      const largo = quiero.current.rastro > 0
      const e = Math.min(H / t.h, (largo ? W * .62 : W) / t.w)
      return { a: t.w * e, b: t.h * e, fin: largo ? W - t.w * e : (W - t.w * e) / 2 }
    }
    /** Dibuja el cuadro k con la ropa teñida, apoyado abajo y con su borde izquierdo en x. */
    const poner = (d: CanvasRenderingContext2D, par: Tiras, t: Tira, k: number, x: number, a: number, b: number, alfa: number) => {
      const cw = par[0].naturalWidth / t.cols, ch = par[0].naturalHeight / Math.ceil(t.n / t.cols), sx = (k % t.cols) * cw, sy = Math.floor(k / t.cols) * ch, tw = Math.max(1, Math.ceil(a)), th = Math.max(1, Math.ceil(b))
      if (tela.width !== tw || tela.height !== th) { tela.width = tw; tela.height = th }
      tc.globalCompositeOperation = 'copy'; tc.drawImage(par[1], sx, sy, cw, ch, 0, 0, tw, th)
      tc.globalCompositeOperation = 'source-in'; tc.fillStyle = franjas(tc, quiero.current.r, th); tc.fillRect(0, 0, tw, th)
      tc.globalCompositeOperation = 'multiply'; tc.drawImage(par[0], sx, sy, cw, ch, 0, 0, tw, th)
      if (par[2]) { tc.globalCompositeOperation = 'source-over'; tc.drawImage(par[2], sx, sy, cw, ch, 0, 0, tw, th) }
      d.globalAlpha = alfa; d.drawImage(tela, x, H - b, a, b); d.globalAlpha = 1
    }
    const sellar = (i: number, n: number, par: Tiras, t: Tira) => {
      const m = medida(t)
      poner(ec, par, t, Math.round((i * t.n) / n + t.quieto) % t.n, (m.fin * i) / n, m.a, m.b, .1 + .5 * (i / n) ** 1.4)
    }
    const pintar = (ahora: number) => {
      raf = 0
      if (!vivo || !actual || !W) return
      const { par, desde } = actual, t = tira(actual.pose), q = quiero.current, m = medida(t), n = q.rastro
      const dt = Math.min(80, ahora - antes); antes = ahora
      const quieto = mq.matches, pasado = quieto ? 1e6 : ahora - desde
      const entra = n ? Math.min(1, pasado / 1500) : 1, avance = 1 - (1 - entra) ** 3
      fase = quieto ? t.quieto : (fase + (dt / t.ms) * t.n * q.ritmo) % t.n
      c.clearRect(0, 0, W, H)
      const asoma = Math.min(1, pasado / 260)
      if (previa && asoma < 1) { c.globalAlpha = 1 - asoma; c.drawImage(previa, 0, 0, W, H); c.globalAlpha = 1 } else if (previa) { previa.close(); previa = null }
      while (sellos < n && avance * n >= sellos + .55) sellar(sellos++, n, par, t)
      if (n) { c.globalAlpha = asoma; c.drawImage(estela, 0, 0); c.globalAlpha = 1 }
      const x = m.fin * avance, k = Math.floor(fase), resto = fase - k
      poner(c, par, t, k, x, m.a, m.b, asoma)
      // En los gestos lentos se funde con el cuadro que sigue, para que no se vea a saltos.
      if (!quieto && t.ms / q.ritmo > 1700 && resto > .05) poner(c, par, t, (k + 1) % t.n, x, m.a, m.b, asoma * resto)
      if (!quieto) seguir()
    }
    const seguir = () => { if (!raf && visible && vivo) raf = requestAnimationFrame(pintar) }
    const empezar = (desde: number) => {
      sellos = 0; ec.clearRect(0, 0, W, H); if (actual) actual.desde = desde
      seguir()
    }
    const cargar = async () => {
      const { pose: p, l: suyo, cual: k } = quiero.current, sigue = () => vivo && quiero.current.cual === k
      if (actual?.cual === k) { empezar(performance.now() - 1e5); return }
      let par: Tiras
      try { par = await traer(p, suyo, true) } catch { return }
      if (!sigue()) return
      if (actual && W && !mq.matches) { try { const b = await createImageBitmap(el); previa?.close(); previa = b } catch { /* sin fundido */ } }
      if (!sigue()) return
      actual = { pose: p, cual: k, par, desde: 0 }; fase = tira(p).quieto; antes = performance.now()
      el.dataset.lista = ''; empezar(performance.now())
      // En grande se cambia por la tira completa, sin que se note: mismo cuadro, más definición.
      if (H < tira(p).h * 0.62) return
      try { par = await traer(p, suyo, false) } catch { return }
      if (sigue() && actual?.cual === k) { actual.par = par; if (mq.matches || pasoRastro()) empezar(performance.now() - 1e5) }
    }
    const pasoRastro = () => quiero.current.rastro > 0 && !!actual && performance.now() - actual.desde > 1500
    despertar.current = () => { if (visible) void cargar() }
    const ro = new ResizeObserver(() => {
      const d = Math.min(2, devicePixelRatio || 1), w = Math.round(el.clientWidth * d), h = Math.round(el.clientHeight * d)
      if (w === W && h === H) return
      W = el.width = estela.width = w; H = el.height = estela.height = h
      if (actual) empezar(performance.now() - 1e5)
    })
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible) return; antes = performance.now(); if (!actual || actual.cual !== quiero.current.cual) void cargar(); else seguir() }, { rootMargin: '80px' })
    const cambio = () => empezar(performance.now() - 1e5)
    ro.observe(el); io.observe(el); mq.addEventListener('change', cambio)
    return () => { vivo = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mq.removeEventListener('change', cambio); previa?.close() }
  }, [])
  return <canvas ref={ref} className={'fig ' + className} role={titulo ? 'img' : undefined} aria-label={titulo} aria-hidden={titulo ? undefined : true} />
}

/** El atleta y su estela, para armar una imagen que se comparte. Apoyado abajo; la última exposición es la entera. */
export async function estampar(c: CanvasRenderingContext2D, pose: string, l: Look, sobre: string, caja: { x: number; y: number; w: number; h: number }, exposiciones = 5) {
  const t = tira(pose), par = await traer(pose, l, false), r = vestir(l, undefined, sobre), e = Math.min(caja.h / t.h, (caja.w * .72) / t.w), a = t.w * e, b = t.h * e
  const cw = par[0].naturalWidth / t.cols, ch = par[0].naturalHeight / Math.ceil(t.n / t.cols), tela = document.createElement('canvas'), tc = tela.getContext('2d')!
  tela.width = Math.ceil(a); tela.height = Math.ceil(b)
  for (let i = 0; i < exposiciones; i++) {
    const ultima = i === exposiciones - 1, k = ultima ? t.quieto : Math.round((i * t.n) / exposiciones + t.quieto) % t.n, de = [(k % t.cols) * cw, Math.floor(k / t.cols) * ch, cw, ch, 0, 0, tela.width, tela.height] as const
    tc.globalCompositeOperation = 'copy'; tc.drawImage(par[1], ...de)
    tc.globalCompositeOperation = 'source-in'; tc.fillStyle = franjas(tc, r, tela.height); tc.fillRect(0, 0, tela.width, tela.height)
    tc.globalCompositeOperation = 'multiply'; tc.drawImage(par[0], ...de)
    if (par[2]) { tc.globalCompositeOperation = 'source-over'; tc.drawImage(par[2], ...de) }
    c.globalAlpha = ultima ? 1 : .12 + .5 * (i / exposiciones) ** 1.4
    c.drawImage(tela, caja.x + ((caja.w - a) * i) / (exposiciones - 1), caja.y + caja.h - b, a, b)
  }
  c.globalAlpha = 1
}
