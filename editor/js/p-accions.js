/* «Accions»: afegir, editar, duplicar i esborrar accions; corregir-ne la xifra des de la llista. */
(function () {
  const { N, $, h, uid, camp, entrada, area, data, tria, numero, boto, enllac, viu, detalls, surt, avisos, avisa, confirma, demana } = window.U;
  const ED = window.ED;
  const P = (window.PANTALLES = window.PANTALLES || {});

  const nomQ = (q) => (N.esData(q.inici) && N.esData(q.fi) ? N.nomQuinzena(q) : 'sense dates');
  const estacions = () => ED.comu.ordre.filter((k) => ED.doc.marca.estacions.includes(k));
  const nomEst = (k) => (ED.comu.estacions[k] || { nom: k }).nom;
  function onEs(a) {
    if ((a.estacions || []).length) return a.estacions.map(nomEst).join(' · ');
    if (a.lloc) return (ED.doc.llocs.find((l) => l.id === a.lloc) || { nom: 'Fora d’estació' }).nom;
    return a.totes ? 'Totes les estacions' : 'Sense estació';
  }

  function obre(id) {
    ED.sel.accio = id;
    ED.pinta({ amunt: true });
    ED.vista.ves({ accio: id });
  }
  function tanca() {
    ED.sel.accio = null;
    ED.pinta({ amunt: true });
  }
  function nova() {
    const est = estacions();
    const a = { id: uid('accio'), tipus: (ED.doc.tipus[0] || {}).id || '', titol: '', text: '', data: '', fins: '', estacions: est.length === 1 ? [est[0]] : [], totes: false, lloc: '', valor: null, mitjans: [] };
    ED.doc.accions.push(a);
    ED.canvi();
    obre(a.id);
    const t = $('[data-f="titol"]');
    if (t) t.focus();
  }
  function duplica(a) {
    const b = { ...N.clona(a), id: uid('accio'), data: '', fins: '', valor: null, mitjans: [] };
    ED.doc.accions.push(b);
    ED.canvi();
    obre(b.id);
    avisa('Còpia creada sense data, xifra ni fotografies: posa-hi les d’aquesta vegada.');
  }
  async function esborra(a) {
    const ok = await confirma({ titol: 'Esborra l’acció', cos: h('p', `«${N.net(a.titol) || 'Acció sense títol'}» deixarà de sortir a la web quan publiquis. Ho pots desfer amb «Desfés».`), accepta: 'Esborra', perill: true });
    if (!ok) return;
    ED.doc.accions = ED.doc.accions.filter((x) => x.id !== a.id);
    for (const v of Object.values(ED.doc.quinzenes || {})) if (v.portada && v.portada.accio === a.id) delete v.portada;
    ED.sel.accio = null;
    ED.canvi();
    ED.pinta();
    avisa('Acció esborrada. Pots desfer-ho amb «Desfés».');
  }

  /* ---------- llista ---------- */
  function fila(a, T, problemes) {
    const t = T.get(a.tipus);
    const p = problemes.get(a.id);
    return h('li.fila', { class: p || '', dataset: { f: `a-${a.id}` } },
      h('span.fila-data', N.esData(a.data) ? N.interval(a.data, N.esData(a.fins) ? a.fins : '') : 'sense data'),
      h('button.fila-titol', { type: 'button', onclick: () => obre(a.id) },
        h('b', N.net(a.titol) || 'Acció sense títol'),
        h('span', `${t ? t.nom : 'Sense tipus'} · ${onEs(a)}${(a.mitjans || []).length ? ` · ${N.quants(a.mitjans.length, 'fitxer', 'fitxers')}` : ''}`),
        p ? h('i', p === 'bloqueja' ? 'Li falta alguna cosa per publicar' : 'Té un avís') : null),
      h('label.fila-xifra', numero(a, 'valor', { f: `valor-${a.id}`, placeholder: '—' }), h('span', t ? t.unitat : '')),
      h('span.fila-botons', boto('Duplica', () => duplica(a), { classe: 'discret' }), boto('Esborra', () => esborra(a), { classe: 'discret' })));
  }

  function xifres() {
    const m = ED.model();
    if (!m) return h('p.ajuda', 'Ara mateix no es poden calcular.');
    const s = m.ORDRE.includes(ED.sel.estacioXifres) ? ED.sel.estacioXifres : 'totes';
    const files = m.pautes(m.M, s);
    return files.length
      ? files.map((f) => surt(`pauta-${f.tipus}`, [h('b', N.fmt(f.valor)), ` ${f.que} · ${N.fmt(f.n)} ${f.unitatN}`, f.comuna ? ' (no canvia amb l’estació)' : ''],
        f.accions.map((a) => ({ text: `${a.quan} · ${a.titol} · ${a.on}`, valor: N.fmt(a.valor), ves: { p: 'accions', id: a.id } })),
        `${f.nom}: la suma de les accions d’aquest tipus des de l’inici de temporada fins al ${N.llarga(m.Q[m.M].fi)}.`))
      : h('p.ajuda', 'Encara no hi ha accions amb xifra.');
  }

  function llistat(arrel) {
    const { comu, doc } = ED;
    const Q = comu.quinzenes;
    const M = Math.max(0, ED.idx(doc.quinzena));
    const T = new Map(doc.tipus.map((t) => [t.id, t]));
    const problemes = new Map();
    for (const x of ED.revisio()) if (x.ves && x.ves.p === 'accions' && x.ves.id && x.nivell !== 'nota' && problemes.get(x.ves.id) !== 'bloqueja') problemes.set(x.ves.id, x.nivell);
    const grups = Q.map(() => []);
    const senseData = [];
    for (const a of doc.accions) (N.esData(a.data) ? grups[ED.qDe(a.data)] : senseData).push(a);
    grups.forEach((g) => g.sort((a, b) => b.data.localeCompare(a.data)));
    const llista = (l) => h('ol.files', l.map((a) => fila(a, T, problemes)));
    const afegeix = () => boto('Afegeix una acció', nova, { classe: 'principal', f: 'nova-accio' });

    arrel.append(h('header.p-cap', h('h1', 'Accions'),
      h('p.p-nota', 'Cada acció surt a la web amb la data, el lloc, el text, la xifra i les fotografies. La xifra es pot corregir aquí mateix.'),
      h('div.p-botons', afegeix())));
    if (senseData.length) arrel.append(h('section.bloc.falta', h('h2', 'Sense data'), h('p.ajuda', 'Sense data no surten a la web i no es pot publicar.'), llista(senseData)));
    arrel.append(h('section.bloc', h('h2', `Quinzena ${nomQ(Q[M])}`), h('p.ajuda', 'La quinzena que es prepara.'),
      grups[M].length ? llista(grups[M]) : h('p.buit', 'Encara no hi ha cap acció en aquesta quinzena.')));
    const anteriors = [];
    for (let i = M - 1; i >= 0; i--) {
      anteriors.push(detalls(`g-${Q[i].id}`, [h('span', `Quinzena ${i + 1} · ${nomQ(Q[i])}`), h('span.compte', grups[i].length ? N.quants(grups[i].length, 'acció', 'accions') : 'cap acció')],
        grups[i].length ? llista(grups[i]) : h('p.buit', 'Cap acció.'), { classe: 'grup' }));
    }
    if (anteriors.length) arrel.append(h('section.bloc', h('h2', 'Quinzenes anteriors'), h('p.ajuda', 'Ja publicades. Obre’n una per corregir-ne una acció o una xifra.'), anteriors));
    const futures = grups.slice(M + 1).flat();
    if (futures.length) arrel.append(h('section.bloc', h('h2', 'Més endavant'), h('p.ajuda', `Tenen data posterior al ${N.curta(Q[M].fi)}: no surten a la web fins que es publiqui la seva quinzena.`), llista(futures)));

    const m = ED.model();
    const tria = h('select', { 'aria-label': 'Estació', onchange: () => { ED.sel.estacioXifres = tria.value; ED.refresca(); } },
      h('option', { value: 'totes' }, 'Totes les estacions'), (m ? m.ORDRE : []).map((k) => h('option', { value: k, selected: ED.sel.estacioXifres === k }, nomEst(k))));
    arrel.append(detalls('xifres-temporada', 'D’on surten les xifres de «La temporada fins ara»',
      [h('p.ajuda', 'Són les mateixes xifres que veu el client a l’apartat 02, amb el mateix càlcul. Tria una estació per veure el que hi surt quan el client la selecciona.'),
        m && !m.unica ? camp('Estació', tria, { classe: 'en-linia' }) : null, viu(xifres)], { classe: 'bloc' }));
  }

  /* ---------- fitxa d'una acció ---------- */
  function onCau(a) {
    const { comu, doc } = ED;
    const Q = comu.quinzenes;
    const T = comu.temporada;
    if (!N.esData(a.data)) return 'Sense data, l’acció no surt a la web.';
    if (a.data < T.inici || a.data > T.fi) return `Aquesta data és fora de la temporada (${N.curta(T.inici)} – ${N.curta(T.fi)}).`;
    const i = ED.qDe(a.data);
    const M = Math.max(0, ED.idx(doc.quinzena));
    if (a.data > Q[M].fi) return `Cau a la quinzena ${nomQ(Q[i])}: no sortirà a la web fins que es publiqui aquella quinzena.`;
    return i === M ? `Cau a la quinzena que es prepara (${nomQ(Q[i])}): sortirà a «Novetats».` : `Cau a una quinzena anterior (${nomQ(Q[i])}): sortirà al «Diari de la temporada».`;
  }

  function llocBloc(a) {
    const est = estacions();
    const unica = est.length === 1;
    const mode = (a.estacions || []).length ? 'estacions' : a.lloc ? 'fora' : a.totes && !unica ? 'totes' : 'estacions';
    async function nouLloc() {
      const r = await demana({ titol: 'Lloc fora d’estació', camps: [{ clau: 'nom', etiqueta: 'Nom del lloc', placeholder: 'Per exemple: Hotel de la vall' }] });
      if (!r) return null;
      const l = { id: uid('lloc'), nom: r.nom };
      ED.doc.llocs.push(l);
      return l.id;
    }
    async function posa(m) {
      if (m === 'estacions') { a.totes = false; a.lloc = ''; a.estacions = unica ? [est[0]] : []; }
      if (m === 'totes') { a.estacions = []; a.totes = true; a.lloc = ''; }
      if (m === 'fora') {
        const id = (ED.doc.llocs[0] || {}).id || (await nouLloc());
        if (id) { a.estacions = []; a.totes = true; a.lloc = id; }
      }
      ED.canvi();
      ED.pinta();
    }
    const radio = (valor, text) => h('label.casella', h('input', { type: 'radio', name: 'on', checked: mode === valor, onchange: () => posa(valor), dataset: { f: `on-${valor}` } }), h('span', text));
    const marca = (k) => h('label.casella', h('input', {
      type: 'checkbox', checked: a.estacions.includes(k), dataset: { f: `est-${k}` },
      onchange: (ev) => { const s = new Set(a.estacions); if (ev.target.checked) s.add(k); else s.delete(k); a.estacions = est.filter((x) => s.has(x)); a.totes = false; a.lloc = ''; ED.canvi(); },
    }), h('span', nomEst(k)));
    const llocs = h('select', {
      'aria-label': 'Lloc',
      onchange: async () => { if (llocs.value === '+') { const id = await nouLloc(); if (id) a.lloc = id; } else a.lloc = llocs.value; ED.canvi(); ED.pinta(); },
    }, ED.doc.llocs.map((l) => h('option', { value: l.id, selected: a.lloc === l.id }, l.nom)), h('option', { value: '+' }, 'Afegeix un lloc…'));
    return [
      h('div.opcions', { role: 'radiogroup', 'aria-label': 'On s’ha fet' },
        radio('estacions', unica ? `A ${nomEst(est[0])}` : 'A estacions concretes'), unica ? null : radio('totes', 'A totes les estacions'), radio('fora', 'Fora d’estació')),
      mode === 'estacions' && !unica ? h('div.opcions.sagnat', est.map(marca)) : null,
      mode === 'totes' ? h('p.ajuda', 'Per a newsletters, sortejos i accions que no són de cap estació concreta. Quan el client tria una estació, la web les marca com a comunes a totes.') : null,
      mode === 'fora' ? [camp('Lloc', llocs, { classe: 'en-linia' }), h('p.ajuda', 'La web hi posa el nom del lloc. Compta com una acció comuna a totes les estacions.')] : null,
    ];
  }

  function fitxa(arrel, a) {
    const { comu, doc } = ED;
    const T = comu.temporada;
    const t = doc.tipus.find((x) => x.id === a.tipus);
    const M = Math.max(0, ED.idx(doc.quinzena));
    const veu = ED.veuDe(comu.quinzenes[M].id);
    const esDeLaQuinzena = N.esData(a.data) && ED.qDe(a.data) === M;
    arrel.append(
      h('p.torna', enllac('← Totes les accions', tanca)),
      h('header.p-cap', h('h1', { dataset: { f: 'accio' } }, 'Acció'),
        h('div.p-botons', boto('Duplica', () => duplica(a)), boto('Esborra', () => esborra(a), { classe: 'perill-suau' }))),
      viu(() => avisos(ED.revisio().filter((x) => x.ves && x.ves.p === 'accions' && x.ves.id === a.id))),
      h('section.bloc',
        camp('Tipus d’acció', tria(a, 'tipus', doc.tipus.map((x) => [x.id, x.nom]), { repinta: true, f: 'tipus' })),
        camp('Títol', entrada(a, 'titol', { f: 'titol', max: 120 })),
        camp('Text', area(a, 'text', { files: 3, f: 'text-accio' }), { ajuda: 'Una o dues frases: què s’ha fet.' }),
        h('div.parell',
          camp('Data', data(a, 'data', { f: 'data', min: T.inici, max: T.fi })),
          camp('Fins al (si dura més d’un dia)', data(a, 'fins', { f: 'fins', min: T.inici, max: T.fi }))),
        viu(() => onCau(a), 'p.ajuda')),
      h('section.bloc', h('h2', 'On'), llocBloc(a)),
      h('section.bloc', h('h2', 'Xifra'),
        camp(t ? t.etiqueta : 'Xifra', numero(a, 'valor', { f: 'valor' }), { classe: 'curt', ajuda: t ? `En ${t.unitat}. Si encara no la tens, deixa-la en blanc: la revisió t’ho recordarà.` : 'Tria primer el tipus d’acció.' })),
      h('section.bloc', h('h2', 'Fotografies i vídeo'),
        U.galeria({
          troba: () => ED.doc.accions.find((x) => x.id === a.id),
          portada: esDeLaQuinzena ? {
            es: (m) => !!veu.portada && veu.portada.accio === a.id && veu.portada.src === m.src,
            posa: (m) => { veu.portada = { accio: a.id, src: m.src, x: 50, y: 50 }; ED.canvi(); ED.pinta(); avisa('És la fotografia de portada. L’enquadrament s’ajusta a «Aquesta quinzena».'); },
          } : null,
        })),
    );
  }
  const U = window.U;

  P.accions = function (arrel) {
    const a = ED.sel.accio && ED.doc.accions.find((x) => x.id === ED.sel.accio);
    if (a) return fitxa(arrel, a);
    ED.sel.accio = null;
    return llistat(arrel);
  };
})();
