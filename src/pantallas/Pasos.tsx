import { useState } from 'react'
import { ArrowRight, Check, Footprints } from 'lucide-react'
import { useYo } from '../Adentro'
import { hacer, useDatos } from '../datos'
import { avisar, Boton, cuando, Desplegable, Esperando, Fallo, fecha, fmt, sumarDias, Vacio } from '../comunes'
import { Figura } from '../Figura'
import { Columnas } from '../graficos'
import { A } from '../ruta'
import { FUENTES, PASOS, REFERENCIA } from '../salud'

export interface DatosPasos { hoy: string; dias: { fecha: string; pasos: number; estimado: boolean }[]; semana: number; antes: number; promedio: number; mejor: { fecha: string; pasos: number } | null; total: number }
export const usePasos = () => useDatos<DatosPasos>((useYo().base ?? 0) >= 12 ? 'mis_pasos' : null)

/** Las últimas cuatro semanas, día por día. */
export const PasosPorDia = ({ d, dias = 28 }: { d: DatosPasos; dias?: number }) => <Columnas tono="cielo" un="pasos" vacio="Sin pasos" guia={{ valor: REFERENCIA, nombre: fmt(REFERENCIA) }}
  l={d.dias.slice(-dias).map((x, i, t) => ({ id: x.fecha, valor: x.pasos, suave: x.estimado, titulo: cuando(x.fecha, d.hoy), nota: x.pasos > 0 && x.estimado ? 'estimados por lo que cargaste' : undefined, eje: (t.length - 1 - i) % 7 === 0 ? (x.fecha === d.hoy ? 'hoy' : fecha(x.fecha, { day: 'numeric', month: 'numeric' })) : undefined }))} />

