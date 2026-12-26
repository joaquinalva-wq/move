/**
 * La biblioteca para entrenar: ejercicios de fuerza, rutinas y planes de carrera.
 * Se edita acá, sin tocar pantallas. Las repeticiones, las series, el descanso y cómo subir de peso salen del Colegio Americano
 * de Medicina del Deporte (2009 y 2026); los pesos de la primera prueba y los planes de 10, 21 y 42 km son criterio de MOVE. Ver docs/SCIENTIFIC_METHODOLOGY.md.
 */
import gestos from './gestos.json'

export const FUENTES_ENTRENAR = {
  acsm26: { cita: 'Colegio Americano de Medicina del Deporte, 2026', url: 'https://journals.lww.com/acsm-msse/fulltext/2026/04000/american_college_of_sports_medicine_position.21.aspx' },
  acsm09: { cita: 'Colegio Americano de Medicina del Deporte, 2009', url: 'https://tourniquets.org/wp-content/uploads/PDFs/ACSM-Progression-models-in-resistance-training-for-healthy-adults-2009.pdf' },
  nhs: { cita: 'Servicio de salud británico, de 0 a 5 km', url: 'https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/couch-to-5k-running-plan/' },
  salto: { cita: 'Schuster Brandt Frandsen y otros, British Journal of Sports Medicine, 2025', url: 'https://doi.org/10.1136/bjsports-2024-109380' },
  descarga: { cita: 'Bosquet y otros, Medicine & Science in Sports & Exercise, 2007', url: 'https://doi.org/10.1249/mss.0b013e31806010e0' },
}

export const MUSCULOS = { pecho: 'Pecho', espalda: 'Espalda', hombros: 'Hombros', biceps: 'Bíceps', triceps: 'Tríceps', abdominales: 'Abdominales', piernas: 'Piernas' } as const
export type Musculo = keyof typeof MUSCULOS
/** `mide`: con peso, con el cuerpo o por tiempo. Cambia cómo se cuenta y cómo se progresa. */
export interface Ejercicio { id: keyof typeof gestos; nombre: string; musculo: Musculo; tambien: string; con: string; mide: 'peso' | 'cuerpo' | 'tiempo'; pasos: string[]; cuidado: string; empezar: string; subir?: string; facil?: string }

const e = (id: string, nombre: string, musculo: Musculo, con: string, mide: Ejercicio['mide'], x: Omit<Ejercicio, 'id' | 'nombre' | 'musculo' | 'con' | 'mide'>) => ({ id, nombre, musculo, con, mide, ...x }) as Ejercicio

