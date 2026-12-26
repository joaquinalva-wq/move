import { useEffect, useState } from 'react'
import { ArrowLeft, Copy, Printer, Share2, Tv } from 'lucide-react'
import { useDatos } from '../datos'
import { useYo } from '../Adentro'
import { A, enlace } from '../ruta'
import { Boton, compartir, copiar, Esperando, Fallo, fecha, fmt, horas, Marca, Vacio } from '../comunes'
import { Cuadro } from '../Figura'
import { Qr } from './Celebracion'

interface Semana { inicio: string; personas: number; activas: number; promedio: number | null; llegan: number | null }
interface TPanel { id: string; nombre: string; codigo: string; tipo: 'grupo' | 'empresa' | 'colegio'; creado: string; hoy: string; minimo: number; personas: number; activas: number; semanas: Semana[]; deportes: { nombre: string; pose: string; minutos: number; personas: number }[]; dias: number[] | null }
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'], LARGOS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
const corta = (d: string) => fecha(d, { day: 'numeric', month: 'numeric' })
const lista = (l: string[]) => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l.at(-1) : l[0]

/** Manda a imprimir una sola de las dos hojas: el informe o el afiche. */
function imprimir(que: 'informe' | 'afiche') {
  const r = document.documentElement
  r.dataset.imprime = que
  addEventListener('afterprint', () => { delete r.dataset.imprime }, { once: true })
  print()
}
/** El mensaje listo para mandar por mail o por el canal del lugar. Dice qué ven los demás, porque es lo primero que se pregunta. */
const mensaje = (d: TPanel, url: string) => `Hola. Abrimos «${d.nombre}» en MOVE para movernos más y hacerlo entre todos.

Entrás desde este enlace y creás tu cuenta con tu mail:
${url}

Después cargás lo que hacés: caminar, bailar o andar en bici también cuenta. Es gratis y no hay que instalar nada.

Participar es voluntario. Elegís un alias, y el grupo ve ese alias, tus calorías y las actividades que cargues. Tu mail y tu peso no los ve nadie.${d.tipo === 'colegio' ? '\n\nSi tenés menos de 18 años, pedile permiso a la persona adulta que te cuida.' : ''}`

