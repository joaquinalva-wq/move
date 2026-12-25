import { useEffect, useRef, useState } from 'react'
import { A } from '../ruta'
import { Elegir, guardado, Marca, useContado } from '../comunes'
import { Figura } from '../Figura'
import { BEBIDAS, DOSIS, FUENTES, PARTES_PLATO, PASOS, PROTEINAS } from '../salud'
import { Pie } from './Pie'

const Fuente = ({ f }: { f: (keyof typeof FUENTES)[] }) => <p className="nota fuente">{f.map(x => <span key={x}><a href={FUENTES[x].url} target="_blank" rel="noreferrer">{FUENTES[x].cita}</a></span>)}</p>

/** Pasa a verdadero la primera vez que el gráfico aparece en pantalla: recién ahí crecen las barras. */
function useVisto<T extends HTMLElement>() {
  const ref = useRef<T>(null), [visto, setVisto] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisto(true); o.disconnect() } }, { threshold: 0.25 })
    o.observe(ref.current!)
    return () => o.disconnect()
  }, [])
  return { ref, clase: visto ? ' visto' : '' }
}

/** Curva que pasa por todos los datos sin inventar subidas ni bajadas (interpolación monótona de Fritsch y Carlson). */
function curva(xs: number[], ys: number[]) {
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]))
  const m = xs.map((_, i) => i === 0 ? d[0] : i === d.length ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]))
  return (x: number) => {
    const i = Math.min(d.length - 1, Math.max(0, xs.findIndex(v => v >= x) - 1)), h = xs[i + 1] - xs[i], t = (x - xs[i]) / h
    return ys[i] * (1 + 2 * t) * (1 - t) ** 2 + h * m[i] * t * (1 - t) ** 2 + ys[i + 1] * t * t * (3 - 2 * t) + h * m[i + 1] * t * t * (t - 1)
  }
}
const SERIES = [{ id: 'total', nombre: 'Por cualquier causa' }, { id: 'cardio', nombre: 'Del corazón' }, { id: 'cancer', nombre: 'Por cáncer' }] as const
const TOPE = 40, X = DOSIS.map(d => d.minutos)
function Curva() {
  const [serie, setSerie] = useState<'total' | 'cardio' | 'cancer'>('total'), [i, setI] = useState(1), q = DOSIS[i]
  const minuto = useContado(q.minutos, 800), f = curva(X, DOSIS.map(d => d[serie]))
  const trazo = Array.from({ length: 61 }, (_, k) => `${k ? 'L' : 'M'}${(k * 300) / 60} ${(TOPE - f(k * 5)).toFixed(2)}`).join('')
  const dicho = ['Punto de partida: quienes no hacen actividad en su tiempo libre.', 'Con 75 minutos por semana, once por día, ya aparece la mayor parte de la diferencia.', 'Es lo que recomienda la OMS como mínimo: 150 minutos.', 'El doble suma un poco más. Después de acá, la diferencia es chica y menos segura.'][i]
  return <section className="s-curva"><div className="ancho">
    <div className="s-texto"><h2>Los primeros minutos son los que más rinden</h2>
      <p>Cuántas muertes menos hubo entre quienes se mueven, comparados con quienes no hacen actividad.</p>
      <Elegir etiqueta="Muertes" valor={serie} cambiar={setSerie} opciones={SERIES.map(s => ({ ...s }))} />
    </div>
    <figure className="s-grafico">
      <p className="s-dato" aria-live="polite">{q[serie] ? <><b>{q[serie]} %</b> menos muertes con {q.minutos} minutos por semana</> : <><b>0</b> minutos: con esto se compara todo</>}</p>
      <div className="s-lienzo">
        {[10, 20, 30].map(v => <i className="s-guia" key={v} style={{ bottom: `${(v / TOPE) * 100}%` }}><small>{v} %</small></i>)}
        <svg viewBox={`0 0 300 ${TOPE}`} preserveAspectRatio="none" role="img" aria-label={`Diferencia en muertes según los minutos semanales: ${DOSIS.map(d => `${d.minutos} minutos, ${d[serie]} %`).join('; ')}`}>
          <path className="s-area" d={`${trazo}L300 ${TOPE}L0 ${TOPE}Z`} /><path className="s-linea" d={trazo} /></svg>
        {DOSIS.map((d, k) => <button key={k} tabIndex={-1} aria-hidden="true" title={`${d.minutos} minutos: ${d[serie]} % menos`} className={'s-punto' + (k === i ? ' si' : '')} style={{ left: `${(d.minutos / 300) * 100}%`, bottom: `${(d[serie] / TOPE) * 100}%` }} onClick={() => setI(k)} />)}
        <span className="s-corre" style={{ left: `${(minuto / 300) * 100}%`, bottom: `${(f(minuto) / TOPE) * 100}%` }}><Figura pose={i === 0 ? 'yoga' : i === 1 ? 'caminar' : 'correr'} ritmo={[0.4, 0.8, 1, 1.4][i]} /></span>
      </div>
      <Elegir etiqueta="Minutos por semana, a ritmo de caminata rápida" clase="s-minutos" valor={i} cambiar={setI} opciones={DOSIS.map((d, k) => ({ id: k, nombre: String(d.minutos) }))} />
      <p className="s-unidad">minutos por semana, a ritmo de caminata rápida</p>
      <figcaption>{dicho}</figcaption>
    </figure>
    <div className="s-pie"><p className="nota">{FUENTES.garcia.muestra}. Los círculos son los datos; la línea los une. Son promedios de poblaciones: muestran una relación, no predicen lo que le va a pasar a una persona.</p><Fuente f={['garcia']} /></div>
  </div></section>
}
function Pasos() {
  const { ref, clase } = useVisto<HTMLDivElement>()
  return <section className="s-pasos"><div className="ancho">
    <div className="s-texto"><h2>Siete mil pasos ya hacen mucho</h2><p>No hace falta llegar a diez mil. Así se ven quienes caminan 7.000 pasos por día al lado de quienes caminan 2.000. Son alrededor de una hora repartida: ir a comprar, bajar una parada antes, pasear al perro.</p><Fuente f={['pasos']} /></div>
    <div ref={ref} className={'s-barras' + clase}>{PASOS.map(p => <div key={p.que}><span>{p.que}</span><b>{p.menos} % menos</b><i style={{ '--v': p.menos / 50 } as any} /></div>)}</div>
  </div></section>
}
function DosClaves() {
  return <section className="s-claves" data-c="rosa"><div className="ancho">
    <div><Figura pose="fuerza" ritmo={0.8} /><h2>Dos veces por semana, fuerza</h2><p>Sentadillas, flexiones, bolsas del súper: todo lo que cueste. Quienes hacen algo de fuerza tuvieron entre 10 y 17 % menos muertes, enfermedad cardiovascular, diabetes y cáncer. Lo mejor se vio con 30 a 60 minutos por semana en total.</p><Fuente f={['momma']} /></div>
    <div><Figura pose="caminar" ritmo={0.9} /><h2>Cada tanto, cortá la silla</h2><p>Levantarse a caminar unos minutos mientras trabajás o estudiás baja el azúcar en sangre después de comer, más que quedarse parado. Buen momento para ir a buscar agua.</p><Fuente f={['sentado']} /></div>
  </div></section>
}
/** Sector de círculo, de `a` a `b` (vueltas, desde arriba). */
const sector = (a: number, b: number, r: number) => { const p = (t: number) => `${(100 + r * Math.sin(t * 2 * Math.PI)).toFixed(1)} ${(100 - r * Math.cos(t * 2 * Math.PI)).toFixed(1)}`; return `M100 100L${p(a)}A${r} ${r} 0 0 1 ${p(b)}Z` }
const CORTES = [[0.5, 1], [0, 0.25], [0.25, 0.5]] as const
function PlatoVivo() {
  const [k, setK] = useState(0), p = PARTES_PLATO[k]
  return <section className="s-plato" data-c="celeste"><div className="ancho">
    <div className="s-texto"><h2>Moverse y comer bien van juntos</h2><p>En un seguimiento de {FUENTES.ding.muestra}, les fue mejor a quienes hacían las dos cosas. Ni el deporte compensó una mala alimentación, ni al revés.</p><Fuente f={['ding']} /></div>
    <div className="s-mesa">
      <svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="99" className="s-loza" /><circle cx="100" cy="100" r="84" className="s-fondo" />
        {PARTES_PLATO.map((x, j) => <path key={x.id} className={`s-porcion ${x.id}${j === k ? ' si' : ''}`} d={sector(CORTES[j][0], CORTES[j][1], 78)} onClick={() => setK(j)} style={{ '--dx': [-1, 0.7, 0.7][j], '--dy': [0, -0.7, 0.7][j] } as any} />)}
        <g className="s-comida"><circle cx="52" cy="70" r="13" fill="#E8412B" /><circle cx="78" cy="54" r="9" fill="#E8412B" /><path d="M34 112q18-22 42-8-16 22-42 8Z" fill="#8FDDB6" /><path d="M48 142q24-16 40 4-22 14-40-4Z" fill="#8FDDB6" /><path d="M66 92l22-9 3 8-22 8Z" fill="#FF9A3D" />
          <ellipse cx="128" cy="62" rx="12" ry="4.5" fill="#FFF4D0" /><ellipse cx="146" cy="76" rx="12" ry="4.5" fill="#FFF4D0" transform="rotate(30 146 76)" /><ellipse cx="122" cy="82" rx="12" ry="4.5" fill="#FFF4D0" transform="rotate(-20 122 82)" />
          <circle cx="126" cy="128" r="15" fill="#F3F5FA" /><circle cx="128" cy="127" r="7" fill="#FFC21A" /><circle cx="152" cy="122" r="5" fill="#17123B" /><circle cx="146" cy="136" r="5" fill="#17123B" /><circle cx="133" cy="152" r="5" fill="#17123B" /></g></svg>
      <div><Elegir etiqueta="Tocá una parte del plato" valor={k} cambiar={setK} opciones={PARTES_PLATO.map((x, j) => ({ id: j, nombre: x.nombre }))} />
        <div className="s-parte" key={p.id} aria-live="polite"><h3>{p.parte}</h3><p>{p.ejemplos}</p><p>{p.suma}</p></div>
        <Fuente f={['gapa', 'harvard']} /></div>
    </div></div></section>
}
function Proteina() {
  const { ref, clase } = useVisto<HTMLDivElement>()
  return <section className="s-proteina"><div className="ancho">
    <div className="s-texto"><h2>Si entrenás, repartí la proteína</h2><p>Para quien hace ejercicio, entre 20 y 40 gramos por comida, cada tres o cuatro horas, ayudan a reparar y construir músculo. Se llega con comida común: no hacen falta batidos ni suplementos.</p>
      <p>Lo que comés en todo el día pesa más que el minuto exacto. Si comiste bien antes, no hay apuro por comer apenas terminás.</p><Fuente f={['proteina', 'momento', 'usda']} /></div>
    <div ref={ref} className={'s-prote' + clase}><p className="s-zona"><span>20 a 40 g por comida</span></p>
      {PROTEINAS.map(p => <div key={p.que}><span><b>{p.que}</b> <small>{p.porcion}</small></span><em>{p.g} g</em><i style={{ '--v': p.g / 40 } as any} className={p.g >= 20 ? 'llega' : ''} /></div>)}
      <p className="nota">¿No llegás con una sola cosa? Se suman: lentejas con huevo, o yogur con un puñado de frutos secos.</p></div>
  </div></section>
}
function Azucar() {
  const [id, setId] = useState('cola'), b = BEBIDAS.find(x => x.id === id)!
  return <section className="s-azucar" data-c="oro"><div className="ancho">
    <div className="s-texto"><h2>¿Cuánta azúcar te tomás?</h2><p>La OMS pone el techo en unas 12 cucharaditas de azúcares libres por día, y mejor si son 6. Buena parte entra por la bebida.</p>
      <Elegir etiqueta="Elegí qué tomás" valor={id} cambiar={setId} opciones={BEBIDAS.map(x => ({ id: x.id, nombre: x.nombre }))} /></div>
    <figure><div className="s-terrones" role="img" aria-label={`${b.c} de 12 cucharaditas`}>{Array.from({ length: 12 }, (_, i) => <i key={i} className={i < b.c ? 'si' : ''} style={{ '--i': i } as any} />)}</div>
      <figcaption aria-live="polite"><b>{b.c === 0 ? 'Ninguna' : b.c} <small>de 12 cucharaditas</small></b><p>{b.nota}</p></figcaption></figure>
    <div className="s-pie"><Fuente f={['comida', 'usda']} /></div>
  </div></section>
}
function Agua() {
  const hoy = new Date().toLocaleDateString('sv'), [n, setN] = useState(() => { const [f, v] = (guardado.leer('agua') ?? '').split('|'); return f === hoy ? Number(v) : 0 })
  const poner = (v: number) => { setN(v); guardado.poner('agua', `${hoy}|${v}`) }
  return <section className="s-agua" data-c="indigo"><div className="ancho">
    <div className="s-texto"><h2>Ocho vasos de agua por día</h2><p>Es lo que indican las guías argentinas. Tocá los que ya tomaste hoy: queda anotado en este dispositivo hasta mañana. Con calor o entrenando, sumá más y no esperes a tener sed.</p><Fuente f={['gapa']} /></div>
    <div className="s-vasos" role="group" aria-label="Vasos de agua de hoy">{Array.from({ length: 8 }, (_, i) => <button key={i} aria-pressed={i < n} aria-label={`Vaso ${i + 1}`} className={i < n ? 'si' : ''} onClick={() => poner(n === i + 1 ? i : i + 1)}><i style={{ '--i': i } as any} /></button>)}
      <p aria-live="polite">{n === 8 ? 'Los ocho. Impecable.' : n === 0 ? 'Arrancá con uno ahora.' : `Van ${n}. ${n >= 4 ? 'Ya pasaste la mitad.' : 'Buen comienzo.'}`}</p></div>
  </div></section>
}
export default function Salud() {
  const dentro = !!guardado.leer('dentro')
  return <div className="s">
    <header className="lectura-tapa"><div className="ancho"><A href="/" aria-label="Ir a la portada"><Marca /></A><A href={dentro ? '/inicio' : '/ingresar'} className="b b-suave">{dentro ? 'Mi inicio' : 'Entrar'}</A></div></header>
    <main>
      <section className="s-tapa"><div className="ancho"><div><h1>Moverse y comer bien, en números que se entienden</h1><p>Todo sale de estudios publicados y organismos de salud. Tocá los gráficos: responden.</p></div>
        <div className="s-desfile" aria-hidden="true"><Figura pose="bici" /><Figura pose="baile" /><Figura pose="patada" /></div></div></section>
      <Curva /><Pasos /><DosClaves /><PlatoVivo /><Proteina /><Azucar /><Agua />
      <section className="s-cierre"><div className="ancho"><h2>Hoy, diez minutos</h2><p>Con eso alcanza para arrancar. Mañana, otros diez.</p><A className="b b-xp b-grande" href={dentro ? '/cargar' : '/ingresar'}>{dentro ? 'Cargar lo de hoy' : 'Empezar gratis'}</A>
        <p className="nota">Información general, no reemplaza una consulta. Si tenés una enfermedad, estás embarazada, tomás medicación o hace mucho que no te movés, hablá antes con un profesional de la salud. <A href="/metodo">Cómo calculamos todo</A>.</p></div></section>
    </main><Pie /></div>
}
