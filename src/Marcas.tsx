import { useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { useDatos } from './datos'
import { useYo } from './Adentro'
import { useNueva, type Ficha } from './comunidad'
import { A } from './ruta'
import { Avatar, Desplegable, Elegir, fecha, fmt, horas, plural, UN } from './comunes'
import { Figura, poseDe } from './Figura'
import { coma, reloj } from './pantallas/Intensidad'

export type Clase = 'ritmo' | 'distancia' | 'potencia' | 'tiempo' | 'kcal'
export interface MarcaNueva { clase: Clase; valor: number; antes: number }
interface DeUno { id: string; nombre: string; pose: string; medida: 'km' | 'm' | 'w' | null; veces: number; marcas: Partial<Record<Clase, { valor: number; fecha: string; minutos: number }>> }
const ORDEN: Clase[] = ['ritmo', 'distancia', 'potencia', 'tiempo', 'kcal']
/** Corriendo se habla en minutos por kilómetro; en el agua, cada 100 metros; en el resto, en km/h. */
export const nombreMarca = (c: Clase, d: string) => ({ ritmo: d === 'correr' || d === 'natacion' ? 'Tu mejor ritmo' : 'Tu mayor velocidad', distancia: 'Tu mayor distancia', potencia: 'Tu mayor potencia', tiempo: 'Tu vez más larga', kcal: 'Más calorías de una vez' })[c]
/** Número y unidad por separado: el número va grande. */
export const decirMarca = (c: Clase, v: number, d: string): [string, string] => c === 'tiempo' ? [horas(v), ''] : c === 'kcal' ? [fmt(v), UN] : c === 'potencia' ? [fmt(v), 'W']
  : c === 'distancia' ? d === 'natacion' ? [fmt(v), 'm'] : [coma(v, 1), 'km']
  : d === 'correr' ? [reloj(60 / v), 'por km'] : d === 'natacion' ? [reloj(100 / v), 'cada 100 m'] : [coma(v, 1), 'km/h']

/** Récords propios, deporte por deporte. Son de la persona: no se comparan con nadie. */
export function Records() {
  const base = useYo().base ?? 0, { datos } = useDatos<DeUno[]>(base >= 9 ? 'marcas' : null), l = (datos ?? []).filter(x => x.veces > 1).slice(0, 8), [id, setId] = useState('')
  const d = l.find(x => x.id === id) ?? l[0]
  if (!d) return null
  const hay = ORDEN.filter(c => d.marcas[c]), dia = (c: Clase) => fecha(d.marcas[c]!.fecha, { day: 'numeric', month: 'long' }), [n, u] = decirMarca(hay[0], d.marcas[hay[0]]!.valor, d.id)
  return <Desplegable id="records" clase="records" titulo="Tus récords" dato={`${n}${u && ' ' + u}, ${d.nombre.toLowerCase()}`}>
    {l.length > 1 && <Elegir clase="tipos" etiqueta="Deporte" valor={d.id} cambiar={setId} opciones={l.map(x => ({ id: x.id, nombre: x.nombre }))} />}
    <div className="records-tapa" key={d.id}><div><h3>{nombreMarca(hay[0], d.id)}</h3><p className="records-n"><b>{n}</b>{u && <span> {u}</span>}</p><p>{dia(hay[0])}</p></div><Figura pose={poseDe(d.id, d.pose)} rastro={3} /></div>
    <dl>{hay.slice(1).map(c => { const [n, u] = decirMarca(c, d.marcas[c]!.valor, d.id); return <div key={c}><dt>{nombreMarca(c, d.id)}<small>{dia(c)}</small></dt><dd>{n}{u && <small> {u}</small>}</dd></div> })}</dl>
    <p className="nota">De las {fmt(d.veces)} veces que cargaste {d.nombre.toLowerCase()}. Solo vos ves tus récords.</p>
  </Desplegable>
}

export interface TDestacados { inicio: string; constantes: (Ficha & { dias: number; soy_yo: boolean })[]; empatan: number; mejoro: (Ficha & { minutos: number; antes: number; soy_yo: boolean }) | null }
const nombre = (x: { alias: string; soy_yo: boolean }) => x.soy_yo ? 'Vos' : x.alias
/** Lo mejor de la semana pasada en el grupo. No premia a quien más suma: mira la constancia y lo que cada uno mejoró contra sí mismo. */
export function Destacados({ d }: { d: TDestacados }) {
  const nueva = useNueva(), c = d.constantes, m = d.mejoro, ambas = c.some(x => x.id === m?.id), mas = m && `${horas(m.minutos - m.antes)} más que ${m.soy_yo ? 'tu' : 'su'} promedio`
  const saluda = (x: Ficha & { soy_yo: boolean }) => nueva && !x.soy_yo && <A href={'/mensajes/' + x.id} className="b b-texto solo-icono" aria-label={`Felicitar a ${x.alias}`}><MessageCircle /></A>
  return <section className="destacados"><h2>Se destacaron la semana pasada</h2><ul>
    {c.map(x => <li key={x.id}><Avatar de={x} tam={64} /><span><b>{nombre(x)}</b>{plural(x.dias, 'día', 'días')} en movimiento{x.id === m?.id && `, ${mas}`}</span>{saluda(x)}</li>)}
    {d.empatan > c.length && <li className="mas">Y {plural(d.empatan - c.length, 'persona más', 'personas más')} con {c[0].dias} días.</li>}
    {m && !ambas && <li><Avatar de={m} tam={64} /><span><b>{nombre(m)}</b>{mas}</span>{saluda(m)}</li>}</ul>
  </section>
}
