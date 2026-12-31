import { readFile, writeFile } from 'node:fs/promises';
import { buscar, codigoValido } from './fuentes.mjs';
import { armarMensajes, enviar, webhooks } from './discord.mjs';

const RUTA = new URL('../sitio/codigos.json', import.meta.url);
const juegos = JSON.parse(await readFile(new URL('../sitio/juegos.json', import.meta.url), 'utf8'));
const datos = JSON.parse(await readFile(RUTA, 'utf8'));
const { ACCION = 'Buscar códigos nuevos', JUEGO = '', CODIGO = '', PREMIO = '', PAGINA = '' } = process.env;
const ahora = new Date().toISOString();
const clave = c => c.juego + '|' + c.codigo.toUpperCase();
const nuevos = [];
let cambio = false;

function agregar(juego, c, manual) {
  const ya = datos.codigos.find(x => clave(x) === juego.id + '|' + c.codigo.toUpperCase());
  if (ya) {
    if (ya.faltas) { ya.faltas = 0; cambio = true; }
    if (!ya.premios.length && c.premios.length) { ya.premios = c.premios; cambio = true; }
    if (ya.vencido && (manual || !ya.quitado)) { ya.vencido = null; ya.quitado = false; cambio = true; }
    return;
  }
  datos.codigos.push({ juego: juego.id, codigo: c.codigo, premios: c.premios, nota: c.nota, visto: ahora, vencido: null, faltas: 0, ...(manual ? { manual: true } : {}) });
  nuevos.push({ ...c, juego });
  cambio = true;
}

if (ACCION === 'Probar Discord') {
  if (!webhooks().length) throw new Error('Falta el secreto DISCORD_WEBHOOKS o el enlace no es de Discord');
  const r = await enviar([{ username: 'Códigos Gacha', content: 'Conexión lista. Aquí avisaré cuando salgan códigos nuevos.', allowed_mentions: { parse: [] } }]);
  if (r.ok < r.total) process.exitCode = 1;
} else if (ACCION === 'Agregar un código' || ACCION === 'Quitar un código') {
  const j = juegos.find(x => x.nombre === JUEGO), codigo = CODIGO.trim();
  if (!j || !codigoValido(codigo)) throw new Error('Elige un juego y escribe un código sin espacios');
  if (ACCION.startsWith('Agregar')) agregar(j, { codigo, premios: PREMIO.trim() ? [{ n: PREMIO.trim().slice(0, 200), q: 0 }] : [], nota: '' }, true);
  else {
    const c = datos.codigos.find(x => clave(x) === j.id + '|' + codigo.toUpperCase());
    if (!c) throw new Error('Ese código no está en la lista');
    c.vencido = ahora; c.quitado = true; cambio = true;
  }
} else {
  let fallos = 0;
  for (const j of juegos) {
    const r = await buscar(j);
    r.errores.forEach(e => console.log(`${j.corto}: ${e}`));
    if (!r.algo) { fallos++; continue; }
    console.log(`${j.corto}: ${r.codigos.length} códigos`);
    r.codigos.forEach(c => agregar(j, c));
    if (r.principal) {
      const vivos = new Set(r.codigos.map(c => c.codigo.toUpperCase()));
      for (const c of datos.codigos) if (c.juego === j.id && !c.vencido && !c.manual && !vivos.has(c.codigo.toUpperCase())) {
        // Se vence tras faltar en 2 revisiones seguidas, por si la fuente tuvo un error.
        c.faltas = (c.faltas || 0) + 1; cambio = true;
        if (c.faltas >= 2) c.vencido = ahora;
      }
    }
  }
  if (fallos === juegos.length) throw new Error('Ninguna fuente respondió: no se cambió nada');
  if (cambio || Date.now() - Date.parse(datos.revisado) > 20 * 3600e3) { datos.revisado = ahora; cambio = true; }
}

const hace60 = Date.now() - 60 * 864e5;
datos.codigos = datos.codigos.filter(c => !c.vencido || c.quitado || Date.parse(c.vencido) > hace60);
if (cambio) await writeFile(RUTA, JSON.stringify(datos, null, 1) + '\n');
console.log(`Códigos nuevos: ${nuevos.length}`);
if (nuevos.length && webhooks().length) await enviar(armarMensajes(nuevos, PAGINA));
