/* «On es veu la marca»: suports de marca i punts de venda de cada estació. */
(function () {
  const U = window.U;
  const { N, h, uid, camp, entrada, data, numero, boto, enllac, viu, surt, avisa, confirma, demana } = U;
  const ED = window.ED;
  const P = (window.PANTALLES = window.PANTALLES || {});

  const nomEst = (k) => (ED.comu.estacions[k] || { nom: 'Sense estació' }).nom;

  function total() {
    const m = ED.model();
    if (!m) return h('p.ajuda', 'Ara mateix no es poden calcular els totals.');
    const dia = N.curta(m.Q[m.M].fi);
    const n = m.nSuports(m.M, 'totes');
    return [
      surt('total-suports', [h('b', N.fmt(n)), ` ${n === 1 ? 'suport' : 'suports'} de marca actius el ${dia}`],
        m.ORDRE.map((k) => ({ text: `${nomEst(k)} · ${N.quants(m.suports(m.M, k).length, 'emplaçament', 'emplaçaments')}`, valor: N.fmt(m.nSuports(m.M, k)), ves: { p: 'marca', k } })),
        'La suma de les quantitats dels suports que ja tenen alta i no tenen baixa aquell dia.'),
      surt('total-punts', [h('b', N.fmt(m.punts(m.M, 'totes').length)), ' punts de venda actius'],
        m.punts(m.M, 'totes').map((p) => ({ text: `${p.nom} · ${nomEst(p.estacio)}`, valor: '1', ves: { p: 'marca', id: p.id } }))),
    ];
  }

  async function formatNou(s) {
    const r = await demana({
      titol: 'Format de suport nou', text: 'La web escriu el plural quan n’hi ha més d’un.',
      camps: [{ clau: 'nom', etiqueta: 'Nom, en singular', placeholder: 'Lona' }, { clau: 'plural', etiqueta: 'Plural, en minúscules', placeholder: 'lones' }],
    });
    if (r) {
      if (!ED.doc.formats.some((f) => f.nom === r.nom)) ED.doc.formats.push({ nom: r.nom, plural: r.plural });
      s.format = r.nom;
      ED.canvi();
    }
    ED.pinta();
  }

  function suport(s) {
    const formats = ED.doc.formats.map((f) => f.nom);
    if (s.format && !formats.includes(s.format)) formats.push(s.format);
    const sel = h('select', { dataset: { f: `format-${s.id}` }, onchange: () => { if (sel.value === '+') return formatNou(s); s.format = sel.value; ED.canvi(); } },
      s.format ? null : h('option', { value: '', selected: true }, '— Tria —'),
      formats.map((f) => h('option', { value: f, selected: s.format === f }, f)), h('option', { value: '+' }, 'Afegeix un format…'));
    const obert = ED.sel.suport === s.id;
    const n = (s.mitjans || []).length;
    return h('li.suport', { dataset: { f: `s-${s.id}` } },
      h('div.suport-camps',
        camp('Format', sel), camp('Quantitat', numero(s, 'quantitat', { f: `quantitat-${s.id}` }), { classe: 'curt' }),
        camp('Emplaçament', entrada(s, 'ubicacio', { placeholder: 'On és, dins l’estació', f: `ubicacio-${s.id}` }), { classe: 'ample' }),
        camp('Alta', data(s, 'inici', { f: `inici-${s.id}` })), camp('Baixa', data(s, 'fi'))),
      h('div.suport-peu',
        enllac(obert ? 'Amaga les fotografies' : n ? `Fotografies (${n})` : 'Afegeix-hi fotografies', () => { ED.sel.suport = obert ? null : s.id; ED.pinta(); }),
        boto('Duplica', () => { const b = { ...N.clona(s), id: uid('suport'), mitjans: [] }; ED.doc.suports.splice(ED.doc.suports.indexOf(s) + 1, 0, b); ED.canvi(); ED.pinta(); }, { classe: 'discret' }),
        boto('Esborra', async () => {
          if (!(await confirma({ titol: 'Esborra el suport', cos: h('p', 'Esborra’l només si era un error. Si el suport s’ha retirat, posa-hi la data de baixa: així la web el deixa d’ensenyar a partir d’aquell dia.'), accepta: 'Esborra', perill: true }))) return;
          ED.doc.suports = ED.doc.suports.filter((x) => x.id !== s.id); ED.canvi(); ED.pinta(); avisa('Suport esborrat. Pots desfer-ho amb «Desfés».');
        }, { classe: 'discret' })),
      obert ? U.galeria({ troba: () => ED.doc.suports.find((x) => x.id === s.id), ambData: true, buit: 'Aquest suport encara no té fotografies. A la web surten a la fitxa de l’estació.' }) : null);
  }

  function punt(p) {
    return h('li.suport', { dataset: { f: `s-${p.id}` } },
      h('div.suport-camps',
        camp('Nom del punt de venda', entrada(p, 'nom', { f: `nom-${p.id}` }), { classe: 'ample' }),
        camp('Alta', data(p, 'inici', { f: `inici-${p.id}` })), camp('Baixa', data(p, 'fi'))),
      h('div.suport-peu', boto('Esborra', () => { ED.doc.punts = ED.doc.punts.filter((x) => x.id !== p.id); ED.canvi(); ED.pinta(); avisa('Punt de venda esborrat. Pots desfer-ho amb «Desfés».'); }, { classe: 'discret' })));
  }

  function estacio(k, orfes) {
    const { doc } = ED;
    const sup = doc.suports.filter((s) => (orfes ? !doc.marca.estacions.includes(s.estacio) : s.estacio === k));
    const pv = doc.punts.filter((p) => (orfes ? !doc.marca.estacions.includes(p.estacio) : p.estacio === k));
    if (orfes && !sup.length && !pv.length) return null;
    const afegeixSuport = () => {
      const s = { id: uid('suport'), estacio: k, format: '', ubicacio: '', quantitat: 1, inici: '', fi: '', mitjans: [] };
      doc.suports.push(s); ED.canvi(); ED.pinta();
      const el = document.querySelector(`[data-f="format-${s.id}"]`); if (el) el.focus();
    };
    const afegeixPunt = () => {
      const p = { id: uid('punt'), estacio: k, nom: '', inici: '', fi: '' };
      doc.punts.push(p); ED.canvi(); ED.pinta();
      const el = document.querySelector(`[data-f="nom-${p.id}"]`); if (el) el.focus();
    };
    return h('section.bloc', { dataset: { f: `e-${orfes ? 'orfes' : k}` } },
      h('h2', orfes ? 'Sense estació' : nomEst(k)),
      orfes ? h('p.ajuda', 'Són d’una estació que la marca ja no té. Esborra’ls o torna a activar l’estació a «Textos».') : viu(() => {
        const m = ED.model();
        return m && m.ORDRE.includes(k) ? `Actius el ${N.curta(m.Q[m.M].fi)}: ${N.quants(m.nSuports(m.M, k), 'suport', 'suports')} en ${N.quants(m.suports(m.M, k).length, 'emplaçament', 'emplaçaments')} i ${N.quants(m.punts(m.M, k).length, 'punt de venda', 'punts de venda')}.` : '';
      }, 'p.ajuda'),
      h('h3', 'Suports de marca'),
      sup.length ? h('ul.suports', sup.map(suport)) : h('p.buit', 'Cap suport.'),
      orfes ? null : boto('Afegeix un suport', afegeixSuport, { f: `nou-suport-${k}` }),
      h('h3', 'Punts de venda'),
      pv.length ? h('ul.suports', pv.map(punt)) : h('p.buit', 'Cap punt de venda.'),
      orfes ? null : boto('Afegeix un punt de venda', afegeixPunt, { f: `nou-punt-${k}` }));
  }

  P.marca = function (arrel) {
    const { comu, doc } = ED;
    const est = comu.ordre.filter((k) => doc.marca.estacions.includes(k));
    arrel.append(
      h('header.p-cap', h('h1', 'On es veu la marca'),
        h('p.p-nota', 'Suports de marca i punts de venda de cada estació. La web ensenya els que són actius el darrer dia de la quinzena: si un suport es retira, posa-hi la data de baixa.')),
      h('section.bloc', h('h2', 'Totals que veu el client'), viu(total)),
      est.map((k) => estacio(k, false)), estacio('', true));
  };
})();