export const EJERCICIOS: Ejercicio[] = [
  e('banca', 'Press de banca', 'pecho', 'Barra y banco', 'peso', { tambien: 'Hombros y tríceps',
    pasos: ['Acostate con los ojos debajo de la barra y los pies firmes en el piso.', 'Agarrala un poco más ancho que los hombros y sacala del soporte con los brazos estirados.', 'Bajala controlada hasta tocar el pecho, con los codos en diagonal, no abiertos del todo.', 'Empujá hasta estirar los brazos.'],
    cuidado: 'Con peso exigente, siempre con alguien al lado o con topes de seguridad. No la rebotes en el pecho.', empezar: 'La barra sola, sin discos. Suele pesar 20 kg; muchos gimnasios tienen otras de 8 a 15 kg.' }),
  e('flexiones', 'Flexiones de brazos', 'pecho', 'Sin equipo', 'cuerpo', { tambien: 'Hombros, tríceps y abdomen',
    pasos: ['Manos apoyadas un poco más anchas que los hombros. Cuerpo en línea, de la cabeza a los talones.', 'Bajá doblando los codos en diagonal, hasta que el pecho quede cerca del piso.', 'Empujá el piso y volvé arriba sin que se hunda la cadera.'],
    cuidado: 'Si la cadera se cae o sube, el ejercicio pasó de tu punto justo: hacé la versión más fácil.', empezar: 'Las que te salgan prolijas, aunque sean cinco.', facil: 'Con las manos sobre un banco o una mesa firme. Cuanto más alto el apoyo, más fácil.', subir: 'Cuando hagas 15 prolijas, bajá más lento o apoyá los pies en un banco.' }),
  e('aperturas', 'Aperturas con mancuernas', 'pecho', 'Mancuernas y banco', 'peso', { tambien: 'Hombros',
    pasos: ['Acostate con las mancuernas arriba del pecho y los codos apenas doblados.', 'Abrí los brazos en arco hasta que queden a la altura del pecho.', 'Volvé por el mismo camino, como si abrazaras un árbol.'],
    cuidado: 'Los codos quedan siempre igual de doblados. No bajes más allá del pecho.', empezar: 'Mancuernas de 2 a 4 kg.' }),

  e('dominada', 'Dominadas', 'espalda', 'Barra fija', 'cuerpo', { tambien: 'Bíceps y antebrazos',
    pasos: ['Colgate con las palmas hacia adelante y las manos un poco más anchas que los hombros.', 'Bajá los hombros, lejos de las orejas, y llevá los codos hacia las costillas.', 'Subí hasta pasar el mentón por arriba de la barra.', 'Bajá lento hasta estirar los brazos.'],
    cuidado: 'Sin balancearte. Es de los ejercicios más difíciles: que no salga al principio es lo normal.', empezar: 'Las que te salgan. Si todavía no sale ninguna, empezá por la versión más fácil.', facil: 'Con una banda elástica en los pies, en la máquina asistida, o haciendo solo la bajada, bien lenta.', subir: 'Cuando hagas 12 prolijas, sumá peso con un cinturón o una mochila.' }),
  e('remobarra', 'Remo con barra', 'espalda', 'Barra', 'peso', { tambien: 'Bíceps y zona baja de la espalda',
    pasos: ['Rodillas flojas. Inclinate desde la cadera con la espalda recta.', 'Dejá colgar la barra con los brazos estirados.', 'Llevala hacia el ombligo, con los codos cerca del cuerpo.', 'Bajala controlada, sin enderezarte.'],
    cuidado: 'La espalda no se redondea ni se mueve para ayudar. Si se mueve, el peso es mucho.', empezar: 'La barra sola, o dos mancuernas de 4 a 6 kg.' }),
  e('pajaros', 'Pájaros', 'espalda', 'Mancuernas', 'peso', { tambien: 'Parte de atrás de los hombros',
    pasos: ['Inclinate desde la cadera con la espalda recta y las mancuernas colgando.', 'Abrí los brazos hacia los costados, con los codos apenas doblados, hasta la altura de los hombros.', 'Bajá lento.'],
    cuidado: 'Sin envión. Pensá en juntar los omóplatos.', empezar: 'Mancuernas de 1 a 3 kg. Es un ejercicio de poco peso.' }),
  e('superman', 'Superman', 'espalda', 'Sin equipo', 'cuerpo', { tambien: 'Glúteos',
    pasos: ['Acostate boca abajo con los brazos estirados hacia adelante.', 'Levantá a la vez el pecho, los brazos y las piernas, unos pocos centímetros.', 'Sostené un segundo y bajá lento.'],
    cuidado: 'La mirada va al piso, para no forzar el cuello.', empezar: '8 repeticiones, sin apuro.', facil: 'Levantá un brazo y la pierna contraria, y alterná.', subir: 'Cuando hagas 15, sostené tres segundos arriba.' }),

  e('hombros', 'Press de hombros', 'hombros', 'Mancuernas', 'peso', { tambien: 'Tríceps',
    pasos: ['De pie, con las mancuernas a la altura de los hombros.', 'Apretá el abdomen y los glúteos.', 'Empujá hacia arriba hasta estirar los brazos.', 'Bajá controlado hasta los hombros.'],
    cuidado: 'Si la espalda se arquea para atrás, bajá el peso o hacelo con el respaldo de un banco.', empezar: 'Mancuernas de 2 a 5 kg.' }),
  e('laterales', 'Elevaciones laterales', 'hombros', 'Mancuernas', 'peso', { tambien: 'Trapecio',
    pasos: ['De pie, con las mancuernas a los costados y los codos apenas doblados.', 'Subí los brazos hacia los lados hasta la altura de los hombros.', 'Bajá el doble de lento de lo que subiste.'],
    cuidado: 'No subas los hombros hacia las orejas ni uses envión.', empezar: 'Mancuernas de 1 a 3 kg. Poco peso ya se siente.' }),

  e('curl', 'Curl con mancuernas', 'biceps', 'Mancuernas', 'peso', { tambien: 'Antebrazos',
    pasos: ['De pie, con los brazos estirados y las palmas hacia adelante.', 'Doblá los codos y llevá las mancuernas hacia los hombros.', 'Bajá lento hasta estirar los brazos.'],
    cuidado: 'Los codos quedan pegados al cuerpo. Si te balanceás, el peso es mucho.', empezar: 'Mancuernas de 2 a 5 kg.' }),
  e('curlbarra', 'Curl con barra', 'biceps', 'Barra', 'peso', { tambien: 'Antebrazos',
    pasos: ['De pie, agarrá la barra con las palmas hacia adelante, al ancho de los hombros.', 'Subila doblando los codos, sin moverlos de los costados.', 'Bajala controlada hasta estirar los brazos.'],
    cuidado: 'La espalda no ayuda. Si las muñecas molestan, probá con una barra ondulada.', empezar: 'Una barra liviana, de 5 a 10 kg en total.' }),

  e('triceps', 'Extensión sobre la cabeza', 'triceps', 'Una mancuerna', 'peso', { tambien: 'Hombros, para sostener',
    pasos: ['De pie, sostené una mancuerna con las dos manos por arriba de la cabeza.', 'Doblá los codos y bajala por detrás de la cabeza.', 'Estirá los brazos y volvé arriba.'],
    cuidado: 'Los codos apuntan hacia adelante y no se mueven. El movimiento es solo del antebrazo.', empezar: 'Una mancuerna de 3 a 6 kg.' }),
  e('fondos', 'Fondos en banco', 'triceps', 'Un banco o una silla firme', 'cuerpo', { tambien: 'Pecho y hombros',
    pasos: ['Manos en el borde del banco, al lado de la cadera. Pies adelante.', 'Bajá doblando los codos hacia atrás, con la espalda cerca del banco.', 'Empujá hasta estirar los brazos.'],
    cuidado: 'No bajes más que hasta tener los codos a 90 grados. Si molesta el hombro, cambialo por otro de tríceps.', empezar: '6 a 8 repeticiones, con las rodillas bien dobladas.', facil: 'Acercá los pies al banco.', subir: 'Cuando hagas 15, alejá los pies.' }),

  e('plancha', 'Plancha', 'abdominales', 'Sin equipo', 'tiempo', { tambien: 'Hombros y glúteos',
    pasos: ['Antebrazos en el piso, con los codos debajo de los hombros.', 'Levantá el cuerpo y dejalo en línea, de la cabeza a los talones.', 'Apretá el abdomen y los glúteos, y respirá normal.'],
    cuidado: 'Cuando la cadera se cae, terminó la serie. Valen más 20 segundos bien que un minuto mal.', empezar: '15 a 20 segundos.', facil: 'Con las rodillas apoyadas.', subir: 'Sumá 5 segundos cuando completes todas las series. Al llegar a un minuto, probá levantar un pie.' }),
  e('crunch', 'Abdominales cortos', 'abdominales', 'Sin equipo', 'cuerpo', { tambien: 'Solo abdomen',
    pasos: ['Boca arriba, con las rodillas dobladas y las manos apenas apoyadas en la cabeza.', 'Despegá los hombros del piso, llevando las costillas hacia la cadera.', 'Bajá lento, sin soltar el abdomen.'],
    cuidado: 'Las manos no tiran del cuello. La zona baja de la espalda no se despega.', empezar: '10 repeticiones.', facil: 'Con los brazos cruzados sobre el pecho.', subir: 'Cuando hagas 20, sostené dos segundos arriba.' }),
  e('piernas', 'Elevación de piernas', 'abdominales', 'Sin equipo', 'cuerpo', { tambien: 'Flexores de la cadera',
    pasos: ['Boca arriba, con las piernas estiradas y las palmas en el piso.', 'Subí las piernas juntas hasta que apunten al techo.', 'Bajalas lento, sin apoyar los talones.'],
    cuidado: 'Si la espalda se despega del piso, no bajes tanto.', empezar: '6 a 8 repeticiones.', facil: 'Con las rodillas dobladas.', subir: 'Cuando hagas 15, bajá más lento.' }),
  e('escalador', 'Escaladores', 'abdominales', 'Sin equipo', 'tiempo', { tambien: 'Hombros, piernas y resistencia',
    pasos: ['Manos en el piso debajo de los hombros y cuerpo en línea.', 'Llevá una rodilla hacia el pecho.', 'Cambiá de pierna, como si corrieras en el lugar.'],
    cuidado: 'La cadera no rebota. Primero prolijo, después rápido.', empezar: '15 a 20 segundos.', facil: 'Caminando, de a una pierna, sin saltar.', subir: 'Sumá 5 segundos cuando completes todas las series.' }),

  e('sentadilla', 'Sentadilla', 'piernas', 'Barra', 'peso', { tambien: 'Glúteos y espalda',
    pasos: ['Barra apoyada en la parte alta de la espalda, no en el cuello. Pies al ancho de los hombros.', 'Bajá como si te sentaras en una silla, con el pecho arriba.', 'Llegá hasta donde puedas sin levantar los talones ni redondear la espalda.', 'Subí empujando el piso.'],
    cuidado: 'Las rodillas siguen la dirección de los pies. Con peso exigente, usá los topes de seguridad.', empezar: 'Primero sin peso, después con la barra sola.', facil: 'Sin barra, sentándote y parándote de una silla.' }),
  e('zancada', 'Zancadas', 'piernas', 'Mancuernas', 'peso', { tambien: 'Glúteos',
    pasos: ['Un pie adelante y el otro atrás, con el talón de atrás levantado.', 'Bajá derecho hasta que la rodilla de atrás quede cerca del piso.', 'Subí empujando con el pie de adelante. Terminá un lado y pasá al otro.'],
    cuidado: 'El torso queda derecho y el talón de adelante no se despega.', empezar: 'Sin peso. Después, dos mancuernas de 2 a 5 kg.', facil: 'Con una mano en la pared.' }),
  e('muerto', 'Peso muerto', 'piernas', 'Barra', 'peso', { tambien: 'Glúteos y toda la espalda',
    pasos: ['De pie, con la barra pegada a los muslos y las rodillas flojas.', 'Llevá la cadera hacia atrás y bajá la barra rozando las piernas, con la espalda recta.', 'Frená cuando sientas tirante la parte de atrás del muslo.', 'Volvé empujando la cadera hacia adelante.'],
    cuidado: 'La espalda nunca se redondea. Es el ejercicio en que más conviene que alguien te mire las primeras veces.', empezar: 'La barra sola, o dos mancuernas de 4 a 6 kg.' }),
  e('puente', 'Puente de glúteos', 'piernas', 'Sin equipo', 'cuerpo', { tambien: 'Parte de atrás del muslo',
    pasos: ['Boca arriba, con las rodillas dobladas y los pies apoyados cerca de la cola.', 'Subí la cadera hasta que el cuerpo quede en línea, de los hombros a las rodillas.', 'Apretá los glúteos un segundo y bajá lento.'],
    cuidado: 'La fuerza sale de los glúteos, no de arquear la espalda.', empezar: '10 repeticiones.', subir: 'Cuando hagas 15, probá con una sola pierna o con un peso sobre la cadera.' }),
  e('talones', 'Elevación de talones', 'piernas', 'Mancuernas', 'peso', { tambien: 'Gemelos y tobillos',
    pasos: ['De pie, con los pies al ancho de la cadera.', 'Subí en puntas de pie, lo más alto que puedas.', 'Sostené un segundo y bajá lento.'],
    cuidado: 'Sin rebote. Si perdés el equilibrio, apoyá una mano en la pared.', empezar: 'Sin peso. Después, dos mancuernas de 4 a 6 kg.' }),
]
export const ejercicio = (id: string) => EJERCICIOS.find(x => x.id === id)

