import { useEffect, useRef, type CSSProperties } from 'react'
import atletas from './atletas.json'
import { BASE } from './ruta'

/** El atleta de MOVE. Las imágenes salen de `npm run atleta` (scripts/atleta): por deporte, una tira de 24 cuadros
 *  en blanco y negro y otra con la forma de la ropa, que es lo que toma color. */
interface Tira { w: number; h: number; n: number; cols: number; ms: number; quieto: number }
const TIRAS = atletas as unknown as Record<string, Tira>
const tira = (pose: string) => TIRAS[pose] ?? TIRAS.correr
const archivo = (pose: string, cual = '') => `${BASE}/atleta/${TIRAS[pose] ? pose : 'correr'}${cual}.webp`
export type Ropa = 'naranja' | 'blanca' | 'negra'
const COLOR: Record<Ropa, string> = { naranja: '#ff5200', blanca: '#ffffff', negra: '#161617' }

/** La ropa que se despega del color de cada persona. Sin color, el fondo es el naranja de la marca. */
export const ropaSobre = (color?: string): Ropa => color === 'celeste' || color === 'oro' ? 'negra' : 'blanca'

/** Figura chica y quieta de cada deporte. */
export const Icono = ({ pose, className = '' }: { pose: string; className?: string }) =>
  <img className={'icono ' + className} src={archivo(pose, '-icono')} width={88} height={88} alt="" decoding="async" draggable={false} />

/** Cabeza y torso, para el círculo de color de cada persona. */
export const Retrato = ({ pose }: { pose: string }) => <img src={archivo(pose, '-retrato')} width={104} height={104} alt="" decoding="async" draggable={false} />

/** Una sola exposición: el cuadro `i` de la secuencia, quieto y sin canvas. */
export function Cuadro({ pose, i, ropa = 'naranja', className = '' }: { pose: string; i?: number; ropa?: Ropa; className?: string }) {
  const t = tira(pose), k = (((i ?? t.quieto) % t.n) + t.n) % t.n, filas = Math.ceil(t.n / t.cols)
  return <i className={'cuadro ' + className} aria-hidden="true" style={{
    '--f': `url(${archivo(pose)})`, '--m': `url(${archivo(pose, '-ropa')})`, '--ropa': COLOR[ropa], '--w': t.w, '--h': t.h,
    '--px': `${((k % t.cols) / (t.cols - 1)) * 100}%`, '--py': `${(Math.floor(k / t.cols) / (filas - 1)) * 100}%`, '--ps': `${t.cols * 100}% ${filas * 100}%`,
  } as CSSProperties} />
}

/** Actividades cuya figura del catálogo no las representa bien. */
const MEJOR: Record<string, string> = { huerta: 'barrer', limpieza: 'barrer', caballo: 'caminar' }
export const poseDe = (deporte: string, pose: string) => MEJOR[deporte] ?? pose

// Pocas tiras a la vez en memoria: una decodificada pesa bastante en un celular.
type Par = [HTMLImageElement, HTMLImageElement]
const traidas = new Map<string, Promise<Par>>()
function traer(pose: string) {
  let p = traidas.get(pose)
  if (!p) {
    const una = async (u: string) => { const i = new Image(); i.src = u; await i.decode(); return i }
    p = Promise.all([una(archivo(pose)), una(archivo(pose, '-ropa'))])
    p.catch(() => traidas.delete(pose))
  } else traidas.delete(pose)
  traidas.set(pose, p)
  if (traidas.size > 7) traidas.delete(traidas.keys().next().value!)
  return p
}

interface P { pose: string; ritmo?: number; ropa?: Ropa; className?: string; titulo?: string
  /** Cantidad de exposiciones que deja atrás, como en una cronofotografía. */
  rastro?: number }

/**
 * El atleta en movimiento, apoyado en el borde de abajo de su caja. Con `rastro`, entra por la izquierda
 * y deja una exposición por cada tramo recorrido; queda moviéndose a la derecha.
 */
