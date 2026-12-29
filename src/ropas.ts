// Los nombres internos 'naranja' y 'violeta' vienen de la primera paleta y quedaron guardados en la base: hoy se ven violeta y naranja.
/** Cómo se ve todo lo que el atleta puede tener. Qué existe y cómo se desbloquea lo dice la base (`app.premios`); una prueba controla que
 *  cada cosa de esa lista tenga acá su color o su dibujo. */
export interface Ropa { id: string; nombre: string; color: string
  /** Segundo color, para la que va a franjas. */
  otro?: string; diagonal?: boolean
  /** Fondos del mismo tono, sobre los que no se despega: ahí se pone una lisa blanca o negra. En los demás se ve la que eligió. */
  choca: string[] }
export const ROPAS: Ropa[] = [
  { id: 'naranja', nombre: 'Violeta MOVE', color: '#6d28ff', choca: ['energia', 'negro', 'indigo'] },
  { id: 'blanca', nombre: 'Blanca', color: '#ffffff', choca: ['celeste', 'oro'] },
  { id: 'roja', nombre: 'Roja', color: '#d6202a', choca: ['rosa'] },
  { id: 'negra', nombre: 'Negra', color: '#161617', choca: ['negro'] },
  { id: 'rosa', nombre: 'Rosa', color: '#ff4f9a', choca: ['rosa'] },
  { id: 'azul', nombre: 'Azul', color: '#1746ff', choca: ['indigo', 'energia'] },
  { id: 'lima', nombre: 'Lima', color: '#b8e000', choca: ['oro'] },
  { id: 'violeta', nombre: 'Naranja', color: '#ff5200', choca: ['rosa'] },
  { id: 'cielo', nombre: 'Celeste', color: '#5cc8ff', choca: ['celeste'] },
  { id: 'verde', nombre: 'Verde', color: '#00a35e', choca: ['verde'] },
  { id: 'cebra', nombre: 'Negra y blanca', color: '#161617', otro: '#ffffff', choca: [] },
  { id: 'argentina', nombre: 'Celeste y blanca', color: '#6cc6ff', otro: '#ffffff', choca: ['celeste'] },
  { id: 'tigre', nombre: 'Naranja y negra', color: '#ff5200', otro: '#161617', diagonal: true, choca: [] },
  { id: 'noche', nombre: 'Violeta y negra', color: '#6d28ff', otro: '#161617', diagonal: true, choca: ['energia', 'negro', 'indigo'] },
  { id: 'oro', nombre: 'Dorada', color: '#ffc800', choca: ['oro'] },
]
export const PIELES = ['#f3cdb0', '#e0ac86', '#c98a62', '#a4683f', '#7a4a2c', '#4c2d1e']
export const TINTES: Record<string, string> = { negro: '#1a1614', oscuro: '#4a2c1a', castano: '#8a5a2e', rubio: '#d9b06a', colorado: '#b5481f', cano: '#b9b9be', azul: '#2f6bff', rosa: '#ff6fae', verde: '#2fbf71', celeste: '#4fc3ff', violeta: '#8a4dff', platino: '#f1ead8' }
/** En el orden de las imágenes: -x1, -x2… */
export const ACCESORIOS = ['lentes', 'gorra', 'auriculares', 'medalla', 'corona', 'laurel'] as const
/** Las prendas, en el orden de las imágenes: la primera es la del cuerpo, las demás son -c1, -c2… Quien no eligió lleva remera. */
export const CORTES = ['ajustada', 'remera', 'basquet', 'equipo', 'larga', 'buzo', 'campera'] as const
/** Sin barba, y después -b1, -b2… */
export const BARBAS = ['nada', 'corta', 'candado', 'larga'] as const
export const FONDOS = ['liso', 'pista', 'cancha', 'cerro', 'ciudad', 'playa', 'estadio', 'jacaranda', 'amanecer', 'biblioteca', 'estrellas'] as const
/** Qué gana el atleta en cada nivel. El 0 es antes de la primera actividad. */
export const ETAPAS = ['Un dibujo simple, con tus colores', 'Gana volumen y relieve', 'Pisa el suelo, con su sombra', 'Le da la luz', 'Gana fuerza y contraste', 'Deja una estela al moverse', 'Lo rodea un halo', 'Brilla en dorado, con chispas']
const lisa = (fondo: string) => fondo === 'celeste' || fondo === 'oro' ? 'negra' : 'blanca'
/** La ropa que corresponde sobre un fondo: la de la persona si se ve bien, o una lisa. */
export function ropaSobre(ropa = 'naranja', fondo = 'blanco') {
  const r = ROPAS.find(x => x.id === ropa) ?? ROPAS[0]
  // La de la casa, sobre violeta o negro, se cambia por la celeste: son los dos colores de MOVE.
  const otra = r.id === 'naranja' && (fondo === 'energia' || fondo === 'negro') ? 'cielo' : lisa(fondo)
  return r.choca.includes(fondo) ? ROPAS.find(x => x.id === otra)! : r
}
export const ropaDe = (id: string) => ROPAS.find(x => x.id === id) ?? ROPAS[0]

export const CUERPOS = [['a', 'Contextura fina'], ['b', 'Contextura ancha'], ['c', 'Contextura grande']] as const
export const PEINADOS = [[0, 'Al ras'], [1, 'Corto'], [2, 'Rulos'], [3, 'Rodete'], [4, 'Cola'], [5, 'Melena'], [6, 'Trenza'], [7, 'Cresta']] as const

/** El gesto de cada deporte desde la 0009. Una prueba controla que coincida con la base. */
export const MEJOR: Record<string, string> = { huerta: 'barrer', limpieza: 'barrer', caballo: 'caminar', basquet: 'basquet', handball: 'basquet', voley: 'remate', beach_voley: 'remate', hockey: 'hockey', rugby: 'rugby', softbol: 'bate',
  marciales: 'marcial', hiit: 'flexion', calistenia: 'flexion', soga: 'soga', kayak: 'kayak', sup: 'sup', surf: 'surf', skate: 'skate', esqui: 'esqui', senderismo: 'sendero', escalada: 'escalar', pilates: 'pilates', gimnasia: 'vertical', taichi: 'taichi', estirar: 'estirar' }

/** Los gestos que cada persona puede elegir para su atleta. */
export const FIGURAS = [['correr', 'Correr'], ['caminar', 'Caminar'], ['patada', 'Fútbol'], ['raqueta', 'Raqueta'], ['bici', 'Bici'], ['nadar', 'Nadar'], ['fuerza', 'Fuerza'], ['basquet', 'Básquet'], ['remate', 'Vóley'], ['hockey', 'Hockey'], ['rugby', 'Rugby'], ['yoga', 'Yoga'],
  ['baile', 'Bailar'], ['pilates', 'Pilates'], ['flexion', 'Flexiones'], ['soga', 'Soga'], ['boxeo', 'Boxeo'], ['marcial', 'Artes marciales'], ['sendero', 'Senderismo'], ['escalar', 'Escalada'], ['trepar', 'Subir'], ['patinar', 'Patinar'], ['skate', 'Skate'], ['remo', 'Remo'],
  ['kayak', 'Kayak'], ['sup', 'Stand up paddle'], ['surf', 'Surf'], ['esqui', 'Esquí'], ['golf', 'Golf'], ['bate', 'Sóftbol'], ['vertical', 'Gimnasia'], ['taichi', 'Tai chi'], ['estirar', 'Estirar'], ['salto', 'Saltar']] as const
