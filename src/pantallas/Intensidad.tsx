import { useState } from 'react'
import { fmt, Elegir } from '../comunes'
import { filaDe, nombreDeAntes, opcionesDe, ritmoDe, type Medible, type Medida } from '../reglas'

const PIDE: Record<Medida, { titulo: string; corto: string; ayuda: string; sin: string; largo: string }> = {
  km: { titulo: '¿Cuántos kilómetros?', corto: 'km', largo: 'Kilómetros', ayuda: 'Con la distancia y el tiempo sale tu velocidad, que es lo más exacto.', sin: 'Si no la mediste, ¿cómo fue?' },
  m: { titulo: '¿Cuántos metros nadaste?', corto: 'm', largo: 'Metros', ayuda: 'Contá los largos: 20 en una pileta de 25 son 500 metros.', sin: 'Si no los contaste, ¿cómo fue?' },
  w: { titulo: '¿Cuántos vatios de promedio?', corto: 'W', largo: 'Vatios', ayuda: 'Es el número que el tablero marca como W o watts.', sin: 'Si no los viste, ¿cómo fue?' },
}
export const coma = (n: number, dec = 1) => n.toLocaleString('es-AR', { maximumFractionDigits: dec })
export const reloj = (min: number) => { const s = Math.round(min * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
/** El ritmo como lo dice cada deporte: 5:30 por km al correr, km/h al pedalear, tiempo cada 100 metros al nadar. */
const ritmoDicho = (deporte: string, medida: Medida, dato: number, min: number) => {
  const r = ritmoDe(medida, dato, min)
  return medida === 'm' ? `${reloj(100 / r)} cada 100 m` : medida === 'w' ? `${fmt(r)} vatios` : deporte === 'correr' ? `${reloj(60 / r)} por km, ${coma(r)} km/h` : `${coma(r)} km/h`
}

interface Deporte extends Medible { id: string }
/** Cómo se dice después: "5 km", "Partido de singles" o, en lo cargado antes de medir así, "medio". */
export function comoFue(a: { esfuerzo: string; dato?: number | null; medida?: Medida | null; opcion?: string | null }, d?: Deporte) {
  const medida = a.medida ?? d?.medida
  if (a.dato && medida) return medida === 'km' ? `${coma(a.dato, 2)} km` : medida === 'm' ? `${fmt(a.dato)} m` : `${fmt(a.dato)} W`
  return (a.opcion ?? d?.opciones?.find(o => o.id === a.esfuerzo)?.texto ?? nombreDeAntes(a.esfuerzo))?.toLowerCase() ?? ''
}
export const metDe = (d: Deporte, esfuerzo: string, dato: number | null | undefined, min: number) =>
  (dato && d.medida ? filaDe(d, dato, min)?.met : undefined) ?? opcionesDe(d).find(o => o.id === esfuerzo)?.met ?? d.met[esfuerzo]?.valor

/** Dato medido si lo hay; si no, la opción que mejor describe lo que hizo. Devuelve lo que hay que mandarle al servidor. */
export function useIntensidad(d: Deporte, min: number, inicial: { dato?: number | null; esfuerzo?: string | null }) {
  const opciones = opcionesDe(d), defecto = (opciones.find(o => o.defecto) ?? opciones[0]).id
  const [texto, setTexto] = useState(d.medida && inicial.dato ? coma(inicial.dato, 2).replace(/\./g, '') : ''), [id, setId] = useState(opciones.some(o => o.id === inicial.esfuerzo) ? inicial.esfuerzo! : defecto)
  const n = Number(texto.replace(',', '.')), dato = d.medida && texto.trim() ? n : null, fila = dato && min ? filaDe(d, dato, min) : undefined, elegida = opciones.find(o => o.id === id)!
  return { opciones, texto, setTexto, id, setId, dato, fila, met: dato === null ? elegida.met : fila?.met, listo: dato === null || !!fila,
    pedido: { p_esfuerzo: dato === null ? id : null, ...(d.opciones ? { p_dato: dato } : {}) }, recuerdo: { e: id, d: dato } }
}
export function Intensidad({ d, min, i }: { d: Deporte; min: number; i: ReturnType<typeof useIntensidad> }) {
  const p = d.medida ? PIDE[d.medida] : null
  return <>
    {p && <><h3>{p.titulo}</h3>
      <div className={'medida' + (i.dato !== null && !i.fila ? ' mal' : '')}>
        <label><input inputMode={d.medida === 'km' ? 'decimal' : 'numeric'} autoComplete="off" placeholder="0" aria-label={p.largo} aria-describedby="medida-dice" value={i.texto} onChange={e => i.setTexto(e.target.value.replace('.', ',').replace(d.medida === 'km' ? /[^\d,]/g : /\D/g, '').slice(0, 6))} /><span>{p.corto}</span></label>
        <p id="medida-dice" aria-live="polite">{i.dato === null ? p.ayuda : i.fila ? <><b>{ritmoDicho(d.id, d.medida!, i.dato, min)}</b>{d.medida === 'w' ? 'Listo: es lo más exacto.' : 'Tu ritmo promedio.'}</>
          : !min || !i.dato ? 'Completá los dos números.' : d.medida === 'w' ? 'Ese número no parece posible. ¿Lo revisás?' : d.id === 'caminar' && ritmoDe('km', i.dato, min) <= 24 ? 'A esa velocidad ya es correr. Revisá los números o cargala como Correr.' : 'Esa distancia no entra en ese tiempo. ¿Revisás los dos números?'}</p>
      </div></>}
    {i.dato === null && i.opciones.length > 1 && <><h3>{p ? p.sin : '¿Cómo fue?'}</h3>
      <Elegir etiqueta="Cómo fue" clase="como-fue" valor={i.id} cambiar={i.setId} opciones={i.opciones.map(o => ({ id: o.id, nombre: o.texto, ayuda: o.detalle ?? undefined }))} /></>}
  </>
}
