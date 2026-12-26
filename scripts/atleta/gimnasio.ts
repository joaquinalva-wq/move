/**
 * Los ejercicios de la biblioteca de entrenamiento. Mismo cuerpo y mismos ángulos que poses.ts, con otra regla:
 * `cuadro(k)` va de 0 (posición inicial) a 1 (final del recorrido) y la app vuelve por el mismo camino. Con `ciclo`, k da la vuelta entera.
 */
import { llegar, type Cuadro, type P } from './poses'
type V = [number, number, number]
export interface Toma { mF?: V; mB?: V; gF?: V; gB?: V; pF?: V; pB?: V; punta?: V; dedo?: number; X?: [number, V, number?][] }
interface Ejercicio { ella: 0 | 1; ciclo?: 1; ajuste: { extra: number; yaw: number; pit?: number; brazo?: number; ante?: number; pierna?: number; pieZ?: number; dedos?: number; palma?: V }
  cuadro: (k: number) => Cuadro; toma?: (k: number, c: { cad: V; hom: V; cab: V }) => Toma }
const R = Math.PI / 180, M = 36, C = 35, T = 40, B = 25, A = 23
const q = (z: Partial<Cuadro> & Pick<Cuadro, 'fp' | 'bp'>): Cuadro => ({ t: 0, h: 0, x: 0, alto: 0, o: [0, 0, 0], fb: [0, 0], bb: [0, 0], ...z })
const de = (a: number, b: number, k: number) => a + (b - a) * k
/** Las dos piernas iguales, con los pies siempre en el mismo lugar. */
const parado = (a: number, b: number, resto: Partial<Cuadro> = {}): Cuadro => q({ fp: [a, b], bp: [a, b], x: -(M * Math.sin(a * R) + C * Math.sin(b * R)), ...resto })
/** Inclinación del torso para que la cadera y los hombros queden donde se pide. */
const tronco = (cad: P, hom: P) => 180 - Math.atan2(hom.x - cad.x, hom.y - cad.y) / R
const pata = (cad: P, pie: P, lado: 1 | -1 = 1) => llegar(cad, pie, M, C, lado)
/** El mismo punto para las dos manos, a cada lado del cuerpo. */
const dos = (m: V, g: V, mas: Partial<Toma> = {}): Toma => ({ mF: m, mB: [m[0], m[1], -m[2]], gF: g, gB: [g[0], g[1], -g[2]], ...mas })
// Lo que se usa: X0 barra con discos · X1 banco · X2 mancuernas · X3 barra fija
const barra = (x: number, y: number, r = 14.5): [number, V, number] => [0, [x, y, 0], r]
const banco = (x: number, y: number, largo: number): [number, V, number] => [1, [x, y, 0], largo]
const mancuernas = (eje: V, cuantas = 1): [number, V, number] => [2, eje, cuantas]

const acostado = { cad: { x: 6, y: 11 }, pie: { x: 46, y: 61 } }
const enBanco = () => q({ t: -90, h: -90, cadera: [acostado.cad.x, acostado.cad.y], fp: pata(acostado.cad, acostado.pie), bp: pata(acostado.cad, acostado.pie) })
const tabla = (alto: number, resto: (g: number, hom: P) => Partial<Cuadro> & Pick<Cuadro, 'fp' | 'bp'>): Cuadro => {
  const pie = { x: -70, y: 52 }, g = Math.asin(alto / 111) / R, en = (l: number) => ({ x: pie.x + l * Math.cos(g * R), y: pie.y - l * Math.sin(g * R) }), cad = en(71), hom = en(111)
  return q({ t: 90 - g, h: 72, cadera: [cad.x, cad.y], ...resto(g, hom) }) }

