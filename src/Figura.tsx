import { createContext, useContext, useEffect, useRef, type CSSProperties, type SyntheticEvent } from 'react'
import atletas from './atletas.json'
import { ACCESORIOS, MEJOR, PIELES, TINTES, ropaDe, ropaSobre, type Ropa } from './ropas'
import { BASE } from './ruta'

/** El atleta de MOVE. Las imágenes salen de `npm run atleta` (scripts/atleta). Por deporte y contextura hay tiras de 24 cuadros,
 *  una por capa: el cuerpo en gris claro, la forma de la ropa y la de la piel (toman color), cada peinado y cada accesorio.
 *  Acá se pintan y se apilan. Todas tienen una versión liviana (-m): la que se usa en chico y mientras llega la grande. */
interface Tira { w: number; h: number; n: number; cols: number; ms: number; quieto: number }
/** Va en la dirección de cada imagen, para que un celular nunca mezcle las que ya tenía con las nuevas. Si se regeneran, subir el número. */
const V = '?4'
const TIRAS = atletas as unknown as Record<string, Tira>
const esta = (pose: string) => TIRAS[pose] ? pose : 'correr'
const tira = (pose: string) => TIRAS[esta(pose)]

/** Cómo es el atleta de una persona. Sin elegir, el de siempre. */
export interface Look { cuerpo?: string | null; pelo?: number; ropa?: string; piel?: number | null; tinte?: string; accesorio?: string; fondo?: string
  /** 0: todavía sin actividades, un dibujo más plano. De 1 a 7 crece con el nivel. Sin dato, se ve completo. */
  etapa?: number }
/** El atleta de quien está usando MOVE: lo toman todas las figuras que no digan de quién son. */
export const MiAtleta = createContext<Look>({})
const cuerpo = (l: Look) => l.cuerpo ?? 'a'
const accesorio = (l: Look) => ACCESORIOS.indexOf(l.accesorio as any) + 1
const pelo = (l: Look) => { const p = l.cuerpo ? l.pelo ?? 0 : 4; return accesorio(l) === 2 && (p === 2 || p === 7) ? 0 : p } // la gorra aplasta los rulos y la cresta
/** Las capas, en el orden en que se apilan: cuerpo, ropa, piel, pelo y accesorio. */
const archivos = (pose: string, l: Look, chica: boolean) => {
  const b = `${BASE}/atleta/${esta(pose)}-${cuerpo(l)}`, m = (chica ? '-m.webp' : '.webp') + V, x = accesorio(l)
  return [b + m, b + '-ropa' + m, b + '-piel' + m, b + pelo(l) + m, ...(x ? [b + '-x' + x + m] : [])]
}

