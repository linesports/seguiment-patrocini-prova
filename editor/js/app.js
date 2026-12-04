/* Arrencada de l'editor: carrega l'esborrany, pinta la pantalla de cada tasca i porta
   el PM al camp que la revisió li assenyala. */
(function () {
  const U = window.U;
  const { N, $, $$, h, avisa } = U;
  const ED = window.ED;
  const P = window.PANTALLES;

  const SECCIO = { quinzena: 'novetats', accions: 'novetats', marca: 'presencia', estacions: 'estacions', publicar: 'novetats' };

  ED.pinta = function (o = {}) {
    const arrel = $('#pantalla');
    const y = arrel.scrollTop;
    ED.vius = [];
    const cos = h('div.pantalla-cos', { class: `p-${ED.pantalla}` });
    // les pantalles hi afegeixen llistes i peces opcionals: s'aplanen i se'n treuen els buits
    cos.append = (...x) => Element.prototype.append.apply(cos, x.flat(Infinity).filter((v) => v != null && v !== false));
    try {
      P[ED.pantalla](cos);
    } catch (e) {
      console.error(e);
      cos.replaceChildren(h('p.falta', `Aquesta pantalla no s’ha pogut pintar: ${e.message}`));
    }
    arrel.replaceChildren(cos);
    arrel.scrollTop = o.amunt ? 0 : y;
    $$('#tasques [data-p]').forEach((b) => b.setAttribute('aria-current', b.dataset.p === ED.pantalla ? 'page' : 'false'));
  };

  function obre(p) {
    ED.pantalla = p;
    if (p !== 'accions') ED.sel.accio = null;
    ED.pinta({ amunt: true });
    if (SECCIO[p]) ED.vista.ves({ seccio: SECCIO[p] });
  }

  /** Porta a la pantalla i al camp que assenyala un avís de la revisió. */
  ED.ves = function (v) {
    if (!v || !P[v.p]) return;
    ED.pantalla = v.p;
    ED.sel.accio = v.p === 'accions' ? v.id || null : null;
    let f = null;
    let estacio = null;
    if (v.p === 'quinzena') {
      if (v.q && v.q !== ED.doc.quinzena) { ED.sel.oberts.add('anteriors'); f = `titular-${v.q}`; } else f = v.camp || null;
    } else if (v.p === 'accions') {
      f = v.id ? 'accio' : null;
    } else if (v.p === 'marca') {
      const s = v.id && ED.doc.suports.find((x) => x.id === v.id);
      if (s) ED.sel.suport = s.id;
      f = v.id ? `s-${v.id}` : v.k ? `e-${v.k}` : null;
      estacio = v.k || (s && s.estacio) || null;
    } else if (v.p === 'estacions') {
      if (v.bloc) { ED.sel.oberts.add(v.bloc); f = v.bloc; } else { if (v.q) ED.sel.qEst = v.q; f = v.k ? `est-${v.k}` : null; }
    } else if (v.p === 'textos') {
      f = v.bloc || null;
      if (v.bloc === 'tipus') ED.sel.oberts.add('ll-tipus').add('ll-pautes');
    }
    ED.pinta({ amunt: true });
    if (v.p === 'accions' && v.id) ED.vista.ves({ accio: v.id });
    else if (SECCIO[v.p]) ED.vista.ves({ seccio: SECCIO[v.p], estacio });
    const el = f && $(`[data-f="${f}"]`);
    if (!el) return;
    el.scrollIntoView({ block: 'center' });
    const camp = el.matches('input,textarea,select') ? el : el.querySelector('input:not([type=hidden]):not([type=file]),textarea,select');
    if (camp && !el.matches('section,details,h1')) camp.focus({ preventScroll: true });
    el.classList.add('assenyalat');
    setTimeout(() => el.classList.remove('assenyalat'), 2200);
  };

  /** Després de publicar o de recuperar una versió: no es toca l'historial de «Desfés». */
  ED.despresDePublicar = function () {
    ED.posa({});
    ED.insignies();
    $('#estat-desat').textContent = ED.hiHaCanvis() ? 'Esborrany desat · amb canvis sense publicar' : 'Esborrany desat · igual que la versió publicada';
    $('#estat-desat').className = `estat-desat ${ED.hiHaCanvis() ? 'pendent' : 'net'}`;
  };

  function error(titol, linies) {
    $('#pantalla').replaceChildren(h('div.pantalla-cos', h('header.p-cap', h('h1', titol)), h('ul.avisos', linies.map((t) => h('li.bloqueja', h('span.avis-text', t)))),
      h('p.ajuda', 'No s’ha obert l’editor per no desar res a sobre. Avisa qui en porta el manteniment.')));
  }

  async function arrenca() {
    let x;
    try {
      x = await ED.api('GET', 'estat');
    } catch (e) {
      return error('No s’han pogut carregar les dades', [e.message]);
    }
    if (x.errors && x.errors.length) return error('Les dades no tenen el format esperat', x.errors);
    ED.posa(x);
    document.title = `${x.doc.marca.nom} · editor del seguiment`;
    $('#cap-marca').textContent = x.doc.marca.nom;
    const sel = $('#tria-marca');
    if (x.marques.length > 1) {
      sel.hidden = false;
      sel.replaceChildren(...x.marques.map((m) => h('option', { value: m.id, selected: m.id === x.marca }, m.nom)));
      sel.addEventListener('change', () => { location.search = `?marca=${encodeURIComponent(sel.value)}`; });
      $('#cap-marca').hidden = true;
    }
    ED.reinicia();
    ED.vista.munta();
    ED.pinta();
    ED.vista.ves({ seccio: 'novetats' });
  }

  $('#tasques').addEventListener('click', (ev) => { const b = ev.target.closest('[data-p]'); if (b) obre(b.dataset.p); });
  $('#desfes').addEventListener('click', () => ED.desfes());
  $('#refes').addEventListener('click', () => ED.refes());
  $('#vista-pestanya').addEventListener('click', () => ED.vista.obrePestanya());
  const amaga = (si) => { $('#taula').classList.toggle('sense-vista', si); $('#vista-mostra').hidden = !si; if (!si) ED.vista.escala(); };
  $('#vista-amaga').addEventListener('click', () => amaga(true));
  $('#vista-mostra').addEventListener('click', () => amaga(false));
  // Cmd/Ctrl+Z fora d'una casella desfà l'últim canvi; dins d'una casella, el navegador desfà el text.
  document.addEventListener('keydown', (ev) => {
    if (!(ev.metaKey || ev.ctrlKey) || ev.key.toLowerCase() !== 'z' || ev.target.closest('input,textarea,select,dialog')) return;
    ev.preventDefault();
    if (ev.shiftKey) ED.refes(); else ED.desfes();
  });

  arrenca();
})();
