import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Figura, Icono } from '../Figura'
import { A } from '../ruta'
import { Elegir, Estrellas, fmt, guardado, Marca } from '../comunes'
import { ESFUERZOS, REGLAS, RITMO, xpBase, type Esfuerzo } from '../reglas'
import { DOSIS, FUENTES, PLATO } from '../salud'
import { Pie } from './Pie'

const DEPORTES = [['caminar', 'Caminar'], ['patada', 'Fútbol'], ['raqueta', 'Pádel'], ['bici', 'Bici'], ['fuerza', 'Gimnasio'], ['baile', 'Bailar'], ['nadar', 'Nadar'], ['yoga', 'Yoga'], ['correr', 'Correr'], ['trepar', 'Escaleras']] as const

export function Landing() {
  const dentro = !!guardado.leer('dentro')
  return <div className="landing">
    <Entrada dentro={dentro} />
    <main>
      <ComoFunciona />
      <Constancia />
      <Salud />
      <Comida />
      <Juntos />
      <section className="cierre">
        <Figura pose="correr" ritmo={1.1} />
        <div><h2>El próximo rato que te muevas, contalo.</h2>
          <p>Entrás con tu mail y un alias. Funciona en cualquier celular, y si querés la dejás en el inicio como una app más.</p>
          <A href={dentro ? '/inicio' : '/ingresar'} className="b b-papel b-grande">{dentro ? 'Ir a mi inicio' : 'Empezar'}<ArrowRight /></A></div>
      </section>
    </main>
    <Pie />
  </div>
}

function Entrada({ dentro }: { dentro: boolean }) {
  const [pose, setPose] = useState('patada'), [min, setMin] = useState(45), [esf, setEsf] = useState<Esfuerzo>('medio'), tocado = useRef(false)
  // Hasta que la persona elige, la figura va mostrando que todo cuenta.
  useEffect(() => {
    const t = setInterval(() => { if (!tocado.current && document.visibilityState === 'visible') setPose(p => DEPORTES[(DEPORTES.findIndex(d => d[0] === p) + 1) % DEPORTES.length][0]) }, 2600)
    return () => clearInterval(t)
  }, [])
  const xp = xpBase(min, esf), toque = () => { tocado.current = true }
  return <header className="entrada">
    <div className="tapa"><Marca /><nav aria-label="Principal"><a href="#como">Cómo funciona</a><a href="#salud">Salud</a><A href={dentro ? '/inicio' : '/ingresar'} className="b b-fantasma">{dentro ? 'Mi inicio' : 'Entrar'}</A></nav></div>
    <div className="entrada-cuerpo">
      <div className="entrada-texto">
        <h1>Todo lo que te movés, suma.</h1>
        <p>Contá qué hiciste y cuánto tiempo. En segundos se vuelve XP, el puntaje de tu constancia.</p>
      </div>
      <div className="escena"><i className="plano-a" /><i className="plano-b" /><Figura pose={pose} ritmo={RITMO[esf]} titulo="Una persona hecha de planos de color, en movimiento" /></div>
      <form className="prueba-xp" onSubmit={e => e.preventDefault()} aria-label="Probá cuánto suma">
        <div className="fichas" role="group" aria-label="Actividad">{DEPORTES.map(([p, n]) => <button type="button" key={p} aria-pressed={p === pose} onClick={() => { toque(); setPose(p) }}><Icono pose={p} />{n}</button>)}</div>
        <div className="prueba-fila">
          <label className="deslizar"><span><b>{min}</b> minutos</span><input type="range" min={5} max={90} step={5} value={min} style={{ '--p': (min - 5) / 85 } as any} onChange={e => { toque(); setMin(+e.target.value) }} /></label>
          <Elegir etiqueta="Esfuerzo" valor={esf} opciones={ESFUERZOS.map(({ id, nombre }) => ({ id, nombre }))} cambiar={v => { toque(); setEsf(v) }} />
        </div>
        <div className="prueba-suma">
          <output className="placa-xp" style={{ '--ancho': `${Math.round(75 + 60 * (min / 90))}%` } as any}><b>+{xp}</b> XP</output>
          <A href={dentro ? '/cargar' : '/ingresar'} className="b b-papel b-grande">Empezar<ArrowRight /></A>
        </div>
      </form>
    </div>
  </header>
}

