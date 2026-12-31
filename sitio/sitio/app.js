const $ = s => document.querySelector(s);
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const usados = new Set(leer('usados', []));
const ocultos = new Set(leer('juegosOcultos', []));
let soloPendientes = leer('soloPendientes', false);
const num = n => n.toLocaleString('en-US');
let juegos = [], codigos = [], todos = [], revisado = '', reloj;

// Crea elementos sin insertar HTML crudo: los datos vienen de otras páginas.
function el(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v);
  e.append(...hijos.filter(h => h !== null && h !== ''));
  return e;
}
function avisar(t) {
  const a = $('#aviso'); a.textContent = t; a.classList.add('ver');
  clearTimeout(reloj); reloj = setTimeout(() => a.classList.remove('ver'), 2200);
}
async function copiar(c) {
  try { await navigator.clipboard.writeText(c); avisar(`Copiado: ${c}`); }
  catch { avisar('No se pudo copiar. Toca el código para seleccionarlo.'); }
}
const id = c => c.juego + '|' + c.codigo.toUpperCase();
const deJuego = j => codigos.filter(c => c.juego === j.id).sort((a, b) => (b.visto || '').localeCompare(a.visto || ''));
const faltan = j => codigos.filter(c => c.juego === j.id && !usados.has(id(c)));
const visibles = () => juegos.filter(j => !ocultos.has(j.id));
const dia = f => new Date(f).toLocaleDateString('es', { day: 'numeric', month: 'short' });

function fila(c, j) {
  const usado = usados.has(id(c)), directo = j.canje?.includes('{codigo}');
  const nuevo = c.visto && Date.now() - Date.parse(c.visto) < 3 * 864e5;
  const casilla = el('input', { type: 'checkbox', checked: usado, 'aria-label': `Ya usé ${c.codigo}` });
  casilla.onchange = () => {
    casilla.checked ? usados.add(id(c)) : usados.delete(id(c));
    guardar('usados', [...usados]);
    li.classList.toggle('usado', casilla.checked);
    contar();
  };
  const premios = c.premios.length
    ? c.premios.map(p => el('span', {}, p.q ? el('b', {}, num(p.q)) : '', (p.q ? ' ' : '') + p.n))
    : [el('span', {}, 'Premio sin confirmar')];
  const li = el('li', { className: 'fila' + (usado ? ' usado' : '') },
    el('div', { className: 'caja' }, el('span', { className: 'codigo' }, c.codigo)),
    el('div', { className: 'premios' }, nuevo ? el('span', { className: 'nuevo' }, 'Nuevo') : '', ...premios, c.nota ? el('span', { className: 'nota' }, c.nota) : ''),
    el('div', { className: 'acciones' },
      el('button', { type: 'button', className: j.canje ? '' : 'fuerte', onclick: () => copiar(c.codigo) }, 'Copiar'),
      j.canje ? el('a', { className: 'fuerte', target: '_blank', rel: 'noopener', href: j.canje.replace('{codigo}', encodeURIComponent(c.codigo)), onclick: () => { if (!directo) copiar(c.codigo); } }, 'Canjear') : '',
      el('label', {}, casilla, 'Usado')));
  return li;
}

const lista = (cs, j) => cs.length ? el('ul', { className: 'filas' }, ...cs.map(c => fila(c, j)))
  : el('p', { className: 'vacio' }, 'No hay códigos activos ahora. Aparecerán aquí cuando salga uno.');

const filtro = () => {
  const c = el('input', { type: 'checkbox', checked: soloPendientes });
  c.onchange = () => { soloPendientes = c.checked; guardar('soloPendientes', soloPendientes); document.body.classList.toggle('solo-pendientes', soloPendientes); };
  return el('label', { className: 'filtro' }, c, 'Ocultar usados');
};
const ficha = j => el('span', { className: 'ficha', 'aria-hidden': 'true' }, j.corto[0]);