export const GIMNASIO: Record<string, Ejercicio> = {
  banca: { ella: 0, ajuste: { extra: 25, yaw: 20, pit: 20, pierna: 9 }, cuadro: enBanco,
    toma: (k, { hom }) => { const x = hom[0] + de(10, 1, k), y = hom[1] + de(13, 45, k); return dos([x, y, 29], [0.5, -1, 1], { punta: [0, 1, 0], X: [barra(x, y + 3.4), banco(-22, -23, 46)] }) } },
  aperturas: { ella: 1, ajuste: { extra: 25, yaw: 24, pit: 22, pierna: 9 }, cuadro: enBanco,
    toma: (k, { hom }) => { const a = de(82, 9, k) * R; return dos([hom[0] + 3, hom[1] + 43 * Math.cos(a), 13 + 43 * Math.sin(a)], [0.2, -1, 0.3], { X: [banco(-22, -23, 46), mancuernas([1, 0, 0])] }) } },
  flexiones: { ella: 1, ajuste: { extra: 6, yaw: 30, palma: [1, 0.05, 0] }, cuadro: k => tabla(de(17, 41, k), g => ({ fp: [-(90 - g), -(90 - g)], bp: [-(90 - g), -(90 - g)] })),
    toma: () => dos([36, -57, 21], [-1, 0.2, 0.7]) },
  dominada: { ella: 0, ajuste: { extra: 25, yaw: 36, pit: 3, pierna: 2 }, cuadro: k => q({ t: de(2, -8, k), h: de(0, -8, k), cadera: [de(-6, -4, k), de(14, -20, k)], fp: [16, -62], bp: [8, -70] }),
    toma: () => dos([4, 72, 25], [-0.2, -1, 0.7], { punta: [0.15, 1, 0], X: [[3, [4.5, 75.4, 0], 52]] }) },
  remobarra: { ella: 0, ajuste: { extra: 25, yaw: 36, pierna: 7 }, cuadro: () => parado(34, -20, { t: 62, h: 34 }),
    toma: (k, { hom }) => { const x = hom[0] + de(2, -16, k), y = hom[1] - de(46, 20, k); return dos([x, y, 20], [-1, 0.5, 0.35], { punta: [0, -1, 0], X: [barra(x, y - 3.4)] }) } },
  pajaros: { ella: 1, ajuste: { extra: 25, yaw: 52, pierna: 6 }, cuadro: () => parado(30, -18, { t: 64, h: 40 }),
    toma: (k, { hom }) => { const a = de(4, 82, k) * R; return dos([hom[0] + 3, hom[1] - 44 * Math.cos(a), 13 + 44 * Math.sin(a)], [0.1, 0.8, 0.4], { X: [mancuernas([1, 0, 0])] }) } },
  superman: { ella: 1, ajuste: { extra: 6, yaw: 30, pierna: 3, brazo: 8, ante: -4, dedos: -78 }, cuadro: k => { const s = de(-2, 13, k); return q({ t: de(90, 72, k), h: de(84, 62, k), cadera: [-2, 57], fp: [-90 - s, -90 - s], bp: [-90 - s, -90 - s], fb: [de(90, 112, k), de(90, 114, k)], bb: [de(90, 112, k), de(90, 114, k)] }) } },
  hombros: { ella: 0, ajuste: { extra: 25, yaw: 56, pierna: 6 }, cuadro: () => parado(4, -3),
    toma: (k, { hom }) => dos([hom[0] + de(5, 1, k), hom[1] + de(7, 47, k), de(29, 15, k)], [0.35, -1, 0.7], { punta: [0, 1, 0], X: [mancuernas([0, 0, 1])] }) },
  laterales: { ella: 1, ajuste: { extra: 25, yaw: 62, pierna: 4 }, cuadro: () => parado(4, -3),
    toma: (k, { hom }) => { const a = de(9, 86, k) * R; return dos([hom[0] + 5, hom[1] - 45 * Math.cos(a), 12.9 + 45 * Math.sin(a)], [-0.8, -0.2, 0], { X: [mancuernas([1, 0, 0])] }) } },
  curl: { ella: 1, ajuste: { extra: 25, yaw: 44, pierna: 4, brazo: 5, ante: 5 }, cuadro: k => parado(4, -3, { fb: [de(-3, 8, k), de(8, 146, k)], bb: [de(-3, 8, k), de(8, 146, k)] }),
    toma: () => ({ X: [mancuernas([0, 0, 1])] }) },
  curlbarra: { ella: 0, ajuste: { extra: 25, yaw: 40, pierna: 5 }, cuadro: () => parado(4, -3),
    toma: (k, { hom }) => { const a = de(-1, 8, k) * R, b = de(10, 144, k) * R, x = hom[0] + B * Math.sin(a) + A * Math.sin(b), y = hom[1] - B * Math.cos(a) - A * Math.cos(b), u: V = [Math.sin(b), -Math.cos(b), 0]
      return dos([x, y, 17], [-0.4, -1, 0.1], { punta: u, X: [barra(x + 3.4 * u[0], y + 3.4 * u[1], 11)] }) } },
  triceps: { ella: 1, ajuste: { extra: 25, yaw: 34, pierna: 5 }, cuadro: () => parado(5, -4, { t: -2, h: 4 }),
    toma: (k, { hom }) => { const b = de(312, 186, k) * R, a = 176 * R, u: V = [Math.sin(b), -Math.cos(b), 0]
      return dos([hom[0] + B * Math.sin(a) + A * Math.sin(b), hom[1] - B * Math.cos(a) - A * Math.cos(b), 3.6], [0.25, 1, 0.5], { punta: u, X: [mancuernas(u, 2)] }) } },
  fondos: { ella: 0, ajuste: { extra: 25, yaw: 34, pierna: 4, palma: [1, -0.2, 0] }, cuadro: k => { const hom = { x: -20, y: de(-2, -22, k) }, cad = { x: -11, y: hom.y + 38.9 }, pie = { x: 48, y: 62 }; return q({ t: tronco(cad, hom), h: 4, cadera: [cad.x, cad.y], fp: pata(cad, pie), bp: pata(cad, pie) }) },
    toma: () => dos([-26, -20, 19], [-1, 0.2, 0.2], { X: [banco(-36, -26, -44)] }) },
  sentadilla: { ella: 1, ajuste: { extra: 25, yaw: 38, pierna: 9 }, cuadro: k => parado(de(6, 86, k), de(-4, -25, k), { t: de(4, 40, k), h: de(2, 16, k) }),
    toma: (_, { cad, hom }) => { const u: V = [(hom[0] - cad[0]) / T, (hom[1] - cad[1]) / T, 0], x = hom[0] + u[0] * 5 - u[1] * 9.5, y = hom[1] + u[1] * 5 + u[0] * 9.5
      return dos([x + 1.5, y - 3.2, 25], [-0.7, -1, 0.5], { punta: [-0.4, 0.9, 0], X: [barra(x, y, 15.5)] }) } },
  zancada: { ella: 0, ajuste: { extra: 25, yaw: 32, brazo: 5, ante: 0, pierna: 2 }, cuadro: k => { const cad = { x: de(-6, -4, k), y: de(-3, 25, k) }; return q({ t: 3, h: 1, cadera: [cad.x, cad.y], fp: pata(cad, { x: 28, y: 62 }), bp: pata(cad, { x: -42, y: 56 }), fb: [0, 3], bb: [0, 3] }) },
    toma: () => ({ X: [mancuernas([1, 0, 0])] }) },
  muerto: { ella: 0, ajuste: { extra: 25, yaw: 36, pierna: 5 }, cuadro: k => parado(de(4, 30, k), de(-3, -8, k), { t: de(0, 68, k), h: de(0, 44, k) }),
    toma: (_, { hom }) => { const x = 11, y = hom[1] - Math.sqrt(47 ** 2 - Math.min(20, Math.abs(x - hom[0])) ** 2); return dos([x, y, 18], [-1, 0, 0.3], { punta: [0, -1, 0], X: [barra(x, y - 3.4, 17)] }) } },
  puente: { ella: 1, ajuste: { extra: 6, yaw: 32, pierna: 4, brazo: 8, ante: 0 }, cuadro: k => { const hom = { x: -36, y: 56 }, a = de(1, 34, k) * R, cad = { x: hom.x + T * Math.cos(a), y: hom.y - T * Math.sin(a) }, pie = { x: 32, y: 61 }
    return q({ t: tronco(cad, hom), h: de(-88, -76, k), cadera: [cad.x, cad.y], fp: pata(cad, pie), bp: pata(cad, pie), fb: [84, 88], bb: [84, 88] }) } },
  talones: { ella: 0, ajuste: { extra: 25, yaw: 36, brazo: 5, ante: 0, pierna: 1 }, cuadro: k => parado(1, -1, { alto: 11 * Math.sin(48 * k * R) + 2, fb: [0, 2], bb: [0, 2] }),
    toma: k => ({ dedo: 48 * k, X: [mancuernas([1, 0, 0])] }) },
  plancha: { ella: 0, ciclo: 1, ajuste: { extra: 6, yaw: 30, brazo: 2, ante: -14, palma: [1, 0.05, -0.1] }, cuadro: p => tabla(17 + 0.9 * Math.sin(p * 2 * Math.PI), g => ({ fp: [-(90 - g), -(90 - g)], bp: [-(90 - g), -(90 - g)], fb: [2, 88], bb: [2, 88] })) },
  crunch: { ella: 1, ajuste: { extra: 6, yaw: 34, pierna: 4 }, cuadro: k => { const cad = { x: 2, y: 56 }, pie = { x: 40, y: 61 }; return q({ t: de(-88, -62, k), h: de(-80, -38, k), cadera: [cad.x, cad.y], fp: pata(cad, pie), bp: pata(cad, pie) }) },
    toma: (_, { cab, hom }) => { const u: V = [(cab[0] - hom[0]) / 19, (cab[1] - hom[1]) / 19, 0]; return { ...dos([cab[0] + u[0] * 4 - u[1], cab[1] + u[1] * 4 + u[0], 12], [0.1, 0.35, 1]), punta: [u[0], u[1], 0] } } },
  piernas: { ella: 0, ajuste: { extra: 6, yaw: 32, brazo: 8, ante: 0, dedos: 60 }, cuadro: k => q({ t: -90, h: -84, cadera: [2, 57], fp: [de(95, 168, k), de(93, 176, k)], bp: [de(95, 168, k), de(93, 176, k)], fb: [86, 88], bb: [86, 88] }) },
  escalador: { ella: 1, ciclo: 1, ajuste: { extra: 6, yaw: 30, pierna: 2, palma: [1, 0.05, 0] }, cuadro: p => tabla(41, g => { const a = -(90 - g), va = (k: number): [number, number] => { const s = k * k * (3 - 2 * k); return [de(a, 84, s), de(a, -62, Math.min(1, s * 1.15))] }, o = (1 + Math.cos(p * 2 * Math.PI)) / 2; return { fp: va(o), bp: va(1 - o) } }),
    toma: () => dos([34, -57, 15], [-1, 0.2, 0.4]) },
}
