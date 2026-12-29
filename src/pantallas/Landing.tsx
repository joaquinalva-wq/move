import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Frases } from './Frases'
import { Cuadro, Figura } from '../Figura'
import { A } from '../ruta'
import { Desplegable, Elegir, Estrellas, fmt, guardado, Marca } from '../comunes'
import { animo, kcalDe, MET_5K, MET_CAMINATA, PORTADA } from '../reglas'
import { DOSIS, FUENTES, PLATO } from '../salud'
import { FLOR, Jacaranda } from '../Jacaranda'
import { Pie } from './Pie'

export function Landing() {
  const dentro = !!guardado.leer('dentro')
  return <div className="landing">
    <Entrada dentro={dentro} />
    <main>
      <ComoFunciona />
      <Constancia />
      <Habitos />
      <Salud />
      <Comida />
      <Juntos />
      <Gratis />
      <Frases />
      <section className="cierre">
        <div><h2>El próximo rato que te muevas, contalo.</h2>
          <p>Entrás con tu mail y un alias. Funciona en cualquier celular, y si querés la dejás en el inicio como una app más.</p>
          <A href={dentro ? '/inicio' : '/ingresar'} className="b b-suave b-grande">{dentro ? 'Ir a mi inicio' : 'Empezar'}<ArrowRight /></A></div>
        <Figura pose="correr" rastro={6} ropa="blanca" />
      </section>
    </main>
    <Pie />
  </div>
}

function Entrada({ dentro }: { dentro: boolean }) {
  const [cual, setCual] = useState(1), [min, setMin] = useState(45), tocado = useRef(false)
  // Hasta que la persona elige, el atleta va cambiando de deporte: todo cuenta.
  useEffect(() => {
    const t = setInterval(() => { if (!tocado.current && document.visibilityState === 'visible') setCual(i => (i + 1) % PORTADA.length) }, 4200)
    return () => clearInterval(t)
  }, [])
  const [, pose, , met, como] = PORTADA[cual], toque = () => { tocado.current = true }
  return <header className="entrada">
    <div className="tapa"><Marca /><nav aria-label="Principal"><a href="#como">Cómo funciona</a><a href="#salud">Salud</a><A href={dentro ? '/inicio' : '/ingresar'} className="b b-fantasma">{dentro ? 'Mi inicio' : 'Entrar'}</A></nav></div>
    <div className="entrada-escena">
      <div className="entrada-texto">
        <h1><span>Todo lo que </span><span>te movés, </span><span>suma.</span></h1>
        <p>Contá qué hiciste y mirá cuántas calorías sumaste. Con tus amigos y gratis.</p>
      </div>
      <Figura pose={pose} ritmo={animo(met)} rastro={5} ropa="blanca" titulo="Un atleta en movimiento que deja una imagen de cada paso que dio" />
    </div>
    <form className="prueba-xp" onSubmit={e => e.preventDefault()} aria-label="Probá cuánto suma"><div className="prueba-dentro">
      <div className="fichas" role="group" aria-label="Actividad">{PORTADA.map(([id, , n], i) => <button type="button" key={id} aria-pressed={i === cual} onClick={() => { toque(); setCual(i) }}>{n}</button>)}</div>
      <div className="prueba-fila">
        <label className="deslizar"><span><b>{min}</b> minutos</span><input type="range" min={5} max={90} step={5} value={min} style={{ '--p': (min - 5) / 85 } as any} onChange={e => { toque(); setMin(+e.target.value) }} /></label>
        <output className="placa-xp"><span>+{kcalDe(met, min)} <small>kcal</small></span><i>{como}</i></output>
        <A href={dentro ? '/cargar' : '/ingresar'} className="b b-xp b-grande">Empezar<ArrowRight /></A>
      </div>
    </div></form>
  </header>
}

const PASOS = [
  { pose: 'raqueta', titulo: 'Contás qué hiciste', texto: 'Elegís entre 64 actividades, ponés los minutos y listo. Vale el partido del martes y vale la caminata al súper.' },
  { pose: 'salto', titulo: 'Se convierte en calorías', texto: `5 km en 30 minutos son ${kcalDe(MET_5K, 30)}. Con lo que sumás subís de nivel, y no se pierde.` },
  { pose: 'baile', titulo: 'Con alguien cuesta menos faltar', texto: 'Publicás cuándo y dónde vas a moverte y quien quiera se suma. O armás tu grupo y lo mandás por WhatsApp.' },
  { pose: 'trepar', titulo: 'Te ponés metas', texto: 'Cuanto más exigente la meta, más estrellas cuando la cumplís. Si no llegás, no perdés nada: empezás otra.' },
]
function ComoFunciona() {
  const [paso, setPaso] = useState(0), lista = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) setPaso(+(e.target as HTMLElement).dataset.n!) }), { rootMargin: '-55% 0px -44% 0px' })
    lista.current!.querySelectorAll('li').forEach(l => io.observe(l))
    return () => io.disconnect()
  }, [])
  const p = PASOS[paso]
  return <section className="como" id="como">
    <div className="como-fijo" aria-hidden="true">
      <div className={'como-figuras' + (paso === 2 ? ' dos' : '')}><Figura pose={p.pose} />{paso > 0 && <Figura pose="baile" ropa="negra" />}</div>
      <div className="como-extra">{paso === 1 ? <span className="como-xp">+{kcalDe(MET_5K, 30)}</span> : paso === 3 ? <Estrellas n={4} /> : null}</div>
    </div>
    <div className="como-pasos"><h2>Así funciona</h2><ol ref={lista}>{PASOS.map((q, i) => <li key={q.titulo} data-n={i} className={i === paso ? 'activo' : ''}><h3>{q.titulo}</h3><p>{q.texto}</p></li>)}</ol></div>
  </section>
}

