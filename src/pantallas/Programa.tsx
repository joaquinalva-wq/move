import { useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { hacer, useDatos } from '../datos'
import { useYo } from '../Adentro'
import { A } from '../ruta'
import { avisar, Boton, Confirmar, Elegir, Esperando, Fallo, fecha, fmt, horas, plural, Vacio } from '../comunes'
import { Cuadro, Figura } from '../Figura'
import { FUENTES } from '../salud'

interface Etapa { inicio: string; minutos: number; fuerza: number; hechos: number; dias_fuerza: number; dias: number }
/** `semana`: 0 si todavía no arrancó, 1 a 4 mientras corre y 5 cuando terminó. */
export interface TPrograma { inicio: string; dias: number; semana: number; hace: number; semanas: Etapa[] }
interface Datos { hoy: string; programa: TPrograma | null; propuesta: { viene: number; inicio: string; minutos: number[]; fuerza: number[] } }
/** Cuánto por salida, redondeado a cinco para que sea fácil de recordar. */
export const porSalida = (minutos: number, dias: number) => Math.max(10, Math.ceil(minutos / dias / 5) * 5)
const desde = (inicio: string, hoy: string) => inicio <= hoy ? 'esta semana' : 'el ' + fecha(inicio, { weekday: 'long', day: 'numeric', month: 'long' })

export default function Programa() {
  const listo = (useYo().base ?? 0) >= 9, { datos: d, error, recargar } = useDatos<Datos>(listo ? 'programa' : null), [otro, setOtro] = useState(false)
  if (!listo) return <Vacio pose="trepar" titulo="Falta poco"><p>El plan de cuatro semanas llega con la próxima actualización de MOVE.</p><A href="/inicio" className="b">Volver al inicio</A></Vacio>
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const p = d.programa, s = p?.semana ?? 0
  if (p && !otro) return s > 4 ? <Final d={d} p={p} seguir={() => setOtro(true)} /> : <EnMarcha d={d} p={p} />
  return <Armar d={d} volver={p ? () => setOtro(false) : undefined} />
}

/** Cuatro escalones con el atleta subiendo: cada uno mide lo que pide esa semana y se llena con lo que se hizo. */
function Escalera({ semanas, actual }: { semanas: (Pick<Etapa, 'minutos'> & Partial<Etapa>)[]; actual: number }) {
  const max = Math.max(...semanas.map(x => x.minutos))
  return <ol className="escalera">{semanas.map((x, i) => {
    const n = i + 1, hechos = x.hechos ?? 0, si = hechos >= x.minutos, aca = n === Math.min(4, Math.max(1, actual))
    return <li key={i} className={(aca ? 'aca' : '') + (si ? ' si' : '')} style={{ '--h': x.minutos / max, '--v': Math.min(1, hechos / x.minutos), '--i': i } as any}>
      {aca ? <Figura pose="trepar" /> : <Cuadro pose="trepar" i={i * 5} className={n < actual ? '' : 'apagado'} />}
      <div><i /><b>{x.minutos}</b></div>
      <small>{si && <Check />}Semana {n}<span className="solo-lector">: {x.minutos} minutos{x.hechos !== undefined && `, hiciste ${hechos}`}</span></small>
    </li>
  })}</ol>
}

function Armar({ d, volver }: { d: Datos; volver?: () => void }) {
  const [dias, setDias] = useState(3), q = d.propuesta, tope = q.minutos[3]
  const dice = !q.viene ? 'Empezamos despacio y subimos un poco cada semana.' : q.viene < 150 ? `Venís haciendo unos ${fmt(q.viene)} minutos por semana. Desde ahí, un poco más cada vez.` : q.viene < 300 ? `Ya hacés unos ${fmt(q.viene)} minutos por semana, más de lo que recomienda la OMS. Vamos por un poco más.` : `Hacés unos ${fmt(q.viene)} minutos por semana. El plan es sostenerlo.`
  return <div className="ancho-app programa">
    <header><h1>Tu plan de 4 semanas</h1><p className="frase">{dice}</p></header>
    <Escalera semanas={q.minutos.map(minutos => ({ minutos }))} actual={1} />
    <p className="nota">Minutos moderados por semana. Los intensos valen doble.</p>
    <div className="dos">
      <section><h2>¿Cuántos días podés?</h2>
        <Elegir etiqueta="Días por semana" clase="cinco" valor={dias} cambiar={setDias} opciones={[2, 3, 4, 5, 6].map(id => ({ id, nombre: id }))} />
        <ul className="programa-dias">{q.minutos.map((m, i) => <li key={i}><b>Semana {i + 1}</b><span>{dias} días de {porSalida(m, dias)} min</span><small>y {plural(q.fuerza[i], 'día', 'días')} de fuerza</small></li>)}</ul>
        <Boton tipo="xp" className="b-grande" hacer={async () => { await hacer('empezar_programa', { p_dias: dias }); avisar(q.inicio <= d.hoy ? 'Tu plan empezó. A moverse.' : `Tu plan arranca ${desde(q.inicio, d.hoy)}.`); volver?.(); scrollTo({ top: 0 }) }}>Empezar {desde(q.inicio, d.hoy).replace(/ de .*/, '')}<ArrowRight /></Boton>
        {volver && <Boton tipo="texto" onClick={volver}>Dejar el que tengo</Boton>}
      </section>
      <Reglas tope={tope} />
    </div>
  </div>
}

function EnMarcha({ d, p }: { d: Datos; p: TPrograma }) {
  const [fuera, setFuera] = useState(false), espera = p.semana === 0, x = p.semanas[Math.max(1, p.semana) - 1], falta = Math.max(0, x.minutos - x.hechos), quedan = Math.max(1, p.dias - x.dias), f = Math.max(0, x.fuerza - x.dias_fuerza)
  return <div className="ancho-app programa">
    <header><h1>{espera ? 'Tu plan está listo' : `Semana ${p.semana} de 4`}</h1>
      <p className="frase">{espera ? `Arranca ${desde(p.inicio, d.hoy)}. Lo que hagas antes suma igual a tus calorías.` : falta ? `Vas ${fmt(x.hechos)} de ${x.minutos} minutos.` : `Llegaste a los ${x.minutos} minutos de esta semana.`}</p></header>
    <Escalera semanas={p.semanas} actual={p.semana} />
    <p className="nota">Minutos moderados por semana. Los intensos valen doble.</p>
    <div className="dos">
      <section><h2>{espera ? 'La primera semana' : falta || f ? 'Lo que falta esta semana' : 'Semana completa'}</h2>
        <ul className="programa-falta">
          <li className={falta ? '' : 'si'}><b>{espera ? `${p.dias} días de ${porSalida(x.minutos, p.dias)} min` : falta ? `${plural(quedan, 'día', 'días')} de ${porSalida(falta, quedan)} min` : horas(x.hechos)}</b><span>{espera ? 'Caminar rápido, bici, nadar, bailar: lo que te haga respirar más fuerte.' : falta ? `Llevás ${plural(x.dias, 'día', 'días')} en movimiento de los ${p.dias} que elegiste.` : <><Check />Minutos completos</>}</span></li>
          <li className={f ? '' : 'si'}><b>{f ? `${plural(f, 'día', 'días')} de fuerza` : 'Fuerza'}</b><span>{f ? 'Pesas, funcional o ejercicios con tu propio cuerpo. Puede ser el mismo día.' : <><Check />Fuerza completa</>}</span></li>
        </ul>
        <A href="/cargar" className="b b-xp b-grande">Cargar actividad<ArrowRight /></A>
        <Boton tipo="texto" onClick={() => setFuera(true)}>Dejar este plan</Boton>
      </section>
      <Reglas tope={p.semanas[3].minutos} />
    </div>
    {fuera && <Confirmar titulo="¿Dejar este plan?" texto="Tus actividades y tus calorías quedan como están. Podés armar otro cuando quieras." si="Dejar el plan" alCerrar={() => setFuera(false)} hacer={async () => { await hacer('dejar_programa'); avisar('Listo, dejaste el plan') }} />}
  </div>
}

function Final({ d, p, seguir }: { d: Datos; p: TPrograma; seguir: () => void }) {
  const n = p.semanas.filter(x => x.hechos >= x.minutos).length, total = p.semanas.reduce((a, x) => a + x.hechos, 0), q = d.propuesta
  return <div className="ancho-app programa">
    <header><h1>{n === 4 ? 'Las cuatro, completas' : 'Terminaste tus 4 semanas'}</h1>
      <p className="frase">{total > 0 && <>Sumaste {fmt(total)} minutos moderados{n > 0 && n < 4 && ` y llegaste en ${plural(n, 'semana', 'semanas')}`}. </>}{q.viene > 0 && `Hoy hacés unos ${fmt(q.viene)} minutos por semana.`}</p></header>
    <Escalera semanas={p.semanas} actual={4} />
    <div className="dos">
      <section><h2>El que sigue</h2><p>{q.minutos[3] > q.minutos[0] ? `Va de ${q.minutos[0]} a ${q.minutos[3]} minutos, calculado con lo que hiciste de verdad.` : `Sostener ${q.minutos[3]} minutos por semana.`}</p>
        <Boton tipo="xp" className="b-grande" onClick={() => { seguir(); scrollTo({ top: 0 }) }}>Armar el que sigue<ArrowRight /></Boton></section>
      <Reglas tope={q.minutos[3]} />
    </div>
  </div>
}

const Reglas = ({ tope }: { tope: number }) => <section className="programa-reglas"><h2>Cómo funciona</h2>
  <ul>
    <li><b>Se arma con lo tuyo.</b> Mira tus últimas cuatro semanas y sube de a poco. Ese ritmo es un criterio de MOVE, pensado para que sea fácil de sostener.</li>
    <li><b>Si una semana no llegás, no pasa nada.</b> Lo que faltó no se acumula ni te quita nada.</li>
    <li><b>{tope > 150 ? 'Más de 150 minutos.' : 'La meta son 150 minutos.'}</b> La OMS recomienda a los adultos entre 150 y 300 minutos moderados por semana, o la mitad si son intensos, y fuerza dos días o más. <a href={FUENTES.oms.url} target="_blank" rel="noreferrer">{FUENTES.oms.cita}</a></li>
    <li><b>Si tenés una condición de salud</b> o hace mucho que no te movés, hablalo antes con tu médico.</li>
  </ul></section>
