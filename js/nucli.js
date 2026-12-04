/* Nucli compartit per la web del client, l'editor del PM i el servidor local.
   Un sol model de dades: «comu» (estacions, calendari i dades d'FGC, iguals per a totes les
   marques) i «doc» (tot el que és d'una marca). La web llegeix el resultat de publicable().
   Cap funció toca el DOM ni el disc. */
(function (g) {
  'use strict';

  /* ---------- dates i xifres ---------- */
  const MES = ['gen.', 'febr.', 'març', 'abr.', 'maig', 'juny', 'jul.', 'ag.', 'set.', 'oct.', 'nov.', 'des.'];
  const MES_DE = ['de gener', 'de febrer', 'de març', 'd’abril', 'de maig', 'de juny', 'de juliol', 'd’agost', 'de setembre', 'd’octubre', 'de novembre', 'de desembre'];
  const MES_NOM = ['Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny', 'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre'];
  const DIA = ['dg.', 'dl.', 'dt.', 'dc.', 'dj.', 'dv.', 'ds.'];
  const NUM = ['zero', 'una', 'dues', 'tres', 'quatre', 'cinc', 'sis', 'set', 'vuit', 'nou', 'deu'];

  const utc = (s) => new Date(s + 'T12:00:00Z');
  const esData = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s).getTime()) && utc(s).toISOString().slice(0, 10) === s;
  const dia = (s) => +s.slice(8);
  const mes = (s) => +s.slice(5, 7) - 1;
  const mesDia = (s, n) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const diesEntre = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dec = (n) => String(n).replace('.', ',');
  const curta = (s) => `${dia(s)} ${MES[mes(s)]}`;
  const llarga = (s) => `${dia(s)} ${MES_DE[mes(s)]} de ${s.slice(0, 4)}`;
  const interval = (a, b) => (!b || b === a ? curta(a) : mes(a) === mes(b) ? `${dia(a)}–${dia(b)} ${MES[mes(a)]}` : `${curta(a)} – ${curta(b)}`);
  const apostrofa = (n) => n === 1 || n === 11;
  // «de l’1 al 15 de febrer», «del 16 al 28 de febrer»
  const nomQuinzena = (q) => `${apostrofa(dia(q.inici)) ? 'de l’' : 'del '}${dia(q.inici)} ${apostrofa(dia(q.fi)) ? 'a l’' : 'al '}${dia(q.fi)} ${MES_DE[mes(q.fi)]}`;
  const curtQuinzena = (q) => `${dia(q.inici)}–${dia(q.fi)} ${MES[mes(q.fi)]}`;
  /** A quina quinzena (índex) cau una data: la primera que no ha acabat aquell dia. */
  const quinzenaDe = (Q, d) => { const i = Q.findIndex((q) => d <= q.fi); return i < 0 ? Q.length - 1 : i; };
  const net = (t) => String(t == null ? '' : t).trim();
  const esNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const clona = (x) => JSON.parse(JSON.stringify(x));
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* ---------- textos fixos de la web ----------
     «base» és el text per defecte; doc.textos només desa els que el PM ha canviat.
     Entre claus, les dades que la web hi posa: {marca}, {data}, {estacio}… */
  const TEXTOS = [
    ['Capçalera', 'pagina.titol', 'Títol de la pestanya del navegador', '{marca} a les estacions d’FGC · {data}'],
    ['Capçalera', 'nav.novetats', 'Menú · apartat 01', 'Novetats'],
    ['Capçalera', 'nav.temporada', 'Menú · apartat 02', 'Temporada'],
    ['Capçalera', 'nav.diari', 'Menú · apartat 03', 'Diari'],
    ['Capçalera', 'nav.presencia', 'Menú · apartat 04', 'On es veu'],
    ['Capçalera', 'nav.estacions', 'Menú · apartat 05', 'Estacions'],
    ['Capçalera', 'barra.actualitzat', 'Data d’actualització', 'Actualitzat el {data}'],
    ['Capçalera', 'selector.totes', 'Selector d’estació · primera opció', 'Totes les estacions'],
    ['Capçalera', 'salta', 'Enllaç per saltar al contingut (teclat)', 'Ves al contingut'],

    ['01 · Novetats', 'nov.titol', 'Títol de l’apartat', 'Novetats de la quinzena'],
    ['01 · Novetats', 'nov.compte', 'Comptador de quinzena', 'Quinzena {n} de {total}'],
    ['01 · Novetats', 'nov.fotos', 'Enllaç a les fotografies de portada', '{fotografies}'],
    ['01 · Novetats', 'nov.fotosVideo', 'Enllaç a les fotografies, si també hi ha vídeo', '{fotografies} i vídeo'],
    ['01 · Novetats', 'nov.calendari', 'Títol del calendari (quinzena sense fotografia)', '{mes} · dia a dia'],
    ['01 · Novetats', 'nov.llista', 'Títol de la llista d’accions', 'Les accions, una a una'],
    ['01 · Novetats', 'nov.buit', 'Quinzena sense cap acció', 'Aquesta quinzena no hi ha hagut accions noves. La marca continua visible a les estacions amb {suports}.', 1],
    ['01 · Novetats', 'nov.buitEstacio', 'Estació sense accions pròpies aquesta quinzena', '{estacio} no ha tingut cap acció pròpia aquesta quinzena. La marca hi continua visible cada dia amb {suports}.', 1],

    ['02 · La temporada fins ara', 'tem.titol', 'Títol de l’apartat', 'La temporada fins ara'],
    ['02 · La temporada fins ara', 'tem.meta', 'Subtítol', 'Del {inici} al {fi}. Cada punt és una acció de {marca}.'],
    ['02 · La temporada fins ara', 'tem.buitEstacio', 'Estació sense accions pròpies', '{estacio} encara no ha tingut accions pròpies. La marca hi és des del primer dia amb {suports}.', 1],

    ['03 · Diari de la temporada', 'dia.titol', 'Títol de l’apartat', 'Diari de la temporada'],
    ['03 · Diari de la temporada', 'dia.metaUna', 'Subtítol amb una quinzena anterior', 'Les accions de la quinzena anterior, de la més recent a la més antiga.'],
    ['03 · Diari de la temporada', 'dia.metaMoltes', 'Subtítol amb diverses quinzenes', 'Les {n} quinzenes anteriors, de la més recent a la més antiga.'],
    ['03 · Diari de la temporada', 'dia.buit', 'Primera quinzena, sense diari', 'Aquesta és la primera quinzena. A partir de la propera, tot el que hagi passat quedarà aquí, ordenat per dates.', 1],
    ['03 · Diari de la temporada', 'dia.notaUna', 'Nota: una quinzena sense accions a l’estació', 'A l’altra quinzena no hi ha hagut accions a {estacio}.'],
    ['03 · Diari de la temporada', 'dia.notaMoltes', 'Nota: diverses quinzenes sense accions a l’estació', 'A les altres {n} quinzenes no hi ha hagut accions a {estacio}.'],
    ['03 · Diari de la temporada', 'dia.notaCap', 'Nota: cap quinzena amb accions a l’estació', 'Fins ara no hi ha hagut accions a {estacio}.'],

    ['04 · On es veu la marca', 'on.titol', 'Títol de l’apartat', 'On es veu la marca'],
    ['04 · On es veu la marca', 'on.meta', 'Subtítol', 'Suports i punts de venda actius el {data}.'],
    ['04 · On es veu la marca', 'on.mapaPeu', 'Peu del mapa', 'Pirineu català · corbes de nivell cada 200 m'],
    ['04 · On es veu la marca', 'on.total', 'Text del total de suports', '{suports} de marca a {n} estacions'],
    ['04 · On es veu la marca', 'on.puntsUn', 'Punts de venda · un', 'cafeteria amb {marca} a la carta'],
    ['04 · On es veu la marca', 'on.puntsMolts', 'Punts de venda · diversos', 'cafeteries amb {marca} a la carta'],
    ['04 · On es veu la marca', 'on.estacioTotal', 'Fitxa d’estació · text del total', '{suports} en {emplacaments}'],
    ['04 · On es veu la marca', 'on.puntFitxa', 'Fitxa d’estació · punt de venda', '{marca} a la carta'],
    ['04 · On es veu la marca', 'on.estacioPeu', 'Fitxa d’estació · peu del relleu', '{estacio} · corbes de nivell cada 50 m'],

    ['05 · Les estacions', 'est.titol', 'Títol de l’apartat', 'Les estacions'],
    ['05 · Les estacions', 'est.meta', 'Subtítol', 'El context de la temporada a les estacions d’FGC, amb dades de l’operador.', 1],
    ['05 · Les estacions', 'est.serie', 'Títol del gràfic de visites', 'Visites de la temporada · {estacions}'],
    ['05 · Les estacions', 'est.totes', 'Com s’anomenen totes les estacions', 'les {n} estacions'],
    ['05 · Les estacions', 'est.serieNota', 'Nota del gràfic', 'Visites per quinzena. La {n} és l’actual.'],
    ['05 · Les estacions', 'est.barra', 'Text en passar per una barra', '{quinzena}: {visites} visites'],
    ['05 · Les estacions', 'est.colEstacio', 'Taula · columna 1', 'Estació'],
    ['05 · Les estacions', 'est.colDies', 'Taula · columna 2', 'Dies oberts'],
    ['05 · Les estacions', 'est.colVisites', 'Taula · columnes 3 i 4', 'Visites'],
    ['05 · Les estacions', 'est.colKm', 'Taula · columna 5', 'Km oberts'],
    ['05 · Les estacions', 'est.colPistes', 'Taula · columna 6', 'Pistes'],
    ['05 · Les estacions', 'est.subQuinzena', 'Taula · «quinzena»', 'quinzena'],
    ['05 · Les estacions', 'est.subTemporada', 'Taula · «temporada»', 'temporada'],
    ['05 · Les estacions', 'est.de', 'Taula · «de» (3,5 de 45)', 'de {total}'],
    ['05 · Les estacions', 'est.nota', 'Nota de sota la taula', 'Dies oberts i visites, durant la quinzena {quinzena}. Km i pistes oberts, el {data}.', 1],

    ['Peu', 'peu.contacteTitol', 'Títol del contacte', 'El teu contacte'],
    ['Peu', 'peu.xifresTitol', 'Títol de «com es llegeixen les xifres»', 'Com es llegeixen les xifres'],
    ['Peu', 'peu.xifres', 'Com es llegeixen les xifres', 'Les impressions són de les publicacions als canals de les estacions. La newsletter es mesura en obertures i els sortejos, en participacions. Les visites compten accessos a l’estació i són dades d’FGC.', 1],
    ['Peu', 'peu.legal', 'Línia legal', 'Seguiment privat del patrocini de {marca} a les estacions d’FGC · Temporada {temporada} · LINE Sports & Entertainment', 1],

    ['Paraules que es repeteixen', 'comu.comuna', 'Acció comuna, amb una estació triada', 'Comú a totes les estacions'],
    ['Paraules que es repeteixen', 'comu.fora', 'Lloc desconegut', 'Fora d’estació'],
    ['Paraules que es repeteixen', 'comu.video', 'Etiqueta de vídeo', 'Vídeo'],
    ['Paraules que es repeteixen', 'comu.tanca', 'Botó de tancar el visor', 'Tanca'],
    ['Paraules que es repeteixen', 'comu.mostra', 'Etiqueta de dades de mostra', 'Dades de mostra'],
    ['Paraules que es repeteixen', 'comu.fotografiaUn', 'fotografia', 'fotografia'],
    ['Paraules que es repeteixen', 'comu.fotografiaMolts', 'fotografies', 'fotografies'],
    ['Paraules que es repeteixen', 'comu.suportUn', 'suport', 'suport'],
    ['Paraules que es repeteixen', 'comu.suportMolts', 'suports', 'suports'],
    ['Paraules que es repeteixen', 'comu.accioUn', 'acció', 'acció'],
    ['Paraules que es repeteixen', 'comu.accioMolts', 'accions', 'accions'],
    ['Paraules que es repeteixen', 'comu.emplacamentUn', 'emplaçament', 'emplaçament'],
    ['Paraules que es repeteixen', 'comu.emplacamentMolts', 'emplaçaments', 'emplaçaments'],
  ].map(([grup, clau, nom, base, llarg]) => ({ grup, clau, nom, base, llarg: !!llarg }));
  const BASE = Object.fromEntries(TEXTOS.map((x) => [x.clau, x.base]));

  /** t('clau', { vars }) amb els textos del document. {marca} hi és sempre. */
  const textos = (D) => (clau, vars) => {
    const v = D.textos && net(D.textos[clau]) ? D.textos[clau] : BASE[clau] || '';
    return v.replace(/\{(\w+)\}/g, (tot, k) => (vars && vars[k] != null ? vars[k] : k === 'marca' ? D.marca.nom : tot));
  };

  /* ---------- compondre i tallar ---------- */

  /** Uneix les dades comunes i les de la marca en el document que llegeix la web. */
  function compon(comu, doc) {
    const ordre = (comu.ordre || []).filter((k) => (doc.marca.estacions || []).includes(k) && comu.estacions[k]);
    return {
      versio: 2,
      mostra: !!comu.mostra,
      publicada: doc.quinzena,
      marca: doc.marca,
      textos: doc.textos || {},
      tipus: doc.tipus, pautes: doc.pautes, fets: doc.fets, formats: doc.formats, llocs: doc.llocs || [],
      temporada: comu.temporada,
      mapa: comu.mapa,
      quinzenes: comu.quinzenes.map((q) => ({ ...q, titular: '', text: '', ...((doc.quinzenes || {})[q.id] || {}) })),
      ordre,
      estacions: Object.fromEntries(ordre.map((k) => [k, comu.estacions[k]])),
      accions: doc.accions, suports: doc.suports, punts: doc.punts,
    };
  }

  const actiu = (x, d) => esData(x.inici) && x.inici <= d && (!x.fi || x.fi >= d);
  const visibles = (l, d) => (l || []).filter((x) => x.publica !== false && (!x.data || x.data <= d));

  /** Treu tot el que és posterior a la quinzena publicada: la web del client no pot mirar el futur. */
  function talla(D0) {
    const D = clona(D0);
    const M = D.quinzenes.findIndex((q) => q.id === D.publicada);
    if (M < 0) return D;
    const fi = D.quinzenes[M].fi;
    D.quinzenes = D.quinzenes.map((q, i) => (i <= M ? q : { id: q.id, inici: q.inici, fi: q.fi, publicada: q.publicada, titular: '', text: '' }));
    const ids = new Set(D.quinzenes.slice(0, M + 1).map((q) => q.id));
    for (const k of D.ordre) {
      const e = D.estacions[k];
      e.periodes = Object.fromEntries(Object.entries(e.periodes || {}).filter(([id]) => ids.has(id)));
    }
    D.accions = D.accions.filter((a) => esData(a.data) && a.data <= fi).map((a) => ({ ...a, mitjans: visibles(a.mitjans, '9999') }));
    D.suports = D.suports.filter((s) => esData(s.inici) && s.inici <= fi).map((s) => ({ ...s, mitjans: visibles(s.mitjans, fi) }));
    D.punts = D.punts.filter((p) => esData(p.inici) && p.inici <= fi);
    return D;
  }
  const publicable = (comu, doc) => talla(compon(comu, doc));

  /** Fitxers de recursos/ que fa servir un document publicat (per copiar-los a la carpeta de sortida). */
  function fitxers(D) {
    const f = new Set();
    const posa = (x) => { if (x && typeof x === 'string' && !/^(data|blob|https?):/.test(x)) f.add(x); };
    posa(D.marca.logo && D.marca.logo.sobreFosc); posa(D.marca.logo && D.marca.logo.sobreClar);
    posa(D.mapa && D.mapa.src);
    for (const k of D.ordre) posa(D.estacions[k].corbes);
    for (const x of [...D.accions, ...D.suports]) for (const m of x.mitjans || []) { posa(m.src); posa(m.poster); }
    return [...f];
  }

  /* ---------- validació d'estructura (en carregar i en desar) ---------- */

  function valida(comu, doc) {
    const e = [];
    const cal = (ok, text) => { if (!ok) e.push(text); };
    const obj = (x) => x && typeof x === 'object' && !Array.isArray(x);
    cal(obj(comu), 'Falten les dades comunes.');
    cal(obj(doc), 'Falten les dades de la marca.');
    if (e.length) return e;
    cal(obj(comu.temporada) && esData(comu.temporada.inici) && esData(comu.temporada.fi), 'La temporada no té dates d’inici i de final.');
    cal(Array.isArray(comu.quinzenes) && comu.quinzenes.length > 0, 'El calendari no té cap quinzena.');
    cal(Array.isArray(comu.ordre) && obj(comu.estacions), 'Falta la llista d’estacions.');
    if (e.length) return e;
    const ids = new Set();
    for (const q of comu.quinzenes) {
      cal(obj(q) && net(q.id), 'Hi ha una quinzena sense identificador.');
      cal(!ids.has(q.id), `La quinzena ${q.id} està repetida.`);
      ids.add(q.id);
    }
    for (const k of comu.ordre) {
      const s = comu.estacions[k];
      cal(obj(s) && net(s.nom), `L’estació ${k} no té nom.`);
      if (!obj(s)) continue;
      cal(esNum(s.lat) && esNum(s.lon), `L’estació ${k} no té posició.`);
      cal(s.periodes == null || obj(s.periodes), `Les dades de l’estació ${k} no tenen el format esperat.`);
      for (const [id, p] of Object.entries(s.periodes || {})) {
        for (const c of ['visites', 'diesOberts', 'km', 'pistes']) cal(p[c] == null || (esNum(p[c]) && p[c] >= 0), `${s.nom}, ${id}: «${c}» no és un número.`);
      }
    }
    cal(obj(doc.marca) && net(doc.marca.id) && net(doc.marca.nom), 'La marca no té identificador o nom.');
    cal(obj(doc.marca) && Array.isArray(doc.marca.estacions), 'La marca no té la llista d’estacions.');
    for (const c of ['tipus', 'pautes', 'fets', 'formats', 'accions', 'suports', 'punts']) cal(Array.isArray(doc[c]), `Falta la llista «${c}».`);
    if (e.length) return e;
    cal(doc.quinzenes == null || obj(doc.quinzenes), 'Els textos de les quinzenes no tenen el format esperat.');
    cal(doc.textos == null || obj(doc.textos), 'Els textos fixos no tenen el format esperat.');
    const repetits = (l, nom) => { const v = new Set(); for (const x of l) { cal(obj(x) && net(x.id), `Hi ha ${nom} sense identificador.`); if (obj(x)) { cal(!v.has(x.id), `Identificador repetit: ${x.id}.`); v.add(x.id); } } };
    repetits(doc.tipus, 'un tipus d’acció'); repetits(doc.accions, 'una acció'); repetits(doc.suports, 'un suport'); repetits(doc.punts, 'un punt de venda');
    for (const a of doc.accions) {
      if (!obj(a)) continue;
      cal(a.valor == null || (esNum(a.valor) && a.valor >= 0), `«${net(a.titol) || a.id}»: la xifra no és un número.`);
      cal(Array.isArray(a.estacions), `«${net(a.titol) || a.id}»: falta la llista d’estacions.`);
      cal(a.mitjans == null || Array.isArray(a.mitjans), `«${net(a.titol) || a.id}»: les fotografies no tenen el format esperat.`);
    }
    for (const s of doc.suports) if (obj(s)) cal(s.quantitat == null || (esNum(s.quantitat) && s.quantitat >= 0), `Suport ${s.id}: la quantitat no és un número.`);
    return e;
  }

  /* ---------- revisió abans de publicar ---------- */

  const CAMPS_ESTACIO = [['visites', 'visites'], ['diesOberts', 'dies oberts'], ['km', 'km oberts'], ['pistes', 'pistes']];

  /** Llista de { nivell: 'bloqueja' | 'avisa' | 'nota', text, ves } per a la quinzena que es publica. */
  function revisa(comu, doc, pub) {
    const it = [];
    const add = (nivell, text, ves) => it.push({ nivell, text, ves: ves || null });
    const Q = comu.quinzenes;
    const T = comu.temporada;
    const M = Q.findIndex((q) => q.id === doc.quinzena);

    // calendari
    Q.forEach((q, i) => {
      const ves = { p: 'estacions', bloc: 'calendari' };
      if (!esData(q.inici) || !esData(q.fi)) return add('bloqueja', `La quinzena ${i + 1} del calendari no té les dates completes.`, ves);
      if (q.fi < q.inici) add('bloqueja', `La quinzena ${i + 1} del calendari acaba abans de començar.`, ves);
      if (i && esData(Q[i - 1].fi) && q.inici <= Q[i - 1].fi) add('bloqueja', `La quinzena ${i + 1} del calendari se solapa amb l’anterior.`, ves);
      else if (i && esData(Q[i - 1].fi) && diesEntre(Q[i - 1].fi, q.inici) > 1) add('avisa', `Entre les quinzenes ${i} i ${i + 1} del calendari queden dies sense assignar.`, ves);
      if (q.inici < T.inici || q.fi > T.fi) add('avisa', `La quinzena ${i + 1} surt de les dates de la temporada.`, ves);
      if (i <= M && !esData(q.publicada)) add('bloqueja', `La quinzena ${i + 1} no té dia de publicació.`, ves);
    });
    if (M < 0) { add('bloqueja', 'No hi ha cap quinzena triada per publicar.', { p: 'quinzena' }); return it; }
    const q = Q[M];
    if (!esData(q.inici) || !esData(q.fi)) return it;
    const nomQ = nomQuinzena(q);

    // la veu de la quinzena
    const veu = (doc.quinzenes || {})[q.id] || {};
    if (!net(veu.titular)) add('bloqueja', `La quinzena ${nomQ} no té titular.`, { p: 'quinzena', camp: 'titular' });
    if (!net(veu.text)) add('avisa', `La quinzena ${nomQ} no té entradeta.`, { p: 'quinzena', camp: 'text' });
    for (let i = 0; i < M; i++) if (!net(((doc.quinzenes || {})[Q[i].id] || {}).titular)) add('bloqueja', `La quinzena ${nomQuinzena(Q[i])}, que surt al diari, no té titular.`, { p: 'quinzena', q: Q[i].id });

    // tipus i files
    const tipus = new Map(doc.tipus.map((t) => [t.id, t]));
    for (const t of doc.tipus) if (!net(t.nom) || !net(t.unitat)) add('bloqueja', `El tipus d’acció «${net(t.nom) || 'sense nom'}» no té nom o unitat.`, { p: 'textos', bloc: 'tipus' });
    for (const p of [...doc.pautes, ...doc.fets]) if (!tipus.has(p.tipus)) add('bloqueja', 'Una fila de xifres fa servir un tipus d’acció que ja no existeix.', { p: 'textos', bloc: 'tipus' });
    for (const t of doc.tipus) {
      if (!doc.pautes.some((p) => p.tipus === t.id) && doc.accions.some((x) => x.tipus === t.id && esData(x.data) && x.data <= q.fi)) add('avisa', `Les accions de tipus «${net(t.nom)}» no surten a «La temporada fins ara»: aquest tipus no hi té cap fila.`, { p: 'textos', bloc: 'tipus' });
    }

    // accions
    const mitja = (m, nom, ves) => {
      if (m.publica === false) return;
      if (!net(m.alt)) add('bloqueja', `${m.tipus === 'video' ? 'El vídeo' : 'Una fotografia'} de ${nom} no té text alternatiu.`, ves);
      if (m.tipus === 'video' && !net(m.poster)) add('bloqueja', `El vídeo de ${nom} no té imatge de portada.`, ves);
    };
    let futures = 0;
    let ambFoto = false;
    const deLaQuinzena = [];
    for (const a of doc.accions) {
      const nom = `«${net(a.titol) || 'acció sense títol'}»`;
      const ves = { p: 'accions', id: a.id };
      if (!esData(a.data)) { add('bloqueja', `${nom} no té data.`, ves); continue; }
      if (a.data > q.fi) { futures++; continue; }
      if (a.data < T.inici || a.data > T.fi) add('bloqueja', `${nom} té la data fora de la temporada (${curta(a.data)}).`, ves);
      if (net(a.fins) && !esData(a.fins)) add('bloqueja', `${nom} té una data final que no és vàlida.`, ves);
      else if (a.fins && a.fins < a.data) add('bloqueja', `${nom} acaba abans de començar.`, ves);
      else if (a.fins && a.fins > T.fi) add('bloqueja', `${nom} acaba fora de la temporada (${curta(a.fins)}).`, ves);
      if (!a.totes && !(a.estacions || []).length) add('bloqueja', `${nom} no té estació ni «totes les estacions».`, ves);
      for (const k of a.estacions || []) if (!doc.marca.estacions.includes(k)) add('bloqueja', `${nom} és en una estació que la marca no patrocina.`, ves);
      if (!net(a.titol)) add('bloqueja', `Una acció del ${curta(a.data)} no té títol.`, ves);
      if (!tipus.has(a.tipus)) add('bloqueja', `${nom} no té tipus d’acció.`, ves);
      for (const m of a.mitjans || []) mitja(m, nom, ves);
      if (!(a.valor > 0)) add('avisa', `${nom} (${curta(a.data)}) no té xifra${tipus.has(a.tipus) ? ` de ${tipus.get(a.tipus).unitat}` : ''}.`, ves);
      if (a.data >= q.inici) {
        deLaQuinzena.push(a);
        if ((a.mitjans || []).some((m) => m.publica !== false && m.tipus === 'imatge')) ambFoto = true;
      }
    }
    if (!deLaQuinzena.length) add('avisa', `La quinzena ${nomQ} no té cap acció.`, { p: 'accions' });
    else if (!ambFoto) add('avisa', 'La quinzena no té cap fotografia: la portada ensenyarà el calendari dia a dia.', { p: 'quinzena', camp: 'portada' });
    const portada = veu.portada;
    if (portada && portada.accio && !deLaQuinzena.some((a) => a.id === portada.accio && (a.mitjans || []).some((m) => m.src === portada.src && m.publica !== false))) {
      add('avisa', 'La fotografia triada per a la portada ja no hi és: es farà servir la primera de la quinzena.', { p: 'quinzena', camp: 'portada' });
    }
    if (futures) add('nota', `${futures === 1 ? 'Una acció té' : `${futures} accions tenen`} data posterior al ${curta(q.fi)} i no es ${futures === 1 ? 'publica' : 'publiquen'} encara.`, { p: 'accions' });

    // suports i punts de venda
    for (const s of doc.suports) {
      const nom = `El suport «${[net(s.format), net(s.ubicacio)].filter(Boolean).join(' · ') || 'sense nom'}»`;
      const ves = { p: 'marca', id: s.id };
      if (!doc.marca.estacions.includes(s.estacio)) add('bloqueja', `${nom} no té estació.`, ves);
      if (!net(s.format)) add('bloqueja', `${nom} no té format.`, ves);
      if (!net(s.ubicacio)) add('bloqueja', `${nom} no té emplaçament.`, ves);
      if (!(esNum(s.quantitat) && s.quantitat > 0)) add('bloqueja', `${nom} no té quantitat.`, ves);
      if (!esData(s.inici)) add('bloqueja', `${nom} no té data d’alta.`, ves);
      else if (net(s.fi) && (!esData(s.fi) || s.fi < s.inici)) add('bloqueja', `${nom} té una data de baixa anterior a l’alta.`, ves);
      for (const m of visibles(s.mitjans, q.fi)) mitja(m, nom.replace(/^El/, 'el'), ves);
    }
    for (const p of doc.punts) {
      const ves = { p: 'marca', id: p.id };
      if (!net(p.nom)) add('bloqueja', 'Un punt de venda no té nom.', ves);
      if (!doc.marca.estacions.includes(p.estacio)) add('bloqueja', `El punt de venda «${net(p.nom) || 'sense nom'}» no té estació.`, ves);
      if (!esData(p.inici)) add('bloqueja', `El punt de venda «${net(p.nom) || 'sense nom'}» no té data d’alta.`, ves);
    }

    // estacions
    const ordre = comu.ordre.filter((k) => doc.marca.estacions.includes(k));
    if (!ordre.length) add('bloqueja', 'La marca no té cap estació.', { p: 'textos', bloc: 'marca' });
    for (const k of ordre) {
      const e = comu.estacions[k];
      for (let i = 0; i <= M; i++) {
        const p = (e.periodes || {})[Q[i].id] || {};
        const falta = CAMPS_ESTACIO.filter(([c]) => !esNum(p[c])).map(([, n]) => n);
        const ves = { p: 'estacions', q: Q[i].id, k };
        if (falta.length) add('bloqueja', `Falten dades ${deNom(e.nom)} per a la quinzena ${nomQuinzena(Q[i])}: ${falta.join(', ')}.`, ves);
        else {
          if (p.diesOberts > diesEntre(Q[i].inici, Q[i].fi) + 1) add('avisa', `${e.nom}, quinzena ${nomQuinzena(Q[i])}: més dies oberts que dies té la quinzena.`, ves);
          if (e.domini && p.km > e.domini.km) add('avisa', `${e.nom}, quinzena ${nomQuinzena(Q[i])}: més km oberts que km té l’estació.`, ves);
          if (e.domini && p.pistes > e.domini.pistes) add('avisa', `${e.nom}, quinzena ${nomQuinzena(Q[i])}: més pistes obertes que pistes té l’estació.`, ves);
        }
      }
      if (!doc.suports.some((s) => s.estacio === k && actiu(s, q.fi))) add('avisa', `${e.nom} no té cap suport de marca actiu el ${curta(q.fi)}.`, { p: 'marca', k });
    }

    // xifres que canvien molt respecte de la versió publicada
    if (pub) {
      const abans = new Map(pub.doc.accions.map((a) => [a.id, a]));
      for (const a of doc.accions) {
        const v = abans.get(a.id);
        if (!v || !(v.valor > 0) || !esNum(a.valor) || v.valor === a.valor) continue;
        const r = a.valor / v.valor;
        if (r > 1.5 || r < 0.67) add('avisa', `La xifra de «${net(a.titol)}» (${curta(a.data)}) canvia molt respecte de la publicada: de ${fmt(v.valor)} a ${fmt(a.valor)}.`, { p: 'accions', id: a.id });
      }
      for (const k of ordre) {
        const ara = comu.estacions[k].periodes || {};
        const vell = ((pub.comu.estacions[k] || {}).periodes) || {};
        for (const qq of Q) {
          const a = (vell[qq.id] || {}).visites;
          const b = (ara[qq.id] || {}).visites;
          if (a > 0 && esNum(b) && a !== b && (b / a > 1.3 || b / a < 0.77)) add('avisa', `Les visites ${deNom(comu.estacions[k].nom)} (${curtQuinzena(qq)}) canvien molt respecte de les publicades: de ${fmt(a)} a ${fmt(b)}.`, { p: 'estacions', q: qq.id, k });
        }
      }
    }
    if (comu.mostra) add('nota', 'Les dades estan marcades com a dades de mostra: la web ho indica amb una etiqueta.', { p: 'textos', bloc: 'marca' });
    return it;
  }

  /* ---------- què ha canviat respecte de la versió publicada ---------- */

  const llista = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} i ${l[l.length - 1]}`);
  // «una acció», «un punt de venda»: el gènere el diu la primera paraula
  const quants = (n, un, molts) => `${n === 1 ? (/(a|ció)$/.test(un.split(' ')[0]) ? 'una' : 'un') : fmt(n)} ${n === 1 ? un : molts}`;
  /** «de Vallter», «d’Espot» */
  const deNom = (nom) => (/^[aeiouàèéíòóúh]/i.test(net(nom)) ? `d’${net(nom)}` : `de ${net(nom)}`);

  /** Frases, en llenguatge del PM, del que canvia a la web entre dos documents publicables. */
  function canvis(A, B) {
    const f = [];
    if (!A) {
      const q = B.quinzenes.find((x) => x.id === B.publicada);
      return [`És la primera publicació: quinzena ${q ? nomQuinzena(q) : ''}, amb ${quants(B.accions.length, 'acció', 'accions')}.`];
    }
    const qB = B.quinzenes.find((x) => x.id === B.publicada);
    const tipus = new Map(B.tipus.map((t) => [t.id, t]));
    if (A.publicada !== B.publicada && qB) f.push(`Publiques una quinzena nova: ${nomQuinzena(qB)}.`);
    // veu
    const vA = new Map(A.quinzenes.map((q) => [q.id, q]));
    for (const q of B.quinzenes) {
      const a = vA.get(q.id) || {};
      const parts = [];
      if (net(a.titular) !== net(q.titular)) parts.push('el titular');
      if (net(a.text) !== net(q.text)) parts.push('l’entradeta');
      if (!igual(a.portada || null, q.portada || null)) parts.push('la fotografia de portada');
      if (parts.length && esData(q.inici) && esData(q.fi)) f.push(`${net(a.titular) || net(a.text) ? 'Has canviat' : 'Has posat'} ${llista(parts)} de la quinzena ${nomQuinzena(q)}.`);
    }
    // accions
    const aA = new Map(A.accions.map((a) => [a.id, a]));
    const aB = new Map(B.accions.map((a) => [a.id, a]));
    const noves = B.accions.filter((a) => !aA.has(a.id));
    const fora = A.accions.filter((a) => !aB.has(a.id));
    const nomA = (a) => `«${net(a.titol) || 'sense títol'}» (${esData(a.data) ? curta(a.data) : 'sense data'})`;
    if (noves.length) f.push(`Has afegit ${quants(noves.length, 'acció', 'accions')}: ${llista(noves.slice(0, 6).map(nomA))}${noves.length > 6 ? ' i més' : ''}.`);
    if (fora.length) f.push(`Has esborrat ${quants(fora.length, 'acció', 'accions')}: ${llista(fora.slice(0, 6).map(nomA))}.`);
    for (const b of B.accions) {
      const a = aA.get(b.id);
      if (!a || igual(a, b)) continue;
      if ((a.valor || 0) !== (b.valor || 0)) {
        const u = tipus.has(b.tipus) ? ` ${tipus.get(b.tipus).unitat}` : '';
        f.push(`Has canviat la xifra de ${nomA(b)}: de ${fmt(a.valor || 0)} a ${fmt(b.valor || 0)}${u}.`);
      }
      const parts = [];
      if (net(a.titol) !== net(b.titol)) parts.push('el títol');
      if (net(a.text) !== net(b.text)) parts.push('el text');
      if (a.data !== b.data || (a.fins || '') !== (b.fins || '')) parts.push('les dates');
      if (a.tipus !== b.tipus) parts.push('el tipus');
      if (!igual([a.estacions, !!a.totes, a.lloc || ''], [b.estacions, !!b.totes, b.lloc || ''])) parts.push('les estacions');
      if (!igual(a.mitjans || [], b.mitjans || [])) parts.push('les fotografies');
      if (parts.length) f.push(`Has canviat ${llista(parts)} de ${nomA(b)}.`);
    }
    // suports i punts
    const dif = (lA, lB, un, molts, nom) => {
      const mA = new Map(lA.map((x) => [x.id, x]));
      const mB = new Map(lB.map((x) => [x.id, x]));
      const n = lB.filter((x) => !mA.has(x.id));
      const d = lA.filter((x) => !mB.has(x.id));
      const c = lB.filter((x) => mA.has(x.id) && !igual(mA.get(x.id), x));
      if (n.length) f.push(`Has afegit ${quants(n.length, un, molts)}: ${llista(n.slice(0, 5).map(nom))}.`);
      if (d.length) f.push(`Has tret ${quants(d.length, un, molts)}: ${llista(d.slice(0, 5).map(nom))}.`);
      if (c.length) f.push(`Has canviat ${quants(c.length, un, molts)}: ${llista(c.slice(0, 5).map(nom))}.`);
    };
    const nomEst = (k) => (B.estacions[k] || A.estacions[k] || { nom: k }).nom;
    dif(A.suports, B.suports, 'suport', 'suports', (s) => `${net(s.format).toLowerCase()} a ${net(s.ubicacio)} (${nomEst(s.estacio)})`);
    dif(A.punts, B.punts, 'punt de venda', 'punts de venda', (p) => net(p.nom));
    // estacions
    const nouP = [];
    for (const q of B.quinzenes) {
      const estrenades = B.ordre.filter((k) => !((A.estacions[k] || {}).periodes || {})[q.id] && (B.estacions[k].periodes || {})[q.id]);
      if (estrenades.length) nouP.push(nomQuinzena(q));
      for (const k of B.ordre) {
        const a = ((A.estacions[k] || {}).periodes || {})[q.id];
        const b = (B.estacions[k].periodes || {})[q.id];
        if (!a || !b || igual(a, b)) continue;
        const parts = CAMPS_ESTACIO.filter(([c]) => a[c] !== b[c]).map(([c, n]) => `${n}, de ${dec(a[c] == null ? '—' : c === 'visites' ? fmt(a[c]) : a[c])} a ${dec(b[c] == null ? '—' : c === 'visites' ? fmt(b[c]) : b[c])}`);
        f.push(`Has canviat les dades ${deNom(nomEst(k))} de la quinzena ${nomQuinzena(q)}: ${parts.join('; ')}.`);
      }
    }
    if (nouP.length) f.push(`Has entrat les dades d’estació de la quinzena ${llista(nouP)}.`);
    const fitxa = (e) => ({ nom: e.nom, comarca: e.comarca, cota: e.cota, domini: e.domini });
    const fitxes = B.ordre.filter((k) => A.estacions[k] && !igual(fitxa(A.estacions[k]), fitxa(B.estacions[k])));
    if (fitxes.length) f.push(`Has canviat la fitxa ${deNom(llista(fitxes.map(nomEst)))}.`);
    const cal = (q) => [q.id, q.inici, q.fi, q.publicada];
    if (!igual(A.quinzenes.map(cal), B.quinzenes.map(cal)) || !igual(A.temporada, B.temporada)) f.push('Has canviat el calendari de la temporada.');
    // textos i configuració
    const claus = new Set([...Object.keys(A.textos || {}), ...Object.keys(B.textos || {})]);
    const nt = [...claus].filter((k) => net((A.textos || {})[k]) !== net((B.textos || {})[k])).length;
    if (nt) f.push(`Has canviat ${quants(nt, 'text fix', 'textos fixos')} de la web.`);
    if (!igual([A.tipus, A.pautes, A.fets, A.formats, A.llocs], [B.tipus, B.pautes, B.fets, B.formats, B.llocs])) f.push('Has canviat els tipus d’acció, les files de xifres o els formats de suport.');
    if (!igual(A.marca, B.marca)) f.push('Has canviat les dades de la marca (nom, logotip, contacte o estacions).');
    if (!!A.mostra !== !!B.mostra) f.push(B.mostra ? 'Has marcat les dades com a dades de mostra.' : 'Has tret l’etiqueta de dades de mostra.');
    if (!f.length && !igual(A, B)) f.push('Hi ha canvis menors que no alteren cap text ni cap xifra.');
    return f;
  }

  g.NUCLI = {
    MES, MES_DE, MES_NOM, DIA, NUM, TEXTOS, BASE,
    utc, esData, dia, mes, mesDia, diesEntre, fmt, dec, curta, llarga, interval, nomQuinzena, curtQuinzena, quinzenaDe, net, esNum, clona, igual, llista, quants,
    deNom, textos, compon, talla, publicable, fitxers, actiu, visibles, valida, revisa, canvis, CAMPS_ESTACIO,
  };
})(typeof window !== 'undefined' ? window : globalThis);
