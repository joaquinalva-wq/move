// npm run atleta            → rehace todas las imágenes del atleta en public/atleta
// npm run atleta -- minis   → rehace solo las versiones livianas, a partir de las imágenes que ya están
// npm run atleta -- <poses> grande → solo la contextura grande de esas poses (sin poses, de todas), sin tocar las otras dos
// npm run atleta -- nuevas  → solo las prendas, las barbas y los accesorios sumados después (y los retratos), con el encuadre de las que ya están
// npm run atleta -- lamina archivo.json salida.png → lo que se le pida, para mirar
// npm run atleta -- prueba  → una lámina con todas las poses, para mirar (no toca public)
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { POSES } from './poses'
import { cuadro3d } from './esqueleto'
import { GIMNASIO } from './gimnasio'

const EDGE = process.env.NAVEGADOR ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', P = 9700 + Math.floor(Math.random() * 200)
// Sin cuenta, sin sincronizar y sin extensiones: con ellas, Edge abre solo otra pestaña por delante y el dibujo queda en pausa para siempre.
const nav = spawn(EDGE, ['--headless=new', '--inprivate', '--disable-sync', '--disable-extensions', '--disable-features=msImplicitSignin', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--remote-debugging-port=' + P, '--user-data-dir=' + join(tmpdir(), 'atleta-sin-cuenta-' + (process.env.PERFIL ?? P)), '--no-first-run', '--enable-gpu', '--use-angle=vulkan', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' })
const espera = (ms: number) => new Promise(r => setTimeout(r, ms))
const escribe = async (f: string, b: Buffer) => { for (let i = 0; ; i++) try { return writeFileSync(f, b) } catch (e) { if (i > 20) throw e; await espera(500) } } // Windows a veces tiene el archivo tomado un instante
let ws: WebSocket | undefined
for (let i = 0; i < 40 && !ws; i++) { await espera(300); try { const l: any[] = await (await fetch(`http://127.0.0.1:${P}/json`)).json(); const t = l.find(x => x.type === 'page' && x.url === 'about:blank'); if (t) { ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => { ws!.onopen = r }) } } catch { ws = undefined } }
if (!ws) throw new Error('No abrió el navegador')
let id = 0; const pend: Record<number, (v: any) => void> = {}
ws.onmessage = e => { const m = JSON.parse(String(e.data)); if (m.id) pend[m.id]?.(m) }
const cdp = (method: string, params = {}) => new Promise<any>(r => { pend[++id] = r; ws!.send(JSON.stringify({ id, method, params })) })
// Si la computadora se duerme, la placa de video se pierde y el dibujo no vuelve solo: a los tres minutos sin respuesta se corta con código 3, para poder retomarlo con DESDE.
const ev = async (x: string) => { const corte = setTimeout(() => { console.log('sin respuesta: se corta'); nav.kill(); process.exit(3) }, 180000), r = await cdp('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); clearTimeout(corte); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'falló'); return r.result.result.value }
await cdp('Page.navigate', { url: pathToFileURL(join(import.meta.dirname, 'lienzo.html')).href }); await espera(800)
const cerrar = async () => { await cdp('Browser.close'); await espera(500); nav.kill(); process.exit() }
/** Las capas de cada figura. La app las apila y les pone color: cada persona baja solo las suyas. */
const PELOS = [0, 1, 2, 3, 4, 5, 6, 7], ACCESORIOS = [1, 2, 3, 4]
const CAPAS: [string, number, number, Record<string, number>, number][] = [['', 0, 0.7, { peinado: -1 }, 0.66], ['-ropa', 1, 0.35, { peinado: -1 }, 0.35], ['-piel', 3, 0.35, { peinado: -1 }, 0.35],
  ...PELOS.map(h => ['' + h, 2, 0.55, { peinado: h }, 0.5] as any), ...ACCESORIOS.map(a => ['-x' + a, 4, 0.5, { peinado: -1, acc: a }, 0.45] as any),
  // se sumaron después: van al final para no mover las celdas de los retratos (src/Figura.tsx las cuenta)
  ...[1, 2, 3, 4, 5, 6].map(k => ['-c' + k, 5, 0.55, { peinado: -1, corte: k }, 0.52] as any), ...[1, 2, 3].map(k => ['-b' + k, 2, 0.55, { peinado: -1, barba: k }, 0.5] as any), ...[5, 6].map(a => ['-x' + a, 4, 0.5, { peinado: -1, acc: a }, 0.45] as any)]
const NUEVAS = process.argv.includes('nuevas'), PRIMERAS = 15
/** Las capas que se dibujan de una pose: en el agua no hay remera que valga. */
const capasDe = (pose: string) => CAPAS.filter(([cual], i) => !(pose === 'nadar' && cual.startsWith('-c')) && (!NUEVAS || i >= PRIMERAS))
// Versión liviana de cada tira: es la que se ve en chico, y la que aparece primero mientras llega la grande.
const CHICA = 0.6
async function achicar(pose: string, f: any, cuerpos = 'abc') {
  f.mw = Math.round(f.w * CHICA); f.mh = Math.round(f.h * CHICA); let kb = 0
  for (const c of cuerpos) for (const [cual, , , , q] of capasDe(pose)) {
    const a = `public/atleta/${pose}-${c}${cual}`
    if (!existsSync(a + '.webp')) throw new Error('Falta ' + a)
    const b = Buffer.from(await ev(`(async()=>{const i=await createImageBitmap(await(await fetch('data:image/webp;base64,${readFileSync(a + '.webp').toString('base64')}')).blob()),c=new OffscreenCanvas(${f.mw * f.cols},${f.mh * Math.ceil(f.n / f.cols)}),x=c.getContext('2d');x.imageSmoothingQuality='high';for(let k=0;k<${f.n};k++){const X=k%${f.cols},Y=Math.floor(k/${f.cols});x.drawImage(i,X*${f.w},Y*${f.h},${f.w},${f.h},X*${f.mw},Y*${f.mh},${f.mw},${f.mh})}return webp(c,${q})})()`), 'base64')
    await escribe(a + '-m.webp', b); kb += b.length / 1024
  }
  return Math.round(kb)
}
if (process.argv[2] === 'minis') {
  const f = JSON.parse(readFileSync('src/atletas.json', 'utf8'))
  for (const p of process.argv[3] ? process.argv.slice(3) : Object.keys(POSES)) console.log(p, await achicar(p, f[p]), 'KB en total')
  writeFileSync('src/atletas.json', JSON.stringify(f, null, 1) + '\n'); await cerrar()
}
const t0 = Date.now(); console.log('placa', await ev('armar()'), Date.now() - t0, 'ms')
const tw = Date.now(); await ev(`cuadro(${JSON.stringify({ ...cuadro3d('correr', 0), caja: [-92, -76, 184] })},16,16,1,0).then(c=>webp(c,.5))`); console.log('primer trazo', Date.now() - tw, 'ms')

const poses = Object.keys(POSES), arg = process.argv.slice(2)
// ── Ejercicios de la biblioteca: una sola imagen por ejercicio, ya con color. "gimnasio" los hace todos; "gimnasio curl banca", solo esos; "gimnasio prueba curl", una lámina. ──
if (arg[0] === 'gimnasio') {
  const prueba = arg[1] === 'prueba', pedidos = arg.slice(prueba ? 2 : 1), cual = pedidos.length ? pedidos : Object.keys(GIMNASIO), N = 24, COLS = 6, VISTA = [-125, -90, 250]
  const LOOK = [{ peinado: 1, piel: '#c98a62', tinte: '#1a1614' }, { peinado: 4, piel: '#e0ac86', tinte: '#4a2c1a' }]
  const tira = (F: any[], w: number, h: number, cols: number, e: number, q: number, fondo = '') => ev(`(async()=>{const F=${JSON.stringify(F)},c=new OffscreenCanvas(${w * cols},${h * Math.ceil(F.length / cols)}),x=c.getContext('2d');x.fillStyle='${fondo}'||'#0000';x.fillRect(0,0,c.width,c.height);for(let i=0;i<F.length;i++)x.drawImage(await entero(F[i],${w},${h},${e},F[i].look),i%${cols}*${w},Math.floor(i/${cols})*${h});return webp(c,${q})})()`)
  const cuadros = (p: string, ks: number[]) => { const e = GIMNASIO[p], l = LOOK[e.ella]; return ks.map(k => ({ ...cuadro3d(p, k), caja: VISTA, peinado: l.peinado, look: { ropa: '#6d28ff', piel: l.piel, tinte: l.tinte } })) }
  if (prueba) { for (const p of cual) { writeFileSync(`gimnasio-${p}.webp`, Buffer.from(await ev(`(async()=>webp(await tira(${JSON.stringify(cuadros(p, [0, 0.5, 1]))},320,320,3,2,0),.8))()`), 'base64')); console.log(p, Date.now() - t0) } await cerrar() }
  const ficha = (() => { try { return JSON.parse(readFileSync('src/gestos.json', 'utf8')) } catch { return {} } })(); mkdirSync('public/gestos', { recursive: true })
  for (const p of cual) {
    const F = cuadros(p, Array.from({ length: N }, (_, i) => GIMNASIO[p].ciclo ? i / N : i / (N - 1))), m: number[][] = await ev(`(async()=>{const r=[];for(const f of ${JSON.stringify(F.filter((_, i) => i % 3 === 0 || i === N - 1))})r.push(await medir(f));return r})()`)
    const a = [Math.min(...m.map(v => v[0])) - 3, Math.min(...m.map(v => v[1])) - 3, Math.max(...m.map(v => v[2])) + 3, Math.max(...m.map(v => v[3])) + 3], an = a[2] - a[0], al = a[3] - a[1], esc = 380 / Math.max(an, al), w = Math.round(an * esc), h = Math.round(al * esc)
    const b = Buffer.from(await tira(F.map(f => ({ ...f, caja: [a[0], a[1], an] })), w, h, COLS, 2, 0.62), 'base64'); writeFileSync(`public/gestos/${p}.webp`, b)
    ficha[p] = { w, h, ...(GIMNASIO[p].ciclo && { ciclo: 1 }) }; writeFileSync('src/gestos.json', JSON.stringify(ficha, null, 1) + '\n'); console.log(p, w + 'x' + h, Math.round(b.length / 1024), 'KB', Date.now() - t0, 'ms')
  }
  await cerrar()
}
if (arg[0] === 'prueba') {
  const cual = arg[1] ? arg[1].split(',') : poses, T = Number(arg[2] ?? 320), n = Number(arg[3] ?? 1), cuerpo = arg[5] ? Number(arg[5]) : undefined, F = cual.flatMap(p => Array.from({ length: n }, (_, i) => ({ ...cuadro3d(p, POSES[p].quieto + i / n, cuerpo), caja: [-104, -84, 208], peinado: 1 })))
  const col = Math.min(5, F.length)
  const b = await ev(`(async()=>{const F=${JSON.stringify(F)},c=new OffscreenCanvas(${col * T},${Math.ceil(F.length / col) * T}),x=c.getContext('2d');for(let i=0;i<F.length;i++){const X=i%${col}*${T},Y=Math.floor(i/${col})*${T};x.fillStyle=['#fff','#0b0b0c','#6d28ff'][i%3];x.fillRect(X,Y,${T},${T});x.drawImage(await entero(F[i],${T},${T},2),X,Y)}return webp(c,.92)})()`)
  const s = await ev(`(async()=>{const i=await createImageBitmap(await(await fetch('data:image/webp;base64,${b}')).blob());const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);return c.toDataURL('image/png').split(',')[1]})()`)
  writeFileSync(arg[4] ?? 'prueba.png', Buffer.from(s, 'base64')); console.log(F.length, 'cuadros', Date.now() - tw, 'ms desde el primer trazo'); await cerrar()
}
if (arg[0] === 'peinados') {
  const T = 300, p = arg[1] ?? 'correr', TONO = ['#f3cdb0', '#e0ac86', '#c98a62', '#a4683f', '#7a4a2c', '#4c2d1e'], TINTE = ['#1a1614', '#4a2c1a', '#8a5a2e', '#d9b06a', '#b5481f', '#b9b9be'], F = [1, 0].flatMap(c => [0, 1, 2, 3, 4, 5].map(h => ({ ...cuadro3d(p, POSES[p].quieto, c), peinado: c ? h : [6, 7, 1, 0, 3, 1][h], look: { piel: TONO[h], tinte: TINTE[(h + c) % 6], acc: c ? 0 : [0, 0, 1, 2, 3, 4][h] } })))
  const b = await ev(`(async()=>{const F=${JSON.stringify(F)},c=new OffscreenCanvas(6*${T},2*${T}),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1800,600);for(let i=0;i<12;i++){const f=F[i],k=[f.J[2][0]*Math.cos(f.yaw)-30,f.J[2][1]-44,64];x.drawImage(await entero({...f,caja:k},${T},${T},2,f.look),(i%6)*${T},Math.floor(i/6)*${T})}const z=document.createElement('canvas');z.width=1800;z.height=600;z.getContext('2d').drawImage(c,0,0);return z.toDataURL('image/png').split(',')[1]})()`)
  writeFileSync('peinados.png', Buffer.from(b, 'base64')); if (!arg[2]) await cerrar(); arg.splice(0, 2)
}
if (arg[0] === 'lamina') { // lo que se le pida, en JSON: [{p,t,c,corte,barba,peinado,acc,ropa,caja}] → "lamina archivo.json salida.png 420 5"
  const D: any[] = JSON.parse(readFileSync(arg[1], 'utf8')), T = Number(arg[3] ?? 420), col = Number(arg[4] ?? 5)
  const F = D.map(d => { const q = cuadro3d(d.p, POSES[d.p].quieto + (d.t ?? 0), d.c ?? 0); return { ...q, corte: d.corte ?? 0, barba: d.barba ?? 0, peinado: d.peinado ?? 1, caja: d.caja ? [q.J[d.en ?? 1][0] * Math.cos(q.yaw) + d.caja[0], q.J[d.en ?? 1][1] + d.caja[1], d.caja[2]] : [-104, -84, 208], look: { ropa: d.ropa ?? '#6d28ff', piel: d.piel ?? '#c98a62', tinte: '#1a1614', acc: d.acc ?? 0 } } })
  const b = await ev(`(async()=>{const F=${JSON.stringify(F)},z=document.createElement('canvas');z.width=${col}*${T};z.height=Math.ceil(F.length/${col})*${T};const x=z.getContext('2d');x.fillStyle='#e9e9e6';x.fillRect(0,0,z.width,z.height);for(let i=0;i<F.length;i++)x.drawImage(await entero(F[i],${T},${T},2,F[i].look),(i%${col})*${T},Math.floor(i/${col})*${T});return z.toDataURL('image/png').split(',')[1]})()`)
  writeFileSync(arg[2], Buffer.from(b, 'base64')); console.log(Date.now() - t0, 'ms'); await cerrar()
}
if (arg[0] === 'cortes') { // cada corte en cada contextura: "cortes correr salida.png 0 260"
  const T = Number(arg[4] ?? 300), p = arg[1] ?? 'correr', C = [1, 2, 3, 4, 5, 6], R = [1, 0, -1], F = R.flatMap((c, j) => C.map((k, i) => ({ ...cuadro3d(p, POSES[p].quieto + Number(arg[3] ?? 0), c), corte: k, barba: j === 1 ? [0, 1, 2, 3, 0, 1][i] : 0, peinado: [[4, 3, 5, 1, 2, 6], [1, 0, 1, 0, 2, 7], [1, 3, 0, 5, 1, 4]][j][i], look: { ropa: ['#6d28ff', '#5cc8ff', '#1fa36b', '#ffffff', '#6d28ff', '#ffc800'][i], piel: ['#c98a62', '#e0ac86', '#7a4a2c'][j], tinte: '#1a1614', acc: j === 2 ? [0, 5, 6, 0, 0, 5][i] : 0 } })))
  const b = await ev(`(async()=>{const F=${JSON.stringify(F)},z=document.createElement('canvas');z.width=6*${T};z.height=3*${T};const x=z.getContext('2d');x.fillStyle='#e9e9e6';x.fillRect(0,0,z.width,z.height);for(let i=0;i<F.length;i++)x.drawImage(await entero({...F[i],caja:${arg[5] ? '[F[i].J[1][0]*Math.cos(F[i].yaw)-45,F[i].J[1][1]-34,90]' : '[-92,-76,184]'}},${T},${T},2,F[i].look),(i%6)*${T},Math.floor(i/6)*${T});return z.toDataURL('image/png').split(',')[1]})()`)
  writeFileSync(arg[2] ?? 'cortes.png', Buffer.from(b, 'base64')); console.log(Date.now() - t0, 'ms'); await cerrar()
}
// ── Material de la app ──
const N = 24, COLS = 6, VISTA = [-120, -90, 240], SAL = 'public/atleta', VIOLETA = '#6d28ff'
mkdirSync(SAL, { recursive: true })
// DESDE (milisegundos): lo que ya se dibujó después de ese momento no se repite, para retomar una corrida cortada.
const DESDE = Number(process.env.DESDE ?? Infinity)
const guarda = async (nombre: string, x: string, q: number) => { const ya = `${SAL}/${nombre}.webp`; if (existsSync(ya) && statSync(ya).mtimeMs > DESDE) return Math.round(statSync(ya).size / 1024); const b = Buffer.from(await ev(`(async()=>webp(await ${x},${q}))()`), 'base64'); await escribe(`${SAL}/${nombre}.webp`, b); return Math.round(b.length / 1024) }
const lista = arg.some(x => POSES[x]) ? arg.filter(x => POSES[x]) : poses, soloGrande = arg.includes('grande'), ficha: Record<string, any> = (() => { try { return JSON.parse(readFileSync('src/atletas.json', 'utf8')) } catch { return {} } })()
// Cada pose sale en tres contexturas (a, b, c).
for (const pose of lista) {
  const cuerpos = soloGrande ? 'c' : 'abc', todos = [...cuerpos].map(x => ({ a: 1, b: 0, c: -1 })[x]!).map(c => ({ F: Array.from({ length: N }, (_, i) => ({ ...cuadro3d(pose, i / N, c), caja: VISTA })), Q: { ...cuadro3d(pose, POSES[pose].quieto, c), caja: VISTA } }))
  // un solo encuadre para todas las contexturas y todos los peinados
  const m: number[][] = await ev(`(async()=>{const r=[];for(const f of ${JSON.stringify(todos.flatMap(t => t.F))})for(const [peinado,acc] of [[2,0],[4,0],[6,0],[7,0],[1,2]])r.push(await medir({...f,peinado,acc}));return r})()`)
  const a = [Math.min(...m.map(v => v[0])) - 2, Math.min(...m.map(v => v[1])) - 2, Math.max(...m.map(v => v[2])) + 2, Math.max(...m.map(v => v[3])) + 2]
  if (soloGrande) { // las medidas de la tira ya están fijas: se ajusta el encuadre a esa proporción, apoyado abajo y centrado
    const r = ficha[pose].w / ficha[pose].h, mas = Math.max(0, (a[3] - a[1]) * r - (a[2] - a[0])) / 2; a[0] -= mas; a[2] += mas; a[3] = a[1] + (a[2] - a[0]) / r }
  const an = a[2] - a[0], al = a[3] - a[1], esc = (pose === 'correr' ? 720 : 640) / Math.max(al, an * 0.8), fw = soloGrande ? ficha[pose].w : Math.round(an * esc), fh = soloGrande ? ficha[pose].h : Math.round(al * esc), caja = [a[0], a[1], an]
  let kb: number[] = []
  if (NUEVAS) { // tienen que caer justo encima de las que ya están: mismo tamaño y mismo pelo, al píxel
    if (fw !== ficha[pose].w || fh !== ficha[pose].h) throw new Error(`${pose}: el encuadre cambió, ${fw}x${fh} en vez de ${ficha[pose].w}x${ficha[pose].h}`)
    const dif: number = await ev(`(async()=>{const p=await cuadro(${JSON.stringify({ ...todos[0].F[0], caja, peinado: 1 })},${fw},${fh},2,2),i=await createImageBitmap(await(await fetch('data:image/webp;base64,${readFileSync(`${SAL}/${pose}-a1.webp`).toString('base64')}')).blob()),c=new OffscreenCanvas(${fw},${fh}),x=c.getContext('2d');x.drawImage(i,0,0);const a=x.getImageData(0,0,${fw},${fh}).data,b=p.getContext('2d').getImageData(0,0,${fw},${fh}).data;let n=0,t=0;for(let k=3;k<a.length;k+=4){if(b[k]>128)t++;if((a[k]>128)!==(b[k]>128))n++}return n/t})()`)
    if (dif > 0.03) throw new Error(`${pose}: no coincide con las que ya están (${dif})`)
  }
  for (const [i, { F, Q }] of todos.entries()) {
    const n = pose + '-' + cuerpos[i]
    for (const [cual, modo, q, mas] of capasDe(pose)) kb.push(await guarda(n + cual, `tira(${JSON.stringify(F.map(f => ({ ...f, caja, ...mas })))},${fw},${fh},${COLS},2,${modo})`, q))
    // retrato: cabeza y torso, para el avatar. Todas las capas en una sola imagen, en el orden de CAPAS, de a cuatro por fila.
    const cab = Q.J[2], hom = Q.J[1], L = pose === 'nadar' ? 92 : 80, re = { ...Q, caja: [(cab[0] * 0.55 + hom[0] * 0.45) * Math.cos(Q.yaw) - L / 2, cab[1] - L * 0.64, L] }
    await guarda(n + '-retrato', `retrato(${JSON.stringify(CAPAS.map(([, modo, , mas]) => ({ ...re, ...mas, modo })))},256,4,3)`, 0.8)
  }
  if (arg.includes('iconos')) { // ícono: la pose más clara, con la ropa violeta, en un cuadrado
    const Q = { ...cuadro3d(pose, POSES[pose].quieto), caja: VISTA, peinado: 4, corte: pose === 'nadar' ? 0 : 1 }, q: number[] = await ev(`medir(${JSON.stringify(Q)})`), lado = Math.max(q[2] - q[0], q[3] - q[1]) + 4
    kb.push(await guarda(pose + '-icono', `entero(${JSON.stringify({ ...Q, caja: [(q[0] + q[2] - lado) / 2, (q[1] + q[3] - lado) / 2, lado] })},176,176,4,{ropa:'${VIOLETA}',piel:'#e0ac86',tinte:'#4a2c1a'})`, 0.86))
  }
  ficha[pose] = { w: fw, h: fh, n: N, cols: COLS, ms: POSES[pose].ms, quieto: Math.round(POSES[pose].quieto * N) % N }
  await achicar(pose, ficha[pose], cuerpos)
  // se vuelve a leer: puede haber otra corrida a la par, con otras poses
  const ya = JSON.parse(readFileSync('src/atletas.json', 'utf8')); ya[pose] = ficha[pose]
  writeFileSync('src/atletas.json', JSON.stringify(ya, null, 1) + '\n'); console.log(pose, fw + 'x' + fh, kb.join(' '), 'KB', Date.now() - t0, 'ms')
}
await cerrar()
export {}
