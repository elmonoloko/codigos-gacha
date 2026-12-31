const $ = s => document.querySelector(s);
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const usados = new Set(leer('usados', []));
let mios = null; // juegos elegidos; null = todavía no elige
const logos = new Map();
let usadosAbierto = false; // se conserva al deshacer, se cierra al cambiar de juego
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const num = n => n.toLocaleString('en-US');
let juegos = [], codigos = [], todos = [], revisado = '', reloj;

// Crea elementos sin insertar HTML crudo: los datos vienen de otras páginas.
function el(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v);
  e.append(...hijos.filter(h => h !== null && h !== ''));
  return e;
}
function avisar(t, deshacer) {
  const a = $('#aviso'); a.replaceChildren(t); a.classList.add('ver');
  if (deshacer) a.append(el('button', { type: 'button', onclick: () => { a.classList.remove('ver'); deshacer(); } }, 'Deshacer'));
  clearTimeout(reloj); reloj = setTimeout(() => a.classList.remove('ver'), deshacer ? 5000 : 2200);
}
async function copiar(c, boton) {
  try {
    await navigator.clipboard.writeText(c);
    if (!boton) return avisar(`Copiado: ${c}`);
    boton.textContent = 'Copiado'; boton.classList.add('hecho');
    setTimeout(() => { boton.textContent = 'Copiar'; boton.classList.remove('hecho'); }, 1400);
  }
  catch { avisar('No se pudo copiar. Toca el código para seleccionarlo.'); }
}
const id = c => c.juego + '|' + c.codigo.toUpperCase();
const deJuego = j => codigos.filter(c => c.juego === j.id).sort((a, b) => (b.visto || '').localeCompare(a.visto || ''));
const faltan = j => codigos.filter(c => c.juego === j.id && !usados.has(id(c)));
const visibles = () => juegos.filter(j => mios?.has(j.id));
const dia = f => new Date(f).toLocaleDateString('es', { day: 'numeric', month: 'short' });

function fila(c, j) {
  const usado = usados.has(id(c)), directo = j.canje?.includes('{codigo}');
  const nuevo = c.visto && Date.now() - Date.parse(c.visto) < 3 * 864e5;
  const casilla = el('input', { type: 'checkbox', checked: usado, 'aria-label': `Ya usé ${c.codigo}` });
  casilla.onchange = () => casilla.checked ? usar(c, li) : devolver(c);
  const premios = c.premios.length
    ? c.premios.map(p => el('span', {}, p.q ? el('b', {}, num(p.q)) : '', (p.q ? ' ' : '') + p.n))
    : [el('span', {}, 'Premio sin confirmar')];
  const li = el('li', { className: 'fila' + (usado ? ' usado' : ''), 'data-id': id(c) },
    el('div', { className: 'caja' }, el('span', { className: 'codigo' }, c.codigo)),
    el('div', { className: 'premios' }, nuevo ? el('span', { className: 'nuevo' }, 'Nuevo') : '', ...premios, c.nota ? el('span', { className: 'nota' }, c.nota) : ''),
    el('div', { className: 'acciones' },
      el('button', { type: 'button', className: j.canje ? '' : 'fuerte', onclick: e => copiar(c.codigo, e.currentTarget) }, 'Copiar'),
      j.canje ? el('a', { className: 'fuerte', target: '_blank', rel: 'noopener', href: j.canje.replace('{codigo}', encodeURIComponent(c.codigo)), onclick: () => { if (!directo) copiar(c.codigo); } }, 'Canjear') : '',
      el('label', {}, casilla, 'Usado')));
  return li;
}

