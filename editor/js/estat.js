/* Estat de l'editor: l'esborrany (comu + doc), la versió publicada, el desat automàtic,
   desfer i refer, i la vista prèvia amb la web real. */
(function () {
  const { N, $, avisa } = window.U;
  const ED = (window.ED = {
    marca: new URLSearchParams(location.search).get('marca') || '',
    comu: null, doc: null, publicat: null, versions: [], config: {}, eines: {}, marques: [],
    pantalla: 'quinzena', sel: { oberts: new Set() }, processant: 0, vius: [],
  });

  /* ---------- servidor ---------- */
  ED.api = async function (metode, ruta, cos, extra = '') {
    const cru = cos instanceof Blob || typeof cos === 'string';
    const r = await fetch(`/api/${ruta}?marca=${encodeURIComponent(ED.marca)}${extra}`, {
      method: metode,
      body: cos == null ? undefined : cru ? cos : JSON.stringify(cos),
      headers: cos == null ? {} : { 'Content-Type': cos instanceof Blob ? 'application/octet-stream' : 'application/json' },
    });
    const x = (r.headers.get('content-type') || '').includes('json') ? await r.json() : await r.blob();
    if (!r.ok) throw Object.assign(new Error((x && x.error) || 'El servidor no respon.'), { dades: x, estat: r.status });
    return x;
  };

  /* ---------- derivats (es recalculen a cada canvi) ---------- */
  let cau = {};
  const memo = (k, f) => (k in cau ? cau[k] : (cau[k] = f()));
  ED.idx = (id) => ED.comu.quinzenes.findIndex((q) => q.id === id);
  ED.q = () => ED.comu.quinzenes[Math.max(0, ED.idx(ED.doc.quinzena))];
  /** El document tal com es publicaria ara. */
  ED.D = () => memo('D', () => N.publicable(ED.comu, ED.doc));
  /** El mateix model que fa servir la web: les xifres de l'editor surten del mateix codi. */
  ED.model = () => memo('model', () => { try { return window.creaModel(ED.D()); } catch (e) { console.error(e); return null; } });
  ED.revisio = () => memo('revisio', () => N.revisa(ED.comu, ED.doc, ED.publicat && ED.publicat.font));
  ED.Dpublicat = () => memo('Dpub', () => (ED.publicat ? N.publicable(ED.publicat.font.comu, ED.publicat.font.doc) : null));
  ED.canvisWeb = () => memo('canvis', () => N.canvis(ED.Dpublicat(), ED.D()));
  ED.hiHaCanvis = () => !ED.publicat || !N.igual(ED.Dpublicat(), ED.D());
  /** Quinzena publicada (índex al calendari) o -1. */
  ED.Mpublicat = () => (ED.publicat ? ED.idx(ED.publicat.font.doc.quinzena) : -1);

  /* ---------- desfer i refer ---------- */
  let hist = [];
  let pos = -1;
  let rFita = 0;
  const foto = () => JSON.stringify({ comu: ED.comu, doc: ED.doc });
  function fita() {
    clearTimeout(rFita);
    rFita = 0;
    const f = foto();
    if (hist[pos] === f) return;
    hist = hist.slice(0, pos + 1);
    hist.push(f);
    if (hist.length > 100) hist.shift();
    pos = hist.length - 1;
    botons();
  }
  function botons() {
    $('#desfes').disabled = pos <= 0 && !rFita;
    $('#refes').disabled = pos >= hist.length - 1;
  }
  function restaura() {
    const x = JSON.parse(hist[pos]);
    ED.comu = x.comu;
    ED.doc = x.doc;
    cau = {};
    botons();
    ED.pinta();
    programaDesat();
    vista.envia();
    insignies();
  }
  ED.desfes = () => { if (rFita) fita(); if (pos > 0) { pos--; restaura(); avisa('Canvi desfet.'); } };
  ED.refes = () => { if (pos < hist.length - 1) { pos++; restaura(); avisa('Canvi refet.'); } };

  /* ---------- desat automàtic de l'esborrany ---------- */
  let rDesat = 0;
  let desant = false;
  let brut = false;
  let darrer = '';
  function estatDesat(text, classe) {
    const el = $('#estat-desat');
    el.textContent = text;
    el.className = `estat-desat ${classe || ''}`;
  }
  function programaDesat() {
    brut = true;
    estatDesat('Desant l’esborrany…');
    clearTimeout(rDesat);
    rDesat = setTimeout(desa, 800);
  }
  async function desa() {
    if (desant) return programaDesat();
    desant = true;
    const cos = foto();
    try {
      const r = await ED.api('PUT', 'esborrany', cos);
      darrer = r.desat;
      brut = foto() !== cos;
      if (brut) programaDesat();
      else estatDesat(`Esborrany desat a les ${new Date(darrer).toLocaleTimeString('ca', { hour: '2-digit', minute: '2-digit' })}${ED.hiHaCanvis() ? ' · amb canvis sense publicar' : ' · igual que la versió publicada'}`, ED.hiHaCanvis() ? 'pendent' : 'net');
    } catch (e) {
      const detall = e.dades && e.dades.errors && e.dades.errors[0] ? ` (${e.dades.errors[0]})` : '';
      estatDesat(`No s’ha pogut desar l’esborrany: ${e.message}${detall} Es tornarà a provar.`, 'error');
      clearTimeout(rDesat);
      rDesat = setTimeout(desa, 5000);
    } finally {
      desant = false;
    }
  }
  /** Desa ara mateix i espera (abans de publicar). */
  ED.desaAra = async () => {
    clearTimeout(rDesat);
    while (desant) await new Promise((r) => setTimeout(r, 80));
    await desa();
    if (brut) throw new Error('No s’ha pogut desar l’esborrany.');
  };
  window.addEventListener('beforeunload', (ev) => { if (brut || desant || ED.processant) { ev.preventDefault(); ev.returnValue = ''; } });

  /* ---------- cada canvi ---------- */
  let rInsignies = 0;
  function insignies() {
    const r = ED.revisio();
    const b = r.filter((x) => x.nivell === 'bloqueja').length;
    const a = r.filter((x) => x.nivell === 'avisa').length;
    const el = $('#insignia-publicar');
    el.textContent = b ? String(b) : a ? String(a) : ED.hiHaCanvis() ? '•' : '';
    el.className = `insignia ${b ? 'bloqueja' : a ? 'avisa' : 'canvis'}`;
    el.title = b ? `${b} punts impedeixen publicar` : a ? `${a} avisos` : ED.hiHaCanvis() ? 'Hi ha canvis sense publicar' : '';
  }
  ED.insignies = insignies;
  /** Es crida després de qualsevol canvi a ED.comu o ED.doc. */
  ED.canvi = function () {
    cau = {};
    clearTimeout(rFita);
    rFita = setTimeout(fita, 600);
    botons();
    programaDesat();
    vista.programa();
    clearTimeout(rInsignies);
    rInsignies = setTimeout(() => { insignies(); ED.refresca(); }, 250);
  };
  /** Torna a calcular els blocs de xifres i avisos de la pantalla (no toca les caselles). */
  ED.refresca = () => { for (const f of ED.vius) { try { f(); } catch (e) { console.error(e); } } };
  /** A quina quinzena del calendari cau una data. */
  ED.qDe = (d) => N.quinzenaDe(ED.comu.quinzenes, d);
  /** Substitueix l'estat sencer (després de publicar, recuperar o carregar). */
  ED.posa = function (x) {
    for (const k of ['comu', 'doc', 'publicat', 'versions', 'config', 'eines', 'marques', 'marca']) if (x[k] !== undefined) ED[k] = x[k];
    cau = {};
  };
  ED.reinicia = function () { hist = []; pos = -1; fita(); brut = false; estatDesat(ED.hiHaCanvis() ? 'Esborrany desat · amb canvis sense publicar' : 'Esborrany desat · igual que la versió publicada', ED.hiHaCanvis() ? 'pendent' : 'net'); insignies(); };

  /* ---------- vista prèvia: la web real amb l'esborrany ----------
     web → editor   { tipus: 'quadern:llesta' }
     editor → web   { tipus: 'quadern:dades', dades }  i  { tipus: 'quadern:ves', seccio, estacio, accio } */
  const AMPLADA = 1440;
  const vista = (ED.vista = {
    frame: null, llest: false, finestra: null, finestraLlesta: false, r: 0, on: null,
    munta() {
      const marc = $('#vista-marc');
      this.frame = U.h('iframe', { title: 'Vista prèvia de la web del client', src: '../index.html?vista-previa' });
      marc.replaceChildren(this.frame);
      this.llest = false;
      this.escala();
      new ResizeObserver(() => this.escala()).observe(marc);
    },
    escala() {
      const marc = $('#vista-marc');
      const e = Math.min(1, (marc.clientWidth || AMPLADA) / AMPLADA);
      marc.style.setProperty('--escala', String(e));
      marc.style.setProperty('--alt', `${(marc.clientHeight || 800) / e}px`);
    },
    destins() {
      return [this.frame && this.llest ? this.frame.contentWindow : null, this.finestra && !this.finestra.closed && this.finestraLlesta ? this.finestra : null].filter(Boolean);
    },
    envia(desti) {
      let dades;
      try { dades = ED.D(); } catch (e) { return; }
      const q = ED.q();
      $('#vista-quinzena').textContent = q && N.esData(q.inici) && N.esData(q.fi) ? `quinzena ${N.nomQuinzena(q)}` : '';
      for (const w of desti ? [desti] : this.destins()) w.postMessage({ tipus: 'quadern:dades', dades }, location.origin);
    },
    programa() { clearTimeout(this.r); this.r = setTimeout(() => this.envia(), 250); },
    /** Porta la vista prèvia a l'apartat que s'està editant. */
    ves(on) {
      if (!on) return;
      this.on = on;
      for (const w of this.destins()) w.postMessage({ tipus: 'quadern:ves', ...on }, location.origin);
    },
    obrePestanya() {
      this.finestraLlesta = false;
      this.finestra = window.open('../index.html?vista-previa', 'quadern-vista');
    },
  });
  window.addEventListener('message', (ev) => {
    if (ev.origin !== location.origin || !ev.data || ev.data.tipus !== 'quadern:llesta') return;
    const delMarc = vista.frame && ev.source === vista.frame.contentWindow;
    const dePestanya = vista.finestra && ev.source === vista.finestra;
    if (!delMarc && !dePestanya) return;
    if (delMarc) vista.llest = true; else vista.finestraLlesta = true;
    vista.envia(ev.source);
    if (vista.on) setTimeout(() => ev.source.postMessage({ tipus: 'quadern:ves', ...vista.on }, location.origin), 150);
  });
})();
