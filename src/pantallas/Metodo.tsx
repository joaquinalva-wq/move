import { useEffect } from 'react'
import { useDatos } from '../datos'
import { FUENTES } from '../salud'
import { kcalDe, MET_5K, opcionesDe, REGLAS as R } from '../reglas'
import { Lectura } from './Hojas'
import type { Catalogo } from './Inicio'

const F = ({ f }: { f: keyof typeof FUENTES }) => <a href={FUENTES[f].url} target="_blank" rel="noreferrer">{FUENTES[f].cita}</a>
const d1 = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 2 })
const desde = (n: number, m?: string | null) => n ? `Desde ${d1(n)} ${m === 'km' ? 'km/h' : m === 'm' ? 'metros por minuto' : 'vatios'}` : 'Por debajo'
export default function Metodo() {
  const { datos: cat } = useDatos<Catalogo>('catalogo'), r = cat?.reglas ?? R
  // El índice enlaza a secciones: si se llega con #salud, hay que ir después de dibujar.
  useEffect(() => { document.getElementById(location.hash.slice(1))?.scrollIntoView() }, [])
  return <Lectura titulo="Cómo se calcula" bajada="Cada número de la app sale de una cuenta que podés rehacer. Acá están las reglas, las fuentes y lo que estos números no pueden decirte." partes={[
    { id: 'energia', titulo: 'Calorías', cuerpo: <>
      <p>Es lo que suma tu nivel, tu semana y el ranking. Cada forma de moverse tiene un valor MET, que dice cuántas veces más energía gasta que estar en reposo. Usamos los del <F f="compendio" />, sin modificarlos.</p>
      <p className="formula">(MET − 1) × {r.peso_ref} kg × horas</p>
      <p>Restamos 1 porque esa parte la gastarías igual sentado. El resultado es energía activa, lo que sumó moverte. Por eso suele dar menos que otras aplicaciones, que muestran el total.</p>
      <p>Usamos {r.peso_ref} kg para todas las personas: con el peso real, quien pesa más ganaría siempre haciendo lo mismo. Si cargaste el tuyo, en tu perfil ves además el total según tu peso, y eso no lo ve nadie más.</p>
      <p>Ejemplo: correr 5 km en 30 minutos son 10 km por hora, {d1(MET_5K)} MET. ({d1(MET_5K)} − 1) × {r.peso_ref} × 0,5 = {kcalDe(MET_5K, 30)} kcal.</p>
      <p>Cada actividad cuenta una sola vez, sin premios ni descuentos. Podés cargar lo de hoy y lo de los últimos {r.dias_atras} días. Un día cuenta como activo desde los {r.dia_activo_minutos} minutos.</p>
      <p>Es una estimación: dos personas con el mismo peso pueden gastar cantidades muy distintas haciendo lo mismo. No la uses para decidir cuánto comer.</p></> },
    { id: 'intensidad', titulo: 'Qué tan intenso fue', cuerpo: <>
      <p>No te pedimos que lo juzgues. Te pedimos un dato, o qué hiciste.</p>
      <ul><li><b>Con medida.</b> Al caminar, correr, andar en bici, patinar o nadar, la distancia y el tiempo dan tu velocidad. En la bici fija y el remo, los vatios del tablero. El Compendio tiene un MET para cada escalón y usamos el que ya alcanzaste.</li>
        <li><b>Sin medida.</b> Elegís la frase que describe lo que hiciste: un picado entre amigos o un partido de torneo, una rutina con descansos o un circuito.</li>
        <li><b>La prueba del habla.</b> Donde no hay otra referencia, decimos cómo ibas de aire: si podías charlar era moderado, si solo te salían palabras sueltas era intenso. Es la prueba que recomienda el <F f="habla" />.</li></ul></> },
    { id: 'metas', titulo: 'Metas y estrellas', cuerpo: <>
      <p>Las estrellas miden la exigencia de la meta en relación con el período, de una a cinco. Una meta por minutos se mira por semana: menos de 150 minutos semanales son una o dos estrellas, 150 son tres y desde 300 son cinco.</p>
      <p>Al cumplirla te llevás esas estrellas. Si no llegás, tampoco se descuenta nada.</p>
      <p>La del mes y la del año arrancan el día en que te la ponés y terminan un mes o un año después: cada persona tiene sus fechas. La de la semana va de lunes a domingo, como el ranking, y se fija hasta el jueves.</p>
      <p>En la del mes y la del año se cuenta desde ese día, no lo de antes. En el ranking y en los grupos se ven las calorías y los días de cada uno, sin importar cuándo empezó.</p></> },
    { id: 'juntos', titulo: 'Equipos y comunidad', cuerpo: <>
      <p>En un grupo, el promedio reparte lo que sumaron entre todos los integrantes, también quienes no se movieron. En la comunidad, reparte entre quienes se movieron en el período.</p>
      <p>Los equipos que compiten se ordenan por el promedio de calorías por persona, así tener más gente no da ventaja. La comparación con el período anterior llega hasta la misma altura: un martes se compara con un martes.</p>
      <p>Salir primero no da estrellas, insignias ni calorías. Eso se gana cumpliendo objetivos, propios o compartidos.</p></> },
    { id: 'racha', titulo: 'Racha', cuerpo: <p>Son los días seguidos en movimiento. Un descanso por semana no la corta, porque descansar es parte de entrenar. El día de hoy tampoco la corta hasta que termina.</p> },
    { id: 'salud', titulo: 'Tu semana según la OMS', cuerpo: <>
      <p>La OMS recomienda a los adultos entre 150 y 300 minutos semanales de actividad aeróbica moderada, o entre 75 y 150 de vigorosa, más fuerza dos o más días. <F f="oms" />.</p>
      <p>Por eso contamos minutos equivalentes: los de actividades aeróbicas de 3 a 5,9 MET valen uno y los de 6 MET o más valen dos. Lo que está por debajo de 3 MET suma calorías pero no entra en esta cuenta.</p></> },
    { id: 'estudios', titulo: 'Estudios que citamos', cuerpo: <>
      <p><F f="garcia" />: {FUENTES.garcia.muestra}. Frente a no hacer actividad, el equivalente a 150 minutos semanales de actividad moderada se asoció con 31 % menos de mortalidad por cualquier causa, 29 % menos de muertes por enfermedad cardiovascular y 15 % menos de muertes por cáncer. Con 75 minutos, 23 %, 19 % y 10 %.</p>
      <p><F f="pearce" />: {FUENTES.pearce.muestra}. La mitad de la dosis recomendada se asoció con 18 % menos de riesgo de depresión y la dosis completa, con 25 %.</p>
      <p><F f="momma" />: {FUENTES.momma.muestra}. Hacer actividades de fuerza se asoció con entre 10 y 17 % menos de mortalidad total, enfermedad cardiovascular, cáncer total, diabetes y cáncer de pulmón.</p>
      <p><F f="aral" />: {FUENTES.aral.muestra}. Por cada kilómetro de más que corrían sus amigos, cada persona corría en promedio 300 metros más ese mismo día.</p>
      <p><F f="stepup" />: {FUENTES.stepup.muestra}. Es un ensayo: quienes compitieron, recibieron apoyo o colaboraron caminaron 920, 689 y 637 pasos más por día que quienes solo tenían su meta. Doce semanas después de terminar, solo se mantenía con claridad la diferencia de quienes habían competido.</p>
      <p><F f="caminata" />: {FUENTES.caminata.muestra}. Compara antes y después de sumarse a un grupo de caminata: bajaron la presión, el pulso en reposo y los síntomas de depresión.</p>
      <p>Los tres primeros siguen a grupos grandes y comparan. Muestran una asociación, no prueban por sí solos que la actividad sea la causa, y no se pueden aplicar como un porcentaje a una persona. Por eso la app nunca te va a decir que tu riesgo bajó tanto.</p></> },
    { id: 'actividades', titulo: 'Valores de cada actividad', cuerpo: <>
      <p>El número es el MET; entre paréntesis, el código en el Compendio. Las velocidades valen desde ese número en adelante. Donde dice «aproximada», la actividad no figura con ese nombre y tomamos la más parecida.</p>
      {cat ? <div className="tabla-ancha" tabIndex={0} role="region" aria-label="Valores MET"><table><thead><tr><th scope="col">Actividad</th><th scope="col">Cómo fue</th><th scope="col">MET</th></tr></thead>
        {cat.deportes.map(d => { const f = [...(d.ritmos ?? []).map(x => [desde(x.desde, d.medida), x.met, x.codigo] as const), ...opcionesDe(d).map(o => [o.texto, o.met, o.codigo] as const)]
          return <tbody key={d.id}>{f.map(([t, m, c], i) => <tr key={i}>{!i && <th scope="rowgroup" rowSpan={f.length}>{d.nombre}{d.aproximado && <><br /><small>aproximada</small></>}</th>}<td>{t}</td><td>{d1(m)} <small>({c})</small></td></tr>)}</tbody> })}</table></div> : <p>Cargando valores…</p>}</> },
    { id: 'limites', titulo: 'Lo que no puede decirte', cuerpo: <p>La app no diagnostica, no indica tratamientos y no reemplaza a un profesional. Si tenés una condición de salud, estás embarazada o hace mucho que no te movés, consultá antes de empezar algo exigente. Si sentís dolor en el pecho, falta de aire fuera de lo común o mareo, pará y pedí ayuda.</p> },
  ]} />
}
