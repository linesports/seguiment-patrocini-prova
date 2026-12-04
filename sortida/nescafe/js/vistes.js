/* Vistes: cada funció rep el moment (M) i l'estació triada (s) i torna HTML.
   Les galeries que obre el visor es registren a galeries. Tots els textos surten de m.t(). */
(function () {
  window.creaVistes = function (m) {
    const { Q, ORDRE, fmt, dec, t } = m;
    const galeries = {};

    const esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const n = (v, cls = '') => `<b class="xifra ${cls}" data-n="${v}">${fmt(v)}</b>`;
    const te = (clau, vars) => esc(t(clau, vars));
    const suportsDe = (M, s) => m.quants(m.nSuports(M, s), 'suport');

    /* ---------- peces compartides ---------- */

    function tira(a) {
      if (!a.mitjans.length) return '';
      galeries[a.id] = a.mitjans.map((x) => ({ ...x, peu: `${x.peu ? `${x.peu} · ` : ''}${a.titol} · ${a.quan}` }));
      return `<div class="tira" tabindex="0" aria-label="Fotografies de ${esc(a.titol)}">${a.mitjans
        .map((x, i) => {
          const src = x.tipus === 'video' ? x.poster : x.src;
          return `<button type="button" class="tira-i${x.tipus === 'video' ? ' es-video' : ''}" data-gal="${a.id}" data-i="${i}" style="--r:${((x.amplada || 4) / (x.alcada || 3)).toFixed(3)}" aria-label="${esc(x.alt)}"><img src="${esc(src)}" alt="" loading="lazy" width="${x.amplada || ''}" height="${x.alcada || ''}">${x.tipus === 'video' ? `<span class="play" aria-hidden="true"></span><span class="tira-etq">${te('comu.video')}</span>` : ''}</button>`;
        })
        .join('')}</div>`;
    }

    function fila(a, s) {
      const [d, ...r] = a.quan.split(' ');
      return `<li class="fila${a.mitjans.length ? ' fila-gran' : ''}" id="a-${a.id}">
      <p class="f-quan"><b>${d}</b><span>${r.join(' ')}</span></p>
      <div class="f-cos"><h4>${esc(a.titol)}</h4><p>${esc(a.text)}</p></div>
      <p class="f-on"><span class="etq">${esc(a.tip.nom)}</span>${a.comuna && s !== 'totes' && !m.unica ? `<i class="comu">${te('comu.comuna')}</i>` : esc(a.on)}</p>
      <p class="f-val">${a.valor ? `<b>${fmt(a.valor)}</b><span>${esc(a.tip.unitat)}</span>` : ''}</p>
      ${tira(a)}
    </li>`;
    }

    const ticks = (M) => `<span class="ticks" aria-hidden="true">${Q.map((_, i) => `<i class="${i === M ? 'ara' : i < M ? 'fet' : ''}"></i>`).join('')}</span>`;

    /* ---------- 01 · obertura i novetats ---------- */

    function obertura(M) {
      const q = Q[M];
      const fets = m.fets(m.deQuinzena(M));
      const p = m.portada(M);
      let dreta;
      if (p) {
        const amb = p.accio;
        const nf = amb.mitjans.filter((x) => x.tipus === 'imatge').length;
        const nv = amb.mitjans.length - nf;
        dreta = `<figure class="ob-foto">
        <button type="button" class="ob-foto-b" data-gal="${amb.id}" data-i="${p.i}" aria-label="Obre les fotografies de ${esc(amb.titol)}">
          <img src="${esc(p.foto.src)}" alt="${esc(p.foto.alt)}" width="${p.foto.amplada || ''}" height="${p.foto.alcada || ''}" style="object-position:${p.x}% ${p.y}%" fetchpriority="high">
        </button>
        <figcaption><span><b>${esc(amb.on)}</b> · ${amb.quan}</span><button type="button" class="enllac" data-gal="${amb.id}" data-i="${p.i}">${te(nv ? 'nov.fotosVideo' : 'nov.fotos', { fotografies: m.quants(nf, 'fotografia') })}</button></figcaption>
      </figure>`;
      } else {
        const dies = m.dies(M);
        dreta = `<div class="ob-cal" aria-label="Els dies de la quinzena">
        <p class="etq ob-cal-t">${te('nov.calendari', { mes: m.MES_DE[m.mes(q.fi)].replace(/^d(e |’)/, '') })}</p>
        <ol class="cal">${dies
          .map((d) => `<li class="${d.accions.length ? 'te' : ''}${d.festiu ? ' festiu' : ''}">
            <span class="cal-d">${d.dia}</span><b>${d.n}</b>
            ${d.accions.map((a) => `<a href="#a-${a.id}"><span class="etq">${esc(a.tip.nom)}</span>${esc(a.comuna ? a.titol : a.on)}</a>`).join('')}
          </li>`)
          .join('')}${'<li class="fora" aria-hidden="true"></li>'.repeat((4 - (dies.length % 4)) % 4)}</ol>
      </div>`;
      }
      return `<div class="ob ${p ? 'ob-amb-foto' : 'ob-amb-cal'}">
      <div class="ob-text">
        <p class="ob-kicker"><span class="cap-n">01</span>${te('nov.titol')}</p>
        <h1 id="t-novetats">${esc(q.veu.titular)}</h1>
        <p class="veu ob-veu">${esc(q.veu.text)}</p>
        <div class="ob-peu">
          <p class="ob-quan">${ticks(M)}<span>${te('nov.compte', { n: M + 1, total: Q.length })}</span><span>${q.nom}</span></p>
          <dl class="fets">${fets.map((f) => `<div><dt>${esc(f[1])}</dt><dd>${n(f[0])}</dd></div>`).join('')}</dl>
        </div>
      </div>
      ${dreta}
    </div>`;
    }

    function novetats(M, s) {
      const tot = m.deQuinzena(M);
      const l = m.per(tot, s);
      // Primer l'acció amb reportatge; la resta, per ordre de data.
      l.sort((a, b) => (b.mitjans.length ? 1 : 0) - (a.mitjans.length ? 1 : 0) || a.data.localeCompare(b.data));
      let h = '';
      if (!tot.length) h += `<p class="veu buit">${te('nov.buit', { suports: suportsDe(M, 'totes') })}</p>`;
      else if (s !== 'totes' && !m.unica && !l.some((a) => !a.comuna)) h += `<p class="veu buit">${te('nov.buitEstacio', { estacio: m.nomEst(s), suports: suportsDe(M, s) })}</p>`;
      return h + `<ol class="files">${l.map((a) => fila(a, s)).join('')}</ol>`;
    }

    /* ---------- 02 · la temporada fins ara ---------- */

    function temporada(M, s) {
      const files = m.pautes(M, s);
      const avui = m.pct(Q[M].fi);
      const marca = (a) => {
        const x = m.pct(a.data);
        const w = a.fins ? Math.max(0, m.pct(a.fins > Q[M].fi ? Q[M].fi : a.fins) - x) : 0;
        return `<a class="marca${a.q === M ? ' nova' : ''}${w ? ' llarga' : ''}" href="#a-${a.id}" data-q="${a.q}" style="left:${x.toFixed(2)}%;${w ? `width:calc(${w.toFixed(2)}% + 11px)` : ''}"><span class="marca-t"><b>${esc(a.titol)}</b>${a.quan} · ${esc(a.on)}${a.valor ? ` · ${fmt(a.valor)} ${esc(a.tip.unitat)}` : ''}</span></a>`;
      };
      let h = '';
      if (s !== 'totes' && !m.unica && !files.some((f) => !f.comuna)) {
        h += `<p class="veu buit">${te('tem.buitEstacio', { estacio: m.nomEst(s), suports: suportsDe(M, s) })}</p>`;
      }
      h += `<div class="pautes" style="--avui:${avui.toFixed(2)}%">
      <div class="pauta-eix" aria-hidden="true">
        ${Q.slice(1).map((q) => `<i class="eix-q" style="left:${m.pct(q.inici).toFixed(2)}%"></i>`).join('')}
        <i class="eix-avui"><span>${m.curta(Q[M].fi)}</span></i>
      </div>
      ${files
        .map((f) => `<div class="pauta${f.comuna ? ' comuna' : ''}">
          <p class="pauta-nom"><b>${esc(f.nom)}</b>${f.comuna ? `<span>${te('comu.comuna')}</span>` : ''}</p>
          <div class="pauta-pista">${f.accions.map(marca).join('')}</div>
          <p class="pauta-val">${n(f.valor)}<span><em>${esc(f.que)}</em>${fmt(f.n)} ${esc(f.unitatN)}</span></p>
        </div>`)
        .join('')}
      <div class="pauta-mesos" aria-hidden="true"><span></span><div>${m.mesos().map((x) => `<i style="left:${x.x ? `${x.x.toFixed(2)}%` : '0'}">${x.nom}</i>`).join('')}</div><span></span></div>
    </div>`;
      return h;
    }

    /* ---------- 03 · diari ---------- */

    function diari(M, s, oberta) {
      if (!M) return `<p class="veu buit">${te('dia.buit')}</p>`;
      let amagades = 0;
      const blocs = [];
      for (let i = M - 1; i >= 0; i--) {
        const l = m.per(m.deQuinzena(i), s).sort((a, b) => b.data.localeCompare(a.data));
        if (s !== 'totes' && !l.length) { amagades++; continue; }
        const q = Q[i];
        const ob = oberta === i;
        blocs.push(`<li class="quinzena${ob ? ' oberta' : ''}">
        <button type="button" class="q-cap" data-q="${i}" aria-expanded="${ob}" aria-controls="q-${i}">
          <span class="q-n">${q.n}</span>
          <span class="q-quan">${q.curt}</span>
          <span class="q-titular">${esc(q.veu.titular)}</span>
          <span class="q-compte">${m.quants(l.length, 'accio')}</span>
          <span class="q-mes" aria-hidden="true"></span>
        </button>
        <div class="q-cos" id="q-${i}"><div><ol class="files files-diari">${l.map((a) => fila(a, s)).join('')}</ol></div></div>
      </li>`);
      }
      let h = blocs.length ? `<ol class="quinzenes">${blocs.join('')}</ol>` : '';
      if (amagades) h += `<p class="nota">${te(blocs.length ? (amagades === 1 ? 'dia.notaUna' : 'dia.notaMoltes') : 'dia.notaCap', { n: amagades, estacio: m.nomEst(s) })}</p>`;
      return h;
    }

    /* ---------- 04 · on es veu la marca ---------- */

    function presencia(M, s) {
      if (s === 'totes') {
        const f = m.formats(M, s);
        const np = m.punts(M, s).length;
        const total = m.nSuports(M, s);
        const etq = m.etiquetes();
        return `<div class="mapa-bloc">
        <div class="mapa" data-rev>
          ${m.D.mapa && m.D.mapa.src ? `<img class="mapa-corbes" src="${esc(m.D.mapa.src)}" alt="" loading="lazy">` : ''}
          ${ORDRE.map((k) => {
            const p = m.posicio(k);
            const ns = m.nSuports(M, k);
            return `<button type="button" class="punt" data-etq="${etq[k]}" data-tria="${k}" style="left:${p.x.toFixed(2)}%;top:${p.y.toFixed(2)}%;--mida:${(10 + Math.sqrt(ns) * 3.2).toFixed(1)}px"><i></i><span><b>${esc(m.nomEst(k))}</b>${m.quants(ns, 'suport')}</span></button>`;
          }).join('')}
          <p class="mapa-peu">${te('on.mapaPeu')}</p>
        </div>
        <div class="mapa-resum">
          <p class="mapa-total">${n(total)}<span>${te('on.total', { suports: m.paraula(total, 'suport'), n: ORDRE.length })}</span></p>
          <ul class="formats">${f.map((x) => `<li><b>${fmt(x.n)}</b>${esc(x.nom)}</li>`).join('')}</ul>
          ${np ? `<p class="mapa-punts"><b>${np}</b>${te(np === 1 ? 'on.puntsUn' : 'on.puntsMolts')}</p>` : ''}
        </div>
      </div>`;
      }
      const e = m.EST[s];
      const sup = m.suports(M, s);
      const total = m.nSuports(M, s);
      const fotos = m.fotosSuports(M, s);
      if (fotos.length) galeries['on-' + s] = fotos.map((x) => ({ ...x, tipus: 'imatge', peu: `${x.peu ? `${x.peu} · ` : ''}${m.nomEst(s)}` }));
      return `<div class="estacio${fotos.length ? ' amb-fotos' : ''}">
      <div class="estacio-fitxa">
        <p class="etq">${esc(e.comarca)} · ${fmt(e.cota[0])}–${fmt(e.cota[1])} m</p>
        <h3>${esc(e.nom)}</h3>
        <p class="estacio-total">${n(total)}<span>${te('on.estacioTotal', { suports: m.paraula(total, 'suport'), emplacaments: m.quants(sup.length, 'emplacament') })}</span></p>
        <ul class="emplacaments">${sup.map((x) => `<li><b>${x.quantitat}</b><span>${esc(m.format(x))}</span><i>${esc(x.ubicacio)}</i></li>`).join('')}
          ${m.punts(M, s).map((pv) => `<li class="carta"><b></b><span>${te('on.puntFitxa')}</span><i>${esc(pv.nom)}</i></li>`).join('')}</ul>
      </div>
      <div class="estacio-vista">
        ${e.corbes ? `<img class="estacio-corbes" src="${esc(e.corbes)}" alt="" loading="lazy">` : ''}
        ${fotos.length
          ? `<div class="evidencies">${fotos.map((x, i) => `<figure style="--r:${((x.amplada || 4) / (x.alcada || 3)).toFixed(3)}"><button type="button" data-gal="on-${s}" data-i="${i}" aria-label="${esc(x.alt)}"><img src="${esc(x.src)}" alt="" loading="lazy" width="${x.amplada || ''}" height="${x.alcada || ''}"></button><figcaption>${esc(x.peu)}</figcaption></figure>`).join('')}</div>`
          : e.corbes ? `<p class="estacio-peu">${te('on.estacioPeu', { estacio: e.nom })}</p>` : ''}
      </div>
    </div>`;
    }

    /* ---------- 05 · les estacions ---------- */

    function estacions(M, s) {
      const tot = ORDRE.map((k) => m.estacio(k, M));
      const max = Math.max(1, ...tot.map((e) => e.acumulat));
      const sel = s === 'totes' ? null : tot.find((e) => e.k === s);
      const serie = Q.map((_, i) => (i > M ? null : sel ? sel.serie[i] : tot.reduce((x, e) => x + e.serie[i], 0)));
      const sMax = Math.max(1, ...serie.filter((v) => v != null));
      const total = sel ? sel.acumulat : tot.reduce((x, e) => x + e.acumulat, 0);
      const buit = (v, f = (x) => x) => (v == null ? '—' : f(v));
      return `<div class="est-bloc">
      <div class="est-serie">
        <p class="etq">${te('est.serie', { estacions: sel ? sel.nom : t('est.totes', { n: m.numeral(ORDRE.length) }) })}</p>
        <p class="est-total">${n(total)}</p>
        <ol class="barres" aria-label="Visites per quinzena">${serie
          .map((v, i) => `<li class="${i === M ? 'ara' : ''}${v == null ? ' futura' : ''}" ${v != null ? `title="${te('est.barra', { quinzena: Q[i].curt, visites: fmt(v) })}"` : ''}><i style="--h:${v == null ? 0 : ((v / sMax) * 100).toFixed(1)}%"></i><span>${Q[i].n}</span></li>`)
          .join('')}</ol>
        <p class="nota">${te('est.serieNota', { n: Q[M].n })}</p>
      </div>
      <table class="taula">
        <thead><tr><th>${te('est.colEstacio')}</th><th class="d">${te('est.colDies')}<small>${te('est.subQuinzena')}</small></th><th class="d">${te('est.colVisites')}<small>${te('est.subQuinzena')}</small></th><th class="d ample">${te('est.colVisites')}<small>${te('est.subTemporada')}</small></th><th class="d">${te('est.colKm')}</th><th class="d">${te('est.colPistes')}</th></tr></thead>
        <tbody>${tot
          .map((e) => `<tr class="${sel && sel.k === e.k ? 'sel' : sel ? 'fora' : ''}" data-tria-fila="${e.k}">
            <th scope="row">${esc(e.nom)}<small>${esc(e.comarca)}</small></th>
            <td class="d">${buit(e.dies)}</td><td class="d">${buit(e.visites, fmt)}</td>
            <td class="d ample"><span class="barra-h" style="--w:${((e.acumulat / max) * 100).toFixed(1)}%"></span>${fmt(e.acumulat)}</td>
            <td class="d">${buit(e.km, dec)}<small>${te('est.de', { total: dec(e.kmTotal) })}</small></td><td class="d">${buit(e.pistes)}<small>${te('est.de', { total: e.pistesTotal })}</small></td>
          </tr>`)
          .join('')}</tbody>
      </table>
    </div>
    <p class="nota est-nota">${te('est.nota', { quinzena: Q[M].nom, data: m.llarga(Q[M].fi) })}</p>`;
    }

    return { obertura, novetats, temporada, diari, presencia, estacions, galeries };
  };
})();
