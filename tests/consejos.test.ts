import assert from 'node:assert/strict'
import { test } from 'node:test'
import { consejoDeHoy } from '../src/despues'
import { FUENTES } from '../src/salud'

const cat = { deportes: [{ id: 'padel', nombre: 'Pádel', fuerza: false, aerobico: true }, { id: 'pesas', nombre: 'Pesas', fuerza: true, aerobico: false }] } as any
const hoy = '2026-12-25', a = (h: string) => new Date(`2026-12-25T${h}:00`)
const plan = (hora: string, minutos: number, mas = {}) => ({ id: 'p', deporte: 'padel', nombre: 'Pádel', fecha: hoy, hora, minutos, voy: true, ...mas }) as any
const hecha = { id: 'x1', deporte: 'pesas', nombre: 'Pesas', fecha: hoy, minutos: 45, met: 5 } as any

test('antes de un plan largo habla de comer, y de agua si es corto o falta poco', () => {
  const largo = consejoDeHoy({ hoy, recientes: [] }, cat, [plan('19:00', 90)], a('15:00'))
  assert.equal(largo.titulo, 'Antes de pádel'); assert.equal(largo.dibujo, 'plato')
  assert.equal(consejoDeHoy({ hoy, recientes: [] }, cat, [plan('19:00', 60)], a('15:00')).dibujo, 'agua')
  assert.equal(consejoDeHoy({ hoy, recientes: [] }, cat, [plan('19:00', 90)], a('18:30')).titulo, 'Llevá agua')
})
test('un plan que ya pasó, de otro día o al que no va, no cuenta', () => {
  const general = consejoDeHoy({ hoy, recientes: [] }, cat, [], a('15:00'))
  for (const p of [plan('10:00', 90), plan('19:00', 90, { voy: false }), plan('19:00', 90, { fecha: '2026-12-26' })]) assert.deepEqual(consejoDeHoy({ hoy, recientes: [] }, cat, [p], a('15:00')), general)
})
test('después de moverse habla de lo que se hizo hoy, no de ayer', () => {
  assert.match(consejoDeHoy({ hoy, recientes: [hecha] }, cat, [], a('15:00')).fuente, /proteina|comida/)
  assert.deepEqual(consejoDeHoy({ hoy, recientes: [{ ...hecha, fecha: '2026-12-24' }] }, cat, [], a('15:00')), consejoDeHoy({ hoy, recientes: [] }, cat, [], a('15:00')))
})
test('siete días, siete consejos distintos, todos con fuente', () => {
  const semana = Array.from({ length: 7 }, (_, i) => consejoDeHoy({ hoy: `2026-12-${20 + i}`, recientes: [] }, cat, [], a('15:00')))
  assert.equal(new Set(semana.map(c => c.titulo)).size, 7)
  for (const c of semana) assert.ok(FUENTES[c.fuente].url.startsWith('https://'))
})
