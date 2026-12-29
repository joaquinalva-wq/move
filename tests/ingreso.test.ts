import test from 'node:test'
import assert from 'node:assert/strict'
import { alPedir, alValidar, pasajera, pedidoVigente, soloCodigo } from '../src/ingreso'

test('un segundo pedido demasiado pronto no es un error: el código ya salió y sirve', () => {
  const f = alPedir({ status: 429, code: 'over_email_send_rate_limit', message: 'For security purposes, you can only request this after 47 seconds.' })
  assert.equal(f.yaSalio, true); assert.equal(f.espera, 47); assert.match(f.message, /Usá ese/)
  assert.equal(alPedir({ status: 429, code: 'over_email_send_rate_limit', message: 'For security purposes, you can only request this after 1 second.' }).espera, 1)
})
test('cada falla al pedir dice lo suyo y deja un detalle para arreglarla', () => {
  const casos: [Parameters<typeof alPedir>[0], RegExp, string][] = [
    [{ status: 429, code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' }, /no podemos mandar más mails/, '429 over_email_send_rate_limit'],
    [{ status: 429, code: 'over_request_rate_limit' }, /desde esta red/, '429 over_request_rate_limit'],
    [{ status: 400, code: 'email_address_invalid' }, /bien escrito/, '400 email_address_invalid'],
    [{ status: 500, code: 'unexpected_failure', message: 'Error sending magic link email' }, /problema nuestro/, '500 unexpected_failure'],
    [{ status: 0, message: 'Failed to fetch' }, /Revisá tu internet/, 'sin respuesta']]
  for (const [e, dice, detalle] of casos) { const f = alPedir(e); assert.match(f.message, dice); assert.equal(f.detalle, detalle); assert.equal(f.yaSalio, false) }
})
test('al poner el código no se culpa al código cuando falla otra cosa', () => {
  assert.match(alValidar({ status: 403, code: 'otp_expired' }).message, /último mail/)
  for (const e of [{ status: 429 }, { status: 0 }, { status: 503 }]) assert.doesNotMatch(alValidar(e).message, /no sirve/)
})
test('solo se reintenta lo que puede ser un tropiezo', () => {
  assert.deepEqual([{ status: 0 }, {}, { status: 500 }, { status: 504 }, { status: 429 }, { status: 400 }].map(pasajera), [true, true, true, true, false, false])
})
test('el código se entiende como venga pegado', () => {
  for (const [t, sale] of [['123456', '123456'], ['123 456', '123456'], ['123-456', '123456'], ['Tu código para entrar: 123456 · MOVE', '123456'], [' 1 2 3 4 5 6 ', '123456'], ['Dura 60 minutos. 123456', '123456'], ['123', '123'], ['12a', '12'], ['', '']]) assert.equal(soloCodigo(t), sale, t)
})
test('el código pedido se recuerda una hora aunque la app se cierre', () => {
  const p = (hora: number) => JSON.stringify({ email: 'ana@prueba.test', hora })
  assert.equal(pedidoVigente(p(1000), 1000 + 59 * 60e3)?.email, 'ana@prueba.test')
  assert.equal(pedidoVigente(p(1000), 1000 + 60 * 60e3), null)
  assert.equal(pedidoVigente(p(5000), 1000), null)
  for (const x of [null, '', 'roto', 'null', '{}']) assert.equal(pedidoVigente(x), null)
})