// Desfase: la fila se corta en franjas que se corren a los lados, y la lista se cierra.
async function desfasar(li) {
  const alto = li.offsetHeight, n = 6, capa = el('div', { className: 'capa', 'aria-hidden': 'true', inert: true });
  for (let i = 0; i < n; i++) {
    const t = li.cloneNode(true), lado = i % 2 ? 1 : -1;
    t.className = 'fila franja';
    t.style.clipPath = `inset(${(i * 100) / n}% -100px ${100 - ((i + 1) * 100) / n}% -100px)`;
    capa.append(t);
    t.animate([
      { transform: 'none', opacity: 1 },
      { transform: `translateX(${lado * 14}px)`, opacity: 1, offset: .18, easing: 'steps(1)' },
      { transform: `translateX(${lado * -7}px)`, opacity: 1, offset: .32, easing: 'steps(1)' },
      { transform: `translateX(${lado * 4}px)`, opacity: 1, offset: .46, easing: 'cubic-bezier(.6,0,.9,.4)' },
      { transform: `translateX(${lado * (90 + (i * 37) % 80)}px)`, opacity: 0 }
    ], { duration: 560, delay: i * 14, fill: 'both' });
  }
  li.style.height = alto + 'px';
  li.classList.add('saliendo');
  li.replaceChildren(capa);
  await new Promise(ok => setTimeout(ok, 600));
  await li.animate([{ height: alto + 'px', marginBottom: 0 }, { height: 0, marginBottom: '-8px' }], { duration: 220, easing: 'ease-in-out', fill: 'forwards' }).finished;
}
async function usar(c, li) {
  usados.add(id(c)); guardar('usados', [...usados]);
  contar();
  avisar(`${c.codigo} usado`, () => devolver(c));
  if (!quieto) await desfasar(li);
  const ul = li.parentElement;
  li.remove();
  if (ul && !ul.children.length) ul.replaceWith(vacio(true));
  pintarUsados();
}
function devolver(c) {
  usados.delete(id(c)); guardar('usados', [...usados]);
  // La lista de usados se queda en el mismo punto de la pantalla.
  const antes = $('#usados')?.getBoundingClientRect().top;
  pintar(false);
  const ahora = $('#usados')?.getBoundingClientRect().top;
  if (usadosAbierto && antes !== undefined && ahora !== undefined) scrollBy({ top: ahora - antes, behavior: 'instant' });
  const li = [...document.querySelectorAll('.fila')].find(f => f.dataset.id === id(c));
  if (li && !quieto) li.animate([{ transform: 'translateX(-24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' });
}

const vacio = ya => el('p', { className: 'vacio' }, ya ? 'Ya usaste todos. Los nuevos aparecerán aquí.' : 'No hay códigos activos ahora. Aparecerán aquí cuando salga uno.');
const lista = j => {
  const cs = deJuego(j), quedan = cs.filter(c => !usados.has(id(c)));
  return quedan.length ? el('ul', { className: 'filas' }, ...quedan.map(c => fila(c, j))) : vacio(cs.length > 0);
};
// Los usados se guardan plegados al final, por si marcaste uno sin querer.
function pintarUsados() {
  const caja = $('#usados'); if (!caja) return;
  const j = actual(), cs = deJuego(j).filter(c => usados.has(id(c)));
  caja.replaceChildren(...(cs.length ? [el('details', { open: usadosAbierto, ontoggle: e => { if (e.currentTarget.isConnected) usadosAbierto = e.currentTarget.open; } }, el('summary', {}, `Usados (${cs.length})`), el('ul', { className: 'filas' }, ...cs.map(c => fila(c, j))))] : []));
}
const actual = () => visibles().find(x => '#' + x.id === location.hash);
const ficha = j => el('span', { className: 'ficha' + (logos.has(j.id) ? ' logo' : ''), 'aria-hidden': 'true' }, logos.has(j.id) ? el('img', { src: logos.get(j.id), alt: '' }) : j.corto[0]);

function vistaElegir() {
  const marcados = new Set(mios || []);
  const boton = el('button', { type: 'button', className: 'listo', disabled: !marcados.size }, 'Ver mis códigos');
  boton.onclick = () => { mios = marcados; guardar('misJuegos', [...mios]); location.hash === '#todos' ? pintar() : location.hash = 'todos'; scrollTo(0, 0); };
  return [
    el('header', { className: 'cabeza' }, el('h1', {}, '¿Qué juegos juegas?')),
    el('p', { className: 'como' }, 'Solo verás los códigos de los que elijas. Puedes cambiarlo cuando quieras.'),
    el('div', { className: 'opciones' }, ...juegos.map(j => {
      const c = el('input', { type: 'checkbox', checked: marcados.has(j.id) });
      c.onchange = () => { c.checked ? marcados.add(j.id) : marcados.delete(j.id); boton.disabled = !marcados.size; };
      const n = deJuego(j).length;
      return el('label', { style: `--c:${j.color}` }, ficha(j), el('span', {}, el('b', {}, j.nombre), el('small', {}, n === 1 ? '1 código' : `${n} códigos`)), c);
    })), boton];
}

function vistaJuego(j) {
  const cambios = todos.filter(c => c.juego === j.id).flatMap(c => [
    c.visto ? { f: c.visto, c: c.codigo, t: 'agregado' } : null,
    c.vencido ? { f: c.vencido, c: c.codigo, t: 'ya no funciona' } : null]).filter(Boolean)
    .sort((a, b) => b.f.localeCompare(a.f)).slice(0, 8);
  return [
    el('header', { className: 'cabeza' }, ficha(j), el('div', {}, el('p', {}, revisado), el('h1', {}, j.nombre))),
    el('p', { className: 'resumen', id: 'resumen' }),
    el('p', { className: 'como' }, j.pasos),
    el('div', { className: 'titulo' }, el('h2', {}, 'Códigos activos')),
    lista(j),
    el('div', { id: 'usados' }),
    cambios.length ? el('div', { className: 'titulo' }, el('h2', {}, 'Últimos cambios')) : '',
    cambios.length ? el('ul', { className: 'cambios' }, ...cambios.map(x => el('li', { className: x.t === 'agregado' ? '' : 'fin' }, el('time', { dateTime: x.f }, dia(x.f)), el('span', { className: 'codigo' }, x.c), el('span', {}, x.t)))) : ''];
}
function vistaTodos() {
  return [
    el('header', { className: 'cabeza' }, el('div', {}, el('p', {}, revisado), el('h1', { id: 'total' }))),
    ...visibles().map(j => el('section', { style: `--c:${j.color}` },
      el('div', { className: 'titulo' }, el('h2', {}, el('a', { href: '#' + j.id }, j.nombre)), el('span', { id: 'f-' + j.id })),
      lista(j)))];
}

function numero(e, n) {
  if (e.textContent !== '' && e.textContent !== String(n) && !quieto) e.animate([{ transform: 'translateY(-9px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'ease-out' });
  e.textContent = n;
}
function contar() {
  if (!$('#n-todos')) return;
  let total = 0;
  for (const j of visibles()) {
    const f = faltan(j), suma = f.flatMap(c => c.premios).filter(p => p.n === j.moneda).reduce((s, p) => s + p.q, 0);
    total += f.length;
    const texto = !f.length ? 'No te falta ninguno' : (f.length === 1 ? 'Te falta 1 código' : `Te faltan ${f.length} códigos`) + (suma ? `: ${num(suma)} ${j.moneda}` : '');
    numero($(`#n-${j.id}`), f.length);
    if ($(`#f-${j.id}`)) $(`#f-${j.id}`).textContent = texto;
    if ($('#resumen') && location.hash === '#' + j.id) $('#resumen').textContent = texto;
  }
  numero($('#n-todos'), total);
  if ($('#total')) $('#total').textContent = total === 1 ? 'Te falta 1 código' : total ? `Te faltan ${total} códigos` : 'Ya usaste todos los códigos';
}

function pintar(entrar = true) {
  if (entrar) usadosAbierto = false;
  const elegir = !mios?.size || location.hash === '#elegir', j = elegir ? null : actual();
  const enlace = (h, texto, icono, color, aqui) => el('a', { href: '#' + h, style: `--c:${color}`, ...(aqui ? { 'aria-current': 'page' } : {}) }, icono, el('span', {}, texto), el('b', { id: 'n-' + h }));
  document.body.classList.toggle('sin-elegir', !mios?.size);
  $('#indice').replaceChildren(...(mios?.size ? [
    enlace('todos', 'Todos', el('span', { className: 'ficha', 'aria-hidden': 'true' }, '∗'), '#e8e8ea', !j && !elegir),
    ...visibles().map(x => enlace(x.id, x.corto, ficha(x), x.color, x === j)),
    el('a', { href: '#elegir', className: 'cambiar', ...(elegir ? { 'aria-current': 'page' } : {}) }, el('span', {}, 'Elegir juegos'))] : []));
  const v = $('#vista');
  v.style.setProperty('--c', j ? j.color : '#e8e8ea');
  v.replaceChildren(...(elegir ? vistaElegir() : j ? vistaJuego(j) : vistaTodos()).filter(Boolean));
  document.title = (j ? j.corto + ': c' : 'C') + 'ódigos gacha';
  pintarUsados();
  contar();
  if (entrar && !quieto) [...v.querySelectorAll('.fila, .opciones label')].slice(0, 12).forEach((f, i) =>
    f.animate([{ transform: 'translateX(-18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: i * 28, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }));
}
addEventListener('hashchange', () => { pintar(); scrollTo(0, 0); $('#indice [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); });

// Usa logos/<juego>.png, .webp o .jpg si existe; si no, queda la letra.
const buscarLogo = async j => {
  for (const x of ['png', 'webp', 'jpg']) {
    const u = `logos/${j.id}.${x}`;
    if (await new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = u; })) return logos.set(j.id, u);
  }
};

(async () => {
  try {
    const bajar = u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); });
    const [js, d] = await Promise.all([bajar('juegos.json'), bajar('codigos.json')]);
    juegos = js; todos = d.codigos; codigos = todos.filter(c => !c.vencido);
    revisado = 'Actualizado el ' + new Date(d.revisado).toLocaleString('es', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
    const antes = leer('juegosOcultos', []), elegidos = leer('misJuegos', antes.length ? juegos.map(j => j.id).filter(x => !antes.includes(x)) : null);
    if (elegidos) mios = new Set(elegidos);
    pintar();
    Promise.all(juegos.map(buscarLogo)).then(() => {
      if (logos.size) document.querySelectorAll('.ficha').forEach(f => {
        const h = f.closest('a')?.hash.slice(1), j = juegos.find(x => x.id === h) || (f.closest('.cabeza') && actual()) || (f.closest('.opciones') && juegos[[...document.querySelectorAll('.opciones label')].indexOf(f.closest('label'))]);
        if (j && logos.has(j.id)) f.replaceWith(ficha(j));
      });
    });
  } catch { $('#vista').replaceChildren(el('p', { className: 'vacio' }, 'No se pudieron cargar los códigos. Recarga la página en un momento.')); }
})();