function Constancia() {
  const dia = kcalDe(MET_CAMINATA, 30), una = kcalDe(PORTADA.find(p => p[0] === 'correr')![3], 60)
  return <section className="constancia"><div className="ancho">
    <div className="texto"><h2>Cinco caminatas le ganan a una hora de trote.</h2>
      <p>Media hora a paso rápido, cinco días, gasta más que correr una hora el sábado y desaparecer. Y son 150 minutos, justo lo que la OMS recomienda por semana.</p></div>
    <div className="duelo">
      <figure className="gana"><div className="duelo-fila" style={{ '--v': 1 } as any}>{[0, 1, 2, 3, 4].map(i => <span key={i} style={{ '--i': i } as any}><Cuadro pose="caminar" i={i * 5} /></span>)}</div>
        <figcaption><b>{fmt(dia * 5)} kcal</b>Cinco caminatas rápidas de 30 minutos</figcaption></figure>
      <figure><div className="duelo-fila" style={{ '--v': una / (dia * 5) } as any}><span style={{ '--i': 0 } as any}><Cuadro pose="correr" ropa="negra" /></span></div>
        <figcaption><b>{fmt(una)} kcal</b>Una hora de trote</figcaption></figure>
    </div>
  </div></section>
}

/** Los hábitos, con el mismo jacarandá que se ve adentro. */
const Habitos = () => <section className="p-habitos"><div className="ancho">
  <div className="texto"><h2>Y un hábito, en flor.</h2><p>Veintisiete flexiones, dos páginas, lo que quieras hacer todos los días. Te lo recordamos a la hora que elijas y cada día cumplido abre una flor. Es opcional y lo ves solo vos, salvo que quieras hacerlo de a dos.</p></div>
  <ol>{[4, 12, FLOR].map(n => <li key={n}><Jacaranda dias={n} /><b>Día {n}</b></li>)}</ol>
</div></section>

