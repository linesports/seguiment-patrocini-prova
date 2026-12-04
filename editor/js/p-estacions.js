/* «Estacions»: dades d'FGC per estació i quinzena (comunes a totes les marques),
   calendari de la temporada i fitxa de cada estació. */
(function () {
  const { N, h, camp, entrada, data, tria, numero, boto, viu, detalls, avisa, confirma } = window.U;
  const ED = window.ED;
  const P = (window.PANTALLES = window.PANTALLES || {});

  const nomQ = (q) => (N.esData(q.inici) && N.esData(q.fi) ? N.nomQuinzena(q) : 'sense dates');

  /* Una cel·la de la taula: crea el període quan s'hi escriu i el treu si queda buit. */
  const cella = (k, qid, c) => ({
    get v() { return (((ED.comu.estacions[k].periodes || {})[qid]) || {})[c]; },
    set v(x) {
      const e = ED.comu.estacions[k];
      const Pd = (e.periodes = e.periodes || {});
      const p = (Pd[qid] = Pd[qid] || {});
      if (x == null) delete p[c]; else p[c] = x;
      if (!Object.keys(p).length) delete Pd[qid];
    },
  });

  function dades(arrel) {
    const { comu, doc } = ED;
    const Q = comu.quinzenes;
    const M = Math.max(0, ED.idx(doc.quinzena));
    const qid = Q.some((q) => q.id === ED.sel.qEst) ? ED.sel.qEst : Q[M].id;
    const i = ED.idx(qid);
    const q = Q[i];
    const dies = N.esData(q.inici) && N.esData(q.fi) ? N.diesEntre(q.inici, q.fi) + 1 : 0;
    const incompleta = (x) => comu.ordre.some((k) => N.CAMPS_ESTACIO.some(([c]) => !N.esNum((((comu.estacions[k].periodes || {})[x.id]) || {})[c])));
    const sel = h('select', { dataset: { f: 'tria-q-estacions' }, onchange: () => { ED.sel.qEst = sel.value; ED.pinta(); } },
      Q.map((x, j) => h('option', { value: x.id, selected: x.id === qid }, `${j + 1} · ${nomQ(x)}${j === M ? ' · la que es prepara' : ''}${j <= M && incompleta(x) ? ' · incompleta' : ''}`)));
    const fila = (k) => {
      const e = comu.estacions[k];
      const fora = !doc.marca.estacions.includes(k);
      const nom = `${e.nom}, `;
      const n = (c, o) => { const el = numero(cella(k, qid, c), 'v', { f: `${c}-${k}`, ...o }); el.setAttribute('aria-label', nom + o.nom); return el; };
      return h('tr', { dataset: { f: `est-${k}` } },
        h('th', { scope: 'row' }, e.nom, fora ? h('small', 'No surt a la web d’aquesta marca') : null),
        h('td', n('diesOberts', { nom: 'dies oberts' }), h('small', dies ? `de ${dies}` : '')),
        h('td', n('visites', { nom: 'visites' })),
        h('td', n('km', { nom: 'km oberts', decimals: true }), h('small', e.domini ? `de ${N.dec(e.domini.km)}` : '')),
        h('td', n('pistes', { nom: 'pistes obertes' }), h('small', e.domini ? `de ${e.domini.pistes}` : '')),
        viu(() => { const s = Q.slice(0, i + 1).reduce((x, y) => x + ((((comu.estacions[k].periodes || {})[y.id]) || {}).visites || 0), 0); return N.fmt(s); }, 'td.calculat'));
    };
    arrel.append(h('section.bloc',
      h('h2', 'Dades de la quinzena'),
      h('p.ajuda', `Són dades d’FGC, comunes a totes les marques: s’escriuen un sol cop${ED.marques.length > 1 ? ' i serveixen per a totes' : ''}.`),
      camp('Quinzena', sel, { classe: 'en-linia' }),
      h('div.taula-dades', h('table',
        h('thead', h('tr', h('th', 'Estació'), h('th', 'Dies oberts'), h('th', 'Visites'), h('th', 'Km oberts'), h('th', 'Pistes obertes'), h('th', 'Visites de la temporada'))),
        h('tbody', comu.ordre.map(fila)))),
      h('p.ajuda', `Dies oberts i visites, durant la quinzena. Km i pistes, els oberts el ${N.esData(q.fi) ? N.curta(q.fi) : 'darrer dia'}. «Visites de la temporada» ho calcula la web: és la suma de les visites de totes les quinzenes fins a aquesta.`)));
  }

  function calendari() {
    const { comu, doc } = ED;
    const Q = comu.quinzenes;
    const usada = (q) => q.id === doc.quinzena || (ED.publicat && ED.publicat.font.doc.quinzena === q.id) || N.net(((doc.quinzenes || {})[q.id] || {}).titular)
      || comu.ordre.some((k) => (comu.estacions[k].periodes || {})[q.id]);
    const afegeix = () => {
      const u = Q[Q.length - 1];
      let n = Q.length + 1;
      while (Q.some((q) => q.id === `q${String(n).padStart(2, '0')}`)) n++;
      const inici = N.esData(u.fi) ? N.mesDia(u.fi, 1) : '';
      const fi = inici ? N.mesDia(inici, 14) : '';
      Q.push({ id: `q${String(n).padStart(2, '0')}`, inici, fi, publicada: fi ? N.mesDia(fi, 3) : '' });
      if (fi && fi > comu.temporada.fi) comu.temporada.fi = fi;
      ED.canvi(); ED.pinta();
    };
    return [
      h('p.ajuda', 'Les dates de cada quinzena i el dia que es publica. La web posa «Actualitzat el» amb el dia de publicació.'),
      h('div.parell.tres',
        camp('Nom de la temporada', entrada(comu.temporada, 'nom', { placeholder: '2026–27' })),
        camp('Primer dia', data(comu.temporada, 'inici')), camp('Darrer dia', data(comu.temporada, 'fi'))),
      h('div.taula-dades', h('table',
        h('thead', h('tr', h('th', 'Quinzena'), h('th', 'Comença'), h('th', 'Acaba'), h('th', 'Es publica el'), h('th', ''))),
        h('tbody', Q.map((q, i) => h('tr',
          h('th', { scope: 'row' }, String(i + 1), q.id === doc.quinzena ? h('small', 'la que es prepara') : null),
          h('td', data(q, 'inici', { f: `cal-inici-${q.id}` })), h('td', data(q, 'fi', { f: `cal-fi-${q.id}` })), h('td', data(q, 'publicada', { f: `cal-pub-${q.id}` })),
          h('td', i === Q.length - 1 && Q.length > 1 && !usada(q) ? boto('Treu', () => { Q.pop(); ED.canvi(); ED.pinta(); }, { classe: 'discret' }) : null)))))),
      boto('Afegeix una quinzena al final', afegeix),
    ];
  }

  function fitxes() {
    const { comu } = ED;
    const COSTATS = [['', 'Automàtic'], ['dreta', 'A la dreta'], ['esquerra', 'A l’esquerra'], ['dalt', 'A dalt'], ['baix', 'A baix']];
    return [
      h('p.ajuda', 'El que la web diu de cada estació. La posició situa el punt al mapa; el costat de l’etiqueta només cal tocar-lo si dos noms se solapen.'),
      comu.ordre.map((k) => {
        const e = comu.estacions[k];
        e.domini = e.domini || { km: null, pistes: null };
        e.cota = Array.isArray(e.cota) ? e.cota : [null, null];
        const etq = { get v() { return e.etiqueta || ''; }, set v(x) { if (x) e.etiqueta = x; else delete e.etiqueta; } };
        return h('div.anterior', h('h3', e.nom),
          h('div.parell.quatre',
            camp('Nom', entrada(e, 'nom')), camp('Comarca', entrada(e, 'comarca')),
            camp('Cota mínima (m)', numero(e.cota, 0)), camp('Cota màxima (m)', numero(e.cota, 1)),
            camp('Km esquiables', numero(e.domini, 'km', { decimals: true })), camp('Pistes', numero(e.domini, 'pistes')),
            camp('Latitud', numero(e, 'lat', { decimals: true })), camp('Longitud', numero(e, 'lon', { decimals: true })),
            camp('Etiqueta al mapa', tria(etq, 'v', COSTATS))));
      }),
      h('p.ajuda', 'Donar d’alta una estació nova demana també el seu fitxer de relleu: es fa una vegada, amb suport tècnic.'),
    ];
  }

  P.estacions = function (arrel) {
    arrel.append(h('header.p-cap', h('h1', 'Estacions'), h('p.p-nota', 'El context de la temporada: obertura i visites de cada estació, amb dades de l’operador.')));
    dades(arrel);
    arrel.append(
      detalls('calendari', 'Calendari de la temporada', calendari(), { classe: 'bloc' }),
      detalls('fitxes', 'Fitxa de cada estació', fitxes(), { classe: 'bloc' }));
  };
})();
