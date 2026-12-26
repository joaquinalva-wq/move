/** La ropa del atleta. La naranja y la blanca vienen de entrada; las demás se ganan al subir de nivel.
 *  La base tiene la misma lista (`app.ropas`) y es la que decide quién puede usar cada una; una prueba controla que coincidan. */
export interface Ropa { id: string; nombre: string; nivel: number; color: string
  /** Segundo color, para la que va a franjas. */
  otro?: string; diagonal?: boolean
  /** Fondos sobre los que no se despega: ahí se pone una lisa blanca o negra. */
  choca: string[] }
export const ROPAS: Ropa[] = [
  { id: 'naranja', nombre: 'Naranja MOVE', nivel: 1, color: '#ff5200', choca: ['naranja', 'indigo', 'rosa', 'celeste', 'oro', 'verde'] },
  { id: 'blanca', nombre: 'Blanca', nivel: 1, color: '#ffffff', choca: ['celeste', 'oro'] },
  { id: 'negra', nombre: 'Negra', nivel: 2, color: '#161617', choca: ['negro'] },
  { id: 'azul', nombre: 'Azul', nivel: 3, color: '#1746ff', choca: ['indigo', 'negro', 'verde', 'rosa'] },
  { id: 'verde', nombre: 'Verde', nivel: 4, color: '#00a35e', choca: ['verde', 'indigo', 'rosa'] },
  { id: 'argentina', nombre: 'Celeste y blanca', nivel: 5, color: '#6cc6ff', otro: '#ffffff', choca: ['celeste'] },
  { id: 'tigre', nombre: 'Naranja y negra', nivel: 6, color: '#ff5200', otro: '#161617', diagonal: true, choca: [] },
  { id: 'oro', nombre: 'Dorada', nivel: 7, color: '#ffc800', choca: ['oro'] },
]
const lisa = (fondo: string) => fondo === 'celeste' || fondo === 'oro' ? 'negra' : 'blanca'
/** La ropa que corresponde sobre un fondo: la de la persona si se ve bien, o una lisa. */
export function ropaSobre(ropa = 'naranja', fondo = 'blanco') {
  const r = ROPAS.find(x => x.id === ropa) ?? ROPAS[0]
  return r.choca.includes(fondo) ? ROPAS.find(x => x.id === lisa(fondo))! : r
}
export const ropaDe = (id: string) => ROPAS.find(x => x.id === id) ?? ROPAS[0]

export const CUERPOS = [['a', 'Contextura fina'], ['b', 'Contextura ancha'], ['c', 'Contextura grande']] as const
export const PEINADOS = [[0, 'Al ras'], [1, 'Corto'], [2, 'Rulos'], [3, 'Rodete'], [4, 'Cola'], [5, 'Melena']] as const

/** El gesto de cada deporte desde la 0009. Una prueba controla que coincida con la base. */
export const MEJOR: Record<string, string> = { huerta: 'barrer', limpieza: 'barrer', caballo: 'caminar', basquet: 'basquet', handball: 'basquet', voley: 'remate', beach_voley: 'remate', hockey: 'hockey', rugby: 'rugby', softbol: 'bate',
  marciales: 'marcial', hiit: 'flexion', calistenia: 'flexion', soga: 'soga', kayak: 'kayak', sup: 'sup', surf: 'surf', skate: 'skate', esqui: 'esqui', senderismo: 'sendero', escalada: 'escalar', pilates: 'pilates', gimnasia: 'vertical', taichi: 'taichi', estirar: 'estirar' }

/** Los gestos que cada persona puede elegir para su atleta. */
export const FIGURAS = [['correr', 'Correr'], ['caminar', 'Caminar'], ['patada', 'Fútbol'], ['raqueta', 'Raqueta'], ['bici', 'Bici'], ['nadar', 'Nadar'], ['fuerza', 'Fuerza'], ['basquet', 'Básquet'], ['remate', 'Vóley'], ['hockey', 'Hockey'], ['rugby', 'Rugby'], ['yoga', 'Yoga'],
  ['baile', 'Bailar'], ['pilates', 'Pilates'], ['flexion', 'Flexiones'], ['soga', 'Soga'], ['boxeo', 'Boxeo'], ['marcial', 'Artes marciales'], ['sendero', 'Senderismo'], ['escalar', 'Escalada'], ['trepar', 'Subir'], ['patinar', 'Patinar'], ['skate', 'Skate'], ['remo', 'Remo'],
  ['kayak', 'Kayak'], ['sup', 'Stand up paddle'], ['surf', 'Surf'], ['esqui', 'Esquí'], ['golf', 'Golf'], ['bate', 'Sóftbol'], ['vertical', 'Gimnasia'], ['taichi', 'Tai chi'], ['estirar', 'Estirar'], ['salto', 'Saltar']] as const
