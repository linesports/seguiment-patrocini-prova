/* «Aquesta quinzena»: obrir la quinzena nova, titular i entradeta, fotografia de portada
   i les xifres que la web hi calcula. */
(function () {
  const { N, h, camp, entrada, area, boto, enllac, viu, detalls, surt, avisa } = window.U;
  const ED = window.ED;
  const P = (window.PANTALLES = window.PANTALLES || {});

  const nomQ = (q) => (N.esData(q.inici) && N.esData(q.fi) ? N.nomQuinzena(q) : 'sense dates');
  /** Titular i entradeta d'una quinzena (es creen buits la primera vegada). */
  const veuDe = (id) => { const Qz = (ED.doc.quinzenes = ED.doc.quinzenes || {}); return (Qz[id] = Qz[id] || { titular: '', text: '' }); };
  ED.veuDe = veuDe;

  function obre(id) {
    ED.doc.quinzena = id;
    veuDe(id);
    ED.canvi();
    ED.pinta({ amunt: true });
    ED.vista.ves({ seccio: 'novetats' });
    avisa(`Ara prepares la quinzena ${nomQ(ED.q())}. El client no la veurà fins que publiquis.`);
  }

  function resum(M) {
    const m = ED.model();
    if (!m) return h('p.ajuda', 'Ara mateix no es poden calcular les xifres: mira la pantalla «Publicar».');
    const q = ED.comu.quinzenes[M];
    const l = m.deQuinzena(M);
    const fotos = l.reduce((n, a) => n + a.mitjans.filter((x) => x.tipus === 'imatge').length, 0);
    const videos = l.reduce((n, a) => n + a.mitjans.filter((x) => x.tipus === 'video').length, 0);
    const falten = new Set(ED.revisio().filter((x) => x.nivell === 'bloqueja' && x.ves && x.ves.p === 'estacions' && x.ves.q === q.id).map((x) => x.ves.k));
    const fets = m.fets(l);
    return [
      h('ul.resum',
        h('li', h('b', l.length ? N.quants(l.length, 'acció', 'accions') : 'Cap acció'), ` amb data ${nomQ(q)}. `, enllac('Ves a les accions', () => ED.ves({ p: 'accions' }))),
        h('li', h('b', fotos ? N.quants(fotos, 'fotografia', 'fotografies') : 'Cap fotografia'), videos ? ` i ${N.quants(videos, 'vídeo', 'vídeos')}` : '', '.'),
        h('li', { class: falten.size ? 'falta' : '' }, h('b', falten.size ? `Falten les dades de ${N.quants(falten.size, 'estació', 'estacions')}` : 'Dades de les estacions completes'), '. ', enllac('Ves a les estacions', () => ED.ves({ p: 'estacions', q: q.id }))),
        h('li', h('b', N.quants(m.nSuports(M, 'totes'), 'suport', 'suports')), ` de marca actius el ${N.llarga(q.fi)}. `, enllac('Ves a «On es veu la marca»', () => ED.ves({ p: 'marca' })))),
      h('h3', 'Les xifres de la portada'),
      fets.length
        ? fets.map(([valor, text, accions], i) => surt(`fet-${i}`, [h('b', N.fmt(valor)), ' ', text],
          accions.map((a) => ({ text: `${a.quan} · ${a.titol}`, valor: N.fmt(a.valor), ves: { p: 'accions', id: a.id } })),
          'La web suma les xifres de les accions d’aquest tipus que cauen dins la quinzena. Per canviar-la, corregeix l’acció.'))
        : h('p.ajuda', 'Cap acció de la quinzena té xifra: la portada no n’ensenyarà cap.'),
      h('p.ajuda', 'Quines xifres surten i amb quin text es tria a «Textos».'),
    ];
  }

  /* Enquadrament: el punt de la fotografia que ha de quedar a la vista quan la portada la retalla. */
  function enquadra(veu, p) {
    const pos = () => (veu.portada && veu.portada.src === p.foto.src && veu.portada.accio === p.accio.id ? veu.portada : { x: 50, y: 50 });
    const img = h('img', { src: `../${p.foto.src}`, alt: p.foto.alt || '', draggable: 'false' });
    const punt = h('span.enquadra-punt', { 'aria-hidden': 'true' });
    const marc = h('div.enquadra', { dataset: { f: 'portada' } }, img, punt);
    const rx = h('input', { type: 'range', min: 0, max: 100, step: 1, dataset: { f: 'portada-x' } });
    const ry = h('input', { type: 'range', min: 0, max: 100, step: 1, dataset: { f: 'portada-y' } });
    const posa = () => { const { x, y } = pos(); punt.style.left = `${x}%`; punt.style.top = `${y}%`; rx.value = x; ry.value = y; };
    const fixa = (x, y) => {
      const c = (v) => Math.max(0, Math.min(100, Math.round(v)));
      veu.portada = { accio: p.accio.id, src: p.foto.src, x: c(x), y: c(y) };
      posa();
      ED.canvi();
    };
    const ratoli = (ev) => { const r = img.getBoundingClientRect(); fixa(((ev.clientX - r.left) / r.width) * 100, ((ev.clientY - r.top) / r.height) * 100); };
    marc.addEventListener('pointerdown', (ev) => { ev.preventDefault(); marc.setPointerCapture(ev.pointerId); ratoli(ev); });
    marc.addEventListener('pointermove', (ev) => { if (marc.hasPointerCapture(ev.pointerId)) ratoli(ev); });
    rx.addEventListener('input', () => fixa(+rx.value, pos().y));
    ry.addEventListener('input', () => fixa(pos().x, +ry.value));
    posa();
    return h('div.enquadra-bloc', marc,
      h('div.enquadra-eixos',
        h('p.ajuda', 'Clica el punt de la fotografia que ha de quedar a la vista quan la portada la retalla. A la vista prèvia veus com queda.'),
        camp('Esquerra ↔ dreta', rx), camp('Dalt ↔ baix', ry)));
  }

  function portada(M, veu) {
    const m = ED.model();
    const fotos = m ? m.deQuinzena(M).flatMap((a) => a.mitjans.filter((x) => x.tipus === 'imatge').map((f) => ({ a, f }))) : [];
    if (!fotos.length) {
      return [h('p.ajuda', { dataset: { f: 'portada' } }, 'Aquesta quinzena encara no té fotografies: la portada ensenyarà el calendari dia a dia. Les fotografies s’afegeixen a cada acció.'),
        boto('Ves a les accions', () => ED.ves({ p: 'accions' }))];
    }
    const p = m.portada(M);
    const triada = (x) => p && p.accio.id === x.a.id && p.foto.src === x.f.src;
    return [
      h('p.ajuda', veu.portada && p && p.foto.src === veu.portada.src ? 'Has triat aquesta fotografia.' : 'Si no en tries cap, la web fa servir la primera fotografia de la quinzena.'),
      h('div.miniatures', fotos.map((x) => h('button.miniatura', {
        type: 'button', 'aria-pressed': triada(x) ? 'true' : 'false', title: x.a.titol,
        onclick: () => { veu.portada = { accio: x.a.id, src: x.f.src, x: 50, y: 50 }; ED.canvi(); ED.pinta(); },
      }, h('img', { src: `../${x.f.src}`, alt: x.f.alt || 'Fotografia sense text alternatiu', loading: 'lazy' })))),
      p ? enquadra(veu, p) : null,
    ];
  }

  P.quinzena = function (arrel) {
    const { comu } = ED;
    const Q = comu.quinzenes;
    const M = Math.max(0, ED.idx(ED.doc.quinzena));
    const q = Q[M];
    const Mp = ED.Mpublicat();
    const veu = veuDe(q.id);
    const seguent = Q[M + 1];

    let estat;
    if (Mp < 0) estat = 'Encara no s’ha publicat cap versió de la web.';
    else if (Mp === M) estat = 'És la quinzena que ara veu el client: el que hi canviïs són correccions.';
    else if (Mp < M) estat = `És una quinzena nova: el client encara veu la quinzena ${nomQ(Q[Mp])}.`;
    else estat = `Atenció: el client ja veu una quinzena posterior (${nomQ(Q[Mp])}). Si publiques aquesta, la web tornarà enrere.`;

    const selector = h('select', { dataset: { f: 'tria-quinzena' }, onchange: () => obre(selector.value) },
      Q.map((x, i) => h('option', { value: x.id, selected: i === M }, `${i + 1} · ${nomQ(x)}${i === Mp ? ' · publicada' : ''}`)));

    arrel.append(
      h('header.p-cap',
        h('p.p-sobre', `Quinzena ${M + 1} de ${Q.length} · Temporada ${comu.temporada.nom || ''}`),
        h('h1', `Quinzena ${nomQ(q)}`),
        h('p.p-nota', estat, N.esData(q.publicada) ? ` Dia de publicació previst: ${N.llarga(q.publicada)}.` : ''),
        h('div.p-botons',
          Mp === M && seguent ? boto(`Obre la quinzena següent: ${nomQ(seguent)}`, () => obre(seguent.id), { classe: 'principal', f: 'obre-seguent' }) : null,
          Mp >= 0 && Mp !== M ? boto('Torna a la quinzena publicada', () => obre(Q[Mp].id)) : null,
          camp('Prepara una altra quinzena', selector, { classe: 'en-linia' }))),
      h('section.bloc',
        h('h2', 'Titular i entradeta'),
        camp('Titular', entrada(veu, 'titular', { f: 'titular', max: 140, placeholder: 'Una frase: què ha passat aquesta quinzena' }), { ajuda: 'La frase gran de la portada.' }),
        camp('Entradeta', area(veu, 'text', { f: 'text', files: 3, placeholder: 'Dues o tres línies que ho expliquin' }), { ajuda: 'El text de sota el titular.' })),
      h('section.bloc', h('h2', 'Què hi ha aquesta quinzena'), viu(() => resum(M))),
      h('section.bloc', h('h2', 'Fotografia de portada'), portada(M, veu)),
    );
    if (M > 0) {
      arrel.append(detalls('anteriors', `Titulars de les quinzenes anteriors (${M})`,
        [h('p.ajuda', 'Surten al «Diari de la temporada». Es poden corregir quan calgui.'),
          Q.slice(0, M).map((x, i) => ({ x, i })).reverse().map(({ x, i }) => {
            const v = veuDe(x.id);
            return h('div.anterior', h('h3', `Quinzena ${i + 1} · ${nomQ(x)}`),
              camp('Titular', entrada(v, 'titular', { f: `titular-${x.id}`, max: 140 })),
              camp('Entradeta', area(v, 'text', { files: 2 })));
          })],
        { classe: 'bloc' }));
    }
  };
})();
