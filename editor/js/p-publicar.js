/* «Publicar»: què falta, què canvia, publicar amb una confirmació i tornar a una versió anterior. */
(function () {
  const U = window.U;
  const { N, h, boto, enllac, viu, detalls, avisa, confirma } = U;
  const ED = window.ED;
  const P = (window.PANTALLES = window.PANTALLES || {});

  const nomQ = (id) => { const q = ED.comu.quinzenes.find((x) => x.id === id); return q && N.esData(q.inici) && N.esData(q.fi) ? N.nomQuinzena(q) : ''; };
  const quan = (iso) => { const d = new Date(iso); return `${d.toLocaleDateString('ca', { day: 'numeric', month: 'long', year: 'numeric' })}, ${d.toLocaleTimeString('ca', { hour: '2-digit', minute: '2-digit' })}`; };

  function revisio() {
    const r = ED.revisio();
    const de = (n) => r.filter((x) => x.nivell === n);
    const b = de('bloqueja');
    const a = de('avisa');
    const n = de('nota');
    const grup = (titol, items, classe) => (items.length ? h('div.revisio-grup', { class: classe }, h('h3', titol), U.avisos(items, { ves: true })) : null);
    return [
      !b.length && !a.length ? h('p.tot-be', 'Tot a punt: no falta res.') : null,
      grup(`Cal resoldre-ho abans de publicar (${b.length})`, b, 'bloqueja'),
      grup(`Convé mirar-ho (${a.length}) · no impedeix publicar`, a, 'avisa'),
      grup('Per saber-ho', n, 'nota'),
    ];
  }

  function canvis() {
    if (!ED.hiHaCanvis()) return h('p.ajuda', 'L’esborrany és igual que la versió publicada: no hi ha res per publicar.');
    return h('ul.canvis', ED.canvisWeb().map((t) => h('li', t)));
  }

  async function publica() {
    const r = ED.revisio();
    if (r.some((x) => x.nivell === 'bloqueja') || !ED.hiHaCanvis()) return;
    const av = r.filter((x) => x.nivell === 'avisa');
    const ok = await confirma({
      titol: `Publica la quinzena ${nomQ(ED.doc.quinzena)}`,
      cos: [h('p', 'El client veurà aquests canvis:'), h('ul.canvis', ED.canvisWeb().map((t) => h('li', t))),
        av.length ? h('p.dialeg-avis', `Hi ha ${N.quants(av.length, 'avís', 'avisos')} que no impedeixen publicar.`) : null,
        h('p.ajuda', 'La versió que hi ha ara es guarda: hi podràs tornar.')],
      accepta: 'Publica',
    });
    if (!ok) return;
    try {
      await ED.desaAra();
      const x = await ED.api('POST', 'publica');
      ED.posa({ publicat: x.publicat, versions: x.versions });
      ED.sel.acabaDePublicar = { falten: x.falten || [] };
      ED.despresDePublicar();
      avisa('Publicat. La web del client ja ensenya aquesta versió.');
    } catch (e) {
      avisa(`No s’ha publicat: ${e.message}${e.dades && e.dades.bloqueja ? ` ${e.dades.bloqueja[0]}` : ''}`, true);
    }
    ED.pinta();
  }

  async function recupera(v) {
    const tambe = h('input', { type: 'checkbox' });
    const ok = await confirma({
      titol: 'Torna a aquesta versió',
      cos: [h('p', `El client tornarà a veure la web tal com es va publicar el ${quan(v.quan)} (quinzena ${nomQ(v.quinzena)}).`),
        h('p', 'El teu esborrany no es toca: hi pots continuar treballant i tornar a publicar quan vulguis.'),
        h('label.casella', tambe, h('span', 'Torna també l’esborrany a aquella versió (es perden els canvis que no has publicat)'))],
      accepta: 'Torna-hi',
    });
    if (!ok) return;
    try {
      await ED.desaAra();
      const x = await ED.api('POST', 'recupera', null, `&versio=${encodeURIComponent(v.id)}${tambe.checked ? '&esborrany=1' : ''}`);
      ED.posa({ publicat: x.publicat, versions: x.versions });
      if (x.esborrany) { ED.posa({ comu: x.esborrany.comu, doc: x.esborrany.doc }); ED.reinicia(); ED.vista.envia(); } else ED.despresDePublicar();
      ED.sel.acabaDePublicar = null;
      avisa(`El client torna a veure la versió del ${quan(v.quan)}.`);
    } catch (e) {
      avisa(`No s’ha pogut tornar a la versió: ${e.message}`, true);
    }
    ED.pinta();
  }

  async function descarta() {
    const pub = ED.publicat;
    if (!pub) return;
    const ok = await confirma({
      titol: 'Descarta els canvis de l’esborrany',
      cos: [h('p', `L’esborrany tornarà a ser igual que la versió publicada el ${quan(pub.quan)}. Es perden tots els canvis que no has publicat.`), h('p', 'Això no es pot desfer.')],
      accepta: 'Descarta els canvis', perill: true,
    });
    if (!ok) return;
    try {
      await ED.desaAra();
      const x = await ED.api('POST', 'recupera', null, `&versio=${encodeURIComponent(pub.versio)}&esborrany=1`);
      ED.posa({ publicat: x.publicat, versions: x.versions, comu: x.esborrany.comu, doc: x.esborrany.doc });
      ED.sel.accio = null;
      ED.reinicia();
      ED.vista.envia();
      avisa('L’esborrany torna a ser igual que la versió publicada.');
    } catch (e) {
      avisa(`No s’han pogut descartar els canvis: ${e.message}`, true);
    }
    ED.pinta();
  }

  async function puja() {
    const ok = await confirma({ titol: 'Puja la web al núvol', cos: h('p', 'Es pujarà al servidor la versió publicada. A partir d’aquell moment és la que veu el client.'), accepta: 'Puja-la' });
    if (!ok) return;
    ED.sel.pujant = true; ED.pinta();
    try {
      const x = await ED.api('POST', 'puja');
      ED.sel.pujada = { ok: true, text: x.sortida || 'Fet.' };
      avisa('La web s’ha pujat al núvol.');
    } catch (e) {
      ED.sel.pujada = { ok: false, text: (e.dades && e.dades.sortida) || e.message };
      avisa('No s’ha pogut pujar la web al núvol.', true);
    }
    ED.sel.pujant = false; ED.pinta();
  }

  P.publicar = function (arrel) {
    const pub = ED.publicat;
    const boto0 = () => {
      const bloqueja = ED.revisio().filter((x) => x.nivell === 'bloqueja').length;
      const canvis0 = ED.hiHaCanvis();
      return [
        boto(`Publica la quinzena ${nomQ(ED.doc.quinzena)}`, publica, { classe: 'principal gran', disabled: !!bloqueja || !canvis0, f: 'publica' }),
        h('p.ajuda', bloqueja ? `No es pot publicar: ${bloqueja === 1 ? 'hi ha un punt' : `hi ha ${bloqueja} punts`} per resoldre.` : canvis0 ? 'Se’t demanarà una confirmació. Desar no publica: el client no veu res fins que no publiques.' : 'No hi ha cap canvi per publicar.'),
      ];
    };
    arrel.append(
      h('header.p-cap', h('h1', 'Publicar'),
        h('p.p-nota', 'L’esborrany es desa sol mentre treballes, però el client només veu el que publiques.')),
      h('section.bloc.estats',
        h('div.estat-caixa', h('p.p-sobre', 'El que veu el client'),
          pub ? [h('p.estat-gran', `Quinzena ${nomQ(pub.font.doc.quinzena)}`), h('p.ajuda', `Publicada el ${quan(pub.quan)}.`), h('p', h('a', { href: '../index.html', target: '_blank', rel: 'noopener' }, 'Obre la web publicada'))]
            : h('p.estat-gran', 'Encara no s’ha publicat res')),
        h('div.estat-caixa', h('p.p-sobre', 'El teu esborrany'),
          h('p.estat-gran', `Quinzena ${nomQ(ED.doc.quinzena)}`),
          viu(() => (ED.hiHaCanvis() ? 'Amb canvis sense publicar.' : 'Igual que la versió publicada.'), 'p.ajuda'),
          viu(() => (pub && ED.hiHaCanvis() ? enllac('Descarta els canvis', descarta, { classe: 'descarta' }) : null), 'p'))),
      h('section.bloc', { dataset: { f: 'revisio' } }, h('h2', 'Abans de publicar'), viu(revisio)),
      h('section.bloc', h('h2', 'Què canviarà a la web'), viu(canvis)),
      h('section.bloc.publica', viu(boto0)));

    // on és la web i com es puja
    const cfg = ED.config || {};
    const fet = ED.sel.acabaDePublicar;
    arrel.append(h('section.bloc', h('h2', 'On és la web'),
      fet && fet.falten.length ? h('p.falta', `Atenció: no s’han trobat aquests fitxers en preparar la web: ${fet.falten.join(', ')}.`) : null,
      h('p.ajuda', 'En publicar, la web queda preparada en aquesta carpeta, a punt per pujar al servidor:'),
      h('p.cami', cfg.sortida || ''),
      cfg.puja
        ? [boto(ED.sel.pujant ? 'Pujant…' : 'Puja-la al núvol', puja, { disabled: !pub || ED.sel.pujant, f: 'puja' }),
          ED.sel.pujada ? h('pre.sortida', { class: ED.sel.pujada.ok ? '' : 'falta' }, ED.sel.pujada.text) : null]
        : h('p.ajuda', 'Encara no hi ha cap servidor configurat. Quan n’hi hagi, aquí hi haurà el botó «Puja-la al núvol» i publicar-la serà un clic més.')));

    // versions
    const vs = ED.versions || [];
    arrel.append(h('section.bloc', { dataset: { f: 'versions' } }, h('h2', 'Versions publicades'),
      vs.length ? h('ol.versions', vs.map((v) => h('li', { class: v.actual ? 'actual' : '' },
        h('div.versio-cap', h('b', quan(v.quan)), h('span', `Quinzena ${nomQ(v.quinzena)}`), v.actual ? h('i', 'És la que veu el client') : boto('Torna a aquesta versió', () => recupera(v), { f: `recupera-${v.id}` })),
        detalls(`v-${v.id}`, 'Què es va publicar', h('ul.canvis', (v.resum || []).map((t) => h('li', t))), { classe: 'grup' }))))
        : h('p.buit', 'Encara no hi ha cap versió.')));
  };
})();