/** Cuánto se hace de cada uno cuando se entrena suelto. Las rutinas pueden pedir otra cosa. */
export const DOSIS = { peso: { series: '2 a 3', veces: '8 a 12', descanso: '1 a 2 min' }, cuerpo: { series: '2 a 3', veces: '8 a 15', descanso: '1 a 2 min' }, tiempo: { series: '2 a 3', veces: '20 a 40 s', descanso: '1 min' } }

// ── Cuándo subir de peso ──
/** Las repeticiones que se buscan. Con dos más que el tope, el peso ya quedó liviano. */
export const REPES = { desde: 8, hasta: 12, sobra: 2 }
const medio = (n: number) => Math.round(n * 2) / 2
/** Qué hacer la próxima vez, según el peso y las repeticiones de la última serie. */
export function proxima(kg: number, veces: number): { que: 'subir' | 'seguir' | 'bajar'; de: number; a: number } {
  if (veces >= REPES.hasta + REPES.sobra) { const de = Math.max(kg + 0.5, medio(kg * 1.02)); return { que: 'subir', de, a: Math.max(de, medio(kg * 1.1)) } }
  if (veces < REPES.desde) { const a = Math.max(0.5, medio(kg * 0.95)); return { que: 'bajar', de: Math.min(a, Math.max(0.5, medio(kg * 0.9))), a } }
  return { que: 'seguir', de: kg, a: kg }
}

