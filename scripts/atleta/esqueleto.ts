// De los ángulos de poses.ts (plano) al cuerpo en tres dimensiones que dibuja lienzo.html.
import { POSES, juntas, escoba, L } from './poses'
import { GIMNASIO, type Toma } from './gimnasio'
type V = [number, number, number]
const R = Math.PI / 180
const sum = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const por = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k]
const uni = (a: V): V => por(a, 1 / (Math.hypot(...a) || 1))
const cruz = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const tope = (v: number, m: number) => Math.max(-m, Math.min(m, v))
/** Dirección a partir de un ángulo (0 abajo, 90 adelante) y cuánto se abre hacia el costado. */
const dir = (a: number, ab = 0): V => [Math.sin(a * R) * Math.cos(ab * R), -Math.cos(a * R) * Math.cos(ab * R), Math.sin(ab * R)]

interface Ajuste { extra: number; yaw: number; pit?: number; brazo?: number; ante?: number; pierna?: number; manoZ?: number; pieZ?: number; dedos?: number
  /** Hacia dónde apunta la mano cuando está apoyada. */
  palma?: V }
export const AJUSTE: Record<string, Ajuste> = {
  correr: { extra: 0, yaw: 32, brazo: 16, ante: -20, pierna: -2 },
  caminar: { extra: 0, yaw: 32, brazo: 12, ante: -4, pierna: -1 },
  patada: { extra: 1, yaw: 30, brazo: 34, ante: 10, pierna: 4 },
  raqueta: { extra: 2, yaw: 30, brazo: 24, ante: 4, pierna: 9 },
  fuerza: { extra: 3, yaw: 40, brazo: 14, manoZ: 21, pierna: 9 },
  bici: { extra: 4, yaw: 26, brazo: 8, manoZ: 13, pieZ: 9, dedos: 8 },
  nadar: { extra: 5, yaw: 24, pit: 14, brazo: 14, ante: -4, pierna: 2 },
  yoga: { extra: 6, yaw: 26, brazo: 6, ante: 0, pierna: 3 },
  salto: { extra: 12, yaw: 32, brazo: 22, ante: 4, pierna: 5 },
  baile: { extra: 12, yaw: 34, brazo: 34, ante: 14, pierna: 8 },
  golf: { extra: 7, yaw: 34, brazo: -14, manoZ: 2, pierna: 9 },
  boxeo: { extra: 8, yaw: 34, brazo: 12, ante: -14, pierna: 9 },
  remo: { extra: 9, yaw: 28, pit: 8, brazo: 12, manoZ: 13, pieZ: 8, dedos: 40 },
  barrer: { extra: 13, yaw: 32, brazo: 10, manoZ: 1.5, pieZ: 9 },
  trepar: { extra: 10, yaw: 26, brazo: 14, ante: -10, pierna: 2 },
  patinar: { extra: 11, yaw: 30, brazo: 24, ante: 0, pierna: 4 },
  basquet: { extra: 1, yaw: 32, brazo: 12, ante: 2, pierna: 0 },
  remate: { extra: 1, yaw: 30, brazo: 16, ante: 2, pierna: 5 },
  hockey: { extra: 23, yaw: 34, pierna: 3 },
  rugby: { extra: 14, yaw: 32, brazo: 14, ante: -16, pierna: -1 },
  soga: { extra: 15, yaw: 40, brazo: 14, ante: 38, pierna: 0 },
  flexion: { extra: 6, yaw: 30, brazo: 14, manoZ: 21, pierna: 1, palma: [1, 0.05, 0] },
  marcial: { extra: 0, yaw: 30, brazo: 14, ante: -12, pierna: 6 },
  kayak: { extra: 16, yaw: 44, pit: 9, pierna: 5, pieZ: 6 },
  sup: { extra: 24, yaw: 38, pit: 8, pieZ: 9 },
  surf: { extra: 17, yaw: 62, pit: 7, pierna: 20, pieZ: 27, brazo: 74, ante: 62 },
  skate: { extra: 18, yaw: 62, pit: 6, pierna: 14, pieZ: 19, brazo: 66, ante: 50 },
  esqui: { extra: 19, yaw: 36, brazo: 18, ante: 6, pieZ: 9 },
  bate: { extra: 20, yaw: 52, pierna: 14, pieZ: 20 },
  escalar: { extra: 21, yaw: -38, pit: 4 },
  sendero: { extra: 22, yaw: 32, brazo: 14, ante: 0, pierna: -1 },
  vertical: { extra: 12, yaw: 34, brazo: 5, ante: -2, pierna: 4, dedos: 74, palma: [-1, 0, 0] },
  estirar: { extra: 6, yaw: 30, brazo: 3, ante: -2, pierna: 2, dedos: 74 },
  pilates: { extra: 6, yaw: 30, brazo: 5, ante: 0, pierna: 0, dedos: 34 },
  taichi: { extra: 12, yaw: 34, brazo: 26, ante: -18, pierna: 7 },
}
/** Disciplinas que hace la atleta; el resto las hace el atleta. */
export const ELLA = ['correr', 'raqueta', 'salto', 'baile', 'boxeo', 'trepar', 'patinar', 'remate', 'hockey', 'soga', 'sup', 'surf', 'escalar', 'vertical', 'estirar', 'pilates']
/** Articulación intermedia para llegar de a hasta b, doblando hacia `g`. */
function doblar(a: V, b: V, l1: number, l2: number, g: V): [V, V] {
  const v = sum(b, a, -1), d = Math.min(Math.hypot(...v), l1 + l2 - 0.05), u = uni(v), al = (l1 * l1 + d * d - l2 * l2) / (2 * d), w = uni(sum(g, u, -(g[0] * u[0] + g[1] * u[1] + g[2] * u[2])))
  return [sum(sum(a, u, al), w, Math.sqrt(Math.max(0, l1 * l1 - al * al))), sum(a, u, d)]
}
const suave = (k: number) => k * k * (3 - 2 * k), TAU = Math.PI * 2
/** Gestos en los que las manos (o los pies) van a un punto del espacio: un palo, un remo, una toma. */
const TOMA: Record<string, (p: number, c: { cad: V; hom: V; o: [number, number, number] }) => Toma> = {
  hockey: (p, { cad, o }) => { const abajo: V = [o[0] - 5, -60, 9 + 3 * Math.sin(p * TAU)], arriba: V = [cad[0] + 28, cad[1] + 17, 2], d = uni(sum(abajo, arriba, -1))
    return { mB: sum(arriba, d, 3), mF: sum(arriba, d, 24), gF: [-0.6, 0, 1], gB: [-1, 0.2, -0.6], X: [[0, [o[0], -o[1], 9 + 3 * Math.sin(p * TAU)], o[2]], [1, arriba], [2, abajo]] } },
  kayak: (p, { hom }) => { const a = p * TAU, s = Math.sin(a), C: V = [hom[0] + 25 + 2 * Math.cos(a * 2), hom[1] - 15, 2 * s], D = uni([0.42 * Math.cos(a), 0.5 * s, 1])
    return { mF: sum(C, D, 19), mB: sum(C, D, -19), gF: [-0.5, -1, 0.7], gB: [-0.5, -1, -0.7], X: [[0, C], [1, D]] } },
  sup: (p, { hom }) => { const k = (1 - Math.cos(p * TAU)) / 2, sube = Math.max(0, -Math.sin(p * TAU)), arriba: V = [hom[0] + 26 - 14 * k, hom[1] + 8 - 10 * k + 5 * sube, 10], abajo: V = [hom[0] + 48 - 74 * k, -74 + 26 * sube, 25], d = uni(sum(abajo, arriba, -1))
    return { mB: arriba, mF: sum(arriba, d, 34), gF: [-0.3, -0.6, 1], gB: [-0.5, -0.4, -1], X: [[0, [0, 0, 0]], [1, arriba], [2, abajo]] } },
  bate: (p, { hom }) => { // carga atrás, gira por delante del pecho y termina del otro lado
    const t = p < 0.34 ? 0 : p < 0.58 ? suave((p - 0.34) / 0.24) : p < 0.72 ? 1 : 1 - suave((p - 0.72) / 0.28), g = (-118 + 236 * t) * R, alza = 0.85 * (1 - t) ** 2 + 0.35 * t ** 3 + 0.06
    const m: V = [hom[0] + 11 + 15 * Math.cos(g * 0.62), hom[1] - 9 + 7 * (1 - t), 15 * Math.sin(g * 0.62)], d = uni([Math.cos(g), alza, Math.sin(g)])
    const v = p < 0.46 ? p / 0.46 : (p - 0.46) / 0.54, pel: V = p < 0.46 ? [hom[0] + 44, hom[1] - 14, 74 - 70 * v] : [hom[0] + 44 + 26 * v, hom[1] - 14 + 46 * v, 4 + 62 * v]
    return { mF: m, mB: sum(m, d, 6), gF: [0, -1, 0.7], gB: [0, -0.7, -1], X: [[0, m], [1, d], [2, pel, 3.4 * Math.min(1, Math.max(0, p < 0.46 ? v * 5 : (0.42 - v) * 8))]] } },
  escalar: (p) => { // la pared baja; cada mano y cada pie suelta, sube una toma y vuelve a agarrar
    const H = 46, X0 = 27, en = (f: number, y: number): V => { const q = (((p + f) % 1) + 1) % 1, s = q < 0.74 ? q / 0.74 : 1 - suave((q - 0.74) / 0.26); return [X0 - (q < 0.74 ? 0 : 7 * Math.sin(((q - 0.74) / 0.26) * Math.PI)), y - 34 * s, 0] }
    const a = en(0, 74), b = en(0.5, 74), c = en(0.27, -26), d = en(0.77, -26)
    return { mF: [a[0], a[1], 17], mB: [b[0], b[1], -17], pF: [c[0] - 7, c[1], 15], pB: [d[0] - 7, d[1], -15], gF: [-0.5, -0.8, 1], gB: [-0.5, -0.8, -1], punta: [0.4, 1, 0], X: [[0, [X0 + 8, 0, 0], H], [1, [p * H, 0, 0]]] } },
}
/** `ella`: contextura fina (1), ancha (0) o grande (-1). Sin indicarla, la que mejor le queda a la pose. */
export function cuadro3d(pose: string, p: number, cuerpo?: number) {
  const gim = GIMNASIO[pose], q = (gim ?? POSES[pose]).cuadro(p), j = juntas(q), a: Ajuste = gim?.ajuste ?? AJUSTE[pose], v = (z: { x: number; y: number }, d = 0): V => [z.x, -z.y, d]
  const cad = v(j.cad), hom = v(j.hom), U = uni(sum(hom, cad, -1)), F0: V = [U[1], -U[0], 0], K: V = [0, 0, 1]
  const gp = tope((q.fp[0] - q.bp[0]) * 0.1, 12) * R, gs = tope((q.fb[0] - q.bb[0]) * 0.16, a.manoZ ? 6 : 22) * R
  const eje = (g: number, f: V): [V, V] => [sum(por(f, Math.cos(g)), K, -Math.sin(g)), sum(por(f, Math.sin(g)), K, Math.cos(g))]
  const [Fp, Zp] = eje(gp, F0), [Fs, Zs] = eje(gs, F0)
  const ella = cuerpo ?? (gim ? gim.ella : ELLA.includes(pose) ? 1 : 0), an = ella > 0 ? 12.9 : ella < 0 ? 16.4 : 15.4
  const hipF = sum(cad, Zp, 8.4), hipB = sum(cad, Zp, -8.4), homF = sum(hom, Zs, an), homB = sum(hom, Zs, -an)
  const pata = (h: V, par: [number, number], s: number): [V, V, V] => {
    const rod = sum(h, dir(par[0], (a.pierna ?? 0) * s), L.muslo); let pie = sum(rod, dir(par[1], (a.pierna ?? 0) * s * 0.4), L.pierna)
    if (a.pieZ) pie = [pie[0] - h[0] + cad[0], pie[1] - h[1] + cad[1], a.pieZ * s]
    const g = a.dedos ?? Math.max(-75, Math.min(35, par[1] * 0.75)) * 0.9
    return [rod, pie, sum(pie, dir(90 + g, 6 * s), 12)]
  }
  const ala = (h: V, par: [number, number], s: number): [V, V, V] => {
    const cod = sum(h, dir(par[0], (a.brazo ?? 0) * s), L.brazo); let man = sum(cod, dir(par[1], (a.ante ?? 0) * s), L.ante)
    if (a.manoZ) man = [pose === 'fuerza' ? j.manoF.x : man[0] - h[0] + hom[0], pose === 'fuerza' ? -j.manoF.y : man[1] - h[1] + hom[1], a.manoZ * s]
    return [cod, man, sum(man, uni(sum(man, cod, -1)), 8)]
  }
  let [rodF, pieF, deF] = pata(hipF, q.fp, 1), [rodB, pieB, deB] = pata(hipB, q.bp, -1), [codF, manF, puF] = ala(homF, q.fb, 1), [codB, manB, puB] = ala(homB, q.bb, -1)
  const toma: Toma | undefined = gim ? gim.toma?.(p, { cad, hom, cab: v(j.cab) }) : TOMA[pose]?.(p, { cad, hom, o: q.o })
  if (toma?.mF) { [codF, manF] = doblar(homF, toma.mF, L.brazo, L.ante, toma.gF!); puF = sum(manF, toma.punta ? uni(toma.punta) : uni(sum(manF, codF, -1)), 8) }
  if (toma?.mB) { [codB, manB] = doblar(homB, toma.mB, L.brazo, L.ante, toma.gB!); puB = sum(manB, toma.punta ? uni(toma.punta) : uni(sum(manB, codB, -1)), 8) }
  if (toma?.pF) { [rodF, pieF] = doblar(hipF, toma.pF, L.muslo, L.pierna, [1, 0.2, 0.9]); deF = sum(pieF, uni([1, 0.1, 0.35]), 12) }
  if (toma?.pB) { [rodB, pieB] = doblar(hipB, toma.pB, L.muslo, L.pierna, [1, 0.2, -0.9]); deB = sum(pieB, uni([1, 0.1, -0.35]), 12) }
  if (toma?.dedo !== undefined) { const t = dir(90 - toma.dedo, 6); deF = sum(pieF, t, 12); deB = sum(pieB, [t[0], t[1], -t[2]], 12) }
  if (a.palma) { puF = sum(manF, a.palma, 8); puB = sum(manB, a.palma, 8) }
  // la cabeza mira al frente: acompaña la mitad de la inclinación
  const hu = dir(180 - q.h, 0), cab = v(j.cab), hf: V = [hu[1], -hu[0], 0], mira = pose === 'nadar' ? 0 : 4 * R
  const Hf = uni(sum(por(hf, Math.cos(mira)), K, Math.sin(mira)))
  const s2 = Math.sin(p * 4 * Math.PI), nuca = sum(sum(cab, Hf, -8.6), hu, 5.2), vuelo = Math.min(1, Math.max(0, q.t / 26)), cola = sum(nuca, [-7 - 7 * vuelo + 1.5 * s2, -13 + 8 * vuelo + 3 * s2, 2.2 * Math.sin(p * 2 * Math.PI)])
  const X: [number, number, number, number][] = Array.from({ length: 6 }, () => [0, 0, 0, 0]), pon = (i: number, z: V, w = 0) => { X[i] = [...z, w] }
  for (const [i, z, w] of toma?.X ?? []) pon(i, z, w)
  if (pose === 'basquet' || pose === 'remate') { pon(0, [q.o[0], -q.o[1], pose === 'basquet' ? 19 : 12], Math.max(0, q.o[2])); pon(1, [pose === 'basquet' ? 1 : 2, 0, 0]) }
  if (pose === 'rugby') { pon(0, sum(sum(codF, manF, 0.9).map((v, i) => i === 1 ? v / 1.9 + 3 : v / 1.9) as V, Fs, 3)); pon(1, uni([0.45, 1, -0.1])) }
  if (pose === 'soga') { const g = -p * TAU; pon(0, [(manF[0] + manB[0]) / 2, (manF[1] + manB[1]) / 2, 0], (manF[2] - manB[2]) / 2 + 6); pon(1, [Math.sin(g), Math.cos(g), 0]) }
  if (pose === 'surf' || pose === 'skate') pon(0, [(pieF[0] + pieB[0]) / 2 + 3, (pieF[1] + pieB[1]) / 2 - 8, 0], pose === 'surf' ? 0.1 * Math.sin(p * TAU) : 0)
  if (pose === 'sup') pon(0, [cad[0] + 14, pieF[1] - 9, 0])
  if (pose === 'esqui') { pon(0, sum(manF, [-34, -40, 6])); pon(1, sum(manB, [-34, -40, -6])) }
  if (pose === 'sendero') { const pica = (m: V, s: number): V => [m[0] - 13, -64 + Math.max(0, 0), m[2] + 2 * s]; pon(0, pica(manF, 1)); pon(1, pica(manB, -1)) }
  if (pose === 'patada') pon(0, [q.o[0], -q.o[1], 6], 9.5)
  if (pose === 'raqueta') { const d = uni(sum(uni(sum(manF, codF, -1)), [0.1, 0.12, -0.1])), l = uni(sum([0.45, 0, 1], d, -(0.45 * d[0] + d[2]))); pon(0, [q.o[0], -q.o[1], 16], 3.6); pon(1, sum(manF, d, 5)); pon(2, d); pon(3, l) }
  if (pose === 'bici') { const g = p * 360, e: V = [-2, -36, 0]; pon(0, [-46, -38, 0]); pon(1, [50, -38, 0]); pon(2, e); pon(3, [cad[0] - 2, cad[1] - 14, 0]); pon(4, [30, 8, 0]); pon(5, [9 * Math.sin(g * R), 9 * Math.cos(g * R), 0]) }
  if (pose === 'golf') { const d = uni(dir(q.fb[1], 6)); pon(0, [44, -66, 14]); pon(2, d); pon(3, uni(cruz(cruz(d, [1, 0, 0.2]), d))) }
  if (pose === 'barrer') { const e = escoba(p); pon(0, v(e.punta)); pon(1, v(e.piso)) }
  if (pose === 'remo') pon(0, [cad[0], cad[1] - 13, 0])
  return { J: [cad, hom, cab, hipF, hipB, rodF, rodB, pieF, pieB, homF, homB, codF, codB, manF, manB, deF, deB, puF, puB, cola], B: [U, Fs, Zs, Fp, Zp, hu, Hf, K, K, K, K, K, K, K], X, extra: a.extra, yaw: a.yaw * R, pit: (a.pit ?? 5) * R, fase: p, ella }
}