interface Estilo { ropa: Ropa; piel: string; tinte: string; etapa: number }
const estilo = (l: Look, ropa?: string, sobre?: string): Estilo => {
  const etapa = l.etapa ?? 4
  return { ropa: ropa ? ropaDe(ropa) : ropaSobre(l.ropa, sobre), piel: PIELES[(l.piel ?? 3) - 1], tinte: TINTES[l.tinte ?? 'negro'] ?? TINTES.negro, etapa }
}
type Caja = [number, number, number, number]
let aux: CanvasRenderingContext2D | null = null
/** Pinta un atleta entero en `tc`, del tamaño del lienzo. `de` dice de dónde sale cada capa. */
function armar(tc: CanvasRenderingContext2D, capas: CanvasImageSource[], de: (capa: number) => Caja, e: Estilo) {
  const w = tc.canvas.width, h = tc.canvas.height, a = aux ??= document.createElement('canvas').getContext('2d')!
  if (a.canvas.width < w || a.canvas.height < h) { a.canvas.width = Math.max(w, a.canvas.width); a.canvas.height = Math.max(h, a.canvas.height) }
  const poner = (c: CanvasRenderingContext2D, i: number, modo: GlobalCompositeOperation) => { c.globalCompositeOperation = modo; c.drawImage(capas[i], ...de(i), 0, 0, w, h) }
  const limpiar = () => { a.globalCompositeOperation = 'source-over'; a.clearRect(0, 0, w, h) }
  tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, w, h)
  poner(tc, 1, 'source-over'); tc.globalCompositeOperation = 'source-in'; tc.fillStyle = franjas(tc, e.ropa, h); tc.fillRect(0, 0, w, h)
  limpiar(); poner(a, 2, 'source-over'); a.globalCompositeOperation = 'source-atop'; a.fillStyle = e.piel; a.fillRect(0, 0, w, h)
  tc.globalCompositeOperation = 'source-over'; tc.drawImage(a.canvas, 0, 0, w, h, 0, 0, w, h)
  // Hasta la primera actividad se ve más plano; los colores elegidos están desde el primer día.
  if (!e.etapa) poner(tc, 0, 'destination-over') // el short y las zapatillas, sin que se trasluzca el fondo
  tc.globalAlpha = e.etapa ? 1 : .55; poner(tc, 0, 'multiply'); tc.globalAlpha = 1
  // Desde el nivel 4, los músculos se marcan más: la misma luz, otra vez y suave.
  if (e.etapa >= 4) { tc.globalAlpha = .28; tc.globalCompositeOperation = 'source-atop'; limpiar(); poner(a, 0, 'source-over'); tc.globalCompositeOperation = 'multiply'; tc.drawImage(a.canvas, 0, 0, w, h, 0, 0, w, h); tc.globalAlpha = 1 }
  limpiar(); poner(a, 3, 'source-over'); a.globalCompositeOperation = 'multiply'; a.fillStyle = e.tinte; a.fillRect(0, 0, w, h); poner(a, 3, 'destination-in')
  tc.globalCompositeOperation = 'source-over'; tc.drawImage(a.canvas, 0, 0, w, h, 0, 0, w, h)
  if (capas[4]) poner(tc, 4, 'source-over')
  // Desde el nivel 3, una luz de costado; en el 7, dorada.
  if (e.etapa >= 3) { tc.globalCompositeOperation = 'source-atop'; const g = tc.createLinearGradient(w, 0, w * .35, h * .7); g.addColorStop(0, e.etapa > 6 ? 'rgba(255,214,90,.42)' : 'rgba(255,255,255,.26)'); g.addColorStop(1, 'rgba(255,255,255,0)'); tc.fillStyle = g; tc.fillRect(0, 0, w, h) }
}
const recorte = (capas: HTMLImageElement[], t: Tira, k: number) => (i: number): Caja => {
  const cw = capas[i].naturalWidth / t.cols, ch = capas[i].naturalHeight / Math.ceil(t.n / t.cols)
  return [(k % t.cols) * cw, Math.floor(k / t.cols) * ch, cw, ch]
}

/** Figura chica y quieta de cada deporte. */
export const Icono = ({ pose, className = '' }: { pose: string; className?: string }) =>
  <img className={'icono ' + className} src={`${BASE}/atleta/${esta(pose)}-icono.webp${V}`} width={88} height={88} alt="" decoding="async" draggable={false} onError={otraVez} onLoad={e => e.currentTarget.classList.remove('falla')} />

/** Cabeza y torso, para el círculo de color de cada persona. Todas las capas vienen en una sola imagen, de a cuatro por fila. */
export function Retrato({ pose, de = {} }: { pose: string; de?: Look }) {
  const ref = useRef<HTMLCanvasElement>(null), u = `${BASE}/atleta/${esta(pose)}-${cuerpo(de)}-retrato.webp${V}`, e = estilo(de), p = pelo(de), x = accesorio(de)
  useEffect(() => {
    let vivo = true
    imagen(u).then(i => {
      const c = ref.current; if (!vivo || !c) return
      const celdas = [0, 1, 2, 3 + p, ...(x ? [10 + x] : [])], L = i.naturalWidth / 4
      armar(c.getContext('2d')!, celdas.map(() => i), n => [(celdas[n] % 4) * L, Math.floor(celdas[n] / 4) * L, L, L], e)
    }).catch(() => {})
    return () => { vivo = false }
  }, [u, p, x, e.piel, e.tinte, e.ropa, e.etapa])
  return <canvas ref={ref} width={176} height={176} aria-hidden="true" />
}

interface Vestido { pose: string; className?: string
  /** De quién es la figura. Si no se dice, de quien está usando MOVE. */
  de?: Look
  /** El color de atrás ('energia', 'negro' o el de una persona), para que la ropa se despegue. */
  sobre?: string
  /** Fuerza una ropa, sin mirar la de la persona. */
  ropa?: string }

