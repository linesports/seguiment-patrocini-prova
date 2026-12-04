/* Model: tot el que la pàgina necessita saber, derivat del document publicat (window.DADES)
   o de l'esborrany que envia l'editor. Cap funció toca el DOM.
   Els tipus d'acció, les files de xifres, els formats i els textos surten de les dades. */
(function () {
  const N = window.NUCLI;

  window.creaModel = function (D) {
    const { fmt, dec, curta, llarga, interval, dia, mes, MES, MES_DE, MES_NOM, DIA } = N;
    const t = N.textos(D);
    const ORDRE = D.ordre;
    const EST = D.estacions;
    const unica = ORDRE.length === 1;
    const nomEst = (k) => (EST[k] ? EST[k].nom : k);
    const paraula = (n, clau) => t(`comu.${clau}${n === 1 ? 'Un' : 'Molts'}`);
    const quants = (n, clau) => `${fmt(n)} ${paraula(n, clau)}`;
    const numeral = (n) => N.NUM[n] || String(n);

    const Q = D.quinzenes.map((q, i) => ({
      ...q,
      i,
      n: String(i + 1).padStart(2, '0'),
      nom: N.nomQuinzena(q),
      curt: N.curtQuinzena(q),
      veu: { titular: q.titular || '', text: q.text || '' },
    }));
    // La quinzena publicada és una dada: la web no en pot triar cap altra.
    const M = Math.max(0, Q.findIndex((q) => q.id === D.publicada));
    const qDe = (d) => N.quinzenaDe(Q, d);

    const TIPUS = Object.fromEntries(D.tipus.map((x) => [x.id, x]));
    const lloc = (a) => {
      if (a.estacions.length) return a.estacions.map(nomEst).join(' · ');
      if (a.lloc) return (D.llocs.find((l) => l.id === a.lloc) || {}).nom || t('comu.fora');
      return t('selector.totes');
    };

    const ACCIONS = D.accions
      .filter((a) => TIPUS[a.tipus] && N.esData(a.data))
      .map((a) => ({
        ...a,
        mitjans: N.visibles(a.mitjans, '9999'),
        q: qDe(a.data),
        comuna: !a.estacions.length,
        tip: TIPUS[a.tipus],
        valor: a.valor || 0,
        dies: a.fins && N.esData(a.fins) ? Math.max(1, N.diesEntre(a.data, a.fins) + 1) : 1,
        quan: interval(a.data, a.fins),
        on: lloc(a),
      }))
      .sort((a, b) => a.data.localeCompare(b.data));

    const fins = (i) => ACCIONS.filter((a) => a.data <= Q[i].fi);
    const deQuinzena = (i) => ACCIONS.filter((a) => a.q === i);
    // Amb una estació triada es conserven les accions comunes (newsletter, sortejos): també hi arriben.
    const per = (llista, s) => (s === 'totes' ? llista : llista.filter((a) => a.comuna || a.estacions.includes(s)));
    const suma = (llista) => llista.reduce((x, a) => x + a.valor, 0);

    /* Les xifres de la portada: les tres primeres de D.fets que tinguin valor. */
    function fets(llista) {
      return D.fets
        .map((f) => { const l = llista.filter((a) => a.tipus === f.tipus); return [suma(l), f.text, l]; })
        .filter((x) => x[0])
        .slice(0, 3);
    }

    /* Les files de «La temporada fins ara»: una per cada entrada de D.pautes que tingui accions. */
    function pautes(i, s) {
      const tot = fins(i);
      return D.pautes
        .map((p) => {
          const base = tot.filter((a) => a.tipus === p.tipus);
          const l = p.comuna ? base : per(base, s);
          const n = p.compta === 'dies' ? l.reduce((x, a) => x + a.dies, 0) : l.length;
          return { tipus: p.tipus, nom: p.nom, que: p.xifra, comuna: !!p.comuna && s !== 'totes' && !unica, accions: l, valor: suma(l), n, unitatN: n === 1 ? p.un : p.molts };
        })
        .filter((f) => f.accions.length);
    }

    /* La fotografia de portada: la que ha triat el PM o, si no, la primera de la quinzena. */
    function portada(i) {
      const l = deQuinzena(i);
      const tria = Q[i].portada || {};
      let a = l.find((x) => x.id === tria.accio && x.mitjans.some((f) => f.tipus === 'imatge' && f.src === tria.src));
      let f = a && a.mitjans.find((x) => x.src === tria.src);
      if (!a) {
        a = l.find((x) => x.mitjans.some((y) => y.tipus === 'imatge'));
        f = a && a.mitjans.find((y) => y.tipus === 'imatge');
      }
      if (!a) return null;
      const triada = f.src === tria.src;
      return { accio: a, foto: f, i: a.mitjans.indexOf(f), x: triada && N.esNum(tria.x) ? tria.x : 50, y: triada && N.esNum(tria.y) ? tria.y : 50 };
    }

    /* Presència física */
    const suports = (i, s) => D.suports.filter((x) => ORDRE.includes(x.estacio) && N.actiu(x, Q[i].fi) && (s === 'totes' || x.estacio === s));
    const nSuports = (i, s) => suports(i, s).reduce((x, y) => x + (y.quantitat || 0), 0);
    const punts = (i, s) => D.punts.filter((p) => ORDRE.includes(p.estacio) && N.actiu(p, Q[i].fi) && (s === 'totes' || p.estacio === s));
    const fotosSuports = (i, s) => suports(i, s).flatMap((x) => N.visibles(x.mitjans, Q[i].fi).filter((f) => f.tipus === 'imatge'));
    const PLURAL = Object.fromEntries(D.formats.map((f) => [f.nom, f.plural]));
    const format = (x) => (x.quantitat === 1 ? x.format.toLowerCase() : PLURAL[x.format] || x.format.toLowerCase());
    function formats(i, s) {
      const mapa = new Map();
      suports(i, s).forEach((x) => mapa.set(x.format, (mapa.get(x.format) || 0) + x.quantitat));
      return [...mapa].sort((a, b) => b[1] - a[1]).map(([f, n]) => ({ nom: PLURAL[f] || f.toLowerCase(), n }));
    }

    /* Posició de cada estació sobre el mapa de corbes (els límits són els del relleu). */
    const LIM = D.mapa || { oest: 0, est: 1, sud: 0, nord: 1 };
    const posicio = (k) => ({
      x: ((EST[k].lon - LIM.oest) / (LIM.est - LIM.oest)) * 100,
      y: ((LIM.nord - EST[k].lat) / (LIM.nord - LIM.sud)) * 100,
    });

    /* On va l'etiqueta de cada punt del mapa. Cada estació pot dur-ne una de fixada («etiqueta»);
       les altres se situen al primer costat on no xoquen amb cap punt, cap etiqueta ni el marc.
       Mides en percentatge del mapa: l'amplada depèn del nom; l'alçada és la de dues línies. */
    function etiquetes() {
      const ALT = 11;
      const P = ORDRE.map((k) => ({ k, ...posicio(k), w: Math.max(nomEst(k).length * 1.05, 9) }));
      const caixa = (p, c) => {
        if (c === 'esquerra') return [p.x - 2.4 - p.w, p.y - ALT / 2, p.x - 2.4, p.y + ALT / 2];
        if (c === 'dalt') return [p.x - p.w / 2, p.y - 5 - ALT, p.x + p.w / 2, p.y - 5];
        if (c === 'baix') return [p.x - p.w / 2, p.y + 5, p.x + p.w / 2, p.y + 5 + ALT];
        return [p.x + 2.4, p.y - ALT / 2, p.x + 2.4 + p.w, p.y + ALT / 2];
      };
      const xoca = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
      const posades = [];
      const on = {};
      const fixa = (p, c) => { on[p.k] = c; posades.push(caixa(p, c)); };
      P.filter((p) => EST[p.k].etiqueta).forEach((p) => fixa(p, EST[p.k].etiqueta));
      P.filter((p) => !EST[p.k].etiqueta).sort((a, b) => b.x - a.x).forEach((p) => {
        const lliure = ['dreta', 'esquerra', 'baix', 'dalt'].find((c) => {
          const b = caixa(p, c);
          if (b[0] < 0 || b[2] > 100 || b[1] < -8 || b[3] > 112) return false;
          return !posades.some((x) => xoca(b, x)) && !P.some((o) => o.k !== p.k && xoca(b, [o.x - 1.5, o.y - 4, o.x + 1.5, o.y + 4]));
        });
        fixa(p, lliure || 'dreta');
      });
      return on;
    }

    /* Dades de les estacions (FGC) */
    const periode = (k, i) => (EST[k].periodes || {})[Q[i].id] || {};
    function estacio(k, i) {
      const p = periode(k, i);
      const serie = Q.map((_, j) => (j <= i ? periode(k, j).visites || 0 : null));
      return {
        k, nom: nomEst(k), comarca: EST[k].comarca, cota: EST[k].cota,
        dies: p.diesOberts, visites: p.visites,
        acumulat: serie.reduce((x, v) => x + (v || 0), 0),
        km: p.km, kmTotal: EST[k].domini.km, pistes: p.pistes, pistesTotal: EST[k].domini.pistes,
        serie,
      };
    }

    /* Escala de temps de la temporada: 0 a 100 */
    const T0 = N.utc(D.temporada.inici).getTime();
    const T1 = N.utc(D.temporada.fi).getTime();
    const pct = (s) => Math.max(0, Math.min(100, ((N.utc(s).getTime() - T0) / (T1 - T0)) * 100));
    const mesos = () => {
      const out = [{ x: 0, nom: MES_NOM[mes(D.temporada.inici)] }];
      const d = N.utc(D.temporada.inici);
      d.setUTCDate(1);
      d.setUTCMonth(d.getUTCMonth() + 1);
      while (d.getTime() < T1) {
        out.push({ x: pct(d.toISOString().slice(0, 10)), nom: MES_NOM[d.getUTCMonth()] });
        d.setUTCMonth(d.getUTCMonth() + 1);
      }
      return out;
    };

    /* Els dies de la quinzena, per al calendari de la portada */
    function dies(i) {
      const out = [];
      for (let d = Q[i].inici; d <= Q[i].fi; d = N.mesDia(d, 1)) {
        const w = N.utc(d).getUTCDay();
        out.push({ iso: d, n: dia(d), dia: DIA[w], festiu: w === 0 || w === 6, accions: ACCIONS.filter((a) => a.data === d) });
      }
      return out;
    }

    return {
      D, Q, M, ORDRE, EST, TIPUS, ACCIONS, MES, MES_DE, unica, t,
      fmt, dec, curta, llarga, interval, nomEst, dia, mes, paraula, quants, numeral,
      fins, deQuinzena, per, suma, fets, pautes, portada,
      suports, nSuports, punts, fotosSuports, format, formats, posicio, etiquetes,
      estacio, pct, mesos, dies,
    };
  };
})();
