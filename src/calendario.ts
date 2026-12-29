import type { Plan } from './comunidad'

type Cita = Pick<Plan, 'id' | 'nombre' | 'fecha' | 'hora' | 'minutos' | 'zona' | 'nota'> & { /** Se repite todas las semanas hasta este día. */ hasta?: string }
const utc = (x: Date) => x.toISOString().replace(/[-:]|\.\d+/g, '')
const horario = (p: Cita) => { const de = new Date(`${p.fecha}T${p.hora}`); return [de, new Date(de.getTime() + p.minutos * 6e4)].map(utc) }

const regla = (p: Cita) => p.hasta ? [`RRULE:FREQ=WEEKLY;UNTIL=${utc(new Date(`${p.hasta}T23:59`))}`] : []

/** Abre el calendario de Google con el plan ya escrito. */
export function aGoogle(p: Cita, titulo: string, url: string) {
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: titulo, dates: horario(p).join('/'), location: p.zona, details: [p.nota, url].filter(Boolean).join('\n'), ...(p.hasta && { recur: regla(p)[0] }) })
}

const texto = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
/** El formato pide renglones de hasta 75 bytes; lo que sigue va en el de abajo, después de un espacio. */
function doblar(s: string) {
  const l = ['']; let n = 0
  for (const c of s) { const b = new TextEncoder().encode(c).length; if (n + b > 73) { l.push(' '); n = 1 } l[l.length - 1] += c; n += b }
  return l.join('\r\n')
}
/** El plan como archivo de calendario, que entienden el teléfono, Outlook y la compu. Avisa una hora antes; si se baja de nuevo, reemplaza al anterior. */
export function archivo(p: Cita, titulo: string, url: string, ahora = new Date()) {
  const [de, a] = horario(p)
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MOVE//Planes//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${p.id}@move`, `DTSTAMP:${utc(ahora)}`, `SEQUENCE:${Math.floor(ahora.getTime() / 1000) % 2147483647}`, `DTSTART:${de}`, `DTEND:${a}`, ...regla(p), `SUMMARY:${texto(titulo)}`, `LOCATION:${texto(p.zona)}`,
    `DESCRIPTION:${texto([p.nota, url].filter(Boolean).join('\n'))}`, `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${texto(titulo)}`, 'TRIGGER:-PT1H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].map(doblar).join('\r\n')
}
export function bajar(p: Cita, titulo: string, url: string) {
  const u = URL.createObjectURL(new Blob([archivo(p, titulo, url)], { type: 'text/calendar;charset=utf-8' })), a = document.createElement('a')
  a.href = u; a.download = `move-${p.fecha}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000)
}