function vistaJuego(j) {
  const cambios = todos.filter(c => c.juego === j.id).flatMap(c => [
    c.visto ? { f: c.visto, c: c.codigo, t: 'agregado' } : null,
    c.vencido ? { f: c.vencido, c: c.codigo, t: 'ya no funciona' } : null]).filter(Boolean)
    .sort((a, b) => b.f.localeCompare(a.f)).slice(0, 8);
  return [
    el('header', { className: 'cabeza' }, ficha(j), el('div', {}, el('p', {}, revisado), el('h1', {}, j.nombre))),
    el('p', { className: 'resumen', id: 'resumen' }),
    el('p', { className: 'como' }, j.pasos),
    el('div', { className: 'titulo' }, el('h2', {}, 'Códigos activos'), filtro()),
    lista(deJuego(j), j),
    cambios.length ? el('div', { className: 'titulo' }, el('h2', {}, 'Últimos cambios')) : '',
    cambios.length ? el('ul', { className: 'cambios' }, ...cambios.map(x => el('li', { className: x.t === 'agregado' ? '' : 'fin' }, el('time', { dateTime: x.f }, dia(x.f)), el('span', { className: 'codigo' }, x.c), el('span', {}, x.t)))) : '',
    el('button', { type: 'button', className: 'ocultar', onclick: () => {
      ocultos.add(j.id); guardar('juegosOcultos', [...ocultos]); location.hash = 'todos'; pintar();
      avisar(`${j.corto} oculto. Puedes mostrarlo desde la lista de juegos.`);
    } }, 'No juego a este, ocultarlo')];
}
function vistaTodos() {
  return [
    el('header', { className: 'cabeza' }, el('div', {}, el('p', {}, revisado), el('h1', { id: 'total' }))),
    el('div', { className: 'derecha' }, filtro()),
    ...visibles().map(j => el('section', { style: `--c:${j.color}` },
      el('div', { className: 'titulo' }, el('h2', {}, el('a', { href: '#' + j.id }, j.nombre)), el('span', { id: 'f-' + j.id })),
      lista(deJuego(j), j)))];
}

function contar() {
  let total = 0;
  for (const j of visibles()) {
    const f = faltan(j), suma = f.flatMap(c => c.premios).filter(p => p.n === j.moneda).reduce((s, p) => s + p.q, 0);
    total += f.length;
    const texto = !f.length ? 'No te falta ninguno' : (f.length === 1 ? 'Te falta 1 código' : `Te faltan ${f.length} códigos`) + (suma ? `: ${num(suma)} ${j.moneda}` : '');
    $(`#n-${j.id}`).textContent = f.length;
    if ($(`#f-${j.id}`)) $(`#f-${j.id}`).textContent = texto;
    if ($('#resumen') && location.hash === '#' + j.id) $('#resumen').textContent = texto;
  }
  $('#n-todos').textContent = total;
  if ($('#total')) $('#total').textContent = total === 1 ? 'Te falta 1 código' : total ? `Te faltan ${total} códigos` : 'Ya usaste todos los códigos';
}

function pintar() {
  const j = visibles().find(x => '#' + x.id === location.hash);
  const enlace = (h, texto, icono, color, actual) => el('a', { href: '#' + h, style: `--c:${color}`, ...(actual ? { 'aria-current': 'page' } : {}) }, icono, el('span', {}, texto), el('b', { id: 'n-' + h }));
  $('#indice').replaceChildren(
    enlace('todos', 'Todos', el('span', { className: 'ficha', 'aria-hidden': 'true' }, '∗'), '#e8e8ea', !j),
    ...visibles().map(x => enlace(x.id, x.corto, ficha(x), x.color, x === j)),
    ...juegos.filter(x => ocultos.has(x.id)).map(x => el('button', { type: 'button', onclick: () => { ocultos.delete(x.id); guardar('juegosOcultos', [...ocultos]); pintar(); } }, el('span', {}, x.corto), 'Mostrar')));
  $('#vista').style.setProperty('--c', j ? j.color : '#e8e8ea');
  $('#vista').replaceChildren(...(j ? vistaJuego(j) : vistaTodos()).filter(Boolean));
  document.title = (j ? j.corto + ': c' : 'C') + 'ódigos gacha';
  contar();
}
addEventListener('hashchange', () => { pintar(); scrollTo(0, 0); $('#indice [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); });
document.body.classList.toggle('solo-pendientes', soloPendientes);

(async () => {
  try {
    const bajar = u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); });
    const [js, d] = await Promise.all([bajar('juegos.json'), bajar('codigos.json')]);
    juegos = js; todos = d.codigos; codigos = todos.filter(c => !c.vencido);
    revisado = 'Actualizado el ' + new Date(d.revisado).toLocaleString('es', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
    pintar();
  } catch { $('#vista').replaceChildren(el('p', { className: 'vacio' }, 'No se pudieron cargar los códigos. Recarga la página en un momento.')); }
})();
