import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { ACCESORIOS, BARBAS, CORTES } from '../src/ropas'

const poses = Object.keys(JSON.parse(readFileSync('src/atletas.json', 'utf8')))
// Para nadar no hay prenda encima: se usa la del cuerpo.
const prendas = CORTES.slice(1).map((_, i) => '-c' + (i + 1))
const partes = ['', '-ropa', '-piel', ...[0, 1, 2, 3, 4, 5, 6, 7], ...ACCESORIOS.map((_, i) => '-x' + (i + 1)), ...BARBAS.slice(1).map((_, i) => '-b' + (i + 1))]
const deben = new Set(poses.flatMap(p => [p + '-icono.webp', ...['a', 'b', 'c'].flatMap(c => [`${p}-${c}-retrato.webp`, ...(p === 'nadar' ? partes : [...partes, ...prendas]).flatMap(x => [`${p}-${c}${x}.webp`, `${p}-${c}${x}-m.webp`])])]))

test('cada deporte tiene todas las imágenes del atleta: ninguna figura sale vacía ni incompleta', () => {
  const faltan = [...deben].filter(f => !existsSync('public/atleta/' + f))
  assert.deepEqual(faltan, [], faltan.length + ' imágenes sin hacer')
})
test('no quedan imágenes viejas del atleta que nadie usa', () => {
  assert.deepEqual(readdirSync('public/atleta').filter(f => !deben.has(f)), [])
})