export default function Pasos() {
  const doce = (useYo().base ?? 0) >= 12, { datos: d, error, recargar } = usePasos()
  if (!doce) return <Vacio pose="caminar" titulo="Los pasos llegan pronto"><p>Falta una actualización. Mientras tanto, tus caminatas ya suman calorías.</p><A className="b" href="/cargar">Cargar una caminata</A></Vacio>
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const hoy = d.dias[d.dias.length - 1], dif = d.semana - d.antes, con = d.dias.filter(x => x.pasos > 0).length
  return <div className="ancho-app pasos">
    <header className="pasos-tapa"><div><h1>Tus pasos</h1><p className="pasos-hoy"><b>{fmt(hoy.pasos)}</b> hoy{hoy.pasos > 0 && hoy.estimado && ', estimados'}</p>
      <span className="tira" role="img" aria-label={`${fmt(hoy.pasos)} de ${fmt(REFERENCIA)} pasos`}><i style={{ '--v': Math.min(1, hoy.pasos / REFERENCIA) } as any} /></span>
      <p>{hoy.pasos >= REFERENCIA ? `Pasaste los ${fmt(REFERENCIA)} de referencia.` : !hoy.pasos ? `La referencia son ${fmt(REFERENCIA)} por día.` : `Te faltan ${fmt(REFERENCIA - hoy.pasos)} para los ${fmt(REFERENCIA)} de referencia.`}</p></div><Figura pose="caminar" sobre="celeste" rastro={2} /></header>
    <Anotar d={d} key={hoy.pasos} />
    <section><h2>Tus últimas cuatro semanas</h2>
      {con ? <><PasosPorDia d={d} /><dl className="numeros"><div><dt>Estos 7 días{d.antes > 0 && dif !== 0 && `, ${dif > 0 ? '+' : ''}${fmt(dif)} contra los 7 anteriores`}</dt><dd>{fmt(d.semana)}</dd></div><div><dt>Por día, en promedio</dt><dd>{fmt(d.promedio)}</dd></div>{d.mejor && <div><dt>Tu mejor día, {fecha(d.mejor.fecha, { day: 'numeric', month: 'long' })}</dt><dd>{fmt(d.mejor.pasos)}</dd></div>}<div><dt>En total</dt><dd>{fmt(d.total)}</dd></div></dl></>
        : <p>Todavía no hay pasos. Anotá los de hoy, o cargá una caminata y los estimamos.</p>}</section>
    <div className="desplegables">
      <Desplegable id="pasos-salud" titulo={`¿Por qué ${fmt(REFERENCIA)}?`} dato="Lo que dice el estudio más grande">
        <p>Al comparar a adultos que caminan unos {fmt(REFERENCIA)} pasos por día con los que caminan 2.000, los primeros tuvieron menos:</p>
        <ul className="salud-barras">{PASOS.map(x => <li className="baja" key={x.que}><span>{x.que}</span><b>{x.menos}<small> % menos</small></b><div><i style={{ '--v': x.menos / 50 } as any} /></div></li>)}</ul>
        <p className="nota">Son promedios de grupos grandes de personas: no predicen lo que le va a pasar a una. Si hoy caminás 3.000, llegar a 4.000 ya es un avance. <a href={FUENTES.pasos.url} target="_blank" rel="noreferrer">{FUENTES.pasos.cita}</a></p></Desplegable>
      <Desplegable id="pasos-como" titulo="¿De dónde salen?" dato="Los que anotás, o una estimación">
        <p>El celular no le deja leer su contador a una página web, así que hay dos caminos:</p>
        <ul className="puntos"><li><b>Los anotás vos.</b> Mirá el número en Salud (iPhone), en Google Fit o Samsung Health (Android) o en tu reloj.</li>
          <li><b>Los estimamos.</b> Si ese día cargaste caminatas o trotes, contamos 100 pasos por minuto al caminar y 130 al correr. Aparecen con rayas, y lo que anotás los reemplaza.</li></ul>
        <p className="nota">Los pasos son un dato más: no suman calorías, porque la caminata ya las suma cuando la cargás. <a href={FUENTES.cadencia.url} target="_blank" rel="noreferrer">{FUENTES.cadencia.cita}</a></p></Desplegable>
    </div>
    <A href="/cargar" className="b b-suave" style={{ justifySelf: "start" }}>Cargar una caminata<ArrowRight /></A>
  </div>
}
function Anotar({ d }: { d: DatosPasos }) {
  const [dia, setDia] = useState(d.hoy), de = (f: string) => { const x = d.dias.find(y => y.fecha === f); return x && x.pasos > 0 && !x.estimado ? String(x.pasos) : '' }, [n, setN] = useState(() => de(d.hoy)), ayer = sumarDias(d.hoy, -1), v = Number(n), antes = de(dia)
  return <form className="anotar" onSubmit={e => e.preventDefault()}><label className="campo"><span>¿Cuántos pasos diste?</span><input inputMode="numeric" autoComplete="off" placeholder="6500" maxLength={6} value={n} onChange={e => setN(e.target.value.replace(/\D/g, ''))} /></label>
    <label className="campo"><span>¿Qué día?</span><input type="date" max={d.hoy} min={d.dias[0].fecha} value={dia} onChange={e => { if (e.target.value) { setDia(e.target.value); setN(de(e.target.value)) } }} /></label>
    <Boton type="submit" falta={v > 100000 ? 'Son demasiados pasos para un día. Revisá el número.' : !n && !antes ? 'Escribí cuántos pasos hiciste.' : n === antes && 'Esos pasos ya están anotados.'} hacer={async () => { await hacer('cargar_pasos', { p_fecha: dia, p_pasos: v }); avisar(v ? `${fmt(v)} pasos anotados` : 'Pasos borrados') }}>{n || !antes ? <><Footprints />Anotar</> : <><Check />Borrar</>}</Boton>
    {dia === d.hoy && !de(ayer) && <Boton tipo="texto" onClick={() => { setDia(ayer); setN('') }}>Anotar los de ayer</Boton>}</form>
}