// ── Rutinas ──
export interface Rutina { id: string; nombre: string; para: string; dias: string; minutos: number; casa?: true; nota: string; partes: { nombre: string; lista: [id: string, series: number, veces: string][] }[] }
export const RUTINAS: Rutina[] = [
  { id: 'casa', nombre: 'En casa, sin equipo', para: 'Para empezar hoy, con tu propio cuerpo', dias: '2 o 3 días por semana', minutos: 25, casa: true, nota: 'Dejá al menos un día en el medio. Para las zancadas y los talones alcanza con tu cuerpo.',
    partes: [{ nombre: 'Todo el cuerpo', lista: [['zancada', 2, '8 por lado, sin peso'], ['flexiones', 2, '6 a 12'], ['puente', 2, '10 a 15'], ['superman', 2, '8 a 12'], ['talones', 2, '12 a 15, sin peso'], ['plancha', 2, '20 s']] }] },
  { id: 'primera', nombre: 'Tus primeros meses de gimnasio', para: 'Todo el cuerpo, en dos días que se alternan', dias: '2 o 3 días por semana', minutos: 50, nota: 'Una vez hacés el día A y la siguiente el B, siempre con un día de descanso en el medio. Las primeras semanas, poco peso y mucha técnica.',
    partes: [{ nombre: 'Día A', lista: [['sentadilla', 3, '8 a 12'], ['banca', 3, '8 a 12'], ['remobarra', 3, '8 a 12'], ['laterales', 2, '10 a 12'], ['plancha', 3, '20 a 40 s']] },
      { nombre: 'Día B', lista: [['muerto', 3, '8 a 12'], ['hombros', 3, '8 a 12'], ['dominada', 3, 'las que salgan'], ['curl', 2, '8 a 12'], ['triceps', 2, '8 a 12'], ['piernas', 2, '8 a 15']] }] },
  { id: 'cuatro', nombre: 'Torso y piernas', para: 'Para ganar músculo, si ya entrenás hace unos meses', dias: '4 días por semana', minutos: 60, nota: 'Lunes torso, martes piernas, jueves torso, viernes piernas. Así el pecho, la espalda y las piernas pasan las 10 series por semana, que es lo que mejor respaldo tiene para ganar músculo.',
    partes: [{ nombre: 'Torso', lista: [['banca', 3, '8 a 12'], ['remobarra', 3, '8 a 12'], ['aperturas', 3, '10 a 12'], ['dominada', 3, '6 a 12'], ['hombros', 2, '8 a 12'], ['curlbarra', 3, '8 a 12'], ['triceps', 3, '8 a 12']] },
      { nombre: 'Piernas y abdomen', lista: [['sentadilla', 3, '8 a 12'], ['muerto', 3, '8 a 12'], ['zancada', 2, '10 por lado'], ['talones', 3, '12 a 15'], ['piernas', 3, '8 a 15'], ['plancha', 3, '30 a 45 s']] }] },
  { id: 'abdominales', nombre: 'Abdominales en 10 minutos', para: 'Corta, para sumar al final de lo que hagas', dias: '2 o 3 días por semana', minutos: 10, casa: true, nota: 'Hacé los cuatro seguidos, descansá un minuto y repetí. Fortalece el abdomen; no baja la grasa de esa zona en particular.',
    partes: [{ nombre: 'El circuito', lista: [['plancha', 2, '20 a 30 s'], ['crunch', 2, '12 a 15'], ['escalador', 2, '20 s'], ['piernas', 2, '8 a 12']] }] },
  { id: 'corredores', nombre: 'Fuerza para quienes corren', para: 'Dos veces por semana, para acompañar tu plan', dias: '2 días por semana', minutos: 30, nota: 'Ponela en los días de salida corta o en los que no corrés, nunca el día antes del fondo.',
    partes: [{ nombre: 'Piernas y centro', lista: [['zancada', 3, '8 por lado'], ['puente', 3, '10 a 15'], ['talones', 3, '12 a 15'], ['superman', 2, '10 a 12'], ['plancha', 3, '30 s']] }] },
]
export const rutina = (id: string) => RUTINAS.find(x => x.id === id)

