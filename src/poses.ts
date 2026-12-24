/**
 * La figura de MOVE: un cuerpo de pocos planos que hace cualquier deporte.
 * Los ángulos son absolutos y en grados: 0 = abajo, 90 = adelante, 180 = arriba, -90 = atrás.
 * Para sumar un deporte nuevo alcanza con reutilizar una pose o agregar una acá.
 */
type Par = [number, number]
export interface Cuadro {
  t: number; h: number               // torso y cabeza (inclinación hacia adelante)
  fb: Par; bb: Par; fp: Par; bp: Par // brazo y pierna: f = de adelante, b = de atrás
  x: number; alto: number            // corrimiento y salto
  o: [number, number, number]        // disco (el XP): x, y, radio
  cadera?: Par                       // si está, el cuerpo cuelga de ahí en vez de apoyarse en el piso
}
export interface Forma { c: string; d: string }
type Pose = { ms: number; quieto: number; cuadro: (p: number) => Cuadro; extra?: (j: Juntas, p: number) => { atras?: Forma[]; adelante?: Forma[] } }
type P = { x: number; y: number }
interface Juntas { cad: P; hom: P; cab: P; codoF: P; manoF: P; codoB: P; manoB: P; rodF: P; pieF: P; rodB: P; pieB: P; o: P & { r: number }; fb: Par; bb: Par; fp: Par; bp: Par }

const L = { muslo: 34, pierna: 34, torso: 38, cuello: 25, brazo: 23, ante: 23 }
const PISO = 62
const R = Math.PI / 180
const ir = (p: P, a: number, l: number): P => ({ x: p.x + l * Math.sin(a * R), y: p.y + l * Math.cos(a * R) })
const n = (v: number) => Math.round(v * 10) / 10

