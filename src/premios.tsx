import type { CSSProperties } from 'react'
import { ArrowRight } from 'lucide-react'
import { useDatos } from './datos'
import { A } from './ruta'
import { useYo, type Perfil } from './Adentro'
import { Cuadro, Icono, Retrato, type Look } from './Figura'
import { FIGURAS, PEINADOS, ROPAS } from './ropas'

/** Lo que se desbloquea: qué hay, cómo se gana cada cosa y cuánto falta. La lista y quién ganó qué los dice la base (`premios`). */
export type Tipo = 'corte' | 'barba' | 'ropa' | 'pelo' | 'tinte' | 'accesorio' | 'fondo' | 'pose'
export type Regla = 'inicio' | 'nivel' | 'metas' | 'dias' | 'juntos' | 'deportes' | 'hacer' | 'comparte' | 'trajo' | 'habitos'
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
    : r === 'habitos' ? veces(n, 'Cumplí 21 días con un hábito', 'Cumplí 21 días con # hábitos') : r === 'comparte' ? 'Recomendale MOVE a alguien' : r === 'trajo' ? veces(n, 'Que se sume alguien por vos', 'Que se sumen # personas por vos') : r === 'deportes' ? `Probá ${n} actividades distintas` : r === 'hacer' ? `Cargá una actividad de este tipo: ${nombre.toLowerCase()}` : 'Es tuyo desde el principio'
export const cortito = ({ regla: r, cuanto: n }: Pick<Premio, 'regla' | 'cuanto'>) =>
  r === 'nivel' ? 'Nivel ' + n : r === 'metas' ? veces(n, '1 meta', '# metas') : r === 'dias' ? veces(n, '1 día', '# días') : r === 'juntos' ? veces(n, '1 vez juntos', '# veces juntos') : r === 'deportes' ? n + ' actividades' : r === 'hacer' ? 'Cargalo una vez' : r === 'habitos' ? veces(n, '21 días de un hábito', '21 días de # hábitos') : r === 'comparte' ? 'Recomendá MOVE' : r === 'trajo' ? veces(n, '1 persona por vos', '# personas por vos') : ''
/** A dónde ir para ganarlo. */
export const donde = (r: Regla): [string, string] => r === 'nivel' ? ['/niveles', 'Ver tu camino'] : r === 'metas' ? ['/metas', 'Ver mis metas'] : r === 'juntos' ? ['/planes', 'Buscar con quién'] : r === 'habitos' ? ['/habitos', 'Ver mis hábitos'] : r === 'comparte' || r === 'trajo' ? ['/recomendar', 'Recomendar MOVE'] : ['/cargar', 'Cargar actividad']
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
  return p.tipo === 'ropa' ? <Cuadro pose="correr" de={l} ropa={p.valor} /> : p.tipo === 'corte' ? <Cuadro pose="correr" de={l} /> : p.tipo === 'pose' ? <Icono pose={p.valor} /> : p.tipo === 'fondo' ? <span className="mini-fondo" data-c={color}><Fondo cual={p.valor} /></span>
    : <span className="mini-cara"><Retrato pose="correr" de={p.tipo === 'accesorio' ? l : { ...l, accesorio: 'nada' }} /></span>
}
export const Barra = ({ v }: { v: number }) => <span className="barrita" aria-hidden="true"><i style={{ '--v': Math.min(1, v) } as CSSProperties} /></span>