// ── Planes para correr ──
/** Cada semana es una lista de salidas. En los de distancia son kilómetros y la última es la más larga. */
export interface Carrera { id: string; nombre: string; corto: string; para: string; dias: number; carrera: boolean; semanas: (string | number)[][]; nota: string }
const km = (...s: number[][]) => s
export const CARRERAS: Carrera[] = [
  { id: '5k', nombre: 'De 0 a 5 km', corto: '5 km', para: 'Nunca corriste, o hace mucho', dias: 3, carrera: false, nota: 'Es el plan gratuito del servicio de salud británico. Cada salida lleva además 5 minutos de caminata antes y 5 después. Si una semana costó, repetila.',
    semanas: [
      ...[['1 min corriendo y 1 y medio caminando, 7 veces. Cerrás con 1 min corriendo'], ['1 min y medio corriendo y 2 caminando, 5 veces. Cerrás con 1 y medio corriendo'], ['Corré 1 y medio, caminá 1 y medio, corré 3, caminá 3, y repetí terminando en los 3 corriendo'], ['Corré 3, caminá 1 y medio, corré 5, caminá 2 y medio, corré 3, caminá 1 y medio, corré 5']].map(x => [x[0], x[0], x[0]]),
      ['Corré 5, caminá 3, corré 5, caminá 3, corré 5', 'Corré 8, caminá 5, corré 8', 'Corré 20 min seguidos'], ['Corré 5, caminá 3, corré 8, caminá 3, corré 5', 'Corré 10, caminá 3, corré 10', 'Corré 25 min seguidos'],
      ...[25, 28, 30].map(m => Array(3).fill(`Corré ${m} min seguidos`))] },
  { id: '10k', nombre: 'De 5 a 10 km', corto: '10 km', para: 'Ya corrés 5 km sin parar', dias: 3, carrera: true, nota: 'Dos salidas cortas y una más larga.',
    semanas: km([3, 4, 5], [3, 4, 5.5], [4, 4, 6], [3, 4, 5], [4, 5, 6.5], [4, 5, 7], [4, 6, 7.5], [3, 4, 6], [4, 6, 8], [5, 6, 8.8], [4, 5, 9.5], [4, 3, 10]) },
  { id: '21k', nombre: 'Media maratón', corto: '21 km', para: 'Ya corriste 10 km', dias: 4, carrera: true, nota: 'Tres salidas entre semana y el fondo el fin de semana.',
    semanas: km([4, 6, 4, 10], [5, 6, 4, 11], [5, 7, 5, 12], [4, 6, 4, 9], [5, 8, 5, 13], [6, 8, 5, 14], [6, 9, 5, 15], [5, 6, 4, 11], [6, 9, 6, 16.5], [6, 10, 6, 18], [6, 10, 6, 19.5], [5, 7, 4, 13], [4, 5, 3, 21.1]) },
  { id: '42k', nombre: 'Maratón', corto: '42 km', para: 'Ya corriste una media, o salís 4 veces por semana', dias: 4, carrera: true, nota: 'Antes de empezar tendrías que poder correr 16 km cómodo. El día de la carrera es el único salto grande: por eso se llega con descanso.',
    semanas: km([6, 8, 6, 16], [6, 9, 6, 17.5], [6, 10, 6, 19], [5, 8, 5, 14], [7, 10, 6, 20.5], [7, 11, 6, 22.5], [7, 12, 7, 24], [6, 8, 5, 18], [8, 12, 7, 26], [8, 13, 7, 28], [6, 10, 5, 20], [8, 13, 8, 30], [8, 14, 8, 32], [6, 10, 6, 22], [8, 14, 8, 32], [6, 10, 6, 21], [5, 8, 4, 13], [5, 4, 3, 42.2]) },
]
export const carrera = (id: string) => CARRERAS.find(x => x.id === id)
export const DIAS = { 3: ['Martes', 'Jueves', 'Domingo'], 4: ['Martes', 'Miércoles', 'Viernes', 'Domingo'] } as Record<number, string[]>