/** Para quien creó el grupo: cómo viene, para mostrar y para sumar gente. Solo totales, nunca una persona. */
export function Panel({ id }: { id: string }) {
  const nuevo = (useYo().base ?? 0) >= 9, { datos: d, error, recargar } = useDatos<TPanel>(nuevo ? 'panel_grupo' : null, { p_grupo: id })
  useEffect(() => () => { delete document.documentElement.dataset.imprime }, [])
  if (!nuevo) return <Vacio pose="caminar" titulo="El panel está por llegar"><p>Falta una actualización de la base para que funcione.</p><A className="b" href={'/grupo/' + id}>Volver al grupo</A></Vacio>
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const url = enlace('i=' + d.codigo), hoy = d.semanas.at(-1), antes = d.semanas.at(-2), pocas = d.personas < d.minimo
  return <>
    <div className="ancho-app panel">
      <header className="panel-cabeza"><p className="solo-papel"><Marca /><span>Informe del {fecha(d.hoy, { day: 'numeric', month: 'long', year: 'numeric' })}</span></p>
        <A href={"/grupo/" + d.id} className="b b-texto panel-volver"><ArrowLeft />Volver al grupo</A>
        <h1>{d.nombre}</h1><p className="frase">{resumen(d, hoy, antes)}</p>
        <div className="fila"><A href={'/tv/' + d.id} className="b"><Tv />Mostrar en pantalla grande</A>{!pocas && <Boton tipo="suave" onClick={() => imprimir('informe')}><Printer />Imprimir informe</Boton>}</div></header>
      {pocas && <Sumar d={d} url={url} />}
      {hoy && !pocas && <>
        <section><h2>Esta semana</h2><dl className="numeros">
          <div><dt>se movieron, de {fmt(hoy.personas)}</dt><dd>{fmt(hoy.activas)}</dd></div>
          {hoy.promedio !== null && <div><dt>por persona que se movió</dt><dd>{horas(hoy.promedio)}</dd></div>}
          {hoy.llegan !== null && <div><dt>{hoy.llegan === 1 ? 'llegó' : 'llegaron'} a 150 minutos</dt><dd>{fmt(hoy.llegan)}</dd></div>}
          <div><dt>{d.personas === 1 ? 'persona' : 'personas'} en el grupo</dt><dd>{fmt(d.personas)}</dd></div></dl>
          <p className="nota">La semana va de lunes a domingo y todavía no terminó. 150 minutos moderados, o la mitad si son intensos, es lo que recomienda la OMS para adultos.</p></section>
        <Participacion s={d.semanas} />
        {d.deportes.length > 0 && <section className="panel-deportes"><h2>Qué eligen para moverse</h2><ul>{d.deportes.map(x => <li key={x.nombre}><Cuadro pose={x.pose} /><span><b>{x.nombre}</b><small>{fmt(x.personas)} personas, {horas(x.minutos)}</small><i style={{ '--v': x.personas / d.deportes[0].personas } as any} /></span></li>)}</ul>
          <p className="nota">Últimas cuatro semanas. Aparecen las actividades que hicieron {d.minimo} personas o más.</p></section>}
        {d.dias && <Dias v={d.dias} />}
        <p className="nota panel-aviso">Ves totales del grupo, nunca lo de una persona. Un promedio o una actividad solo aparece si sale de {d.minimo} personas o más. Son datos que cada persona cargó por su cuenta: sirven para acompañar, no para evaluar a nadie.</p>
      </>}
      {!pocas && <Sumar d={d} url={url} />}
    </div>
    <Afiche d={d} url={url} />
  </>
}
function resumen(d: TPanel, hoy?: Semana, antes?: Semana) {
  if (d.personas < d.minimo) return `${d.personas === 1 ? 'Por ahora estás vos.' : `Ya son ${fmt(d.personas)}.`} Con ${d.minimo} personas empiezan a verse los totales, así nadie queda señalado.`
  if (!hoy?.activas) return 'Esta semana todavía nadie cargó una actividad.'
  const va = `Esta semana ${hoy.activas === 1 ? 'se movió 1 persona' : `se movieron ${fmt(hoy.activas)} personas`} de ${fmt(hoy.personas)}.`
  return antes ? `${va} La anterior ${antes.activas === 1 ? 'fue 1' : `fueron ${fmt(antes.activas)}`} de ${fmt(antes.personas)}.` : va
}
/** Una columna por semana: la barra entera es el grupo y lo lleno, quienes se movieron. */
function Participacion({ s }: { s: Semana[] }) {
  const [tabla, setTabla] = useState(false), max = Math.max(...s.map(x => x.personas))
  return <section className="panel-semanas"><div className="titulo"><h2>Cuántos se movieron, semana a semana</h2></div>
    <ol aria-label="Personas que se movieron cada semana">{s.map((x, i) => <li key={x.inicio} title={`Semana del ${corta(x.inicio)}: ${x.activas} de ${x.personas}`}><b>{fmt(x.activas)}<small> de {fmt(x.personas)}</small></b>
      <span style={{ '--t': x.personas / max } as any}><i style={{ '--v': x.personas ? x.activas / x.personas : 0, '--i': i } as any} /></span><small>{i === s.length - 1 ? 'Esta' : corta(x.inicio)}</small></li>)}</ol>
    <p className="nota">La columna gris es todo el grupo; la parte negra, quienes cargaron al menos una actividad. Cada persona cuenta desde la semana en que se sumó.</p>
    <Boton tipo="texto" className="no-papel" aria-expanded={tabla} onClick={() => setTabla(!tabla)}>{tabla ? 'Ocultar los números' : 'Ver los números en una tabla'}</Boton>
    <div className={'tabla-ancha' + (tabla ? '' : ' cerrada')}><table><thead><tr><th scope="col">Semana del</th><th scope="col">En el grupo</th><th scope="col">Se movieron</th><th scope="col">Promedio</th><th scope="col">Llegaron a 150 min</th></tr></thead>
      <tbody>{s.map(x => <tr key={x.inicio}><th scope="row">{corta(x.inicio)}</th><td>{fmt(x.personas)}</td><td>{fmt(x.activas)}</td><td>{x.promedio === null ? 'Pocos datos' : horas(x.promedio)}</td><td>{x.llegan === null ? 'Pocos datos' : fmt(x.llegan)}</td></tr>)}</tbody></table></div>
  </section>
}
function Dias({ v }: { v: number[] }) {
  const max = Math.max(1, ...v), mejores = v.flatMap((x, i) => x === max ? [LARGOS[i]] : [])
  return <section className="panel-dias"><h2>El día fuerte es el {lista(mejores)}</h2><ol>{v.map((x, i) => <li key={i} className={x === max ? 'si' : ''} title={horas(x)}><b>{x >= 60 ? `${fmt(Math.round(x / 60))} h` : `${fmt(x)} min`}</b><span><i style={{ '--v': x / max, '--i': i } as any} /></span><small><abbr title={LARGOS[i]}>{DIAS[i]}</abbr></small></li>)}</ol>
    <p className="nota">Tiempo sumado entre todos en las últimas cuatro semanas. Si van a proponer algo juntos, ese día ya tienen la costumbre.</p></section>
}
function Sumar({ d, url }: { d: TPanel; url: string }) {
  const texto = mensaje(d, url)
  return <section className="panel-sumar no-papel"><h2>Sumá a toda tu gente</h2><p>Un solo enlace sirve para todos. Mandalo por donde ya se comunican o pegá el afiche en un lugar de paso.</p>
    <div><div className="panel-qr"><Qr texto={url} /><p className="codigo-grande">{d.codigo}</p></div>
      <div className="panel-texto"><h3>Mensaje listo para mandar</h3><blockquote>{texto}</blockquote>
        <div className="fila"><Boton hacer={() => copiar(texto)}><Copy />Copiar mensaje</Boton><Boton tipo="suave" hacer={() => compartir(`Sumate a «${d.nombre}» en MOVE:`, url)}><Share2 />Mandar enlace</Boton><Boton tipo="suave" onClick={() => imprimir('afiche')}><Printer />Imprimir afiche</Boton></div></div></div>
  </section>
}
/** Hoja A4 para la pared. Solo existe en papel. */
function Afiche({ d, url }: { d: TPanel; url: string }) {
  return <article className="afiche" aria-hidden="true"><header><Marca /></header>
    <h1>{d.nombre} se mueve. Sumate.</h1>
    <div><ol><li>Apuntá la cámara del celular al código.</li><li>Creá tu cuenta con tu mail.</li><li>Cargá lo que te movés. Caminar cuenta.</li></ol><Cuadro pose="correr" ropa="naranja" /></div>
    <footer><Qr texto={url} /><p>Gratis y sin instalar nada.<br />Si no podés leer el código, entrá a <b>{(location.host + import.meta.env.BASE_URL).replace(/\/$/, '')}</b> y poné <b>{d.codigo}</b> en la sección Grupos.</p></footer></article>
}
