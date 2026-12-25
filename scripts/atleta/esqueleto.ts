// De los ángulos de poses.ts (plano) al cuerpo en tres dimensiones que dibuja lienzo.html.
import { POSES, juntas, escoba, L } from './poses'
type V = [number, number, number]
const R = Math.PI / 180
const sum = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const por = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k]
const uni = (a: V): V => por(a, 1 / (Math.hypot(...a) || 1))
const cruz = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const tope = (v: number, m: number) => Math.max(-m, Math.min(m, v))
/** Dirección a partir de un ángulo (0 abajo, 90 adelante) y cuánto se abre hacia el costado. */
const dir = (a: number, ab = 0): V => [Math.sin(a * R) * Math.cos(ab * R), -Math.cos(a * R) * Math.cos(ab * R), Math.sin(ab * R)]

interface Ajuste { extra: number; yaw: number; pit?: number; brazo?: number; ante?: number; pierna?: number; manoZ?: number; pieZ?: number; dedos?: number }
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
}
/** Disciplinas que hace la atleta; el resto las hace el atleta. */
export const ELLA = ['correr', 'raqueta', 'salto', 'baile', 'boxeo', 'trepar', 'patinar']
/** `ella`: contextura fina (1) o ancha (0). Sin indicarla, la que mejor le queda a la pose. */
export function cuadro3d(pose: string, p: number, cuerpo?: number) {
  const q = POSES[pose].cuadro(p), j = juntas(q), a = AJUSTE[pose], v = (z: { x: number; y: number }, d = 0): V => [z.x, -z.y, d]
  const cad = v(j.cad), hom = v(j.hom), U = uni(sum(hom, cad, -1)), F0: V = [U[1], -U[0], 0], K: V = [0, 0, 1]
  const gp = tope((q.fp[0] - q.bp[0]) * 0.1, 12) * R, gs = tope((q.fb[0] - q.bb[0]) * 0.16, a.manoZ ? 6 : 22) * R
  const eje = (g: number, f: V): [V, V] => [sum(por(f, Math.cos(g)), K, -Math.sin(g)), sum(por(f, Math.sin(g)), K, Math.cos(g))]
  const [Fp, Zp] = eje(gp, F0), [Fs, Zs] = eje(gs, F0)
  const ella = cuerpo === undefined ? ELLA.includes(pose) : cuerpo === 1, an = ella ? 12.9 : 15.4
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
  const [rodF, pieF, deF] = pata(hipF, q.fp, 1), [rodB, pieB, deB] = pata(hipB, q.bp, -1), [codF, manF, puF] = ala(homF, q.fb, 1), [codB, manB, puB] = ala(homB, q.bb, -1)
  // la cabeza mira al frente: acompaña la mitad de la inclinación
  const hu = dir(180 - q.h, 0), cab = v(j.cab), hf: V = [hu[1], -hu[0], 0], mira = pose === 'nadar' ? 0 : 4 * R
  const Hf = uni(sum(por(hf, Math.cos(mira)), K, Math.sin(mira)))
  const s2 = Math.sin(p * 4 * Math.PI), nuca = sum(sum(cab, Hf, -8.6), hu, 5.2), vuelo = Math.min(1, Math.max(0, q.t / 26)), cola = sum(nuca, [-7 - 7 * vuelo + 1.5 * s2, -13 + 8 * vuelo + 3 * s2, 2.2 * Math.sin(p * 2 * Math.PI)])
  const X: [number, number, number, number][] = Array.from({ length: 6 }, () => [0, 0, 0, 0]), pon = (i: number, z: V, w = 0) => { X[i] = [...z, w] }
  if (pose === 'patada') pon(0, [q.o[0], -q.o[1], 6], 9.5)
  if (pose === 'raqueta') { const d = uni(sum(uni(sum(manF, codF, -1)), [0.1, 0.12, -0.1])), l = uni(sum([0.45, 0, 1], d, -(0.45 * d[0] + d[2]))); pon(0, [q.o[0], -q.o[1], 16], 3.6); pon(1, sum(manF, d, 5)); pon(2, d); pon(3, l) }
  if (pose === 'bici') { const g = p * 360, e: V = [-2, -36, 0]; pon(0, [-46, -38, 0]); pon(1, [50, -38, 0]); pon(2, e); pon(3, [cad[0] - 2, cad[1] - 14, 0]); pon(4, [30, 8, 0]); pon(5, [9 * Math.sin(g * R), 9 * Math.cos(g * R), 0]) }
  if (pose === 'golf') { const d = uni(dir(q.fb[1], 6)); pon(0, [44, -66, 14]); pon(2, d); pon(3, uni(cruz(cruz(d, [1, 0, 0.2]), d))) }
  if (pose === 'barrer') { const e = escoba(p); pon(0, v(e.punta)); pon(1, v(e.piso)) }
  if (pose === 'remo') pon(0, [cad[0], cad[1] - 13, 0])
  return { J: [cad, hom, cab, hipF, hipB, rodF, rodB, pieF, pieB, homF, homB, codF, codB, manF, manB, deF, deB, puF, puB, cola], B: [U, Fs, Zs, Fp, Zp, hu, Hf, K, K, K, K, K, K, K], X, extra: a.extra, yaw: a.yaw * R, pit: (a.pit ?? 5) * R, fase: p, ella: ella ? 1 : 0 }
}