function Salud() {
  const [d, setD] = useState(2), q = DOSIS[d]
  const barra = (n: string, v: number) => <div className="baja"><span>{n}</span><b>{v === 0 ? <small>referencia</small> : <>{v}<small> % menos</small></>}</b><div><i style={{ '--v': v / 40 } as any} /></div></div>
  return <section className="salud" id="salud"><div className="ancho salud-dentro">
    <div className="texto"><h2>El primer rato es el que más cambia.</h2>
      <p>Al comparar a quienes se mueven con quienes no hacen nada, la diferencia más grande aparece al principio. Elegí cuántos minutos por semana:</p>
      <Elegir etiqueta="Minutos por semana" valor={d} cambiar={setD} opciones={DOSIS.map((x, i) => ({ id: i, nombre: String(x.minutos) }))} />
      <p className="nota">Minutos semanales de actividad moderada, como caminar rápido.</p></div>
    <div className="salud-datos">
      <div className="salud-barras" aria-live="polite">{barra('Muerte por cualquier causa', q.total)}{barra('Muerte cardiovascular', q.cardio)}{barra('Muerte por cáncer', q.cancer)}</div>
      <p className="nota">Promedios de {FUENTES.garcia.muestra}. Describen poblaciones, no predicen lo que le va a pasar a una persona. <A href="/salud">Ver la curva completa</A>. <a href={FUENTES.garcia.url} target="_blank" rel="noreferrer">{FUENTES.garcia.cita}</a></p>
    </div>
    <Desplegable id="portada-salud" clase="en-negro" titulo="Tres datos más" dato="Ánimo, fuerza y lo que pide la OMS"><ul className="salud-mas">
      <li><b>18 % menos riesgo de depresión</b> con la mitad de lo recomendado, unos 75 minutos por semana. <a href={FUENTES.pearce.url} target="_blank" rel="noreferrer">{FUENTES.pearce.cita}</a></li>
      <li><b>10 a 17 % menos</b> de mortalidad, enfermedad cardiovascular, diabetes y cáncer en quienes hacen algo de fuerza. <a href={FUENTES.momma.url} target="_blank" rel="noreferrer">{FUENTES.momma.cita}</a></li>
      <li><b>150 minutos y dos días de fuerza</b> por semana es lo que recomienda la OMS para adultos. Tu inicio te muestra cuánto llevás. <a href={FUENTES.oms.url} target="_blank" rel="noreferrer">{FUENTES.oms.cita}</a></li>
    </ul></Desplegable>
  </div></section>
}
function Comida() {
  return <section className="comida"><div className="ancho comida-dentro">
    <div className="texto"><h2>Moverse y comer bien rinden más juntos.</h2>
      <p>Una cosa no compensa la otra. No hace falta una dieta, alcanza con mirar el plato. Adentro, la gente comparte sus recetas, marcas y libros.</p>
      <A className="b" href="/salud">Armá tu plato<ArrowRight /></A></div>
    <Plato />
    <Desplegable id="portada-comida" titulo="Las referencias de la OMS" dato="Por día, para adultos"><dl>{PLATO.map(x => <div key={x.que}><dt><b>{x.cuanto}</b> {x.que}</dt><dd>{x.como}</dd></div>)}
      <p className="nota"><a href={FUENTES.comida.url} target="_blank" rel="noreferrer">{FUENTES.comida.cita}</a>. Información general: ante una condición de salud, consultá a un profesional.</p></dl></Desplegable>
  </div></section>
}
/** El plato visto desde arriba: medio de verduras y frutas, un cuarto y un cuarto. */
const Plato = () => <svg className="plato" viewBox="0 0 200 200" role="img" aria-label="Medio plato de verduras y frutas, un cuarto de granos enteros o papa y un cuarto de proteínas">
  <circle cx="100" cy="100" r="98" fill="#fff" /><circle cx="100" cy="100" r="86" fill="#0b0b0c" />
  <path d="M98.500 17v166a83 83 0 0 1 0-166Z" fill="#00804a" /><path d="M101.500 17v81.500h81.500a83 83 0 0 0-81.500-81.500Z" fill="#ffc800" /><path d="M101.500 183v-81.500h81.500a83 83 0 0 1-81.500 81.500Z" fill="#e0103a" />
  <g fill="#fff"><text x="59" y="98">Verduras</text><text x="59" y="110">y frutas</text><text x="137" y="140">Proteínas</text></g>
  <g fill="#0b0b0c"><text x="137" y="64">Granos</text><text x="137" y="76">enteros</text></g>
</svg>

/** Que quede claro de entrada: no se paga nada, y se construye con las ideas de quienes la usan. */
const Gratis = () => <section className="gratis"><div className="ancho"><h2>Es gratis. Para todo el mundo.</h2>
  <div><p>La idea no es ganar plata: es que nos movamos más, y acompañados. No hay versión paga ni anuncios, y las marcas o recetas que veas las recomienda la gente.</p><p>¿Se te ocurre algo para sumar? Mandalo.</p><A href="/ideas" className="b b-fantasma">Mandar una idea<ArrowRight /></A></div></div></section>

const EJEMPLO = [['Pádel jueves', 1840, ['raqueta', 'caminar']], ['Las del fondo', 1610, ['baile', 'yoga']], ['Contaduría', 1220, ['patada', 'bici']], ['Sin aliento', 900, ['trepar', 'nadar']]] as const
function Juntos() {
  return <section className="juntos"><div className="ancho">
    <div className="texto"><h2>Se sostiene mejor con otros.</h2>
      <p>Armá un grupo con tus amigos, tu curso o tu trabajo y elegí cómo jugar: en equipo, sumando todo lo que hacen, o compitiendo, de a uno o por equipos. No hay premio por ganar: las estrellas y las insignias son por cumplir objetivos.</p>
      <Desplegable id="portada-ven" titulo="Qué ven los demás" dato="Nunca tu mail ni tu peso"><p>En los rankings solo se ve tu alias y tus calorías, calculadas como si todos pesaran 70 kg, y si no querés aparecer lo elegís al entrar. Dentro de tu grupo se ve, además, qué actividad cargaste.</p></Desplegable></div>
    <figure><div className="carriles">{EJEMPLO.map(([n, xp, poses], i) => <div className="carril" key={n} style={{ '--v': xp / EJEMPLO[0][1] } as any}><p><b>{n}</b><em>{fmt(xp)}</em></p><div className="carril-pista"><i /><span>{poses.map(p => <Cuadro key={p} pose={p} ropa={i ? 'negra' : 'naranja'} />)}</span></div></div>)}</div>
      <figcaption>Ejemplo de una competencia en equipos de dos, en calorías.</figcaption></figure>
  </div></section>
}