/** El lugar donde está el atleta, dibujado con el color de la persona: solo cambia la claridad. */
export function Fondo({ cual }: { cual?: string }) {
  const s = (d: string, o: number, linea?: number) => <path key={d} d={d} opacity={o} {...(linea ? { fill: 'none', stroke: 'currentColor', strokeWidth: linea, strokeLinecap: 'round' } : {})} />
  const D: Record<string, React.ReactNode[]> = {
    pista: [s('M0 210H400V300H0z', .16), ...[-420, -230, -90, 30, 130, 230, 330, 450, 640].map(x => s(`M${150 + x * .12} 210L${x} 300`, .5, 2)), s('M0 210H400', .5, 2)],
    cancha: [s('M0 200H400V300H0z', .14), s('M0 200H400', .55, 2), s('M200 200V300', .55, 2), s('M130 250a70 24 0 1 0 140 0a70 24 0 1 0-140 0', .55, 2), s('M20 200V128H96V200M20 146H96M39 128V200M58 128V200M77 128V200M20 164H96M20 182H96', .4, 1.5)],
    cerro: [s('M0 190L70 110L120 160L200 60L270 150L320 100L400 180V300H0z', .13), s('M0 240L90 170L160 220L250 140L330 215L400 180V300H0z', .16), s('M200 60L178 88L196 98L206 86L222 96z', .3), s('M0 268Q200 238 400 268V300H0z', .2)],
    ciudad: [s('M0 130H34V100H66V150H92V70H124V120H150V160H182V90H214V140H240V56H270V110H300V150H330V84H362V130H400V300H0z', .12), s('M0 190H46V160H84V200H128V170H170V214H226V166H262V206H306V176H352V210H400V300H0z', .17), s('M0 262H400', .4, 2), s('M20 281H70M120 281H170M220 281H270M320 281H370', .5, 3)],
    playa: [s('M258 118a46 46 0 1 0 92 0a46 46 0 1 0-92 0', .28), s('M0 178H400V300H0z', .13), s('M0 198Q25 188 50 198T100 198T150 198T200 198T250 198T300 198T350 198T400 198M0 220Q25 210 50 220T100 220T150 220T200 220T250 220T300 220T350 220T400 220', .45, 2), s('M0 252Q130 228 260 250T400 244V300H0z', .2)],
    estadio: [s('M0 120Q200 176 400 120V226Q200 250 0 226z', .14), s('M0 146Q200 200 400 146M0 172Q200 218 400 172M0 198Q200 236 400 198', .35, 1.5), s('M34 124V34M366 124V34', .5, 3), s('M12 14H58V36H12zM342 14H388V36H342z', .55), s('M58 36L190 250H60L12 36zM342 36L210 250H340L388 36z', .08), s('M0 236Q200 262 400 236V300H0z', .18)],
    jacaranda: [s('M0 214Q200 196 400 214V300H0z', .14), s('M70 226C66 190 70 170 64 146M66 172C54 158 44 154 34 142M66 164C78 152 90 150 98 138', .55, 6), s('M330 232C326 188 332 160 324 128M327 164C312 146 300 140 288 126M327 152C342 136 358 132 368 116', .55, 8),
      s('M6 138a30 30 0 0 1 34-36a36 36 0 0 1 62 2a30 30 0 0 1 24 40a26 26 0 0 1-40 14a32 32 0 0 1-46 0a24 24 0 0 1-34-20z', .3), s('M256 118a34 34 0 0 1 32-48a42 42 0 0 1 72-4a38 38 0 0 1 36 52a32 32 0 0 1-46 20a40 40 0 0 1-56 0a30 30 0 0 1-38-20z', .32), s('M30 116h.1M52 104h.1M78 112h.1M96 126h.1M60 130h.1M282 98h.1M306 78h.1M336 88h.1M364 84h.1M320 112h.1M352 116h.1M380 106h.1', .6, 11),
      s('M40 244h.1M92 238h.1M60 258h.1M124 252h.1M286 250h.1M314 244h.1M352 252h.1M378 242h.1M336 266h.1M264 264h.1M20 268h.1M160 270h.1M232 256h.1M194 246h.1', .5, 7)],
    amanecer: [s('M130 196a70 70 0 0 1 140 0z', .4), s('M200 108V72M144 124L122 94M256 124L278 94M112 168L78 152M288 168L322 152', .45, 5), s('M0 196H400V300H0z', .12), s('M0 196H400', .5, 2), s('M0 196L60 168L112 190L150 196M250 196L300 172L352 188L400 166', .4, 2), s('M150 216H250M128 234H272M170 252H230', .45, 4)],
    biblioteca: [s('M0 0H400V228H0z', .06), s('M0 66H400M0 142H400M0 218H400', .5, 5), s('M14 14H28V63H14zM32 24H44V63H32zM48 10H66V63H48zM96 18H110V63H96zM114 28H124V63H114zM270 12H286V63H270zM290 24H302V63H290zM306 16H324V63H306zM350 20H364V63H350zM368 10H386V63H368z', .24), s('M20 92H34V139H20zM38 84H54V139H38zM82 96H94V139H82zM98 86H114V139H98zM296 88H312V139H296zM316 98H328V139H316zM332 82H350V139H332zM372 94H386V139H372z', .3), s('M10 162H26V215H10zM30 172H42V215H30zM46 160H62V215H46zM100 170H112V215H100zM284 164H300V215H284zM304 174H316V215H304zM344 160H362V215H344zM366 172H378V215H366z', .24), s('M70 63L80 24L91 27L81 66zM56 139L66 100L77 103L67 142zM320 215L330 176L341 179L331 218z', .32), s('M0 232H400V300H0z', .14)],
    estrellas: [s('M296 40a40 40 0 1 0 40 58a34 34 0 0 1-40-58z', .45), s('M40 40h.1M92 84h.1M140 30h.1M188 66h.1M236 26h.1M62 132h.1M370 34h.1M382 140h.1M250 120h.1M120 128h.1', .8, 5), s('M20 90h.1M66 22h.1M110 58h.1M164 104h.1M214 96h.1M268 78h.1M352 164h.1M30 170h.1M206 150h.1M348 20h.1M90 170h.1M290 150h.1', .55, 3), s('M92 84L140 30L188 66L164 104zM188 66L236 26', .3, 1.5), s('M0 226L80 180L150 214L236 170L318 212L400 182V300H0z', .18)],
  }
  if (!cual || !D[cual]) return null
  return <svg className="fondo" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" fill="currentColor">{D[cual]}</svg>
}
/** Un premio que está cerca: qué es, cómo se gana y cuánto va. Lleva a donde se consigue. */
export const Siguiente = ({ p, de, color, va }: { p: Premio; de: Perfil; color: string; va: { v: number; dice: string } }) =>
  <A href={donde(p.regla)[0]} className="siguiente"><Muestra p={p} de={de} color={color} /><span><b>{p.nombre}</b><small>{comoSeGana(p)}</small><Barra v={va.v} /><em>{va.dice}</em></span><ArrowRight /></A>
