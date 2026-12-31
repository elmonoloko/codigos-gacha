const $ = s => document.querySelector(s);
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const usados = new Set(leer('usados', []));
const ocultos = new Set(leer('juegosOcultos', []));
const num = n => n.toLocaleString('en-US');
let juegos = [], codigos = [], reloj;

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
const moneda = (c, j) => c.premios.filter(p => p.n === j.moneda).reduce((s, p) => s + p.q, 0);

function acciones(c, j) {
  const usado = usados.has(id(c));
  const marca = el('button', { type: 'button', className: 'marca', 'aria-pressed': usado }, usado ? 'Deshacer' : 'Ya lo usé');
  marca.onclick = () => {
    usados.has(id(c)) ? usados.delete(id(c)) : usados.add(id(c));
    guardar('usados', [...usados]);
    const si = usados.has(id(c));
    // El mismo boleto puede estar en la lista y en el destacado.
    for (const b of document.querySelectorAll('.boleto')) if (b.dataset.id === id(c)) {
      b.classList.toggle('usado', si);
      const m = b.querySelector('.marca');
      m.textContent = si ? 'Deshacer' : 'Ya lo usé'; m.setAttribute('aria-pressed', si);
    }
    contar();
  };
  const directo = j.canje?.includes('{codigo}');
  return el('div', { className: 'acciones' },
    el('button', { type: 'button', className: j.canje ? '' : 'fuerte', onclick: () => copiar(c.codigo) }, 'Copiar'),
    j.canje ? el('a', { className: 'fuerte', target: '_blank', rel: 'noopener', href: j.canje.replace('{codigo}', encodeURIComponent(c.codigo)), onclick: () => { if (!directo) copiar(c.codigo); } }, 'Canjear') : '',
    marca);
}

function boleto(c, j) {
  const usado = usados.has(id(c)), principal = moneda(c, j);
  const resto = c.premios.filter(p => !principal || p.n !== j.moneda).map(p => p.q ? `${num(p.q)} ${p.n}` : p.n).join(', ');
  const nuevo = c.visto && Date.now() - Date.parse(c.visto) < 3 * 864e5;
  const li = el('li', { className: 'boleto' + (usado ? ' usado' : '') },
    el('div', { className: 'talon' }, principal ? el('b', {}, num(principal)) : '', el('span', {}, principal ? j.moneda : c.premios.length ? 'Materiales' : 'Premio sin confirmar')),
    el('div', { className: 'cuerpo' },
      el('div', {},
        el('div', {}, el('span', { className: 'codigo' }, c.codigo), nuevo ? el('span', { className: 'nuevo' }, 'Nuevo') : ''),
        resto ? el('p', { className: 'premio' }, resto) : '',
        c.nota ? el('p', { className: 'nota' }, c.nota) : ''),
      acciones(c, j)));
  li.dataset.id = id(c);
  return li;
}

function contar() {
  let total = 0;
  for (const j of juegos) {
    if (ocultos.has(j.id)) continue;
    const faltan = codigos.filter(c => c.juego === j.id && !usados.has(id(c)));
    total += faltan.length;
    const suma = faltan.reduce((s, c) => s + moneda(c, j), 0);
    $(`#n-${j.id}`).textContent = faltan.length;
    $(`#f-${j.id}`).textContent = !faltan.length ? 'No te falta ninguno' :
      suma ? `Te faltan ${num(suma)} ${j.moneda}` : faltan.length === 1 ? 'Te falta 1 código' : `Te faltan ${faltan.length} códigos`;
  }
  destacar();
  $('#titulo').textContent = total === 1 ? 'Te falta 1 código' : total ? `Te faltan ${total} códigos` : 'Ya usaste todos los códigos';
}

function pintar() {
  const nav = $('#indice'), main = $('#lista');
  nav.replaceChildren(); main.replaceChildren();
  for (const j of juegos.filter(j => !ocultos.has(j.id))) {
    nav.append(el('a', { href: '#' + j.id, style: `--c:${j.color}` }, j.corto, el('b', { id: 'n-' + j.id })));
    const suyos = codigos.filter(c => c.juego === j.id).sort((a, b) => (b.visto || '').localeCompare(a.visto || ''));
    main.append(el('section', { id: j.id, style: `--c:${j.color}` },
      el('div', { className: 'titulo' }, el('h2', {}, j.nombre),
        el('button', { type: 'button', className: 'ocultarjuego', onclick: () => { ocultos.add(j.id); guardar('juegosOcultos', [...ocultos]); pintar(); avisar(`${j.corto} oculto. Puedes mostrarlo desde la lista de juegos.`); } }, 'No lo juego')),
      el('p', { className: 'falta', id: 'f-' + j.id }),
      el('p', { className: 'como' }, j.pasos),
      suyos.length ? el('ul', { className: 'boletos' }, ...suyos.map(c => boleto(c, j)))
        : el('p', { className: 'vacio' }, 'No hay códigos activos ahora. Aparecerán aquí cuando salga uno.')));
  }
  for (const j of juegos.filter(j => ocultos.has(j.id)))
    nav.append(el('button', { type: 'button', onclick: () => { ocultos.delete(j.id); guardar('juegosOcultos', [...ocultos]); pintar(); } }, j.corto, el('small', {}, 'Mostrar')));
  contar();
}

// Destacado: el código más reciente que todavía no usas.
function destacar() {
  const c = codigos.filter(c => c.visto && !usados.has(id(c)) && !ocultos.has(c.juego))
    .sort((a, b) => b.visto.localeCompare(a.visto))[0];
  if (!c) return $('#ultimo').replaceChildren();
  const j = juegos.find(x => x.id === c.juego);
  const premio = c.premios.map(p => p.q ? `${num(p.q)} ${p.n}` : p.n).join(', ') || 'Premio sin confirmar';
  $('#ultimo').replaceChildren(el('article', { style: `--c:${j.color}` },
    el('div', {}, el('h2', {}, `Lo más reciente: ${j.nombre}`), el('div', { className: 'codigo' }, c.codigo), el('p', {}, premio)),
    acciones(c, j)));
}

const casilla = $('#ocultar');
casilla.checked = leer('soloPendientes', false);
const filtrar = () => document.body.classList.toggle('solo-pendientes', casilla.checked);
casilla.onchange = () => { guardar('soloPendientes', casilla.checked); filtrar(); };
filtrar();

(async () => {
  try {
    const bajar = u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); });
    const [js, d] = await Promise.all([bajar('juegos.json'), bajar('codigos.json')]);
    juegos = js; codigos = d.codigos.filter(c => !c.vencido);
    $('#revisado').textContent = 'Lista actualizada el ' + new Date(d.revisado).toLocaleString('es', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
    pintar();
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  } catch { $('#lista').replaceChildren(el('p', { className: 'vacio' }, 'No se pudieron cargar los códigos. Recarga la página en un momento.')); }
})();
