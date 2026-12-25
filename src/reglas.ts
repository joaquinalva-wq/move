/**
 * Copia de la cuenta de calorías, solo para mostrar el número ANTES de guardar.
 * La que vale es la del servidor (app.insertar_actividad); tests/reglas.test.ts avisa si dejan de coincidir.
 */
export const REGLAS = { unidad: 'kcal', dia_activo_minutos: 10, dias_atras: 7, peso_ref: 70 }
export type Reglas = typeof REGLAS

/** Qué se mide: kilómetros, metros de pileta o vatios del tablero. */
export type Medida = 'km' | 'm' | 'w'
export interface Opcion { id: string; texto: string; detalle: string | null; met: number; codigo: string; defecto: boolean }
export interface Ritmo { id: string; desde: number; met: number; codigo: string }
export interface Medible { met: Record<string, { valor: number; codigo: string }>; medida?: Medida | null; tope?: number | null; nota?: string | null; opciones?: Opcion[]; ritmos?: Ritmo[] | null }

/** Redondea primero a un decimal, como la columna de la base, y recién después al entero. */
export const kcalDe = (met: number, minutos: number, peso = REGLAS.peso_ref) => {
  const x = Math.max(met - 1, 0) * 3.5 * peso * minutos / 200
  return Math.round(+(Math.round(+(x * 10).toFixed(6)) / 10).toFixed(1))
}
/** De kilómetros y minutos a km/h; de metros y minutos a metros por minuto. Los vatios ya son un ritmo. */
export const ritmoDe = (medida: Medida, dato: number, minutos: number) => +(medida === 'km' ? dato * 60 / minutos : medida === 'm' ? dato / minutos : dato).toFixed(9)
export const filaDe = (d: Medible, dato: number, minutos: number) => {
  const r = ritmoDe(d.medida!, dato, minutos)
  return dato > 0 && r <= (d.tope ?? Infinity) ? d.ritmos!.filter(x => x.desde <= r).at(-1) : undefined
}

/** Mientras la base no esté actualizada, se ofrecen las tres opciones de antes. */
const DE_ANTES = [['suave', 'Suave', 'Podías charlar tranquilo'], ['medio', 'Medio', 'Solo podías decir frases cortas'], ['fuerte', 'Fuerte', 'Solo te salían palabras sueltas']] as const
export const opcionesDe = (d: Medible): Opcion[] => d.opciones ?? DE_ANTES.map(([id, texto, detalle]) => ({ id, texto, detalle, met: d.met[id].valor, codigo: d.met[id].codigo, defecto: id === 'medio' }))
export const nombreDeAntes = (e: string) => DE_ANTES.find(x => x[0] === e)?.[1] ?? null

/** Velocidad del atleta en pantalla según lo exigente de la actividad. */
export const animo = (met: number) => Math.min(1.6, Math.max(0.6, 0.45 + met * 0.09))

/** Lo que se puede probar en la portada, antes de entrar: deporte, dibujo, nombre, MET y cómo fue. Una prueba controla que coincida con la base. */
export const PORTADA = [
  ['caminar', 'caminar', 'Caminar', 4, 'Para llegar a algún lado'], ['futbol', 'patada', 'Fútbol', 7, 'Partido entre amigos'], ['padel', 'raqueta', 'Pádel', 6, 'Partido'], ['bici', 'bici', 'Bici', 7, 'A buen ritmo'],
  ['pesas', 'fuerza', 'Gimnasio', 3.5, 'Rutina con varios ejercicios'], ['bailar', 'baile', 'Bailar', 4.3, 'En una fiesta'], ['natacion', 'nadar', 'Nadar', 6, 'En la pileta, sin contar'], ['yoga', 'yoga', 'Yoga', 2.3, 'Hatha'], ['correr', 'correr', 'Correr', 7.5, 'Trote'], ['escaleras', 'trepar', 'Escaleras', 6.8, 'A paso normal'],
] as const
/** Una caminata a 5,6 km/h, que es ritmo rápido. */
export const MET_CAMINATA = 4.8
/** Correr 5 km en 30 minutos: 10 km/h. */
export const MET_5K = 9.3