const PASOS = [
  { pose: 'raqueta', color: 'rosa', titulo: 'Contás qué hiciste', texto: 'Elegís entre 50 actividades, ponés los minutos y qué tanto te costó. Vale el partido del martes y vale la caminata al súper. Te creemos: nadie te pide pruebas.' },
  { pose: 'salto', color: 'xp', titulo: 'Se convierte en XP', texto: `Cada minuto da ${REGLAS.por_minuto} XP, un poco más si te esforzaste. Y cada día que te movés al menos ${REGLAS.dia_activo_minutos} minutos te llevás ${REGLAS.dia_activo} XP extra. Con XP subís de Primer paso a Leyenda del movimiento, y lo ganado no se pierde.` },
  { pose: 'baile', color: 'celeste', titulo: 'Con alguien, vale doble', texto: 'Compartís un código o un enlace, la otra persona carga lo suyo y vos confirmás. Los minutos que hicieron juntos suman el doble para los dos.' },
  { pose: 'trepar', color: 'oro', titulo: 'Te ponés metas', texto: 'Por semana, por mes o por año, iguales o distintas. Cuanto más exigente la meta, más estrellas y más XP cuando la cumplís. Si no llegás, no perdés nada: empezás otra.' },
]
function ComoFunciona() {
  const [paso, setPaso] = useState(0), lista = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) setPaso(+(e.target as HTMLElement).dataset.n!) }), { rootMargin: '-55% 0px -44% 0px' })
    lista.current!.querySelectorAll('li').forEach(l => io.observe(l))
    return () => io.disconnect()
  }, [])
  const p = PASOS[paso]
  return <section className="como" id="como" data-c={p.color}>
    <div className="como-fijo" aria-hidden="true">
      <div className={'como-figuras' + (paso === 2 ? ' dos' : '')}><Figura pose={p.pose} /><Figura pose="patada" /></div>
      <div className="como-extra">{paso === 1 ? <span className="como-xp">+120</span> : paso === 2 ? <span className="como-xp">×2</span> : paso === 3 ? <Estrellas n={4} /> : null}</div>
    </div>
    <div><h2>Así funciona</h2><ol ref={lista}>{PASOS.map((q, i) => <li key={q.titulo} data-n={i} className={i === paso ? 'activo' : ''}><h3>{q.titulo}</h3><p>{q.texto}</p></li>)}</ol></div>
  </section>
}

function Constancia() {
  const dia = xpBase(20, 'suave') + REGLAS.dia_activo, una = xpBase(90, 'fuerte') + REGLAS.dia_activo
  const col = (xp: number, pose: string, clave: number | string) => <div className="col" key={clave} style={{ '--h': xp / una } as any}><Icono pose={pose} /><span>{xp}</span></div>
  return <section className="constancia ancho">
    <div className="texto"><h2>Cinco caminatas le ganan a un día heroico.</h2>
      <p>El puntaje está armado para eso. Caminar 20 minutos cinco días suma más que exprimirse 90 minutos el sábado y desaparecer. Lo que construye el hábito es volver.</p></div>
    <div className="duelo">
      <figure><div className="cols">{[0, 1, 2, 3, 4].map(i => col(dia, 'caminar', i))}</div><figcaption><b>{fmt(dia * 5)} XP</b>Cinco caminatas suaves de 20 minutos</figcaption></figure>
      <figure><div className="cols">{col(una, 'correr', 'u')}</div><figcaption><b>{fmt(una)} XP</b>Una sesión fuerte de 90 minutos</figcaption></figure>
    </div>
  </section>
}