// ── Formas ──
export const disco = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`
/** Cuña: redonda en la articulación, corte recto en la punta. */
function cuna(a: P, b: P, ra: number, rb: number) {
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / l, uy = (b.y - a.y) / l
  return `M${n(a.x - uy * ra)} ${n(a.y + ux * ra)}A${ra} ${ra} 0 0 1 ${n(a.x + uy * ra)} ${n(a.y - ux * ra)}L${n(b.x + uy * rb)} ${n(b.y - ux * rb)}L${n(b.x - uy * rb)} ${n(b.y + ux * rb)}Z`
}
const poli = (...p: [number, number][]) => 'M' + p.map(([x, y]) => `${n(x)} ${n(y)}`).join('L') + 'Z'
/** Pie: medio disco apoyado, orientado según la pierna. */
function pie(p: P, a: number) {
  const g = Math.max(-75, Math.min(35, a * 0.75)), d = ir(p, 90 + g * 0.9, 13), t = ir(p, 90 + g * 0.9, -5), up = ir({ x: (p.x + t.x) / 2, y: (p.y + t.y) / 2 }, 180 + g * 0.9, 7)
  return `M${n(t.x)} ${n(t.y + 0)}L${n(up.x)} ${n(up.y)}Q${n(d.x)} ${n(d.y - 7)} ${n(d.x)} ${n(d.y)}Z`
}

// ── Movimiento ──
const mezclarN = (a: number, b: number, k: number) => a + (b - a) * k
function mezclar(a: Cuadro, b: Cuadro, k: number): Cuadro {
  const par = (p: Par, q: Par): Par => [mezclarN(p[0], q[0], k), mezclarN(p[1], q[1], k)]
  return { t: mezclarN(a.t, b.t, k), h: mezclarN(a.h, b.h, k), x: mezclarN(a.x, b.x, k), alto: mezclarN(a.alto, b.alto, k),
    fb: par(a.fb, b.fb), bb: par(a.bb, b.bb), fp: par(a.fp, b.fp), bp: par(a.bp, b.bp),
    o: [mezclarN(a.o[0], b.o[0], k), mezclarN(a.o[1], b.o[1], k), mezclarN(a.o[2], b.o[2], k)],
    cadera: a.cadera && b.cadera ? par(a.cadera, b.cadera) : undefined }
}
const curva = (a: number, b: number, c: number, d: number, k: number) => 0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k ** 3)
/** Interpola cuadros clave en ciclo, sin quiebres. */
const ciclo = (cs: Cuadro[]) => (p: number): Cuadro => {
  const m = cs.length, f = (((p % 1) + 1) % 1) * m, i = Math.floor(f), k = f - i
  const [a, b, c, d] = [cs[(i + m - 1) % m], cs[i], cs[(i + 1) % m], cs[(i + 2) % m]]
  const num = (g: (q: Cuadro) => number) => curva(g(a), g(b), g(c), g(d), k)
  const par = (g: (q: Cuadro) => Par): Par => [num(q => g(q)[0]), num(q => g(q)[1])]
  return { t: num(q => q.t), h: num(q => q.h), x: num(q => q.x), alto: Math.max(0, num(q => q.alto)),
    fb: par(q => q.fb), bb: par(q => q.bb), fp: par(q => q.fp), bp: par(q => q.bp), o: [num(q => q.o[0]), num(q => q.o[1]), num(q => q.o[2])] }
}
const c = (q: Partial<Cuadro> & Pick<Cuadro, 'fb' | 'bb' | 'fp' | 'bp'>): Cuadro => ({ t: 0, h: 0, x: 0, alto: 0, o: [58, -60, 13], ...q })
const espejo = (q: Cuadro): Cuadro => ({ ...q, fb: q.bb, bb: q.fb, fp: q.bp, bp: q.fp })
/** Ángulos de dos segmentos para llegar a un punto (pedales, manubrio, remo). */
function llegar(a: P, b: P, l1: number, l2: number, lado: 1 | -1): Par {
  const d = Math.min(Math.hypot(b.x - a.x, b.y - a.y), l1 + l2 - 0.01), base = Math.atan2(b.x - a.x, b.y - a.y) / R
  const g = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))) / R, r = ir(a, base + g * lado, l1)
  return [base + g * lado, Math.atan2(b.x - r.x, b.y - r.y) / R]
}
const onda = (p: number, f = 0) => Math.sin((p + f) * 2 * Math.PI)

const zancada = c({ t: 15, h: 8, alto: 9, fp: [64, 2], bp: [-34, -78], fb: [-58, 32], bb: [46, 132], o: [62, -58, 13] })
const paso = c({ t: 11, h: 6, alto: 0, fp: [12, -8], bp: [24, -98], fb: [-12, 78], bb: [0, 84], o: [60, -52, 13] })
const andar = c({ t: 4, h: 2, fp: [25, 14], bp: [-20, -36], fb: [-26, -6], bb: [24, 42], o: [54, -62, 13] })
const andar2 = c({ t: 3, h: 1, alto: 1, fp: [3, -3], bp: [10, -34], fb: [-4, 14], bb: [2, 18], o: [54, -58, 13] })

export const POSES: Record<string, Pose> = {
  correr: { ms: 720, quieto: 0, cuadro: ciclo([zancada, paso, espejo(zancada), espejo(paso)]) },
  caminar: { ms: 1150, quieto: 0, cuadro: ciclo([andar, andar2, espejo(andar), espejo(andar2)]) },
  patada: { ms: 1500, quieto: 0.5, cuadro: ciclo([
    c({ t: 10, h: 12, x: -14, fp: [-44, -104], bp: [8, -2], fb: [42, 72], bb: [-62, -84], o: [32, 52, 10] }),
    c({ t: -2, h: 10, x: -10, fp: [34, 22], bp: [2, -6], fb: [0, 20], bb: [-20, -10], o: [38, 48, 10] }),
    c({ t: -16, h: -2, x: -14, fp: [82, 90], bp: [-3, -10], fb: [-52, -40], bb: [72, 96], o: [66, -34, 10] }),
    c({ t: 0, h: 6, x: -14, fp: [22, -16], bp: [0, -10], fb: [-10, 20], bb: [10, 40], o: [58, 34, 10] })]) },
  raqueta: { ms: 1500, quieto: 0.36, cuadro: ciclo([
    c({ t: 2, h: 4, x: -8, fp: [30, -4], bp: [-26, -34], fb: [-98, -128], bb: [70, 96], o: [76, -56, 7] }),
    c({ t: 12, h: 8, x: -4, fp: [40, -2], bp: [-32, -42], fb: [64, 74], bb: [-6, 40], o: [66, -30, 7] }),
    c({ t: 16, h: 6, x: -4, fp: [38, 0], bp: [-34, -48], fb: [140, 190], bb: [-40, -10], o: [84, -70, 7] }),
    c({ t: 6, h: 4, x: -8, fp: [28, -6], bp: [-22, -30], fb: [20, 40], bb: [30, 80], o: [96, -78, 7] })]),
    extra: j => { const m = ir(j.manoF, j.fb[1], 8), r = ir(j.manoF, j.fb[1], 24); return { adelante: [{ c: 'x', d: cuna(j.manoF, m, 2.5, 2) }, { c: 'x', d: ovalo(r, j.fb[1], 17, 12) }] } } },
  fuerza: { ms: 2400, quieto: 0.5, cuadro: ciclo([
    c({ t: 26, h: 8, x: -6, fp: [82, -26], bp: [66, -34], fb: [160, 176], bb: [150, 172], o: [0, 0, 17] }),
    c({ t: 2, h: 0, x: 0, fp: [12, -4], bp: [-10, -12], fb: [172, 180], bb: [168, 178], o: [0, 0, 17] })]),
    extra: j => ({ adelante: [{ c: 'x', d: disco(j.manoF.x, j.manoF.y, 5) }] }) },
  bici: { ms: 1000, quieto: 0.1, cuadro: p => {
    const cad = { x: -16, y: -20 }, eje = { x: -2, y: 36 }, t = 44, hom = ir(cad, 180 - t, L.torso), man = { x: 34, y: -14 }, a = p * 360
    const ped = (g: number) => ({ x: eje.x + 9 * Math.sin(g * R), y: eje.y - 9 * Math.cos(g * R) })
    return c({ t, h: 28, cadera: [cad.x, cad.y], fp: llegar(cad, ped(a), L.muslo, L.pierna, 1), bp: llegar(cad, ped(a + 180), L.muslo, L.pierna, 1),
      fb: llegar(hom, man, L.brazo, L.ante, -1), bb: llegar(hom, { x: man.x + 3, y: man.y - 2 }, L.brazo, L.ante, -1), o: [64, -62 + 3 * onda(p), 11] }) },
    extra: () => ({ atras: [{ c: 'a', d: disco(-46, 38, 25) }, { c: 'a', d: disco(48, 38, 25) }, { c: 'x', d: poli([-18, -14], [-12, -14], [0, 38], [-46, 40], [-46, 36], [-6, 33]) }, { c: 'x', d: poli([-13, -6], [34, -10], [38, -20], [50, 38], [46, 40], [35, -2], [0, 36], [-4, 34], [26, -4], [-12, -1]) }] }) },
  nadar: { ms: 1700, quieto: 0.72, cuadro: p => { const a = 90 - p * 360, b = a - 180
    return c({ t: 86, h: 78, cadera: [-20, 4 + 2 * onda(p * 2)], fb: [a, a + 14], bb: [b, b + 14], fp: [-84 + 9 * onda(p * 3), -92 + 12 * onda(p * 3, 0.1)], bp: [-84 - 9 * onda(p * 3), -92 - 12 * onda(p * 3, 0.1)], o: [58, -52 + 2 * onda(p), 13] }) },
    extra: (_, p) => ({ adelante: [{ c: 'a', d: `M-92 ${n(12 + 2 * onda(p))}Q-62 ${n(4 - 3 * onda(p))} -32 ${n(11)}T28 ${n(11 + 2 * onda(p))}T92 ${n(10 - 2 * onda(p))}V62H-92Z` }] }) },
  yoga: { ms: 7000, quieto: 0, cuadro: ciclo([
    c({ t: 0, h: 0, x: -8, fp: [74, 2], bp: [-56, -56], fb: [90, 90], bb: [-90, -90], o: [0, -96, 13] }),
    c({ t: -4, h: -4, x: -4, fp: [58, -2], bp: [-52, -52], fb: [168, 178], bb: [-168, -178], o: [0, -96, 17] })]),
    extra: () => ({ atras: [{ c: 'a', d: poli([-78, 60], [66, 60], [72, 66], [-72, 66]) }] }) },
  salto: { ms: 1500, quieto: 0.5, cuadro: ciclo([
    c({ t: 26, h: 4, x: -8, fp: [66, -30], bp: [54, -38], fb: [30, 100], bb: [16, 90], o: [34, -26, 13] }),
    c({ t: 6, h: 2, x: -4, alto: 9, fp: [24, -14], bp: [-8, -26], fb: [120, 160], bb: [100, 150], o: [32, -78, 13] }),
    c({ t: 2, h: -4, x: -4, alto: 18, fp: [58, -34], bp: [-20, -88], fb: [128, 166], bb: [96, 150], o: [48, -94, 12] }),
    c({ t: 12, h: 0, x: -6, alto: 6, fp: [22, -12], bp: [6, -22], fb: [90, 100], bb: [60, 80], o: [60, -60, 13] })]) },
  baile: { ms: 1300, quieto: 0, cuadro: ciclo([
    c({ t: -10, h: 8, x: 4, alto: 3, fp: [52, -22], bp: [-8, -12], fb: [118, 168], bb: [-70, -138], o: [-46, -74, 12] }),
    c({ t: 2, h: 0, x: 0, fp: [16, -10], bp: [-14, -22], fb: [80, 60], bb: [-60, -30], o: [-8, -100, 12] }),
    c({ t: 12, h: -8, x: -6, alto: 3, fp: [8, -2], bp: [-44, -84], fb: [64, 22], bb: [-128, -172], o: [46, -76, 12] }),
    c({ t: 2, h: 0, x: 0, fp: [16, -10], bp: [-14, -22], fb: [80, 60], bb: [-60, -30], o: [-8, -100, 12] })]) },
  golf: { ms: 1900, quieto: 0.5, cuadro: ciclo([
    c({ t: 16, h: 14, x: -10, fp: [18, 2], bp: [-14, -10], fb: [-70, -128], bb: [-62, -120], o: [32, 56, 6] }),
    c({ t: 20, h: 16, x: -8, fp: [18, 0], bp: [-14, -14], fb: [22, 26], bb: [14, 22], o: [34, 54, 6] }),
    c({ t: -4, h: 4, x: -6, fp: [12, 0], bp: [-22, -44], fb: [124, 176], bb: [116, 170], o: [84, -54, 6] }),
    c({ t: 10, h: 10, x: -8, fp: [16, 2], bp: [-16, -20], fb: [30, 40], bb: [24, 30], o: [70, 30, 6] })]),
    extra: j => { const q = ir(j.manoF, j.fb[1], 38), z = ir(q, j.fb[1] + 80, 10); return { adelante: [{ c: 'x', d: cuna(j.manoF, q, 2.4, 1.6) }, { c: 'x', d: cuna(q, z, 3, 5) }] } } },
  boxeo: { ms: 1300, quieto: 0.26, cuadro: ciclo([
    c({ t: 8, h: 8, x: -16, fp: [32, 2], bp: [-26, -38], fb: [34, 146], bb: [26, 138], o: [66, -52, 14] }),
    c({ t: 16, h: 8, x: -10, fp: [38, 4], bp: [-30, -46], fb: [94, 94], bb: [14, 140], o: [74, -54, 14] }),
    c({ t: 8, h: 8, x: -16, fp: [32, 2], bp: [-26, -38], fb: [30, 146], bb: [30, 138], o: [64, -52, 14] }),
    c({ t: 20, h: 8, x: -10, fp: [38, 4], bp: [-32, -52], fb: [16, 146], bb: [92, 92], o: [76, -52, 14] })]),
    extra: j => ({ atras: [{ c: 'x', d: disco(j.manoB.x, j.manoB.y, 8) }], adelante: [{ c: 'x', d: disco(j.manoF.x, j.manoF.y, 8.5) }] }) },
  remo: { ms: 2000, quieto: 0.45, cuadro: p => {
    const k = (1 - Math.cos(p * 2 * Math.PI)) / 2, cad = { x: 2 - 34 * k, y: 30 }, t = 32 - 54 * k, hom = ir(cad, 180 - t, L.torso), pi = { x: 38, y: 48 }, m = { x: 46 - 62 * k, y: 2 - 4 * k }
    return c({ t, h: 6 - 10 * k, cadera: [cad.x, cad.y], fp: llegar(cad, pi, L.muslo, L.pierna, 1), bp: llegar(cad, { x: pi.x + 3, y: pi.y }, L.muslo, L.pierna, 1),
      fb: llegar(hom, m, L.brazo, L.ante, -1), bb: llegar(hom, { x: m.x + 3, y: m.y }, L.brazo, L.ante, -1), o: [66, 34, 17] }) },
    extra: j => ({ atras: [{ c: 'a', d: poli([-70, 46], [66, 46], [66, 52], [-70, 52]) }, { c: 'x', d: cuna(j.manoF, { x: 66, y: 34 }, 2, 1.4) }, { c: 'x', d: poli([j.cad.x - 13, 40], [j.cad.x + 11, 40], [j.cad.x + 8, 46], [j.cad.x - 10, 46]) }] }) },
  trepar: { ms: 1500, quieto: 0, cuadro: ciclo([
    c({ t: 18, h: 6, x: -22, fp: [84, 4], bp: [-6, -14], fb: [-30, 30], bb: [52, 116], o: [64, -72, 12] }),
    c({ t: 26, h: 8, x: -14, fp: [62, -14], bp: [-26, -44], fb: [44, 112], bb: [-34, 20], o: [66, -78, 12] })]),
    extra: () => ({ atras: [{ c: 'a', d: poli([-4, 66], [-4, 36], [34, 36], [34, 6], [88, 6], [88, 66]) }] }) },
  patinar: { ms: 1900, quieto: 0, cuadro: ciclo([
    c({ t: 40, h: 20, x: -8, fp: [56, -18], bp: [-52, -74], fb: [-64, -86], bb: [66, 84], o: [66, -46, 13] }),
    c({ t: 30, h: 16, x: -4, fp: [40, -14], bp: [18, -58], fb: [10, 40], bb: [-6, 30], o: [66, -52, 13] })]),
    extra: j => ({ atras: [{ c: 'a', d: disco(j.pieF.x - 5, j.pieF.y + 7, 4) }, { c: 'a', d: disco(j.pieF.x + 12, j.pieF.y + 7, 4) }] }) },
}
function ovalo(p: P, a: number, l: number, w: number) {
  const b = ir(p, a, -l), d = ir(p, a, l)
  return `M${n(b.x)} ${n(b.y)}A${l} ${w} ${n(90 - a)} 1 1 ${n(d.x)} ${n(d.y)}A${l} ${w} ${n(90 - a)} 1 1 ${n(b.x)} ${n(b.y)}Z`
}

function juntas(q: Cuadro): Juntas {
  const cuerpo = (cad: P) => { const rodF = ir(cad, q.fp[0], L.muslo), pieF = ir(rodF, q.fp[1], L.pierna), rodB = ir(cad, q.bp[0], L.muslo), pieB = ir(rodB, q.bp[1], L.pierna); return { rodF, pieF, rodB, pieB } }
  let cad: P = { x: q.x, y: 0 }
  if (q.cadera) cad = { x: q.cadera[0], y: q.cadera[1] }
  else { const s = cuerpo(cad); cad = { x: q.x, y: PISO - Math.max(s.pieF.y, s.pieB.y) - q.alto } }
  const hom = ir(cad, 180 - q.t, L.torso), cab = ir(hom, 180 - q.h, L.cuello)
  const codoF = ir(hom, q.fb[0], L.brazo), codoB = ir(hom, q.bb[0], L.brazo)
  return { cad, hom, cab, codoF, codoB, manoF: ir(codoF, q.fb[1], L.ante), manoB: ir(codoB, q.bb[1], L.ante), ...cuerpo(cad), o: { x: q.o[0], y: q.o[1], r: q.o[2] }, fb: q.fb, bb: q.bb, fp: q.fp, bp: q.bp }
}

/** Convierte un cuadro en la lista de planos a dibujar, de atrás hacia adelante. */
function dibujar(nombre: string, q: Cuadro, p: number): Forma[] {
  const j = juntas(q), e = POSES[nombre].extra?.(j, p) ?? {}
  if (nombre === 'fuerza') { j.o.x = j.manoF.x; j.o.y = j.manoF.y }
  const o: Forma = { c: 'o', d: disco(j.o.x, j.o.y, Math.max(0.1, j.o.r)) }
  return [
    ...(e.atras ?? []), ...(nombre === 'fuerza' ? [] : [o]),
    { c: 'bb', d: cuna(j.hom, j.codoB, 9, 5.5) }, { c: 'bb', d: cuna(j.codoB, j.manoB, 6.5, 3.5) },
    { c: 'bp', d: cuna(j.cad, j.rodB, 15, 7.5) }, { c: 'bp', d: cuna(j.rodB, j.pieB, 9.5, 3.5) }, { c: 'bp', d: pie(j.pieB, q.bp[1]) },
    { c: 't', d: cuna(j.hom, ir(j.cad, -q.t, 7), 20, 10) }, { c: 'h', d: disco(j.cab.x, j.cab.y, 13) },
    { c: 'fp', d: cuna(j.cad, j.rodF, 16, 8) }, { c: 'fp', d: cuna(j.rodF, j.pieF, 10, 3.8) }, { c: 'fp', d: pie(j.pieF, q.fp[1]) },
    ...(nombre === 'fuerza' ? [o] : []), ...(nombre === 'nadar' ? [] : e.adelante ?? []),
    { c: 'fb', d: cuna(j.hom, j.codoF, 10, 6) }, { c: 'fb', d: cuna(j.codoF, j.manoF, 7, 3.6) },
    ...(nombre === 'nadar' ? e.adelante ?? [] : []),
  ]
}
export const existe = (p: string) => (p in POSES ? p : 'correr')
export const quieta = (nombre: string): Forma[] => { const k = existe(nombre), p = POSES[k].quieto; return dibujar(k, POSES[k].cuadro(p), p) }

/** Motor: guarda la última posición para pasar de un deporte a otro sin cortes. */
export function motor(inicial: string) {
  let pose = existe(inicial), desde: Cuadro | null = null, t0 = 0, ultimo = POSES[pose].cuadro(POSES[pose].quieto), fase = POSES[pose].quieto, ant = 0
  return {
    cambiar(p: string, ahora: number) { if (existe(p) === pose) return; desde = ultimo; pose = existe(p); fase = POSES[pose].quieto; t0 = ahora },
    cuadro(ahora: number, ritmo = 1): Forma[] {
      fase = (fase + (ant ? Math.min(60, ahora - ant) : 0) * ritmo / POSES[pose].ms) % 1; ant = ahora
      let q = POSES[pose].cuadro(fase)
      if (desde) {
        const k = Math.min(1, (ahora - t0) / 520), s = 1 - (1 - k) ** 4
        if (k >= 1) desde = null
        else { // en la mezcla, todo cuelga de la cadera para que no salte
          const cad = (z: Cuadro): Par => { const j = juntas(z); return [j.cad.x, j.cad.y] }
          q = mezclar({ ...desde, cadera: cad(desde) }, { ...q, cadera: cad(q) }, s)
        }
      }
      ultimo = q
      return dibujar(pose, q, fase)
    },
  }
}
