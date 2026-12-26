import assert from 'node:assert/strict'
import test from 'node:test'
import { archivo } from '../src/calendario'

const p = { id: 'abc', nombre: 'Pádel', fecha: '2027-01-05', hora: '20:30', minutos: 90, zona: 'Club Norte, Palermo; cancha 2', nota: 'Llevar pelotas\nnuevas, y ganas de quedarse un rato charlando después del último partido de la noche' }
test('el archivo del calendario respeta el formato: escapa, corta los renglones y conserva la duración', () => {
  const s = archivo(p, 'Pádel con Cande', 'https://ejemplo.com/move/?plan=abc'), l = s.split('\r\n')
  assert.ok(l.every(x => new TextEncoder().encode(x).length <= 75))
  assert.ok(!/[^\r]\n/.test(s))
  const junto = s.replace(/\r\n /g, '')
  assert.match(junto, /LOCATION:Club Norte\\, Palermo\\; cancha 2/)
  assert.match(junto, /DESCRIPTION:Llevar pelotas\\nnuevas\\, y ganas.*de la noche\\nhttps:/)
  const h = (k: string) => { const m = junto.match(new RegExp(k + ':(\\d{4})(\\d\\d)(\\d\\d)T(\\d\\d)(\\d\\d)(\\d\\d)Z'))!; return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) }
  assert.equal(h('DTSTART'), new Date('2027-01-05T20:30').getTime())
  assert.equal(h('DTEND') - h('DTSTART'), 90 * 6e4)
})
