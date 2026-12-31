// Lee los códigos de cada fuente. Si una página cambia de diseño, se arregla aquí.
const UA = 'codigos-gacha-personal/1.0';
const ENT = { amp: '&', quot: '"', lt: '<', gt: '>', '#x27': "'", '#39': "'", nbsp: ' ' };
const limpiar = s => s.replace(/&([#\w]+);/g, (t, e) => ENT[e] ?? t)
  .replace(/\s*Latest!\s*$/, '').replace(/\s+/g, ' ').trim();
export const codigoValido = c => /^[A-Za-z0-9_-]{3,40}$/.test(c);

// Devuelve [{codigo, premios:[{n,q}], nota}] o lanza error si no reconoce la página.
export function leerGachaGG(html) {
  const i = html.search(/<h2[^>]*>Working codes<\/h2>/);
  if (i < 0) {
    if (/None confirmed at the moment/i.test(html)) return [];
    throw new Error('la página cambió de diseño');
  }
  const fin = html.indexOf('</ul>', i), sig = html.indexOf('<h2', i + 5);
  if (fin < 0 || (sig > 0 && sig < fin)) {
    if (/None confirmed at the moment/i.test(html)) return [];
    throw new Error('no se encontró la lista de códigos');
  }
  const lista = html.slice(i, fin).split(/<li\b[^>]*>/).slice(1).map(li => {
    const codigo = limpiar(li.match(/aria-label="Copy ([^"]+)"/)?.[1] ?? '');
    if (!codigoValido(codigo)) return null;
    const t = li.replace(/<!--[\s\S]*?-->/g, '');
    const premios = [...t.matchAll(/<span[^>]*>([\d,.]+)\s*<\/span>\s*<span[^>]*>([^<]+)<\/span>/g)]
      .map(m => ({ n: limpiar(m[2]), q: Number(m[1].replace(/,/g, '')) }));
    if (!premios.length) {
      const extra = t.replace(/<[^>]+>/g, '|').split('|').map(limpiar).find(x => x && x !== codigo &&
        !/^(New|Copy|Redeemed|Added .*|Rewards? not .*|Doesn.t work.*)$/i.test(x));
      if (extra) premios.push({ n: extra, q: 0 });
    }
    return { codigo, premios, nota: /Doesn.t work for everyone/i.test(t) ? 'Puede no funcionar en todas las cuentas' : '' };
  }).filter(Boolean);
  if (!lista.length) throw new Error('la lista salió vacía');
  return lista;
}

export function leerHoyo(json) {
  if (!Array.isArray(json?.codes)) throw new Error('respuesta inesperada');
  return json.codes.filter(c => c.status === 'OK' && codigoValido(c.code)).map(c => {
    const r = (c.rewards || '').replaceAll('"', '');
    const premios = r.includes('*')
      ? r.split(';').filter(Boolean).map(p => { const [n, q] = p.split('*'); return { n: n.trim(), q: Number((q || '1').replace(/,/g, '')) || 0 }; })
      : r ? [{ n: r, q: 0 }] : [];
    return { codigo: c.code, premios, nota: '' };
  });
}

async function bajar(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r;
}

// principal=true solo si respondió la fuente principal: únicamente entonces se dan códigos por vencidos.
export async function buscar(juego) {
  const errores = [], mapa = new Map();
  let principal = false;
  try {
    for (const c of leerGachaGG(await (await bajar(`https://www.gacha.gg/${juego.gg}/codes`)).text())) mapa.set(c.codigo.toUpperCase(), c);
    principal = true;
  } catch (e) { errores.push('gacha.gg: ' + e.message); }
  if (juego.hoyo) try {
    for (const c of leerHoyo(await (await bajar(`https://hoyo-codes.seria.moe/codes?game=${juego.hoyo}`)).json())) {
      const k = c.codigo.toUpperCase(), ya = mapa.get(k);
      if (!ya) mapa.set(k, c); else if (!ya.premios.length) ya.premios = c.premios;
    }
  } catch (e) { errores.push('hoyo-codes: ' + e.message); }
  return { codigos: [...mapa.values()], principal, algo: principal || mapa.size > 0, errores };
}