/** Una sola exposición: el cuadro `i` de la secuencia, quieto. Se pinta cuando está por verse. */
export function Cuadro({ pose, i, de, sobre, ropa, className = '' }: Vestido & { i?: number }) {
  const mio = useContext(MiAtleta), l = de ?? mio, e = estilo(l, ropa, sobre), ref = useRef<HTMLCanvasElement>(null)
  const t = tira(pose), k = (((i ?? t.quieto) % t.n) + t.n) % t.n
  useEffect(() => {
    const el = ref.current!; let vivo = true, W = 0, H = 0, ve = false
    const pintar = async () => {
      const d = Math.min(2, devicePixelRatio || 1), w = Math.min(700, Math.round(el.clientWidth * d)), h = Math.round(w * t.h / t.w)
      if (!ve || !w || (w === W && h === H)) return
      W = w; H = h
      const capas = await enFila(() => vivo ? traer(pose, l, true) : Promise.reject()).catch(() => null)
      if (!vivo || !capas) { W = 0; return }
      el.width = W; el.height = H; armar(el.getContext('2d')!, capas, recorte(capas, t, k), e)
    }
    const ro = new ResizeObserver(() => void pintar()), io = new IntersectionObserver(([x]) => { ve = x.isIntersecting; void pintar() }, { rootMargin: '200px' })
    ro.observe(el); io.observe(el)
    return () => { vivo = false; ro.disconnect(); io.disconnect() }
  }, [clave(pose, l, true), k, e.ropa, e.piel, e.tinte, e.etapa])
  return <i className={'cuadro ' + className} aria-hidden="true" style={{ '--w': t.w, '--h': t.h } as CSSProperties}><canvas ref={ref} /></i>
}

/** La figura de cada actividad que cambió desde el catálogo original. La base la tiene igual desde la 0009; esto la adelanta. */
export const poseDe = (deporte: string, pose: string) => MEJOR[deporte] ?? pose

// Pocas tiras a la vez en memoria: una decodificada pesa bastante en un celular. Las livianas aguantan más.
type Capas = HTMLImageElement[]
const memoria = { chicas: new Map<string, Promise<HTMLImageElement>>(), grandes: new Map<string, Promise<HTMLImageElement>>() }
const clave = (pose: string, l: Look, chica: boolean) => esta(pose) + cuerpo(l) + pelo(l) + 'x' + accesorio(l) + (chica ? 'm' : '')
function imagen(u: string) {
  const chica = /-(m|retrato)\.webp/.test(u), m = memoria[chica ? 'chicas' : 'grandes']
  let p = m.get(u)
  if (!p) { p = bajar(u); p.catch(() => m.delete(u)) } else m.delete(u)
  m.set(u, p)
  if (m.size > (chica ? 30 : 10)) m.delete(m.keys().next().value!)
  return p
}
const traer = (pose: string, l: Look, chica: boolean): Promise<Capas> => Promise.all(archivos(pose, l, chica).map(imagen))
/** De a dos por vez: en una pantalla con muchas figuras, el celular no se traba ni baja todo junto. */
let andando = 0
const espera: (() => void)[] = []
async function enFila<T>(f: () => Promise<T>) {
  if (andando >= 2) await new Promise<void>(r => espera.push(r)); else andando++
  try { return await f() } finally { const s = espera.shift(); if (s) s(); else andando-- }
}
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

/** Desde el nivel 2 pisa el suelo; desde el 6 lo rodea un halo dorado. */
function suelo(c: CanvasRenderingContext2D, etapa: number, x: number, a: number, H: number, b: number, alfa: number) {
  if (etapa < 2) return
  const cx = x + a / 2, mancha = (y: number, rx: number, ry: number, color: string, fuerza: number) => {
    c.save(); c.translate(cx, y); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, 0, 0, 0, rx)
    g.addColorStop(0, `rgba(${color},${fuerza * alfa})`); g.addColorStop(1, `rgba(${color},0)`); c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore()
  }
  if (etapa >= 6) mancha(H - b * .5, Math.min(a, b) * .62, b * .52, '255,214,90', etapa > 6 ? .6 : .4)
  mancha(H - b * .012, a * .46, Math.max(3, b * .035), '0,0,0', .34)
}

