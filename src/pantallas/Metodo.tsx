import { useEffect } from 'react'
import { useDatos } from '../datos'
import { FUENTES } from '../salud'
import { fmt } from '../comunes'
import { ESFUERZOS, REGLAS as R } from '../reglas'
import { Lectura } from './Hojas'
import type { Catalogo } from './Inicio'

const F = ({ f }: { f: keyof typeof FUENTES }) => <a href={FUENTES[f].url} target="_blank" rel="noreferrer">{FUENTES[f].cita}</a>
const d1 = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 2 })
export default function Metodo() {
  const { datos: cat } = useDatos<Catalogo>('catalogo'), r = cat?.reglas ?? R
  // El índice enlaza a secciones: si se llega con #salud, hay que ir después de dibujar.
  useEffect(() => { document.getElementById(location.hash.slice(1))?.scrollIntoView() }, [])
  return <Lectura titulo="Cómo se calcula" bajada="Cada número de la app sale de una cuenta que podés rehacer. Acá están las reglas, las fuentes y lo que estos números no pueden decirte." partes={[
    { id: 'xp', titulo: 'XP', cuerpo: <>
      <p>El XP mide constancia, no rendimiento. Es un puntaje de juego, no una medida médica, y depende del tiempo y de tu esfuerzo, nunca del deporte que elijas ni de tu peso.</p>
      <p className="cuenta">minutos × {r.por_minuto} × esfuerzo</p>
      <ul><li>El esfuerzo multiplica por {d1(r.factor.suave)} si fue suave, {d1(r.factor.medio)} si fue medio y {d1(r.factor.fuerte)} si fue fuerte.</li>
        <li>Cuentan hasta {r.tope_minutos} minutos por actividad y hasta {r.tope_diario} XP de actividades por día. El tope existe para que no convenga exigirse de más.</li>
        <li>Cada día con al menos {r.dia_activo_minutos} minutos suma {r.dia_activo} XP extra, una vez por día.</li>
        <li>Si alguien comparte la actividad con vos y se confirma, los minutos en común valen el doble. El máximo es ×2, sin importar cuántos sean, y no cambia las calorías ni los datos de salud.</li>
        <li>Podés cargar lo de hoy y lo de los últimos {r.dias_atras} días.</li></ul>
      <p>Ejemplo: 45 minutos a esfuerzo medio son 45 × {r.por_minuto} × {d1(r.factor.medio)} = {Math.round(45 * r.por_minuto * r.factor.medio)} XP. Si es lo primero del día, {Math.round(45 * r.por_minuto * r.factor.medio) + r.dia_activo}.</p></> },
    { id: 'metas', titulo: 'Metas y estrellas', cuerpo: <>
      <p>Las estrellas miden la exigencia de la meta en relación con el período, de una a cinco. Una meta por minutos se mira por semana: menos de 150 minutos semanales son una o dos estrellas, 150 son tres y desde 300 son cinco.</p>
      <p>Al cumplirla ganás XP por cada estrella: {r.meta_xp.semana} si es semanal, {r.meta_xp.mes} si es mensual y {fmt(r.meta_xp.anio)} si es anual. Si no llegás, no hay estrellas y tampoco se descuenta nada.</p>
      <p>La meta se fija antes de la mitad del período. Así no se puede poner una que ya está cumplida.</p></> },
    { id: 'racha', titulo: 'Racha', cuerpo: <p>Son los días seguidos en movimiento. Un descanso por semana no la corta, porque descansar es parte de entrenar. El día de hoy tampoco la corta hasta que termina.</p> },
    { id: 'energia', titulo: 'Calorías', cuerpo: <>
      <p>Cada actividad tiene un valor MET, que dice cuántas veces más energía gasta que estar en reposo. Usamos los del <F f="compendio" />, sin modificarlos.</p>
      <p className="cuenta">(MET − 1) × peso en kg × horas</p>
      <p>Restamos 1 porque esa parte la gastarías igual sentado. El resultado es energía activa, lo que sumó moverte. Por eso suele dar menos que otras aplicaciones, que muestran el total.</p>
      <p>Si no cargaste tu peso usamos {r.peso_ref} kg. En el ranking por calorías usamos {r.peso_ref} kg para todos.</p>
      <p>Es una estimación: dos personas con el mismo peso pueden gastar cantidades muy distintas haciendo lo mismo. No la uses para decidir cuánto comer.</p></> },
    { id: 'salud', titulo: 'Tu semana según la OMS', cuerpo: <>
      <p>La OMS recomienda a los adultos entre 150 y 300 minutos semanales de actividad aeróbica moderada, o entre 75 y 150 de vigorosa, más fuerza dos o más días. <F f="oms" />.</p>
      <p>Por eso contamos minutos equivalentes: los de actividades aeróbicas de 3 a 5,9 MET valen uno y los de 6 MET o más valen dos. Lo que está por debajo de 3 MET suma XP pero no entra en esta cuenta.</p>
      <p>Los MET-minutos son los MET de cada actividad por sus minutos. Es la unidad que se usa en investigación para comparar actividades distintas.</p></> },
    { id: 'estudios', titulo: 'Estudios que citamos', cuerpo: <>
      <p><F f="garcia" />: {FUENTES.garcia.muestra}. Frente a no hacer actividad, el equivalente a 150 minutos semanales de actividad moderada se asoció con 31 % menos de mortalidad por cualquier causa, 29 % menos de muertes por enfermedad cardiovascular y 15 % menos de muertes por cáncer. Con 75 minutos, 23 %, 19 % y 10 %.</p>
      <p><F f="pearce" />: {FUENTES.pearce.muestra}. La mitad de la dosis recomendada se asoció con 18 % menos de riesgo de depresión y la dosis completa, con 25 %.</p>
      <p><F f="momma" />: {FUENTES.momma.muestra}. Hacer actividades de fuerza se asoció con entre 10 y 17 % menos de mortalidad total, enfermedad cardiovascular, cáncer total, diabetes y cáncer de pulmón.</p>
      <p>Son estudios que siguen a grupos grandes y comparan. Muestran una asociación, no prueban por sí solos que la actividad sea la causa, y no se pueden aplicar como un porcentaje a una persona. Por eso la app nunca te va a decir que tu riesgo bajó tanto.</p></> },
    { id: 'actividades', titulo: 'Valores de cada actividad', cuerpo: <>
      <p>El número es el MET según tu esfuerzo; entre paréntesis, el código en el Compendio. Donde dice «aproximada», la actividad no figura con ese nombre y tomamos la más parecida.</p>
      {cat ? <div className="tabla-ancha" tabIndex={0} role="region" aria-label="Valores MET"><table><thead><tr><th scope="col">Actividad</th>{ESFUERZOS.map(e => <th scope="col" key={e.id}>{e.nombre}</th>)}</tr></thead>
        <tbody>{cat.deportes.map(d => <tr key={d.id}><th scope="row">{d.nombre}{d.aproximado && <small>aproximada</small>}</th>{ESFUERZOS.map(e => <td key={e.id}>{d1(d.met[e.id].valor)} <small>({d.met[e.id].codigo})</small></td>)}</tr>)}</tbody></table></div> : <p>Cargando valores…</p>}</> },
    { id: 'limites', titulo: 'Lo que no puede decirte', cuerpo: <p>La app no diagnostica, no indica tratamientos y no reemplaza a un profesional. Si tenés una condición de salud, estás embarazada o hace mucho que no te movés, consultá antes de empezar algo exigente. Si sentís dolor en el pecho, falta de aire fuera de lo común o mareo, pará y pedí ayuda.</p> },
  ]} />
}
