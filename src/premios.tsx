import type { CSSProperties } from 'react'
import { ArrowRight } from 'lucide-react'
import { useDatos } from './datos'
import { A } from './ruta'
import { useYo, type Perfil } from './Adentro'
import { Cuadro, Icono, Retrato, type Look } from './Figura'
import { FIGURAS, PEINADOS, ROPAS } from './ropas'

/** Lo que se desbloquea: qué hay, cómo se gana cada cosa y cuánto falta. La lista y quién ganó qué los dice la base (`premios`). */
export type Tipo = 'ropa' | 'pelo' | 'tinte' | 'accesorio' | 'fondo' | 'pose'
export type Regla = 'inicio' | 'nivel' | 'metas' | 'dias' | 'juntos' | 'deportes' | 'hacer' | 'comparte' | 'trajo'
export interface Premio { id: string; tipo: Tipo; valor: string; nombre: string; regla: Regla; cuanto: number; tengo: boolean; nuevo?: boolean }
export interface Premios { cuenta: Record<string, number>; xp: number; niveles: number[]; lista: Premio[] }

// Mientras la base no tiene la 0011, la pantalla funciona con lo que esa base ya sabe.
const ANTES: Record<string, number> = { naranja: 1, blanca: 1, negra: 2, azul: 3, verde: 4, argentina: 5, tigre: 6, oro: 7 }
const deAntes = (yo: Perfil): Premios => ({ cuenta: { nivel: yo.nivel.orden }, xp: yo.xp, niveles: [], lista: [
  ...ROPAS.filter(r => ANTES[r.id]).sort((a, b) => ANTES[a.id] - ANTES[b.id]).map(r => ({ id: r.id, tipo: 'ropa' as const, valor: r.id, nombre: r.nombre, regla: (ANTES[r.id] > 1 ? 'nivel' : 'inicio') as Regla, cuanto: ANTES[r.id], tengo: ANTES[r.id] <= yo.nivel.orden })),
  ...PEINADOS.filter(([p]) => p < 6).map(([p, n]) => ({ id: 'pelo' + p, tipo: 'pelo' as const, valor: String(p), nombre: n, regla: 'inicio' as const, cuanto: 0, tengo: true })),
  ...FIGURAS.map(([p, n]) => ({ id: 'pose' + p, tipo: 'pose' as const, valor: p, nombre: n, regla: 'inicio' as const, cuanto: 0, tengo: true })),
] })
export function usePremios() {
  const yo = useYo(), con = (yo.base ?? 0) >= 11, r = useDatos<Premios>(con ? 'premios' : null)
  return con ? r : { ...r, datos: deAntes(yo), error: '' }
}

const veces = (n: number, uno: string, varios: string) => n === 1 ? uno : varios.replace('#', String(n))
/** Qué hay que hacer, en pocas palabras. */
export const comoSeGana = ({ regla: r, cuanto: n, nombre }: Pick<Premio, 'regla' | 'cuanto' | 'nombre'>) =>
  r === 'nivel' ? `Llegá al nivel ${n}` : r === 'metas' ? veces(n, 'Cumplí una meta', 'Cumplí # metas') : r === 'dias' ? veces(n, 'Movete un día', 'Movete # días') : r === 'juntos' ? veces(n, 'Movete con alguien', 'Movete # veces con alguien')
    : r === 'comparte' ? 'Recomendale MOVE a alguien' : r === 'trajo' ? veces(n, 'Que se sume alguien por vos', 'Que se sumen # personas por vos') : r === 'deportes' ? `Probá ${n} actividades distintas` : r === 'hacer' ? `Cargá una actividad de este tipo: ${nombre.toLowerCase()}` : 'Es tuyo desde el principio'
export const cortito = ({ regla: r, cuanto: n }: Pick<Premio, 'regla' | 'cuanto'>) =>
  r === 'nivel' ? 'Nivel ' + n : r === 'metas' ? veces(n, '1 meta', '# metas') : r === 'dias' ? veces(n, '1 día', '# días') : r === 'juntos' ? veces(n, '1 vez juntos', '# veces juntos') : r === 'deportes' ? n + ' actividades' : r === 'hacer' ? 'Cargalo una vez' : r === 'comparte' ? 'Recomendá MOVE' : r === 'trajo' ? veces(n, '1 persona por vos', '# personas por vos') : ''