function Salud() {
  const [d, setD] = useState(2), q = DOSIS[d]
  const barra = (n: string, v: number) => <div className="baja"><span>{n}</span><div><i style={{ '--v': v / 40 } as any} /></div><b>{v === 0 ? 'referencia' : `${v} % menos`}</b></div>
  return <section className="salud" id="salud"><div className="ancho salud-dentro">
    <div className="texto"><h2>El primer rato es el que más cambia.</h2>
      <p>Al comparar a quienes se mueven con quienes no hacen nada, la diferencia más grande aparece al principio. Elegí cuántos minutos por semana:</p>
      <Elegir etiqueta="Minutos por semana" valor={d} cambiar={setD} opciones={DOSIS.map((x, i) => ({ id: i, nombre: String(x.minutos) }))} />
      <p className="nota">Minutos semanales de actividad moderada, como caminar rápido.</p></div>
    <div className="salud-datos">
      <Figura pose={d === 0 ? 'yoga' : d < 2 ? 'caminar' : 'correr'} ritmo={[0.4, 0.8, 0.9, 1.3][d]} />
      <div aria-live="polite">{barra('Muerte por cualquier causa', q.total)}{barra('Muerte cardiovascular', q.cardio)}{barra('Muerte por cáncer', q.cancer)}</div>
      <p className="nota">Promedios de {FUENTES.garcia.muestra}. Describen poblaciones, no predicen lo que le va a pasar a una persona. <A href="/salud">Ver la curva completa</A>. <a href={FUENTES.garcia.url} target="_blank" rel="noreferrer">{FUENTES.garcia.cita}</a></p>
    </div>
    <ul className="salud-mas">
      <li><b>18 % menos riesgo de depresión</b> con la mitad de lo recomendado, unos 75 minutos por semana. <a href={FUENTES.pearce.url} target="_blank" rel="noreferrer">{FUENTES.pearce.cita}</a></li>
      <li><b>10 a 17 % menos</b> de mortalidad, enfermedad cardiovascular, diabetes y cáncer en quienes hacen algo de fuerza. <a href={FUENTES.momma.url} target="_blank" rel="noreferrer">{FUENTES.momma.cita}</a></li>
      <li><b>150 minutos y dos días de fuerza</b> por semana es lo que recomienda la OMS para adultos. Tu inicio te muestra cuánto llevás. <a href={FUENTES.oms.url} target="_blank" rel="noreferrer">{FUENTES.oms.cita}</a></li>
    </ul>
  </div></section>
}
function Comida() {
  return <section className="comida"><div className="ancho comida-dentro">
    <div className="texto"><h2>Moverse y comer bien rinden más juntos.</h2>
      <p>Una cosa no compensa la otra. No hace falta una dieta, alcanza con estas referencias de la OMS para adultos.</p>
      <Plato /></div>
    <dl>{PLATO.map(x => <div key={x.que}><dt><b>{x.cuanto}</b> {x.que}</dt><dd>{x.como}</dd></div>)}
      <p className="nota"><a href={FUENTES.comida.url} target="_blank" rel="noreferrer">{FUENTES.comida.cita}</a>. Información general: ante una condición de salud, consultá a un profesional.</p>
      <A className="b b-papel" href="/salud">Armá tu plato y mirá los números<ArrowRight /></A></dl>
  </div></section>
}
/** Tomate, hoja, pan, zanahoria y legumbres, con los mismos planos que la figura. */
const Plato = () => <svg className="plato" viewBox="0 0 300 200" aria-hidden="true">
  <ellipse cx="150" cy="112" rx="140" ry="80" fill="var(--papel)" /><ellipse cx="150" cy="108" rx="104" ry="56" fill="#DDE6F3" />
  <path d="M66 110a48 48 0 0 1 92-18q-10 40-52 48-32-4-40-30Z" fill="#0B7A4D" /><path d="M84 118q30-32 66-24-22 34-60 38Z" fill="#7FD6A8" />
  <circle cx="178" cy="86" r="30" fill="#E8412B" /><path d="M178 64l5 10 12-2-8 9 6 9-13-3-9 8 1-12-10-6 12-2Z" fill="#0B7A4D" />
  <path d="M148 128l84-34q10 6 4 16l-78 38q-14-6-10-20Z" fill="#FFC21A" /><path d="M160 134l64-28 4 6-62 30Z" fill="#FFDE86" />
  <circle cx="118" cy="146" r="8" fill="#17123B" /><circle cx="136" cy="150" r="8" fill="#17123B" /><circle cx="127" cy="138" r="8" fill="#3B2DD6" />
</svg>

const EJEMPLO = [['Pádel jueves', 1840, ['raqueta', 'caminar']], ['Las del fondo', 1610, ['baile', 'yoga']], ['Contaduría', 1220, ['patada', 'bici']], ['Sin aliento', 900, ['trepar', 'nadar']]] as const
function Juntos() {
  return <section className="juntos ancho">
    <div className="texto"><h2>Se sostiene mejor con otros.</h2>
      <p>Armá un grupo con tus amigos, tu curso o tu trabajo y mandá el enlace. O lanzá una competencia: de a uno o en equipos de dos, tres o cuatro, con fecha de cierre y ranking de XP.</p>
      <p>En los rankings solo se ve tu alias y tus puntos, y si no querés aparecer lo elegís al entrar. Dentro de tu grupo se ve, además, qué actividad cargaste.</p></div>
    <figure className="podio"><div className="cols">{EJEMPLO.map(([n, xp, poses], i) => <div className="col" key={n} style={{ '--h': xp / 1840 } as any}><span className="par">{poses.map(p => i ? <Icono key={p} pose={p} /> : <Figura key={p} pose={p} />)}</span><span>{fmt(xp)}</span><small>{n}</small></div>)}</div><figcaption>Ejemplo de una competencia en equipos de dos.</figcaption></figure>
  </section>
}