export function Figura({ pose, ritmo = 1, ropa = 'naranja', className = '', titulo, rastro = 0 }: P) {
  const ref = useRef<HTMLCanvasElement>(null), quiero = useRef({ pose, ritmo, ropa, rastro }), despertar = useRef(() => {})
  quiero.current = { pose, ritmo, ropa, rastro }
  useEffect(() => { despertar.current() }, [pose, ropa, rastro])
  useEffect(() => {
    const el = ref.current!, c = el.getContext('2d')!, mq = matchMedia('(prefers-reduced-motion: reduce)')
    const tela = document.createElement('canvas'), tc = tela.getContext('2d')!       // donde se tiñe la ropa
    const estela = document.createElement('canvas'), ec = estela.getContext('2d')!   // exposiciones ya marcadas
    let W = 0, H = 0, raf = 0, antes = 0, fase = 0, visible = false, vivo = true, sellos = 0
    let actual: { pose: string; par: Par; desde: number } | null = null, previa: ImageBitmap | null = null

    const medida = (t: Tira) => {
      const largo = quiero.current.rastro > 0
      const e = Math.min(H / t.h, (largo ? W * .62 : W) / t.w)
      return { a: t.w * e, b: t.h * e, fin: largo ? W - t.w * e : (W - t.w * e) / 2 }
    }
    /** Dibuja el cuadro k con la ropa teñida, apoyado abajo y con su borde izquierdo en x. */
    const poner = (d: CanvasRenderingContext2D, par: Par, t: Tira, k: number, x: number, a: number, b: number, alfa: number) => {
      const sx = (k % t.cols) * t.w, sy = Math.floor(k / t.cols) * t.h, tw = Math.max(1, Math.ceil(a)), th = Math.max(1, Math.ceil(b))
      if (tela.width !== tw || tela.height !== th) { tela.width = tw; tela.height = th }
      tc.globalCompositeOperation = 'copy'; tc.drawImage(par[1], sx, sy, t.w, t.h, 0, 0, tw, th)
      tc.globalCompositeOperation = 'source-in'; tc.fillStyle = COLOR[quiero.current.ropa]; tc.fillRect(0, 0, tw, th)
      tc.globalCompositeOperation = 'multiply'; tc.drawImage(par[0], sx, sy, t.w, t.h, 0, 0, tw, th)
      d.globalAlpha = alfa; d.drawImage(tela, x, H - b, a, b); d.globalAlpha = 1
    }
    const sellar = (i: number, n: number, par: Par, t: Tira) => {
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
      const p = quiero.current.pose
      if (actual?.pose === p) { empezar(performance.now() - 1e5); return }
      let par: Par
      try { par = await traer(p) } catch { return }
      if (!vivo || quiero.current.pose !== p) return
      if (actual && W && !mq.matches) { try { const b = await createImageBitmap(el); previa?.close(); previa = b } catch { /* sin fundido */ } }
      if (!vivo || quiero.current.pose !== p) return
      actual = { pose: p, par, desde: 0 }; fase = tira(p).quieto; antes = performance.now()
      el.dataset.lista = ''; empezar(performance.now())
    }
    despertar.current = () => { if (visible) void cargar() }
    const ro = new ResizeObserver(() => {
      const d = Math.min(2, devicePixelRatio || 1), w = Math.round(el.clientWidth * d), h = Math.round(el.clientHeight * d)
      if (w === W && h === H) return
      W = el.width = estela.width = w; H = el.height = estela.height = h
      if (actual) empezar(performance.now() - 1e5)
    })
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible) return; antes = performance.now(); if (!actual || actual.pose !== quiero.current.pose) void cargar(); else seguir() }, { rootMargin: '80px' })
    const cambio = () => empezar(performance.now() - 1e5)
    ro.observe(el); io.observe(el); mq.addEventListener('change', cambio)
    return () => { vivo = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mq.removeEventListener('change', cambio); previa?.close() }
  }, [])
  return <canvas ref={ref} className={'fig ' + className} role={titulo ? 'img' : undefined} aria-label={titulo} aria-hidden={titulo ? undefined : true} />
}