interface P extends Vestido { ritmo?: number; titulo?: string
  /** Cantidad de exposiciones que deja atrás, como en una cronofotografía. */
  rastro?: number }

/**
 * El atleta en movimiento, apoyado en el borde de abajo de su caja. Con `rastro`, entra por la izquierda
 * y deja una exposición por cada tramo recorrido; queda moviéndose a la derecha.
 */
export function Figura({ pose, ritmo = 1, de, sobre, ropa, className = '', titulo, rastro = 0 }: P) {
  const mio = useContext(MiAtleta), l = de ?? mio, e = estilo(l, ropa, sobre), cual = clave(pose, l, false), pinta = [e.ropa.id, e.piel, e.tinte, e.etapa].join()
  const ref = useRef<HTMLCanvasElement>(null), quiero = useRef({ pose, ritmo, e, rastro, l, cual }), despertar = useRef(() => {})
  quiero.current = { pose, ritmo, e, rastro, l, cual }
  useEffect(() => { despertar.current() }, [cual, pinta, rastro])
  useEffect(() => {
    const el = ref.current!, c = el.getContext('2d')!, mq = matchMedia('(prefers-reduced-motion: reduce)')
    const tela = document.createElement('canvas'), tc = tela.getContext('2d')!       // donde se tiñe la ropa
    const estela = document.createElement('canvas'), ec = estela.getContext('2d')!   // exposiciones ya marcadas
    let W = 0, H = 0, raf = 0, antes = 0, fase = 0, visible = false, vivo = true, sellos = 0
    let actual: { pose: string; cual: string; par: Capas; desde: number } | null = null, previa: ImageBitmap | null = null

    const medida = (t: Tira) => {
      const largo = quiero.current.rastro > 0
      const e = Math.min(H / t.h, (largo ? W * .62 : W) / t.w)
      return { a: t.w * e, b: t.h * e, fin: largo ? W - t.w * e : (W - t.w * e) / 2 }
    }
    /** Dibuja el cuadro k con la ropa teñida, apoyado abajo y con su borde izquierdo en x. */
    const poner = (d: CanvasRenderingContext2D, par: Capas, t: Tira, k: number, x: number, a: number, b: number, alfa: number) => {
      const tw = Math.max(1, Math.ceil(a)), th = Math.max(1, Math.ceil(b))
      if (tela.width !== tw || tela.height !== th) { tela.width = tw; tela.height = th }
      armar(tc, par, recorte(par, t, k), quiero.current.e)
      d.globalAlpha = alfa; d.drawImage(tela, x, H - b, a, b); d.globalAlpha = 1
    }
    const sellar = (i: number, n: number, par: Capas, t: Tira) => {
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
      suelo(c, q.e.etapa, x, m.a, H, m.b, asoma)
      // Desde el nivel 5 deja una estela al moverse.
      if (q.e.etapa >= 5 && !n && !quieto) for (const z of [2, 1]) poner(c, par, t, (k - z * 2 + t.n * 2) % t.n, x - m.a * .07 * z, m.a, m.b, asoma * (.3 - z * .1))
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
      let par: Capas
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
  const t = tira(pose), par = await traer(pose, l, false), z = estilo(l, undefined, sobre), e = Math.min(caja.h / t.h, (caja.w * .72) / t.w), a = t.w * e, b = t.h * e
  const tela = document.createElement('canvas'), tc = tela.getContext('2d')!
  tela.width = Math.ceil(a); tela.height = Math.ceil(b)
  for (let i = 0; i < exposiciones; i++) {
    const ultima = i === exposiciones - 1, k = ultima ? t.quieto : Math.round((i * t.n) / exposiciones + t.quieto) % t.n
    armar(tc, par, recorte(par, t, k), z)
    c.globalAlpha = ultima ? 1 : .12 + .5 * (i / exposiciones) ** 1.4
    c.drawImage(tela, caja.x + ((caja.w - a) * i) / (exposiciones - 1), caja.y + caja.h - b, a, b)
  }
  c.globalAlpha = 1
}
