/**
 * Los gestos del atleta de MOVE. Los usa generar.ts para dibujar las imágenes; cada gesto va también en esqueleto.ts si lleva accesorio.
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
export type P = { x: number; y: number }
export interface Juntas { cad: P; hom: P; cab: P; codoF: P; manoF: P; codoB: P; manoB: P; rodF: P; pieF: P; rodB: P; pieB: P; o: P & { r: number }; fb: Par; bb: Par; fp: Par; bp: Par }

export const L = { muslo: 36, pierna: 35, torso: 40, cuello: 19, brazo: 25, ante: 23 }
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
export function llegar(a: P, b: P, l1: number, l2: number, lado: 1 | -1): Par {
  const d = Math.min(Math.hypot(b.x - a.x, b.y - a.y), l1 + l2 - 0.01), base = Math.atan2(b.x - a.x, b.y - a.y) / R
  const g = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))) / R, r = ir(a, base + g * lado, l1)
  return [base + g * lado, Math.atan2(b.x - r.x, b.y - r.y) / R]
}
const onda = (p: number, f = 0) => Math.sin((p + f) * 2 * Math.PI)

const zancada = c({ t: 15, h: 8, alto: 9, fp: [64, 2], bp: [-34, -78], fb: [-58, 32], bb: [46, 132], o: [62, -58, 13] })
const ronda = (f: (p: number) => Cuadro, g: (q: Cuadro, p: number) => Partial<Cuadro>) => (p: number): Cuadro => { const q = f(p); return { ...q, ...g(q, p) } }
const paso = c({ t: 11, h: 6, alto: 0, fp: [12, -8], bp: [24, -98], fb: [-12, 78], bb: [0, 84], o: [60, -52, 13] })
const andar = c({ t: 4, h: 2, fp: [25, 14], bp: [-20, -36], fb: [-26, -6], bb: [24, 42], o: [54, -62, 13] })
const andar2 = c({ t: 3, h: 1, alto: 1, fp: [3, -3], bp: [10, -34], fb: [-4, 14], bb: [2, 18], o: [54, -58, 13] })

/** El palo de la escoba: dónde toca el piso y dónde va cada mano. */
export function escoba(p: number) {
  const k = (1 - Math.cos(p * 2 * Math.PI)) / 2, punta = { x: 4 + 12 * k, y: -52 + 3 * k }, piso = { x: 40 + 26 * k, y: 60 }, en = (f: number) => ({ x: punta.x + (piso.x - punta.x) * f, y: punta.y + (piso.y - punta.y) * f })
  return { punta, piso, alta: en(0.1), baja: en(0.34) }
}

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
    return c({ t: 86, h: 78, cadera: [-4, 2 + 2 * onda(p * 2)], fb: [a, a + 14], bb: [b, b + 14], fp: [-84 + 9 * onda(p * 3), -92 + 12 * onda(p * 3, 0.1)], bp: [-84 - 9 * onda(p * 3), -92 - 12 * onda(p * 3, 0.1)], o: [58, -52 + 2 * onda(p), 13] }) },
    extra: (_, p) => ({ adelante: [{ c: 'a', d: `M-92 ${n(12 + 2 * onda(p))}Q-62 ${n(4 - 3 * onda(p))} -32 ${n(11)}T28 ${n(11 + 2 * onda(p))}T92 ${n(10 - 2 * onda(p))}V62H-92Z` }] }) },
  yoga: { ms: 7000, quieto: 0, cuadro: ciclo([
    c({ t: 0, h: 0, x: -8, fp: [74, 2], bp: [-56, -56], fb: [90, 90], bb: [-90, -90], o: [0, -96, 13] }),
    c({ t: -4, h: -4, x: -4, fp: [58, -2], bp: [-52, -52], fb: [168, 178], bb: [-168, -178], o: [0, -96, 17] })]),
    extra: () => ({ atras: [{ c: 'a', d: poli([-78, 60], [66, 60], [72, 66], [-72, 66]) }] }) },
  salto: { ms: 1500, quieto: 0.52, cuadro: ciclo([
    c({ t: 26, h: 4, x: -8, fp: [66, -30], bp: [54, -38], fb: [30, 100], bb: [16, 90], o: [34, -26, 13] }),
    c({ t: 6, h: 2, x: -4, alto: 9, fp: [24, -14], bp: [-8, -26], fb: [120, 160], bb: [100, 150], o: [32, -78, 13] }),
    c({ t: 2, h: -4, x: -4, alto: 18, fp: [58, -34], bp: [-20, -88], fb: [128, 166], bb: [96, 150], o: [48, -94, 12] }),
    c({ t: 12, h: 0, x: -6, alto: 6, fp: [22, -12], bp: [6, -22], fb: [90, 100], bb: [60, 80], o: [60, -60, 13] })]) },
  baile: { ms: 1300, quieto: 0.5, cuadro: ciclo([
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
  barrer: { ms: 1700, quieto: 0.15, cuadro: p => {
    const k = (1 - Math.cos(p * 2 * Math.PI)) / 2, cad = { x: -16 + 7 * k, y: -4 }, t = 14 + 10 * k, hom = ir(cad, 180 - t, L.torso), { alta, baja } = escoba(p)
    return c({ t, h: 22, cadera: [cad.x, cad.y], fp: llegar(cad, { x: 12, y: 60 }, L.muslo, L.pierna, 1), bp: llegar(cad, { x: -36, y: 59 }, L.muslo, L.pierna, 1),
      fb: llegar(hom, baja, L.brazo, L.ante, -1), bb: llegar(hom, alta, L.brazo, L.ante, -1) }) } },
  trepar: { ms: 1500, quieto: 0, cuadro: ciclo([
    c({ t: 18, h: 6, x: -22, fp: [84, 4], bp: [-6, -14], fb: [-30, 30], bb: [52, 116], o: [64, -72, 12] }),
    c({ t: 14, h: 4, x: -5, alto: 26, fp: [52, -10], bp: [-14, -40], fb: [44, 112], bb: [-34, 20], o: [66, -78, 12] })]),
    extra: () => ({ atras: [{ c: 'a', d: poli([-4, 66], [-4, 36], [34, 36], [34, 6], [88, 6], [88, 66]) }] }) },
  patinar: { ms: 1900, quieto: 0, cuadro: ciclo([
    c({ t: 40, h: 20, x: -8, fp: [56, -18], bp: [-52, -74], fb: [-64, -86], bb: [66, 84], o: [66, -46, 13] }),
    c({ t: 30, h: 16, x: -4, fp: [40, -14], bp: [18, -58], fb: [10, 40], bb: [-6, 30], o: [66, -52, 13] })]),
    extra: j => ({ atras: [{ c: 'a', d: disco(j.pieF.x - 5, j.pieF.y + 7, 4) }, { c: 'a', d: disco(j.pieF.x + 12, j.pieF.y + 7, 4) }] }) },
  basquet: { ms: 1040, quieto: 0.02, cuadro: ronda(ciclo([
    c({ t: 22, h: 8, alto: 5, x: -8, fp: [58, -2], bp: [-26, -68], fb: [34, 84], bb: [-34, 40] }), c({ t: 20, h: 8, x: -8, fp: [16, -8], bp: [26, -84], fb: [30, 92], bb: [-8, 62] }),
    c({ t: 22, h: 8, alto: 5, x: -8, fp: [-26, -68], bp: [58, -2], fb: [34, 84], bb: [24, 88] }), c({ t: 20, h: 8, x: -8, fp: [26, -84], bp: [16, -8], fb: [30, 92], bb: [-8, 62] })]), (_, p) => {
    const k = Math.abs(Math.sin(p * 2 * Math.PI)), cae = 1 - k // 0 en el piso, 1 en la mano
    return { fb: [30 + 8 * cae, 74 + 26 * (1 - k)], o: [38, 51 - 58 * (1 - (1 - Math.abs(Math.cos(p * 2 * Math.PI))) ** 1.7), 9.5] } }) },
  remate: { ms: 1700, quieto: 0.5, cuadro: ronda(ciclo([
    c({ t: 30, h: 0, x: -14, fp: [62, -30], bp: [40, -46], fb: [-50, -30], bb: [-46, -26] }),
    c({ t: 2, h: -14, x: -10, alto: 14, fp: [16, -18], bp: [-14, -40], fb: [150, 215], bb: [138, 160] }),
    c({ t: 6, h: -8, x: -8, alto: 26, fp: [8, -46], bp: [-26, -80], fb: [164, 158], bb: [70, 100] }),
    c({ t: 26, h: 4, x: -6, alto: 8, fp: [30, -10], bp: [6, -30], fb: [54, 40], bb: [-20, 20] })]), (_, p) => {
    const g = 0.5, k = p < g ? p / g : (p - g) / (1 - g)
    return p < g ? { o: [6 + 14 * k, -128 + 6 * k * k, 9 * Math.min(1, k * 3)] } : { o: [20 + 66 * k, -122 + 92 * k * k + 28 * k, 9 * Math.min(1, (1 - k) * 3.5)] } }) },
  hockey: { ms: 900, quieto: 0, cuadro: ciclo([
    c({ t: 44, h: 26, alto: 4, x: -26, fp: [66, -4], bp: [-22, -66], fb: [20, 40], bb: [20, 40], o: [62, 57, 4.4] }), c({ t: 42, h: 26, x: -26, fp: [30, -22], bp: [34, -80], fb: [20, 40], bb: [20, 40], o: [68, 57, 4.4] }),
    c({ t: 44, h: 26, alto: 4, x: -26, fp: [-22, -66], bp: [66, -4], fb: [20, 40], bb: [20, 40], o: [62, 57, 4.4] }), c({ t: 42, h: 26, x: -26, fp: [34, -80], bp: [30, -22], fb: [20, 40], bb: [20, 40], o: [68, 57, 4.4] })]) },
  rugby: { ms: 760, quieto: 0, cuadro: ronda(ciclo([zancada, paso, espejo(zancada), espejo(paso)]), q => ({ t: q.t + 9, h: q.h + 6, fb: [6, 104] })) },
  soga: { ms: 620, quieto: 0.5, cuadro: p => { const k = (1 - Math.cos(p * 2 * Math.PI)) / 2
    return c({ t: 4, h: 0, x: 0, alto: 11 * k, fp: [16 - 12 * k, -16 + 8 * k], bp: [16 - 12 * k, -18 + 4 * k], fb: [-8, 62], bb: [-8, 62] }) } },
  flexion: { ms: 2000, quieto: 0, cuadro: p => {
    const k = (1 - Math.cos(p * 2 * Math.PI)) / 2, pie = { x: -70, y: 52 }, alto = 41 - 24 * k, g = Math.asin(alto / 111) / R
    const cad = { x: pie.x + 71 * Math.cos(g * R), y: pie.y - 71 * Math.sin(g * R) }, hom = { x: pie.x + 111 * Math.cos(g * R), y: pie.y - 111 * Math.sin(g * R) }
    return c({ t: 90 - g, h: 70, cadera: [cad.x, cad.y], fp: [-(90 - g), -(90 - g)], bp: [-(90 - g), -(90 - g)], fb: llegar(hom, { x: 36, y: 57 }, L.brazo, L.ante, -1), bb: llegar(hom, { x: 36, y: 57 }, L.brazo, L.ante, -1) }) } },
  marcial: { ms: 1500, quieto: 0.5, cuadro: ciclo([
    c({ t: 6, h: 6, x: -16, fp: [28, -2], bp: [-22, -36], fb: [40, 142], bb: [22, 132] }), c({ t: -8, h: 4, x: -14, fp: [104, -6], bp: [4, -8], fb: [36, 138], bb: [30, 130] }),
    c({ t: -30, h: 0, x: -14, fp: [116, 114], bp: [-5, -7], fb: [-24, 20], bb: [52, 138] }), c({ t: -10, h: 4, x: -14, fp: [88, -4], bp: [2, -10], fb: [30, 134], bb: [30, 130] })]) },
  kayak: { ms: 2300, quieto: 0.62, cuadro: p => c({ t: 12 + 3 * onda(p * 2), h: 4, cadera: [-14, 34], fp: [104, 74], bp: [104, 74], fb: [40, 90], bb: [40, 90] }) },
  sup: { ms: 2300, quieto: 0.1, cuadro: p => { const k = (1 - Math.cos(p * 2 * Math.PI)) / 2
    return c({ t: 14 + 16 * k, h: 8, x: -6, fp: [22, -14], bp: [16, -20], fb: [60, 70], bb: [60, 70] }) } },
  surf: { ms: 2600, quieto: 0.2, cuadro: p => c({ t: 30 + 6 * onda(p), h: 4, x: -8, fp: [58 + 7 * onda(p), -32 - 5 * onda(p)], bp: [58 + 7 * onda(p), -32 - 5 * onda(p)], fb: [30, 60], bb: [30, 60] }) },
  skate: { ms: 1900, quieto: 0.7, cuadro: p => { const k = Math.max(0, Math.sin(p * 2 * Math.PI - Math.PI)), a = 52 + 12 * onda(p, 0.12) * (1 - k)
    return c({ t: 26, h: 4, x: -6, alto: 13, fp: [a + 10 * k, -28 - 16 * k], bp: [a + 10 * k, -28 - 16 * k], fb: [30, 60], bb: [30, 60] }) } },
  esqui: { ms: 1900, quieto: 0.3, cuadro: p => c({ t: 46 + 4 * onda(p), h: 22, x: -12, fp: [58 + 7 * onda(p), -26 - 5 * onda(p)], bp: [54 + 7 * onda(p, 0.12), -28 - 5 * onda(p, 0.12)], fb: [40, 74], bb: [44, 80] }) },
  bate: { ms: 1900, quieto: 0.06, cuadro: ciclo([
    c({ t: 12, h: 8, x: -10, fp: [22, -10], bp: [18, -16], fb: [30, 90], bb: [30, 90] }), c({ t: 14, h: 8, x: -8, fp: [28, -12], bp: [20, -20], fb: [30, 90], bb: [30, 90] }),
    c({ t: 6, h: 6, x: -6, fp: [20, -4], bp: [18, -26], fb: [30, 90], bb: [30, 90] }), c({ t: 10, h: 8, x: -9, fp: [22, -10], bp: [18, -18], fb: [30, 90], bb: [30, 90] })]) },
  escalar: { ms: 3200, quieto: 0.1, cuadro: p => c({ t: 8, h: -14, cadera: [-2 + 2 * onda(p * 2), 14], fp: [60, -20], bp: [60, -20], fb: [120, 160], bb: [120, 160] }) },
  sendero: { ms: 1300, quieto: 0, cuadro: ronda(ciclo([andar, andar2, espejo(andar), espejo(andar2)]), q => ({ t: q.t + 10, h: q.h + 6, fp: [q.fp[0] * 1.12 + 3, q.fp[1]], fb: [q.fb[0] * 0.8 + 8, q.fb[1] * 0.5 + 60], bb: [q.bb[0] * 0.8 + 8, q.bb[1] * 0.5 + 60] })) },
  vertical: { ms: 3600, quieto: 0.25, cuadro: p => { const k = onda(p)
    return c({ t: 180 + 2 * onda(p, 0.2), h: 196, cadera: [0, -30], fp: [180 - 34 * k, 180 - 40 * k], bp: [180 + 34 * k, 180 + 40 * k], fb: [0, 0], bb: [0, 0] }) } },
  estirar: { ms: 5200, quieto: 0.5, cuadro: p => { const k = (1 - Math.cos(p * 2 * Math.PI)) / 2
    return c({ t: 6 + 50 * k, h: 4 + 52 * k, cadera: [-40, 53], fp: [90, 91], bp: [90, 91], fb: [172 - 84 * k, 178 - 90 * k], bb: [168 - 80 * k, 176 - 88 * k] }) } },
  pilates: { ms: 4200, quieto: 0.5, cuadro: p => { const k = (1 - Math.cos(p * 2 * Math.PI)) / 2, g = 108 + 24 * k
    return c({ t: -58 + 24 * k, h: -30 + 24 * k, cadera: [-16, 52], fp: [g, g], bp: [g, g], fb: [92 + 26 * k, 94 + 28 * k], bb: [92 + 26 * k, 94 + 28 * k] }) } },
  taichi: { ms: 7000, quieto: 0.5, cuadro: ciclo([
    c({ t: 2, h: 2, x: -20, fp: [34, 14], bp: [22, -34], fb: [28, 100], bb: [30, 84] }), c({ t: 2, h: 0, x: -10, fp: [40, 0], bp: [0, -40], fb: [64, 118], bb: [52, 104] }),
    c({ t: 6, h: 2, x: -2, fp: [52, -4], bp: [-34, -42], fb: [82, 96], bb: [70, 90] }), c({ t: 2, h: 0, x: -10, fp: [40, 4], bp: [0, -40], fb: [50, 84], bb: [40, 72] })]) },
}
function ovalo(p: P, a: number, l: number, w: number) {
  const b = ir(p, a, -l), d = ir(p, a, l)
  return `M${n(b.x)} ${n(b.y)}A${l} ${w} ${n(90 - a)} 1 1 ${n(d.x)} ${n(d.y)}A${l} ${w} ${n(90 - a)} 1 1 ${n(b.x)} ${n(b.y)}Z`
}

export function juntas(q: Cuadro): Juntas {
  const cuerpo = (cad: P) => { const rodF = ir(cad, q.fp[0], L.muslo), pieF = ir(rodF, q.fp[1], L.pierna), rodB = ir(cad, q.bp[0], L.muslo), pieB = ir(rodB, q.bp[1], L.pierna); return { rodF, pieF, rodB, pieB } }
  let cad: P = { x: q.x, y: 0 }
  if (q.cadera) cad = { x: q.cadera[0], y: q.cadera[1] }
  else { const s = cuerpo(cad); cad = { x: q.x, y: PISO - Math.max(s.pieF.y, s.pieB.y) - q.alto } }
  const hom = ir(cad, 180 - q.t, L.torso), cab = ir(hom, 180 - q.h, L.cuello)
  const codoF = ir(hom, q.fb[0], L.brazo), codoB = ir(hom, q.bb[0], L.brazo)
  return { cad, hom, cab, codoF, codoB, manoF: ir(codoF, q.fb[1], L.ante), manoB: ir(codoB, q.bb[1], L.ante), ...cuerpo(cad), o: { x: q.o[0], y: q.o[1], r: q.o[2] }, fb: q.fb, bb: q.bb, fp: q.fp, bp: q.bp }
}
