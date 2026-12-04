/* Aplicació: estat, selectors, visor i moviment.
   La web llegeix window.DADES (la versió publicada). Oberta amb ?vista-previa des de l'editor,
   rep l'esborrany per missatge i es torna a pintar; no hi ha cap altra manera de canviar de data. */
(function () {
  const N = window.NUCLI;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const previa = new URLSearchParams(location.search).has('vista-previa');
  const quiet = previa || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let m = null; // model
  let v = null; // vistes
  const estat = {
    M: 0,
    s: { nov: 'totes', tem: 'totes', dia: 'totes', on: 'totes', est: 'totes' },
    oberta: null, // quinzena desplegada al diari
    publicada: null,
  };

  const PINTA = {
    nov: () => v.novetats(estat.M, estat.s.nov),
    tem: () => v.temporada(estat.M, estat.s.tem),
    dia: () => v.diari(estat.M, estat.s.dia, estat.oberta),
    on: () => v.presencia(estat.M, estat.s.on),
    est: () => v.estacions(estat.M, estat.s.est),
  };

  /* ---------- dades ---------- */
  function estructura(D) {
    const llistes = ['quinzenes', 'ordre', 'tipus', 'pautes', 'fets', 'formats', 'accions', 'suports', 'punts'];
    return D && D.marca && D.temporada && D.estacions && llistes.every((k) => Array.isArray(D[k])) && D.quinzenes.length && D.ordre.length;
  }
  function carrega(D) {
    if (!estructura(D)) return false;
    m = window.creaModel(D);
    v = window.creaVistes(m);
    estat.M = m.M;
    if (estat.publicada !== D.publicada) estat.oberta = estat.M ? estat.M - 1 : null;
    estat.publicada = D.publicada;
    for (const k of Object.keys(estat.s)) {
      if (m.unica) estat.s[k] = m.ORDRE[0];
      else if (estat.s[k] !== 'totes' && !m.ORDRE.includes(estat.s[k])) estat.s[k] = 'totes';
    }
    return true;
  }

  /* ---------- xifres que compten ---------- */
  const abans = new Map();
  function compta(arrel, clau) {
    $$('[data-n]', arrel).forEach((el, i) => {
      const fi = +el.dataset.n;
      const id = clau + ':' + i;
      const ini = abans.has(id) ? abans.get(id) : 0;
      abans.set(id, fi);
      if (quiet || ini === fi) return;
      const t0 = performance.now();
      const dur = 700;
      const pas = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        const e = 1 - Math.pow(1 - p, 4);
        el.textContent = m.fmt(ini + (fi - ini) * e);
        if (p < 1) requestAnimationFrame(pas);
      };
      requestAnimationFrame(pas);
    });
  }

  /* ---------- textos fixos, marca i colors ---------- */
  function fixos() {
    const D = m.D;
    const vars = { temporada: D.temporada.nom };
    $$('[data-t]').forEach((el) => { el.textContent = m.t(el.dataset.t, vars); });
    const c = D.marca.colors || {};
    const arrel = document.documentElement.style;
    [['--marca', c.fosc], ['--marca-t', c.foscText], ['--marca-clar', c.clar], ['--marca-clar-t', c.clarText]]
      .forEach(([k, val]) => (val ? arrel.setProperty(k, val) : arrel.removeProperty(k)));
    const logo = D.marca.logo || {};
    [['#logo-fosc', logo.sobreFosc || logo.sobreClar, D.marca.nom], ['#logo-clar', logo.sobreClar || logo.sobreFosc, '']].forEach(([sel, src, alt]) => {
      const img = $(sel);
      img.hidden = !src;
      if (!src) return;
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      img.alt = alt;
      if (logo.amplada && logo.alcada) { img.width = logo.amplada; img.height = logo.alcada; }
    });
    $('#nom-marca').textContent = logo.sobreFosc || logo.sobreClar ? '' : D.marca.nom;
    $('#signatura').setAttribute('aria-label', `${D.marca.nom}, un seguiment de LINE`);
    $('#peu-nom').textContent = (D.marca.contacte || {}).nom || '';
    $('#peu-rol').textContent = (D.marca.contacte || {}).rol || '';
    $('#mostra').hidden = !D.mostra;
  }

  /* ---------- pintar ---------- */
  function pinta(k, suau = true) {
    const el = document.getElementById(k);
    const posa = () => {
      el.innerHTML = PINTA[k]();
      el.classList.remove('surt');
      compta(el, k);
      observa(el);
    };
    if (!suau || quiet) return posa();
    el.classList.add('surt');
    setTimeout(posa, 160);
  }

  function pintaTot(suau) {
    const q = m.Q[estat.M];
    fixos();
    $$('.rail').forEach(rail);
    $('#obertura').innerHTML = v.obertura(estat.M);
    compta($('#obertura'), 'ob');
    $('#barra-data').innerHTML = esc(m.t('barra.actualitzat', { data: '\u0001' })).replace('\u0001', `<span>${N.esData(q.publicada) ? m.llarga(q.publicada) : ''}</span>`);
    $('#tem-meta').textContent = m.t('tem.meta', { inici: m.curta(m.D.temporada.inici), fi: m.curta(q.fi).replace(/\.$/, '') });
    $('#dia-meta').textContent = estat.M ? m.t(estat.M === 1 ? 'dia.metaUna' : 'dia.metaMoltes', { n: estat.M }) : '';
    $('#on-meta').textContent = m.t('on.meta', { data: m.llarga(q.fi) });
    Object.keys(PINTA).forEach((k) => pinta(k, suau));
    document.title = m.t('pagina.titol', { data: N.esData(q.publicada) ? m.curta(q.publicada) : '' });
  }

  /* ---------- selector d'estació ---------- */
  function rail(el) {
    const k = el.dataset.s;
    el.hidden = m.unica;
    el.innerHTML = `<button type="button" data-v="totes" aria-pressed="${estat.s[k] === 'totes'}">${esc(m.t('selector.totes'))}</button>${m.ORDRE.map((e) => `<button type="button" data-v="${e}" aria-pressed="${estat.s[k] === e}">${esc(m.nomEst(e))}</button>`).join('')}<i class="rail-fil" aria-hidden="true"></i>`;
    mouFil(el);
  }
  function mouFil(el) {
    const b = $('[aria-pressed=true]', el);
    const f = $('.rail-fil', el);
    if (!b || !f) return;
    f.style.transform = `translateX(${b.offsetLeft}px)`;
    f.style.width = b.offsetWidth + 'px';
  }
  function marcaRail(k) {
    const el = $(`.rail[data-s="${k}"]`);
    $$('button', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === estat.s[k]));
    mouFil(el);
  }
  function tria(k, valor, suau = true) {
    if (m.unica || estat.s[k] === valor) return;
    estat.s[k] = valor;
    marcaRail(k);
    pinta(k, suau);
  }

  /* ---------- aparicions ---------- */
  const io = 'IntersectionObserver' in window && !quiet
    ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('vist'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' })
    : null;
  function observa(arrel) {
    $$('[data-rev]', arrel).forEach((el) => (io ? io.observe(el) : el.classList.add('vist')));
  }

  /* ---------- la barra pren el fons de l'apartat que hi ha a sota ---------- */
  function barra() {
    const b = $('#barra');
    const zones = $$('main > section, footer');
    const enllacos = $$('.index a');
    let marc = false;
    const mira = () => {
      marc = false;
      const y = b.offsetHeight / 2;
      let actiu = zones[0];
      zones.forEach((z) => { if (z.getBoundingClientRect().top <= y) actiu = z; });
      b.dataset.fons = actiu.dataset.fons;
      b.classList.toggle('enlaire', scrollY > 8);
      const mig = innerHeight * 0.4;
      let seccio = zones[0];
      zones.forEach((z) => { if (z.getBoundingClientRect().top <= mig) seccio = z; });
      enllacos.forEach((a) => a.classList.toggle('ara', a.getAttribute('href') === '#' + seccio.id));
    };
    addEventListener('scroll', () => { if (!marc) { marc = true; requestAnimationFrame(mira); } }, { passive: true });
    addEventListener('resize', () => { mira(); $$('.rail').forEach(mouFil); });
    mira();
  }

  /* ---------- visor ---------- */
  const visor = { gal: [], i: 0, torna: null };
  function mostra() {
    const x = visor.gal[visor.i];
    const caixa = $('#visor-media');
    caixa.innerHTML = x.tipus === 'video'
      ? `<video src="${esc(x.src)}" poster="${esc(x.poster || '')}" controls autoplay playsinline></video>`
      : `<img src="${esc(x.src)}" alt="${esc(x.alt)}">`;
    $('#visor-peu').innerHTML = `<span>${esc(x.peu || '')}</span><span>${visor.i + 1} / ${visor.gal.length}</span>`;
    $('#visor').classList.toggle('sol', visor.gal.length < 2);
  }
  function obreVisor(id, i, origen) {
    visor.gal = v.galeries[id] || [];
    if (!visor.gal.length) return;
    visor.i = Math.min(i, visor.gal.length - 1);
    visor.torna = origen;
    $('#visor').hidden = false;
    document.documentElement.classList.add('amb-visor');
    mostra();
    $('.visor-tanca').focus();
  }
  function tancaVisor() {
    $('#visor').hidden = true;
    $('#visor-media').innerHTML = '';
    document.documentElement.classList.remove('amb-visor');
    if (visor.torna && visor.torna.isConnected) visor.torna.focus();
  }
  const pas = (d) => { visor.i = (visor.i + d + visor.gal.length) % visor.gal.length; mostra(); };

  /* ---------- anar a una acció (des del calendari, des d'una pauta o des de l'editor) ---------- */
  function vesA(id) {
    const a = m.ACCIONS.find((x) => x.id === id);
    if (!a || a.q > estat.M) return;
    if (a.q !== estat.M) {
      if (estat.s.dia !== 'totes' && !m.unica) { estat.s.dia = 'totes'; marcaRail('dia'); }
      estat.oberta = a.q;
      pinta('dia', false);
    } else if (estat.s.nov !== 'totes') {
      tria('nov', 'totes', false);
    }
    setTimeout(() => {
      const el = document.getElementById('a-' + id);
      if (!el) return;
      porta(el, { behavior: quiet ? 'auto' : 'smooth', block: 'center' });
      el.classList.add('assenyalada');
      setTimeout(() => el.classList.remove('assenyalada'), 2200);
    }, quiet ? 0 : 220);
  }

  /* ---------- esdeveniments ---------- */
  document.addEventListener('click', (ev) => {
    if (!m) return;
    const rb = ev.target.closest('.rail button');
    if (rb) return tria(rb.closest('.rail').dataset.s, rb.dataset.v);
    const g = ev.target.closest('[data-gal]');
    if (g) return obreVisor(g.dataset.gal, +g.dataset.i, g);
    const vz = ev.target.closest('[data-visor]');
    if (vz) return vz.dataset.visor === 'tanca' ? tancaVisor() : pas(vz.dataset.visor === 'seg' ? 1 : -1);
    if (ev.target.id === 'visor') return tancaVisor();
    const acc = ev.target.closest('a[href^="#a-"]');
    if (acc) { ev.preventDefault(); return vesA(acc.getAttribute('href').slice(3)); }
    const qc = ev.target.closest('.q-cap');
    if (qc) {
      const i = +qc.dataset.q;
      estat.oberta = estat.oberta === i ? null : i;
      $$('.quinzena').forEach((li) => {
        const b = $('.q-cap', li);
        const ob = +b.dataset.q === estat.oberta;
        li.classList.toggle('oberta', ob);
        b.setAttribute('aria-expanded', ob);
      });
      return;
    }
    const p = ev.target.closest('[data-tria]');
    if (p) return tria('on', p.dataset.tria);
    const f = ev.target.closest('[data-tria-fila]');
    if (f) return tria('est', estat.s.est === f.dataset.triaFila ? 'totes' : f.dataset.triaFila);
  });

  document.addEventListener('keydown', (ev) => {
    if ($('#visor').hidden) return;
    if (ev.key === 'Escape') tancaVisor();
    if (ev.key === 'ArrowRight') pas(1);
    if (ev.key === 'ArrowLeft') pas(-1);
  });

  /* ---------- vista prèvia des de l'editor ----------
     web → editor   { tipus: 'quadern:llesta' }
     editor → web   { tipus: 'quadern:dades', dades }  i  { tipus: 'quadern:ves', seccio, estacio, accio } */
  /* Dins de l'editor, scrollIntoView també mouria la finestra de l'editor: allà només es mou la web.
     Fora de la vista prèvia (el que obre el client) és el scrollIntoView de sempre. */
  function porta(el, opc) {
    if (!document.documentElement.classList.contains('vista-previa') || window.parent === window) return el.scrollIntoView(opc);
    const r = el.getBoundingClientRect();
    const marge = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const dalt = opc.block === 'center' ? r.top + window.scrollY - marge - (window.innerHeight - marge - r.height) / 2 : r.top + window.scrollY - marge;
    window.scrollTo({ top: Math.max(0, dalt), behavior: opc.behavior });
  }

  function escoltaEditor() {
    const editor = window.parent !== window ? window.parent : window.opener;
    if (!editor) return;
    document.documentElement.classList.add('vista-previa');
    window.addEventListener('message', (ev) => {
      if (ev.source !== editor || ev.origin !== location.origin || !ev.data) return;
      const msg = ev.data;
      if (msg.tipus === 'quadern:dades') {
        const primer = !m;
        if (!carrega(msg.dades)) return;
        if (!$('#visor').hidden) tancaVisor();
        pintaTot(false);
        if (primer) arrenca();
      } else if (msg.tipus === 'quadern:ves' && m) {
        if (msg.accio) return vesA(msg.accio);
        if (msg.estacio && msg.seccio === 'presencia' && m.ORDRE.includes(msg.estacio)) tria('on', msg.estacio, false);
        const el = document.getElementById(msg.seccio);
        if (el) porta(el, { behavior: 'auto', block: 'start' });
      }
    });
    editor.postMessage({ tipus: 'quadern:llesta' }, location.origin);
  }

  /* ---------- arrencada ---------- */
  let arrencat = false;
  function arrenca() {
    if (arrencat) return;
    arrencat = true;
    observa(document);
    barra();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => $$('.rail').forEach(mouFil));
    requestAnimationFrame(() => document.documentElement.classList.add('a-punt'));
  }

  if (previa) escoltaEditor();
  if (carrega(window.DADES)) {
    pintaTot(false);
    arrenca();
  } else if (!previa) {
    $('#obertura').innerHTML = '<p class="sense-dades">Encara no s’ha publicat cap versió d’aquesta web.</p>';
  }
})();
