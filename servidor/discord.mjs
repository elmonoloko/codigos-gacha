const espera = ms => new Promise(r => setTimeout(r, ms));
export const webhooks = () => (process.env.DISCORD_WEBHOOKS || '').split(/[\s,]+/)
  .filter(u => /^https:\/\/(\w+\.)?discord(app)?\.com\/api\/webhooks\//.test(u));

const texto = p => p.map(x => x.q ? `${x.q.toLocaleString('en-US')} ${x.n}` : x.n).join(', ') || 'Premio sin confirmar';

// nuevos: [{juego, codigo, premios, nota}]  ->  un bloque por juego
export function armarMensajes(nuevos, pagina) {
  const porJuego = new Map();
  for (const c of nuevos) porJuego.set(c.juego, [...(porJuego.get(c.juego) || []), c]);
  const embeds = [];
  for (const [j, lista] of porJuego) for (let i = 0; i < lista.length; i += 8) embeds.push({
    title: `${j.nombre}: ${lista.length === 1 ? 'código nuevo' : lista.length + ' códigos nuevos'}`,
    ...(pagina ? { url: pagina } : {}),
    color: parseInt(j.color.slice(1), 16),
    description: lista.slice(i, i + 8).map(c => {
      const link = j.canje ? `\n[Canjear](${j.canje.replace('{codigo}', encodeURIComponent(c.codigo))})` : '';
      return `\`\`\`${c.codigo}\`\`\`${texto(c.premios).slice(0, 250)}${c.nota ? `\n*${c.nota}*` : ''}${link}`;
    }).join('\n\n'),
    ...(j.canje ? {} : { footer: { text: j.pasos } }),
  });
  // Un embed por mensaje evita pasar el límite de caracteres de Discord.
  return embeds.map(e => ({ username: 'Códigos Gacha', embeds: [e], allowed_mentions: { parse: [] } }));
}

export async function enviar(mensajes) {
  const urls = webhooks();
  let ok = 0;
  for (const [i, url] of urls.entries()) {
    let bien = true;
    for (const m of mensajes) {
      let listo = false;
      for (let n = 0; n < 3 && !listo; n++) {
        try {
          const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(m), signal: AbortSignal.timeout(15000) });
          if (r.ok) listo = true;
          else if (r.status === 429) await espera(((await r.json().catch(() => ({}))).retry_after || 2) * 1000 + 200);
          else { console.log(`Webhook ${i + 1}: Discord respondió ${r.status}`); break; }
        } catch { console.log(`Webhook ${i + 1}: sin conexión`); await espera(1500); }
      }
      bien &&= listo;
      await espera(500);
    }
    if (bien) ok++;
  }
  console.log(`Discord: ${ok} de ${urls.length} webhooks recibieron el aviso`);
  return { total: urls.length, ok };
}
