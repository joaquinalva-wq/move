// Genera los PNG del ícono (celular y pantalla de inicio) a partir de las mismas formas de public/icono.svg.
// Uso: npm run iconos
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'

// La M inclinada de la marca, con dos exposiciones atrás: la misma idea que el atleta de la portada.
const FONDO = [0xff, 0x52, 0x00], TINTA = [0x0b, 0x0b, 0x0c], PASO = 42
const M = [[177,361],[219,151],[281,151],[299.4,249],[357,151],[419,151],[377,361],[323,361],[346.6,243],[295.8,327],[271.8,327],[254.6,243],[231,361]]

const enM = (x, y) => {
  let dentro = false
  for (let i = 0, j = M.length - 1; i < M.length; j = i++) {
    const [xi, yi] = M[i], [xj, yj] = M[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}
const mezcla = k => FONDO.map((v, i) => v * (1 - k) + TINTA[i] * k)
const TONOS = [mezcla(.18), mezcla(.42)]
const color = (x, y) => enM(x, y) ? TINTA : enM(x + PASO, y) ? TONOS[1] : enM(x + 2 * PASO, y) ? TONOS[0] : FONDO

const crc = b => {
  let c = ~0
  for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0) }
  return ~c >>> 0
}
const trozo = (tipo, datos) => {
  const cuerpo = Buffer.concat([Buffer.from(tipo), datos]), largo = Buffer.alloc(4), fin = Buffer.alloc(4)
  largo.writeUInt32BE(datos.length); fin.writeUInt32BE(crc(cuerpo))
  return Buffer.concat([largo, cuerpo, fin])
}

for (const lado of [180, 192, 512]) {
  const S = 4, filas = Buffer.alloc((lado * 3 + 1) * lado)
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    const suma = [0, 0, 0]
    for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) {
      const c = color(((x + (a + .5) / S) * 512) / lado, ((y + (b + .5) / S) * 512) / lado)
      for (let k = 0; k < 3; k++) suma[k] += c[k]
    }
    for (let k = 0; k < 3; k++) filas[y * (lado * 3 + 1) + 1 + x * 3 + k] = Math.round(suma[k] / (S * S))
  }
  const cab = Buffer.alloc(13)
  cab.writeUInt32BE(lado, 0); cab.writeUInt32BE(lado, 4); cab.set([8, 2, 0, 0, 0], 8)
  writeFileSync(new URL(`../public/icono-${lado}.png`, import.meta.url), Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', cab), trozo('IDAT', deflateSync(filas, { level: 9 })), trozo('IEND', Buffer.alloc(0)),
  ]))
}

// Insignia de los avisos en Android: solo la forma, blanca sobre transparente (el sistema la tiñe).
{
  const lado = 96, S = 4, filas = Buffer.alloc((lado * 4 + 1) * lado)
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    let n = 0
    for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) {
      // la M ocupa el lienzo casi entero: a 24 px tiene que leerse
      const px = 173 + ((x + (a + .5) / S) * 250) / lado, py = 131 + ((y + (b + .5) / S) * 250) / lado
      if (enM(px, py)) n++
    }
    filas.set([255, 255, 255, Math.round((n * 255) / (S * S))], y * (lado * 4 + 1) + 1 + x * 4)
  }
  const cab = Buffer.alloc(13)
  cab.writeUInt32BE(lado, 0); cab.writeUInt32BE(lado, 4); cab.set([8, 6, 0, 0, 0], 8)
  writeFileSync(new URL('../public/insignia.png', import.meta.url), Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', cab), trozo('IDAT', deflateSync(filas, { level: 9 })), trozo('IEND', Buffer.alloc(0)),
  ]))
}
