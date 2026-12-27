import { useState } from 'react'
import { useDatos } from '../datos'
import { Cuadro, Figura } from '../Figura'
import { Columnas } from '../graficos'
import { Elegir, fecha, fmt, Gigante, plural, sumarDias, UN } from '../comunes'
import type { DatosInicio } from './Inicio'

type Periodo = 'hoy' | 'semana' | 'mes' | 'anio'
interface Mias { hoy: string; semana: string; dias: { fecha: string; kcal: number; minutos: number }[]; antes: Record<Periodo, number> }
const may = (t: string) => t[0].toUpperCase() + t.slice(1)

/** Lo que llevás hoy, esta semana, este mes y este año: los cuatro totales a la vista, y el elegido en grande con su gráfico. */
export function TusCalorias({ d }: { d: DatosInicio }) {
  const trece = (d.base ?? 0) >= 13, { datos: c } = useDatos<Mias>(trece ? 'mis_calorias' : null), [elegido, setElegido] = useState<Periodo | null>(null)
  const mes = d.hoy.slice(0, 7), anio = d.hoy.slice(0, 4), desde = (x: string) => (c?.dias ?? []).filter(k => k.fecha.startsWith(x)), suma = (l: Mias['dias']) => l.reduce((s, k) => s + k.kcal, 0)
  const va: Record<Periodo, number> = { hoy: d.xp_hoy, semana: d.xp_semana, mes: suma(desde(mes)), anio: suma(desde(anio)) }
  // Si todavía no eligió nada, se abre en lo más cercano que tenga algo.
  const ver = elegido ?? (['hoy', 'semana', 'mes', 'anio'] as const).find(p => va[p] > 0) ?? 'hoy', n = va[ver]
  const mesAntes = fecha(sumarDias(mes + '-01', -1), { month: 'long' }), antes = c?.antes[ver] ?? (ver === 'semana' ? d.xp_pasada : 0), dif = n - antes
  const cuando = { hoy: 'hoy, ' + fecha(d.hoy, { weekday: 'long', day: 'numeric' }), semana: 'esta semana, desde el ' + fecha(d.semana[0].fecha, { weekday: 'long', day: 'numeric' }), mes: 'en ' + fecha(d.hoy, { month: 'long' }), anio: 'en ' + anio }[ver]
  const contra = { hoy: 'ayer', semana: 'la semana pasada a esta altura', mes: mesAntes + ' a esta altura', anio: `${+anio - 1} a esta altura` }[ver]
  const compara = !antes ? null : ver === 'hoy' ? `Ayer fueron ${fmt(antes)}` : dif === 0 ? `Lo mismo que ${contra}` : `${fmt(Math.abs(dif))} ${dif > 0 ? 'más' : 'menos'} que ${contra}`
  const dias = desde(mes), veces = (k: number) => k ? plural(k, 'día', 'días') + ' en movimiento' : undefined
  return <div className="calorias">
    <Elegir clase="periodos" etiqueta={`Tus ${UN}`} valor={ver} cambiar={setElegido} opciones={[{ id: 'hoy', nombre: 'Hoy', ayuda: fmt(va.hoy) }, { id: 'semana', nombre: 'Semana', ayuda: fmt(va.semana) }, ...c ? [{ id: 'mes' as const, nombre: 'Mes', ayuda: fmt(va.mes) }, { id: 'anio' as const, nombre: 'Año', ayuda: fmt(va.anio) }] : []]} />
    <div className="marcador-num"><Gigante valor={n} /><p><b>{cuando}</b>{compara && <span>{compara}</span>}</p></div>
    {ver === 'mes' ? <Columnas key="mes" tono="claro" un={UN} vacio="Descanso" l={Array.from({ length: +d.hoy.slice(8) }, (_, i) => { const f = `${mes}-${String(i + 1).padStart(2, '0')}`; return { id: f, eje: i % 7 === 0 ? String(i + 1) : '', titulo: may(fecha(f, { weekday: 'long', day: 'numeric' })), valor: dias.find(x => x.fecha === f)?.kcal ?? 0 } })} />
      : ver === 'anio' ? <Columnas key="anio" tono="claro" un={UN} vacio="Sin actividades" l={Array.from({ length: +d.hoy.slice(5, 7) }, (_, i) => { const f = `${anio}-${String(i + 1).padStart(2, '0')}`, l = desde(f), nombre = fecha(f + '-01', { month: 'long' }); return { id: f, eje: nombre[0].toUpperCase(), titulo: may(nombre), valor: suma(l), nota: veces(l.filter(x => x.minutos > 0).length) } })} />
      : <ul className="semana" role="img" aria-label={UN + ' por día: ' + d.semana.map(x => `${fecha(x.fecha, { weekday: 'long' })} ${x.xp}`).join(', ')}>
        {d.semana.map((x, i) => <li key={x.fecha} className={(x.pose ? 'activo' : '') + (x.fecha === d.hoy ? ' hoy' : '') + (x.fecha > d.hoy ? ' falta' : '')}>
          {x.fecha === d.hoy ? <Figura pose={x.pose ?? 'caminar'} sobre="energia" ritmo={x.pose ? 0.8 : 0.45} /> : <Cuadro pose={x.pose ?? 'caminar'} i={x.pose ? undefined : i * 3} sobre="energia" className={x.pose ? '' : 'apagado'} />}
          <b>{x.xp > 0 ? x.xp : ' '}</b><small>{fecha(x.fecha, { weekday: 'narrow' })}</small></li>)}
      </ul>}
    <small className="calorias-que">Son calorías activas: solo las que gastás al moverte.</small>
  </div>
}