/** A dónde ir para ganarlo. */
export const donde = (r: Regla): [string, string] => r === 'nivel' ? ['/niveles', 'Ver tu camino'] : r === 'metas' ? ['/metas', 'Ver mis metas'] : r === 'juntos' ? ['/planes', 'Buscar con quién'] : r === 'comparte' || r === 'trajo' ? ['/recomendar', 'Recomendar MOVE'] : ['/cargar', 'Cargar actividad']
/** Cuánto va, de 0 a 1, y dicho. El nivel se mide en calorías: es lo que se ve avanzar. */
export function avance(p: Premio, d: Premios): { v: number; dice: string } {
  if (p.tengo || p.regla === 'hacer' || p.regla === 'inicio') return { v: p.tengo ? 1 : 0, dice: '' }
  if (p.regla === 'nivel' && d.niveles[p.cuanto - 1]) return { v: d.xp / d.niveles[p.cuanto - 1], dice: `${d.xp.toLocaleString('es-AR')} de ${d.niveles[p.cuanto - 1].toLocaleString('es-AR')} kcal` }
  const va = d.cuenta[p.regla] ?? 0
  return { v: va / p.cuanto, dice: `${va} de ${p.cuanto}` }
}
/** Lo más cerca de ganar, sin repetir la misma regla: tres caminos distintos para elegir. */
export function proximos(d: Premios, n = 3) {
  const f = d.lista.filter(p => !p.tengo && p.regla !== 'hacer').sort((a, b) => avance(b, d).v - avance(a, d).v || a.cuanto - b.cuanto), vistas = new Set<string>()
  return f.filter(p => !vistas.has(p.regla) && vistas.add(p.regla)).slice(0, n)
}
/** Un premio puesto en el atleta. */
export const puesto = (l: Look, p: Pick<Premio, 'tipo' | 'valor'>): Look => p.tipo === 'pose' ? l : ({ ...l, ...(p.tipo === 'pelo' ? { cuerpo: l.cuerpo ?? 'a', pelo: Number(p.valor) } : { [p.tipo]: p.valor }) })

export const Muestra = ({ p, de, color }: { p: Pick<Premio, 'tipo' | 'valor'>; de: Look; color: string }) => {
  const l = { ...puesto(de, p), etapa: Math.max(1, de.etapa ?? 4) }
  return p.tipo === 'ropa' ? <Cuadro pose="correr" de={l} ropa={p.valor} /> : p.tipo === 'pose' ? <Icono pose={p.valor} /> : p.tipo === 'fondo' ? <span className="mini-fondo" data-c={color}><Fondo cual={p.valor} /></span>
    : <span className="mini-cara"><Retrato pose="correr" de={p.tipo === 'accesorio' ? l : { ...l, accesorio: 'nada' }} /></span>
}
export const Barra = ({ v }: { v: number }) => <span className="barrita" aria-hidden="true"><i style={{ '--v': Math.min(1, v) } as CSSProperties} /></span>

/** El lugar donde está el atleta, dibujado con el color de la persona: solo cambia la claridad. */
export function Fondo({ cual }: { cual?: string }) {
  const s = (d: string, o: number, linea?: number) => <path key={d} d={d} opacity={o} {...(linea ? { fill: 'none', stroke: 'currentColor', strokeWidth: linea } : {})} />
  const D: Record<string, React.ReactNode[]> = {
    pista: [s('M0 210H400V300H0z', .16), ...[-420, -230, -90, 30, 130, 230, 330, 450, 640].map(x => s(`M${150 + x * .12} 210L${x} 300`, .5, 2)), s('M0 210H400', .5, 2)],
    cancha: [s('M0 200H400V300H0z', .14), s('M0 200H400', .55, 2), s('M200 200V300', .55, 2), s('M130 250a70 24 0 1 0 140 0a70 24 0 1 0-140 0', .55, 2), s('M20 200V128H96V200M20 146H96M39 128V200M58 128V200M77 128V200M20 164H96M20 182H96', .4, 1.5)],
    cerro: [s('M0 190L70 110L120 160L200 60L270 150L320 100L400 180V300H0z', .13), s('M0 240L90 170L160 220L250 140L330 215L400 180V300H0z', .16), s('M200 60L178 88L196 98L206 86L222 96z', .3), s('M0 268Q200 238 400 268V300H0z', .2)],
    ciudad: [s('M0 130H34V100H66V150H92V70H124V120H150V160H182V90H214V140H240V56H270V110H300V150H330V84H362V130H400V300H0z', .12), s('M0 190H46V160H84V200H128V170H170V214H226V166H262V206H306V176H352V210H400V300H0z', .17), s('M0 262H400', .4, 2), s('M20 281H70M120 281H170M220 281H270M320 281H370', .5, 3)],
    playa: [s('M258 118a46 46 0 1 0 92 0a46 46 0 1 0-92 0', .28), s('M0 178H400V300H0z', .13), s('M0 198Q25 188 50 198T100 198T150 198T200 198T250 198T300 198T350 198T400 198M0 220Q25 210 50 220T100 220T150 220T200 220T250 220T300 220T350 220T400 220', .45, 2), s('M0 252Q130 228 260 250T400 244V300H0z', .2)],
    estadio: [s('M0 120Q200 176 400 120V226Q200 250 0 226z', .14), s('M0 146Q200 200 400 146M0 172Q200 218 400 172M0 198Q200 236 400 198', .35, 1.5), s('M34 124V34M366 124V34', .5, 3), s('M12 14H58V36H12zM342 14H388V36H342z', .55), s('M58 36L190 250H60L12 36zM342 36L210 250H340L388 36z', .08), s('M0 236Q200 262 400 236V300H0z', .18)],
  }
  if (!cual || !D[cual]) return null
  return <svg className="fondo" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" fill="currentColor">{D[cual]}</svg>
}
/** Un premio que está cerca: qué es, cómo se gana y cuánto va. Lleva a donde se consigue. */
export const Siguiente = ({ p, de, color, va }: { p: Premio; de: Perfil; color: string; va: { v: number; dice: string } }) =>
  <A href={donde(p.regla)[0]} className="siguiente"><Muestra p={p} de={de} color={color} /><span><b>{p.nombre}</b><small>{comoSeGana(p)}</small><Barra v={va.v} /><em>{va.dice}</em></span><ArrowRight /></A>
